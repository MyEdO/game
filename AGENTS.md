# AGENTS.md — RPG Warhammer Fantasy v4, sur le web

Le credo `.claude/credo.md` prime sur tout réflexe. Ce fichier ROUTE : ce qui sert AU MOMENT d'un
geste vit derrière son déclencheur.

## Ce qu'est ce projet

Un **jeu de rôle vidéoludique, sur le web et en français**, type *Neverwinter Nights / Baldur's Gate*
(tactique tour par tour, vue isométrique), basé sur **Warhammer Fantasy Roleplay** 4e ou 5e (au
choix) : 4 aventuriers à travers la campagne **L'Ennemi Intérieur**.

Ce dossier EST un vrai projet logiciel (`MyEdO/game`) : commits + push attendus, tronc `main`
(trunk-based). Le parent `Foundry/` ne s'applique PAS.

Mémoire committée `.claude/memory/` (en-tête de routage `MEMORY.md` + doctrines `user-*`) : injectée en local, son en-tête seul
en cloud ; se committe comme du code, jamais de git destructif dessus.

## Table de routage — lire le bon doc AU MOMENT du déclencheur

Un `docs/x.md` GÉNÉRÉ (jamais édité, ni commité) se produit par `npm run docs:x` ou `docs:build` ; un
script au nom différent du doc est entre parenthèses.

| Déclencheur | Lire |
|---|---|
| **Primitives partagées** — avant tout composant/module/op, et tout `Write` sous `src/` | `docs/primitives.md` |
| Politique `docs/`, où vit un module, pistes écartées, frontière orchestrateur/machinerie/donnée | `docs/architecture.md` |
| Quels systèmes existent, qui compose quoi | `docs/systemes.md` |
| « Le moteur sait-il faire X ? » (op, Condition, Trigger) | `docs/vocabulaire-mecanique.md` (`docs:vocabulaire`) |
| « Quelle couture fait X ? » (exports de `src/engine`) | `docs/index-moteur.md` |
| « Par où passe CE jet ? » | `docs/registre-jets.md` |
| Question RAW | `docs/raw/00-index.md`, puis `Source/` pour **citer** |
| Guide des règles pour la table | `scripts/docs/guide/` (`guide:construire`) |
| Détail d'un livre source | `docs/sources-vf.md` |
| Dessiner ou valider un écran | `.claude/rules/maquettes.md` |
| Jouer le noyau sans navigateur | `docs/hote-texte.md` (`docs:hote-texte`) |
| Signalement d’un joueur, fichier ou texte | `scripts/recette/signalement.ts` |
| Passif, corruption | `docs/systeme-passifs.md` (`docs:passifs`) |
| Triggers / événements de combat | `docs/combat-events-coherence.md` |
| Ajouter/curer une donnée | `docs/donnees.md`, `docs/ajouter-une-donnee.md` (`docs:ajouter-donnee`) |
| Authoring de map | `docs/map-authoring.md` |
| Créer/modifier une campagne | `docs/campagne-authoring.md`, skill `creer-une-campagne` |
| Créer un projet, travailler dans un projet | `.claude/rules/projets.md`, `npm run ops:projet` |
| Bâti, décor ou habitant d’une ville | `.claude/rules/references-des-villes.md` |
| Flux de jet différé (1 situation = 1 modale) | `docs/ajouter-un-flux-de-jet.md` (`docs:flux-de-jet`) |
| Intégrer un livre source (VF, ou VO autorisé) | `docs/ajouter-un-livre-source.md` |
| Sort, Prière, Bénédiction, Miracle, Rituel | `docs/ajouter-un-sort.md` (`docs:sort`) |
| Ajouter une icône, remplacer un emoji | `docs/ajouter-une-icone.md` (`docs:icones`) |
| Mécanique d'une entité (trait, talent, qualité…) | `docs/ajouter-une-mecanique.md` (`docs:mecanique`) |
| Cinématique, dialogue animé, geste d’une figurine | skill `animer-une-scene` |
| Rendu du monde, ambiance et modèles | `.claude/rules/rendu-du-monde.md` et `docs/architecture.md` |
| Relation inverse / index / auto-liage du Codex | `docs/codex-relations.md` |
| Qui lit ce champ JSON avant de le renommer ? | `docs/consommateurs-de-champs.md` (`docs:field-consumers`) |
| Forme d'un concept dans chaque dataset | `docs/structures-donnees.md` (`docs:structures`) |
| Absent à l'écran — gaté par une règle optionnelle ? | `docs/regles-optionnelles.md` |
| Reprendre un chantier après pause | `docs/reprise-apres-pause.md` (`docs:reprise`) |
| Sorts/miracles : état réel | `docs/sorts-implementation.md` (`docs:sorts`) |

