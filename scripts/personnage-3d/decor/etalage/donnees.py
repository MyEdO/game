"""Données des marchandises que les artisans posent devant leur porte (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti
dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère."""
from matieres import MATIERES, RONDS

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "panier-de-rouleaux": ("osier bois rouge canard ocre brique nuit laine", 6000),
    "peaux-en-rouleaux": ("bois cuir poil corde", 5200),
    "paniers-empiles": ("osier ble", 9000),
    "sacs-de-grain": ("jute corde ble bois", 9000),
    "pile-de-sacs": ("jute corde ble bois", 16000),
    "chandelles-au-sechoir": ("bois cire ambree corde", 7600),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {m: 50 if m in RONDS else 32 for m in MATIERES}
RETRAIT = 0.0005
