/** Les jeux à tour combiné. */
import { type Combatant } from '../../engine/types';
import { nomDe } from '../../engine/nom';
import type { Get, Set } from '../flowTypes';
import { findTavernGameById, type CampDeTaverne, type TavernGame, type TavernGameResult } from '../../engine/tavernGame';
import { hasCondition } from '../../engine/conditions';
import { choiceStep } from '../rollSeam';
import { surfaceDuChoix, surfaceDuJet } from '../surfaceDesJets';
import type { CascadeStep } from '../pendings/cascade';
import { setSequenceChargeUtile } from '../sequenceCore';
import { type SequenceCloseCtx, type SequenceRound, type SequenceState, type SequenceVerdict } from '../sequenceContract';
import { type SequenceCombinedRules } from '../../engine/sequenceVocab';
import { actorIn } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { garderLesFichesDesPnj } from '../combatPlacement';
import { t } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDeCompte, entreeDeGeste, entreeDeJalon, type EntreeDuJournal } from '../../engine/journal';
import { CAMP_OPPONENT, CAMP_PLAYER, CAMPS_DE_TAVERNE, idAdverse, tavernActor, type TavernCombinedState, type TavernPayload, tavernSides } from './partie';
import { effetsDeLaSanction, sanctionDeTaverneStep, verreDeLaSanction } from './equipe';
import { TAVERN_ERASE_KIND, VIS_A_VIS } from './genres';
import { miseEngagee } from './pot';

/** La charge SANS le choix d'option retenu : le tour suivant le REDEMANDE (« à chaque tour, faites
 *  un Test d'Intelligence OU de Savoir », NADJ 56 l.7) — une option ne se choisit pas une fois pour toutes. */
function sansChoix(p: TavernPayload): TavernPayload {
  const copie: TavernPayload = { ...p };
  delete copie.choices;
  return copie;
}

