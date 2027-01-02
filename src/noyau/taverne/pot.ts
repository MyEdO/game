/** Les jeux à pot : la mise, le pli, la manche, le règlement. */
import { etapeDeGarde } from '../gardesDuTest';
import { gardesDe } from '../gardesDuTest';
import { type Combatant } from '../../engine/types';
import { nomDe } from '../../engine/nom';
import type { Get, Set } from '../flowTypes';
import { findTavernGameById, type TavernGame, type TavernGameResult, specialsApplicables } from '../../engine/tavernGame';
import { deDeLaTableTiree, findTableEntry } from '../../engine/tables';
import { type CeQueTeste, estJete } from '../../engine/tests';
import { toBrass, fromBrass, formatMoney } from '../../engine/money';
import { collectionDuCatalogue, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { bourseOf } from '../../engine/bourse';
import { choiceStep } from '../rollSeam';
import { surfaceDuChoix, surfaceOf } from '../surfaceDesJets';
import { tableStep } from '../etapesATable';
import { displayStep, dieStep } from '../etapesSansTest';
import { asTest } from '../bandes';
import { type BuiltCascadeStep } from '../stepBrand';
import type { CascadeStep, CascadeTableDecl } from '../pendings/cascade';
import { rangeeJetee } from '../jetDeLEtape';
import { pushStep } from '../cascade';
import { tirageDeTable, type TableStepDef, deNuJete } from '../tableDEtape';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { resolveSequencePotTurn, activeSequence, setSequenceChargeUtile, gardesDuTour } from '../sequenceCore';
import {
  SEQUENCE_PURPOSE,
  type SequenceCloseCtx,
  type SequenceParams,
  type SequenceRound,
  type SequenceState,
  type SequenceVerdict,
} from '../sequenceContract';
import { type SequencePotTurn } from '../../engine/sequenceVocab';
import { actorIn, acteursEnJeu } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { dataLabel } from '../../data/schemas/dataLabel';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { capaciteSurLaCompetence } from '../../engine/combatFeatures/dispatch';
import { campDuJet, entreeDeCompte, entreeDeGeste, entreeDeJalon, type EntreeDuJournal } from '../../engine/journal';
import {
  CAMP_OPPONENT,
  CAMP_PLAYER,
  finalizeTavernGame,
  issueDeLaManche,
  jetsDesCamps,
  seJoueEnOpposition,
  tavernActor,
  type TavernPayload,
  type TavernSeat,
} from './partie';
import {
  TAVERN_FOLD_KIND,
  TAVERN_POT_KIND,
  TAVERN_REROLL_KIND,
  TAVERN_TARGET_KIND,
  TAVERN_DIE_KIND,
  TAVERN_KEEP_KIND,
  RELANCE_DU_POT,
  VIS_A_VIS,
} from './genres';
import { niveauDuTalent } from '../../engine/talentsPossedes';
import { chanceInterdite } from '../../engine/skills';
import { chanceDisponible } from '../reserveCommune';

/**
 * LES JOUEURS assis à une table de jeu de MISE (Al-zahr NADJ 55 l.7), dans l'ordre du tour : le challenger,
 * son vis-à-vis (compagnon OU habitué de la salle), puis les habitués qui complètent la table. Le
 * NOMBRE de joueurs est une grandeur de TABLE (la source décrit un cercle sans en fixer l'effectif) :
 * il est fourni par l'appelant, éditable à la modale, jamais figé au code.
 */
export function potSeats(challenger: Combatant, opponentHero: Combatant | undefined, opponentName: PlayerText, joueurs: number, bourse: number | undefined): TavernSeat[] {
  const seats: TavernSeat[] = [{ id: challenger.id, label: nomDe(challenger), hero: true }];
  if (opponentHero) seats.push({ id: opponentHero.id, label: nomDe(opponentHero), hero: true });
  else seats.push({ id: VIS_A_VIS, label: opponentName, hero: false, ...(bourse === undefined ? {} : { bourse }) });
  for (let i = seats.length; i < Math.max(2, joueurs); i++) {
    seats.push({ id: `habitue-${i}`, label: t('tavern.potHabitue', { rang: i }), hero: false });
  }
  return seats;
}

/** Id de la table des plages d'un jeu de MISE — une par entrée qui en déclare : le catalogue est
 *  PARCOURU, aucun jeu n'est nommé au code. */
function potTableId(gameId: string): string {
  return `tavern-pot:${gameId}`;
}

/** Les tables de MISE du catalogue — FAMILLE dérivée de `tavernGames` (#1692) : un jeu ajouté au
 *  Codex a SA table et un jeu retiré n'en a plus, à la première lecture des tables qui suit
 *  l'édition, pour TOUS ses lecteurs — pas seulement pour le site qui ouvre le lancer. */
export const tablesDePot = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  for (const jeu of collectionDuCatalogue('tavernGames', cat)) {
    const regles = jeu.pot;
    if (!regles) continue;
    tables.set(potTableId(jeu.id), {
      label: jeu.label,
      die: deDeLaTableTiree(regles),
      rows: regles.rows.map((r) => ({ min: r.min, max: r.max, id: r.potEffectId, label: r.label })),
      lines: (total) => [findTableEntry([...regles.rows], total).label],
      // La cible est celle du TOUR, lue à la RÉSOLUTION via le contexte du tirage, jamais figée à la déclaration.
      issueDuPot: (total, ctx) => {
        const seq = activeSequence<TavernPayload>(ctx.get);
        if (!seq || seq.chargeUtile.gameId !== jeu.id) return undefined;
        return resolveSequencePotTurn(seq.parametres, potTurnOf(seq.chargeUtile, total, seq.chargeUtile.target ?? regles.targetRange?.min ?? 0)).outcome;
      },
    });
  }
  return tables;
});

