"""Données des bas-fonds de Wandiene, à Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après BIU 09 l.67 : les hautes maisons bancales qui s'épaulent (`etai-traversant`), les taudis et cabanes de
fortune (`abri-de-fortune`, `couchettes-de-paille`, `rechaud-d-argile`, `seau-sous-la-fuite`, `mur-creve`, `ballots-de-hardes`,
`natte-rapiecee`), les résistants de Guido Falck (`table-des-resistants`). D'après l'étude du quartier : l'échoppe du savetier sous la
passerelle (`etabli-de-savetier`, `corde-de-souliers`), l'eau et l'ordure des ruelles (`baquets-de-ruelle`, `tas-d-ordures`,
`fumier-de-ruelle`, `planches-sur-la-boue`, `tonneau-creve`, `caisse-eventree`), le couchage et le mobilier de rebut (`grabat`, `escabeau-de-rebut`, `table-de-rebut`). D'après AU1 39 l.26 : l'échoppe sous
tentures de Jennidder Achtin (`stand-aux-tentures`)."""
from matieres import MATIERES as COMMUNES, RONDS

MATIERES = {**COMMUNES, "fange": ("cuir", "cuir-use")}

REFERENCES = ("BIU 09 l.67", "AU1 39 l.26")

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "abri-de-fortune": ("grise jute ble rouille corde fer terre verre flamme", 16000),
    "stand-aux-tentures": ("grise canard jute rouille corde sang ecru bois fer vert cire terre verre flamme", 34000),
    "couchettes-de-paille": ("grise ble rouille jute laine", 16000),
    "etai-traversant": ("grise fer brique ble jute", 12000),
    "rechaud-d-argile": ("terre fer braise bois flamme", 12000),
    "seau-sous-la-fuite": ("grise fer eau", 7000),
    "mur-creve": ("brique clair grise jute", 14000),
    "ballots-de-hardes": ("jute rouille laine corde ble", 14000),
    "natte-rapiecee": ("jute rouille ble corde", 8000),
    "table-des-resistants": ("grise papier noir fer laiton cire flamme bleu or cuir acier corde", 20000),
    "etabli-de-savetier": ("grise bois cuir brun noir fer acier laiton corde terre cire flamme", 20000),
    "corde-de-souliers": ("grise corde cuir brun noir", 16000),
    "baquets-de-ruelle": ("grise fer eau terre jute ble", 14000),
    "tas-d-ordures": ("fange grise ble terre jute rouille corde os", 20000),
    "grabat": ("grise jute laine rouille ble terre", 18000),
    "tonneau-creve": ("grise fer jute fange ble", 14000),
    "escabeau-de-rebut": ("grise corde", 4000),
    "table-de-rebut": ("grise fer jute rouille terre bois cire ble", 16000),
    "fumier-de-ruelle": ("fange ble grise", 16000),
    "planches-sur-la-boue": ("grise fange rouille", 6000),
    "caisse-eventree": ("grise ble jute rouille", 14000),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS or m == "fange" else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005
