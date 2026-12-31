"""Données de la Guilde des Médecins d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 04 l.225 : l'étude de médecins diplômés (`squelette-d-etude`, `planche-anatomique`, `vitrine-de-bocaux`),
leur salle d'opération insonorisée (`capitonnage-mural`), l'autel caché de la doctoresse Grat (`autel-du-seigneur-de-la-peste`). La
`tenue-de-medecin-de-peste` suit Nuits agitées et dures journées, p. 84 (`rough-nights-hard-days_p084_x858`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.225", "rough-nights-hard-days_p084_x858")

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "squelette-d-etude": ("bois brun fer os ombre laiton", 22000),
    "planche-anatomique": ("bois brun fer papier rouge sang os noir sable", 12000),
    "vitrine-de-bocaux": ("bois brun fer laiton verre vert ambre os sang terre cuir papier ombre", 24000),
    "tenue-de-medecin-de-peste": ("bois brun fer noir cuir verre brule", 14000),
    "autel-du-seigneur-de-la-peste": ("grise brun os ombre cuivre vert cire sang jute vegetal poil fer flamme", 22000),
    "capitonnage-mural": ("bois cuir laiton", 14000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