/** La DÉCLARATION de tirage d'un tour : sa table, qui porte le dé de la donnée (#1667). */
function potDecl(game: TavernGame): CascadeTableDecl {
  return { tableId: potTableId(game.id) };
}

/** Ce qui RESTE à un joueur : sa bourse, corrigée des mouvements déjà engagés dans la partie (les
 *  bourses ne bougent qu'au dénouement). Un figurant joue la sienne, hors partie. */
function potSolvable(get: Get, net: Record<string, number>, seat: TavernSeat, montant: number): boolean {
  if (!seat.hero) return seat.bourse === undefined || seat.bourse + (net[seat.id] ?? 0) >= montant;
  const hero = actorIn(get(), seat.id);
  return !!hero && toBrass(bourseOf(hero)) + (net[seat.id] ?? 0) >= montant;
}

/** Le joueur remet-il `du` au pot ? `choix` = le pli committé par un siège ; absent, la remise se paie tant que la bourse
 *  suit (politique des joueurs qu'aucun siège ne tient). */
const potRemet = (get: Get, net: Record<string, number>, joueur: TavernSeat, du: number, choix: string | undefined): boolean =>
  potSolvable(get, net, joueur, du) && (choix == null || choix === 'remise');

/** Appende à la fenêtre l'étape « remettre ou abandonner » du joueur qu'un siège tient et dont la bourse suit. */
export function offrirLePli(get: Get, set: Set, manche: number, net: Record<string, number>, joueur: TavernSeat, du: number): void {
  const hero = joueur.hero ? actorIn(get(), joueur.id) : undefined;
  if (!hero || !surfaceDuChoix(get, hero.id) || !potSolvable(get, net, joueur, du)) return;
  const etape = choiceStep({
    id: `${TAVERN_FOLD_KIND}-${manche}-${hero.id}`,
    kind: TAVERN_FOLD_KIND,
    label: t('tavern.potChoix', { who: joueur.label }),
    icon: 'navigation/des',
    actorId: hero.id,
    options: [
      { key: 'remise', label: t('tavern.potChoixRemise', { montant: formatMoney(fromBrass(du)) }) },
      { key: 'abandon', label: t('tavern.potChoixAbandon') },
    ],
    defaultChoice: 'remise',
  });
  if (etape) pushStep(set, etape, SEQUENCE_PURPOSE);
}

/** À l'égalité qui se remise de la manche `step`, offre son pli à chaque joueur (`offrirLePli`). NADJ 68 l.7 */
export function offrirLaRemise(get: Get, set: Set, step: CascadeStep): void {
  const seq = activeSequence<TavernPayload>(get);
  const p = seq?.chargeUtile;
  if (!seq || !p?.seats) return;
  const game = findTavernGameById(p.gameId, get().catalogue);
  const jets = jetsDesCamps(get, p, step);
  if (!game || !jets || !issueDeLaManche(game, seq, jets).seRemise) return;
  for (const s of p.seats) offrirLePli(get, set, seq.manche, { [s.id]: -miseEngagee(p) }, s, p.stakeBrass);
}

/** Le Test que jette `porteurId` à la manche `step`, sur sa rangée. */
const testeDeLaManche = (step: CascadeStep, porteurId: string): CeQueTeste | undefined =>
  step.participants?.find((r) => r.id === porteurId)?.teste;

/** Relance le jet du vis-à-vis de `porteurId` dans la manche `step`, et le dit au nom du Talent qui le permet. Vrai quand ses
 *  gardes, qu'un jet manqué n'avait pas appelées, attendent. CRB 021 l.97 ; VDM 75 l.211 */
