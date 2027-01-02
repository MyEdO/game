/** Les jeux de camps. */
import { type Combatant } from '../../engine/types';
import { nomDe } from '../../engine/nom';
import type { Get } from '../flowTypes';
import { roundSL, type TavernGame } from '../../engine/tavernGame';
import { isDoubleRoll, type TestResult } from '../../engine/tests';
import { choiceStep } from '../rollSeam';
import { surfaceDuChoix } from '../surfaceDesJets';
import { displayStep } from '../etapesSansTest';
import { sequenceDrBonus } from '../sequenceCore';
import { type SequenceCloseCtx, type SequenceRound, type SequenceState, type SequenceVerdict } from '../sequenceContract';
import { type SequenceSide } from '../../engine/sequenceVocab';
import { actorIn } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDeCompte, entreeDeGeste, type EntreeDuJournal } from '../../engine/journal';
import { CAMP_OPPONENT, CAMP_PLAYER, type TavernPayload, tavernSides } from './partie';
import { TAVERN_SIDE_KIND } from './genres';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/* ── LES CAMPS ASYMÉTRIQUES (Alvatafl, `NADJ 56 l.7-10`) ───────────────────────────────────────
 * « Le total obtenu par le joueur elfe indique combien de pièces naines sont prises ce tour. Le total
 * obtenu par le joueur nain est divisé par quatre (arrondi au supérieur) pour indiquer combien de
 * pièces elfes sont prises ce tour. […] Sinon, le premier camp à prendre plus de la moitié des pièces
 * de son adversaire l'emporte. Si les deux équipes atteignent la condition gagnante dans le même
 * tour, la partie se solde par un match nul. »
 *
 * LE CAMP MENÉ n'est dit par aucune ligne de la source : il est CHOISI par le challenger (credo « pas
 * de MJ » — jamais un défaut silencieux), le premier déclaré quand aucun siège ne le tient.
 * LE MOMENT de la condition de Critique (« le nombre de pièces elfes que vous avez prises ») se lit
 * sur les prises du camp CE TOUR COMPRIS : c'est le tour du Critique qui les compte.
 */

/** OUVERTURE d'une partie à camps asymétriques : le challenger annonce le camp qu'il mène. */
export function sideRound(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const sides = game.sides ?? [];
  const challenger = actorIn(get(), seq.chargeUtile.challengerId);
  if (!challenger || !sides.length) return undefined;
  const id = `${TAVERN_SIDE_KIND}-${seq.manche}`;
  const titre = t('tavern.sideTitre', { jeu: game.label });
  if (surfaceDuChoix(get, challenger.id)) {
    const etape = choiceStep({
      id, kind: TAVERN_SIDE_KIND, icon: 'navigation/des',
      label: t('tavern.sideChoix', { who: nomDe(challenger) }),
      actorId: challenger.id,
      options: sides.map((s) => ({ key: s.id, label: dataLabel(s.label), detail: t('tavern.sidePieces', { pieces: s.pieces }) })),
      defaultChoice: sides[0].id,
    });
    if (etape) return { title: titre, icon: 'navigation/des', steps: [etape] };
  }
  const etape = displayStep({
    id, kind: TAVERN_SIDE_KIND, icon: 'navigation/des',
    label: t('tavern.side', { who: nomDe(challenger), camp: sides[0].label }),
    actorId: challenger.id,
    meta: { side: sides[0].id },
  });
  return { title: titre, icon: 'navigation/des', steps: [etape], immediate: true };
}

/** Le camp MENÉ par le challenger, et celui d'en face. */
export function sidesOf(game: TavernGame, p: TavernPayload): { mien: SequenceSide; sien: SequenceSide } | undefined {
  const sides = game.sides ?? [];
  if (sides.length < 2) return undefined;
  const mien = sides.find((s) => s.id === p.side) ?? sides[0];
  const sien = sides.find((s) => s.id !== mien.id)!;
  return { mien, sien };
}

