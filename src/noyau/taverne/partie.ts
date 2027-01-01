/** La partie de taverne en cours : ses joueurs, ses mises, ses manches. */
import { type BuiltCascadeStep } from '../stepBrand';
import { choiceStep } from '../rollSeam';
import { libelleDeDifficulte } from '../../engine/difficultes';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { accueilDuGroupe } from '../accueil';
import { type Combatant, type Difficulty, type LigneDeSource } from '../../engine/types';
import { refDeRegle } from '../../engine/reglesChiffrees';
import { nomDe } from '../../engine/nom';
import type { FlowTest } from '../../engine/flowCore';
import type { Get, Set } from '../flowTypes';
import {
  findTavernGameById,
  resolveTavernRound,
  difficulteDuJoueur,
  TAVERN_TEST_DIFFICULTY,
  type CampDeTaverne,
  type TavernGame,
  type TavernGameResult,
  type TavernSpecial,
} from '../../engine/tavernGame';
import { estJete, type TestResult, type CeQueTeste } from '../../engine/tests';
import { avantageDeCampSansFiche } from '../../engine/ops/formules';
import { type TestDesigne } from '../../engine/skills';
import { designeGaranti } from '../ligneDeJet';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { ELAN_NUL, elanApresPerte, elanDe, plafondDElan, regleDElanJoue, testDeCorpsACorpsRate, type Elan, type IssueDOppose } from '../../engine/elan';
import { groupAdvantage } from '../../engine/advantagePool';
import { fromBrass } from '../../engine/money';
import { creditBourse, debitBourse } from '../bourseFlow';
import { coeurDeLaPartie, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Jeu } from '../etat';
import { rollStep } from '../jetMonte';
import { surfaceRow } from '../surfaceDesJets';
import { asTest } from '../bandes';
import type { CascadeStep } from '../pendings/cascade';
import { advantageModLine } from '../../engine/modificateursDAttaque';
import { weaponSkillId } from '../../engine/modeDeCombat';
import { type ModLine } from '../../engine/combat';
import type { BatchParticipant } from '../pendings/cascade';
import { resolveSequenceTie, sequenceDrBonus } from '../sequenceCore';
import { type SequenceCloseCtx, type SequenceState } from '../sequenceContract';
import { acteurOuPnjDeScene } from '../monde/sceneNpc';
import { t } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { PlayerText, SansMarqueNonAffichable } from '../../i18n/playerText';
import { entreeDeJalon, type Designe, type JalonDeFlux } from '../../engine/journal';
import { TAVERN_CHOICE_KIND, TAVERN_ROUND_KIND } from './genres';
import { bonusDe } from '../../engine/characteristics';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { remettreLeDon } from '../effets/butin';
import { stacks } from '../../engine/pionsDEtat';

/** Id de la fiche d'un habitué au profil standard (`pnjAuProfil`) : il n'a aucune entité de scène. */
export const HABITUE = 'habitue';

/** L'ACTEUR d'un id de partie, quel que soit son banc : héros (combat ou groupe) ou PNJ de la scène.
 *  SOURCE UNIQUE — sans elle, un site lirait `party` seul et le PNJ à fiche redeviendrait anonyme. */
export function tavernActor(get: Get<Jeu>, id: string | undefined): Combatant | undefined {
  if (!id) return undefined;
  return acteurOuPnjDeScene(get(), id, accueilDuGroupe(get()));
}

/** Sujet d'un Test → `TavernOption` (Test de la DONNÉE). PURE. */
export function enOption(t: SujetDuJet): TavernOption {
  return {
    test: {
      ...(t.skill ? { skill: t.skill } : {}),
      ...(t.characteristic ? { characteristic: t.characteristic } : {}),
    },
  };
}

/** Sujet du Test d'une séquence de la DONNÉE : sa Compétence, sinon sa Caractéristique. PURE. */
export function testDeSequence(test: Pick<FlowTest, 'skill' | 'characteristic'>): TestDesigne {
  return designeGaranti(test, 'séquence de taverne');
}

/** Déclaration du Test (Compétence ou Caractéristique) d'un jeu — MÊME repli que `tavernGameValue` (Pari si rien
 *  d'indiqué), réutilisée par les mints (`req.test`, qui calculent eux-mêmes la valeur par acteur). */
