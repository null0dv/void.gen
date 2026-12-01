"""Moved: the VOID workflows live in the PRO root (../mobile_workflows.py).
This stub loads that file so old imports keep working; edit the root copy only."""
import importlib.util
import sys
from pathlib import Path

_spec = importlib.util.spec_from_file_location(__name__, Path(__file__).resolve().parents[1] / 'mobile_workflows.py')
_module = importlib.util.module_from_spec(_spec)
sys.modules[__name__] = _module
_spec.loader.exec_module(_module)
