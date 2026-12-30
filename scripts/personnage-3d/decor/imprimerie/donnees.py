"""Données de l'Imprimerie Engbart, à Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après Aventures à Ubersreik II, ch. 25 l.106 et l.150 : le journal d'Ottokar, « imprimé hors caution par l'Imprimerie Engbart », dans la ruelle derrière
l'auberge de la Maison du Pont."""
from matieres import MATIERES, RONDS

REFERENCES = ("Aventures à Ubersreik II, ch. 25 l.106-150",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "presse-a-imprimer": ("bois fer papier noir cuir laiton", 14000),
    "casse-de-typographe": ("bois argent noir papier cire laiton flamme", 26000),
    "feuilles-qui-sechent": ("papier noir corde fer", 16000),
    "rames-de-papier": ("papier corde bois noir jute", 9000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
