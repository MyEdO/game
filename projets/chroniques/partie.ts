/** Le point d'entrée du projet chroniques : sa partie du noyau, dont la sauvegarde (`SaveGame`) est le seul état durable,
 *  ouverte sur la carte du Reikland de son paquet (`contenu.ts`), où le temps ne passe que par le tour de campagne
 *  (`jouerLeTourDeCampagne`) ; sa projection ; la façade du noyau de sa page (`construire.mjs`).
 *  MyEdO/game#5585 */
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type PartieAuGroupe } from '../../src/hote/partie';
import { PROJECTION_SANS_BORNE, projeter, type Projection } from '../../src/hote/projection';
import { jouerLeTourDeCampagne, type TourJoue } from '../../src/hote/tour';
import { paquetDuJeu, snapshotSave, type SaveGame } from '../../src/noyau';
import { chroniques, contenu } from './contenu';

export { jourImperial } from '../../src/noyau';

/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** Une partie neuve aux dés de la graine `graine`, sur la carte du Reikland, ses scènes et ses compagnies de départ,
 *  ouverte à l'écran de campagne au tour 1. */
export function ouvrir(graine: number): PartieAuGroupe {
  const { id, scenes, worldMap, narratif } = paquetDuJeu(chroniques);
  const campaignDoc = { scenes, startSceneId: scenes[0].id, narratif, projet: { id } };
  return ouvrirAuGroupe(entreesDuJeu(graine, contenu.composition.regles), contenu, sansPersistance, 0, { campaignDoc, worldMap, screen: 'campaign' });
}

/** La sauvegarde de la partie `o`, datée de `date`. */
export const sauver = (o: PartieAuGroupe, date: string): SaveGame => snapshotSave(o.partie.etat(), date);

/** La partie de la sauvegarde `save`, rouverte aux dés et sur la carte que la sauvegarde a gardés. */
export const recharger = (save: SaveGame): PartieAuGroupe => rouvrirLaSauvegarde(save, contenu, sansPersistance);

/** La projection de la partie `o`, sans borne. */
export const projeterLaPartie = (o: PartieAuGroupe): Projection => projeter(o.partie.etat(), 0, 0, PROJECTION_SANS_BORNE);

/** Joue le tour de campagne de la partie `o` (`jouerLeTourDeCampagne`) ; rend ses rencontres jouées et le journal de ses
 *  appels au monde (`TourJoue`). */
export const jouerLeTour = (o: PartieAuGroupe): TourJoue => jouerLeTourDeCampagne(o, contenu);