export function tavernTestSpec(game: TavernGame): TestDesigne {
  if (game.skill) return { skill: structuredClone(game.skill) }; // #2097
  if (game.characteristic) return { characteristic: game.characteristic };
  return { skill: { id: 'pari' } };
}

/** CHARGE UTILE d'une partie jouée par le socle — la table, l'adversaire, la mise. */
export interface TavernPayload {
  gameId: string;
  challengerId: string;
  opponentValue: number;
  opponentName: PlayerText;
  opponentId?: string;
  stakeBrass: number;
  /** Scores de la manche close et, à DR égal, ce que le départage a lu de chaque camp (lus par le dénouement d'une
   *  partie à manche unique). */
  last?: { dr: Record<CampDeTaverne, number>; departage?: { mien: number; sien: number } };
  /** JEU D'ÉQUIPE : les rangées de chaque camp (héros ET figurants), par id de rangée. */
  teams?: Record<CampDeTaverne, string[]>;
  /** JEU D'ÉQUIPE : option de Test retenue par chaque héros pour la manche EN COURS (clé d'option). */
  choices?: Record<string, number>;
  /** JEU D'ÉQUIPE : valeur de Test des COÉQUIPIERS figurants du groupe (`allyProfil`), distincte de
   *  celle du camp d'en face (`opponentValue`). Absente hors jeu d'équipe. */
  allyValue?: number;
  /** L'AVANTAGE des camps dont aucune fiche ne suit la séquence (figurants d'équipe, NADJ 65 l.9 ; habitué ou
   *  PNJ de scène, NADJ 57 l.7) — les héros portent le leur sur leur fiche (ops de manche). */
  advantage?: Record<CampDeTaverne, Elan>;
  /** TORCHON : l'ORDRE de passage des lanceurs (un tour = un lanceur, NADJ 64 l.7), figé à l'ouverture. */
  throwers?: { id: string; label: SansMarqueNonAffichable; camp: CampDeTaverne; value?: number }[];
  /** MISE : les joueurs assis à la table, dans l'ORDRE du tour (Al-zahr NADJ 55 l.7). */
  seats?: TavernSeat[];
  /** MISE : joueurs SORTIS de la manche en cours (éliminés ou ayant abandonné) — ils ne roulent plus. */
  out?: string[];
  /** MISE : le pot en jeu (sous de cuivre). */
  pot?: number;
  /** MISE : ce que CHAQUE joueur a mis dans le pot COURANT (sous) — ce qui lui revient si la partie
   *  s'interrompt avant qu'un vainqueur ne le rafle. Somme = `pot`, par construction, à un jeu de pot ; hors de lui,
   *  posé à la première égalité remisée (`miseEngagee`). */
  mises?: Record<string, number>;
  /** MISE : le nombre CIBLE en cours ; `null`/absent = la manche est à ouvrir (mises + cible). */
  target?: number | null;
  /** MISE : rang de la manche (1-based) et index du joueur DONT C'EST LE TOUR. */
  manche?: number;
  seat?: number;
  /** MISE : mouvement de bourse de chaque HÉROS depuis le début de la partie (sous, signé) — versé
   *  aux bourses au dénouement. */
  net?: Record<string, number>;
  /** MISE : manches remportées par joueur. */
  gains?: Record<string, number>;
  /** VOLÉE : le passage en cours — qui lance, son rang de lancer, sa réserve, sa ligne, la manche. */
  volley?: TavernVolleyState;
  /** CAMPS ASYMÉTRIQUES : l'id du camp que mène le CHALLENGER (Alvatafl NADJ 56 l.7) ; absent = le camp
   *  reste à annoncer. */
  side?: string;
  /** TEST COMBINÉ : marques, échecs de seconde lecture, effacements, rang du tour (Cerevis NADJ 61 l.9). */
  combined?: TavernCombinedState;
  /** Fiche de l'habitué sans entité de scène (`pnjAuProfil`), tenue pendant le Test combiné ; un PNJ de scène garde la
   *  sienne au registre (`garderLesFichesDesPnj`). */
  ficheAdverseDeLaPartie?: Combatant;
  /** Les jets adverses relancés de la manche `manche`, par camp de leur jeteur (`relancerLAdverse`). CRB 021 l.97 */
  relances?: { manche: number; jets: Partial<Record<CampDeTaverne, TestResult>> };
  /** SPÉCIAUX de chaque siège à fiche, par id de fiche, figés à l'ouverture (`specialsApplicables`,
   *  NADJ 60 l.19). Un siège absent n'en a aucun. */
  specials?: Record<string, TavernSpecial[]>;
}

