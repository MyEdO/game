"""Données des arbres (#4335) : un GLB par décor `arbre`, `grand-chene`, `grand-hetre`, `tilleul`, `bouleau`,
`epicea`, `pommier`, `aubepine`, `hetre`, `orme`, `saule`, `pin`, `arbre-mort`, `souche`,
`buisson`, `arbre-mutant`, `racines-tentacules`, `ronces-noires`, `fromager`, `paletuvier` et `racines-etrangleuses` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`). Aucune illustration au
corpus, hors le dessin `svg` d'`arbre-mutant`, `racines-tentacules` et `ronces-noires` dans `props.json`, qui les dirige : proportions d'adaptation, en mètres dans le repère de `gabarit.py` (x à l'est, le front de la recette vers -y,
z vers le haut, origine à l'ancre) ; un azimut est un angle en degrés dans le plan du sol, de +x vers +y.

- `arbre` : le chêne, un feuillu élancé (l'enveloppe monte à 4,5 m pour 0,95 m de rayon). Tronc à section lobée, évasé
  au pied en contreforts de racines, qui se prolonge en flèche ; quatre charpentières le quittent sous le houppier et
  montent en arc, chacune vers une grande masse de feuillage, et portent des rameaux à masses plus petites ; la flèche
  porte les masses hautes et la cime. Les masses sont séparées : le bois se voit dessous et entre elles.
- `grand-chene` : le chêne de parc, deux fois plus haut et presque quatre fois plus large : fût court et large, six charpentières étagées, un
  dôme de 3,5 m de rayon posé à 3 m du sol.
- `grand-hetre`, `tilleul`, `bouleau`, `epicea`, `pommier`, `aubepine` (#7264) : les arbres de la campagne à leur taille, bâtis par
  étages de charpentières (`etages`). Le hêtre, un dôme de 12 m sur un fût gris ; le tilleul, un œuf plein qui descend bas ;
  le bouleau, un houppier clair et fuselé ; l'épicéa, neuf étages de branches qui retombent, de plus en plus courts ; le
  pommier, une boule sur un fût court ; l'aubépine, un fourré arrondi presque au sol.
- `hetre` : fût droit, lisse et gris, nu jusqu'à 2,2 m ; des charpentières dressées, serrées contre la flèche ; un
  houppier ovoïde haut (de 2,3 à 5,3 m) et dense, ses masses hautes et jointives, le bois caché.
- `orme` : en vase. Fût trapu qui se divise vers 1,8 m en charpentières dressées puis ouvertes, nues sur deux mètres ;
  le houppier est en haut, large et plat (0,95 m de rayon de 3,6 à 4,4 m), ses masses basses et étalées.
- `saule` : le saule pleureur. Fût épais et court, cinq charpentières en arc qui s'ouvrent vers 2 m ; chaque masse de
  feuillage, au dessous étiré quatre fois et demie plus bas que son dessus, retombe en rideau sous le bout du bois qui la
  porte, jusque sous le houppier, dans le cône que l'enveloppe laisse entre le pied du fût et le bas du feuillage.
- `pin` : long fût nu, roux, à moignons de branches mortes ; houppier court, en trois plateaux d'aiguilles séparés, le
  fût visible entre eux, portés par des branches presque horizontales.
- `arbre-mort` : un chicot. Tronc vrillé qui garde au pied des lanières d'écorce, creusé d'une cavité, fourchu : une
  branche maîtresse cassée net et un bras qui part vers l'est et se redresse, des branches secondaires en lignes
  brisées, des moignons, deux racines hors de terre.
- `souche` : le pied d'un arbre abattu. Fût à contreforts, coupe en gradins vers un cœur creusé, fendue de gerces,
  entaille d'abattage d'un côté et charnière d'éclats arrachés à sa lèvre, racines qui plongent.
- `buisson` : une touffe de masses de feuillage inégales portées par des tiges qui se voient à la base.
- `arbre-mutant` : un chicot noir, tordu en S, un visage au tronc : trois yeux d'os à pupille fendue, une gueule
  d'ombre à dents, chacun cerné d'un bourrelet ; des branches en bras, leurs bouts crochus ; des racines qui rampent.
- `racines-tentacules` : une masse ronde à demi enfouie, un œil au front ; huit tentacules effilés qui rampent, ceux
  que l'enveloppe laisse monter se dressent, le bout enroulé.
- `ronces-noires` : un dôme de tiges en arc d'un bord à l'autre, hérissées d'épines, sur une masse d'ombre ; des baies.
- `fromager` : le géant de la canopée. Fût gris, droit et nu sur huit mètres, à quatre contreforts en lames minces ; le
  houppier, tout en haut, est un parasol à deux étages d'où pendent des lianes.
- `paletuvier` : l'arbre de la mangrove, dressé hors de l'eau sur ses racines échasses en arceaux, le fût pris entre
  elles à mi-hauteur, le houppier rond et dense.
- `racines-etrangleuses` : un figuier étrangleur assis sur le socle d'un temple : la maçonnerie harpée et sa porte
  d'ombre, les racines qui coulent du fût, passent l'arête du socle et descendent le long de ses murs jusqu'au sol.

Matières : celles des recettes : `ecorce` pour le chêne et l'orme, `ecorce-hetre`, grise et lisse, `ecorce-pin`, rousse,
en plaques, `bois-mort` pour l'arbre mort et la souche. Le buisson prend `ecorce`, que sa recette ne nomme pas, pour
ses tiges. Les trois décors corrompus gardent la `pierre-chaos` de leur recette, noire, et prennent `os` et `ombre` pour
leurs yeux et leur gueule, `ombre`, `corne` et `chapeau-rouge` pour le dedans, les épines et les baies des ronces, que
leurs recettes ne nomment pas. Le catalogue n'a pas d'aiguilles : celles du pin prennent `feuillage`, la seule matière végétale.

Saisons (`SELON`, par décor et par saison de `src/data/weather.json`) : la couleur que prend l'emplacement `vegetal`,
qui teint la texture neutre du feuillage ; l'été, sans entrée, est le feuillage tel que bâti ; l'hiver, sans palette,
cache le feuillage des `CADUCS` et montre leur ramure nue (`modele.py`)."""

REFERENCES = ("dessin `svg` de la fiche dans `src/data/props.json`", "aucune illustration au corpus")

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
NOIR = {"ecorce": ("bois", "pierre-chaos")}
REGARD = {"os": ("corps", "os"), "ombre": ("accent", "ombre")}
MATERIAUX = {
    "arbre": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "grand-chene": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "hetre": {"ecorce": ("bois", "ecorce-hetre"), "feuillage": ("vegetal", "feuillage")},
    "grand-hetre": {"ecorce": ("bois", "ecorce-hetre"), "feuillage": ("vegetal", "feuillage")},
    "tilleul": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "bouleau": {"ecorce": ("bois", "ecorce-hetre"), "feuillage": ("vegetal", "feuillage")},
    "epicea": {"ecorce": ("bois", "ecorce-pin"), "feuillage": ("vegetal", "feuillage")},
    "pommier": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "aubepine": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "orme": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "saule": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "pin": {"ecorce": ("bois", "ecorce-pin"), "feuillage": ("vegetal", "feuillage")},
    "arbre-mort": {"bois-mort": ("bois", "bois-mort")},
    "souche": {"bois-mort": ("bois", "bois-mort")},
    "buisson": {"tiges": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "arbre-mutant": {**NOIR, **REGARD},
    "racines-tentacules": {**NOIR, **REGARD},
    "ronces-noires": {**NOIR, "ombre": ("accent", "ombre"), "epine": ("accent", "corne"), "baie": ("accent", "chapeau-rouge")},
    "fromager": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "paletuvier": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage"), "bois-mort": ("bois", "bois-mort")},
    "racines-etrangleuses": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage"), "pierre": ("corps", "pierre-atre"),
                             "ombre": ("accent", "ombre")},
}

CADUCS = ("arbre", "grand-chene", "grand-hetre", "tilleul", "bouleau", "pommier", "aubepine", "hetre", "orme", "saule", "buisson")
"""Les décors qui perdent leurs feuilles en hiver."""

SELON = {
    "arbre": {"printemps": {"palette": {"vegetal": "#68a23e"}}, "automne": {"palette": {"vegetal": "#8c5229"}}, "hiver": {}},
    "grand-chene": {"printemps": {"palette": {"vegetal": "#68a23e"}}, "automne": {"palette": {"vegetal": "#8c5229"}}, "hiver": {}},
    "grand-hetre": {"printemps": {"palette": {"vegetal": "#74ac44"}}, "automne": {"palette": {"vegetal": "#b8642a"}}, "hiver": {}},
    "tilleul": {"printemps": {"palette": {"vegetal": "#7cb04a"}}, "automne": {"palette": {"vegetal": "#cfa232"}}, "hiver": {}},
    "bouleau": {"printemps": {"palette": {"vegetal": "#8cba56"}}, "automne": {"palette": {"vegetal": "#d8b23c"}}, "hiver": {}},
    "pommier": {"printemps": {"palette": {"vegetal": "#d8b8b4"}}, "automne": {"palette": {"vegetal": "#a8742e"}}, "hiver": {}},
    "aubepine": {"printemps": {"palette": {"vegetal": "#d4d6c4"}}, "automne": {"palette": {"vegetal": "#8a3a26"}}, "hiver": {}},
    "hetre": {"printemps": {"palette": {"vegetal": "#74ac44"}}, "automne": {"palette": {"vegetal": "#b8642a"}}, "hiver": {}},
    "orme": {"printemps": {"palette": {"vegetal": "#62a03a"}}, "automne": {"palette": {"vegetal": "#d8ac34"}}, "hiver": {}},
    "saule": {"printemps": {"palette": {"vegetal": "#8fb84a"}}, "automne": {"palette": {"vegetal": "#c9b13a"}}, "hiver": {}},
    "buisson": {"printemps": {"palette": {"vegetal": "#5e9c42"}}, "automne": {"palette": {"vegetal": "#7a2422"}}, "hiver": {}},
}

