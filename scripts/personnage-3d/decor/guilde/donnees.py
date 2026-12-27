"""Données de la Guilde des Marchands et de l'hôpital Saint-Bastien, à Ubersreik (#7264) : un GLB par décor de `DECORS`,
de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère.

Ce que le Livre d'Ubersreik (ch. 04 l.332-354) nomme ou suppose :

- l'hôpital Saint-Bastien, orphelinat et école : `tableau-noir`, `pupitre-d-ecolier`, `vitrine-d-histoire-naturelle` pour les
  classes, `lits-d-enfants` et `coffre-a-jouets` pour le dortoir, `cuvier-d-enfants` pour les salles de bain, `pateres-aux-petits-manteaux`
  et `tableau-des-bienfaiteurs` pour l'accueil, `bureau-aux-registres` et `octagramme-a-la-craie` pour Frederich Gewinnguter ;
- la Guilde des Marchands : `fauteuils-du-cercle` et `cote-des-cours` pour le cercle privé, `table-du-conseil`, `maquette-de-la-facade`,
  `ecus-des-quatre-maisons` et `balance-aux-echantillons` pour les salles de réunion, `etagere-aux-fromages` pour la maison Müller."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.332-354",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "tableau-noir": ("bois ardoise drap jute", 3600),
    "pupitre-d-ecolier": ("bois ardoise drap noir papier cuir rouge", 3600),
    "lits-d-enfants": ("bois ecru drap rouge bleu jute noir", 4600),
    "cuvier-d-enfants": ("bois fer eau faience ecru drap", 4600),
    "pateres-aux-petits-manteaux": ("bois rouge bleu ecru vegetal cuir", 4600),
    "vitrine-d-histoire-naturelle": ("bois verre papier vegetal os plume bleu pierre brun", 5600),
    "tableau-des-bienfaiteurs": ("brun or noir", 2600),
    "coffre-a-jouets": ("bois clair rouge bleu ecru cuir fer", 4600),
    "bureau-aux-registres": ("bois papier cuir noir laiton cire flamme fer", 5200),
    "octagramme-a-la-craie": ("sel noir cire flamme laiton cuir papier os", 4600),
    "table-du-conseil": ("brun velours cuir papier or laiton cire flamme noir", 9200),
    "fauteuils-du-cercle": ("brun cuir laiton verre ambre papier", 5200),
    "etagere-aux-fromages": ("bois cire rouge ecru fer jute", 5600),
    "maquette-de-la-facade": ("bois clair ecru ardoise papier noir corde", 5600),
    "cote-des-cours": ("bois ardoise drap papier rouge laiton jute", 3600),
    "ecus-des-quatre-maisons": ("brun rouge bleu vegetal cuir or argent ecru", 3600),
    "balance-aux-echantillons": ("bois laiton fer jute vegetal rouge bleu ecru papier", 5600),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005

# Les lettres à la craie de l'alphabet, en traits, dans un carré de côté 1.
CRAIE = {
    "A": (((0, 0), (.4, 1), (.8, 0)), ((.17, .4), (.63, .4))), "B": (((0, 0), (0, 1), (.5, .95), (.55, .7), (.45, .53), (0, .5)), ((.45, .53), (.65, .3), (.5, .03), (0, 0))),
    "C": (((.7, .82), (.4, 1), (.08, .7), (.08, .3), (.4, 0), (.7, .18)),), "8": (((.35, .52), (.08, .75), (.35, 1), (.62, .75), (.35, .52), (.05, .25), (.35, 0), (.65, .25), (.35, .52)),),
    "+": (((.1, .5), (.7, .5)), ((.4, .2), (.4, .8))), "3": (((.1, .9), (.45, 1), (.6, .76), (.3, .55), (.65, .3), (.4, 0), (.05, .12)),),
    "=": (((.1, .35), (.7, .35)), ((.1, .65), (.7, .65))), "1": (((.15, .75), (.4, 1), (.4, 0)),),
}
# Un oiseau de profil, un cheval de bois, une épée, des ciseaux de drapier, en parts de leur demi-hauteur.
CHEVAL = ((-.5, -.2), (-.55, .2), (-.35, .34), (.1, .3), (.3, .5), (.36, .85), (.5, 1), (.56, .86), (.86, .66), (.8, .5), (.6, .52), (.5, .1), (.46, -.2), (.42, -.62), (.3, -.62), (.28, -.16), (-.28, -.16), (-.34, -.62), (-.46, -.62))
EPEE = ((-.07, -.62), (.07, -.62), (.07, -.42), (.3, -.42), (.3, -.3), (.08, -.3), (.08, .78), (0, 1), (-.08, .78), (-.08, -.3), (-.3, -.3), (-.3, -.42), (-.07, -.42))
