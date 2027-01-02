/** Les jeux de volée. */
import { libelleDeDifficulte } from '../../engine/types';
import { nomOuAbsence } from '../../engine/nom';
import type { Get } from '../flowTypes';
import {
  findTavernGameById,
  roundSL,
  difficulteDeBase,
  type TavernGameResult,
  type CampDeTaverne,
} from '../../engine/tavernGame';
import { isDoubleRoll, evaluateTest, estJete, type TestResult, cibleBrute } from '../../engine/tests';
import { ELAN_NUL } from '../../engine/elan';
import { coeurDeLaPartie } from '../../data/schemas/catalogue/catalogue';
import { bandStep } from '../bandes';
import { choiceStep } from '../rollSeam';
import { rollStep } from '../jetMonte';
import { surfaceDuChoix, surfaceOf, surfaceRow } from '../surfaceDesJets';
import { dieStep, displayStep } from '../etapesSansTest';
import { type BuiltCascadeStep } from '../stepBrand';
import type { CascadeStep } from '../pendings/cascade';
import type { BatchParticipant } from '../pendings/cascade';
import { resolveSequenceTie, sequenceDrBonus, sequenceScoreOf, resolveSequenceThrow, sequenceThrowGain, sequenceThrowRow } from '../sequenceCore';
import { type SequenceCloseCtx, type SequenceParams, type SequenceRound, type SequenceState, type SequenceVerdict } from '../sequenceContract';
import { type SequenceThrowTurn, type SequenceThrowOutcome, type SequenceVolleyRules, type SequenceVolleyRow } from '../../engine/sequenceVocab';
import { actorIn } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import type { PlayerText } from '../../i18n/playerText';
import { entreeDeCompte, entreeDeGeste } from '../../engine/journal';
import {
  CAMP_OPPONENT,
  CAMP_PLAYER,
  difficulteDuSiege,
  enOption,
  figurantRow,
  idAdverse,
  type TavernPayload,
  tavernTestSpec,
  type TavernVolleyState,
} from './partie';
import {
  TAVERN_AIM_KIND,
  TAVERN_COIN_KIND,
  TAVERN_GAIN_KIND,
  TAVERN_THROW_KIND,
  TAVERN_FORMULA_KIND,
  TAVERN_KNOCK_KIND,
  GARDER_SES_DR,
  TAVERN_KNOCK_DR_KIND,
} from './genres';
import { enjeuDeLaPartie } from './pot';

/** LES DEUX LANCEURS, dans l'ordre du passage : le challenger puis son vis-à-vis, que la pièce de monnaie inverse à 2
 *  quand la donnée tire l'ordre au sort (`pieceDuPremier`). NADJ 62 l.7 */
function volleyThrowers(get: Get, p: TavernPayload, piece?: number): NonNullable<TavernPayload['throwers']> {
  const mien = { id: p.challengerId, label: nomOuAbsence(actorIn(get(), p.challengerId), 'combattant', p.challengerId), camp: 'joueur' as const };
  const sien = {
    id: idAdverse(p), label: p.opponentName, camp: 'adversaire' as const,
    ...(p.opponentId ? {} : { value: p.opponentValue }),
  };
  return piece === 2 ? [sien, mien] : [mien, sien];
}

/** OUVERTURE d'une volée à l'ordre tiré au sort : la pièce de monnaie, à la porte des jets. NADJ 62 l.7 */
function pieceDuPremier(get: Get, seq: SequenceState<TavernPayload>, titre: PlayerText): SequenceRound<TavernPayload> {
  const p = seq.chargeUtile;
  const challenger = garanti(actorIn(get(), p.challengerId), p.challengerId, 'challenger de la volée');
  const [mien, sien] = volleyThrowers(get, p);
  const etape = garanti(dieStep({
    id: `${TAVERN_COIN_KIND}-${seq.manche}`, kind: TAVERN_COIN_KIND, icon: 'navigation/des', actorId: challenger.id,
    label: t('tavern.pieceDuPremier', { mien: mien.label, sien: sien.label }), spec: { n: 1, sides: 2 },
  }), p.challengerId, 'pièce de monnaie');
  return { title: titre, icon: 'navigation/des', steps: [etape], immediate: !surfaceOf(get, challenger.id) };
}