## Règles strictes (NE PAS déroger)

1. **Aucune invention de règles.** Toute règle/valeur vient des livres autorisés : Atlas
   `docs/raw/00-index.md` d'abord — devoir rouvrir `Source/` est un DÉFAUT DE L'ATLAS à corriger —,
   `Source/` (`LDB <chap> l.<ligne>`). `Implémente` → rapport pur
   `docs/raw/implemente.generated.md` (`npm run raw:implemente`) ; dette = `src/data/raw.manifest.json` (topic non implémenté
   SANS entrée = CI rouge). Gardes : `scripts/raw/coverage.mjs`, `scripts/raw/reconcile.mjs`,
   `npm run docs:check`.
2. **Tout le contenu de campagne est éditable** (schéma de Scène unique) : aucune scène « en dur ».
3. **Le moteur (`src/engine`) reste pur et testé.** Le noyau et les hôtes en dépendent.
4. **Interface en français.** Suivre la maquette validée, les primitives et le thème partagés.
   Vérifier un écran dans sa page, à côté de sa maquette (`.claude/rules/maquettes.md`).
5. **Aucune retranscription des textes sources dans les `.json`** : toute prose est un copié/collé
   VERBATIM, en Markdown, jamais en HTML ni reformulée ; rendue par l’hôte. Garde :
   `src/data/no-html-in-prose.test.ts`. Campagne : skill `adapter-une-campagne` (fiche `user-doctrine-regle-5-campagne-repliques-et-narration-maison`).
6. **Un commentaire porte une réf nue** — jamais une paraphrase de règle, une excuse ni une pierre
   tombale (voir le credo). Garde : `src/comment-poison-guard.test.ts`.
7. **Pas de MJ — tout se modélise.** Ce que le RAW laisse « au MJ » reçoit un arbitrage EXPLICITE
   (donnée éditable taguée maison, ou choix joueur) ; une règle présente dans la source est
   IMPLÉMENTÉE, jamais reportée. Hors source → CustomStatblock, ou omission documentée.

