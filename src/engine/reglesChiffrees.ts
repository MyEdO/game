/**
 * RÈGLES CHIFFRÉES — la valeur d'une règle scalaire se LIT dans sa fiche (`regles.json`), jamais au site
 * qui l'emploie : ses `rangees` (le palier ou la valeur nue d'une `ModLine`, sa famille et son libellé : la
 * ligne émise est donc celle que le Codex affiche) et ses `tests` (le `FlowTest` d'un Test qu'elle nomme,
 * Difficulté comprise). #1173
 *
 * L'index d'une fiche sous un catalogue porte les clés de son entrée effective : ses rangées EN VIGUEUR
 * (`rangeesEnVigueur`), qu'une variante peut vider ou que son livre retire. Le vocabulaire de `ruleRefs.ts`
 * (`RANGEES_DE_REGLE`, `TESTS_DE_REGLE`) se garde sur `regles.json` (`regles-chiffrees-raw.test.ts`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe, offertASonEdition, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { PorteeDAssaut } from '../data/schemas/grammaire/valeurs/enums';
import { memoParIdentite } from '../lib/memoParIdentite';
import { modificateurDeDifficulte, montantDe, type Combatant, type LigneDeDR, type LigneDeModificateur, type ModLine } from './types';
import type { Coeur } from './modeleDeProgression';
import { POLITIQUES_DU_COEUR, drDuPourcentage } from './politiqueDuCoeur';
import { findTierEntry } from './tables';
import {
  type CibleEnVue, type RegleChiffree, type RangeeDe, type RegleATest, type TestDe,
} from './ruleRefs';

type RegleData = EntreeDuDataset<'regles'>;
type RangeeDeRegleData = NonNullable<RegleData['rangees']>[number];
type TestDeRegleData = NonNullable<RegleData['tests']>[number];

function indexDuChamp<R extends string, E extends { readonly id: string }>(
  lire: (fiche: RegleData | undefined, cat: Catalogue) => readonly E[],
): (id: R, cat: Catalogue) => Map<string, E> {
  const fiches = memoParIdentite((_cat: Catalogue) => new Map<R, Map<string, E>>());
  return (id, cat) => {
    const index = fiches(cat);
    const connus = index.get(id);
    if (connus) return connus;
    const lus = new Map(lire(entreeDe('regles', id, cat), cat).map((r) => [r.id, r]));
    index.set(id, lus);
    return lus;
  };
}

/** Le cœur des livres qui n'en déclarent aucun, les suppléments, que l'Appendice I convertit. CRB 116 l.3-19 */
const COEUR_DES_SUPPLEMENTS: Coeur = '4e';

/** Une rangée en vigueur sous un catalogue : la rangée de la fiche effective, son échelle et son modificateur, nul pour
 *  une source (`sens`) et pour une bande nue (`seuil` seul), qui n'en portent aucun. */
export interface RangeeEnVigueur {
  readonly id: string;
  readonly rangee: RangeeDeRegleData;
  readonly echelle: 'valeur' | 'dr' | 'source' | 'bande';
  readonly mod: number;
}

/** Le modificateur de la rangée `r` sous `coeur`, converti par l'Appendice I quand son livre est d'un autre cœur.
 *  LDB 12 l.92-94 ; CRB 024 l.67-75 ; CRB 116 l.17-19 */
function lecture(r: RangeeDeRegleData, coeur: Coeur, converti: boolean): Pick<RangeeEnVigueur, 'echelle' | 'mod'> {
  if (r.sens !== undefined) return { echelle: 'source', mod: 0 };
  if (r.dr !== undefined) return { echelle: 'dr', mod: r.dr };
  if (r.palier !== undefined) return { echelle: POLITIQUES_DU_COEUR[coeur].echelle, mod: modificateurDeDifficulte(r.palier, coeur) };
  if (r.value === undefined) return { echelle: 'bande', mod: 0 };
  return converti ? { echelle: 'dr', mod: drDuPourcentage(r.value) } : { echelle: 'valeur', mod: r.value };
}

