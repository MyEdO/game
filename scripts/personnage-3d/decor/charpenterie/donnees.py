"""Données de la Guilde des Charpentiers (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives
de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 03 l.62-66 : la façade aux volutes de feuilles entre deux grands chênes sculptés (`chene-sculpte`,
`fronton-aux-charpentiers`, `banniere-des-charpentiers`) et les chefs-d'œuvre de la Salle des Maîtres (`lambris-aux-feuilles`, `chaire-du-maitre`,
`armoire-de-maitrise`, `maquette-de-charpente`, `escalier-de-chef-d-oeuvre`), avec l'ouvrage en cours (`etabli-de-charpentier`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 l.62-66",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "chene-sculpte": ("bois clair", 38000),
    "fronton-aux-charpentiers": ("bois clair", 15500),
    "banniere-des-charpentiers": ("bois noir or", 1100),
    "lambris-aux-feuilles": ("bois clair", 15500),
    "chaire-du-maitre": ("bois clair rouge or", 12500),
    "armoire-de-maitrise": ("bois clair brun nuit laiton", 14000),
    "maquette-de-charpente": ("bois clair papier laiton noir", 2200),
    "escalier-de-chef-d-oeuvre": ("bois clair brun laiton", 7300),
    "etabli-de-charpentier": ("bois clair fer acier brun", 4300),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {m: 50 if m in RONDS else 32 for m in MATIERES}
RETRAIT = 0.0005
