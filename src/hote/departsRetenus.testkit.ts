/** Les départs retenus d'un jeu de campagne : sa partie neuve ne se bâtit qu'une fois par graine, règles, cœur, factions, niveau et préférences, tous
 *  les workers d'un lancement ensemble (`partageSurDisque`) ; chaque ouverture suivante la relit de sa sauvegarde, vingt fois plus
 *  vite. MyEdO/game#5041 */
import { createHash } from 'node:crypto';
import { bibliothequeAuSeed } from '../data/versionDataset';
import { type SaveGame } from '../noyau/index';
import { paquetDisqueDuJeu } from '../noyau/campagneLivree';
import { partageSurDisque } from './partageSurDisque.testkit';
import { entreesDuJeu } from './partie';
import type { PartieDeCampagne } from './partieDeCampagne';

type Ouvrir = PartieDeCampagne['ouvrir'];
/** Combien de départs une campagne retient, le moins récemment ouvert oublié d'abord. */
const RETENUS = 8;
/** L'empreinte de tout ce que la campagne déclare à ses parties, son paquet compris, ses fonctions par leur source. */
const empreinteDe = ({ contenu, depart }: PartieDeCampagne): string =>
  createHash('sha256').update(JSON.stringify([contenu, depart, paquetDisqueDuJeu(depart.campagne)], (_cle, v: unknown) => (typeof v === 'function' ? String(v) : v))).digest('hex');
const ouvreurs = new WeakMap<PartieDeCampagne, Ouvrir>();

/** L'ouverture de la campagne `campagne` sur ses départs retenus, la même à chaque appel. */
export function ouvrirAuDepartRetenu(campagne: PartieDeCampagne): Ouvrir {
  const tenu = ouvreurs.get(campagne);
  if (tenu) return tenu;
  const { ouvrir, recharger, sauver } = campagne;
  const departs = new Map<string, SaveGame>();
  const partage = partageSurDisque('departs');
  let empreinte: string | undefined;
  /** Le paquet de la campagne, que tous ses départs portent. */
  let paquet: SaveGame['data']['campaignDoc'] | undefined;
  const auDepart: Ouvrir = (graine, { persisterLeHeros, ...options } = {}) => {
    const cle = JSON.stringify([entreesDuJeu(graine, options.regles ?? {}, options.coeur), options.humaines, options.niveau]);
    const partagee = partage && bibliothequeAuSeed() ? `${(empreinte ??= empreinteDe(campagne))}/${cle}` : undefined;
    let depart = departs.get(cle);
    if (!depart) {
      let texte = partagee && partage!.lire(partagee);
      if (!texte) {
        const neuve = ouvrir(graine, options);
        texte = JSON.stringify(sauver(neuve, '2026-01-01T00:00:00.000Z'));
        neuve.partie.fermer();
        if (partagee) partage!.poser(partagee, texte);
      }
      depart = JSON.parse(texte) as SaveGame;
      depart.data.campaignDoc = paquet ??= depart.data.campaignDoc;
    }
    departs.delete(cle);
    departs.set(cle, depart);
    if (departs.size > RETENUS) departs.delete(departs.keys().next().value!);
    return recharger(depart, persisterLeHeros);
  };
  ouvreurs.set(campagne, auDepart);
  return auDepart;
}
