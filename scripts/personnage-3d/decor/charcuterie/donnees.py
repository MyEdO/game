"""Données de la Charcuterie de Satrioli (#7264) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 03 l.103-110 (« saucisses, salaisons, fromages importés », une cave qui sert de cellier et son
autel de Myrmidia) et la boutique du prototype de la ville : `comptoir-du-charcutier`, `barre-a-salaisons`, `enseigne-des-salaisons`,
`billot-de-charcutier`, `rayon-des-salaisons`, `saloir`, `autel-de-myrmidia`."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 l.102-110", "prototype de la ville : la charcuterie de Satrioli")

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "comptoir-du-charcutier": ("bois brun brique ivoire ocre jaune laque laiton fer papier vegetal farine", 6800),
    "barre-a-salaisons": ("bois fer corde brique ivoire laque sang ocre", 7500),
    "enseigne-des-salaisons": ("bois jade or brique ivoire jaune", 900),
    "billot-de-charcutier": ("bois clair acier brun brique ivoire laque fer", 1800),
    "rayon-des-salaisons": ("bois terre ecru jaune ocre brique vegetal corde laque", 9600),
    "saloir": ("bois fer sel brique ivoire", 1400),
    "autel-de-myrmidia": ("pierre rouge or bronze laiton cire flamme vegetal", 4400),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
