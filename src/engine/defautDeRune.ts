/**
 * LE DÉFAUT D'UNE RUNE (`QualityInstance.rune.defaut`) : caché jusqu'à la première activation, puis l'issue que tire sa
 * table. SEULE lecture et seule écriture de cet état. DPG 33 l.45-60
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { degatSansRempart } from './items/usure';
import { itemLabel } from './items/don';
import { entreeDeDonnee, type EntreeDuJournal, type MomentDuDefaut } from './journal';
import { usagesEnCours, type PouvoirRechargeable } from './recharge';
import type { IssueDeDefaut, ItemInstance, QualityInstance, SommeilDeRune } from './types';

/** La minute que laissent les deux pires issues, un Round de combat. DPG 33 l.57-58 */
const DERNIERE_MINUTE = 1;

/** L'issue révélée du défaut de la rune `q`, `undefined` d'une rune sans défaut ou au défaut encore caché. */
export const defautRevele = ({ rune }: QualityInstance): IssueDeDefaut | undefined => (rune?.defaut === 'latent' ? undefined : rune?.defaut);

/** Ce qui révèle un défaut : l'éveil que déclare le genre de la rune (`runique.eveil`), ou son usage si elle se recharge. DPG 33 l.51 */
export type EveilDeRune = NonNullable<NonNullable<ReturnType<typeof entreeDe<'artefacts'>>>['runique']>['eveil'] | 'usage';

/** Les runes éveillées de `it` au défaut caché que révèle `eveil`, une entrée par exemplaire. DPG 33 l.37, l.43, l.51 */
export const runesALEveil = (it: ItemInstance, eveil: EveilDeRune, cat: Catalogue): string[] => it.qualities.flatMap(({ id, rune }) => {
  if (rune?.defaut !== 'latent' || rune.dort) return [];
  const q = garanti(entreeDe('qualities', id, cat), id, 'rune');
  return (q.recharge ? 'usage' : (q.artefacts ?? []).flatMap((genre) => entreeDe('artefacts', genre, cat)?.runique?.eveil ?? [])[0]) === eveil ? [id] : [];
});

/** Une rune capricieuse `rune` de l'objet `objet` éveillée dans ce combat, une entrée par exemplaire : jusqu'à sa fin quand son
 *  porteur l'a payée, sinon jusqu'au bout de l'Action `action` qui en a révélé le défaut. DPG 33 l.51, l.60 */
export interface RuneReveillee { objet: string; rune: string; action?: string }

type MomentDuCombat = { round: number; turn: number; actionsDePlus?: number; actionsImmediates?: { readonly reprise?: string | null }; runesReveillees?: readonly RuneReveillee[] };

/** L'Action en cours : son Round, son Tour et son rang dans le Tour, ou hors du tour. ADE II 04 l.238 ; VDM 04 l.349 */
export const actionEnCours = ({ round, turn, actionsDePlus = 0, actionsImmediates }: MomentDuCombat): string =>
  `${round}/${turn}/${actionsImmediates?.reprise === undefined ? actionsDePlus : 'immediate'}`;

/** Les runes capricieuses éveillées à ce moment du combat ; aucune hors combat. DPG 33 l.60 */
export const runesReveilleesDe = (combat: MomentDuCombat | null): readonly RuneReveillee[] =>
  (combat?.runesReveillees ?? []).filter(({ action }) => action === undefined || action === actionEnCours(combat!));

/** La rune `q` est-elle une rune capricieuse qui agit sans qu'on en use ? DPG 33 l.60 */
export const estCapricieusePassive = (q: QualityInstance, cat: Catalogue): boolean =>
  defautRevele(q) === 'capricieuse' && entreeDe('qualities', q.id, cat)?.recharge === undefined;

/** Ce qui endort chaque Qualité de `it` par son défaut capricieux, dans leur ordre : une rune à usage dont le porteur n'a pas
 *  de `chance`, une autre tant qu'elle n'est pas des `reveillees`. DPG 33 l.60 */
export function capricesDe(it: ItemInstance, chance: number, reveillees: readonly RuneReveillee[], cat: Catalogue): (SommeilDeRune | undefined)[] {
  const eveils = reveillees.filter((r) => r.objet === it.uid).map((r) => r.rune);
  return it.qualities.map((q) => {
    if (defautRevele(q) !== 'capricieuse') return undefined;
    if (!estCapricieusePassive(q, cat)) return chance > 0 ? undefined : { motif: 'capricieuse', aUsage: true };
    const paye = eveils.indexOf(q.id);
    if (paye < 0) return { motif: 'capricieuse' };
    eveils.splice(paye, 1);
    return undefined;
  });
}

/** Les runes de `it` que 1 point de Chance réveille, une entrée par exemplaire : celles que leur seul défaut endort. DPG 33 l.60 */
export const runesAReveiller = (it: ItemInstance): string[] =>
  it.qualities.flatMap(({ id, rune }) => (rune?.dort?.motif === 'capricieuse' && !rune.dort.aUsage ? [id] : []));

/** L'usage de `pouvoir` à l'heure `maintenant` prend-il une rune capricieuse : tous les usages de ses exemplaires sans ce défaut
 *  sont pris ? DPG 33 l.60 ; DPG 34 l.219 */
