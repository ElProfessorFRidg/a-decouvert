"""Chemins partagés par les tests navigateur. Lancer `npm run build` avant."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
os.chdir(ROOT)
Path(".tmp").mkdir(exist_ok=True)

TMP_URL = (ROOT / ".tmp").as_uri()
DIST_URL = (ROOT / "dist" / "index.html").as_uri()
