"""Données de la malepierre (#5215) : un GLB par décor `eclats-de-malepierre`, `bloc-de-malepierre`,
`fissure-de-malepierre`, `mare-empoisonnee` et `excroissance-de-chair` de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`). Illustration directrice : le dessin `svg` de chaque décor dans
`props.json`. Proportions en fraction de la primitive qui les porte (son rang dans la recette), ou en mètres là où la
table le dit, dans le repère de `gabarit.py` (x à l'est, le front de la recette vers -y, z vers le haut) ; un azimut est
un angle en degrés dans le plan du sol, de +x vers +y.

- `eclats-de-malepierre` : un cristal à pans par cylindre de la recette, penché vers le dehors, des rejets couchés à son
  pied ; des miettes semées entre eux.
- `bloc-de-malepierre` : un buisson de cristaux à pans qui s'ouvrent autour du plus grand, dressé, chacun coiffé d'une
  pointe de biais ; ils crèvent une gangue de pierre noire ; des rejets à leur pied.
- `fissure-de-malepierre` : une fente en ligne brisée qui court sur la boîte longue de la recette et deux branches sur
  les autres, de malepierre entre deux lèvres de pierre noire ; un cristal à chaque cylindre, des rejets sur la fente.
- `mare-empoisonnee` : une nappe au bord lobé, sur un liseré de pierre noire ; à sa surface, des traînées de malepierre
  en arc et des bulles crevées, en anneaux.
- `excroissance-de-chair` : une masse de chair en lobes soudés ; une gueule d'ombre aux dents d'os, quatre yeux, le
  grand au front ; des pustules ; un tentacule dressé, le bout enroulé, et deux au sol, à la place des cylindres de la recette.

Partie émissive : le nœud `emet` (`NOEUD_EMISSIF` de `gabarit.py`) du bloc porte ses cristaux ; aucune autre recette de
la famille n'a de primitive `emet`.

Écarts aux recettes, tenus dans leur enveloppe. `bloc-de-malepierre` : la gangue est une motte et non une boîte.
`mare-empoisonnee` : l'enveloppe n'a que 12 mm de haut, les traînées et les bulles affleurent.

Matières : celles des recettes, sauf la gangue du bloc, les lèvres de la fissure et le liseré de la mare, de
`pierre-chaos`, noire comme au dessin, là où la recette du bloc nomme `pierre-atre` et où les autres n'en nomment
aucune ; la nappe de la mare est de `chitine`, noire et luisante, sous ses traînées de `malepierre`, l'`eau-dormante` de sa
recette se rendant bleue ; la masse de l'excroissance est de `toile-chaos`, violacée comme au dessin, la `peau-morte` de
sa recette se rendant beige ; elle ajoute l'`os` de ses dents et du blanc de ses yeux, l'`ombre` de sa gueule et de ses
pupilles, le `sang-repandu` de ses pustules et de ses iris. Le catalogue n'a ni chair corrompue, ni eau empoisonnée. Aucun emplacement de
palette ne nomme la pierre, la peau, l'os ni l'eau : ils prennent `corps` ; la malepierre, le sang et l'ombre,
`accent`."""

