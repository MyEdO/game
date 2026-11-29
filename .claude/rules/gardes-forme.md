---
paths:
  - "scripts/guards/**"
  - "scripts/hooks/**"
  - "**/*guard*.test.ts"
---

# Forme d'une garde

- Une garde porte dans SON fichier un en-tête structuré : question posée (A→B→C), primitive employée, périmètre mesuré, angles morts, baseline (`decroissant` et sa raison), ticket. Une doc des gardes se dérive de ces en-têtes, jamais d'un manifeste parallèle. Un fichier de garde sans cet en-tête est un défaut, corrigé dans le geste qui le traverse. Une indirection qui « exige des types » est une couture manquante à créer, pas une exception à tolérer. `user-doctrine-gardes-schema-unique-manifeste`
- Une garde finit par un verdict qui GATE (sortie non nulle) : une garde qui mesure sans gater ne protège rien. Vérifie-le avant de croire une garde. `user-doctrine-gardes-schema-unique-manifeste`
- Une garde détecte une FORME (AST) et dérive sa vérité du CATALOGUE, sans allowlist. Une exemption se pose au SITE, avec un test committé qui prouve sa légitimité, jamais sur un fichier ni dans une liste. La preuve par mutation emploie un cas délibérément mal nommé ; le cas fondateur réintroduit fait rougir la garde, sinon ajoute un second signal ou écris sa limite de portée dans l'en-tête. `user-doctrine-garde-exemption-au-site-forme-et-catalogue`
- Une directive qui redéfinit un invariant (qui contrôle, qui possède, ce qui compte comme X) re-juge dans le même lot les exemptions STRUCTURELLES accordées sous l'ancien. Grep les exclusions de principe des scanners et juge-les une à une : reconfirmée, elle se re-date ; caduque, elle devient le stock du lot suivant (#1728). `isWorldDie` (`scripts/guards/lib/rollSeamExclusivity.mjs`)
- Un chantier perf sur une suite de gardes ou de tests commence par son profil PAR ÉTAPE (énumération, lecture, parse, visite, constructeur), mesuré en JSON, avant de nommer la cause. Chaque hypothèse du brief porte sa sonde discriminante ; tout gain se mesure en A/B ALTERNÉ.
- Une mémoïsation partagée entre fichiers exige un arbre scanné statique pendant le run (écrivain unique nommé) et un prix de rétention par worker chiffré. Sinon, elle reste intra-fichier et paresseuse.
