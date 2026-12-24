/**
 * Camp & relation entre combattants — SOURCE UNIQUE de la notion de « camp », dérivée du `Combatant.kind`
 * (`heros` = groupe joueur, `pnj` = neutre, `ennemi` = hostile), sauf d'un combattant dont un effet change l'allégeance
 * (op `allegeance`). Les comparaisons `kind` éparses
 * (psychologie, ciblage, IA) expriment la MÊME idée ; cette brique la nomme une fois pour que la donnée
 * authorée (Condition Flow `relation`) ET le code partagent un seul vocabulaire.
 */
import type { Combatant } from './types';
import { isInanimate } from './structures';
import { effetAgissant } from './suspension';

/** Camp ABSOLU d'un combattant (indépendant d'un observateur). */
export type Camp = 'groupe' | 'neutre' | 'hostile';
/** Le camp de NATURE d'un combattant, celui de son `kind`, sous toute allégeance passagère : la défaite, le butin, les
 *  pertes et le relevé de fin de combat le lisent. */
export const campDeNature = (c: Pick<Combatant, 'kind'>): Camp =>
  c.kind === 'heros' ? 'groupe' : c.kind === 'pnj' ? 'neutre' : 'hostile';
/** Le camp COURANT d'un combattant : celui de l'allégeance qui agit sur lui (`ActiveEffect.allegeance`), sinon
 *  `campDeNature`. */
export const campOf = (c: Pick<Combatant, 'kind' | 'activeEffects'>): Camp =>
  (c.activeEffects?.length ? effetAgissant(c, 'allegeance')?.allegeance?.camp : undefined) ?? campDeNature(c);

/** Côté d'une confrontation vu des Personnages : le leur (`allie`) ou l'autre (`ennemi`) — armée d'une bataille de
 *  masse, membre de rencontre, poste, portrait, ligne de récit. */
export type Equipe = 'allie' | 'ennemi';

/** Relation RELATIVE de `a` envers `b` : soi-même, allié (même camp) ou adversaire (camp différent).
 *  Structurel (id + camp) pour être consommable par les vues d'acteur (`ActorView`) comme par les
 *  `Combatant` (via `campOf`). */
export type Relation = 'soi' | 'allie' | 'adversaire';
export const relationBetween = (a: { id: string; camp: Camp }, b: { id: string; camp: Camp }): Relation =>
  a.id === b.id ? 'soi' : a.camp === b.camp ? 'allie' : 'adversaire';

/** `a` est-il ACTUELLEMENT hostile à `b` ? Hostilité EFFECTIVE, jamais par `kind` (arbitrage
 *  utilisateur 2026-08-03, verbatim au ticket #1029) : on ne peut contrer que le sort d'un
 *  combattant actuellement hostile. [entériné 2026-08-03] Maison. PUR. */
export const effectivelyHostile = (a: Combatant, b: Combatant): boolean =>
  relationBetween({ id: a.id, camp: campOf(a) }, { id: b.id, camp: campOf(b) }) === 'adversaire';

/** Ce combattant est-il un HÉROS, né de sa création : ni spawné d'une fiche (`porteurDeFiche`), ni objet inanimé
 *  (`isInanimate`). Identité, DISTINCTE du camp (un héros adverse reste un héros, #5252) et du contrôle. */
export const estUnHeros = (c: Pick<Combatant, 'porteurDeFiche' | 'bodyShape' | 'inert'>): boolean =>
  c.porteurDeFiche === undefined && !isInanimate(c);

/** Ce combattant est-il le personnage d'un joueur : un héros du groupe, ni compagnon piloté, ni Homme de main. CRB 021 l.203 */
export const estPersonnageJoueur = (h: Combatant): boolean =>
  h.kind === 'heros' && estUnHeros(h) && !h.aiControlled && h.patron === undefined;

/** Ce tireur tire-t-il la munition qu'il porte (chargée, décomptée, Salve) : tout combattant du camp des héros, et tout
 *  héros quel que soit son camp (`estUnHeros`). LDB 62 l.121, l.231 ; #126 */
export const tireSesMunitions = (c: Pick<Combatant, 'kind' | 'activeEffects' | 'porteurDeFiche' | 'bodyShape' | 'inert'>): boolean =>
  campOf(c) === 'groupe' || estUnHeros(c);

/** Ce combattant suit-il les règles de PERSONNAGE (#143) ? — prédicat UNIQUE, DISTINCT du camp
 *  (`campOf`, ci-dessus) et du contrôle (`pilotedByHuman`/`controlsCombatant`, netOwnership.ts).
 *  Un héros l'est TOUJOURS ; tout autre combattant seulement si explicitement flagué en donnée
 *  (cf. `Combatant.followsCharacterRules`). LDB 19 ; LDB 46 l.107-111 ; LDB 18 l.5 ; LDB 20 l.14, l.206 ;
 *  #6306 (`ouvrirLaFinDeRencontre`) */
export const followsCharacterRules = (c: Pick<Combatant, 'porteurDeFiche' | 'bodyShape' | 'inert' | 'followsCharacterRules'>): boolean =>
  estUnHeros(c) || c.followsCharacterRules === true;
