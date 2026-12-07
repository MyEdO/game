/**
 * QUATRE CLIQUETS DU MURAGE DU TEXTE JOUEUR (#1318 V8a₀, étendus en V8a₁ puis E7). Le verrou passe SEUL — la
 * marque `PlayerText` est exigée par le champ pilote (`CascadeStep.label`) ET par les 7 portes du seam
 * (`rollSeam`) — et les STOCKS que ce verrou met au jour sont GELÉS ici plutôt que migrés dans le
 * même geste : ce sont des échafaudages à lot d'extinction NOMMÉ, pas des baselines muettes.
 *
 *  2. `as CascadeStep` — le contournement de CONTENEUR (T2) dans les fichiers de TEST. En production
 *     il n'en reste AUCUN (mesuré, et le lint l'y refuse : `built-brand-lint.test.ts`) ; les tests sont
 *     hors du sélecteur, donc c'est CE cliquet qui les tient — sans lui, « les tests sont exclus »
 *     serait un trou et non un choix.
 *  3. `dataLabel('…')` — le littéral FR passé au MINTEUR du texte authoré (V8a₁). Sans lui, `dataLabel`
 *     minterait des phrases libres. CIBLE 0 dès sa pose, donc SANS gel.
 *  4. l'IMPORT de `i18n/fixtureText` hors d'un HARNAIS (E7) — le minteur des libellés de test est muré
 *     par CHEMIN D'IMPORT. CIBLE 0, SANS gel.
 *  5. `fixtureText(` hors d'un HARNAIS (E7) — la serrure 4 seule laisserait passer un ré-export ;
 *     l'appel est donc compté à part. CIBLE 0, SANS gel. Dans les tests, l'outil est LIBRE.
 *
 * Le SEUL cliquet à porter encore un gel est le 2 : ses DEUX rouges, mesurés plus bas, sont un fichier qui
 * DÉPASSE son gel et un fichier ABSENT du gel qui s'y met. Descendre SOUS son gel ne rougit pas (c'est le
 * but) — mais le gel doit être abaissé dans le même commit, ce que le volet « le gel est SERRÉ » rapporte.
 * Les cliquets SANS gel (3, 4, 5) n'ont qu'un rouge : toute occurrence hors de
 * son lieu licite.
 *
 * CE QUE CES CLIQUETS NE VOIENT PAS (dette nommée V8a₁ — ils comptent des APPELS, pas des littéraux
 * FR en général ; les deux dernières sont consignées AU SITE, pas seulement ici) :
 *  - les champs de texte encore NON marqués du seam : `RollRequest.actionLabel` (`rollSeam.ts`, 8ᵉ
 *    porte — ses littéraux sont policés par `roll-action-label-guard.test.ts`), `BandPorteur.label`,
 *    `CascadeStep.rollLabel`, `options[].detail` ;
 *  - `dataLabel(repli)` typé `string` et non `PlayerText` : un ID de dégradation doit y passer — c'est
 *    le cliquet 3 qui ferme ce trou, pas le type ;
 *  - les résolveurs de donnée encore `string` : `conditionLabel`,
 *    `SPEC_SOURCES[].label` (`data/index.ts`) ;
 *  - le nom `rawText` employé pour AUTRE CHOSE qu'un minteur (`noyau/codex/relations.ts` le prend comme
 *    nom de PARAMÈTRE) : le cliquet 1 compte des APPELS `rawText(`, donc un paramètre homonyme APPELÉ y
 *    rougirait à tort — angle mort inverse, dit ici et sans site actuel ;
 *  - la météo du lieu (`meteoDuLieu`, #5493) n'a AUCUNE carte : le libellé d'un temps vit dans
 *    `weather.json` seul, servi par l'unique porte `engine/travelStages.ts::weatherCondition` (#1580),
 *    celui d'une visibilité dans `sea-weather.json`, servi par `engine/seaWeather.ts::visibilityDef` ;
 *  - le GEL DE LOCALE au chargement des cartes dérivées du catalogue — `setLocale` les laisserait en FR
 *    en silence ; consigné sur `setLocale` lui-même (`i18n/index.ts`).
 */
