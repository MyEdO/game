import { ast, analyserCorpus } from '../../scripts/guards/lib/dialecte.mjs';
import { describe, it, expect } from 'vitest';
import * as ts from 'typescript/ast';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { estFichierVitest, estKitDeTest } from '../../scripts/guards/lib/fichierVitest.mjs';

// QUESTION : un appel qui peut DIFFÉRER sa suite (`SignalDeSuite`, #1508) → son appelant lit-il ce retour, ou le
//   passe-t-il à un consommateur nommé → la suite ne s'applique-t-elle jamais par-dessus un dé en vol ?
// PRIMITIVE : l'AST de `scripts/guards/lib/dialecte.mjs`, lu par nom appelé (`formePerdue`), et le point fixe des
//   relais d'un coup (`relaisDans`).
// PÉRIMÈTRE : les fichiers de production de `src`.
// ANGLES MORTS : alias local et appel par objet (hors les verbes de l'horloge, lus par objet), mesurés à zéro plus bas ; ce que `jouerFlowEntier` affirme.
// BASELINE : zéro, sans stock.

/** Corpus de tous les scans du fichier, lu et mémoïsé par `sourceCorpus.mjs`. */
const corpus = () => readCorpus(['src'], { tests: true });

/** Les points d'application d'un COUP (#1765) : `applyAttackResult` et ses enveloppes, qui rendent
 *  `SignalDeSuite` — leur suspension porte la suite du coup (`SuiteDeCoup`, `pendings/coup.ts`). */
const POINTS_DU_COUP = ['applyAttackResult', 'doAttack', 'applyTalentFreeAttack'];
/** Les fonctions qui appliquent des Effets/des ops et rendent `SignalDeSuite` (`noyau/effets/marche` ; et
 *  les deux points d'application de COMBAT dont la grappe de dés part à la porte — `noyau/combat`
 *  `applyOups`/`applyBladeTrap`, #1508 T3b-4), plus les points d'application d'un coup. */
const POINTS_DAPPLICATION = ['applyEffects', 'applyEffectsLoot', 'applyLeafOps', 'runFlow', 'applyOups', 'applyBladeTrap', ...POINTS_DU_COUP];
/** Les verbes du store qui rendent `SignalDeSuite` : l'horloge, dont ce qu'elle tire peut tenir la main (#4987). Lus par objet. */
const VERBES_DU_TEMPS = ['avancerLeTemps', 'avancerLHorloge'];
/** Le point d'application que `n` appelle, parmi `noms` ou les verbes de l'horloge. */
function pointAppele(n: ts.CallExpression, noms: readonly string[]): string | null {
  const e = n.expression;
  if (ts.isIdentifier(e)) return noms.includes(e.text) ? e.text : null;
  return ts.isPropertyAccessExpression(e) && VERBES_DU_TEMPS.includes(e.name.text) ? e.name.text : null;
}
/** Les CONSOMMATEURS nommés — recevoir le retour en argument de l'un d'eux EST le consommer. */
const CONSOMMATEURS = ['jouerFlowEntier', 'nePeutPasDifferer', 'cloturer'];
/** Un coup suspendu ne se clôt pas (`cloturer`) et ne se déclare pas indifférable (`nePeutPasDifferer`) :
 *  sa suite voyage sur la fenêtre (#1765). Seul `jouerFlowEntier` (rien ne suit) le consomme. */
const CONSOMMATEURS_DU_COUP = ['jouerFlowEntier'];
const consommateursDe = (point: string): string[] => (POINTS_DU_COUP.includes(point) || relaisDuCoup().noms.includes(point) ? CONSOMMATEURS_DU_COUP : CONSOMMATEURS);

/** Un nœud qui OUVRE une fonction : ses `return` ne sont pas ceux de la fonction qui l'englobe. */
const ouvreUneFonction = (x: ts.Node): boolean => ts.isFunctionDeclaration(x) || ts.isFunctionExpression(x) || ts.isArrowFunction(x)
  || ts.isMethodDeclaration(x) || ts.isGetAccessorDeclaration(x) || ts.isSetAccessorDeclaration(x) || ts.isConstructorDeclaration(x);

