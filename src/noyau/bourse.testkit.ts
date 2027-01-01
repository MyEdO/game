/** L'argent d'un banc d'essai. */
import type { Money } from '../engine/money';
import { fixtureText } from '../i18n/fixtureText';
import { creditBourse } from './bourseFlow';
import type { Get, Set } from './flowTypes';

/** La source des mouvements d'argent d'un banc d'essai. */
export const SOURCE_DE_TEST = { libelle: fixtureText('Fixture') };

/** Verse `m` à la bourse du héros `heroId`. */
export const verserEnBourse = (get: Get, set: Set, heroId: string, m: Money): void => {
  creditBourse(get, set, heroId, m, SOURCE_DE_TEST);
};
