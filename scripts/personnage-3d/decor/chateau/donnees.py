"""Données du château (#7264) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère (x à l'est, le front de la recette vers -y, z vers le haut).

Ce que les textes nomment ou supposent, salle par salle :

- la chambre du caporal Vielfrass et la Tour de Magnus (« Aventures à Ubersreik », ch. 10 ; Livre d'Ubersreik, ch. 05) :
  `buffet-a-la-carafe`, `table-du-caporal`, `tapis-au-verre-brise`, `vitre-percee`, `caque-de-brochets`, `treuil-a-contrepoids`,
  `piece-en-revision`, `pile-de-boulets`, `barils-de-poudre`, `ratelier-d-arbaletes`, `ratelier-de-hallebardes`,
  `harnais-de-la-reiksgard`, `table-aux-soldats-de-plomb`, `table-a-dessin`, `corne-a-soufflet` ;
- la forteresse de Roche Noire (Livre d'Ubersreik, ch. 03) : `cheminee-monumentale`, `banniere-d-altdorf`,
  `bannieres-arrachees`, `trone-ducal`, `table-de-siege`, `carte-au-mur`, `trophee-de-cerf`, `malles-et-draps`,
  `coffre-des-taxes`, `lit-de-dispensaire`, `table-de-chirurgien`, `pupitre-de-copiste`, `grande-bibliotheque`,
  `globe-celeste`, `lunette-astronomique`, `puits-d-oubliette`, `chevalet-de-question`, `clavecin`, `baignoire-au-drap`,
  `rayonnage-a-linge`, `lit-a-baldaquin`, `lit-de-camp` ;
- le Grauer Palast et la chapelle de Saint Arnold : `estrade-des-musiciens`, `paravent-du-cathay`, `vases-du-cathay`,
  `lit-lune-du-cathay`, `table-basse-laquee`, `tableau-de-la-main-pourpre`, `chaire-a-precher`,
  `banc-a-la-comete`, `autel-de-saint-arnold`, `benitier-de-pierre`, `graffitis-orques`, `cachette-de-wendelin`.

Illustrations directrices : la baie percée au soleil et le corps du caporal, l'écu fendu au cerf blanc, les bancs à la comète de la chapelle, le clavecin, le lit aux montants de dragon, le globe et la lunette des mages."""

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
    "email": ("vet1", "emaille"), "plume": ("accent", "toile-ecarlate"), "terre": ("corps", "terre-cuite"), "jade": ("vegetal", "toile-bleu-vert"),
}

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "buffet-a-la-carafe": ("bois brule laiton verre ambre faience", 5200),
    "table-du-caporal": ("bois argent papier cire flamme laiton velours", 2600),
    "tapis-au-verre-brise": ("bleu or ecru sang verre", 1800),
    "vitre-percee": ("granit fer verre or email noir", 3400),
    "caque-de-brochets": ("bois fer ecaille sel corde", 4200),
    "treuil-a-contrepoids": ("bois fer bronze granit corde", 6200),
    "piece-en-revision": ("bois fer bronze corde jute", 3600),
    "pile-de-boulets": ("bois fer corde", 4600),
    "barils-de-poudre": ("bois fer rouge jute", 4400),
    "ratelier-d-arbaletes": ("bois brun fer corde cuir", 4200),
    "ratelier-de-hallebardes": ("bois brun acier rouge bleu", 3000),
    "harnais-de-la-reiksgard": ("bois acier or rouge ecru plume cuir", 4600),
    "table-aux-soldats-de-plomb": ("bois vegetal terre argent rouge bleu", 5200),
    "table-a-dessin": ("bois papier noir laiton cuir fer", 3000),
    "corne-a-soufflet": ("bois fer bronze ivoire cuir", 3600),
    "cheminee-monumentale": ("granit ardoise cendre fer nuit argent brun", 5200),
    "banniere-d-altdorf": ("bois rouge bleu or", 1600),
    "bannieres-arrachees": ("bois nuit argent ecru", 3600),
    "trone-ducal": ("ardoise bois nuit argent ivoire rouge or", 5200),
    "table-de-siege": ("bois papier ardoise email vegetal terre rouge bleu", 5200),
    "carte-au-mur": ("bois papier email vegetal rouge noir", 1800),
    "trophee-de-cerf": ("bois poil ivoire noir", 2600),
    "malles-et-draps": ("bois drap cuir fer or", 3600),
    "coffre-des-taxes": ("bois fer or jute papier laiton", 5200),
    "lit-de-dispensaire": ("bois drap ecru sang verre terre", 3200),
    "table-de-chirurgien": ("bois cuir acier drap sang vert cuivre", 4200),
    "pupitre-de-copiste": ("bois papier cuir fer noir cire flamme laiton plume", 3400),
    "grande-bibliotheque": ("bois cuir rouge bleu papier jade fer", 6200),
    "globe-celeste": ("bois nuit or laiton", 4600),
    "lunette-astronomique": ("bois laiton cuir", 2200),
    "puits-d-oubliette": ("granit fer noir bois corde", 5200),
    "chevalet-de-question": ("bois fer corde cuir", 3400),
    "clavecin": ("noir brun ivoire or papier velours", 3600),
    "baignoire-au-drap": ("bois drap eau fer cuivre ecru", 4600),
    "rayonnage-a-linge": ("bois drap ecru bleu jute", 3600),
    "lit-a-baldaquin": ("bois velours ecru drap or", 6200),
    "lit-de-camp": ("bois jute ecru cuir fer rouge", 2600),
    "estrade-des-musiciens": ("bois brun papier laiton corde velours", 6200),
    "paravent-du-cathay": ("laque-noire laque or jade", 2600),
    "vases-du-cathay": ("bois faience email vegetal", 3600),
    "lit-lune-du-cathay": ("bois laque or ecru jade", 5200),
    "table-basse-laquee": ("laque laque-noire faience email velours or", 4200),
    "tableau-de-la-main-pourpre": ("bois drap pourpre papier rouge fer noir", 2600),
    "chaire-a-precher": ("bois brun or papier", 3600),
    "banc-a-la-comete": ("clair brun", 1800),
    "autel-de-saint-arnold": ("granit ombre drap cuir papier laiton cire flamme", 2400),
    "benitier-de-pierre": ("pierre granit eau", 2200),
    "graffitis-orques": ("sang", 1800),
    "cachette-de-wendelin": ("jute bleu ecru bois laiton cire flamme cuir faience papier noir verre vegetal", 2600),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}

