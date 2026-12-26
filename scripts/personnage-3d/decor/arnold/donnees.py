"""Saint Arnold dans sa niche, à la chapelle de Roche Noire (#7264) : `effigie.obj` debout, le genou au crâne porté en avant,
la flamberge dressée d'une main, son livre au bras ; autour, l'arc de pierre blonde sur ses deux colonnes, le socle à trois
assises et ses deux cierges ; et la travée voisine, son bloc au livre ouvert, son écu au crâne et son médaillon au marteau. Cotes en mètres, `effigie.obj` à neuf dixièmes de sa taille d'origine.
Provenance : modèle fait par Codex pour l’utilisateur, `effigie.obj` compris (utilisateur, 2026-12-21, #7142 : « La statue
d Ulric et de magnum ainsi que les autres statues sont de codex »), les pièces ouvertes du relevé closes."""

REFERENCES = ("Aventures à Ubersreik, ch. 10 : chapelle de Saint Arnold", "modèle fait par Codex pour l’utilisateur (#7142)")

# WH4_FR_BI_Livre_Ubersreik 03 l.164
PIERRES = {"blonde": ("corps", "gres-blond"), "noircie": ("corps", "pierre-atre")}
FEUX = {"cire": ("vet2", "cire"), "flamme": ("accent", "braises")}
MATERIAUX = {
    "statue-de-saint-arnold": {
        "metal": ("corps", "bronze-antique"), "clair": ("metal", "bronze-poli"), "ombre": ("corps", "drap-terne"), "or": ("metal2", "or-fin"),
        "laiton": ("metal2", "bronze-patine"), **PIERRES, **FEUX,
    },
    "travee-de-lecture": {
        "lin": ("vet2", "toile-ecrue"), "papier": ("vet2", "papier"),
        "rouge": ("cuir", "cuir-tanne"), "encre": ("corne", "encre-noire"), "os": ("corps", "os"), **PIERRES, **FEUX,
    },
}
NOEUDS = {
    "statue-de-saint-arnold": {"effigie": ("metal", "clair", "ombre", "laiton", "or"), "niche": ("blonde", "noircie"), "cierges": ("laiton", "cire"), "emet": ("flamme",)},
    "travee-de-lecture": {"niche": ("blonde", "noircie"), "cierges": ("cire",), "livre": ("lin", "papier", "rouge", "encre", "os"),
                          "emet": ("flamme",)},
}
BUDGET_TRIANGLES = {"statue-de-saint-arnold": 56000, "travee-de-lecture": 7000}
ANGLE_LISSE = {"effigie": 55, "niche": 30, "cierges": 40, "livre": 40, "emet": 50}
RETRAIT = 0.0005
SOL = 0.8
RECUL = 0.06

# Demi-largeur, fond et naissance de l'arc ; rayon des colonnes.
BAIE, FOND, NAISSANCE, COLONNE = 0.74, 0.42, 2.46, 0.088
# Bas, haut, demi-largeur, front de chaque assise du socle.
SOCLE = ((0.0, 0.14, 0.99, 0.4), (0.14, 0.68, 0.8, 0.3), (0.68, 0.8, 0.88, 0.38))
# Hauteur, rayon de chaque bague d'une colonne, de sa base à son tailloir.
BAGUES = ((0.14, 0.16), (0.24, 0.17), (0.3, 0.11), (2.12, 0.1), (2.16, 0.13), (2.2, 0.11), (2.3, 0.17))
CIERGES = ((-0.6, 0.4), (0.62, 0.32))
# Le dessus de la table de lecture.
TABLE = 1.06
