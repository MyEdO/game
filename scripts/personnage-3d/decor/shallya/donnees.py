"""Données du Temple de Shallya (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives
de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 04 l.245-248 : la fresque du dôme (`fresque-de-shallya`), le lieu de prière (`autel-de-shallya`,
`statue-de-shallya`, `vasque-des-larmes`), les alcôves à rideaux (`alcove-a-rideaux`) et le style classique de la façade
(`portail-de-shallya`, `colonne-de-shallya`, `banniere-au-lys`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.245-248",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "fresque-de-shallya": ("pbleu azur blanc pgris por ivoire brun rose farine", 60000),
    "autel-de-shallya": ("farine pierre or ecru bleu blanc vegetal cire laiton flamme", 26000),
    "statue-de-shallya": ("farine pierre", 9000),
    "vasque-des-larmes": ("farine pierre eau or", 6000),
    "alcove-a-rideaux": ("bois clair bleu ecru laiton", 12000),
    "banniere-au-lys": ("bleu or bois blanc", 3000),
    "colonne-de-shallya": ("farine pierre or", 3500),
    "portail-de-shallya": ("farine pierre bleu blanc or", 30000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
