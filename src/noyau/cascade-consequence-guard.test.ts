import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCorpus, type CorpusFile } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { porteeDeGarde } from '../../scripts/guards/lib/couches.mjs';
import { analyserCorpus } from '../../scripts/guards/lib/dialecte.mjs';
import * as ts from 'typescript/ast';

/**
 * Garde du composeur d'affichage (#295, verrou 2) — le canal `journal:` d'un `CascadeApplier` a
 * disparu DU TYPE (`cascade.ts CascadeApplier`, mort du canal) : le compilateur interdit déjà toute
 * chaîne LIBRE re-décrivant le jet (`${step.result.roll}/${step.result.target}`, « réussi »/« raté »)
 * que la rangée `RollLine` affiche déjà (✓/✗ ±DR). Cette garde reste en CEINTURE (grep, pas seulement
 * type) ; le CONTENU des conséquences (entrées de l'`applique`) est verrouillé par le describe « CONTENU »
 * ci-dessous — doctrine #295 : une ligne de conséquence narre l'effet DÉJÀ appliqué, jamais le jet.
 *
 * ABSOLUE (#295 migration soldée) : aucun fichier du scope ne porte le canal.
 */

const ROOT = fileURLToPath(new URL('../../', import.meta.url)); // racine du repo

/** Isole les littéraux `journal: [...]` d'un CascadeApplier (canal MORT depuis #295, tout retour = régression) — exclut les écritures
 *  d'ÉTAT `journal: [...get().journal...]` (spread de `state.journal`, un champ homonyme sans rapport). */
function journalLiterals(src: string): string[] {
  return src.match(/\bjournal:\s*\[(?!\.\.\.get\(\)\.journal)[^\]]*\]/gs) ?? [];
}

/** Compte, DANS les littéraux `journal:` isolés, les deux motifs de duplication du jet (doc § Verrous) :
 *  re-print du résultat (`${…roll|target|sl}`) et verdict en dur (réussi/raté/réussit/échoue). */
function dupCounts(src: string): { journalArrays: number; jetDup: number; verdict: number } {
  const snippets = journalLiterals(src);
  let jetDup = 0;
  let verdict = 0;
  for (const s of snippets) {
    jetDup += (s.match(/\$\{[^}]*\.(roll|target|sl)\b/g) ?? []).length;
    verdict += (s.match(/\b(r[ée]ussi|rat[ée]|r[ée]ussit|[ée]choue)\b/gi) ?? []).length;
  }
  return { journalArrays: snippets.length, jetDup, verdict };
}

/** Les fichiers des appliers migrés : Lot 1 et mort du canal (#295). */
const SCOPE = [
  'src/noyau/travelFlow.ts', 'src/noyau/travelPostes.ts', 'src/noyau/seaVoyageFlow.ts', 'src/noyau/shipwreck.ts',
  'src/noyau/pursuitFlow.ts', 'src/noyau/combatFlow.ts', 'src/noyau/combat/roundHooks.ts', 'src/noyau/combat/turnHooks.ts',
  'src/noyau/combat/triggeredTest.ts', 'src/noyau/restFlow.ts', 'src/noyau/riverVoyageFlow.ts', 'src/noyau/airVoyageFlow.ts',
  'src/noyau/combatEffects.ts', 'src/noyau/combatManeuvers.ts', 'src/noyau/encounterPsychFlow.ts',
];

