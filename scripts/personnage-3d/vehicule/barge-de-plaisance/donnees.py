"""Données de la barge de plaisance (#7949), en mètres : un GLB pour la coque `barge-de-plaisance` de `src/data/vehicles.json`, 6 m, à deux bancs.
Livre d'Ubersreik, ch. 05 l.29 : les hangars des von Bruner en abritent plusieurs ; MSRC 10 l.92. Aucune illustration au
corpus : proportions d'adaptation. `coque`, sur la palette, prend la couleur d'une maison."""

MATERIAUX = {"coque": ("vet1", "toile-ecarlate"), "bois": ("bois", "bois-chene"), "or": ("metal2", "or-fin"), "velours": ("accent", "velours"),
             "noyer": ("bois", "noyer"), "corde": ("cuir", "corde"), "fer": ("metal", "fer-noirci")}
ANGLE_LISSE = 45
BUDGET_TRIANGLES = {"barge-de-plaisance": 26000}
# L'enfoncement de la coque sous la flottaison.
TIRANT = .32
