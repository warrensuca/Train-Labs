import errno
import json
import os
import shutil
import traceback
from pathlib import Path
from typing import Any

# Serverless environments (e.g. Vercel) have a read-only filesystem except /tmp
KAGGLEHUB_TMP_DIR = "/tmp/kagglehub"
os.environ.setdefault("KAGGLEHUB_CACHE", KAGGLEHUB_TMP_DIR)
os.environ.setdefault("KAGGLEHUB_CACHE_DIR", KAGGLEHUB_TMP_DIR)
os.environ.setdefault("KAGGLE_CONFIG_DIR", "/tmp/.kaggle")
try:
    os.makedirs(KAGGLEHUB_TMP_DIR, exist_ok=True)
    os.makedirs("/tmp/.kaggle", exist_ok=True)
except Exception:
    pass

import kagglehub
import pandas as pd
from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

API_PREFIX = "/api/v1"
DATASET_CACHE: dict[str, dict[str, Any]] = {}
MAX_CACHED_DATASETS = 3
MAX_DATASET_ROWS = 3000
MAX_FILE_BYTES = 100 * 1024 * 1024  # 100 MB guard for serverless /tmp

PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(Path(__file__).resolve().parent / ".env")

app = FastAPI()
router = APIRouter(prefix=API_PREFIX)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

_kaggle_api_instance: Any | None = None
_kaggle_api_attempted: bool = False

def get_kaggle_api() -> Any | None:
    global _kaggle_api_instance, _kaggle_api_attempted
    if not _kaggle_api_attempted:
        _kaggle_api_attempted = True
        try:
            from kaggle.api.kaggle_api_extended import KaggleApi
            api = KaggleApi()
            api.authenticate()
            _kaggle_api_instance = api
        except (Exception, SystemExit) as e:
            print(f"Kaggle API unauthenticated: {e}")
            _kaggle_api_instance = None
    return _kaggle_api_instance

def require_kaggle_api() -> Any:
    api = get_kaggle_api()
    if api is None:
        raise HTTPException(
            status_code=503,
            detail="Kaggle API is not authenticated. Please check KAGGLE_USERNAME and KAGGLE_KEY environment variables.",
        )
    return api

def _format_size(size_bytes: int) -> str:
    if size_bytes < 1024:
        return f"{size_bytes} B"
    elif size_bytes < 1024 * 1024:
        return f"{size_bytes / 1024:.1f} KB"
    else:
        return f"{size_bytes / (1024 * 1024):.1f} MB"

def _file_sort_key(meta: dict[str, Any]) -> tuple:
    rel_path = meta["path"].replace("\\", "/")
    fname = meta["filename"].lower()
    stem = Path(fname).stem
    depth = rel_path.count("/")

    # Priority 0: canonical primary training/data files
    if stem in ("train", "data", "main", "dataset", "training"):
        name_rank = 0
    elif "train" in stem or "data" in stem:
        name_rank = 1
    elif "test" in stem or "val" in stem or "eval" in stem:
        name_rank = 3
    elif "submission" in stem or "sample" in stem:
        name_rank = 4
    else:
        name_rank = 2

    # Prefer .csv first, then .tsv/.parquet/.json/.txt
    ext_rank = 0 if fname.endswith(".csv") else (1 if fname.endswith((".tsv", ".parquet")) else 2)

    # Sort by: extension rank, name priority, shallowest depth, largest file size first, alphabetical
    return (ext_rank, name_rank, depth, -meta["size_bytes"], rel_path.lower())

def _cleanup_tmp_cache() -> None:
    """Purge downloaded dataset files in /tmp/kagglehub to prevent [Errno 28] No space left on device."""
    try:
        if os.path.exists(KAGGLEHUB_TMP_DIR):
            for entry in os.listdir(KAGGLEHUB_TMP_DIR):
                full_p = os.path.join(KAGGLEHUB_TMP_DIR, entry)
                if os.path.isdir(full_p):
                    shutil.rmtree(full_p, ignore_errors=True)
                else:
                    try:
                        os.remove(full_p)
                    except OSError:
                        pass
        os.makedirs(KAGGLEHUB_TMP_DIR, exist_ok=True)
    except Exception:
        pass


