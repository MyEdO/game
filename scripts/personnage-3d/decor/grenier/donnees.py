"""Données du Vieux Grenier à Grains et de la maison des Maîtres Meuniers, à Ubersreik (#7264) : un GLB par décor de `DECORS`,
de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère.

Ce que le Livre d'Ubersreik (ch. 04 l.342-347) nomme ou suppose :

- le seul grenier de la ville : `bac-a-grain`, `crible-a-grain`, `tremie-d-ensachage`, `sacs-de-farine`, `treuil-a-sacs` ;
- le feu qui a brûlé tous les autres, le décret et la garde : `panneau-du-decret`, `lanterne-fermee`, `seaux-a-incendie` ;
- les plaques d'argile, différentes chaque jour : `table-des-plaques`, `tableau-des-plaques` ;
- la maison de Guilde, son kiosque, son dortoir et les soirées d'Adelmann : `enseigne-des-meuniers`, `comptoir-a-farine`,
  `pateres-aux-blouses`, `restes-de-la-fete`."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.342-347",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "bac-a-grain": ("bois ble fer clair ardoise drap", 3600),
    "crible-a-grain": ("bois ble fer clair jute corde", 3600),
    "tremie-d-ensachage": ("bois farine fer jute corde clair", 3600),
    "sacs-de-farine": ("bois jute corde noir farine", 15000),
    "treuil-a-sacs": ("bois fer corde jute clair", 4600),
    "panneau-du-decret": ("bois clair noir rouge ardoise fer laque", 3600),
    "lanterne-fermee": ("bois fer verre cire flamme eau", 3600),
    "seaux-a-incendie": ("bois cuir fer corde eau sable", 5200),
    "table-des-plaques": ("bois terre clair eau faience jute ecru", 6200),
    "tableau-des-plaques": ("bois terre fer drap", 4600),
    "enseigne-des-meuniers": ("granit or bois rouge fer", 4600),
    "comptoir-a-farine": ("bois farine laiton fer terre jute corde clair", 5600),
    "pateres-aux-blouses": ("bois ecru drap jute cuir ble", 4600),
    "restes-de-la-fete": ("bois vert ambre laiton brun corde velours clair papier", 5600),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
RETRAIT = 0.0005

# Les empreintes des plaques d'argile, une par jour, en parts de leur demi-hauteur : poisson, étoile, clé de moulin, épi, cloche, lune, couronne.
EMPREINTES = (
    ((-.62, .08), (-.95, .38), (-.8, 0), (-.95, -.38), (-.62, -.08), (-.2, -.38), (.4, -.3), (.85, 0), (.4, .3), (-.2, .38)),
    ((0, .9), (.22, .28), (.86, .28), (.35, -.1), (.55, -.74), (0, -.34), (-.55, -.74), (-.35, -.1), (-.86, .28), (-.22, .28)),
    ((-.16, .9), (.16, .9), (.16, .16), (.9, .16), (.9, -.16), (.16, -.16), (.16, -.9), (-.16, -.9), (-.16, -.16), (-.9, -.16), (-.9, .16), (-.16, .16)),
    ((0, .95), (.3, .6), (.14, .45), (.42, .2), (.14, .05), (.42, -.2), (.08, -.35), (.08, -.95), (-.08, -.95), (-.08, -.35), (-.42, -.2), (-.14, .05), (-.42, .2), (-.14, .45), (-.3, .6)),
    ((-.12, .85), (.12, .85), (.42, .35), (.5, -.3), (.8, -.6), (-.8, -.6), (-.5, -.3), (-.42, .35)),
    ((.25, .85), (-.3, .72), (-.68, .3), (-.72, -.22), (-.4, -.68), (.2, -.85), (-.12, -.5), (-.24, 0), (-.1, .5)),
    ((-.85, .55), (-.4, .1), (0, .75), (.4, .1), (.85, .55), (.65, -.55), (-.65, -.55)),
)
FLAMME = ((0, .95), (.3, .45), (.24, .15), (.46, .3), (.6, -.15), (.5, -.6), (.2, -.9), (-.25, -.9), (-.55, -.55), (-.58, -.05), (-.3, .4), (-.22, .1), (-.05, .45))
