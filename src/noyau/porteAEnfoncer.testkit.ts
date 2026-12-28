/** Testkit de la porte à enfoncer (`testsDeScene.enfoncerLaPorte`) : lire et jouer le Round que tient la main. */
import type { Banc } from './banc.testkit';
import type { Jeu } from './etat';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { PorteAEnfoncer } from './pendings/testEtendu';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';

/** La porte que frappe l'étape courante, son étape et ses rangées, ou `null`. */
export function porteFrappee(s: Pick<Jeu, 'pendingCascade'>): (PorteAEnfoncer & { etape: CascadeStep; rangees: BatchParticipant[] }) | null {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  const porte = etape?.meta?.porte;
  return etape && porte ? { ...porte, etape, rangees: garanti(etape.participants, etape.id, 'rangées de la porte') } : null;
}

/** Joue le Round ouvert : le DR `dr` posé à chaque héros, ou leurs dés jetés sans lui, puis validé. */
export function frapperLaPorte(banc: Banc, dr?: number): void {
  const { etape, rangees } = garanti(porteFrappee(banc.getState()), 'porte', 'porte frappée');
  if (dr === undefined) for (const { id } of rangees) banc.getState().jetLancer('cascadeEnBande', id);
  else {
    const participants = rangees.map((r) => ({ ...r, result: { roll: dr < 0 ? 95 : 13, target: r.target, sl: drFixe(dr), success: verdictFixe(dr >= 0) } }));
    banc.setState(({ pendingCascade: p }) => ({ pendingCascade: p && { ...p, participants: p.participants.map((e) => (e === etape ? { ...etape, participants } : e)) } }));
  }
  banc.getState().jetValider('cascade');
}
