/** Les Tests de Corruption que la cascade attend, lus et joués rangée par rangée par les suites (`corruptionFlow`). LDB 19 l.29, l.70 */
import type { Id } from '../data/schemas/grammaire/ref';
import type { DR, Verdict } from '../engine/tests';
import type { TestNomme } from '../engine/reglesChiffrees';
import type { NatureDInfluence } from '../data/schemas/grammaire/valeurs/enums';
import { t } from '../i18n';
import { avanceEtapeCascade, cascadeDeTest } from './cascade.testkit';
import type { Jeu } from './etat';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { CorruptionDue } from './pendings/critique';

/** Un Test de Corruption dû : son porteur, son genre, ce que sa source impose, son dé. */
export interface CorruptionAttendue extends CorruptionDue, Pick<BatchParticipant, 'menace' | 'domaine'> {
  heroId: string;
  kind: 'exposition' | 'seuil';
  niveau?: string;
  /** La nature de l'Influence, que dit la compétence du Test. LDB 19 l.29 */
  nature?: NatureDInfluence;
  test: Pick<TestNomme, 'skill' | 'difficulty'>;
  target?: number;
  roll?: number;
  sl?: DR;
  success?: Verdict;
}

type Partie = Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>;
const GENRES: Readonly<Record<string, CorruptionAttendue['kind']>> = { expositionALaCorruption: 'exposition', seuilDeCorruption: 'seuil' };
const etapesDues = (s: Partie): CascadeStep[] =>
  [s.pendingCascade, ...s.suspendedCascades].flatMap((p) => (p ? p.participants.slice(p.cursor) : [])).filter((e) => !e.committed);

/** Les Tests de Corruption que `s` attend, dans l'ordre où ils se jouent. */
export const corruptionsDues = (s: Partie): CorruptionAttendue[] => etapesDues(s).flatMap((e) => (GENRES[e.kind] ? (e.participants ?? []).map((r) => {
  const { niveau, corruption } = { ...e.meta, ...r.meta }, { menace, teste, difficulty, domaine, target } = r;
  return {
    heroId: r.id, kind: GENRES[e.kind], ...(niveau ? { niveau: String(niveau), nature: teste?.skill?.id === 'calme' ? 'spirituelle' : 'physique' } : {}), ...corruption, menace: menace ?? e.menace,
    test: { skill: teste?.skill, difficulty }, target,
    ...(domaine === undefined ? {} : { domaine }), ...(r.result ? { roll: r.result.roll, target: r.result.target, sl: r.result.sl, success: r.result.success } : {}),
  } as CorruptionAttendue;
}) : []));

/** Le premier d'entre eux, `null` si `s` n'en attend aucun. */
export const corruptionDue = (s: Partie): CorruptionAttendue | null => corruptionsDues(s)[0] ?? null;

/** Joue la séquence en cours jusqu'au premier Test de Corruption, qui reste à jouer. */
export function draineJusquALaCorruption(getState: () => Jeu, de?: Parameters<typeof avanceEtapeCascade>[1]): void {
  for (let i = 0; i < 50; i++) {
    const p = getState().pendingCascade, etape = p?.participants[p.cursor];
    if (!p || (etape && GENRES[etape.kind])) return;
    avanceEtapeCascade(getState, de);
  }
}

/** Le Corrompu qui choisit de renier sa mutation, avec celle qu'on lui impose ; `null` si nul ne choisit. LDB 17 l.67 */
export const reniementDu = (s: Partie): { heroId: string; mutation?: Id<'mutation'> } | null =>
  etapesDues(s).flatMap((e) => (e.kind === 'renierLaMutation' ? [{ heroId: e.actorId!, ...e.meta?.corruption }] : []))[0] ?? null;

interface BancDeCorruption { getState: () => Jeu; setState: (patch: Pick<Jeu, 'pendingCascade'>) => void }

/** Pose `de` à la rangée de `heroId`, sinon à toutes celles de l'étape courante. */
export function poserLeDeDeCorruption({ getState, setState }: BancDeCorruption, de: { roll: number; target: number; sl: number; success: boolean }, heroId?: string): void {
  const p = getState().pendingCascade!;
  const pose = (e: CascadeStep): CascadeStep => ({ ...e, participants: e.participants!.map((r) => (heroId === undefined || r.id === heroId ? { ...r, result: de as BatchParticipant['result'] } : r)) });
  setState({ pendingCascade: { ...p, participants: p.participants.map((e, i) => (i === p.cursor ? pose(e) : e)) } });
}

/** Répond au choix de renier la mutation (`renier`), et le valide. LDB 17 l.67 */
export function trancherLeReniement(getState: () => Jeu, renier: boolean): void {
  const { participants, cursor } = getState().pendingCascade!;
  getState().jetRegler('cascade', 'choix', renier ? 'renier' : 'muter', participants[cursor].id);
  getState().jetValider('cascade');
}

/** L'étape où `heroId` choisit de renier la mutation qui le menace. LDB 17 l.67 */
export const reniementAPoser = (heroId: string): Pick<Jeu, 'pendingCascade'> => ({
  pendingCascade: cascadeDeTest([{
    id: `renier-${heroId}`, kind: 'renierLaMutation', label: t('cor.renier'), actorId: heroId, defaultChoice: 'muter', meta: { corruption: {} },
    options: [{ key: 'renier', label: t('cor.renier') }, { key: 'muter', label: t('cor.muter') }],
  }]),
});