describe('composeur — canal journal: déprécié des CascadeApplier (#295, verrou 2, mort du canal)', () => {
  it('aucun fichier du scope ne réutilise le canal journal: (canal absent DU TYPE)', () => {
    const over: string[] = [];
    for (const rel of SCOPE) {
      const n = dupCounts(readFileSync(join(ROOT, rel), 'utf8'));
      if (n.journalArrays || n.jetDup || n.verdict) over.push(`${rel} : journalArrays=${n.journalArrays} jetDup=${n.jetDup} verdict=${n.verdict}`);
    }
    expect(over, `Régression canal journal: déprécié — migrer vers applique: { lignes: [ligneDeTexte(...)], faits } :\n${over.join('\n')}`).toEqual([]);
  });

  it('fail-closed : le compteur détecte une duplication SYNTHÉTIQUE de jet dans un littéral journal:', () => {
    const regressed = "  x: (get, set, step, hero) => {\n"
      + "    return { journal: [`${hero.name} : ${step.result.roll}/${step.result.target} → réussi.`] };\n"
      + '  },';
    const n = dupCounts(regressed);
    expect(n.journalArrays).toBe(1);
    expect(n.jetDup).toBeGreaterThan(0);
    expect(n.verdict).toBeGreaterThan(0);
  });

  it('fail-closed : une écriture d\'état journal: [...get().journal...] (state.journal) N\'EST PAS confondue avec le canal applier', () => {
    const stateWrite = "set({ journal: [...get().journal.slice(-40), 'ligne'] });";
    expect(journalLiterals(stateWrite)).toEqual([]);
  });
});

/**
 * Garde du composeur d'affichage (#295, Lot 5 — CONTENU) : le canal `journal:` a disparu (verrou
 * ci-dessus), mais la migration Lot 1 n'avait touché que le TYPE — pas le TEXTE. Cette seconde garde
 * scanne, PAR FICHIER, le motif `${…roll}/${…target}` sur TOUT le fichier (pas seulement les
 * littéraux `journal:`, morts) : un re-print du jet dans un texte de conséquence (`ligneDeTexte(...)`,
 * `tell(...)`, `log(...)`…) juste au-dessus d'une rangée qui l'affiche déjà (CascadeModal,
 * RenounceModal…) est le symptôme exact du mandat user (« le pire c'est les résultats qui remettent le
 * résultat du jet visible juste au-dessus »).
 *
 * PÉRIMÈTRE INVERSÉ #410 (2026-07-13) : la garde balaie TOUT `CONTENT_DIRS` (walk récursif) au lieu
 * d'une liste opt-in de 10 fichiers — l'audit de couverture a trouvé le symptôme EXACT vivant hors
 * liste (merchantFlow:206,226 ; portFlow:361,364 ; engine/magic ; engine/provisions ; engine/travel),
 * qu'un nouveau flow aurait franchi en silence. Tout nouveau fichier naît couvert. ABSOLUE : aucun
 * fichier de CODE ne re-printe un jet ; le jet est une entrée `jet`/`opposition`/`de` du journal que
 * l'hôte rédige (`redigerLEntree`, `src/hote/journal.ts` — #1262 V3 Lj, #1294, #4574), et les re-prints
 * IRRÉDUCTIBLES au rédacteur vivent au CATALOGUE, comptés par `CATALOG_BASELINE` ci-dessous (#295, #1318) — une migration i18n
 * ne fait donc pas DISPARAÎTRE un site du compte.
 *
 * CE QUE CE SCAN NE VOIT PAS, dit sans détour (il ne lit qu'un motif de TEXTE `${x.roll}/${x.target}`) :
 * une recopie du dé par un autre gabarit (`${roll} sur ${target}`, concaténation, `join`), une recopie
 * routée par une clé de catalogue (`t('out.…')` — le garde i18n ne fait que compter des littéraux FR
 * par fichier, il ne juge AUCUN contenu ; le volet APPLIER plus bas la voit chez un applier), et tout re-print hors
 * `CONTENT_DIRS`. Le rédacteur
 * lui-même échappe au motif par construction : c'est le volet « canal » (lint AST) plus bas qui tient
 * la porte d'entrée, pas ce compteur.
 */
const CONTENT_DIRS = porteeDeGarde(['noyau', 'engine', 'hote']);

