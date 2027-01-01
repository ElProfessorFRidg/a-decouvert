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


def plein_mois(page):
    """Dans les premiers jours d'un mois, des données calées sur « il y a n jours » laissent le mois vide.

    Ces tests-ci ont besoin d'un mois entamé : l'horloge recule alors jusqu'au 20 du mois d'avant.
    """
    page.add_init_script("""(()=>{const D=Date,n=new D();if(n.getDate()>=10)return;
const off=n-new D(n.getFullYear(),n.getMonth()-1,20,n.getHours(),n.getMinutes());
class S extends D{constructor(...a){a.length?super(...a):super(D.now()-off)}static now(){return D.now()-off}}
window.Date=S})()""")
    return page