export function relancerLAdverse(get: Get, set: Set, step: CascadeStep, porteurId: string): boolean {
  const cat = get().catalogue;
  const p = garanti(activeSequence<TavernPayload>(get), step.id, 'partie en cours').chargeUtile;
  const porteur = garanti(tavernActor(get, porteurId), porteurId, 'porteur de la relance');
  const camp = porteurId === p.challengerId ? CAMP_OPPONENT : CAMP_PLAYER;
  const rangee = garanti(step.participants?.find((r) => r.id !== porteurId), step.id, 'rangée adverse');
  const adversaire = tavernActor(get, rangee.id);
  const result = rangeeJetee(rangee, undefined, cat);
  const jet = asTest(result, rangee.base);
  const talent = garanti(capaciteSurLaCompetence(porteur, 'relanceAdverseSurDouble', testeDeLaManche(step, porteurId)?.skill, cat), porteurId, 'Talent de la relance');
  const manche = garanti(step.meta?.round, step.id, 'manche');
  setSequenceChargeUtile(get, set, { ...p, relances: { manche, jets: { ...(p.relances?.manche === manche ? p.relances.jets : {}), [camp]: jet } } });
  const libelle = t('tavern.relanceAdverse', { talent: refLabel('talents', { id: talent.id }, undefined, cat) });
  get().ecrireAuJournal({ sorte: 'jet', camp: campDuJet(adversaire ? nomDe(adversaire) : p.opponentName, { teste: rangee.teste, difficulte: rangee.difficulty, precision: { libelle } }, jet), reussi: jet.success });
  if (estJete(rangee.result) && rangee.result.success) return false;
  const relancee = { ...rangee, result };
  const { gardes: _passees, ...meta } = step.meta ?? {};
  const gardes = gardesDe(get, { ...step, meta, participants: [relancee] });
  if (!gardes.length) return false;
  pushStep(set, etapeDeGarde(get, { etape: { ...step, participants: step.participants?.map((r) => (r === rangee ? relancee : r)) }, gardes }), SEQUENCE_PURPOSE);
  return true;
}

/** Donne à chaque porteur de `relanceAdverseSurDouble` dont le jet de la manche `step` est un double la relance du jet
 *  adverse, `apres` et ceux d'avant lui servis : un choix pour celui qu'un siège tient, sinon la relance quand il ne
 *  l'emporte pas. Vrai quand un choix, ou la garde d'un jet relancé, attend. CRB 021 l.97 ; VDM 75 l.211 */
export function relancerLesAdverses(get: Get, set: Set, step: CascadeStep, apres?: string): boolean {
  const cat = get().catalogue;
  const seq = activeSequence<TavernPayload>(get);
  const game = seq && findTavernGameById(seq.chargeUtile.gameId, cat);
  if (!seq || !game || !seJoueEnOpposition(game)) return false;
  const camps = [seq.chargeUtile.challengerId, seq.chargeUtile.opponentId];
  for (const id of camps.slice(apres === undefined ? 0 : camps.indexOf(apres) + 1)) {
    const porteur = tavernActor(get, id);
    if (!porteur || !capaciteSurLaCompetence(porteur, 'relanceAdverseSurDouble', testeDeLaManche(step, porteur.id)?.skill, cat)) continue;
    const { chargeUtile } = garanti(activeSequence<TavernPayload>(get), step.id, 'partie en cours');
    const jets = jetsDesCamps(get, chargeUtile, step);
    const camp = porteur.id === chargeUtile.challengerId ? CAMP_PLAYER : CAMP_OPPONENT;
    if (!jets?.[camp].isDouble || step.participants?.some((r) => r.id !== porteur.id && r.decidee?.issue === 'echec')) continue;
    const gagne = issueDeLaManche(game, seq, jets).gagnant === camp;
    const etape = surfaceDuChoix(get, porteur.id) ? choiceStep({
      id: `${TAVERN_REROLL_KIND}-${step.id}-${porteur.id}`,
      kind: TAVERN_REROLL_KIND,
      label: t('tavern.relanceChoix', { who: nomDe(porteur) }),
      icon: 'navigation/des',
      actorId: porteur.id,
      options: [{ key: 'relancer', label: t('tavern.relanceOui') }, { key: 'garder', label: t('tavern.relanceNon') }],
      defaultChoice: gagne ? 'garder' : 'relancer',
      meta: { etape: step.id },
    }) : undefined;
    if (etape) {
      pushStep(set, etape, SEQUENCE_PURPOSE);
      return true;
    }
    if (!gagne && relancerLAdverse(get, set, step, porteur.id)) return true;
  }
  return false;
}

/** Mouvement d'argent d'un joueur (signé, sous). */
const potMouvement = (net: Record<string, number>, seat: TavernSeat, delta: number): Record<string, number> => ({ ...net, [seat.id]: (net[seat.id] ?? 0) + delta });

/** Le prochain joueur ENCORE EN JEU, dans l'ordre du tour (« dans le sens des aiguilles d'une
 *  montre », l.17) — un joueur sorti ne relance jamais. */
export function potProchain(seats: readonly TavernSeat[], depuis: number, out: readonly string[]): number {
  for (let i = 1; i <= seats.length; i++) {
    const k = (depuis + i) % seats.length;
    if (!out.includes(seats[k].id)) return k;
  }
  return depuis;
}

/** Ce que chaque camp d'une partie sans pot a engagé (sous) : sa mise, et celles des égalités remisées. */
export const miseEngagee = (p: TavernPayload): number => p.mises?.[p.challengerId] ?? p.stakeBrass;

/** L'ENJEU d'une étape de la partie : la mise unitaire d'un jeu de pot, ou ce que chaque camp a engagé. */
export function enjeuDeLaPartie(game: TavernGame, p: TavernPayload, cat: Catalogue) {
  const mise = game.pot ? p.stakeBrass : miseEngagee(p);
  return combatStakeRef('taverne-partie', {
    values: { jeu: game.label, adversaire: p.opponentName, mise: mise > 0 ? formatMoney(fromBrass(mise)) : t('tavern.sansMise') },
  }, cat);
}

