import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { effectiveTalents } from '../talentsPossedes';
import type { Combatant } from '../types';
import { isPsychAfflictionActive } from '../psychology';
import type { CombatFeature, CombatFeatureCtx } from './types';

/** Capacités de combat présentes sur le combattant, lues de la DONNÉE (`combat`) de ses afflictions psychologiques
 *  actives, au niveau 1, et des talents POSSÉDÉS (`effectiveTalents` : niveau = times, plafonné au Maxi numérique en vigueur ; un talent ACCORDÉ
 *  par un effet actif, op `grantTalent`, au niveau 1 tant que l'effet dure ; un talent SUSPENDU, op
 *  `suppressTalents`, absent). La définition provient du catalogue composé (#563/#564). CRB 021 l.5, l.137 */
export function featuresOf(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { def: CombatFeature; ctx: CombatFeatureCtx }[] {
  const out: { def: CombatFeature; ctx: CombatFeatureCtx }[] = [];
  for (const t of effectiveTalents(c, cat)) {
    const talent = entreeDe('talents', t.talentId, cat);
    const def = talent?.combat;
    if (!def) continue;
    const level = typeof talent.max === 'number' ? Math.min(t.times ?? 1, talent.max) : t.times ?? 1;
    out.push({ def, ctx: { combatant: c, source: { kind: 'talent', id: t.talentId }, level, spec: t.spec } });
  }
  // CRB 041 l.31
  for (const p of c.psychState ?? []) {
    const def = entreeDe('psychologies', p.type, cat)?.combat;
    if (def && isPsychAfflictionActive(p, cat)) out.push({ def, ctx: { combatant: c, source: { kind: 'psychologie', id: p.type }, level: 1 } });
  }
  return out;
}

/** Somme des niveaux des capacités vérifiant `pred` (0 si aucune). */
export function levelSum(c: Combatant, pred: (d: CombatFeature) => boolean, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).reduce((s, { def, ctx }) => s + (pred(def) ? ctx.level : 0), 0);
}

/** LDB 10, Âme pure ; LDB 19 l.80. */
export function talentCorruptionThreshold(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d.corruptionThreshold, cat);
}