/**
 * VOLET CATALOGUE (#1318 V8c₂) — le compteur ci-dessus lit du CODE ; depuis que la narration passe par
 * `t()`, un re-print de jet vit dans une VALEUR du catalogue (`{roll}` et `{target}`), hors de sa portée. Un
 * compte qui décroît pour cette seule raison est une FAUSSE résorption : le texte joueur n'a pas
 * changé, seul l'endroit où il est écrit. Ce volet rend les sites visibles à nouveau.
 *
 * Seul le RÉDACTEUR des jets (`redigerLEntree`, `src/hote/journal.ts`) dit un dé et sa cible : les clés
 * qu'il nomme se DÉRIVENT de son source, aucune liste écrite à la main. Toute autre clé dont la valeur
 * porte `{roll}` et `{target}` est refusée, hors `CATALOG_BASELINE`.
 *
 * CIBLE : `CATALOG_BASELINE` décroît par RÉSORPTION (le site devient une entrée de jet), jamais par
 * déplacement. Ce que ce volet ne voit pas : un re-print recomposé au call-site à partir de deux clés,
 * ou une paraphrase du dé (« {roll} sur {target} ») — même angle mort que le compteur de code.
 */
const CATALOG_FILE = 'src/i18n/messages/fr.ts';
const REDACTEUR_FILE = 'src/hote/journal.ts';
/** Clés de catalogue qui RE-PRINTENT un jet hors rédacteur, avec leur raison — cible de résorption. */
const CATALOG_BASELINE = [
  // #3002 — `seaVoyageFlow.runRestart` : le Test de redémarrage se relance jusqu'à la réussite (MDG 12 l.329-338) et
  // la ligne ne dit que le dernier jet ; sa forme attend la règle.
  'sv.engineRestart',
].sort();

/** Une valeur de catalogue dit-elle un dé ET sa cible ? */
const porteUnJet = (valeur: string): boolean => /\{roll\}/.test(valeur) && /\{target\}/.test(valeur);

