import os
from pathlib import Path

# Serverless environments (e.g. Vercel) have a read-only filesystem except /tmp
os.environ.setdefault("KAGGLEHUB_CACHE", "/tmp/kagglehub")
os.environ.setdefault("KAGGLEHUB_CACHE_DIR", "/tmp/kagglehub")
os.environ.setdefault("KAGGLE_CONFIG_DIR", "/tmp/.kaggle")
try:
    os.makedirs("/tmp/kagglehub", exist_ok=True)
    os.makedirs("/tmp/.kaggle", exist_ok=True)
except Exception:
    pass

import kagglehub
import pandas as pd
from fastapi import APIRouter, FastAPI, HTTPException
from typing import Any
import traceback
import json
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware

API_PREFIX = "/api/v1"
DATASET_CACHE: dict[str, dict[str, Any]] = {}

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

def _download_and_list_files(ref: str) -> tuple[str, list[str]]:
    """Download the dataset to /tmp cache and return (dataset_dir, relative_files_list)."""
    dataset_dir = kagglehub.dataset_download(ref)
    available_files = []
    for root, _, filenames in os.walk(dataset_dir):
        for fname in filenames:
            if not fname.startswith(".") and not fname.endswith(".archive"):
                rel_p = os.path.relpath(os.path.join(root, fname), dataset_dir)
                available_files.append(rel_p)
    return dataset_dir, available_files

def _load_dataframe(dataset_dir: str, file_name: str, max_rows: int | None = None) -> pd.DataFrame:
    full_path = os.path.join(dataset_dir, file_name)
    if not os.path.exists(full_path):
        raise HTTPException(status_code=404, detail=f"File {file_name} not found in dataset")

    lower = file_name.lower()
    if lower.endswith((".csv", ".txt")):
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
        # Generic fallback
        df = pd.read_csv(full_path, nrows=max_rows, on_bad_lines="skip")

    # Replace NaN / Inf with None so output is strictly compliant JSON
    df = df.where(pd.notnull(df), None)
    return df

@router.get("/datasets/search")
async def search_datasets(search: str | None = None, q: str | None = None, page: int = 1, max_size: int | None = None):
    query = search or q or ""
    try:
        datasets_list_obj = require_kaggle_api().dataset_list(
            search=query,
            page=page,
            max_size=max_size,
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
        # First try listing files via API without full download
        api_inst = get_kaggle_api()
        if api_inst is not None:
            try:
                files_list_obj = api_inst.dataset_list_files(ref)
                if hasattr(files_list_obj, "files") and files_list_obj.files:
                    files = [f.name for f in files_list_obj.files]
                    return {"files": files}
            except Exception:
                pass

        # Fallback to downloading and listing files directly
        _, files = _download_and_list_files(ref)
        return {"files": files}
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
        print('reading dataset')
        dataset_dir, available_files = _download_and_list_files(ref)
        if not available_files:
            raise HTTPException(status_code=404, detail="No files found in dataset")

        # Pick chosen file (prefer CSV if not specified)
        chosen_file = file
        if not chosen_file or chosen_file not in available_files:
            csvs = [f for f in available_files if f.lower().endswith(".csv")]
            chosen_file = csvs[0] if csvs else available_files[0]

        df = _load_dataframe(dataset_dir, chosen_file, max_rows=lines)

        # Use pandas to_json to convert NaN, Infinity, -Infinity to compliant JSON null values
        records = json.loads(df.to_json(orient="records"))
        columns = list(df.columns)

        return {
            "ref": ref,
            "file": chosen_file,
            "files": available_files,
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
        dataset_dir, available_files = _download_and_list_files(ref)
        if not available_files:
            raise HTTPException(status_code=404, detail="No files found in dataset")

        chosen_file = file
        if not chosen_file or chosen_file not in available_files:
            csvs = [f for f in available_files if f.lower().endswith(".csv")]
            chosen_file = csvs[0] if csvs else available_files[0]

        df = _load_dataframe(dataset_dir, chosen_file)

        headers = list(df.columns)
        data_arrays = json.loads(df.to_json(orient="values"))
        dataset_name = DATASET_CACHE.get(ref, {}).get("title", ref.split("/")[-1])

        return {
            "dataset": {
                "name": dataset_name,
                "file": chosen_file,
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

