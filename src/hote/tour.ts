/**
 * LE TOUR DE CAMPAGNE JOUÉ PAR L'HÔTE (MyEdO/game#5753 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.8) : l'hôte
 * envoie `resoudreLeTour` au monde, joue ses fenêtres à geste attendu jusqu'au repos, puis chaque rencontre en attente,
 * toujours la première, dans sa partie dérivée (`partieDeLaRencontre`) rouverte en cadence `auto` aux dés fixés du monde,
 * jusqu'à son issue (`jouerLeCombat`), et en rend le rapport au monde (`rendreLaRencontre`). Le monde reste la partie
 * branchée à la sortie.
 */
import {
  desFixes, effectifDeLaCompagnie, gesteDeResoudreLeTour, partieDeLaRencontre, placeById, rapportDeLaRencontre, sceneDuRegistre, snapshotSave,
  type AdversaireDuCombat, type Jeu, type RapportDeRencontre, type RefDeLieu, type ResultatDeLAppel,
} from '../noyau/index';
import { jouerLeCombat, type Pas } from './combat';
import { ErreurDeGeste, rouvrirLaSauvegarde, valider, type JeuOuvert, type PartieAuGroupe } from './partie';
import { jouerLesGestesAttendus, type EcouteDeLaRencontre } from './rencontre';
import { intentionDuGeste } from './geste';

/** Une rencontre du tour jouée dans sa partie dérivée : son lieu, son issue au camp du groupe, ses pas (rejeu `pions`) et
 *  le rapport rendu au monde. */
export interface RencontreJouee {
  lieu: RefDeLieu;
  issue: RapportDeRencontre['issue'];
  pas: Pas[];
  rapport: RapportDeRencontre;
}

/** Joue les fenêtres à geste attendu du monde `o` jusqu'au repos, depuis les résultats reçus `recus` ; lève une erreur de
 *  règle si une fenêtre y tient la main sans geste attendu. */
function jouerJusquAuRepos(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[]): void {
  const arret = jouerLesGestesAttendus(o, recus, {}, () => null);
  if ('fenetre' in arret && arret.fenetre !== null) throw new ErreurDeGeste('regle', `le monde attend la fenêtre « ${arret.fenetre} »`);
}

/** Les compagnies `camp` engagées de tous leurs membres vivants (`effectifDeLaCompagnie`). */
const engagees = (s: Jeu, camp: readonly string[]): AdversaireDuCombat[] =>
  camp.map((compagnie) => ({ compagnie, membres: effectifDeLaCompagnie(s, compagnie).flatMap((h) => (h.dead ? [] : [h.id])) }));

/** Joue dans sa partie dérivée la première rencontre en attente du monde `o`, du jeu `jeu`, et en rend le rapport au
 *  monde ; `ecoute` répond aux choix sans défaut du combat (`jouerLeCombat`). */
function jouerLaPremiereRencontre(o: PartieAuGroupe, jeu: JeuOuvert, ecoute: Omit<EcouteDeLaRencontre, 'ecouter'>): RencontreJouee {
  const monde = o.partie.etat();
  const reglage = monde.reglageDuTour;
  valider(reglage, 'aucun réglage du tour');
  const pilotage = { cadence: 'auto', desFixes: desFixes() } as const;
  const derivee = rouvrirLaSauvegarde(partieDeLaRencontre(snapshotSave(monde, new Date(0).toISOString())), jeu, () => {}, o.jetons.suivant(), pilotage);
  let rapport: RapportDeRencontre;
  let pas: Pas[];
  try {
    const s = derivee.partie.etat();
    const { lieu, camps } = s.tourDeCampagne!.rencontres[0];
    const place = s.worldMap && placeById(s.worldMap, lieu.lieu);
    const scene = place && sceneDuRegistre(place.scene.id);
    valider(scene, `aucune scène au lieu ${lieu.lieu}`);
    const entree = derivee.partie.entrer({ scene: scene!, combat: { rencontre: reglage!.rencontre, camps: { groupe: engagees(s, camps[0]), adverses: engagees(s, camps[1]) } } });
    const combat = jouerLeCombat(derivee, [entree], ecoute);
    pas = combat.pas;
    rapport = rapportDeLaRencontre(derivee.partie.etat(), combat.issue);
  } finally {
    derivee.partie.fermer();
  }
  const rendu = o.partie.rendreLaRencontre(rapport);
  if (rendu.issue === 'refusee') throw new ErreurDeGeste('regle', `rapport refusé : ${rendu.refus}`);
  jouerJusquAuRepos(o, [rendu]);
  return { lieu: rapport.lieu, issue: rapport.issue, pas, rapport };
}

/**
 * Joue un tour de campagne du monde `o`, partie du jeu `jeu` : sans rencontre en attente, envoie `resoudreLeTour` et joue
 * les fenêtres du monde à geste attendu jusqu'au repos (l'entretien du temps du tour peut ouvrir une séquence avant sa
 * clôture) ; puis chaque rencontre en attente, toujours la première (`jouerLaPremiereRencontre`), celles d'une sauvegarde
 * rouverte comprises. Rend les rencontres jouées, dans l'ordre. Lève une erreur de règle quand le tour refuse de se
 * résoudre (`gesteDeResoudreLeTour`).
 */
export function jouerLeTourDeCampagne(o: PartieAuGroupe, jeu: JeuOuvert, ecoute: Omit<EcouteDeLaRencontre, 'ecouter'> = {}): RencontreJouee[] {
  if (!o.partie.etat().tourDeCampagne?.rencontres.length) {
    const etat = o.partie.etat();
    const { geste, refus } = gesteDeResoudreLeTour(etat);
    if (refus) throw new ErreurDeGeste('regle', refus);
    jouerJusquAuRepos(o, [o.partie.envoyer(intentionDuGeste(etat, { type: geste.verbe, args: [...geste.args] }))]);
  }
  const jouees: RencontreJouee[] = [];
  while (o.partie.etat().tourDeCampagne?.rencontres.length) jouees.push(jouerLaPremiereRencontre(o, jeu, ecoute));
  return jouees;
}
