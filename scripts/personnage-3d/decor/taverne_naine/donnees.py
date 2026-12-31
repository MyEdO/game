"""Données de la taverne naine (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives
de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 03 (La Hache et le Marteau), et l'étude du quartier : au milieu de la salle, un foyer rond dont la hotte de
pierre, sculptée de têtes d'ancêtres, pend à ses chaînes ; autour, des tables rondes et des sièges taillés d'un bloc ; le
grand pilier et les murs portent les mêmes ancêtres (`pilier-de-l-ancetre`, `panneau-des-ancetres`)."""
from matieres import NAINES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 (La Hache et le Marteau)",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "foyer-des-ancetres": ("granit fer cendre braise brule flamme", 80000),
    "pilier-de-l-ancetre": ("granit", 42000),
    "panneau-des-ancetres": ("granit", 26000),
    "table-ronde-naine": ("granit argent cire flamme laiton", 16000),
    "table-ronde-naine-servie": ("granit argent terre ble chair os biere cire clair laiton brun", 26000),
    "siege-de-pierre-nain": ("granit cuir", 14000),
}
MATERIAUX = {id_: {m: NAINES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in NAINES}, "emet": 50}
RETRAIT = 0.0005
