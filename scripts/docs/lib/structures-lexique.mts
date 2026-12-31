// LEXIQUE FERMÉ des concepts de structure de la donnée — source UNIQUE consommée par
// `scripts/docs/build-structures.mts` (doc `docs/structures-donnees.md`) ET par la garde
// `src/data/structures-contrat.test.ts` via `scripts/docs/lib/structures-scan.mts`.
//
// LA RÉFÉRENCE EST ANCRÉE SUR L'INDEX DES IDS (#1465 passe 4). Une occurrence de référence n'est
// pas devinée d'un vocabulaire de clés : c'est une paire (objet, clé) dont la valeur RÉSOUT vers
// un document indexé. Le CHAMP PORTEUR (`skills`, `ops`, `members`, `requiresSkill`…) est donc
// MESURÉ — le lexique ne le déclare plus, et aucun seuil ne le décide.
// Le lexique ne garde que ce qu'un lexique peut dire :
//   la GRAPHIE d'une référence (`{id}`, `{id,spec}`, `{ref}`, `{skillId}`…) et son statut ;
//   les concepts de VALEUR, reconnus à leur POSE de grammaire (`CONCEPT_DE_LA_POSE`), sinon à leur NOYAU de clés ;
//   les rôles d'ENVELOPPE d'un document.
// Statuts : `cible` = forme visée · `historique` = graphie connue à éteindre · `declaree` = forme
// volontairement conservée · absente du lexique = `divergente`.
//
// Les signatures de statut `cible` sont FIGÉES AU STOCK (`STRUCTURES_CIBLES` de
// `scripts/guards/lib/structuresStock.mjs`, égalité stricte testée) : faire passer une graphie en
// `cible` exige de toucher le stock — un mot du lexique ne solde plus des centaines d'occurrences.

import { basename } from 'node:path';
import { SCHEMA_DEFS_SCENES } from '../../../src/data/schemas/_registry-scenes.generated.ts';
import { REFERENCES_NARRATIVES } from '../../../src/data/schemas/defs-scenes/registres-narratifs.ts';
import { exigeSource } from '../../../src/data/schemas/grammaire/sans-livre.ts';
import type { conceptDe } from '../../../src/data/schemas/grammaire/concepts.ts';

/** Signature canonique d'un objet : ses clés triées, jointes par des virgules. */
export const signature = (cles: readonly string[]): string => [...cles].sort().join(',');

export type StatutSignature = 'cible' | 'historique' | 'declaree';

/**
 * La POSE de grammaire qui qualifie une entrée (`conceptDe`, `src/data/schemas/grammaire/concepts.ts`) :
 * sans pose, l'entrée vaut PARTOUT ; avec, elle ne vaut que pour un objet qui porte cette pose, et une
 * entrée SANS pose sert de repli. Le statut d'une même graphie diffère donc d'un nœud de schéma à
 * l'autre : `{id, value}` est la CIBLE d'une réf de Compétence de statbloc (`reference-chiffree`) et
 * reste HISTORIQUE partout ailleurs (un Indice d'Atout, un paramètre d'entité, un Trait posé). #3012.
 */
export type IdConceptPose = NonNullable<ReturnType<typeof conceptDe>>;
export type SignatureLexique = { sig: string; statut: StatutSignature; note?: string; pose?: IdConceptPose };

/** Les documents de PROJET que le registre des schémas de scène déclare (`SCHEMA_DEFS_SCENES`), par nom de dataset. */
export const DATASETS_DES_PROJETS: readonly string[] = SCHEMA_DEFS_SCENES.map((d) => basename(d.file));

/**
 * Strate de la grammaire (#1463, design 2026-08-23) à laquelle une forme appartient.
 * TROIS strates du lexique : la strate `Instance` du design v2 (SkillInstance, ItemInstance, snapshot de
 * sauvegarde) est HORS PÉRIMÈTRE PAR CONSTRUCTION — les deux racines mesurées ne portent que des
 * documents AUTHORÉS ; son dénominateur se mesurera sur le runtime et un snapshot de test
 * (#1463, commentaire du 2026-08-23, point 1).
 */
export type Strate = 'Référence' | 'Valeur' | 'Document';

/** Le dataset dont les références sont lotées L2 (les refs de Compétence) — #1463 design v2. */
export const CIBLE_COMPETENCE = 'skills.json';

/**
 * LOT d'extinction d'une forme : il se DÉDUIT du CONCEPT, il ne s'assigne pas à la main.
 * Un concept vit dans UN SEUL lot sur TOUS ses porteurs (#1463, commentaire du 2026-08-23, point 2) : `source` → L1d ; une référence → L2 quand sa cible est la Compétence,
 * L3 sinon ; toute autre valeur du lexique → L4 ; une structure hors lexique → L1a.
 */
export const lotDeForme = (concept: string, signature: string, cibles: readonly string[] = []): string =>
  concept === 'source'
    ? 'L1d #1463'
    : concept === 'reference' || concept === 'refs'
      ? cibles.includes(CIBLE_COMPETENCE) || /skill/i.test(signature)
        ? 'L2 #1463'
        : 'L3 #1463'
      : concept
        ? 'L4 #1463'
        : 'L1a #1466';

/** Lot d'extinction de chaque clé RÉSERVÉE : celui du concept qui POSSÈDE le nom (#1463 S2). */
export const LOT_CLE_RESERVEE: Readonly<Record<string, string>> = {
  skill: 'L2 #1463',
  talent: 'L3 #1463',
  char: 'L4 #1463',
  price: 'L4 #1463',
  cost: 'L4 #1463',
  count: 'L4 #1463',
  source: 'L1d #1463',
};

/** Les 9 lots d'extinction du chantier — un `lot` de stock ou d'inventaire hors de cette liste est une dérive.
 *  `L2 #1548` porte les graphies de RÉFÉRENCE du lot L2 (« une graphie par concept référencé ») ;
 *  `#1553` porte la CURATION des orphelines (contenu qui ne résout vers rien), qui n'est pas une
 *  forme d'enveloppe. */
export const LOTS_CONNUS = ['L1a #1466', 'L1b #1467', 'L1c #1468', 'L1d #1463', 'L2 #1463', 'L2 #1548', 'L3 #1463', 'L4 #1463', '#1553'] as const;

/**
 * ANGLES MORTS de la mesure — SOURCE UNIQUE, consommée par la garde
 * (`src/data/structures-contrat.test.ts`, `GARDE.angleMort`) et par le générateur
 * (`docs/structures-donnees.md`, § « Périmètre mesuré et angles morts », que la garde compare).
 */
