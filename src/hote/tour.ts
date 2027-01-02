/**
 * LE TOUR DE CAMPAGNE JOUÉ PAR L'HÔTE (MyEdO/game#5753) : l'hôte
 * joue les fenêtres à geste attendu restées en attente, envoie `resoudreLeTour` au monde, joue ses fenêtres jusqu'au
 * repos, puis chaque affaire qui l'attend (`affaireEnAttente`), toujours la première : une rencontre, il l'ouvre dans sa
 * partie dérivée (`ouvrirLaRencontre`), la joue jusqu'à son issue (`combatParReprise`), en rend le rapport au monde
 * (`rendreLeRapport`), puis joue les fenêtres du monde jusqu'au repos ; il s'arrête sur une visite en attente, que
 * l'appelant ouvre et joue en scène (MyEdO/game#7015). Un hôte qui tient lui-même les fenêtres du monde joue une rencontre
 * sans elles (`rencontreDuMonde`, MyEdO/game#7230). Le monde reste la partie branchée à la sortie. Les lignes de
 * journal de chaque appel du monde se recueillent pour la chronique (§ 3.16). MyEdO/game#5221, plan du lot B § « Hôte du
 * tour »
 */
import {
  humanizeRefus,
  desFixes, fermerLeSiege, gesteDeResoudreLeTour, initialNet, membresDebout, ouDeLaRencontre, partieDeLAffaire, plateauDeLaRencontre, poseDuScenario, rapportDeLaRencontre, refusDeLaRencontreDistante, sansSesTenanciers,
  rencontreAuxDesDuMonde, sceneAuteurDuRegistre, sceneDuScenario, scenarioDeLaRencontre,
  surfaceTientLaMain,
  type AdversaireDuCombat, type EntreeDuJournal, type Jeu, type OuDeLaRencontre, type RapportDeRencontre, type RencontreDuTour, type ResultatDeLAppel, type SaveGame,
} from '../noyau/index';
import { combatParReprise, type IssueDuCombat } from './combat';
import { t } from '../i18n';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Livre } from '../data/schemas/catalogue/composition';
import { garanti } from '../lib/garanti';
import { jusquAuBout } from '../lib/jusquAuBout';
import { ErreurDeGeste, rouvrirLaSauvegarde, valider, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from './partie';
import { choisirSansJoueur, jouerLesGestesAttendus, rencontreParReprise, type EcouteDeLaRencontre } from './rencontre';
import { intentionDuGeste } from './geste';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Une rencontre du tour jouée dans sa partie dérivée : où elle se tient, ses deux camps, le combat tel que
 *  `combatParReprise` l'a rendu (son issue au camp du groupe, ses pas, que l'écran de combat des `pions` revoit) et le
 *  rapport rendu au monde. */
export type RencontreJouee = OuDeLaRencontre & {
  camps: Extract<RencontreDuTour, { camps: unknown }>['camps'];
  combat: IssueDuCombat;
  rapport: Extract<RapportDeRencontre, { issues: unknown }>;
};

/** L'issue d'une rencontre, que son rapport porte. */
type IssueDuRapport = RencontreJouee['rapport']['issues'][number];

/** Un tour de campagne joué : ses rencontres, dans l'ordre, et les entrées du journal que chaque appel du monde a
 *  écrites (`ResultatDeLAppel.journal`), dans l'ordre des appels. */
export interface TourJoue {
  rencontres: RencontreJouee[];
  journal: EntreeDuJournal[];
}

/** Joue les fenêtres du monde `o` à geste attendu, et celles auxquelles `choisir` répond, jusqu'au repos, depuis les résultats reçus `recus`, et verse à `journal`
 *  les entrées de chaque résultat que la boucle reçoit, `recus` compris ; lève une erreur de règle si une fenêtre autre
 *  que l'écran du lieu, où le tour se résout, ou le récap de la fin qui arrête la campagne y tient la main sans geste
 *  attendu. MyEdO/game#5221 ; MyEdO/game#7432 */
