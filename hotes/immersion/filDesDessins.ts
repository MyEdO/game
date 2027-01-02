/** Un fil de `dessins.ts` : il déplie et lit les dessins servis d'une ville, sans rien charger d'autre du noyau (`COUCHES`).
 *  MyEdO/game#7374 */
import { lireLeDessin } from '../../src/noyau/monde/bati/dessinsServis';
import { deplier } from './depliage';
import type { DessinServi } from './dessins';
import { tenirLeFil } from '../kit/filDeTravail';
import { tamponsDesLots } from './tampons';

tenirLeFil(
  async ({ octets, plie }: DessinServi) => lireLeDessin(plie ? await deplier(new Response(octets)).arrayBuffer() : octets),
  (dessin) => tamponsDesLots([...dessin.lots, ...dessin.vantaux.flatMap(([, lots]) => lots)]),
);
