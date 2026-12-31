"""Données des Postes du Guet d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe
des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 04 l.292-296 : la barre de métal et ses menottes (`barre-aux-menottes`), la contrebande du Baron
(`sac-de-contrebande`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.292",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "barre-aux-menottes": ("fer acier", 7000),
    "sac-de-contrebande": ("jute corde vert ambree drap argent rougevif ble", 7000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
