/** Le point d'entrée du projet malepierre : sa partie du noyau, dont la sauvegarde (`SaveGame`) est le seul état durable. */
import { nouvellesEntrees, ouvrirAuGroupe, rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from '../../src/hote/partie';
import { snapshotSave, type SaveGame } from '../../src/noyau';

/** Ce que le projet déclare à l'ouverture de sa partie : les héros qu'engage son groupe, une bande de 5 à 15 membres
 *  (MyEdO/game#5197, MyEdO/game#5250), aucun contenu de projet, la succession d'un patron mort, son meilleur Homme
 *  de main en Commandement, valeur d'adaptation (MyEdO/game#5276), une réserve (MyEdO/game#5474), et la richesse de
 *  départ d'une bande, 100 CO au premier membre de chaque compagnie, valeur d'adaptation (MyEdO/game#5201 § 7). Sa
 *  composition : création, carrières et PX de la 5e, combat de la 4e. MyEdO/game#5201. CRB 005 l.13 */
const JEU: JeuOuvert = {
  tailleDuGroupe: 15, formatDuContenu: null, successionDuPatron: { skill: { id: 'commandement' } }, tientUneReserve: true,
  richesseDeDepartDeCompagnie: { gold: 100, silver: 0, brass: 0 }, profilsDeCompagnie: {}, composition: { regles: { 'creation-5e': true } },
};
/** La V1 se joue en cadence automatique, sans dés fixés : « pions en automatique. Le combat manuel sera géré plus
 *  tard » (MyEdO/game#5197, point 8). */
const PILOTAGE = { cadence: 'auto', desFixes: false } as const;
/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** Une partie neuve aux dés de la graine `graine`, sous le pilotage du projet. */
export const ouvrir = (graine: number): PartieAuGroupe => ouvrirAuGroupe(nouvellesEntrees({ graine, regles: JEU.composition.regles, ...PILOTAGE }), JEU, sansPersistance);

/** La sauvegarde de la partie `o`, datée de `date`. */
export const sauver = (o: PartieAuGroupe, date: string): SaveGame => snapshotSave(o.partie.etat(), date);

/** La partie de la sauvegarde `save`, rouverte aux dés que la sauvegarde a gardés, sous le pilotage du projet. */
export const recharger = (save: SaveGame): PartieAuGroupe => rouvrirLaSauvegarde(save, JEU, sansPersistance, 0, PILOTAGE);
