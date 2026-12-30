"""Données de la Guilde des Serruriers (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives
de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 03 l.82-90 : l'atelier du rez-de-chaussée (`etabli-de-serrurier`, `panneau-d-outils-de-serrurier`,
`mur-de-serrures`, `tableau-de-cles`), son enseigne (`enseigne-a-la-cle`) et la cave où s'entraînent les crocheteurs (`porte-d-exercice`,
`table-de-crochetage`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 l.82-90",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "etabli-de-serrurier": ("bois brun fer acier laiton cuir ecru noir", 5600),
    "panneau-d-outils-de-serrurier": ("bois brun fer acier laiton", 8200),
    "mur-de-serrures": ("bois brun fer acier laiton noir", 14800),
    "tableau-de-cles": ("bois brun fer acier laiton or papier", 18600),
    "enseigne-a-la-cle": ("fer or", 1900),
    "porte-d-exercice": ("bois brun fer acier laiton noir papier", 7600),
    "table-de-crochetage": ("bois brun fer acier laiton noir cuir rouge sable verre", 5400),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {m: 50 if m in RONDS else 32 for m in MATIERES}
RETRAIT = 0.0005