> **Pour TOUT agent dépêché sur ce repo**, quel que soit son brief :
> - Toute règle de jeu se vérifie au `Source/` — brief et orchestrateur compris.
> - Le poison de ton périmètre se CORRIGE dans le geste ; hors périmètre, il va dans ton rendu avec
>   `fichier:ligne`. Un test qui verrouille un comportement faux se réécrit depuis le RAW.
> - Toute LOGIQUE est keyée par id STABLE, le `label` est de l'AFFICHAGE ; seule couture label→id :
>   `src/data/index.ts`, au CHARGEMENT (fiche `user-doctrine-ids-stables-labels-affichage`).
> - Tout arbitrage UTILISATEUR porte sa CITATION verbatim + date au ticket ou en fiche (#3175).
>   Sans citation, c'est une évaluation d'ingénierie révisable, jamais un précédent.

## Sources VF

Tout est en **français** sous `Source/`, dossiers préfixés `Warhammer v4 - ` / `WH - V4 - ` ; ceux
SANS ce préfixe sont la VO, lue par exception seulement : le **CRB**
(`Source/Warhammer Fantasy Roleplay 5e Core Rulebook/`), cœur de la 5e
(`user-doctrine-edition-5e-coeur-remplace-ldb-raw-sauf-errata`) ; la VO de L'Ennemi Intérieur, pour comprendre
(`user-doctrine-lecture-vo-campagne-pour-comprendre`) ; et ce qui manque à la VF, donnée MÉCANIQUE sans prose
(`user-doctrine-vo-fournit-la-donnee-mecanique-absente-de-la-vf`) ou SYSTÈME, par livre
(`user-doctrine-vo-autorisee-pour-tout-systeme-manquant`). Livres : **LDB** ·
**ADE I/II** · **EDO/EDOC** · **PDTC/PDTP** · **LRC/LRCC** · **EER/EERC** · **Middenheim** · **AA** · **ZI** · **MDG** · **ACE** · **MSRC** ·
**NADJ** · **VDM** · **ISS** · **BDR** · **MDR** · **AU1/AU2** · **NDS** · **CQF** · **CSTF** · **EDSH** · **HCVM** · **BNO** · **PDB** (fan) · VO : chacun pour son périmètre (tout livre FR peut fournir une règle, par PASSAGE) —
chemins et chapitres : `docs/sources-vf.md`. `src/data/*.json`, source APP-OWNED, s'édite au
Compendium, chaque entrée taguée à sa `source`.

## Pile et commandes

L’hôte web 2D (`hotes/pions/`) rend le jeu, la 3D par `hotes/immersion/` (Godot abandonné, fiche `user-doctrine-godot-abandonne-pour-l-hote-web`). Le noyau **TypeScript** joue les règles,
les scénarios et la coop avec un RNG à graine. **Vitest** en joue les suites.

```bash
npm install # pose les hooks git et les pilotes de fusion
echo '{}' | node scripts/hooks/bootstrap-conteneur.mjs # fil de projet claude.ai (hooks absents) : avant le 1er commit
npm run roguelite:construire # une page de jeu sous dist/, idem par projet
npm test # tests Vitest
npm run typecheck # tsc --noEmit
npm run typecheck:fast # typecheck incrémental (~7-10 s)
npm run gates # rejeu local de gates de ci.yml (--gates a,b, --serie)
npm run ops:chantier -- <N> · ops:publier -- --detache · ops:worktrees · ops:board [-- --liste|--creer] · ops:suivi -- <N> # .wt-<N>, train détaché, inventaire, Project GitHub, .git/suivi/<N>.json
npm run relay:dev # relay coop local ; relay:deploy pour publier
# Pages publiées : skill deployer
```

Régime de push, `package-lock` : `docs/reprise-apres-pause.md`.

## Architecture

```
src/engine/   règles WFRP4 PURES + testées (types, tests/DR, combat, ops.ts = GameOp, magic…)
src/noyau/    orchestration sans hôte (cascade, combat/, rollFlow…) ; monde/ (scene.ts = SCHÉMA)
src/hote/     commun aux hôtes du noyau (projection, sauvegardes, coop, réglages)
hotes/        affichages : pions/ (web 2D), immersion/ (3D), kit/, texte/ (MCP) ; godot/ (outillage des modèles 3D, maquettes)
projets/      un dossier par projet (jeu ou outil), sa zone de COUCHES
src/data/     base APP-OWNED (JSON commité, rien à régénérer après un clone) + exceptions manuscrites sourcées
src/scenes/   scénarios et fixtures du commun
server/       Worker Cloudflare du relay
```

## Pièges connus

- Aucun inventaire de GROUPE : tout objet va sur un héros (`Combatant.items`) via `giveTrapping`.
- Conventions propres à un chemin (`src/data`, `src/engine`, `src/scenes`…) :
  `.claude/rules/`, chargées à la lecture ou l'écriture d'un fichier qui correspond.