/** La cible qu'annonce un joueur qu'aucun siège ne tient : le total le plus probable des dés du jeu, ramené dans la plage
 *  déclarée ; sans plage, aucun nombre n'est annoncé. NADJ 55 l.7 */
function potCibleDeLaSalle({ die: { n, sides }, targetRange }: NonNullable<TavernGame['pot']>): number {
  return targetRange ? Math.min(targetRange.max, Math.max(targetRange.min, Math.floor((n * (sides + 1)) / 2))) : 0;
}

/** Le TOTAL des dés d'un tour, quel que soit son montage : table posée par le joueur, ou lancer
 *  résolu côté monde et rapporté par l'étape d'affichage. */
export function potTotalOf(step: BuiltCascadeStep | CascadeStep): number | null {
  const pose = step.table?.result?.roll;
  if (pose != null) return pose;
  return step.meta?.potRoll ?? null;
}

/** Les dés que lance `joueur` à son tour : ceux du jeu, et ceux que ses Spéciaux ajoutent par niveau de leur Talent. NADJ 55 l.9 */
function desDuTour(get: Get, game: TavernGame, joueur: TavernSeat): number {
  const cat = get().catalogue;
  const acteur = tavernActor(get, joueur.id);
  return specialsApplicables(game, acteur, cat).reduce((n, s) => n + (s.effet === 'des' ? s.parNiveau * niveauDuTalent(acteur!, s.hasTalent, cat) : 0), game.pot!.die.n);
}

/** Le total que joue le joueur qu'aucun siège ne tient : celui qui remporte la manche, sinon le plus grand. */
function meilleurTotal(params: SequenceParams, p: TavernPayload, cible: number, totaux: readonly number[]): number {
  return totaux.find((n) => resolveSequencePotTurn(params, potTurnOf(p, n, cible)).outcome.wins) ?? Math.max(...totaux);
}

/** Les étapes du lancer que `hero` pose à son tour : la table du jeu, ou un dé après l'autre quand un Spécial en ajoute ;
 *  `relance`, le lancer qu'un Point de Chance reprend. NADJ 55 l.7-9 */
export function etapesDuLancer(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame, joueur: TavernSeat, cible: number, relance: boolean): BuiltCascadeStep[] {
  const p = seq.chargeUtile;
  const n = desDuTour(get, game, joueur);
  const { die } = game.pot!;
  const suffixe = relance ? '-relance' : '';
  const commun = {
    icon: 'navigation/des', actorId: joueur.id, stake: enjeuDeLaPartie(game, p, get().catalogue),
    meta: { gameId: game.id, seat: p.seat ?? 0, cible, ...(relance ? { relanceDuPot: true } : {}) },
  } as const;
  if (n === die.n) {
    const etape = tableStep({ ...commun, id: `${TAVERN_POT_KIND}-${seq.manche}${suffixe}`, kind: TAVERN_POT_KIND, label: t('tavern.potTour', { who: joueur.label, cible }), table: potDecl(game) });
    return etape ? [etape] : [];
  }
  return Array.from({ length: n }, (_, i) => dieStep({
    ...commun, id: `${TAVERN_DIE_KIND}-${seq.manche}${suffixe}-${i + 1}`, kind: TAVERN_DIE_KIND,
    label: t('tavern.potDe', { who: joueur.label, n: i + 1, total: n, cible }), spec: { n: 1, sides: die.sides },
  })).filter((e) => e !== undefined);
}

export const lanceurDeLEtape = (get: Get, step: CascadeStep): Combatant => garanti(actorIn(get(), garanti(step.actorId, step.id, 'lanceur')), step.id, 'fiche du lanceur');

/** Offre à `hero` ce qu'il garde de son lancer `step`, et sa relance contre un Point de Chance ; faux quand il n'a rien à
 *  choisir : la table du jeu, sans relance ou manche remportée. NADJ 55 l.9 */
export function offrirLaGarde(get: Get, set: Set, seq: SequenceState<TavernPayload>, game: TavernGame, step: CascadeStep, gardes: readonly { des?: number[]; total: number }[]): boolean {
  const s = get();
  const p = seq.chargeUtile;
  const hero = step.actorId ? actorIn(s, step.actorId) : undefined;
  if (!hero || (step.table && !surfaceDuChoix(get, hero.id))) return false;
  const cible = Number(step.meta?.cible ?? 0);
  const garde = meilleurTotal(seq.parametres, p, cible, gardes.map((g) => g.total));
  const relance = game.pot?.relanceParChance && !step.meta?.relanceDuPot && !resolveSequencePotTurn(seq.parametres, potTurnOf(p, garde, cible)).outcome.wins
    && !chanceInterdite(hero, undefined, s.catalogue) && chanceDisponible(hero, acteursEnJeu(s)) > 0;
  if (step.table && !relance) return false;
  const etape = choiceStep({
    id: `${TAVERN_KEEP_KIND}-${step.id}`, kind: TAVERN_KEEP_KIND, icon: 'navigation/des', actorId: hero.id,
    label: t('tavern.potGarde', { who: nomDe(hero), cible }),
    options: [
      ...gardes.map(({ des, total }) => ({ key: String(total), label: des ? t('tavern.potGardeDes', { des: des.join(' + '), total }) : t('tavern.potGardeTotal', { total }) })),
      ...(relance ? [{ key: RELANCE_DU_POT, label: t('tavern.potRelance') }] : []),
    ],
    defaultChoice: String(garde),
    meta: step.meta,
  });
  if (etape) pushStep(set, etape, SEQUENCE_PURPOSE);
  return !!etape;
}

