/**
 * Génère docs/sources-vf.md — détail des livres sources VF autorisés (chapitres, périmètre par
 * passage, historique d'extraction). La part FACTUELLE (id, abréviation, dossier `Source/…`) est
 * DÉRIVÉE de `src/data/books.json` (fail-fast si un id cité ici disparaît/est renommé) ; la part
 * ÉDITORIALE (périmètres par passage, arbitrages datés, avertissements d'extraction) N'EST PAS
 * dérivable de la donnée — elle vit ICI, en dur, comme les préambules de
 * `scripts/docs/build-systemes.mjs` / `scripts/gen-sorts-doc.mts`.
 *
 * Le lanceur des dérivés applique le mode `--check` en CLI et depuis `build-all.mjs`.
 *
 *   node scripts/docs/build-sources-vf.mjs
 */
import { lancerDepuisCLI } from './lib/ecriture-derives.mjs'
import { REGISTRE_LIVRES as BOOKS, estLivreExtrait, livreExtraitDe } from '../raw/_lib.mjs'

/** Le corps rendu et les messages du lanceur, sans rien écrire. */
function rendu() {
  // TOUT livre du registre, EXTRAIT ou non (`label`) : `livreExtraitDe` ne rend que les extraits —
  // `dir` ci-dessous passe par lui.
  const byId = new Map(BOOKS.map((b) => [b.id, b]))

  function book(id) {
    const b = byId.get(id)
    if (!b) {
      console.error(`build-sources-vf — livre "${id}" introuvable dans src/data/books.json (renommé/supprimé ?)`)
      process.exit(1)
    }
    return b
  }

  /** Chemin `Source/…/` d'un livre EXTRAIT (fail-fast si `dir` absent — ce script ne devine jamais). */
  function dir(id) {
    const b = book(id)
    if (!livreExtraitDe(id)) {
      console.error(`build-sources-vf — livre "${id}" (${b.label}) n'est pas EXTRAIT dans books.json (\`abbr\` et \`dir\`)`)
      process.exit(1)
    }
    return `${b.dir}/`
  }

  const abbr = (id) => book(id).abbr
  const extractedCount = BOOKS.filter(estLivreExtrait).length

  const out = `# Sources VF — détail des livres autorisés

> ⚠️ Fichier GÉNÉRÉ par \`node scripts/docs/build-sources-vf.mjs\` (\`npm run docs:sources-vf\`) — NE PAS ÉDITER À LA MAIN.
> Source factuelle (id, abréviation, dossier \`Source/…\`) : \`src/data/books.json\`. Part éditoriale (périmètres
> par passage, arbitrages datés, avertissements d'extraction) : maintenue dans ce script — pas dérivable de la
> donnée. Extrait verbatim du CLAUDE.md (dégraissage 2026-07-05) : lire ici pour le détail d'un livre ; la règle
> et la liste compacte restent dans \`AGENTS.md\`.

**Périmètre mesuré / angles morts** — les chemins \`Source/…\` et abréviations ci-dessous sont LUS depuis
\`src/data/books.json\` (\`id\`/\`abbr\`/\`dir\`) : un livre renommé/déplacé casse ce script au lieu de laisser le
\`.md\` mentir. Le compte « ${extractedCount} livres » (paragraphe Atlas) = nombre d'entrées de \`books.json\` portant
un champ \`dir\` (livre effectivement extrait sous \`Source/\`) ; un livre \`langue: "VF"\` SANS \`dir\` (ex. les
bestiaires d'auteur ${abbr('guide-frenchy')} et ${abbr('bestiaire-non-officiel')}) est une édition française CONNUE mais NON
EXTRAITE — ce script ne peut pas distinguer « pas de VF » de « VF pas encore sourcé », il rapporte l'un ou
l'autre selon le champ \`dir\`, jamais une hypothèse. Le reste (chapitres, périmètres par passage, arbitrages
datés, méthodologie d'extraction) est de l'ÉDITORIAL fixé dans ce script, non re-dérivé à chaque run — une
décision de périmètre qui change se corrige ICI, à la main, comme tout arbitrage.

Tout est en **français** sous \`Source/\`, dossiers préfixés **\`Warhammer v4 - …\`**. Les dossiers
SANS ce préfixe (Enemy Within…, Altdorf…) sont la **VO** (base de
connaissance MJ du dépôt parent) — **ne jamais les lire/citer** ici (la donnée du jeu est FR :
CC/CT/F/E…). **Exceptions** (\`AGENTS.md\` § *Sources VF*) : \`Source/Warhammer Fantasy Roleplay 5e Core Rulebook/\`,
livre VO AUTORISÉ ; la VO de L'Ennemi Intérieur se lit pour comprendre, fiche
\`user-doctrine-lecture-vo-campagne-pour-comprendre\` ; une donnée MÉCANIQUE absente de la VF se prend à la
VO (nombres, ids et noms FR seulement, jamais de prose, \`source\` au livre VO réel), fiche
\`user-doctrine-vo-fournit-la-donnee-mecanique-absente-de-la-vf\` ; un SYSTÈME qu'aucun livre VF ne couvre se
prend au livre VO qui le décrit, inscrit ci-dessous, fiche \`user-doctrine-vo-autorisee-pour-tout-systeme-manquant\`.
Au moindre doute, **lire le \`.md\` et citer**
\`LDB <chap> l.<ligne>\` / \`ADE…\`.

> **Couche de lecture consolidée = l'Atlas [\`docs/raw/\`](raw/00-index.md)** : il agrège
> ces ${extractedCount} livres par domaine + catalogues de stats. Lis l'Atlas pour comprendre/vérifier ; n'ouvre \`Source/\`
> que pour **citer** ou lever un doute. ⚠ **Source ré-extraite à Marker le 2026-06-22** (tables fiables,
> remplace l'ancien OCR pymupdf4llm) → les **n° de ligne** des anciennes réfs \`l.<ligne>\` ont **dérivé**
> (le **chapitre** reste juste, la **ligne** est approximative) ; pipeline \`scripts/raw/marker-*\` + \`reextract-all.sh\`.

## RÈGLES & STATS — périmètres documentés (règle 1)

> Tout livre FR peut fournir des règles (#277). La dichotomie livre-de-règles / livre-de-contenu
> ne se juge PAS au niveau du livre : le périmètre s'établit **par passage**, documenté ici, au même
> standard partout (verbatim citable \`l.<ligne>\`, extraction FR dans \`Source/\` obligatoire — un livre sans
> extraction ne peut pas fournir de mécanique vérifiable). La VO fournit les règles du Core Rulebook 5e,
> et, hors de lui, les seuls nombres d'une donnée mécanique que la VF n'imprime pas (\`AGENTS.md\` §
> *Sources VF*) ; une entrée VO sans ancre \`data-folio\` relève sa \`source.page\` au sommaire ou aux renvois
> internes du livre (\`source.note\`).

- **${abbr('livre-de-base')}** = \`${dir('livre-de-base')}\` — chapitres \`NN - Titre.md\` ;
  les commentaires de code \`LDB <n> l.<ligne>\` pointent ces fichiers. Chapitres clés :
  06 Classes · 07 Carrières · 08 Statut · 09 Compétences · 10 Talents · 12 Tests · **13 Combat** ·
  15 Déplacement · **16 États** · **17 Destin et Résistance** (« Résilience/Détermination ») ·
  **18 Traumatisme** (critiques) · 19 Corruption · 20 Maladies · **21 Psychologie** ·
  40-43 Prières/Bénédictions/Miracles · 46-51 Règles magiques/Sorts/Magie des Couleurs/Sorcellerie ·
  58 Monnaie · 59 Faire son marché · 60 Fabrication · 61 Encombrement · **62 Les armes** ·
  **63 Armures** · 71 Drogues et poisons · **76 Point d'Impact des Créatures** · 77-83 bestiaire ·
  **85 Traits de créature**. Index : \`00 - Index.md\`.
- **${abbr('archives-de-l-empire-1')}** = \`${dir('archives-de-l-empire-1')}\`.
- **${abbr('archives-de-l-empire-2')}** = \`${dir('archives-de-l-empire-2')}\`.
- **${abbr('ennemi-dans-l-ombre')}** (L'Ennemi dans l'Ombre, T1) = \`${dir('ennemi-dans-l-ombre')}\` — périmètre
  RE-VÉRIFIÉ au \`Source/\` (2026-09-13) : le livre ne porte **aucun bloc de Sort** (zéro \`**NI :**\` sur
  l'ensemble de ses chapitres) **ni de Talent** ; ses seuls blocs de créature sont **Horreur rose / Horreur bleue de
  Tzeentch** (\`EDO 71 l.137-151\`, folio 114) — les **Furies du Chaos**, les 3 Talents de culte et les Sorts du
  Chaos que l'on croisait attribués « EDO folios 7X-8X » sont en réalité **EDOC 085-106** (Chapitre 9) (voir l'entrée suivante).
  Nouvelles règles propres à EDO = **Appendice 2** (folios 145-149) : PNJ, portes & serrures, fièvre cérébrale
  pourpre + symptômes, 6 Traits de créature et 5 Mutations (folios 147-148), Anneau d'Opsianon.
  2026-07-11 (#309) : Calendrier Impérial (Annexe 3, folios 149-150 — mois/jours/intercalaires ;
  la table est INTROUVABLE au LDB, l'ancienne attribution « LDB » des datasets calendrier était fausse).
- **${abbr('ennemi-dans-l-ombre-compagnon')}** (Compagnon T1) = \`${dir('ennemi-dans-l-ombre-compagnon')}\` — véhicules ;
  **ch.9 « La Main pourpre »** = la source RÉELLE de la matière Tzeentch (folios 75-85) : les Talents de culte
  (\`EDOC 091 l.15-31\` — Bénédiction de Tzeentch, Disciple du changement, Double vie, folio 75), les Sorts du
  Chaos avec leurs blocs NI/Portée (folios 79-83), Marque de Tzeentch (folio 83), **Furies du Chaos** (folio 84),
  **Horreurs de Tzeentch** (folio 85). Avant de taguer \`book\`+\`page\` sur une entrée « Chaos T1 », vérifier au
  \`Source/\` de quel des deux volumes vient le bloc.
- **Middenheim** = \`${dir('middenheim')}\` — origines humaines + carrière Frère Loup.
- **${abbr('aux-armes')}** (Aux Armes / *Up in Arms*) = \`${dir('aux-armes')}\` — supplément combat & armes (autorisé 2026-06-14 ;
  source des talents Fusilier, Commandant d’équipe, etc.).
- **${abbr('zoo-imperial')}** (Zoo Impérial / *The Imperial Zoo*) = \`${dir('zoo-imperial')}\` — créatures exotiques + le trait
  **Redoutable** (*Grim*) (autorisé 2026-06-14). Donnée **curée à la main directement dans
  \`src/data/*.json\`** (commitée, éditable au Codex), chaque entrée taguée à sa \`source\`.
- **${abbr('mer-des-griffes')}** (La Mer des Griffes / *Sea of Claws*) = \`${dir('mer-des-griffes')}\` — **cadre côtier + règles navales**
  (autorisé 2026-06-22) : navires & construction/artillerie (ch.12), navigation/manœuvres/**combat naval** + dégâts &
  Critiques sur navire (ch.13), tests d'équipage & moral (ch.14), longs voyages/commerce/**activités & maladies en mer**
  (ch.15), classe **Côtier** (ch.9) + carrières norses (ch.7), cultes **Manann/Stromfels** + miracles
  (ch.10-11), magie des mers (ch.2), **bestiaire marin** + capitaines nommés (ch.16). Comme AA/ZI : extraction curée à la main.
- **${abbr('altdorf-couronne-de-l-empire')}** (Altdorf – Couronne de l'Empire) = \`${dir('altdorf-couronne-de-l-empire')}\` — **cinq passages** :
  les **armoiries d'Altdorf** (ACE 16 l.9-11 : couronne, marteau, tête de griffon ; l'emblème \`armoiries-d-altdorf\` de
  \`garde-robe.json\`, #5638) ; les **couchages d'un établissement d'hébergement** (ACE 23 l.56 : prix absolus et risque de maladie de la salle commune et du
  repas de l'asile de nuit, forme de \`PlaceService.rest.couchages\`, #4277) ; l'**immeuble de bas-fond**
  (ACE 49 l.83-87 : galeries, torchis, une pièce par famille ; \`modeles-de-batiment.json\`, #7142) ; les **bâtiments
  qu'une ville se donne** (ACE 04 à 07, champ \`construction\` de \`lieux-services.json\`, #6075) ; l'**Annexe I « Activités à Altdorf » (ch.12)** : les Activités « entre deux aventures » gated par lieu (Pénitence,
  Entraînement à une arme inhabituelle, Tester des objets magiques, Mécénat, Recherche universitaire) — cf. \`activities.json\`
  (\`book: "${book('altdorf-couronne-de-l-empire').id}"\`, l'id de \`books.json\` ; \`where: ["altdorf"]\`). Le reste du livre = contenu de campagne (tout passage de
  règle supplémentaire s'ajoute au périmètre ici, arbitrage 2026-07-10). Comme AA/ZI/MDG : extraction curée à la main.
- **${abbr('mort-sur-le-reik-compagnon')}** (Mort sur le Reik – Compagnon) = \`${dir('mort-sur-le-reik-compagnon')}\`
  — autorisé 2026-07-10 (#277). Périmètre constaté : **ch.5 « Navigation
  fluviale »** (tables de \`river-navigation.json\`/\`river-perils.json\`, critiques fluviaux
  \`tables-de-coque.json\`/\`critiques-de-coque.json\`), **ch.10 « Personnalisation »** (traits navals d'aménagement de
  \`naval-traits.json\` : bouteur, murs blindés, coque de course, safran, plat-bord, allègement, gréement de
  course, fourquines), **ch.13 « Bestiaire fluvial »** (créatures), **ch.14 « Maladies transmises par
  l'eau »** (maladies/symptômes/états, \`water-exposure.json\`), véhicules fluviaux. Curation à la main.
- **${abbr('pretires-du-pouvoir-derriere-le-trone')}** (Le Pouvoir derrière le Trône – Prétirés) = \`${dir('pretires-du-pouvoir-derriere-le-trone')}\`
  — **document à part : les deux prétirés Erina Eberhauer et Golthog** (fiches officielles VF, arbitrage utilisateur
  2026-11-11, verbatim au ticket #3964) ; fiches sans folio imprimé.
- **${abbr('pouvoir-derriere-le-trone-compagnon')}** (Le Pouvoir derrière le Trône – Compagnon) = \`${dir('pouvoir-derriere-le-trone-compagnon')}\`
  — compagnon du tome 3. Chapitres (liste de découpe \`scripts/raw/decoupes/pouvoir-derriere-le-trone-compagnon.json\`) :
  La Réception du Graf · Aventures secondaires (dont Golthog, l'ogre mercenaire) · Le Sceptre de Jade, guide du
  Meneur de Jeu (Slaanesh, cultistes, Domaine de Slaanesh) · **Le Culte d'Ulric** (temples, Ar-Ulric, adeptes,
  présages et augures, **Miracles d'Ulric**, index géographique du duché de Middenheim) · Quelques personnages
  importants et Vieilles connaissances (PNJ) · aventures Le Changelin, Le Rituel, Des crânes volants. Curation
  \`src/data\` à la main (tag \`source.book: "${book('pouvoir-derriere-le-trone-compagnon').id}"\`) ; tout passage de
  règle curé s'ajoute au périmètre ici.
- **${abbr('rat-cornu-compagnon')}** (Le Rat Cornu – Compagnon) = \`${dir('rat-cornu-compagnon')}\` — compagnon du
  tome 4. Chapitres (liste de découpe \`scripts/raw/decoupes/rat-cornu-compagnon.json\`) : Histoire des skavens ·
  Une multitude de clans · **L'Arsenal skaven** (armes et équipements) · **Magie skaven** (utilisateurs de magie) ·
  **Bestiaire** (bestiaire skaven) · L'Apprenti · Le Complot skaven · Le Croc Jaune (guide du culte, cultistes,
  sorciers) · Guide des Montagnes du Milieu (dont **Bestiaire des montagnes**) · Le Fort d'Airain · Rencontres
  fortuites · **Nain Brise-fer** (carrière, Gromril) · aventures Un peu d'aide de mes (nouveaux) amis (Middenheim),
  L'Horreur dans les ténèbres, Le Retour du Seigneur des tombes. Curation \`src/data\` à la main (tag
  \`source.book: "${book('rat-cornu-compagnon').id}"\`) ; tout passage de règle curé s'ajoute au périmètre ici.
- **${abbr('nuits-agitees-et-dures-journees')}** (Nuits agitées & dures journées) = \`${dir('nuits-agitees-et-dures-journees')}\` —
  autorisé 2026-07-10 (arbitrage par-passage). Périmètre constaté : **appendice I « Gnomes »**
  (espèce jouable, \`species.json\`), **« Jeux de taverne »** (\`tavernGames.json\`), des entrées de
  \`gods.json\`, \`talents.json\` et \`trappings.json\`.
- **${abbr('indispensables-sorts-de-sullasara')}** (${book('indispensables-sorts-de-sullasara').label}) = \`${dir('indispensables-sorts-de-sullasara')}\`
  — grimoire de **sorts des huit Domaines** (ch.8-15 : Bête, Lumière, Métal, Vie, Cieux, Ombres, Mort, Feu ; ch.6-7
  présentation) et **cartes de sorts** (ch.16, reprise en cartes des mêmes sorts). Curation \`src/data\` à la main (tag
  \`source.book: "${book('indispensables-sorts-de-sullasara').id}"\`) ; tout passage de règle curé s'ajoute au périmètre ici.
- **${abbr('batiments-du-reikland')}** (${book('batiments-du-reikland').label}) = \`${dir('batiments-du-reikland')}\` — cadre :
  bâtiments types (ch.5 commerciaux, ch.6 habitations, ch.7 auberges et tavernes, ch.8 municipaux, ch.9 religieux),
  chacun avec un exemple nommé et une accroche d'aventure. Aucun passage de règle curé ; le ch.5 donne la forme de
  l'échoppe à étages et de l'entrepôt de quai (\`modeles-de-batiment.json\`, \`buildings.json\`, #7142 ; Atlas \`docs/raw/4e/batiments.md\`).
- **${abbr('monuments-du-reikland')}** (${book('monuments-du-reikland').label}) = \`${dir('monuments-du-reikland')}\` — cadre :
  cinq monuments notables (ch.4), leurs secrets et accroches d'aventure. Aucun passage de règle curé.
- **${abbr('vents-de-la-magie')}** (Les Vents de Magie / *Winds of Magic*) = \`${dir('vents-de-la-magie')}\` —
  supplément **magie des 8 Collèges** (autorisé 2026-07-22, extrait Marker). Périmètre :
  **règles d'incantation RÉVISÉES** (ch.2 — le livre déclare *remplacer* LDB 46-51 : Focalisation,
  Surincantation, Incantations Imparfaites, dissipation, Repousser les Vents ; + **magie rituelle** &
  rituels, nouvelles **Activités**) ; **carrières & compétences arcaniques** (ch.3 — Alchimiste ordinaire,
  Bedeau, Devin, Magister Vigilant, compétences Augure/Psychométrie/Alchimie) ; **8 domaines de couleur**
  (ch.4-11 Hysh/Chamon/Ghyran/Azyr/Ulgu/Shyish/Aqshy/Ghur : Ordre, carrière de sorcier, listes de sorts
  révisées/étendues, mécène nommé) ; **artefacts magiques** (ch.12) ; **créatures magiques** (ch.13 —
  élémentaires incarnés, Fabriqués, familiers jouables) ; **sites, lignes de force & saturation
  environnementale** (ch.14). Ch.1 (histoire de la magie) & ch.15 (némésis/aventures) = majoritairement
  cadre. Curation \`src/data\` à la main (tag \`source.book: "${book('vents-de-la-magie').id}"\`), comme AA/ZI/MDG.
- **${abbr('core-rulebook-5e')}** (*Warhammer Fantasy Roleplay*, **5th Edition** — livre **VO**, cœur de
  la 5e) = \`${dir('core-rulebook-5e')}\` — **cœur des règles de la 5e édition**, VO autorisée (#1816,
  fiche \`user-doctrine-edition-5e-coeur-remplace-ldb-raw-sauf-errata\`). L'application gère la VO et la VF,
  sans traduction. Extraction Marker ; chapitres de CONTENU : 04 Introduction ·
  05 Character Building · 06 Class and Careers · 07 Skills and Talents · **08 Rules** (tests, combat,
  blessures, maladies, psychologie, États, corruption) · 09 Between Adventures · 10 Religion and
  Belief · 11 Magic · 12 The Gamemaster · 13 Glorious Reikland · 14 Consumer Guide · 15 Bestiary ·
  16 Appendices ; les autres sont l'appareil du livre : 01 Cover · 02 Contents · 03 Credits ·
  17 Index · 18 Character Sheet.
  Le texte reste en ANGLAIS, verbatim — **aucune traduction** dans \`Source/\`. Périmètre par passage et
  curation \`src/data\` (tag \`source.book: "${book('core-rulebook-5e').id}"\`) : phases suivantes de #1816.
- **Livres VO pour un système manquant** — autorisés le 2026-11-25 sur #5064 (fiche
  \`user-doctrine-vo-autorisee-pour-tout-systeme-manquant\`, « la VF garde la priorité »), intégrés par #5224 :
  texte ANGLAIS verbatim, extraction Marker paginée, découpe \`scripts/raw/decoupes/<id>.json\`.
  - **${abbr('archives-de-l-empire-3')}** (*Archives of the Empire, Volume III*) = \`${dir('archives-de-l-empire-3')}\` —
    périmètre : **Entreprises** (ch.I, fichiers 05-21 : fondation, créanciers, intérêts, Expansion, table
    d'Événements d'Entreprise, types dont *Criminal Gang* et ses *Turf Wars*) — Atlas \`docs/raw/4e/entreprises.md\` ;
    **armures** (ch.II, fichiers 22-27, #7468) — Atlas \`docs/raw/4e/combat.md\`. Le reste (ch.III-V cultes de
    Handrich, dieux mineurs et Rhya, ch.VI familiers, ch.VII Altdorf, ch.VIII canalisation alternative, ch.IX PNJ)
    = hors périmètre de #5224, citable par passage.
  - **${abbr('deft-steps-light-fingers')}** (*Deft Steps, Light Fingers*) = \`${dir('deft-steps-light-fingers')}\` —
    périmètre : **crime organisé** (ch.IV « Organised Crime », fichiers 056-067 : *Running a Gang*, *Criminal Events*, *Large Scale Crime*) —
    Atlas \`docs/raw/4e/crime-organise.md\` ; et **chasse** (ch.VIII, fichiers 121-132) —
    Atlas \`docs/raw/4e/chasse.md\`. Le reste (ch.I Ranald, ch.II cambriolage et escroquerie, ch.III
    contacts, ch.V Taal, ch.VI lois et chasseurs de primes, ch.VII voyage en terre sauvage) =
    citable par passage.
  - **${abbr('lustria')}** (*Lustria*) = \`${dir('lustria')}\` — périmètre : **campagne en Lustrie** (ch.X
    « Campaigning in Lustria », fichiers 80-88 : expédition, exploration et pillage des cités-temples, colonies,
    événements lustriens) —
    Atlas \`docs/raw/4e/lustrie.md\`. Le reste (ch.I-VII géographie, puissances et histoire, ch.VIII-IX
    serviteurs des Anciens et bestiaire, ch.XI aventures) = citable par passage.
  - **${abbr('tribes-and-tribulations')}** (*Tribes and Tribulations*) = \`${dir('tribes-and-tribulations')}\` — périmètre :
    **gabarits de créature** (#6005 : ch.I « Introduction », fichier 03 : *How to use Templates*, Soldier à Shaman Lord,
    *Mounts* ; ch.VIII « Trolls in Several Forms », fichier 10 : *Templates for Trolls*) — Atlas \`docs/raw/5e/bestiaire.md\`.
    Le reste (ch.II-VII tribus, ch.IX magie Waaagh!, ch.X Némésis) = citable par passage. Un fichier par chapitre (#6016).
  - **${abbr('guide-des-hauts-elfes')}** (*High Elf Player's Guide*) = \`${dir('guide-des-hauts-elfes')}\` — **yenlui, obsessions, rêves, sang d'Aenarion et elfes anciens** (fichiers 16-20), **origines** (21-23), **carrières et danse de l'épée** (25-33), **Haute Magie** (34-43), **prêtres et cultes** (44-49), **intrigue** (50-52), armurerie et navires (09, 11, 13). Le reste (histoire, société, avant-postes, dragons) = citable par passage.
  - **${abbr('guide-des-nains')}** (*Dwarf Player's Guide*) = \`${dir('guide-des-nains')}\` — **origines, carrières, compétences et Talents** (fichiers 17-21), **Rancunes** (22), **armes, artillerie, engins à vapeur, aéronefs et engins nautiques** (23-31), **forge runique** (32-34). Le reste (royaumes, culture, dieux ancêtres) = citable par passage.
  - **${abbr('salzenmund')}** (*Salzenmund: City of Salt & Silver*) = \`${dir('salzenmund')}\` — **mine** (fichiers 63-65, Atlas \`docs/raw/4e/mine.md\`), **contrebande** (69, 71 ; Atlas \`docs/raw/4e/contrebande.md\`) **et carrière de contrebandier** (72), **esprits du Laurelorn** (58-62). Le reste (ville, baronnie, personnages) = citable par passage.
  - **${abbr('lords-of-stone-and-steel')}** (*Lords of Stone and Steel*) = \`${dir('lords-of-stone-and-steel')}\` — **exploration et combat souterrains** (ch.3, fichiers 33-38), **Activités naines** (42), Rancunes, serments et Tueurs (47-50). Le reste (forteresses, Karak Norn, Skavens) = citable par passage.
  - **${abbr('temple-of-spite')}** (*Temple of Spite*) = \`${dir('temple-of-spite')}\` — 5e : **bestiaire elfe noir** (fichiers 12-17), **équipement et navires**, navires tirés par une bête compris (18-24), **magie noire** (25-28), **Dons de Khaine** (29). Le reste (Naggaroth, l'Arche noire, factions) = citable par passage.
  - **${abbr('sea-wardens-of-cothique')}** (*Sea Wardens of Cothique*) = \`${dir('sea-wardens-of-cothique')}\` — **char de guerre** (fichier 05), **bestiaire** (06), **intrigue** (07). Le reste (Tor Koruali, aventure) = citable par passage.
  - **${abbr('taverns-of-the-old-world')}** (*Taverns of the Old World*) = \`${dir('taverns-of-the-old-world')}\` — **générateur de taverne** (fichiers 04-25 : rang, nom, particularités, personnel, boissons, clientèle, jeux). Les deux tavernes d'exemple (26-27) = citables par passage.
  - **${abbr('hirelings-of-the-old-world')}** (*Hirelings of the Old World*) = \`${dir('hirelings-of-the-old-world')}\` — **Activité confiée à un mercenaire, tarifs et profils**, livret entier par passage.
  - **${abbr('gm-screen-booklet')}** (*GM Screen Booklet*) = \`${dir('gm-screen-booklet')}\` — **mort héroïque** (fichiers 21-23), **Motivations** (27-30), **Statut d'un lieu** (31-33), **emplois, liens, événements de taverne et Destinées tirés au sort** (36). Le reste (conseils au meneur, PNJ d'exemple) = citable par passage.
  - **${abbr('gm-screen-individual-pages')}** (*GM Screen Individual Pages*) = \`${dir('gm-screen-individual-pages')}\` — **noms et caractères tirés au sort** (fichier 01). Le reste (aide-mémoire du meneur) reprend le Livre de Base.
  - **${abbr('emperors-wrath')}** (*The Emperor's Wrath*) = \`${dir('emperors-wrath')}\` — **tank à vapeur** (annexe, fichiers 16-20). Le reste = scénario.
  - **${abbr('sylvania')}** (*Sylvania: The Cursed County*) = \`${dir('sylvania')}\` — 5e, donnée seule, par passage : créatures génériques, armes, bateaux, tables de voyage, culte de Bylorak. Le reste = cadre de campagne.
  - **${abbr('forest-of-hate')}** (*Forest of Hate*) = \`${dir('forest-of-hate')}\` — donnée seule, par passage : appendices (fichiers 48-52) et herbes (19). Le reste = scénario.
  - **${abbr('corsairs-of-captain-flariel')}** (*The Corsairs of Captain Flariel*) = \`${dir('corsairs-of-captain-flariel')}\` — donnée seule, par passage : profils de corsaires et leur navire (fichiers 05-20), Traits et Talents (24).
  - **${abbr('night-parade')}** (*The Night Parade*) = \`${dir('night-parade')}\` — donnée seule, par passage : gabarits et profils de morts-vivants (fichiers 05-20), charrettes à cadavres (23).
  - **${abbr('warband-of-bayl')}** (*The Warband of Bayl of Many Eyes*) = \`${dir('warband-of-bayl')}\` — donnée seule, par passage : Guerrier du Chaos de Nurgle et Destrier du Chaos (fichiers 06-07), gabarits du Chaos (08-12, 15-16), Marque de Nurgle (17), profils de la bande (19-22), Talents et Traits (25).
  - **${abbr('reikland-miscellanea')}** (*Reikland Miscellanea*) = \`${dir('reikland-miscellanea')}\` — **recueil** : ses chapitres reprennent des livrets parus à part, et une réf vise le livret d'origine, sauf pour la magie de village (fichier 48), version corrigée de *Blood and Bramble* : donnée seule, par passage.
  - Scénarios VO, donnée seule et par passage : **${abbr('aventures-a-ubersreik-3')}** \`${dir('aventures-a-ubersreik-3')}\`, **${abbr('feast-of-blood')}** \`${dir('feast-of-blood')}\`, **${abbr('skarok-and-a-hard-place')}** \`${dir('skarok-and-a-hard-place')}\`, **${abbr('skeleton-crew')}** \`${dir('skeleton-crew')}\`, **${abbr('spirit-of-mondstille')}** \`${dir('spirit-of-mondstille')}\`.
- **Tomes de campagne (règles ponctuelles)** : **${abbr('mort-sur-le-reik')}** (T2 base) — statblocs (\`creatures.json\`) ;
  **${abbr('pouvoir-derriere-le-trone')}** (T3 base) — 1 entrée de compétence (\`skills.json\`). Admis par l'arbitrage 2026-07-10, chaque
  entrée taguée à sa \`source\`.
- **${abbr('empire-en-ruine')}** (T5, livre) = \`${dir('empire-en-ruine')}\` et **${abbr('empire-en-ruine-compagnon')}** (T5, Compagnon) =
  \`${dir('empire-en-ruine-compagnon')}\` — par passage (#7384, #5400) : créatures, Traits, objets et runes, sorts,
  navire et engins, État Paniqué, tableau Magie sauvage. Le reste (aventure, PNJ nommés, tables locales) = scénario.
- **${abbr('guide-frenchy')}** (${book('guide-frenchy').label}, *Guide fan v4.5* de Frenchy) — **bestiaire d'auteur**,
  sans extraction dans \`Source/\` : **profils de créatures** (\`creatures.json\`, chaque statbloc cité par page,
  #3656, fiche \`user-arbitrage-bestiaire-frenchy\`) et **sorts propres** (\`spells.json\`, cités par page, prose
  verbatim du guide ; \`titreVO\` et \`livreVO\` gardent le titre et le livre VO que sa VF officielle remplacera, #3666) ; ni
  ses règles maison.
- **${abbr('bestiaire-non-officiel')}** (${book('bestiaire-non-officiel').label}, Le Ratier Bretonnien, v2.03) — **bestiaire
  d'auteur**, sans extraction dans \`Source/\` : **profils de créatures** (\`creatures.json\`, chaque statbloc cité par
  page) et **Traits propres** (\`traits.json\`, texte verbatim, cités par page, mécanique par la donnée seule, #4930), #4916,
  fiche \`user-arbitrage-bestiaire-non-officiel\` ; ses modèles de carrière, profils de héros et rôles de bête sont des
  aides de création de l'Atelier des PNJ, qui en tire une fiche ordinaire (L10 de #4903).
- **${abbr('carte-de-garde-5e')}** (${book('carte-de-garde-5e').label}) — la **carte de garde de la 5e**, une image seule sous
  \`Source/\` (« Endpaper Map »), sans folio : elle source les lieux qu'elle est seule à nommer (\`locations.json\`), nom tel
  qu'elle l'écrit, #5620.
- **${abbr('peuples-du-bestiaire')}** (${book('peuples-du-bestiaire').label}) — **livre fan de l'application**, sans
  extraction dans \`Source/\` ni folio : les **espèces jouables** dérivées des profils du bestiaire
  (LDB 77 l.109 ; CRB 102 l.19), leurs races, natures de mutation, colonnes de carrières et Tableaux des Races aléatoires (\`species.json\`,
  \`especesCrb.json\`, \`races.json\`, \`mutation-nature.json\`, \`carrieres-aleatoires.json\`,
  \`especes-aleatoires.json\`), chacune gatée par la règle optionnelle \`creation-peuples-du-bestiaire\` (défaut
  désactivée) qu'un jeu pose dans sa composition, #5216, #5998, fiche \`user-arbitrage-peuples-du-bestiaire\`.
- \`src/data/*.json\` est la **SOURCE app-owned** (commitée, éditée dans le Compendium) ; tout contenu
  s'ajoute à la main / via l'éditeur.
  EDO/EDOC/PDTC/LRCC/Middenheim sont AUSSI des livres de scénario (cf. ci-dessous) ; seule leur **donnée extraite**
  entre dans les règles, pas leur prose narrative.

## Volumes majoritairement SCÉNARIO (règles ponctuelles admises — voir arbitrage ci-dessus)

- Tome 1 : \`${dir('ennemi-dans-l-ombre')}\` + \`${dir('ennemi-dans-l-ombre-compagnon')}\`.
- Tome 2 : \`${dir('mort-sur-le-reik')}\` + \`${dir('mort-sur-le-reik-compagnon')}\`.
- Tome 3 : \`${dir('pouvoir-derriere-le-trone')}\` + \`${dir('pouvoir-derriere-le-trone-compagnon')}\` (prétirés = \`${dir('pretires-du-pouvoir-derriere-le-trone')}\`).
- Tome 4 : \`${dir('rat-cornu')}\` (${abbr('rat-cornu')}, scénario) + \`${dir('rat-cornu-compagnon')}\`.
- Tome 5 : \`${dir('empire-en-ruine')}\` (${abbr('empire-en-ruine')}, scénario) + \`${dir('empire-en-ruine-compagnon')}\`.
- Suppléments VF dispo : \`${book('altdorf-couronne-de-l-empire').label}\`,
  \`${book('aventures-a-ubersreik-1').label}\` (extrait : \`${dir('aventures-a-ubersreik-1')}\`),
  \`${book('aventures-a-ubersreik-2').label}\` (${abbr('aventures-a-ubersreik-2')}, \`${dir('aventures-a-ubersreik-2')}\`),
  \`${book('middenheim').label}\`, \`${book('nuits-agitees-et-dures-journees').label}\`.
- Aventures VF (scénario) : ${abbr('nuit-de-sang')} \`${dir('nuit-de-sang')}\`, ${abbr('ce-qui-frappe')} \`${dir('ce-qui-frappe')}\`,
  ${abbr('ce-sont-tes-funerailles')} \`${dir('ce-sont-tes-funerailles')}\`, ${abbr('l-enfer-deferle-sur-hallt')} \`${dir('l-enfer-deferle-sur-hallt')}\`.
- **Exclu des règles** (\`docs/raw/sources.md\` § *EXCLU des règles*) : \`${book('boite-d-initiation').label}\`
  (${abbr('boite-d-initiation')}, fiche « À lire en premier » et prétirés : \`${dir('boite-d-initiation')}\` ;
  livre d'aventures ${abbr('boite-livre-d-aventures')} : \`${dir('boite-livre-d-aventures')}\` ; guide d'Ubersreik
  ${abbr('boite-guide-d-ubersreik')} : \`${dir('boite-guide-d-ubersreik')}\`).
`

  // COMPLÉTUDE — tout livre du registre porteur d'un `dir` FIGURE dans la page : un livre extrait sous
  // `Source/` mais absent de cette page est un périmètre que personne ne peut lire. Le gabarit est
  // ÉDITORIAL (il cite livre par livre) : rien ne l'oblige à suivre le registre, sauf cette garde. Elle
  // LÈVE à la GÉNÉRATION comme `book`/`dir`, donc aussi sous `--check` (`npm run docs:check`).
  const absents = BOOKS.filter((b) => estLivreExtrait(b) && !out.includes(b.dir))
  if (absents.length) {
    console.error('build-sources-vf — livre(s) EXTRAIT(s) absent(s) de la page (ajouter leur entrée dans ce script) :')
    for (const b of absents) console.error(`  ${b.id} (${b.abbr}) — ${b.dir}`)
    process.exit(1)
  }
  return {
    out,
    path: 'docs/sources-vf.md',
    staleMsg: 'docs:sources-vf — docs/sources-vf.md est PÉRIMÉ (diverge de src/data/books.json ou du script).',
    rerunMsg: '  → relancer `npm run docs:sources-vf` (dérivé jamais commité, #2203).',
    okMsg: 'docs:sources-vf — OK (docs/sources-vf.md à jour)',
    writeMsg: `docs/sources-vf.md — ${extractedCount} livres extraits référencés.`,
  }
}

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : cible → texte, sans écrire. */
export function rendre() {
  const { path, out } = rendu()
  return new Map([[path, out]])
}

export function* produire() {
  yield rendu()
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire)
