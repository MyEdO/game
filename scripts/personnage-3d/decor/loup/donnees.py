"""Données du mobilier de la Chapelle d'Ulric d'Ubersreik (#7264) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans
l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front, le fidèle devant.

D'après le Livre d'Ubersreik, ch. 05 l.131-133 (« une flamme brûle jour et nuit à côté de l'immense statue », un temple austère « qui
ressemble plus à une forteresse », les Chevaliers du Loup Blanc en garnison) : `flamme-d-ulric`, `tete-de-loup-de-pierre`,
`depouille-de-loup-blanc`, `marteaux-du-loup-blanc`."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 05 l.130-137", "prototype de la ville : la Chapelle d’Ulric")

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "flamme-d-ulric": ("granit ardoise fer cendre braises brule", 6500),
    "tete-de-loup-de-pierre": ("granit pierre ardoise fer brule", 3000),
    "depouille-de-loup-blanc": ("blanc-poil noir ivoire bois fer", 7000),
    "marteaux-du-loup-blanc": ("bois fer acier laiton cuir sel", 2500),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 60}
RETRAIT = 0.0005