function jouerJusquAuRepos(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[], journal: EntreeDuJournal[], choisir?: EcouteDeLaRencontre['choisir']): void {
  const ecouter = (r: ResultatDeLAppel) => journal.push(...r.journal.flatMap((l) => (l.de === 'journal' ? [l.entree] : [])));
  const arret = jouerLesGestesAttendus(o, recus, { ecouter, choisir }, () => null);
  if ('fenetre' in arret && arret.fenetre !== null && arret.fenetre !== 'ecranDuLieu' && arret.fenetre !== 'finDeChapitre') throw new ErreurDeGeste('regle', `le monde attend la fenêtre « ${arret.fenetre} »`);
}

/** Les compagnies `camp` engagées de tous leurs membres debout (`membresDebout`). MyEdO/game#6081 */
const engagees = (s: Jeu, camp: readonly string[]): AdversaireDuCombat[] =>
  camp.map((compagnie) => ({ compagnie, membres: membresDebout(s, compagnie).map((h) => h.id) }));

/** Le réseau `net`, le siège de chaque absent fermé (`fermerLeSiege`) : une rencontre aux dés du monde n'attend le retour de
 *  personne. PUR. MyEdO/game#6358 */
const sansLesAbsents = (net: Jeu['net']): Jeu['net'] =>
  Object.entries(net.presence).reduce((n, [siege, presence]) => (presence === 'absent' ? fermerLeSiege(n, Number(siege)) : n), net);

/** Ouvre dans sa partie dérivée (`partieDeLAffaire`) la première affaire qui attend au monde `o`, du jeu `jeu`, et
 *  l'y fait entrer sur son plateau (`plateauDeLaRencontre`) : une rencontre, ses camps engagés de tous leurs membres debout
 *  (`engagees`), son plateau au scénario tiré (`scenarioDeLaRencontre`, `sceneDuScenario`, `poseDuScenario`, MyEdO/game#5215), le premier camp dans l'embuscade de l'autre s'il y tombe (`RencontreDuTour.surpris`) ;
 *  une visite, à la scène de son lieu, sans combat (MyEdO/game#7015) : la partie dérivée, branchée, et le résultat de cette
 *  entrée (`PartieOuverte.lancement`). Elle porte le réseau du monde, sièges et compagnies attribuées compris, et se joue en `auto` aux dés du monde, sans
 *  siège d'absent (`sansLesAbsents`), quand `rencontreAuxDesDuMonde`, sinon à la cadence de la table, sur la partie `partie` de cette affaire, si elle est donnée. Lève une erreur de règle quand la rencontre attend un siège
 *  distant (`refusDeLaRencontreDistante`). MyEdO/game#5221, plan du lot B § « Hôte du tour », § « Siège distant (G6) » */
export function ouvrirLaRencontre(o: PartieAuGroupe, jeu: JeuOuvert<Livre>, partie?: SaveGame): PartieOuverte {
  const monde = o.partie.etat();
  const refus = refusDeLaRencontreDistante(monde);
  if (refus) throw new ErreurDeGeste('regle', humanizeRefus(refus, monde.catalogue));
  return rencontreAuxDesDuMonde(monde) ? entrerDansLAffaire(jeu, batailleAuLoin(monde), o.jetons.suivant(), { cadence: 'auto', desFixes: desFixes() }, monde.catalogue)
    : entrerDansLAffaire(jeu, { partie: partie ?? partieDeLAffaire(monde), net: monde.net }, o.jetons.suivant(), undefined, monde.catalogue);
}

/** Une rencontre aux dés du monde, prête à se jouer hors de lui : sa partie dérivée et le réseau où elle se joue. Tout ce dont son
 *  issue dépend : deux batailles égales ont le même rapport. MyEdO/game#7989 */
export interface BatailleAuLoin { partie: SaveGame; net: Jeu['net'] }

type Monde = Parameters<typeof partieDeLAffaire>[0];
/** La première affaire du monde `monde`, une rencontre à ses dés ; hors d'une table à plusieurs, sous un réseau neuf, où tout est au monde. PUR. */
const batailleAuLoin = (monde: Monde): BatailleAuLoin => ({ partie: partieDeLAffaire(monde), net: monde.net.mode === 'local' ? initialNet() : sansLesAbsents(monde.net) });

