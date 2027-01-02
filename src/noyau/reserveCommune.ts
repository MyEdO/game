/** La réserve de Chance que partagent les porteurs d'un même Sort (op `reserveDeChance`) : chacun garde ses points, la
 *  réserve en est la somme. LDB 48 l.157 ; CRB 071 l.253 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { effectRef } from '../engine/conditions';
import { lancerDe, type EffetsRetires } from '../engine/dispel';
import { entreeDeFait, type Applique, type FaitDeReserve } from '../engine/faits';
import { effetsAgissants } from '../engine/suspension';
import { varierLaReserve } from '../engine/talentEffects';
import type { ActiveEffect, Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { chanceInterdite } from '../engine/skills';
import { acteursEnJeu } from './monde/combatants';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** La réserve que nomme l'effet `e` : le Sort qui la forme et son lanceur ; `null` pour tout autre effet. */
function reserveDe(e: ActiveEffect): string | null {
  if (!e.passive?.some((o) => o.op === 'reserveDeChance')) return null;
  const ref = effectRef(e);
  return JSON.stringify([ref?.category ?? null, ref?.id ?? e.label, lancerDe(e)?.casterId ?? null]);
}

/** Ceux de `tous` qui puisent à la réserve de `c`, `c` compris. */
function partenaires(c: Combatant, tous: readonly Combatant[]): Combatant[] {
  const reserves = new Set(effetsAgissants(c).flatMap((e) => reserveDe(e) ?? []));
  if (!reserves.size) return [c];
  return [c, ...tous.filter((x) => x.id !== c.id && effetsAgissants(x).some((e) => reserves.has(reserveDe(e) ?? '')))];
}

/** Les Points de Chance que `c` peut dépenser, ceux de sa réserve commune compris. LDB 48 l.157 */
export const chanceDisponible = (c: Combatant, tous: readonly Combatant[]): number => partenaires(c, tous).reduce((n, x) => n + (x.fortune ?? 0), 0);

/** Ce qui refuse à `c` de dépenser `points` de Chance, `null` s'il le peut. LDB 17 l.23-25 */
export const refusDeLaChance = (s: Parameters<typeof acteursEnJeu>[0], c: Combatant, points: number, cat: Catalogue): RaisonDuRefus | null =>
  (chanceInterdite(c, undefined, cat) ? { motif: 'jetFerme', fermeture: 'chanceInterdite' }
    : chanceDisponible(c, acteursEnJeu(s)) < points ? { motif: 'jetFerme', fermeture: 'sansChance' } : null);

/** `points` de Chance que `c` dépense : les siens, puis ceux des mieux pourvus de sa réserve commune ; un fait par
 *  réserve entamée. LDB 48 l.157 */
export function debiterLaChance(c: Combatant, tous: readonly Combatant[], points: number, cat: Catalogue = catalogueDuProcessus()): { porteur: Combatant; fait: FaitDeReserve }[] {
  const [moi, ...autres] = partenaires(c, tous);
  const faits: { porteur: Combatant; fait: FaitDeReserve }[] = [];
  let reste = points;
  for (const porteur of [moi, ...autres.sort((a, b) => (b.fortune ?? 0) - (a.fortune ?? 0))]) {
    const fait = reste > 0 ? varierLaReserve(porteur, 'fortune', -Math.min(reste, porteur.fortune ?? 0), cat) : null;
    if (!fait) continue;
    reste += fait.valeur;
    faits.push({ porteur, fait });
  }
  return faits;
}

/** Rend leur part aux vivants d'une réserve commune que ferment les retraits `retraits` d'effets : à parts égales entre ceux
 *  qui ont des Points de Chance à eux, le reste aux plus démunis ; un partage déjà égal ne bouge pas. LDB 48 l.157 ;
 *  CRB 071 l.253 */
export function partagerLaChance(retraits: readonly EffetsRetires[], tous: readonly Combatant[], cat: Catalogue): Applique {
  const reserves = new Set(retraits.flatMap(({ echus }) => echus.flatMap((e) => reserveDe(e) ?? [])));
  if (!reserves.size) return [];
  const en = (effets: readonly ActiveEffect[]): boolean => effets.some((e) => reserves.has(reserveDe(e) ?? ''));
  const membres = [...new Set([...retraits.filter(({ echus }) => en(echus)).map(({ porteur }) => porteur), ...tous.filter((x) => en(x.activeEffects ?? []))])]
    .filter((x) => x.fortune !== undefined);
  const vivants = membres.filter((x) => !x.dead).sort((a, b) => (a.fortune ?? 0) - (b.fortune ?? 0));
  const aux = vivants.map((x) => x.fortune ?? 0);
  if (!vivants.length || (membres.every((x) => !x.dead || !x.fortune) && Math.max(...aux) - Math.min(...aux) <= 1)) return [];
  const total = membres.reduce((n, x) => n + (x.fortune ?? 0), 0);
  const parts = new Map(vivants.map((x, i) => [x, Math.floor(total / vivants.length) + (i < total % vivants.length ? 1 : 0)]));
  return membres.flatMap((x) => {
    const fait = varierLaReserve(x, 'fortune', (parts.get(x) ?? 0) - (x.fortune ?? 0), cat);
    return fait ? [entreeDeFait(x, fait)] : [];
  });
}
