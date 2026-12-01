/**
 * Comparaison d'équipement (PUR). Compare un objet (acheté au marchand) à l'objet du MÊME
 * emplacement actuellement équipé par un héros, pour l'accordéon « équiper » du marchand (retour
 * utilisateur : montrer le gain/la perte avant d'équiper). Aucune règle inventée — ne compare que
 * des stats déjà portées par les trappings (Dégâts, Allonge, Portée, Qualités, PA d'armure ;
 * Protection des boucliers via l'Atout « Protectrice N »). Présentation pure → testable hors UI.
 */
import type { Combatant, HitLocation, WeaponDamageSpec, QualityInstance } from './types';
import { type GabaritDObjet, damageScore, paNette, isShieldItem, isUnarmed, damageString, unarmedWeapon, reachRankOf } from './items';
import { effectiveRange } from './weaponDamage';
import { bonusDeForce } from './characteristics';
import { resolveQualities } from './qualities/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { qualityRefLabel } from '../data/schemas/catalogue/libelles';
import { ZONES_D_ARMURE } from './classementDeTrait';

export type Trend = 'up' | 'down' | 'same';
export interface CompareRow {
  label: string;
  current: string;
  next: string;
  trend: Trend;
}
export interface EquipComparison {
  slot: 'melee' | 'distance' | 'armor' | 'shield' | 'other';
  /** Nom de l'objet du même emplacement déjà équipé par le héros (null = rien / mains nues). */
  currentName: string | null;
  rows: CompareRow[];
}

const trendOf = (n: number): Trend => (n > 0 ? 'up' : n < 0 ? 'down' : 'same');
/** Indice de l'Atout « Protectrice N » (PA d'un bouclier en parade, LDB 62 l.296) — lecture structurée. */
const protectrice = (q: QualityInstance[]): number => q.find((x) => x.id === 'protectrice')?.value ?? 0;

export function compareEquip(
  item: GabaritDObjet, hero: Combatant, cat: Catalogue = catalogueDuProcessus(),
): EquipComparison {
  const items = hero.items ?? [];
  // « Actuellement équipé » pour une ARME = l'arme tenue dans le set actif (les Weapon dérivés `hero.weapons`).
  // L'armure, elle, est pilotée par `equipped`.
  const wielded = (hero.weapons ?? []).filter((w) => !isUnarmed(w));

  if (isShieldItem(item)) {
    const cur = wielded.find((w) => isShieldItem(w));
    const cp = protectrice(cur?.qualities ?? []);
    const np = protectrice(item.qualities);
    return {
      slot: 'shield',
      currentName: cur?.label ?? null,
      rows: [{ label: 'Protection', current: cp ? `Protectrice ${cp}` : '—', next: np ? `Protectrice ${np}` : '—', trend: trendOf(np - cp) }],
    };
  }

  if (item.kind === 'melee' || item.kind === 'distance') {
    const cur = wielded.find((w) => w.type === item.kind && !isShieldItem(w));
    const mainsNues = item.kind === 'melee' ? unarmedWeapon(undefined, cat) : undefined;
    const baseline: WeaponDamageSpec | undefined = mainsNues?.damage; // mains nues, LDB 62 l.28
    const curDmg = cur?.damage ?? baseline;
    const rows: CompareRow[] = [
      { label: 'Dégâts', current: cur ? damageString(cur.damage) : (baseline ? `${damageString(baseline)} (mains nues)` : '—'), next: item.damage ? damageString(item.damage) : '—', trend: trendOf(damageScore(item.damage) - damageScore(curDmg)) },
    ];
    if (item.kind === 'melee') {
      // Rien de tenu → base = mains nues, comme pour les Dégâts (Allonge Personnelle, LDB 62 l.28/l.158).
      const curReach = cur ? cur.reach ?? null : mainsNues?.reach ?? null;
      const cr = reachRankOf(curReach), nr = reachRankOf(item.reach);
      // Une Allonge hors de l'axe (« Variable », LDB 62 l.31) ou absente ne se compare pas : aucun sens affirmé.
      const trend: Trend = cr != null && nr != null ? trendOf(nr - cr) : 'same';
      rows.push({ label: 'Allonge', current: curReach ? (cur ? curReach : `${curReach} (mains nues)`) : '—', next: item.reach ?? '—', trend });
    } else {
      const bf = () => bonusDeForce(hero, cat); // BF du porteur, évalué SEULEMENT pour une Portée de jet `{bf}`
      const curR = effectiveRange(cur?.range, bf), nextR = effectiveRange(item.range, bf);
      rows.push({ label: 'Portée', current: curR != null ? `${curR} m` : '—', next: nextR != null ? `${nextR} m` : '—', trend: trendOf((nextR ?? 0) - (curR ?? 0)) });
    }
    const cq = cur ? resolveQualities(cur, cat).map((r) => qualityRefLabel(r.instance, cat)) : [];
    const nq = resolveQualities(item, cat).map((r) => qualityRefLabel(r.instance, cat));
    rows.push({ label: 'Qualités', current: cq.length ? cq.join(', ') : '—', next: nq.length ? nq.join(', ') : '—', trend: 'same' });
    return { slot: item.kind, currentName: cur?.label ?? null, rows };
  }

  if (item.kind === 'armor') {
    const cur = items.filter((i) => i.equipped && i.kind === 'armor');
    const paDeZone = (i: GabaritDObjet, locs: readonly HitLocation[]): number[] =>
      locs.filter((l) => i.locs?.includes(l)).map((l) => paNette(i, l));
    const rows: CompareRow[] = [];
    for (const z of ZONES_D_ARMURE) {
      if (!z.locs.some((l) => item.locs?.includes(l))) continue;
      const newPA = Math.max(...paDeZone(item, z.locs));
      const curPA = Math.max(0, ...cur.flatMap((i) => paDeZone(i, z.locs)));
      // Le modèle prend le MAX par localisation (recomputeLoadout) → gain seulement si la neuve fait mieux.
      rows.push({ label: `PA ${z.label}`, current: String(curPA), next: String(Math.max(curPA, newPA)), trend: trendOf(newPA - curPA) });
    }
    return { slot: 'armor', currentName: cur.map((i) => i.label).join(', ') || null, rows };
  }

  return { slot: 'other', currentName: null, rows: [] };
}
