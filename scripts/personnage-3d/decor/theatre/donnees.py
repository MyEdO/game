"""Données du Théâtre des Variétés d'Ubersreik (#7264) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans
l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front, la salle devant.

D'après le Livre d'Ubersreik, ch. 04 l.283-290 (« immense théâtre à la tiléenne », ses fauteuils de parterre et de balcon, ses deux
loges, son tableau noir) et la salle du prototype de la ville : la scène (`plateau-de-scene`, `rampe-de-chandelles`, `rideau-rouge`,
`toile-de-fond`, `chassis-de-coulisse`, `cadre-de-scene`), la salle (`rang-de-fauteuils`, `gradin-de-balcon`, `gradin-de-balcon-haut`,
`colonne-de-balcon`, `appui-de-velours`, `loge-d-apparat`), l'entrée (`guichet-du-theatre`, `affiches-de-theatre`, `tableau-des-varietes`, `masque-dore`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.283-290", "Livre d’Ubersreik, ch. 08 l.113", "prototype de la ville : le Théâtre des Variétés")

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "plateau-de-scene": ("bois brun rouge or noir", 2100),
    "rampe-de-chandelles": ("bois laiton or cire flamme", 5000),
    "rideau-rouge": ("rouge or brun velours", 13500),
    "toile-de-fond": ("nuit violet pourpre ardoise or jaune rouge bois", 6900),
    "chassis-de-coulisse": ("bois terre jaune ardoise vegetal noir ecru brun", 1200),
    "rang-de-fauteuils": ("brun velours or laiton", 3500),
    "appui-de-velours": ("brun velours or", 3400),
    "loge-d-apparat": ("brun velours rouge or laiton", 6700),
    "gradin-de-balcon": ("bois brun laiton", 900),
    "gradin-de-balcon-haut": ("bois brun laiton", 900),
    "colonne-de-balcon": ("brun or", 1800),
    "cadre-de-scene": ("bois brun or rouge jade noir", 14000),
    "tableau-des-varietes": ("clair ardoise fer ecru jaune", 30000),
    "masque-dore": ("bois or acier noir rouge laque fer", 3500),
    "guichet-du-theatre": ("bois brun rouge or laiton papier noir", 1800),
    "affiches-de-theatre": ("bois papier noir rouge nuit or laque ecru", 2100),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