/** Id de la fiche du vis-à-vis : son id de banc, ou celui que `pnjAuProfil` donne à l'habitué. */
export function idAdverse(p: TavernPayload): string {
  return p.opponentId ?? HABITUE;
}

/** La Difficulté d'un Test du jeu POUR CE SIÈGE — ses seuls Spéciaux (NADJ 60 l.19). */
export function difficulteDuSiege(p: TavernPayload, base: Difficulty, siege: string): Difficulty {
  return difficulteDuJoueur(base, p.specials?.[siege] ?? []);
}

/** Clés de camp de l'accumulateur du socle — le challenger et son vis-à-vis. */
export const CAMP_PLAYER = 'joueur' satisfies CampDeTaverne;
export const CAMP_OPPONENT = 'adversaire' satisfies CampDeTaverne;
export const CAMPS_DE_TAVERNE = [CAMP_PLAYER, CAMP_OPPONENT] as const;

/** Une manche de `game` est-elle un Test opposé d'un camp contre l'autre ? NADJ 54 l.11 */
export const seJoueEnOpposition = (game: TavernGame): boolean => !game.roundShape && !game.combined;

// Jeux d'équipe (Middenball) — NADJ 65 l.7-9 ; #1279

/** UNE OPTION de Test d'une manche (celle que l'entrée déclare, ou le repli du jeu). */
type TavernOption = { test: Pick<FlowTest, 'skill' | 'characteristic' | 'difficulty'>; combatTest?: boolean };

/** Le porteur `p` est-il un combattant, plutôt que l'élan d'un camp ? */
const estCombattant = (p: Combatant | Elan): p is Combatant => typeof p === 'object';

/**
 * L'AVANTAGE d'un camp, en ligne NOMMÉE sur la cible (`LDB 14 l.213`, NADJ 57 l.7, NADJ 65 l.9). Deux
 * garde-fous, tous deux DÉCLARÉS :
 *  · l'option dit si son Test est un Test de Combat (`combatTest`) — Bagarre oui, Athlétisme non ;
 *  · la ligne est celle du moteur (`advantageModLine`), jamais un `×10` réécrit ici.
 * Le porteur est un Combatant (héros) OU l'élan d'un camp (figurant, qui n'en a pas).
 */
export function avantageSurLaCible(opt: TavernOption, porteur: Combatant | Elan, cat: Catalogue): ModLine[] {
  if (!opt.combatTest) return [];
  const ligne = advantageModLine(estCombattant(porteur) ? porteur : { advantage: porteur }, cat);
  return ligne ? [ligne] : [];
}

/** Le Momentum d'un camp sans fiche à un Test de Corps à corps : une source d'Avantage que porte la cible, le porteur
 *  à fiche comptant le sien à la porte des jets (`avantageDuTest`). CRB 037 l.13 */
const momentumDuCamp = (opt: TavernOption, porteur: Combatant | Elan, cat: Catalogue): LigneDeSource | null =>
  (!estCombattant(porteur) && estAuCorpsACorps(opt) && regleDElanJoue('momentumAuCorpsACorps', cat) && elanDe({ advantage: porteur }) > 0
    ? { label: t('ecran.jet.elanDuCamp'), famille: 'jet', ref: refDeRegle('avantage'), sens: 'avantage', cause: 'regles/avantage' }
    : null);

/** Les sources de la cible d'un Test de `porteur` (`momentumDuCamp`), à étaler dans la ligne du jet. */
export const sourcesDuCamp = (opt: TavernOption, porteur: Combatant | Elan, cat: Catalogue): { sources?: readonly LigneDeSource[] } => {
  const momentum = momentumDuCamp(opt, porteur, cat);
  return momentum ? { sources: [momentum] } : {};
};

