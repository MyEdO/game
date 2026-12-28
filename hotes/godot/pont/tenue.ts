/** La partie que le pont tient : sa file de résultats, sa suite, ses sauvegardes et sa clôture. */
import { type RosterMontre, rosterAMontrer } from '../../../src/hote/roster';
import {
  type Partie,
  type ResultatDeLAppel,
  coeurDeLaPartie,
  effetsDeLAppel,
  estUnPointDeReprise,
  memesRegles,
  partieEnCours,
  pointDeRepriseAGarder,
  snapshotSave,
  unpackHouseRules,
} from '../../../src/noyau';
import { composerLeJeu } from '../../../src/hote/catalogue';
import type { EtatDuPont, Tenue } from './etat';
import { type HoteDuPanneau, lignesSuivantes, panneauDesEvenements } from '../../../src/hote/jouerLeJeu';
import { AUTO_SLOT, type AnySlot, ecrireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { type Ligne, ligne } from '../../../src/hote/elements';
import { type Suite, servir, vueDe } from './vue';
import { lignesDuJournal } from '../../../src/hote/ecran/ensemble';
import { chargerLesPreferences } from '../../../src/hote/preferences';
import type { PartieAuGroupe } from '../../../src/hote/partie';

/** Le roster du jeu montré vide : la partie en cours, ou avant sa première lecture. */
const ROSTER_VIDE: RosterMontre = { heros: [], avis: null };

/** La partie `partie` dont chaque résultat rendu passe d'abord à `verser` : tout résultat entre à la file au moment où
 *  il est rendu. Un instantané reçu recompose d'abord son catalogue sous les règles maison de l'hôte qu'il porte, si
 *  elles diffèrent des siennes. */
const enFile = (partie: Partie, verser: (resultat: ResultatDeLAppel) => ResultatDeLAppel): Partie => ({
  etat: partie.etat,
  reprojeterLEquipement: partie.reprojeterLEquipement,
  tirerUnBrouillon: partie.tirerUnBrouillon,
  leverLeBrouillon: partie.leverLeBrouillon,
  leverLeTirage: partie.leverLeTirage,
  leverUneRecrue: partie.leverUneRecrue,
  leverLeDeDuPlan: partie.leverLeDeDuPlan,
  recomposer: partie.recomposer,
  reprendreLaCadence: () => verser(partie.reprendreLaCadence()),
  envoyer: (intention) => verser(partie.envoyer(intention)),
  lancer: (lancement) => verser(partie.lancer(lancement)),
  entrer: (entree) => verser(partie.entrer(entree)),
  poserLeGroupe: (lieu) => verser(partie.poserLeGroupe(lieu)),
  jouerLeFlowDeScene: (entree) => verser(partie.jouerLeFlowDeScene(entree)),
  installerLeReserviste: (id, logement) => verser(partie.installerLeReserviste(id, logement)),
  transfererLeReservisteSurPlace: (id, compagnie) => verser(partie.transfererLeReservisteSurPlace(id, compagnie)),
  renvoyerLesHeros: (ids, portee) => verser(partie.renvoyerLesHeros(ids, portee)),
  remettreLesDotations: (remises) => verser(partie.remettreLesDotations(remises)),
  rendreLaRencontre: (rapport) => verser(partie.rendreLaRencontre(rapport)),
  envoyerLaBande: (compagnie) => {
    const envoi = partie.envoyerLaBande(compagnie);
    verser(envoi);
    return envoi;
  },
  rendreLaBande: (save) => verser(partie.rendreLaBande(save)),
  reprendre: (jeton) => verser(partie.reprendre(jeton)),
  abonner: partie.abonner,
  relever: () => verser(partie.relever()),
  recevoir: (instantane) => {
    const { rules = {}, coeur } = unpackHouseRules(instantane);
    const { catalogue } = partie.etat();
    const { composition } = catalogue;
    if (!memesRegles(rules, composition.regles) || coeur !== coeurDeLaPartie(catalogue)) partie.recomposer(composerLeJeu({ ...composition, regles: rules, coeur }));
    const { neuve, autreScene, ...resultat } = partie.recevoir(instantane);
    return { ...verser(resultat), neuve, autreScene };
  },
  fermer: partie.fermer,
});

/** Le pont en hôte du panneau de `o` (`panneauApres`) : chaque appel joué compte un pas, ses jetons programmés par
 *  la file ; l'engagement écrit au roster du jeu du pont. */
export const hoteDe = (pont: EtatDuPont, o: Tenue): HoteDuPanneau => ({ apresLAppel: () => { o.pas++; }, roster: pont.rosterDuJeu });

/** La partie `o` écrite à l'emplacement `slot` du stockage, datée de l'heure réelle, les règles maison de son catalogue
 *  comprises ; si sa relecture la confirme. */
export const sauver = (pont: EtatDuPont, o: Tenue, slot: AnySlot): boolean => ecrireLaSauvegarde(pont.stockage, pont.contenu, slot, snapshotSave(o.partie.etat(), new Date().toISOString()));

/** Le point de reprise de `o` gardé à l'emplacement automatique, quand le noyau le dit à garder
 *  (`pointDeRepriseAGarder`). */
export const garderLePointDeReprise = (pont: EtatDuPont, o: Tenue): void => {
  const etat = o.partie.etat();
  if (pointDeRepriseAGarder(etat)) sauver(pont, o, AUTO_SLOT);
};

/** Les avis de `o`, vidés, en lignes `avis/<n>` à la suite des précédentes. */
const lignesDesAvis = (pont: EtatDuPont, o: Tenue): Ligne[] => o.avis.splice(0).map((texte) => ligne(`avis/${pont.rangDesAvis++}`, texte));

/** Le rappel `aviser` du salon pour la partie `o` : l'avis attend la prochaine `Suite`. */
export const aviserA = (o: Tenue) => (texte: string): void => {
  o.avis.push(texte);
  o.aDire = true;
};

/** La suite de tout ce que la file de `o` tient, la partie relevée d'abord, qu'elle vide, le drapeau `aDire`
 *  baissé : ses jetons numérotés résultat par résultat, ses
 *  événements et son journal joints dans l'ordre de la file ; un héros neuf demandé (`demandeUnHeros`) ouvre la
 *  création, sauf déjà ouverte ou refusée, l'appel d'ouverture joint à la suite ; un point de reprise posé
 *  (`estUnPointDeReprise`, surface du noyau) se garde (`garderLePointDeReprise`). Seul constructeur d'une `Suite`. */
export const suite = (pont: EtatDuPont, o: Tenue): Suite => {
  o.partie.relever();
  const resultats = o.file.splice(0);
  o.panneau = panneauDesEvenements(o, o.panneau, resultats.flatMap((r) => r.evenements), hoteDe(pont, o));
  resultats.push(...o.file.splice(0));
  const jetonsParAppel = resultats.map((r) => o.jetons.programmes(r));
  const evenements = resultats.flatMap((r) => r.evenements);
  const journal = resultats.flatMap((r) => r.journal);
  if (evenements.some(estUnPointDeReprise)) garderLePointDeReprise(pont, o);
  const zones = { 'journal.lignes': [...lignesSuivantes(o, journal), ...lignesDesAvis(pont, o)] };
  const etat = o.partie.etat();
  const effetsParAppel = resultats.map((r) => effetsDeLAppel(etat, r.evenements));
  const appelDuDernierDeplacement = new Map<string, number>();
  effetsParAppel.forEach((effets, i) => {
    for (const e of effets) if (e.quoi === 'deplacement') appelDuDernierDeplacement.set(e.qui, i);
  });
  const programmes = jetonsParAppel.flatMap((jetons, i) => jetons.map(({ id, delai, apresDeplacement }) => {
    const visibles = apresDeplacement?.filter((qui) => appelDuDernierDeplacement.get(qui) === i);
    return { id, delai, ...(visibles?.length ? { apresDeplacement: visibles } : {}) };
  }));
  const rendue = { vue: vueDe(pont, o), programmes, journal, zones, effets: effetsParAppel.flat().map(servir) };
  o.aDire = false;
  o.refusPrioritaire = o.refusRecus.length > 0;
  return rendue;
};

/** La partie `o` fermée, ni ouverte ni en jonction : le numéro du prochain jeton gardé. */
export const fermerLaPartie = (pont: EtatDuPont, o: Tenue): void => {
  pont.premierJeton = o.jetons.suivant();
  o.partie.fermer();
  if (pont.ouverte === o) {
    pont.ouverte = null;
    delete pont.mondesPublies.partie;
  }
  if (pont.jonction === o) pont.jonction = null;
};

/** La clôture du miroir ou de la jonction `o`, son salon quitté : la partie fermée (`fermerLaPartie`), les réglages
 *  du joueur reposés ; dite (`dite`), la partie relevée d'abord, ce que sa file tenait en lignes du journal
 *  (`lignesDuJournal`) puis ses avis (`lignesDesAvis`) s'ajoutent à `quittee`, à la suite de ses lignes pendantes. Rien
 *  ne se sauvegarde. */
export const clore = (pont: EtatDuPont, o: Tenue, dite: boolean): void => {
  if (dite) {
    o.partie.relever();
    const journal = o.file.splice(0).flatMap((r) => r.journal);
    const avant = pont.quittee ?? { lignes: [], rang: o.lignes, jour: o.jour };
    const { lignes, jour } = lignesDuJournal(o.partie.etat(), avant.rang, journal, avant.jour);
    pont.quittee = { lignes: [...avant.lignes, ...lignes, ...lignesDesAvis(pont, o)], rang: avant.rang + journal.length, jour };
  }
  fermerLaPartie(pont, o);
  chargerLesPreferences(pont.stockage);
};

/** Le roster que `o` montre, relu du stockage tant que son groupe se compose ; aucun, la partie en cours. */
export const relireLeRoster = (pont: EtatDuPont, o: Tenue): Tenue => {
  const etat = o.partie.etat();
  o.roster = partieEnCours(etat) ? ROSTER_VIDE : rosterAMontrer(pont.rosterDuJeu, etat.catalogue, o.roster.avis);
  return o;
};

/** La partie `o` devenue celle du pont : son pas, son journal, son panneau et son regard à
 *  leur départ ; sa file tient son lancement, quand elle en a un, puis chaque résultat que sa partie (`enFile`) ou la
 *  reprise d'un jeton rend et qui porte un événement ou une ligne ; son drapeau `aDire` se lève à chaque écriture de
 *  son état. L'appelant la pose (`ouverte`, `jonction`). */
export const tenir = (pont: EtatDuPont, o: PartieAuGroupe & { lancement?: ResultatDeLAppel }): Tenue => {
  const file: ResultatDeLAppel[] = o.lancement ? [o.lancement] : [];
  const verser = (resultat: ResultatDeLAppel): ResultatDeLAppel => {
    if (resultat.evenements.length || resultat.journal.length) file.push(resultat);
    return resultat;
  };
  const jetons = { ...o.jetons, reprendre: (id: number) => verser(o.jetons.reprendre(id)) };
  const tenue: Tenue = {
    partie: enFile(o.partie, verser), jetons, file, refusRecus: [], avis: [], refusPrioritaire: false, aDire: false, miroir: false,
    pas: 0, lignes: 0, jour: null, panneau: null, roster: ROSTER_VIDE, regard: 'tactique',
  };
  tenue.partie.abonner(() => { tenue.aDire = true; });
  return relireLeRoster(pont, tenue);
};
