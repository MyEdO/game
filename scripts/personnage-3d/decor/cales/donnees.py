"""Données de la Guilde des Constructeurs de Bateaux d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans
l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 04 l.102 : les cales sèches (`coque-en-chantier`, `tins-de-cale`), les accastilleurs (`poulies-pendues`,
`etagere-d-accastillage`), les essais de leur maître (`banc-d-epreuve`). La maquette sur ses plans (`maquette-de-coque`) et les gabarits
(`gabarits-de-membrures`) suivent l'étude des Constructeurs de Bateaux."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.102",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "maquette-de-coque": ("bois brun clair papier noir laiton argent fer cuir corde", 16000),
    "poulies-pendues": ("bois brun fer corde", 9000),
    "etagere-d-accastillage": ("bois brun clair corde papier fer terre jute", 20000),
    "banc-d-epreuve": ("bois brun fer acier granit pierre papier corde", 9000),
    "gabarits-de-membrures": ("bois clair brun fer", 7000),
    "coque-en-chantier": ("bois clair grise brun fer", 24000),
    "tins-de-cale": ("bois grise fer", 5000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
