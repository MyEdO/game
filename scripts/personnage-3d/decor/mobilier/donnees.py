"""Données du mobilier selon la bourse de la maison (#7264) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans
l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

Chaque meuble courant d'Ubersreik existe en version de pauvre, de bourgeois et de riche ; celle de bourgeois est le décor
déjà là (`coffre`, `armoire`, `chaise`…), celles-ci l'encadrent :

- de pauvre, en planches, en corde et en paille : `coffre-de-planches`, `armoire-de-planches`, `etagere-de-planches`,
  `chaise-paillee`, `tabouret-a-trois-pieds`, `banc-de-rondin`, `lit-de-planches`, `table-a-treteaux`, `bureau-de-planches`,
  `roue-aux-bougies`, `chandelle-au-clou` ;
- de riche, en noyer tourné, en laiton et en velours : `coffre-sculpte`, `armoire-a-corniche`, `bibliotheque-a-fronton`,
  `chaise-a-haut-dossier`, `tabouret-de-velours`, `banc-a-dossier`, `lit-a-colonnettes`, `lit-double-a-colonnettes`,
  `table-a-balustres`, `bureau-a-caissons`, `lustre-de-laiton`, `applique-au-miroir`, `miroir-dore` ;
- et ce qui n'a pas de rang mais lassait à force d'être seul : `coffre-peint`, `caisse-a-claire-voie`, `tonneau-ouvert`,
  `table-ronde-2-bancs`, `portrait-de-dame`, `portrait-d-ancien`, `paysage-au-mur`, `nature-morte-au-mur`."""
from matieres import MATIERES, RONDS

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "coffre-de-planches": ("clair corde fer jute", 1200),
    "coffre-peint": ("email laque faience fer or", 1600),
    "coffre-sculpte": ("brun laiton or", 3800),
    "armoire-de-planches": ("clair fer jute drap", 1000),
    "armoire-a-corniche": ("brun laiton or", 2400),
    "etagere-de-planches": ("clair terre jute corde ble vert", 2000),
    "bibliotheque-a-fronton": ("brun or cuir rouge nuit jade papier", 5400),
    "chaise-paillee": ("clair ble", 800),
    "chaise-a-haut-dossier": ("brun velours laiton", 2600),
    "tabouret-a-trois-pieds": ("clair", 1600),
    "tabouret-de-velours": ("brun velours laiton", 2200),
    "banc-de-rondin": ("clair bois", 2400),
    "table-ronde-2-bancs": ("bois fer", 5000),
    "banc-a-dossier": ("brun velours", 2800),
    "lit-de-planches": ("clair ble jute laine corde", 2800),
    "lit-a-colonnettes": ("brun ecru velours or drap", 3600),
    "lit-double-a-colonnettes": ("brun ecru nuit or drap", 4000),
    "table-a-treteaux": ("clair terre", 1900),
    "table-a-balustres": ("brun velours or argent verre", 3600),
    "bureau-de-planches": ("clair papier noir cire sel terre", 1600),
    "bureau-a-caissons": ("brun laiton cuir papier noir sel cire rouge", 3000),
    "roue-aux-bougies": ("bois fer corde cire flamme", 3600),
    "lustre-de-laiton": ("laiton cire flamme", 4400),
    "chandelle-au-clou": ("clair fer argent cire flamme", 600),
    "applique-au-miroir": ("laiton argent cire flamme", 1800),
    "miroir-dore": ("or argent brun", 1800),
    "caisse-a-claire-voie": ("clair ble vegetal fer", 3600),
    "tonneau-ouvert": ("bois fer rouge vegetal", 4400),
    "portrait-de-dame": ("or nuit ivoire velours ecru cuir laiton", 2000),
    "portrait-d-ancien": ("brun or noir ivoire ecru rouge laine", 1800),
    "paysage-au-mur": ("or bleu vegetal farine ecru canard bois cendre", 1800),
    "nature-morte-au-mur": ("brun or noir rouge vegetal argent ocre ecru", 1200),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