RONDS = {"argent", "verre", "vert", "ambre", "faience", "email", "poil", "ecaille", "drap", "ecru", "velours", "cuir", "ivoire", "bronze", "cuivre",
         "cire", "corde", "jute", "eau", "terre", "pierre", "acier", "os", "plume", "vegetal", "jade", "sel", "or", "nuit", "rouge", "bleu"}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "emet": 50}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

# Le cerf saillant des Jungfreud, d'après l'écu fendu du Guide d'Ubersreik : silhouette et bois, en parts de sa demi-hauteur.
CERF = ((-.24, .46), (-.28, .52), (-.2, .6), (-.06, .64), (.06, .56), (.1, .4), (.2, .2), (.3, 0), (.36, -.2), (.34, -.34), (.42, -.52), (.38, -.74),
        (.28, -.74), (.3, -.52), (.2, -.36), (.1, -.3), (.06, -.5), (-.06, -.68), (-.15, -.63), (-.04, -.46), (-.02, -.22), (-.16, -.1), (-.3, -.14),
        (-.46, 0), (-.4, .06), (-.26, -.04), (-.12, .06), (-.34, .1), (-.48, .24), (-.44, .3), (-.3, .2), (-.14, .24), (-.1, .42))
BOIS_DU_CERF = (((-.1, .62), (-.16, .78), (-.1, .96)), ((-.15, .76), (-.28, .88)), ((-.02, .62), (.08, .78), (.06, .96)), ((.07, .76), (.2, .86)))

# La comète à deux queues de Sigmar : une étoile et ses deux queues ondées, en parts de son rayon.
COMETE = (((0, -.62), (.12, -.3), (.42, -.42), (.24, -.12), (.5, .06), (.2, .08), (.3, .5), (.12, .3), (.2, .86), (0, .42), (-.2, .86), (-.12, .3), (-.3, .5),
           (-.2, .08), (-.5, .06), (-.24, -.12), (-.42, -.42), (-.12, -.3)),)

# Une main ouverte, doigts vers le haut, en parts de sa demi-hauteur.
MAIN = ((-.3, -1), (.26, -1), (.34, -.4), (.62, -.05), (.72, .22), (.6, .28), (.38, .02), (.34, .7), (.22, .74), (.18, .14), (.14, .94), (0, .98), (-.02, .14),
        (-.1, .86), (-.24, .86), (-.2, .1), (-.34, .56), (-.48, .52), (-.42, -.1), (-.44, -.5))
