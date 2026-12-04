/** La cadence de combat des tests d'un bloc (MyEdO/game#5209) : la préférence `combat-cadence`, que les tests posent ou
 *  basculent, remise après chacun à sa valeur d'avant. */
import { afterEach, beforeEach } from 'vitest';
import { preferenceDef, type Cadence } from '../noyau/index';
import { reglerUnePreference } from './preferences';

/** Avant chaque test du bloc qui l'appelle, garde la cadence de combat et pose `cadence` quand elle est donnée ; après
 *  chacun, remet celle d'avant. */
export function sousLaCadence(cadence?: Cadence): void {
  let avant: unknown;
  beforeEach(() => {
    avant = preferenceDef('combat-cadence')!.get();
    if (cadence) reglerUnePreference(null, 'combat-cadence', cadence);
  });
  afterEach(() => { reglerUnePreference(null, 'combat-cadence', avant); });
}
