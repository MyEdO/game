"""Données du Strohmann Markt et de Thulmannplatz, à Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives
de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après BIU 12 l.112-114, les Écuries d'Hocheim (`bat-flanc`, `ratelier-et-mangeoire`, `porte-selles`, `brouette-a-fumier`,
`chaise-d-hocheim`) ; BIU 15 l.5, les piloris de la place (`estrade-des-piloris`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("BIU 12 l.112-114, BIU 15 l.5",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "bat-flanc": ("bois clair fer cuir corde", 9000),
    "ratelier-et-mangeoire": ("bois fer ble vegetal", 16000),
    "porte-selles": ("bois cuir brun fer laiton rouge laine", 18000),
    "brouette-a-fumier": ("bois fer ble terreau", 12000),
    "chaise-d-hocheim": ("bois velours laiton laine rouge acier cuir", 14000),
    "estrade-des-piloris": ("bois clair fer vegetal rouge", 24000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