import { describe, it, expect } from 'vitest';
import { join, relative } from 'node:path';
import { readCorpus } from '../scripts/guards/lib/sourceCorpus.mjs';
import { estFichierVitest, estKitDeTest } from '../scripts/guards/lib/fichierVitest.mjs';

/** GEL DU 2026-08-17 (`as CascadeStep` en TEST) — 21 casts dans 11 fichiers. Zéro en production. E7 en a
 *  éteint DEUX, dans des fichiers déjà ouverts pour la migration : leur cast ne servait qu'à blanchir un
 *  `label` écrit au call-site — minté en fixture, le littéral satisfait le type et le cast tombe. */
export const GEL_AS_CASCADE_STEP: Readonly<Record<string, number>> = {
  'src/noyau/act-gate-possession.hors-store.test.ts': 2,
  'src/noyau/cascade-bande-possession.hors-store.test.ts': 1,
  'src/noyau/cascade-batch-socle.hors-store.test.ts': 1,
  'src/noyau/cascade-quantite-second.hors-store.test.ts': 6,
  'src/noyau/cascade.hors-store.test.ts': 2,
  'src/noyau/combat-tables-choix-porte.hors-store.test.ts': 1,
  'src/noyau/miscast-step.hors-store.test.ts': 1,
  'src/noyau/rest-flow.hors-store.test.ts': 1,
  'src/noyau/zone-cross-test-gate.hors-store.test.ts': 1,
};


/** Un HARNAIS de test — le seul lieu où `fixtureText` est licite (cliquets T4/T5, en bas de fichier). */
export const estHarnais = (f: string): boolean => /\.test(-d)?\.tsx?$/.test(f);

/** Le chemin de module du minteur de fixture, EXTENSION COMPRISE : `moduleResolution: 'bundler'` accepte
 *  `'./fixtureText'` comme `'./fixtureText.js'` (et `.ts`/`.mjs`/`.cjs`/`.jsx`/`.tsx`) — exiger la quote
 *  collée au nom laissait passer la forme suffixée, qui COMPILE. */
const CHEMIN_FIXTURE = String.raw`['"][^'"]*\/fixtureText(?:\.[mc]?[jt]sx?)?['"]`;

/** Le fichier IMPORTE-t-il `i18n/fixtureText` ? (`import`/`export … from`, `import()` dynamique, `require`) */
export function importeFixtureText(source: string): boolean {
  return new RegExp(`(?:from|import|require)\\s*\\(?\\s*${CHEMIN_FIXTURE}`).test(source);
}

/**
 * NOMS SOUS LESQUELS le minteur est APPELÉ dans un fichier : le nom nu, PLUS tout BINDING LOCAL que ses
 * imports lui donnent. Sans cela, `import { fixtureText as marque }` puis `marque('…')` échappait au
 * compteur (mesuré) — la serrure d'import seule ne suffit pas non plus, car un HUB qui ré-exporte
 * déplace l'import d'un cran. Formes couvertes : nommée (avec ou sans `as`), NAMESPACE (`* as F` →
 * `F.fixtureText`), défaut, et destructuration d'un `require`/`import()` (`{ fixtureText: m }`).
 */
