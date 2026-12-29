"""Données du manoir Karstadt (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 05 l.48-66 : le vaste hall agrandi et ses fêtes, les mines et la banque, l'or et le noir d'Hellin Karstadt-Stampf ; et Aventures à Ubersreik II, ch. 16 : les tables sous leurs
nappes, l'autel caché du grenier, le labyrinthe et les étangs du parc."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 05 l.48-66", "Aventures à Ubersreik II, ch. 16", "Ubersreik Adventures II, p. 43")

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "table-de-banquet": ("ecru argent bois or rouge vert vegetal blanc jaune cire flamme rougevif ble verre", 60000),
    "chaise-de-banquet": ("bois or velours", 6000),
    "fauteuil-de-hellin": ("or velours noir", 16000),
    "grand-candelabre": ("argent cire flamme", 12000),
    "portrait-de-famille": ("or noir brun rose blanc bois", 14000),
    "banniere-des-karstadt": ("noir jaune rouge bois or", 9000),
    "coffre-fort-des-karstadt": ("fer or bois noir", 12000),
    "table-sous-sa-nappe": ("ecru bois acier cire blanc", 9000),
    "autel-de-khaine": ("granit bois noir rouge laque flamme acier os ambree", 16000),
    "haie-du-labyrinthe": ("vegetal bois", 20000),
    "bassin-aux-nenuphars": ("pierre eau vegetal blanc jaune", 12000),
    "estrade-d-honneur": ("bois brun", 4000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