/** RANGÉE d'un FIGURANT : témoin AUTO (aucun siège ne le tient), son jet déjà roulé — patron des
 *  rangées témoins de la bande (`coureurs.rangeeDeCourse`). Aucun Combatant : sa valeur est celle que
 *  la table lui donne, montée par le monteur CANONIQUE en valeur ÉTRANGÈRE (ce n'est pas un Niveau de
 *  Compétence de fiche) — la Difficulté de l'option et l'Avantage DE SON CAMP entrent dans la cible
 *  comme pour un héros (l'Avantage est gagné par l'ÉQUIPE, l.119, pas par ses seuls héros). */
export function figurantRow(get: Get, id: string, label: string, valeur: number, opt: TavernOption, avantage: Elan): BatchParticipant {
  const cat = get().catalogue;
  const surLaCible = avantageSurLaCible(opt, avantage, cat);
  // LDB 12 l.166
  const difficulty = opt.test.difficulty ?? TAVERN_TEST_DIFFICULTY;
  return surfaceRow(get, undefined, {
    id, label, difficulty, result: null, interactive: false,
    teste: testDeSequence(opt.test),
    ...rollStep({ valeur, valeurEtrangere: true, difficulty, ...(surLaCible.length ? { surLaCible } : {}), ...sourcesDuCamp(opt, avantage, cat) }, cat),
  });
}

/** L'option de Test retenue pour un héros : son CHOIX s'il en a fait un, sinon la PREMIÈRE option que
 *  l'entrée déclare — c'est ce que jouent les porteurs qu'aucun siège ne tient, et les figurants. */
export function optionOf(game: TavernGame, choix: number | undefined): TavernOption {
  const options = game.options ?? [];
  return options[choix ?? 0] ?? { ...enOption(tavernTestSpec(game)), ...(game.avantage ? { combatTest: true } : {}) };
}

/** Héros du groupe qui jouent la partie (vivants, dans la rencontre). */
export function equipiers(get: Get): Combatant[] {
  return get().party.filter((h) => !h.dead && !h.outOfRencontre);
}

/** Les DEUX jets d'une manche close, une rangée par camp, un jet relancé (`TavernPayload.relances`) à la place du premier,
 *  sauf où une garde l'a fait manquer : SOURCE UNIQUE de lecture du réducteur. VDM 75 l.211 */
export function jetsDesCamps(get: Get<Jeu>, p: TavernPayload, step: CascadeStep): {
  joueur: TestResult; adversaire: TestResult; acteurDuJoueur?: Combatant; acteurDeLAdversaire?: Combatant;
} | undefined {
  const relances = p.relances?.manche === step.meta?.round ? p.relances?.jets : undefined;
  const mien = step.participants?.find((r) => r.id === p.challengerId);
  const sien = step.participants?.find((r) => r.id === idAdverse(p));
  if (!mien || !sien || !estJete(mien.result) || !estJete(sien.result)) return undefined;
  return {
    joueur: (mien.decidee?.issue !== 'echec' && relances?.joueur) || asTest(mien.result, mien.base), adversaire: (sien.decidee?.issue !== 'echec' && relances?.adversaire) || asTest(sien.result, sien.base),
    acteurDuJoueur: tavernActor(get, p.challengerId),
    acteurDeLAdversaire: p.ficheAdverseDeLaPartie ?? tavernActor(get, p.opponentId),
  };
}

export function tavernSides(ctx: SequenceCloseCtx<TavernPayload>) {
  const step = ctx.mancheClose.participants.find((s) => s.kind === TAVERN_ROUND_KIND);
  return step && jetsDesCamps(ctx.get, ctx.seq.chargeUtile, step);
}

