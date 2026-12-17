/**
 * LE TOUR DE CAMPAGNE JOUÉ PAR L'HÔTE (MyEdO/game#5753 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.8) : l'hôte
 * joue les fenêtres à geste attendu restées en attente, envoie `resoudreLeTour` au monde, joue ses fenêtres jusqu'au
 * repos, puis chaque rencontre en attente, toujours la première : il l'ouvre dans sa partie dérivée (`ouvrirLaRencontre`),
 * la joue jusqu'à son issue (`jouerLeCombat`), et en rend le rapport au monde (`rendreLaRencontreJouee`) ; il s'arrête sur
 * une visite en attente, que l'appelant ouvre et joue en scène (MyEdO/game#7015). Le monde reste la partie branchée à la
 * sortie. Les lignes de journal de chaque appel du monde se recueillent pour la chronique
 * (§ 3.16). MyEdO/game#5221, plan du lot B § « Hôte du tour »
 */
import {
  desFixes, gesteDeResoudreLeTour, membresDebout, ouDeLaRencontre, partieDeLaRencontre, plateauDeLaRencontre, rapportDeLaRencontre, refusDeLaRencontreDistante,
  rencontreAuxDesDuMonde, sceneAuteurDuRegistre, snapshotSave,
  type AdversaireDuCombat, type EntreeDuJournal, type Jeu, type OuDeLaRencontre, type RapportDeRencontre, type RencontreDuTour, type ResultatDeLAppel,
} from '../noyau/index';
import { jouerLeCombat, type IssueDuCombat } from './combat';
import type { Livre } from '../data/schemas/catalogue/composition';
import { garanti } from '../lib/garanti';
import { ErreurDeGeste, rouvrirLaSauvegarde, valider, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from './partie';
import { jouerLesGestesAttendus, type EcouteDeLaRencontre } from './rencontre';
import { intentionDuGeste } from './geste';

/** Une rencontre du tour jouée dans sa partie dérivée : où elle se tient, ses deux camps, le combat tel que
 *  `jouerLeCombat` l'a rendu (son issue au camp du groupe, ses pas, que l'écran de combat des `pions` revoit) et le
 *  rapport rendu au monde. */
export type RencontreJouee = OuDeLaRencontre & {
  camps: Extract<RencontreDuTour, { camps: unknown }>['camps'];
  combat: IssueDuCombat;
  rapport: Extract<RapportDeRencontre, { issue: unknown }>;
};

/** Un tour de campagne joué : ses rencontres, dans l'ordre, et les entrées du journal que chaque appel du monde a
 *  écrites (`ResultatDeLAppel.journal`), dans l'ordre des appels. */
export interface TourJoue {
  rencontres: RencontreJouee[];
  journal: EntreeDuJournal[];
}

/** Joue les fenêtres à geste attendu du monde `o` jusqu'au repos, depuis les résultats reçus `recus`, et verse à `journal`
 *  les entrées de chaque résultat que la boucle reçoit, `recus` compris ; lève une erreur de règle si une fenêtre autre
 *  que l'écran du lieu, où le tour se résout, y tient la main sans geste attendu. MyEdO/game#5221 */
function jouerJusquAuRepos(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[], journal: EntreeDuJournal[]): void {
  const ecouter = (r: ResultatDeLAppel) => journal.push(...r.journal.flatMap((l) => (l.de === 'journal' ? [l.entree] : [])));
  const arret = jouerLesGestesAttendus(o, recus, { ecouter }, () => null);
  if ('fenetre' in arret && arret.fenetre !== null && arret.fenetre !== 'ecranDuLieu') throw new ErreurDeGeste('regle', `le monde attend la fenêtre « ${arret.fenetre} »`);
}

/** Les compagnies `camp` engagées de tous leurs membres debout (`membresDebout`). MyEdO/game#6081 */
const engagees = (s: Jeu, camp: readonly string[]): AdversaireDuCombat[] =>
  camp.map((compagnie) => ({ compagnie, membres: membresDebout(s, compagnie).map((h) => h.id) }));

/** Ouvre dans sa partie dérivée (`partieDeLaRencontre`) la première affaire en attente du monde `o`, du jeu `jeu`, et
 *  l'y fait entrer sur son plateau (`plateauDeLaRencontre`) : une rencontre, ses camps engagés de tous leurs membres debout
 *  (`engagees`) ; une visite, à la scène de son lieu, sans combat (MyEdO/game#7015) : la partie dérivée, branchée, et le
 *  résultat de cette entrée (`PartieOuverte.lancement`). Elle porte le
 *  réseau du monde, sièges et compagnies attribuées compris, et se joue en `auto` aux dés du monde quand
 *  `rencontreAuxDesDuMonde`, sinon à la cadence de la table. Lève une erreur de règle quand la rencontre attend un siège
 *  distant (`refusDeLaRencontreDistante`). MyEdO/game#5221, plan du lot B § « Hôte du tour », § « Siège distant (G6) » */
export function ouvrirLaRencontre(o: PartieAuGroupe, jeu: JeuOuvert<Livre>): PartieOuverte {
  const monde = o.partie.etat();
  const refus = refusDeLaRencontreDistante(monde);
  if (refus) throw new ErreurDeGeste('regle', refus);
  const pilotage = rencontreAuxDesDuMonde(monde) ? { cadence: 'auto', desFixes: desFixes() } as const : undefined;
  const derivee = rouvrirLaSauvegarde(partieDeLaRencontre(snapshotSave(monde, new Date(0).toISOString())), jeu, () => {}, o.jetons.suivant(), pilotage);
  try {
    derivee.partie.etat().poserLeReseau(monde.net);
    const s = derivee.partie.etat();
    const rencontre = s.tourDeCampagne!.rencontres[0];
    const plateau = plateauDeLaRencontre(s, rencontre);
    const scene = sceneAuteurDuRegistre(plateau.scene);
    valider(scene, `aucune scène ${plateau.scene}`);
    const lancement = derivee.partie.entrer('visite' in rencontre ? { scene: scene! } : {
      scene: scene!,
      combat: { rencontre: garanti(plateau.rencontre, plateau.scene, 'rencontre du plateau'), camps: { groupe: engagees(s, rencontre.camps[0]), adverses: engagees(s, rencontre.camps[1]) } },
    });
    return { ...derivee, lancement };
  } catch (erreur) {
    derivee.partie.fermer();
    throw erreur;
  }
}

/** Rend au monde `o` le rapport de l'affaire jouée dans la partie dérivée `derivee` (`ouvrirLaRencontre`), d'une rencontre
 *  d'issue `issue`, d'une visite sans issue (`rapportDeLaRencontre`, MyEdO/game#7015), la partie dérivée fermée, puis joue
 *  les fenêtres du monde jusqu'au repos : le rapport rendu et les entrées du journal de ces appels au monde. Lève une
 *  erreur de règle si le monde refuse le rapport. MyEdO/game#5221, plan du lot B § « Hôte du tour » */
export function rendreLaRencontreJouee(o: PartieAuGroupe, derivee: PartieAuGroupe, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue']): { rapport: Extract<RapportDeRencontre, { issue: unknown }>; journal: EntreeDuJournal[] };
export function rendreLaRencontreJouee(o: PartieAuGroupe, derivee: PartieAuGroupe): { rapport: RapportDeRencontre; journal: EntreeDuJournal[] };
export function rendreLaRencontreJouee(o: PartieAuGroupe, derivee: PartieAuGroupe, issue?: Extract<RapportDeRencontre, { issue: unknown }>['issue']): { rapport: RapportDeRencontre; journal: EntreeDuJournal[] } {
  let rapport: RapportDeRencontre;
  try {
    rapport = issue === undefined ? rapportDeLaRencontre(derivee.partie.etat()) : rapportDeLaRencontre(derivee.partie.etat(), issue);
  } finally {
    derivee.partie.fermer();
  }
  const rendu = o.partie.rendreLaRencontre(rapport);
  if (rendu.issue === 'refusee') throw new ErreurDeGeste('regle', `rapport refusé : ${rendu.refus}`);
  const journal: EntreeDuJournal[] = [];
  jouerJusquAuRepos(o, [rendu], journal);
  return { rapport, journal };
}

/** Joue la première rencontre en attente du monde `o`, du jeu `jeu`, de camps `camps` : ouverte dans sa partie dérivée
 *  (`ouvrirLaRencontre`), jouée jusqu'à son issue (`jouerLeCombat`, `ecoute` répond aux choix sans défaut), son rapport
 *  rendu au monde (`rendreLaRencontreJouee`), dont les entrées du journal vont à `journal`. */
function jouerLaPremiereRencontre(o: PartieAuGroupe, jeu: JeuOuvert<Livre>, camps: RencontreJouee['camps'], ecoute: Omit<EcouteDeLaRencontre, 'ecouter'>, journal: EntreeDuJournal[]): RencontreJouee {
  const derivee = ouvrirLaRencontre(o, jeu);
  let combat: IssueDuCombat;
  try {
    combat = jouerLeCombat(derivee, [derivee.lancement], ecoute);
  } catch (erreur) {
    derivee.partie.fermer();
    throw erreur;
  }
  const rendue = rendreLaRencontreJouee(o, derivee, combat.issue);
  journal.push(...rendue.journal);
  return { ...ouDeLaRencontre(rendue.rapport), camps, combat, rapport: rendue.rapport };
}

/**
 * Joue un tour de campagne du monde `o`, partie du jeu `jeu` : joue d'abord les fenêtres du monde à geste attendu
 * jusqu'au repos (une séquence restée en attente, ouverte à l'ouverture ou entre deux tours) ; puis, sans rencontre en
 * attente, envoie `resoudreLeTour` et joue de même ses fenêtres (l'entretien du temps du tour peut ouvrir une séquence
 * avant sa clôture) ; puis chaque rencontre en attente, toujours la première (`jouerLaPremiereRencontre`), celles d'une
 * sauvegarde rouverte comprises, jusqu'à une visite en attente, qu'il laisse à l'appelant, jamais au combat
 * (MyEdO/game#7015). Rend les rencontres jouées, dans l'ordre, et le journal de ses appels au monde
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
  for (let r = o.partie.etat().tourDeCampagne?.rencontres[0]; r && 'camps' in r; r = o.partie.etat().tourDeCampagne?.rencontres[0]) {
    rencontres.push(jouerLaPremiereRencontre(o, jeu, r.camps, ecoute, journal));
  }
  return { rencontres, journal };
}