/** Les fonctions NOMMÉES d'un fichier : `function f`, ou `const f = () => …` / `const f = function …`. */
function fonctionsNommees(sf: ts.SourceFile): Array<{ nom: string; fn: ts.Node }> {
  const out: Array<{ nom: string; fn: ts.Node }> = [];
  const walk = (x: ts.Node): void => {
    if (ts.isFunctionDeclaration(x) && x.name && x.body) out.push({ nom: x.name.text, fn: x.body });
    if (ts.isVariableDeclaration(x) && ts.isIdentifier(x.name) && x.initializer && (ts.isArrowFunction(x.initializer) || ts.isFunctionExpression(x.initializer))) {
      out.push({ nom: x.name.text, fn: x.initializer.body });
    }
    x.forEachChild(walk);
  };
  walk(sf);
  return out;
}

/** Le corps `corps` rend-il une valeur DÉRIVÉE du retour d'un des `points` ? Dérivée : l'expression
 *  rendue porte l'appel (direct ou comparé, `=== MAIN_RENDUE`), ou une variable locale qui l'a
 *  capturé (déclaration ou affectation, transitivement), ou le `return` est gardé par un `if` dont la
 *  condition en dérive. Les fonctions imbriquées ont leurs propres `return` : on n'y descend pas. */
function rendUnDerive(corps: ts.Node, points: ReadonlySet<string>): boolean {
  const capturees = new Set<string>();
  const derive = (e: ts.Node): boolean => {
    if (ouvreUneFonction(e)) return false;
    if (ts.isCallExpression(e) && ts.isIdentifier(e.expression) && points.has(e.expression.text)) return true;
    if (ts.isIdentifier(e) && capturees.has(e.text)) return true;
    return !!e.forEachChild((z) => (derive(z) ? true : undefined));
  };
  const parcourt = (x: ts.Node, visite: (y: ts.Node) => void): void => {
    visite(x);
    x.forEachChild((y) => { if (!ouvreUneFonction(y)) parcourt(y, visite); });
  };
  const ASSIGNATIONS = [ts.SyntaxKind.EqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken, ts.SyntaxKind.BarEqualsToken];
  for (let avant = -1; capturees.size !== avant;) {
    avant = capturees.size;
    parcourt(corps, (y) => {
      if (ts.isVariableDeclaration(y) && ts.isIdentifier(y.name) && y.initializer && derive(y.initializer)) capturees.add(y.name.text);
      if (ts.isBinaryExpression(y) && ASSIGNATIONS.includes(y.operatorToken.kind) && ts.isIdentifier(y.left) && derive(y.right)) capturees.add(y.left.text);
    });
  }
  const gardeDerivee = (r: ts.Node): boolean => {
    for (let p = r.parent; p && p !== corps; p = p.parent) if (ts.isIfStatement(p) && derive(p.expression)) return true;
    return false;
  };
  let rend = false;
  if (!ts.isBlock(corps)) return derive(corps); // flèche à corps expression : sa valeur EST son retour
  parcourt(corps, (y) => { if (ts.isReturnStatement(y) && y.expression && (derive(y.expression) || gardeDerivee(y))) rend = true; });
  return rend;
}

/** Les RELAIS d'un point du coup dans `fichiers`, au POINT FIXE : un relais de relais en est un. Rend
 *  `rel nom` par relais. Le scan résout par NOM, comme `appelsPerdus`. */