export function issueDeLaManche(game: TavernGame, seq: SequenceState<TavernPayload>, sides: NonNullable<ReturnType<typeof jetsDesCamps>>) {
  const bonusPlayer = sequenceDrBonus(seq.parametres, sides.acteurDuJoueur);
  const bonusOpponent = sequenceDrBonus(seq.parametres, sides.acteurDeLAdversaire, seq.chargeUtile.opponentValue);
  const { winner, dr } = resolveTavernRound(game, sides.joueur, sides.adversaire, { joueur: bonusPlayer, adversaire: bonusOpponent });
  const drNet = Math.abs(dr.joueur - dr.adversaire);
  if (winner !== 'egalite') return { gagnant: winner, dr, drNet, departage: null, seRemise: false };
  const joueur = { roll: sides.joueur.roll, sl: dr.joueur };
  const adversaire = { roll: sides.adversaire.roll, sl: dr.adversaire };
  const tie = resolveSequenceTie(seq.parametres.tieBreak, joueur, adversaire);
  const gagnant: TavernGameResult['winner'] = tie === 'a' ? 'joueur' : tie === 'b' ? 'adversaire' : 'egalite';
  return { gagnant, dr, drNet, departage: { joueur, adversaire }, seRemise: tie === 'remise' };
}

/* ── L'AL-ZAHR : MISE, POT, ABANDON, ÉLIMINATION (`NADJ 55 l.5-7`) ────────────────────────────
 * Un tour = UN joueur qui lance les dés DÉCLARÉS devant le pot ; la plage où tombe le total déclare
 * son effet (famille 5 du socle, `resolveSequencePotTurn`). Ici vivent les joueurs, l'ordre, les
 * manches et l'ARGENT : chaque mouvement est porté par la charge utile, et versé aux bourses au
 * dénouement — le pot n'est jamais un chiffre sans contrepartie.
 *
 * NADJ 55 l.5-7 ; potSolvable.
 *
 * ARGENT DES HABITUÉS : leur mise entre au pot sans sortir d'aucune bourse, et ce qu'ils raflent ne
 * revient à personne. C'est un CHOIX (la salle n'a pas de bourse modélisée) : le groupe peut donc
 * encaisser de l'argent qui n'existait pas avant la partie, et en perdre qui ne va nulle part. La
 * symétrie serait une bourse de PNJ — elle n'existe pas, et l'inventer serait du contenu maison.
 *
 * `NADJ 54 l.11` — le régime RAPIDE (Test opposé de Pari, dont la source nomme l'Al-zahr en
 * exemple) est la règle optionnelle `jeux-de-taverne-rapides` : active, le catalogue ne rend plus de
 * pot (`findTavernGameById`), et la table entière ci-dessous reste au repos.
 * `NADJ 55 l.9` — le « Spécial » (Chance en relance du lancer, Maîtrise des dés) -> #1306.
 */

/** UN JOUEUR assis à la table. `hero` = un Combatant du groupe : sa bourse joue, il peut tenir un
 *  siège. Les autres sont les habitués de la salle, dont la table fixe le nombre. */
export interface TavernSeat {
  id: string;
  label: PlayerText;
  hero: boolean;
}

/** Un duelliste à terre perd la partie. EDO 43 l.156 ; NADJ 57 l.7 */
export function tavernChute(get: Get, { chargeUtile: p, parametres }: SequenceState<TavernPayload>): TavernGameResult['winner'] | undefined {
  if (p.teams || !parametres.rounds) return undefined;
  const { effondrement } = parametres.rounds;
  const tombe = (id: string | undefined): boolean => {
    const c = tavernActor(get, id);
    return !!c && (isOutOfAction(c, get().catalogue) || (!!effondrement && stacks(c, effondrement.etat, get().catalogue) > bonusDe(c, effondrement.charBonus)));
  };
  const mien = tombe(p.challengerId), sien = tombe(p.opponentId);
  return mien && sien ? 'egalite' : mien ? 'adversaire' : sien ? 'joueur' : undefined;
}

/** Le Test de l'option `opt` est-il un Test de Corps à corps. CRB 037 l.17 */
const estAuCorpsACorps = (opt: TavernOption): boolean => opt.test.skill?.id === weaponSkillId('melee');

/** Le camp du porteur `id` de la partie `p`. */
const campDuPorteur = (p: TavernPayload, id: string): CampDeTaverne =>
  ((p.teams ? p.teams.adversaire.includes(id) : id === p.opponentId) ? CAMP_OPPONENT : CAMP_PLAYER);

