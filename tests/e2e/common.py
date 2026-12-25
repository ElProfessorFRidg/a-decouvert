"""Chemins partagés par les tests navigateur. Lancer `npm run build` avant."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
os.chdir(ROOT)
Path(".tmp").mkdir(exist_ok=True)

TMP_URL = (ROOT / ".tmp").as_uri()
DIST_URL = (ROOT / "dist" / "index.html").as_uri()


def classique():
    return (ROOT / "dist" / "index.html").read_text()


# L'app s'ouvre sur l'interface classique ; ces tests-ci vérifient Billet, au choix dans Réglages.
def billet():
    html = classique()
    assert html.count("const UI0 = 'classique';") == 1
    return html.replace("const UI0 = 'classique';", "const UI0 = 'neuf';")
