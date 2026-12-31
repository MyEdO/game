"""Données du Champ de Morr d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe
des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 05 l.254 : le sanctuaire (`autel-de-morr`, `corbeau-sur-sa-console`, `rosier-noir`), les fossoyeurs et
leurs morts (`corps-sous-linceul`, `brouette-du-fossoyeur`, `fosse-commune`), les tombes (`stele-au-corbeau`, `pleureuse-de-morr`, `tombe-au-portique`). Le drap violet, le sablier et la rose suivent l'étude du Champ."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 05 l.254",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "autel-de-morr": ("granit ardoise pourpre laiton verre sel argent noir vegetal cire flamme", 24000),
    "corbeau-sur-sa-console": ("granit noir laque-noire", 9000),
    "corps-sous-linceul": ("bois brun ecru pourpre laiton cire flamme", 14000),
    "rosier-noir": ("granit terreau vegetal noir brun", 27000),
    "brouette-du-fossoyeur": ("bois fer terreau clair", 12000),
    "stele-au-corbeau": ("granit terreau noir laque-noire vegetal", 11500),
    "pleureuse-de-morr": ("granit noir laque-noire vegetal", 16000),
    "tombe-au-portique": ("grise jute pourpre terreau granit vegetal", 7000),
    "fosse-commune": ("terreau ecru jute sel bois fer", 7500),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
