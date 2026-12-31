/** Le slot d'un flux de jet : le lire dans la séquence ouverte, y ranger un patch. */
import type { AttenteDeLEtape, Commit, JeuLu, PendingBase, RollFlowSpec } from './contrat';
import type { Jeu } from '../etat';
import type { PendingCascade } from '../pendings/cascade';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import type { Get, PatchDeFlux, Set } from '../flowTypes';
import { sansCibleMesuree } from '../../engine/tests';
import { refuserGeste } from '../refusVisible';


/** Où le flux attend, son type choisi par `P` (`RollFlowSpec.attente`). */
const attenteDuFlux = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>) => spec.attente as 'sequence' | AttenteDeLEtape<P>;
export const pendingOf = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, { pendingCascade: pc }: Jeu): P | null => {
  const attente = attenteDuFlux(spec);
  if (attente === 'sequence') return (pc as unknown as P | null | undefined) ?? null;
  const etape = pc?.participants[pc.cursor];
  return etape && !etape.committed ? attente.lire(etape) : null;
};
export const ranger = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, { pendingCascade }: Jeu, p: P): Pick<Jeu, 'pendingCascade'> => {
  const attente = attenteDuFlux(spec);
  if (attente === 'sequence') return { pendingCascade: p as unknown as PendingCascade };
  const pc = garanti(pendingCascade, 'jet de l’étape', 'séquence ouverte');
  return { pendingCascade: { ...pc, participants: pc.participants.map((st, i) => (i === pc.cursor ? attente.ranger(st, p) : st)) } };
};
export const touch = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: Jeu) => (spec.touch ?? touchActors)(s);
/** Le pending, quand il a un jet à jouer. */
export const pendingJouable = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, annulation = false): P | null | undefined => {
  const p = pendingOf(spec, s);
  if (!p || (!annulation && spec.sansJet?.(p, s))) return null;
  return p;
};
/** L'annulation du pending est-elle ouverte par le prédicat de sa déclaration (`clotures.annuler`) ? */
export const annulationLevee = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, p: P): boolean => typeof spec.clotures?.annuler === 'function' && spec.clotures.annuler(p);
/** La rangée que vise `pid`, ou, sans lui, celle que désigne un flux séquentiel (`multi.courante`). */
export const pidVise = <P extends PendingBase, Slot extends PendingBase>({ multi }: RollFlowSpec<P, Slot>, p: P, pid?: string): string | undefined => {
  const courante = pid === undefined ? multi?.courante?.(p) : undefined;
  return courante ? multi!.idOf(courante) : pid;
};
/** Le SLOT ciblé, en LECTURE : un slot que le flux séquentiel refuse n'est pas lu, et rien ne s'écrit. */
export const slotLu = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, get: Get<Jeu>, p: P, pid?: string): Slot | null => {
  if (!spec.multi) return p as unknown as Slot;
  const vise = pidVise(spec, p, pid);
  if (vise != null && spec.multi.refusDuSlot?.(get(), vise)) return null;
  return slotDe(spec, p, get(), vise);
};
/** Le slot `pid` d'un flux à plusieurs jets, sans juger son refus ; sans `pid`, celui de `multi.courante` ou, sans elle, le premier. */
export const slotDe = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, p: P, s: Jeu, pid?: string): Slot | null => {
  const { slots: slotsDe, courante } = spec.multi!;
  if (pid == null && courante) return courante(p) ?? null;
  const slots = slotsDe(p, s);
  return (pid != null ? slots.find((x) => spec.multi!.idOf(x) === pid) : slots[0]) ?? null;
};
/** Le PREMIER jet du slot (non lancé, que le patch pose), quel que soit le geste qui le pose — lancer, dé choisi,
 *  Résilience, issue décidée : le crochet du flux (`premierJet`) l'admet ou l'arrête. Puis la dépense du geste. */
const admis = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, get: Get, set: Set, p: P, slot: Slot, patch: Partial<Slot>, opts: Parameters<Commit<Slot>>[1]): boolean => {
  if (spec.premierJet) {
    const s = get();
    if (!spec.rolled(slot, s) && spec.rolled({ ...slot, ...patch } as Slot, s) && !spec.premierJet(get, set, p)) return false;
  }
  opts?.depense?.();
  return true;
};
/** Le slot après `patch` : un jet rangé à plat (`target`) y remplace toute la cible mesurée du jet d'avant, le forçage du
 *  slot gardé. */
const apresLePatch = <Slot extends PendingBase>(slot: Slot, patch: Partial<Slot>, opts: Parameters<Commit<Slot>>[1]) => ({
  ...('target' in patch ? { ...sansCibleMesuree(slot), ...(slot.forcee ? { forcee: true } : {}) } : slot), ...patch,
  ...(opts?.rerolled ? { rerolled: true } : {}), ...(opts?.tenue ? { relanceTenue: true } : {}), ...(opts?.forced ? { forcee: true, fixed: false } : {}), ...(opts?.fixed ? { fixed: true } : {}),
} as Slot);
export const locate = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, set: Set, get: Get, p: P, pid?: string, enFace?: boolean): { slot: Slot; commit: Commit<Slot> } | null => {
  if (!spec.multi) {
    const slot = p as unknown as Slot;
    return { slot, commit: (patch, opts) => {
      if (!admis(spec, get, set, p, slot, patch, opts)) return false;
      set({ ...ranger(spec, get(), apresLePatch(slot, patch, opts) as unknown as P), ...(opts?.touch ? touch(spec, get()) : {}) } as PatchDeFlux);
      return true;
    } };
  }
  const s = get();
  const vise = pidVise(spec, p, pid);
  const refus = vise != null ? spec.multi.refusDuSlot?.(s, vise, enFace) : null;
  if (refus) {
    refuserGeste(get, set, refus);
    return null;
  }
  const slot = slotDe(spec, p, s, vise);
  if (!slot) return null;
  const slots = spec.multi.slots(p, s);
  return { slot, commit: (patch, opts) => {
    if (!admis(spec, get, set, p, slot, patch, opts)) return false;
    set({
      ...ranger(spec, get(), spec.multi!.replace(p, slots.map((x) => x === slot
        ? apresLePatch(slot, patch, opts)
        : x))),
      ...(opts?.touch ? touch(spec, get()) : {}),
    } as PatchDeFlux);
    return true;
  } };
};
/** Le slot concret visé (`RollFlowHandlers.slotOf`). */
export const slotVise = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, get: Get<Jeu>, pid?: string): Slot | null => {
  const s = get(); const p = pendingOf(spec, s);
  if (!p) return null;
  return spec.multi ? slotDe(spec, p, s, pid) : p as unknown as Slot;
};
