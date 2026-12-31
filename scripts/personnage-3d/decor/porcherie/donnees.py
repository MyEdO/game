"""Données de la Fosse aux Cochons d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 04 l.119-126 : les déchets de la ville vendus aux porchers (`potence-a-seau`, `cuve-d-eaux-grasses`,
`tas-d-epluchures`), la viande de porc de Fünke (`porcs-a-la-perche`). Ce que toute cour de bêtes partage : `auge`,
`meule-de-foin`, `tas-foin`, `tas-de-fumier`."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.119-126",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "potence-a-seau": ("brun bois fer corde vegetal ocre", 9000),
    "cuve-d-eaux-grasses": ("bois brun fer eau vegetal ocre rouille", 9000),
    "tas-d-epluchures": ("vegetal pvert ocre rouille brun os", 16000),
    "auge": ("granit eau ble vegetal pvert ocre brun", 9000),
    "meule-de-foin": ("ble bois corde granit", 14000),
    "tas-foin": ("ble", 16000),
    "tas-de-fumier": ("terreau ble brun", 14000),
    "porcs-a-la-perche": ("brun fer corde chair sang ivoire", 16000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
