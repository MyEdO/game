/**
 * Kit de l'ÉVÉNEMENT DE PORT : il se tire à l'accostage et survient dans les heures qui suivent, l'horloge avancée.
 */
import type { Get, Set } from './flowTypes';
import { garanti } from '../lib/garanti';
import { avanceEtapeCascade } from './cascade.testkit';
import { finalizePortArrivalTo } from './voyageEnMer/journee';
import type { MapPlace } from './worldMap';

const DES_DE_L_ESCALE: ReadonlySet<string> = new Set(['mer-evenement-de-port', 'mer-evenement-de-port-duree']);

/** Joue les dés de l'événement de port que l'accostage a ouverts : `rangee` posé au tirage (lancé sans lui), l'heure la
 *  plus proche au délai. */
export function tirerLEvenementDePort(get: Get, rangee?: number): void {
  for (let p = get().pendingCascade; p && DES_DE_L_ESCALE.has(p.participants[p.cursor]?.kind ?? ''); p = get().pendingCascade) {
    avanceEtapeCascade(get, (e) => (e.table ? rangee : 2));
  }
}

/** Porte l'horloge à l'heure de l'événement de port tiré. */
export function attendreLEvenementDePort(get: Get): void {
  const { executeAt } = garanti(get().scheduledEffects.find((e) => e.evenementDePort), 'escale', 'événement de port tiré');
  get().avancerLeTemps(executeAt - get().gameTime);
}

/** Accoste à `to`, tire l'événement de port, et attend son heure. */
export function vivreLEscale(get: Get, set: Set, to: MapPlace, { relache = true, rangee }: { relache?: boolean; rangee?: number } = {}): void {
  finalizePortArrivalTo(get, set, to, relache);
  tirerLEvenementDePort(get, rangee);
  attendreLEvenementDePort(get);
}
