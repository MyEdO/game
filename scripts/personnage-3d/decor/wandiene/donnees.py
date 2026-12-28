"""Données des bas-fonds de Wandiene, à Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 03 l.113-117 : les hautes maisons bancales qui s'épaulent (`etai-traversant`), les taudis et cabanes de
fortune (`abri-de-fortune`, `couchettes-de-paille`, `rechaud-d-argile`, `seau-sous-la-fuite`, `mur-creve`, `ballots-de-hardes`,
`natte-rapiecee`), les résistants de Guido Falck (`table-des-resistants`)."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 l.113-117",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "abri-de-fortune": ("grise jute ble rouille corde fer terre verre flamme", 16000),
    "couchettes-de-paille": ("grise ble rouille jute laine", 16000),
    "etai-traversant": ("grise fer brique ble jute", 12000),
    "rechaud-d-argile": ("terre fer braise bois flamme", 12000),
    "seau-sous-la-fuite": ("grise fer eau", 7000),
    "mur-creve": ("brique clair grise jute", 14000),
    "ballots-de-hardes": ("jute rouille laine corde ble", 14000),
    "natte-rapiecee": ("jute rouille ble corde", 8000),
    "table-des-resistants": ("grise papier noir fer laiton cire flamme bleu or cuir acier corde", 20000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
