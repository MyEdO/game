/**
 * LE TOUR DE CAMPAGNE JOUÉ PAR L'HÔTE (MyEdO/game#5753 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.8) : l'hôte
 * joue les fenêtres à geste attendu restées en attente, envoie `resoudreLeTour` au monde, joue ses fenêtres jusqu'au
 * repos, puis chaque rencontre en attente, toujours la première, dans sa partie dérivée (`partieDeLaRencontre`) rouverte
 * en cadence `auto` aux dés fixés du monde, jusqu'à son issue (`jouerLeCombat`), et en rend le rapport au monde
 * (`rendreLaRencontre`). Le monde reste la partie branchée à la sortie. Les lignes de journal de chaque appel du monde
 * se recueillent pour la chronique (§ 3.16).
 */
import {
  desFixes, gesteDeResoudreLeTour, membresDebout, ouDeLaRencontre, partieDeLaRencontre, placeById, rapportDeLaRencontre, sceneDuRegistre, snapshotSave,
  type AdversaireDuCombat, type EntreeDuJournal, type Jeu, type OuDeLaRencontre, type RapportDeRencontre, type RencontreDuTour, type ResultatDeLAppel,
} from '../noyau/index';
import { jouerLeCombat, type IssueDuCombat } from './combat';
import type { Livre } from '../data/schemas/catalogue/composition';
import { ErreurDeGeste, rouvrirLaSauvegarde, valider, type JeuOuvert, type PartieAuGroupe } from './partie';
import { jouerLesGestesAttendus, type EcouteDeLaRencontre } from './rencontre';
import { intentionDuGeste } from './geste';

/** Une rencontre du tour jouée dans sa partie dérivée : où elle se tient, ses deux camps, le combat tel que
 *  `jouerLeCombat` l'a rendu (son issue au camp du groupe, ses pas pour le rejeu `pions`) et le rapport rendu au monde. */
export type RencontreJouee = OuDeLaRencontre & {
  camps: RencontreDuTour['camps'];
  combat: IssueDuCombat;
  rapport: RapportDeRencontre;
};

/** Un tour de campagne joué : ses rencontres, dans l'ordre, et les entrées du journal que chaque appel du monde a
 *  écrites (`ResultatDeLAppel.journal`), dans l'ordre des appels. */
export interface TourJoue {
  rencontres: RencontreJouee[];
  journal: EntreeDuJournal[];
}

/** Joue les fenêtres à geste attendu du monde `o` jusqu'au repos, depuis les résultats reçus `recus`, et verse à `journal`
 *  les entrées de chaque résultat que la boucle reçoit, `recus` compris ; lève une erreur de règle si une fenêtre y tient
 *  la main sans geste attendu. */
function jouerJusquAuRepos(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[], journal: EntreeDuJournal[]): void {
  const ecouter = (r: ResultatDeLAppel) => journal.push(...r.journal.flatMap((l) => (l.de === 'journal' ? [l.entree] : [])));
  const arret = jouerLesGestesAttendus(o, recus, { ecouter }, () => null);
  if ('fenetre' in arret && arret.fenetre !== null) throw new ErreurDeGeste('regle', `le monde attend la fenêtre « ${arret.fenetre} »`);
}

/** Les compagnies `camp` engagées de tous leurs membres debout (`membresDebout`). MyEdO/game#6081 */
const engagees = (s: Jeu, camp: readonly string[]): AdversaireDuCombat[] =>
  camp.map((compagnie) => ({ compagnie, membres: membresDebout(s, compagnie).map((h) => h.id) }));

/** Joue dans sa partie dérivée la première rencontre en attente du monde `o`, du jeu `jeu`, sur la scène de son lieu, ou
 *  sur la scène de route du réglage pour une rencontre en chemin (`ReglageDuTour.sceneDeRoute`), et en rend le rapport au
 *  monde, dont les entrées du journal vont à `journal` ; `ecoute` répond aux choix sans défaut du combat (`jouerLeCombat`). */
