"""Ulric assis. Le relevé de la sculpture de la chapelle conserve visage, mains, pelisse et hache
dans leur pose d’origine. Les teintes de roche passent par la pierre de taille, l’albâtre et
l’ardoise du catalogue, les creux des yeux par l’ombre, les agrafes et les filets du trône par
le bronze. Les cotes des assises sont en mètres au-dessus de la marche basse, celles du dossier
depuis le centre de la plinthe. Les pinacles terminent le dossier de part et d’autre du loup.
Provenance : modèle fait par Codex pour l’utilisateur, `effigie.obj` compris (utilisateur, 2026-12-21, #7142 : « La statue
d Ulric et de magnum ainsi que les autres statues sont de codex »)."""

REFERENCES = ("Livre d’Ubersreik : chapelle d’Ulric", "modèle fait par Codex pour l’utilisateur (#7142)")

# WH4_FR_BI_Livre_Ubersreik 05 l.131
MATERIAUX = {
    "statue-d-ulric": {
        "granit": ("corps", "pierre-atre"), "albatre": ("corps", "albatre"),
        "schiste": ("accent", "prop-ardoise"), "ombre": ("accent", "ombre"),
        "bronze": ("metal", "bronze-patine"),
    },
}
BUDGET_TRIANGLES = {"statue-d-ulric": 123000}
ANGLE_LISSE = {"effigie": 55, "trone": 22}
RETRAIT = 0.0005
RECUL = 0.837

# Hauteur à la tête de chaque marche, largeur, profondeur, matière.
MARCHES = (
    (0.312, 5.353, 4.498, "schiste"),
    (0.476, 5.062, 4.409, "albatre"),
    (1.216, 4.633, 4.248, "granit"),
    (1.328, 4.938, 4.399, "bronze"),
    (1.51, 5.163, 4.498, "schiste"),
)
# Largeur, niveau du centre, hauteur, profondeur, recul, matière.
TRONE = (
    (3.336, 2.439, 1.875, 2.299, 0.554, "schiste"),
    (3.427, 3.54, 0.35, 2.318, 0.527, "granit"),
    (3.455, 3.758, 0.128, 2.323, 0.528, "albatre"),
    (4.073, 5.201, 7.23, 0.57, 1.748, "schiste"),
    (3.781, 8.987, 0.345, 0.638, 1.766, "granit"),
    (3.249, 9.247, 0.233, 0.63, 1.762, "albatre"),
    (2.651, 9.478, 0.232, 0.664, 1.752, "granit"),
)
MONTANTS = (
    (0.434, 5.146, 7.214, 0.734, 1.663, "granit"),
    (0.559, 8.862, 0.221, 0.787, 1.662, "albatre"),
    (0.396, 8.98, 0.148, 0.628, 1.662, "schiste"),
)
AXE = 1.846
FILET = (0.039, 6.661, 4.147, 0.052, 1.271, "bronze")
PINACLE = ((9.039, 0), (9.039, 0.275), (9.768, 0.025), (9.768, 0))
