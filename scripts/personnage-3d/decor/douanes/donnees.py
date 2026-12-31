"""Données du Bureau des Douanes d'Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 04 l.68-90 : la taxe des bateaux (`guichet-a-claire-voie`), les cargaisons (`fleau-a-ballots`,
`etalons-de-mesure`), l'eau-de-vie de Bretonnie et les biens confisqués (`eau-de-vie-saisie`, `ballots-sous-scelles`), les taxes du duché
(`coffre-a-claire-voie`). L'aigle de la façade (`aigle-de-pierre`), le guichet et le coffre suivent l'étude des Douanes."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.68-90",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "guichet-a-claire-voie": ("bois brun laiton argent papier cuir plume laque fer noir", 16000),
    "fleau-a-ballots": ("bois fer clair jute corde laque papier", 14000),
    "etalons-de-mesure": ("bois brun clair fer laiton ble", 14000),
    "ballots-sous-scelles": ("jute ecru corde laque papier bois bleu", 16000),
    "eau-de-vie-saisie": ("bois clair fer laque vert ble papier", 18000),
    "coffre-a-claire-voie": ("bois fer or argent jute laiton", 19000),
    "aigle-de-pierre": ("pierre", 14000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
