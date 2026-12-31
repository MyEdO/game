"""Données des ouvrages qu'un métier tient devant sa porte (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

Le tanneur (`cadre-a-peau`, `cuve-de-tanneur`, `chevalet-de-corroyeur`), le potier (`tour-de-potier`, `planche-de-pots`, `four-de-potier`), le teinturier
(`cuve-de-teinturier`, `perche-aux-echeveaux`), la lavandière (`linge-tendu`) et le forgeron (`soufflet-de-forge`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 : le quartier des Artisans",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "cadre-a-peau": ("bois corde chair cuir", 6000),
    "cuve-de-tanneur": ("bois fer eau cuir chair poil terreau", 5200),
    "chevalet-de-corroyeur": ("bois poil chair acier clair", 3200),
    "tour-de-potier": ("bois clair terre granit eau", 3600),
    "planche-de-pots": ("bois terre canard", 14000),
    "four-de-potier": ("brique granit terreau fer braises flamme bois terre", 12000),
    "cuve-de-teinturier": ("bois fer brique nuit eau clair braises flamme", 6200),
    "perche-aux-echeveaux": ("bois corde rouge nuit ocre canard ecru", 16000),
    "linge-tendu": ("bois corde ecru laine jute bleu", 9000),
    "soufflet-de-forge": ("bois cuir fer laiton", 4200),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