/** Dit le total que joue le lanceur du tour, et lui offre son pli quand sa plage le demande (`offrirLePli`). Le lancer
 *  dit ce qu'il produit, pas seulement la plage où il tombe ; il tait la rafle et la reprise, que dit la clôture
 *  (`potJoueTour`). NADJ 55 l.7 */
export function direLeTotal(get: Get, set: Set, seq: SequenceState<TavernPayload>, step: CascadeStep, total: number): EntreeDuJournal[] {
  const p = seq.chargeUtile;
  const siege = step.meta?.seat ?? p.seat ?? 0;
  const lanceur = garanti(p.seats?.[siege], siege, 'siège du pot');
  const { row, outcome } = resolveSequencePotTurn(seq.parametres, potTurnOf(p, total, Number(step.meta?.cible ?? p.target ?? 0)));
  if (outcome.choose) offrirLePli(get, set, seq.manche, p.net ?? {}, lanceur, outcome.owes ?? p.stakeBrass);
  const { wins, takes, ...issue } = outcome;
  const compte = { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: { id: lanceur.id, nom: lanceur.label }, total } as const;
  return [entreeDeCompte(wins || takes ? compte : { ...compte, issue, plage: dataLabel(garanti(row, total, 'plage du pot').label) })];
}

/** Le tour tel que le voit un effet de pot (famille 5) : total, cible, mise, pot — le paramètre
 *  `mises` de la plage est versé par le socle, qui seul sait quelle plage a été trouvée. */
export function potTurnOf(p: TavernPayload, total: number, cible: number): Omit<SequencePotTurn, 'mises'> {
  return { roll: total, target: cible, ante: p.stakeBrass, pot: p.pot ?? 0 };
}

/** ISSUE de la partie du point de vue du challenger : ce que sa bourse a gagné ou perdu. */
function potIssue(p: TavernPayload): TavernGameResult['winner'] {
  const mien = p.net?.[p.challengerId] ?? 0;
  return mien > 0 ? 'joueur' : mien < 0 ? 'adversaire' : 'egalite';
}

/** MANCHE d'arrêt : « Une partie complète dure généralement autant de manches qu'il y a de joueurs »
 *  (NADJ 55 l.7) — le nombre par joueur est DÉCLARÉ par l'entrée. */
function potManches(game: TavernGame, p: TavernPayload): number {
  return (p.seats?.length ?? 0) * (game.pot?.manchesPerPlayer ?? 1);
}

/** Manche IMPOSSIBLE à ouvrir (moins de deux joueurs peuvent miser) : la partie s'arrête sur une
 *  étape d'affichage, et la clôture la dénoue. */
function potFin(p: TavernPayload): SequenceRound<TavernPayload> {
  return {
    title: t('tavern.potTable'),
    icon: 'navigation/des',
    steps: [displayStep({
      id: `${TAVERN_POT_KIND}-fin-${p.manche ?? 1}`,
      kind: TAVERN_POT_KIND,
      label: t('tavern.potPlusDeJoueurs'),
      icon: 'navigation/des',
      worldOwner: true,
    })],
    immediate: true,
  };
}

/**
 * OUVERTURE D'UNE MANCHE (NADJ 55 l.7) : le QUORUM (qui peut miser), puis la fenêtre d'entre-deux-
 * manches où le premier joueur ENCORE EN JEU annonce la cible — choix s'il tient un siège, annonce
 * sinon. Rien n'est prélevé ici : la mise et la cible passent à la CLÔTURE de cette manche
 * (`potClose`) : une manche quittée à sa fenêtre ne coûte rien.
 */
