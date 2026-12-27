import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EXCUSE_GUARD_ACTIVE,
  PERIMETRE_DES_GARDES,
  corpusDesGardes,
  estFichierScanne,
  tombstonesIn,
  scanTombstones,
  untaggedExcuseMatch,
  scanExcuses,
  legacyVocabIn,
  scanLegacyVocab,
  scanJsdocOrphelines,
  scanRenvoisDeLigne,
  scanRawClaims,
  scanDecisionClaims,
  extractComments,
  commentairesDe,
  matchLine,
  excerptAt,
  loadDecisionsBaseline,
  partitionBaseline,
  formatBaselineReport,
  DECISIONS_BASELINE_PATH,
  type BaselineEntry,
} from '../scripts/guards/lib/commentPoison.mjs';
import { EXTENSIONS_DE_SCRIPT } from '../scripts/guards/lib/dialecte.mjs';
import { estSuiteVitest } from '../scripts/guards/lib/fichierVitest.mjs';
import { detenteur } from './lib/detenteur.testkit';

/**
 * EN-TÊTE STRUCTURÉ de la garde (#1475).
 */
const GARDE = {
  question:
    'A — quel COMMENTAIRE du dépôt porte du poison (AGENTS.md règle 6, credo règle 1) : excuse sans tag, ' +
    'pierre tombale, revendication d’autorité, affirmation RAW non ancrée, vocabulaire de l’ANCIEN ÉTAT, JSDoc orpheline, ' +
    'renvoi de ligne vers du code ? ' +
    'B — excuse, tombale, ancien état, JSDoc orpheline et renvoi de ligne se jugent sur le corpus ENTIER, sans stock, à ' +
    'tolérance ZÉRO. La revendication d’autorité n’est REFUSÉE que dans les tests de `src/**`, hors de la liste nominative ' +
    '`TEST_DECISION_SITES` ; l’affirmation RAW non ancrée n’est refusée NULLE PART. Ces deux familles sont un canal ALERTE : ' +
    'le pre-commit et le hook au stylo les impriment, rangées en NOUVEAU / BASELINE par la baseline nominative ' +
    '`scripts/guards/lib/decisions-baseline.json` (fichier + ancre), dont la suite refuse les seules entrées périmées. ' +
    'C — un site trouvé se corrige dans le geste qui le porte (le renvoi de ligne passe au SYMBOLE, la JSDoc ' +
    'orpheline rejoint son symbole ou meurt) ; seul le tag `[entériné AAAA-MM-JJ]` de l’utilisateur soustrait un commentaire.',
  primitive:
    '`extractComments` + `scanTombstones`/`scanExcuses`/`scanLegacyVocab`/`scanJsdocOrphelines`/`scanRenvoisDeLigne`/' +
    '`scanDecisionClaims`/`scanRawClaims` + `partitionBaseline` ' +
    '(`scripts/guards/lib/commentPoison.mjs`), sur `corpusDesGardes()`, le corpus de `readCorpus` ' +
    '(`scripts/guards/lib/sourceCorpus.mjs`, #1462) sur `PERIMETRE_DES_GARDES`.',
  perimetre:
    '`PERIMETRE_DES_GARDES` (`scripts/guards/lib/commentPoison.mjs`). Familles excuse, tombale, (e), JSDoc orpheline ' +
    'et renvoi de ligne : TESTS ' +
    'INCLUS (le poison écrit dans un test est du poison). ' +
    'Cliquet des revendications d’autorité : les tests de `src/**`. Baseline du canal ALERTE : les fichiers qu’elle nomme.',
  angleMort: [
    'Les commentaires HTML (`<!-- … -->`), les `.css` et les `.md` ne sont pas scannés (#593).',
    'Un renvoi au SYMBOLE dont le symbole est renommé n’est vu par rien : ni le typecheck ni `docs:check` ne lisent ' +
      'les commentaires (#2962).',
    'La JSDoc orpheline ne se juge qu’entre deux blocs de documentation : un bloc suivi d’un commentaire de ligne, ' +
      'puis du code, reste rattaché au code (#5177). Deux blocs en sont écartés par leur FORME : le bloc de DÉCLARATION ' +
      '(premier tag `@typedef`, `@callback` ou `@import`, et aucun tag hors de ce qu’il déclare), qui déclare son ' +
      'symbole ; le bloc du contrat du pont, dont une ligne porte `@contrat <Titre>` (`titreDuContrat`, la lecture même de ' +
      '`scripts/docs/build-contrat-du-pont.mjs`). Un bloc ordinaire déguisé par l’une de ces formes passerait la garde.',
    'La pierre tombale qui raconte l’origine du corps n’est lue qu’avec un adverbe de fidélité, le corps de code pour ' +
      'sujet ou un FICHIER de script pour origine : le participe de reprise nu devant un artefact (« recopié de », ' +
      '« déplacés de ») reste HORS famille — mesuré le 2026-12-06 sur `src/**`+`scripts/**`+`projets/**`, ses sites ' +
      'nomment une copie de DONNÉE à l’exécution ou un déplacement de géométrie ; « copié tel quel » sans origine ni corps ' +
      'pour sujet, idem (5 sites, tous une copie à l’exécution ou de fixture).',
    'Un énoncé de règle qui n’emploie AUCUN mot des familles passe : la garde mesure un vocabulaire, pas une intention.',
    'Une occurrence en CHAÎNE est invisible par construction (`extractComments` ne lit que les commentaires) — dont les DONNÉES d’une garde.',
    'Le lexeur d’`extractComments` perd les commentaires qui suivent un gabarit IMBRIQUÉ (`` `…${`…`}…` ``) : mesuré le ' +
      '2026-12-06 contre oxc-parser, 538 commentaires perdus dans 81 fichiers, qu’aucune famille ne lit (#6274).',
    'Le cliquet des revendications d’autorité ne couvre que les tests de `src/**` : un test de `scripts/**` y échappe — ' +
      '12 sites mesurés le 2026-08-23 dans `scripts/**` (dont `structures-lexique.mts`, `registryIdBranch.mjs`, les ateliers `*.dessin.mts`) ne sont vus par AUCUN canal.',
    'Motifs NON couverts par la famille (e), mesurés le 2026-08-23 : « obsolescence », « hérité », « transitoire », ' +
      '« provisoire », « compatibilité ascendante » — aucun n’est détecté.',
    'Les motifs « fin du/de la <nom> » et « était <participe> » restent HORS des familles : mesurés le 2026-08-23 à ' +
      '71 et 2 commentaires, pour respectivement 1/10 et 0/2 vraies tombales dans l’échantillon — leur entrée coûterait plus de faux positifs que de sites.',
    'La cessation devant un artefact BACK-TICKÉ (« plus de `poisonResistValue` ici ») reste HORS de la famille ' +
      'tombale : mesurée le 2026-09-05 à 48 commentaires de `src/**`+`scripts/**`, en majorité des prédicats VIVANTS ' +
      '(« une entrée portant déjà `id` et plus de `key` », « le nœud scellé n’expose plus de `.shape` ») — seule la ' +
      'NATURE révolue (« n’est plus du code ») y entre, à 1 site mesuré.',
    'Le SITE quitté n’est mesuré que devant l’adverbe de PROXIMITÉ : l’adverbe de DISTANCE reste HORS de la ' +
      'famille tombale — 5 sites mesurés le 2026-09-05 (`remplacerLeHeros` de `src/noyau/partyFlow.ts`, l’applier ' +
      '`triggeredBatchTest` de `src/noyau/combat/triggeredTest.ts`, le test d’`approvisionnerLaPiece` sur une pièce ' +
      'CHARGÉE de `src/noyau/poste-ammo.hors-store.test.ts` et deux sites du rendu), ' +
      'tous une absence À L’EXÉCUTION, aucun une tombale.',
    'Le DÉPART au passé composé n’est mesuré que collé à un artefact BACK-TICKÉ : sans lui, la forme reste HORS de la ' +
      'famille tombale — 13 commentaires mesurés le 2026-09-22 dans `src/**`+`scripts/**` après purge, dont aucun ne ' +
      'raconte l’histoire du code : 11 un départ À L’EXÉCUTION (un combattant hors de la rencontre, une arme hors de ' +
      'l’inventaire, un corps hors du canevas), 2 un moment de GARDE (`scripts/docs/build-registre-jets.mjs`, ' +
      '`scripts/guards/lib/stocksNominatifs.mjs`). L’angle mort est RÉEL : le même relevé (#1343) a réécrit À LA MAIN ' +
      '9 tombales de cette forme SANS artefact back-tické (`GameStage3D.test.tsx`, `spritePicker.ts`, ' +
      '`keybindings.test.ts`, `marques-parite.test.tsx`, `combatFlow-los.test.ts`, `progression-schemas.test.ts`, ' +
      '`cascade-consequence-guard.test.ts` ×2, `editeur-monde-volumique.test.tsx`) — la suivante de cette forme ' +
      '(« la couche monde a quitté le SVG ») passe la garde. Le démonstratif en complément (« ce compte ») ' +
      'reste hors famille pour la même raison : il ne distingue pas le code du jeu. Le verbe de victoire (« l’a ' +
      'emporté ») : 4 sites, tous du vocabulaire de JEU.',
  ],
  baseline: {
    fichier: 'scripts/guards/lib/decisions-baseline.json',
    decroissant: false,
    raison:
      'Excuse, tombale, ancien état, JSDoc orpheline et renvoi de ligne n’ont AUCUN stock : tolérance ZÉRO sur le corpus ' +
      'entier. Les deux listes nominatives du dépôt servent le canal ALERTE et le cliquet des tests : ' +
      '`decisions-baseline.json` (familles affirmation RAW et revendication d’autorité) range les signaux déjà tranchés ' +
      'pour que le NOUVEAU saute aux yeux, et `TEST_DECISION_SITES` admet les revendications d’autorité validées dans les ' +
      'tests. Aucune n’est DÉCROISSANTE : rien ne refuse une entrée neuve, la suite ne refuse qu’une entrée PÉRIMÉE ' +
      '(sans site propre). Les sites de #1486 portés par du CODE (identifiants, chaînes) sont invisibles à ' +
      '`extractComments` par construction : ils meurent avec leurs lots, au ticket, jamais par cette garde.',
  },
  ticket: '#2962 #5177 #2874 #1486',
} as const;

const ROOT = fileURLToPath(new URL('..', import.meta.url)); // racine du projet (src/ → ..)
// #828 : les gardes sont soumises à la règle qu'elles font respecter — la mécanique de détection est
// scannée par elle-même. Un détecteur qui doit citer un motif le plante en LITTÉRAL DE CHAÎNE ici
// (jamais lu par `extractComments`), il ne l'écrit pas dans sa prose.
const CORPUS = corpusDesGardes();
/** Fichiers de test de `src/**` : périmètre du cliquet famille 4. */
const TESTS_SRC = detenteur(() => CORPUS.filter((f) => estSuiteVitest(f.rel) && f.rel.startsWith('src/')));

