// Mécanique de scan du garde-fou commentaires (#136, AGENTS.md règle 6).
// Module ESM pur, exécutable par `node` nu (pas de tsx/TS) — consommé par
// src/comment-poison-guard.test.ts, `scripts/git-hooks/pre-commit.mjs` et `scripts/hooks/poison-postcheck.mjs`.
// Les listes d'exceptions/baselines restent DONNÉES DE POLICY dans le test (ex. EXCUSE_GUARD_ACTIVE) ;
// ici ne vit QUE la mécanique de détection (extraction de commentaires, familles de regex, matching).
//
// CE MODULE EST LUI-MÊME SCANNÉ (#828) — les gardes sont soumises à la règle qu'elles font respecter.
// Un détecteur se spécifie donc par ses TESTS, pas par sa prose : les formes couvertes et les faux
// positifs écartés sont plantés en LITTÉRAUX DE CHAÎNE dans `src/comment-poison-guard.test.ts`, que
// `extractComments` ignore par construction (il ne lit que les commentaires). Aucun marqueur
// d'échappement, aucune liste d'exception : le mécanisme n'est pas transposable ailleurs, puisqu'il
// ne consiste qu'à ne pas ÉCRIRE le motif dans un commentaire.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { allAbbrAlternation } from '../../raw/_lib.mjs';
import { EXTENSIONS_DE_SCRIPT } from './dialecte.mjs';
import { estRetenu, readCorpus, sAppliqueA } from './sourceCorpus.mjs';
import { RACINES_PRESENTES } from './racinesPresentes.mjs';
import { porteDeTousLesProjets } from './porteDesProjets.mjs';
import { lexemesGdscript } from './gdscript.mjs';
import { positionsDesAncres } from './stock.mjs';

const EXTENSION_GDSCRIPT = '.gd';
const estGdscript = (rel) => String(rel).endsWith(EXTENSION_GDSCRIPT);

/** PÉRIMÈTRE DES GARDES — SOURCE UNIQUE des trois portes anti-poison (suite Vitest, pre-commit, hook
 *  au stylo) et du corpus des gardes qui balaient l'arbre (`corpusDesGardes`). Un fichier hors de ce
 *  périmètre n'est lu par aucune ; un fichier dedans l'est par toutes, tests compris (le poison écrit
 *  dans un test est du poison). Ses racines : `scripts`, et chaque racine des zones que l'arbre porte
 *  (`RACINES_PRESENTES`), un corpus vide levant (`readCorpus`) ; ses extensions sont celles des scripts
 *  JS et TS et celle du GDScript. */
export const PERIMETRE_DES_GARDES = Object.freeze({
  racines: Object.freeze([...RACINES_PRESENTES, 'scripts']),
  extensions: Object.freeze([...EXTENSIONS_DE_SCRIPT, EXTENSION_GDSCRIPT]),
  tests: true,
});

/** Le corpus du périmètre des gardes (`readCorpus`, mémoïsé : même tableau à chaque appel), projets compris (porte des
 *  projets, #5037). */
export const corpusDesGardes = () =>
  readCorpus(PERIMETRE_DES_GARDES.racines, { exts: PERIMETRE_DES_GARDES.extensions, tests: PERIMETRE_DES_GARDES.tests, porte: porteDeTousLesProjets });

/** Le corpus des gardes en dialecte TypeScript ou JavaScript, celui que lisent les gardes qui l'analysent
 *  (`analyserCorpus`). */
export const corpusTypeScriptDesGardes = () => corpusDesGardes().filter((f) => !estGdscript(f.rel));

/** Les commentaires du fichier `rel`, de contenu `contenu`, via `lexemesGdscript` pour le GDScript
 *  et `extractComments` pour les autres chemins.
 * @param {string} rel @param {string} contenu @returns {Comment[]} */
export function commentairesDe(rel, contenu) {
  return estGdscript(rel) ? lexemesGdscript(contenu).commentaires : extractComments(contenu);
}

/** Le fichier est-il dans le périmètre des gardes ? Sous l'une des racines, et retenu par le corpus
 *  (`estRetenu`) : la porte au fichier et le corpus ne diffèrent pas.
 * @param {string} cheminRelatifOuAbsolu @returns {boolean} */
export function estFichierScanne(cheminRelatifOuAbsolu) {
  const p = String(cheminRelatifOuAbsolu).replace(/\\/g, '/');
  const { racines, extensions, tests } = PERIMETRE_DES_GARDES;
  if (!estRetenu(p, { exts: extensions, tests })) return false;
  return racines.some((d) => p === d || p.startsWith(`${d}/`) || p.includes(`/${d}/`));
}

/** L'outillage de QC : les fichiers sous `scripts/qc/`, où les formes de l'art (jetons, gammes, vues,
 *  dégradés) se lisent quel que soit leur sens. Seule écriture de cet ensemble du dépôt.
 * @param {string} rel chemin POSIX depuis la racine @returns {boolean} */
export const estOutillageDeQc = (rel) => rel.startsWith('scripts/qc/');

/**
 * @typedef {{ text: string, line: number, start: number, end: number }} Comment
 * Commentaire extrait, délimiteurs inclus. Les lignes `//` consécutives sur des lignes sources
 * adjacentes sont FUSIONNÉES en un seul commentaire logique (un tag porté sur la ligne suivante
 * neutralise l'excuse de la ligne précédente, comme le lirait un humain).
 * `start`/`end` sont les OFFSETS dans la source d'origine (`[start, end)`, groupe fusionné compris) :
 * ils donnent son inverse à l'extraction — `codeSeul` blanchit ces spans pour rendre le CODE seul.
 */

/**
 * Blanchit les MARQUEURS DE CONTINUATION en tête de ligne d'un commentaire (`*` d'un bloc, `//` d'une
 * suite de lignes fusionnées). Ils séparent deux mots exactement comme une espace : sans ce passage,
 * toute famille dont le motif exige une espace entre ses mots rate la phrase COUPÉE à cet endroit,
 * alors qu'elle la détecte sur une seule ligne (angle mort mesuré 2026-08-03 sur la famille 4 ; les
 * formes couvertes sont plantées en LITTÉRAUX dans `src/comment-poison-guard.test.ts`).
 * Chaque marqueur est remplacé par le MÊME nombre d'espaces et les `\n` sont conservés : les index de
 * match — donc `matchLine` et `excerptAt` — restent exacts au caractère près.
 * @param {string} text @returns {string}
 */
function blankContinuations(text) {
  const lignes = text.split('\n');
  for (let i = 1; i < lignes.length; i++) {
    const m = /^[ \t]*(?:\*+\/?|\/\/+)[ \t]*/.exec(lignes[i]);
    if (m && m[0]) lignes[i] = ' '.repeat(m[0].length) + lignes[i].slice(m[0].length);
  }
  return lignes.join('\n');
}

// Un `/` ouvre un littéral de regex quand ce qui le précède attend une VALEUR (opérateur, ouvrante,
// mot-clé) ; après un identifiant, un nombre ou une fermante, c'est une division. Liste STRICTE :
// hors d'elle, on retombe sur le balayage ordinaire, jamais sur un saut à l'aveugle.
const AVANT_VALEUR = /[=(,:[!&|?{};+\-*%~^<>]$/;
const MOTS_AVANT_VALEUR = /\b(return|typeof|instanceof|in|of|new|delete|void|case|do|else|yield|await)$/;

/** @param {string} src @param {number} i @returns {boolean} */
function estDebutRegex(src, i) {
  // `/>` FERME une balise JSX auto-fermante (`<F attr={x} />`) : le `}` qui la précède attend
  // pourtant une valeur, et sans cette sortie le balayage sauterait la fin de la ligne,
  // commentaire compris. Un littéral `/>/`, lui, se balaie
  // caractère à caractère comme du code ordinaire : sans guillemet, il n'a rien à désynchroniser.
  if (src[i + 1] === '>') return false;
  let j = i - 1;
  while (j >= 0 && (src[j] === ' ' || src[j] === '\t' || src[j] === '\n' || src[j] === '\r')) j--;
  if (j < 0) return true;
  // `++` / `--` DOUBLÉS : post-incrément suivi d'une DIVISION (`a++ / 2`), jamais une regex. Le
  // simple `+`/`-` reste, lui, un opérateur qui attend une valeur.
  if ((src[j] === '+' || src[j] === '-') && src[j - 1] === src[j]) return false;
  const avant = src.slice(Math.max(0, j - 11), j + 1);
  return AVANT_VALEUR.test(avant) || MOTS_AVANT_VALEUR.test(avant);
}

/** Index APRÈS le `/` fermant d'un littéral de regex ouvert en `i`, ou `-1` si la ligne se termine
 *  avant (donc : pas un littéral de regex — le balayage ordinaire reprend la main).
 *  @param {string} src @param {number} i @returns {number} */
function finRegex(src, i) {
  let j = i + 1;
  let classe = false;
  while (j < src.length && src[j] !== '\n') {
    const c = src[j];
    if (c === '\\') {
      j += 2;
      continue;
    }
    if (c === '[') classe = true;
    else if (c === ']') classe = false;
    else if (c === '/' && !classe) return j + 1;
    j++;
  }
  return -1;
}

/**
 * Extrait tous les commentaires (lignes `//` et blocs) d'un source TS/TSX, en ignorant le contenu
 * des chaînes ('…', "…", `…`) — une occurrence dans une chaîne ou un littéral de scénario n'est
 * PAS un commentaire. Heuristique volontairement simple : suffisante pour du TypeScript/TSX
 * standard, pas un vrai lexer.
 * @param {string} src
 * @returns {Comment[]}
 */
export function extractComments(src) {
  const raw = [];
  let i = 0;
  let line = 1;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch === '\n') {
      line++;
      i++;
      continue;
    }
    if (ch === '/' && src[i + 1] === '/') {
      const startLine = line;
      let j = i + 2;
      while (j < n && src[j] !== '\n') j++;
      raw.push({ kind: 'line', text: src.slice(i, j), line: startLine, start: i, end: j });
      i = j;
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      const startLine = line;
      let j = i + 2;
      while (j < n && !(src[j] === '*' && src[j + 1] === '/')) {
        if (src[j] === '\n') line++;
        j++;
      }
      j = Math.min(j + 2, n);
      raw.push({ kind: 'block', text: src.slice(i, j), line: startLine, start: i, end: j });
      i = j;
      continue;
    }
    // Littéral d'EXPRESSION RÉGULIÈRE : ses guillemets ne sont pas des chaînes. Sans ce saut, un
    // motif comme `("[^"]*"|…)` désynchronise le balayage de chaînes et TOUT le reste du fichier
    // devient invisible aux gardes.
    if (ch === '/' && estDebutRegex(src, i)) {
      const fin = finRegex(src, i);
      if (fin > 0) {
        i = fin;
        continue;
      }
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < n && src[j] !== quote) {
        if (src[j] === '\\') {
          j++;
          if (src[j] === '\n') line++;
          j++;
          continue;
        }
        if (src[j] === '\n') line++;
        j++;
      }
      i = Math.min(j + 1, n);
      continue;
    }
    i++;
  }

  // Fusion des `//` consécutifs (lignes sources adjacentes, sans code entre eux) : un seul
  // commentaire logique — sinon un tag `[entériné …]` posé sur la ligne suivante ne « couvrirait »
  // jamais l'excuse énoncée sur la ligne précédente.
  const merged = [];
  let k = 0;
  while (k < raw.length) {
    const cur = raw[k];
    if (cur.kind === 'line') {
      let text = cur.text;
      let endLine = cur.line;
      let end = cur.end;
      let m = k + 1;
      while (m < raw.length && raw[m].kind === 'line' && raw[m].line === endLine + 1) {
        text += '\n' + raw[m].text;
        endLine = raw[m].line;
        end = raw[m].end;
        m++;
      }
      merged.push({ text: blankContinuations(text), line: cur.line, start: cur.start, end });
      k = m;
    } else {
      merged.push({ text: blankContinuations(cur.text), line: cur.line, start: cur.start, end: cur.end });
      k++;
    }
  }
  return merged;
}

