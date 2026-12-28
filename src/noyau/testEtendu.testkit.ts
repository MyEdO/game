/** Testkit du Test étendu (`testsDeScene.ouvrirLeTestEtendu`) : lire, poser et jouer le Round que tient la main. */
import type { Banc } from './banc.testkit';
import type { Jeu } from './etat';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { JetDuGroupe } from './pendings/test';
import type { TestEtendu } from './pendings/testEtendu';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';

type AvecCascade = Pick<Jeu, 'pendingCascade'>;
/** Le Round ouvert : le compte de son Test, son étape, ses rangées et la ligne de son meneur. */
export type RoundOuvert = TestEtendu & Pick<BatchParticipant, 'teste' | 'target' | 'mods' | 'support'> & { label?: string; actorId: string; etape: CascadeStep; rangees: BatchParticipant[] };

/** Le Test étendu que tient la main, ou `null`. */
export function testEtendu(s: AvecCascade): RoundOuvert | null {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  const compte = etape?.meta?.testEtendu;
  if (!etape || !compte) return null;
  const rangees = garanti(etape.participants, etape.id, 'rangées du Test étendu');
  const { id: actorId, teste, target, mods, support } = rangees[0];
  return { ...compte, label: etape.label, actorId, teste, target, mods, support, etape, rangees };
}
const ouvert = (s: AvecCascade): RoundOuvert => garanti(testEtendu(s), 'testEtendu', 'Test étendu ouvert');

/** Le jet que `id` porte seul à la cible `target`, sur son sujet `teste`. */
export const jetSeul = (id: string, target: number, teste: JetDuGroupe['teste'] = { characteristic: 'force' }): JetDuGroupe =>
  ({ id, teste, value: target, base: target, target, difficulty: 'intermediaire' });

/** La ligne `ligne` de la rangée `id` (le meneur sans elle) réécrite au Round ouvert, et son compte `compte`. */
export function poserAuRound(banc: Banc, ligne: Partial<BatchParticipant>, { id, ...compte }: Partial<TestEtendu> & { id?: string } = {}): void {
  const { etape, rangees } = ouvert(banc.getState());
  const participants = rangees.map((r) => (r.id === (id ?? rangees[0].id) ? { ...r, ...ligne } : r));
  const neuve: CascadeStep = { ...etape, participants, meta: { ...etape.meta, testEtendu: { ...garanti(etape.meta?.testEtendu, etape.id, 'Test étendu'), ...compte } } };
  banc.setState((s) => ({ pendingCascade: s.pendingCascade && { ...s.pendingCascade, participants: s.pendingCascade.participants.map((e) => (e === etape ? neuve : e)) } }));
}

/** Le Round ouvert, le DR `dr` posé à son meneur, réussi sauf `reussi` contraire. */
export const poserLeDR = (banc: Banc, dr: number, { reussi = dr >= 0, ...compte }: Partial<TestEtendu> & { reussi?: boolean } = {}): void =>
  poserAuRound(banc, { result: { target: 50, roll: reussi ? 13 : 95, sl: drFixe(dr), success: verdictFixe(reussi) } }, compte);

/** Joue le Round ouvert : le DR `dr` posé à son meneur, puis validé. */
export function jouerLeRound(banc: Banc, dr: number, options: Partial<TestEtendu> & { reussi?: boolean } = {}): void {
  poserLeDR(banc, dr, options);
  banc.getState().jetValider('cascade');
}

/** Jette la rangée `id` (le meneur sans elle) du Round ouvert, son dé posé à `de`. */
export function jeterAuRound(banc: Banc, de?: number, id = ouvert(banc.getState()).actorId): void {
  banc.getState().jetLancer('cascadeEnBande', id);
  if (de !== undefined) banc.getState().jetImposerLeResultat('cascadeEnBande', de, id);
}

/** Joue le Round ouvert aux dés du tirage, chaque rangée jetée. */
export function jouerAuxDes(banc: Banc): void {
  for (const { id } of ouvert(banc.getState()).rangees) jeterAuRound(banc, undefined, id);
  banc.getState().jetValider('cascade');
}
