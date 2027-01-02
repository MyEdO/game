/**
 * La nuit qu'une halte propose de régler (`restFlow.ouvrirLeRepos`) : le réglage par défaut du groupe (`nuitParDefaut`), et celui
 * de la nuit d'avant que le trajet a gardé (`nuitRetenue`, #2533).
 */
import { appariementEnChambres, restCost, type PartsDeLaNuit, type PendingRest, type RestFood, type RestLodging } from './chambresDuRepos';
import type { Combatant } from '../engine/types';
import { refusDuMontant } from './bourseFlow';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import {
  chambreDeTroupe,
  couchagesDeLaNuit,
  foodOptions,
  lodgingOptions,
} from './restFlow';

/** Les pitances offertes au dormeur `h` de la table `table`, aucune à qui a déjà pris le repas de la seule journée. LDB 66 l.12-16 */
const pitancesDeLaNuit = (s: Jeu & CatalogueDeLaPartie, nuit: Pick<PendingRest, 'places' | 'couchages' | 'jours'>, table: readonly Combatant[], h: Combatant): RestFood[] =>
  (nuit.jours === 1 && h.hunger?.coveredDay === true ? ['rien'] : foodOptions(s, nuit, table, s.catalogue));

/** Le réglage que la nuit propose à chaque héros vivant du groupe, le premier dont les bourses couvrent la note : sous un
 *  toit d'abord, la chambre de troupe puis les couchages sans chambre, dehors en dernier ; sous chacun, la première
 *  pitance offerte, puis la suivante, aucune à qui a déjà pris le repas de la seule journée. LDB 66 l.12-16, l.28 */
export function nuitParDefaut(s: Jeu & CatalogueDeLaPartie, nuit: Omit<PartsDeLaNuit, 'perHero'> & Pick<PendingRest, 'places'>): PendingRest['perHero'] {
  const { party, catalogue: cat } = s;
  const vivants = party.filter((h) => !h.dead);
  const chambre = chambreDeTroupe(nuit);
  const chambres = chambre && appariementEnChambres(vivants, chambre, cat);
  const sansChambre = lodgingOptions(nuit);
  const toits: ((h: Combatant) => RestLodging)[] = [
    ...(chambres ? [(h: Combatant) => chambres[h.id]] : []), ...sansChambre.filter((c) => c !== 'dehors').map((c) => () => c),
  ];
  const pitances = vivants.map((h) => pitancesDeLaNuit(s, nuit, vivants, h));
  const rangs = [...Array(Math.max(1, ...pitances.map((p) => p.length))).keys()];
  const nuits = [toits, sansChambre.filter((c) => c === 'dehors').map((c) => () => c)].flatMap((couchages) => rangs.flatMap((k) => couchages.map((couchage) =>
    Object.fromEntries(vivants.map((h, i) => [h.id, { lodging: couchage(h), food: pitances[i][Math.min(k, pitances[i].length - 1)] }])))));
  return nuits.find((perHero) => !refusDuMontant(s, restCost({ ...nuit, perHero }, party, cat))) ?? nuits[nuits.length - 1];
}

/** Ce qu'un trajet garde d'une nuit passée (`TravelPlan.nuit`), par dormeur ; sans pitance pour qui avait déjà mangé. */
export type NuitRetenue = Record<string, { lodging: RestLodging; food?: RestFood }>;

/** Le réglage de la dernière nuit du trajet, quand chaque voyageur vivant en retrouve le couchage ici et que les bourses
 *  couvrent la note : sa pitance s'il la retrouve, sinon la première offerte ; `null` : la nuit se propose neuve. #2533 */
export function nuitRetenue(s: Jeu & CatalogueDeLaPartie, nuit: Omit<PartsDeLaNuit, 'perHero'> & Pick<PendingRest, 'places'>): PendingRest['perHero'] | null {
  const { party, catalogue: cat } = s;
  const retenue = s.travelPlan?.nuit;
  const vivants = party.filter((h) => !h.dead);
  if (!retenue || !vivants.every((h) => retenue[h.id])) return null;
  const perHero = Object.fromEntries(vivants.map((h) => {
    const { lodging, food } = retenue[h.id];
    const pitances = pitancesDeLaNuit(s, nuit, vivants, h);
    return [h.id, { lodging, food: food && pitances.includes(food) ? food : pitances[0] }];
  }));
  const offerte = vivants.every((h) => couchagesDeLaNuit({ ...nuit, perHero }, party, h.id, cat).some((c) => c.id === perHero[h.id].lodging && c.refus === null));
  return offerte && !refusDuMontant(s, restCost({ ...nuit, perHero }, party, cat)) ? perHero : null;
}