export const ANGLES_MORTS: readonly string[] = [
  'La référence est ANCRÉE SUR L’INDEX DES IDS, scopé par DATASET : une occurrence de référence est une paire (objet, clé) dont la valeur RÉSOUT vers un document indexé d’une CIBLE MAJORITAIRE de son site. Le CHAMP PORTEUR (`skills`, `ops`, `members`…) est MESURÉ, jamais déclaré.',
  'La RÉSOLUTION est PAR SITE `(dataset, champ, clé)` : cible(s) MAJORITAIRE(S) = les datasets qui couvrent ≥ 50 % des valeurs résolvantes du site. Une valeur qui ne résout QUE vers une cible non majoritaire est comptée AMBIGUË (§1bis, imprimée avec son site et son dataset parasite) et n’ouvre PAS de référence.',
  'Les COLLISIONS d’ids restent un angle mort du PILOTAGE, pas de la résolution : la colonne « cibles » d’une forme liste tous les datasets atteignables par les valeurs de la ligne.',
  'Le LOT d’un site d’inventaire se DÉDUIT (`lotDeForme`, `LOT_CLE_RESERVEE`), il ne se mesure pas : une déduction que la colonne « cibles » trompe (COLLISIONS d’ids) se corrige au code de la déduction, et les décisions de revue d’avant #3021 sont archivées (`docs/plans/2026-10-26-decisions-de-revue-dette.md`).',
  'La RÉSOLVABILITÉ d’un `{texte}` se mesure sur le LIBELLÉ NORMALISÉ (casse, accents, ponctuation, espaces) d’une entité d’un dataset de la CIBLE MAJORITAIRE de son site — de n’importe quel dataset quand le site n’a pas de cible ; elle ne vérifie AUCUN type d’entité attendu, et un `label` qui est aussi un id peut la faire mordre sur un homonyme : la forme `text (résolvable)` est un candidat à migrer en `{id}`, pas un verdict.',
  'Le partage d’un SITE tranche entre référence cassée et document embarqué, mais les TELLS de document passent avant le ratio (`label` + `source`, ou `label` + ≥ 2 clés de charge utile) et l’égalité tranche pour le DOCUMENT ; un site à UNE seule valeur est un document, sauf si la clé est `…Id`/`…Ids`/`…Ref`.',
  'L’ORDRE DES PASSES est un angle mort déclaré : l’index est complété par les documents EMBARQUÉS (passe 3) AVANT que la résolution ne soit mesurée (passe 4) — un site comme `<x>-projet.json › members {entityId}` ne résout que grâce à cet ordre.',
  'Une clé dont la valeur est un LITTÉRAL D’ENUM du schéma zod du document n’ouvre jamais de référence (discriminants `kind`/`type`/`class`/`op`…). Depuis #1466 L1a les DEUX racines sont au registre (`SCHEMA_DEFS` + `SCHEMA_DEFS_SCENES`, joints par BASENAME) : les discriminants des scènes sont fermés comme les autres. La fermeture reste bornée à ce que l’introspection atteint — un littéral sous une enveloppe qu’`enfantsDe` ne traverse pas y échappe.',
  'Une clé de RÉFÉRENCE SCOPÉE (`CLES_REFERENCE_SCOPEE`) n’ouvre jamais de référence vers l’index des ids : sa valeur nomme une identité d’un espace CLOS tenu par un document, dont la porte de ce document garde la résolution. Cinq familles : `entry` (lieu de carte, embuscade de route, effet `transition`), dont la cible est une CLÉ de `scenes[].entryPoints` — le scan n’indexant que des VALEURS porteuses d’identité, toute résolution de `entry` contre l’index serait une HOMONYMIE par construction (mesuré 2026-09-06, #1690 : un `entry: "route"` de paquet classé référence vers `terrains.json`) ; les RÉFÉRENCES NARRATIVES (`REFERENCES_NARRATIVES`, `src/data/schemas/defs-scenes/registres-narratifs.ts` : `documentId`, `indiceId`, `presetId`, `affaireId`, `etat`), dont la cible est une entrée d’un registre du `narratif` du même projet, résolue par `projetSchema` (#679) ; `suite` (billet de route), dont la cible est un `id` de `worldMap.routes[]` du même projet, résolu par `worldMapSchema` (#2534) ; `stade` (effet `revealClue`), dont la cible est un stade de l’indice que nomme son `indiceId`, résolu par `projetSchema` (#686) ; `tire` (formule), dont la cible est une valeur liée par le tirage `de` de la même formule.',
  'Les clés de PROSE `label`/`nom`/`desc`/`titre` n’ouvrent jamais de référence ; `texte` sous un champ de dotation est l’exception unique (résolution NARRATIVE #624). Le porteur ADRESSÉ de la prose (`descRef`, #1389) suit la même règle, `descRef>book` compris : `book` désigne un LIVRE, pas un document indexé — une adresse de prose n’ouvre aucune référence.',
  'La strate `Instance` du design v2 (SkillInstance, ItemInstance, saves) est DÉCLARÉE HORS PÉRIMÈTRE, pas absente : elle existe en SNAPSHOTS nommés dans les paquets de campagne, sous `scenes[].entities[].postes[].munitions[]` (des `ItemInstance` recopiées par `src/engine/items/postes.ts`). Ces chemins ne sont pas mesurés ; `saves` a en outre sa propre politique de version (`src/noyau/persistance/save.ts`).',
  'Les ABSENCES d’enveloppe ne se comptent que sur les ENTRÉES DE RACINE (`id` partout, `label` sur les familles `entité`/`table`, `source` ou `maison` sur tout type dont la fabrique exige la provenance — `exigeSource`, `src/data/schemas/grammaire/sans-livre.ts`) : un document EMBARQUÉ n’est jamais sommé de porter un `id`.',
  'Le RÉGIME D’ENTRÉES vient de la famille DÉCLARÉE par le schéma zod (`liste` → les éléments, `record` → les valeurs, `config` → le document EST son entrée) ; un document qu’aucune def ne déclare serait classé par sa racine JSON — depuis #1466 L1a il n’y en a plus aucun, les projets livrés de `src/scenes` sont déclarés `config`. La FAMILLE mesurée (`entité`/`table`/`config`/`record`) se déduit du régime : `record` et `config` RECOPIENT la déclaration (régime `valeurs` / `racine`), seule la partition `entité` ⊕ `table` est observée (part des entrées à bornes numériques). Depuis #1467 L1b V-FLIP-RECORD, le régime `valeurs` descend dans `entries` quand le record porte son enveloppe.',
  'Une valeur mesurée hors de sa forme propre est enregistrée sous sa PROJECTION sur le vocabulaire du concept, suffixée `+…` ; de même pour une référence (clés de graphie + clés qui résolvent, charge utile repliée).',
  'La candidature `plage` est STRUCTURELLE et non plus positionnelle : tout objet portant `min` ET `max` en BORNE (nombre, ou `null` d’une bande ouverte, une au moins écrite) est candidat, élément d’un TABLEAU comme porté par un CHAMP (#1659 — les `{min,max}` hors tableau des 2 racines entrent dans la mesure : 18 objets sur 6 sites mesurés le 2026-11-11 après #3578 L5, 90 sur 10 le 2026-11-09 avant que `cargoes › avail.<saison>` devienne les rangées de `cargaisons-aleatoires.json` ; dont `ship-construction › standard[].longueurM`, `stars › entries[].sub`, `tavernGames › pot.targetRange`, `water-exposure › modifiers[].auto` ; #1595 — le `null` de `plageOuverteSchema`). Ce qui reste hors candidature est le TYPE : une borne ni numérique ni `null` n’ouvre pas la plage. `bornes` reste borné au tableau — aucun `{min,max}` hors tableau ne porte `default`/`step`.',
  'Une paire de bornes encodée en TUPLE `[min,max]` n’est mesurée par AUCUN concept : la mesure ne classe que des OBJETS, un tableau de deux nombres reste une valeur nue. 8 tuples à l’arbre sur 3 sites (2 racines ; 33 au 2026-11-22 avant la purge des recettes de sol sans lecteur #4471, 36 au 2026-11-21 avant la purge des recettes de toiture sans lecteur #4471, 2026-09-06 après l’entrée du dataset des terrains #1690 ; 7 sites au 2026-09-05 après la fusion des matières #1686 lot 2, 8 sites au 2026-09-01 après #1659 L-1659-3, 99 sur 18 à l’ouverture de la vague), et AUCUN n’est une plage — tous sont exclus nommément : 6 paramètres de recette de rendu (`detail.courses.blockWM`, sous `structureAppearance.json`), `qualities.json › [].capabilities.fumbleDigits` (un ENSEMBLE de chiffres) et `structureAppearance.json › [].door.herse.traverseFracs` (des positions fractionnaires). SORTIES du stock parce que devenues des fourchettes `{min,max}` mesurées par le concept `plage` : les 72 disponibilités saisonnières (L-1659-2 ; rangées de `cargaisons-aleatoires.json` depuis #3578 L5), les 7 `ship-construction.json › standard[].longueurM` et les 4 `stars.json › [].sub` (L-1659-3). L’inventaire de ces 8 vit dans `src/data/plage-bornes-contrat.test.ts` (volet F) : il n’a plus à décroître, il a à ne pas repousser.',
  'Un concept exprimé en SCALAIRE hors liste (`species: "humain"`) est mesuré sous la forme `id-nu`, sans signature d’objet.',
  '`kind` est polysémique et n’est pas dédoublonné (Condition, Flow, pion de scène).',
  'La mesure des GameOps et Conditions (§5) suit les nœuds locaux ouverts par `coDescendre` et leur validation. Les opérations valides sont couvertes par ce relevé, et leurs champs restent mesurés par les concepts de valeur et de référence.',
  'Le classement est ORDONNÉ : une VALEUR (reconnue à sa pose, sinon à son noyau) passe avant une RÉFÉRENCE ; un objet qui recoupe deux concepts n’est compté qu’une fois.',
  'Le scan AST est borné aux littéraux `z.object`/`z.strictObject`/`z.looseObject` (et au 3ᵉ argument de `document()`) des modules de schéma des documents, lus aux dossiers des registres de `SchemaDef` (`DOSSIERS_DE_DEFS`, `scripts/docs/lib/cibles-registres.mjs`) et keyés par BASENAME (deux modules homonymes LÈVENT) : il ne voit ni les clés ajoutées par `.extend(...)`, ni un schéma composé par une fabrique, ni un littéral hors de ces dossiers. Le « schéma commun candidat » est apparié par FORME EXACTE : même signature (valeurs comprises pour un objet réduit à ses étiquettes) et `kind` compatible. Deux `kind` littéraux textuels différents distinguent deux variantes. Un `kind` non résolu ou susceptible d’être écrasé reste candidat.',
  'SPREADS (`...X.shape` d’un schéma, `...X` d’un objet de shapes) : un littéral de def s’apparie et se classe sur ses seules clés PROPRES, une clé venue d’un spread étant composée, jamais re-tapée ; la grammaire, elle, les résout récursivement pour signer ses schémas communs (`jetSchema` = `characteristic,difficulty,skill`), et un spread qu’elle ne sait pas résoudre (`.pick(...)`, fabrique, paramètre) rend son littéral PARTIEL, exclu des communs. Angle mort : un re-tapage RÉPARTI entre spread et clés propres (`{ ...sujetDuJetSchema.shape, difficulty }` qui recompose `jetSchema`) n’est pas vu. Mesuré 2026-11-06 : 54 littéraux de def à spread, 7 littéraux de grammaire partiels ; le compte courant est au § 4 du doc (`angleMortDesSpreads`).',
  '`schemasCommuns` recommande le PREMIER candidat COMPATIBLE (racines avant niches). Plusieurs schémas compatibles peuvent porter la même forme. La recommandation dépend alors de leur ordre, même si le def est identique.',
  'Les portes MOTEUR (`src/engine`, `src/noyau`) et les JSON hors documents (outillage, `public/qc/*`, baselines de gardes) ne sont pas mesurés : ce contrat parle de la DONNÉE authorée et de ses schémas.',
  'Le concept `test` reconnaît un Test à son SUJET (`coPresence` : `skill` ou `characteristic`, les clés de `sujetDuJetSchema`, ou ce qui les exclut, le type de Test d’équipage `crewTestType` et le sujet à composer `aComposer`), l’invariant de `flowTestSchema` (#1657 B3-3, #1652), et CÈDE tout objet qui DÉSIGNE une entité (clause `horsDesignation`) : un porteur de `difficulty` sans sujet n’est pas un Test. Angle mort déclaré : la Difficulté d’un Test dont la RÈGLE fixe le sujet au code (`land-cargo › gossip`…) n’est pas classée `test` ; ces paramètres restent comptés en L à `STRUCTURES_LOCALES`, et le lecteur qui en fait un Test (`landMarketFlow.ts`, `travelPostes.ts`) échappe à la mesure, qui ne lit pas le code.',
  'Une ÉTIQUETTE (`clé: z.literal(v)`) nomme une VARIANTE : un littéral n’entre dans un concept POSÉ que si chacune de ses étiquettes est admise par un nœud posé du concept qu’atteignent les schémas du registre (`etiquettesDesPoses` : valeurs admises du nœud posé, ou d’un produit de la classe posée, plus tout type d’entité de `TYPES` pour un produit `refTypee`) — `{id, type: setObjective}` n’est pas une référence typée, `{indiceId, type: discreditClue}` n’est pas un effet narratif posé. Un concept SANS pose n’a pour nœuds que des littéraux : il n’est REdéclaré que s’il est déclaré PLUS D’UNE FOIS, grammaire et modules réunis — son littéral unique est sa DÉFINITION (`formeNarratif`, `src/data/schemas/defs-scenes/narratif.ts`, que la grammaire ne peut importer ; mesuré 2026-11-05, #3012, seul littéral de module d’un concept sans pose), et un concept sans pose qu’un seul module déclare n’est pas vu.',
  'Le lexique FERMÉ est le PLAFOND de détection des redéclarations : un littéral dont le concept n’est pas au lexique n’est compté que s’il a un schéma commun de même FORME à `kind` compatible. Deux defs divergents sur un champ d’un concept absent restent invisibles aux occurrences, et seul le compte GLOBAL des littéraux (`totalLitteraux`) bouge.',
];

/**
 * MANDAT du volet SLOTS — SOURCE UNIQUE de la phrase, jamais recopiée : le doc l'ÉMET (§6), la garde
 * `src/data/slots-contrat.test.ts` l'assère, les autres sites y RENVOIENT.
 */
export const MANDAT_SLOTS =
  'Ce volet est le REMPLAÇANT committé du « test FK générique » re-scopé au commentaire #1466 du 2026-08-23 : « le registre des SLOTS pour `docs/structures-donnees.md` (déclaré × observé) ».';

/**
 * ANGLES MORTS du volet SLOTS — SOURCE UNIQUE, même patron que `ANGLES_MORTS` : le doc les émet, la
 * garde les référence, les autres sites y RENVOIENT.
 */
export const ANGLES_MORTS_SLOTS: readonly string[] = [
  'Une occurrence de référence dont AUCUNE case ne porte de chaîne (`{random:N}`, `{pick:N,of:[{…}]}`) n’ouvre aucune case (`inscrireReference`, `structures-scan.mts`) : un couple ne compte que ses occurrences à case, et les feuilles d’un choix comptent sous le couple du champ qui porte le choix (`careerLevels.json | trappings`, `parcourir`).',
  'Une référence portée par une CLÉ de record (`z.record(idDe(…), …)`) est un slot `{}` du §6.1, jamais une case du scan, qui n’observe que des valeurs : mesuré le 2026-09-23, 6 slots `tables-de-coque.json › [].tablesDeChute[].bandes[].hauteurs{}` (`station`), sans couple touché.',
];

/**
 * TERMES de la COLLECTION À CLÉ (#1463) — SOURCE UNIQUE : le doc les émet (§1ter), le code y renvoie.
 */
