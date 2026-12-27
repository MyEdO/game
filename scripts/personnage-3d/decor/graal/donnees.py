"""Données de la Chapelle du Graal d'Ubersreik (#7264) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans
l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

- les légendes, peintes à même les planches d'une travée sous son linteau : `fresque-de-la-dame`, `fresque-du-chevalier`,
  `fresque-au-destrier`, `fresque-du-serment`, `fresque-au-navire`, `fresque-au-cerf`, `fresque-au-siege` ;
- les bois sculptés : `poteau-aux-ecussons`, `poteau-a-l-encensoir`, `pilier-du-graal`, `frise-aux-lys`, `panneau-sculpte`, `volets-du-graal` ;
- l'autel et ses cierges : `autel-du-graal`, `ecu-aux-fleches`, `cierge-sur-socle`, `cierge-eteint`, `table-aux-cierges`, `gobelet-terni` ;
- les armes et les morts : `ecu-a-l-epee`, `ossuaire-des-prisonniers`, `casque-aux-offrandes`."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.91-99", "Aventures à Ubersreik II, ch. 05 l.234-262", "image a-guide-to-ubersreik_p028_x334")

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "fresque-de-la-dame": ("blanchi brun rouille pbleu por pvert pbrun noir acier bronze", 16400),
    "fresque-du-chevalier": ("blanchi brun rouille pbleu por pvert pgris pbrun noir", 15900),
    "fresque-au-destrier": ("blanchi brun rouille pgris por psuie pbrun", 7700),
    "fresque-du-serment": ("blanchi brun rouille pbleu por pvert pgris pbrun", 9600),
    "fresque-au-navire": ("blanchi brun rouille pbleu por pbrun", 5800),
    "fresque-au-cerf": ("blanchi brun rouille por pvert pbrun noir", 10400),
    "fresque-au-siege": ("blanchi brun rouille pbleu por pvert pgris pbrun noir", 6700),
    "poteau-aux-ecussons": ("grise clair brun sable rouille pgris corde brule fer", 6200),
    "poteau-a-l-encensoir": ("grise clair brun sable rouille pgris corde fer laiton", 4400),
    "pilier-du-graal": ("grise clair brun sable rouille pgris corde fer", 4600),
    "frise-aux-lys": ("clair brun", 2600),
    "panneau-sculpte": ("clair brun", 2300),
    "volets-du-graal": ("grise brun fer", 500),
    "autel-du-graal": ("granit pierre rouille or ambree flamme fer noir vegetal", 11500),
    "ecu-aux-fleches": ("rouille bronze pvert blanchi bois ecru plume fer", 1600),
    "cierge-sur-socle": ("granit bois fer ambree flamme noir", 4200),
    "cierge-eteint": ("granit bois fer ambree noir", 4200),
    "table-aux-cierges": ("bois fer ambree flamme noir", 14500),
    "gobelet-terni": ("bronze fer", 500),
    "ecu-a-l-epee": ("acier bronze", 1800),
    "ossuaire-des-prisonniers": ("clair brun os ambree brule", 37700),
    "casque-aux-offrandes": ("bois acier or plume noir", 1300),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "cire": 70, "ambree": 70, "emet": 50}
RETRAIT = 0.0005
