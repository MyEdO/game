// Un fil de `sac.js` : il déplie hors de l'image ce que le navigateur ne sait pas déplier seul. MyEdO/game#7949
import { deplierLzma } from './lzma.js';

addEventListener('message', ({ data: { octets, taille } }) => {
  const deplies = deplierLzma(octets, taille);
  postMessage(deplies, [deplies.buffer]);
});