/** Compte NEUF (aucun camp n'a rien marqué). */
function combinedInit(): TavernCombinedState {
  return { echecs: { joueur: 0, adversaire: 0 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1 };
}

/** La fiche du camp `camp` : le challenger, ou son vis-à-vis, que porte la partie quand la salle le donne. */
export function ficheDuCamp(get: Get, p: TavernPayload, camp: CampDeTaverne): Combatant | undefined {
  return camp === CAMP_PLAYER
    ? tavernActor(get, p.challengerId)
    : p.ficheAdverseDeLaPartie ?? tavernActor(get, p.opponentId);
}

function regleDEcheance(seq: SequenceState<TavernPayload>, game: TavernGame) {
  const regles = seq.parametres.combined;
  if (!regles) return undefined;
  const test = regles.test ?? (regles.ops?.length || regles.opsSurReussite?.length ? game.combined?.test : undefined);
  return test ? { test, ops: regles.ops, opsSurReussite: regles.opsSurReussite } : undefined;
}

/** NADJ 61 l.9 */
export function combinedPenaltyRound(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const p = seq.chargeUtile;
  const camp = p.combined?.echeances?.[0];
  const regles = regleDEcheance(seq, game);
  const acteur = camp && ficheDuCamp(get, p, camp);
  if (!acteur || !regles) return undefined;
  if (actorIn(get(), acteur.id)) for (const l of verreDeLaSanction(get, acteur, regles)) get().ecrireAuJournal(l);
  const step = sanctionDeTaverneStep(seq, game, acteur, regles, undefined, get().catalogue);
  return step && {
    title: step.label ?? dataLabel(game.label), icon: 'navigation/des', steps: [step], immediate: !surfaceDuJet(get, acteur.id),
  };
}

export function combinedBoit(get: Get, set: Set, seq: SequenceState<TavernPayload>, step: CascadeStep): EntreeDuJournal[] {
  const p = seq.chargeUtile;
  const camp = p.combined?.echeances?.[0];
  const game = findTavernGameById(p.gameId, get().catalogue);
  if (!camp || !game || !step.result) return [];
  const regles = regleDEcheance(seq, game);
  const ops = step.result.success ? regles?.opsSurReussite : regles?.ops;
  const acteur = ficheDuCamp(get, p, camp);
  if (!ops?.length || !acteur || acteur.id !== step.actorId) return [];

  const acteurDuBanc = actorIn(get(), acteur.id);
  const buveur = acteurDuBanc ?? structuredClone(acteur);
  const lignes = effetsDeLaSanction(get, set, game.id, buveur, ops, step.result);
  if (p.ficheAdverseDeLaPartie) setSequenceChargeUtile(get, set, { ...p, ficheAdverseDeLaPartie: buveur });
  else if (!acteurDuBanc) garderLesFichesDesPnj(get, set, [buveur]);
  return lignes;
}

/** ÉCHÉANCE d'un compteur : l'intervalle DÉCLARÉ est-il atteint à ce compte ? (NADJ 61 l.9 : « pour chaque 3
 *  Tests […] auxquels vous échouez »). Intervalle absent ou nul : chaque unité échoit. */
function combinedEcheance(compte: number, intervalle: number | undefined): boolean {
  const pas = Math.max(1, intervalle ?? 1);
  return compte > 0 && compte % pas === 0;
}

/** NADJ 61 l.7 */
export function combinedEraseRound(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const etat = seq.chargeUtile.combined ?? combinedInit();
  const steps = CAMPS_DE_TAVERNE.flatMap((camp) => {
    const acteur = ficheDuCamp(get, seq.chargeUtile, camp);
    const marques = seq.cumuls[camp] ?? 0;
    if (!acteur || marques <= 0 || !surfaceDuChoix(get, acteur.id)) return [];
    const etape = choiceStep({
      id: `${TAVERN_ERASE_KIND}-${seq.manche}-${camp}`,
      kind: TAVERN_ERASE_KIND,
      label: t('tavern.cerevisEffaceChoix', { who: nomDe(acteur), marques }),
      icon: 'navigation/des',
      actorId: acteur.id,
      options: [
        { key: 'efface', label: t('tavern.cerevisEfface') },
        { key: 'garde', label: t('tavern.cerevisGarde') },
      ],
      defaultChoice: 'garde',
    });
    return etape ? [etape] : [];
  });
  return steps.length ? { title: t('tavern.cerevisTour', { jeu: game.label, n: etat.tour }), icon: 'navigation/des', steps } : undefined;
}

export function nombreDeToursCombines(regles: SequenceCombinedRules): number {
  return Math.max(1, Math.ceil(regles.tours ?? 1));
}

function combinedVerdict(
  get: Get,
  p: TavernPayload,
  regles: SequenceCombinedRules,
  etat: TavernCombinedState,
  cumuls: Record<string, number>,
  log: EntreeDuJournal[],
): SequenceVerdict<TavernPayload> {
  const chargeUtile = { ...p, combined: etat };
  if (etat.echeances?.length) return { suite: 'poursuivre', cumuls, chargeUtile, log };

  const arret = regles.stopCondition;
  const sousLaTable = arret
    ? CAMPS_DE_TAVERNE.map((camp) => ficheDuCamp(get, p, camp)).find((c) => c && hasCondition(c, arret, get().catalogue))
    : undefined;
  if (!sousLaTable && etat.tour <= nombreDeToursCombines(regles)) return { suite: 'poursuivre', cumuls, chargeUtile, log };
  if (sousLaTable) log.push(entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'sousLaTable', joueur: { id: sousLaTable.id, nom: nomDe(sousLaTable) } }));
  const mien = cumuls[CAMP_PLAYER] ?? 0;
  const sien = cumuls[CAMP_OPPONENT] ?? 0;
  const issue = mien < sien ? CAMP_PLAYER : sien < mien ? CAMP_OPPONENT : 'egalite';
  return { suite: 'fin', issue, cumuls, chargeUtile, log };
}