function relaisDans(analyser: (noms: string[]) => Iterable<{ rel: string; sf: ts.SourceFile | null }>): { noms: string[]; sites: string[] } {
  const points = new Set(POINTS_DU_COUP);
  const sites = new Set<string>();
  for (let avant = -1; points.size !== avant;) {
    avant = points.size;
    for (const { rel, sf } of analyser([...points])) {
      if (!sf) continue;
      for (const { nom, fn } of fonctionsNommees(sf)) {
        if (POINTS_DU_COUP.includes(nom) || !rendUnDerive(fn, points)) continue;
        points.add(nom);
        sites.add(`${rel} ${nom}`);
      }
    }
  }
  return { noms: [...points].filter((n) => !POINTS_DU_COUP.includes(n)), sites: [...sites].sort() };
}

let relaisMemo: { noms: string[]; sites: string[] } | null = null;
/** Les relais du corpus de PRODUCTION, mesurés une fois. */
const relaisDuCoup = (): { noms: string[]; sites: string[] } => (relaisMemo ??= relaisDans(function* (noms) {
  for (const { fichier: { rel }, sourceFile } of analyserCorpus(corpus().filter(({ rel, text }) => !estFichierVitest(rel) && !estKitDeTest(rel) && noms.some((n) => text.includes(`${n}(`))))) {
    yield { rel, sf: sourceFile };
  }
}));

/** L'expression qui PORTE la valeur de `n` : on remonte les parents qui la transmettent telle quelle —
 *  parenthèse, `as`, `<T>`, `satisfies`, `!` (non-nul ou négation), `await`, branche d'un ternaire,
 *  opérande DROITE de `&&` / `||` / `??` / virgule. La condition d'un ternaire et l'opérande gauche d'un `&&` sont LUES : la remontée
 *  s'y arrête, et la valeur est consommée. */
function porteurDe(n: ts.Expression): ts.Expression {
  let x = n;
  for (;;) {
    const p = x.parent;
    if (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isTypeAssertion(p) || ts.isSatisfiesExpression(p)
      || ts.isNonNullExpression(p) || ts.isAwaitExpression(p)
      || (ts.isPrefixUnaryExpression(p) && p.operator === ts.SyntaxKind.ExclamationToken)
      || (ts.isConditionalExpression(p) && (p.whenTrue === x || p.whenFalse === x))
      || (ts.isBinaryExpression(p) && p.right === x && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.CommaToken].includes(p.operatorToken.kind))) {
      x = p;
      continue;
    }
    return x;
  }
}

/** La perte d'un retour de `n` passé en ARGUMENT de `p`, ou `null` si `p` est un consommateur nommé du point. */
function formeArgument(p: ts.CallExpression, n: ts.CallExpression): string | null {
  const nom = ts.isIdentifier(p.expression) ? p.expression.text : '(appel non nommé)';
  const point = ts.isIdentifier(n.expression) ? n.expression.text : '';
  return consommateursDe(point).includes(nom) ? null : `retour passé en ARGUMENT de « ${nom} »`;
}

/** Le nombre de LECTURES de `decl` dans `sf` : ses homonymes, hors l'identifiant qui le déclare. */
function lecturesDe(decl: ts.Identifier, sf: ts.SourceFile): number {
  let lectures = 0;
  const compte = (x: ts.Node): void => { if (ts.isIdentifier(x) && x.text === decl.text && x !== decl) lectures++; x.forEachChild(compte); };
  compte(sf);
  return lectures;
}

/** La FORME d'un appel dont le retour se perd, ou `null` s'il est consommé. Purement syntaxique : les
 *  formes que le scan ne SAIT PAS trancher sont déclarées en angles morts mesurés, plus bas. */