export function nomsAppelFixtureText(source: string): string[] {
  const noms = new Set(['fixtureText']);
  const clause = (c: string): void => {
    const ns = c.match(/\*\s*as\s+([A-Za-z_$][\w$]*)/);
    if (ns) noms.add(`${ns[1]}.fixtureText`);
    const acc = c.match(/\{([^}]*)\}/);
    if (acc) {
      for (const part of acc[1].split(',')) {
        const m = part.trim().match(/^([A-Za-z_$][\w$]*)(?:\s*(?:as|:)\s*([A-Za-z_$][\w$]*))?$/);
        if (m) noms.add(m[2] ?? m[1]);
      }
    }
    const def = c.replace(/\{[^}]*\}/g, '').replace(/\*\s*as\s+[A-Za-z_$][\w$]*/g, '').match(/^\s*([A-Za-z_$][\w$]*)/);
    if (def && def[1] !== 'type') noms.add(def[1]);
  };
  const statique = new RegExp(`(?:import|export)\\s+([^;]*?)\\s*from\\s*${CHEMIN_FIXTURE}`, 'g');
  const dynamique = new RegExp(`(?:const|let|var)\\s+([^=]*?)=\\s*(?:await\\s+)?(?:import|require)\\s*\\(\\s*${CHEMIN_FIXTURE}`, 'g');
  for (const rx of [statique, dynamique]) {
    let m: RegExpExecArray | null;
    while ((m = rx.exec(source))) clause(m[1]);
  }
  return [...noms];
}

/** Appels du minteur de fixture, sous TOUS ses noms locaux (le module le DÉFINIT, il ne l'appelle pas).
 *  Le nom doit être ENTIER à gauche (`(?<![\w$.])`) : sans quoi `F.fixtureText(` d'un import NAMESPACE
 *  serait compté deux fois — une par son binding qualifié, une par le nom nu qui s'y termine. */
export function compteFixtureText(source: string): number {
  return nomsAppelFixtureText(source).reduce((n, nom) => {
    const motif = nom.replace(/[.$]/g, (c) => `\\${c}`);
    return n + (source.match(new RegExp(`(?<![\\w$.])${motif}\\s*\\(`, 'g')) ?? []).length;
  }, 0);
}

/** Casts de conteneur dans un texte source. TEXTUEL : il voit donc aussi les mentions en commentaire —
 *  d'où l'exclusion des deux fichiers qui NOMMENT le motif au lieu de l'employer (ci-dessous). */
export function compteCasts(source: string): number {
  return (source.match(/\bas\s+CascadeStep\b/g) ?? []).length;
}

/** Hors recensement du cliquet 2 (`as CascadeStep`) : ces fichiers NOMMENT ce motif (sondes de mutation,
 *  JSDoc du verrou) au lieu de l'employer — les compter ferait mentir un stock dont la cible est 0.
 *
 *  Cette liste exempte un fichier de PRODUCTION (`pendings.ts`, qui décrit le murage au JSDoc de
 *  `CascadeStepBase`). C'est précisément ce qu'aucun AUTRE cliquet ne peut se permettre : une exemption de
 *  production est un angle mort, et un angle mort ne s'hérite pas. D'où le passage EXPLICITE à `recense`
 *  pour les cinq cliquets, et la disparition du paramètre par DÉFAUT qui la propageait en silence. */
const HORS_CASCADE_STEP = new Set([
  'src/player-text-ratchet.test.ts',
  'src/noyau/built-brand-lint.test.ts',
  'src/noyau/pendings.ts',
]);

/** Hors recensement du cliquet 3 (`dataLabel('…')`) : CE fichier seul, dont les sondes écrivent la prose
 *  qu'il refuse. Aucun fichier de production — le cliquet 3 est à cible 0 SANS gel, il n'a pas de stock à
 *  couvrir. */
const HORS_DATA_LABEL_SONDES = new Set(['src/player-text-ratchet.test.ts']);

/** Hors recensement des cliquets 4 et 5 : CE fichier seul, qui nomme le motif en sondes. Rien d'autre —
 *  surtout pas un fichier de production. */
const HORS_FIXTURE = new Set(['src/player-text-ratchet.test.ts']);

/** Recensement fichier → compte sur un arbre (chemins POSIX relatifs à la racine). L'exclusion est DITE
 *  par l'appelant, et le paramètre est REQUIS : un défaut ferait hériter à un cliquet l'angle mort d'un
 *  autre. */