/** Les rencontres aux dés du monde en attente au monde `monde` (`rencontreAuxDesDuMonde`), dans leur ordre, chacune telle qu'elle se jouerait la première. PUR. MyEdO/game#7989 */
export const bataillesAuLoin = (monde: Monde): BatailleAuLoin[] => (monde.tourDeCampagne?.rencontres ?? []).flatMap((r) =>
  ('camps' in r && rencontreAuxDesDuMonde(monde, r.camps.flat()) ? [batailleAuLoin({ ...monde, tourDeCampagne: { ...monde.tourDeCampagne!, rencontres: [r] } })] : []));

/** Joue la bataille `bataille` du jeu `jeu` sans joueur, ses pas non relevés, et en rend le rapport ; cède à chaque reprise de
 *  l'horloge. MyEdO/game#7989 */
export function* jouerAuLoin(jeu: JeuOuvert<Livre>, bataille: BatailleAuLoin, cat: Catalogue = catalogueDuProcessus()): Generator<void, RencontreJouee['rapport']> {
  const derivee = entrerDansLAffaire(jeu, bataille, 0, { cadence: 'auto', desFixes: desFixes() }, cat);
  try {
    const { issue } = yield* rencontreParReprise(derivee, [derivee.lancement], { choisir: choisirSansJoueur });
    return rapportDeLaRencontre(derivee.partie.etat(), issue);
  } finally {
    derivee.partie.fermer();
  }
}

/** Ouvre la partie dérivée `partie` sous le réseau `net`, ses jetons à partir de `premierJeton`, et la fait entrer dans son affaire. */
function entrerDansLAffaire(jeu: JeuOuvert<Livre>, { partie, net }: BatailleAuLoin, premierJeton: number, pilotage?: Parameters<typeof rouvrirLaSauvegarde>[4], cat: Catalogue = catalogueDuProcessus()): PartieOuverte {
  const derivee = rouvrirLaSauvegarde(partie, jeu, () => {}, premierJeton, pilotage, cat);
  try {
    derivee.partie.etat().poserLeReseau(net);
    const s = derivee.partie.etat();
    const rencontre = s.tourDeCampagne!.rencontres[0];
    const plateau = plateauDeLaRencontre(s, rencontre);
    const scene = sceneAuteurDuRegistre(plateau.scene);
    valider(scene, `aucune scène ${plateau.scene}`);
    const tire = 'visite' in rencontre ? null : scenarioDeLaRencontre(s, rencontre, scene!);
    const jouee = tire ? sceneDuScenario(scene!, plateau.rencontre!, tire, cat) : scene!;
    const surprise = 'surpris' in rencontre && { encounters: jouee.encounters.map((e) => (e.id === plateau.rencontre ? { ...e, surprise: 'groupe' as const } : e)) };
    const lancement = derivee.partie.entrer('visite' in rencontre ? { scene: scene! } : {
      scene: sansSesTenanciers({ ...jouee, ...surprise }),
      combat: { rencontre: garanti(plateau.rencontre, plateau.scene, 'rencontre du plateau'), camps: { groupe: engagees(s, rencontre.camps[0]), adverses: rencontre.camps.slice(1).map((camp) => engagees(s, camp)) }, ...(tire ? { scenario: poseDuScenario(tire) } : {}) },
    });
    return { ...derivee, lancement };
  } catch (erreur) {
    derivee.partie.fermer();
    throw erreur;
  }
}

/** L'état `s` ne laisse plus rien jouer, au monde comme dans la partie dérivée d'une visite : le groupe péri
 *  (`Jeu.partyWiped`), ou le menu que rouvre l'écran de sa perte. MyEdO/game#7024 */
export const partieFinie = (s: Jeu): boolean => s.screen === 'menu' || s.partyWiped;

/** La première affaire du monde `s` qui attend l'hôte : la tête de la file du tour (`TourDeCampagne.rencontres`), le monde
 *  au repos, sans fenêtre qui tienne la main, l'écran du lieu excepté (`surfaceTientLaMain` ; le monde refuserait son rapport), ni cascade
 *  suspendue (`Jeu.suspendedCascades`) ni bataille (`Jeu.massBattle`), la partie en cours (`partieFinie`) ; rien sinon. Une escarmouche résumée en cours, ou la bataille que le groupe y joue, garde sa rencontre
 *  en tête de file. MyEdO/game#7230 */