function potOuvreManche(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const p = seq.chargeUtile;
  const regles = game.pot!;
  const seats = p.seats ?? [];
  const manche = p.manche ?? 1;
  const ante = p.stakeBrass;
  const out = seats.filter((s) => !potSolvable(get, p.net ?? {}, s, ante)).map((s) => s.id);
  const enJeu = seats.filter((s) => !out.includes(s.id));
  get().ecrireAuJournal(seats.filter((s) => out.includes(s.id)).map((s) => entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'sansMise', joueur: { id: s.id, nom: s.label } })));
  if (enJeu.length < 2) {
    get().ecrireAuJournal(entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'plusDeMiseur' }));
    return potFin({ ...p, out, pot: 0, mises: {} });
  }
  // Le premier joueur d'une manche est celui du rang (chacun ouvre la sienne, NADJ 55 l.7) ; s'il n'est pas
  // en jeu, le suivant dans l'ordre du tour ouvre à sa place.
  const depart = (manche - 1) % seats.length;
  const premier = out.includes(seats[depart].id) ? potProchain(seats, depart, out) : depart;
  const joueur = seats[premier];
  const base: TavernPayload = { ...p, out, pot: 0, mises: {}, manche, seat: premier };
  const hero = joueur.hero ? actorIn(get(), joueur.id) : undefined;
  const title = t('tavern.potMancheTitre', { jeu: game.label, n: manche });
  // La CIBLE n'existe que si la séquence en déclare la plage : sans elle, aucun nombre n'est annoncé.
  const plage = regles.targetRange;
  if (plage && hero && surfaceDuChoix(get, hero.id)) {
    const cibles: number[] = [];
    for (let n = plage.min; n <= plage.max; n++) cibles.push(n);
    const etape = choiceStep({
      id: `${TAVERN_TARGET_KIND}-${seq.manche}`,
      kind: TAVERN_TARGET_KIND,
      label: t('tavern.potCibleChoix', { who: joueur.label }),
      icon: 'navigation/des',
      actorId: hero.id,
      options: cibles.map((n) => ({ key: String(n), label: dataLabel(String(n)) })),
      defaultChoice: String(plage.min),
    });
    if (etape) return { title, icon: 'navigation/des', steps: [etape], chargeUtile: base };
  }
  const etape = displayStep({
    id: `${TAVERN_TARGET_KIND}-${seq.manche}`,
    kind: TAVERN_TARGET_KIND,
    label: t('tavern.potOuverture', { n: manche, mise: formatMoney(fromBrass(ante)), who: joueur.label }),
    icon: 'navigation/des',
    actorId: p.challengerId,
  });
  return { title, icon: 'navigation/des', steps: [etape], chargeUtile: base };
}

/**
 * UN TOUR : « À votre tour, lancez 2d10 et totalisez le résultat affiché sur les deux dés » (NADJ 55 l.7).
 * Le joueur tenu par un siège POSE son tirage (étape à table, dés déclarés) ; tout autre joueur voit
 * ses dés roulés côté monde et rapportés par une étape d'affichage, sans fenêtre.
 */
function potTour(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const p = seq.chargeUtile;
  const joueur = p.seats?.[p.seat ?? 0];
  if (!joueur) return undefined;
  const cible = p.target ?? game.pot!.targetRange?.min ?? 0;
  const title = t('tavern.potTour', { who: joueur.label, cible });
  const hero = joueur.hero ? actorIn(get(), joueur.id) : undefined;
  if (hero && surfaceOf(get, hero.id)) {
    const steps = etapesDuLancer(get, seq, game, joueur, cible, false);
    if (steps.length) return { title, icon: 'navigation/des', steps };
  }
  const n = desDuTour(get, game, joueur);
  const { die } = game.pot!;
  const potRoll = n === die.n ? tirageDeTable(potDecl(game), get).roll
    : meilleurTotal(seq.parametres, p, cible, gardesDuTour(Array.from({ length: n }, () => deNuJete({ spec: { n: 1, sides: die.sides } }).total), die.n).map((g) => g.total));
  const etape = displayStep({
    id: `${TAVERN_POT_KIND}-${seq.manche}`,
    kind: TAVERN_POT_KIND,
    label: title,
    icon: 'navigation/des',
    ...(hero ? { actorId: hero.id } : { worldOwner: true as const }),
    meta: { gameId: game.id, seat: p.seat ?? 0, cible, potRoll },
  });
  return { title, icon: 'navigation/des', steps: [etape], immediate: true };
}

/** FABRIQUE DE MANCHE d'un jeu de MISE : ouverture de manche (mises + nombre cible) tant qu'aucune
 *  cible n'est posée, tour du joueur courant ensuite. */
export function potRound(get: Get, seq: SequenceState<TavernPayload>): SequenceRound<TavernPayload> | undefined {
  const game = findTavernGameById(seq.chargeUtile.gameId, get().catalogue);
  if (!game?.pot || !seq.chargeUtile.seats?.length) return undefined;
  return seq.chargeUtile.target == null ? potOuvreManche(get, seq, game) : potTour(get, seq, game);
}

/** La MANCHE en vol : pot, mouvements engagés, mises du pot courant, joueurs sortis, cible, et son
 *  gagnant une fois tranchée. */
interface MancheEnVol {
  pot: number;
  net: Record<string, number>;
  mises: Record<string, number>;
  out: string[];
  cible: number;
  gagnant?: TavernSeat;
}

/** La manche en vol telle que la charge utile la porte. */
function potMancheEnVol(p: TavernPayload, cibleParDefaut: number): MancheEnVol {
  return {
    pot: p.pot ?? 0, net: { ...(p.net ?? {}) }, mises: { ...(p.mises ?? {}) }, out: [...(p.out ?? [])],
    cible: p.target ?? cibleParDefaut,
  };
}

/** FIN DE MANCHE (`NADJ 55 l.7`) : le gagnant, ou le seul joueur encore en jeu, empoche le pot ; un pot
 *  vide sans gagnant clôt la manche. */
