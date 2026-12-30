"""Données du carrosse (#7949), en mètres : un GLB pour la coque `carrosse` de `src/data/vehicles.json`. EDOC 07 l.186, l.202 : jusqu'à
six passagers, un plateau à bagages à l'arrière, des ornements héraldiques sur le toit, un conducteur, deux valets de pied
debout sur des marches de part et d'autre des bagages. Aucune illustration au corpus : proportions d'adaptation.
Repère de `gestes.py` : (x, front, haut), le timon vers +front ; l'emprise est recentrée, z = 0 reste le sol. Hors du GLB : l'attelage
et l'équipage. `caisse`, sur la palette, prend la couleur d'une maison."""

MATERIAUX = {"caisse": ("vet1", "cire-a-cacheter"), "laque": ("corne", "encre-noire"), "bois": ("bois", "bois-chene"), "or": ("metal2", "or-fin"), "fer": ("metal", "fer-noirci"),
             "laiton": ("metal2", "bronze-patine"), "velours": ("accent", "velours"), "cuir": ("cuir", "cuir-tanne"), "verre": ("vitre", "verre")}
ANGLE_LISSE = 40
BUDGET_TRIANGLES = {"carrosse": 30000}

# Le plan de chaque roue, à droite et à gauche de l'axe.
VOIE = .74
# Par train : son essieu sur le front, le rayon et les rais de ses roues, leurs tours par boucle du roulage.
TRAINS = {"av": {"f": 1.12, "rayon": .42, "rais": 10, "tours": 3}, "ar": {"f": -1.12, "rayon": .63, "rais": 12, "tours": 2}}
# La pointe du timon : son front, sa hauteur.
TIMON = (2.3, .56)