/** La LIGNE d'un lancer : celle que le lanceur a VISÉE, ou celle que DÉSIGNE la réserve restante. */
function volleyRow(v: SequenceVolleyRules, st: TavernVolleyState): { row?: SequenceVolleyRow; rowIndex?: number } {
  if (v.pick === 'choix') {
    const i = st.row ?? 0;
    const row = v.rows?.[i];
    return row ? { row, rowIndex: i } : {};
  }
  return v.pick === 'reserve' ? sequenceThrowRow(v, st.reserve ?? 0) : {};
}

/** Le score du passage `gains` pour `camp` : la formule DÉCLARÉE (famille 3) de ses lancers, ou, aux points, ceux de ses
 *  lancers qui passent le meilleur lancer adverse. NADJ 59 l.7 */
function scoreDuPassage(params: SequenceParams, p: TavernPayload, gains: TavernVolleyState['gains'], camp: string): number {
  const miens = gains[camp] ?? [];
  if (!p.auxPoints) return sequenceScoreOf(params.score?.[camp], miens);
  const aBattre = Math.max(0, ...(gains[campAdverse(camp)] ?? []));
  return miens.filter((dr) => dr > aBattre).length;
}

const campAdverse = (camp: string): CampDeTaverne => (camp === CAMP_PLAYER ? CAMP_OPPONENT : CAMP_PLAYER);

/** Un écartage : les DR que le lancer dépense contre le lancer adverse à `lancer` DR. */
interface Ecartage { lancer: number; depense: number }

/** Les lancers adverses que `gain` DR peuvent écarter, un par valeur, du plus haut au plus bas. NADJ 59 l.7 */
export const lancersAEcarter = (v: SequenceVolleyRules, gains: TavernVolleyState['gains'], camp: string, gain: number): number[] =>
  (v.ecartage ? [...new Set(gains[campAdverse(camp)] ?? [])].filter((dr) => dr > 0 && dr <= gain).sort((a, b) => b - a) : []);

/** Les gains du passage après le lancer de `camp` à `gain` DR, `ecart` dépensé sur le lancer adverse. NADJ 59 l.7 */
function gainsApres(gains: TavernVolleyState['gains'], camp: string, gain: number, ecart: Ecartage | undefined): TavernVolleyState['gains'] {
  const adverse = [...(gains[campAdverse(camp)] ?? [])];
  if (ecart) adverse[adverse.indexOf(ecart.lancer)] -= ecart.depense;
  return { ...gains, [campAdverse(camp)]: adverse, [camp]: [...(gains[camp] ?? []), gain - (ecart?.depense ?? 0)] };
}

/** POLITIQUE de l'écartage : le moins de DR qui creuse le plus l'écart de score du passage, `undefined` quand rien ne le creuse. */
export function politiqueDEcartage(params: SequenceParams, p: TavernPayload, gains: TavernVolleyState['gains'], camp: string, gain: number, lancers: readonly number[]): Ecartage | undefined {
  const marge = (e?: Ecartage) => {
    const apres = gainsApres(gains, camp, gain, e);
    return scoreDuPassage(params, p, apres, camp) - scoreDuPassage(params, p, apres, campAdverse(camp));
  };
  const essais = lancers.flatMap((lancer) => Array.from({ length: lancer }, (_, i) => ({ lancer, depense: i + 1 })));
  return essais.reduce<Ecartage | undefined>((mieux, e) => (marge(e) > marge(mieux) || (mieux && marge(e) === marge(mieux) && e.depense < mieux.depense) ? e : mieux), undefined);
}

/** SCORE VIVANT d'un camp : ce que ses passages CLOS lui ont acquis (l'ACCUMULATEUR du socle), plus
 *  celui du passage EN COURS (`scoreDuPassage`). La MÊME grandeur décide le
 *  dépassement de la cible exacte et le vainqueur — il n'y a pas deux comptes. */
export function volleyScore(seq: SequenceState<TavernPayload>, camp: string): number {
  const p = seq.chargeUtile;
  return (seq.cumuls[camp] ?? 0) + scoreDuPassage(seq.parametres, p, p.volley?.gains ?? {}, camp);
}

/** POLITIQUE du gain pour un lanceur qu'aucun siège ne tient (habitué de la salle, cadence auto) : le
 *  plus GRAND gain qui ne dépasse pas la cible exacte, le plus PETIT à défaut. Le RAW laisse le choix
 *  au lanceur ; un jeu sans MJ ne s'en remet à personne, il déclare sa politique. */