function formePerdue(n: ts.CallExpression, sf: ts.SourceFile): string | null {
  const e = porteurDe(n);
  const p = e.parent;
  // A — instruction nue : `runFlow(…);`
  if (ts.isExpressionStatement(p)) return 'retour JETÉ (instruction nue)';
  // V — `void runFlow(…)` : l'opérateur jette la valeur, quel que soit son propre parent.
  if (ts.isVoidExpression(p)) return 'retour jeté par VOID';
  // D — séquence à virgule : `x = (runFlow(…), 1);` — l'opérande gauche est évalué puis abandonné.
  if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.CommaToken && p.left === e) return 'retour jeté par une VIRGULE';
  // G — flèche à CORPS EXPRESSION : la valeur part dans le retour de la flèche, que son appelant ne lit
  //     pas forcément (`() => void` d'un verbe de store, callback de `forEach`). Le corps de BLOC, lui,
  //     rend le choix EXPLICITE — c'est celui qu'on exige.
  if (ts.isArrowFunction(p) && p.body === e) return 'retour jeté dans une FLÈCHE à corps expression (corps de bloc + retour consommé)';
  // C — argument d'un appel qui n'est pas un consommateur nommé.
  if (ts.isCallExpression(p) && p.arguments.includes(e)) return formeArgument(p, n);
  // B — capturé dans une variable JAMAIS RELUE : la capture ne consomme rien, seule la lecture le fait.
  if (ts.isVariableDeclaration(p) && p.initializer === e && ts.isIdentifier(p.name) && lecturesDe(p.name, sf) === 0) {
    return `retour capturé dans « ${p.name.text} », JAMAIS relu`;
  }
  return null;
}

/** Tous les appels PERDUS du corpus de PRODUCTION, par forme. Un test peut ignorer le retour — il
 *  mesure une couture, il ne joue pas la suite d'une partie : le corpus est donc `prod` seul. */
function appelsPerdus(): string[] {
  const out: string[] = [];
  const scannes = [...POINTS_DAPPLICATION, ...relaisDuCoup().noms]; // un relais rend le retour du coup : il se consomme comme lui
  for (const { fichier: { rel }, sourceFile: sf } of analyserCorpus(corpus().filter(({ rel, text }) => !estFichierVitest(rel) && !estKitDeTest(rel) && [...scannes, ...VERBES_DU_TEMPS].some((n) => text.includes(`${n}(`))))) {
    if (!sf) continue;
    const walk = (n: ts.Node): void => {
      const point = ts.isCallExpression(n) ? pointAppele(n, scannes) : null;
      if (point) {
        const forme = formePerdue(n as ts.CallExpression, sf);
        if (forme) out.push(`${rel}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1} ${point}(…) — ${forme}`);
      }
      n.forEachChild(walk);
    };
    walk(sf);
  }
  return out;
}

/**
 * FORME, pas liste de noms (même doctrine que le reste de ce fichier). Une application d'Effets peut
 * DIFFÉRER (ses dés partent à la porte, #1508) : elle rend alors `MAIN_RENDUE` et rien n'est encore
 * joué. Un appelant qui poursuit sans lire ce retour applique sa suite PAR-DESSUS un dé en vol — c'est
 * l'inversion d'ordre authoré que le canal existe pour empêcher.
 *
 * Le TYPE ne peut pas l'imposer, et c'est MESURÉ (2026-09-05, sonde à deux fichiers hors dépôt) :
 * `tsc --noEmit --strict` accepte une valeur rendue jetée en position d'instruction (sortie 0), et
 * `no-unused-expressions` (`oxlint.config.mjs`) aussi (sortie 0 — la règle laisse passer tout appel de
 * fonction, par construction). TypeScript n'a pas de `must_use` : CE scan tient donc l'invariant.
 *
 * TROIS issues admises, et AUCUNE liste de sites : l'appelant lit le retour lui-même (il confie sa
 * suite, `confierLaSuite`), ou il le passe à un CONSOMMATEUR nommé — `cloturer` (ce qui suit est une
 * `Cloture`, confiée avec la suite), `jouerFlowEntier` (rien ne suit), `nePeutPasDifferer`
 * (la donnée appliquée n'a pas de canal de dés — fail-fast si ça change). Écrire le nom EST la
 * déclaration ; personne n'a besoin d'être cité ici.
 */
