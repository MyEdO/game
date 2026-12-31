"""Données du marché de Dawihafen (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 03 (Dawihafen), et la pierre à losanges, les runes dorées et les têtes d'ancêtres de l'étude du
quartier : des échoppes de pierre à toit d'ardoise, et l'ancêtre au cœur de leur place."""
from matieres import NAINES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 (Dawihafen)",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "ancetre-colossal": ("granit bronze or", 30000),
    "echoppe-du-forgeron-nain": ("granit ardoise brun bois fer acier or laiton rouge", 42000),
    "echoppe-du-brasseur-nain": ("granit ardoise brun bois fer or laiton argent rouge", 42000),
    "echoppe-du-lapidaire-nain": ("granit ardoise brun bois fer or laiton nuit rouge vert ambre sable flamme", 42000),
}
MATERIAUX = {id_: {m: NAINES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in NAINES}, "emet": 50}
RETRAIT = 0.0005