export function volleyPolitique(v: SequenceVolleyRules, turn: SequenceThrowTurn, choix: readonly number[]): number {
  const ordre = [...choix].sort((a, b) => b - a);
  const cible = v.exact;
  if (cible == null) return ordre[0] ?? 0;
  return ordre.find((n) => turn.points + n <= cible) ?? ordre[ordre.length - 1] ?? 0;
}

/** MÊME POLITIQUE sur une PLAGE libre (`NADJ 62 l.7`) : le plus grand nombre de la plage qui ne
 *  dépasse pas la cible exacte, son minimum à défaut. Sert au lanceur qu'aucun siège ne tient ET de
 *  valeur d'OUVERTURE du compteur pour celui qui saisit — la fenêtre s'ouvre donc sur le coup que le
 *  jeu jouerait, jamais sur une borne arbitraire. */
export function volleyPolitiqueLibre(v: SequenceVolleyRules, turn: SequenceThrowTurn, plage: { min: number; max: number }): number {
  const cible = v.exact;
  if (cible == null) return plage.max;
  return Math.min(plage.max, Math.max(plage.min, cible - turn.points));
}

/** CE QUE PRODUIT le lancer clos — lu par l'APPLIER (qui propose le choix de gain) et par la CLÔTURE
 *  (qui l'applique) : une seule vérité, jamais deux calculs jumeaux. */
export function volleyTurnOf(get: Get, seq: SequenceState<TavernPayload>, step: CascadeStep | BuiltCascadeStep):
{ camp: string; turn: SequenceThrowTurn; outcome: SequenceThrowOutcome } | undefined {
  const p = seq.chargeUtile;
  const v = seq.parametres.volley;
  const st = p.volley;
  const jet = step.participants?.[0];
  if (!v || !st || !jet || !estJete(jet.result)) return undefined;
  const camp = step.meta?.camp === CAMP_OPPONENT ? CAMP_OPPONENT : CAMP_PLAYER;
  const acteur = actorIn(get(), jet.id);
  const tr: TestResult = {
    roll: jet.result.roll, target: jet.result.target, sl: jet.result.sl,
    success: evaluateTest(jet.result.roll, cibleBrute(jet.result), undefined, undefined, get().catalogue).success, isDouble: isDoubleRoll(jet.result.roll),
    ...(jet.base != null ? { base: jet.base } : {}),
  };
  const turn: SequenceThrowTurn = {
    // Un échec décidé n'a pas de dé : aucun chiffre à lire. NADJ 62 l.7
    roll: jet.decidee?.issue === 'echec' ? 0 : tr.roll,
    // Le DR du lancer, plafond de manche et Bonus de Caractéristique compris (NADJ 58 l.9 : « ajoutez votre
    // Bonus de Capacité de Tir au nombre de DR obtenus ») — l'effet ne voit que ce total.
    sl: roundSL(tr, seq.parametres.drCap) + sequenceDrBonus(seq.parametres, acteur, p.opponentValue, get().catalogue),
    success: tr.success,
    critique: tr.success && tr.isDouble,
    maladresse: !tr.success && tr.isDouble,
    ...(st.reserve != null ? { reserve: st.reserve } : {}),
    points: volleyScore(seq, camp),
    ...volleyRow(v, st),
    rows: v.rows ?? [],
    ecartDesUnites: p.specials?.[jet.id]?.find((s) => s.effet === 'unites')?.ecart,
  };
  return { camp, turn, outcome: resolveSequenceThrow(v, turn) };
}