export const affaireEnAttente = (s: Jeu): RencontreDuTour | undefined =>
  (surfaceTientLaMain(s, 'ecranDuLieu') || s.suspendedCascades.length || s.massBattle || partieFinie(s) ? undefined : s.tourDeCampagne?.rencontres[0]);

/** Ce qui retient la visite du site `lieu` dans sa partie dérivée d'état `s` : le site encore ouvert ou jamais visité ;
 *  `null` : elle se rend au tour (`rendreLeRapport`). MyEdO/game#7024 ; MyEdO/game#7230 */
export const refusDeRendreLaVisite = (s: Jeu, lieu: IdDeLieu): string | null =>
  (!s.site && s.sitesVisites[lieu] ? null : t('hote.refus.visiteEnCours'));

/** Rend au monde `o` le rapport de l'affaire jouée dans la partie dérivée `derivee` (`ouvrirLaRencontre`), d'une rencontre
 *  d'issue `issue`, d'une visite sans issue (`rapportDeLaRencontre`, MyEdO/game#7015), la partie dérivée fermée : le
 *  rapport rendu et le résultat de l'appel du monde (`Partie.rendreLaRencontre`), dont les fenêtres restent à l'appelant
 *  (MyEdO/game#7230). Lève une erreur de règle si le monde refuse le rapport. MyEdO/game#5221, plan du lot B § « Hôte du
 *  tour » */
export function rendreLeRapport(o: PartieAuGroupe, derivee: PartieAuGroupe, issue: IssueDuRapport): { rapport: Extract<RapportDeRencontre, { issues: unknown }>; resultat: ResultatDeLAppel };
export function rendreLeRapport(o: PartieAuGroupe, derivee: PartieAuGroupe): { rapport: RapportDeRencontre; resultat: ResultatDeLAppel };
export function rendreLeRapport(o: PartieAuGroupe, derivee: PartieAuGroupe, issue?: IssueDuRapport): { rapport: RapportDeRencontre; resultat: ResultatDeLAppel } {
  let rapport: RapportDeRencontre;
  try {
    rapport = issue === undefined ? rapportDeLaRencontre(derivee.partie.etat()) : rapportDeLaRencontre(derivee.partie.etat(), issue);
  } finally {
    derivee.partie.fermer();
  }
  return { rapport, resultat: remettreLeRapport(o, rapport) };
}

/** Rend au monde `o` le rapport `rapport` de sa première affaire ; lève une erreur de règle s'il le refuse. */
export function remettreLeRapport(o: PartieAuGroupe, rapport: RapportDeRencontre): ResultatDeLAppel {
  const resultat = o.partie.rendreLaRencontre(rapport);
  if (resultat.refus !== undefined) throw new ErreurDeGeste('regle', `rapport refusé : ${humanizeRefus(resultat.refus, o.partie.etat().catalogue)}`);
  return resultat;
}

/** Rend au monde `o` le rapport de l'affaire jouée dans la partie dérivée `derivee` (`rendreLeRapport`), puis joue les
 *  fenêtres du monde jusqu'au repos : le rapport rendu et les entrées du journal de ces appels au monde.
 *  @internal */
export function rendreLaRencontreJouee(o: PartieAuGroupe, derivee: PartieAuGroupe, issue: IssueDuRapport): { rapport: Extract<RapportDeRencontre, { issues: unknown }>; journal: EntreeDuJournal[] };
export function rendreLaRencontreJouee(o: PartieAuGroupe, derivee: PartieAuGroupe): { rapport: RapportDeRencontre; journal: EntreeDuJournal[] };
export function rendreLaRencontreJouee(o: PartieAuGroupe, derivee: PartieAuGroupe, issue?: IssueDuRapport): { rapport: RapportDeRencontre; journal: EntreeDuJournal[] } {
  const { rapport, resultat } = issue === undefined ? rendreLeRapport(o, derivee) : rendreLeRapport(o, derivee, issue);
  const journal: EntreeDuJournal[] = [];
  jouerJusquAuRepos(o, [resultat], journal);
  return { rapport, journal };
}