export function recense(
  racine: string,
  compte: (s: string) => number,
  filtre: ((f: string) => boolean) | undefined,
  hors: ReadonlySet<string>,
): Record<string, number> {
  const out: Record<string, number> = {};
  const base = join(racine, 'src');
  for (const { abs, text } of readCorpus([base], { tests: true })) {
    // La clé est POSIX depuis `racine` — `racine` peut être un arbre FACTICE hors dépôt (sondes de
    // mutation), où le `rel` du corpus (relatif à la racine du DÉPÔT) ne veut rien dire.
    const child = `src/${relative(base, abs).split('\\').join('/')}`;
    if (hors.has(child)) continue;
    if (filtre && !filtre(child)) continue;
    const n = compte(text);
    if (n > 0) out[child] = n;
  }
  return out;
}

/**
 * LITTÉRAUX FR passés EN ARGUMENT DIRECT au minteur `dataLabel` (#1318 V8a₁). `dataLabel` mint le
 * texte AUTHORÉ en donnée ; un call-site qui y écrirait une phrase FR en ferait un minteur de phrases
 * libres. CIBLE ZÉRO, SANS GEL : ce cliquet n'accepte aucun stock.
 *
 * Balayage : chaque appel `dataLabel(` est lu jusqu'à SA parenthèse fermante, en suivant la
 * profondeur des `(`/`[`/`{` et en sautant le contenu des chaînes. Ne comptent que les littéraux de
 * PROFONDEUR 0 (les arguments eux-mêmes) portant AU MOINS DEUX lettres : un id passé à un appel
 * imbriqué (`dataLabel(refLabel('skills', …))`) ou une clé d'index (`CHAR_LABELS['intelligence']`)
 * n'est pas du texte joueur, et une dégradation d'UNE lettre (`'?'`, `'A'`) n'est pas de la prose.
 *
 * ANGLE MORT ASSUMÉ, et il est STRUCTUREL : ce cliquet ne voit que les littéraux écrits AU CALL-SITE. Une
 * CARTE FR en dur vivant dans `src/engine` — l'étalon de classe est `SIZE_LABEL`
 * (`engine/size.ts`, littéraux nus) — passée à `dataLabel` en repli est BLANCHIE sans un
 * mot : l'argument est une expression, pas une chaîne. C'est voulu (un repli dérivé du catalogue est
 * licite, cf. le JSDoc de `dataLabel`), mais ça veut dire qu'une telle carte reste du FR hors catalogue,
 * invisible à `setLocale`, et que seule sa relecture la tient.
 * PÉRIMÈTRE MESURÉ (2026-08-30) : `CHAR_LABELS` (`engine/types.ts`) et `DEFENSE_LABEL`
 * (`engine/combat.ts`) ne sont PAS de cette classe — ils sont bâtis entièrement sur `t('char.*')` /
 * `t('defense.*')`, donc AU catalogue. Ce qui leur reste est le GEL DE LOCALE au chargement du module,
 * consigné sur `setLocale` lui-même (dernier point de cette liste) — un défaut d'un AUTRE axe.
 */
export function litterauxDataLabel(source: string): string[] {
  const out: string[] = [];
  const rx = /\bdataLabel\(/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(source))) {
    let i = m.index + m[0].length, prof = 0;
    while (i < source.length) {
      const c = source[i];
      if (c === '(' || c === '[' || c === '{') { prof++; i++; continue; }
      if (c === ']' || c === '}') { prof--; i++; continue; }
      if (c === ')') { if (prof === 0) break; prof--; i++; continue; }
      if (c === "'" || c === '"' || c === '`') {
        const debut = i;
        for (i++; i < source.length && source[i] !== c; i++) if (source[i] === '\\') i++;
        i++;
        const lit = source.slice(debut, i);
        if (prof === 0 && (lit.slice(1, -1).match(/\p{L}/gu) ?? []).length >= 2) out.push(lit);
        continue;
      }
      i++;
    }
  }
  return out;
}

/** Hors du balayage : le module qui DÉFINIT `dataLabel` (et le NOMME en JSDoc), il en parle ; `src/data/index.ts`, dont
 *  les gabarits n'assemblent que des libellés déjà dérivés du catalogue (`refLabel`, `specLabel`, `t()`). */