/** Les entrées clé → valeur du catalogue, valeurs sur plusieurs lignes comprises. */
function entreesDuCatalogue(): Map<string, string> {
  const src = readFileSync(join(ROOT, CATALOG_FILE), 'utf8');
  return new Map([...src.matchAll(/^\s*'([\w.]+)':\s*(['"])((?:\\.|(?!\2)[\s\S])*)\2/gm)].map((m) => [m[1], m[3]] as const));
}

/** Les clés que nomme le rédacteur des jets : chaque littéral de son source qui est une clé du catalogue. */
function clesDuRedacteur(catalogue: ReadonlyMap<string, string>): Set<string> {
  const src = readFileSync(join(ROOT, REDACTEUR_FILE), 'utf8');
  return new Set([...src.matchAll(/'([\w.]+)'/g)].map((m) => m[1]).filter((k) => catalogue.has(k)));
}

/** Clés du catalogue dont la VALEUR re-printe un jet (`{roll}` et `{target}`), rédacteur exclu. */
function catalogJetEchoKeys(): string[] {
  const catalogue = entreesDuCatalogue();
  const redacteur = clesDuRedacteur(catalogue);
  return [...catalogue].filter(([cle, valeur]) => !redacteur.has(cle) && porteUnJet(valeur)).map(([cle]) => cle).sort();
}

function jetEchoCount(src: string): number {
  return (src.match(/\$\{[^}]*\.roll\}\/\$\{[^}]*\.target\}/g) ?? []).length;
}

function contentCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { rel, text } of readCorpus(CONTENT_DIRS)) {
    const n = jetEchoCount(text);
    if (n > 0) counts[rel] = n;
  }
  return counts;
}

describe('composeur — CONTENU des conséquences : re-print roll/target hors rangée (#295 Lot 5, #410 inversé)', () => {
  it(`aucun fichier de ${CONTENT_DIRS.join(', ')} ne re-printe un jet`, () => {
    const over = Object.entries(contentCounts()).map(([rel, n]) => `${rel} : ${n} occurrence(s)`);
    expect(over, `Régression — re-print roll/target hors rangée (#295 Lot 5) :\n${over.join('\n')}`).toEqual([]);
  });

  it('CATALOGUE : les clés qui re-printent un jet sont EXACTEMENT celles déclarées (rédacteur exempté)', () => {
    const mesure = catalogJetEchoKeys();
    const nouvelles = mesure.filter((k) => !CATALOG_BASELINE.includes(k));
    const disparues = CATALOG_BASELINE.filter((k) => !mesure.includes(k));
    expect(nouvelles, 'NOUVEAU re-print de jet au catalogue — émettre une entrée `jet` (`EntreeDuJournal`), que l’hôte rédige').toEqual([]);
    expect(disparues, 'clé RÉSORBÉE : retire-la de CATALOG_BASELINE (le cliquet ne fait que décroître)').toEqual([]);
  });

  it('fail-closed : le volet catalogue MESURE (une valeur à `{roll}` et `{target}` est vue, le rédacteur non)', () => {
    expect(porteUnJet('Test : {roll} → {issue} (sur {target})')).toBe(true);
    expect(porteUnJet('Test : {roll} → {issue}')).toBe(false);
    const catalogue = entreesDuCatalogue();
    expect(clesDuRedacteur(catalogue).has('casc.autoRowTrace'), 'le rédacteur nomme son gabarit de jet').toBe(true);
    expect(porteUnJet(catalogue.get('casc.autoRowTrace') ?? ''), 'le gabarit du rédacteur porte un jet').toBe(true);
  });

  it('fail-closed : le compteur détecte un re-print roll/target SYNTHÉTIQUE hors littéral journal:', () => {
    const regressed = "  return { applique: { lignes: [ligneDeTexte(`${hero.name} : ${step.result.roll}/${step.result.target} → réussi.`)], faits: [] } };";
    expect(jetEchoCount(regressed)).toBe(1);
  });
});

/**
 * VOLET APPLIER (#5181) — QUESTION : un applier de conséquence (`CascadeApplier`, `NightRowApplier`) ÉCRIT-il le
 * dé, la cible ou les DR du jet de son étape ou de ses rangées → dans un texte (`t`, `tr`, `ligneDeTexte`, gabarit) ou
 * dans une entrée de journal (littéral à `sorte`) → que la rangée de jet affiche déjà (`.claude/rules/contrat-hote.md`) ?
 * Le LIRE pour décider (verdict, marge, palier) reste licite : seule l'écriture est refusée.
 *
 * POURQUOI UNE GARDE ET NON LE TYPE : l'applier doit lire `sl` (paliers, progression, marges) et `roll` (doubles des
 * bandes d'issue, `matchOutcomes` ; marge d'une opposition re-jouée, `combatManeuvers`) ; un nombre lu ne garde
 * aucune trace de sa provenance, et un `step` au résultat réduit laisserait le dé joignable par `ctx.steps`, par les
 * rangées et par `step.target`.
 *
 * PRIMITIVE : l'AST (`analyserCorpus`). PÉRIMÈTRE : `CONTENT_DIRS` ; une RÉGION d'applier est la valeur d'une table
 * `appliers`, une déclaration typée par un type d'applier, une fonction qui en rend un, une variable née d'une telle
 * fabrique, la fonction locale qu'une table nomme, et la fonction locale à qui une région passe son jet (l'étape ou la
 * rangée, son résultat, une de ses valeurs), de proche en proche. SOURCE du jet : `<x>.result` dont la racine est un
 * paramètre d'une fonction de la région (ou une variable qui en descend), ses alias directs (`const jet = step.result`),
 * et les valeurs qui en sont l'alias direct (`const dr = row.result?.sl ?? 0`, déstructuration). Dans une fonction
 * atteinte par passage, seuls les paramètres qui reçoivent le jet sont des racines. PUITS : la liaison locale du `t`
 * importé du catalogue (`t`, `t as msg`, `t as tr`), `ligneDeTexte`, un gabarit, un littéral d'entrée à `sorte` ; dans un
 * puits, seule la valeur du jet LUE TELLE QUELLE est une écriture : la fouille ne descend pas dans un autre appel.
 *
 * ANGLES MORTS : une valeur dérivée par calcul (`Math.max(0, sl)` : c'est la conséquence) ; un écrit hors des puits ;
 * un alias se lit sur toute la région, sans portée lexicale ; un passage par une fonction importée d'un autre module.
 * Le message d'une exception (`throw`) n'est pas un puits. BASELINE : aucune, absolue.
 */
const TYPES_D_APPLIER = /\b(CascadeApplier|NightRowApplier)\b/;
const VALEURS_DU_JET = new Set(['roll', 'target', 'sl']);

/** Les puits d'un fichier : les noms locaux du `t` importé du catalogue, et `ligneDeTexte`. */
function puitsDuFichier(sf: ts.SourceFile): Set<string> {
  const noms = new Set(['ligneDeTexte']);
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || !/(^|\/)i18n$/.test(st.moduleSpecifier.text)) continue;
    const liaisons = st.importClause?.namedBindings;
    if (liaisons && ts.isNamedImports(liaisons)) for (const el of liaisons.elements) if ((el.propertyName ?? el.name).text === 't') noms.add(el.name.text);
  }
  return noms;
}

