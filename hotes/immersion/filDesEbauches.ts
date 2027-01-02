/** Un fil de `ebauche.ts` : il réduit les modèles hors du fil de l'image. MyEdO/game#7374 */
import { tenirLeFil } from '../kit/filDeTravail';
import { reduire } from './reduction';

tenirLeFil(reduire, (index) => [index.buffer as ArrayBuffer]);
