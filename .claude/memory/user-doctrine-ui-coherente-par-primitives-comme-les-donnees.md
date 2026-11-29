---
name: user-doctrine-ui-coherente-par-primitives-comme-les-donnees
description: "Arbitrage utilisateur ; porteur : .claude/agents/ecraniste.md, hotes/godot/cibles/propositions/kit.md"
metadata:
  type: user
---

**Verbatim (2026-09-04)** : « N'oublie pas les concepts lié a l'UI et les primitives. Le but est toujours d'avoir une interface cohérente dans toute l'application, comme on fait avec notre structure de donnée. »
**Verbatim (2026-09-04)** : « si on doit modifier l'interface, on n'a juste qu'a toucher aux primitives plutot que partir a la chasse de tous les écrans de l'application »
**Verbatim (2026-07-12)** : « J'y crois pas une seule seconde à des classes mono-écrans personnellement, c'est une excuse à la dérive »
**Verbatim (2026-09-18)**, #1800 : « Ca serait vraiment cool que les écrans n'aient qu'a utiliser que les primitives et les classes, sans styles inline. C'est comme ca que fonctionnent les bibliotheque de style non ? »
**Verbatim (2026-09-18)**, #1800, option choisie (A1) : « Un module CSS d'écran ne déclare que du PLACEMENT (grille, gap, largeur, position) ; toute IDENTITÉ (couleur, bordure, police, rayon, ombre) vit dans une primitive. Le nombre de classes n'est plus compté »
**Verbatim (2026-09-18)**, #1800, option choisie (A2) : « Seule forme légale de `style=` : un objet dont toutes les clés sont des variables CSS consommées par une classe. Toute propriété CSS directe inline entre au stock décroissant »
**Verbatim (2026-10-08)**, #1678/#1703 : « Oui, sans oublier les primitives. Un jeu a une cohérence sur l'ensemble de ses écrans, et parfois certains écrans sont repris d'un système a l'autre ou en partie, voir est unique. »

Porteur : `.claude/agents/ecraniste.md`, `hotes/godot/cibles/propositions/kit.md`