/** Ce qu'un paramètre reçoit du jet : une racine (l'étape, la rangée), son résultat, ou une de ses valeurs. */
type Recu = 'racine' | 'resultat' | 'valeur';

const deballe = (e: ts.Node): ts.Node => {
  let x = e;
  for (;;) {
    if (ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isAsExpression(x) || ts.isSatisfiesExpression(x)) x = x.expression;
    else if (ts.isBinaryExpression(x) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(x.operatorToken.kind)) x = x.left;
    else return x;
  }
};

/** L'identifiant racine d'une expression d'accès (`a.b[0].c`, `a.b.find(…)`), `null` sans racine nommée. */
function racine(e: ts.Node): string | null {
  const x = deballe(e);
  if (ts.isIdentifier(x)) return x.text;
  if (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x)) return racine(x.expression);
  if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression)) return racine(x.expression.expression);
  return null;
}

const estFonction = (n: ts.Node): n is ts.SignatureDeclaration & ts.Node =>
  ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n);

const nomsLies = (b: ts.BindingName | undefined): string[] =>
  !b ? [] : ts.isIdentifier(b) ? [b.text] : b.elements.flatMap((el) => (ts.isBindingElement(el) ? nomsLies(el.name) : []));

/** Les noms des fonctions qui RENDENT un applier (`bandeDeNuit`), sur tout le corpus. */
function fabriquesDApplier(fichiers: readonly { sf: ts.SourceFile }[]): Set<string> {
  const noms = new Set<string>();
  for (const { sf } of fichiers) {
    const visite = (n: ts.Node) => {
      if (ts.isFunctionDeclaration(n) && n.name && n.type && TYPES_D_APPLIER.test(n.type.getText(sf))) noms.add(n.name.text);
      n.forEachChild(visite);
    };
    visite(sf);
  }
  return noms;
}

/** Les fonctions et valeurs nommées au niveau d'un fichier. */
function localesDuFichier(sf: ts.SourceFile): Map<string, ts.Node> {
  const locales = new Map<string, ts.Node>();
  const visite = (n: ts.Node) => {
    if (ts.isFunctionDeclaration(n) && n.name) locales.set(n.name.text, n);
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) locales.set(n.name.text, deballe(n.initializer));
    n.forEachChild(visite);
  };
  visite(sf);
  return locales;
}

