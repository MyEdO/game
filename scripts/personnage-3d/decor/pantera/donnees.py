"""Données de l'Auld Odenhaus Pantera d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 05 l.121 : la panthère rugissante (`panthere-rugissante`, `tenture-a-la-panthere`), l'écurie richement
ornementée (`stalle-aux-pantheres`), le fumoir (`table-du-fumoir`) et la bibliothèque (`heaumes-empanaches`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 05 l.121",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "panthere-rugissante": ("laque-noire granit rouge ivoire or", 16000),
    "tenture-a-la-panthere": ("bois bleu or noir laiton rouge", 9000),
    "stalle-aux-pantheres": ("bois bleu or noir fer ble granit rouge", 16000),
    "table-du-fumoir": ("brun bois verre velours argent cuir papier cendre", 14000),
    "heaumes-empanaches": ("brun acier blanc azur noir or cuir", 20000),
    "quintaine": ("bois ble jute corde fer rouge", 14000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
