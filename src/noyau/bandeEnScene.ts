/** La bande qui survient dans la scène où le groupe se tient, hors d'un trajet. LRC 093 l.17, l.55 ; PDTC 63 l.49 ; MyEdO/game#6595 */
import { garanti } from '../lib/garanti';
import { adversairesDeLaBande, entreeDeLaBande, sceneAuxAdversaires, type Bande } from './bandeDeRencontre';
import type { Get, Set } from './flowTypes';
import { batailleEnCours } from './objectifDeBataille';

/** La bande `bande` entre dans la scène à la place qui en attend une (`entreeDeLaBande`), sous une rencontre à elle : en renfort
 *  dans la bataille en cours, sinon elle attaque le groupe, `surpris` ou non, et la rencontre qui l'attendait donne au
 *  combat ses évènements, sa victoire et ses circonstances. */
export function faireSurvenirLaBande(get: Get, set: Set, bande: Bande, surpris: boolean): void {
  const { partyPos, catalogue, forgerUnId } = get();
  const scene = garanti(get().scene, 'faireSurvenirLaBande', 'scène du groupe');
  const { rencontre: { id: attendue, adversaire: _, members: __, ...circonstances }, place } = garanti(entreeDeLaBande(scene, partyPos), scene.id, 'entrée de la bande');
  const id = `${attendue}-${forgerUnId('rencontre')}`;
  const enRenfort = !!batailleEnCours(get());
  set({ scene: { ...scene, ...sceneAuxAdversaires(scene, place, [{ ...(enRenfort ? {} : { ...circonstances, surprise: 'groupe' }), id, adversaires: adversairesDeLaBande(bande) }], catalogue) } });
  if (enRenfort) get().faireEntrerLaRencontre(id);
  else get().lancerLeCombat(id, undefined, { noSurprise: !surpris });
}
