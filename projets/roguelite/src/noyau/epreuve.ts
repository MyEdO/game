/**
 * Une épreuve hors combat jouée par le noyau : un Test en cadence automatique dont les branches
 * portent des effets de scène.
 */
import {
  skills,
  type FlowDeScene,
  EVT,
  type TestJete,
  libelleDeDifficulte,
  getTestPolicy,
  peutTenter,
  TIME_COST,
  type Combatant,
} from '../../../../src/noyau';
import type { PartieAuGroupe } from '../../../../src/hote/partie';
import { lignesDuJournal, piloterLaPartie, type PartieEnAuto, type Resultat } from './partie';

/** Le Flow d'une épreuve : un nœud Test de scène, ses branches de réussite et d'échec. */
export type FluxDEpreuve = Extract<FlowDeScene, { kind: 'test' }>;
/** `label` : le nom de l'action jouée, que le journal du noyau affiche. */
export interface Epreuve { label: string; flux: FluxDEpreuve }
/** Le Test résolu : `testeur`, l'id du héros qui a jeté ; `dr`, ses Degrés de Réussite ; `cible`, la cible du jet.
 *  Sinon `refus` : le refus du noyau, ou le groupe hors d'action avant le jet (`partyWiped`,
 *  `src/noyau/partyWipe.ts`). `groupe` : tel que le noyau le laisse, dans les deux cas. */
export type IssueDEpreuve = { groupe: Combatant[]; journal: string[] }
  & ({ reussite: boolean; testeur: string; dr: number; cible: number } | { refus: string });

/** LDB 13 l.13 */
const DUREE = TIME_COST.combatRound;

export function jouerLEpreuveDans(o: PartieAuGroupe, testeur: string, epreuve: Epreuve): IssueDEpreuve {
  const flow: FluxDEpreuve = { ...epreuve.flux, test: { ...epreuve.flux.test, testeur, noSupport: true } };
  return conduireLEpreuve(epreuve, (ecouter) => piloterLaPartie(o, ecouter), ({ partie, recevoir }) => {
    if (!partie.etat().partyWiped) recevoir(partie.jouerLeFlowDeScene({ flow, label: epreuve.label, minutes: DUREE }));
  });
}

export function conduireLEpreuve(
  epreuve: Epreuve, ouvrir: (ecouter: (r: Resultat) => void) => PartieEnAuto,
  jouer: (pilote: PartieEnAuto) => void,
): IssueDEpreuve {
  const journal: string[] = [];
  let resolu: TestJete | null = null;
  const competence = epreuve.flux.test.skill?.id;
  let refus: string | undefined;
  const pilote = ouvrir((r) => {
      journal.push(...lignesDuJournal(r));
      for (const e of r.evenements) {
        if (e.type !== 'emis' || e.evt !== EVT.TEST_JETE) continue;
        const jet = e.payload as TestJete;
        if (jet.reference.genre === 'competence' && jet.reference.id === competence) resolu = jet;
      }
      if (r.refus) { journal.push(r.refus); refus = r.refus; }
  });
  const { partie, pomper } = pilote;
  pomper();
  jouer(pilote);
  pomper();
  const { party, partyWiped } = partie.etat();
  const rendu = party.map((c) => structuredClone(c));
  const jet = resolu as TestJete | null;
  if (jet) {
    const { porteur, issue } = jet;
    if (porteur === null || issue.cible === null || issue.dr === null) throw new Error(`Épreuve « ${epreuve.label} » : jet masqué au groupe`);
    return { groupe: rendu, reussite: issue.reussi, testeur: porteur, dr: issue.dr, cible: issue.cible, journal };
  }
  if (partyWiped) refus = `${rendu.map((c) => c.label).join(', ')} : hors d'action, le Test n'est pas joué.`;
  if (refus) return { groupe: rendu, refus, journal };
  throw new Error(`Épreuve « ${epreuve.label} » sans Test résolu ni refus : ${journal.join(' ')}`);
}

/** Le Test d'une épreuve en clair : la Compétence (`skills.json`) et la Difficulté (`libelleDeDifficulte`). */
export function partiesDuTest(flux: FluxDEpreuve): { competence: string; difficulte: string } {
  const { skill, difficulty } = flux.test;
  return { competence: skill ? skills.find((s) => s.id === skill.id)?.label ?? skill.id : '', difficulte: difficulty ? libelleDeDifficulte(difficulty, getTestPolicy().coeur) : '' };
}

/** La première des `epreuves` que `heros` peut tenter, ou `undefined`. LDB 09 l.30 */
export const epreuveTentable = (heros: Combatant, epreuves: readonly Epreuve[]): Epreuve | undefined =>
  epreuves.find((ep) => peutTenter(heros, ep.flux.test.skill ? { skill: ep.flux.test.skill } : {}));

/** Ce qu'un héros vise à un Test : la Compétence testée, la cible du jet, ses chances en pour cent. */
export interface Visee { competence: string; cible: number; chances: number }