/** L'issue de la manche `manche` pour le camp `camp`. */
const issueDuCamp = (manche: TavernGameResult['winner'], camp: CampDeTaverne): IssueDOppose =>
  (manche === 'egalite' ? 'egalite' : manche === camp ? 'gagne' : 'perdu');

/** Les porteurs de la manche close `m` de la partie `p` dont le Test de Corps à corps est raté
 *  (`testDeCorpsACorpsRate`), sous l'issue `manche`. CRB 037 l.17 */
export function corpsACorpsRates(m: SequenceCloseCtx<TavernPayload>['mancheClose'], manche: TavernGameResult['winner'], p: TavernPayload): string[] {
  const rate = (id: string | undefined, teste: CeQueTeste | undefined, jet: { success: boolean } | null | undefined): string[] =>
    (id && teste && 'skill' in teste && teste.skill?.id === weaponSkillId('melee')
      && testDeCorpsACorpsRate(!!jet?.success, issueDuCamp(manche, campDuPorteur(p, id))) ? [id] : []);
  return m.participants
    .filter((s) => s.kind === TAVERN_ROUND_KIND)
    .flatMap((s) => (s.participants
      ? s.participants.flatMap((r) => rate(r.id, r.teste, r.result))
      : rate(s.actorId, 'teste' in s ? s.teste : undefined, s.result)));
}

/** L'Avantage des CAMPS SANS FICHE (`TavernPayload.advantage` : habitué, figurants), par les MÊMES règles que le
 *  socle applique aux héros (`rounds.winner`, pertes de manche de `sequenceRoundOps`), sous le même gating ; un camp
 *  joue l'option de ses figurants (`optionOf`). #2333 ; LDB 14 l.217 ; CRB 037 l.17 */
export function campsSansFiche(ctx: SequenceCloseCtx<TavernPayload>, manche: TavernGameResult['winner'], rates: readonly string[]): TavernPayload {
  const { seq } = ctx;
  const p = seq.chargeUtile;
  if (!seq.parametres.avantage) return p;
  const cat = ctx.get().catalogue;
  const game = findTavernGameById(p.gameId, cat);
  const auCorpsACorps = !!game && estAuCorpsACorps(optionOf(game, game.roundShape === 'team' ? undefined : p.choices?.[p.challengerId]));
  const sides = tavernSides(ctx);
  const rate = (camp: CampDeTaverne): boolean => auCorpsACorps && (sides
    ? testDeCorpsACorpsRate(sides[camp].success, issueDuCamp(manche, camp))
    : rates.some((id) => campDuPorteur(p, id) === camp));
  const lire = (camp: CampDeTaverne, fiche: Combatant | undefined): Elan => {
    const avant = p.advantage?.[camp] ?? ELAN_NUL;
    if (manche !== camp && groupAdvantage()) return avant;
    const apres = manche === camp
      ? avantageDeCampSansFiche(avant, seq.parametres.rounds?.winner ?? [], plafondDElan(fiche, cat), fiche, cat)
      : manche === 'egalite' ? elanApresPerte(avant, 1, 'finDeRound', fiche, cat) : elanApresPerte(avant, 'tout', 'opposeDeMeleePerdu', fiche, cat);
    return rate(camp) ? elanApresPerte(apres, 'tout', 'meleeRate', fiche, cat) : apres;
  };
  return { ...p, advantage: { [CAMP_PLAYER]: lire(CAMP_PLAYER, undefined), [CAMP_OPPONENT]: lire(CAMP_OPPONENT, tavernActor(ctx.get, p.opponentId)) } };
}

