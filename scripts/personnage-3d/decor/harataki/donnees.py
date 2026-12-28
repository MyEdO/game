"""Données de la Forteresse Harataken (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 04 l.5-12 : la reine Vilda, le Livre des Rancunes de son clan et ce qui lui reste d'une fortune engloutie."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.5-12",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "table-de-la-reine": ("pourpre or argent bronze jute cuir bois noir", 26000),
    "siege-de-la-reine": ("granit or pourpre bois", 9000),
    "livre-des-rancunes": ("granit or cuir papier noir fer cire flamme laiton", 12000),
    "vasque-de-braises": ("granit bronze or noir braise flamme", 9000),
    "vantaux-des-ancetres": ("granit ardoise or fer", 22000),
    "pateres-vides": ("bois fer clair pourpre", 5000),
    "banniere-des-harataki": ("pourpre or bois fer", 9000),
    "gradins-des-reliques": ("bois granit or bronze acier pourpre ivoire poil fer", 26000),
    "pilastre-de-l-ancetre": ("granit or", 9000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