def _evict_cache_if_needed() -> None:
    """Keep in-memory dataset cache bounded so memory stays low."""
    loaded_refs = [k for k, v in DATASET_CACHE.items() if "loaded_files" in v]
    while len(loaded_refs) > MAX_CACHED_DATASETS:
        oldest = loaded_refs.pop(0)
        DATASET_CACHE.get(oldest, {}).pop("loaded_files", None)


def _is_no_space_error(exc: BaseException) -> bool:
    if isinstance(exc, OSError) and getattr(exc, "errno", None) == errno.ENOSPC:
        return True
    msg = str(exc).lower()
    return "no space left on device" in msg or "errno 28" in msg


def find_csv_files(dataset_dir: str) -> list[dict[str, Any]]:
    """Recursively scan dataset_dir for tabular files and return sorted metadata dicts."""
    tabular_exts = (".csv", ".tsv", ".parquet", ".json", ".txt")
    tabular_files: list[dict[str, Any]] = []
    other_files: list[dict[str, Any]] = []

    if os.path.isfile(dataset_dir):
        fname = os.path.basename(dataset_dir)
        try:
            sz = os.path.getsize(dataset_dir)
        except OSError:
            sz = 0
        return [{
            "path": fname,
            "filename": fname,
            "size_bytes": sz,
            "formatted_size": _format_size(sz),
        }]

    for root, _, filenames in os.walk(dataset_dir):
        for fname in filenames:
            if fname.startswith(".") or fname.endswith(".archive"):
                continue
            full_p = os.path.join(root, fname)
            rel_p = os.path.relpath(full_p, dataset_dir).replace("\\", "/")
            try:
                sz = os.path.getsize(full_p)
            except OSError:
                sz = 0
            meta = {
                "path": rel_p,
                "filename": fname,
                "size_bytes": sz,
                "formatted_size": _format_size(sz),
            }
            if fname.lower().endswith(tabular_exts):
                tabular_files.append(meta)
            else:
                other_files.append(meta)

    target_list = tabular_files if tabular_files else other_files
    target_list.sort(key=_file_sort_key)
    return target_list


def _list_files_metadata(ref: str) -> tuple[list[str], list[dict[str, Any]]]:
    """List dataset files via Kaggle metadata API without downloading the archive to disk."""
    cached = DATASET_CACHE.get(ref, {}).get("file_details")
    if cached:
        return [f["path"] for f in cached], cached

    api = get_kaggle_api()
    if api is not None:
        try:
            resp = api.dataset_list_files(ref, page_size=100)
            raw_files = getattr(resp, "files", None) or []
            tabular_exts = (".csv", ".tsv", ".parquet", ".json", ".txt")
            tabular_files: list[dict[str, Any]] = []
            other_files: list[dict[str, Any]] = []
            for f in raw_files:
                rel_p = (
                    getattr(f, "name", None)
                    or getattr(f, "file_name", None)
                    or getattr(f, "ref", None)
                    or ""
                ).replace("\\", "/")
                if not rel_p or rel_p.startswith("."):
                    continue
                fname = os.path.basename(rel_p)
                sz = int(getattr(f, "total_bytes", None) or getattr(f, "size", 0) or 0)
                meta = {
                    "path": rel_p,
                    "filename": fname,
                    "size_bytes": sz,
                    "formatted_size": _format_size(sz),
                }
                if fname.lower().endswith(tabular_exts):
                    tabular_files.append(meta)
                else:
                    other_files.append(meta)
            target_list = tabular_files if tabular_files else other_files
            if target_list:
                target_list.sort(key=_file_sort_key)
                DATASET_CACHE.setdefault(ref, {})["file_details"] = target_list
                return [f["path"] for f in target_list], target_list
        except Exception as e:
            print(f"Metadata file listing fallback for {ref}: {e}")

    return [], []


