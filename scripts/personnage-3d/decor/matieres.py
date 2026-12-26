"""Les matières des décors meublés (`chateau`, `guilde`, `grenier`) : par nom, l'emplacement de la palette et la surface du catalogue."""

MATIERES = {
    "bois": ("bois", "bois-chene"), "clair": ("bois", "bois-blond"), "brun": ("bois", "noyer"), "brule": ("corne", "ombre"), "ombre": ("corne", "ombre"),
    "fer": ("metal", "fer-noirci"), "acier": ("metal", "acier-battu"), "laiton": ("metal2", "bronze-patine"), "or": ("metal2", "or-fin"),
    "bronze": ("metal2", "bronze-patine"), "argent": ("metal", "argenterie"), "cuivre": ("metal2", "cuivre"),
    "verre": ("vitre", "verre"), "vert": ("vitre", "verre-bouteille-vert"), "ambre": ("vitre", "verre-bouteille-ambre"),
    "granit": ("corps", "pierre-atre"), "pierre": ("corps", "albatre"), "ardoise": ("corps", "prop-ardoise"), "cendre": ("corps", "drap-terne"),
    "rouge": ("accent", "toile-ecarlate"), "bleu": ("vet1", "toile-bleue"), "nuit": ("vet1", "toile-bleue"), "ecru": ("vet2", "toile-ecrue"),
    "drap": ("vet2", "soie"), "jute": ("cuir", "toile-de-jute"), "pourpre": ("accent", "toile-chaos"), "noir": ("corne", "encre-noire"),
    "velours": ("accent", "velours"), "sang": ("accent", "sang-repandu"), "papier": ("vet2", "papier"), "cire": ("vet2", "cire"), "flamme": ("accent", "braises"),
    "cuir": ("cuir", "cuir-tanne"), "corde": ("cuir", "corde"), "os": ("corps", "os"), "ivoire": ("corps", "os"),
    "poil": ("cuir", "fourrure"), "ecaille": ("metal", "toile-peinte"), "sel": ("vet2", "soie"), "vegetal": ("vegetal", "feuillage"),
    "eau": ("vitre", "eau-dormante"), "laque": ("accent", "cire-a-cacheter"), "laque-noire": ("corne", "chitine"), "faience": ("vet2", "os"),
    "email": ("vet1", "emaille"), "plume": ("accent", "toile-ecarlate"), "terre": ("corps", "terre-cuite"), "ble": ("cuir", "paille"), "sable": ("corps", "gres-blond"), "farine": ("vet2", "albatre"), "jade": ("vegetal", "toile-bleu-vert"),
}

# Celles dont les faces voisines se lissent large.
RONDS = {"argent", "verre", "vert", "ambre", "faience", "email", "poil", "ecaille", "drap", "ecru", "velours", "cuir", "ivoire", "bronze", "cuivre",
         "cire", "corde", "jute", "eau", "terre", "pierre", "acier", "os", "plume", "vegetal", "jade", "sel", "or", "nuit", "rouge", "bleu", "ble", "sable", "farine"}
