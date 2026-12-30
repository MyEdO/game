/** Les départs retenus d'un jeu de campagne : sa partie neuve ne se bâtit qu'une fois par graine, cœur, factions, niveau et préférences ; chaque
 *  ouverture suivante la relit de sa sauvegarde, vingt fois plus vite. MyEdO/game#5041 */
import { entreesDuJeu } from './partie';
import type { PartieDeCampagne } from './partieDeCampagne';

type Ouvrir = PartieDeCampagne['ouvrir'];
/** Combien de départs une campagne retient, le moins récemment ouvert oublié d'abord. */
const RETENUS = 8;
const ouvreurs = new WeakMap<PartieDeCampagne, Ouvrir>();

/** L'ouverture de la campagne `campagne` sur ses départs retenus, la même à chaque appel. */
export function ouvrirAuDepartRetenu(campagne: PartieDeCampagne): Ouvrir {
  const tenu = ouvreurs.get(campagne);
  if (tenu) return tenu;
  const { ouvrir, recharger, sauver } = campagne;
  const departs = new Map<string, string>();
  const auDepart: Ouvrir = (graine, coeur, humaines, niveau, persisterLeHeros) => {
    const cle = JSON.stringify([entreesDuJeu(graine, {}, coeur), humaines, niveau]);
    let depart = departs.get(cle);
    if (depart === undefined) {
      const neuve = ouvrir(graine, coeur, humaines, niveau);
      depart = JSON.stringify(sauver(neuve, '2026-01-01T00:00:00.000Z'));
      neuve.partie.fermer();
    }
    departs.delete(cle);
    departs.set(cle, depart);
    if (departs.size > RETENUS) departs.delete(departs.keys().next().value!);
    return recharger(JSON.parse(depart), persisterLeHeros);
  };
  ouvreurs.set(campagne, auDepart);
  return auDepart;
}