/** Les rangées EN VIGUEUR de la fiche effective `fiche` sous `cat` : aucune quand son livre n'est pas offert au cœur de la
 *  partie, celles de sa fiche sinon, lues sous ce cœur. Seule lecture des rangées, pour le moteur comme pour le Codex.
 *  CRB 116 l.3-19 ; #1816 */
export function rangeesEnVigueur(fiche: RegleData, cat: Catalogue): RangeeEnVigueur[] {
  const coeur = coeurDeLaPartie(cat);
  if (!fiche.rangees?.length || !offertASonEdition(fiche, coeur, cat)) return [];
  const converti = (entreeDe('books', fiche.source.book, cat)?.coeur ?? COEUR_DES_SUPPLEMENTS) !== coeur;
  return fiche.rangees.map((rangee) => ({ id: rangee.id, rangee, ...lecture(rangee, coeur, converti) }));
}

const rangees = indexDuChamp<RegleChiffree, RangeeEnVigueur>((f, cat) => (f ? rangeesEnVigueur(f, cat) : []));
const tests = indexDuChamp<RegleATest, TestDeRegleData>((f) => f?.tests ?? []);

/** Un Test que nomme une règle, tel que son ouvreur le pose : compétence, Difficulté et libellé de l'entrée, s'il ne
 *  s'oppose qu'à une assistance réticente, le DR qu'il cumule et la Structure qu'il garde. LDB 09 l.91, l.170-176 */
export type TestNomme = Readonly<TestDeRegleData['test'] & Pick<TestDeRegleData, 'siReticente' | 'drCible' | 'structure' | 'echec'> & { label: string }>;

/** Le Test `cle` que nomme la règle `id` : une copie neuve à chaque lecture, jamais l'objet de la fiche. */
export function testDeRegle<R extends RegleATest>(
  id: R, cle: TestDe<R>, cat: Catalogue = catalogueDuProcessus(),
): TestNomme {
  const entree = tests(id, cat).get(cle)!;
  return { ...structuredClone(entree.test), label: entree.label, ...(entree.siReticente ? { siReticente: true } : {}),
    ...(entree.drCible === undefined ? {} : { drCible: entree.drCible }), ...(entree.structure ? { structure: entree.structure } : {}), ...(entree.echec ? { echec: structuredClone(entree.echec) } : {}) };
}

/** Les rangées en vigueur de la règle `id`, dans l'ordre de sa fiche. */
export function rangeesDeRegle(id: RegleChiffree, cat: Catalogue = catalogueDuProcessus()): RangeeDeRegleData[] {
  return [...rangees(id, cat).values()].map((r) => r.rangee);
}

/** La rangée `cle` de la règle `id` quand elle est en vigueur sous `cat`, pour qui lit un champ de la rangée et non sa ligne. */
export function rangeeDeRegle<R extends RegleChiffree>(id: R, cle: RangeeDe<R>, cat: Catalogue): RangeeDeRegleData | undefined {
  return rangees(id, cat).get(cle)?.rangee;
}

/** La ligne de la première rangée en vigueur de la règle `id` que `retient` admet, dans l'ordre de sa fiche ; `null` si aucune. */
export function premiereLigne(id: RegleChiffree, retient: (r: RangeeDeRegleData) => boolean, cat: Catalogue): LigneDeModificateur | null {
  const r = [...rangees(id, cat).values()].find((x) => retient(x.rangee));
  return r ? ligne(id, r, r.mod) : null;
}

/** Ce que précise une lecture de rangée : `ajuste` transforme le modificateur LU, dans l'échelle de la rangée, quand une
 *  autre règle le module (Salve par tir, Ambidextre, Tireur embusqué) ; `canal`, la portée de l'attaque qui la lit. */
export interface LectureDeRangee {
  ajuste?: (base: number) => number;
  canal?: Exclude<PorteeDAssaut, 'all'>;
}