describe('#1508 — tout point d’application consomme son retour, ou le passe à un consommateur nommé', () => {
  it('le scan MESURE quelque chose (le corpus porte bien des appels de points d’application)', () => {
    let vus = 0;
    for (const { rel, text } of corpus()) {
      if (estFichierVitest(rel) || estKitDeTest(rel)) continue;
      for (const n of POINTS_DAPPLICATION) vus += text.split(`${n}(`).length - 1;
    }
    expect(vus, 'aucun appel vu : le scan ne mordrait sur rien').toBeGreaterThan(20);
  });

  const sonde = (src: string): string[] => {
    const sf = ast({ rel: 'x.ts', text: src })!;
    const out: string[] = [];
    const walk = (n: ts.Node): void => {
      if (ts.isCallExpression(n) && pointAppele(n, POINTS_DAPPLICATION)) {
        const f = formePerdue(n, sf);
        if (f) out.push(f);
      }
      n.forEachChild(walk);
    };
    walk(sf);
    return out;
  };

  it('QUATRE formes de perte sont reconnues (instruction nue, virgule, flèche à corps expression, argument étranger)', () => {
    expect(sonde('runFlow(g, s, f);'), 'A').toHaveLength(1);
    expect(sonde('const r = runFlow(g, s, f);'), 'B — capturé, jamais relu').toHaveLength(1);
    expect(sonde('const r = runFlow(g, s, f); use(r);'), 'B — capturé PUIS lu : consommé').toEqual([]);
    expect(sonde('console.log(runFlow(g, s, f));'), 'C').toHaveLength(1);
    expect(sonde('x = (runFlow(g, s, f), 1);'), 'D').toHaveLength(1);
    expect(sonde('list.forEach((f) => runFlow(g, s, f));'), 'G').toHaveLength(1);
    expect(sonde('jouerFlowEntier(runFlow(g, s, f));'), 'consommateur nommé').toEqual([]);
    expect(sonde('cloturer(g, s, runFlow(g, s, f), []);'), 'consommateur nommé').toEqual([]);
    expect(sonde('nePeutPasDifferer(applyEffects(g, s, e), "site");'), 'consommateur nommé').toEqual([]);
    expect(sonde('return runFlow(g, s, f);'), 'retour propagé : consommé').toEqual([]);
    expect(sonde('get().avancerLeTemps(m);'), 'horloge, lue par objet').toHaveLength(1);
    expect(sonde('if (get().avancerLHorloge(m) === MAIN_RENDUE) suite();'), 'horloge : retour lu').toEqual([]);
    expect(sonde('applyAttackResult(g, s, a, d, w, r);'), 'coup : instruction nue').toHaveLength(1);
    expect(sonde('cloturer(g, s, applyAttackResult(g, s, a, d, w, r), []);'), 'coup : `cloturer` refusé').toHaveLength(1);
    expect(sonde('nePeutPasDifferer(doAttack(g, s, a, d), "site");'), 'coup : `nePeutPasDifferer` refusé').toHaveLength(1);
    expect(sonde('jouerFlowEntier(applyTalentFreeAttack(g, s, a, op, fa));'), 'coup : rien ne suit').toEqual([]);
    expect(sonde('if (applyTalentFreeAttack(g, s, a, op, fa)) return true;'), 'coup : retour lu').toEqual([]);
  });

  it('les parents TRANSPARENTS ne cachent pas une perte, et `void` en est une', () => {
    expect(sonde('c ? applyAttackResult(g, s, a, d, w, r) : null;'), 'branche de ternaire').toHaveLength(1);
    expect(sonde('c && applyAttackResult(g, s, a, d, w, r);'), 'droite de &&').toHaveLength(1);
    expect(sonde('c || runFlow(g, s, f);'), 'droite de ||').toHaveLength(1);
    expect(sonde('c ?? runFlow(g, s, f);'), 'droite de ??').toHaveLength(1);
    expect(sonde('(applyAttackResult(g, s, a, d, w, r));'), 'parenthèse').toHaveLength(1);
    expect(sonde('applyAttackResult(g, s, a, d, w, r)!;'), 'non-nul').toHaveLength(1);
    expect(sonde('!runFlow(g, s, f);'), 'négation').toHaveLength(1);
    expect(sonde('runFlow(g, s, f) as SignalDeSuite;'), 'as').toHaveLength(1);
    expect(sonde('runFlow(g, s, f) satisfies SignalDeSuite;'), 'satisfies').toHaveLength(1);
    expect(sonde('void applyAttackResult(g, s, a, d, w, r);'), 'void').toHaveLength(1);
    expect(sonde('x = 1, runFlow(g, s, f);'), 'droite de virgule').toHaveLength(1);
    expect(sonde('await runFlow(g, s, f);'), 'await').toHaveLength(1);
    expect(sonde('<SignalDeSuite>runFlow(g, s, f);'), 'assertion <T>').toHaveLength(1);
    expect(sonde('return (x(), runFlow(g, s, f));'), 'retour propagé sous droite de virgule').toEqual([]);
    expect(sonde('if (!(await applyTalentFreeAttack(g, s, a, op, fa))) return;'), 'await lu').toEqual([]);
    expect(sonde('const r = <SignalDeSuite>runFlow(g, s, f);'), 'capturé sous <T>, jamais relu').toHaveLength(1);
    expect(sonde('x = (c ? runFlow(g, s, f) : undefined, 1);'), 'ternaire sous virgule').toHaveLength(1);
    expect(sonde('const r = (runFlow(g, s, f) as SignalDeSuite);'), 'capturé sous as, jamais relu').toHaveLength(1);
    expect(sonde('list.forEach((f) => (runFlow(g, s, f)));'), 'flèche sous parenthèse').toHaveLength(1);
    expect(sonde('console.log(c ? runFlow(g, s, f) : undefined);'), 'argument étranger sous ternaire').toHaveLength(1);
    expect(sonde('jouerFlowEntier((runFlow(g, s, f)));'), 'consommateur nommé sous parenthèse').toEqual([]);
    expect(sonde('return c ? runFlow(g, s, f) : undefined;'), 'retour propagé sous ternaire').toEqual([]);
    expect(sonde('return c && applyTalentFreeAttack(g, s, a, op, fa);'), 'retour propagé sous &&').toEqual([]);
    expect(sonde('if (!applyTalentFreeAttack(g, s, a, op, fa)) return;'), 'négation lue').toEqual([]);
    expect(sonde('applyAttackResult(g, s, a, d, w, r) ? x() : y();'), 'condition de ternaire : lue').toEqual([]);
    expect(sonde('runFlow(g, s, f) && x();'), 'gauche de && : lue').toEqual([]);
  });

  it('aucun appel ne PERD son retour — le signal « différé » ne peut pas mourir en silence', () => {
    const perdus = appelsPerdus();
    expect(
      perdus,
      'Un appel dont le retour se perd applique sa suite par-dessus un dé en vol (#1508).\n'
        + 'Trois issues : lire le retour (confier la suite, `confierLaSuite`), ou le passer à\n'
        + '`cloturer(…)` / `jouerFlowEntier(…)` / `nePeutPasDifferer(…)` (cf. noyau/effets/marche.ts) :\n'
        + `${perdus.join('\n')}`,
    ).toEqual([]);
  });
});