/**
 * INVERSE d'`extractComments` : la source privée de ses commentaires, le CODE seul. Chaque span de
 * commentaire est BLANCHI (caractères remplacés par des espaces, `\n` conservés) — la longueur et la
 * numérotation des lignes sont donc identiques à la source, un `fichier:ligne` calculé sur le rendu
 * vaut pour l'original. SOCLE des gardes qui traquent une forme dans le CODE et pas dans la prose
 * (`src/portable-paths-guard.test.ts` : une graphie de chemin CITÉE en JSDoc documente, elle ne casse
 * aucune machine ; le même littéral dans une expression, si).
 * @param {string} src @returns {string}
 */
export function codeSeul(src) {
  let out = '';
  let pos = 0;
  // `extractComments` rend ses spans dans l'ordre de la source et sans recouvrement.
  for (const c of extractComments(src)) {
    out += src.slice(pos, c.start) + src.slice(c.start, c.end).replace(/[^\n]/g, ' ');
    pos = c.end;
  }
  return out + src.slice(pos);
}

/** Ligne absolue (1-based) d'un index de match DANS `comment.text`.
 * @param {Comment} comment @param {number} matchIndex @returns {number} */
export function matchLine(comment, matchIndex) {
  return comment.line + comment.text.slice(0, matchIndex).split('\n').length - 1;
}

/** Extrait de contexte lisible autour d'un match (une ligne, tronquée).
 * @param {Comment} comment @param {number} matchIndex @returns {string} */
export function excerptAt(comment, matchIndex) {
  const lineStart = comment.text.lastIndexOf('\n', matchIndex) + 1;
  let lineEnd = comment.text.indexOf('\n', matchIndex);
  if (lineEnd < 0) lineEnd = comment.text.length;
  return comment.text.slice(lineStart, lineEnd).trim().slice(0, 140);
}

// ---------------------------------------------------------------------------------------------
// Famille 1 — PIERRE TOMBALE (AGENTS.md règle 6). Tolérance ZÉRO, pas d'exception.
// ---------------------------------------------------------------------------------------------

// Bâti via String.fromCharCode (pas un caractère back-tick littéral dans CE fichier) : un back-tick
// littéral serait lu par les outils qui parsent ce module comme un template string et désynchroniserait
// le reste du fichier.
const BT = String.fromCharCode(96);
const CODE_TOMBSTONE_RETIRE_RX = new RegExp(
  '(ancien\\w*|' + BT + '[^' + BT + ']+' + BT + '|«[^»]+»)[\\s\\S]{0,200}?a été (retiré|supprimé|renommé)',
  'i',
);
// #1728 · #1759

// Apostrophe (droite ou typographique), bâtie par ÉCHAPPEMENT : aucun caractère apostrophe littéral
// dans les motifs de ce fichier, qui déséquilibrerait le balayage de chaînes d'`extractComments`.
const APOS = '[\\u0027\\u2019]';
// Négation TEMPORELLE (adverbe de cessation, jamais celui de simple absence) suivie d'un artefact de
// CODE nommé : forme que les familles voisines laissent passer (ni parenthèse, ni tiret, ni participe
// passé) — mutation mesurée 2026-07-30, une tombale de cette forme laissait la suite entièrement verte.
// Le complément doit nommer un artefact de code : le même tour de phrase sur une ressource de JEU (une
// place libre, une provision, un souffle) décrit un état de partie VIVANT, pas du code disparu — d'où
// le vocabulaire fermé ci-dessous, et le lookahead qui interdit d'attraper un mot plus long.
// Formes couvertes et faux positifs écartés : LITTÉRAUX dans `src/comment-poison-guard.test.ts`.
const DEAD_ARTIFACT_NOUN =
  '(?:entrée|applier|handler|hook|repli|fallback|bouton|ancre|drapeaux|drapeau|flag|champ|propriété' +
  '|paramètre|argument|branche|module|registre|wrapper|alias|surcharge|mode|slot|méthode|fonction)';
// Espace INTER-MOTS tolérant le retour à la ligne d'un commentaire : le marqueur de continuation
// (`*` d'un bloc, `//` d'une suite de lignes fusionnées) sépare les mots aussi bien qu'une espace —
// sans lui, la même tombale échappait à la garde selon l'endroit où l'auteur avait coupé sa phrase.
const GAP = '[\\s*/]{1,24}';
const NO_MORE_ARTIFACT_RX = new RegExp(
  '\\bn' + APOS + '(?:a|ont)' + GAP + 'plus' + GAP + 'd(?:e' + GAP + '|' + APOS + ')' +
    DEAD_ARTIFACT_NOUN + 's?(?![\\wÀ-ÿ])',
  'i',
);
// Le passé nostalgique nomme un état que le lecteur ne peut plus ouvrir, quel que soit son sujet :
// aucune restriction de vocabulaire n'est nécessaire ici (locution sans emploi de jeu).
const OF_YORE_RX = new RegExp('\\bd' + APOS + 'antan\\b', 'i');

// #2057
const NO_MORE_CODE_RX = new RegExp(
  '\\bn(?:' + APOS + '|e' + GAP + ')(?:est|sont)' + GAP + 'plus' + GAP + 'du' + GAP + 'code\\b',
  'i',
);

// #2057
const NO_MORE_HERE_RX = new RegExp(
  '\\bn(?:' + APOS + '|e' + GAP + ')(?:est|sont|vit|vivent)' + GAP + 'plus' + GAP + 'ici\\b',
  'i',
);

// Le DÉPART d'un artefact de code : le passé composé du verbe de départ, collé à un artefact
// BACK-TICKÉ — sujet juste avant, ou complément juste après. Le lecteur y apprend d'où l'artefact
// est parti, jamais ce qu'il est. Population mesurée 2026-09-22 sur `src/**`+`scripts/**` (#1343) :
// 25 commentaires pour le verbe nu ; ses 4 sites back-tickés, tous des tombales, reformulés du même
// geste. Hors artefact back-tické, la forme reste HORS famille (angle mort déclaré à l'en-tête du test).
// Formes couvertes et faux positifs écartés : LITTÉRAUX dans `src/comment-poison-guard.test.ts`.
const QUITTE = '(?:a|ont)' + GAP + 'quitt[ée]e?s?(?![\\wÀ-ÿ])';
const TICKED = BT + '[^' + BT + '\\n]+' + BT;
const LEFT_ARTIFACT_RX = new RegExp(
  '(?:' + TICKED + GAP + QUITTE + '|\\b' + QUITTE + GAP + TICKED + ')',
  'i',
);

// Le RAPPEL D'ANCIEN ÉTAT le plus courant du dépôt : la locution de cessation suivie d'un artefact
// de CODE nommé, sans négation verbale (« … — plus de X », « (plus de X en dur) »). Même exigence
// que la famille voisine : le complément doit nommer un artefact de code, jamais une ressource de
// JEU (un pion, un créneau, un marqueur d'affichage), d'où le vocabulaire FERMÉ ci-dessous.
// Population mesurée 2026-08-23 sur `src/**`+`scripts/**` hors tests ; formes couvertes et faux
// positifs écartés : LITTÉRAUX dans `src/comment-poison-guard.test.ts`.
const CODE_ARTIFACT_NOUN =
  '(?:name-match|if-chain|hook-fonction|regex|liste|littéra(?:l|ux)|chaîne|clé|copie|doublon|parsing' +
  '|prédicat|dispatch|ternaire|hack|tableau|table|record|map|devinette|garde|gate|planner|match' +
  '|handler|hook|repli|fallback|bouton|ancre|drapeaux|drapeau|flag|champ|branche|module|registre' +
  '|entrée|helper|conversion|set|fsm|applier|wrapper|alias|surcharge|slot|méthode|fonction' +
  '|propriété|paramètre|argument|mode)';
// Locutions de QUANTITÉ et de COMPARAISON (« en plus de », « d'autant plus de », « pas plus de … que »)
// et le renvoi documentaire (« plus de détails dans … », dont le complément n'est pas un artefact) :
// écartés STRUCTURELLEMENT, jamais par liste de sites.
const QUANTITE_AVANT =
  '(?<!(?:\\ben|\\bde|\\bnon|\\bau|autant|beaucoup|peu|bien|toujours|encore|tant|jamais|guère|pas)[\\s*/]{1,24})';
