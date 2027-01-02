import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { ScheduledRespawn } from '../pendings/echeances';
import type { Combatant, EffectSource, ActiveEffect } from '../../engine/types';
import { applyOps } from '../../engine/ops';
import {
  referentDuLancer,
  resolveFormula,
  slBonus,
} from '../../engine/formule';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { estUnDelai, TEMPS_DU_DIFFERE } from '../../engine/faitsDOp';
import type { DrsDuCtx } from '../../engine/formule';
import type { Applique } from '../../engine/faits';
import type { EffectOp } from '../../engine/flowCore';
import { ecrireLesZones } from '../combatPlacement';
import { removeActiveEffects } from '../../engine/conditions';
import { flowPorteUneOp } from '../../engine/flowCore';
import { PSY } from '../../engine/psych/registry';
import { sourcePsyAuCombat } from '../monde/porteurs';
import { etiquetteDeLaZone, zonesEnJeu } from '../monde/zones';
import type { BattleZone } from '../monde/zones';
import { porteurParId } from '../monde/combatants';
import type { EntreeDuJournal } from '../../engine/journal';
import { perdreLesSoins } from './soins';

/** Prédicat de l'effet dont l'échéance finit la Peur de la source `id`. VDM 51 l.134-136 */
export const estLaFinDeLaPeur = (id: string) => (e: ActiveEffect): boolean =>
  !!e.flowAtExpiry && flowPorteUneOp(e.flowAtExpiry, (o) => o.op === 'endPsych' && o.sourceId === id);

/** Remplace les zones en jeu par `zones` ; en combat, la Peur d'un Sort dont aucune ne demeure finit sur tous ses porteurs, et rend
 *  ses lignes. LDB 21 l.25-27 ; VDM 51 l.136 ; VDM 57 l.62-66 */
export function changerLesZones(get: Get, set: SetFn, zones: BattleZone[]): EntreeDuJournal[] {
  const { battle, catalogue: cat, forgerUnId: idNeuf } = get();
  const demeurent = new Set(zones.map(etiquetteDeLaZone));
  const finies = new Set(zonesEnJeu(get(), cat).flatMap((z) => { const id = etiquetteDeLaZone(z); return id === undefined || demeurent.has(id) ? [] : [id]; }));
  ecrireLesZones(get, set, zones);
  if (!battle) return [];
  const lignes: Applique = [];
  for (const sourceId of finies) for (const c of battle.combatants) {
    removeActiveEffects(c, estLaFinDeLaPeur(sourceId), lignes, cat);
    if (c.psychState?.some((p) => p.type === PSY.peur && p.sourceId === sourceId))
      lignes.push(...applyOps(c, [{ op: 'endPsych', psychType: { id: PSY.peur }, sourceId }], { idNeuf, auteurId: null, source: { kind: 'psychologie', id: PSY.peur }, label: sourcePsyAuCombat(battle, sourceId, cat).nom, catalogue: cat }));
  }
  return lignes;
}

/** Retire les zones que le défunt de `respawn` a posées par l'effet qui le reconstitue. SWC 06 l.89 */
export function eteindreLeFoyer(get: Get, set: SetFn, { caster, source }: ScheduledRespawn): void {
  const zones = get().battle?.zones;
  if (!zones || !source) return;
  for (const line of changerLesZones(get, set, zones.filter((z) => z.casterId !== caster.id || z.source?.kind !== source.kind || z.source.id !== source.id))) get().ecrireAuJournal(line);
}

/** Les ops d'un soin différé, ce qu'elles lisent de `lanceur` et du DR de son lancer résolu quand il se programme. LDB 43 l.20, l.97 ; CRB 067 l.245, l.296 */
const soinsDuLanceur = (ops: readonly GameOp[], lanceur: Combatant, drs: DrsDuCtx, cat: Catalogue): GameOp[] => ops.map((o) => {
  if (o.op === 'heal') { const { parDR, ...soin } = o; return { ...soin, amount: resolveFormula(o.amount, lanceur, undefined, undefined, undefined, undefined, undefined, drs, cat) + slBonus(drs, parDR) }; }
  if (o.op === 'cureCriticalWound') { const { countParDR, ...soin } = o; return { ...soin, count: (o.count ?? 1) + slBonus(drs, countParDR) }; }
  return o;
});

/** Programme les ops d'une op IMPURE `delayed` (ext. #50-D) dans la file `scheduledEffects` — même
 *  mécanique que l'Effet de scène `delayedEffect` (Lot 0). Échéance : `afterRounds/Minutes/Hours/Days`, dés posés, résolus
 *  MAINTENANT contre le lanceur, à défaut la cible, qu'une formule nomme par `surLaCible`. `forMinutes/Hours/Days` :
 *  durée d'horloge PROPRE des ops différées (bakée sur la feuille programmée — Délice de Ranald :
 *  pénalité après les 3 h, LDB 71 l.24). Le Flow programmé vise `cible`, par défaut le porteur par id
 *  (`on:'hero'`) ; la cible `navire` le garde (`appliquerAuNavire`). Il n'attend la main d'aucun joueur : sa cible est
 *  désignée. MDG 79 l.176 ; MyEdO/game#5325 */
export function scheduleDelayedOps(
  get: Get, set: SetFn, target: Combatant,
  op: Extract<GameOp, { op: 'delayed' }>,
  base: { now: number; label?: string; source?: EffectSource; catalogue?: Catalogue; drs?: DrsDuCtx; lanceur?: Combatant },
  cible: Pick<EffectOp, 'on' | 'heroId'> = { on: 'heros', heroId: target.id },
): void {
  const cat = base.catalogue ?? get().catalogue;
  const lanceur = base.lanceur ?? target;
  const [delayMin, forMin] = [true, false].map((delai) => TEMPS_DU_DIFFERE.filter(({ champ }) => estUnDelai(champ) === delai)
    .reduce((n, { champ, minutes }) => n + resolveFormula(op[champ] ?? 0, referentDuLancer(lanceur, target, cat), undefined, undefined, undefined, undefined, undefined, base.drs, cat) * minutes, 0));
  const executeAt = base.now + Math.max(0, delayMin);
  const flow: Flow = {
    kind: 'effet',
    effet: {
      type: 'ops', ...cible, ops: op.interruptible ? soinsDuLanceur(op.ops, lanceur, base.drs ?? {}, cat) : op.ops,
      ...(base.label ? { label: base.label } : {}),
      ...(base.source ? { source: base.source } : {}),
      ...(forMin > 0 ? { untilTime: executeAt + forMin } : {}),
    },
  };
  if (!op.interruptible) { set((s: Jeu) => ({ scheduledEffects: [...s.scheduledEffects, { executeAt, flow }] })); return; }
  perdreLesSoins(get, set);
  const de = (base.lanceur ?? target).id;
  const entre = [...new Set([target.id, de])];
  for (const id of op.interruptible === 'priere' ? [de] : entre) {
    const c = porteurParId(get(), id);
    if (c) c.soinJusqua = Math.max(executeAt, c.soinJusqua ?? 0);
  }
  set((s: Jeu) => ({ scheduledEffects: [...s.scheduledEffects, { executeAt, flow, interruptible: { entre, ...(op.interruptible === 'priere' ? { priere: { de, engagee: false } } : {}) } }] }));
}
