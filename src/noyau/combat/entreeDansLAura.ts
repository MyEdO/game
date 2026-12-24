/**
 * L'ENTRÉE dans une aura, le porteur fût-il celui qui bouge : les effets `onEntreeDansLAura` qu'elle projette, et la veille
 * qui signale l'intrus (op `sentinelle` sans Test). DPG 34 l.271, l.295, l.331
 */
import { catalogueDu } from '../../engine/catalogueDu';
import { isOutOfAction } from '../../engine/conditions';
import { entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import type { PassiveMod } from '../../engine/ops';
import { effectiveSize, SIZE_ORDER } from '../../engine/size';
import { passiveMods, passivePartLine } from '../../engine/trauma';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import type { PlayerText } from '../../i18n/playerText';
import { battleRng } from '../battleRng';
import { drainPendingLog } from '../combatEffects';
import { emitCombatEvent } from '../combatEvents';
import { ev, prolonger } from '../combatLog';
import type { Get, Set as SetFn } from '../flowTypes';
import { aurasDuCombat, objetsPoses } from '../monde/auras';
import { inBattleId } from '../monde/combatants';
import type { Pt } from '../monde/path';
import { applyTriggeredEffects, effetsDuPassif } from '../triggeredEffects';

/** Un bruit fort effraie chaque combattant en état : son `onStartled`, cause `noise`. LDB 85 l.249 ; CRB 115 l.274 */
export function effrayerDuBruit(get: Get, set: SetFn, sink: (entree: EntreeDuJournal, id: string) => void): void {
  const { battle, catalogue } = get();
  for (const c of battle?.combatants ?? []) {
    if (!isOutOfAction(c, catalogue)) emitCombatEvent('onStartled', { get, set, battle, self: c, sink: (entree) => sink(entree, c.id), triggerCtx: { rng: battleRng(), startleCause: 'noise' } });
  }
}

/** Le signal qu'un passif `m` donne de la présence de `c` : son objet, et s'il fait grand bruit ; `null` hors d'une veille
 *  sans Test, ou sous sa Taille. DPG 34 l.271, l.295 */
function signalDe(c: Combatant, m: PassiveMod, cat: Catalogue): { objet: PlayerText; bruyante: boolean } | null {
  const { op } = m;
  if (op.op !== 'sentinelle' || op.skill || SIZE_ORDER[effectiveSize(c.size)] < SIZE_ORDER[op.tailleMin]) return null;
  return { objet: dataLabel(passivePartLine(m, 0, cat).label), bruyante: !!op.bruyante };
}

/** Le premier signal que la veille donne de l'un des `rodeurs`, déjà dans son aura. DPG 34 l.271, l.295 */
export function signalDUnRodeur(rodeurs: readonly Combatant[], cat: Catalogue): { objet: PlayerText; bruyante: boolean } | undefined {
  const signaux = rodeurs.flatMap((c) => passiveMods(c, cat).flatMap((m) => signalDe(c, m, cat) ?? []));
  return signaux.find((s) => s.bruyante) ?? signaux[0];
}

/** Joue ce que `mover`, passé de `depart` aux cases de `path`, fait entrer dans une aura : lui dans celles des autres, et les
 *  autres dans la sienne ; chacune une fois par déplacement. DPG 34 l.271, l.295, l.331 */
export function franchirLesAuras(get: Get, set: SetFn, mover: Combatant, depart: Pt, path: readonly Pt[]): void {
  const { battle, scene, objetsAuSol, possessions } = get();
  if (!battle) return;
  const cat = catalogueDu(get());
  const poses = objetsPoses(scene, objetsAuSol);
  const recues = (pos: Pt): Map<string, Map<string, PassiveMod[]>> =>
    new Map([...aurasDuCombat(scene, battle.combatants.map((c) => (c.id === mover.id ? { ...c, pos } : c)), possessions, poses, cat)].map(([id, mods]) => {
      const parCle = new Map<string, PassiveMod[]>();
      for (const m of mods) if (m.op.op === 'sentinelle' || m.op.op === 'effetsDeclenches') parCle.set(JSON.stringify(m), [...(parCle.get(JSON.stringify(m)) ?? []), m]);
      return [id, parCle];
    }));
  const entrees = new Map<string, Map<string, PassiveMod[]>>();
  let avant = recues(depart);
  for (const pos of path) {
    const apres = recues(pos);
    for (const [id, mods] of apres) for (const [cle, portes] of mods) {
      const neufs = portes.slice(avant.get(id)?.get(cle)?.length ?? 0);
      const deja = entrees.get(id) ?? new Map<string, PassiveMod[]>();
      if (neufs.length > (deja.get(cle)?.length ?? 0)) entrees.set(id, deja.set(cle, neufs));
    }
    avant = apres;
  }
  for (const [id, mods] of entrees) {
    const c = inBattleId(battle, id);
    if (!c) continue;
    const auJournal = (entree: EntreeDuJournal, qui = id): void => { battle.log = prolonger(get(), battle.log, [ev('etat', entree, qui)]); };
    const passifs = [...mods.values()].flat();
    const effets = passifs.flatMap(effetsDuPassif);
    for (const entree of applyTriggeredEffects(get, c, effets, 'onEntreeDansLAura', { set, rng: battleRng() })) auJournal(entree);
    const signaux = new Map(passifs.flatMap((m) => { const s = signalDe(c, m, cat); return s ? [[s.objet, s] as const] : []; }));
    for (const { objet, bruyante } of signaux.values()) {
      auJournal(entreeDeSansObjet(nomDe(c), { motif: 'intrusSignale', objet }));
      if (bruyante) effrayerDuBruit(get, set, auJournal);
    }
    battle.log = prolonger(get(), battle.log, drainPendingLog(get, set));
  }
}
