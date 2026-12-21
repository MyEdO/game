/** La partie distincte d'un groupe sur la carte initiale d'une campagne. */
import { flowFromEffects, lieuDuGroupe, refusDeLancer, refusDeSauvegarde, type Coeur, refusDit } from '../noyau/index';
import type { PanneauDeLHote } from './elements';
import { jouerLeResultat, type CoupJoue, type PartieDeLHote } from './jouerLeJeu';
import type { PartieDeCampagne } from './partieDeCampagne';
import { jouerLesGestesAttendus } from './rencontre';

export function ouvrirLaPartieJoueur(campagne: PartieDeCampagne, depart: string, reprise: ReturnType<PartieDeCampagne['sauver']> | null, coeur?: Coeur) {
  const o: PartieDeLHote = { ...(reprise ? campagne.recharger(reprise) : campagne.ouvrir(1, coeur)), lignes: 0, jour: null };
  // Comme au premier tour de la carte, solder les jets des compagnies initiales avant tout recrutement.
  if (!reprise) jouerLesGestesAttendus(o, [], {}, () => null);
  const etat = o.partie.etat;
  const origine = etat().worldMap!.places.find((x) => x.id === depart)!;
  const jouer = (effets: Parameters<typeof flowFromEffects>[0], panneau: PanneauDeLHote) =>
    jouerLeResultat(o, o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }), panneau);
  return {
    o,
    depart: origine.label,
    ici: () => lieuDuGroupe(etat())?.label,
    refusDuDepart: () => refusDit(refusDeLancer(etat()), etat().catalogue),
    sauvegardable: () => !refusDeSauvegarde(etat(), 0),
    commencer(poser: (coup: CoupJoue) => void) {
      const scene = etat().campaignDoc!.scenes.find((x) => x.id === origine.scene.id)!;
      const entree = jouerLeResultat(o, o.partie.entrer({ scene }), null);
      poser(entree);
      poser(jouer([{ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: origine.id } } }] }], entree.panneau));
    },
    semaine: (panneau: PanneauDeLHote) => jouer([{ type: 'interlude', weeks: 1 }], panneau),
  };
}
