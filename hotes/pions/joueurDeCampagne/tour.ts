/** Le tour du monde : les coups posés, la semaine, les affaires, les calculs longs. */
import {
  type Seance,
  type TableDeLaSession,
  aLaSemaine,
  auJourLeJour,
  commencee,
  desDuMondeDOffice,
  dire,
  entamee,
  etat,
  fermer,
  quitter,
  rangerLaPromenade,
  retenirLaBande,
  seJoueEnScene,
  table,
} from './seance';
import { type CoupJoue, jouerLeJeu, lignesSuivantes, refusDesResultats } from '../../../src/hote/jouerLeJeu';
import { vueDeGestion } from '../partieDeGestion';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { type RencontreOuverte, groupeALaTable } from '../../../src/hote/joueurDeCampagne';
import { fenetreADessiner } from '../../../src/hote/gestes';
import { campEnScene } from '../../../src/hote/citeEnScene';
import { bandeEnScene, enScene, marcheEnScene } from '../../../src/hote/enScene';
import { AUTO_SLOT, HALTE_SLOT, aDesDesNeufs, ecrireLaSauvegarde, lireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { jouerSansLeJoueur, preparerLaSemaine } from '../../../src/hote/semaine';
import { estUnVoyage } from '../../../src/hote/bilanDeLaRoute';
import { semaineNeuve } from '../../../src/hote/bilanDeLaSemaine';
import { combatOuvert } from '../combatALEcran';
import { ouvrirLeCombat } from '../ecranDeCombat';
import { musiqueDeLaTable } from '../../../src/hote/musique';
import { musique } from '../musique';
import { apresLaPeinture, dessinsDeLaPage } from '../page';
import { rendre } from './rendu';
import type { TravailCede } from '../../../src/hote/bataillesEnFond';
import { affaireEnAttente, partieFinie } from '../../../src/hote/tour';

/** Ce que dure au moins (ms) un à-coup d'un calcul long du tour : entre deux images de la page à l'écran, ou d'une page
 *  cachée, que le navigateur ne réveille qu'une fois par seconde. */
const A_COUP_MS = { visible: 40, hidden: 1000 };
/** À quel intervalle un calcul long redit où en est le monde. */
const NOUVELLES_MS = 1000;
const recevoir = (seance: Seance, resultats: CoupJoue['resultats']) => {
  const raison = refusDesResultats(table(seance), resultats);
  if (raison) throw new Error(raison);
};
/** Rend au monde la visite en cours, dont le tour reprend. */
export const repartir = (seance: Seance) => {
  const close = seance.visite!;
  seance.visite = null;
  seance.avant = null;
  seance.enVisite.length = 0;
  if (seance.tableEnLigne?.rendue) {
    seance.ailleurs = true;
    return seance.tableEnLigne.rendue(close.derivee);
  }
  poserLeCoup(seance, close.rendre(seance.panneau));
};
/** Joue la fermeture de la fenêtre qui tient la main ; `false` si elle n'en offre aucune. */
const fermerLaFenetre = (seance: Seance): boolean => {
  const fermer = vueDeGestion(table(seance), seance.panneau, () => null).zones['fenetre.gestes'].find((b) => b.type === 'bouton' && !b.refus && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.fenetreFermer);
  if (fermer?.type !== 'bouton') return false;
  poserLeCoup(seance, jouerLeJeu(table(seance), fermer.jeu, seance.panneau));
  return true;
};
/** Rouvre l'écran du lieu où se tient le groupe quand rien ne tient la main. */
const seTenirAuLieu = (seance: Seance) => {
  const s = etat(seance);
  if (!commencee(seance) || s.partyWiped || seance.panneau || s.interlude || s.travelPlan || !groupeALaTable(table(seance)).ici) return;
  const disposition = fenetreADessiner(s)?.disposition;
  if (seJoueEnScene(seance)) {
    const lieu = seance.joueur.lieu();
    if (lieu === seance.enPlace) {
      // L'écran du lieu ne s'ouvre que sur qui le groupe aborde.
      if (disposition === 'ecranDuLieu' && !enScene(s, seance.aborde)?.conversation) fermerLaFenetre(seance);
      return;
    }
    if (disposition && disposition !== 'ecranDuLieu') return;
    // Une partie sauvée hors de toute scène la rejoint par l'écran de son lieu, que rien n'a ouvert.
    if (!disposition && !s.scene) poserLeCoup(seance, seance.joueur.ouvrirLeLieu(seance.panneau));
    // Ce qu'il abordait ailleurs se referme ; ce que ce lieu-ci lui montre reste ouvert.
    if ((s.scene ? disposition && !enScene(s)?.conversation : true) && !fermerLaFenetre(seance)) return;
    seance.enPlace = lieu;
    if (auJourLeJour(seance) && seance.joueur.sauvegardable()) ecrireLaSauvegarde(seance.garde, seance.projet, HALTE_SLOT, seance.campagne.sauver(seance.o, new Date().toISOString()));
    return;
  }
  if (disposition) return;
  poserLeCoup(seance, jouerLeJeu(table(seance), { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, seance.panneau));
};
export const poserLeCoup = (seance: Seance, c: CoupJoue) => {
  seance.panneau = c.panneau;
  if (c.resultats.length) seance.sujet = null;
  dire(seance, c.journal);
  if (!seance.visite) seance.vecue.entrees.push(...c.resultats.flatMap((r) => r.journal.flatMap((l) => (l.de === 'journal' ? [l.entree] : []))));
  if (seance.recusDits) { seance.recus = []; seance.recusDits = false; }
  seance.recus.push(...c.resultats);
  seance.chemin.push(...marcheEnScene(etat(seance), c.resultats));
  recevoir(seance, c.resultats);
};
/** Joue le tour du monde, par à-coups ; le groupe en histoire en regagne sa scène. MyEdO/game#5982 ; MyEdO/game#7827 */
export const jouerLeTour = function* (seance: Seance): Generator<void, void> {
  const coup = yield* seance.joueur.tourSuivant(seance.panneau);
  seance.enPlace = undefined;
  seance.ouvert = null;
  poserLeCoup(seance, coup);
};
/** Tient la semaine de la bande : la page qui la prépare quand l'interlude est ouvert, puis, passée, son tour, en ligne les ordres de ce
 *  joueur ; `true` : la suite s'en charge. MyEdO/game#7875 */
const suivreLaSemaine = (seance: Seance): boolean => {
  if (!seance.semaine && etat(seance).interlude && !seance.visite) ouvrirLaSemaine(seance);
  if (!seance.semaine?.page.lancee() || !seance.semaine.page.avancer((c) => poserLeCoup(seance, c), seance.panneau)) return false;
  seance.semaine = null;
  // Une semaine passée sur place se lit avant les jours qui la suivent.
  seance.bilanDu = auJourLeJour(seance) || !aLaSemaine(seance);
  if (seance.bilanDu) return false;
  if (seance.tableEnLigne) ordonner(seance, seance.tableEnLigne);
  else if (etat(seance).reglageDuTour?.depuisLeCamp) calculer(seance, () => jouerLeTour(seance));
  else seance.ouvert = 'carte';
  return seance.ouvert !== 'carte';
};
/** Ouvre la page de la semaine, son chef choisi. */
export const ouvrirLaSemaine = (seance: Seance) => {
  seance.ouvert = null;
  seance.semaine = { page: preparerLaSemaine(seance.o, seance.campagne), choisis: bandeEnScene(etat(seance)).slice(0, 1).map((m) => m.id), volet: 'ordre' };
};
/** La semaine qui commence se compte de l'instant présent. */
export const commencerLaSemaine = (seance: Seance) => {
  seance.bilanDu = false;
  seance.routeDepuis = null;
  seance.semainePassee = null;
  retenirLaBande(seance);
  seance.vecue = semaineNeuve(etat(seance));
  seance.momentsLus = 0;
  seance.tourVecu = etat(seance).tourDeCampagne?.numero ?? null;
};
/** Suit le tour du monde : une partie qui commence, une semaine que le monde vient de clore. */
const suivreLeTour = (seance: Seance) => {
  if (!commencee(seance) || auJourLeJour(seance)) return;
  const { tourDeCampagne } = etat(seance);
  if (seance.tourVecu === null) {
    if (seance.reprise) seance.tourVecu = tourDeCampagne!.numero;
    else commencerLaSemaine(seance);
  } else seance.bilanDu ||= tourDeCampagne!.numero !== seance.tourVecu;
};
/** Le groupe s'arrête à un lieu : le bilan des jours qu'il a passés dehors (`estUnVoyage`) attend d'être lu, sans route au lieu d'où il est parti ; une course plus brève n'en laisse aucune. MyEdO/game#7967 ; MyEdO/game#8024 */
const cloreLaRoute = (seance: Seance) => {
  const { routeDepuis } = seance, lieu = seance.joueur.lieu();
  if (!routeDepuis || !lieu || etat(seance).travelPlan) return;
  const voyage = estUnVoyage(etat(seance), routeDepuis);
  if (voyage) seance.bilanDu = true;
  if ((!voyage || lieu === routeDepuis.lieu) && !etat(seance).preparation) seance.routeDepuis = null;
};
/** Joue la première affaire du tour en attente : une rencontre aux dés du monde ou, le groupe s'y battant, dans l'écran
 *  de combat, qui en rend l'issue au monde ; ou la visite de site que la page ouvre. MyEdO/game#7024 */
const jouerLAffaire = function* (seance: Seance): Generator<TravailCede, void> {
  const r = seance.joueur.affaire(seance.panneau)!;
  if ('siege' in r) return laisserA(seance, r.siege, 'affaire');
  if ('sansJoueur' in r) return poserLeCoup(seance, yield* r.sansJoueur);
  if (r.visite !== null) {
    seance.visite = r;
    seance.avant = null;
    return recevoir(seance, r.recus);
  }
  const { derivee, recus, joueurs, rendre: clore } = r;
  if (seance.tableEnLigne?.partagee && joueurs.length > 1) {
    seance.ailleurs = true;
    return seance.tableEnLigne.partagee({ derivee, recus, rendre: (issue) => clore(issue, seance.panneau) });
  }
  seBattre(seance, r);
};
/** Un combat fini de `seance` se rejoue-t-il : le jeu le permet, et personne d'autre n'en attend l'issue. MyEdO/game#8041 */
const seRejoue = (seance: Seance) => !!seance.campagne.contenu.rejeu && !seance.tableEnLigne && !seance.semaineZero;
/** Ce qui rejoue le combat en scène qui s'ouvre : la visite ou la partie rouverte telle qu'avant lui (`avant`), à d'autres dés ; `undefined` : il ne se rejoue pas. */
const rejeuEnScene = (seance: Seance): (() => void) | undefined => {
  if (!seRejoue(seance) || !seance.avant) return undefined;
  const avant = aDesDesNeufs(seance.avant);
  if (!seance.visite) return () => { fermer(seance); seance.retour(avant); };
  return () => seance.voile.couvrir(() => tenter(seance, () => { seance.visite = seance.visite!.reprendre(avant); }));
};
/** Joue dans l'écran de combat la rencontre `r` du tour. */
const seBattre = (seance: Seance, r: RencontreOuverte) => {
  const { derivee, recus, rendre: clore } = r;
  rangerLaPromenade(seance, true);
  // Le combat a la page : le calcul qui le suit la repeint.
  seance.section.removeAttribute('aria-busy');
  seance.grandeScene.cacher();
  seance.voile.lever();
  musique.jouer(musiqueDeLaTable(derivee));
  ouvrirLeCombat(seance.combat, { vie: seance.vie, enScene: seance.projet.composition.regles, partie: derivee, dessins: dessinsDeLaPage(() => derivee.partie.etat()), stockage: seance.stockage, recus, fin: ({ issue }) => seance.voile.couvrir(() => tenter(seance, () => {
    if (!seance.tableEnLigne?.rendue) return poserLeCoup(seance, clore(issue, seance.panneau));
    seance.ailleurs = true;
    seance.tableEnLigne.rendue(derivee, issue);
  })), ...(seRejoue(seance) ? { rejouer: () => seance.voile.couvrir(() => seBattre(seance, r.rejouer())) } : {}) });
};
/** L'affaire ou la fenêtre du monde se joue chez le joueur du siège `siege`. */
const laisserA = (seance: Seance, siege: number, sorte: 'affaire' | 'jet') => {
  seance.ailleurs = true;
  seance.tableEnLigne!.ailleurs!(siege, sorte);
};
/** Garde la partie telle qu'elle est, à sa sauvegarde automatique et pour ce qui la rejoue. */
export const garder = (seance: Seance) => {
  if (!seance.tableEnLigne && (seance.engagee || seance.joueur.faction()) && !seance.visite && seance.joueur.sauvegardable()) {
    const save = seance.campagne.sauver(seance.o, new Date().toISOString());
    seance.avant = save;
    if (seance.engagee) ecrireLaSauvegarde(seance.garde, seance.projet, AUTO_SLOT, save);
    const { tourDeCampagne, reglageDuTour } = etat(seance);
    if (tourDeCampagne) seance.fond?.devancer(save, !!reglageDuTour?.depuisLeCamp);
  } else if (seance.visite && seRejoue(seance)) seance.avant = seance.campagne.sauver(table(seance), new Date().toISOString());
};
/** Joue `agir` et ce qui le suit sans le joueur : les fenêtres que personne ne tient, le combat ouvert, la visite rendue,
 *  l'affaire due (`calculer`, puis de nouveau cette suite), puis sauve et dessine. MyEdO/game#7392 */
const jouer = (seance: Seance, agir: () => void) => {
  try {
    agir();
    if (seance.ailleurs) return;
    if (seance.tableEnLigne?.sorte === 'jet' || seance.niveauTenu) return rendre(seance);
    if (seance.semaineZero?.enCours && partieFinie(etat(seance))) return jouer(seance, seance.semaineZero.enCours.finir);
    if (seance.visite && partieFinie(etat(seance))) return jouer(seance, () => repartir(seance));
    if (commencee(seance) && etat(seance).screen === 'menu') {
      const halte = lireLaSauvegarde(seance.garde, seance.projet, HALTE_SLOT);
      if (halte) ecrireLaSauvegarde(seance.garde, seance.projet, AUTO_SLOT, halte);
      return quitter(seance);
    }
    poserLeCoup(seance, seance.joueur.sansJoueur(seance.panneau, table(seance)));
    // Un dé lancé depuis la fiche se lance devant elle, pas derrière.
    if (seance.panneau && 'fiche' in seance.panneau && etat(seance).pendingCascade) seance.panneau = null;
    if ((auJourLeJour(seance) && !seance.panneau) || desDuMondeDOffice(seance)) poserLeCoup(seance, seance.joueur.sansDecision(seance.panneau));
    suivreLeTour(seance);
    seance.auQuartierPris &&= !!campEnScene(etat(seance))?.revenir;
    if (seance.bilanDu && !seance.auQuartierPris && seJoueEnScene(seance) && !seance.visite && !seance.panneau && !seance.tableEnLigne?.ailleurs) jouerSansLeJoueur(seance.o, seance.panneau, (c) => poserLeCoup(seance, c));
    if (etat(seance).battle) {
      rangerLaPromenade(seance, true);
      seance.grandeScene.cacher();
      seance.voile.lever();
      musique.jouer(musiqueDeLaTable(table(seance)));
      ouvrirLeCombat(seance.combat, { vie: seance.vie, enScene: seance.projet.composition.regles, partie: table(seance), dessins: seance.dessins, stockage: seance.stockage, recus: [], fin: (f) => seance.voile.couvrir(() => tenter(seance, () => dire(seance, lignesSuivantes(table(seance), f.journal)))), rejouer: rejeuEnScene(seance) });
    }
    if (combatOuvert()) return;
    if (seJoueEnScene(seance) && !seance.panneau && suivreLaSemaine(seance)) return;
    const siege = seance.tableEnLigne?.ailleurs && !seance.visite ? seance.joueur.siegeDeLaFenetre() : null;
    if (siege !== null) return laisserA(seance, siege, 'jet');
    if (!seance.visite && affaireEnAttente(etat(seance))) return calculer(seance, () => jouerLAffaire(seance));
    if (auJourLeJour(seance) && !seance.panneau && seance.joueur.tourDu()) return calculer(seance, () => jouerLeTour(seance));
    // Au jour le jour, le groupe prend ce qu'on lui remet : la scène le dit, la fiche le passe d'un héros à l'autre.
    if (auJourLeJour(seance) && !seance.panneau && etat(seance).pendingLoot) fermerLaFenetre(seance);
    if (auJourLeJour(seance)) cloreLaRoute(seance);
    seTenirAuLieu(seance);
    // L'arrivée au lieu déclenche ce que sa scène y tient prêt.
    if (etat(seance).battle) return jouer(seance, () => {});
    seance.tableEnLigne?.jouee(seance.o);
    if (seance.semaineZero) return rendre(seance);
    seance.engagee ||= commencee(seance) || (seance.joueur.faction() !== undefined && entamee(seance));
    garder(seance);
  } catch (e) {
    seance.refus = e instanceof Error ? e.message : String(e);
  }
  rendre(seance);
};
/** Joue `agir`, un calcul long du tour, une fois peinte la carte qui l'annonce : par à-coups, entre lesquels la page
 *  reste vivante, d'une traite sans `Worker` (jsdom) ; ce qu'il attend d'un fil de fond le suspend. MyEdO/game#7392 ; MyEdO/game#7689 ;
 *  MyEdO/game#7989 */
export const calculer = (seance: Seance, agir: () => Iterator<TravailCede, void>) => {
  let travail: Iterator<TravailCede, void> | undefined;
  seance.calculDu = true;
  if (seance.section.getAttribute('aria-busy') !== 'true') rendre(seance);
  let dessinee = performance.now();
  const suivre = () => {
    const fin = typeof Worker === 'undefined' ? Infinity : performance.now() + A_COUP_MS[document.visibilityState];
    let suite: (() => void) | null = null, attendu: TravailCede = undefined;
    seance.calculDu = false;
    try {
      travail ??= agir();
      do {
        const pas = travail.next();
        if (pas.done) suite = () => {};
        else attendu = pas.value;
      } while (!suite && !attendu && performance.now() < fin);
    } catch (e) {
      suite = () => { throw e; };
    }
    if (suite) return jouer(seance, suite);
    seance.calculDu = true;
    if (attendu) return void attendu.then(suivre);
    if (performance.now() - dessinee > NOUVELLES_MS) {
      rendre(seance);
      dessinee = performance.now();
    }
    setTimeout(suivre);
  };
  void apresLaPeinture(suivre);
};
/** Mène le geste `geste` du joueur quand il a la main ; en ligne, ce que la table remet n'attend pas le voile. */
export const prendre = (seance: Seance, geste: () => void) => {
  if (combatOuvert() || seance.calculDu || (!seance.tableEnLigne && seance.voile.tenu())) return;
  seance.refus = null;
  seance.depuis = seance.journal.length;
  seance.chemin = [];
  geste();
};
export const tenter = (seance: Seance, agir: () => void) => prendre(seance, () => jouer(seance, agir));
export const resoudre = (seance: Seance) => prendre(seance, () => calculer(seance, () => jouerLeTour(seance)));
/** Donne les ordres de la semaine à la table `t` : tenir, à qui n'en a pas reçu ; rien si la partie n'a pas la main. */
export const ordonner = (seance: Seance, t: TableDeLaSession) => {
  if (combatOuvert() || seance.calculDu) return;
  tenter(seance, () => {
    seance.joueur.tenirLesAutres(seance.panneau).forEach((c) => poserLeCoup(seance, c));
    poserLeCoup(seance, seance.joueur.ouvrirLeLieu(seance.panneau));
    const raison = seance.joueur.refusDOrdonner();
    if (raison) throw new Error(raison);
  });
  if (seance.refus !== null) return;
  seance.ouvert = null;
  poserLeCoup(seance, seance.joueur.ouvrirLeLieu(seance.panneau));
  t.ordonnee();
};
