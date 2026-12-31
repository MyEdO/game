/** NADJ 54 l.9-11 */
import { resolveOpposed } from './testOppose';
import { easeDifficulty, bumpSL, TestResult } from './tests';
import { Difficulty, type Combatant } from './types';
import { hasTalent } from './canauxDeMagie';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { pluriel, t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';

/** Un jeu de taverne du catalogue. */
export type TavernGame = EntreeDuDataset<'tavernGames'>;
/** NADJ 60 l.19 */
export type TavernSpecial = NonNullable<TavernGame['specials']>[number];

/** NADJ 54 l.9-11 */
export const TAVERN_FAST_RULE = 'jeux-de-taverne-rapides';

/** La règle optionnelle des jeux de taverne rapides est-elle active ? */
export function tavernFastRegime(cat: Catalogue = catalogueDuProcessus()): boolean {
  return regle(TAVERN_FAST_RULE, cat) === true;
}

/** NADJ 54 l.11 */
export function fastTavernGame(g: TavernGame): TavernGame {
  const test: Pick<TavernGame, 'skill' | 'characteristic'> = g.fastSkill ?? { skill: g.skill ?? { id: 'pari' } };
  return {
    id: g.id,
    type: g.type,
    label: g.label,
    desc: g.desc,
    ...(test.skill ? { skill: test.skill } : {}),
    ...(test.characteristic ? { characteristic: test.characteristic } : {}),
    mode: 'oppose',
    source: g.source,
  };
}

/** Le jeu de taverne `id` du catalogue `cat`, dans sa forme rapide quand la règle est active. */
export function findTavernGameById(id: string, cat: Catalogue = catalogueDuProcessus()): TavernGame | undefined {
  const g = entreeDe('tavernGames', id, cat);
  return g && tavernFastRegime(cat) ? fastTavernGame(g) : g;
}

/** L'unité de score d'un jeu accordée à un compte `n` (`scoreUnit`/`scoreUnitSingular`) ; des DR sans unité déclarée.
 *  NADJ 54 l.11 */
export function uniteDeScore(game: Pick<TavernGame, 'scoreUnit' | 'scoreUnitSingular'>, n: number): PlayerText {
  if (!game.scoreUnit) return t('jet.uniteDR');
  return dataLabel(pluriel(n) ? game.scoreUnit : (game.scoreUnitSingular ?? game.scoreUnit));
}

/** Le camp d'une partie de taverne : le challenger et son vis-à-vis. */
export type CampDeTaverne = 'joueur' | 'adversaire';
/** L'issue d'une partie ou d'une manche de taverne. */
export type VainqueurDeTaverne = CampDeTaverne | 'egalite';

/** L'issue d'une partie de jeu de taverne. */
export interface TavernGameResult {
  winner: VainqueurDeTaverne;
  /** Score de chaque camp (DR de la manche, ou DR cumulés en mode étendu). */
  dr: Record<CampDeTaverne, number>;
  /** Nombre de manches jouées (1 en mode opposé). */
  rounds: number;
}

/** Difficulté du Test de jeu de taverne (variante rapide, NADJ 54 l.9-11 / Bras de fer NADJ 57 l.7) — Intermédiaire (+0). */
export const TAVERN_TEST_DIFFICULTY: Difficulty = 'intermediaire';

/** DR d'une manche, plafonné par `drCap` sur une réussite (Boules : « Le DR maximal est de 6 DR »). */
export function roundSL(t: TestResult, cap?: number): number {
  return cap != null && t.success ? Math.min(t.sl, cap) : t.sl;
}

/** Issue d'UNE manche entre deux `TestResult` DÉJÀ roulés — PUR (aucun rng, aucune décision de
 *  surfaçage) : compare via `resolveOpposed`, plafonne par `game.drCap` (Boules). */
export interface TavernRoundOutcome {
  winner: VainqueurDeTaverne;
  dr: Record<CampDeTaverne, number>;
}

/**
 * NADJ 57 l.7, NADJ 59 l.7
 *
 * Décide UNE manche depuis deux `TestResult` DÉJÀ roulés par l'appelant (#370) : elle ne roule RIEN —
 * rouler ET décider ici contournerait le seam de jet côté joueur. Elle ne fait QUE décider, comme
 * `resolveOpposed`. Sert au mode `opposed` (manche unique) et, manche par
 * manche, au mode `extended` (Bras de fer, l'appelant cumule `dr` de chaque camp jusqu'à `target`).
 */
export function resolveTavernRound(
  game: TavernGame, playerTR: TestResult, opponentTR: TestResult,
  drBonus: Partial<Record<CampDeTaverne, number>> = {},
): TavernRoundOutcome {
  const ps = roundSL(playerTR, game.drCap) + (drBonus.joueur ?? 0);
  const os = roundSL(opponentTR, game.drCap) + (drBonus.adversaire ?? 0);
  const opp = resolveOpposed(bumpSL(playerTR, ps - playerTR.sl), bumpSL(opponentTR, os - opponentTR.sl));
  // NADJ 63 l.7 ; #1921 c.6233078802.
  const departageGeneral = game.tieBreak === undefined || opp.decidedBy === 'dr';
  const winner = !departageGeneral || opp.winner === 'egalite' ? 'egalite' : opp.winner === 'attaquant' ? 'joueur' : 'adversaire';
  return { winner, dr: { joueur: ps, adversaire: os } };
}

/** NADJ 60 l.19 */
export function specialsApplicables(game: TavernGame, actor: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): TavernSpecial[] {
  if (!actor) return [];
  return (game.specials ?? []).filter((s) => hasTalent(actor, s.hasTalent, cat));
}

/** La Difficulté DE BASE d'un Test du jeu : celle de l'option retenue, sinon celle du jeu
 *  (NADJ 61 l.9, NADJ 63 l.7, NADJ 66 l.7, NADJ 69 l.7), sinon Intermédiaire (LDB 12 l.166). PUR. */
export function difficulteDeBase(game: TavernGame, choix?: number): Difficulty {
  return game.options?.[choix ?? 0]?.test.difficulty ?? game.difficulty ?? TAVERN_TEST_DIFFICULTY;
}

/** La Difficulté d'un Test du jeu POUR UN JOUEUR : la Difficulté de base, transformée par SES
 *  Spéciaux dans leur ordre de déclaration (NADJ 60 l.19). PUR. */
export function difficulteDuJoueur(base: Difficulty, specials: readonly TavernSpecial[]): Difficulty {
  return specials.reduce<Difficulty>(
    (d, s) => (s.effet === 'cran' ? easeDifficulty(d, s.steps) : s.difficulty),
    base,
  );
}

