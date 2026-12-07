/**
 * RÈGLES CHIFFRÉES — la valeur d'une règle scalaire se LIT dans sa fiche (`regles.json`), jamais au site
 * qui l'emploie : ses `rangees` (le palier ou la valeur nue d'une `ModLine`, sa famille et son libellé : la
 * ligne émise est donc celle que le Codex affiche) et ses `tests` (le `FlowTest` d'un Test qu'elle nomme,
 * Difficulté comprise). #1173
 *
 * À la première lecture d'une fiche sous un catalogue, l'index vérifie les clés de sa fiche de BASE contre le vocabulaire
 * de `ruleRefs.ts` (`RANGEES_DE_REGLE`, `TESTS_DE_REGLE`), puis indexe celles de son entrée effective, qu'une variante
 * peut vider (`ligneDeRegleSiPortee`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeBruteDe, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import { modificateurDeDifficulte, type ModLine } from './types';
import { findTierEntry } from './tables';
import {
  RANGEES_DE_REGLE, TESTS_DE_REGLE,
  type CodexTarget, type RegleChiffree, type RangeeDe, type RegleATest, type TestDe,
} from './ruleRefs';

type RegleData = EntreeDuDataset<'regles'>;
type RangeeDeRegleData = NonNullable<RegleData['rangees']>[number];
type TestDeRegleData = NonNullable<RegleData['tests']>[number];

/** Contrôle les clés d'une fiche contre celles que déclare le vocabulaire : ni manquante, ni inconnue. */
function champDeLaFiche<C extends 'rangees' | 'tests'>(
  id: string, fiche: RegleData | undefined, champ: C, attendues: readonly string[], nom: string,
): void {
  if (!fiche) throw new Error(`Règle « ${id} » : aucune fiche dans regles.json.`);
  const lues = new Set(((fiche[champ] ?? []) as { id: string }[]).map((r) => r.id));
  const manquantes = attendues.filter((cle) => !lues.has(cle));
  const inconnues = [...lues].filter((cle) => !attendues.includes(cle));
  if (manquantes.length || inconnues.length)
    throw new Error(`Règle « ${id} » : ${champ} manquantes [${manquantes.join(', ')}], inconnues [${inconnues.join(', ')}] (${nom}, ruleRefs.ts).`);
}

function indexDuChamp<R extends string, C extends 'rangees' | 'tests'>(
  vocabulaire: Readonly<Record<R, readonly string[]>>, champ: C, nom: string,
): (id: R, cat: Catalogue) => Map<string, NonNullable<RegleData[C]>[number]> {
  type Entree = NonNullable<RegleData[C]>[number];
  const fiches = memoParIdentite((_cat: Catalogue) => new Map<R, Map<string, Entree>>());
  return (id, cat) => {
    const index = fiches(cat);
    const connus = index.get(id);
    if (connus) return connus;
    champDeLaFiche(id, entreeBruteDe('regles', id, cat), champ, vocabulaire[id], nom);
    const lus = new Map(((entreeDe('regles', id, cat)?.[champ] ?? []) as Entree[]).map((r) => [r.id, r]));
    index.set(id, lus);
    return lus;
  };
}

const rangees = indexDuChamp(RANGEES_DE_REGLE, 'rangees', 'RANGEES_DE_REGLE');
const tests = indexDuChamp(TESTS_DE_REGLE, 'tests', 'TESTS_DE_REGLE');

/** Un Test que nomme une règle, tel que son ouvreur le pose : compétence, Difficulté et libellé de l'entrée. */
export type TestNomme = Readonly<TestDeRegleData['test'] & { label: string }>;

/** Le Test `cle` que nomme la règle `id` : une copie neuve à chaque lecture, jamais l'objet de la fiche. */
export function testDeRegle<R extends RegleATest>(
  id: R, cle: TestDe<R>, cat: Catalogue = catalogueDuProcessus(),
): TestNomme {
  const entree = tests(id, cat).get(cle)!;
  return { ...structuredClone(entree.test), label: entree.label };
}

/** La rangée `cle` de la règle `id`. */
export function rangeeDeRegle<R extends RegleChiffree>(
  id: R, cle: RangeeDe<R>, cat: Catalogue = catalogueDuProcessus(),
): RangeeDeRegleData {
  return rangees(id, cat).get(cle)!;
}

/** Les rangées de la règle `id`, dans l'ordre de sa fiche. */
export function rangeesDeRegle(id: RegleChiffree, cat: Catalogue = catalogueDuProcessus()): RangeeDeRegleData[] {
  return [...rangees(id, cat).values()];
}

/** Le modificateur d'une rangée : celui de son palier, ou sa valeur nue. LDB 12 l.92-94 */
export const modDeRangee = (r: RangeeDeRegleData): number => (r.palier !== undefined ? modificateurDeDifficulte(r.palier, '4e') : r.valeur!);

/** Le modificateur de la rangée `cle` de la règle `id`. */
export function modDeRegle<R extends RegleChiffree>(
  id: R, cle: RangeeDe<R>, cat: Catalogue = catalogueDuProcessus(),
): number {
  return modDeRangee(rangeeDeRegle(id, cle, cat));
}

const ligne = (id: RegleChiffree, r: RangeeDeRegleData, value: number): ModLine =>
  ({ label: r.label, value, famille: r.famille, ref: refDeRegle(id) });

/**
 * La `ModLine` de la rangée `cle` de la règle `id` : libellé, famille et renvoi de la fiche. `ajuste`
 * transforme le modificateur LU quand une autre règle le module (Salve par tir, Ambidextre, Tireur
 * embusqué) ; il reçoit toujours la valeur de la donnée.
 */
export function ligneDeRegle<R extends RegleChiffree>(
  id: R, cle: RangeeDe<R>, opts: { ajuste?: (base: number) => number } = {}, cat: Catalogue = catalogueDuProcessus(),
): ModLine {
  return ligneAjustee(id, rangeeDeRegle(id, cle, cat), opts.ajuste);
}

/** La ligne `ligneDeRegle` de la rangée `cle`, `null` quand l'entrée effective de la règle ne la porte pas (une variante
 *  qui la retire). */
export function ligneDeRegleSiPortee<R extends RegleChiffree>(
  id: R, cle: RangeeDe<R>, opts: { ajuste?: (base: number) => number } = {}, cat: Catalogue = catalogueDuProcessus(),
): ModLine | null {
  const r = rangees(id, cat).get(cle);
  return r ? ligneAjustee(id, r, opts.ajuste) : null;
}

const ligneAjustee = (id: RegleChiffree, r: RangeeDeRegleData, ajuste: ((base: number) => number) | undefined): ModLine => {
  const base = modDeRangee(r);
  return ligne(id, r, ajuste ? ajuste(base) : base);
};

/** Le renvoi Codex d'une règle chiffrée, pour une ligne dont la valeur est CALCULÉE hors de ses rangées
 *  (le résidu d'un tir dévié). Une valeur littérale à côté de lui est refusée (`rule-refs.test.ts`). */
export const refDeRegle = (id: RegleChiffree): CodexTarget => ({ category: 'regles', id });

/** La ligne du palier (`findTierEntry`) atteint par `n` parmi les rangées à `seuil` ; `null` sous le plus bas. */
export function ligneParSeuil(id: RegleChiffree, n: number, cat: Catalogue = catalogueDuProcessus()): ModLine | null {
  const r = findTierEntry(rangeesDeRegle(id, cat).filter((x): x is RangeeDeRegleData & { seuil: number } => x.seuil !== undefined), n);
  return r ? ligne(id, r, modDeRangee(r)) : null;
}
