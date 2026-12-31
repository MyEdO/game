"""Données des demeures de la Colline d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 05 l.10-24 : les biens du duc mis aux enchères et son argenterie (`caisse-de-la-vente`,
`tableaux-emballes`, `dressoir-a-l-argenterie`), les armes des Brauninger (`casques-et-cuirasses`). Les bustes et les lions
(`buste-sur-gaine`, `lion-couche`) suivent l'étude des deux demeures."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 05 l.10",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "caisse-de-la-vente": ("clair ble velours or argent faience fer papier", 14000),
    "tableaux-emballes": ("or bois ecru corde brun papier", 7000),
    "dressoir-a-l-argenterie": ("brun bois argent or velours", 22000),
    "buste-sur-gaine": ("pierre granit", 9000),
    "lion-couche": ("pierre", 16000),
    "casques-et-cuirasses": ("brun acier laiton cuir fer", 14000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
