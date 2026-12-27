"""Magnus le Pieux, colosse doré de la Marktplatz d'Ubersreik (#7264) : `effigie.obj` debout, jambes écartées, armure à
collerette, le marteau tenu en travers du corps, sur un socle de pierre à deux marches et coins abattus. Les teintes du
relevé passent par l'or, le laiton doré, le bronze et l'ombre du catalogue. Cotes du socle en mètres.
Provenance : modèle fait par Codex pour l’utilisateur, `effigie.obj` compris (utilisateur, 2026-12-21, #7142 : « La statue
d Ulric et de magnum ainsi que les autres statues sont de codex »), les pièces ouvertes du relevé closes par un dos ou un bouchon."""

REFERENCES = ("Livre d’Ubersreik, ch. 04 : Marktplatz", "modèle fait par Codex pour l’utilisateur (#7142)")

# WH4_FR_BI_Livre_Ubersreik 04 l.211
MATERIAUX = {
    "statue-de-magnus": {
        "or": ("metal2", "or-fin"), "laiton": ("metal", "laiton-dore"), "bronze": ("metal", "bronze-patine"),
        "ombre": ("accent", "ombre"), "pierre": ("corps", "pierre-atre"),
    },
}
BUDGET_TRIANGLES = {"statue-de-magnus": 74000}
ANGLE_LISSE = {"effigie": 55, "socle": 22}
RETRAIT = 0.0005

# Dessus de chaque assise, largeur, profondeur, coin abattu, arête.
SOCLE = (
    (0.28, 5.4, 4.4, 0.5, 0.03),
    (0.54, 4.8, 3.8, 0.45, 0.03),
    (0.62, 4.3, 3.3, 0.42, 0.03),
    (1.06, 4.12, 3.12, 0.4, 0.012),
    (1.24, 4.36, 3.36, 0.42, 0.04),
)