function potFinDeManche(seats: readonly TavernSeat[], m: MancheEnVol, log: EntreeDuJournal[]): MancheEnVol {
  const enJeu = seats.filter((s) => !m.out.includes(s.id));
  const gagnant = m.gagnant ?? (enJeu.length === 1 ? enJeu[0] : undefined);
  if (gagnant && m.pot > 0) {
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'rafle', joueur: { id: gagnant.id, nom: gagnant.label }, montant: m.pot }));
    return { ...m, gagnant, net: potMouvement(m.net, gagnant, m.pot), pot: 0 };
  }
  if (!gagnant && m.pot <= 0) log.push(entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'potVide' }));
  return { ...m, gagnant };
}

/** UN TOUR joué (`NADJ 55 l.7`) : l'effet de pot DÉCLARÉ par la plage du total, puis la fin de manche.
 *  `choix` = le pli committé par un siège (`potRemet`). */
function potJoueTour(
  get: Get, params: SequenceParams, p: TavernPayload, seats: readonly TavernSeat[], m: MancheEnVol,
  joueur: TavernSeat, total: number, choix: string | undefined, log: EntreeDuJournal[],
): MancheEnVol {
  let { pot, net, cible } = m;
  const mises = { ...m.mises };
  const out = [...m.out];
  const { outcome } = resolveSequencePotTurn(params, potTurnOf({ ...p, pot }, total, cible));
  const gagnant: TavernSeat | undefined = outcome.wins ? joueur : undefined;
  if (outcome.takes) {
    pot -= outcome.takes;
    mises[joueur.id] = (mises[joueur.id] ?? 0) - outcome.takes;
    net = potMouvement(net, joueur, outcome.takes);
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'reprise', joueur: { id: joueur.id, nom: joueur.label }, montant: outcome.takes }));
  }
  if (outcome.target != null) cible = outcome.target;
  if (outcome.out) out.push(joueur.id);
  if (outcome.choose) {
    // Ce que coûte le maintien dans la manche est PARAMÉTRÉ par la plage (`owes`), jamais supposé.
    const du = outcome.owes ?? p.stakeBrass;
    if (potRemet(get, net, joueur, du, choix)) {
      pot += du;
      mises[joueur.id] = (mises[joueur.id] ?? 0) + du;
      net = potMouvement(net, joueur, -du);
      log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'remise', joueur: { id: joueur.id, nom: joueur.label }, montant: du }));
    } else {
      out.push(joueur.id);
      log.push(entreeDeGeste({ id: joueur.id, nom: joueur.label }, { verbe: 'abandonnerLaManche' }));
    }
  }
  return potFinDeManche(seats, { pot, net, mises, out, cible, ...(gagnant ? { gagnant } : {}) }, log);
}

/**
 * RÉDUCTEUR DE CLÔTURE d'un jeu de MISE : lit le tour clos, applique l'effet de
 * pot DÉCLARÉ par sa plage, puis tient la manche — « La manche continue jusqu'à ce que le pot soit
 * vide, ou jusqu'à ce qu'il n'y ait plus qu'un seul joueur en jeu, qui empoche alors toutes les
 * mises restant dans le pot. » (`NADJ 55 l.7`). La partie s'achève au nombre de manches déclaré.
 */
export function potClose(ctx: SequenceCloseCtx<TavernPayload>): SequenceVerdict<TavernPayload> {
  const { get, seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const game = findTavernGameById(p.gameId, get().catalogue);
  const regles = game?.pot;
  const seats = p.seats;
  if (!game || !regles || !seats?.length) return { suite: 'fin', issue: 'egalite' };

  // MISE puis CIBLE (NADJ 55 l.7) : chaque joueur encore en jeu mise, et `mises` compte ce que
  // chacun a mis au pot courant.
  const cibleStep = mancheClose.participants.find((s) => s.kind === TAVERN_TARGET_KIND);
  if (cibleStep) {
    const ante = p.stakeBrass;
    const mises: Record<string, number> = {};
    let net = { ...(p.net ?? {}) };
    let pot = 0;
    for (const s of seats.filter((x) => !(p.out ?? []).includes(x.id))) {
      pot += ante;
      mises[s.id] = ante;
      net = potMouvement(net, s, -ante);
    }
    const cible = cibleStep.chosen != null ? Number(cibleStep.chosen) : potCibleDeLaSalle(regles);
    const joueur = garanti(seats[p.seat ?? 0], p.seat ?? 0, 'siège du pot');
    return {
      suite: 'poursuivre',
      chargeUtile: { ...p, net, pot, mises, target: cible },
      log: [
        entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'mise', manche: p.manche ?? 1, mise: ante, pot }),
        entreeDeGeste({ id: joueur.id, nom: joueur.label }, { verbe: 'annoncerLeNombre', nombre: cible }),
      ],
    };
  }

  const derniere = (kind: string): CascadeStep | undefined => mancheClose.participants.filter((s) => s.kind === kind).pop();
  const garde = derniere(TAVERN_KEEP_KIND);
  const tour = derniere(TAVERN_POT_KIND);
  const total = garde?.chosen && garde.chosen !== RELANCE_DU_POT ? Number(garde.chosen) : tour ? potTotalOf(tour) : null;
  const joueur = seats[p.seat ?? 0];
  if (total == null || !joueur) return { suite: 'fin', issue: potIssue(p) };

  const log: EntreeDuJournal[] = [];
  const choix = mancheClose.participants.find((s) => s.kind === TAVERN_FOLD_KIND)?.chosen;
  const { pot, net, mises, out, cible, gagnant } = potJoueTour(get, seq.parametres, p, seats, potMancheEnVol(p, regles.targetRange?.min ?? 0), joueur, total, choix, log);
  const gains = gagnant
    ? { ...(p.gains ?? {}), [gagnant.id]: (p.gains?.[gagnant.id] ?? 0) + 1 }
    : (p.gains ?? {});
  if (!gagnant && pot > 0) {
    const suivant = potProchain(seats, p.seat ?? 0, out);
    return { suite: 'poursuivre', chargeUtile: { ...p, pot, net, mises, out, target: cible, seat: suivant }, log };
  }
  const manche = (p.manche ?? 1) + 1;
  const suite: TavernPayload = { ...p, pot: 0, net, mises: {}, out: [], gains, target: null, manche, seat: 0 };
  if (manche > potManches(game, p)) return { suite: 'fin', issue: potIssue(suite), chargeUtile: suite, log };
  return { suite: 'poursuivre', chargeUtile: suite, log };
}

