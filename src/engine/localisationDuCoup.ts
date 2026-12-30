import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { brasDeLaMain, LOCALISATIONS_DE_COUP, type HitLocation } from './localisations';
import { findTableEntry } from './tables';
import { opsDuPorteur } from './trauma';
import { MAINS, type BodyShape, type Combatant } from './types';

const tablesDuCorps = (cat: Catalogue) => garanti(cat['localisation.json'], 'localisation', 'table de localisation');

/** La forme dont un corps de forme `shape` lit la table : la sienne si elle en a une, ouverte par sa règle optionnelle, sinon celle
 *  de l'humanoïde. LDB 76 l.15-29 ; AA 09 l.92-106 */
export function formeDeLocalisation(shape: BodyShape, cat: Catalogue): BodyShape {
  const { shapes, formesOptionnelles } = tablesDuCorps(cat);
  const regle = formesOptionnelles?.[shape];
  return shapes[shape] && (!regle || regleActive(regle.id, cat)) ? shape : 'humanoide';
}

const rangeeTouchee = (reversed: number, shape: BodyShape = 'humanoide', cat: Catalogue) =>
  findTableEntry(tablesDuCorps(cat).shapes[formeDeLocalisation(shape, cat)], reversed);

/** LDB « Point d'Impact des Créatures » p.312. */
export function hitLocationByShape(reversed: number, shape: BodyShape = 'humanoide', cat: Catalogue = catalogueDuProcessus()): HitLocation {
  return rangeeTouchee(reversed, shape, cat).localisation;
}

/** La Localisation de `cible` qu'atteint un coup dont le jet inversé est `reversed` : celle de sa forme, ou celle vers laquelle une
 *  de ses capacités détourne la première moitié de cette plage (op `coupsDetournes`). EDOC 12 l.109 */
export function localisationTouchee(reversed: number, cible: Combatant, cat: Catalogue): HitLocation {
  const rangee = rangeeTouchee(reversed, cible.bodyShape, cat);
  const detour = opsDuPorteur(cible, 'coupsDetournes', cat).find((o) => o.de === rangee.localisation);
  return detour && reversed - rangee.min < (rangee.max - rangee.min + 1) / 2 ? detour.vers : rangee.localisation;
}

/** Les Localisations que porte la forme de `c`. LDB 76 l.15-29 ; BNO p.8 */
export function localisationsDeLaForme(c: Pick<Combatant, 'bodyShape'>, cat: Catalogue): HitLocation[] {
  const { shapes } = tablesDuCorps(cat);
  const rangees = shapes[c.bodyShape ?? 'humanoide'] ?? shapes.humanoide;
  return LOCALISATIONS_DE_COUP.filter((loc) => rangees.some((r) => r.localisation === loc));
}

/** Les bras que `c` porte encore, dans l'ordre des mains : ceux de sa forme, sans ceux qu'il a perdus. CRB 038 l.160 ; #6164 */
export function brasPresents(c: Combatant, cat: Catalogue): HitLocation[] {
  const forme = localisationsDeLaForme(c, cat);
  return MAINS.map(brasDeLaMain).filter((loc) => forme.includes(loc)
    && !c.traumas?.some((t) => t.location === loc && t.partieDuBras === 'bras'));
}
