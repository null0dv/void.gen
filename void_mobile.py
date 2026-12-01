"""Moved: the VOID gateway lives in the PRO root (../void_mobile.py).
This stub keeps the old path working; edit the root copy only."""
import runpy
from pathlib import Path

if __name__ == '__main__':
    runpy.run_path(str(Path(__file__).resolve().parents[1] / 'void_mobile.py'), run_name='__main__')
