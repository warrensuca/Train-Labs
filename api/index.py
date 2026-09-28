import sys
from pathlib import Path

# ensure api directory is in sys.path for local imports
API_DIR = str(Path(__file__).resolve().parent)
if API_DIR not in sys.path:
    sys.path.insert(0, API_DIR)

from main import app

# top-level assignment for Vercel AST parser
app = app