/* ── LA VOLÉE : un PASSAGE de lancers en nombre fixe (famille 7 du socle) ────────────────────────
 * `NADJ 58 l.9` (trois coups, les quilles ÉCRÊTÉES à ce qu'il en reste), `NADJ 60 l.7` (cinq lancers, la
 * cible CHOISIE avant chacun), `NADJ 62 l.7` (trois fléchettes, un total EXACT), `NADJ 59 l.7` (trois boules, la
 * meilleure compte). Un tour de séquence = UN lancer d'UN lanceur : c'est la seule granularité qui
 * tienne, parce que la Difficulté du lancer suivant dépend de ce que celui-ci a produit (NADJ 58 l.9) et
 * qu'un dépassement coupe le passage en cours de route (NADJ 62 l.7).
 *
 * CE QUI VIT ICI : les deux lanceurs, l'ordre, les passages. CE QUI VIT AU
 * SOCLE : ce que RAPPORTE un lancer (effets DÉCLARÉS, `resolveSequenceThrow`), ce qu'un gain
 * DEVIENT face à une cible exacte (`sequenceThrowGain`), la ligne que désigne la réserve
 * (`sequenceThrowRow`), et la formule de score d'un camp (famille 3, `sequenceScoreOf`).
 *
 * `NADJ 59 l.7` — l'ÉCARTAGE des boules adverses (« vous pouvez réduire le nombre de DR de cette
 * boule de –1 par DR que vous dépensez ») et la variante en points sur trois manches ne sont pas
 * joués : ils demandent une dépense de DR ciblée sur la boule d'autrui, mécanisme qu'aucune famille
 * ne porte encore -> #2688.
 * `NADJ 62 l.9` -> #1306.
 *
 * NADJ 58 l.9.
 */

/** LE PASSAGE EN COURS d'une volée — qui lance, à quel rang, avec quelle réserve et quelle ligne. */
export interface TavernVolleyState {
  /** Rang du lanceur courant dans `throwers`. */
  seat: number;
  /** Rang du lancer dans le passage (1-based). */
  jet: number;
  /** Rang du passage complet (1-based). */
  manche: number;
  /** Réserve restante DU LANCEUR courant (écrêtage) — remise à neuf à chaque passage. */
  reserve?: number;
  /** Ligne VISÉE du lancer en cours (`pick: 'choix'`) ; absente = elle reste à désigner. */
  row?: number;
  /** Gains de chaque lancer du passage, PAR CAMP — la formule de camp les réduit à la clôture. */
  gains: Record<string, number[]>;
}

/* ── LE TEST COMBINÉ À CONSÉQUENCES DISTINCTES (Cerevis, `NADJ 61 l.9`) ────────────────────────
 * « à chaque tour de Cerevis, chaque joueur effectue un Test combiné d'**Initiative** et de **Pari
 * Accessible (+20)**. Le joueur qui a obtenu le moins de DR à son Test de **Pari** perd le tour, et
 * doit marquer une chouette. En cas d'échec du Test d'Initiative, le joueur utilise accidentellement
 * le nom correct d'une des cartes et doit prendre une grosse gorgée. Pour chaque 3 Tests d'Initiative
 * auxquels vous échouez et pour chaque 2 chouettes que vous effacez, faites un Test de **Résistance à
 * l'alcool Intermédiaire (+0)**. »
 *
 * UN SEUL DÉ, DEUX LECTURES (`LDB 12 l.202-208`) : le jet du tour est celui de la première lecture
 * (le Test que la manche joue déjà) ; la seconde se juge sur LE MÊME dé quand il tombe
 * (`jeterLeCombine`) — aucun second tirage n'existe.
 *
 * CE QUE LA FENÊTRE MONTRE : SES DEUX cibles. La rangée porte sa seconde lecture (`second`,
 * `noyau/pendings/`) — annoncée AVANT le dé, tranchée avec lui (`cascade.secondReadOf`, la lecture même
 * de la clôture) et rendue sous la ligne du jet. C'est une zone du
 * contrat d'affichage, pas un montage de taverne : tout jet à deux lectures en hérite.
 *
 * EFFACER UNE CHOUETTE est un GESTE DU JOUEUR : « chaque chouette est effacé lorsque le joueur boit
 * une demi-chope de bière » (l.88) — la source dit le prix, pas le moment. Le moment revient donc au
 * joueur (règle 7), par une fenêtre de choix en ouverture de tour.
 *
 * NADJ 61 l.7-9.
 */

/** LE COMPTE d'un camp dans un jeu à Test combiné : ses échecs de seconde lecture et ses effacements.
 *  Les MARQUES, elles, sont l'ACCUMULATEUR PAR CAMP du socle (`SequenceState.cumuls`). */
