"""Données des échoppes du Chemin du Magicien et de l'apothicairerie qui le termine (#7264, #7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans
l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 03 l.122, et les huit boutiques du prototype de la ville : le bouquiniste (`rayonnage-a-echelle`,
`comptoir-du-bouquiniste`, `table-de-livres`), l'herboriste (`sechoir-a-simples`, `rayonnage-de-simples`, `claies-a-simples`), le
faiseur de sphères (`grande-armille`, `rose-des-vents`, `ciel-etoile-au-mur`, `rayonnage-de-globes`), le copiste (`casier-a-plis`,
`table-de-copiste`, `panier-de-parchemins`, `modeles-d-ecriture`), le peseur (`meuble-a-tiroirs`, `comptoir-a-balance`), la marchande
de charmes (`mur-de-charmes`, `table-de-cristaux`), le relieur (`presse-a-relier`, `cousoir`, `cuirs-pendus`) et la tresseuse de
fleurs (`mur-de-couronnes`, `gradins-de-bouquets`, `etabli-de-tresseuse`).

L'apothicairerie vient du même chapitre, l.71-80, et des Aventures à Ubersreik I, ch. 18 l.85-107."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 l.71-80 et l.122", "Aventures à Ubersreik I, ch. 18 l.85-107", "prototype de la ville : le Chemin du Magicien")

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "rayonnage-a-echelle": ("bois cuir rouge nuit jade papier or laiton", 12000),
    "comptoir-du-bouquiniste": ("bois rouge cuir nuit papier noir laiton cire flamme", 1600),
    "table-de-livres": ("bois cuir rouge nuit jade papier", 1600),
    "sechoir-a-simples": ("bois corde vegetal violet ble fer", 18600),
    "rayonnage-de-simples": ("bois clair terre canard ble vegetal blanc jaune rougevif noir azur violet", 26600),
    "claies-a-simples": ("bois clair jute vegetal blanc jaune violet ble", 31000),
    "grande-armille": ("brun nuit laiton or canard", 5000),
    "rose-des-vents": ("laiton nuit brun", 2600),
    "ciel-etoile-au-mur": ("brun nuit or ivoire laiton", 5400),
    "rayonnage-de-globes": ("brun laiton canard verre sable jade pourpre ivoire or nuit", 8800),
    "casier-a-plis": ("clair bois papier laque ecru", 4600),
    "table-de-copiste": ("bois nuit papier noir laque plume laiton cire flamme or", 1600),
    "panier-de-parchemins": ("ble papier laque nuit", 1600),
    "modeles-d-ecriture": ("clair papier noir laque", 1200),
    "meuble-a-tiroirs": ("bois clair papier laiton terre canard ambre vert", 6000),
    "comptoir-a-balance": ("bois canard laiton rouge papier vegetal", 1800),
    "mur-de-charmes": ("brun velours or laiton ivoire canard rouge jade nuit", 7600),
    "table-de-cristaux": ("brun velours laiton jade pourpre verre ivoire or sable", 2800),
    "presse-a-relier": ("bois clair rouge cuir nuit papier fer", 1800),
    "cousoir": ("bois clair papier ecru cuir rouge fer", 1600),
    "cuirs-pendus": ("bois rouge cuir canard ocre brun fer", 1000),
    "mur-de-couronnes": ("bois vegetal ble rouge ocre blanc jaune rougevif noir azur violet rose", 23600),
    "gradins-de-bouquets": ("bois canard terre vegetal blanc jaune rougevif noir azur violet rose", 45600),
    "etabli-de-tresseuse": ("bois ble vegetal ocre rouge canard pourpre blanc jaune rose", 8600),
    "mur-de-tiroirs-d-apothicaire": ("bois brun clair laiton faience azur vert ambre verre papier jute corde jade or", 28000),
    "comptoir-d-apothicaire": ("bois jade or laiton faience azur clair vert ambre papier rouge ecru vegetal blanc jaune noir violet rose", 12600),
    "couronne-de-simples": ("bois fer corde ivoire vegetal violet ble", 15800),
    "perche-aux-simples": ("bois fer corde ivoire vegetal ble violet jaune rougevif clair", 31000),
    "bouquets-au-clou": ("bois fer corde vegetal ble violet rougevif", 10000),
    "racines-pendues": ("bois fer corde brun clair", 13000),
    "rideau-d-arriere-boutique": ("bois rouge laiton", 3400),
    "enseigne-au-mortier": ("fer laiton jade rouge or ocre vegetal blanc jaune rougevif noir", 5400),
    "guirlande-de-simples": ("fer corde vegetal blanc jaune rougevif noir azur violet rose ble", 43000),
    "jardiniere-de-simples": ("bois fer vegetal blanc jaune noir azur violet", 17200),
    "dames-jeannes": ("vert ambre clair ble papier cuivre", 3400),
    "table-a-remedes": ("bois terre braises cuivre verre ambre vert granit clair laiton jade acier ocre papier faience azur ble vegetal violet corde", 8300),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50, "tourne": 50}
# Les matériaux du nœud `tourne`, que l'immersion fait tourner sur l'axe debout du modèle (`hotes/immersion/rouages.ts`).
TOURNANTS = {"grande-armille": ("laiton", "or", "canard")}
RETRAIT = 0.0005