export const TERMES_COLLECTION_A_CLE: readonly (readonly [terme: string, definition: string])[] = [
  [
    'collection à clé',
    'collection dont chaque élément a une IDENTITÉ déclarée au nœud du schéma qui la porte (`marquerCollection`, `src/data/schemas/grammaire/collection-cle.ts`) : une LISTE, dont la clé se lit dans chaque élément (`listeCle`), ou un RECORD, dont les ids sont les noms de propriété.',
  ],
  [
    'espace de noms',
    'les ids d’une collection à clé dont la marque porte `espace`, éventuellement filtrée : la racine d’un document `entite`/`record` (`document()`), les `specs` d’une Compétence ou d’un Talent, `sizes.json#cranCRB`. Les paramètres `discriminant` et `marqueurs` de `espace` (`EspaceDeNoms`) y ajoutent les espaces FILTRÉS. Une collection dont la clé d’élément est une feuille `idDe` (une liste de RÉFÉRENCES) n’en ouvre jamais.',
  ],
  [
    'clé de collection',
    'le nom d’une collection à clé : `fichier` pour une racine, `fichier#<suite nichée>` pour une collection nichée (`cleNichee`, `src/data/schemas/grammaire/cle-d-espace.ts` ; `criticals.json#[criticals-ldb-tete].entries`, `skills.json#[art].specs`), relevée par la co-descente (`collectionsDuDocument`, `src/data/schemas/grammaire/collection-cle.ts`).',
  ],
  [
    'co-descente',
    'la descente ENSEMBLE d’une donnée et de son schéma (`coDescendre`, `src/data/schemas/grammaire/descente.ts`) : chaque point de la donnée reçoit ses nœuds de schéma `ouverts` — enveloppes, côtés d’intersection, branches d’union (d’une union discriminée, celles qu’admet le discriminant de la donnée — absent d’un objet, il y vaut `undefined` quand une branche l’admet —, toutes sans valeur lisible) — et un pas de donnée passe par `pasDeDonnee`. Elle ne valide pas : un arbre invalide garde ses collections. Seule lecture des collections à clé d’un document (`collectionsDuDocument`, `collectionALaCle`) et du lieu d’une faute (`lieuDe`, `src/data/schemas/validate.ts`). Faux ami : l’option `descendre` de `scripts/guards/lib/lister.mjs`.',
  ],
  [
    'suite nichée',
    'le chemin d’une collection à clé depuis la racine de son document, ce qui suit `#` dans sa clé de collection (`[art].specs`, `cranCRB`, `[criticals-ldb-tete].entries`) : premier pas sans point, `.champ` ensuite, `[clé]` pour un élément d’une liste marquée lu par sa marque, `[]` pour un élément d’une liste non marquée ; la suite vide désigne la racine. Seul écrivain : `suiteAvecPas` (`src/data/schemas/grammaire/cle-d-espace.ts`). La décision d’une visite de descente, elle, est une `DecisionDeVisite`.',
  ],
  [
    'clé d’espace',
    'le nom d’un espace de noms (`src/data/schemas/grammaire/cle-d-espace.ts`) : la clé de collection d’une collection à clé dont la marque porte `espace` (`skills.json`, `skills.json#[art].specs`), suffixée d’un FILTRE — `?champ=valeur` pour le paramètre `discriminant` (`materials.json?domain=prop`), `?champ` pour un des `marqueurs` (`props.json?volume`), `?!champ,…` pour une SOUS-LISTE MARQUÉE, les éléments qui ne portent aucun de ces marqueurs (`SousListeMarquee`, `marqueurPorte` ; `groups.json?!relatif`). Un pas `[clé]`, une valeur ou un marqueur ne porte jamais `[`, `]`, `#`, `?`, `=`, `!` ni `,` (`src/data/schemas/espaces-contrat.test.ts`).',
  ],
  [
    '`IDS_PAR_ESPACE`',
    'l’INDEX DES IDS généré (`src/data/_ids.generated.ts`, `scripts/gen-espaces.mts`, phase 2 de `npm run gen`) : clé d’espace → ids, dans l’ORDRE DE LA DONNÉE, par `idsDeLEspace` (`src/data/schemas/grammaire/collection-cle.ts`) sur le JSON disque co-descendu, sans parse — un espace neuf et son premier désignateur entrent dans le même commit. Une entrée à `specsSource` y a pour espace de ses `specs` l’univers de sa source (`grammaire/sourcesDeSpecs.ts`).',
  ],
  [
    'racine vivante',
    'la racine d’un document de `src/data` qui porte une clé de dataset, en mémoire : le module JSON singleton que le seam mute EN PLACE ; `RACINES_VIVANTES` (`src/data/_racines-vivantes.generated.ts`, phase 2 de `npm run gen`) la donne par fichier, un import statique par document de l’image de `DATASET_FICHIER_DERIVE`. Ce que le save sérialise, et ce que compose le catalogue du processus (`src/data/catalogueDuProcessus.ts`) : une entité créée ou renommée à l’atelier est référençable avant tout `npm run gen`.',
  ],
  [
    'clé de dataset',
    'le nom d’une collection que le seam de `src/data/overrides.ts` mute EN PLACE : `CLES_DE_DATASET` / `CleDeDataset` (`src/data/schemas/_cles-de-dataset.generated.ts`, phase 2 de `npm run gen`), le domaine de `DATASET_FICHIER_DERIVE` (`src/data/schemas/exposition-derivee.ts`). `collectionDuDataset` l’atteint sur la racine vivante de son fichier : liste de racine (route `dataset`, `none` + `dataset`), collection au bout de la suite de `niche.categories`, ou la racine elle-même (route `object`).',
  ],
  [
    '`espaceDe`',
    'la clé d’espace qui fait autorité sur les ids d’un type d’entité (`TYPES[type].espace`, `src/data/schemas/grammaire/ref.ts`).',
  ],
];

/**
 * DÉCLARÉ-AVANT-POSÉ ASSUMÉ (`cible-declaree`) — une famille de formes que le schéma déclare et que
 * la donnée ne porte pas ENCORE, avec le LOT qui la peuplera. Ce n'est PAS un stock : un stock ne
 * fait que décroître, une cible déclarée se solde en PEUPLANT la donnée (elle quitte alors la mesure
 * d'elle-même). Le doc l'ÉMET (§2.4 table B) ; le contenu de la table est MESURÉ, seuls la date et
 * le lot de peuplement se déclarent ici.
 */
export type LotDePeuplement = { readonly lot: string; readonly date: string };
export const LOTS_DE_PEUPLEMENT: Readonly<Record<string, LotDePeuplement>> = {
  // Les 57 variantes d'`Effect` sont passées en zod au commit ee98da334 (#1466 L1a T3-b) ; celles
  // qu'aucune scène ne pose encore sont écrites du DÉCLARÉ seul, en attente d'adoption.
  'variante d’`Effect`': { lot: 'adoption scènes (L1b #1467 et suivants)', date: '2026-08-24' },
};

export type Concept = {
  id: string;
  label: string;
  strate: Strate;
  signatures: readonly SignatureLexique[];
  /**
   * Le concept est ANCRÉ SUR L'INDEX DES IDS : ses instances sont les objets dont au moins une
   * valeur résout vers un document indexé. Porte aussi la colonne « résolvables » du doc — un
   * ATTRIBUT DÉCLARÉ sur l'entrée, jamais un test d'identité au call-site (#842).
   */
  resolvables?: boolean;
  /** Concept exprimé en TABLEAU de chaînes (liste d'ids nus) : pas de signature d'objet. */
  listeIdsNus?: boolean;
  /** Repli du scan de tout document sur la déclaration `PROSES_NOMMEES` de son schéma pour les porteurs sans forme. */
  reconnaitProseNommee?: true;
  /** Le concept est nommé par la CLÉ qui le porte — déclaré, jamais mesuré à un seuil — pour ce que sa
   *  pose ne reconnaît pas (`CONCEPT_DE_LA_POSE`) : un `{dice}` sous `price`, une `forme` d'état. */
  champs?: readonly string[];
  /** Documents où le concept vaut, par champ comme par noyau. Absent = tout document : un champ au nom
   *  courant (`forme`) revendiquerait alors toute valeur de tout dataset. */
  datasets?: readonly string[];
  /** Clés dont la présence (au moins `noyauMin`) classe un objet dans le concept. */
  noyau?: readonly string[];
  noyauMin?: number;
  /**
   * Clés dont la CO-PRÉSENCE (au moins une) est EXIGÉE en plus du noyau : l'objet qui porte le noyau
   * sans aucune de ces clés n'est PAS une instance du concept. Une seule mécanique, deux usages :
   * discriminer deux concepts au même noyau (le plus contraint se déclare AVANT, l'objet écarté
   * retombe sur le suivant), et écarter un PORTEUR HORS CONCEPT qui partage une clé du noyau. Sur un
   * concept en UNION (`noyauMin` sous la taille du noyau), la liste nomme une clé que porte chaque
   * branche : un objet qui n'a que la clé partagée par le porteur hors concept est écarté. Attribut
   * DÉCLARÉ sur l'entrée du registre (#842), jamais un test d'identité au call-site.
   */
  coPresence?: readonly string[];
  /** Le concept n'est candidat que si le SITE d'appel l'a mesuré (cf. `contexte.candidats`). */
  exigeCandidatureStructurelle?: boolean;
  /**
   * La candidature structurelle est mesurée AUSSI hors élément de tableau : un objet porté par un
   * CHAMP est candidat au même titre qu'un élément de tableau, dès qu'il porte tout le noyau au bon
   * type. Attribut DÉCLARÉ sur l'entrée du registre (#842), jamais un test d'identité au call-site —
   * `structures-scan.mts` le lit, il ne nomme aucun concept.
   */
  candidatureHorsTableau?: boolean;
  /**
   * Le concept CÈDE tout objet qui DÉSIGNE une entité — clé d'IDENTITÉ (`CLES_IDENTITE`) ou clé
   * dont le NOM annonce une référence (`RX_CLE_REFERENCE`). Symétrique de `coPresence` : là une clé
   * est EXIGÉE, ici une clé DISQUALIFIE. Attribut DÉCLARÉ sur l'entrée du registre (#842), jamais un
   * test d'identité au call-site.
   */
  horsDesignation?: boolean;
  /**
   * Graphies ENVELOPPANTES dont CE concept mesure la réconciliation nue/enveloppée dans le doc
   * (#842 : le comportement se déclare sur l'entrée du registre, jamais à un test d'identité au
   * call-site) — seul le concept qui POSSÈDE des graphies enveloppantes porte ce champ.
   */
  graphiesEnveloppantes?: readonly string[];
};

/**
 * L'entrée de lexique d'une graphie pour un objet qui porte `poses` : une entrée qualifiée par l'une
 * d'elles gagne sur l'entrée nue de la même graphie (`pose` absente = repli universel). Sans pose,
 * seules les entrées nues répondent — un littéral de schéma n'en a pas.
 */
export const entreeDeLaPose = (c: Concept, sig: string, poses: ReadonlySet<IdConceptPose> = new Set()): SignatureLexique | undefined => {
  const candidates = c.signatures.filter((s) => s.sig === sig);
  return candidates.find((s) => s.pose && poses.has(s.pose)) ?? candidates.find((s) => !s.pose);
};

/** Les signatures CIBLES du concept `concept` pour un objet qui porte `poses` (`entreeDeLaPose`), dans
 *  l'ordre du lexique : la voie qui SOLDE une forme historique ou divergente (#2705). */
