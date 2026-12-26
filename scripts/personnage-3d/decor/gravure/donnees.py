"""Les gravures de la chapelle de Saint Arnold (#7264) : sept victoires de Sigmar taillées dans des panneaux de bois peint, une
par décor. `<id>.obj` porte les teintes de la feuille en lames minces, posées sur son fond ; le panneau, son bandeau et
sa tablette les encadrent. Cotes en mètres.
Provenance : dessins faits par Codex pour l’utilisateur, comme les statues (utilisateur, 2026-12-21, #7142 : « La statue d Ulric
et de magnum ainsi que les autres statues sont de codex »)."""

REFERENCES = ("Aventures à Ubersreik, ch. 10 : chapelle de Saint Arnold", "modèle fait par Codex pour l’utilisateur (#7142)")

# WH4_FR_BI_Livre_Ubersreik 03 l.164
IDS = tuple(f"gravure-{n}" for n in range(1, 8))
MATERIAUX = {id_: {
    "papier": ("vet2", "cire"), "ocre": ("bois", "bois-blond"), "dore": ("vet2", "toile-de-jute"), "gris": ("corne", "drap-terne"),
    "brun": ("corne", "bois-chene"), "rouille": ("accent", "terre-cuite"), "bois": ("bois", "bois-chene"), "or": ("metal2", "bronze-patine"),
} for id_ in IDS}
NOEUDS = {"feuille": ("papier", "ocre", "dore", "gris", "brun", "rouille"), "cadre": ("bois", "or")}
BUDGET_TRIANGLES = dict.fromkeys(IDS, 9000)
ANGLE_LISSE = {"feuille": 20, "cadre": 25}
RETRAIT = 0.0005

BAS = 0.93
FEUILLE = (0.8, 1.28)
MARGE = 0.05
