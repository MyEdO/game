/**
 * L'Initiative de combat et l'ordre qu'elle donne, à l'ouverture et à sa relance. MODULE FEUILLE : n'importe rien de
 * combat/.
 */
import type { Combatant } from '../engine/types';
import { coeurDeLaPartie, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bonus, caracDeProfil, effectiveChar } from '../engine/characteristics';
import { talentInitiativeBonus } from '../engine/combatFeatures/dispatch';
import { bonusDInitiativeDeLArme, initiativeEnCombat } from '../engine/modificateursDAttaque';
import { comparerEn4e } from '../engine/combat';
import { strikesLast } from '../engine/qualities/dispatch';
import { isInanimate } from '../engine/structures';
import { isVehicle } from '../engine/coque';
import { isPassengerInBattle } from './monde/shipPostes';
import { estMeneeParSonPilote } from './altitudeDuVol';
import { sansTourPropre } from './mount';

/** Ce que l'Initiative de combat d'un combattant demande : un d10 et son modificateur, un Test dont le DR classe et ce que
 *  le combat ajoute à son Initiative, ou une valeur sans dé. */
export type InitiativeDue = { par: 'de'; mod: number } | { par: 'test'; ajout: number } | { par: 'valeur'; valeur: number };

/** L'Initiative de combat de `c` parmi `tous`, selon le cœur et `combat-methode-initiative`, Combat instinctif
 *  (`talentInitiativeBonus`) et arme (`bonusDInitiativeDeLArme`) compris. LDB 13 l.29, l.37-41 ; LDB 10 l.214 ;
 *  CRB 033 l.29 ; CRB 086 l.224 */
export function initiativeDue(c: Combatant, tous: readonly Combatant[], cat: Catalogue): InitiativeDue {
  const enCombat = initiativeEnCombat(c, tous, cat);
  if (coeurDeLaPartie(cat) === '5e') return { par: 'de', mod: bonus(enCombat) + bonusDInitiativeDeLArme(c, cat) };
  const initiative = enCombat + talentInitiativeBonus(c, cat);
  switch (regle('combat-methode-initiative', cat)) {
    case 'fixed-i':
      return { par: 'valeur', valeur: initiative };
    case 'test-i':
      return { par: 'test', ajout: initiative - caracDeProfil(c, 'initiative', cat) };
    case 'roll-bi':
      return { par: 'de', mod: bonus(initiative) + bonus(effectiveChar(c, 'agilite', cat)) };
    default: // 'roll-i'
      return { par: 'de', mod: initiative };
  }
}

/** L'ordre de deux combattants au cœur 5e : Initiative de combat décroissante, puis Initiative décroissante ; `0` pour une
 *  égalité exacte, que tranche un Test d'Initiative opposé. CRB 033 l.29 */
const comparerEn5e = (a: Combatant, b: Combatant, tous: readonly Combatant[], cat: Catalogue): number =>
  (b.initiative ?? 0) - (a.initiative ?? 0) || initiativeEnCombat(b, tous, cat) - initiativeEnCombat(a, tous, cat);

/** L'ordre de deux combattants, Initiative déjà fixée, selon le cœur ; `0` pour une égalité exacte, que tranche un Test
 *  opposé. LDB 13 l.31 ; CRB 033 l.29 */
export const comparerLInitiative = (a: Combatant, b: Combatant, tous: readonly Combatant[], cat: Catalogue): number =>
  (coeurDeLaPartie(cat) === '5e' ? comparerEn5e(a, b, tous, cat) : comparerEn4e(a, b, cat));

/** `a` agit-il avant `b`, Initiative déjà fixée, une arme Lente après toute autre ; `0` pour une égalité exacte.
 *  LDB 13 l.31 ; LDB 62 l.329 ; CRB 033 l.29 */
export const comparerLesRangs = (a: Combatant, b: Combatant, tous: readonly Combatant[], cat: Catalogue): number =>
  Number(strikesLast(a, cat)) - Number(strikesLast(b, cat)) || comparerLInitiative(a, b, tous, cat);

/** `c` a-t-il son propre tour parmi `tous` : ni objet inanimé hors coque, qui reste ciblable, ni PASSAGER d'une coque à l'échelle MER
 *  (`isPassengerInBattle`), ni bête sans tour propre (`sansTourPropre`), ni aéronef que mène son pilote
 *  (`estMeneeParSonPilote`). MDG 71-77 ; LDB 14 l.180 ; CRB 115 l.274 ; SWC 05 l.157 ; DPG 29 l.52 */
export const aSonTour = (c: Combatant, tous: Combatant[], merScale: boolean, cat: Catalogue): boolean =>
  !(isInanimate(c) && !isVehicle(c)) && !isPassengerInBattle(c, tous, merScale, cat) && !sansTourPropre(tous, c, cat) && !estMeneeParSonPilote(tous, c, merScale, cat);

/** Ordre d'Initiative (`battle.order`) de ceux des combattants `all` qui ont leur tour (`aSonTour`), par rang
 *  (`comparerLesRangs`), une égalité exacte gardant l'ordre d'entrée. LDB 13 l.31 ; CRB 033 l.29 */
export const combatOrder = (all: Combatant[], merScale: boolean, cat: Catalogue): string[] =>
  all.filter((c) => aSonTour(c, all, merScale, cat)).sort((a, b) => comparerLesRangs(a, b, all, cat)).map((c) => c.id);

/** `ordre` où `id` prend son rang d'Initiative (`comparerLesRangs`), avant le premier qui agit après lui ; inchangé s'il y est
 *  déjà. PUR. */
export function insertByInitiative(ordre: readonly string[], combatants: Combatant[], id: string, cat: Catalogue): string[] {
  const parId = new Map(combatants.map((c) => [c.id, c]));
  const c = parId.get(id);
  if (!c || ordre.includes(id)) return [...ordre];
  const at = ordre.findIndex((x) => { const autre = parId.get(x); return autre && comparerLesRangs(c, autre, combatants, cat) < 0; });
  return at < 0 ? [...ordre, id] : [...ordre.slice(0, at), id, ...ordre.slice(at)];
}
