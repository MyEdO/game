/** Le point d'entrée du projet chroniques : sa partie du noyau, dont la sauvegarde (`SaveGame`) est le seul état durable,
 *  ouverte sur la carte du Reikland (`reikland`), et sa projection ; la façade du noyau de sa page (`construire.mjs`). */
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from '../../src/hote/partie';
import { composerLeJeu } from '../../src/hote/catalogue';
import { intentionDuGeste } from '../../src/hote/geste';
import { PROJECTION_SANS_BORNE, projeter, type Projection } from '../../src/hote/projection';
import { emptyNarratif, gesteDeLaisserPasserLeTemps, snapshotSave, type ResultatDeLAppel, type SaveGame } from '../../src/noyau';
import { reikland } from './reikland';

export { jourImperial } from '../../src/noyau';

/** Ce que le projet déclare à l'ouverture de sa partie : les héros qu'engage son groupe, aucun contenu de projet, aucune succession de patron, aucune réserve, aucune richesse de départ de compagnie, et sa composition, sans règle maison ni modification. */
const JEU: JeuOuvert = { tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, composition: { regles: {} } };
/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** Une partie neuve aux dés de la graine `graine`, sur la carte du Reikland et ses scènes, ouverte à l'écran de campagne,
 *  où le temps passe (`laisserPasserLeTemps`) sans que le groupe soit en scène. */
export function ouvrir(graine: number): PartieAuGroupe {
  const { carte, scenes } = reikland(composerLeJeu(JEU.composition));
  const campaignDoc = { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: null };
  return ouvrirAuGroupe(entreesDuJeu(graine, JEU.composition.regles), JEU, sansPersistance, 0, { campaignDoc, worldMap: carte, screen: 'campaign' });
}

/** La sauvegarde de la partie `o`, datée de `date`. */
export const sauver = (o: PartieAuGroupe, date: string): SaveGame => snapshotSave(o.partie.etat(), date);

/** La partie de la sauvegarde `save`, rouverte aux dés et sur la carte que la sauvegarde a gardés. */
export const recharger = (save: SaveGame): PartieAuGroupe => rouvrirLaSauvegarde(save, JEU, sansPersistance);

/** La projection de la partie `o`, sans borne. */
export const projeterLaPartie = (o: PartieAuGroupe): Projection => projeter(o.partie.etat(), 0, 0, PROJECTION_SANS_BORNE);

/** Laisse passer `minutes` minutes dans la partie `o`, par l'offre du noyau (`gesteDeLaisserPasserLeTemps`). */
export function laisserPasser(o: PartieAuGroupe, minutes: number): ResultatDeLAppel {
  const etat = o.partie.etat();
  const { geste } = gesteDeLaisserPasserLeTemps(etat, minutes);
  return o.partie.envoyer(intentionDuGeste(etat, { type: geste.verbe, args: [...geste.args] }));
}