export const ciblesDesPoses = (concept: string, poses: ReadonlySet<IdConceptPose>): string[] => {
  const c = CONCEPTS.find((x) => x.id === concept);
  return c ? [...new Set(c.signatures.map((s) => s.sig))].filter((sig) => entreeDeLaPose(c, sig, poses)?.statut === 'cible') : [];
};

/**
 * Graphies ENVELOPPANTES : une clé de graphie sous laquelle pend un OBJET (ou un tableau d'objets)
 * plutôt qu'un id nu. L'intérieur porte le CHEMIN de graphie dans sa signature (`ref>id`,
 * `wildcard>id`) et HÉRITE du statut de l'enveloppe : `{ref:{id}}` se lit
 * `ref>id / historique`, jamais `id / cible` (#1463, commentaire du 2026-08-23, point 4).
 */
export const GRAPHIES_ENVELOPPANTES = ['ref', 'wildcard', 'random'] as const;

/** Concepts, du plus discriminant au plus général (le premier qui matche gagne). */
export const CONCEPTS: readonly Concept[] = [
  {
    id: 'prose-nommee',
    reconnaitProseNommee: true,
    label: 'porteur de prose nommée (champ déclaré par `proseNommee` projeté en `texte`)',
    strate: 'Document',
    signatures: [
      { sig: 'texte', statut: 'cible' },
      { sig: 'texte+…', statut: 'cible' },
    ],
  },
  {
    id: 'reference',
    label: 'référence à une entité',
    strate: 'Référence',
    resolvables: true,
    graphiesEnveloppantes: GRAPHIES_ENVELOPPANTES,
    signatures: [
      { sig: 'id', statut: 'cible' },
      { sig: 'id,spec', statut: 'cible' },
      { sig: 'id,qualityChoice', statut: 'cible', note: 'objet doté dont les Atouts sont au choix : `qualityChoice` porte sa classe de qualité (`classeDeQualiteSchema`, #4110)' },
      { sig: 'id,qualityChoice,spec', statut: 'cible', note: 'idem, avec sa précision' },
      { sig: 'wildcard', statut: 'cible', note: 'arme au choix d’une dotation (`wildcard: \'arme\'`), seule graphie du concept depuis le lot 2c-b1 de #4053 (#4110)' },
      { sig: 'groupe,wildcard', statut: 'cible', note: 'idem, restreinte à un groupe d’armes (`groupe` : référence emboîtée)' },
      { sig: 'qualityChoice,wildcard', statut: 'cible', note: 'idem, ses Atouts au choix (`qualityChoice`, comme `id,qualityChoice`)' },
      { sig: 'choix,id', statut: 'cible', note: 'choix borné / libre (DESIGN v2 S2)' },
      { sig: 'id,type', statut: 'cible', note: 'référence polymorphe : le `type` nomme l’espace où l’`id` résout (`refTypee`, foyer de règle #2820)' },
      { sig: 'count,id,type', statut: 'cible' },
      { sig: 'id,label,type', statut: 'cible', pose: 'dotation', note: 'dotation de POSSESSION et son libellé imprimé (`dotationDePossessionSchema`, #3012)' },
      { sig: 'count,id,label,type', statut: 'cible', pose: 'dotation', note: 'idem, avec sa quantité' },
      { sig: 'of,pick', statut: 'cible', note: 'tirage parmi un ensemble borné' },
      { sig: 'pick,table', statut: 'cible', note: 'tirage sur une table nommée' },
      // Les trois lignes qualifiées par `reference-chiffree` gagnent sur leurs homonymes sans pose : au
      // statbloc, la valeur IMPRIMÉE est un champ de la référence — `#1463` (« Faits tranchés au
      // Source ») : « `value` = le seul nom du NOMBRE IMPRIMÉ au statbloc », et sa clause de
      // composition « `value` requis sur un statbloc ». `advances` est le nom du RANG ACHETÉ en PX
      // (Augmentation, `LDB 07`, `docs/raw/4e/avancement.md` § Vue d'ensemble), qui vit sur l'INSTANCE, pas ici.
      // RÉSERVE OUVERTE, dite et non tranchée (commit de préservation `772a217cc`, verbatim
      // utilisateur) : « la forme {id, spec|choix, value} n'est PAS le schéma final — #1463 tranche un
      // noyau générique de référence + compositions fermées ; `value`/`times`/avances = un seul rang
      // acheté en PX, à nommer au RAW ». Ce qui est CIBLE ici est la COMPOSITION (charge utile portée
      // par la référence) ; le NOM du champ reste un point ouvert de L5.
      { sig: 'id,value', statut: 'cible', pose: 'reference-chiffree', note: 'réf de Compétence de STATBLOC + son nombre imprimé (`refOuSpec(\'skill\', {value})`)' },
      { sig: 'id,spec,value', statut: 'cible', pose: 'reference-chiffree', note: 'idem, spécialisation DÉSIGNÉE' },
      { sig: 'choix,id,value', statut: 'cible', pose: 'reference-chiffree', note: 'idem, spécialisation À CHOISIR (libre ou bornée) — désignée au spawn' },
      { sig: 'id,parLocalisation', statut: 'cible', pose: 'trait-pose', note: 'Trait posé à un Indice par Localisation' },
      { sig: 'id,plage', statut: 'cible', pose: 'trait-pose', note: 'Trait posé à fourchette d’Indice, tirée pour son porteur' },
      { sig: 'id,value', statut: 'historique', note: 'charge utile `value` à plat sur une référence dont le porteur n’est PAS un statbloc (Indice d’Atout, paramètre d’entité) — #1463 S2' },
      { sig: 'id,spec,value', statut: 'historique', note: '#1463 « Cible précisée » l’énumère parmi les 5 graphies historiques, son 1er paragraphe la dit champ optionnel de la MÊME structure — L0 retient l’énumération hors statbloc (une ligne de stock se retire, elle ne se devine pas)' },
      { sig: 'arg,id', statut: 'historique', note: 'paramètre d’entité non déclaré (#1463 S2 A11)' },
      { sig: 'arg,id,value', statut: 'historique' },
      { sig: 'count,id', statut: 'historique' },
      { sig: 'count,texte', statut: 'historique' },
      { sig: 'id,times', statut: 'historique' },
      { sig: 'ref', statut: 'historique', note: 'ref emboîtée {ref:{id,spec}} ou id nu sous `ref`' },
      { sig: 'specOptions,wildcard', statut: 'historique' },
      { sig: 'skillId', statut: 'historique' },
      { sig: 'skillId,spec', statut: 'historique' },
      { sig: 'skill,spec', statut: 'historique' },
      { sig: 'talentId', statut: 'historique' },
      { sig: 'trappingId', statut: 'historique' },
      { sig: 'career', statut: 'historique' },
      { sig: 'random', statut: 'historique' },
      { sig: 'texte', statut: 'declaree', note: 'dotation narrative — occurrence de référence seulement quand le texte normalisé résout vers un `label` (#1463, #624)' },
      { sig: 'id-nu', statut: 'historique', note: 'référence portée par un CHAMP SCALAIRE d’un document (`species: "humain"`) — la cible est un objet de référence' },
    ],
  },
  {
    id: 'refs',
    label: 'liste de références (ids nus)',
    strate: 'Référence',
    listeIdsNus: true,
    signatures: [
      {
        sig: 'ids-nus',
        statut: 'cible',
        note: 'tableau de chaînes dont au moins un élément résout — forme CIBLE, DESIGN v2 S2 (#1463, 2026-08-23) : « `refs(type)` = liste d’ids nus brandée (75 champs `string[]`) ». Ce qui reste est le TYPAGE du champ, pas une réécriture de la donnée.',
      },
    ],
  },
  // src/data/schemas/grammaire/valeurs/apparence.ts:surchargePaletteSchema
  {
    id: 'palette-d-objet',
    label: 'palette d’objet',
    strate: 'Valeur',
    signatures: [
      { sig: signature(['metal', 'cuir', 'accent']), statut: 'cible' },
    ],
  },
  {
    id: 'monnaie',
    label: 'somme d’argent',
    strate: 'Valeur',
    signatures: [
      { sig: 'brass,gold,silver', statut: 'cible' },
      // Les 6 sous-signatures NON VIDES d'un montant PARTIEL : `moneyPartialSchema`
      // (`src/data/schemas/grammaire/valeurs/monnaie.ts`) déclare les 3 dénominations OPTIONNELLES, et
      // `toMoney` (`src/engine/money.ts`) complète à 0 celles qui manquent — un coût authoré
      // n'écrit que ce qu'il chiffre. Ce sont des formes CIBLES, pas des graphies à éteindre.
      { sig: 'brass', statut: 'cible' },
      { sig: 'gold', statut: 'cible' },
      { sig: 'silver', statut: 'cible' },
      { sig: 'brass,gold', statut: 'cible' },
      { sig: 'brass,silver', statut: 'cible' },
      { sig: 'gold,silver', statut: 'cible' },
    ],
    noyau: ['brass', 'gold', 'silver'],
    noyauMin: 1,
  },
  {
    id: 'prix',
    label: 'prix (Money | saisonnier | dé | ND)',
    strate: 'Valeur',
    champs: ['price'],
    signatures: [
      { sig: 'automne,ete,hiver,printemps', statut: 'declaree', note: 'coefficient SAISONNIER — `Price = Money | {saison} | {dice} | "ND"` (DESIGN v2 S4) : ce n’est pas une bourse à éteindre' },
      { sig: 'dice', statut: 'declaree', note: 'prix TIRÉ (DESIGN v2 S4)' },
    ],
  },
  {
    id: 'profil-de-propulsion',
    label: 'profil de propulsion d’un navire (sa propulsion, son Mouvement, son équipage, la Spécialisation de sa Compétence)',
    strate: 'Valeur',
    // Porte : `vehicles.ts › propulsions` et `ship-construction.ts › standard[].propulsions` ; MDG 55 l.26 ; MDG 60 l.8.
    signatures: [
      { sig: 'crew,m,propulsion', statut: 'cible', note: 'propulsion à Compétence sans Spécialisation, ou d’un plan de construction (`ship-construction.json`)' },
      { sig: 'crew,m,propulsion,spec', statut: 'cible', note: 'propulsion d’un navire à Compétence spécialisée : `spec` = sa Spécialisation (MDG 60 l.8 ; LDB 09 l.569)' },
    ],
  },
  {
    id: 'de',
    label: 'lancer de dés',
    strate: 'Valeur',
    signatures: [
      { sig: 'n,sides', statut: 'cible' },
      { sig: 'n,plus,sides', statut: 'cible' },
      { sig: 'fois,n,plus,sides', statut: 'cible' },
      { sig: 'n,relanceAuMax,sides', statut: 'cible', note: 'le dé qui en appelle un autre à son maximum, CRB 067 l.436' },
    ],
    noyau: ['n', 'sides'],
  },
  // Les deux formes de l'ADRESSE de prose (#1389) passent AVANT `formule` et `source`, et l'ordre
  // décide : un fragment porte `sum` (l'empreinte du passage résolu, `sumOf` de
  // `src/data/schemas/source/decoupe.ts`) que le concept `formule` réclamerait, et l'adresse porte `book`
  // que le concept `source` réclamerait. Ni l'une ni l'autre n'est une divergence : c'est la forme
  // que le parseur PRODUIT et que `descRefSchema` (`grammaire/valeurs/prose.ts`) refuse autrement.
  // Les deux noyaux sont EXHAUSTIFS (aucun `noyauMin`), donc rien d'autre ne s'y range : `book`,
  // `ch` et `parts` ne coexistent que sur une adresse, et `secOcc` ne vit que sur un fragment.
  {
    id: 'adresse',
    label: 'adresse d’un passage du Source (`descRef`)',
    strate: 'Valeur',
    signatures: [
      { sig: 'book,ch,parts', statut: 'cible', note: 'livre + chapitre + fragments — `descRefSchema`, épique #1388 §2.2' },
    ],
    noyau: ['book', 'ch', 'parts'],
  },
  {
    id: 'fragment',
    label: 'fragment d’une adresse de prose (suite de blocs, ou cellule de table)',
    strate: 'Valeur',
    signatures: [
      // Le discriminant `kind` reste HORS du vocabulaire du concept (c'est lui, le `+…`) : `CLES_DE_VALEUR`
      // en dérive, et l'y verser retirerait `kind` de la charge utile des TELLS de document — 44 pions de
      // scène `{id, kind, label, pos, ref}` changeraient de tell (mesure de la sonde C, #1633).
      { sig: 'b0,b1,sec,secOcc,sum+…', statut: 'cible', note: 'intervalle du fil d’un chapitre, du bloc `b0` de `sec#secOcc` au bloc `b1` de `finSec#finSecOcc` (par défaut la section de départ), titres intermédiaires compris (`FragmentBlocs`)' },
      { sig: 'col,row,sec,secOcc,sum+…', statut: 'cible', note: 'case d’une table adressée par CLÉ de ligne × en-tête de colonne (`FragmentCellule`)' },
    ],
    noyau: ['sec', 'secOcc', 'sum'],
  },
  // Le noyau est BORNÉ à `sum`/`sinPoints`/`minimum`/`parTranche` — les clés qui, MESURÉES sur les 2 racines,
  // ne nomment QUE la composition d'une `Formula`. `dice` et `times` en sont EXCLUS : `dice` est aussi
  // la clé d'un `DiseaseTime` (`{dice, unite}`, 37 occurrences de `maladies.json`), d'un pot de jeu de
  // taverne et d'un `overcastPerSpell` ; `times` est le COMPTE d'une réf de Talent de créature
  // (48 occurrences). Les inclure ferait changer de propriétaire 7 formes étrangères (mesuré) — un
  // concept se reconnaît à ce qui le nomme SEUL. Les objets `{dice}`/`{times}` d'une formule restent
  // donc hors strate, comme avant ce lot.
  {
    id: 'formule',
    label: 'formule de quantité (Formula, engine/ops/formules.ts)',
    strate: 'Valeur',
    signatures: [
      { sig: 'sum', statut: 'cible' },
      { sig: 'sinPoints', statut: 'cible', note: 'terme « (Points de Péché) » — LDB 40 l.58/62/63/65/66/68/69/70/72/74' },
      { sig: 'minimum,of', statut: 'cible', note: 'borne basse d’un terme — « (minimum de 1) », AA 46 l.45 / LDB 18 l.110' },
      { sig: 'of,parTranche', statut: 'cible', note: 'tranches entières d’un terme — « pour chaque tranche de 5 Blessures subies », LDB 85 l.324' },
    ],
    noyau: ['sum', 'sinPoints', 'minimum', 'parTranche'],
    noyauMin: 1,
  },
  {
    id: 'source',
    label: 'référence de source (livre/folio)',
    strate: 'Valeur',
    signatures: [
      { sig: 'book,page', statut: 'cible' },
      { sig: 'book,note,page', statut: 'cible', note: 'note = précision optionnelle de `sourceRefSchema` (`src/data/schemas/grammaire/valeurs/source.ts`)' },
      { sig: 'book,page,quote', statut: 'cible', pose: 'source-secondaire', note: 'emplacement secondaire + sa preuve verbatim (`secondarySourceRefSchema`)' },
      { sig: 'book,note,page,quote', statut: 'cible', pose: 'source-secondaire', note: 'idem, avec la précision `note`' },
      { sig: 'book,chapter', statut: 'historique', note: 'folio obligatoire (#1463, 2026-08-23)' },
      { sig: 'book,chapter,page', statut: 'historique' },
    ],
    noyau: ['book'],
  },
  {
    // AVANT `plage`, et l'ordre décide : même noyau `min,max`, mais ce ne sont pas des bornes de
    // TIRAGE — ce sont les bornes du DOMAINE d'un réglage (`kind: 'param'`, avec sa valeur par
    // défaut et son pas), lues par l'éditeur de règles optionnelles (`CodexEdit`, `StructFields`
    // `RuleShape`). Aucun d100 ne les traverse : `findTableEntry` n'a rien à y faire.
    // Non-recouvrement MESURÉ sur `src/data/*.json` (2026-08-31) : 23 objets portent `min,max` avec
    // `default`/`step` — tous dans `reglesOptionnelles.json` —, 1413 portent `min,max` sans ; l'
    // intersection est VIDE. `kind` seul ne discrimine pas (88 objets, `oups.json` et
    // `tables.json` le portent aussi) : la co-présence retenue est `default`/`step`.
    id: 'bornes',
    label: 'bornes du domaine d’un réglage (min,max)',
    strate: 'Valeur',
    // `max,min` NU n'est pas déclaré : la co-présence EXIGE `default`/`step`, donc un objet `bornes`
    // porte toujours au moins une clé de plus que son noyau — sa projection est toujours `+…`.
    signatures: [
      { sig: 'max,min+…', statut: 'cible', note: 'les bornes d’un réglage vivent SUR le réglage : la charge utile (`default`, `step`, `hint`…) est inhérente' },
    ],
    noyau: ['min', 'max'],
    coPresence: ['default', 'step'],
    exigeCandidatureStructurelle: true,
  },
  {
    id: 'plage',
    label: 'plage de tirage (min,max)',
    strate: 'Valeur',
    signatures: [
      { sig: 'max,min', statut: 'cible' },
      {
        sig: 'max,min+…',
        statut: 'cible',
        note: 'FOURCHETTE d’une rangée de table : la charge utile est INHÉRENTE — cible = fourchette PLATE {min,max} + findTableEntry (src/engine/tables.ts). #1463 S1 amendé 2026-08-31, motif au pilotage.',
      },
    ],
    noyau: ['min', 'max'],
    exigeCandidatureStructurelle: true,
    // Une fourchette portée par un CHAMP est la MÊME fourchette que celle d'un élément de tableau : le
    // porteur ne change pas la forme (#1659). Non-recouvrement MESURÉ sur les 2 racines (2026-11-11) :
    // 18 objets sur 6 sites portent `min,max` numériques hors tableau (`ship-construction ›
    // standard[].longueurM`, `tavernGames › pot.targetRange`…) et AUCUN d'eux ne
    // porte `default`/`step` — la co-présence de
    // `bornes`, qui reste bornée au tableau, ne perd donc rien à cet élargissement.
    candidatureHorsTableau: true,
  },
  {
    id: 'quantite',
    label: 'quantité (CountSpec : fixe ou tirée)',
    strate: 'Valeur',
    signatures: [
      { sig: 'fixed', statut: 'cible' },
      { sig: 'roll', statut: 'cible' },
    ],
    noyau: ['fixed'],
  },
  // Porte : `palierSchema` (`src/data/schemas/grammaire/valeurs/plages.ts`), lu par `findTierEntry`
  // (`src/engine/tables.ts`). #1666. Noyau MESURÉ sur les 2 racines (2026-11-06) : `seuil` ne vit que sous
  // `surincantation.entries[]`, `calendarPhases[]`, `regles[].rangees[]`, `weaponGroups[]` (palier de PA d'un
  // Groupe d'armure) et `billets.*.marchandage.paliers[]` (EDO 09 l.67).
  {
    id: 'palier',
    label: 'palier d’une table à seuils (seuil)',
    strate: 'Valeur',
    signatures: [
      { sig: 'seuil', statut: 'cible' },
      { sig: 'seuil+…', statut: 'cible', note: 'RANGÉE d’une table à paliers : la charge utile est INHÉRENTE — cible = `palierSchema` composé par sa shape + `findTierEntry` (src/engine/tables.ts). #1666.' },
    ],
    noyau: ['seuil'],
    exigeCandidatureStructurelle: true,
  },
  // Porte : `marchandageDeBilletSchema` (`src/data/schemas/grammaire/route.ts`) ; `presetId` est
  // une RÉFÉRENCE NARRATIVE (`CLES_REFERENCE_SCOPEE`). EDO 09 l.67.
  {
    id: 'marchandage-de-billet',
    label: 'marchandage d’un billet (vendeur + paliers)',
    strate: 'Valeur',
    signatures: [
      { sig: 'paliers,presetId', statut: 'cible' },
      { sig: 'presetId', statut: 'cible', note: '`paliers` est OPTIONNEL au schéma' },
    ],
  },
  // Porte : `formeDEtatSchema` (`src/data/schemas/defs-scenes/narratif.ts`), union discriminée sur `kind`
  // dont chaque branche est une ligne de `FORMES_D_ETAT` (`formes-d-etat.ts`). SITE : `forme` des documents
  // de projet (`narratif.etats[]`), MESURÉ sur les 2 racines (2026-10-16). `kind` est un noyau d'ENVELOPPE
  // (`condition`) : `CLES_DE_VALEUR` l'écarte. EDO 16 l.17 ; EDO 09 l.163.
  {
    id: 'forme-d-etat',
    label: 'forme d’un état de campagne (`heros` | `enum`)',
    strate: 'Valeur',
    champs: ['forme'],
    datasets: DATASETS_DES_PROJETS,
    signatures: [
      { sig: 'kind', statut: 'cible', note: '`heros`' },
      { sig: 'identite,kind', statut: 'cible', note: '`heros` à identité (`identiteSchema`), EDO 16 l.37-52' },
      { sig: 'kind,valeurs', statut: 'cible', note: '`enum`, `valeurs` DÉCLARÉES' },
    ],
  },
  // Porte : `identiteSchema`, `ligneDIdentiteSchema`, `valeurDIdentiteSchema` (`src/data/schemas/grammaire/campagne.ts`),
  // sous la forme `heros` d'un état. Noyaux MESURÉS sur les 2 racines (2026-10-17) : ces clés ne vivent que
  // sous `narratif.etats[].forme.identite`. EDO 16 l.37-52.
  {
    id: 'identite-de-heros',
    label: 'identité d’un état `heros` (ancres, repères, lignes)',
    strate: 'Valeur',
    signatures: [{ sig: 'ancres,lignes,reperes', statut: 'cible' }],
    noyau: ['ancres', 'lignes', 'reperes'],
  },
  {
    id: 'ligne-d-identite',
    label: 'ligne d’identité (espèce × sexe → valeurs des repères)',
    strate: 'Valeur',
    signatures: [{ sig: 'race,sex,valeurs', statut: 'cible' }],
    noyau: ['race', 'sex', 'valeurs'],
  },
  {
    id: 'valeur-d-identite',
    label: 'valeur d’un repère d’identité, et sa provenance',
    strate: 'Valeur',
    signatures: [{ sig: 'repere,value+…', statut: 'cible', note: '`source` ⊕ `adapteDe`, l’un des deux REQUIS au schéma' }],
    noyau: ['repere', 'value'],
  },
  // Porte : `couchageDAubergeSchema` (`src/data/schemas/grammaire/hebergement.ts`), reconnue à sa POSE : `price` est la
  // clé de tout service payant (MyEdO/game#5468). LDB 66 l.12-16 ; LDB 66 l.28 ; ACE 23 l.56. #4277.
  {
    id: 'offre-d-auberge',
    label: 'couchage d’auberge d’un établissement (`CouchageDAuberge`)',
    strate: 'Valeur',
    signatures: [
      { sig: 'id,price,source', statut: 'cible' },
      { sig: 'id,price,risque,source', statut: 'cible', note: '`risque` OPTIONNEL au schéma' },
      { sig: 'id,source', statut: 'cible', note: '`prix` OPTIONNEL au schéma' },
    ],
  },
  // Porte : `routeBilletSchema` (`src/data/schemas/grammaire/route.ts`), reconnu à sa POSE : `price` est la clé de
  // tout service payant (MyEdO/game#5468). EDO 09 l.67.
  {
    id: 'billet-de-route',
    label: 'billet d’auteur d’une route (`RouteBillet`)',
    strate: 'Valeur',
    signatures: [
      { sig: 'price', statut: 'cible' },
      { sig: 'price+…', statut: 'cible', note: '`suite`, `depuis`, `marchandage`, `source` et `maison` sont OPTIONNELS au schéma' },
    ],
  },
  // Porte : `provenanceDeValeurSchema` de #2533 (`src/data/schemas/grammaire/route.ts`), `source` OU `maison` ; déclaré
  // pour le détecteur de la base de sa plage (`scripts/guards/lib/corpusDesComptes.mts`). #2533.
  {
    id: 'provenance-de-valeur',
    label: 'provenance d’une valeur d’auteur de route (`provenanceDeValeurSchema`)',
    strate: 'Valeur',
    signatures: [
      { sig: 'source', statut: 'cible' },
      { sig: 'maison', statut: 'cible' },
    ],
  },
  // Porte : `provenancesDeRouteSchema` de #2533 (`src/data/schemas/grammaire/route.ts`) : chaque clé est
  // OPTIONNELLE, les sept combinaisons sont la forme cible. #2533.
  {
    id: 'provenances-de-route',
    label: 'provenances des valeurs d’une route (`MapRoute.provenances`)',
    strate: 'Valeur',
    signatures: [
      { sig: 'km', statut: 'cible' },
      { sig: 'perilDie', statut: 'cible' },
      { sig: 'speed', statut: 'cible' },
      { sig: 'km,perilDie', statut: 'cible' },
      { sig: 'km,speed', statut: 'cible' },
      { sig: 'perilDie,speed', statut: 'cible' },
      { sig: 'km,perilDie,speed', statut: 'cible' },
    ],
  },
  // Porte : `weaponDamageSpecSchema` (`src/data/schemas/grammaire/valeurs/armes.ts`), union de deux branches
  // aux clés DISJOINTES, `{literal}` et `{plusBF, flat, bare?}` — d'où `noyauMin: 1`. `flat` n'est pas
  // au noyau. La
  // `coPresence` écarte `plusBF` SANS `flat` : les `grantNaturalWeapon` (`mutations`, `traits`,
  // `grammaire/mecanique/`) l'étalent sur l'op, mesurés à la dette d'ops. `literal` ne vit que sous
  // `trappings › damage` (mesuré 2026-10-13 sur les 2 racines) : aucun site.
  {
    id: 'degats-arme',
    label: 'Dégâts d’arme (`WeaponDamageSpec`)',
    strate: 'Valeur',
    signatures: [
      { sig: 'flat,plusBF', statut: 'cible' },
      { sig: 'bare,flat,plusBF', statut: 'cible', note: '`bare` optionnel : Mains nues' },
      { sig: 'literal', statut: 'cible' },
    ],
    noyau: ['plusBF', 'literal'],
    noyauMin: 1,
    coPresence: ['flat', 'literal'],
  },
  // Porte : `specialSchema` (`src/data/schemas/grammaire/jeu-de-taverne.ts`). NADJ 60 l.19.
  {
    id: 'special-de-jeu',
    label: 'Spécial d’un jeu de taverne (Talent → Difficulté des Tests du jeu)',
    strate: 'Valeur',
    signatures: [
      { sig: 'effet,hasTalent,source,steps', statut: 'cible', note: '`effet: cran` — `hasTalent`/`steps` composés de `facilitationSchema`' },
      { sig: 'difficulty,effet,hasTalent,source', statut: 'cible', note: '`effet: difficulte` (le `superRefine` exige l’un OU l’autre)' },
    ],
  },
  // DERNIER concept de la strate, et le RANG décide (patron `bornes` avant `plage`) : `difficulty`
  // est une VALEUR de Difficulté (`difficultySchema`, `src/data/schemas/grammaire/valeurs/difficulte.ts`) qu'un
  // porteur pose À CÔTÉ d'autre chose aussi souvent qu'un jet la porte. Trois discriminants :
  //   (1) le RANG, après `plage` : une rangée de table à bornes NUMÉRIQUES reste une rangée, même
  //       quand elle porte la Difficulté de sa ligne ;
  //   (2) `coPresence` : le Test NOMME son sujet, invariant de `flowTestSchema`
  //       (`src/data/schemas/grammaire/mecanique/tests.ts`, #1657 B3-3). Un porteur de `difficulty` sans
  //       `skill` ni `characteristic` sert un Test dont le sujet vit AILLEURS : au code (paramètre
  //       de règle, `critical.ts`, `landMarketFlow.ts`), sous une autre clé
  //       (`crewTestType`, `aComposer`) ou sur le Test parent (`etats › difficultyBy`, `tavernGames › volley.rows`) ;
  //   (3) `horsDesignation` : un objet qui DÉSIGNE une entité (clé de `CLES_IDENTITE`, ou clé en
  //       `RX_CLE_REFERENCE`) EST cette entité ou sa référence — jamais le jet.
  // Partition MESURÉE sur les 2 racines (2026-11-05, 329 porteurs de `difficulty`) : plage 15,
  // identité 62, référence 8, sans sujet 54, et 190 Tests. La prémisse est rejouée par une marche
  // brute (`src/data/structures-contrat.test.ts`, volet (c)), sans cardinal écrit.
  // Chaque signature `+…` est cible pour la pose de la grammaire qui valide la charge repliée.
  // Aucun concept ne revendique les 3 jeux à manches de `tavernGames.json` — `boules`
  // (`drCap`, `volley`), `torchon` (`table`, `throwerPenalty`), `pierres` (`drCible`, `phases`) : ce sont
  // trois RÈGLES, pas une forme. Un noyau qui les réunirait (leurs 10 clés, deux suffisant à classer)
  // ne nommerait aucune structure partagée et n'aurait aucune signature à viser ; ces 3 entrées de
  // racine sont des DOCUMENTS, que le compte nominatif de la synthèse (§1 du doc) porte.
  {
    id: 'test',
    label: 'jet à faire (compétence/caractéristique + difficulté)',
    strate: 'Valeur',
    signatures: [
      { sig: 'difficulty,skill', statut: 'cible', note: 'Test nommé de `flowTestSchema` (#2779)' },
      { sig: 'characteristic,difficulty', statut: 'cible', note: 'Test de caractéristique de `flowTestSchema` (#2779)' },
      { sig: 'skill', statut: 'cible', note: '`difficulty` est OPTIONNELLE à `flowTestSchema`' },
      { sig: 'characteristic', statut: 'cible', note: 'idem' },
      { sig: 'skill+…', statut: 'cible', pose: 'test', note: 'le `+…` ne replie que des clés de `flowTestSchema`, strict' },
      { sig: 'characteristic+…', statut: 'cible', pose: 'test', note: 'idem' },
      { sig: 'characteristic,skill+…', statut: 'cible', pose: 'test', note: 'idem' },
      { sig: 'difficulty,skill+…', statut: 'cible', pose: 'test', note: 'idem' },
      { sig: 'characteristic,difficulty+…', statut: 'cible', pose: 'test', note: 'idem' },
      { sig: 'characteristic,difficulty,skill+…', statut: 'cible', pose: 'test', note: 'idem' },
      { sig: 'characteristic,difficulty,skill', statut: 'cible', pose: 'test', note: '`skill` et `characteristic` coexistent à `flowTestSchema` (#1657 B3-3)' },
      { sig: 'crewTestType,difficulty+…', statut: 'cible', pose: 'test', note: 'Test d’équipage du Flow avec son enjeu' },
      { sig: 'crewTestType+…', statut: 'cible', pose: 'test', note: 'Test d’équipage du Flow avec son enjeu et sa difficulté implicite' },
      { sig: 'crewTestType,difficulty', statut: 'cible', pose: 'test-fixe-d-equipage', note: 'Test fixe d’équipage dont la cadence pose l’enjeu' },
      { sig: 'skill+…', statut: 'cible', pose: 'test-etendu', note: 'Test étendu composé du jet, de la décision et de la charge d’effet' },
      { sig: 'characteristic+…', statut: 'cible', pose: 'test-etendu', note: 'idem' },
      { sig: 'characteristic,skill+…', statut: 'cible', pose: 'test-etendu', note: 'idem' },
      { sig: 'difficulty,skill+…', statut: 'cible', pose: 'test-etendu', note: 'idem' },
      { sig: 'characteristic,difficulty+…', statut: 'cible', pose: 'test-etendu', note: 'idem' },
      { sig: 'characteristic,difficulty,skill+…', statut: 'cible', pose: 'test-etendu', note: 'idem' },
      { sig: 'difficulty,skill+…', statut: 'cible', pose: 'test-de-reperage', note: 'Test qui perce ce qui cache un corps ou un objet, son opposition et son Talent réservé' },
      { sig: 'characteristic,difficulty+…', statut: 'cible', pose: 'test-de-reperage', note: 'idem' },
      { sig: 'difficulty,skill+…', statut: 'cible', pose: 'test-au-choix', note: 'Test et ses autres voies (`testAuChoixSchema`)' },
      { sig: 'characteristic,difficulty+…', statut: 'cible', pose: 'test-au-choix', note: 'idem' },
      { sig: 'difficulty,skill+…', statut: 'cible', pose: 'test-combinable', note: 'le même, et le Test que son jet confronte aussi (`testCombinableSchema`)' },
      { sig: 'skill+…', statut: 'cible', pose: 'sujet-au-choix', note: 'le même, sa Difficulté fixée par son porteur (`sujetAuChoixSchema`)' },
      { sig: 'characteristic+…', statut: 'cible', pose: 'sujet-au-choix', note: 'idem' },
    ],
    noyau: ['difficulty'],
    coPresence: ['skill', 'characteristic', 'crewTestType', 'aComposer'],
    horsDesignation: true,
  },
  // ---------------------------------------------------------------------------------------------
  // Strate DOCUMENT (#1633) — les ENVELOPPES nommées de la grammaire de campagne. La strate existait
  // au type sans qu'aucun concept l'emploie : ces quatre entrées la peuplent, et le socle ne bouge
  // pas d'une ligne pour ça (`CONCEPTS_CLASSABLES` filtre la résolution, pas la strate).
  //
  // Un concept d'enveloppe se reconnaît à son NOYAU de clés REQUISES, JAMAIS au NOM du champ qui le
  // porte. Mesuré : `classerValeur('rule', ['rule'], { champ: 'price' })` rend `prix / divergente`
  // — un concept champ-keyé revendique TOUTE forme posée sous son nom, quelle qu'en soit la forme.
  // Un concept `condition` keyé sur `when` volerait donc `talents.json › when {rule}` au concept
  // `reference` : c'est le débordement global silencieux que le DoD interdit.
  //
  // AUCUN de ces quatre ne se borne à des `datasets` : la pose, sinon le noyau, suffit, et le
  // non-débordement du noyau est MESURÉ sur les deux racines (garde `structures-contrat.test.ts`, sonde
  // « noyaux d'enveloppe »). Un scope posé sans nécessité mentirait au 5ᵉ projet.
  {
    id: 'ouverture',
    label: 'ouverture cérémonielle de chapitre',
    strate: 'Document',
    // Porte : `ouvertureSchema` (`src/data/schemas/grammaire/campagne.ts`), composée par
    // `formeNarratif` sous la clé OPTIONNELLE `ouverture`.
    signatures: [
      { sig: 'pitch,titre', statut: 'cible' },
      { sig: 'pitch,titre+…', statut: 'cible', note: '`surtitre`, `sousTitre`, `chapitre` et `source` sont OPTIONNELS au schéma : ce que la projection replie en `+…` est la part facultative de la porte, pas une divergence' },
    ],
    noyau: ['titre', 'pitch'],
  },
  {
    id: 'cloture',
    label: 'fin de campagne',
    strate: 'Document',
    // Porte : `clotureSchema` (`src/data/schemas/grammaire/campagne.ts`), composée par la liste `clotures` de `formeNarratif`.
    signatures: [
      { sig: 'id,titre,when', statut: 'cible' },
      { sig: 'id,titre,when+…', statut: 'cible', note: '`pendantJours` et `sousTitre` sont OPTIONNELS au schéma' },
    ],
    noyau: ['id', 'titre', 'when'],
  },
  {
    id: 'narratif',
    label: 'bloc narratif d’un projet de campagne',
    strate: 'Document',
    // Porte : `formeNarratif` (`src/data/schemas/defs-scenes/narratif.ts`), dont `narratifSchema`
    // n'est que la variante SÉMANTIQUE (`superRefine`) — la FORME est celle-là.
    signatures: [
      { sig: 'affaires,documents,etats,indices,objets,presetsPnj', statut: 'cible' },
      { sig: 'affaires,documents,etats,indices,objets,presetsPnj+…', statut: 'cible', note: '`ouverture` est OPTIONNELLE au schéma (#717) : un projet qui pose son cadre de chapitre projette `+…`' },
    ],
    noyau: ['affaires', 'documents', 'etats', 'indices', 'objets', 'presetsPnj'],
  },
  {
    id: 'condition',
    label: 'Condition à EXPRESSION (`kind` + `expr`)',
    strate: 'Document',
    // Porte : `conditionSchema` (`src/data/schemas/grammaire/mecanique/conditions.ts`), union discriminée sur
    // `kind` ; `expr` n'est requis que par la variante `flag`, seule variante que ce noyau capte.
    //
    // RÉSIDU NOMMÉ, et il est plus large que la variante `flag` : toutes les autres variantes de
    // `Condition` n'ont que le discriminant `kind` en commun (`talents.json › when {kind}` ×4,
    // `{kind,of}`, `{kind,op,value}`, `{is,kind,who}`, `{kind,op,subject,value}`…) et RESTENT hors
    // strate. Un noyau réduit à `kind` capterait tout le dépôt : `kind` est POLYSÉMIQUE (Condition,
    // Flow, pion de scène — angle mort déclaré ci-dessus), et ce qui les
    // distinguerait est la VALEUR du discriminant, que le lexique ne lit pas.
    signatures: [{ sig: 'expr,kind', statut: 'cible' }],
    noyau: ['expr', 'kind'],
  },
  {
    id: 'effet-d-etat',
    label: 'Effet qui ÉCRIT un état de campagne (`type` + `etat`)',
    strate: 'Document',
    // Porte : `poserEtatSchema` et `designerHerosSchema` (`src/data/schemas/grammaire/campagne.ts`) ;
    // `etat` est une RÉFÉRENCE NARRATIVE (`CLES_REFERENCE_SCOPEE`). Noyau MESURÉ sur les 2 racines
    // (2026-10-16). EDO 16 l.17.
    signatures: [
      { sig: 'etat,type,valeur', statut: 'cible', note: '`poserEtat`' },
      { sig: 'etat,invite,type', statut: 'cible', note: '`designerHeros`' },
      { sig: 'etat,invite,type+…', statut: 'cible', note: '`designerHeros` à prose adaptée : `adapteDe` est OPTIONNEL au schéma (`proseNommee`)' },
    ],
    noyau: ['etat', 'type'],
    // `systemes.manifest.json` porte `etat` + `type` à sa racine (statut d'un système) : la co-présence
    // de la charge d'une variante (`invite` ou `valeur`) l'écarte.
    coPresence: ['invite', 'valeur'],
  },
  {
    id: 'effet-narratif',
    label: 'Effet qui REMET une entrée du narratif (`type` + `documentId` | `indiceId`)',
    strate: 'Document',
    // Porte : `documentSchema` et `revealClueSchema` (`src/data/schemas/grammaire/campagne.ts`) ; `documentId`,
    // `indiceId` et `stade` sont des RÉFÉRENCES SCOPÉES (`CLES_REFERENCE_SCOPEE`). Noyau MESURÉ sur les 2 racines
    // (2026-10-17) : la co-présence de `type` écarte les stades d'indice `{id, documentId}`. EDO 16 l.15-21.
    signatures: [
      { sig: 'documentId,type', statut: 'cible', note: '`document`' },
      { sig: 'indiceId,stade,type', statut: 'cible', note: '`revealClue` à stade' },
    ],
    noyau: ['documentId', 'indiceId'],
    noyauMin: 1,
    coPresence: ['type'],
  },
];