// #1686 : le qualificatif de révolu NU, suivi d'un identifiant de CODE qui CLÔT la ligne — forme
// d'annotation en fin d'assertion ou de littéral, que les deux familles voisines laissaient passer
// (l'une exige la parenthèse, l'autre le préfixe à tiret). Deux discriminants cumulés : la cible
// ressemble à du code (back-ticks, tiret/souligné interne, identifiant chameau, nom de fichier) et
// rien ne la suit sur la ligne — un complément de phrase ferait retomber le mot dans son sens
// courant (« un format lisible », « le propriétaire précédent »). Casse SIGNIFICATIVE : le
// discriminant chameau n'existe que si la majuscule interne compte.
// Formes couvertes et faux positifs écartés : LITTÉRAUX dans `src/comment-poison-guard.test.ts`.
const IDENT_CODE =
  '(?:' + BT + '[\\w./-]+' + BT +
  '|[A-Za-zÀ-ÿ][\\wÀ-ÿ]*[-_][\\wÀ-ÿ]+(?:[-_][\\wÀ-ÿ]+)*' +
  '|[a-zà-ÿ]+[A-Z][\\w]*' +
  '|[\\w-]+\\.[jt]sx?' +
  ')';
const ANCIEN_IDENT_EOL_RX = new RegExp(
  '\\b[Aa]ncien(?:ne|s|nes)?\\s+' + IDENT_CODE + '[ \\t]*(?:\\*+/)?[ \\t]*$',
  'm',
);
// ANGLE MORT MESURÉ (#1728, 2026-09-14) : le QUANTIFIEUR de vacuité est EXCLU de la famille. Mesure
// sur `src/**`+`scripts/**` : 120 sites, presque tous des CONTRATS AU PRÉSENT, qui disent ce que le code
// refuse par conception, quand la locution de cessation, en incise, rappelle un ÉTAT RÉVOLU. Deux
// sens, deux formes ; la forme exclue est plantée en LITTÉRAL dans `src/comment-poison-guard.test.ts`.
const NAMED_ARTIFACT_TOMBSTONE_RX = new RegExp(
  QUANTITE_AVANT + '\\bplus' + GAP + 'd(?:e' + GAP + '|' + APOS + ')' +
    CODE_ARTIFACT_NOUN + 's?(?![\\wÀ-ÿ-])(?!' + GAP + 'que\\b)',
  'i',
);

// L'ORIGINE d'un module ne se lit plus : le fichier dont il fut extrait (ou migré) a changé de nom, de
// forme ou n'existe plus — git porte cette histoire, le lecteur a besoin du contrat COURANT.
// Prépositions : « de », « d' », « du », « des », « depuis ».
// La CIBLE doit être un MODULE ou un SYMBOLE de module : back-ticks portant une majuscule interne ou
// un suffixe de fichier, identifiant chameau nu, ou nom de fichier nu (glob compris). Deux classes en
// sont donc exclues par construction — la citation de SOURCE (« extrait du chapitre LDB 13 », « extrait
// d'ADE II » : sigles sans minuscule interne) et la DÉRIVATION vivante (« arêtes extraites de `walled` » :
// un mot local en back-ticks décrit ce que le code FAIT, pas d'où il vient).
// Une MIGRATION n'est jamais vivante : elle se dit aussi par sa DESTINATION (« vers », « dans »), son
// origine peut porter l'article « l'ancien(ne) », et sa cible s'étend au chemin back-tické qui porte un
// « / » et à la constante de module back-tickée (SCREAMING_SNAKE). La donnée migrée d'une FORME à une
// autre (« migré du CODE en donnée ») reste hors cible.
const DEPUIS = `d(?:e\\s+|epuis\\s+|es\\s+|u\\s+|${APOS})`;
const MIGRE_OU = `(?:${DEPUIS}|vers\\s+|dans\\s+)(?:l${APOS}ancienn?e?\\s+)?`;
const MODULE_CIBLE =
  `${BT}[\\w/-]*(?:[a-zà-ÿ][A-Z]|\\.tsx?)[\\w/.-]*${BT}|[A-Z][a-zà-ÿ]+[A-Z][\\w]*|[\\w/*-]+\\.tsx?\\b`;
const MIGRATION_CIBLE = `${BT}[\\w.-]*/[\\w/.*-]*${BT}|${BT}[A-Z][A-Z0-9]*_[A-Z0-9_]+${BT}`;
const EXTRACTED_FROM_RX = new RegExp(
  `\\b(?:[Ee]xtraite?s?\\s+${DEPUIS}(?:${MODULE_CIBLE})|[Mm]igrée?s?\\s+${MIGRE_OU}(?:${MODULE_CIBLE}|${MIGRATION_CIBLE}))`,
);

// Un mot en casse INDIFFÉRENTE dans un motif dont la cible, elle, garde sa casse (le discriminant
// chameau n'existe que si la majuscule interne compte).
const sansCasse = (mot) =>
  [...mot].map((c) => (c.toLowerCase() === c.toUpperCase() ? c : `[${c.toLowerCase()}${c.toUpperCase()}]`)).join('');
const EXT_DE_SCRIPT = '(?:tsx?|mts|cts|mjs|cjs|jsx?|gd)';
const PARTICIPE_DE_REPRISE =
  '(?:' + ['déplacé', 'copié', 'recopié', 'repris', 'extrait', 'transféré'].map(sansCasse).join('|') + ')[eE]?[sS]?(?![\\wÀ-ÿ])';
const FIDELITE =
  '(?:' + sansCasse('verbatim') + '|' + sansCasse('tel') + '(?:' + sansCasse('le') + ')?[sS]?' + GAP + sansCasse('quel') +
  '(?:' + sansCasse('le') + ')?[sS]?|' + sansCasse('à') + GAP + '[lL]' + APOS + sansCasse('identique') + '|' +
  sansCasse('mot') + GAP + sansCasse('pour') + GAP + sansCasse('mot') + '|' + sansCasse('intégralement') + ')(?![\\wÀ-ÿ])';
const ENTRE_REPRISE = '[\\s*/),(]{1,24}';
const PREPOSITION_D_ORIGINE = '(?:(?:de|depuis|du|des)' + GAP + '|d' + APOS + ')';
const FICHIER_DE_SCRIPT = `${BT}[^${BT}\\n]*(?:\\.${EXT_DE_SCRIPT}\\b|/)[^${BT}\\n]*${BT}|[\\w/*-]+\\.${EXT_DE_SCRIPT}\\b`;
const ARTEFACT_D_ORIGINE = `${BT}[^${BT}\\n]*[a-zà-ÿ][A-Z][^${BT}\\n]*${BT}|${FICHIER_DE_SCRIPT}|\\b[a-zà-ÿ]+[A-Z]\\w*`;
const ORIGINE_DU_CORPS_RX = new RegExp(
  '(?<![\\wÀ-ÿ])(?:' +
    PARTICIPE_DE_REPRISE + ENTRE_REPRISE + FIDELITE + ENTRE_REPRISE + PREPOSITION_D_ORIGINE + '(?:' + ARTEFACT_D_ORIGINE + ')' +
    '|' + sansCasse('corps') + GAP + '(?:[\\wÀ-ÿ]+' + GAP + ')?' + PARTICIPE_DE_REPRISE +
    '|' + sansCasse('déplacé') + '[eE]?[sS]?' + GAP + '(?:de|depuis)' + GAP + '(?:' + FICHIER_DE_SCRIPT + ')' +
    ')',
);

