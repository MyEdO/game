/** Le bouclier planté en couvert devant celui qui le manie : pavois. AA 52 l.13-15 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { OpDe } from './ops/application';
import { recomputeLoadout } from './items/armesDuPorteur';
import { quitterLePort } from './items/lacher';
import { weaponFromItem } from './items/lots';
import type { Combatant, ItemInstance, QualityInstance, Weapon } from './types';

/** Un bouclier que `c` plante : l'objet, les Qualités qu'il y prend, les Actions qui restent à y mettre, puis la place de qui s'y abrite et
 *  le vecteur vers ce qu'il couvre. */
export interface AbriPlante { uid: string; qualities: QualityInstance[]; reste: number; place: { x: number; y: number }; vers: { x: number; y: number } }

/** À quelle distance du couvert il abrite encore, en mètres. */
const PORTEE_DE_L_ABRI_M = 1;
/** Le cosinus du demi-angle que couvre l'abri : le quart de tour de la direction indiquée. */
const DEMI_QUART_DE_TOUR = Math.SQRT1_2;

/** Une Action mise par `c` à planter `objet` face à `cible` : la dernière lui libère la main. Un abri déjà planté se reprend de zéro. */
export function planterLAbri(c: Combatant, cible: Combatant, objet: ItemInstance, { actions, qualities }: OpDe<'planterLeBouclier'>, cat: Catalogue): void {
  if (!c.pos || !cible.pos) return;
  const entame = c.abri?.uid === objet.uid ? c.abri.reste : 0;
  const reste = (entame || actions) - 1;
  c.abri = { uid: objet.uid, qualities: structuredClone(qualities), reste, place: { x: c.pos.x, y: c.pos.y }, vers: { x: cible.pos.x - c.pos.x, y: cible.pos.y - c.pos.y } };
  if (reste) return;
  quitterLePort(c, objet);
  recomputeLoadout(c, cat);
}

/** Le bouclier planté qui couvre `c` d'une attaque de type `attaque` portée par `attaquant` : `c` derrière lui, l'attaquant dans la direction
 *  qu'il couvre, et au corps à corps au seul premier Round de leur engagement (`engagesDuRoundPasse`). */
export function abriQuiCouvre(c: Combatant, attaquant: Combatant, attaque: Weapon['type'], metresParUnite: number, cat: Catalogue): Weapon | undefined {
  const { abri } = c, objet = abri && !abri.reste ? c.items?.find((i) => i.uid === abri.uid && !i.equipped) : undefined;
  if (!abri || !objet || !c.pos || !attaquant.pos) return undefined;
  if (Math.hypot(c.pos.x - abri.place.x, c.pos.y - abri.place.y) * metresParUnite > PORTEE_DE_L_ABRI_M) return undefined;
  if (attaque === 'melee' && c.engagesDuRoundPasse?.includes(attaquant.id)) return undefined;
  const [x, y] = [attaquant.pos.x - c.pos.x, attaquant.pos.y - c.pos.y];
  const cosinus = (x * abri.vers.x + y * abri.vers.y) / (Math.hypot(x, y) * Math.hypot(abri.vers.x, abri.vers.y));
  return cosinus >= DEMI_QUART_DE_TOUR - 1e-9 ? weaponFromItem({ ...objet, qualities: abri.qualities }, undefined, undefined, undefined, cat) : undefined;
}
