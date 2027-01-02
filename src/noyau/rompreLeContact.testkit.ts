/** Kit de test du contact rompu (`rompreLeContact.ts`) : prendre une voie, lire l'étape que tient la main. */
import type { Combatant } from '../engine/types';
import { verdictFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import { draineEtapes } from './cascade.testkit';
import type { VoieDuDesengagement } from './combat/desengagement';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { CascadeRoll, CascadeStep } from './pendings/cascade';
import { startDisengage } from './rompreLeContact';

/** L'étape de genre `kind` que tient la main, `undefined` sinon. */
export function etapeTenue(s: Pick<Jeu, 'pendingCascade'>, kind: CascadeStep['kind']): CascadeStep | undefined {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return etape?.kind === kind ? etape : undefined;
}

/** Prend `voie` au choix du Désengagement ouvert. LDB 15 l.43-61 */
export function prendreLaVoie(get: () => Jeu, voie: VoieDuDesengagement): void {
  const etape = etapeTenue(get(), 'desengagement');
  if (!etape) throw new Error('prendreLaVoie : aucun Désengagement ouvert');
  get().jetRegler('cascade', 'choix', voie, etape.id);
  get().jetValider('cascade');
}

/** La Fuite, l'adversaire joué choisissant de porter son coup. LDB 15 l.63 */
export function fuirSousLeCoup(get: () => Jeu): void {
  prendreLaVoie(get, 'fuir');
  if (etapeTenue(get(), 'frapperLesFuyards')) draineEtapes(get, 1, undefined, () => 'frapper');
}

/** Chaque voie du Désengagement ouvert et ce qui la ferme, `null` une voie ouverte ; `null` sans Désengagement au curseur. */
export function voiesOffertes(s: Pick<Jeu, 'pendingCascade'>): Partial<Record<VoieDuDesengagement, RaisonDuRefus | null>> | null {
  const options = etapeTenue(s, 'desengagement')?.options;
  return options ? Object.fromEntries(options.map((o) => [o.key, o.refus ?? null])) : null;
}

/** Joue l'Esquive du Désengagement ouvert, son Test opposé tranché `issue`. LDB 15 l.49 */
export function esquiver(get: () => Jeu, set: Set, issue: 'gagne' | 'perdu' | 'egalite'): void {
  prendreLaVoie(get, 'esquive');
  const { id } = garanti(etapeTenue(get(), 'esquiveDuDesengagement'), 'esquiver', 'Test d’Esquive');
  get().jetLancer('cascade', id);
  set((s) => ({ pendingCascade: { ...s.pendingCascade!, participants: s.pendingCascade!.participants.map((e) => (e.id === id
    ? { ...e, result: { ...(e.result as CascadeRoll), success: verdictFixe(issue === 'gagne'), ...(issue === 'egalite' ? { statuQuo: true as const } : {}) } } : e)) } }));
  get().jetValider('cascade');
}

/** Fait fuir `mover`, qu'un siège le joue ou non : son Action dépensée ne lui laisse que la Fuite. LDB 15 l.49, l.61 */
export function faireFuir(get: Get, set: Set, mover: Combatant): void {
  set({ battle: { ...get().battle!, acted: true } });
  startDisengage(get, set, mover);
  if (etapeTenue(get(), 'desengagement')) prendreLaVoie(get, 'fuir');
}
