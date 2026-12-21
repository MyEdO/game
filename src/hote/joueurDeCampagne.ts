/** La partie distincte d'un groupe sur la carte initiale d'une campagne. */
import {
  entreeDe,
  flowFromEffects,
  fxDuLieu,
  lieuDuGroupe,
  meteoDuLieu,
  MINUTES_PER_DAY,
  refusDeLancer,
  refusDeSauvegarde,
  type Catalogue,
  type Coeur,
  type FxDuLieu,
  type MeteoDuLieu,
  refusDit,
} from '../noyau/index';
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
  let ciel: { catalogue: Catalogue; meteo: MeteoDuLieu; instant: { minute: number; fx: FxDuLieu; libelle?: string } } | undefined;
  const jouer = (effets: Parameters<typeof flowFromEffects>[0], panneau: PanneauDeLHote) =>
    jouerLeResultat(o, o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }), panneau);
  return {
    o,
    depart: origine.label,
    ici: () => lieuDuGroupe(etat())?.label,
    lieu: () => lieuDuGroupe(etat())?.id,
    climat() {
      const jeu = etat(), meteo = meteoDuLieu(jeu);
      const minute = jeu.gameTime % MINUTES_PER_DAY;
      if (!ciel || ciel.catalogue !== jeu.catalogue || ciel.meteo.temps !== meteo.temps || ciel.meteo.visibilite !== meteo.visibilite) {
        const fx = fxDuLieu(meteo, jeu.catalogue);
        const temps = entreeDe('weatherConditions', meteo.temps, jeu.catalogue)?.label;
        const visibilite = jeu.catalogue['sea-weather.json']?.visibilites.find((v) => v.id === meteo.visibilite)?.label;
        const libelle = [temps, visibilite].filter(Boolean).join(' · ') || undefined;
        ciel = { catalogue: jeu.catalogue, meteo, instant: { minute, fx, libelle } };
      } else if (ciel.instant.minute !== minute) ciel.instant = { ...ciel.instant, minute };
      return ciel.instant;
    },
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