/** FABRIQUE d'un tour de VOLÉE : la ligne à viser tant qu'elle n'est pas désignée, le lancer ensuite. */
export function volleyRound(get: Get, seq: SequenceState<TavernPayload>): SequenceRound<TavernPayload> | undefined {
  const cat = get().catalogue;
  const p = seq.chargeUtile;
  const game = findTavernGameById(p.gameId, cat);
  const v = game?.volley;
  if (!game || !v) return undefined;
  if (v.ordre === 'tirage' && !p.throwers?.length) return pieceDuPremier(get, seq, dataLabel(game.label));
  if (v.auxPoints && p.auxPoints === undefined && surfaceDuChoix(get, p.challengerId)) {
    const etape = choiceStep({
      id: `${TAVERN_FORMULA_KIND}-${seq.manche}`, kind: TAVERN_FORMULA_KIND, icon: 'navigation/des', actorId: p.challengerId,
      label: t('tavern.formuleChoix', { who: nomOuAbsence(actorIn(get(), p.challengerId), 'combattant', p.challengerId) }),
      options: [{ key: 'simple', label: t('tavern.formuleSimple') }, { key: 'points', label: t('tavern.formuleAuxPoints', { manches: v.auxPoints.manches }) }],
      defaultChoice: 'simple',
    });
    if (etape) return { title: dataLabel(game.label), icon: 'navigation/des', steps: [etape] };
  }
  const throwers = p.throwers?.length ? p.throwers : volleyThrowers(get, p);
  const st: TavernVolleyState = p.volley
    ?? { seat: 0, jet: 1, manche: 1, gains: {}, ...(v.reserve != null ? { reserve: v.reserve } : {}) };
  const lanceur = throwers[st.seat];
  if (!lanceur) return undefined;
  const base: TavernPayload = { ...p, throwers, volley: st };
  const heros = actorIn(get(), lanceur.id);
  const titre = t('tavern.volleyTour', { who: lanceur.label, n: st.jet, total: v.throws });
  const stake = enjeuDeLaPartie(game, p, cat);

  // 1) LA LIGNE VISÉE : « avant de lancer un anneau, choisissez une cible » (NADJ 60 l.7) — la décision
  //    précède le jet, dont elle règle la Difficulté ET les points.
  if (v.pick === 'choix' && st.row == null) {
    const lignes = v.rows ?? [];
    if (!lignes.length) return undefined;
    const id = `${TAVERN_AIM_KIND}-${seq.manche}`;
    if (heros && surfaceDuChoix(get, heros.id)) {
      const etape = choiceStep({
        id, kind: TAVERN_AIM_KIND, icon: 'navigation/des',
        label: t('tavern.volleyViseChoix', { who: lanceur.label }),
        actorId: heros.id,
        // Le `detail` d'une option ne descend qu'en attribut `title` (`OptionChooser`) : muet au
        // doigt comme au lecteur d'écran. Ce qui DÉCIDE du choix — les points et la Difficulté —
        // entre donc dans le LIBELLÉ visible.
        options: lignes.map((r, i) => ({
          key: String(i),
          label: t('tavern.volleyViseOption', {
            cible: r.label, points: r.points ?? 0,
            difficulte: libelleDeDifficulte(difficulteDuSiege(base, r.difficulty ?? difficulteDeBase(game), lanceur.id), coeurDeLaPartie(get().catalogue)),
          }),
        })),
        defaultChoice: '0',
      });
      if (etape) return { title: titre, icon: 'navigation/des', steps: [etape], chargeUtile: base };
    }
    // POLITIQUE des lanceurs qu'aucun siège ne tient : la PREMIÈRE ligne déclarée (patron `optionOf`).
    const etape = displayStep({
      id, kind: TAVERN_AIM_KIND, icon: 'navigation/des',
      label: t('tavern.volleyVise', { who: lanceur.label, cible: lignes[0].label }),
      ...(heros ? { actorId: heros.id } : { worldOwner: true as const }),
      meta: { row: 0 },
    });
    return { title: titre, icon: 'navigation/des', steps: [etape], immediate: true, chargeUtile: base };
  }

  // 2) LE LANCER — monté par les monteurs CANONIQUES : sur la FICHE d'un héros, en valeur de table
  //    pour un habitué de la salle, dont la fiche (`pnjAuProfil`) ne suit pas la séquence : sa valeur en est dérivée à l'ouverture (`opponentValue`).
  const ligne = volleyRow(v, st);
  const difficulty = difficulteDuSiege(base, ligne.row?.difficulty ?? difficulteDeBase(game), lanceur.id);
  const test = tavernTestSpec(game);
  const rowJet: BatchParticipant = heros
    ? {
      id: lanceur.id, label: testSkillLabel(test, cat) ?? game.label, teste: test,
      difficulty, result: null, interactive: true,
      ...rollStep({ actor: heros, test, difficulty }, cat),
    }
    : figurantRow(get, lanceur.id, lanceur.label, lanceur.value ?? p.opponentValue, { test: { ...enOption(test).test, difficulty } }, ELAN_NUL);
  const rows: BatchParticipant[] = [surfaceRow(get, heros?.id, rowJet)];
  const band = bandStep({
    id: `${TAVERN_THROW_KIND}-${seq.manche}`,
    kind: TAVERN_THROW_KIND,
    icon: 'navigation/des',
    label: ligne.row
      ? t('tavern.volleyLancerVise', { jeu: game.label, cible: ligne.row.label })
      : t('tavern.volleyLancer', { jeu: game.label, n: st.jet, total: v.throws }),
    stake,
    meta: { gameId: game.id, opponentName: p.opponentName, stakeBrass: p.stakeBrass, round: seq.manche, camp: lanceur.camp },
  }, rows);
  if (!band) return undefined;
  return { title: titre, icon: 'navigation/des', steps: [band], immediate: !rows.some((r) => r.interactive), chargeUtile: base };
}

