"""Données du Temple de Verena et de son Annexe (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 04 l.255-260 : le modeste temple de plain-pied (`portail-de-verena`, `autel-de-verena`, `chouette-de-verena`), la grande
salle de lecture (`table-de-lecture`), les caisses de livres et de parchemins (`caisse-de-livres`, `caisses-de-parchemins`), la salle des livres
de valeur (`armoire-aux-livres-enchaines`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.255-260",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "portail-de-verena": ("sable pierre laiton or", 26000),
    "autel-de-verena": ("sable pierre farine bleu ecru or laiton cire flamme papier cuir rouge noir", 30000),
    "chouette-de-verena": ("sable pierre or", 7000),
    "table-de-lecture": ("bois clair cuir papier noir laiton cire flamme rouge bleu brun plume", 26000),
    "caisse-de-livres": ("bois clair fer cuir papier rouge bleu brun ecru or noir", 9000),
    "caisses-de-parchemins": ("bois clair fer papier rouge laque noir", 11000),
    "armoire-aux-livres-enchaines": ("bois brun fer laiton cuir papier rouge bleu or noir", 28000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
