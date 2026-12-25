/**
 * LA SORTIE D'UN ÉTAT À SON TEST (MyEdO/game#7415) : le Test qu'un État demande à son porteur en fin de Round, ou celui de
 * son Action (`etapeDeLiberation`), et qui le retire. Dans sa fenêtre, le porteur peut le quitter autrement
 * (`fenetreDeDetermination`, l'infirmerie du Round `ouvrirLeMedecin`) ; l'État parti, le Test est sans objet. LDB 16 l.70-76 ; LDB 17 l.61 ; Lustria 83 l.125
 */
import type { Combatant } from '../engine/types';
import type { CascadeStep, PendingCascade } from './pendings';
import type { RepriseEntretienDesRounds } from './outOfCombatUpkeep';
import type { Jeu } from './etat';
import type { IdDeCondition } from './designations';
import { spellOps } from '../engine/flowCore';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { hasCondition } from '../engine/conditions';
import { catalogueDu } from '../engine/catalogueDu';
import { porteurParId } from './monde/combatants';
import { TIME_COST } from '../engine/timeCost';
import { garanti } from '../lib/garanti';

/** L'État dont l'étape `etape`, avant son jet, est le Test de sortie ; `null` : elle n'en est pas un. */
export function etatDuTestDeSortie(etape: CascadeStep | undefined): IdDeCondition | null {
  if (etape?.kind === 'liberation' && !etape.committed && !etape.result) return garanti(etape.meta?.etat, etape.id, 'État à retirer') as IdDeCondition;
  const source = etape?.meta?.opsDeCtx?.gele.source;
  if (etape?.kind !== 'testDeclenche' || etape.committed || etape.result || source?.kind !== 'etat') return null;
  return spellOps(etape.meta?.onSuccess, 'target').some((op) => op.op === 'removeCondition' && op.id?.id === source.id) ? source.id : null;
}

const etapeCourante = (c: PendingCascade | null | undefined): CascadeStep | undefined => c?.participants[c.cursor];

/** Le Test de sortie qui tient la main : l'État, son porteur, et s'il le porte encore. */
export function testDeSortie(s: Jeu & Partial<CatalogueDeLaPartie>): { porteur: Combatant; etat: IdDeCondition; porte: boolean } | null {
  const etape = etapeCourante(s.pendingCascade);
  const etat = etatDuTestDeSortie(etape);
  const porteur = etat && etape?.actorId ? porteurParId(s, etape.actorId) : undefined;
  return etat && porteur ? { porteur, etat, porte: hasCondition(porteur, etat, catalogueDu(s)) } : null;
}

/** La reprise des Rounds hors combat que l'étape courante de `c` porte (`confierLaSuite`), quand elle est un Test de
 *  sortie ; `null` sinon. */
export function roundDuTestDeSortie(c: PendingCascade | null | undefined): RepriseEntretienDesRounds | null {
  const etape = etapeCourante(c);
  if (!etatDuTestDeSortie(etape)) return null;
  return etape?.meta?.apresSuite?.flatMap((x) => (x.verbe === 'reprendreEntretienDesRounds' ? [x.reprise] : []))[0] ?? null;
}

/** La minute où se joue le premier des `rounds` Rounds qui restent jusqu'à `fin`. */
export const instantDuRound = ({ rounds, fin }: Pick<RepriseEntretienDesRounds, 'rounds' | 'fin'>): number => fin - (rounds - 1) * TIME_COST.combatRound;

/** La séquence `c`, les soigneurs de son Round écrits à sa reprise. */
export function avecLesSoigneursDuRound(c: PendingCascade, soigneurs: readonly string[]): PendingCascade {
  return {
    ...c,
    participants: c.participants.map((etape, i) => (i === c.cursor && etape.meta?.apresSuite ? {
      ...etape,
      meta: { ...etape.meta, apresSuite: etape.meta.apresSuite.map((x) => (x.verbe === 'reprendreEntretienDesRounds' ? { ...x, reprise: { ...x.reprise, soigneurs: [...soigneurs] } } : x)) },
    } : etape)),
  };
}

/** L'infirmerie est-elle ouverte sur le Test de sortie en tête de pile (`ouvrirLeMedecin`) ? */
export const infirmerieDuRound = (s: Pick<Jeu, 'medic' | 'suspendedCascades'>): boolean =>
  !!s.medic?.soigneursDuRound && roundDuTestDeSortie(s.suspendedCascades[s.suspendedCascades.length - 1]) !== null;