/**
 * Le concept du lexique de chaque POSE de la grammaire (`conceptDe`) : la table UNIQUE, totale par le
 * type. Un concept à plusieurs nœuds porte plusieurs poses. Une pose reconnaît son objet avant tout
 * noyau (`classerValeur`, `structures-scan.mts`).
 */
export const CONCEPT_DE_LA_POSE: Readonly<Record<IdConceptPose, string>> = {
  'palette-d-objet': 'palette-d-objet',
  monnaie: 'monnaie',
  'monnaie-partielle': 'monnaie',
  'profil-de-propulsion': 'profil-de-propulsion',
  de: 'de',
  adresse: 'adresse',
  'fragment-blocs': 'fragment',
  'fragment-cellule': 'fragment',
  'formule-somme': 'formule',
  'formule-minimum': 'formule',
  'formule-tranche': 'formule',
  'formule-peche': 'formule',
  source: 'source',
  'source-secondaire': 'source',
  plage: 'plage',
  'plage-ouverte': 'plage',
  quantite: 'quantite',
  'degats-arme': 'degats-arme',
  'condition-flag': 'condition',
  'prose-nommee': 'prose-nommee',
  reference: 'reference',
  'reference-typee': 'reference',
  dotation: 'reference',
  'reference-a-specialisation': 'reference',
  'reference-chiffree': 'reference',
  'tirage-parmi': 'reference',
  'tirage-sur-table': 'reference',
  'trait-pose': 'reference',
  'prix-saisonnier': 'prix',
  'palier-de-billet': 'palier',
  'billet-de-route': 'billet-de-route',
  'offre-d-auberge': 'offre-d-auberge',
  'marchandage-de-billet': 'marchandage-de-billet',
  'provenance-de-valeur': 'provenance-de-valeur',
  'provenances-de-route': 'provenances-de-route',
  'identite-de-heros': 'identite-de-heros',
  'ligne-d-identite': 'ligne-d-identite',
  'valeur-d-identite': 'valeur-d-identite',
  ouverture: 'ouverture',
  cloture: 'cloture',
  'effet-d-etat-poser': 'effet-d-etat',
  'effet-d-etat-designer': 'effet-d-etat',
  'effet-narratif-document': 'effet-narratif',
  'effet-narratif-indice': 'effet-narratif',
  'special-de-jeu': 'special-de-jeu',
  test: 'test',
  'test-etendu': 'test',
  'test-de-reperage': 'test',
  'test-au-choix': 'test',
  'test-combinable': 'test',
  'sujet-au-choix': 'test',
  'test-fixe-d-equipage': 'test',
};
for (const [pose, concept] of Object.entries(CONCEPT_DE_LA_POSE))
  if (!CONCEPTS.some((c) => c.id === concept)) throw new Error(`CONCEPT_DE_LA_POSE : la pose « ${pose} » nomme « ${concept} », absent de CONCEPTS.`);

