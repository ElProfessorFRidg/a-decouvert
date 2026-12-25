"""Chemins partagés par les tests navigateur. Lancer `npm run build` avant."""

import atexit
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
os.chdir(ROOT)
Path(".tmp").mkdir(exist_ok=True)

TMP_URL = (ROOT / ".tmp").as_uri()
BILLET_URL = (ROOT / "dist" / "index.html").as_uri()


def billet():
    return (ROOT / "dist" / "index.html").read_text()


# L'app s'ouvre sur l'interface Billet ; ces tests-ci vérifient l'interface classique, gardée entière.
def classique():
    html = billet()
    assert html.count("const UI0 = 'billet';") == 1
    return html.replace("const UI0 = 'billet';", "const UI0 = 'classique';")


_c = ROOT / ".tmp" / f"classique-{os.getpid()}.html"
_c.write_text(classique())
atexit.register(lambda: _c.unlink(missing_ok=True))
DIST_URL = _c.as_uri()
