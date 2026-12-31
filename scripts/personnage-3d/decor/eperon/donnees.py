"""Données de l'Éperon d'Étain d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe
des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 05 l.265 : l'éperon d'étain de l'enseigne (`tenture-a-l-eperon`), les rares costumes et accessoires de scène
(`tete-de-dragon`, `table-des-accessoires`), les ours muselés et enchaînés (`pieu-aux-chaines`), les paris (`ardoise-des-paris`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 05 l.265",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "tenture-a-l-eperon": ("bois rouge argent corde", 9000),
    "tete-de-dragon": ("bois rouge ocre ivoire jaune noir fer", 14000),
    "table-des-accessoires": ("bois or acier rouge papier noir clair cuir corde", 16000),
    "pieu-aux-chaines": ("bois fer cuir sang", 9000),
    "ardoise-des-paris": ("bois ardoise blanc corde", 7000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
