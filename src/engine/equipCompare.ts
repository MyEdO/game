/**
 * Comparaison d'équipement (PUR). Compare un objet (acheté au marchand) à l'objet du MÊME
 * emplacement actuellement équipé par un héros, pour l'accordéon « équiper » du marchand (retour
 * utilisateur : montrer le gain/la perte avant d'équiper). Aucune règle inventée — ne compare que
 * des stats déjà portées par les trappings (Dégâts, Allonge, Portée, Qualités, PA d'armure ;
 * Protection des boucliers via la qualité qui leur donne leurs PA). Présentation pure → testable hors UI.
 */
import type { Combatant, HitLocation, WeaponDamageSpec } from './types';
import { type GabaritDObjet } from './items/gabarit';
import { damageScore, isShieldItem, isUnarmed, damageString, reachRankOf } from './items/arme';
import { mainsNuesDe } from './items/armesDuPorteur';
import { paNette } from './pieceDArmure';
import { effectiveRange } from './weaponDamage';
import { bonusDeForce } from './characteristics';
import { qualiteACapacite, qualitesDeLArmeEtDeSonObjet, qualitesDeLObjet, type resolveQualities } from './qualities/dispatch';
import { objetSourceDeLArme } from './weaponLoad';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { qualityRefLabel } from '../data/schemas/catalogue/libelles';
import { ZONES_D_ARMURE } from './classementDeTrait';

/** Le sens d'un écart entre l'objet porté et l'objet comparé. */
export type Trend = 'up' | 'down' | 'same';
/** Une ligne de la comparaison de deux équipements. */
export interface CompareRow {
  label: string;
  current: string;
  next: string;
  trend: Trend;
}
/** La comparaison d'un objet avec ce que le héros porte au même emplacement. */
export interface EquipComparison {
  slot: 'melee' | 'distance' | 'armor' | 'shield' | 'other';
  /** Nom de l'objet du même emplacement déjà équipé par le héros (null = rien / mains nues). */
  currentName: string | null;
  rows: CompareRow[];
}

const trendOf = (n: number): Trend => (n > 0 ? 'up' : n < 0 ? 'down' : 'same');
/** La qualité qui donne ses PA à un bouclier sous `cat` (`parryAP` ou `paDeBouclier`), son Indice et son libellé. LDB 62 l.294 ;
 *  CRB 087 l.32-40 */
function protection(w: Parameters<typeof resolveQualities>[0], cat: Catalogue): { indice: number; libelle: string } | undefined {
  const p = qualiteACapacite(w, 'parryAP', cat) ?? qualiteACapacite(w, 'paDeBouclier', cat);
  return p && { indice: p.indice, libelle: qualityRefLabel(p.qualite.instance, cat) };
}

/** Compare `item` à ce que `hero` porte au même emplacement. */
export function compareEquip(
  item: GabaritDObjet, hero: Combatant, cat: Catalogue = catalogueDuProcessus(),
): EquipComparison {
  const items = hero.items ?? [];
  // « Actuellement équipé » pour une ARME = l'arme tenue dans le set actif (les Weapon dérivés `hero.weapons`).
  // L'armure, elle, est pilotée par `equipped`.
  const wielded = (hero.weapons ?? []).filter((w) => !isUnarmed(w));

  if (isShieldItem(item)) {
    const cur = wielded.find((w) => isShieldItem(w));
    const cp = cur && protection(cur, cat);
    const np = protection(item, cat);
    return {
      slot: 'shield',
      currentName: cur?.label ?? null,
      rows: [{ label: 'Protection', current: cp?.libelle ?? '—', next: np?.libelle ?? '—', trend: trendOf((np?.indice ?? 0) - (cp?.indice ?? 0)) }],
    };
  }

  if (item.kind === 'melee' || item.kind === 'distance') {
    const cur = wielded.find((w) => w.type === item.kind && !isShieldItem(w));
    const mainsNues = item.kind === 'melee' ? mainsNuesDe(hero, cat) : undefined;
    const baseline: WeaponDamageSpec | undefined = mainsNues?.damage; // mains nues, LDB 62 l.28
    const curDmg = cur?.damage ?? baseline;
    const rows: CompareRow[] = [
      { label: 'Dégâts', current: cur ? damageString(cur.damage) : (baseline ? `${damageString(baseline)} (mains nues)` : '—'), next: item.damage ? damageString(item.damage) : '—', trend: trendOf(damageScore(item.damage) - damageScore(curDmg)) },
    ];
    if (item.kind === 'melee') {
      // Rien de tenu → base = mains nues, comme pour les Dégâts (Allonge Personnelle, LDB 62 l.28/l.156).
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
    const cq = cur ? qualitesDeLArmeEtDeSonObjet(cur, objetSourceDeLArme(hero, cur), cat).map((r) => qualityRefLabel(r.instance, cat)) : [];
    const nq = qualitesDeLObjet(item, cat).map((r) => qualityRefLabel(r.instance, cat));
    rows.push({ label: 'Qualités', current: cq.length ? cq.join(', ') : '—', next: nq.length ? nq.join(', ') : '—', trend: 'same' });
    return { slot: item.kind, currentName: cur?.label ?? null, rows };
  }

  if (item.kind === 'armor') {
    const cur = items.filter((i) => i.equipped && i.kind === 'armor');
    const paDeZone = (i: GabaritDObjet, locs: readonly HitLocation[]): number[] =>
      locs.filter((l) => i.locs?.includes(l)).map((l) => paNette(i, l, cat));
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