const HORS_DATA_LABEL = new Set(['src/data/schemas/dataLabel.ts', 'src/data/index.ts']);

/** Violations d'un cliquet : dépassement d'un gel, ou fichier NEUF hors gel. Vide = vert. */
export function violations(recensement: Record<string, number>, gel: Readonly<Record<string, number>>, quoi: string): string[] {
  return Object.entries(recensement)
    .filter(([f, n]) => n > (gel[f] ?? 0))
    .map(([f, n]) => `${f} : ${n} ${quoi} pour un gel de ${gel[f] ?? 0}`);
}

/** Entrées de gel qui SURESTIMENT l'arbre : à rabaisser dans le commit qui les a fait descendre. */
function relachees(reel: Record<string, number>, gel: Readonly<Record<string, number>>): string[] {
  return Object.entries(gel)
    .filter(([f, n]) => (reel[f] ?? 0) < n)
    .map(([f, n]) => `${f} : gel ${n} > ${reel[f] ?? 0} mesuré — abaisser le gel dans CE commit`);
}

const somme = (m: Record<string, number>): number => Object.values(m).reduce((a, b) => a + b, 0);

describe('#1318 V8a₀ T2 — les `as CascadeStep` des TESTS sont GELÉS (la production n’en a plus)', () => {
  const reel = recense(process.cwd(), compteCasts, undefined, HORS_CASCADE_STEP);

  it('AUCUN cast de conteneur en PRODUCTION — c’est le lint qui l’y refuse, et le fait le confirme', () => {
    expect(Object.keys(reel).filter((f) => !estFichierVitest(f) && !estKitDeTest(f)), 'un `as CascadeStep` hors test rouvrirait la voie canonique').toEqual([]);
  });

  it('les fichiers de TEST ne dépassent pas leur gel', () => {
    expect(violations(reel, GEL_AS_CASCADE_STEP, 'cast(s) `as CascadeStep`')).toEqual([]);
  });

  it('le gel est SERRÉ, et son TOTAL est dit (cible 0 — V8a₁ passe ces tests par les portes)', () => {
    expect(relachees(reel, GEL_AS_CASCADE_STEP)).toEqual([]);
    expect(somme(GEL_AS_CASCADE_STEP)).toBe(16);
  });

  it('MUTATION : un cast de PLUS dans un test gelé rougit', () => {
    expect(violations({ 'src/noyau/cascade.hors-store.test.ts': 3 }, GEL_AS_CASCADE_STEP, 'cast(s) `as CascadeStep`'))
      .toEqual(['src/noyau/cascade.hors-store.test.ts : 3 cast(s) `as CascadeStep` pour un gel de 2']);
  });

  it('MUTATION : un test NEUF qui caste rougit', () => {
    expect(violations({ 'src/noyau/neuf.test.ts': 1 }, GEL_AS_CASCADE_STEP, 'cast(s) `as CascadeStep`'))
      .toEqual(['src/noyau/neuf.test.ts : 1 cast(s) `as CascadeStep` pour un gel de 0']);
  });

  it('MUTATION : un fichier qui DESCEND sous son gel ne rougit pas — la sémantique du cliquet 2', () => {
    expect(violations({ 'src/noyau/un-harnais.test.ts': 3 }, { 'src/noyau/un-harnais.test.ts': 5 }, 'appel(s)')).toEqual([]);
  });
});