/** Les régions d'applier d'un fichier (voir l'en-tête du volet). */
function regionsDApplier(sf: ts.SourceFile, fabriques: ReadonlySet<string>, locales: ReadonlyMap<string, ts.Node>): ts.Node[] {
  const regions: ts.Node[] = [];
  const nommees: string[] = [];
  const visite = (n: ts.Node) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      const init = deballe(n.initializer);
      if ((n.type && TYPES_D_APPLIER.test(n.type.getText(sf)))
        || (ts.isCallExpression(init) && ts.isIdentifier(init.expression) && fabriques.has(init.expression.text))) regions.push(n.initializer);
    }
    if (estFonction(n) && n.type && TYPES_D_APPLIER.test(n.type.getText(sf))) regions.push(n);
    if (ts.isPropertyAssignment(n) && n.name.getText(sf) === 'appliers') {
      const table = deballe(n.initializer);
      regions.push(table);
      if (ts.isObjectLiteralExpression(table)) {
        for (const p of table.properties) if (ts.isPropertyAssignment(p) && ts.isIdentifier(deballe(p.initializer))) nommees.push((deballe(p.initializer) as ts.Identifier).text);
      }
    }
    n.forEachChild(visite);
  };
  visite(sf);
  for (const nom of nommees) { const r = locales.get(nom); if (r) regions.push(r); }
  return regions;
}

/** Les écritures du jet d'une région, et les fonctions locales à qui elle passe son jet. `recus` : les paramètres de la
 *  région qui reçoivent le jet, quand elle est atteinte par passage (sinon chacun de ses paramètres est une racine). */
function ecrituresDuJet(region: ts.Node, sf: ts.SourceFile, puitsDe: ReadonlySet<string>, locales: ReadonlyMap<string, ts.Node>, recus?: ReadonlyMap<string, Recu>): { ecrits: ts.Node[]; passages: [ts.Node, Map<string, Recu>][] } {
  const enracines = new Set<string>();
  const resultats = new Set<string>();
  const valeurs = new Set<string>();
  for (const [nom, recu] of recus ?? []) (recu === 'racine' ? enracines : recu === 'resultat' ? resultats : valeurs).add(nom);
  const estResultat = (e: ts.Node): boolean => {
    const x = deballe(e);
    if (ts.isIdentifier(x)) return resultats.has(x.text);
    return ts.isPropertyAccessExpression(x) && x.name.text === 'result' && enracines.has(racine(x.expression) ?? '');
  };
  const estValeur = (e: ts.Node): boolean => {
    const x = deballe(e);
    if (ts.isIdentifier(x)) return valeurs.has(x.text);
    return ts.isPropertyAccessExpression(x) && VALEURS_DU_JET.has(x.name.text) && estResultat(x.expression);
  };
  const lie = (n: ts.Node) => {
    if (estFonction(n) && !(recus && n === region)) for (const p of n.parameters) for (const nom of nomsLies(p.name)) enracines.add(nom);
    if (ts.isForOfStatement(n) && ts.isVariableDeclarationList(n.initializer) && enracines.has(racine(n.expression) ?? '')) {
      for (const d of n.initializer.declarations) for (const nom of nomsLies(d.name)) enracines.add(nom);
    }
    if (ts.isVariableDeclaration(n) && n.initializer) {
      if (ts.isIdentifier(n.name)) {
        if (estResultat(n.initializer)) resultats.add(n.name.text);
        else if (estValeur(n.initializer)) valeurs.add(n.name.text);
        else if (enracines.has(racine(n.initializer) ?? '')) enracines.add(n.name.text);
      } else if (ts.isObjectBindingPattern(n.name) && estResultat(n.initializer)) {
        for (const el of n.name.elements) {
          const cle = (el.propertyName ?? el.name)?.getText(sf);
          if (cle && VALEURS_DU_JET.has(cle) && el.name && ts.isIdentifier(el.name)) valeurs.add(el.name.text);
        }
      }
    }
    n.forEachChild(lie);
  };
  lie(region);
  const vues = new Map<number, ts.Node>();
  const enPositionDeValeur = (n: ts.Node): boolean =>
    !ts.isIdentifier(n) || !((ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) || (ts.isPropertyAssignment(n.parent) && n.parent.name === n));
  const fouille = (n: ts.Node) => {
    if (ts.isShorthandPropertyAssignment(n) ? ts.isIdentifier(n.name) && valeurs.has(n.name.text) : enPositionDeValeur(n) && estValeur(n)) { vues.set(n.getStart(sf), n); return; }
    if (ts.isCallExpression(n)) return;
    n.forEachChild(fouille);
  };
  const recuDe = (e: ts.Node): Recu | null => {
    const x = deballe(e);
    if (estValeur(x)) return 'valeur';
    if (estResultat(x)) return 'resultat';
    return ts.isIdentifier(x) && enracines.has(x.text) ? 'racine' : null;
  };
  const passages: [ts.Node, Map<string, Recu>][] = [];
  const puits = (n: ts.Node) => {
    if (ts.isThrowStatement(n)) return;
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && puitsDe.has(n.expression.text)) n.arguments.forEach(fouille);
    else if (ts.isTemplateExpression(n)) n.templateSpans.forEach((s) => fouille(s.expression));
    else if (ts.isObjectLiteralExpression(n) && n.properties.some((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === 'sorte')) fouille(n);
    else if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const appelee = locales.get(n.expression.text);
      const f = appelee && (estFonction(appelee) ? appelee : null);
      if (f) {
        const recusParF = new Map<string, Recu>();
        n.arguments.forEach((a, i) => {
          const recu = recuDe(a);
          const p = f.parameters[i];
          if (recu && p && ts.isIdentifier(p.name)) recusParF.set(p.name.text, recu);
        });
        if (recusParF.size) passages.push([f, recusParF]);
      }
    }
    n.forEachChild(puits);
  };
  puits(region);
  return { ecrits: [...vues.values()], passages };
}

