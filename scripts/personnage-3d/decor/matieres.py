"""Les matières des décors meublés (`chateau`, `guilde`, `grenier`, `tissage`, `mobilier`, `magicien`, `theatre`, `graal`, `charcuterie`, `loup`) : par nom, l'emplacement de la palette et la surface du catalogue."""

MATIERES = {
    "bois": ("bois", "bois-chene"), "clair": ("bois", "bois-blond"), "brun": ("bois", "noyer"), "brule": ("corne", "ombre"), "ombre": ("corne", "ombre"),
    "fer": ("metal", "fer-noirci"), "acier": ("metal", "acier-battu"), "laiton": ("metal2", "bronze-patine"), "or": ("metal2", "or-fin"),
    "bronze": ("metal2", "bronze-patine"), "argent": ("metal", "argenterie"), "cuivre": ("metal2", "cuivre"),
    "verre": ("vitre", "verre"), "vert": ("vitre", "verre-bouteille-vert"), "ambre": ("vitre", "verre-bouteille-ambre"),
    "braise": ("accent", "braises"), "granit": ("corps", "pierre-atre"), "pierre": ("corps", "albatre"), "ardoise": ("corps", "prop-ardoise"), "cendre": ("corps", "drap-terne"),
    "rouge": ("accent", "toile-ecarlate"), "bleu": ("vet1", "toile-bleue"), "nuit": ("vet1", "toile-bleue"), "ecru": ("vet2", "toile-ecrue"), "peinture": ("vet2", "toile-ecrue"),
    "drap": ("vet2", "soie"), "jute": ("cuir", "toile-de-jute"), "osier": ("cuir", "osier"), "pourpre": ("accent", "toile-chaos"), "noir": ("corne", "encre-noire"),
    "velours": ("accent", "velours"), "sang": ("accent", "sang-repandu"), "papier": ("vet2", "papier"), "cire": ("vet2", "cire"), "ambree": ("cuir", "cire-ambree"), "flamme": ("accent", "braises"), "braises": ("accent", "braises"),
    "cuir": ("cuir", "cuir-tanne"), "corde": ("cuir", "corde"), "os": ("corps", "os"), "ivoire": ("corps", "os"),
    "poil": ("cuir", "fourrure"), "blanc-poil": ("vet2", "pelage-blanc"), "ecaille": ("metal", "toile-peinte"), "sel": ("vet2", "soie"), "vegetal": ("vegetal", "feuillage"), "chou-pale": ("vegetal", "roseau"),
    "eau": ("vitre", "eau-dormante"), "biere": ("vitre", "biere"), "vapeur": ("vitre", "vapeur"), "laque": ("accent", "cire-a-cacheter"), "laque-noire": ("corne", "chitine"), "faience": ("vet2", "os"),
    "email": ("vet1", "emaille"), "plume": ("accent", "toile-ecarlate"), "terre": ("corps", "terre-cuite"), "terreau": ("corps", "terreau"), "ble": ("cuir", "paille"), "sable": ("corps", "gres-blond"), "ocre": ("cuir", "toile-orange"), "canard": ("vet1", "toile-bleu-vert"), "brique": ("accent", "toile-rouge"), "laine": ("corps", "laine"),
    "blanc": ("vet2", "petale"), "rougevif": ("accent", "petale-rouge"), "jaune": ("cuir", "petale-jaune"), "azur": ("vet1", "petale-bleu"), "violet": ("vet1", "petale-violet"),
    "rose": ("accent", "petale-rose"), "chair": ("corps", "couenne"), "farine": ("vet2", "albatre"), "jade": ("vegetal", "toile-bleu-vert"), "houblon": ("vegetal", "pigment-vert"),
    "pbleu": ("vet1", "pigment-bleu"), "por": ("cuir", "pigment-or"), "pvert": ("vegetal", "pigment-vert"), "pgris": ("corps", "pigment-gris"), "psuie": ("corps", "pigment-suie"), "rouille": ("accent", "pigment-rouille"), "pbrun": ("cuir", "pigment-brun"), "blanchi": ("bois", "bois-blanchi"), "grise": ("bois", "bois-grise"),
}

# La taille naine : un granit gris, mat, au grain serré, et l'étain des chopes.
NAINES = {**MATIERES, "meuliere": ("corps", "pierre-atre"), "granit": ("corps", "granit-taille"), "argent": ("metal", "acier-battu")}

# Celles dont les faces voisines se lissent large.
RONDS = {"argent", "peinture", "verre", "vert", "ambre", "faience", "email", "poil", "ecaille", "drap", "ecru", "velours", "cuir", "blanc-poil", "ivoire", "bronze", "cuivre",
         "cire", "ambree", "corde", "jute", "eau", "terre", "pierre", "acier", "os", "plume", "vegetal", "chou-pale", "jade", "sel", "or", "nuit", "rouge", "bleu", "ble", "sable", "farine",
         "ocre", "canard", "brique", "laine", "blanc", "rougevif", "jaune", "azur", "violet", "rose", "chair", "houblon"}