export function usageCapricieux(it: ItemInstance, pouvoir: PouvoirRechargeable, maintenant: number): boolean {
  if (pouvoir.src.kind !== 'qualite') return false;
  const veillent = it.qualities.filter((q) => q.id === pouvoir.src.id && !q.rune?.dort);
  const saines = veillent.filter((q) => defautRevele(q) !== 'capricieuse');
  return saines.length < veillent.length && usagesEnCours(it, pouvoir, maintenant).length >= (saines.length * (pouvoir.recharge.usages ?? 1)) / veillent.length;
}

/** Ce que dit le réveil de la rune `id` de `it`. DPG 33 l.60 */
export const direLeReveil = (it: ItemInstance, id: string, cat: Catalogue): EntreeDuJournal => dire(it, id, 'capricieuse', { moment: 'reveil' }, cat);

/** Ce qui arrive à `it` par le défaut de sa rune `id`, au journal ; une rune que le groupe ignore ne se nomme pas. ADE II 04 l.154 */
const dire = (it: ItemInstance, id: string, issue: IssueDeDefaut, moment: MomentDuDefaut, cat: Catalogue): EntreeDuJournal =>
  entreeDeDonnee(it.qualities.some((q) => q.id === id && q.tue) ? { category: 'regles', id: 'runes-naines-regles' } : { category: 'qualities', id }, { nature: 'defautDeRune', objet: dataLabel(itemLabel(it, cat)), issue, ...moment });

/** La rune `id` de `it`, porté parmi `items`, inflige 1 Dégât à l'objet, que rien ne pare. DPG 33 l.60 ; DPG 34 l.167 */
const user = (items: readonly ItemInstance[], it: ItemInstance, id: string, cat: Catalogue): EntreeDuJournal =>
  dire(it, id, 'usure', { moment: 'usure', ...(degatSansRempart(items, it, cat) === 'brisee' ? { brise: true } : {}) }, cat);

/** Écrit l'issue `issue`, tirée au dé `jet` à la minute `maintenant`, sur la première rune `id` au défaut caché de `it`, porté
 *  parmi `items` ; rend ce qui le dit. DPG 33 l.51-60 */
export function revelerLeDefaut(items: readonly ItemInstance[], it: ItemInstance, id: string | undefined, issue: IssueDeDefaut, maintenant: number, jet: number | undefined, cat: Catalogue): EntreeDuJournal[] {
  const revelee = it.qualities.find((q) => q.id === id && q.rune?.defaut === 'latent');
  if (!revelee?.rune) return [];
  const { rune } = revelee;
  const bornee = issue === 'consumee' || issue === 'dissipee';
  it.qualities = it.qualities.map((q) => (q === revelee ? { ...revelee, rune: { ...rune, defaut: issue }, ...(bornee ? { jusquA: maintenant + DERNIERE_MINUTE } : {}) } : q));
  return [dire(it, revelee.id, issue, { moment: 'revele', ...(jet === undefined ? {} : { jet }) }, cat), ...(issue === 'usure' ? [user(items, it, revelee.id, cat)] : [])];
}

/** Éteint les runes de `it` que leur défaut arrête à la minute `a` ; celle qui se consume détruit l'objet et toutes ses
 *  runes. Rend ce qui le dit, rien quand aucune ne s'arrête. DPG 33 l.57-58 */
export function finirLesDefauts(it: ItemInstance, a: number, cat: Catalogue): EntreeDuJournal[] {
  const finies = it.qualities.flatMap((q) => { const issue = q.jusquA !== undefined && q.jusquA <= a ? defautRevele(q) : undefined; return issue ? [{ q, issue }] : []; });
  const fatale = finies.find((f) => f.issue === 'consumee');
  if (!fatale) return eteindre(it, finies, cat);
  it.qualities = it.qualities.filter((q) => !entreeDe('qualities', q.id, cat)?.rune);
  it.destroyed = true;
  it.equipped = false;
  return [dire(it, fatale.q.id, fatale.issue, { moment: 'fin' }, cat)];
}

/** Clôt l'aventure pour `it`, porté parmi `items` : ses runes éphémères s'éteignent, chacune de celles qui l'usent lui
 *  inflige 1 Dégât. Rend ce qui le dit. DPG 33 l.59-60 */
export function defautsALaFinDeLAventure(items: readonly ItemInstance[], it: ItemInstance, cat: Catalogue): EntreeDuJournal[] {
  if (it.destroyed) return [];
  const ephemeres = it.qualities.flatMap((q) => (defautRevele(q) === 'ephemere' ? [{ q, issue: 'ephemere' as const }] : []));
  const usent = it.qualities.filter((q) => defautRevele(q) === 'usure');
  return [...eteindre(it, ephemeres, cat), ...usent.flatMap(({ id }) => (it.destroyed ? [] : [user(items, it, id, cat)]))];
}

/** Ôte de `it` les runes `finies` ; rend ce qui le dit. */
function eteindre(it: ItemInstance, finies: readonly { q: QualityInstance; issue: IssueDeDefaut }[], cat: Catalogue): EntreeDuJournal[] {
  if (finies.length) it.qualities = it.qualities.filter((q) => !finies.some((f) => f.q === q));
  return finies.map(({ q, issue }) => dire(it, q.id, issue, { moment: 'fin' }, cat));
}