/** @type {{ rx: RegExp, label: string }[]} */
export const TOMBSTONE_FAMILIES = [
  // NB : l'accord féminin/pluriel du participe passé est couvert par les suffixes optionnels
  // (« e »/« s »), sinon la famille ne matcherait jamais la forme la plus courante.
  //
  // Affinage #136 (post-scan agent, 51 offenders triés à la main) : la famille brute matchait aussi un
  // déplacement PHYSIQUE en jeu/UI, jamais suivi d'un article en vrai tombstone de code (qui cible
  // toujours un module ou un chemin, jamais précédé d'un déterminant). Le lookahead négatif écarte
  // l'article.
  { rx: /déplacée?s? (vers|dans) (?!la\b|le\b|un\b|une\b|les\b)/i, label: 'déplacé(e)(s) vers/dans (code)' },
  { rx: /anciennement/i, label: 'anciennement' },
  // Le préfixe du révolu INTRODUIT un artefact qui n'existe plus, quelle que soit la casse de ce qui
  // suit : exiger un back-tick ou une majuscule laissait passer toute la moitié minuscule de la classe
  // (#828). Seule soustraction, LEXICALE et fermée : la locution latine « ex aequo », où le mot est
  // latin et non préfixe — aucun artefact de code ne porte ce nom, la soustraction n'ouvre donc aucune
  // échappatoire.
  { rx: new RegExp(`\\bex-(?!aequo\\b|æquo\\b)(?:${BT}|[\\wÀ-ÿ])`, 'i'), label: 'ex-Nom' },
  { rx: /désormais (dans|via|par)/i, label: 'désormais dans/via/par' },
  // Un « chemin » de code n'est visible que dans le tree courant : le qualifier d'ANCIEN ne désigne rien
  // que le lecteur puisse ouvrir. Distinct d'un ancien FORMAT (sauvegarde v3, document authoré d'hier),
  // qui existe encore sur disque et reste une information vivante pour le code de migration : la famille
  // ne matche que le mot `chemin`, jamais un format ni un schéma (#828).
  { rx: /\bl['’]ancien(?:ne)?s?\s+chemin\b/i, label: "l'ancien chemin (code disparu)" },
  // Ce qu'un symbole a REMPLACÉ ne se lit plus nulle part : seul son contrat courant sert le lecteur (#828).
  { rx: /\bremplac\w+\s+l['’]ancien/i, label: "remplace l'ancien X" },
  // Affinage #136 : la famille brute matchait aussi le vocabulaire de JEU (un pion d'armure ou une
  // provision quittant l'inventaire EN JEU, pas du code quittant le dépôt). Une vraie pierre tombale de
  // code NOMME l'artefact : le mot "ancien", un identifiant entre back-ticks, ou un nom entre
  // guillemets — on exige l'un des trois à proximité.
  {
    rx: CODE_TOMBSTONE_RETIRE_RX,
    label: 'a été retiré/supprimé/renommé (code)',
  },
  // Affinage #136 : « avant : » nu matchait aussi le vocabulaire de RENDU/JEU (façade, direction, ou un
  // état de PERSONNAGE antérieur à un entraînement). Une vraie pierre tombale de code compare
  // EXPLICITEMENT au comportement d'hier via une locution dédiée, ou cite la valeur/le message
  // d'avant entre guillemets.
  { rx: /(comme avant\s*:|avant\s*:\s*«)/i, label: 'avant : (comparaison au code)' },
  // #336 : la forme PARENTHÉSÉE est un état-d'avant encapsulé dans un commentaire de code — la
  // parenthèse est le discriminant qui manquait à l'affinage ci-dessus (zéro faux positif au sweep
  // du 2026-07-11).
  { rx: /\(avant\s*:/i, label: 'avant : (parenthésé — état d’avant)' },
  // #948 : jumelle de la précédente pour l'ARTEFACT révolu nommé entre parenthèses — forme que les
  // familles voisines laissaient passer (l'une exige le mot « chemin », l'autre un tiret). Même
  // discriminant : la parenthèse. Hors parenthèse, le qualificatif désigne souvent une donnée encore
  // vivante (un format de sauvegarde lisible, le propriétaire précédent d'un objet EN JEU).
  // Formes couvertes et faux positifs écartés : LITTÉRAUX dans `src/comment-poison-guard.test.ts`.
  { rx: /\(ancien(?:ne)?s?\b|\(anciennement\b/i, label: 'ancien X (parenthésé — artefact disparu)' },
  { rx: ANCIEN_IDENT_EOL_RX, label: 'ancien <identifiant> en fin de ligne (artefact disparu)' },
  // #1385 : l'ORIGINE révolue d'un module (« extrait d'X », « extraits de X ») nomme un artefact que
  // le lecteur ne peut plus ouvrir, et que git porte déjà. Discriminant : la source doit RESSEMBLER à
  // du code — back-ticks, identifiant chameau (`IsoStage`, `GameStage3D`) ou nom de fichier `.ts(x)`.
  // Les citations de source RAW en sont exclues par construction (leurs sigles — LDB, ADE, EDOC — ne
  // portent aucune minuscule interne), comme l'extrait de texte au sens courant (minuscules).
  { rx: EXTRACTED_FROM_RX, label: 'extrait/migré de X (origine révolue du module)' },
  { rx: NO_MORE_ARTIFACT_RX, label: 'négation temporelle + artefact de code (état révolu)' },
  { rx: OF_YORE_RX, label: 'passé nostalgique (état révolu)' },
  { rx: NO_MORE_CODE_RX, label: 'n’est plus du code (nature révolue du site)' },
  { rx: NO_MORE_HERE_RX, label: 'n’est / ne vit plus ici (site quitté)' },
  { rx: LEFT_ARTIFACT_RX, label: 'artefact back-tické parti (départ révolu)' },
  // #1486 : la locution de cessation NUE devant un artefact de code nommé — 8 vraies tombales sur les
  // 10 sites échantillonnés du 2026-08-23, sur une population de 248 commentaires ; le vocabulaire
  // fermé et les exclusions de quantité/comparaison ramènent cette population aux seuls artefacts.
  { rx: NAMED_ARTIFACT_TOMBSTONE_RX, label: 'plus de <artefact de code> (état révolu)' },
  // #2199 : le RANG de la version du code (ordinal 1 + version/mouture) raconte l'histoire du site, que git
  // porte : le commentaire dit ce que le code EST. Seule soustraction : la version d'un artefact TIERS,
  // introduite par « de/du/des/d' » (un outil externe et sa note de version). Formes et faux positif :
  // LITTÉRAUX dans `src/comment-poison-guard.test.ts` (#828).
  {
    rx: new RegExp(`\\b(?:premi[eè]re|1re|1ère)\\s+(?:version|mouture)\\b(?!\\s+d(?:e|u|es)\\s|\\s+d${APOS})`, 'i'),
    label: 'rang de version du code (histoire du site)',
  },
  // #2874 : le participe de déplacement COLLÉ à l'adverbe de fidélité au texte, coupure de ligne
  // comprise, raconte d'où vient le corps, que git porte ; la famille du déplacement exige sa
  // préposition juste après le participe et laisse passer cette forme. Formes et faux positifs :
  // LITTÉRAUX dans `src/comment-poison-guard.test.ts` (#828).
  {
    rx: new RegExp('(?<![\\wÀ-ÿ])déplacée?s?' + GAP + 'verbatim(?![\\wÀ-ÿ])', 'i'),
    label: 'déplacé(e)(s) verbatim (origine révolue du corps)',
  },
  // #2962 : la même classe sous ses autres tours, un participe de reprise suivi de son origine. Trois
  // formes : le participe et un adverbe de fidélité, puis la préposition d'origine et un artefact de
  // CODE (back-ticks portant une majuscule interne, un suffixe de script ou un chemin, identifiant
  // chameau, nom de fichier de script) ; le corps de code sujet du participe, sans complément exigé ;
  // le participe de déplacement suivi de la préposition et d'un FICHIER de script. Sans adverbe, le
  // participe nu suivi d'un artefact nomme une copie de DONNÉE à l'exécution ou un déplacement de
  // géométrie : hors famille, mesuré au corpus le 2026-12-06. Formes et faux positifs : LITTÉRAUX
  // dans `src/comment-poison-guard.test.ts` (#828).
  { rx: ORIGINE_DU_CORPS_RX, label: 'corps repris de son origine (origine révolue du corps)' },
];

/** @param {string} text @returns {string[]} labels des familles matchées */
export function tombstonesIn(text) {
  return TOMBSTONE_FAMILIES.filter((f) => f.rx.test(text)).map((f) => f.label);
}

/**
 * Scan complet d'un fichier source : toutes les pierres tombales trouvées dans ses commentaires.
 * @param {string} relPath chemin relatif (pour le libellé de la trouvaille)
 * @param {string} contenu source complet du fichier
 * @returns {{ line: number, detail: string }[]}
 */
export function scanTombstones(relPath, contenu) {
  const findings = [];
  for (const c of commentairesDe(relPath, contenu)) {
    for (const fam of TOMBSTONE_FAMILIES) {
      const m = fam.rx.exec(c.text);
      if (m) findings.push({ line: matchLine(c, m.index), detail: `[${fam.label}] ${excerptAt(c, m.index)}` });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// JSDOC ORPHELINE (#5177, #2955). Tolérance ZÉRO. Une JSDoc documente le symbole qui la SUIT : un
// bloc de documentation suivi, après des blancs seulement, d'un autre bloc de documentation ne
// documente rien, et l'outillage (survol, `docs:build`) ne le rattache à aucun symbole. Trois
// exceptions, de FORME : le bloc d'en-tête du fichier (rien avant lui que des blancs ou un shebang) ;
// le bloc de DÉCLARATION, qui déclare lui-même son symbole (`estBlocDeDeclaration`) ; le bloc du
// contrat du pont, dont une ligne porte le tag du contrat (`titreDuContrat`, la lecture même de
// `build-contrat-du-pont.mjs`, qui le lit et ne le rattache à aucun symbole). Dialectes TypeScript et
// JavaScript : le GDScript n'a pas ce bloc.
// ---------------------------------------------------------------------------------------------

const OUVRE_UNE_JSDOC = '/**';

/** Les lignes d'une JSDoc brute, préfixes `/**`, ` * ` et `*\/` retirés, une par ligne de source.
 * @param {string} brut @returns {string[]} */
export const lignesDeJsdoc = (brut) =>
  brut.slice(3, -2).split('\n').map((l, i) => (i === 0 ? l.replace(/^ /, '') : l.replace(/^\s*(?:\* ?)?/, '')).trimEnd());

const TAG_DU_CONTRAT = /^@contrat\s+(.+?)\s*$/;

/** Le titre de section que porte une ligne de commentaire extraite `@contrat <Titre>`, sinon `null`. SOURCE
 *  UNIQUE du tag du contrat du pont : `build-contrat-du-pont.mjs` en lit ses blocs, `scanJsdocOrphelines` les écarte.
 * @param {string} ligne @returns {string | null} */
export const titreDuContrat = (ligne) => TAG_DU_CONTRAT.exec(ligne)?.[1] ?? null;

const TAGS_DECLARANTS = new Set(['typedef', 'callback', 'import']);
const MEMBRES_DE_DECLARATION = new Set(['property', 'prop']);
const MEMBRES_DE_SIGNATURE = new Set(['param', 'returns', 'return', 'template']);

/** Le bloc DÉCLARE-t-il son symbole ? Son premier tag est `@typedef`, `@callback` ou `@import`, et tous
 *  ses tags déclarent ou décrivent les membres de ce qu'il déclare : `@property` d'un type, et, dans un
 *  bloc qui porte `@callback`, les tags de sa signature.
 * @param {string} brut @returns {boolean} */
function estBlocDeDeclaration(brut) {
  const tags = [...brut.matchAll(/(?<![{\w\x60])@([a-z]+)/g)].map((m) => m[1]);
  if (!TAGS_DECLARANTS.has(tags[0])) return false;
  const signature = tags.includes('callback');
  return tags.every((t) => TAGS_DECLARANTS.has(t) || MEMBRES_DE_DECLARATION.has(t) || (signature && MEMBRES_DE_SIGNATURE.has(t)));
}

/**
 * Les JSDoc orphelines d'un fichier : chaque bloc de documentation suivi, après des blancs seulement,
 * d'un autre bloc de documentation, hors bloc d'en-tête du fichier, bloc de déclaration et bloc du contrat.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string }[]}
 */
export function scanJsdocOrphelines(relPath, contenu) {
  if (estGdscript(relPath)) return [];
  const findings = [];
  const commentaires = extractComments(contenu);
  for (let i = 0; i + 1 < commentaires.length; i++) {
    const c = commentaires[i];
    const suivant = commentaires[i + 1];
    if (!c.text.startsWith(OUVRE_UNE_JSDOC) || !suivant.text.startsWith(OUVRE_UNE_JSDOC)) continue;
    if (contenu.slice(c.end, suivant.start).trim() !== '') continue;
    const brut = contenu.slice(c.start, c.end);
    if (estBlocDeDeclaration(brut) || lignesDeJsdoc(brut).some((l) => titreDuContrat(l) !== null)) continue;
    if (contenu.slice(0, c.start).replace(/^#![^\n]*/, '').trim() === '') continue;
    findings.push({ line: c.line, detail: `[JSDoc orpheline] ${excerptAt(c, 0)}` });
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// RENVOI DE LIGNE vers du code (#2962). Tolérance ZÉRO. Un commentaire qui cite un fichier de code
// suivi d'un numéro de ligne (ou d'une plage) pointe un endroit qui dérive au premier commit voisin,
// quel que soit le fichier visé (du dépôt, disparu ou tiers) et quelle que soit la notation du numéro
// (deux-points, ancre d'URL, abréviation ou mot de ligne, en incise ou entre parenthèses) : le renvoi
// se fait au SYMBOLE. La ligne d'un LIVRE ou d'un document se cite, elle : sans suffixe de script
// devant elle, elle n'a pas cette forme.
// ---------------------------------------------------------------------------------------------

const NUMERO_DE_LIGNE = BT + '?(?:\\s?:\\d|#L\\d|(?:,\\s*|\\s*\\(\\s*|\\s+~?)(?:l\\.\\s*\\d|lignes?\\s+\\d))';
const RENVOI_DE_LIGNE_RX = new RegExp('(?<![\\w./-])[\\w./-]*[\\w-]\\.' + EXT_DE_SCRIPT + '(?!\\w)' + NUMERO_DE_LIGNE, 'g');

/**
 * Les renvois de ligne vers du code dans les commentaires d'un fichier, un par occurrence.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string }[]}
 */
export function scanRenvoisDeLigne(relPath, contenu) {
  const findings = [];
  for (const c of commentairesDe(relPath, contenu)) {
    for (const m of c.text.matchAll(RENVOI_DE_LIGNE_RX))
      findings.push({ line: matchLine(c, m.index), detail: `[renvoi de ligne] ${excerptAt(c, m.index)}` });
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// Famille 2 — commentaire-EXCUSE (AGENTS.md règle 6). Un tag `[entériné AAAA-MM-JJ]` dans le MÊME
// commentaire neutralise la détection (décision utilisateur traçable).
// ---------------------------------------------------------------------------------------------

/** Policy PARTAGÉE (test Vitest + hook pre-commit + hook au stylo — une seule source de vérité) :
 *  le volet excuses ne BLOQUE que lorsque le tri utilisateur du stock existant est fait
 *  (tag `[entériné AAAA-MM-JJ]` ou reformulation de chaque occurrence), cf. #136/#177. Le tri est
 *  FAIT (stock reformulé) → `true` : les hooks bloquent l'excuse sans tag et le test Vitest scanne
 *  tout src/**. Une nouvelle excuse sans tag `[entériné]` échoue la CI et le commit. */
export const EXCUSE_GUARD_ACTIVE = true;

// Affinage 2026-07-06 (recensement : 41 faux positifs sur 44 occurrences, même méthode que les
// familles tombstone ci-dessus) : une vraie excuse nomme un artefact de CODE (paramètre, appelant,
// migration) ; le faux positif nomme un artefact de RÈGLE (Round, Test, Action, Sort — capitalisé
// dans les commentaires du repo) ou documente la sémantique null/false d'un champ d'état de partie.
// Les deux locutions suivies d'un participe de mécanique de jeu (état de partie, durée d'effet) sont
// écartées structurellement par les lookaheads ci-dessous ; la locution d'attente nue reste détectée
// (les vraies excuses du stock l'utilisent). Le motif littéral n'est PAS écrit ici — il est planté en
// chaîne dans `src/comment-poison-guard.test.ts`, que `extractComments` ne lit pas (#828).
const GAME_STATE_PARTICIPLE =
  '(lanc|tir[ée]|boug|dépens|défend|résol|jou|commenc|ouvert|agi\\b|explor|entraîn|connu|désign|roul|au niveau|à la mi|de [A-ZÀ-Ý])';
// Un DÉFAUT relevé puis renvoyé à un autre geste (« … à <verbe> <ailleurs> ») est une excuse : le
// commentaire signale une dette sans validation utilisateur traçable. La discrimination tient au
// seul motif ci-dessous — il exige l'INFINITIF d'un verbe de réparation SUIVI d'un renvoi
// (séparément/ailleurs/plus tard/à part/au propre) ; un participe qui décrit le PRÉSENT
// (« traité ailleurs », « comptés séparément ») n'a pas cette forme et ne matche pas.
// ANGLE MORT MESURÉ (2026-08-24) : une phrase DESCRIPTIVE au présent bâtie sur « est <infinitif de
// réparation> <renvoi> » (une localisation par zone, comptée chacune de son côté) porterait la même
// forme et matcherait — 0 occurrence dans le corpus scanné ; motif tenu STRICT tant que le compte
// reste à 0.
const VERBES_REPARATION =
  '(corriger|traiter|régler|migrer|nettoyer|purger|réparer|reprendre|refaire|supprimer|instruire)';
const REPORT_AILLEURS = 'à ' + VERBES_REPARATION + ' (séparément|ailleurs|plus tard|à part|au propre)';
// Deux formes mesurées MUETTES le 2026-08-29 (sonde de revue), toutes deux relevées sur un
// site réel de `src/engine/travelStages.ts` : (i) la dette laissée EN ATTENTE, sans renvoi explicite —
// un verbe d'état suivi de l'infinitif de réparation ; (ii) l'alibi de PÉRIMÈTRE daté, qui justifie
// l'omission par l'état du chantier au moment du geste. Les deux sont des excuses au sens de 6b : une
// dette signalée sans validation utilisateur traçable.
// ANGLE MORT MESURÉ (2026-08-30), même clause que `REPORT_AILLEURS` ci-dessus : une prose
// DESCRIPTIVE au passé bâtie sur le verbe d'état + le premier motif ci-dessous, suivi d'un
// complément de SOURCE et non d'un renvoi de chantier (un CONSTAT sur ce que l'extraction FR n'a pas
// couvert, pas une dette laissée), porte la même forme et MORDRAIT — 0 occurrence dans le corpus
// scanné le 2026-08-30 ; motif tenu STRICT tant que le compte reste à 0. Comme pour les familles
// ci-dessus, l'exemple LITTÉRAL n'est pas écrit ici (il mordrait sur ce commentaire même) : il est
// planté en chaîne dans `src/comment-poison-guard.test.ts` (#828).
const RESTE_A_REPARER = '(reste|restent|restait|restaient) à ' + VERBES_REPARATION;
const ALIBI_PERIMETRE = '(était|étaient) hors périmètre|hors périmètre le jour d';
// Dette laissée à la locution d'ATTENTE devant le mot « arbitrage » : le commentaire renvoie la
// décision à personne et à aucune date — c'est une excuse au sens de 6b. Motif STRICT : le simple
// pointeur « arbitrage #N », qui NOMME le ticket où la question vit, reste hors motif (17 sites
// légitimes mesurés le 2026-09-02). Comme les familles ci-dessus, la forme LITTÉRALE n'est pas
// écrite ici (elle mordrait sur ce commentaire même) : elle est plantée dans le test (#828).
const ATTENTE_ARBITRAGE = 'en attente d' + APOS + '\\s*(un )?arbitrage';
// Dette laissée à une LOCUTION D'ATTENTE qui NOMME la chose future (#1732, muet pendant
// deux revues) : le commentaire décrit un état à venir au lieu de ce que le code rend — excuse au sens de 6b.
// CE QUE LE MOTIF FAIT, exactement : une des trois locutions d'attente (plantées en littéral dans le
// test, #828 — ce module est scanné par sa propre garde) suivie, DANS LA MÊME PHRASE, d'un MARQUEUR DE
// DETTE (`MARQUEUR_ATTENTE` ci-dessous) — la chose future est un artefact de chantier : une primitive,
// une mutualisation, une forme canonique, une factorisation, un lot numéroté, un ticket, une migration,
// une refonte.
// L'UNITÉ EST LA PHRASE, ni la ligne ni le bloc : un bloc s'enroule à ~100 colonnes, donc une phrase y
// tombe couramment sur deux lignes (c'est le cas du site d'origine, planté en littéral dans le test) ;
// la fenêtre traverse donc le retour de ligne ET le préfixe de continuation (` * ` d'un bloc, `//` de
// deux lignes jointes par `extractComments`), mais s'arrête au premier `.` `;` `!` `?`. Le bloc ENTIER
// comme fenêtre rapporterait des faux positifs de flux (une phrase d'état de partie suivie, phrase
// suivante, d'un mot de chantier) : contrôle négatif planté dans le test.
// POURQUOI LE MARQUEUR et pas la locution seule : sur le corpus MESURÉ (les deux racines, 2026-09-14),
// ces locutions servent massivement le vocabulaire de FLUX du jeu — un pending, un effet gelé, un jet
// adverse, une offre de prolongation — et la chose attendue y est une pièce d'état de partie, jamais un
// artefact de chantier. C'est le test de CORPUS qui tient ce constat (aucun cardinal ici : il mentirait
// dès le prochain commit).
// ANGLE MORT (1) : une dette dont la chose future n'est PAS nommée avec ces mots (un renvoi à un nom
// propre de module, une périphrase) passe — le motif ne mesure qu'un vocabulaire.
const MARQUEUR_ATTENTE =
  '(primitives?|partagée?s?|mutualis\\w*|canoniqu\\w*|factoris\\w*|lots?\\s+\\d|#\\d+|migration|refonte)';
const LOCUTION_ATTENTE = '(en attendant|dans l' + APOS + 'attente d|en attente d)';
const SUITE_DE_PHRASE = '[^.;!?]*?';
const ATTENTE_DE_X = LOCUTION_ATTENTE + SUITE_DE_PHRASE + MARQUEUR_ATTENTE;
const CONSERVATION_ANCIENS_APPELS =
  CODE_ARTIFACT_NOUN + 's?(?![\\wÀ-ÿ-])' + SUITE_DE_PHRASE +
  '(?:conserv[ée]e?s?|maintenue?s?|gard[ée]e?s?)(?![\\wÀ-ÿ-])' + SUITE_DE_PHRASE +
  '(?:jusqu' + APOS + '(?:à|au)|en attendant)' + SUITE_DE_PHRASE +
  '(?:retrait|remplacement|suppression|disparition)' + SUITE_DE_PHRASE +
  'ancien(?:ne)?s?' + SUITE_DE_PHRASE + '(?:appels?|appelants?|branches?|usages?)(?![\\wÀ-ÿ-])';
// #2199
const INACHEVE_ICI = String.raw`\b(?:non|pas)\s+(?:encore\s+)?(?:codée?s?|implémentée?s?|câblée?s?|branchée?s?|gérée?s?|traitée?s?|supportée?s?)\s+ici(?![\wÀ-ÿ])`;
// #2199
const LOT_A_VENIR = String.raw`(?:(?<!#\d+\s*)\(|=\s*)(?:sous-)?lots?\s+(?:suivants?|ultérieurs?|futurs?|à\s+venir)(?![\wÀ-ÿ])`;
// Une lecture, un choix ou une valeur déclarés bons À REVOIR plus tard (#1463, verbatim de sites à ea6f10e50e) : la
// réserve tient lieu de référence, excuse au sens de 6b. Une lecture se prouve par sa réf nue, un choix d'ingénierie se décrit. L'adjectif et l'infinitif ne sont pas écrits
// ici (ils mordraient sur ce commentaire même) : ils sont plantés en chaîne dans le test (#828).
const RESERVE_DE_REVISION = '(?<![\\wÀ-ÿ])(?:r' + 'évisables?|à\\s+r' + 'éviser)(?![\\wÀ-ÿ])';
export const EXCUSE_RX = new RegExp(
  "(assume|épargn[ée]\\w*(?!\\w)(?!\\s+(par|pour)\\s)|pour l'instant|" +
    REPORT_AILLEURS +
    '|' +
    RESTE_A_REPARER +
    '|' +
    ALIBI_PERIMETRE +
    '|' +
    ATTENTE_ARBITRAGE +
    '|' +
    ATTENTE_DE_X +
    '|' +
    CONSERVATION_ANCIENS_APPELS +
    '|' +
    INACHEVE_ICI +
    '|' +
    LOT_A_VENIR +
    '|' +
    RESERVE_DE_REVISION +
    '|pas encore (?!' +
    GAME_STATE_PARTICIPLE +
    ')|(?<!\\b(accordée?s?|prime|insensible)\\s)temporairement(?!\\s+(insensible|accordé|accordée|accordées|prime)))',
  'i',
);
export const ENTERINE_TAG_RX = /\[entériné \d{4}-\d{2}-\d{2}\]/;

/** @param {string} text @returns {RegExpExecArray | null} */
export function untaggedExcuseMatch(text) {
  if (ENTERINE_TAG_RX.test(text)) return null;
  return EXCUSE_RX.exec(text);
}

/**
 * Scan complet d'un fichier source : toutes les excuses non taguées trouvées dans ses commentaires.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string }[]}
 */
export function scanExcuses(relPath, contenu) {
  const findings = [];
  for (const c of commentairesDe(relPath, contenu)) {
    const m = untaggedExcuseMatch(c.text);
    if (m) findings.push({ line: matchLine(c, m.index), detail: excerptAt(c, m.index) });
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// Famille (e) — VOCABULAIRE DE L'ANCIEN ÉTAT (#1486, credo règle 1 : ni code mort, ni chemin de
// compatibilité, ni dette non comptée). Tolérance ZÉRO. Un commentaire qui NOMME l'état d'avant, ou
// le pont qui le fait survivre, décrit soit du code que le lecteur ne peut plus ouvrir, soit une dette
// que personne ne compte : le site MEURT, ou il porte le tag `[entériné AAAA-MM-JJ]` (mot réservé de
// l'utilisateur) dans le MÊME commentaire. Les mots couverts ne sont PAS écrits ici en prose — ce
// module est scanné par sa propre famille (#828) : ils vivent en LITTÉRAUX dans
// `src/comment-poison-guard.test.ts` (formes couvertes, faux positifs écartés).
// ---------------------------------------------------------------------------------------------

// Frontière ALPHANUMÉRIQUE, jamais `\b` : le tiret bas n'en est pas une, pour qu'une CONSTANTE citée
// en commentaire reste un site, tandis qu'un identifiant chameau (`xxxCounts`, `charKeyXxx`) ou un
// nom de fichier cité en chemin n'en soit pas un — faux positifs plantés dans le test.
const NB_AVANT = '(?<![a-zA-ZÀ-ÿ0-9])';
const NB_APRES = '(?![a-zA-ZÀ-ÿ0-9])';
const FICHIER_APRES = '(?!\\.(?:mjs|mts|tsx?|jsx?|json))';
const MOT = '[a-zA-ZÀ-ÿ]+';

// SECOND NOM d'un concept de l'art (le jeton, le dégradé, la gamme, l'art orienté) et de la
// table totale (#1903) : trois familles, chacune une déclaration gardée dont le périmètre s'écrit par
// son `domaine` (absent : tous les fichiers), lu par `sAppliqueA` (`sourceCorpus.mjs`) comme toute
// déclaration gardée. Dans son domaine, les emplois vivants restent écartés par le contexte
// immédiat, jamais par une liste de fichiers. Leurs formes sont des littéraux de code, drapeaux `i`
// et `m`, bornées par un non-mot où le tiret bas BORNE (un identifiant de code n'est pas de la prose),
// et ne lisent pas le texte entre accents graves ; leurs cas vivent en littéraux dans
// `src/comment-poison-guard.test.ts`.
// Ces deux familles lisent les commentaires de `PERIMETRE_DES_GARDES` (#2048). Les titres de
// test, la prose des `.md` et les chaînes des `.json` sont hors de cette lecture.
// Hors de l'art, un mot qui nomme aussi un autre
// concept (« tokenisé » seul, l'auto-liage du Codex ; « gradient » seul, un ciel ; « teinte sombre »,
// une couleur d'interface) : seules les formes qui ne nomment que l'art y sont lues. Un commentaire
// qui porte le tag `[entériné …]` : la famille (e) le saute (#2048). Dans l'art, « famille » seul, qui
// nomme aussi une famille d'arme, d'espèce ou de projection : seules les formes qui le lient à un
// jeton, à une clé, à une couleur ou à une palette sont lues. Partout, « directionnel » seul, qui
// nomme aussi une lampe, une croix de manette ou un créneau de tir : seules les formes qui le lient à
// un art, à un prop, à un décor, à un pied, à une main, à une part ou à des vues sont lues ;
// « orientable » seul, qui qualifie aussi un œil : seule la forme qui le lie à un prop est lue. Un
// synonyme qu'aucune forme ne déclare échappe à la garde.
// Ce que cette famille ne voit pas. « Exhaustif » seul, qui dit aussi la complétude d'un relevé ou la
// vérification d'un `switch` : seules les formes qui le lient à une table, à un record ou au type sont
// lues. Un synonyme qu'aucune forme ne déclare échappe à la garde. Cette famille lit les commentaires
// de `PERIMETRE_DES_GARDES` hors de ceux qui portent le tag `[entériné …]` (#2048).
const HORS_ACCENTS_GRAVES = String.raw`(?<=^(?:[^\x60\n]*\x60[^\x60\n]*\x60)*[^\x60\n]*)`;
const SECOND_NOM = (formes) => String.raw`(?<![\w@])(?:` + formes + String.raw`)(?![\wÀ-ÿ])`;
const FORMES_DE_L_ART_SEUL = [
  String.raw`tokens?`, String.raw`tokenis[\wÀ-ÿ]*`, String.raw`gradients?`, String.raw`O\/H`,
  String.raw`familles?\s+(?:de|d['’]une?)\s+(?:couleurs?|palettes?)`, String.raw`familles?\s+(?:custom|propre)`,
  String.raw`propres?\s+familles?`, String.raw`têtes?\s+de\s+famille`, String.raw`(?:re)?dérive[\wÀ-ÿ]*\s+la\s+famille`,
  String.raw`teintes?\s+sombres?`,
].join('|');
const FORMES_DE_L_ART_SANS_FIN = [String.raw`familles?\s+@`, String.raw`familles?\s+\x60[\wÀ-ÿ]+\*?\x60`].join('|');
const FORMES_D_UN_CONCEPT_DE_L_ART = [
  String.raw`token\s*→\s*hex`, String.raw`tokens?\s+de\s+palette`, String.raw`gradients?\s+partagés`,
  String.raw`\(base,\s*O,\s*H\)`, String.raw`nuances?\s+O\/H`,
  String.raw`familles?\s+de\s+jetons?`, String.raw`jetons?\s+de\s+famille`, String.raw`variantes?\s+(?:O|sombre)`,
  String.raw`arts?\s+tokenis[\wÀ-ÿ]*`, String.raw`arts?\s+(?:dédiés?\s+)?à\s+gradients?`, String.raw`multi-?vues?`,
  String.raw`(?:arts?|props?|décors?|pieds?|mains?|parts?)(?:\s+\([^)]*\))?(?:\s+|\s+[\wÀ-ÿ]+\/)(?:non[- ])?directionnel(?:le)?s?`,
  String.raw`vues\s+directionnelles`,
  String.raw`directionnel(?:le)?s?(?=[^.;\n]{0,40}(?<![\wÀ-ÿ])(?:vues|views)(?![\wÀ-ÿ]))`,
  String.raw`props?\s+orientables?`,
].join('|');
const FORMES_DE_LA_TABLE_TOTALE = [
  String.raw`tables?\s+exhaustives?`, String.raw`\x60?records?\x60?\s+exhaustifs?`, String.raw`exhaustive?s?\s+par\s+(?:le\s+)?type`,
].join('|');

/** @type {{ rx: RegExp, label: string, domaine?: (rel: string) => boolean }[]} */
export const LEGACY_VOCAB_FAMILIES = [
  { rx: new RegExp(NB_AVANT + 'legacy' + NB_APRES + FICHIER_APRES, 'i'), label: 'legacy' },
  { rx: new RegExp(NB_AVANT + '(?:rétro|retro)-?compat\\w*', 'i'), label: 'rétro-compat' },
  { rx: new RegExp(NB_AVANT + 'backward[- ]?compat\\w*', 'i'), label: 'backward-compat' },
  { rx: new RegExp(NB_AVANT + 'deprecated' + NB_APRES, 'i'), label: 'deprecated' },
  { rx: new RegExp(NB_AVANT + 'déprécié\\w*', 'i'), label: 'déprécié' },
  { rx: new RegExp(NB_AVANT + 'obsol[eè]tes?' + NB_APRES, 'i'), label: 'obsolète' },
  { rx: new RegExp(NB_AVANT + 'shims?' + NB_APRES, 'i'), label: 'shim' },
  // Négation, verbe quelconque, adverbe facultatif, `plus`, `qu`. L'adverbe `pas`/`jamais` fait du
  // COMPARATIF (« ne coûte pas plus que »), autre construction, hors famille. La coupure de ligne ne
  // met pas la locution hors de portée (même `GAP`).
  {
    rx: new RegExp(
      NB_AVANT + '(?:ne' + GAP + '|n' + APOS + ')' + MOT + GAP + '(?:(?!(?:pas|jamais)' + NB_APRES + ')' + MOT + GAP + ')?' +
        'plus' + GAP + 'qu(?:e' + NB_APRES + '|' + APOS + ')',
      'i',
    ),
    label: 'ne … plus que',
  },
  // Adverbe de CHANGEMENT d'état : extension de couverture mesurée le 2026-09-26 (#1486 #1509).
  { rx: new RegExp(NB_AVANT + 'désormais' + NB_APRES, 'i'), label: 'désormais' },
  {
    rx: new RegExp(
      HORS_ACCENTS_GRAVES + '(?:' + SECOND_NOM(FORMES_DE_L_ART_SEUL + '|' + FORMES_D_UN_CONCEPT_DE_L_ART) +
        String.raw`|(?<![\w@])(?:` + FORMES_DE_L_ART_SANS_FIN + '))',
      'im',
    ),
    label: "second nom de l'art",
    domaine: estOutillageDeQc,
  },
  {
    rx: new RegExp(HORS_ACCENTS_GRAVES + SECOND_NOM(FORMES_D_UN_CONCEPT_DE_L_ART), 'im'),
    label: "second nom d'un concept de l'art",
    domaine: (rel) => !estOutillageDeQc(rel),
  },
  { rx: new RegExp(HORS_ACCENTS_GRAVES + SECOND_NOM(FORMES_DE_LA_TABLE_TOTALE), 'im'), label: 'second nom de la table totale' },
  // #2199 : le REPLI justifié par un état qui précède la forme courante — une save jetée à la lecture
  // (`FORMAT_SAVE`), un document refusé par la porte : le chemin qu'il garde est mort. Trois formes : le
  // nom `repli` suivi, dans la même phrase, d'un porteur d'état qualifié d'antérieur ; ce qualificatif
  // posé seul en incise ; la save dite vieille ou ancienne, qui n'atteint jamais le code. Le participe
  // (`replié`), l'ancienneté d'un objet de JEU (une cible, un libellé) et `l'ancienne sauvegarde` (le
  // contenu qu'un slot écrase, vivant) restent hors motif : le porteur est un nom fermé de persistance ou de flux.
  {
    rx: new RegExp(
      String.raw`\brepli(?![\wÀ-ÿ])[^.;]{0,120}?\b(?:sauvegardes?|saves?|paquets?|pendings?|états?|données?|formats?|documents?)\s+(?:antérieure?s?|d['’]avant)(?![\wÀ-ÿ])` +
        String.raw`|\((?:états?|saves?|sauvegardes?|formats?|formes?|pendings?|paquets?)\s+antérieure?s?\)` +
        String.raw`|(?<![\wÀ-ÿ])(?<!l['’])(?:vieilles?|vieux|anciens?|anciennes?)\s+(?:saves?|sauvegardes?)(?![\wÀ-ÿ])`,
      'i',
    ),
    label: 'repli pour un état antérieur',
  },
];

/** Réf de livre ancrant la thèse au Source (n'importe où dans le MÊME commentaire logique).
 *  Alternation DÉRIVÉE de `_lib.mjs` (#434 défaut 10 : une alternation écrite à la main ici
 *  omettait Ubersreik/Altdorf/T3, désynchronisée dès qu'un livre s'ajoutait à BOOKS). `ACE`
 *  (Altdorf, Annexe I — citée en `p.NNN`, jamais `l.NNN`) est portée par `BOOKS`/`allAbbrAlternation`
 *  (alias `Ald\w+`/`Alt\w+` en plus de la forme canonique `ACE`, ref #529) — aucune entrée en dur ici. */
export const BOOK_REF_RX = new RegExp(
  `\\b(${allAbbrAlternation()})\\b\\s*(\\d+|ch\\.?\\s*\\d+|l\\.\\s*\\d+|p\\.?\\s*\\d+|§)`,
  'i',
);

// EMPLOIS VIVANTS du mot, écartés par le CONTEXTE IMMÉDIAT (jamais par une liste de fichiers) : le
// mot y qualifie autre chose que du code de ce dépôt — une dépendance npm à monter de version, une
// couture de test montée pour Playwright, l'entrée d'une liste de garde sans correspondance. Aucun de
// ces sites ne peut « mourir » : la famille (e) veut des sites qui se soldent, pas des occurrences.
// L'exclusion ne vaut que si elle RECOUVRE le match : chaque motif est planté en littéral dans le test.
/** @type {{ rx: RegExp, label: string }[]} */
export const LEGACY_VOCAB_EXCLUSIONS = [
  { rx: new RegExp('shims?' + GAP + 'DEV', 'gi'), label: 'couture DEV (Playwright)' },
  { rx: new RegExp('obsol[eè]tes?' + GAP + '\\(npm', 'gi'), label: 'dépendance npm à monter de version' },
  { rx: new RegExp('motifs?' + GAP + 'obsol[eè]tes?', 'gi'), label: 'entrée de garde sans correspondance' },
  {
    rx: new RegExp(NB_AVANT + 'n' + APOS + 'est' + GAP + 'plus' + GAP + 'que' + GAP + 'temps' + NB_APRES, 'gi'),
    label: 'locution « il n’est plus que temps »',
  },
  {
    rx: new RegExp('«[^»]*»' + '[\\s*/,:;.()`—–-]{0,12}' + '(?:' + BOOK_REF_RX.source + '|\\d{4}-\\d{2}-\\d{2})', 'gi'),
    label: 'citation VERBATIM suivie de sa réf',
  },
];

/** Le match `[index, index+len)` est-il RECOUVERT par un emploi vivant ? (frontière stricte : une
 *  exclusion adjacente ne couvre rien)
 * @param {string} text @param {number} index @param {number} len @returns {boolean} */
function emploiVivant(text, index, len) {
  for (const { rx } of LEGACY_VOCAB_EXCLUSIONS) {
    rx.lastIndex = 0;
    let m;
    while ((m = rx.exec(text))) {
      if (m.index <= index && index + len <= m.index + m[0].length) return true;
      if (m.index === rx.lastIndex) rx.lastIndex++;
    }
  }
  return false;
}

/** @param {string} text @param {string} relPath chemin POSIX du fichier, REQUIS : il décide des
 *  familles qui s'y appliquent (`sAppliqueA`). @returns {string[]} labels des familles matchées */
export function legacyVocabIn(text, relPath) {
  const labels = [];
  for (const f of LEGACY_VOCAB_FAMILIES) {
    if (!sAppliqueA({ rel: relPath }, f)) continue;
    const m = f.rx.exec(text);
    if (m && !emploiVivant(text, m.index, m[0].length)) labels.push(f.label);
  }
  return labels;
}

/**
 * Scan complet d'un fichier : vocabulaire de l'ancien état dans les commentaires NON tagués.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string }[]}
 */
export function scanLegacyVocab(relPath, contenu) {
  const findings = [];
  for (const c of commentairesDe(relPath, contenu)) {
    if (ENTERINE_TAG_RX.test(c.text)) continue;
    for (const fam of LEGACY_VOCAB_FAMILIES) {
      if (!sAppliqueA({ rel: relPath }, fam)) continue;
      const m = fam.rx.exec(c.text);
      if (!m || emploiVivant(c.text, m.index, m[0].length)) continue;
      findings.push({ line: matchLine(c, m.index), detail: `[${fam.label}] ${excerptAt(c, m.index)}` });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// Famille 3 — AFFIRMATION-RAW non ancrée (AGENTS.md règle 6). Un commentaire qui AFFIRME ce que
// le RAW exige/n'exige pas, sans réf de livre dans le MÊME commentaire, est du poison présumé :
// c'est la classe « bélier » 2026-07-06 (« RAW ne l'exige pas » — faux, ADE II 8 exige l'Équipe)
// — la vérité d'une thèse n'est pas machine-vérifiable, son ANCRAGE l'est. Canal ALERTE (jamais
// bloquant) : la session qui l'écrit doit ouvrir le Source et citer, ou reformuler en réf nue.
// ---------------------------------------------------------------------------------------------

/** @type {{ rx: RegExp, label: string }[]} */
export const RAW_CLAIM_FAMILIES = [
  { rx: /\bRAW\s+ne\s+(?:l['']\s?)?\w*\s?\w*(exige|demande|impose|précise|prévoit|couvre|définit|mentionne|chiffre|tranche|marque)\w*\s+(pas|rien|jamais)/i, label: 'RAW ne … pas' },
  { rx: /\b(pas|non|jamais)\s+(exigée?s?|demandée?s?|imposée?s?|prévue?s?|définie?s?|couverte?s?)\s+par\s+le\s+RAW/i, label: 'pas … par le RAW' },
  { rx: /\ble\s+(RAW|livre|Source)\s+n[e'']\s?\w*\s?\w*\s+(pas|rien|jamais)/i, label: 'le RAW/livre ne … pas' },
  { rx: /\bRAW\s+(est\s+)?(muet|silencieux)/i, label: 'RAW muet' },
  { rx: /\b(hors[- ]RAW|non[- ]RAW|pas\s+RAW)\b/i, label: 'hors-RAW nu' },
  { rx: /(laissée?s? au MJ|au choix du MJ|le MJ (décide|tranche|arbitre))/i, label: 'renvoi au MJ' },
];

// ---------------------------------------------------------------------------------------------
// Famille 4 — REVENDICATION D'AUTORITÉ non tracée (credo : « un commentaire-excuse n'est pas une
// autorisation », house-rule = paramétrable/taguée). Une revendication de ce type, sans TRACE de
// validation, est la justification fallacieuse qui habille une implémentation (classe « servir coûte
// l'Action » 2026-07-06, sœur de la classe « bélier »).
// SEULE trace reconnue (décision utilisateur 2026-07-07 : « je n'accepte aucune justification sans
// la mention explicite [entériné] ») : le tag [entériné AAAA-MM-JJ], réservé à l'utilisateur qui
// l'écrit lui-même (tout ajout est rendu visible au pre-commit). Date, citation, ancrage canon
// ne suffisent PAS : ils datent ou attribuent la décision, ils ne prouvent pas sa validation.
// ---------------------------------------------------------------------------------------------

/** @type {{ rx: RegExp, label: string }[]} */
export const DECISION_CLAIM_FAMILIES = [
  { rx: /\barbitrages?\s+(maison|de design|de modèle|assumée?s?|explicite|utilisateur)/i, label: 'arbitrage X' },
  { rx: /\b(notre|mon)\s+arbitrage/i, label: 'notre arbitrage' },
  { rx: /\bchoix\s+(maison|de design|de modèle|assumée?s?)/i, label: 'choix X' },
  { rx: /\b(décision|parti[- ]pris)\s+(assumée?s?|maison|de design)/i, label: 'décision/parti-pris' },
  { rx: /\bon\s+(a|avait)\s+(choisi|décidé|tranché)/i, label: 'on a décidé' },
];
export const DECISION_TRACE_RX = ENTERINE_TAG_RX;

/**
 * Scan complet d'un fichier : revendications d'autorité SANS trace de validation adjacente.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string }[]}
 */
export function scanDecisionClaims(relPath, contenu) {
  const findings = [];
  for (const c of commentairesDe(relPath, contenu)) {
    for (const fam of DECISION_CLAIM_FAMILIES) {
      const m = fam.rx.exec(c.text);
      if (!m) continue;
      const window = c.text.slice(Math.max(0, m.index - 150), m.index + m[0].length + 150);
      if (DECISION_TRACE_RX.test(window)) continue;
      findings.push({ line: matchLine(c, m.index), detail: `[${fam.label}] ${excerptAt(c, m.index)}` });
    }
  }
  return findings;
}

/**
 * Scan complet d'un fichier : affirmations sur le RAW SANS réf de livre dans le même commentaire.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string }[]}
 */
export function scanRawClaims(relPath, contenu) {
  const findings = [];
  for (const c of commentairesDe(relPath, contenu)) {
    for (const fam of RAW_CLAIM_FAMILIES) {
      const m = fam.rx.exec(c.text);
      if (!m) continue;
      // Ancrage de PROXIMITÉ : une réf de livre ADJACENTE à la thèse (±120 caractères) la rend
      // matériellement vérifiable. Le bloc ENTIER ne suffit pas — l'en-tête du scénario bélier
      // citait ADE II ailleurs, la fausse claim restait non sourcée (angle mort constaté 2026-07-06).
      const window = c.text.slice(Math.max(0, m.index - 120), m.index + m[0].length + 120);
      if (BOOK_REF_RX.test(window)) continue;
      findings.push({ line: matchLine(c, m.index), detail: `[${fam.label}] ${excerptAt(c, m.index)}` });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// BASELINE NOMINATIVE du canal ALERTE (familles 3 et 4). Un signal non bloquant qui revient à
// chaque commit finit par ne plus être lu : la baseline range les sites DÉJÀ tranchés sous une
// rubrique compacte, pour que la ligne NOUVELLE saute aux yeux. Elle nomme le site par
// FICHIER + ANCRE de texte (jamais un numéro de ligne, qui dérive au premier commit voisin), et
// porte sa raison + sa date — données dans `decisions-baseline.json`, mécanique ici.
// Les entrées sans site unique dans un fichier scanné sont signalées comme périmées.
// ---------------------------------------------------------------------------------------------

/**
 * @typedef {{ fichier: string, motif: string, ancre: string, raison: string, date: string }} BaselineEntry
 * @typedef {{ file: string, line: number, detail: string, horsBaseline?: true }} PlacedFinding
 */

export const DECISIONS_BASELINE_PATH = fileURLToPath(new URL('./decisions-baseline.json', import.meta.url));

/** Charge la baseline nominative. Fichier absent ou illisible → liste vide (le détecteur imprime
 *  alors tout en NOUVEAU : la perte de la baseline ne masque jamais un signal).
 * @param {string} [path] @returns {BaselineEntry[]} */
export function loadDecisionsBaseline(path = DECISIONS_BASELINE_PATH) {
  let texte;
  try {
    texte = readFileSync(path, 'utf8');
  } catch {
    return [];
  }
  return decisionsBaselineDe(texte);
}

/** La baseline nominative d'un TEXTE (le blob de l'index, au pre-commit) ; absent (`null`) ou
 *  illisible → liste vide, même contrat que `loadDecisionsBaseline`.
 * @param {string | null} texte @returns {BaselineEntry[]} */
export function decisionsBaselineDe(texte) {
  try {
    const doc = JSON.parse(texte ?? 'null');
    return Array.isArray(doc?.sites) ? doc.sites : [];
  } catch {
    return [];
  }
}

const normPath = (/** @type {string} */ p) => String(p).replace(/\\/g, '/');

/**
 * Signaux classés à partir de leur position dans le texte réellement scanné : une entrée range le
 * signal UNIQUE que porte la ligne de son ancre ; un signal que deux entrées revendiquent reste
 * NOUVEAU, et une entrée sans signal propre dans un fichier scanné est périmée.
 * @param {PlacedFinding[]} findings
 * @param {BaselineEntry[]} baseline
 * @param {ReadonlyMap<string, string>} textesScannes
 */
export function partitionBaseline(findings, baseline, textesScannes) {
  const scannes = new Map([...textesScannes].map(([fichier, texte]) => [normPath(fichier), texte]));
  /** @type {Map<string, PlacedFinding[]>} */ const parFichier = new Map();
  for (const signal of findings) {
    const fichier = normPath(signal.file);
    if (!parFichier.has(fichier)) parFichier.set(fichier, []);
    parFichier.get(fichier).push(signal);
  }

  /** @type {Map<PlacedFinding, number[]>} */ const propositions = new Map();
  for (const [index, entree] of baseline.entries()) {
    const fichier = normPath(entree.fichier);
    const signaux = parFichier.get(fichier);
    const texte = scannes.get(fichier);
    if (texte === undefined || !signaux || !entree.ancre) continue;
    const [ligne] = positionsDesAncres(fichier, texte, [entree.ancre]).keys();
    if (ligne === undefined) continue;
    const porteurs = signaux.filter((signal) => !signal.horsBaseline && signal.line === ligne);
    if (porteurs.length !== 1) continue;
    if (!propositions.has(porteurs[0])) propositions.set(porteurs[0], []);
    propositions.get(porteurs[0]).push(index);
  }

  const nouveaux = [];
  const connus = [];
  const touchees = new Set();
  for (const finding of findings) {
    const candidates = propositions.get(finding);
    if (candidates?.length === 1) {
      const index = candidates[0];
      connus.push({ finding, entry: baseline[index] });
      touchees.add(index);
    } else {
      nouveaux.push(finding);
    }
  }
  const perimees = baseline.filter((entree, i) => !touchees.has(i) && scannes.has(normPath(entree.fichier)));
  return { nouveaux, connus, perimees };
}

/**
 * Rendu texte du verdict : NOUVEAU en tête (la ligne à lire), BASELINE compacte ensuite (une ligne
 * par site), péremptions en dernier. Aucune section vide n'est imprimée ; liste vide = rien à dire.
 * @param {{ nouveaux: PlacedFinding[], connus: { finding: PlacedFinding, entry: BaselineEntry }[], perimees: BaselineEntry[] }} verdict
 * @returns {string[]} lignes prêtes à écrire
 */
export function formatBaselineReport({ nouveaux, connus, perimees }) {
  const out = [];
  if (nouveaux.length) {
    out.push(`NOUVEAU : ${nouveaux.length} signal(aux) hors baseline — traiter ou justifier :`);
    for (const f of nouveaux) out.push(`  ${f.file}:${f.line} ${f.detail}`);
  }
  if (connus.length) {
    out.push(`BASELINE (intentionnel) : ${connus.length} site(s)`);
    const vus = new Set();
    for (const { entry } of connus) {
      const cle = `${entry.fichier}|${entry.motif}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      out.push(`  ${entry.fichier} — ${entry.motif} (${entry.date}) : ${entry.raison}`);
    }
  }
  for (const e of perimees) out.push(`baseline périmée — purger l'entrée : ${e.fichier} — ${e.motif} (${e.date}) — ancre « ${e.ancre} »`);
  return out;
}
