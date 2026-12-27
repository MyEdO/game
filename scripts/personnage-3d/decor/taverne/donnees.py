"""Vaisselier de débit de boissons. Les deux tablettes, les joues et le fond suivent les boîtes de
la recette. Les pieds, le bahut à deux vantaux, les ferrures et les profils de verrerie sont des
proportions d’atelier. L’acier battu rend l’étain mat des chopes, le chêne les bouchons de liège.
Deux verres épais de bouteille distinguent les flacons de la vaisselle de grès et des pichets."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

MATERIAUX = {
    "etagere-de-taverne": {
        "bois": ("bois", "bois-chene"), "fer": ("metal", "fer-noirci"), "laiton": ("metal2", "laiton-dore"),
        "etain": ("metal", "acier-battu"), "gres": ("corps", "terre-cuite"), "engobe": ("accent", "albatre"),
        "vert": ("accent", "verre-bouteille-vert"), "ambre": ("accent", "verre-bouteille-ambre"),
    },
}
BUDGET_TRIANGLES = {"etagere-de-taverne": 16000}
ANGLE_LISSE = {"menuiserie": 21, "ferrures": 35, "vaisselle": 48}
RETRAIT = 0.0005

# Profils tournés en parts de hauteur et de rayon, pied, ventre, épaule et lèvre.
PROFILS = {
    "flacon": ((0, 0), (0, .85), (.04, 1), (.51, .97), (.59, .87), (.69, .42), (.72, .31),
               (.92, .30), (.94, .4), (.99, .4), (1, .32), (1, 0)),
    "fiole": ((0, 0), (0, .76), (.06, .89), (.3, 1), (.44, .93), (.58, .63), (.63, .34),
              (.91, .28), (.93, .38), (.98, .38), (1, .28), (1, 0)),
    "cruche": ((0, 0), (0, .62), (.075, .69), (.22, .9), (.45, 1), (.61, .94), (.8, .53),
               (.92, .5), (.96, .61), (1, .61), (1, .48), (.93, .41), (.76, .46), (.67, 0)),
    "chope": ((0, 0), (0, 1), (.07, 1), (.1, .92), (.8, .82), (.93, .84), (.95, .9), (1, .9),
              (1, .76), (.92, .73), (.12, .8), (.1, 0)),
}
ANSES = {
    "cruche": ((.46, .885), (.93, .9), (1.22, .811), (1.3, .67), (1.15, .55), (.9, .51)),
    "chope": ((.76, .86), (1.34, .87), (1.57, .76), (1.57, .38), (1.39, .26), (.84, .25)),
}
# Forme, matière, position latérale et profondeur vers la salle, hauteur, rayon, côté de l’anse.
# Cotes du service en mètres sur les deux tablettes, bas puis haut.
SERVICE = (
    (
        ("flacon", "vert", -.698, -.08, .433, .069, 0),
        ("flacon", "vert", -.544, -.064, .458, .071, 0),
        ("fiole", "ambre", -.394, -.075, .323, .076, 0),
        ("cruche", "gres", -.17, -.046, .362, .118, 1),
        ("flacon", "ambre", .157, -.075, .387, .066, 0),
        ("fiole", "vert", .32, -.05, .445, .086, 0),
        ("flacon", "vert", .49, -.09, .396, .068, 0),
        ("flacon", "gres", .642, -.067, .41, .079, 0),
        ("chope", "etain", -.64, .126, .216, .078, 1),
        ("chope", "etain", -.404, .094, .183, .072, 1),
        ("chope", "etain", .056, .106, .201, .08, 1),
        ("cruche", "engobe", .58, .111, .302, .097, -1),
    ),
    (
        ("cruche", "engobe", -.654, -.01, .402, .119, 1),
        ("fiole", "ambre", -.336, -.056, .436, .105, 0),
        ("flacon", "vert", -.146, -.07, .486, .065, 0),
        ("flacon", "ambre", .026, -.083, .415, .069, 0),
        ("cruche", "gres", .268, -.06, .386, .12, -1),
        ("fiole", "vert", .5, -.083, .385, .084, 0),
        ("flacon", "vert", .687, -.096, .479, .067, 0),
        ("fiole", "vert", -.422, .121, .272, .08, 0),
        ("fiole", "gres", -.008, .119, .296, .091, 0),
        ("chope", "etain", .472, .11, .219, .08, 1),
        ("chope", "etain", .687, .119, .19, .068, 1),
    ),
)
