/**
 * Une épreuve hors combat jouée par le noyau : un Test en cadence automatique dont les branches
 * portent des effets de scène.
 */
import {
  type FlowDeScene,
  EVT,
  type TestJete,
  libelleDeDifficulte,
  coeurDeLaPartie,
  type Catalogue,
  peutTenter,
  TIME_COST,
  type Combatant,
  type SujetDuJet,
  testSkillLabel,
  humanizeRefus,
  voiesDuTestDeFlux,
} from '../../../../src/noyau';
import type { PartieAuGroupe } from '../../../../src/hote/partie';
import { lignesDuJournal, piloterLaPartie, type PartieEnAuto, type Resultat } from './partie';

/** Le Flow d'une épreuve : un nœud Test de scène, ses branches de réussite et d'échec. */
export type FluxDEpreuve = Extract<FlowDeScene, { kind: 'test' }>;
/** `label` : le nom de l'action jouée, que le journal du noyau affiche ; le Test de `flux` porte ses voies au choix
 *  (`ou`), dont chaque héros jette la meilleure (`candidatsDuTest`), sauf la voie choisie (`jouerLEpreuveDans`). */
export interface Epreuve { label: string; flux: FluxDEpreuve }
/** Le Test résolu : `testeur`, l'id du héros qui a jeté ; `competence`, la voie qu'il a jetée ; `dr`, ses Degrés de
 *  Réussite ; `cible`, la cible du jet.
 *  Sinon `refus` : le refus du noyau, ou le groupe hors d'action avant le jet (`partyWiped`,
 *  `src/noyau/partyWipe.ts`). `groupe` : tel que le noyau le laisse, dans les deux cas. */
export type IssueDEpreuve = { groupe: Combatant[]; journal: string[] }
  & ({ reussite: boolean; testeur: string; competence: string; dr: number; cible: number } | { refus: string });

/** LDB 13 l.13 */
const DUREE = TIME_COST.combatRound;

/** Le Test de l'épreuve jeté par le seul `testeur`, sans Soutien ; sur la `voie` choisie parmi celles du Test
 *  (`voiesDuTestDeFlux`), sinon sur la meilleure qu'il peut tenter. EDOC 08 l.27 ; LDB 12 l.195 */
export function jouerLEpreuveDans(o: PartieAuGroupe, testeur: string, epreuve: Epreuve, voie?: SujetDuJet): IssueDEpreuve {
  const test = voie ? { ...epreuve.flux.test, ...voie, ou: undefined } : epreuve.flux.test;
  const jouee: Epreuve = { ...epreuve, flux: { ...epreuve.flux, test: { ...test, testeur, noSupport: true } } };
  return conduireLEpreuve(jouee, (ecouter) => piloterLaPartie(o, ecouter), ({ partie, recevoir }) => {
    if (!partie.etat().partyWiped) recevoir(partie.jouerLeFlowDeScene({ flow: jouee.flux, label: epreuve.label, minutes: DUREE }));
  });
}

export function conduireLEpreuve(
  epreuve: Epreuve, ouvrir: (ecouter: (r: Resultat) => void) => PartieEnAuto,
  jouer: (pilote: PartieEnAuto) => void,
): IssueDEpreuve {
  const journal: string[] = [];
  let resolu: { jet: TestJete; voie: SujetDuJet } | null = null;
  const voies = voiesDuTestDeFlux(epreuve.flux.test, []);
  let refus: string | undefined;
  const pilote = ouvrir((r) => {
      journal.push(...lignesDuJournal(r));
      for (const e of r.evenements) {
        if (e.type !== 'emis' || e.evt !== EVT.TEST_JETE) continue;
        const jet = e.payload as TestJete;
        const { reference } = jet;
        const voie = reference.genre === 'competence' ? voies.find((v) => v.skill?.id === reference.id) : undefined;
        if (voie) resolu = { jet, voie };
      }
      if (r.refus) { refus = humanizeRefus(r.refus); journal.push(refus); }
  });
  const { partie, pomper } = pilote;
  pomper();
  jouer(pilote);
  pomper();
  const { party, partyWiped } = partie.etat();
  const rendu = party.map((c) => structuredClone(c));
  const jete = resolu as { jet: TestJete; voie: SujetDuJet } | null;
  if (jete) {
    const { jet: { porteur, issue }, voie } = jete;
    if (porteur === null || issue.cible === null || issue.dr === null) throw new Error(`Épreuve « ${epreuve.label} » : jet masqué au groupe`);
    return { groupe: rendu, reussite: issue.reussi, testeur: porteur, competence: testSkillLabel(voie) ?? '', dr: issue.dr, cible: issue.cible, journal };
  }
  if (partyWiped) refus = `${rendu.map((c) => c.label).join(', ')} : hors d'action, le Test n'est pas joué.`;
  if (refus) return { groupe: rendu, refus, journal };
  throw new Error(`Épreuve « ${epreuve.label} » sans Test résolu ni refus : ${journal.join(' ')}`);
}

/** Le Test d'une épreuve en clair : ses Compétences liées par « ou » (`testSkillLabel`), chacune de ses `voies`, et la
 *  Difficulté (`libelleDeDifficulte`) sous le cœur du catalogue de la partie `cat`. */
export function partiesDuTest(flux: FluxDEpreuve, cat: Catalogue): { competence: string; voies: string[]; difficulte: string } {
  const { difficulty } = flux.test;
  return {
    competence: testSkillLabel(flux.test) ?? '', voies: voiesDuTestDeFlux(flux.test, []).map((v) => testSkillLabel(v) ?? ''),
    difficulte: difficulty ? libelleDeDifficulte(difficulty, coeurDeLaPartie(cat)) : '',
  };
}

/** Les voies du Test de l'épreuve (`voiesDuTestDeFlux`) que `heros` peut tenter. LDB 09 l.30 ; EDOC 08 l.27 */
export const voiesTentables = (heros: Combatant, flux: FluxDEpreuve): SujetDuJet[] =>
  voiesDuTestDeFlux(flux.test, []).filter((v) => peutTenter(heros, v));

/** Ce qu'un héros vise à un Test : la Compétence testée, le seuil du jet (`seuilDuJet`), ses chances en pour cent. */
export interface Visee { competence: string; cible: number; chances: number }