/** ISSUE d'une volée : le camp au plus haut score ; à ÉGALITÉ, le départage DÉCLARÉ tranche (famille
 *  1bis du socle, `resolveSequenceTie`) — jamais une égalité recodée ici. Boules déclare `nul`
 *  (« en cas d'égalité, la partie se solde par un match nul », NADJ 59 l.7) ; un jeu de lancers N+1 qui
 *  déclarerait un autre départage serait donc SERVI, pas ignoré. Une volée n'oppose pas deux jets
 *  mais deux SCORES : ce sont eux qui sont soumis au départage. */
function volleyIssue(params: SequenceParams, mien: number, sien: number): TavernGameResult['winner'] {
  if (mien > sien) return 'joueur';
  if (sien > mien) return 'adversaire';
  const departage = resolveSequenceTie(params.tieBreak, { roll: 0, sl: mien }, { roll: 0, sl: sien });
  return departage === 'a' ? 'joueur' : departage === 'b' ? 'adversaire' : 'egalite';
}

/**
 * RÉDUCTEUR DE CLÔTURE d'un tour de VOLÉE : lit le lancer clos, applique l'effet DÉCLARÉ de sa forme,
 * puis fait avancer le passage — lancer suivant, lanceur suivant, manche suivante. La partie s'achève
 * sur la cible EXACTE atteinte (NADJ 62 l.7) ou au bout des passages déclarés (NADJ 59 l.7, NADJ 60 l.7).
 */