/** RÉDUCTEUR DE CLÔTURE d'une manche à camps asymétriques (`NADJ 56 l.7-10`). */
export function sidesClose(ctx: SequenceCloseCtx<TavernPayload>, game: TavernGame, cat: Catalogue = catalogueDuProcessus()): SequenceVerdict<TavernPayload> {
  const { seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const camps = sidesOf(game, p);
  if (!camps) return { suite: 'fin', issue: 'egalite' };
  const choix = mancheClose.participants.find((s) => s.kind === TAVERN_SIDE_KIND);
  if (choix) {
    const id = String(choix.chosen ?? choix.meta?.side ?? camps.mien.id);
    const elu = (game.sides ?? []).find((s) => s.id === id) ?? camps.mien;
    const challenger = garanti(actorIn(ctx.get(), p.challengerId), p.challengerId, 'choix de camp');
    return {
      suite: 'poursuivre',
      chargeUtile: { ...p, side: elu.id },
      log: [entreeDeGeste({ id: challenger.id, nom: nomDe(challenger) }, { verbe: 'menerLeCamp', camp: { id: elu.id, nom: elu.label } })],
    };
  }
  const jets = tavernSides(ctx, cat);
  if (!jets) return { suite: 'fin', issue: 'egalite' };
  const { mien, sien } = camps;
  const total = (tr: TestResult, acteur: Combatant | undefined, nue?: number): number =>
    roundSL(tr, seq.parametres.drCap) + sequenceDrBonus(seq.parametres, acteur, nue, cat);
  const prise = (t2: number, side: SequenceSide): number => Math.max(0, Math.ceil(t2 / Math.max(1, side.div)));
  const cumuls = {
    [CAMP_PLAYER]: (seq.cumuls[CAMP_PLAYER] ?? 0) + prise(total(jets.joueur, jets.acteurDuJoueur), mien),
    [CAMP_OPPONENT]: (seq.cumuls[CAMP_OPPONENT] ?? 0) + prise(total(jets.adversaire, jets.acteurDeLAdversaire, p.opponentValue), sien),
  };
  // VICTOIRE AU CRITIQUE, sous la condition DÉCLARÉE du camp : le dé des unités, multiplié par ce que
  // le camp porte, ne dépasse pas ce qu'il a pris.
  const auCritique = (tr: TestResult, side: SequenceSide, pris: number): boolean =>
    tr.success && isDoubleRoll(tr.roll) && (tr.roll % 10) * Math.max(1, side.facteur) <= pris;
  const critMien = auCritique(jets.joueur, mien, cumuls[CAMP_PLAYER]);
  const critSien = auCritique(jets.adversaire, sien, cumuls[CAMP_OPPONENT]);
  // « plus de la moitié des pièces de son adversaire » : STRICTEMENT plus.
  const gagneMien = critMien || cumuls[CAMP_PLAYER] > sien.pieces / 2;
  const gagneSien = critSien || cumuls[CAMP_OPPONENT] > mien.pieces / 2;
  const chargeUtile: TavernPayload = { ...p, last: { dr: { joueur: cumuls[CAMP_PLAYER], adversaire: cumuls[CAMP_OPPONENT] } } };
  const log: EntreeDuJournal[] = [entreeDeCompte({
    flux: 'jeuDeTaverne', quoi: 'prises', jeu: { category: 'tavernGames', id: game.id },
    prises: {
      [CAMP_PLAYER]: { cote: { id: mien.id, nom: mien.label }, prises: cumuls[CAMP_PLAYER], ...(critMien ? { critique: true } : {}) },
      [CAMP_OPPONENT]: { cote: { id: sien.id, nom: sien.label }, prises: cumuls[CAMP_OPPONENT], ...(critSien ? { critique: true } : {}) },
    },
  })];
  if (!gagneMien && !gagneSien) return { suite: 'poursuivre', cumuls, chargeUtile, log };
  return {
    suite: 'fin',
    issue: gagneMien && gagneSien ? 'egalite' : gagneMien ? 'joueur' : 'adversaire',
    cumuls: cumuls, chargeUtile, log,
  };
}