describe('#1318 V8a₁ T3 — le minteur `dataLabel` n’accepte AUCUN littéral FR (cible 0, sans gel)', () => {
  const reel = recense(process.cwd(), (s) => litterauxDataLabel(s).length, (f) => !HORS_DATA_LABEL.has(f), HORS_DATA_LABEL_SONDES);

  it('l’arbre RÉEL ne passe jamais de prose au minteur du texte AUTHORÉ', () => {
    expect(Object.keys(reel), '`dataLabel` mint la DONNÉE ; une phrase FR écrite au call-site va au catalogue (`t()`)').toEqual([]);
  });

  it('MUTATION : une phrase FR en argument est vue', () => {
    expect(litterauxDataLabel("label: dataLabel('Perte de sang'),")).toEqual(["'Perte de sang'"]);
  });

  it('MUTATION : une phrase FR en REPLI (2ᵉ argument) est vue aussi', () => {
    expect(litterauxDataLabel('label: dataLabel(peril.label, "Péril inconnu"),')).toEqual(['"Péril inconnu"']);
  });

  it('un appel à VARIABLES, et une dégradation à une seule lettre, restent verts', () => {
    expect(litterauxDataLabel('dataLabel(peril.label)')).toEqual([]);
    expect(litterauxDataLabel("dataLabel(src?.label, '?')")).toEqual([]);
    expect(litterauxDataLabel("dataLabel(x, 'A')")).toEqual([]);
  });

  it('le balayage s’arrête à SA parenthèse, et ne voit que les arguments DIRECTS', () => {
    // Un id de catégorie sous appel imbriqué, une clé d'index, le voisin d'à côté : rien de tout ça
    // n'est un texte joueur écrit en argument du minteur.
    expect(litterauxDataLabel("stepDetail(dataLabel(refLabel('skills', { id })), t('step.evitement'))")).toEqual([]);
    expect(litterauxDataLabel("dataLabel(CHAR_LABELS[o.char ?? 'intelligence'])")).toEqual([]);
    // …mais la prose posée EN argument reste vue, même après un argument imbriqué.
    expect(litterauxDataLabel("dataLabel(f(x), 'Péril inconnu')")).toEqual(["'Péril inconnu'"]);
  });
});

/**
 * CE QUE CES DEUX SERRURES GARDENT, ET CE QU'ELLES NE GARDENT PAS (#1318 E7) — elles tiennent la
 * FRONTIÈRE prod/test, PAS le VOLUME : le stock FR des harnais est LIBRE (`toBeGreaterThan(0)`, jamais
 * un compte figé), les tests sont libres de leur outil. Ce qui est mesuré, et ne se négocie pas : aucun fichier de production ne l'importe ni ne l'appelle.
 */