/** Le concept ANCRÉ sur l'index des ids (attribut déclaré, jamais un test d'identité au call-site). */
export const CONCEPT_REFERENCE = CONCEPTS.find((c) => c.resolvables)!;

/**
 * GRAPHIE d'une référence : toutes les clés que les signatures de référence du lexique nomment.
 * Elle ne sert qu'à PROJETER la signature d'un objet porteur (garder les clés de graphie, replier
 * la charge utile en `+…`) — jamais à décider qu'un objet est une référence : c'est la RÉSOLUTION
 * vers l'index des ids qui le décide. Ajouter un mot ici ne peut donc pas fabriquer une référence.
 */
export const GRAPHIE_REFERENCE: ReadonlySet<string> = new Set(
  CONCEPT_REFERENCE.signatures.flatMap((s) => s.sig.split(',')).filter((k) => !k.includes('-')),
);

/**
 * Clés de SPÉCIALISATION d'une référence (`RefASpecialisation`, `src/data/schemas/grammaire/ref.ts`) :
 * membres de `GRAPHIE_REFERENCE` qui QUALIFIENT la référence posée à `id` sans en porter une. Le scan
 * ne les inscrit jamais comme CASE d'une occurrence (`inscrireReference`) : une valeur qui y
 * résout vers l'index par homonymie ne rend pas l'occurrence inatteignable.
 */