def _read_file_to_dataframe(full_path: str, file_name: str, max_rows: int | None = None) -> pd.DataFrame:
    lower = file_name.lower()
    if lower.endswith(".tsv"):
        df = pd.read_csv(full_path, sep="\t", nrows=max_rows, on_bad_lines="skip")
    elif lower.endswith((".csv", ".txt")):
        df = pd.read_csv(full_path, nrows=max_rows, on_bad_lines="skip")
    elif lower.endswith(".parquet"):
        df = pd.read_parquet(full_path)
        if max_rows:
            df = df.head(max_rows)
    elif lower.endswith(".json"):
        df = pd.read_json(full_path)
        if max_rows:
            df = df.head(max_rows)
    else:
        df = pd.read_csv(full_path, nrows=max_rows, on_bad_lines="skip")

    df = df.where(pd.notnull(df), None)
    return df


def _get_or_load_dataset_file(
    ref: str,
    requested_file: str | None = None,
) -> tuple[str, list[str], list[dict[str, Any]], pd.DataFrame]:
    """
    Resolve file list via metadata, download only the single chosen file into /tmp,
    parse up to MAX_DATASET_ROWS into memory, and immediately clean up /tmp.
    """
    available_files, file_details = _list_files_metadata(ref)

    # Pick target file (prefer files that fit within MAX_FILE_BYTES when auto-selecting)
    chosen_file: str | None = None
    if requested_file and (not available_files or requested_file in available_files):
        chosen_file = requested_file
    elif file_details:
        fitting = [f["path"] for f in file_details if f.get("size_bytes", 0) <= MAX_FILE_BYTES]
        chosen_file = fitting[0] if fitting else file_details[0]["path"]

    # Check if already cached in memory
    if chosen_file:
        cached_df = DATASET_CACHE.get(ref, {}).get("loaded_files", {}).get(chosen_file)
        if cached_df is not None:
            return chosen_file, available_files, file_details, cached_df

        # Check size guard before downloading
        selected_meta = next((f for f in file_details if f["path"] == chosen_file), None)
        if selected_meta and selected_meta.get("size_bytes", 0) > MAX_FILE_BYTES:
            raise HTTPException(
                status_code=413,
                detail=(
                    f"File '{chosen_file}' ({selected_meta['formatted_size']}) is too large for the "
                    f"temporary disk limit. Please choose a smaller file or dataset (< 100 MB)."
                ),
            )

    _cleanup_tmp_cache()
    try:
        if chosen_file:
            try:
                downloaded_path = kagglehub.dataset_download(ref, path=chosen_file, force_download=True)
            except Exception as single_err:
                if _is_no_space_error(single_err):
                    raise single_err
                _cleanup_tmp_cache()
                downloaded_path = kagglehub.dataset_download(ref, force_download=True)
        else:
            downloaded_path = kagglehub.dataset_download(ref, force_download=True)

        if os.path.isfile(downloaded_path):
            full_path = downloaded_path
            if not chosen_file:
                chosen_file = os.path.basename(downloaded_path)
            if not file_details:
                file_details = find_csv_files(downloaded_path)
                available_files = [f["path"] for f in file_details]
        else:
            if not file_details:
                file_details = find_csv_files(downloaded_path)
                available_files = [f["path"] for f in file_details]
            if not available_files:
                raise HTTPException(status_code=404, detail="No tabular files found in dataset")
            if not chosen_file or chosen_file not in available_files:
                chosen_file = available_files[0]
            norm_rel = os.path.normpath(chosen_file).lstrip(os.sep)
            full_path = os.path.abspath(os.path.join(downloaded_path, norm_rel))
            if not full_path.startswith(os.path.abspath(downloaded_path)):
                raise HTTPException(status_code=400, detail="Invalid file path")
            if not os.path.exists(full_path):
                raise HTTPException(status_code=404, detail=f"File {chosen_file} not found in dataset")

        df = _read_file_to_dataframe(full_path, chosen_file, max_rows=MAX_DATASET_ROWS)

        entry = DATASET_CACHE.setdefault(ref, {})
        entry["file_details"] = file_details
        entry.setdefault("loaded_files", {})[chosen_file] = df
        _evict_cache_if_needed()

        return chosen_file, available_files, file_details, df
    except HTTPException:
        raise
    except Exception as e:
        if _is_no_space_error(e):
            _cleanup_tmp_cache()
            raise HTTPException(
                status_code=413,
                detail=(
                    "This Kaggle dataset is too large for the server's temporary disk space. "
                    "Please pick a smaller CSV dataset (under 50 MB)."
                ),
            )
        raise
    finally:
        # Always purge /tmp/kagglehub immediately after loading into memory
        _cleanup_tmp_cache()