/** Joue la première rencontre en attente du monde `o`, du jeu `jeu` : ouverte dans sa partie dérivée
 *  (`ouvrirLaRencontre`), menée jusqu'à son issue par le travail que rend `mener`, qui reçoit cette partie et les
 *  résultats à reprendre, son rapport rendu au monde (`rendreLeRapport`), sans jouer les fenêtres du monde : ce que
 *  `mener` a rendu, le rapport et le résultat du rendu. Cède quand `mener` cède. MyEdO/game#7230 ; MyEdO/game#7689 */
export function* rencontreDuMonde<J extends { issue: IssueDuRapport }>(o: PartieAuGroupe, jeu: JeuOuvert<Livre>, mener: (derivee: PartieAuGroupe, recus: readonly ResultatDeLAppel[]) => Generator<void, J>): Generator<void, { jouee: J; rapport: RencontreJouee['rapport']; resultat: ResultatDeLAppel }> {
  const derivee = ouvrirLaRencontre(o, jeu);
  let jouee: J;
  try {
    jouee = yield* mener(derivee, [derivee.lancement]);
  } catch (erreur) {
    derivee.partie.fermer();
    throw erreur;
  }
  return { jouee, ...rendreLeRapport(o, derivee, jouee.issue) };
}

/** Joue d'une traite la première rencontre en attente du monde `o` (`rencontreDuMonde`), ses pas relevés (`combatParReprise`,
 *  `ecoute` répond aux choix sans défaut), puis les fenêtres du monde jusqu'au repos, les entrées du journal du rendu et
 *  de ces appels versées à `journal`. */
export function jouerLaPremiereRencontre(o: PartieAuGroupe, jeu: JeuOuvert<Livre>, camps: RencontreJouee['camps'], ecoute: Omit<EcouteDeLaRencontre, 'ecouter'>, journal: EntreeDuJournal[]): RencontreJouee {
  const { jouee: combat, rapport, resultat } = jusquAuBout(rencontreDuMonde(o, jeu, (derivee, recus) => combatParReprise(derivee, recus, ecoute)));
  jouerJusquAuRepos(o, [resultat], journal, ecoute.choisir);
  return { ...ouDeLaRencontre(rapport), camps, combat, rapport };
}

/**
 * Joue un tour de campagne du monde `o`, partie du jeu `jeu` : joue d'abord les fenêtres du monde à geste attendu
 * jusqu'au repos (une séquence restée en attente, ouverte à l'ouverture ou entre deux tours) ; puis, sans rencontre en
 * attente (`affaireEnAttente`), envoie `resoudreLeTour` et joue de même ses fenêtres (l'entretien du temps du tour peut
 * ouvrir une séquence avant sa clôture) ; puis chaque rencontre en attente (`affaireEnAttente`), toujours la première
 * (`jouerLaPremiereRencontre`), celles d'une sauvegarde rouverte comprises, jusqu'à une visite en attente, qu'il laisse à
 * l'appelant, jamais au combat (MyEdO/game#7015). Rend les rencontres jouées, dans l'ordre, et le journal de ses appels au monde
 * (`TourJoue`). Lève une erreur de règle quand une fenêtre tient la main sans geste attendu (`jouerJusquAuRepos`) ou que
 * le tour refuse de se résoudre (`gesteDeResoudreLeTour`).
 */
export function jouerLeTourDeCampagne(o: PartieAuGroupe, jeu: JeuOuvert<Livre>, ecoute: Omit<EcouteDeLaRencontre, 'ecouter'> = {}): TourJoue {
  const journal: EntreeDuJournal[] = [];
  jouerJusquAuRepos(o, [], journal, ecoute.choisir);
  if (!affaireEnAttente(o.partie.etat())) {
    const etat = o.partie.etat();
    const { geste, refus } = gesteDeResoudreLeTour(etat);
    if (refus) throw new ErreurDeGeste('regle', humanizeRefus(refus, etat.catalogue));
    jouerJusquAuRepos(o, [o.partie.envoyer(intentionDuGeste(etat, { type: geste.verbe, args: [...geste.args] }))], journal, ecoute.choisir);
  }
  const rencontres: RencontreJouee[] = [];
  for (let r = affaireEnAttente(o.partie.etat()); r && 'camps' in r; r = affaireEnAttente(o.partie.etat())) {
    rencontres.push(jouerLaPremiereRencontre(o, jeu, r.camps, ecoute, journal));
  }
  return { rencontres, journal };
}