export function volleyClose(ctx: SequenceCloseCtx<TavernPayload>): SequenceVerdict<TavernPayload> {
  const { get, seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const v = seq.parametres.volley;
  const piece = mancheClose.participants.find((s) => s.kind === TAVERN_COIN_KIND)?.de?.result;
  if (piece) return { suite: 'poursuivre', chargeUtile: { ...p, throwers: volleyThrowers(get, p, piece.total) }, log: [] };
  const formule = mancheClose.participants.find((s) => s.kind === TAVERN_FORMULA_KIND);
  if (formule) return { suite: 'poursuivre', chargeUtile: { ...p, auxPoints: formule.chosen === 'points' }, log: [] };
  const st = p.volley;
  if (!v || !st) return { suite: 'fin', issue: 'egalite' };
  const lanceur = garanti(p.throwers?.[st.seat], st.seat, 'lanceur de volée');

  // 1) LA LIGNE VISÉE se pose ; le lancer suivra (sa Difficulté en dépend).
  const vise = mancheClose.participants.find((s) => s.kind === TAVERN_AIM_KIND);
  if (vise) {
    const i = Number(vise.chosen ?? vise.meta?.row ?? 0);
    const ligne = v.rows?.[i];
    return {
      suite: 'poursuivre',
      chargeUtile: { ...p, volley: { ...st, row: i } },
      log: ligne ? [entreeDeGeste({ id: lanceur.id, nom: lanceur.label }, { verbe: 'viserLaRangee', rangee: dataLabel(ligne.label) })] : [],
    };
  }

  const band = mancheClose.participants.find((s) => s.kind === TAVERN_THROW_KIND);
  const lu = band ? volleyTurnOf(get, seq, band) : undefined;
  if (!lu) return { suite: 'fin', issue: volleyIssue(seq.parametres, volleyScore(seq, CAMP_PLAYER), volleyScore(seq, CAMP_OPPONENT)) };

  // 2) LE GAIN : celui que le lanceur a tranché quand le RAW le lui laisse — une valeur ÉLUE parmi
  //    celles que le dé offre (`chosen`) ou un nombre SAISI dans la plage libre (`amount`) — celui de
  //    sa politique sinon ; puis ce que ce gain DEVIENT face à la cible exacte (socle, famille 7).
  const decision = mancheClose.participants.find((s) => s.kind === TAVERN_GAIN_KIND);
  const libre = lu.outcome.libre;
  const brut = libre
    ? (decision?.amount != null ? decision.amount : volleyPolitiqueLibre(v, lu.turn, libre))
    : lu.outcome.choix?.length
      ? (decision?.chosen != null ? Number(decision.chosen) : volleyPolitique(v, lu.turn, lu.outcome.choix))
      : (lu.outcome.gain ?? 0);
  const fin = sequenceThrowGain(v, lu.turn, brut);
  const gain = fin.gain ?? 0;
  const lanceurDesigne = { id: lanceur.id, nom: lanceur.label };
  const log = [entreeDeCompte(fin.ends
    ? { flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: lanceurDesigne, depasse: v.exact ?? 0 }
    : { flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: lanceurDesigne, gain })];

  const vises = lancersAEcarter(v, st.gains, lu.camp, gain);
  const boule = mancheClose.participants.find((s) => s.kind === TAVERN_KNOCK_KIND)?.chosen;
  const ecart = boule === undefined || boule === null ? politiqueDEcartage(seq.parametres, p, st.gains, lu.camp, gain, vises)
    : boule === GARDER_SES_DR ? undefined
      : { lancer: Number(boule), depense: mancheClose.participants.find((s) => s.kind === TAVERN_KNOCK_DR_KIND)?.amount ?? 1 };
  if (ecart) log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'ecartage', lanceur: lanceurDesigne, ...ecart }));
  const gains = v.ecartage ? gainsApres(st.gains, lu.camp, gain, ecart) : { ...st.gains, [lu.camp]: [...(st.gains[lu.camp] ?? []), gain] };
  const reserve = st.reserve != null ? Math.max(0, st.reserve - gain) : undefined;
  // FIN DU PASSAGE : ses lancers sont épuisés, le dépassement l'a coupé (NADJ 62 l.7 : « votre tour est
  // terminé »), ou il ne reste plus rien à prendre.
  const finPassage = !!fin.ends || st.jet >= v.throws || (reserve != null && reserve <= 0);
  let apres: TavernVolleyState = finPassage
    ? { seat: st.seat + 1, jet: 1, manche: st.manche, gains, ...(v.reserve != null ? { reserve: v.reserve } : {}) }
    : { seat: st.seat, jet: st.jet + 1, manche: st.manche, gains, ...(reserve != null ? { reserve } : {}) };

  let cumuls = { ...seq.cumuls };
  if (apres.seat >= (p.throwers?.length ?? 2)) {
    // MANCHE CLOSE : la formule de la partie (`scoreDuPassage`) réduit les gains du passage en score
    // acquis — somme pour qui compte ses points, meilleur lancer pour qui ne garde que sa boule.
    cumuls = {
      ...cumuls,
      [CAMP_PLAYER]: (cumuls[CAMP_PLAYER] ?? 0) + scoreDuPassage(seq.parametres, p, apres.gains, CAMP_PLAYER),
      [CAMP_OPPONENT]: (cumuls[CAMP_OPPONENT] ?? 0) + scoreDuPassage(seq.parametres, p, apres.gains, CAMP_OPPONENT),
    };
    apres = { seat: 0, jet: 1, manche: st.manche + 1, gains: {}, ...(v.reserve != null ? { reserve: v.reserve } : {}) };
  }

  const suite: TavernPayload = { ...p, volley: apres };
  const etat = { ...seq, cumuls, chargeUtile: suite } as SequenceState<TavernPayload>;
  const mien = volleyScore(etat, CAMP_PLAYER);
  const sien = volleyScore(etat, CAMP_OPPONENT);
  const chargeUtile: TavernPayload = { ...suite, last: { dr: { joueur: mien, adversaire: sien } } };
  // CIBLE EXACTE (NADJ 62 l.7) : le camp qui la touche conclut — un seul lancer tombe à la fois.
  if (v.exact != null && (mien === v.exact || sien === v.exact)) {
    return { suite: 'fin', issue: mien === v.exact ? 'joueur' : 'adversaire', cumuls, chargeUtile, log };
  }
  const manches = p.auxPoints ? v.auxPoints?.manches : v.manches;
  if (manches != null && apres.manche > manches) {
    return { suite: 'fin', issue: volleyIssue(seq.parametres, mien, sien), cumuls, chargeUtile, log };
  }
  return { suite: 'poursuivre', cumuls, chargeUtile, log };
}
