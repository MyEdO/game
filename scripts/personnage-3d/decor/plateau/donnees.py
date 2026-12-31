"""Données des repères des plateaux de combat (#6519) : un GLB par décor `cible-d-archerie`, `pile-de-bois-d-oeuvre` et
`enseigne-sur-pied` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`),
dans son repère (x à l'est, le front de la recette vers -y, z vers le haut).

- `cible-d-archerie` : un paillasson rond de cordons de paille, cerclé de toile peinte rouge et écrue, sur un chevalet à
  trois pieds ; deux flèches plantées.
- `pile-de-bois-d-oeuvre` : deux tasseaux au sol, trois lits de planches séparés par des lattes, deux planches jetées dessus.
- `enseigne-sur-pied` : un poteau dans son patin, une potence, un panneau de planches pendu à deux tiges de fer, son cadre
  et sa chope en relief."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
MATERIAUX = {
    "cible-d-archerie": {"bois": ("bois", "bois-chene"), "paille": ("vegetal", "paille"), "rouge": ("vet1", "toile-rouge"),
                         "toile": ("vet2", "toile-ecrue"), "fer": ("metal", "fer-noirci")},
    "pile-de-bois-d-oeuvre": {"bois": ("bois", "bois-blond"), "tasseau": ("accent", "bois-chene")},
    "enseigne-sur-pied": {"bois": ("bois", "bois-chene"), "panneau": ("corps", "bois-mort"), "laiton": ("metal2", "laiton-dore"),
                          "fer": ("metal", "fer-noirci")},
}
BUDGET_TRIANGLES = {"cible-d-archerie": 6000, "pile-de-bois-d-oeuvre": 2500, "enseigne-sur-pied": 2500}
ANGLE_LISSE = {"bois": 30, "tasseau": 30, "panneau": 30, "paille": 50, "rouge": 30, "toile": 30, "fer": 40, "laiton": 40}
RETRAIT = 0.0005

# Cible : rang du paillasson et des pieds dans la recette ; `cordons` (rayon en parts du sien) et leur demi-grosseur `gros` (en
# parts de son rayon) ; `anneaux` de toile du dehors au centre (rayon en parts du sien, matériau) ; `demi` des pieds (m) ;
# `fleches` (point d'impact x, z en parts du rayon, longueur, rayon du fût en m).
CIBLE = {"paillasson": 0, "pieds": (1, 2), "bequille": 3, "cordons": (0.94, 0.79, 0.64, 0.49, 0.34, 0.19), "gros": 0.06,
         "anneaux": ((0.8, "toile"), (0.6, "rouge"), (0.4, "toile"), (0.2, "rouge")), "toile": 0.004, "demi": 0.045, "sommet": 0.28,
         "lisse": 0.17, "segments": 32,
         "fleches": ((0.1, 0.06, 0.07, 0.007), (-0.32, 0.34, 0.07, 0.007))}
# Pile : rangs des tasseaux, de la pile et des planches jetées ; `lits`, `par_lit` ; `jour` entre deux lits et entre deux
# planches (m) ; `retrait` du bout d'une planche (part de sa demi-longueur, tiré) ; `arete` (m).
PILE = {"tasseaux": (0, 1), "pile": 2, "dessus": 3, "lits": 3, "par_lit": 5, "jour": 0.06, "joint": 0.012, "retrait": (0.0, 0.05), "arete": 0.008,
        "lattes": (-0.62, 0.0, 0.62), "latte": 0.05, "jetees": ((-0.48, 0.42, 0.0), (0.42, 0.45, 0.06))}
# Enseigne : rangs du patin, du poteau, de la potence, des tiges et du panneau ; `planches` du panneau ; `cadre` (demi-largeur en m) ;
# `chope` : son contour (parts des demi-côtés du panneau), sa mousse, son anse.
ENSEIGNE = {"patin": 0, "poteau": 1, "potence": 2, "tiges": (3, 4), "panneau": 5, "planches": 5, "cadre": 0.03, "arete": 0.008,
            "chope": ((-0.32, -0.55), (0.2, -0.55), (0.25, 0.3), (-0.37, 0.3)), "mousse": ((-0.42, 0.3), (0.3, 0.3), (0.34, 0.52), (0.1, 0.64), (-0.2, 0.62), (-0.44, 0.5)),
            "anse": ((0.22, 0.14), (0.5, 0.1), (0.5, -0.32), (0.21, -0.36)), "relief": 0.006}
