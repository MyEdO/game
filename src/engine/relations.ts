/**
 * Camp et relation entre combattants : le vocabulaire unique que partagent la donnée (`Combatant.camp`, Condition
 * `relation`) et le code (psychologie, ciblage, IA).
 */
import type { Combatant } from './types';
import { isInanimate } from './structures';
import { effetAgissant } from './suspension';

/** Les camps qu'une bataille oppose, dans leur ordre : le groupe, les ennemis, puis les camps tiers, que la rencontre nomme
 *  (`EncounterDef.camps`). MyEdO/game#5210 */
export const CAMPS_ADVERSES = ['groupe', 'ennemis', 'camp-3', 'camp-4', 'camp-5', 'camp-6'] as const;
/** Un camp d'une rencontre, parmi `CAMPS_ADVERSES`. */
export type CampDeLaRencontre = (typeof CAMPS_ADVERSES)[number];
/** Un camp, dans tout le jeu : ceux d'une bataille, et les neutres. `Combatant.camp` est le camp de NATURE : le butin, les
 *  pertes et le relevé de fin le lisent. */
export type Camp = CampDeLaRencontre | 'neutre';
type PorteurDeCamp = Pick<Combatant, 'camp' | 'bloc' | 'activeEffects'>;
const allegeanceDe = (c: PorteurDeCamp) => (c.activeEffects?.length ? effetAgissant(c, 'allegeance')?.allegeance : undefined);

/** Le camp nommé où un combattant compte : celui de l'allégeance qui agit sur lui (`ActiveEffect.allegeance`), sinon son camp de
 *  nature. Il se compare à un camp écrit (membre, arrivée, déclencheur) et clé les `BattleState.bandes`. MyEdO/game#5210 */
export const bandeDe = (c: PorteurDeCamp): Camp => allegeanceDe(c)?.camp ?? c.camp;
/** Le BLOC où un combattant se bat : les camps alliés du sien, sous le nom du premier d'entre eux (`noyau/blocs.ts`), par son
 *  allégeance, sinon le sien. Deux combattants se comparent par lui. MyEdO/game#5275 */
export const campOf = (c: PorteurDeCamp): Camp => {
  const allegeance = allegeanceDe(c);
  return allegeance ? allegeance.bloc ?? allegeance.camp : c.bloc ?? c.camp;
};
/** Le bloc `bloc` se bat-il contre celui du groupe ? */
export const adverseAuGroupe = (bloc: Camp): boolean => bloc !== 'groupe' && bloc !== 'neutre';
/** L'IA du bloc `a` s'en prend-elle au bloc `b` : un autre que le sien, ni un neutre, ni le groupe pour un neutre ? */
export const seCombattent = (a: Camp, b: Camp): boolean => a !== b && b !== 'neutre' && !(a === 'neutre' && b === 'groupe');

/** Côté d'une confrontation vu des Personnages : le leur (`allie`) ou l'autre (`ennemi`) — armée d'une bataille de
 *  masse, membre de rencontre, poste, portrait, ligne de récit. */
export type Equipe = 'allie' | 'ennemi';

/** Relation RELATIVE de `a` envers `b` : soi-même, allié (même camp) ou adversaire (camp différent).
 *  Structurel (id + camp) pour être consommable par les vues d'acteur (`ActorView`) comme par les
 *  `Combatant` (via `campOf`). */
export type Relation = 'soi' | 'allie' | 'adversaire';
/** La `Relation` de `a` envers `b`. */
export const relationBetween = (a: { id: string; camp: Camp }, b: { id: string; camp: Camp }): Relation =>
  a.id === b.id ? 'soi' : a.camp === b.camp ? 'allie' : 'adversaire';

/** `a` est-il ACTUELLEMENT hostile à `b` ? Hostilité EFFECTIVE (arbitrage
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
  h.camp === 'groupe' && estUnHeros(h) && !h.aiControlled && h.patron === undefined;

/** Ce tireur choisit-il sa posture de tir (immobile, dans le tas) : tout combattant du camp des héros, et tout héros quel que
 *  soit son camp (`estUnHeros`). LDB 14 l.70, l.104 */
export const choisitSaPostureDeTir = (c: Pick<Combatant, 'camp' | 'bloc' | 'activeEffects' | 'porteurDeFiche' | 'bodyShape' | 'inert'>): boolean =>
  campOf(c) === 'groupe' || estUnHeros(c);

/** Ce combattant suit-il les règles de PERSONNAGE (#143) ? — prédicat UNIQUE, DISTINCT du camp
 *  (`campOf`, ci-dessus) et du contrôle (`pilotedByHuman`/`controlsCombatant`, netOwnership.ts).
 *  Un héros l'est TOUJOURS ; tout autre combattant seulement si explicitement flagué en donnée
 *  (cf. `Combatant.followsCharacterRules`). LDB 19 ; LDB 46 l.110-114 ; LDB 18 l.5 ; LDB 20 l.14, l.200 ;
 *  #6306 (`ouvrirLaFinDeRencontre`) */
export const followsCharacterRules = (c: Pick<Combatant, 'porteurDeFiche' | 'bodyShape' | 'inert' | 'followsCharacterRules'>): boolean =>
  estUnHeros(c) || c.followsCharacterRules === true;
