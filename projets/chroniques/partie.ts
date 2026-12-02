/** Le point d'entrée du projet chroniques : sa partie du noyau, dont la sauvegarde (`SaveGame`) est le seul état durable. */
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from '../../src/hote/partie';
import { snapshotSave, type SaveGame } from '../../src/noyau';

/** Ce que le projet déclare à l'ouverture de sa partie : les héros qu'engage son groupe, aucun contenu de projet, aucune succession de patron, aucune réserve, et aucune richesse de départ de compagnie. */
const JEU: JeuOuvert = { tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, tientUneReserve: false, richesseDeDepartDeCompagnie: null };
/** Les règles maison du projet. */
const REGLES = {};
/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** Une partie neuve aux dés de la graine `graine`. */
export const ouvrir = (graine: number): PartieAuGroupe => ouvrirAuGroupe(entreesDuJeu(graine, REGLES), JEU, sansPersistance);

/** La sauvegarde de la partie `o`, datée de `date`. */
export const sauver = (o: PartieAuGroupe, date: string): SaveGame => snapshotSave(o.partie.etat(), date);

/** La partie de la sauvegarde `save`, rouverte aux dés que la sauvegarde a gardés. */
export const recharger = (save: SaveGame): PartieAuGroupe => rouvrirLaSauvegarde(save, JEU, sansPersistance);
