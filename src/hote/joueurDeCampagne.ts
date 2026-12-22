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
  fenetreDuJeu,
  gesteDeResoudreLeTour,
  rencontreAuxDesDuMonde,
  surfaceDesEtapes,
} from '../noyau/index';
import type { PanneauDeLHote } from './elements';
import { jouerLeJeu, jouerLeResultat, lignesSuivantes, type CoupJoue, type PartieDeLHote } from './jouerLeJeu';
import type { PartieDeCampagne } from './partieDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus, type RencontreClose } from './rencontre';
import { affaireEnAttente, jouerLaRencontreDuMonde, ouvrirLaRencontre, rendreLeRapport } from './tour';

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
    /** Résout le tour de campagne (`gesteDeResoudreLeTour`), ses fenêtres laissées au joueur ; lève son refus. MyEdO/game#7024 */
    tourSuivant(panneau: PanneauDeLHote): CoupJoue {
      const { geste, refus } = gesteDeResoudreLeTour(etat());
      if (refus) throw new Error(refus);
      return jouerLeJeu(o, { type: geste.verbe, args: [...geste.args] }, panneau);
    },
    /** Joue les fenêtres de cascade qu'aucun siège humain ne tient (`surfaceDesEtapes` : l'étape au curseur, au bilan
     *  toutes), jusqu'à la première autre fenêtre ou au repos, jamais en combat ; un coup vide quand aucune n'attend.
     *  MyEdO/game#7392 */
    sansJoueur(panneau: PanneauDeLHote): CoupJoue {
      const resultats: CoupJoue['resultats'] = [];
      jouerLesGestesAttendus(o, [], { ecouter: (r) => { resultats.push(r); } }, (s) => {
        const f = s.battle ? null : fenetreDuJeu(s);
        if (f?.cle !== 'cascade') return true;
        return surfaceDesEtapes(etat, f.etape ? [f.etape] : s.pendingCascade!.participants) === 'I' ? null : true;
      });
      return { panneau, journal: lignesSuivantes(o, resultats.flatMap((r) => r.journal)), resultats };
    },
    /** Joue la première rencontre du tour en attente (`affaireEnAttente`) : aux dés du monde (`rencontreAuxDesDuMonde`), jouée
     *  sans joueur, le coup que rend le monde ; sinon ouverte dans sa partie dérivée, que `rendre` clôt sur l'issue de
     *  son combat. `null` : aucune n'attend. MyEdO/game#7024 */
    rencontre(panneau: PanneauDeLHote): { coup: CoupJoue } | { derivee: PartieDeLHote; recus: CoupJoue['resultats']; rendre(issue: RencontreClose['issue'], panneau: PanneauDeLHote): CoupJoue } | null {
      const affaire = affaireEnAttente(etat());
      if (!affaire || !('camps' in affaire)) return null;
      if (rencontreAuxDesDuMonde(etat())) return { coup: jouerLeResultat(o, jouerLaRencontreDuMonde(o, campagne.contenu, affaire.camps, { choisir: choisirSansJoueur }).resultat, panneau) };
      const { lancement, ...derivee } = ouvrirLaRencontre(o, campagne.contenu);
      return {
        derivee: { ...derivee, lignes: 0, jour: null }, recus: [lancement],
        rendre: (issue, alors) => jouerLeResultat(o, rendreLeRapport(o, derivee, issue).resultat, alors),
      };
    },
  };
}