export const CLES_DE_SPECIALISATION: ReadonlySet<string> = new Set(['spec', 'choix']);

/**
 * Clés de PROSE : leur valeur est un texte d'affichage, jamais une référence — même quand le texte
 * égale par homonymie l'id ou le libellé d'une entité. Exception unique : `texte` sous un champ de
 * dotation, dont la résolution NARRATIVE est déclarée (#624).
 */
export const CLES_PROSE_SANS_REFERENCE = ['label', 'nom', 'desc', 'titre'] as const;

/**
 * RÉFÉRENCES SCOPÉES — clés dont la valeur désigne une identité d'un espace de noms CLOS, tenu par un
 * document, jamais un document de l'INDEX DES IDS. La valeur donne l'espace visé.
 *
 * `entry` (`defs-scenes/worldmap.ts` : `mapPlaceSchema`, `mapRouteSchema › ambush` ;
 * `defs-scenes/effets.ts` : `transitionSchema`) nomme un point d'arrivée de la scène visée par le
 * `scene` qui l'accompagne — et un point d'arrivée est une CLÉ de `scenes[].entryPoints`
 * (`defs-scenes/scene.ts`), un record : le scan n'indexe que des VALEURS porteuses d'identité, si
 * bien qu'aucun nom de point d'arrivée n'entre jamais à l'index : `entryPoints` est un RECORD dont les
 * identités sont les CLÉS, que le scan par VALEURS ne collecte jamais. Toute résolution de `entry` contre l'index
 * est donc une HOMONYMIE PAR CONSTRUCTION — mesurée le 2026-09-06 : un `entry:
 * "route"` de paquet classé référence vers `terrains.json` à l'entrée du dataset des sols (#1690), le seul
 * remède eût été de renommer un point d'arrivée d'auteur pour contenter la MESURE.
 *
 * `suite` (`grammaire/route.ts` : `routeBilletSchema`) nomme les routes suivantes couvertes par un
 * billet, des `id` de `worldMap.routes[]` du MÊME projet ; `worldMapSchema` en garde la résolution
 * (`parcoursDuBillet`).
 *
 * Les RÉFÉRENCES NARRATIVES (`REFERENCES_NARRATIVES`, `defs-scenes/registres-narratifs.ts`, table
 * source) nomment une entrée d'un registre du `narratif` du MÊME projet ; `projetSchema` en garde la
 * résolution (`refsNarrativesPendantes`, `raffineNarratif`, FK `presetId`).
 *
 * `stade` (`grammaire/campagne.ts` : `revealClueSchema`) nomme un stade de l'indice que désigne le
 * `indiceId` qui l'accompagne ; `projetSchema` en garde la résolution.
 *
 * `tire` (`grammaire/valeurs/formules.ts`) nomme une valeur liée de la MÊME formule ou fiche, définie par son tirage `de` ;
 * la grammaire des formules en garde la résolution.
 */