describe('#1318 E7 T4/T5 — le minteur `fixtureText` est muré aux HARNAIS (cible 0 hors test, sans gel)', () => {
  const imports = recense(process.cwd(), (s) => (importeFixtureText(s) ? 1 : 0), undefined, HORS_FIXTURE);
  const appels = recense(process.cwd(), compteFixtureText, undefined, HORS_FIXTURE);

  it('T4 : aucun fichier HORS HARNAIS n’IMPORTE le minteur de fixture', () => {
    expect(
      Object.keys(imports).filter((f) => !estHarnais(f)),
      'un import hors harnais ferait de `fixtureText` un minteur de production : le texte va au catalogue (`t()`) ou au minteur de donnée (`dataLabel`)',
    ).toEqual([]);
  });

  it('T5 : aucun fichier HORS HARNAIS n’APPELLE le minteur de fixture', () => {
    expect(
      Object.keys(appels).filter((f) => !estHarnais(f)),
      'la serrure d’import seule laisserait passer un ré-export : l’appel est compté à part',
    ).toEqual([]);
  });

  it('les HARNAIS, eux, l’emploient, sans borne de volume (cf. JSDoc)', () => {
    expect(Object.keys(appels).every(estHarnais)).toBe(true);
    expect(somme(appels), 'les tests sont LIBRES de leur outil : ce compte est mesuré, pas figé').toBeGreaterThan(0);
  });

  it('T4/T5 n’héritent d’AUCUNE exemption d’un autre cliquet : un fichier de PROD exempté ailleurs est vu', () => {
    expect(HORS_CASCADE_STEP.has('src/noyau/pendings.ts'), 'ce fichier de production est hors du cliquet 2…').toBe(true);
    expect(HORS_FIXTURE.has('src/noyau/pendings.ts'), '…et doit rester SOUS T4/T5, sans quoi la serrure a un angle mort de production').toBe(false);
    expect([...HORS_FIXTURE]).toEqual(['src/player-text-ratchet.test.ts']);
  });

  it('MUTATION : un module de PRODUCTION qui importe le minteur est vu', () => {
    expect(importeFixtureText("import { fixtureText } from '../i18n/fixtureText';")).toBe(true);
    expect(importeFixtureText("const { fixtureText } = await import('./i18n/fixtureText');")).toBe(true);
  });

  /**
   * LES TROIS FORMES QUI PASSAIENT (audit E7) — toutes COMPILENT sous `moduleResolution: 'bundler'`, donc
   * « ça ne compile pas » n'était pas une garde. Elles sont ici en sondes REJOUABLES, pas en promesse.
   */
  it('MUTATION : l’import SUFFIXÉ `.js` (que le bundler résout) est vu — extension comprise', () => {
    expect(importeFixtureText("import { fixtureText as marque } from '../i18n/fixtureText.js';")).toBe(true);
    expect(importeFixtureText("import { fixtureText } from '../i18n/fixtureText.ts';")).toBe(true);
  });

  it('MUTATION : l’appel ALIASÉ est compté sous son BINDING LOCAL, pas sous le nom nu', () => {
    const alias = "import { fixtureText as marque } from '../i18n/fixtureText.js';\nexport const l = marque('Bande');";
    expect(nomsAppelFixtureText(alias)).toContain('marque');
    expect(compteFixtureText(alias), 'sans le binding, `marque(…)` passait les DEUX serrures').toBe(1);
    const ns = "import * as F from '../i18n/fixtureText.js';\nexport const l = F.fixtureText('Bande');";
    expect(compteFixtureText(ns), 'un namespace compte UNE fois, pas deux (le nom nu s’y termine)').toBe(1);
    // Les deux formes de chargement RUNTIME sont mesurées ICI et non par mutation d'arbre : écrites dans
    // un module de production, elles cassent la COLLECTE avant d'atteindre le cliquet (mesuré) — un rouge
    // de chargement ne prouverait pas la serrure.
    const req = "const { fixtureText: m } = require('../i18n/fixtureText.js');\nexport const l = m('Bande');";
    expect(compteFixtureText(req)).toBe(1);
    expect(importeFixtureText(req), 'le `require` est un import : T4 le voit aussi').toBe(true);
    const dyn = "const { fixtureText: d } = await import('../i18n/fixtureText.js');\nexport const l = d('Bande');";
    expect(compteFixtureText(dyn)).toBe(1);
    expect(importeFixtureText(dyn)).toBe(true);
  });

  it('MUTATION : le HUB qui RÉ-EXPORTE est vu à sa racine — la chaîne casse là, pas chez son consommateur', () => {
    const hub = "export { fixtureText } from './fixtureText.js';";
    expect(importeFixtureText(hub), 'un `export … from` est un import : le hub de PROD rougit').toBe(true);
    // Le consommateur du hub, lui, n'est PAS vu (il n'importe pas le module) — limite ASSUMÉE et sans
    // effet : le hub qu'il consommerait ne peut pas exister en production, T4 l'y refuse à la source.
    expect(importeFixtureText("import { fixtureText as m } from './hub';")).toBe(false);
  });

  it('un import VOISIN, et un nom qui commence pareil, ne sont pas des faux rouges', () => {
    expect(importeFixtureText("import type { PlayerText } from './playerText';")).toBe(false);
    expect(importeFixtureText("import { x } from './fixtureTextures';")).toBe(false);
    expect(importeFixtureText("import { x } from './fixtureText.json';")).toBe(false);
  });

  it('le compteur voit les formes réelles d’appel, et pas la DÉFINITION du minteur', () => {
    expect(compteFixtureText("label: fixtureText('X'), autre: fixtureText(`${a}`)")).toBe(2);
    expect(compteFixtureText('export const fixtureText = (s: string): PlayerText => s as PlayerText;')).toBe(0);
  });
});
