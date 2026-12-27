/** La relance qu'un lanceur impose au Test du porteur de son Sort (op `relanceImposee`) : il la paie d'un Point de Chance,
 *  une fois par jet ; sous `jusqua`, le plus bas des dés d'un porteur sans Chance se relance d'office. LDB 48 l.197 ; LDB 17 l.23 ; LDB 12 l.40 ; CRB 072 l.130 */
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import type { Combatant } from '../engine/types';
import { cadenceAuto } from '../engine/cadence';
import { catalogueDu } from '../engine/catalogueDu';
import { isOutOfAction } from '../engine/conditions';
import { lancerDe } from '../engine/dispel';
import { chanceInterdite } from '../engine/skills';
import { effetsAgissants } from '../engine/suspension';
import { acteursEnJeu, porteurParId } from './monde/combatants';
import { chanceDisponible } from './reserveCommune';
import { FLOW_VERBS, type FlowKey, type FlowVerbs } from './flowVerbs';
import { tenuParUnHumain } from './sieges';

type Partie = Jeu & Partial<CatalogueDeLaPartie>;

/** Ceux dont un Sort tient `porteurId` sous l'op `relanceImposee`, en état d'agir, le mieux pourvu en Chance d'abord. */
export function lanceursDeLaRelance(s: Partie, porteurId: string | null | undefined): Combatant[] {
  const porteur = porteurId ? porteurParId(s, porteurId) : null;
  if (!porteur) return [];
  const ids = new Set(effetsAgissants(porteur).flatMap((e) => (e.passive?.some((o) => o.op === 'relanceImposee' && o.jusqua === undefined) ? lancerDe(e)?.casterId ?? [] : [])));
  const cat = catalogueDu(s);
  return [...ids].flatMap((id) => { const c = id === porteurId ? null : porteurParId(s, id); return c && !isOutOfAction(c, cat) ? [c] : []; })
    .sort((a, b) => chanceDisponible(b, acteursEnJeu(s)) - chanceDisponible(a, acteursEnJeu(s)));
}

/** Le dé rendu `roll` du porteur `porteurId`, à relancer d'office : sans Chance, sous l'op `relanceImposee` à `jusqua`. CRB 072 l.130 */
export function relanceDOffice(s: Partie, porteurId: string | null, roll: number): boolean {
  const porteur = porteurId ? porteurParId(s, porteurId) : null;
  return !!porteur && chanceDisponible(porteur, acteursEnJeu(s)) <= 0
    && effetsAgissants(porteur).some((e) => e.passive?.some((o) => o.op === 'relanceImposee' && o.jusqua !== undefined && roll <= o.jusqua));
}

/** Celui qui peut payer maintenant la relance d'un Test de `porteurId` ; `null` : personne. */
export function payeurDeLaRelance(s: Partie, porteurId: string | null | undefined): Combatant | null {
  return lanceursDeLaRelance(s, porteurId).find((c) => !chanceInterdite(c, undefined, catalogueDu(s)) && chanceDisponible(c, acteursEnJeu(s)) > 0) ?? null;
}

/** Le payeur qu'un siège humain tient, hors d'une cadence déférée à un automate : la relance s'offre à sa fenêtre. */
export function payeurHumain(s: Partie, porteurId: string | null | undefined): Combatant | null {
  const c = cadenceAuto() ? null : payeurDeLaRelance(s, porteurId);
  return c && tenuParUnHumain(s, c.id) ? c : null;
}

/** Le payeur humain de l'étape `st` : celui qui a déjà payé, sinon celui du jet figé qui lui fait face, sinon celui de son acteur. */
export function payeurDeLEtape(s: Partie, st: CascadeStep): string | null {
  const hote = st.jet === 'defense' ? s.pendingDefense : st.jet === 'desengagement' ? s.pendingDisengage : null;
  const enFace = st.jet === 'defense' ? s.pendingDefense?.attackerId : st.jet === 'desengagement' ? s.pendingDisengage?.foeId : st.meta?.opposed?.attackerId;
  return st.relanceImposee ?? hote?.relanceImposee ?? payeurHumain(s, enFace)?.id ?? payeurHumain(s, st.actorId)?.id ?? null;
}

/** Ceux dont un geste sur la rangée `pid` de `flux` peut faire relancer le jet, l'adversaire figé d'abord. */
function porteursDuFlux(s: Partie, flux: FlowKey, pid: string | undefined): (string | undefined)[] {
  const w: FlowVerbs = FLOW_VERBS[flux];
  if (flux === 'cascadeEnBande') return [s.pendingCascade?.participants[s.pendingCascade.cursor]?.meta?.opposed?.attackerId, pid];
  if (w.kind === 'multi' && w.pidIsActor) return [pid];
  if (w.kind === 'multi') {
    const st = flux === 'testEtendu' ? undefined : s.pendingCascade?.participants.find((x) => x.id === pid);
    return flux === 'testEtendu' ? [s.pendingExtendedTest?.actorId] : [st?.meta?.opposed?.attackerId, st?.actorId];
  }
  const pending = (s as unknown as Record<string, Record<string, unknown> | null | undefined>)[w.jetOwner.pending];
  const enFace = flux === 'defense' ? s.pendingDefense?.attackerId : flux === 'desengagement' ? s.pendingDisengage?.foeId : undefined;
  return [enFace, typeof pending?.[w.jetOwner.field] === 'string' ? (pending[w.jetOwner.field] as string) : undefined];
}

/** Celui qui paie la relance du jet de la rangée `pid` de `flux` ; `null` : personne. LDB 48 l.197 */
export function payeurDuFlux(s: Partie, flux: FlowKey, pid: string | undefined): Combatant | null {
  const vise = porteursDuFlux(s, flux, pid).find((id) => lanceursDeLaRelance(s, id).length > 0);
  return payeurDeLaRelance(s, vise);
}