export const CLES_REFERENCE_SCOPEE: Readonly<Record<string, string>> = {
  entry: 'entryPoints',
  suite: 'worldMap.routes',
  stade: 'narratif.indices[].stades',
  tire: 'formule',
  ...Object.fromEntries(Object.entries(REFERENCES_NARRATIVES).map(([cle, registre]) => [cle, `narratif.${registre}`])),
};

/** La clé est-elle une RÉFÉRENCE SCOPÉE ? Aucune passe du scan ne lui ouvre de référence (résolution,
 *  site, orpheline) : sa résolution appartient à la porte du document qui tient l'espace. */
export const estCleScopee = (k: string): boolean => Object.prototype.hasOwnProperty.call(CLES_REFERENCE_SCOPEE, k);

/** Clés d'IDENTITÉ d'un document (la cible `id`, ses graphies divergentes). */
export const CLES_IDENTITE = ['id', 'key', 'nom'] as const;

/** Clé dont le NOM annonce une référence : elle DOIT résoudre, sinon c'est une FK morte (L1a). */
export const RX_CLE_REFERENCE = /(Id|Ids|Ref)$/;

/**
 * Clés dont le NOM est réservé à un concept (DESIGN v2 S2 « homonymes ») : si la même clé porte
 * ≥ 2 classes de type dans la donnée, c'est un homonyme nominatif — il entre à l'inventaire.
 */
export const CLES_RESERVEES = ['skill', 'char', 'talent', 'price', 'cost', 'count', 'source'] as const;

export type RoleEnveloppe = {
  cible: string | null;
  divergentes: readonly string[];
  typeAttendu?: string;
  /** L'absence de la cible sur une ENTRÉE DE RACINE est elle-même une divergence. */
  requise?: boolean;
  /** Requise sur les seules familles de document citées (`entité`, `table`). */
  requiseSurFamilles?: readonly string[];
  /**
   * Régime déclaré PAR TYPE de document : la mesure ne compte l'absence du rôle que sur les types pour
   * lesquels ce prédicat est vrai. Le prédicat EST celui de la fabrique (`exigeSource`,
   * `src/data/schemas/grammaire/sans-livre.ts`), jamais une liste recopiée.
   */
  requiseSelon?: (type: string) => boolean;
  /**
   * Clé qui SATISFAIT le rôle à la place de la cible : le rôle est alors une ALTERNATIVE, et
   * l'absence de la cible n'est une divergence que si cette clé manque aussi. Cale le lexique sur
   * la grammaire (refine de PROVENANCE de `document`, `src/data/schemas/grammaire/document.ts` :
   * `source` OU `maison`).
   */
  alternative?: string;
  /**
   * La cible se porte sur TOUTES les entrées du groupe, PORTÉE EMBARQUÉE COMPRISE : un groupe qui
   * ne la porte que sur une partie des siennes est une divergence (motif `cible partielle`, détail
   * `portées/entrées`). C'est ce qui rend un rôle mesurable HORS des entrées de racine — `requise`
   * ne regarde que l'absence TOTALE sur une entrée de racine, et un document EMBARQUÉ n'est sommé
   * de rien.
   */
  entiere?: boolean;
};

/**
 * Rôles d'ENVELOPPE d'un document (§2 du doc) : pour chaque rôle, la clé CIBLE (`null` = le rôle
 * n'a pas de forme cible : toute clé qui le porte est une divergence), les clés DIVERGENTES qui le
 * portent sous un autre nom, la classe de type ATTENDUE de la cible, et si l'absence de la cible
 * est elle-même une divergence.
 *
 * Les ABSENCES ne se comptent que sur les ENTRÉES DE RACINE : un document EMBARQUÉ (étape de Flow,
 * rangée de table, modificateur de vent) n'est jamais sommé de porter un `id` ni une `source` — on
 * n'y compte que les clés DIVERGENTES.
 */
export const ROLES_ENVELOPPE: Record<string, RoleEnveloppe> = {
  identité: { cible: 'id', divergentes: ['key', 'nom'], typeAttendu: 'string', requise: true },
  libellé: { cible: 'label', divergentes: ['nom'], typeAttendu: 'string', requiseSurFamilles: ['entité', 'table'] },
  // `titre` est un SECOND champ d'affichage, qui COEXISTE avec le libellé (#1467 L1b V-P7) — d'où son
  // rôle propre. Mesuré : `creatures.json` (490 entrées) et `gods.json` (40) portent `label` ET
  // `titre`, et les deux sont RENDUS — `titre` est le sous-titre de la fiche du Codex (`registry.ts`,
  // specs `gods` et `creatures` : `sub: c.titre`), `label` en est le nom. Les confondre en un seul rôle
  // détruirait un des deux affichages à la migration.
  // Pas de `typeAttendu` : `titre` admet `null` — 437 des 490 entrées de `creatures.json` le portent
  // ainsi (`z.string().nullable()`), l'absence de sous-titre étant un ÉTAT MODÉLISÉ du dataset. Le
  // devenir de ces 437 nuls et des 53 valeurs réelles se tranche en #1541, pas dans le détecteur.
  'sous-titre': { cible: 'titre', divergentes: [] },
  // `effet` et `hint` ne sont pas des divergentes (#1467 L1b V-P2) : le détecteur classe par TYPE,
  // pas par NOM de clé, et ces deux-là ne portent pas de prose.
  //   `jauges.json › facteurs[].effet` = effet de dés signé `{sign, dice}` (`effetSigneSchema`, `src/data/schemas/grammaire/valeurs/des.ts`) ;
  //   `hint` = qualificatif d'affichage d'un marqueur de cargaison
  //     (`CLES_DE_MARQUEUR` de `src/data/schemas/defs/commerce/cargoes.ts`) et aide de saisie d'une règle
  //     optionnelle (`src/data/schemas/defs/regles/reglesOptionnelles.ts`).
  // Les `effet` qui ÉTAIENT des issues ou une clé de registre ont, eux, été migrés (`issue`,
  // `potEffectId`, `ops`) plutôt que retirés de la mesure.
  prose: { cible: 'desc', divergentes: ['texte', 'description'] },
  // Le SECOND porteur de la prose (#1389) : l'entrée ADRESSE le passage du livre au lieu de le
  // recopier. Rôle PROPRE et non une divergence de `prose` : les deux clés sont exclusives par
  // construction (verrou V1, `src/data/schemas/grammaire/prose.ts`) et ne portent pas la même chose
  // — l'une le TEXTE, l'autre son ADRESSE. Aucune donnée ne la porte au commit qui la déclare : la
  // ligne naît pour que la première entrée adressée soit MESURÉE, pas découverte.
  'adresse de prose': { cible: 'descRef', divergentes: [], typeAttendu: 'object' },
  // Un document S'ANNONCE : `type` est posé par la fabrique sur tout document (`CLES_ENVELOPPE`,
  // `src/data/schemas/grammaire/document.ts`), et les documents EMBARQUÉS qui le portent le
  // portent sur TOUTES leurs entrées (`sceneSchema` de `defs-scenes/scene.ts` l'exige des 28 scènes,
  // `customStatblockSchema` de `defs-scenes/communs.ts` du statbloc) — d'où `entiere`, qui met les
  // portées embarquées au dénominateur.
  'type de document': { cible: 'type', divergentes: [], typeAttendu: 'string', requise: true, entiere: true },
  source: { cible: 'source', divergentes: [], typeAttendu: 'object', requise: true, alternative: 'maison', requiseSelon: exigeSource },
  maison: { cible: 'maison', divergentes: [], typeAttendu: 'string' },
  'méta libre': { cible: null, divergentes: ['_source', '_comment', '_doc', '__genere', '__lecture', '__livres'] },
};

/** Toutes les clés recensées d'un rôle, cible comprise (l'ordre du doc : cible d'abord). */
export const clesDuRole = (role: RoleEnveloppe): string[] => [...(role.cible ? [role.cible] : []), ...role.divergentes];

/**
 * Vocabulaire propre des concepts de la strate VALEUR : toutes les clés que leurs signatures et
 * noyaux nomment. Le filtre est sur la STRATE, jamais sur `!resolvables && !listeIdsNus` : cette
 * dérivation-là est celle des concepts CLASSABLES (`CONCEPTS_CLASSABLES`, `structures-scan.mts`), et
 * les deux ont divergé quand la strate `Document` s'est peuplée (#1633). Ce qui les sépare est
 * mesuré : `tellsDeDocument` (`structures-scan.mts`) compte les clés de CHARGE UTILE hors de ce
 * vocabulaire — y verser les noyaux d'ENVELOPPE (`affaires`, `objets`, `titre`, `kind`…) change le
 * TELL de 44 objets (mesuré 2026-09-01 sur les deux racines : les PIONS de scène
 * `{id, kind, label, pos, ref}`, dont `kind` cesserait de compter comme charge utile). Une clé de
 * noyau d'enveloppe que nomme AUSSI une valeur (`kind`, discriminant de `forme-d-etat`) en est donc
 * retirée.
 * Garde : `src/data/structures-contrat.test.ts`, sonde C.
 */
const NOYAUX_D_ENVELOPPE: ReadonlySet<string> = new Set(CONCEPTS.filter((c) => c.strate === 'Document').flatMap((c) => c.noyau ?? []));
export const CLES_DE_VALEUR: ReadonlySet<string> = new Set(
  CONCEPTS.filter((c) => c.strate === 'Valeur')
    .flatMap((c) => [...c.signatures.flatMap((s) => s.sig.split(',')), ...(c.noyau ?? [])])
    .filter((k) => !NOYAUX_D_ENVELOPPE.has(k)),
);