describe('garde-fou commentaires — en-tête structuré (#1475)', () => {
  it('la garde se déclare : question A→B→C, primitive, périmètre, angles morts, baseline nominative, ticket', () => {
    expect(GARDE.question).toMatch(/A —.*B —.*C —/s);
    expect(GARDE.primitive).toContain('sourceCorpus.mjs');
    expect(GARDE.perimetre, 'le périmètre doit NOMMER sa déclaration.').toContain('PERIMETRE_DES_GARDES');
    expect(GARDE.angleMort.length).toBeGreaterThanOrEqual(4);
    expect(GARDE.baseline).toMatchObject({ fichier: 'scripts/guards/lib/decisions-baseline.json', decroissant: false });
    expect(DECISIONS_BASELINE_PATH.replace(/\\/g, '/')).toContain(GARDE.baseline.fichier);
    expect(GARDE.ticket).toContain('#2962');
  });

  it('le corpus couvre chaque racine et accepte les dialectes du périmètre', () => {
    const exts = new Set(CORPUS.map((f) => f.rel.slice(f.rel.lastIndexOf('.'))));
    expect(PERIMETRE_DES_GARDES.extensions).toEqual(expect.arrayContaining([...exts]));
    const source = 'const temoin = "// chaîne";\n// commentaire';
    for (const ext of EXTENSIONS_DE_SCRIPT) {
      const rel = `src/temoin${ext}`;
      expect(estFichierScanne(rel), rel).toBe(true);
      expect(commentairesDe(rel, source).map((c) => c.line), rel).toEqual([2]);
    }
    for (const racine of PERIMETRE_DES_GARDES.racines) expect(CORPUS.some((f) => f.rel.startsWith(`${racine}/`)), racine).toBe(true);
    expect(TESTS_SRC().length).toBeGreaterThan(0);
    expect(CORPUS.filter((f) => !estFichierScanne(f.rel)).map((f) => f.rel)).toEqual([]);
    expect(estFichierScanne('src/temoin.d.ts')).toBe(false);
  });

  it('un script GDScript de l’hôte Godot est lu par son dialecte : ses commentaires `#` portent le poison, ses chaînes non', () => {
    expect(estFichierScanne('hotes/godot/projet/scripts/combat.gd')).toBe(true);
    const source = '## La fenêtre.\n## Fonction déplacée vers noyau/foo.ts\nvar t := "Fonction déplacée vers noyau/foo.ts"';
    expect(scanTombstones('hotes/godot/projet/scripts/temoin.gd', source).map((x) => x.line)).toEqual([2]);
    expect(scanExcuses('hotes/godot/projet/scripts/temoin.gd', `# Affichage en attendant ${'la '}primitive partagée.`)).toHaveLength(1);
    expect(commentairesDe('hotes/godot/projet/scripts/temoin.gd', source).map((c) => c.line)).toEqual([1]);
  });
});

// ---------------------------------------------------------------------------------------------
// Famille 1 — PIERRE TOMBALE (AGENTS.md règle 6). Tolérance ZÉRO, pas d'exception.
// Familles de regex + `tombstonesIn` : `scripts/guards/lib/commentPoison.mjs` (mécanique partagée).
// ---------------------------------------------------------------------------------------------

describe('balayage — un `/` de CODE ne fait jamais disparaître le commentaire qui suit', () => {
  // Le balayage doit distinguer le littéral de REGEX (dont les guillemets ne sont pas des chaînes)
  // de la division et de la fermeture JSX. Rater la distinction rend MUET tout ce qui suit dans le
  // fichier.
  const TEMOIN = 'TEMOIN' + '_DE_QUEUE';
  const vu = (code: string) => extractComments(code).some((c) => c.text.includes(TEMOIN));

  it('DIVISION et post-incrément : le commentaire de queue reste vu', () => {
    expect(vu('const q = a / b; // ' + TEMOIN)).toBe(true);
    expect(vu('const v = (a + b) / 2; // ' + TEMOIN)).toBe(true);
    expect(vu('const q = a++ / 2; // ' + TEMOIN)).toBe(true);
    expect(vu('const q = a-- / 2; // ' + TEMOIN)).toBe(true);
  });

  it('JSX auto-fermant : `/>` n’ouvre pas de regex, même précédé d’une accolade fermante', () => {
    expect(vu('const el = <F attr={x} />; // ' + TEMOIN)).toBe(true);
    expect(vu('const el = <F />; // ' + TEMOIN)).toBe(true);
  });

  it('REGEX : ses guillemets ne sont pas des chaînes, et la suite du fichier reste lisible', () => {
    expect(vu('const re = /("[^"]*")/; // ' + TEMOIN)).toBe(true);
    expect(vu('return /x/.test(s); // ' + TEMOIN)).toBe(true);
    expect(vu('const x = c ? /a/ : /b/; // ' + TEMOIN)).toBe(true);
    expect(vu('const re = /[/]/; // ' + TEMOIN)).toBe(true);
  });

  it('CHAÎNE et gabarit : un `/` entre guillemets n’ouvre rien', () => {
    expect(vu('const s = "a/b"; // ' + TEMOIN)).toBe(true);
    expect(vu('const t = `a/${b}/c`; // ' + TEMOIN)).toBe(true);
  });

  it('un `//` de fin de ligne de CODE ouvre son propre bloc : le commentaire ne couvre jamais de code (#2940)', () => {
    const source = '// un\n// deux\nconst x = 1; // trois\n// quatre\n';
    expect(extractComments(source).map(({ text, line }) => ({ text, line }))).toEqual([
      { text: '// un\n   deux', line: 1 },
      { text: '// trois\n   quatre', line: 3 },
    ]);
  });
});