function jouerLaPremiereRencontre(o: PartieAuGroupe, jeu: JeuOuvert<Livre>, ecoute: Omit<EcouteDeLaRencontre, 'ecouter'>, journal: EntreeDuJournal[]): RencontreJouee {
  const monde = o.partie.etat();
  const reglage = monde.reglageDuTour;
  valider(reglage, 'aucun réglage du tour');
  const pilotage = { cadence: 'auto', desFixes: desFixes() } as const;
  const derivee = rouvrirLaSauvegarde(partieDeLaRencontre(snapshotSave(monde, new Date(0).toISOString())), jeu, () => {}, o.jetons.suivant(), pilotage);
  const s = derivee.partie.etat();
  const rencontre = s.tourDeCampagne!.rencontres[0];
  const { camps } = rencontre;
  let rapport: RapportDeRencontre;
  let combat: IssueDuCombat;
  try {
    const idDeScene = 'route' in rencontre ? reglage!.sceneDeRoute : s.worldMap && placeById(s.worldMap, rencontre.lieu.lieu)?.scene.id;
    const scene = idDeScene ? sceneDuRegistre(idDeScene) : undefined;
    valider(scene, `aucune scène ${'route' in rencontre ? `de route ${idDeScene}` : `au lieu ${rencontre.lieu.lieu}`}`);
    const entree = derivee.partie.entrer({ scene: scene!, combat: { rencontre: reglage!.rencontre, camps: { groupe: engagees(s, camps[0]), adverses: engagees(s, camps[1]) } } });
    combat = jouerLeCombat(derivee, [entree], ecoute);
    rapport = rapportDeLaRencontre(derivee.partie.etat(), combat.issue);
  } finally {
    derivee.partie.fermer();
  }
  const rendu = o.partie.rendreLaRencontre(rapport);
  if (rendu.issue === 'refusee') throw new ErreurDeGeste('regle', `rapport refusé : ${rendu.refus}`);
  jouerJusquAuRepos(o, [rendu], journal);
  return { ...ouDeLaRencontre(rapport), camps, combat, rapport };
}

/**
 * Joue un tour de campagne du monde `o`, partie du jeu `jeu` : joue d'abord les fenêtres du monde à geste attendu
 * jusqu'au repos (une séquence restée en attente, ouverte à l'ouverture ou entre deux tours) ; puis, sans rencontre en
 * attente, envoie `resoudreLeTour` et joue de même ses fenêtres (l'entretien du temps du tour peut ouvrir une séquence
 * avant sa clôture) ; puis chaque rencontre en attente, toujours la première (`jouerLaPremiereRencontre`), celles d'une
 * sauvegarde rouverte comprises. Rend les rencontres jouées, dans l'ordre, et le journal de ses appels au monde
 * (`TourJoue`). Lève une erreur de règle quand une fenêtre tient la main sans geste attendu (`jouerJusquAuRepos`) ou que
 * le tour refuse de se résoudre (`gesteDeResoudreLeTour`).
 */
export function jouerLeTourDeCampagne(o: PartieAuGroupe, jeu: JeuOuvert<Livre>, ecoute: Omit<EcouteDeLaRencontre, 'ecouter'> = {}): TourJoue {
  const journal: EntreeDuJournal[] = [];
  jouerJusquAuRepos(o, [], journal);
  if (!o.partie.etat().tourDeCampagne?.rencontres.length) {
    const etat = o.partie.etat();
    const { geste, refus } = gesteDeResoudreLeTour(etat);
    if (refus) throw new ErreurDeGeste('regle', refus);
    jouerJusquAuRepos(o, [o.partie.envoyer(intentionDuGeste(etat, { type: geste.verbe, args: [...geste.args] }))], journal);
  }
  const rencontres: RencontreJouee[] = [];
  while (o.partie.etat().tourDeCampagne?.rencontres.length) rencontres.push(jouerLaPremiereRencontre(o, jeu, ecoute, journal));
  return { rencontres, journal };
}
