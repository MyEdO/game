"""Données de la Maison Kat d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe
des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 04 l.128 : le chat de cuivre (`chat-de-cuivre`), Katya et sa prêtresse (`autel-de-katya`,
`tenture-au-chat`). Le cuivre, le vert profond et les lys (`colonne-de-malachite`, `vase-de-lys`, `console-de-l-accueil`) suivent l'étude de
la Maison Kat."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.128",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "chat-de-cuivre": ("cuivre granit", 9000),
    "enseigne-au-chat-de-cuivre": ("cuivre fer", 12000),
    "autel-de-katya": ("cuivre jade pierre bois or cire vegetal blanc jaune flamme", 26000),
    "tenture-au-chat": ("bois jade or cuivre", 9000),
    "colonne-de-malachite": ("jade cuivre granit", 7000),
    "vase-de-lys": ("cuivre vegetal blanc jaune", 14000),
    "console-de-l-accueil": ("bois brun jade cuivre papier cuir cire or noir flamme", 18000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