describe('garde-fou commentaires — pierres tombales (#136, AGENTS.md règle 6)', () => {
  it('cas planté : un rappel d\'ancien emplacement est détecté (preuve TDD)', () => {
    const planted = "// Cette logique vit ici anciennement dans un autre module.";
    expect(tombstonesIn(planted)).toContain('anciennement');
  });

  it('cas planté : "déplacé(e) vers/dans" est détecté même au féminin/pluriel (preuve TDD)', () => {
    expect(tombstonesIn('// Fonction déplacée vers noyau/foo.ts').length).toBeGreaterThan(0);
    expect(tombstonesIn('// Fonctions déplacées dans noyau/foo.ts').length).toBeGreaterThan(0);
  });

  it('faux positif écarté : "déplacé dans la boîte" (a11y, pas du code — affinage #136)', () => {
    expect(tombstonesIn('// focus déplacé dans la boîte à l\'ouverture.')).toEqual([]);
  });

  it('cas planté : "l\'ancien X a été supprimé" est détecté (preuve TDD affinage #136)', () => {
    expect(tombstonesIn("// L'ancien registre `FOO_BY_LABEL` a été supprimé.").length).toBeGreaterThan(0);
    expect(tombstonesIn('// Le marqueur `(2M)` a été supprimé.').length).toBeGreaterThan(0);
  });

  it('faux positif écarté : "une PA/ration a été retirée" (vocabulaire de jeu — affinage #136)', () => {
    expect(tombstonesIn('// RETOURNE true si une PA a été retirée.')).toEqual([]);
    expect(tombstonesIn("// Une ration a été retirée de l'inventaire.")).toEqual([]);
  });

  it('cas planté : "comme avant :" et "avant : «X»" sont détectés (preuve TDD affinage #136)', () => {
    expect(tombstonesIn('// ignorées (comme avant : un libellé non catalogué n\'était pas trouvé).').length).toBeGreaterThan(0);
    expect(tombstonesIn('// doit ouvrir la modale (avant : « hors de portée »)').length).toBeGreaterThan(0);
  });

  it('faux positif écarté : "avant" de façade/rendu/entraînement (affinage #136)', () => {
    expect(tombstonesIn("// Cadre d'avant : ARC VU DE CHANT.")).toEqual([]);
    expect(tombstonesIn("// vue de dos (plan avant : couvre le dos, plis)")).toEqual([]);
    expect(tombstonesIn("// qui pointe vers l'avant : sinon de profil la jambe est un poteau nu.")).toEqual([]);
    expect(tombstonesIn('// Espèces mises en avant : celles du Livre de base.')).toEqual([]);
    expect(tombstonesIn('// avant : Esquive pénalisée')).toEqual([]);
    expect(tombstonesIn("// avant : pas d'arme à 2 mains")).toEqual([]);
  });

  it('cas planté : le RANG de version du code raconte l’histoire du site, quelle que soit la graphie (#2199)', () => {
    const rang = 'rang de version du code (histoire du site)';
    expect(tombstonesIn('// Écran POSSESSIONS — PREMIÈRE version, composition PURE de primitives.')).toContain(rang);
    expect(tombstonesIn('// la 1re version en Q non monotones s’auto-croisait')).toContain(rang);
    expect(tombstonesIn('// corrige un faux positif de la 1ère version qui testait seulement le préfixe')).toContain(rang);
    expect(tombstonesIn('// Première mouture, à reprendre.')).toContain(rang);
  });

  it('faux positif écarté : la version d’un artefact TIERS, introduite par de/du/des/d’ (#2199)', () => {
    expect(tombstonesIn('// La première version de git dont `merge-tree --write-tree` lit `--stdin`.')).toEqual([]);
    expect(tombstonesIn('// la première version d’Electron qui expose cette API')).toEqual([]);
  });

  it('cas planté : `ex-` nomme un artefact révolu QUELLE QUE SOIT la casse (#828)', () => {
    expect(tombstonesIn("// Mêmes teintes que l'ex-houseWallIso.")).toContain('ex-Nom');
    expect(tombstonesIn("// Reprend la logique de l'ex-mode manœuvre.")).toContain('ex-Nom');
    expect(tombstonesIn('// Promu ici (ex-dupliqué à l’identique dans `qualities.ts`).')).toContain('ex-Nom');
    expect(tombstonesIn("// Ombrée comme l'ex-riser (×0.82).")).toContain('ex-Nom');
    expect(tombstonesIn('// Reprend les champs de l’ex-table PROPS.')).toContain('ex-Nom');
  });

  it('faux positifs écartés : « ex aequo » (locution latine) et tout `ex` NON préfixé (#828)', () => {
    expect(tombstonesIn("// l'ex-aequo de frontière de secteur arrondit au cran horaire suivant.")).toEqual([]);
    expect(tombstonesIn('// Navigation codex-liée : chips vers la fiche.')).toEqual([]);
    expect(tombstonesIn('// index-based : la position dans le tableau fait foi.')).toEqual([]);
  });

  it('cas planté : « l’ancien chemin » désigne du code que le lecteur ne peut plus ouvrir (#828)', () => {
    expect(tombstonesIn("// parité RNG avec l'ancien chemin inline.")).toContain("l'ancien chemin (code disparu)");
    expect(tombstonesIn('// EXACTEMENT le calcul de l’ancien chemin inline.')).toContain("l'ancien chemin (code disparu)");
  });

  it('faux positif écarté : un ancien FORMAT existe encore sur disque (migration — #828)', () => {
    expect(tombstonesIn("// v3 → v4 : les sauvegardes à l'ancien format sont converties au chargement.")).toEqual([]);
    expect(tombstonesIn("// Assainit un document authoré à l'ancien schéma (entrées `null`).")).toEqual([]);
  });

  it('cas planté : « remplace l’ancien X » ne dit que ce qui n’existe plus (#828)', () => {
    expect(tombstonesIn("// Remplace l'ancien marqueur d'affichage `(2M)` re-parsé par regex.")).toContain(
      "remplace l'ancien X",
    );
    expect(tombstonesIn('// Événements STRUCTURÉS — remplacent l’ancien journal en chaînes.')).toContain(
      "remplace l'ancien X",
    );
  });

  it('cas planté : un artefact révolu NOMMÉ entre parenthèses est une tombale (#948)', () => {
    const L = 'ancien X (parenthésé — artefact disparu)';
    expect(tombstonesIn('// rien à forcer sans jet (ancien `force.guard : !!p.result`)')).toContain(L);
    expect(tombstonesIn('// `moveScale` (ancien movementHalved), `maxWeaponHands` (ancien noTwoHanded)')).toContain(L);
    expect(tombstonesIn('// 2 cases (ancien TILES_PER_LEVEL)')).toContain(L);
    expect(tombstonesIn('// repli si l’événement ne la porte pas (anciens chemins).')).toContain(L);
    expect(tombstonesIn('// 0 = aplat plasticky (ancienne rampe).')).toContain(L);
    expect(tombstonesIn('// Rendu par le registre (anciennement un emoji brut).')).toContain(L);
  });

  it('faux positifs écartés : le qualificatif HORS parenthèse porte souvent une donnée vivante (#948)', () => {
    expect(tombstonesIn("// v3 → v4 : les sauvegardes à l'ancien format sont converties au chargement.")).toEqual([]);
    expect(tombstonesIn('// Le propriétaire précédent du bien reste inscrit au registre de la ville.')).toEqual([]);
    expect(tombstonesIn('// Rachat par l’ancien maître d’armes de la compagnie (PNJ).')).toEqual([]);
  });

  it('cas planté : un identifiant de code qualifié de révolu et CLÔTURANT la ligne est une tombale (#1686)', () => {
    const L = 'ancien <identifiant> en fin de ligne (artefact disparu)';
    expect(tombstonesIn('// ancien stone-dark')).toContain(L);
    expect(tombstonesIn('const x = 1; // ancien earth-foot-dark')).toContain(L);
    expect(tombstonesIn('// teinte de pied — ancien `sol-inconnu`')).toContain(L);
    expect(tombstonesIn('/* ancien wallOnSight */')).toContain(L);
    expect(tombstonesIn('// ancienne houseWallIso')).toContain(L);
    expect(tombstonesIn('// anciens riser_foot')).toContain(L);
    expect(tombstonesIn('// ancien floorsSvg.ts')).toContain(L);
  });

  it('faux positifs écartés : la ligne CONTINUE après le mot, ou la cible n’est pas du code (#1686)', () => {
    expect(tombstonesIn("// v3 → v4 : les sauvegardes à l'ancien format sont converties au chargement.")).toEqual([]);
    expect(tombstonesIn("// Assainit un document authoré à l'ancien schéma (entrées `null`).")).toEqual([]);
    expect(tombstonesIn('// Le propriétaire précédent du bien reste inscrit au registre de la ville.')).toEqual([]);
    expect(tombstonesIn('// Rachat par l’ancien maître d’armes')).toEqual([]);
    expect(tombstonesIn('// une commande passée à l’ancien comptoir')).toEqual([]);
  });

  it('cas planté : la négation TEMPORELLE devant un artefact de code est une tombale (#136, 2026-07-30)', () => {
    const L = 'négation temporelle + artefact de code (état révolu)';
    expect(tombstonesIn("// La Résistance à l'Empoisonné n'a PLUS d'entrée propre : l'étape est générique.")).toContain(L);
    expect(tombstonesIn('// Le déplacement et l’attaque n’ont plus de mode : ils sont implicites au clic.')).toContain(L);
    expect(tombstonesIn('// La Corruption N’A PLUS d’ancre : c’est une jauge de la bande Constitution.')).toContain(L);
    expect(tombstonesIn("// Et l'entrée absente n'a plus de repli deviné — elle est bruyante.")).toContain(L);
    // La coupure de ligne ne met pas la tombale hors de portée (bloc `*` comme suite de `//`).
    expect(tombstonesIn("/** l'issue de modale n'a plus de\n *  repli FALLBACK. */")).toContain(L);
    expect(tombstonesIn("// l'attaque n'ont PLUS de\n // mode : implicite au clic.")).toContain(L);
  });

  it('faux positifs écartés : la simple absence AU PRÉSENT, et les ressources de JEU épuisées (2026-07-30)', () => {
    expect(tombstonesIn("// une qualité qui n'a pas d'entrée dans le registre est ignorée.")).toEqual([]);
    expect(tombstonesIn("// si le héros n'a plus de créneau, la journée se clôt.")).toEqual([]);
    expect(tombstonesIn("// le poste n'a plus d'objet à livrer → un pas d'AFFICHAGE.")).toEqual([]);
    expect(tombstonesIn("// le navire n'a plus d'équipage en état de le défendre.")).toEqual([]);
    expect(tombstonesIn("// la cascade n'a plus de continuation → la journée suivante ne se ré-arme jamais.")).toEqual([]);
    expect(tombstonesIn("// n'a plus de modèle applicable : on retombe sur le gabarit générique.")).toEqual([]);
  });

  it('cas planté : l’ORIGINE révolue d’un module est une tombale (#1385)', () => {
    const L = 'extrait/migré de X (origine révolue du module)';
    expect(tombstonesIn(" * Extrait d'IsoStage tel quel (rendu inchangé).")).toContain(L);
    expect(tombstonesIn('// FX de combat (extraits de GameStage3D) : flottants typés.')).toContain(L);
    expect(tombstonesIn(' * Marche visuelle (extraite de useWalkAnim.ts) : le token glisse.')).toContain(L);
    expect(tombstonesIn(' * extrait de `IsoStage` pour le garder navigable')).toContain(L);
    // #1898 : la MIGRATION d'un module est la même origine révolue, et son chemin peut porter un dossier.
    expect(tombstonesIn('  // Caractéristiques (LDB) — migré de engine/types.ts (CHAR_LABELS).')).toContain(L);
    expect(tombstonesIn(' * libellés migrés de `combatFlow.ts` vers le catalogue')).toContain(L);
    expect(tombstonesIn('// Migrée de RollShell pour être partagée')).toContain(L);
    // Toutes les prépositions d'origine, et les cibles propres à la migration : dossier, glob, constante.
    expect(tombstonesIn(' * FX (extraits du `IsoStage.tsx` d’origine)')).toContain(L);
    expect(tombstonesIn('  /** Drapeaux de CAPACITÉ — migrés des `defs/` mécaniques, lus par id. */')).toContain(L);
    expect(tombstonesIn('  // ── MÉTADONNÉES (migrées depuis src/data/spellspecs/*.ts — migration #5)')).toContain(L);
    expect(tombstonesIn(' * enjeu de nuit, migré depuis `NIGHT_STAKES` en donnée app-owned')).toContain(L);
    // La migration se dit aussi par sa DESTINATION, et son origine peut porter « l'ancien(ne) ».
    expect(tombstonesIn(' * les métadonnées ont migré dans `SpellData` (spells.json)')).toContain(L);
    expect(tombstonesIn('// La bande résumée a migré vers `FigTile.zoneBadges`')).toContain(L);
    expect(tombstonesIn(" *  `SpellData` (les champs migrés de l'ancienne SpellSpec)")).toContain(L);
  });

  it('faux positifs écartés : l’extrait de SOURCE et le sens courant du mot (#1385)', () => {
    // Une citation RAW nomme un livre, pas un module : ses sigles ne portent aucune minuscule interne.
    expect(tombstonesIn('// extrait du chapitre LDB 13 sur les Talents')).toEqual([]);
    expect(tombstonesIn("// extrait d'ADE II, page 41 — verbatim")).toEqual([]);
    expect(tombstonesIn('// un extrait de texte est affiché dans la fiche')).toEqual([]);
    expect(tombstonesIn("// l'extrait de la prose est tronqué à 80 signes")).toEqual([]);
    expect(tombstonesIn('// extraits de sang et de bile (composants alchimiques)')).toEqual([]);
    // Une migration de DONNÉE nomme un format ou un lot, jamais un module.
    expect(tombstonesIn("// les 6 véhicules migrés (achat) portent prix + dispo")).toEqual([]);
    expect(tombstonesIn('// document migré de la version 3 du format de sauvegarde')).toEqual([]);
    expect(tombstonesIn('// le barème, migré du CODE en donnée, est édité au Codex')).toEqual([]);
    expect(tombstonesIn('// Sites migrés depuis un DÉ vers le jet opposé')).toEqual([]);
    expect(tombstonesIn('// un catalogue en dur est l’exception, il migre en donnée')).toEqual([]);
    expect(tombstonesIn('// les réglages migrés vers le catalogue restent éditables')).toEqual([]);
    // Une EXTRACTION peut être vivante : constante ou dossier back-tické décrivent ce que le code FAIT.
    expect(tombstonesIn('// ids extraits de `CHAR_KEYS` à chaque rendu')).toEqual([]);
    expect(tombstonesIn('// arêtes extraites des `walls/` du niveau chargé')).toEqual([]);
  });

  it('cas planté : le passé nostalgique nomme un état révolu, quel que soit son sujet (2026-07-30)', () => {
    expect(tombstonesIn('// DR maximum, plus le plancher 1 d’antan')).toContain('passé nostalgique (état révolu)');
    expect(tombstonesIn("// mêmes couleurs que la palette d'antan.")).toContain('passé nostalgique (état révolu)');
  });

  it('cas plantés : la NATURE révolue d’un site est une tombale (#1653, 2026-09-05)', () => {
    const L = 'n’est plus du code (nature révolue du site)';
    expect(tombstonesIn("// La Résistance à l'Empoisonné n'est PLUS du code moteur : elle vit en donnée.")).toContain(L);
    expect(tombstonesIn('// Ces deux résolveurs ne sont plus du code : le dispatcher les joue.')).toContain(L);
    expect(tombstonesIn("/** l'entretien n'est plus du\n *  code impératif. */")).toContain(L);
  });

  it('faux positifs écartés : le mot `code` au PRÉSENT et la quantité (2026-09-05)', () => {
    expect(tombstonesIn('// ce module n’est que du code pur : aucune donnée ne s’y cache.')).toEqual([]);
    expect(tombstonesIn('// le pion n’est plus du groupe du joueur après la capture.')).toEqual([]);
    expect(tombstonesIn('// le décodage n’accepte plus du texte libre : un id, ou rien.')).toEqual([]);
  });

  it('cas plantés : le SITE quitté est une tombale (#1686, 2026-09-05)', () => {
    const L = 'n’est / ne vit plus ici (site quitté)';
    expect(tombstonesIn('// Le FICHIER, lui, ne vit plus ici : il est DÉRIVÉ du def porteur.')).toContain(L);
    expect(tombstonesIn("// Les péripéties d'AUTEUR ne sont plus ici : chacune est SON étape de monde.")).toContain(L);
    expect(tombstonesIn('/** la conversion n’est plus\n *  ici : le résolveur la porte. */')).toContain(L);
  });

  it('cas plantés : le DÉPART d’un artefact back-tické est une tombale (#1343, 2026-09-22)', () => {
    const L = 'artefact back-tické parti (départ révolu)';
    expect(tombstonesIn('// `domeWard` a QUITTÉ `OPS_NON_TYPEES` : le Trait se nomme par `traitId`.')).toContain(L);
    expect(tombstonesIn('/** le manuscrit renvoyait à un fichier que `FLOW_VERBS` a quitté ; */')).toContain(L);
    expect(tombstonesIn('// l’op est TYPÉE ; elle a quitté\n  // `OPS_NON_TYPEES`.')).toContain(L);
    expect(tombstonesIn('// les sites `a` et `b` ont quittés le compte.')).toContain(L);
  });

  it('faux positifs écartés : le départ À L’EXÉCUTION, sans artefact back-tické (#1343, 2026-09-22)', () => {
    expect(tombstonesIn('// un slot référençant une arme qui a quitté l’inventaire est élagué.')).toEqual([]);
    expect(tombstonesIn('// le curseur a QUITTÉ l’étape défense orpheline')).toEqual([]);
    expect(tombstonesIn('// la marque de ceux qui ont quitté la manche (`tavernFlow`).')).toEqual([]);
    expect(tombstonesIn('// `sortirDeLHote` : le curseur quitte l’étape.')).toEqual([]);
  });

  it('faux positif écarté : l’adverbe de DISTANCE dit une absence à l’EXÉCUTION (2026-09-05)', () => {
    expect(tombstonesIn('// en ORPHELIN à sa résolution : son entrée n’est plus là pour le retenir.')).toEqual([]);
    expect(tombstonesIn('// le coup au boulet n’est plus là')).toEqual([]);
    expect(tombstonesIn('// ni pose d’état sur un composant qui n’est plus là,')).toEqual([]);
  });

  it('cas planté : un commentaire neutre ne matche aucune famille (contrôle négatif)', () => {
    expect(tombstonesIn('// Calcule le total des dégâts appliqués à la cible.')).toEqual([]);
  });

  it('cas plantés : la locution de cessation devant un artefact de CODE nommé est une tombale (#1486)', () => {
    const L = 'plus de <artefact de code> (état révolu)';
    expect(tombstonesIn('// Amputation déclarée STRUCTURELLEMENT (plus de regex sur `desc`).')).toContain(L);
    expect(tombstonesIn('// le pool DÉRIVE du registre : plus de liste maintenue à la main.')).toContain(L);
    expect(tombstonesIn('// `id` porte la LOGIQUE — le titre FR ne sert plus de clé (#602).')).toContain(L);
    expect(tombstonesIn('// un évaluateur unique, plus de planner par-catégorie')).toContain(L);
    expect(tombstonesIn('// Sélection vue PARTAGÉE — plus de\n // ternaire ad hoc par vue.')).toContain(L);
  });

  it('faux positifs écartés : la QUANTITÉ, la COMPARAISON, le renvoi documentaire et les locutions (#1486)', () => {
    expect(tombstonesIn('// à plus de 3 cases, la portée longue s’applique')).toEqual([]);
    expect(tombstonesIn('// une charge couvre plus de cases que la marche')).toEqual([]);
    expect(tombstonesIn('// plus de détails dans docs/architecture.md')).toEqual([]);
    expect(tombstonesIn('// en plus de la branche par défaut, le registre porte les variantes')).toEqual([]);
    expect(tombstonesIn('// d’autant plus de mode que la scène en déclare')).toEqual([]);
    expect(tombstonesIn('// la cible ne peut plus se déplacer ce Round : vocabulaire de JEU')).toEqual([]);
    expect(tombstonesIn('// si le héros n’a plus de créneau, la journée se clôt.')).toEqual([]);
    // Le QUANTIFIEUR de vacuité dit un contrat au présent (#1728).
    expect(tombstonesIn('// plus AUCUN match par libellé : le registre porte l’id')).toEqual([]);
    expect(tombstonesIn('// plus aucune liste `specs[]` maintenue à la main')).toEqual([]);
  });

  it('cas plantés : le corps DÉPLACÉ verbatim raconte son origine, coupure de ligne comprise (#2874)', () => {
    const L = 'déplacé(e)(s) verbatim (origine révolue du corps)';
    expect(tombstonesIn('// Corps DÉPLACÉ verbatim de `battleClickEntity`.')).toContain(L);
    expect(tombstonesIn('/** Actions de combat inline du store — déplacées VERBATIM. */')).toContain(L);
    expect(tombstonesIn(' * `costNote` EST la raison ; il est déplacé VERBATIM dans `maison`')).toContain(L);
    expect(tombstonesIn('// les champs sont déplacés\n// verbatim dans la fiche')).toContain(L);
  });

  it('faux positifs écartés : la citation verbatim sans déplacement, le déplacement sans verbatim, le mot plus long (#2874)', () => {
    const L = 'déplacé(e)(s) verbatim (origine révolue du corps)';
    expect(tombstonesIn('// Verbatim utilisateur : « nos fichiers peuvent être déplacé, par exemple »')).not.toContain(L);
    expect(tombstonesIn('// le pion déplacé garde son texte verbatim (LDB 13 l.106)')).not.toContain(L);
    expect(tombstonesIn('// texte verbatim de la case déplacée')).not.toContain(L);
    expect(tombstonesIn('// un pion redéplacé verbatimement')).not.toContain(L);
  });

  it('cas plantés : le corps REPRIS de son origine, sous tous ses tours (#2962)', () => {
    const L = 'corps repris de son origine (origine révolue du corps)';
    for (const site of [
      '// Corps DÉPLACÉ tel quel de `battleClickEntity`.',
      "// Corps déplacé à l'identique depuis `battleClickEntity`.",
      '// le geste, copié mot pour mot de `battleClickEntity`.',
      '// le geste, déplacé (verbatim) de `battleClickEntity`.',
      '// le geste, déplacé, verbatim, de `battleClickEntity`.',
      '// le geste, déplacé intégralement de `battleClickEntity`.',
      '// le geste, repris verbatim de `battleClickEntity`.',
      '// le geste, copié VERBATIM de combatFlow.ts.',
      '// la boucle, extraite telle quelle du `src/noyau/combatFlow.ts`.',
      '// Corps DÉPLACÉ ici de `battleClickEntity`.',
      '// le geste, déplacé de `src/noyau/combatFlow.ts`.',
      // Le site réel de `src/noyau/combat/roundHooks.ts` (reformulé dans le même geste), coupure de ligne comprise.
      '// --- derniers blocs du franchissement de Round (corps copiés tel quel,\n//     `ctx.sink` remplace `tickLine`).',
      // Le site réel de `projets/jeu-de-role/campagnes/barge-du-sel/generate.mjs` (reformulé dans le même geste).
      " * ASCII de mer (`seaRows()`) repris À L'IDENTIQUE de `projets/jeu-de-role/campagnes/loup-et-saumure/generate.mjs` :",
    ]) expect(tombstonesIn(site), site).toContain(L);
  });

  it('faux positifs écartés : la copie de DONNÉE à l’exécution, le déplacement de géométrie, la copie de test nommée (#2962)', () => {
    const L = 'corps repris de son origine (origine révolue du corps)';
    for (const site of [
      '// copiée telle quelle ; effectiveRange la résout au tir',
      "// Copié TEL QUEL sur l'état de bataille au démarrage",
      '// `spec.architecture` copié tel quel (masses/façades)',
      '/** Polygone DÉPLACÉ de `d` le long de `n`. */',
      '/** ses os déplacés de `osDesSilhouettes`. */',
      '// `ship.cargoEnc` recopié de `CampaignVessel.cargo`',
      '/** Libellé de chaque document — repris TEL QUEL des catégories Codex existantes (`registry.ts`). */',
      '/** Copie VERBATIM de `groupsFor` d’AVANT #1357 (tables vivantes). */',
      '// le corps à corps reprend au Round suivant',
    ]) expect(tombstonesIn(site), site).not.toContain(L);
  });

  it('aucun commentaire de src/** ni de scripts/** ne porte une pierre tombale (tolérance ZÉRO)', () => {
    const offenders: string[] = [];
    for (const { rel, text } of CORPUS) {
      for (const x of scanTombstones(rel, text)) offenders.push(`${rel}:${x.line} ${x.detail}`);
    }
    expect(
      offenders,
      `Pierre(s) tombale(s) détectée(s) — à PURGER (jamais à taguer en exception, AGENTS.md règle 6) :\n${offenders.join('\n')}`,
    ).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Famille 2 — commentaire-EXCUSE (AGENTS.md règle 6). Un tag `[entériné AAAA-MM-JJ]` dans le MÊME
// commentaire neutralise la détection (décision utilisateur traçable).
// Regex + `untaggedExcuseMatch` : `scripts/guards/lib/commentPoison.mjs` (mécanique partagée).
// ---------------------------------------------------------------------------------------------

describe('garde-fou commentaires — excuses non tracées (#136, AGENTS.md règle 6)', () => {
  it('cas planté : une justification sans tag est détectée (preuve TDD)', () => {
    expect(untaggedExcuseMatch("// on garde X pour l'instant")).not.toBeNull();
  });

  it('cas planté : le tag [entériné AAAA-MM-JJ] neutralise la détection (preuve TDD)', () => {
    expect(untaggedExcuseMatch("// on garde X pour l'instant [entériné 2026-07-06]")).toBeNull();
  });

  it('cas plantés : le site qui se déclare INACHEVÉ ici, ou renvoie à un lot à venir (#2199)', () => {
    expect(untaggedExcuseMatch(' * Soute/Voyage = sous-lots suivants, non codés ici.')).not.toBeNull();
    expect(untaggedExcuseMatch('// dette de nommage distincte, non traitée ici ;')).not.toBeNull();
    expect(untaggedExcuseMatch('// portés — NON implémenté ici (la sommation compte tout).')).not.toBeNull();
    expect(untaggedExcuseMatch('// le cas naval pas encore géré ici')).not.toBeNull();
    expect(untaggedExcuseMatch('// le picker de choix (lot suivant) reste hors périmètre.')).not.toBeNull();
    expect(untaggedExcuseMatch('// Recherche = lots à venir.')).not.toBeNull();
  });

  it('faux positifs écartés par la forme : délégation, lot sujet d’une hypothèse, incise après un ticket (#2199)', () => {
    expect(untaggedExcuseMatch('// le tir n’est pas traité par cette fonction : `resolveAttack` le porte.')).toBeNull();
    expect(untaggedExcuseMatch('// la baseline ne fond jamais : un fichier nettoyé par un lot suivant')).toBeNull();
    expect(untaggedExcuseMatch('// STOCK gelé, résorbé par #276 (lots futurs) ; la garde arrête la croissance')).toBeNull();
    expect(untaggedExcuseMatch('// un lot futur ne sait pas laquelle doit tomber à zéro.')).toBeNull();
  });

  it('cas planté : un commentaire neutre ne matche pas (contrôle négatif)', () => {
    expect(untaggedExcuseMatch('// Calcule le total des dégâts appliqués à la cible.')).toBeNull();
  });

  it('faux positifs écartés : « pas encore <participe de mécanique> » = état de partie (affinage 2026-07-06)', () => {
    expect(untaggedExcuseMatch('// null = pas encore lancé (rien à re-dériver).')).toBeNull();
    expect(untaggedExcuseMatch('// Round 1 pas encore commencé (sujet HORS-TOUR).')).toBeNull();
    expect(untaggedExcuseMatch('// chargée + pas encore tiré ce Round (Tir rapide).')).toBeNull();
    expect(untaggedExcuseMatch('// pas encore de Contre-sort ce Round.')).toBeNull();
    expect(untaggedExcuseMatch('// Test étendu de Calme pas encore au niveau.')).toBeNull();
  });

  it('faux positifs écartés : « temporairement <durée d\'effet> » et « épargné par <règle> » (affinage 2026-07-06)', () => {
    expect(untaggedExcuseMatch('// Chance accordée temporairement, retirée à expiration.')).toBeNull();
    expect(untaggedExcuseMatch('// temporairement insensible (Détermination, LDB 17).')).toBeNull();
    expect(untaggedExcuseMatch('// les PA magiques sont épargnés par Ulgu.')).toBeNull();
    // Le participe, avec ou sans complément d'objet, reste une excuse : le seul site du dépôt qui
    // aurait bénéficié d'une soustraction « forme transitive » était le commentaire qui l'a demandée
    // (rejeu 2026-07-26 : 1 bénéficiaire sur tout le dépôt) — il a été reformulé, pas exempté.
    expect(untaggedExcuseMatch('// ce cas est épargné, on verra plus tard')).not.toBeNull();
    expect(untaggedExcuseMatch("// on lui épargne la résolution de types.")).not.toBeNull();
  });

  it('défaut relevé puis RENVOYÉ à un autre geste = excuse (motif mesuré sur `defs/personnages/careerLevels.ts`, #1466 T2)', () => {
    expect(untaggedExcuseMatch('// ANOMALIE DE DONNÉE relevée (à corriger séparément, PAS ici) : status « Agent 1 »')).not.toBeNull();
    expect(untaggedExcuseMatch('// clé en double : à traiter ailleurs')).not.toBeNull();
    expect(untaggedExcuseMatch('// à migrer plus tard vers le registre')).not.toBeNull();
    // Le report ASSUMÉ par l'utilisateur reste admis, comme tout le volet excuses.
    expect(untaggedExcuseMatch('// à corriger séparément [entériné 2026-08-24]')).toBeNull();
  });

  it('dette EN ATTENTE et alibi de PÉRIMÈTRE daté = excuses (deux formes mesurées MUETTES le 2026-08-29)', () => {
    // Verbatims du site réel `src/engine/travelStages.ts` (reformulé dans le même geste) : sans renvoi
    // explicite, le premier échappait au motif de report, le second n'était couvert par aucune famille.
    expect(untaggedExcuseMatch(' * ... relève de la MÊME classe que ce lot et reste à migrer :')).not.toBeNull();
    expect(untaggedExcuseMatch(" * il était hors périmètre le jour du murage (`src/hote/**` n'était pas ouvert).")).not.toBeNull();
    expect(untaggedExcuseMatch('// ces deux lignes restent à traiter')).not.toBeNull();
    expect(untaggedExcuseMatch('// hors périmètre le jour de la revue')).not.toBeNull();
    // Le report ASSUMÉ par l'utilisateur reste admis ici aussi.
    expect(untaggedExcuseMatch('// reste à migrer [entériné 2026-08-29]')).toBeNull();
    // Contrôles négatifs : un PÉRIMÈTRE décrit au présent, et un « reste » sans verbe de réparation.
    expect(untaggedExcuseMatch('// ce champ est hors périmètre de la garde (mesure de #1486).')).toBeNull();
    expect(untaggedExcuseMatch('// le compte reste à 0 tant que le motif tient.')).toBeNull();
    // ANGLE MORT du motif (consigné à `ALIBI_PERIMETRE`, `commentPoison.mjs`) : la même forme
    // au PASSÉ portant un complément de SOURCE est une prose DESCRIPTIVE, pas une dette laissée — elle
    // MORD quand même. 0 occurrence dans le corpus le 2026-08-30 : motif tenu STRICT tant que c'est 0.
    expect(untaggedExcuseMatch("// ce champ était hors périmètre de l'extraction FR.")).not.toBeNull();
  });

  it('dette laissée EN ATTENTE D’ARBITRAGE = excuse ; le POINTEUR vers le ticket reste admis', () => {
    // Verbatim du site réel `src/noyau/combatFlow.ts` (reformulé dans le même geste) : la divergence
    // y était renvoyée à une décision que personne ne portait et qu'aucune date n'échéançait.
    expect(untaggedExcuseMatch('// divergence MESURÉE, en attente d\'arbitrage (#1265).')).not.toBeNull();
    expect(untaggedExcuseMatch('// en attente d’un arbitrage utilisateur')).not.toBeNull();
    // Contrôle négatif : NOMMER le ticket où la question vit n'est pas une excuse — c'est un renvoi
    // vérifiable. 17 sites du dépôt portent cette forme (mesure 2026-09-02).
    expect(untaggedExcuseMatch('// le critère métier du site, arbitrage #1265.')).toBeNull();
    expect(untaggedExcuseMatch('// arbitrage utilisateur 2026-08-24 : la raison vit au survol.')).toBeNull();
    // Le report ASSUMÉ par l'utilisateur reste admis, comme tout le volet excuses.
    expect(untaggedExcuseMatch("// en attente d'arbitrage [entériné 2026-09-02]")).toBeNull();
  });

  it('réserve de RÉVISION = excuse : une lecture se prouve par sa réf nue (#1463)', () => {
    // #1463 : verbatim de trois sites à ea6f10e50e.
    expect(untaggedExcuseMatch('  // #3060 : lecture révisable (recommandation), Difficulté la plus dure des poisons cumulés ; un Venin sans')).not.toBeNull();
    expect(untaggedExcuseMatch(" * que le répondant n'a pas lancé ; les deux se révèlent à son jet. Confort de jeu RÉVISABLE —")).not.toBeNull();
    expect(untaggedExcuseMatch('  // salle) — la colonne de partage est un choix d’authoring MAISON, révisable, faute de frontière au plan. Même')).not.toBeNull();
    expect(untaggedExcuseMatch('// B explicite réputé final, ses Traits compris (lecture révisable, #1463)')).not.toBeNull();
    expect(untaggedExcuseMatch('// valeurs à réviser au prochain lot')).not.toBeNull();
    // Contrôles négatifs : la référence nue, et un mot qui ne fait que contenir la racine.
    expect(untaggedExcuseMatch('// B explicite réputé final, ses Traits compris (LDB 77 l.91-95 ; #1463)')).toBeNull();
    expect(untaggedExcuseMatch('// la révision du profil suit le tirage.')).toBeNull();
    expect(untaggedExcuseMatch('// irrévisables par construction')).toBeNull();
  });

  it('site d’ORIGINE (#1732) : la phrase est vue À CHEVAL sur deux lignes d’un bloc enroulé', () => {
    // VERBATIM des lignes 16-17 de `AreteOverlay.tsx` au commit 2a27b8b60 : le bloc
    // s'enroule à ~100 colonnes, donc la phrase porte son marqueur sur la ligne SUIVANTE, derrière le
    // préfixe de continuation. C'est l'unité PHRASE qui la rend visible, pas la ligne.
    const bloc = [
      '/**',
      " * et non par la cible. Une seule chaîne d'activation, donc, et le nom lisible en attendant l'infobulle",
      ' * partagée (lot 3).',
      ' */',
    ].join('\n');
    const trouve = scanExcuses('src/noyau/x.ts', bloc);
    expect(trouve).toHaveLength(1);
    expect(trouve[0].line).toBe(2); // la ligne de la LOCUTION, pas celle du marqueur
    expect(trouve[0].detail).toContain('en attendant');
  });

  it('locution d’ATTENTE + MARQUEUR DE DETTE = excuse ; le vocabulaire de FLUX reste hors motif (#1732)', () => {
    expect(untaggedExcuseMatch("// rendu ici en attendant la primitive partagée")).not.toBeNull();
    expect(untaggedExcuseMatch("// champ figé dans l'attente du registre canonique")).not.toBeNull();
    expect(untaggedExcuseMatch("// champ figé dans l’attente de la migration")).not.toBeNull();
    // Le marqueur est vu OÙ QU'IL TOMBE DANS LA PHRASE : derrière une virgule, derrière une
    // subordonnée, derrière un retour de ligne préfixé.
    expect(untaggedExcuseMatch('// rendu ici en attendant, la primitive partagée arrive au lot 3.')).not.toBeNull();
    expect(untaggedExcuseMatch("// `<title>` natif en attendant qu'une infobulle partagée existe.")).not.toBeNull();
    expect(untaggedExcuseMatch("// rendu ici dans l'attente d'avoir la primitive partagée.")).not.toBeNull();
    expect(untaggedExcuseMatch('// rendu ici en attendant la\n// primitive partagée.')).not.toBeNull();
    // Le report ASSUMÉ par l'utilisateur reste admis, comme tout le volet excuses.
    expect(untaggedExcuseMatch('// rendu ici en attendant la primitive partagée [entériné 2026-09-14]')).toBeNull();
    // Contrôles négatifs (1) — le VOCABULAIRE DE FLUX du jeu : la chose attendue est une pièce d'état de
    // partie (un jet, un tour, un Round, un résultat), jamais un artefact de chantier.
    expect(untaggedExcuseMatch('// la cible reste GELÉE en attendant le jet adverse.')).toBeNull();
    expect(untaggedExcuseMatch('// on ne purge rien en attendant la fin du round.')).toBeNull();
    expect(untaggedExcuseMatch("// le pending vit dans l'attente du résultat du frappeur.")).toBeNull();
    expect(untaggedExcuseMatch('// le combattant garde sa posture en attendant son tour.')).toBeNull();
    expect(untaggedExcuseMatch("// l'ancre est jetée en attendant l'accalmie.")).toBeNull();
    expect(untaggedExcuseMatch('// le groupe refait à neuf ne laisse aucun jumeau orphelin en attendant les corps suivants.')).toBeNull();
    // Contrôle négatif (2) — la fenêtre est la PHRASE : un marqueur de la phrase SUIVANTE ne fait pas
    // d'une phrase de flux une dette (c'est ce que coûterait le bloc entier comme fenêtre).
    expect(untaggedExcuseMatch('// la cible reste GELÉE en attendant le jet adverse. La primitive partagée arrive au lot 3.')).toBeNull();
    expect(untaggedExcuseMatch('// le pending vit dans l’attente du résultat ; la migration viendra avec son lot 3.')).toBeNull();
    // Contrôles négatifs (3) — les 3 sites légitimes du corpus mesurés le 2026-09-14 (verbatims).
    expect(untaggedExcuseMatch('/** Enregistre une relève et rend le matériau nu en attendant. */')).toBeNull();
    expect(untaggedExcuseMatch("// c'est son PÉRIMÈTRE : il ne doit pas s'étendre à un septième document en attendant.")).toBeNull();
    expect(untaggedExcuseMatch('// `dominos` tient la place en attendant, et ce n’est PAS le même Test.')).toBeNull();
  });

  it.each([
    '// La fonction est conservée jusqu’à la suppression de ses anciens appels.',
    "// Les modules sont maintenus jusqu'au remplacement des anciens usages.",
    '// Les méthodes sont gardées en attendant le retrait des anciennes branches.',
    '/** La méthode est maintenue\n * jusqu’au retrait des anciens appelants. */',
    '// Les fonctions sont conservées\n// jusqu’à la disparition de leurs anciens appels.',
    `// La fonction est conservée ${'avec sa liaison explicite '.repeat(12)}jusqu’à la suppression des anciens appels.`,
  ])('#2285 maintien transitoire détecté : %s', (source) => {
    const trouve = scanExcuses('scripts/ops/temoin.mjs', source);
    expect(trouve).toHaveLength(1);
    expect(trouve[0].line).toBe(1);
  });

  it.each([
    '// Le personnage est conservé jusqu’au retrait des anciens appels.',
    '// La durée de vie de cet objet est maintenue jusqu’au retrait des anciens usages.',
    '// La fonction est conservée jusqu’au prochain appel.',
    '// La branche de cet algorithme est gardée jusqu’au résultat du calcul.',
    '// La fonction est conservée pour ses appels courants.',
    '// La fonction est conservée. Le retrait des anciens appels appartient à une autre phrase.',
    '// La fonction est conservée jusqu’au prochain appel. Les anciens usages sont décrits ici.',
    '// La fonction est conservée ; jusqu’au retrait des anciens appels.',
    '// FOSSILE #2203 — mort quand aucune branche chantier ne reste.',
    '// La branche est morte quand la condition vaut faux.',
    '// #2203',
    'const texte = "La fonction est conservée jusqu’au retrait des anciens appels";',
  ])('#2285 maintien transitoire : opposé innocent : %s', (source) => {
    expect(scanExcuses('scripts/ops/temoin.mjs', source)).toEqual([]);
  });

  it('#2285 phrase partagée : aucun seuil ni contamination de la phrase suivante', () => {
    const suite = 'avec sa liaison explicite '.repeat(12);
    expect(scanExcuses('x.ts', `// Affichage en attendant ${suite}la primitive partagée.`)).toHaveLength(1);
    expect(scanExcuses('x.ts', `// Le héros attend son tour en attendant ${suite}son résultat. La primitive partagée existe.`)).toEqual([]);
    expect(scanExcuses('x.ts', 'const texte = "Affichage en attendant la primitive partagée";')).toEqual([]);
  });

  it('faux positif écarté : une phrase de DONNÉE qui dit « séparément »/« ailleurs » décrit le découpage RÉEL', () => {
    expect(untaggedExcuseMatch('// les entrées de racine et les documents embarqués se comptent SÉPARÉMENT.')).toBeNull();
    expect(untaggedExcuseMatch('// la QUANTITÉ perdue est portée par la ligne de Critique, pas ici.')).toBeNull();
    expect(untaggedExcuseMatch('// hors de portée : géré ailleurs, pas « trop proche »')).toBeNull();
  });

  it('affirmation-RAW non ancrée détectée (règle 6 — classe « bélier » 2026-07-06, preuve TDD)', () => {
    // Le verbatim qui a contourné toutes les gardes : thèse sur le RAW, zéro réf, et FAUSSE (ADE II 8 exige l'Équipe).
    expect(scanRawClaims('x.ts', "// mains, via son inventaire/loadout — RAW ne l'exige PAS « servi » en poste pour être manié")).toHaveLength(1);
    expect(scanRawClaims('x.ts', '// arbitrage : laissé au MJ')).toHaveLength(1);
    expect(scanRawClaims('x.ts', '// le RAW est muet sur ce cas')).toHaveLength(1);
  });

  it('affirmation-RAW ANCRÉE à une réf de livre = matériellement vérifiable, pas d\'alerte (preuve TDD)', () => {
    expect(scanRawClaims('x.ts', '// AFFICHAGE (couche UI, hors RAW LDB 16) : icône du registre')).toHaveLength(0);
    expect(scanRawClaims('x.ts', '// cadence laissée au MJ, LDB 13 l.106 — reset au tour')).toHaveLength(0);
    expect(scanRawClaims('x.ts', '// Calcule le total des dégâts appliqués à la cible.')).toHaveLength(0);
  });

  it('revendication d\'autorité SANS trace détectée (classe « servir coûte l\'Action », preuve TDD)', () => {
    expect(scanDecisionClaims('x.ts', '// notre arbitrage : servir la pièce consomme l\'Action')).toHaveLength(1);
    expect(scanDecisionClaims('x.ts', '// choix de modèle assumé pour simplifier la démo')).toHaveLength(1);
  });

  it('SEUL le tag [entériné] trace une revendication (décision utilisateur 2026-07-07) — date/citation/canon/#N ne suffisent PAS', () => {
    expect(scanDecisionClaims('x.ts', '// choix de modèle assumé [entériné 2026-07-07]')).toHaveLength(0);
    expect(scanDecisionClaims('x.ts', '// Décision de design (2026-06-10, retour playtest) : la Peur reste combat-only.')).toHaveLength(1);
    expect(scanDecisionClaims('x.ts', '// arbitrage utilisateur V1 : « pour le moment on ne gère que le combat »')).toHaveLength(1);
    expect(scanDecisionClaims('x.ts', '// choix de design ANCRÉ sur le texte canon : Grande = 2×2')).toHaveLength(1);
    expect(scanDecisionClaims('x.ts', '// arbitrage maison tracé #133, valeur éditable')).toHaveLength(1);
  });

  it('la COUPURE de ligne ne met pas une revendication hors de portée (angle mort mesuré 2026-08-03)', () => {
    // Motif COUPÉ par le marqueur de continuation d'un bloc : la détection ne dépend pas de l'endroit
    // où l'auteur coupe sa phrase, et le numéro de ligne rapporté est celui du motif.
    const bloc = '/** Contexte long\n *  qui prépare le terrain, arbitrage\n *  maison de la chose. */';
    expect(scanDecisionClaims('x.ts', bloc)).toHaveLength(1);
    expect(scanDecisionClaims('x.ts', bloc)[0].line).toBe(2);
    // Même coupure sur une suite de lignes `//` fusionnées.
    const lignes = '// blabla\n// blabla arbitrage\n// maison de la chose';
    expect(scanDecisionClaims('x.ts', lignes)).toHaveLength(1);
    expect(scanDecisionClaims('x.ts', lignes)[0].line).toBe(2);
    // Non coupée : détection inchangée, ligne 1.
    const uneLigne = '/** Contexte long qui prépare, arbitrage maison de la chose. */';
    expect(scanDecisionClaims('x.ts', uneLigne)).toHaveLength(1);
    expect(scanDecisionClaims('x.ts', uneLigne)[0].line).toBe(1);
  });

  it('la coupure ne fabrique pas de match : deux commentaires DISTINCTS ne se recollent pas (contrôle négatif)', () => {
    const separes = '// blabla arbitrage\nconst x = 1;\n// maison de la chose';
    expect(scanDecisionClaims('x.ts', separes)).toEqual([]);
  });

  it('vraies excuses TOUJOURS détectées après affinage (preuve TDD)', () => {
    expect(untaggedExcuseMatch('// pas encore migré vers le registre canonique')).not.toBeNull();
    expect(untaggedExcuseMatch('// paramètre non utilisé pour l\'instant par les appelants')).not.toBeNull();
    expect(untaggedExcuseMatch('// on assume cette exception ici')).not.toBeNull();
  });

  (EXCUSE_GUARD_ACTIVE ? it : it.skip)(
    'aucune excuse de src/** ni de scripts/** sans tag [entériné AAAA-MM-JJ] (ACTIVE depuis #177)',
    () => {
      const offenders: string[] = [];
      for (const { rel, text } of CORPUS) {
        for (const c of commentairesDe(rel, text)) {
          const m = untaggedExcuseMatch(c.text);
          if (m) offenders.push(`${rel}:${matchLine(c, m.index)} ${excerptAt(c, m.index)}`);
        }
      }
      expect(
        offenders,
        `Excuse(s) sans tag \`[entériné AAAA-MM-JJ]\` (AGENTS.md règle 6) :\n${offenders.join('\n')}`,
      ).toEqual([]);
    },
  );
});

// ---------------------------------------------------------------------------------------------
// Famille (e) — VOCABULAIRE DE L'ANCIEN ÉTAT (#1486, credo règle 1). Les mots couverts sont plantés
// ici en LITTÉRAUX DE CHAÎNE (jamais lus par `extractComments`) : c'est la spécification exécutable
// du détecteur. Tolérance ZÉRO, sans stock.
// ---------------------------------------------------------------------------------------------

/** Un chemin hors de l'outillage de QC (`estOutillageDeQc`) : les familles à `domaine` s'y jouent selon lui. */
const HORS_ART = 'src/x.ts';

/** Les seconds noms (#1903) : `[commentaire, chemin, sites attendus]`, joués par `scanLegacyVocab`. */
const CAS_DES_SECONDS_NOMS: [string, string, number][] = [
  ['// le token @peau', HORS_ART, 0],
  ['// le token @peau', 'scripts/qc/x.mts', 1],
  ['// le token @peau', 'scripts/x.mts', 0],
  ['// `token` cité', 'scripts/qc/x.mts', 0],
  ['// TOKEN_RE lit', 'scripts/qc/x.mts', 0],
  ['// PartyToken', 'scripts/qc/x.mts', 0],
  ['// solo/hôte', 'scripts/qc/x.mts', 0],
  ['// variante où', HORS_ART, 0],
  ['// variante O du jeton', HORS_ART, 1],
  ['// O/H', 'scripts/qc/x.mts', 1],
  ['// O/H', HORS_ART, 0],
  ['// o/h', 'scripts/qc/x.mts', 1],
  ['// palette token→hex', 'src/engine/x.ts', 1],
  ['// gammes (base, O, H)', 'scripts/x.mjs', 1],
  ['// un Gradient partagé', 'scripts/qc/x.mts', 1],
  ['// des gradients partagés', HORS_ART, 1],
  ['// art tokenisé', 'scripts/gen-x.mjs', 1],
  ['// art tokenisé', 'scripts/qc/x.mts', 1],
  ['// prose tokenisée', 'scripts/gen-x.mjs', 0],
  ['// texte tokenisé pour l’auto-liage', HORS_ART, 0],
  ['// art dédié à gradients', 'scripts/gen-x.mts', 1],
  ['// un gradient de ciel', HORS_ART, 0],
  ['// le token @peau [entériné 2026-09-27]', 'scripts/qc/x.mts', 0],
  ['// Prop DIRECTIONNEL', HORS_ART, 1],
  ['// art multi-vues', HORS_ART, 1],
  ['// art multi-vues', 'scripts/qc/x.mts', 1],
  ['// la directionnelle rasante', HORS_ART, 0],
  ['// croix directionnelle', HORS_ART, 0],
  ['// contrat bidirectionnel', HORS_ART, 0],
  ['// biais directionnel', 'scripts/qc/x.mts', 0],
  ['// famille @aile*', 'scripts/qc/x.mts', 1],
  ['// la famille `botte`', 'scripts/qc/x.mts', 1],
  ['// tête de famille', 'scripts/qc/x.mts', 1],
  ['// famille de palette', 'scripts/qc/x.mts', 1],
  ['// famille d’arme', 'scripts/qc/x.mts', 0],
  ['// famille équine', 'scripts/qc/x.mts', 0],
  ['// famille @aile*', HORS_ART, 0],
  ['// la famille `.rm-*`', HORS_ART, 0],
  ['// les props ORIENTABLES du catalogue', 'scripts/qc/x.mts', 1],
  ['// props orientables', 'scripts/gen-x.mts', 1],
  ['// un globe oculaire orientable', 'scripts/qc/x.mts', 0],
  ['// teinte sombre de la robe (@corpsO)', 'scripts/qc/x.mts', 1],
  ['// teinte sombre lisible sur le losange', HORS_ART, 0],
  ['// dont directionnels en 3 vues', 'scripts/gen-x.mjs', 1],
  ['// un prop\n// DIRECTIONNEL (`views`)', HORS_ART, 1],
  ['// Croix directionnelle TACTILE de la vue subjective', HORS_ART, 0],
  ['// Main (poing) directionnelle', 'scripts/qc/x.mts', 1],
  ['// art absent/directionnel', 'scripts/x.mts', 1],
  ['// `tok` = famille de\n//  palette', 'scripts/qc/x.mts', 1],
  ['/** la famille de\n *  jetons `robe*` */', 'scripts/qc/x.mts', 1],
  ['// la famille `robe*`', 'scripts/qc/x.mts', 1],
  ['// vues des familles `parts/monster/defs/`', 'scripts/qc/x.mts', 0],
  ['// table EXHAUSTIVE keyée par une union', HORS_ART, 1],
  ['// `Record` EXHAUSTIF (TS force sa complétude)', HORS_ART, 1],
  ['// rend le record EXHAUSTIF', 'src/data/x.ts', 1],
  ['// La table est\n// EXHAUSTIVE par le TYPE', HORS_ART, 1],
  ['// table TOTALE', HORS_ART, 0],
  ['// relevé exhaustif', 'scripts/x.mjs', 0],
  ['// switchs EXHAUSTIFS', 'scripts/x.mjs', 0],
  ['// garde d’exhaustivité', 'src/x.ts', 0],
  ['// table exhaustive [entériné 2026-09-27]', HORS_ART, 0],
];

describe('garde-fou commentaires — vocabulaire de l’ancien état (#1486, credo règle 1)', () => {
  it('les seconds noms de l’art, d’un concept de l’art et de la table totale : chaque cas à son compte, selon le chemin', () => {
    for (const [texte, rel, attendu] of CAS_DES_SECONDS_NOMS) {
      const sites = scanLegacyVocab(rel, texte).filter((x) => /^\[second nom/.test(x.detail));
      expect(sites.length, `${rel} : ${JSON.stringify(texte)}`).toBe(attendu);
    }
  });

  it('cas plantés : le repli justifié par un état antérieur, en phrase ou en incise (#2199)', () => {
    const repli = 'repli pour un état antérieur';
    expect(legacyVocabIn('// repli sur la 1re arme à distance pour un pending sans uid (état antérieur).', HORS_ART)).toContain(repli);
    expect(legacyVocabIn('// le repli ne sert que les paquets antérieurs.', HORS_ART)).toContain(repli);
    expect(legacyVocabIn('// REPLI sur la longueur quand `seq` manque — une séquence restaurée d’une sauvegarde ANTÉRIEURE à #1508', HORS_ART)).toContain(repli);
    expect(legacyVocabIn('// Repli = pending d’avant le gel.', HORS_ART)).toContain(repli);
    expect(legacyVocabIn('// absent sur une vieille save migrée = pas de surlignage, pas de crash.', HORS_ART)).toContain(repli);
    expect(legacyVocabIn('// `undefined` si une vieille save persistée sans id', HORS_ART)).toContain(repli);
    expect(legacyVocabIn('// entrée supprimée depuis une ancienne sauvegarde', HORS_ART)).toContain(repli);
    expect(legacyVocabIn('// les anciennes saves portent encore `name`', HORS_ART)).toContain(repli);
  });

  it('faux positifs écartés par la forme : participe, objet de jeu, repli sans état antérieur (#2199)', () => {
    const repli = 'repli pour un état antérieur';
    expect(legacyVocabIn("// TÉMOIN du repli mort : 'soir' (l'ancienne cible de `[length - 2]`) n'est PAS le crépuscule.", HORS_ART)).not.toContain(repli);
    expect(legacyVocabIn('// s’appliquent donc en repli IDEMPOTENT à chaque chargement', HORS_ART)).not.toContain(repli);
    expect(legacyVocabIn('// Le chemin replié `src/noyau/{Ancien.ts => Nouveau.ts}` du `--numstat` ne nomme aucun état', HORS_ART)).not.toContain(repli);
    expect(legacyVocabIn('// le slot écrase l’ancienne sauvegarde après confirmation', HORS_ART)).not.toContain(repli);
    expect(legacyVocabIn('// une sauvegarde ancienne de trois jours de JEU reste chargeable', HORS_ART)).not.toContain(repli);
    expect(legacyVocabIn('// le vieux saule et l’ancienne savane du décor', HORS_ART)).not.toContain(repli);
  });

  it('cas plantés : chaque mot qui nomme l’état d’avant est détecté (preuve TDD)', () => {
    expect(legacyVocabIn('// repli conservé pour le stock legacy des projets', HORS_ART)).toContain('legacy');
    expect(legacyVocabIn('// `target` (optionnel — rétro-compat) sert le combat au contact', HORS_ART)).toContain('rétro-compat');
    expect(legacyVocabIn('// Absent = tous les pas alloués (défaut, IA/rétrocompatibilité).', HORS_ART)).toContain('rétro-compat');
    expect(legacyVocabIn('// kept for backward compatibility with the old export', HORS_ART)).toContain('backward-compat');
    expect(legacyVocabIn('// @deprecated — passer par le registre', HORS_ART)).toContain('deprecated');
    expect(legacyVocabIn('// `PCFSoftShadowMap` est DÉPRÉCIÉ depuis three 0.185', HORS_ART)).toContain('déprécié');
    expect(legacyVocabIn('// une entrée obsolète est refusée à la lecture', HORS_ART)).toContain('obsolète');
    expect(legacyVocabIn('// enrobé en `ViewSet` par le shim `toViewSet`', HORS_ART)).toContain('shim');
    expect(legacyVocabIn('// le registre porte désormais le libellé', HORS_ART)).toContain('désormais');
    expect(legacyVocabIn('// DÉSORMAIS, la file appartient à la scène', HORS_ART)).toContain('désormais');
    for (const site of [
      '// ce point d’entrée ne sert plus qu’aux étapes déjà mintées',
      '// le SVG de catalogue n’est plus qu’une vignette de palette',
      "// `type` ci-dessus n'est plus qu'un libellé d'affichage",
      '// ces entrées ne sont plus que des déléguées',
      '// le registre ne porte plus que le libellé',
      '// ce backend ne sert plus que le décor',
      '// ce champ n’est désormais plus qu’un alias',
      '// la voie n’était plus qu’un repli',
    ])
      expect(legacyVocabIn(site, HORS_ART), site).toContain('ne … plus que');
  });

  it('faux positifs écartés : le COMPARATIF, le mot plus long, la locution et la citation VERBATIM ne sont pas « ne … plus que »', () => {
    expect(legacyVocabIn('// le SVG de catalogue est la vignette de palette', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// la cible n’est plus quelconque : elle est nommée', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// ce total n’est pas plus que la somme des parts', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// le pot ne rend jamais plus qu’il n’a reçu', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// il n’est plus que temps de clore la manche', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// « jusqu’à ce qu’il n’y ait plus qu’un seul joueur en jeu » (NADJ 16 l.17)', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// « le module n’est plus que du bruit » (2026-07-27)', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// « la cible est désormais à couvert » (NADJ 16 l.17)', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// la cible est désormais à couvert', HORS_ART)).toContain('désormais');
    // L'exclusion ne vaut que si elle RECOUVRE le match : hors guillemets, la même phrase est un site.
    expect(legacyVocabIn('// jusqu’à ce qu’il n’y ait plus qu’un seul joueur en jeu', HORS_ART)).toContain('ne … plus que');
  });

  it('des guillemets SANS réf ne font pas une citation : la tombale y reste un site, toutes familles', () => {
    expect(legacyVocabIn('// « jusqu’à ce qu’il n’y ait plus qu’un seul joueur en jeu »', HORS_ART)).toContain('ne … plus que');
    expect(legacyVocabIn('// « ce module n’est plus qu’un relais », puis la suite du commentaire (NADJ 16 l.17)', HORS_ART)).toContain('ne … plus que');
    expect(legacyVocabIn('// « enrobé par le shim `toViewSet` »', HORS_ART)).toContain('shim');
  });

  it('ÉTAT DE JEU au présent : un site de la forme, que seul le tag [entériné AAAA-MM-JJ] du MÊME commentaire neutralise (`scanLegacyVocab`, `ENTERINE_TAG_RX`)', () => {
    expect(scanLegacyVocab('x.ts', '// la case n’est plus qu’éclairée par la lune')).toHaveLength(1);
    expect(scanLegacyVocab('x.ts', '// la case n’est plus qu’éclairée par la lune [entériné 2026-09-26]')).toEqual([]);
  });

  it('cas planté : une CONSTANTE citée en commentaire est un site (le tiret bas n’est pas une frontière)', () => {
    expect(legacyVocabIn('// `LEGACY_KEY` nettoie les clés des versions antérieures', HORS_ART)).toContain('legacy');
  });

  it('cas planté : la coupure de ligne ne met pas la locution hors de portée', () => {
    expect(legacyVocabIn('/** ce point d’entrée ne sert\n *  plus qu’aux étapes mintées. */', HORS_ART)).toContain('ne … plus que');
    expect(legacyVocabIn('/** ce qui distingue une région n’est\n *  plus que ses alvéoles */', HORS_ART)).toContain('ne … plus que');
  });

  it('faux positifs écartés : l’IDENTIFIANT et le NOM DE FICHIER cités en commentaire ne sont pas des sites', () => {
    expect(legacyVocabIn('// `legacyVocabIn` rend les motifs portés par un commentaire', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// scanner `scanLegacyVocab` (motifs des commentaires)', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// stock nominatif : `legacyCodes.mjs`', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// Message du joueur par CAUSE de rejet (`ObsoleteCause`)', HORS_ART)).toEqual([]);
  });

  it('faux positif écarté : le mot dans une CHAÎNE n’est pas un commentaire (preuve TDD)', () => {
    expect(scanLegacyVocab('x.ts', "const mode = 'legacy';\nconst n = 1; // compteur")).toEqual([]);
  });

  it('hors périmètre mesuré : la quantité, le vocabulaire de JEU et la citation RAW ne sont pas des sites', () => {
    expect(legacyVocabIn('// à plus de 3 cases, la portée longue s’applique', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// remis à zéro à la fin du tour (LDB 13 l.106)', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// « le personnage était étourdi »', HORS_ART)).toEqual([]);
  });

  it('cas planté : le tag [entériné AAAA-MM-JJ] du MÊME commentaire neutralise la famille (preuve TDD)', () => {
    expect(scanLegacyVocab('x.ts', '// repli du stock legacy conservé')).toHaveLength(1);
    expect(scanLegacyVocab('x.ts', '// repli du stock legacy conservé [entériné 2026-08-23]')).toEqual([]);
  });

  it('cas planté : un commentaire neutre ne matche aucune famille (contrôle négatif)', () => {
    expect(legacyVocabIn('// Calcule le total des dégâts appliqués à la cible.', HORS_ART)).toEqual([]);
  });

  it('emplois VIVANTS écartés : la dépendance npm, la couture DEV Playwright, l’entrée de garde sans correspondance', () => {
    // Aucun de ces sites ne peut « mourir » : le mot n'y nomme pas un état révolu de CE dépôt.
    expect(legacyVocabIn('// dépendances inutilisées (knip) + majeures obsolètes (npm outdated), en issue', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// Simule un BOUTON de manette en passant par le shim DEV installé par `useGamepad`', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// le hook (vraie manette) ET le shim DEV (Playwright, `__wfrpPad`)', HORS_ART)).toEqual([]);
    expect(legacyVocabIn('// un motif de cette liste sans AUCUNE correspondance est une erreur (motif obsolète).', HORS_ART)).toEqual([]);
    // L'exclusion ne vaut que si elle RECOUVRE le match : le mot NU reste un site.
    expect(legacyVocabIn('// le shim `toViewSet` enrobe l’art partiel', HORS_ART)).toContain('shim');
    expect(legacyVocabIn('// une entrée obsolète est refusée à la lecture', HORS_ART)).toContain('obsolète');
  });

  it('aucun commentaire de src/** ni de scripts/** (tests compris) ne nomme l’ancien état (tolérance ZÉRO)', () => {
    const offenders: string[] = [];
    for (const { rel, text } of CORPUS) for (const x of scanLegacyVocab(rel, text)) offenders.push(`${rel}:${x.line} ${x.detail}`);
    expect(
      offenders,
      `Vocabulaire de l’ancien état — tuer le site (credo règle 1), ou le faire couvrir par un tag \`[entériné AAAA-MM-JJ]\` de l’utilisateur :\n${offenders.join('\n')}`,
    ).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// JSDOC ORPHELINE (#5177, #2955) et RENVOI DE LIGNE vers du code (#2962). Tolérance ZÉRO, sans stock.
// Formes couvertes et faux positifs : LITTÉRAUX ci-dessous (#828).
// ---------------------------------------------------------------------------------------------

describe('garde-fou commentaires — JSDoc orpheline (#5177, #2955)', () => {
  const lignes = (rel: string, src: string) => scanJsdocOrphelines(rel, src).map((x) => x.line);

  it('cas plantés : une JSDoc suivie, après des blancs seulement, d’une autre JSDoc ne documente rien', () => {
    expect(lignes('src/x.ts', 'const a = 1;\n/** Doc perdue. */\n/** Doc de f. */\nfunction f() {}')).toEqual([2]);
    // Un tag qui documente le symbole SUIVANT fait d'un bloc à `@typedef` une JSDoc ordinaire.
    expect(lignes('src/x.ts', 'const a = 1;\n/** @typedef {number} T @type {T} */\n/** Doc de f. */\nfunction f() {}')).toEqual([2]);
    expect(lignes('src/x.ts', 'const a = 1;\n/** Doc. @param {number} x @typedef {number} T */\n/** Doc de f. */\nfunction f() {}')).toEqual([2]);
    expect(lignes('src/x.ts', 'const a = 1;\n/** @property {number} x */\n/** Doc de f. */\nfunction f() {}')).toEqual([2]);
    // Un tag `@contrat` sans titre ne fait pas un bloc du contrat (`titreDuContrat`).
    expect(lignes('hotes/godot/pont/x.ts', 'const a = 1;\n/** @contrat */\n/** Doc de f. */\nfunction f() {}')).toEqual([2]);
    expect(lignes('scripts/x.mjs', 'import a from "a";\n/** Un. */\n/** Deux. */\n/** Trois. */\nexport const t = 1;')).toEqual([2, 3]);
    expect(lignes('src/x.ts', '// tête de ligne\n/** Perdue. */\n/** Doc. */\nexport const t = 1;')).toEqual([2]);
  });

  it('faux positifs écartés : le bloc d’EN-TÊTE du fichier, le code ou le commentaire de ligne entre deux, le bloc simple, le GDScript', () => {
    // Le bloc de DÉCLARATION déclare lui-même son symbole : `@typedef` (et ses `@property`), `@callback` (et sa signature), `@import`.
    expect(lignes('src/x.ts', 'const a = 1;\n/**\n * @typedef {{ x: number }} T\n */\n\n\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('scripts/x.mjs', 'const a = 1;\n/**\n * Résultat d’une mesure.\n * @typedef {object} T\n * @property {number} x\n */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('scripts/x.mjs', 'const a = 1;\n/** @callback C @param {string} x @returns {void} */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('scripts/x.mjs', "const a = 1;\n/** @import { X } from './x.mjs' */\n/** @typedef {X} Y */\n/** Doc de f. */\nfunction f() {}")).toEqual([]);
    // Le bloc du contrat se lit comme le lit `build-contrat-du-pont.mjs` : une ligne `@contrat <Titre>`, où qu’elle soit.
    expect(lignes('hotes/godot/pont/x.ts', 'const a = 1;\n/**\n * Texte libre.\n * @contrat Corps\n */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('src/x.ts', '/** En-tête du module. */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('scripts/x.mjs', '#!/usr/bin/env node\n\n/** En-tête. */\n/** Doc. */\nexport const t = 1;')).toEqual([]);
    expect(lignes('src/x.ts', 'const a = 1;\n/** Doc de b. */\nconst b = 2;\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('src/x.ts', 'const a = 1;\n/** Doc. */\n// note de ligne\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('src/x.ts', 'const a = 1;\n/* bloc simple */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('hotes/godot/pont/x.ts', 'const a = 1;\n/**\n * @contrat Corps d’un combattant\n * Bloc libre.\n */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('src/hote/x.ts', 'const a = 1;\n/** @contrat En-tête */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('src/x.ts', 'const a = 1;\nconst s = "/** pas un commentaire */";\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('hotes/godot/projet/scripts/x.gd', '## En-tête.\nvar a := 1\n## Doc.\n## Doc de f.\nfunc f():\n\tpass')).toEqual([]);
  });

  it('aucune JSDoc orpheline dans src/** ni scripts/** (tolérance ZÉRO)', () => {
    const offenders: string[] = [];
    for (const { rel, text } of CORPUS) for (const x of scanJsdocOrphelines(rel, text)) offenders.push(`${rel}:${x.line} ${x.detail}`);
    expect(offenders, `JSDoc orpheline(s) — la rattacher à son symbole ou la supprimer :\n${offenders.join('\n')}`).toEqual([]);
  });
});

describe('garde-fou commentaires — renvoi de ligne vers du code (#2962)', () => {
  const nb = (rel: string, src: string) => scanRenvoisDeLigne(rel, src).length;

  it('cas plantés : fichier de code + numéro de ligne, plage comprise, quel que soit le fichier visé', () => {
    expect(nb('src/x.ts', '// voir src/noyau/partyFlow.ts:767')).toBe(1);
    expect(nb('src/x.ts', '// voir `combatFlow.ts:521-540` puis store.ts:12')).toBe(2);
    expect(nb('src/x.ts', '/** cf. scripts/guards/lib/stock.mjs:40,\n *  et vendor/three/OrbitControls.js:9 */')).toBe(2);
    expect(nb('src/x.ts', '// fichier disparu : src/gameIso/IsoStage.tsx:257')).toBe(1);
    expect(nb('src/x.mts', '// a.mts:1 b.cts:2 c.mjs:3 d.cjs:4 e.jsx:5 f.js:6 g.gd:7')).toBe(7);
    // Toute notation du numéro après un fichier de code : back-tick, espace, ancre d'URL, abréviation ou mot de ligne.
    for (const site of [
      '// voir `src/noyau/combatFlow.ts`:3870',
      '// voir combatFlow.ts :3870',
      '// voir src/noyau/combatFlow.ts l.3870',
      '// voir `src/noyau/creation/brouillon.ts` l.284-308',
      '// voir combatFlow.ts, l. 3870',
      '// voir combatFlow.ts (l.3870)',
      '// voir ~combatFlow.ts l.4048',
      '// voir combatFlow.ts ligne 3870',
      '// voir combatFlow.ts lignes 3870-3875',
      '// https://github.com/o/r/blob/main/src/noyau/combatFlow.ts#L3870',
      '/** `nightBands.ts` l.104/115/116 et\n *  `cascade.ts` l.57 */',
    ]) expect(nb('src/x.ts', site), site).toBeGreaterThan(0);
    expect(nb('src/x.ts', '/** `nightBands.ts` l.104/115/116 et\n *  `cascade.ts` l.57 */')).toBe(2);
    expect(nb('hotes/godot/projet/scripts/x.gd', '# voir combat.gd:42\nvar t := "combat.gd:42"')).toBe(1);
  });

  it('faux positifs écartés : la réf de RÈGLE, le document, le symbole, l’extension plus longue et la chaîne', () => {
    expect(nb('src/x.ts', '// LDB 41 l.142, MDG 15 l.378')).toBe(0);
    expect(nb('src/x.ts', '// Amphibie (LDB 85 l.21, VERBATIM du desc), `magic.ts` lit sa ligne de règle EDOC 13 l.270')).toBe(0);
    expect(nb('src/x.ts', '// voir docs/raw/4e/combat.md l.12 et donnees.json ligne 3')).toBe(0);
    expect(nb('src/x.ts', '// `src/geometry/iso.ts` : 0 au sud-est, `formule.ts` : 3044 arêtes')).toBe(0);
    expect(nb('src/x.ts', '// `combatFlow.ts` lignes de code, `a.ts`#ancre')).toBe(0);
    expect(nb('src/x.ts', '// voir docs/architecture.md:12 et donnees.json:3')).toBe(0);
    expect(nb('src/x.ts', '// `remplacerLeHeros` (`src/noyau/partyFlow.ts`)')).toBe(0);
    expect(nb('src/x.ts', '// le type x.tsxy:3 et x.tsxy l.3')).toBe(0);
    expect(nb('src/x.ts', 'const s = "src/noyau/partyFlow.ts:767";')).toBe(0);
  });

  it('aucun renvoi de ligne vers du code dans src/** ni scripts/** (tolérance ZÉRO)', () => {
    const offenders: string[] = [];
    for (const { rel, text } of CORPUS) for (const x of scanRenvoisDeLigne(rel, text)) offenders.push(`${rel}:${x.line} ${x.detail}`);
    expect(offenders, `Renvoi(s) de ligne — renvoyer au SYMBOLE, une ligne dérive :\n${offenders.join('\n')}`).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// BASELINE NOMINATIVE du canal non bloquant (familles 3 et 4). Les sites déjà tranchés se déclarent
// par FICHIER + ANCRE de texte dans `scripts/guards/lib/decisions-baseline.json` ; le détecteur les
// range à part pour que la ligne NOUVELLE saute aux yeux, et signale toute entrée qui ne matche plus
// rien dans les fichiers scannés.
// ---------------------------------------------------------------------------------------------

describe('baseline nominative des signaux de commentaires (#136, 2026-08-03)', () => {
  const ENTREE = {
    fichier: 'src/fixture.ts',
    motif: 'citation justifiée',
    ancre: '// Cumul le plus fort seul',
    raison: 'citation du titre du passage',
    date: '2026-08-03',
  };
  const AUTRE_LIGNE = '// notre arbitrage : double le DR';
  const SCANNE = new Map([[ENTREE.fichier, `${ENTREE.ancre}\n${AUTRE_LIGNE}`]]);
  const SIGNAL_CONNU = { file: ENTREE.fichier, line: 1, detail: `[arbitrage X] ${ENTREE.ancre}` };
  const SIGNAL_NEUF = { file: ENTREE.fichier, line: 2, detail: `[arbitrage X] ${AUTRE_LIGNE}` };

  it('range le signal qui porte l’ancre et conserve le diagnostic du signal voisin', () => {
    const v = partitionBaseline([SIGNAL_CONNU, SIGNAL_NEUF], [ENTREE], SCANNE);
    expect(v.nouveaux).toEqual([SIGNAL_NEUF]);
    expect(v.connus).toEqual([{ finding: SIGNAL_CONNU, entry: ENTREE }]);
    expect(v.perimees).toEqual([]);
    expect(formatBaselineReport(v)).toEqual([
      'NOUVEAU : 1 signal(aux) hors baseline — traiter ou justifier :',
      `  ${SIGNAL_NEUF.file}:${SIGNAL_NEUF.line} ${SIGNAL_NEUF.detail}`,
      'BASELINE (intentionnel) : 1 site(s)',
      `  ${ENTREE.fichier} — ${ENTREE.motif} (${ENTREE.date}) : ${ENTREE.raison}`,
    ]);
  });

  it('refuse les admissions qui se recouvrent et maintient le hardcode hors baseline', () => {
    const hardcode = { ...SIGNAL_CONNU, detail: '[hardcode réactif par-nom]', horsBaseline: true } as const;
    const v = partitionBaseline([hardcode, SIGNAL_CONNU], [ENTREE], SCANNE);
    expect(v.nouveaux).toEqual([hardcode]);
    expect(v.connus).toEqual([{ finding: SIGNAL_CONNU, entry: ENTREE }]);
    const recouvrement = { ...ENTREE, motif: 'recouvrement' };
    const ambigu = partitionBaseline([SIGNAL_CONNU], [ENTREE, recouvrement], SCANNE);
    expect(ambigu).toEqual({ nouveaux: [SIGNAL_CONNU], connus: [], perimees: [ENTREE, recouvrement] });
  });

  it('la péremption ne se conclut que sur les fichiers scannés', () => {
    const v = partitionBaseline([], [ENTREE], new Map([['src/noyau/partie.ts', '']]));
    expect(v.perimees).toEqual([]);
    expect(formatBaselineReport(v)).toEqual([]);
  });

  it('les sept signaux réels ont chacun leur ancre et le rappel conserve ses groupes', () => {
    const entrees = loadDecisionsBaseline();
    const textes = new Map(entrees.map(({ fichier }) => [fichier, readFileSync(join(ROOT, fichier), 'utf8')]));
    const signaler = (fichier: string, texte: string) => [...scanRawClaims(fichier, texte), ...scanDecisionClaims(fichier, texte)]
      .map((f) => ({ ...f, file: fichier }));
    const signaux = [...textes].flatMap(([fichier, texte]) => signaler(fichier, texte));
    const verdict = partitionBaseline(signaux, entrees, textes);
    expect(verdict.nouveaux).toEqual([]);
    expect(verdict.perimees).toEqual([]);
    expect(verdict.connus).toHaveLength(7);
    expect(formatBaselineReport(verdict)).toHaveLength(1 + 5);

    const fichier = 'src/engine/magic.ts';
    const texte = textes.get(fichier)!;
    const entree = entrees.find((e) => e.fichier === fichier)!;
    const porte = verdict.connus.find(({ entry }) => entry === entree)!.finding;
    const lignes = texte.split('\n');
    const juger = (source: string) => partitionBaseline(signaler(fichier, source), entrees, new Map([[fichier, source]]));
    const insere = juger(`\n${texte}`);
    expect(insere).toEqual({ nouveaux: [], connus: [{ finding: { ...porte, line: porte.line + 1 }, entry: entree }], perimees: [] });

    const index = porte.line - 1;
    const double = [...lignes.slice(0, porte.line), lignes[index], ...lignes.slice(porte.line)].join('\n');
    expect(signaler(fichier, double)).toEqual([porte]);
    expect(juger(double)).toEqual({ nouveaux: [porte], connus: [], perimees: [entree] });

    const reecrit = lignes.map((ligne, i) => i === index ? `${ligne} éditée` : ligne).join('\n');
    const perime = juger(reecrit);
    expect(perime.nouveaux).toHaveLength(1);
    expect(perime.connus).toEqual([]);
    expect(perime.perimees).toEqual([entree]);
    expect(formatBaselineReport(perime)).toContain(
      `baseline périmée — purger l'entrée : ${fichier} — ${entree.motif} (${entree.date}) — ancre « ${entree.ancre} »`,
    );

    expect(juger(lignes.filter((_, i) => i !== index).join('\n'))).toEqual({ nouveaux: [], connus: [], perimees: [entree] });
  });

  it('nomme chaque ancre périmée lorsque le fichier et le motif sont communs', () => {
    const fichier = 'scripts/docs/lib/structures-lexique.mts';
    const entrees = loadDecisionsBaseline().filter((e) => e.fichier === fichier);
    const verdict = partitionBaseline([], entrees, new Map([[fichier, '']]));
    const rapport = formatBaselineReport(verdict);
    expect(new Set(rapport).size).toBe(3);
    for (const e of entrees) expect(rapport.some((ligne) => ligne.endsWith(`« ${e.ancre} »`))).toBe(true);
  });

  it('la baseline LIVRÉE est bien formée : 5 champs, date ISO, fichier existant', () => {
    const sites = loadDecisionsBaseline();
    expect(DECISIONS_BASELINE_PATH.replace(/\\/g, '/')).toContain('scripts/guards/lib/decisions-baseline.json');
    expect(sites.length).toBeGreaterThan(0);
    for (const e of sites) {
      expect(typeof e.fichier, JSON.stringify(e)).toBe('string');
      expect(e.motif, JSON.stringify(e)).toBeTruthy();
      expect(e.ancre, JSON.stringify(e)).toBeTruthy();
      expect(e.raison, JSON.stringify(e)).toBeTruthy();
      expect(e.date, JSON.stringify(e)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(statSync(join(ROOT, e.fichier)).isFile(), `${e.fichier} introuvable`).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// CLIQUET famille 4 dans les FICHIERS DE TEST. La suite refuse les signaux hors des sites
// déclarés ci-dessous et les entrées sans signal propre (`partitionBaseline`).
// ---------------------------------------------------------------------------------------------

/** Sites de test tolérés, PAR FICHIER + ANCRE : tout autre signal famille 4 dans un test bloque, et
 *  une entrée dont le site ne matche plus se purge (liste NON décroissante : une entrée neuve s'y
 *  admet). Chaque entrée cite la SOURCE du verbatim — sans elle, la revendication n'est qu'une
 *  évaluation d'ingénierie. */
const TEST_DECISION_SITES: BaselineEntry[] = [
  {
    fichier: 'src/data/schemas/defs-scenes/projet-schema.test.ts',
    motif: 'identité requise d’un projet (#1552)',
    ancre: "// #1552 — arbitrage utilisateur 2026-08-31 (AskUser, verbatim choisi) : « Un projet se NOMME",
    raison:
      'verbatim utilisateur du 2026-08-31 (AskUserQuestion, option choisie) cité en toutes lettres dans le MÊME commentaire (« Un projet se NOMME avant d’être enregistré (Recommandé) »), consigné au ticket #1552 : c’est lui qui rend `id`/`label`/`versionContenu` REQUIS. Site UNIQUE de cette citation dans les tests — les autres sites du lot (migration, bibliothèque, éditeur) y RENVOIENT au lieu de la recopier.',
    date: '2026-08-31',
  },
];

describe('cliquet : revendications d’autorité dans les fichiers de test (#136, famille 4)', () => {
  it('aucun site famille 4 dans src/**/*.test.ts(x) hors liste nominative, et aucune entrée périmée', () => {
    const findings: { file: string; line: number; detail: string }[] = [];
    const textesScannes = new Map<string, string>();
    for (const { rel, text } of TESTS_SRC()) {
      textesScannes.set(rel, text);
      for (const x of scanDecisionClaims(rel, text)) findings.push({ file: rel, line: x.line, detail: x.detail });
    }
    const v = partitionBaseline(findings, TEST_DECISION_SITES, textesScannes);
    expect(
      v.nouveaux.map((f) => `${f.file}:${f.line} ${f.detail}`),
      'Revendication(s) d’autorité dans un test, hors liste nominative : reformuler en constat d’ingénierie (comportement + réf nue), ou faire valider le verbatim par l’utilisateur.',
    ).toEqual([]);
    expect(
      v.perimees.map((e) => `${e.fichier} — ${e.motif}`),
      'Entrée(s) de la liste nominative sans site correspondant : purger.',
    ).toEqual([]);
  });
});
