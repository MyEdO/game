/** La partie distincte d'un groupe sur la carte initiale d'une campagne. */
import {
  fenetreDuJeu,
  flowFromEffects,
  gesteDeResoudreLeTour,
  lieuDuGroupe,
  refusDeLancer,
  refusDeSauvegarde,
  rencontreAuxDesDuMonde,
  type Coeur,
  humanizeRefus,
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
  const jouer = (effets: Parameters<typeof flowFromEffects>[0], panneau: PanneauDeLHote) =>
    jouerLeResultat(o, o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }), panneau);
  return {
    o,
    depart: origine.label,
    ici: () => lieuDuGroupe(etat())?.label,
    refusDuDepart: () => humanizeRefus(refusDeLancer(etat()), etat().catalogue),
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
      if (refus) throw new Error(humanizeRefus(refus, etat().catalogue));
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
