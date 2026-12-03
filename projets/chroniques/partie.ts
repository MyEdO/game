/** Le point d'entrée du projet chroniques : sa partie du noyau, dont la sauvegarde (`SaveGame`) est le seul état durable,
 *  ouverte sur la carte du Reikland de son paquet (`contenu.ts`), et sa projection ; la façade du noyau de sa page (`construire.mjs`). */
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type PartieAuGroupe } from '../../src/hote/partie';
import { intentionDuGeste } from '../../src/hote/geste';
import { PROJECTION_SANS_BORNE, projeter, type Projection } from '../../src/hote/projection';
import { gesteDeLaisserPasserLeTemps, paquetDuJeu, snapshotSave, type ResultatDeLAppel, type SaveGame } from '../../src/noyau';
import { chroniques, contenu } from './contenu';

export { jourImperial } from '../../src/noyau';

/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** Une partie neuve aux dés de la graine `graine`, sur la carte du Reikland et ses scènes, ouverte à l'écran de campagne,
 *  où le temps passe (`laisserPasserLeTemps`) sans que le groupe soit en scène. */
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

/** Laisse passer `minutes` minutes dans la partie `o`, par l'offre du noyau (`gesteDeLaisserPasserLeTemps`). */
export function laisserPasser(o: PartieAuGroupe, minutes: number): ResultatDeLAppel {
  const etat = o.partie.etat();
  const { geste } = gesteDeLaisserPasserLeTemps(etat, minutes);
  return o.partie.envoyer(intentionDuGeste(etat, { type: geste.verbe, args: [...geste.args] }));
}