/** Les écritures du jet par un applier dans `fichiers` : `fichier:ligne texte`. */
function ecrituresDesAppliers(fichiers: Iterable<Pick<CorpusFile, 'rel' | 'text'>>): string[] {
  const arbres = [...analyserCorpus(fichiers)].flatMap(({ fichier, sourceFile }) => (sourceFile ? [{ rel: fichier.rel, sf: sourceFile }] : []));
  const fabriques = fabriquesDApplier(arbres);
  return arbres.flatMap(({ rel, sf }) => {
    const sites = new Map<number, ts.Node>();
    const puitsDe = puitsDuFichier(sf);
    const locales = localesDuFichier(sf);
    const vues = new Map<ts.Node, string>();
    const file: [ts.Node, Map<string, Recu> | undefined][] = regionsDApplier(sf, fabriques, locales).map((r) => [r, undefined]);
    for (let i = 0; i < file.length; i++) {
      const [region, recus] = file[i];
      const cle = recus ? [...recus].sort().join() : '*';
      if (vues.get(region)?.split('|').includes(cle)) continue;
      vues.set(region, `${vues.get(region) ?? ''}|${cle}`);
      const { ecrits, passages } = ecrituresDuJet(region, sf, puitsDe, locales, recus);
      for (const n of ecrits) sites.set(n.getStart(sf), n);
      file.push(...passages);
    }
    return [...sites.values()].map((n) => `${rel}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1} ${n.getText(sf)}`);
  });
}

