"""Données du logis nain (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives
de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 03 (Dawihafen), et la pierre à losanges, les runes dorées et les têtes d'ancêtres de l'étude du
quartier : des meubles bas, épais, chevillés et ferrés, à la taille d'un nain."""
from matieres import NAINES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 (Dawihafen)",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "lit-nain": ("bois brun fer or ecru rouge ocre poil", 14000),
    "coffre-nain": ("bois brun fer or", 9000),
    "armoire-naine": ("bois brun fer or granit", 9000),
    "table-naine": ("bois brun granit argent ble clair laiton cire flamme or", 12000),
    "tabouret-nain": ("bois fer cuir", 5000),
    "vaisselier-nain": ("bois brun granit argent terre cuivre fer or", 16000),
    "autel-des-ancetres": ("granit sable or laiton cire flamme", 30000),
    "tapis-nain": ("rouge ocre nuit ecru", 8000),
    "etabli-nain": ("bois brun fer acier laiton granit clair cuir", 14000),
    "ratelier-a-haches": ("bois brun fer acier or cuir rouge", 14000),
}
MATERIAUX = {id_: {m: NAINES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in NAINES}, "emet": 50}
RETRAIT = 0.0005