REFERENCES = ("dessin `svg` de la fiche dans `src/data/props.json`",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
MALEPIERRE = {"malepierre": ("accent", "malepierre")}
NOIRE = {"pierre": ("corps", "pierre-chaos")}
MATERIAUX = {
    "eclats-de-malepierre": MALEPIERRE,
    "bloc-de-malepierre": {**NOIRE, **MALEPIERRE},
    "fissure-de-malepierre": {**NOIRE, **MALEPIERRE},
    "mare-empoisonnee": {**NOIRE, "eau": ("corps", "chitine"), **MALEPIERRE},
    "excroissance-de-chair": {"peau": ("corps", "toile-chaos"), "os": ("corps", "os"), "ombre": ("accent", "ombre"),
                              "sang": ("accent", "sang-repandu")},
}

BUDGET_TRIANGLES = {"eclats-de-malepierre": 700, "bloc-de-malepierre": 700, "fissure-de-malepierre": 700,
                    "mare-empoisonnee": 1400, "excroissance-de-chair": 6000}

ANGLE_LISSE = {"malepierre": 10, "emet": 10, "pierre": 20, "eau": 60, "peau": 60, "os": 50, "ombre": 50, "sang": 60}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud : un cristal et la pierre
gardent leurs pans, une chair, une nappe et un œil sont ronds."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

# Cristal (`modele.cristal`) : `cotes` et `bosse` de sa section (`geometrie.bosselee`) ; `profil` : part de sa
# longueur, part de son rayon ; `biais` : ce dont sa pointe s'écarte de son axe (fraction de son rayon, tirée).
CRISTAL = {"cotes": 5, "bosse": (0.80, 1.0), "profil": ((0.0, 0.80), (0.70, 1.0)), "biais": 0.45}

# Rejets (`modele.rejets`) au pied d'un cristal : leur `nombre` (tiré) ; leur `longueur` et leur `rayon`, en fractions
# de ceux du cristal (tirés) ; `ouvre` : la part d'un cap tiré ajoutée au sens du cristal ; `monte` : la part de leur
# longueur qui monte (tirée) ; `depart` : leur pied, en rayons du cristal depuis le sien.
REJETS = {"nombre": (1, 2), "longueur": (0.32, 0.55), "rayon": (0.40, 0.60), "ouvre": 0.8, "monte": (0.35, 0.75),
          "depart": 0.5}

# Éclats : `penche` : ce dont la cime d'un cristal s'écarte de son pied vers le dehors (fraction de sa longueur) ;
# `rayon` : part de celui de son cylindre ; `miettes` : leur nombre, leur demi-côté (m, tiré) et leur hauteur (en
# demi-côtés, tirée), la part de la portée sous l'enveloppe où elles tombent (tirée), leur dévers.
ECLATS = {"penche": 0.22, "rayon": 1.15, "miettes": (12, (0.012, 0.024), (0.8, 1.6), (0.15, 0.85), 0.4)}

# Bloc : rang de la gangue, du grand cristal et des autres dans la recette ; `penche` et `rayon` comme `ECLATS` ;
# `rejets` : la taille des rejets (part de celle de `REJETS`) ;
# `roches` : les mottes de la gangue, chacune sa place (en demi-côtés de la boîte), son rayon (part du plus petit
# demi-côté) et sa hauteur (part de celle de la boîte) ; `roche` : leur section (`geometrie.bosselee`), leur profil.
BLOC = {
    "gangue": 0, "grand": 1, "cristaux": (2, 3, 4, 5, 6, 7), "penche": 0.20, "rayon": 1.05, "rejets": 0.5,
    "roches": (((-0.38, 0.10), 0.92, 1.0), ((0.36, -0.12), 0.95, 0.9), ((-0.05, -0.30), 0.80, 0.7),
               ((0.08, 0.34), 0.80, 0.8)),
    "roche": {"cotes": 8, "bosse": (0.72, 1.0), "profil": ((0.0, 1.0), (0.45, 0.88), (0.85, 0.62))},
}

# Fissure : rangs des trois boîtes de la recette ; des cylindres des cristaux. `coudes` : les points de la ligne brisée
# d'une fente (part de la demi-longueur de sa boîte, écart en travers en fractions de sa longueur, demi-largeur de la
# malepierre en fractions de sa largeur), d'un bout à l'autre ; `levre` : largeur d'une lèvre (fraction de la largeur de
# la boîte), sa part aux deux bouts, ses hauteurs au dedans et au dehors (parts de la hauteur de la boîte) ; `lit` :
# hauteur de la malepierre (part de la même) ; `rejets` : sur la fente longue, leur part de sa demi-longueur, leur
# hauteur et leur rayon (fractions de ceux d'un cylindre de la recette) ; `devers` : l'écart de leur cime (fraction de
# leur hauteur).
FISSURE = {
    "fentes": (0, 1, 2), "cristaux": (3, 4),
    "coudes": (
        ((-1.0, 0.012, 0.05), (-0.80, -0.022, 0.30), (-0.55, -0.010, 0.55), (-0.38, 0.045, 0.62), (-0.12, 0.0, 0.80),
         (0.10, -0.040, 0.70), (0.35, 0.028, 0.62), (0.55, 0.010, 0.55), (0.72, -0.026, 0.38), (1.0, 0.010, 0.05)),
        ((-1.0, 0.02, 0.62), (-0.40, 0.10, 0.50), (0.05, -0.08, 0.45), (0.50, 0.08, 0.32), (1.0, -0.05, 0.05)),
        ((-1.0, 0.02, 0.62), (-0.45, 0.12, 0.50), (0.0, -0.10, 0.48), (0.45, 0.06, 0.32), (1.0, -0.08, 0.05)),
    ),
    "levre": (0.55, 0.2, (1.0, 0.2)), "lit": 0.75,
    "rejets": ((-0.12, 0.9, 0.8), (0.10, 0.45, 0.7), (0.50, 0.70, 0.75), (-0.62, 0.40, 0.6)), "devers": 0.4,
}

# Mare : rang du grand disque de la recette, au centre. `cotes` de son bord ; `lobes` : (nombre au tour, poids) et
# `creux`, la part de la portée qu'ils ôtent au plus ; `portee` : part de la portée sous l'enveloppe que garde le
# liseré, puis la nappe ; `rive` : le retrait de leur dessus ; `hauteurs` : du liseré, de la nappe, d'une traînée et d'un
# anneau (parts de la hauteur du disque) ; `trainees` : le centre (m), le rayon (m), l'azimut du milieu et la
# demi-ouverture (degrés) de chaque arc, sa demi-largeur au milieu (m) ; `pas` : ses tronçons ; `bulles` : le centre et
# le rayon (m) de chaque anneau ; `anneau` : le rayon de son dedans (part du sien), ses côtés.
MARE = {
    "disque": 0, "cotes": 40, "lobes": ((3, 0.45), (5, 0.35), (7, 0.20)), "creux": 0.16, "portee": (0.97, 0.90),
    "rive": 0.02, "hauteurs": (0.45, 0.62, 0.96),
    "trainees": (((-0.15, 0.32), 0.42, 262, 48, 0.030), ((0.18, -0.84), 0.46, 95, 40, 0.036),
                 ((0.46, 0.24), 0.22, 235, 60, 0.022), ((-0.42, -0.16), 0.20, 70, 60, 0.024)),
    "pas": 8,
    "bulles": (((-0.10, 0.02), 0.055), ((0.32, -0.18), 0.042), ((-0.42, -0.26), 0.036), ((0.14, -0.40), 0.030),
               ((0.52, -0.32), 0.026), ((-0.28, 0.24), 0.030)),
    "anneau": (0.55, 10),
}

# Excroissance, en mètres.
# `lobes` (`modele.lobe`) : centre, demi-axes ; `taille` : méridiens, parallèles ; `peau` : l'écart tiré de chaque
# sommet (fraction du rayon), le nombre de sillons au tour et leur creux ; `lisse` : la même, d'un lobe sans relief.
# `gueule` : centre, demi-axes de l'ombre ; `levre` : son bourrelet, côtés de son tour et de sa section, rayon ;
# `dents` : par rangée, leur sens, leurs places (part de la demi-largeur), leur demi-côté et leur longueur (fractions de
# la demi-hauteur, puis du demi-côté).
# `yeux` : centre, rayon, azimut et site du regard ; `oeil` : par calotte (`modele.calotte`), matériau, demi-largeur,
# demi-hauteur, base et sommet (parts du rayon), côtés ; `paupiere` : place, rayon, brin (parts du rayon), segments.
# `pustules` : lobe, azimut, site, rayon.
# `tentacules` : leurs points, leurs rayons au pied et au bout ; `membre` : côtés, points par tronçon.
LISSE = (0.0, 1, 0.0)
EXCROISSANCE = {
    "taille": (17, 11), "peau": (0.015, 5, 0.07),
    "lobes": (((0.0, 0.0, 0.22), (0.545, 0.52, 0.30)), ((-0.20, -0.16, 0.38), (0.34, 0.32, 0.32)),
              ((0.22, -0.06, 0.40), (0.32, 0.36, 0.32)), ((-0.06, 0.10, 0.52), (0.36, 0.32, 0.30)),
              ((0.24, 0.10, 0.52), (0.24, 0.24, 0.22)), ((-0.34, 0.16, 0.22), (0.24, 0.26, 0.22)),
              ((0.36, 0.18, 0.20), (0.22, 0.24, 0.20))),
    "gueule": ((0.10, -0.44, 0.28), (0.165, 0.07, 0.115), (14, 7), LISSE), "levre": (20, 6, 0.030),
    "dents": ((1, (-0.62, -0.32, 0.0, 0.32, 0.62), 0.20, 4.0), (-1, (-0.46, -0.16, 0.16, 0.46), 0.20, 3.8)),
    "yeux": (((-0.20, -0.34, 0.52), 0.115, -98, 8), ((0.16, -0.26, 0.68), 0.075, -70, 15),
             ((0.44, -0.26, 0.40), 0.055, -35, 10), ((-0.50, -0.20, 0.34), 0.050, -150, 5)),
    "oeil": (("os", 1.0, 1.0, 0.0, 1.0, 14), ("sang", 0.62, 0.62, 0.60, 1.10, 12), ("ombre", 0.21, 0.52, 0.80, 1.18, 8)),
    "paupiere": (0.15, 1.05, 0.22, (14, 6)),
    "pustules": ((0, -140, 5, 0.034), (0, -62, -8, 0.036), (0, -20, 12, 0.032), (0, 40, 15, 0.040), (0, 110, 10, 0.036),
                 (0, 170, 12, 0.034), (3, 60, 10, 0.034), (3, 150, 15, 0.030), (2, -25, 30, 0.030), (4, 0, 25, 0.026),
                 (4, 70, 30, 0.026)),
    "pustule": (8, 5),
    "tentacules": (
        (((-0.02, 0.10, 0.66), (0.02, 0.08, 0.80), (-0.02, 0.06, 0.92), (0.06, 0.05, 0.985), (0.15, 0.05, 0.94),
          (0.14, 0.05, 0.86), (0.08, 0.05, 0.86)), (0.085, 0.020)),
        (((-0.36, -0.05, 0.10), (-0.58, -0.06, 0.05), (-0.70, -0.03, 0.12), (-0.715, 0.0, 0.27), (-0.68, 0.02, 0.41),
          (-0.61, 0.02, 0.44), (-0.58, 0.02, 0.36)), (0.075, 0.020)),
        (((0.36, -0.08, 0.10), (0.56, -0.10, 0.05), (0.68, -0.07, 0.09), (0.725, -0.05, 0.20), (0.70, -0.05, 0.33),
          (0.63, -0.05, 0.36), (0.60, -0.05, 0.29)), (0.065, 0.018)),
    ),
    "membre": (8, 3),
}