/** Ce qui termine une partie de MISE : son issue jouée, l'abandon du challenger (entre deux manches,
 *  pot vide), ou l'interruption anti-boucle du socle (`SEQUENCE_BORNE`). */
type FinDePot = 'issue' | 'abandon' | 'interruption';

/** INTERRUPTION : la manche en vol est ANNULÉE — chaque joueur, sorti ou non, reprend ce que `mises`
 *  compte pour lui (signé : une reprise dans le pot s'y déduit), et la somme rendue est le pot. */
function potRendLesMises(get: Get, p: TavernPayload): Record<string, number> {
  let rendu = { ...(p.net ?? {}) };
  for (const seat of p.seats ?? []) rendu = potMouvement(rendu, seat, p.mises?.[seat.id] ?? 0);
  if ((p.pot ?? 0) > 0) get().ecrireAuJournal(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'rendu', montant: p.pot ?? 0 }));
  return rendu;
}

/**
 * DÉNOUEMENT d'un jeu de MISE : les mouvements de la partie passent aux bourses — un gain crédite,
 * une perte débite, et rien ne bouge pour qui n'a ni gagné ni perdu. Le pot EN VOL n'existe qu'à
 * l'INTERRUPTION (`potRendLesMises`) ; le solde du challenger décide alors de l'issue affichée : une
 * bourse qui a bougé ne se raconte jamais « Égalité ».
 */
export function potSettle(
  get: Get, set: Set, game: TavernGame, challenger: Combatant, p: TavernPayload,
  outcome: string, fin: FinDePot,
): void {
  const rendu = fin === 'interruption' ? potRendLesMises(get, p) : { ...(p.net ?? {}) };
  const solde = { ...p, net: rendu };
  const winner: TavernGameResult['winner'] = outcome === 'joueur' || outcome === 'adversaire'
    ? outcome
    : potIssue(solde);
  const abandon = fin === 'abandon';
  const manches = Math.max(abandon ? 0 : 1, (p.manche ?? 1) - 1);
  finalizeTavernGame(get, set, game, p, challenger, { winner, dr: { joueur: p.gains?.[p.challengerId] ?? 0, adversaire: 0 }, rounds: manches },
    {
      partie: { forme: 'pot', mise: p.stakeBrass, soldes: (p.seats ?? []).map((s) => ({ joueur: { id: s.id, nom: s.label }, montant: rendu[s.id] ?? 0 })) },
      abandon, verse: Object.fromEntries((p.seats ?? []).flatMap((s) => ((s.hero || s.bourse !== undefined) && rendu[s.id] ? [[s.id, rendu[s.id]]] : []))),
    });
}

/** L'ÉGALITÉ QUI SE REMISE : chaque joueur remet sa mise ou abandonne (`potRemet`), puis la manche se rejoue. Un abandon
 *  donne la partie à l'autre ; deux, et chacun garde sa mise. NADJ 68 l.7 */
export function egaliteRemisee(ctx: SequenceCloseCtx<TavernPayload>, p: TavernPayload): SequenceVerdict<TavernPayload> {
  const seats = p.seats ?? [];
  const sortis = seats.filter((s) => !potRemet(ctx.get, { [s.id]: -miseEngagee(p) }, s, p.stakeBrass,
    ctx.mancheClose.participants.find((e) => e.kind === TAVERN_FOLD_KIND && e.actorId === s.id)?.chosen));
  if (sortis.length) {
    const issue: TavernGameResult['winner'] = sortis.length > 1 ? 'egalite' : sortis[0].id === p.challengerId ? 'adversaire' : 'joueur';
    return { suite: 'fin', issue, chargeUtile: p, log: sortis.map((s) => entreeDeGeste({ id: s.id, nom: s.label }, { verbe: 'abandonnerLaManche' })) };
  }
  const engagee = miseEngagee(p) + p.stakeBrass;
  return {
    suite: 'poursuivre',
    chargeUtile: { ...p, mises: Object.fromEntries(seats.map((s) => [s.id, engagee])) },
    log: seats.map((s) => entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'remise', joueur: { id: s.id, nom: s.label }, montant: p.stakeBrass })),
  };
}
