/** Le fil de `dessins.ts` : il lit et déplie les dessins servis d'une ville, sans rien charger d'autre du noyau (`COUCHES`).
 *  MyEdO/game#7374 */
import type { DessinDeMorceau } from '../../src/noyau/index';
import { lireLeDessin } from '../../src/noyau/monde/bati/dessinsServis';
import { deplier } from './depliage';
import type { DemandeDeDessin, ReponseDeDessin } from './dessins';
import { tamponsDesLots } from './tampons';

/** Le dessin servi à `adresse`, compressé par `scripts/web/releves-du-bati.mjs`. */
async function lireLeFichier(adresse: string): Promise<DessinDeMorceau> {
  const reponse = await fetch(adresse);
  if (!reponse.ok) throw new Error(`Dessin inaccessible (${reponse.status}) : ${adresse}`);
  return lireLeDessin(await deplier(reponse).arrayBuffer());
}

const fil = globalThis as { addEventListener?: (type: 'message', ecouteur: (message: MessageEvent<DemandeDeDessin>) => void) => void };
const repondre = (reponse: ReponseDeDessin, transfer: ArrayBuffer[] = []) => postMessage(reponse, { transfer });
fil.addEventListener?.('message', ({ data: { rang, adresse } }) => {
  lireLeFichier(adresse).then(
    (dessin) => repondre({ rang, dessin }, tamponsDesLots([...dessin.lots, ...dessin.vantaux.flatMap(([, lots]) => lots)])),
    (raison: unknown) => repondre({ rang, refus: raison instanceof Error ? raison.message : String(raison) }),
  );
});