@router.get("/datasets/search")
async def search_datasets(search: str | None = None, q: str | None = None, page: int = 1, max_size: int | None = None):
    query = search or q or ""
    effective_max_size = max_size if max_size is not None else MAX_FILE_BYTES
    try:
        datasets_list_obj = require_kaggle_api().dataset_list(
            search=query,
            page=page,
            max_size=effective_max_size,
        )

        out_body = []
        for dataset in datasets_list_obj:
            ref_str = getattr(dataset, "ref", "None")
            title_str = getattr(dataset, "title", "None")
            out_body.append({
                "ref": ref_str,
                "title": title_str,
                "size": getattr(dataset, "size", getattr(dataset, "total_bytes", "None")),
                "lastUpdated": getattr(dataset, "lastUpdated", getattr(dataset, "last_updated", "None")),
                "downloadCount": getattr(dataset, "downloadCount", getattr(dataset, "download_count", "None")),
                "voteCount": getattr(dataset, "voteCount", getattr(dataset, "vote_count", "None")),
                "usabilityRating": getattr(dataset, "usabilityRating", getattr(dataset, "usability_rating", "None")),
            })

            if ref_str != "None":
                DATASET_CACHE.setdefault(ref_str, {})["title"] = title_str

        return {"datasets": out_body}
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Kaggle search error: {e}")


@router.get("/datasets/{ref:path}/files")
async def read_dataset_files(ref: str):
    if not ref or ref == "None":
        raise HTTPException(status_code=400, detail="Reference to dataset is required")

    try:
        files, file_details = _list_files_metadata(ref)
        if not files:
            _, files, file_details, _ = _get_or_load_dataset_file(ref)
        return {"files": files, "file_details": file_details}
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Kaggle files error: {e}")


@router.get("/datasets/{ref:path}/preview")
async def read_dataset_preview(ref: str, file: str | None = None, lines: int = 10):
    if not ref:
        raise HTTPException(status_code=400, detail="Reference to dataset is required")

    try:
        chosen_file, available_files, file_details, full_df = _get_or_load_dataset_file(ref, file)
        df = full_df.head(lines)

        # Use pandas to_json to convert NaN, Infinity, -Infinity to compliant JSON null values
        records = json.loads(df.to_json(orient="records"))
        columns = list(df.columns)

        return {
            "ref": ref,
            "file": chosen_file,
            "selected_file": chosen_file,
            "files": available_files,
            "file_details": file_details,
            "columns": columns,
            "preview": records,
        }
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error preparing preview: {e}")


@router.get("/datasets/{ref:path}")
async def read_dataset(ref: str, file: str | None = None):
    try:
        chosen_file, available_files, file_details, df = _get_or_load_dataset_file(ref, file)

        headers = list(df.columns)
        data_arrays = json.loads(df.to_json(orient="values"))
        dataset_name = DATASET_CACHE.get(ref, {}).get("title", ref.split("/")[-1])

        return {
            "dataset": {
                "name": dataset_name,
                "file": chosen_file,
                "files": available_files,
                "file_details": file_details,
                "headers": headers,
                "data": data_arrays,
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error formatting dataset: {e}")


app.include_router(router)