/** NADJ 61 l.7-9 */
export function combinedClose(ctx: SequenceCloseCtx<TavernPayload>, game: TavernGame): SequenceVerdict<TavernPayload> {
  const { get, seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const regles = seq.parametres.combined;
  if (!regles) return { suite: 'fin', issue: 'egalite' };
  const etat = p.combined ?? combinedInit();
  if (etat.echeances?.length) {
    return combinedVerdict(get, p, regles, { ...etat, echeances: etat.echeances.slice(1) }, seq.cumuls, []);
  }

  const log: EntreeDuJournal[] = [];
  const marques = { ...seq.cumuls };
  const echeances: CampDeTaverne[] = [];
  const sanction = regleDEcheance(seq, game);
  const noterEcheance = (camp: CampDeTaverne, nombre: number, intervalle: number | undefined): void => {
    if (!sanction || !combinedEcheance(nombre, intervalle)) return;
    echeances.push(camp);
  };

  const effacementsJoues = mancheClose.participants.filter((s) => s.kind === TAVERN_ERASE_KIND);
  if (effacementsJoues.length) {
    const effacements = { ...etat.effacements };
    for (const camp of CAMPS_DE_TAVERNE) {
      const acteur = ficheDuCamp(get, p, camp);
      if (!acteur || !effacementsJoues.some((s) => s.actorId === acteur.id && s.chosen === 'efface')) continue;
      marques[camp] = Math.max(0, (marques[camp] ?? 0) - 1);
      effacements[camp] += 1;
      log.push(entreeDeGeste({ id: acteur.id, nom: nomDe(acteur) }, { verbe: 'effacerUneChouette' }));
      noterEcheance(camp, effacements[camp], regles.effacementsParEcheance);
    }
    return combinedVerdict(get, p, regles, { ...etat, effacements, efface: true, echeances }, marques, log);
  }

  const sides = tavernSides(ctx);
  if (!sides) return { suite: 'fin', issue: 'egalite' };
  const echecs = { ...etat.echecs };
  const drMien = sides.joueur.sl;
  const drSien = sides.adversaire.sl;
  const perdant = !regles.markLoser || drMien === drSien ? undefined : drMien < drSien ? CAMP_PLAYER : CAMP_OPPONENT;
  if (perdant) {
    marques[perdant] = (marques[perdant] ?? 0) + 1;
    const joueur = perdant === CAMP_PLAYER ? { id: p.challengerId, nom: nomDe(garanti(sides.acteurDuJoueur, p.challengerId, 'cérévis')) } : { id: idAdverse(p), nom: p.opponentName };
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'chouette', joueur, dr: perdant === CAMP_PLAYER ? drMien : drSien }));
  }

  for (const camp of CAMPS_DE_TAVERNE) {
    const jet = sides[camp];
    const acteur = camp === CAMP_PLAYER ? sides.acteurDuJoueur : sides.acteurDeLAdversaire;
    if (garanti(jet.secondeLecture, game.id, 'seconde lecture du jet').success) continue;
    echecs[camp] += 1;
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'gorgee', joueur: acteur ? { id: acteur.id, nom: nomDe(acteur) } : { id: idAdverse(p), nom: p.opponentName } }));
    if (acteur) noterEcheance(camp, echecs[camp], regles.echecsParEcheance);
  }

  const suite = { echecs, effacements: etat.effacements, tour: etat.tour + 1, echeances };
  const apres = { ...sansChoix(p), last: { dr: { joueur: marques[CAMP_PLAYER] ?? 0, adversaire: marques[CAMP_OPPONENT] ?? 0 } } };
  return combinedVerdict(get, apres, regles, suite, marques, log);
}

/** MOUVEMENT des bourses d'une partie sans pot, par héros : le perdant (l'abandon compris) paie ce qu'il a engagé au
 *  gagnant ; à l'égalité ou à l'interruption, rien ne bouge. Le vis-à-vis qui n'est pas un héros a la sienne
 *  (`TavernPayload.bourseAdverse`), sauf au jeu d'équipe. TAV 24 l.7 */
export function tavernNetBrass(get: Get, p: TavernPayload, winner: TavernGameResult['winner']): Record<string, number> {
  if (winner === 'egalite') return {};
  const gain = winner === 'joueur' ? miseEngagee(p) : -miseEngagee(p);
  const heros = p.opponentId && actorIn(get(), p.opponentId) ? p.opponentId : undefined;
  return { [p.challengerId]: gain, ...(heros ? { [heros]: -gain } : {}), ...(p.bourseAdverse ? { [VIS_A_VIS]: -gain } : {}) };
}
