"""Données du Palais von Bruner d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le BIU 16 l.27-31 et BIU 25 l.12 : la salle de réception (`trone-de-la-douairiere`),
le tableau d'Andreas (`tableau-voile`) et les armes de la maison (`armoiries-aux-lions`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("BIU 16 l.27-31", "BIU 25 l.12")

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "trone-de-la-douairiere": ("or velours brun", 14000),
    "tableau-voile": ("or pourpre violet noir rose sang laiton", 14000),
    "armoiries-aux-lions": ("or rouge noir pierre", 18000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