/**
 * Les ANGLES MORTS du scan ci-dessus, MESURÉS et non tus : le scan résout les appels PAR NOM APPELÉ, sans liaison. Deux formes lui
 * échappent donc par construction — et le corpus mesure aujourd'hui ZÉRO occurrence de chacune, ce qui
 * est la seule raison de les tolérer. Ces deux `it` rougissent le jour où l'une apparaît.
 */
describe('#1508 — angles morts du scan, mesurés (alias local, appel par objet)', () => {
  const sondeVoit = (src: string): number => {
    const sf = ast({ rel: 'x.ts', text: src })!;
    let n = 0;
    const walk = (x: ts.Node): void => { if (ts.isCallExpression(x) && ts.isIdentifier(x.expression) && POINTS_DAPPLICATION.includes(x.expression.text)) n++; x.forEachChild(walk); };
    walk(sf);
    return n;
  };

  it('angle mort : un ALIAS local échappe au scan — et le corpus n’en porte aucun', () => {
    expect(sondeVoit('const jouer = runFlow; jouer(g, s, f);'), 'le scan ne voit que le nom APPELÉ').toBe(0);
    const alias = corpus().filter(({ rel, text }) => !estFichierVitest(rel) && !estKitDeTest(rel)
      && POINTS_DAPPLICATION.some((n) => new RegExp(`=\\s*${n}\\s*;`).test(text)));
    expect(alias.map((f) => f.rel), 'un alias local d’un point d’application : le scan cesserait de mordre dessus').toEqual([]);
  });

  it('angle mort : la propriété de `jouerFlowEntier` est SÉMANTIQUE, le scan ne la mesure pas', () => {
    // Le scan mesure la CONSOMMATION du retour, pas la vérité de ce que le nom affirme (« mon appelant
    // ne continue pas »). Un site qui écrirait `jouerFlowEntier(…)` alors que sa fonction poursuit
    // passerait — c'est un fait de LECTURE, pas de forme. Ce qui l'a fermé pour toute une classe :
    // l'appelant d'un applier de cascade EST une séquence qui continue, et depuis que les étapes
    // poussées s'INSÈRENT derrière l'étape courante (`cascade.poseDansLaSequence`), cette suite-là
    // passe APRÈS le dé par construction — plus rien à déclarer au site. Le contrat qui le mord :
    // `chute-en-sequence.hors-store.test.ts` (xi).
    const sf = ast({ rel: 'x.ts', text: 'function f() { jouerFlowEntier(runFlow(g, s, x)); autreChose(); }' })!;
    const perdus: string[] = [];
    const walk = (n: ts.Node): void => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && POINTS_DAPPLICATION.includes(n.expression.text)) {
        const f = formePerdue(n, sf);
        if (f) perdus.push(f);
      }
      n.forEachChild(walk);
    };
    walk(sf);
    expect(perdus, 'le scan voit un retour CONSOMMÉ — il ne peut pas savoir que l’appelant poursuit').toEqual([]);
  });

  it('un RELAIS rend une valeur DÉRIVÉE du coup : direct, comparé, capturé, gardé — au point fixe', () => {
    const relaisDe = (src: string): string[] => relaisDans(function* () { yield { rel: 'x.ts', sf: ast({ rel: 'x.ts', text: src })! }; }).noms;
    expect(relaisDe('function relais() { return applyAttackResult(g, s, a, d, w, r); }'), 'A — relais direct').toEqual(['relais']);
    expect(relaisDe('function runPreemptShots() { for (const x of l) { return applyAttackResult(g, s, a, d, w, r, { suite }) === MAIN_RENDUE; } return false; }'), 'B — booléen comparé').toEqual(['runPreemptShots']);
    expect(relaisDe('function f() { const t = applyAttackResult(g, s, a, d, w, r); return t; }'), 'C — capturé puis rendu').toEqual(['f']);
    expect(relaisDe('function f() { let suspendu = false; suspendu = doAttack(g, s, a, d); if (suspendu) return true; return false; }'), 'affecté puis gardé').toEqual(['f']);
    expect(relaisDe('function f() { return g(); } function h() { return f() || applyTalentFreeAttack(g, s, a, op, fa); } function i() { return h(); }'), 'relais de relais').toEqual(['h', 'i']);
    expect(relaisDe('const f = () => applyTalentFreeAttack(g, s, a, op, fa);'), 'flèche à corps expression').toEqual(['f']);
    expect(relaisDe('function f() { list.forEach(() => { return doAttack(g, s, a, d); }); return false; }'), 'le retour d’une fonction IMBRIQUÉE n’est pas celui de f').toEqual([]);
    expect(relaisDe('function f() { const t = applyAttackResult(g, s, a, d, w, r); use(t); return false; }'), 'capturé, jamais rendu').toEqual([]);
  });

  it('chaque RELAIS du corpus est soumis au scan comme un point du coup', () => {
    // Un relais rend le retour du coup : son appelant le consomme comme celui d'un point du coup
    // (`appelsPerdus` scanne les noms des relais). Le dispatcher d'ops de `runCombatFlow` consomme le
    // retour de `accorderLAttaqueGratuite` et rompt sa boucle à la première fenêtre ouverte
    // (`combat/triggeredTest.ts`, #1852). Le signal MEURT là : `runCombatFlow` rend `void`, et son
    // appelant `resolveFreeAttacks` le redérive de l'état par `coupEnCours` (`combat/defense.ts`).
    // Une seule représentation jusqu'au dispatcher : #2639.
    expect(sondeVoit('function relais() { return applyTalentFreeAttack(g, s, a, op, fa); } relais();'), 'le scan par NOM voit le point, pas le relais').toBe(1);
    expect(relaisDuCoup().sites, 'un relais NEUF d’un point du coup : son appelant doit consommer son retour').toEqual([
      'src/noyau/combat/apresLeCoup.ts jouerLApresCoup',
      'src/noyau/combat/apresLeCoup.ts jouerLaDefenseVisee',
      'src/noyau/combat/apresLeCoup.ts jouerLaFrappePassive',
      'src/noyau/combat/apresLeCoup.ts jouerLaVolee',
      'src/noyau/combat/apresLeCoup.ts tirerDeLaVolee',
      'src/noyau/combat/bordee.ts lacherLaBordee',
      'src/noyau/combat/coupAuJet.ts appliquerLeTirRapide',
      'src/noyau/combat/coupAuJet.ts resoudreLeCoup',
      'src/noyau/combat/impacts.ts guiderLImpact',
      'src/noyau/combat/impacts.ts porterLImpact',
      'src/noyau/combat/porterLeCoup.ts attaqueDeLaSerie',
      'src/noyau/combat/porterLeCoup.ts commencerLaSerieSubie',
      'src/noyau/combat/porterLeCoup.ts coupNonParti',
      'src/noyau/combat/porterLeCoup.ts denouerLeCoupRetenu',
      'src/noyau/combat/porterLeCoup.ts porterLeCoup',
      'src/noyau/combat/porterLeCoup.ts poursuivreLaSerie',
      'src/noyau/combat/porterLeCoup.ts poursuivreSansLeCoup',
      'src/noyau/combat/porterLeCoup.ts rendreLeCoup',
      'src/noyau/combat/suiteDuCoup.ts accorderLAttaqueGratuite',
      'src/noyau/combat/suiteDuCoup.ts autoCleave',
      'src/noyau/combat/suiteDuCoup.ts frapperDeLaSecondeParLaMachine',
      'src/noyau/combat/suiteDuCoup.ts jouerLaSuiteDuCoup',
      'src/noyau/combat/suiteDuCoup.ts jouerLeTourbillon',
      'src/noyau/combat/suiteDuCoup.ts jouerLesTirsDeBordee',
      'src/noyau/combat/suiteDuCoup.ts resumeCleaveChain',
      'src/noyau/combat/suiteDuCoup.ts runCleaveChain',
      'src/noyau/rompreLeContact.ts porterLeCoupDansLeDos',
    ]);
  });

  it('angle mort : un appel PAR OBJET échappe au scan — et le corpus n’en porte aucun', () => {
    expect(sondeVoit('CE.runFlow(g, s, f);'), 'le scan ne lit pas les accès de propriété').toBe(0);
    const parObjet = corpus().filter(({ rel, text }) => !estFichierVitest(rel) && !estKitDeTest(rel)
      && POINTS_DAPPLICATION.some((n) => new RegExp(`\\.${n}\\s*\\(`).test(text)));
    expect(parObjet.map((f) => f.rel), 'un appel par objet/namespace : le scan cesserait de mordre dessus').toEqual([]);
  });
});
