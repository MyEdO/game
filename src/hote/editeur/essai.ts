/** L'essai de la scène éditée, sous le jeu de son projet : la partie que l'éditeur en ouvre. MyEdO/game#5004, MyEdO/game#8123 */
import { buildHero, campagneDuPaquet, essaiDeLaScene, projetEdite, type SessionDEdition } from '../../noyau/index';
import { leverLeHeros } from '../herosPrets';
import { ErreurDeGeste, type JeuOuvert, type PartieAuGroupe } from '../partie';
import { partieDeCampagne, type PartieDeCampagne } from '../partieDeCampagne';
import type { Livre } from '../../data/schemas/catalogue/composition';

/** Les héros qui jouent un essai. */
const TAILLE_DU_GROUPE = 4;

/** La partie de la scène éditée de `s` sous le jeu `jeu` de son projet, aux dés de la graine `graine`, jouée par des
 *  personnages que la création tire, telle qu'une page la reprend : le jeu de campagne qui la joue et sa sauvegarde, prise
 *  à l'entrée de la scène ; ou le refus de la porte, de la carte éditée ou des compagnies qu'elle lève. */
export function partieDeLEssai(s: SessionDEdition, jeu: JeuOuvert<Livre>, graine: number): { ok: true; campagne: PartieDeCampagne; reprise: ReturnType<PartieDeCampagne['sauver']> } | { ok: false; refus: string } {
  const essai = essaiDeLaScene(s);
  if (!essai.ok) return essai;
  const editee = campagneDuPaquet(projetEdite(s), 'essai', s.catalogue);
  const campagne = partieDeCampagne(editee, { ...jeu, id: 'essai', campagnes: [editee], scenarios: [] }, undefined, s.catalogue);
  let o: PartieAuGroupe;
  try {
    o = campagne.ouvrir(graine);
  } catch (e) {
    if (!(e instanceof ErreurDeGeste)) throw e;
    return { ok: false, refus: e.message };
  }
  const { forgerUnId, catalogue } = o.partie.etat();
  const groupe = Array.from({ length: TAILLE_DU_GROUPE }, () => buildHero(leverLeHeros(o.partie, o.partie.tirerUnBrouillon()), forgerUnId, undefined, catalogue));
  o.partie.lancer(essai.valeur(groupe));
  const reprise = campagne.sauver(o, new Date().toISOString());
  o.partie.fermer();
  return { ok: true, campagne, reprise };
}