function ligne(id: RegleChiffree, { rangee: r, echelle }: RangeeEnVigueur, mod: number): LigneDeModificateur | null {
  switch (echelle) {
    case 'bande': return null;
    case 'source': return { label: r.label, famille: r.famille, ref: refDeRegle(id), sens: r.sens!, cause: `regles/${id}/${r.id}` };
    case 'dr': return { label: r.label, famille: r.famille, ref: refDeRegle(id), dr: mod };
    case 'valeur': return { label: r.label, famille: r.famille, ref: refDeRegle(id), value: mod };
  }
}

const vise = (r: RangeeEnVigueur, canal: LectureDeRangee['canal']): boolean =>
  canal === undefined || r.rangee.canal === undefined || r.rangee.canal === 'all' || r.rangee.canal === canal;

/**
 * La ligne de la rangée `cle` de la règle `id` : libellé, famille et renvoi de la fiche, de valeur, de DR ou de source
 * selon la rangée en vigueur ; `null` quand elle n'est pas en vigueur sous le catalogue (variante qui la retire, livre retiré),
 * ne vise pas le `canal` lu, ou n'est qu'une bande.
 */
export function ligneDeRegle<R extends RegleChiffree>(
  id: R, cle: RangeeDe<R>, opts: LectureDeRangee = {}, cat: Catalogue = catalogueDuProcessus(),
): LigneDeModificateur | null {
  const r = rangees(id, cat).get(cle);
  return r && vise(r, opts.canal) ? ligne(id, r, opts.ajuste ? opts.ajuste(r.mod) : r.mod) : null;
}

/** La ligne de la posture défensive de `c` au Test de défense qui emploie `skill`, `null` hors de la Compétence choisie.
 *  LDB 13 l.108-110 ; CRB 034 l.43-45 */
export function ligneDeLaPosture(c: Combatant, skill: RefDesignee | undefined, cat: Catalogue): LigneDeModificateur | null {
  return c.defensiveStance && skill && refCouvre(c.defensiveStance, skill) ? ligneDeRegle('sur-la-defensive', 'sur-la-defensive', undefined, cat) : null;
}

/** `l` comptée au DR d'un Test joué au seul DR, que sa rangée soit de valeur ou de DR. CRB 116 l.19 ; MDG 73 l.73 */
export function ligneAuDR(l: LigneDeModificateur): LigneDeDR {
  if (!('value' in l)) return { ...l, dr: montantDe(l) };
  const { value, ...ligne } = l;
  return { ...ligne, dr: drDuPourcentage(value) };
}

/** `ligneDeRegle` d'un lecteur dont le Test n'a que la colonne de valeur : une rangée en vigueur de DR ou de source y est
 *  une donnée que ce lecteur ne sait pas compter, et LÈVE. */
export function ligneDeValeur<R extends RegleChiffree>(
  id: R, cle: RangeeDe<R>, opts: LectureDeRangee = {}, cat: Catalogue = catalogueDuProcessus(),
): ModLine | null {
  const l = ligneDeRegle(id, cle, opts, cat);
  if (l && !('value' in l)) throw new Error(`Règle « ${id} » : la rangée « ${cle} » n'est pas de valeur sous ce catalogue, et son lecteur n'a que la colonne de valeur.`);
  return l;
}

/** Le renvoi Codex d'une règle chiffrée, pour une ligne dont la valeur est CALCULÉE hors de ses rangées
 *  (le résidu d'un tir dévié). Une valeur littérale à côté de lui est refusée (`rule-refs.test.ts`). */
export const refDeRegle = (id: RegleChiffree): CibleEnVue => ({ category: 'regles', id });

/** La ligne du palier (`findTierEntry`) atteint par `n` parmi les rangées en vigueur à `seuil` ; `null` sous le plus bas. */
export function ligneParSeuil(id: RegleChiffree, n: number, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  const r = findTierEntry([...rangees(id, cat).values()].filter((x): x is RangeeEnVigueur & { rangee: { seuil: number } } => x.rangee.seuil !== undefined).map((x) => ({ ...x, seuil: x.rangee.seuil })), n);
  return r ? ligne(id, r, r.mod) : null;
}
