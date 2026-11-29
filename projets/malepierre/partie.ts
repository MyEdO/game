/** Le point d'entrée du projet malepierre : sa partie du noyau, dont la sauvegarde (`SaveGame`) est le seul état durable. */
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type PartieAuGroupe } from '../../src/hote/partie';
import { snapshotSave, type SaveGame } from '../../src/noyau';

/** Le nombre de héros qu'engage une partie du projet : une bande de 5 à 15 membres. MyEdO/game#5197, MyEdO/game#5250 */
const TAILLE_DU_GROUPE = 15;
/** Les règles maison du projet : création, carrières et PX de la 5e, combat de la 4e. MyEdO/game#5201. CRB 005 l.13 */
const REGLES = { 'creation-5e': true };
/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** Une partie neuve aux dés de la graine `graine`. */
export const ouvrir = (graine: number): PartieAuGroupe => ouvrirAuGroupe(entreesDuJeu(graine, REGLES), TAILLE_DU_GROUPE, sansPersistance);

/** La sauvegarde de la partie `o`, datée de `date`. */
export const sauver = (o: PartieAuGroupe, date: string): SaveGame => snapshotSave(o.partie.etat(), date, REGLES);

/** La partie de la sauvegarde `save`, rouverte aux dés que la sauvegarde a gardés. */
export const recharger = (save: SaveGame): PartieAuGroupe => rouvrirLaSauvegarde(save, TAILLE_DU_GROUPE, sansPersistance);
