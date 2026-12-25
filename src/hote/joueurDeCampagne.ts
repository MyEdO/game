/** La partie distincte d'un groupe sur la carte initiale d'une campagne. */
import {
  entreeDe,
  flowFromEffects,
  fxDuLieu,
  lieuDuGroupe,
  meteoDuLieu,
  MINUTES_PER_DAY,
  refusDeLancer,
  type Catalogue,
  type Coeur,
  type FxDuLieu,
  type MeteoDuLieu,
  fenetreDuJeu,
  gesteDeResoudreLeTour,
  rencontreAuxDesDuMonde,
  surfaceDesEtapes,
  employeurDuGroupe,
  humanizeRefus,
} from '../noyau/index';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { PanneauDeLHote } from './elements';
import { jouerLAppel } from './geste';
import { jouerLeResultat, lignesSuivantes, resultatParReprise, type CoupJoue, type PartieDeLHote } from './jouerLeJeu';
import type { PartieDeCampagne } from './partieDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus, rencontreParReprise, type RencontreClose } from './rencontre';
import { sauvegardable } from './sauvegardes';
import { affaireEnAttente, ouvrirLaRencontre, rencontreDuMonde, rendreLeRapport } from './tour';

/** Une affaire du tour ouverte dans sa partie dérivée, et les résultats de son ouverture : une rencontre, ou la visite du
 *  site `visite`. MyEdO/game#7024 */
export type AffaireOuverte = { derivee: PartieDeLHote; recus: CoupJoue['resultats'] } & (
  | { visite: null; rendre(issue: RencontreClose['issue'], panneau: PanneauDeLHote): CoupJoue }
  | { visite: IdDeLieu; rendre(panneau: PanneauDeLHote): CoupJoue }
);

/** Le groupe à la table `o` : le nom du lieu où il se tient (`ici`, absent en route), et la compagnie qui l'emploie. */
export function groupeALaTable(o: PartieDeLHote) {
  const s = o.partie.etat();
  return { ici: lieuDuGroupe(s)?.label, employeur: employeurDuGroupe(s) };
}

/** La partie du joueur au lieu `depart` : neuve à la graine `de`, au cœur `coeur`, ou reprise de la sauvegarde `de`. */
export function ouvrirLaPartieJoueur(campagne: PartieDeCampagne, depart: string, de: number | ReturnType<PartieDeCampagne['sauver']>, coeur?: Coeur) {
  const neuve = typeof de === 'number';
  const o: PartieDeLHote = { ...(neuve ? campagne.ouvrir(de, coeur) : campagne.recharger(de)), lignes: 0, jour: null };
  // Comme au premier tour de la carte, solder les jets des compagnies initiales avant tout recrutement.
  if (neuve) jouerLesGestesAttendus(o, [], {}, () => null);
  const etat = o.partie.etat;
  const origine = etat().worldMap!.places.find((x) => x.id === depart)!;
  let ciel: { catalogue: Catalogue; meteo: MeteoDuLieu; instant: { minute: number; fx: FxDuLieu; libelle?: string } } | undefined;
  const jouer = (effets: Parameters<typeof flowFromEffects>[0], panneau: PanneauDeLHote) =>
    jouerLeResultat(o, o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }), panneau);
  /** La rencontre en attente, aux dés du monde, que personne ne voit : ses pas non relevés, elle cède à chaque reprise
   *  (`rencontreParReprise`), puis rend le coup du monde. MyEdO/game#7689 */
  function* rencontreSansJoueur(panneau: PanneauDeLHote): Generator<void, CoupJoue> {
    const { resultat } = yield* rencontreDuMonde(o, campagne.contenu, (derivee, recus) => rencontreParReprise(derivee, recus, { choisir: choisirSansJoueur }));
    return yield* resultatParReprise(o, resultat, panneau);
  }
  return {
    o,
    depart: origine.label,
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
    refusDuDepart: () => humanizeRefus(refusDeLancer(etat()), etat().catalogue),
    sauvegardable: () => sauvegardable(etat()),
    commencer(poser: (coup: CoupJoue) => void) {
      const scene = etat().campaignDoc!.scenes.find((x) => x.id === origine.scene.id)!;
      const entree = jouerLeResultat(o, o.partie.entrer({ scene }), null);
      poser(entree);
      poser(jouer([{ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: origine.id } } }] }], entree.panneau));
    },
    semaine: (panneau: PanneauDeLHote) => jouer([{ type: 'interlude', weeks: 1 }], panneau),
    /** Résout le tour de campagne (`gesteDeResoudreLeTour`), ses fenêtres laissées au joueur, et cède à chaque
     *  reprise de l'horloge (`resultatParReprise`) ; lève son refus. MyEdO/game#7024 ; MyEdO/game#5982 */
    *tourSuivant(panneau: PanneauDeLHote): Generator<void, CoupJoue> {
      const { geste, refus } = gesteDeResoudreLeTour(etat());
      if (refus) throw new Error(humanizeRefus(refus, etat().catalogue));
      return yield* resultatParReprise(o, jouerLAppel(o.partie, { type: geste.verbe, args: [...geste.args] }), panneau);
    },
    /** Joue les fenêtres de cascade qu'aucun siège humain ne tient à la table `t`, le monde ou une visite (`surfaceDesEtapes` :
     *  l'étape au curseur, au bilan toutes), jusqu'à la première autre fenêtre ou au repos, jamais en combat ; un coup vide
     *  quand aucune n'attend. MyEdO/game#7392 */
    sansJoueur(panneau: PanneauDeLHote, t = o): CoupJoue {
      const resultats: CoupJoue['resultats'] = [];
      jouerLesGestesAttendus(t, [], { ecouter: (r) => { resultats.push(r); }, choisir: choisirSansJoueur }, (s) => {
        const f = s.battle ? null : fenetreDuJeu(s);
        if (f?.cle !== 'cascade') return true;
        return surfaceDesEtapes(t.partie.etat, f.etape ? [f.etape] : s.pendingCascade!.participants) === 'I' ? null : true;
      });
      return { panneau, journal: lignesSuivantes(t, resultats.flatMap((r) => r.journal)), resultats };
    },
    /** Joue la première affaire du tour en attente (`affaireEnAttente`) : une rencontre aux dés du monde
     *  (`rencontreAuxDesDuMonde`), le travail qui la joue sans joueur et rend le coup du monde ; sinon ouverte dans sa partie dérivée, que
     *  `rendre` clôt : une rencontre, sur l'issue de son combat, la visite d'un site, sans issue. `null` : aucune n'attend.
     *  MyEdO/game#7024 */
    affaire(panneau: PanneauDeLHote): { sansJoueur: Generator<void, CoupJoue> } | AffaireOuverte | null {
      const affaire = affaireEnAttente(etat());
      if (!affaire) return null;
      if ('visite' in affaire) {
        const { lancement, ...derivee } = ouvrirLaRencontre(o, campagne.contenu);
        return { visite: affaire.lieu.lieu, derivee: { ...derivee, lignes: 0, jour: null }, recus: [lancement], rendre: (alors) => jouerLeResultat(o, rendreLeRapport(o, derivee).resultat, alors) };
      }
      if (rencontreAuxDesDuMonde(etat())) return { sansJoueur: rencontreSansJoueur(panneau) };
      const { lancement, ...derivee } = ouvrirLaRencontre(o, campagne.contenu);
      return {
        visite: null, derivee: { ...derivee, lignes: 0, jour: null }, recus: [lancement],
        rendre: (issue, alors) => jouerLeResultat(o, rendreLeRapport(o, derivee, issue).resultat, alors),
      };
    },
  };
}