describe('composeur — un applier n’écrit pas le jet de son étape (#5181)', () => {
  it(`aucun applier de ${CONTENT_DIRS.join(', ')} n’écrit le dé, la cible ou les DR de son jet`, () => {
    expect(ecrituresDesAppliers(readCorpus(CONTENT_DIRS)), 'l’applier dit la CONSÉQUENCE ; le jet est dit par sa rangée').toEqual([]);
  });

  const temoin = (corps: string, entete = "import { t } from '../i18n';\n") => ecrituresDesAppliers([{ rel: 'src/noyau/temoin.ts', text: entete + corps }]);

  it('fail-closed : chaque forme d’écriture est vue, en direct comme par alias', () => {
    expect(temoin("export const TABLES = { appliers: { k: (get, set, step) => ({ applique: [ligneDeTexte(t('k', { target: step.result.target }))] }) } };")).toHaveLength(1);
    expect(temoin("export const TABLES = { appliers: { k: (get, set, step) => { const jet = step.result; return { applique: [{ sorte: 'jet', camp: { roll: jet.roll, cible: jet.target } }] }; } } };")).toHaveLength(2);
    expect(temoin('export const TABLES = { appliers: { k: (get, set, step) => { for (const row of step.participants) { const dr = row.result?.sl ?? 0; ligneDeTexte(`${dr}`); } } } };')).toHaveLength(1);
    expect(temoin("const a: CascadeApplier = (g, s, step) => { const { sl } = step.result; return t('k', { sl }); };")).toHaveLength(1);
    expect(temoin('export function f(r: NightRowApplier): CascadeApplier { return null!; }\nconst x = f((g, s, band, row) => ligneDeTexte(`${row.result.sl}`));')).toHaveLength(1);
    expect(temoin("function nommee(get, set, step) { return t('k', { n: step.result.roll }); }\nexport const TABLES = { appliers: { k: nommee } };")).toHaveLength(1);
  });

  it('fail-closed : le puits est la liaison du `t` importé, quel que soit son nom local', () => {
    const msg = "import { t as msg } from '../i18n';\n";
    expect(temoin("export const TABLES = { appliers: { k: (g, s, step) => ligneDeTexte(msg('k', { roll: step.result.roll })) } };", msg)).toHaveLength(1);
    expect(temoin("export const TABLES = { appliers: { k: (g, s, step) => { const j = [msg('k', { roll: step.result.roll })]; return { applique: j.map(ligneDeTexte) }; } } };", msg)).toHaveLength(1);
    expect(temoin("export const TABLES = { appliers: { k: (g, s, step) => { const msg = (x) => x; return msg({ roll: step.result.roll }); } } };", '')).toEqual([]);
  });

  it('fail-closed : la fonction locale à qui l’applier passe son jet est fouillée, par l’étape comme par une valeur', () => {
    expect(temoin("function aide(g, s, step) { return [ligneDeTexte(t('k', { r: step.result.roll }))]; }\nexport const TABLES = { appliers: { k: (g, s, step) => ({ applique: aide(g, s, step) }) } };")).toHaveLength(1);
    expect(temoin("function solder(g, dep, roll) { return [ligneDeTexte(t('k', { roll }))]; }\nfunction appliquer(g, s, step) { return solder(g, null, step.result.roll); }\nexport const TABLES = { appliers: { k: appliquer } };")).toHaveLength(1);
    expect(temoin("function aide(g, step, autre) { return t('k', { r: autre.result.roll }); }\nexport const TABLES = { appliers: { k: (g, s, step) => aide(g, step, null) } };")).toEqual([]);
  });

  it('fail-closed : la LECTURE qui décide, la valeur dérivée et le hors-applier ne sont pas des écritures', () => {
    expect(temoin("export const TABLES = { appliers: { k: (get, set, step) => (step.result.sl > 2 ? { applique: [ligneDeTexte(t('ok'))] } : {}) } };")).toEqual([]);
    expect(temoin("export const TABLES = { appliers: { k: (get, set, step) => { const gold = Math.max(0, step.result.sl); return { applique: [ligneDeTexte(t('k', { gold }))] }; } } };")).toEqual([]);
    expect(temoin("export const TABLES = { appliers: { k: (get, set, step) => ({ applique: [ligneDeTexte(t('k', { gold: Math.max(0, step.result.sl) }))] }) } };")).toEqual([]);
    expect(temoin("export function trace(step) { return t('k', { r: step.result.roll }); }")).toEqual([]);
    expect(temoin("export const TABLES = { appliers: { k: (get, set, step) => { const total = step.result.sl; return { applique: [ligneDeTexte(t('k', { n: step.de.total }))] }; } } };")).toEqual([]);
    expect(temoin('export const TABLES = { appliers: { k: (get, set, step) => { if (step.result.roll > 100) throw new Error(`dé ${step.result.roll}`); } } };')).toEqual([]);
  });
});
