import { poserLEtat } from '../engine/poseDesEtats';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Jeu } from './etat';
import { COND } from '../engine/etatsNommes';

/** Le premier héros du groupe tombe Inconscient `minutes` durant, à l'horloge de `s`. */
export function coucherUnMarcheur({ party: [marcheur], gameTime, catalogue }: Jeu & { catalogue: Catalogue }, minutes: number): void {
  poserLEtat(marcheur, COND.inconscient, 1, catalogue, { auteur: null, duree: { depuis: gameTime, minutes } });
}
