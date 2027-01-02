import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { valeurSansTirage } from '../formule';
import { effectiveTalents } from '../talentsPossedes';
import type { PorteurDeTalents, SujetDeLaLigneTests } from '../talentsPossedes';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import type { Combatant, LigneDeDR } from '../types';
import { afflictionsDe, isPsychAfflictionActive } from '../psychology';
import type { CombatFeature, CombatFeatureCtx } from './types';

/** Capacités de combat présentes sur le combattant, lues de la DONNÉE (`combat`) de ses afflictions psychologiques
 *  actives, au niveau 1, et des talents POSSÉDÉS (`effectiveTalents` : niveau = times ; un talent ACCORDÉ
 *  par un effet actif, op `grantTalent`, au niveau 1 tant que l'effet dure ; un talent SUSPENDU, op
 *  `suppressTalents`, absent). La définition provient du catalogue composé (#563/#564). CRB 021 l.5, l.137 */
export function featuresOf(c: Combatant | (PorteurDeTalents & { psychState?: undefined }), cat: Catalogue = catalogueDuProcessus()): { def: CombatFeature; ctx: CombatFeatureCtx }[] {
  const out: { def: CombatFeature; ctx: CombatFeatureCtx }[] = [];
  for (const t of effectiveTalents(c, cat)) {
    const def = entreeDe('talents', t.talentId, cat)?.combat;
    if (!def) continue;
    const source = { kind: 'talent', id: t.talentId } as const;
    out.push({ def, ctx: { source, level: t.times, spec: t.spec } });
    if (def.parPrise) out.push({ def: def.parPrise[Math.min(t.times, def.parPrise.length) - 1], ctx: { source, level: 1, spec: t.spec } });
  }
  // CRB 041 l.31
  for (const p of c.psychState ? afflictionsDe(c, cat) : []) {
    const def = entreeDe('psychologies', p.type, cat)?.combat;
    if (def && isPsychAfflictionActive(p, cat)) out.push({ def, ctx: { source: { kind: 'psychologie', id: p.type }, level: 1 } });
  }
  return out;
}

/** Somme des niveaux des capacités vérifiant `pred` (0 si aucune). */
export function levelSum(c: Combatant, pred: (d: CombatFeature) => boolean, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).reduce((s, { def, ctx }) => s + (pred(def) ? ctx.level : 0), 0);
}

/** Ce que les Talents de `c` ajoutent par la formule de `champ`, par niveau, lue de `ref` (`c` par défaut). LDB 10 l.269 ;
 *  LDB 19 l.80 ; CRB 021 l.494, l.644, l.660 */
export function talentFormule(
  c: Combatant, champ: 'corruptionThreshold' | 'encumbranceBonus', cat: Catalogue = catalogueDuProcessus(), ref: Parameters<typeof valeurSansTirage>[1] = c,
): number {
  return featuresOf(c, cat).reduce((s, { def, ctx }) => {
    const formule = def[champ];
    return formule === undefined ? s : s + ctx.level * valeurSansTirage(formule, ref, cat);
  }, 0);
}

/** Ce que les Talents de `c` ajoutent par `champ`, par niveau. LDB 10 l.390, l.800 ; CRB 021 l.534 */
export const enPlusParNiveau = (c: Combatant, champ: 'guerisonEnPlus' | 'souffleEnPlus' | 'degatsAuxObjets', cat: Catalogue): number =>
  featuresOf(c, cat).reduce((n, { def, ctx }) => n + (def[champ] ?? 0) * ctx.level, 0);

/** Les DR que les Talents de `c` donnent au Test opposé de Force `q`, chacun à son nom. LDB 10 l.603 ; CRB 021 l.644 */
export function drDeForceOpposee(c: Combatant, q: SujetDeLaLigneTests, cat: Catalogue): LigneDeDR[] {
  if (q.contexte !== 'oppose' || q.skill || q.characteristic !== 'force') return [];
  return featuresOf(c, cat).flatMap(({ def, ctx: { source, level, spec } }) => (def.forceOpposee && source.kind === 'talent'
    ? [{ label: refLabel('talents', { id: source.id, spec }, undefined, cat), dr: def.forceOpposee * level, famille: 'jet' as const, ref: { category: 'talents' as const, id: source.id } }] : []));
}
