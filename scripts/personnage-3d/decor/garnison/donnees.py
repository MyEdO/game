"""Données des lieux de garnison d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 05 l.162-164, le Temple nord de Sigmar (`porche-au-marteau`, `autel-au-marteau`) ; l.180-187, la caserne des Cerfs de
combat (`banniere-des-cerfs`, `couchette-au-cerf`, `sanctuaire-aux-des`, `sanctuaire-aux-armes`) ; l.191-196, la caserne du Guet (`enseigne-du-guet`,
`banniere-du-guet`, `front-de-cellule`, `bureau-du-capitaine`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 05 l.162-196",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "porche-au-marteau": ("bois ardoise granit fer", 12000),
    "autel-au-marteau": ("granit fer cuir cire laiton flamme", 9000),
    "banniere-des-cerfs": ("bleu or bois fer", 12000),
    "couchette-au-cerf": ("bois clair ecru cendre ble", 14000),
    "sanctuaire-aux-des": ("bois clair ivoire noir cire flamme laiton", 14000),
    "sanctuaire-aux-armes": ("bois granit fer acier cuir cire flamme laiton", 14000),
    "enseigne-du-guet": ("bois fer bleu or blanc", 11000),
    "banniere-du-guet": ("bois bleu or blanc", 9000),
    "front-de-cellule": ("fer bois noir", 12000),
    "bureau-du-capitaine": ("bois laiton papier noir cire flamme argent plume cuir rouge verre fer", 14000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