export interface TavernCombinedState {
  echecs: Record<CampDeTaverne, number>;
  effacements: Record<CampDeTaverne, number>;
  tour: number;
  /** La question de l'effacement est POSÉE pour ce tour (elle ne se repose pas au même tour). */
  efface?: boolean;
  /** Camps qui doivent encore jouer leur Test avant la suite du tour ou de la partie. */
  echeances?: CampDeTaverne[];
}

/**
 * Dénoue la partie : écrit sa clôture au journal, que la modale montre, puis verse à chaque bourse son mouvement
 * (`verse`, sous de cuivre signés, par héros) et en écrit le fait : un gain crédite ; une perte débite la bourse qui en a
 * les moyens, et ne dit rien sinon. Un jeu de POT verse un mouvement par joueur, sur toute la partie ; les autres, ceux
 * que le vainqueur décide (`tavernNetBrass`). Un héros vainqueur reçoit le lot de la salle (`TavernGamesState.jeu`), une fois. EDO 43 l.153
 */
export function finalizeTavernGame(
  get: Get, set: Set, game: TavernGame, p: TavernPayload, challenger: Combatant, resultat: TavernGameResult,
  fin: { partie: Extract<JalonDeFlux, { flux: 'jeuDeTaverne'; moment: 'cloture' }>['partie']; abandon: boolean; verse: Readonly<Record<string, number>> },
): void {
  const joueur: Designe = { id: challenger.id, nom: nomDe(challenger) };
  const adversaire: Designe = { id: idAdverse(p), nom: p.opponentName };
  const result: Extract<JalonDeFlux, { flux: 'jeuDeTaverne'; moment: 'cloture' }> = {
    flux: 'jeuDeTaverne', moment: 'cloture', jeu: { category: 'tavernGames', id: game.id }, joueur, adversaire, resultat,
    ...(fin.abandon ? { abandon: true } : {}), partie: fin.partie,
  };
  const { lot, ...jeu } = get().tavernGames?.jeu ?? { id: game.id }, gagne = lot && resultat.winner === 'joueur';
  set({ tavernGames: { ...get().tavernGames, ...(gagne ? { jeu } : {}), result } });
  get().ecrireAuJournal(entreeDeJalon(result));
  const source = { libelle: dataLabel(game.label) };
  if (gagne) remettreLeDon(get, set, { type: 'giveTrapping', objet: lot }, challenger.id, source.libelle);
  for (const [heroId, montant] of Object.entries(fin.verse)) {
    const regle = montant > 0 ? creditBourse(get, set, heroId, fromBrass(montant), source)
      : montant < 0 ? debitBourse(get, set, heroId, fromBrass(-montant), { motif: 'jeuDeTaverne', source }) : null;
    if (regle) get().ecrireAuJournal(regle);
  }
}

/** La rangée jouable du héros `h` au Test `test` du jeu `game`, sur sa fiche. */
export const rangeeDuHeros = (h: Combatant, game: TavernGame, test: ReturnType<typeof tavernTestSpec>, difficulty: Difficulty, cat: Catalogue): BatchParticipant => ({
  id: h.id, label: testSkillLabel(test, cat) ?? game.label, teste: test,
  difficulty, result: null, interactive: true,
  ...rollStep({ actor: h, test, difficulty }, cat),
});

/** L'étape où le héros `h` retient une option du jeu `game` pour la manche, sous le libellé `label`. */
export const etapeDOption = (get: Get, seq: SequenceState<TavernPayload>, game: TavernGame, h: Combatant, label: PlayerText): BuiltCascadeStep | undefined =>
  choiceStep({
    id: `${TAVERN_CHOICE_KIND}-${seq.manche}-${h.id}`,
    kind: TAVERN_CHOICE_KIND,
    label,
    icon: 'navigation/des',
    actorId: h.id,
    options: (game.options ?? []).map((o, i) => ({
      key: String(i),
      label: testSkillLabel(testDeSequence(o.test), get().catalogue) ?? dataLabel(game.label),
      detail: libelleDeDifficulte(difficulteDuSiege(seq.chargeUtile, o.test.difficulty, h.id), coeurDeLaPartie(get().catalogue)),
    })),
    defaultChoice: '0',
  });
