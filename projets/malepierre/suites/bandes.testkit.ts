/** Les deux bandes du projet malepierre levées par sa façade (`leverLaBande`, `leverLaBandeAdverse`) (MyEdO/game#5202,
 *  MyEdO/game#5203), et la cadence de combat posée pour les tests d'un bloc (MyEdO/game#5209). */
import { afterEach, beforeEach } from 'vitest';
import { preferenceDef, type AdversaireDuCombat, type Cadence } from '../../../src/noyau';
import { reglerUnePreference } from '../../../src/hote/preferences';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { leverLaBande, leverLaBandeAdverse, ouvrir } from '../partie';

/** La partie de la graine `graine` et ses deux bandes : `groupe` membres levés au groupe, puis `adverses` dans une
 *  compagnie adverse ; `adversaire`, la bande adverse entière telle qu'une rencontre la nomme. */
export function deuxBandes(graine: number, [groupe, adverses]: readonly [number, number]): { o: PartieDeLHote; adversaire: AdversaireDuCombat } {
  const o = ouvrir(graine);
  leverLaBande(o, groupe);
  return { o, adversaire: leverLaBandeAdverse(o, adverses).adversaire };
}

/** Pose la préférence de cadence de combat `cadence` avant chaque test du bloc qui l'appelle, puis remet celle d'avant. */
export function sousLaCadence(cadence: Cadence): void {
  let avant: unknown;
  beforeEach(() => {
    avant = preferenceDef('combat-cadence')!.get();
    reglerUnePreference(null, 'combat-cadence', cadence);
  });
  afterEach(() => { reglerUnePreference(null, 'combat-cadence', avant); });
}