# Triangles montrés à la fois : d'un décor caduc, la plus lourde de ses deux tenues, en feuilles ou en ramure d'hiver.
BUDGET_TRIANGLES = {"arbre": 4000, "grand-chene": 9500, "grand-hetre": 19000, "tilleul": 19000, "bouleau": 19000, "epicea": 19000, "pommier": 12000, "aubepine": 12000, "hetre": 4000, "orme": 4000, "saule": 6000, "pin": 4000, "arbre-mort": 1500, "souche": 1200, "buisson": 2000,
                    "arbre-mutant": 3000, "racines-tentacules": 2200, "ronces-noires": 5000,
                    "fromager": 5000, "paletuvier": 5000, "racines-etrangleuses": 9000}

ANGLE_LISSE = {"ecorce": 40, "bois-mort": 40, "tiges": 40, "feuillage": 5, "pierre": 20, "os": 60, "ombre": 60, "epine": 30, "baie": 60}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`) : le feuillage reste facetté."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

# Section d'une branche : côtés ; écart de rayon propre à chaque côté sur toute la longueur (stries) et à chaque sommet
# (grain), en fraction du rayon ; vrille des stries (rad/m) ; anneaux par tronçon du chemin (pas) ; écart latéral (m) des
# anneaux intercalés, qui brise la courbe ; longueur de la pointe (fois le dernier rayon).
SECTIONS = {
    "tronc": {"cotes": 10, "stries": 0.12, "grain": 0.04, "torsion": 0.5, "pas": 2, "ecart": 0.0, "pointe": 2.0},
    "tronc-lisse": {"cotes": 12, "stries": 0.025, "grain": 0.012, "torsion": 0.0, "pas": 2, "ecart": 0.0, "pointe": 2.0},
    "tronc-de-pin": {"cotes": 9, "stries": 0.10, "grain": 0.05, "torsion": 0.3, "pas": 2, "ecart": 0.0, "pointe": 2.0},
    "charpentiere": {"cotes": 6, "stries": 0.10, "grain": 0.05, "torsion": 0.0, "pas": 2, "ecart": 0.012, "pointe": 2.0},
    "rameau": {"cotes": 4, "stries": 0.0, "grain": 0.08, "torsion": 0.0, "pas": 1, "ecart": 0.0, "pointe": 3.0},
    "tronc-mort": {"cotes": 10, "stries": 0.20, "grain": 0.05, "torsion": 1.5, "pas": 4, "ecart": 0.0, "pointe": 1.0},
    "branche-morte": {"cotes": 6, "stries": 0.14, "grain": 0.07, "torsion": 0.8, "pas": 2, "ecart": 0.022, "pointe": 4.0},
    "racine": {"cotes": 6, "stries": 0.15, "grain": 0.07, "torsion": 0.0, "pas": 2, "ecart": 0.012, "pointe": 2.5},
    "tige": {"cotes": 4, "stries": 0.0, "grain": 0.10, "torsion": 0.0, "pas": 2, "ecart": 0.012, "pointe": 2.0},
    "tentacule": {"cotes": 7, "stries": 0.05, "grain": 0.03, "torsion": 0.0, "pas": 3, "ecart": 0.0, "pointe": 1.5},
    "ronce": {"cotes": 5, "stries": 0.10, "grain": 0.05, "torsion": 0.0, "pas": 2, "ecart": 0.010, "pointe": 1.0},
    "tronc-a-lames": {"cotes": 20, "stries": 0.05, "grain": 0.02, "torsion": 0.0, "pas": 2, "ecart": 0.0, "pointe": 2.0},
    "echasse": {"cotes": 6, "stries": 0.10, "grain": 0.06, "torsion": 0.0, "pas": 3, "ecart": 0.010, "pointe": 1.5},
}

CASSURE = ((0.25, 1.6), 0.55, 1.2)
"""Le bout cassé d'une branche morte, en fractions de son dernier rayon : hauteurs des éclats du bord, rayon de la paroi
intérieure, profondeur du fond."""

MOIGNON = ((0.5, 0.3), (1.0, 0.8, 0.6))
"""Le moignon d'une branche morte sur un fût : son coude (part de sa longueur, part de sa montée), et sa section à ses
trois points (fractions du rayon de son départ)."""

# Ramure d'hiver d'une masse de feuillage, en fractions de sa taille : brindilles par mètre de taille et leur minimum,
# côtés de leur section ; élévation (degrés) du point que vise une brindille autour du centre de la masse, et sa
# distance à ce centre (les satellites portent la masse au-delà de sa taille) ; son coude (part de sa course) et son
# bombé, qui sont aussi ceux de ses fourches, son écart de côté ; sa section au départ et au coude ; ses fourches : où
# chacune la quitte (part de sa course), leur écart d'azimut (degrés), l'élévation et la distance du point où elles
# finissent, leur section au départ et au coude.
RAMURE = {"par_metre": 12, "minimum": 2, "cotes": 3, "elevation": (0, 65), "portee": (1.10, 1.55), "coude": 0.45,
          "bombe": 0.12, "travers": 0.15, "rayons": (0.050, 0.032), "fourches": (0.40, 0.70), "ecart": (30, 75),
          "elevation_des_fourches": (-10, 70), "portee_des_fourches": (0.75, 1.30), "rayons_des_fourches": (0.024, 0.014)}

# Feuillage. Une masse est un bloc et ses satellites ; un bloc, un icosaèdre subdivisé une fois, de demi-largeur sa
# taille à `variation` près, de demi-hauteur `hauteur` fois sa taille, son dessous réduit d'`aplati` ; `lobes` et
# `creux` : nombre, amplitude (fraction du rayon, tirée dans la part `amplitude`) et exposant de bosses et d'entailles
# de directions tirées ; `grain` : écart de chaque sommet ; `assise` : part de sa demi-hauteur dont le centre de la
# masse monte au-dessus du bout du bois ; `satellites` : tailles de masse à partir desquelles un satellite s'ajoute,
# leur écart au centre et leur hauteur (fractions de la taille de la masse), leur taille (fraction de la sienne).
FEUILLAGE = {
    "grand-hetre": {"variation": 0.16, "hauteur": 0.8, "aplati": 0.7, "lobes": (4, 0.28, 2.0), "creux": (2, 0.22, 3.0),
        "amplitude": (0.4, 1.0), "grain": 0.09, "assise": 0.25, "satellites": ((0.7, 1.0), 0.66, (-0.20, 0.40), (0.55, 0.78))},
    "tilleul": {"variation": 0.16, "hauteur": 0.95, "aplati": 0.85, "lobes": (4, 0.28, 2.0), "creux": (2, 0.22, 3.0),
        "amplitude": (0.4, 1.0), "grain": 0.09, "assise": 0.2, "satellites": ((0.7, 1.0), 0.62, (-0.35, 0.35), (0.55, 0.78))},
    "bouleau": {"variation": 0.16, "hauteur": 1.15, "aplati": 1.1, "lobes": (4, 0.28, 2.0), "creux": (2, 0.22, 3.0),
        "amplitude": (0.4, 1.0), "grain": 0.09, "assise": 0.1, "satellites": ((0.5,), 0.60, (-0.50, 0.30), (0.50, 0.75))},
    "epicea": {"variation": 0.2, "hauteur": 0.42, "aplati": 0.95, "lobes": (4, 0.28, 2.0), "creux": (2, 0.22, 3.0),
        "amplitude": (0.4, 1.0), "grain": 0.09, "assise": 0.0, "satellites": ((0.6,), 0.70, (-0.20, 0.05), (0.55, 0.75))},
    "pommier": {"variation": 0.16, "hauteur": 0.8, "aplati": 0.75, "lobes": (4, 0.28, 2.0), "creux": (2, 0.22, 3.0),
        "amplitude": (0.4, 1.0), "grain": 0.09, "assise": 0.25, "satellites": ((0.45, 0.60), 0.64, (-0.20, 0.35), (0.55, 0.78))},
    "aubepine": {"variation": 0.2, "hauteur": 0.85, "aplati": 0.85, "lobes": (4, 0.28, 2.0), "creux": (2, 0.22, 3.0),
        "amplitude": (0.4, 1.0), "grain": 0.09, "assise": 0.15, "satellites": ((0.40, 0.55), 0.66, (-0.30, 0.35), (0.55, 0.78))},
    "arbre": {"variation": 0.18, "hauteur": 0.72, "aplati": 0.55, "lobes": (4, 0.32, 2.0), "creux": (2, 0.28, 3.0),
              "amplitude": (0.4, 1.0), "grain": 0.10, "assise": 0.35,
              "satellites": ((0.26, 0.32, 0.38), 0.62, (-0.10, 0.40), (0.55, 0.80))},
    "grand-chene": {"variation": 0.16, "hauteur": 0.74, "aplati": 0.55, "lobes": (5, 0.30, 2.0), "creux": (3, 0.26, 3.0),
                    "amplitude": (0.4, 1.0), "grain": 0.09, "assise": 0.30,
                    "satellites": ((0.5, 0.7, 0.8, 1.0), 0.66, (-0.12, 0.42), (0.50, 0.76))},
    "hetre": {"variation": 0.10, "hauteur": 1.00, "aplati": 0.70, "lobes": (4, 0.24, 2.0), "creux": (1, 0.16, 3.0),
              "amplitude": (0.4, 1.0), "grain": 0.08, "assise": 0.30,
              "satellites": ((0.33,), 0.55, (-0.25, 0.25), (0.60, 0.75))},
    "orme": {"variation": 0.20, "hauteur": 0.68, "aplati": 0.50, "lobes": (4, 0.30, 2.0), "creux": (2, 0.24, 3.0),
             "amplitude": (0.4, 1.0), "grain": 0.10, "assise": 0.40,
             "satellites": ((0.30, 0.34), 0.68, (-0.05, 0.25), (0.55, 0.80))},
    "saule": {"variation": 0.15, "hauteur": 0.45, "aplati": 4.5, "lobes": (4, 0.26, 2.0), "creux": (2, 0.22, 3.0),
              "amplitude": (0.4, 1.0), "grain": 0.10, "assise": 0.35,
              "satellites": ((0.38, 0.50), 0.75, (-1.20, -0.30), (0.60, 0.85))},
    "pin": {"variation": 0.22, "hauteur": 0.36, "aplati": 0.40, "lobes": (5, 0.30, 2.0), "creux": (2, 0.25, 3.0),
            "amplitude": (0.4, 1.0), "grain": 0.10, "assise": 0.45,
            "satellites": ((0.14, 0.19, 0.23), 0.78, (-0.10, 0.14), (0.60, 0.85))},
    "fromager": {"variation": 0.20, "hauteur": 0.55, "aplati": 0.45, "lobes": (4, 0.30, 2.0), "creux": (2, 0.24, 3.0),
                 "amplitude": (0.4, 1.0), "grain": 0.10, "assise": 0.40,
                 "satellites": ((0.30, 0.36), 0.66, (-0.05, 0.25), (0.55, 0.80))},
    "paletuvier": {"variation": 0.16, "hauteur": 0.78, "aplati": 0.60, "lobes": (4, 0.28, 2.0), "creux": (2, 0.22, 3.0),
                   "amplitude": (0.4, 1.0), "grain": 0.10, "assise": 0.35,
                   "satellites": ((0.28, 0.36), 0.62, (-0.10, 0.35), (0.55, 0.80))},
    "racines-etrangleuses": {"variation": 0.18, "hauteur": 0.62, "aplati": 0.50, "lobes": (4, 0.30, 2.0), "creux": (2, 0.24, 3.0),
                             "amplitude": (0.4, 1.0), "grain": 0.10, "assise": 0.40,
                             "satellites": ((0.50, 0.70), 0.66, (-0.10, 0.30), (0.55, 0.80))},
    "buisson": {"variation": 0.20, "hauteur": 0.85, "aplati": 0.60, "lobes": (4, 0.36, 2.0), "creux": (2, 0.30, 3.0),
                "amplitude": (0.4, 1.0), "grain": 0.12, "assise": 0.10,
                "satellites": ((0.20, 0.25, 0.28), 0.65, (-0.15, 0.45), (0.55, 0.80))},
}


def etages(*rangs):
    """Les branches de `rangs` (nombre, premier azimut, puis les cotes d'une branche), réparties autour du fût, leurs cotes
    écartées d'une part de `INEGAL` à tour de rôle : les `depart`, `portee`, `montee`, `rayon`, `masse` et `rameaux` de charpentières."""
    return [{"depart": round(depart + INEGAL[k % 5] * 0.6, 3), "azimut": round(azimut + 360 * (k + INEGAL[(k + 2) % 5]) / nombre, 1),
             "portee": round(portee * (1 + INEGAL[(k + 1) % 5] * 0.5), 3), "montee": round(montee * (1 - INEGAL[k % 5] * 0.6), 3),
             "rayon": rayon, "masse": round(masse * (1 + INEGAL[(k + 3) % 5] * 0.4), 3), "rameaux": rameaux}
            for nombre, azimut, depart, portee, montee, rayon, masse, rameaux in rangs for k in range(nombre)]


INEGAL = (0.0, 0.22, -0.16, 0.12, -0.24)
"""Les écarts d'une branche à l'autre d'un même étage (`etages`)."""


# Un arbre. `tronc` : la section de son fût (`SECTIONS`) ; `chemin`, `rayons` : le tronc et sa flèche, son rayon à chaque
# point ; `contreforts` de racines : azimuts, saillie (fraction du rayon), hauteur de décroissance (m), exposant du
# lobe ; `cime` : taille de la masse au bout de la flèche. Une charpentière : hauteur de son départ sur le tronc, azimut,
# portée (m, à l'horizontale), montée (m), rayon à son départ, taille de la masse à son bout ; ses rameaux : (position sur
# la charpentière de 0 à 1, écart d'azimut, longueur, montée, taille de la masse). `fleche` : les rameaux de la flèche,
# (hauteur du départ, azimut, longueur, montée, taille de la masse). `coude` d'un rameau : sa position entre le départ
# et le bout, son bombé (part de la montée), son écart de côté (m). `arc` : les deux points intermédiaires d'une
# charpentière, (part de la portée, part de la montée). `rayons_charpentiere` : sa section aux quatre points, fraction
# du rayon du départ ; `rayons_rameau` : la section d'un rameau à ses trois points (m). `enfoui` : part du rayon du
# porteur dont le départ d'une branche s'écarte de son axe. `moignons` de branches mortes sur le fût : (hauteur, azimut,
# longueur, montée, rayon).
ARBRES = {
    "fromager": {
        "tronc": "tronc-a-lames",
        "chemin": [(0.0, 0.0, 0.0), (0.0, 0.0, 0.45), (0.01, 0.0, 1.00), (0.02, 0.01, 2.10), (-0.03, 0.02, 4.60), (0.02, -0.02, 7.40), (0.0, 0.0, 9.10)],
        "rayons": [0.330, 0.320, 0.305, 0.285, 0.250, 0.200, 0.045],
        "contreforts": ((0, 90, 180, 270), 1.80, 0.85, 14),
        "cime": 0.42,
        "charpentieres": [
            {"depart": 7.10, "azimut": 25, "portee": 0.55, "montee": 1.10, "rayon": 0.100, "masse": 0.42,
             "rameaux": [(0.60, -70, 0.35, 0.10, 0.32)]},
            {"depart": 7.35, "azimut": 97, "portee": 0.52, "montee": 1.00, "rayon": 0.095, "masse": 0.40, "rameaux": [(0.70, 60, 0.32, 0.20, 0.32)]},
            {"depart": 7.00, "azimut": 170, "portee": 0.56, "montee": 1.20, "rayon": 0.100, "masse": 0.43, "rameaux": [(0.60, 65, 0.35, 0.10, 0.32)]},
            {"depart": 7.40, "azimut": 242, "portee": 0.52, "montee": 0.95, "rayon": 0.095, "masse": 0.40, "rameaux": [(0.70, -60, 0.32, 0.20, 0.32)]},
            {"depart": 7.20, "azimut": 315, "portee": 0.54, "montee": 1.05, "rayon": 0.095, "masse": 0.42, "rameaux": []},
        ],
        "fleche": [(8.40, 60, 0.38, 0.85, 0.40), (8.50, 180, 0.38, 0.80, 0.40), (8.60, 300, 0.36, 0.75, 0.38), (8.80, 0, 0.12, 0.98, 0.36)],
        "coude": (0.5, 0.10, 0.04),
        "arc": ((0.35, 0.45), (0.75, 0.85)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.036, 0.024, 0.012),
        "enfoui": 0.5,
        "moignons": [(5.60, 130, 0.30, 0.16, 0.050)],
    },
    "paletuvier": {
        "tronc": "tronc",
        "chemin": [(0.0, 0.0, 1.20), (0.04, -0.03, 2.10), (-0.05, 0.04, 3.00), (0.03, 0.02, 3.80), (0.0, 0.0, 4.80)],
        "rayons": [0.115, 0.140, 0.115, 0.085, 0.030],
        "contreforts": ((), 0.0, 1.0, 1),
        "cime": 0.42,
        "charpentieres": [
            {"depart": 2.60, "azimut": 40, "portee": 0.55, "montee": 1.30, "rayon": 0.070, "masse": 0.42,
             "rameaux": [(0.60, 70, 0.32, 0.20, 0.30)]},
            {"depart": 2.85, "azimut": 125, "portee": 0.52, "montee": 1.15, "rayon": 0.066, "masse": 0.42, "rameaux": [(0.60, -70, 0.30, 0.30, 0.30)]},
            {"depart": 2.70, "azimut": 210, "portee": 0.55, "montee": 1.25, "rayon": 0.070, "masse": 0.44, "rameaux": [(0.60, 70, 0.32, 0.20, 0.30)]},
            {"depart": 3.00, "azimut": 300, "portee": 0.50, "montee": 1.10, "rayon": 0.062, "masse": 0.42, "rameaux": [(0.60, 60, 0.30, 0.25, 0.30)]},
        ],
        "fleche": [(3.90, 80, 0.40, 0.70, 0.36), (4.05, 200, 0.38, 0.65, 0.36), (4.20, 320, 0.34, 0.60, 0.34)],
        "coude": (0.5, 0.12, 0.04),
        "arc": ((0.40, 0.25), (0.80, 0.70)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.026, 0.018, 0.008),
        "enfoui": 0.5,
        "moignons": [],
    },
    "racines-etrangleuses": {
        "tronc": "tronc",
        "chemin": [(0.0, 0.0, 1.15), (0.03, -0.02, 2.20), (-0.05, 0.04, 3.40), (0.04, 0.0, 4.60), (0.0, 0.0, 6.40)],
        "rayons": [0.420, 0.360, 0.300, 0.220, 0.060],
        "contreforts": ((20, 90, 160, 235, 305), 1.10, 1.30, 3),
        "cime": 0.72,
        "charpentieres": [
            {"depart": 3.30, "azimut": 15, "portee": 1.10, "montee": 1.95, "rayon": 0.170, "masse": 0.78,
             "rameaux": [(0.60, -65, 0.60, 0.20, 0.52)]},
            {"depart": 3.60, "azimut": 85, "portee": 1.05, "montee": 1.75, "rayon": 0.160, "masse": 0.74, "rameaux": [(0.65, 60, 0.60, 0.25, 0.50)]},
            {"depart": 3.20, "azimut": 160, "portee": 1.10, "montee": 2.05, "rayon": 0.170, "masse": 0.80, "rameaux": [(0.60, 65, 0.60, 0.20, 0.52)]},
            {"depart": 3.70, "azimut": 230, "portee": 1.05, "montee": 1.60, "rayon": 0.155, "masse": 0.74, "rameaux": [(0.65, -60, 0.60, 0.25, 0.50)]},
            {"depart": 3.40, "azimut": 300, "portee": 1.08, "montee": 1.85, "rayon": 0.160, "masse": 0.76, "rameaux": []},
        ],
        "fleche": [(4.90, 50, 0.60, 1.35, 0.60), (5.10, 170, 0.60, 1.25, 0.60), (5.30, 290, 0.55, 1.15, 0.58)],
        "coude": (0.5, 0.12, 0.06),
        "arc": ((0.40, 0.20), (0.80, 0.65)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.060, 0.040, 0.018),
        "enfoui": 0.5,
        "moignons": [],
    },
    "grand-hetre": {
        "tronc": "tronc-lisse",
        "chemin": [(0.00, 0.00, 0.00), (0.06, 0.07, 2.12), (-0.07, -0.06, 4.24), (0.06, 0.06, 6.36), (-0.06, -0.04, 8.48), (0.04, 0.00, 10.60)],
        "rayons": [0.36, 0.33, 0.29, 0.22, 0.14, 0.05],
        "contreforts": ((20, 95, 165, 240, 310), 0.35, 0.30, 3),
        "cime": 1.15,
        "charpentieres": etages(
            (6, 10, 3.00, 2.60, 1.70, 0.130, 1.20, [(0.60, 62, 0.95, 0.40, 0.90)]),
            (5, 40, 4.60, 2.60, 2.10, 0.120, 1.22, [(0.55, -60, 1.00, 0.35, 0.92)]),
            (5, 5, 6.60, 1.85, 1.90, 0.090, 1.10, [])),
        "fleche": [(8.40, 20, 1.05, 1.10, 1.05), (8.60, 140, 1.05, 1.10, 1.05), (8.80, 260, 1.00, 1.10, 1.00), (9.70, 80, 0.50, 0.70, 0.90), (9.80, 200, 0.50, 0.70, 0.90), (9.90, 320, 0.50, 0.70, 0.90)],
        "coude": (0.5, 0.15, 0.08),
        "arc": ((0.40, 0.20), (0.80, 0.65)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.060, 0.040, 0.020),
        "enfoui": 0.5,
        "moignons": [],
    },
    "tilleul": {
        "tronc": "tronc",
        "chemin": [(0.00, 0.00, 0.00), (0.05, 0.06, 1.88), (-0.06, -0.05, 3.76), (0.05, 0.05, 5.64), (-0.05, -0.03, 7.52), (0.03, 0.00, 9.40)],
        "rayons": [0.38, 0.34, 0.29, 0.21, 0.13, 0.05],
        "contreforts": ((20, 95, 165, 240, 310), 0.4, 0.30, 3),
        "cime": 1.05,
        "charpentieres": etages(
            (6, 25, 1.90, 2.15, 0.70, 0.120, 1.12, [(0.55, 60, 0.90, 0.10, 0.86)]),
            (6, 0, 3.30, 2.45, 1.10, 0.120, 1.18, [(0.60, -62, 0.90, 0.40, 0.88)]),
            (5, 30, 5.20, 2.00, 1.40, 0.100, 1.12, []),
            (4, 0, 6.90, 1.30, 1.30, 0.070, 1.00, [])),
        "fleche": [(8.20, 50, 0.65, 0.70, 0.92), (8.30, 170, 0.65, 0.70, 0.92), (8.40, 290, 0.65, 0.70, 0.92)],
        "coude": (0.5, 0.15, 0.08),
        "arc": ((0.40, 0.20), (0.80, 0.70)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.060, 0.040, 0.020),
        "enfoui": 0.5,
        "moignons": [],
    },
    "bouleau": {
        "tronc": "tronc-lisse",
        "chemin": [(0.00, 0.00, 0.00), (0.06, 0.07, 2.00), (-0.07, -0.06, 4.00), (0.06, 0.06, 6.00), (-0.06, -0.03, 8.00), (0.03, 0.00, 10.00)],
        "rayons": [0.17, 0.155, 0.135, 0.1, 0.065, 0.02],
        "contreforts": ((20, 95, 165, 240, 310), 0.2, 0.30, 3),
        "cime": 0.55,
        "charpentieres": etages(
            (4, 15, 2.60, 1.05, 1.30, 0.055, 0.60, [(0.60, 62, 0.45, -0.10, 0.50)]),
            (5, 50, 3.90, 1.20, 1.50, 0.055, 0.64, [(0.55, -60, 0.50, -0.10, 0.52)]),
            (5, 10, 5.40, 1.05, 1.40, 0.048, 0.62, [(0.60, 60, 0.42, -0.05, 0.50)]),
            (4, 40, 7.00, 0.75, 1.10, 0.038, 0.56, [])),
        "fleche": [(8.40, 0, 0.42, 0.55, 0.52), (8.60, 120, 0.42, 0.55, 0.52), (8.80, 240, 0.42, 0.50, 0.50), (9.50, 60, 0.18, 0.30, 0.44)],
        "coude": (0.5, 0.15, 0.04),
        "arc": ((0.40, 0.35), (0.80, 0.85)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.026, 0.017, 0.008),
        "enfoui": 0.5,
        "moignons": [],
    },
    "epicea": {
        "tronc": "tronc-de-pin",
        "chemin": [(0.00, 0.00, 0.00), (0.07, 0.09, 2.64), (-0.09, -0.07, 5.28), (0.07, 0.07, 7.92), (-0.07, -0.04, 10.56), (0.04, 0.00, 13.20)],
        "rayons": [0.27, 0.24, 0.2, 0.15, 0.09, 0.03],
        "contreforts": ((20, 95, 165, 240, 310), 0.3, 0.30, 3),
        "cime": 0.34,
        "charpentieres": etages(
            (7, 0, 1.50, 2.25, -0.42, 0.055, 0.70, [(0.50, 0, 0.05, 0.05, 0.62)]),
            (7, 23, 2.78, 2.02, -0.38, 0.051, 0.65, [(0.50, 0, 0.05, 0.05, 0.57)]),
            (7, 46, 4.06, 1.78, -0.35, 0.047, 0.59, [(0.50, 0, 0.05, 0.05, 0.52)]),
            (7, 9, 5.34, 1.55, -0.32, 0.043, 0.54, [(0.50, 0, 0.05, 0.05, 0.48)]),
            (7, 32, 6.62, 1.31, -0.28, 0.039, 0.48, [(0.50, 0, 0.05, 0.05, 0.43)]),
            (6, 55, 7.90, 1.08, -0.24, 0.035, 0.43, []),
            (6, 18, 9.18, 0.84, -0.21, 0.031, 0.38, []),
            (5, 41, 10.46, 0.61, -0.17, 0.028, 0.32, []),
            (5, 4, 11.74, 0.37, -0.14, 0.024, 0.27, [])),
        "fleche": [(12.60, 0, 0.16, 0.05, 0.36), (12.70, 120, 0.16, 0.05, 0.36), (12.80, 240, 0.16, 0.05, 0.36)],
        "coude": (0.5, 0.10, 0.03),
        "arc": ((0.40, 0.15), (0.80, 0.70)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.020, 0.014, 0.007),
        "enfoui": 0.5,
        "moignons": [],
    },
    "pommier": {
        "tronc": "tronc",
        "chemin": [(0.00, 0.00, 0.00), (0.02, 0.02, 0.68), (-0.02, -0.02, 1.36), (0.02, 0.02, 2.04), (-0.02, -0.01, 2.72), (0.01, 0.00, 3.40)],
        "rayons": [0.19, 0.17, 0.15, 0.11, 0.07, 0.03],
        "contreforts": ((20, 95, 165, 240, 310), 0.45, 0.30, 3),
        "cime": 0.66,
        "charpentieres": etages(
            (6, 20, 1.15, 1.45, 0.75, 0.085, 0.72, [(0.60, 62, 0.60, 0.25, 0.56)]),
            (5, 50, 1.70, 1.20, 1.15, 0.075, 0.72, [(0.60, -60, 0.50, 0.25, 0.56)])),
        "fleche": [(2.60, 10, 0.60, 0.70, 0.66), (2.70, 130, 0.60, 0.70, 0.66), (2.80, 250, 0.60, 0.70, 0.66)],
        "coude": (0.5, 0.15, 0.08),
        "arc": ((0.40, 0.30), (0.80, 0.75)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.034, 0.022, 0.010),
        "enfoui": 0.5,
        "moignons": [],
    },
    "aubepine": {
        "tronc": "tronc",
        "chemin": [(0.00, 0.00, 0.00), (0.01, 0.02, 0.52), (-0.02, -0.01, 1.04), (0.01, 0.01, 1.56), (-0.01, -0.01, 2.08), (0.01, 0.00, 2.60)],
        "rayons": [0.12, 0.11, 0.095, 0.07, 0.045, 0.02],
        "contreforts": ((20, 95, 165, 240, 310), 0.35, 0.30, 3),
        "cime": 0.55,
        "charpentieres": etages(
            (6, 0, 0.35, 0.95, 0.40, 0.050, 0.60, [(0.60, 62, 0.40, 0.15, 0.46)]),
            (6, 30, 0.90, 1.00, 0.75, 0.050, 0.62, []),
            (4, 10, 1.55, 0.65, 0.85, 0.040, 0.58, [])),
        "fleche": [(2.10, 50, 0.32, 0.50, 0.52), (2.20, 170, 0.32, 0.50, 0.52), (2.30, 290, 0.32, 0.50, 0.52)],
        "coude": (0.5, 0.15, 0.05),
        "arc": ((0.40, 0.30), (0.80, 0.75)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.022, 0.014, 0.007),
        "enfoui": 0.5,
        "moignons": [],
    },
    "grand-chene": {
        "tronc": "tronc",
        "chemin": [(0.0, 0.0, 0.0), (0.08, -0.05, 1.50), (-0.08, 0.07, 3.00), (0.06, 0.05, 4.60), (-0.06, -0.05, 6.20), (0.0, 0.0, 7.60)],
        "rayons": [0.400, 0.350, 0.310, 0.215, 0.120, 0.045],
        "contreforts": ((20, 95, 165, 240, 310), 0.45, 0.32, 3),
        "cime": 0.95,
        "charpentieres": [
            {"depart": 2.30, "azimut": 15, "portee": 2.05, "montee": 1.90, "rayon": 0.165, "masse": 0.98,
             "rameaux": [(0.55, -65, 0.95, 0.35, 0.72), (0.80, 60, 0.80, 0.95, 0.74)]},
            {"depart": 2.50, "azimut": 70, "portee": 2.10, "montee": 2.20, "rayon": 0.150, "masse": 0.95,
             "rameaux": [(0.55, 65, 0.90, 0.30, 0.70)]},
            {"depart": 2.35, "azimut": 125, "portee": 2.10, "montee": 1.85, "rayon": 0.160, "masse": 1.00,
             "rameaux": [(0.50, 65, 0.95, 0.25, 0.72), (0.80, -70, 0.75, 0.95, 0.72)]},
            {"depart": 2.60, "azimut": 180, "portee": 2.00, "montee": 2.40, "rayon": 0.145, "masse": 0.94,
             "rameaux": [(0.60, -60, 0.85, 0.30, 0.70)]},
            {"depart": 2.40, "azimut": 235, "portee": 2.10, "montee": 1.95, "rayon": 0.160, "masse": 1.00,
             "rameaux": [(0.55, 70, 0.90, 0.30, 0.72), (0.80, -60, 0.80, 0.95, 0.74)]},
            {"depart": 2.70, "azimut": 300, "portee": 2.05, "montee": 2.20, "rayon": 0.150, "masse": 0.97,
             "rameaux": [(0.50, 60, 0.95, 0.25, 0.72)]},
        ],
        "fleche": [(4.60, 40, 1.30, 1.10, 0.95), (4.80, 160, 1.30, 1.15, 0.96), (5.00, 280, 1.25, 1.10, 0.94), (6.00, 100, 0.75, 0.80, 0.78), (6.20, 220, 0.75, 0.75, 0.76), (6.10, 340, 0.75, 0.80, 0.78)],
        "coude": (0.5, 0.15, 0.10),
        "arc": ((0.40, 0.12), (0.80, 0.55)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.060, 0.040, 0.020),
        "enfoui": 0.5,
        "moignons": [],
    },
    "arbre": {
        "tronc": "tronc",
        "chemin": [(0.0, 0.0, 0.0), (0.03, -0.02, 0.70), (-0.03, 0.03, 1.45), (0.03, 0.02, 2.30), (-0.03, -0.03, 3.10), (0.0, 0.0, 3.80)],
        "rayons": [0.125, 0.112, 0.100, 0.070, 0.042, 0.018],
        "contreforts": ((20, 95, 165, 240, 310), 0.60, 0.16, 3),
        "cime": 0.32,
        "charpentieres": [
            {"depart": 1.20, "azimut": 25, "portee": 0.50, "montee": 0.85, "rayon": 0.062, "masse": 0.42,
             "rameaux": [(0.50, -75, 0.30, 0.10, 0.24), (0.75, 70, 0.28, 0.45, 0.26)]},
            {"depart": 1.35, "azimut": 150, "portee": 0.52, "montee": 1.00, "rayon": 0.058, "masse": 0.40,
             "rameaux": [(0.45, 65, 0.32, 0.10, 0.24), (0.80, -80, 0.26, 0.42, 0.22)]},
            {"depart": 1.28, "azimut": 268, "portee": 0.48, "montee": 0.80, "rayon": 0.060, "masse": 0.43,
             "rameaux": [(0.50, 70, 0.30, 0.20, 0.22), (0.70, -60, 0.30, 0.55, 0.27)]},
            {"depart": 1.70, "azimut": 335, "portee": 0.36, "montee": 1.20, "rayon": 0.048, "masse": 0.36,
             "rameaux": [(0.55, 60, 0.24, 0.30, 0.20)]},
        ],
        "fleche": [(2.40, 95, 0.44, 0.50, 0.38), (2.75, 210, 0.42, 0.45, 0.36), (3.10, 330, 0.32, 0.36, 0.30), (3.40, 120, 0.22, 0.22, 0.22)],
        "coude": (0.5, 0.15, 0.04),
        "arc": ((0.40, 0.12), (0.80, 0.55)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.022, 0.014, 0.007),
        "enfoui": 0.5,
        "moignons": [],
    },
    "saule": {
        "tronc": "tronc",
        "chemin": [(0.0, 0.0, 0.0), (0.05, -0.03, 0.90), (-0.05, 0.04, 1.90), (0.04, 0.03, 3.00), (-0.03, -0.03, 4.10), (0.0, 0.0, 5.00)],
        "rayons": [0.300, 0.265, 0.230, 0.160, 0.085, 0.030],
        "contreforts": ((15, 85, 160, 235, 305), 0.30, 0.30, 3),
        "cime": 0.50,
        "charpentieres": [
            {"depart": 2.00, "azimut": 20, "portee": 1.05, "montee": 1.95, "rayon": 0.115, "masse": 0.54,
             "rameaux": [(0.55, -65, 0.55, -0.20, 0.40), (0.80, 60, 0.50, -0.20, 0.42)]},
            {"depart": 2.20, "azimut": 95, "portee": 1.00, "montee": 1.80, "rayon": 0.105, "masse": 0.55,
             "rameaux": [(0.50, 60, 0.55, -0.20, 0.40), (0.80, -60, 0.45, -0.20, 0.38)]},
            {"depart": 2.05, "azimut": 170, "portee": 1.08, "montee": 1.95, "rayon": 0.115, "masse": 0.60,
             "rameaux": [(0.55, 65, 0.55, -0.20, 0.42), (0.80, -55, 0.50, -0.20, 0.40)]},
            {"depart": 2.30, "azimut": 245, "portee": 1.00, "montee": 1.75, "rayon": 0.105, "masse": 0.55,
             "rameaux": [(0.50, -60, 0.55, -0.20, 0.40), (0.80, 60, 0.45, -0.20, 0.38)]},
            {"depart": 2.15, "azimut": 315, "portee": 1.04, "montee": 1.90, "rayon": 0.110, "masse": 0.58,
             "rameaux": [(0.55, 60, 0.50, -0.20, 0.40)]},
        ],
        "fleche": [(3.50, 55, 0.60, 0.60, 0.50), (3.90, 200, 0.55, 0.55, 0.48), (4.30, 320, 0.40, 0.45, 0.40)],
        "coude": (0.5, 0.15, 0.06),
        "arc": ((0.40, 0.30), (0.80, 0.85)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.040, 0.026, 0.012),
        "enfoui": 0.5,
        "moignons": [],
    },
    "hetre": {
        "tronc": "tronc-lisse",
        "chemin": [(0.0, 0.0, 0.0), (0.02, -0.01, 1.20), (-0.02, 0.02, 2.40), (0.01, 0.0, 3.50), (0.0, -0.01, 4.40), (0.0, 0.0, 4.82)],
        "rayons": [0.140, 0.126, 0.110, 0.076, 0.040, 0.016],
        "contreforts": ((35, 110, 190, 265, 330), 0.22, 0.14, 3),
        "cime": 0.26,
        "charpentieres": [
            {"depart": 2.15, "azimut": 30, "portee": 0.24, "montee": 0.40, "rayon": 0.050, "masse": 0.32,
             "rameaux": [(0.60, 60, 0.20, 0.30, 0.24)]},
            {"depart": 2.30, "azimut": 150, "portee": 0.24, "montee": 0.50, "rayon": 0.052, "masse": 0.33,
             "rameaux": [(0.55, 60, 0.20, 0.28, 0.24)]},
            {"depart": 2.22, "azimut": 270, "portee": 0.24, "montee": 0.45, "rayon": 0.050, "masse": 0.31,
             "rameaux": [(0.60, 60, 0.20, 0.30, 0.24)]},
            {"depart": 2.60, "azimut": 90, "portee": 0.33, "montee": 0.70, "rayon": 0.046, "masse": 0.36, "rameaux": []},
            {"depart": 2.70, "azimut": 210, "portee": 0.33, "montee": 0.75, "rayon": 0.046, "masse": 0.36, "rameaux": []},
            {"depart": 2.80, "azimut": 330, "portee": 0.33, "montee": 0.70, "rayon": 0.044, "masse": 0.36, "rameaux": []},
        ],
        "fleche": [(3.20, 30, 0.31, 0.50, 0.37), (3.35, 150, 0.31, 0.50, 0.37), (3.50, 270, 0.31, 0.50, 0.37),
                   (3.90, 90, 0.20, 0.45, 0.33), (4.00, 210, 0.20, 0.45, 0.33), (4.10, 330, 0.20, 0.40, 0.32),
                   (4.40, 60, 0.12, 0.30, 0.27), (4.45, 240, 0.12, 0.28, 0.26)],
        "coude": (0.5, 0.10, 0.03),
        "arc": ((0.30, 0.25), (0.70, 0.65)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.020, 0.013, 0.006),
        "enfoui": 0.5,
        "moignons": [],
    },
    "orme": {
        "tronc": "tronc",
        "chemin": [(0.0, 0.0, 0.0), (0.02, 0.02, 0.90), (-0.02, 0.0, 1.80), (0.03, -0.02, 2.60), (0.0, 0.02, 3.50), (0.0, 0.0, 4.25)],
        "rayons": [0.165, 0.150, 0.135, 0.066, 0.038, 0.016],
        "contreforts": ((10, 80, 150, 225, 300), 0.30, 0.16, 3),
        "cime": 0.35,
        "charpentieres": [
            {"depart": 1.75, "azimut": 15, "portee": 0.52, "montee": 2.45, "rayon": 0.072, "masse": 0.33,
             "rameaux": [(0.42, 70, 0.30, 0.35, 0.25), (0.62, -65, 0.28, 0.50, 0.27), (0.85, 70, 0.26, 0.22, 0.25)]},
            {"depart": 1.90, "azimut": 88, "portee": 0.50, "montee": 2.25, "rayon": 0.066, "masse": 0.32,
             "rameaux": [(0.44, -70, 0.30, 0.35, 0.25), (0.60, 60, 0.28, 0.55, 0.26), (0.85, -70, 0.24, 0.25, 0.24)]},
            {"depart": 1.80, "azimut": 160, "portee": 0.54, "montee": 2.50, "rayon": 0.070, "masse": 0.33,
             "rameaux": [(0.42, 65, 0.30, 0.30, 0.26), (0.65, -60, 0.28, 0.45, 0.27), (0.88, 65, 0.24, 0.18, 0.24)]},
            {"depart": 2.00, "azimut": 235, "portee": 0.50, "montee": 2.20, "rayon": 0.064, "masse": 0.32,
             "rameaux": [(0.44, -65, 0.30, 0.35, 0.25), (0.60, 65, 0.28, 0.55, 0.26), (0.85, -60, 0.26, 0.25, 0.25)]},
            {"depart": 1.85, "azimut": 305, "portee": 0.52, "montee": 2.40, "rayon": 0.068, "masse": 0.33,
             "rameaux": [(0.42, 60, 0.30, 0.32, 0.26), (0.62, -60, 0.28, 0.50, 0.27), (0.86, 60, 0.24, 0.20, 0.24)]},
        ],
        "fleche": [(3.20, 50, 0.32, 0.65, 0.28), (3.40, 190, 0.32, 0.60, 0.28), (3.70, 300, 0.28, 0.45, 0.26)],
        "coude": (0.5, 0.15, 0.04),
        "arc": ((0.14, 0.34), (0.48, 0.74)),
        "rayons_charpentiere": (1.0, 0.82, 0.58, 0.30),
        "rayons_rameau": (0.022, 0.014, 0.007),
        "enfoui": 0.5,
        "moignons": [],
    },
    "pin": {
        "tronc": "tronc-de-pin",
        "chemin": [(0.0, 0.0, 0.0), (0.03, 0.0, 1.20), (-0.02, 0.03, 2.40), (0.03, -0.02, 3.60), (0.0, 0.02, 4.40), (0.0, 0.0, 4.95)],
        "rayons": [0.115, 0.100, 0.088, 0.070, 0.040, 0.016],
        "contreforts": ((40, 130, 215, 300), 0.20, 0.12, 3),
        "cime": 0.17,
        "charpentieres": [
            {"depart": 3.55, "azimut": 20, "portee": 0.37, "montee": 0.22, "rayon": 0.040, "masse": 0.25, "rameaux": []},
            {"depart": 3.70, "azimut": 110, "portee": 0.35, "montee": 0.20, "rayon": 0.038, "masse": 0.24, "rameaux": []},
            {"depart": 3.60, "azimut": 200, "portee": 0.38, "montee": 0.24, "rayon": 0.040, "masse": 0.25, "rameaux": []},
            {"depart": 3.72, "azimut": 290, "portee": 0.35, "montee": 0.18, "rayon": 0.038, "masse": 0.24, "rameaux": []},
            {"depart": 4.18, "azimut": 65, "portee": 0.29, "montee": 0.20, "rayon": 0.030, "masse": 0.21, "rameaux": []},
            {"depart": 4.25, "azimut": 185, "portee": 0.29, "montee": 0.18, "rayon": 0.030, "masse": 0.21, "rameaux": []},
            {"depart": 4.20, "azimut": 305, "portee": 0.28, "montee": 0.20, "rayon": 0.030, "masse": 0.20, "rameaux": []},
        ],
        "fleche": [(4.62, 130, 0.13, 0.12, 0.15), (4.66, 310, 0.12, 0.12, 0.14)],
        "coude": (0.5, 0.10, 0.02),
        "arc": ((0.45, 0.15), (0.80, 0.50)),
        "rayons_charpentiere": (1.0, 0.80, 0.55, 0.30),
        "rayons_rameau": (0.016, 0.011, 0.006),
        "enfoui": 0.5,
        "moignons": [(2.10, 70, 0.22, 0.06, 0.030), (2.85, 230, 0.27, 0.08, 0.030), (3.20, 340, 0.20, 0.05, 0.025), (1.45, 170, 0.12, 0.03, 0.028)],
    },
}

ARBRE_MORT = {
    "section": "branche-morte",             # celle de ses branches (`SECTIONS`)
    "chemin": [(0.0, 0.0, 0.0), (0.03, -0.02, 0.60), (-0.04, 0.03, 1.15), (0.02, 0.0, 1.60)],
    "rayons": [0.150, 0.142, 0.125, 0.112],
    "contreforts": ((-25, 115, 200, 290), 0.42, 0.14, 3),
    # cavité : hauteur, azimut, demi-hauteur (m), demi-ouverture (degrés), profondeur (fraction du rayon)
    "creux": [(1.12, -80, 0.26, 62, 0.85)],
    # bourrelet de la cavité : part de l'ouverture où court sa crête, saillie et largeur (fractions), côtés, grain
    "bourrelet": (0.80, 0.20, 0.25, 8, 0.05),
    # lanières d'écorce restées au pied : épaisseur (m), hauteur où chacune s'arrête (m, tirée entre ces bornes), part
    # du tronçon suivant dont son bord déchiré remonte
    "ecorce": (0.022, (0.25, 0.85), 0.8),
    # branches : chemin, rayons, bout cassé ou en pointe
    "branches": [
        {"chemin": [(0.02, 0.0, 1.55), (-0.07, 0.03, 1.95), (-0.04, -0.02, 2.28), (-0.11, 0.01, 2.52)],
         "rayons": [0.105, 0.078, 0.060, 0.048], "casse": True},
        {"chemin": [(0.03, 0.0, 1.38), (0.27, -0.02, 1.68), (0.49, 0.03, 1.84), (0.69, 0.0, 2.06), (0.76, 0.0, 2.43)],
         "rayons": [0.085, 0.066, 0.052, 0.038, 0.016], "casse": False},
        {"chemin": [(-0.07, 0.02, 2.02), (-0.26, 0.0, 2.27), (-0.40, 0.03, 2.37), (-0.55, 0.0, 2.50)],
         "rayons": [0.045, 0.036, 0.026, 0.012], "casse": False},
        {"chemin": [(-0.06, 0.02, 1.90), (-0.01, 0.24, 2.10), (-0.04, 0.44, 2.19), (0.01, 0.64, 2.31)],
         "rayons": [0.050, 0.040, 0.028, 0.012], "casse": False},
        {"chemin": [(0.49, 0.03, 1.84), (0.47, 0.15, 1.99), (0.41, 0.23, 2.07)],
         "rayons": [0.034, 0.028, 0.022], "casse": True},
        {"chemin": [(0.69, 0.0, 2.06), (0.60, -0.03, 2.20), (0.56, -0.02, 2.36)],
         "rayons": [0.024, 0.018, 0.007], "casse": False},
        # moignons
        {"chemin": [(-0.02, 0.0, 0.82), (-0.13, -0.05, 0.90), (-0.17, -0.06, 0.96)], "rayons": [0.05, 0.042, 0.036], "casse": True},
        {"chemin": [(0.0, 0.02, 1.24), (0.06, 0.13, 1.33), (0.07, 0.17, 1.40)], "rayons": [0.045, 0.036, 0.030], "casse": True},
    ],
    "racines": [
        {"chemin": [(0.06, -0.04, 0.20), (0.20, -0.12, 0.09), (0.37, -0.15, 0.03)], "rayons": [0.075, 0.050, 0.020]},
        {"chemin": [(-0.07, 0.05, 0.18), (-0.17, 0.17, 0.08), (-0.20, 0.32, 0.03)], "rayons": [0.070, 0.046, 0.018]},
    ],
}

OEIL = (0.62, 0.20, 0.50, 0.62)
"""La pupille d'un œil (`modele.oeil`), en fractions de son rayon : sa place vers le dehors, ses demi-axes en travers, vers
le dehors et en hauteur."""

ARBRE_MUTANT = {
    "section": "tentacule",
    "chemin": [(0.0, 0.0, 0.0), (0.07, 0.0, 0.50), (-0.08, 0.0, 1.05), (0.05, 0.0, 1.50), (0.03, 0.0, 1.85)],
    "rayons": [0.23, 0.195, 0.185, 0.150, 0.105],
    "contreforts": ((-90, -10, 70, 180), 0.40, 0.14, 3),
    "creux": [],
    # visage : hauteur, azimut et rayon (m) de chaque œil ; part du rayon du tronc où s'enfoncent yeux et gueule ;
    # gueule : hauteur, azimut, demi-hauteur, demi-largeur, demi-profondeur (m) ; ses dents, par rangée : sens, places
    # (parts de la demi-largeur), demi-côté et longueur (fractions de la demi-hauteur, puis du demi-côté) ; bourrelet
    # comme celui d'`ARBRE_MORT`
    "visage": {"yeux": ((1.13, -112, 0.058), (1.17, -62, 0.050), (1.60, -80, 0.036)), "enfonce": 0.86,
               "gueule": (0.86, -84, 0.085, 0.120, 0.055),
               "dents": ((1, (-0.55, -0.1, 0.35), 0.22, 3.4), (-1, (-0.3, 0.15, 0.6), 0.22, 3.2)),
               "bourrelet": (1.15, 0.12, 0.22, 10, 0.03)},
    "branches": [
        {"chemin": [(0.03, 0.0, 1.78), (-0.07, 0.0, 2.12), (0.04, 0.0, 2.45), (-0.02, 0.0, 2.72), (-0.13, 0.0, 2.77), (-0.18, 0.0, 2.66)],
         "rayons": [0.105, 0.085, 0.066, 0.048, 0.034, 0.020], "casse": False},
        {"chemin": [(0.03, 0.0, 1.50), (0.27, 0.0, 1.86), (0.52, 0.01, 2.06), (0.74, 0.0, 2.17), (0.88, 0.0, 2.05), (0.84, 0.0, 1.88)],
         "rayons": [0.105, 0.085, 0.070, 0.050, 0.036, 0.018], "casse": False},
        {"chemin": [(0.50, 0.01, 2.05), (0.62, -0.05, 2.02), (0.72, -0.06, 1.92), (0.68, -0.05, 1.79)],
         "rayons": [0.050, 0.040, 0.030, 0.014], "casse": False},
        {"chemin": [(0.38, 0.0, 1.96), (0.44, 0.05, 2.20), (0.38, 0.05, 2.38), (0.26, 0.04, 2.41), (0.22, 0.04, 2.32)],
         "rayons": [0.055, 0.044, 0.034, 0.024, 0.014], "casse": False},
        {"chemin": [(-0.02, 0.0, 1.32), (-0.26, 0.0, 1.62), (-0.48, 0.0, 1.76), (-0.62, 0.0, 1.96), (-0.60, 0.0, 2.14), (-0.50, 0.0, 2.17)],
         "rayons": [0.095, 0.078, 0.062, 0.046, 0.032, 0.018], "casse": False},
        {"chemin": [(-0.46, 0.0, 1.75), (-0.63, -0.03, 1.75), (-0.77, -0.03, 1.84), (-0.82, -0.02, 1.98), (-0.75, -0.02, 2.05)],
         "rayons": [0.050, 0.042, 0.032, 0.022, 0.013], "casse": False},
        {"chemin": [(-0.52, 0.0, 1.80), (-0.64, 0.03, 1.62), (-0.74, 0.03, 1.54), (-0.79, 0.02, 1.62)],
         "rayons": [0.040, 0.032, 0.022, 0.012], "casse": False},
    ],
    "racines": [
        {"chemin": [(0.10, -0.02, 0.24), (0.34, -0.05, 0.09), (0.60, -0.10, 0.06), (0.80, -0.08, 0.07), (0.88, -0.06, 0.12)],
         "rayons": [0.105, 0.080, 0.056, 0.036, 0.016]},
        {"chemin": [(-0.10, -0.02, 0.24), (-0.34, 0.0, 0.09), (-0.58, -0.06, 0.06), (-0.78, -0.05, 0.07), (-0.87, -0.03, 0.12)],
         "rayons": [0.105, 0.080, 0.056, 0.036, 0.016]},
        {"chemin": [(0.0, -0.10, 0.22), (0.03, -0.32, 0.08), (-0.03, -0.50, 0.05), (0.02, -0.64, 0.04)],
         "rayons": [0.095, 0.070, 0.046, 0.018]},
        {"chemin": [(-0.05, -0.08, 0.20), (-0.24, -0.26, 0.07), (-0.38, -0.32, 0.05), (-0.50, -0.30, 0.04)],
         "rayons": [0.080, 0.058, 0.038, 0.016]},
        {"chemin": [(0.04, 0.08, 0.20), (0.14, 0.18, 0.08), (0.26, 0.22, 0.04)], "rayons": [0.080, 0.055, 0.020]},
    ],
}

# Racines rampantes, en mètres. `masse` : centre et demi-axes ; `oeil` : centre, azimut du regard et ce dont il monte,
# rayon, brin de sa paupière (fraction du rayon) ; `rayon` d'un bras à son pied et son `fuseau` (parts, une par point) ;
# `bras` : le cap de chacun et ses points (distance à l'axe sur ce cap, écart vers sa gauche, hauteur).
RAMPE = ((0.10, 0.0, 0.10), (0.34, 0.03, 0.07), (0.56, -0.05, 0.06), (0.74, -0.02, 0.05), (0.78, 0.09, 0.06), (0.70, 0.13, 0.06))
"""Un bras qui rampe, le bout enroulé à plat."""
TENTACULES = {
    "masse": ((0.0, 0.0, 0.05), (0.27, 0.26, 0.24)),
    "oeil": ((0.0, -0.19, 0.17), -90, 0.35, 0.085, 0.24),
    "rayon": 0.078, "fuseau": (1.15, 1.0, 0.84, 0.64, 0.44, 0.24),
    "bras": (
        (0, ((0.10, 0.0, 0.12), (0.40, 0.02, 0.10), (0.66, 0.0, 0.17), (0.80, 0.0, 0.30), (0.70, 0.0, 0.38), (0.62, 0.0, 0.31))),
        (184, ((0.10, 0.0, 0.12), (0.38, -0.02, 0.12), (0.62, 0.0, 0.22), (0.77, 0.0, 0.37), (0.66, 0.0, 0.45), (0.58, 0.0, 0.37))),
        (84, ((0.08, 0.0, 0.14), (0.34, 0.0, 0.18), (0.58, 0.02, 0.32), (0.74, 0.02, 0.46), (0.64, 0.02, 0.54), (0.56, 0.02, 0.45))),
        (138, ((0.08, 0.0, 0.14), (0.28, 0.0, 0.20), (0.46, 0.0, 0.33), (0.56, 0.0, 0.43), (0.47, 0.0, 0.50), (0.40, 0.0, 0.42))),
        (40, ((0.08, 0.0, 0.14), (0.30, 0.0, 0.18), (0.48, 0.0, 0.30), (0.58, 0.0, 0.40), (0.49, 0.0, 0.46), (0.42, 0.0, 0.38))),
        (-38, RAMPE), (-92, RAMPE), (-134, RAMPE),
    ),
}

# Ronces, en mètres. `ombre` : rayon et hauteur de la masse du dedans ; `nombre` de tiges ; `ecart` (degrés) de leur
# arrivée à l'opposé de leur départ, `hauteur` de leur sommet et `passe`, l'écart de leur milieu au centre (tirés) ;
# `rayon` de l'emprise d'une tige (tiré) ; `arc` : par point, sa part du rayon du côté du départ, ou de l'arrivée si elle est négative, sa
# part de la hauteur, sa part de l'écart du milieu ; `rayons` d'une tige ; `pas` : anneaux d'une épine à la suivante ;
# `foyer` : la hauteur du point d'où elles rayonnent ; `epine` : son demi-pied et sa longueur ; `baies` : rangs des
# tiges qui en portent, `baie` : leur rayon.
RONCES = {
    "ombre": (0.44, 0.52), "nombre": 16, "ecart": 75, "hauteur": (0.46, 0.80), "passe": (-0.34, 0.34), "rayon": (0.42, 0.60),
    "arc": ((0.93, 0.0, 0.0), (0.95, 0.42, 0.2), (0.68, 0.82, 0.7), (0.0, 1.0, 1.0), (-0.68, 0.82, 0.7), (-0.95, 0.42, 0.2),
            (-0.93, 0.0, 0.0)),
    "rayons": [0.036, 0.034, 0.031, 0.028, 0.027, 0.025, 0.022],
    "pas": 2, "foyer": 0.15, "epine": (0.020, 0.105), "baies": (1, 3, 6, 9, 11, 14), "baie": 0.034,
}

SOUCHE = {
    "rayons": 18,                           # rayons réguliers du plan de la souche, auxquels s'ajoutent ceux des gerces
    "profil": [(0.0, 0.330), (0.04, 0.315), (0.10, 0.295), (0.22, 0.282), (0.32, 0.278)],   # (hauteur, rayon) du fût
    "stries": 0.07,
    "grain": 0.025,
    "contreforts": ((0, 128, 270, 60, 200), 0.16, 0.10, 4),
    "coupe": 0.385,                         # hauteur de la coupe en son centre
    "pente": (0.05, 200),                   # pente de la coupe (m par m) et azimut vers lequel elle monte
    "lisiere": 0.010,                       # écart de hauteur de chaque sommet du bord d'écorce
    "cernes": (0.80, 0.58, 0.36, 0.16),     # gradins de la coupe (fraction du rayon), chacun plus bas que le précédent
    "gradin": 0.006,
    "coeur": 0.030,                         # creux du cœur sous le dernier gradin
    "relief": 0.003,                        # écart de hauteur de chaque sommet de la coupe
    # entaille d'abattage : azimut de la chute, distance du centre où elle commence (m), pente
    "entaille": (75, 0.13, 0.55),
    # charnière : nombre d'éclats, demi-longueur de la lèvre (m), largeurs et épaisseur d'un éclat (m), hauteurs (m),
    # dévers de côté (m), couché de la pointe vers la chute (m)
    "charniere": (8, 0.19, (0.035, 0.075), 0.018, (0.010, 0.065), 0.012, (0.005, 0.035)),
    # gerces : (azimut, demi-ouverture en degrés, fraction du rayon où elle commence, profondeur en m)
    "gerces": [(170, 2.5, 0.20, 0.035), (250, 2.0, 0.40, 0.028), (318, 2.5, 0.30, 0.032)],
    "gerce_au_flanc": (0.12, 0.10),         # la gerce sur le fût : rentrant (fraction du rayon), hauteur de décroissance (m)
    "racines": [
        {"chemin": [(0.22, 0.0, 0.14), (0.33, 0.03, 0.08), (0.43, -0.02, 0.045), (0.52, 0.01, 0.015)], "rayons": [0.060, 0.045, 0.030, 0.012]},
        {"chemin": [(-0.18, -0.12, 0.13), (-0.25, -0.22, 0.075), (-0.33, -0.27, 0.04), (-0.38, -0.35, 0.015)], "rayons": [0.058, 0.042, 0.028, 0.012]},
        {"chemin": [(0.0, 0.22, 0.13), (0.03, 0.33, 0.075), (-0.02, 0.43, 0.04), (0.01, 0.53, 0.015)], "rayons": [0.056, 0.042, 0.028, 0.012]},
        {"chemin": [(0.17, 0.17, 0.10), (0.24, 0.27, 0.05), (0.255, 0.315, 0.02)], "rayons": [0.045, 0.030, 0.010]},
        {"chemin": [(-0.22, 0.10, 0.10), (-0.32, 0.13, 0.05), (-0.41, 0.19, 0.02)], "rayons": [0.042, 0.028, 0.010]},
    ],
}

BUISSON = {
    # masses de feuillage : centre, taille
    "masses": [((0.02, 0.02, 0.38), 0.30), ((0.30, -0.24, 0.14), 0.26), ((-0.30, 0.19, 0.13), 0.25),
               ((0.06, 0.0, 0.68), 0.19), ((-0.24, -0.26, 0.10), 0.19), ((0.26, 0.24, 0.10), 0.18),
               ((-0.03, 0.36, 0.08), 0.15), ((0.40, 0.02, 0.07), 0.13), ((-0.02, -0.38, 0.07), 0.14)],
    "pied": (0.03, 0.07),                   # distance de l'ancre d'où part une tige, tirée entre ces bornes
    "rayons_tige": (0.016, 0.012, 0.006),   # section d'une tige au pied, à mi-course et sous sa masse (m)
    "coude": (0.35, 0.60),                  # le point de mi-course d'une tige : part de sa portée, part de sa montée
    # tiges nues, qui percent le feuillage : (azimut, portée, hauteur)
    "brindilles": [(120, 0.47, 0.50), (215, 0.50, 0.56), (20, 0.50, 0.58), (300, 0.22, 0.88)],
}

# Lianes pendues sous un houppier (`modele.lianes`) : leur nombre ; la hauteur d'où elles tombent et leur longueur (m,
# tirées) ; leur distance à l'axe (m, tirée) ; leur ventre de côté (part de leur longueur, tiré) ; leur rayon (m), leurs
# côtés ; leurs feuilles, par paire : leur nombre et leur taille (m).
LIANES = {
    "fromager": (10, (7.90, 8.30), (0.70, 2.10), (0.45, 0.80), (0.02, 0.06), 0.010, 3, (4, 0.055)),
    "racines-etrangleuses": (12, (4.90, 5.30), (0.60, 1.90), (0.80, 1.60), (0.02, 0.06), 0.014, 3, (4, 0.080)),
}

# Échasses du palétuvier : par cylindre de la recette de `rangs`, une racine en arceau, du fût (`hauteurs` de leur départ,
# m) au pied du cylindre, d'après `arc` (part de la portée, part de la hauteur du départ) ; `rayons` en parts de
# l'apothème ; `pousses` entre elles : (azimut, portée, hauteur du départ).
ECHASSES = {"rangs": (0, 1, 2, 3), "hauteurs": (1.95, 1.70, 1.62, 2.05), "arc": ((0.0, 1.0), (0.45, 0.94), (0.85, 0.62), (1.0, 0.0)),
            "rayons": (0.85, 0.80, 0.70, 0.55), "pousses": ((0, 0.50, 1.45), (92, 0.42, 1.35), (178, 0.52, 1.50), (268, 0.40, 1.30))}

# Socle de temple du figuier étrangleur : rangs du massif et de l'ombre de sa porte ; `retrait` de ses murs (m), pour les
# racines qui les longent ; `appareil` et `taille` (`geometrie.appareil`, `geometrie.moellon`) ; `coulees` : par racine
# sortie du fût, son azimut, l'écart de celui de son pied (degrés), son rayon (m) ; `depart` : distance à l'axe et
# hauteur de son départ (m) ; `crete` : ce dont elle passe au-dessus de l'arête (en rayons) ; `rayons` : sa section au
# départ, avant l'arête, sur elle, à mi-mur, au sol (parts de son rayon) ; `sol` : ce dont son pied s'écarte du mur (m).
RUINE = {
    "massif": 0, "porte": 1, "retrait": 0.11,
    "appareil": {"assises": 4, "pierres": (5, 5), "queue": 0.16, "ecart": 0.12, "retrait": 0.06},
    "taille": {"joint": 0.035, "arete": 0.10, "parement": (0.0, 0.10)},
    "coulees": ((18, 6, 0.13), (48, -9, 0.10), (78, 5, 0.12), (105, -8, 0.10), (140, 8, 0.12), (172, -6, 0.13), (205, 8, 0.10), (232, -5, 0.12),
                (296, 8, 0.12), (328, -8, 0.10)),
    "depart": (0.25, 2.25), "crete": 0.45, "rayons": (1.3, 1.1, 0.95, 0.80, 0.55), "sol": 0.03,
}
