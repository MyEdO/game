/** Les dessins servis d'une ville, dépliés et lus hors du fil de l'image. MyEdO/game#7374 */
import type { DessinDeMorceau } from '../../src/noyau/index';
import { estPlie } from './depliage';
import { aTourDeRole, filsDeFront, interroger } from '../kit/filDeTravail';

/** Les fils qui lisent, au plus. */
const FILS = 3;

/** Un dessin tel que servi, `plie` s'il reste à déplier. */
export interface DessinServi { octets: ArrayBuffer; plie: boolean }

/** Le lecteur des dessins, jusqu'à la fin de `signal`. */
export function lecteurDeDessins(signal: AbortSignal) {
  const lire = aTourDeRole(Array.from({ length: filsDeFront(FILS) }, () => interroger<DessinServi, DessinDeMorceau>(
    new Worker(new URL('./filDesDessins.ts', import.meta.url), { type: 'module' }), 'Les dessins de la ville n’ont pas pu se lire.', signal, ({ octets }) => [octets])));
  return async (adresse: string) => {
    const reponse = await fetch(adresse, { signal });
    if (!reponse.ok) throw new Error(`Dessin inaccessible (${reponse.status}) : ${adresse}`);
    return lire({ octets: await reponse.arrayBuffer(), plie: estPlie(reponse) });
  };
}
