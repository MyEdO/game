/** Les gestes de la page, chacun mené à ce qu'il joue. */
import {
  type Seance,
  type SemaineOuverte,
  auJourLeJour,
  enHistoire,
  etat,
  niveauDe,
  quitter,
  refusDuGeste,
  retenirLaBande,
  seJoueEnScene,
  table,
} from './seance';
import type { Jeu } from '../../../src/hote/elements';
import { composer, consulter, laisser, marcher, ordonnerLeGroupe, prendreLePret, rouvrir, sortir } from './route';
import { rendre } from './rendu';
import { projeterLeFilm } from '../film';
import { changerDeNiveau, choisirLaFaction, jouerAuNiveau, revenirAuxFactions, vivreLaSemaineZero } from './semaineZero';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { calculer, commencerLaSemaine, ordonner, ouvrirLaSemaine, poserLeCoup, prendre, repartir, resoudre, tenter } from './tour';
import { musique } from '../musique';
import { choisirUnFichier, enregistrerLeFichier, FICHIER_REFUSE } from '../../kit/fichier';
import { fichierDuHeros, importerAuRoster } from '../../../src/hote/roster';
import { preparerAQuai } from '../../../src/hote/commerce';
import { tenueAuClic } from '../pageDeGestion/commerce';
import type { PageDuDomaine } from '../partieDeGestion';
import { depuisBase64 } from '../../../src/lib/base64';
import { garanti } from '../../../src/lib/garanti';
import { jouerLeJeu, jouerLeReglage } from '../../../src/hote/jouerLeJeu';
import { coeurARouvrir, factionARouvrir } from '../../../src/hote/groupe';
import { combatOuvert } from '../combatALEcran';
import { presenceAuPoste } from '../../../src/hote/domaines';
import { laSemaineEnVue } from './compagnie';
import { type SujetDeConversation, choixAborde, offresDuLieu } from '../../../src/hote/enScene';
import { passagesDuMeneur } from '../../../src/hote/metierEnScene';
import { RECOMMANDE, REGARD_NEUF, type RegardAuComptoir } from '../../../src/hote/comptoirEnScene';
import type { OngletDeFiche } from '../../../src/hote/ficheEnScene';
import type { ChoixDuPersonnage } from '../../../src/hote/herosPrets';
import { presserDevant } from '../touches';

/** Le personnage que le joueur prend d'un fichier, ou qu'il y garde. MyEdO/game#5004 */
const importer = (seance: Seance) => choisirUnFichier('.json', (contenu) => {
  if (contenu) tenter(seance, () => {
    const roster = seance.o.roster!, lu = importerAuRoster(roster.de, etat(seance).catalogue, new TextDecoder().decode(depuisBase64(contenu)));
    if ('refus' in lu) throw new Error(lu.refus);
    roster.avis = lu.avis;
  });
}, seance.vie);
const exporter = (seance: Seance, id: string) => {
  const { nom, texte } = garanti(fichierDuHeros(seance.o.roster!.de, etat(seance).catalogue, id), id, 'héros du roster');
  void enregistrerLeFichier(nom, new Blob([texte], { type: 'application/json' })).then((fait) => { if (!fait) tenter(seance, () => { throw new Error(FICHIER_REFUSE); }); });
};
/** Retient à la page du domaine le réglage `jeu` ; faux : il se joue, et solde ce qu'elle préparait. */
function preparerAuDomaine(seance: Seance, jeu: Jeu): boolean {
  if (seance.ouvert !== 'domaine' || !seance.domaine) return false;
  const { page, tenue } = seance.domaine, preparee = preparerAQuai(tenue, jeu), { service, choisi, voie, sujet } = tenue;
  seance.domaine = { page, tenue: preparee ?? { service, choisi, voie, sujet } };
  if (preparee) rendre(seance);
  return preparee !== null;
}
/** Joue le geste `jeu` d'un élément de la page. */
const jouerLeGeste = (seance: Seance, jeu: Jeu) => (preparerAuDomaine(seance, jeu) ? undefined : 'quitter' in jeu ? laisser(seance)
  : 'roster' in jeu && 'importer' in jeu.roster ? importer(seance) : 'roster' in jeu && 'exporter' in jeu.roster ? exporter(seance, jeu.roster.exporter) : seance.semaine && !seance.panneau && !seance.semaine.page.lancee() && seance.semaine.page.prendre(jeu, seance.semaine.choisis) ? rendre(seance) : 'type' in jeu && jeu.type === NOM_DE_VERBE.cliquerLaCase ? marcher(seance, ...(jeu.args as [Parameters<typeof marcher>[1], string?]))
  : seJoueEnScene(seance) && !seance.visite && 'type' in jeu && jeu.type === NOM_DE_VERBE.fenetreValider && etat(seance).preparation ? ordonnerLeGroupe(seance, () => poserLeCoup(seance, jouerLeJeu(table(seance), jeu, seance.panneau)))
  : seJoueEnScene(seance) && 'type' in jeu && jeu.type === NOM_DE_VERBE.ordonner && (!auJourLeJour(seance) || seance.joueur.prendLeTour(jeu.args as Parameters<typeof seance.joueur.prendLeTour>[0])) ? ordonnerLeGroupe(seance, () => poserLeCoup(seance, jouerLeJeu(seance.o, jeu, seance.panneau))) : tenter(seance, () => {
  if ('coeur' in jeu) return rouvrir(seance, coeurARouvrir(etat(seance), jeu.coeur), jeu.coeur, seance.joueur.faction() ?? undefined);
  if ('faction' in jeu) {
    seance.regardee = `faction/${jeu.faction}`;
    return seance.campagne.guide && !seance.tableEnLigne ? projeterLeFilm(seance.section, seance.campagne.films?.factions[jeu.faction], seance.vie, () => tenter(seance, () => choisirLaFaction(seance, jeu.faction))) : rouvrir(seance, factionARouvrir(etat(seance), jeu.faction), seance.joueur.coeur(), jeu.faction);
  }
  const raison = refusDuGeste(seance, jeu);
  if (raison) throw new Error(raison);
  // Un geste déroulé reste ouvert tant que la fiche ne change pas de porteur ; celui qui se confirme se referme.
  if (seance.deroule === 'poser-le-butin' || !(seance.panneau && 'fiche' in seance.panneau) || ('fiche' in jeu && jeu.fiche?.porteur !== seance.panneau.fiche.porteur)) seance.deroule = '';
  seance.renvoyer = false;
  // Le choix qu'offrait une chose de la scène se referme au geste joué ; toute autre personne abordée le reste.
  if (choixAborde(etat(seance), seance.aborde)) seance.aborde = null;
  const la = seance.joueur.lieu();
  if ('creation' in jeu && jeu.creation?.geste === 'ouvrir') seance.joueur.ouvrirLaCreation(seance.panneau).forEach((c) => poserLeCoup(seance, c));
  poserLeCoup(seance, jouerLeJeu(table(seance), jeu, seance.panneau));
  if (!seance.visite) seance.refus = seance.joueur.suivre(jeu, seance.panneau, (c) => poserLeCoup(seance, c));
  if (seance.ouvert === 'pistes' || (seJoueEnScene(seance) && seance.joueur.lieu() !== la)) seance.ouvert = null;
  if (seance.semaine && 'type' in jeu && jeu.type === NOM_DE_VERBE.designerLeLieutenant) seance.semaine = { ...seance.semaine, choisis: [String(jeu.args[0])], volet: 'ordre' };
  // Les recrues se présentent, et restent devant le groupe tant qu'il en engage. MyEdO/game#7875
  if ('type' in jeu && (jeu.type === NOM_DE_VERBE.prendreLOffre || jeu.type === NOM_DE_VERBE.changerDeCompagnie)) seance.sujet = 'recrues';
}));
/** Joue le réglage `reglage` du menu. */
const jouerLeReglageDuMenu = (seance: Seance, reglage: Parameters<typeof jouerLeReglage>[2]) => tenter(seance, () => {
  const reprise = jouerLeReglage(table(seance), seance.stockage, reglage, seance.panneau);
  if (reprise) poserLeCoup(seance, reprise);
  musique.reaccorder();
});
/** La page elle-même : la promenade, le départ, la fermeture. Rend `true` si le clic y a servi. */
const cliquerLaPage = (seance: Seance, cible: Element): boolean => {
  if (cible.closest('[data-detail]:not([data-jeu], [aria-disabled])')) { rendre(seance); return true; }
  if (cible.closest('[data-parcourir]') && seance.destination && seance.promenade && !seance.balade && !combatOuvert()) {
    const lieu = seance.joueur.lieu();
    if (!lieu) { return true; }
    // Un marchand de la ville sert à l'écran du lieu, ouvert derrière la promenade.
    poserLeCoup(seance, seance.joueur.ouvrirLeLieu(seance.panneau));
    seance.section.hidden = true;
    const controle = seance.promenade.ouvrir({ ...seance.destination, climat: seance.joueur.climat, service: (lieu, service) => consulter(seance, lieu, service), auPoste: presenceAuPoste(() => etat(seance)) }, () => {
      seance.balade = undefined;
      seance.section.hidden = false;
      tenter(seance, () => {});
      seance.section.querySelector<HTMLElement>('[data-parcourir]')?.focus();
    });
    seance.balade = { controle, lieu, marchand: false };
    return true;
  }
  if (cible.closest('[data-geste="continuer"]')) {
    seance.abandon = false;
    rendre(seance);
    return true;
  }
  if (cible.closest('[data-observer]:enabled, [data-geste="abandonner"]')) { quitter(seance); return true; }
  if (cible.closest('[data-geste="commencer"]:enabled')) {
    if (seance.tableEnLigne) seance.tableEnLigne.fondee();
    else tenter(seance, () => { if (!enHistoire(seance)) seance.joueur.commencer((c) => poserLeCoup(seance, c)); });
    return true;
  }
  const niveau = cible.closest<HTMLElement>('.gs-niveau')?.dataset.niveau;
  if (niveau) {
    seance.niveauTenu = niveau;
    rendre(seance);
    return true;
  }
  if (cible.closest('[data-geste="jouer-au-niveau"]')) { tenter(seance, () => (seance.semaineZero ? jouerAuNiveau(seance) : changerDeNiveau(seance))); return true; }
  if (cible.closest('[data-geste="niveau"]')) { tenter(seance, () => { seance.niveauTenu = seance.niveauTenu ? null : niveauDe(seance); }); return true; }
  if (cible.closest('[data-geste="semaine-zero"]')) { tenter(seance, () => vivreLaSemaineZero(seance)); return true; }
  if (cible.closest('[data-geste="titre"]')) { quitter(seance); return true; }
  if (cible.closest('[data-geste="laisser"]')) { laisser(seance); return true; }
  if (cible.closest('[data-geste="factions"]')) { tenter(seance, () => (seance.semaineZero ? revenirAuxFactions(seance) : rouvrir(seance, { graine: etat(seance).suiteDesBrouillons.graine }, seance.joueur.coeur(), undefined))); return true; }
  if (cible.closest('[data-geste="recrues-vues"]')) {
    seance.sujet = null;
    rendre(seance);
    return true;
  }
  const vise = cible.closest<HTMLElement>('[data-regarde]');
  if (vise) {
    seance.regardee = vise.dataset.regarde;
    rendre(seance);
    return true;
  }
  const debut = cible.closest<HTMLElement>('[data-origine]')?.dataset.origine;
  if (debut) {
    seance.origine = debut;
    rendre(seance);
    return true;
  }
  const commence = cible.closest<HTMLElement>('[data-commencer]')?.dataset.commencer;
  if (commence) { tenter(seance, () => {
    const non = seance.joueur.refusDuDepart();
    if (non) throw new Error(non);
    seance.joueur.commencer((c) => poserLeCoup(seance, c), commence);
  }); return true; }
  if (cible.closest('[data-geste="scene"]')) {
    seance.ouvert = null;
    tenter(seance, () => { if (seance.fermerLeLieu) poserLeCoup(seance, jouerLeJeu(seance.o, seance.fermerLeLieu, seance.panneau)); });
    return true;
  }
  return false;
};
/** La semaine qui se prépare, ses moments et son bilan. Rend `true` si le clic y a servi. */
const cliquerLaSemaine = (seance: Seance, cible: Element): boolean => {
  const moment = cible.closest<HTMLElement>('[data-moment-lu]');
  if (moment) {
    seance.momentsLus++;
    const { entrer } = moment.dataset;
    if (entrer) tenter(seance, () => {
      seance.auQuartierPris = true;
      poserLeCoup(seance, jouerLeJeu(seance.o, JSON.parse(entrer) as Jeu, seance.panneau));
    });
    else rendre(seance);
    return true;
  }
  if (cible.closest('[data-bilan-lu]')) { tenter(seance, () => (seance.semaineZero?.enCours ? seance.semaineZero.enCours.finir() : commencerLaSemaine(seance))); return true; }
  if (seance.semaine && !seance.calculDu) {
    const { page, choisis } = seance.semaine;
    const pris = cible.closest<HTMLElement>('[data-semaine-membres]')?.dataset.semaineMembres?.split(',');
    const volet = cible.closest<HTMLElement>('[data-semaine-volet]')?.dataset.semaineVolet as SemaineOuverte['volet'] | undefined;
    if (pris || volet) {
      seance.semaine = { page, choisis: pris ?? choisis, volet: volet ?? 'ordre' };
      rendre(seance);
      return true;
    }
    if (cible.closest('[data-semaine-plan]')) { tenter(seance, () => page.enVue(choisis).choix.plan!.jeux.forEach((jeu) => poserLeCoup(seance, jouerLeJeu(seance.o, jeu, seance.panneau)))); return true; }
    if (cible.closest('[data-semaine-rester]')) {
      page.fermer();
      seance.semaine = null;
      rendre(seance);
      return true;
    }
    if (cible.closest('[data-semaine-passer]:not([aria-disabled="true"])')) { prendre(seance, () => {
      retenirLaBande(seance);
      seance.semainePassee = laSemaineEnVue(seance, { page, choisis, volet: 'ordre' });
      calculer(seance, function* () { yield page.lancer(); });
    }); return true; }
  }
  return false;
};
/** Ce que la scène dit, et la fiche en scène. Rend `true` si le clic y a servi. */
const cliquerLeRecit = (seance: Seance, cible: Element): boolean => {
  const dit = cible.closest<HTMLElement>('[data-sujet]');
  if (dit) {
    seance.sujet = (dit.dataset.sujet || null) as SujetDeConversation | null;
    rendre(seance);
    return true;
  }
  if (cible.closest('[data-fouille-lue]')) {
    seance.recus = [];
    seance.depuis = seance.journal.length;
    rendre(seance);
    return true;
  }
  const lu = cible.closest<HTMLElement>('[data-chapitre-lu]')?.dataset.chapitreLu;
  if (lu !== undefined) {
    seance.chapitreLu = lu;
    rendre(seance);
    return true;
  }
  if (cible.closest('[data-metier-lu]')) {
    seance.metiersVus = passagesDuMeneur(etat(seance));
    rendre(seance);
    return true;
  }
  const regarde = cible.closest<HTMLElement>('[data-regard]')?.dataset.regard;
  if (regarde) {
    seance.regard = { ...seance.regard, ...(JSON.parse(regarde) as Partial<RegardAuComptoir>) };
    seance.refus = null;
    rendre(seance);
    return true;
  }
  const aProgresser = cible.closest<HTMLElement>('[data-a-progresser]')?.dataset.aProgresser;
  if (aProgresser) {
    seance.onglet = 'progression';
    seance.deroule = '';
    seance.panneau = { fiche: { porteur: aProgresser } };
    rendre(seance);
    return true;
  }
  const aAcheter = cible.closest<HTMLElement>('[data-a-acheter]')?.dataset.aAcheter;
  if (aAcheter && seance.panneau && 'fiche' in seance.panneau) {
    seance.onglet = 'achats';
    seance.deroule = '';
    seance.panneau = { fiche: { porteur: seance.panneau.fiche.porteur, objet: aAcheter } };
    rendre(seance);
    return true;
  }
  const versLOnglet = cible.closest<HTMLElement>('[data-onglet-de-fiche]')?.dataset.ongletDeFiche;
  if (versLOnglet && seance.panneau && 'fiche' in seance.panneau) {
    seance.onglet = versLOnglet as OngletDeFiche;
    seance.deroule = '';
    seance.panneau = { fiche: { porteur: seance.panneau.fiche.porteur } };
    rendre(seance);
    return true;
  }
  const aDerouler = cible.closest<HTMLElement>('.gs-fiche [data-a="presse"]')?.dataset.id;
  if (aDerouler) {
    seance.deroule = seance.deroule === aDerouler ? '' : aDerouler;
    rendre(seance);
    return true;
  }
  return false;
};
/** La carte, la compagnie et le lieu. Rend `true` si le clic y a servi. */
const cliquerLeLieu = (seance: Seance, cible: Element): boolean => {
  const auQuartier = cible.closest<HTMLElement>('[data-quartier]')?.dataset.quartier;
  if (auQuartier !== undefined) {
    seance.quartier = auQuartier;
    if (!cible.closest('[data-ouvrir]')) { rendre(seance); return true; }
  } else if (cible.closest('[data-ouvrir="carte"]')) seance.quartier = null;
  const aOuvrir = cible.closest<HTMLElement>('[data-ouvrir]')?.dataset.ouvrir;
  const choisi = cible.closest<HTMLElement>('[data-membre-en-scene]')?.dataset.membreEnScene;
  if (choisi) { tenter(seance, () => { seance.membre = choisi; seance.troupe = null; seance.renvoyer = false; }); return true; }
  const besoins = cible.closest<HTMLElement>('[data-besoins]')?.dataset.besoins;
  if (besoins !== undefined) { tenter(seance, () => { seance.besoins = besoins || null; }); return true; }
  const versLaTroupe = cible.closest<HTMLElement>('[data-troupe-en-scene]')?.dataset.troupeEnScene;
  if (versLaTroupe) { tenter(seance, () => { seance.troupe = versLaTroupe; seance.renvoyer = false; }); return true; }
  if (cible.closest('[data-renvoyer]')) { tenter(seance, () => { seance.renvoyer = !seance.renvoyer; }); return true; }
  const donneur = cible.closest<HTMLElement>('[data-donner]')?.dataset.donner;
  if (donneur) { tenter(seance, () => {
    seance.onglet = 'possessions';
    seance.deroule = 'donner';
    seance.panneau = { fiche: { porteur: donneur } };
  }); return true; }
  const charge = cible.closest<HTMLElement>('[data-alleger]')?.dataset.alleger;
  if (charge) { tenter(seance, () => {
    if (seance.fermerLeLieu) poserLeCoup(seance, jouerLeJeu(seance.o, seance.fermerLeLieu, seance.panneau));
    seance.ouvert = 'compagnie';
    seance.aborde = seance.troupe = null;
    seance.membre = charge;
    seance.renvoyer = false;
  }); return true; }
  const deReserve = cible.closest<HTMLElement>('[data-geste-de-reserve]')?.dataset.gesteDeReserve;
  if (deReserve) { tenter(seance, () => { seance.gesteDeReserve = deReserve; }); return true; }
  const page = cible.closest<HTMLElement>('[data-domaine]')?.dataset.domaine as PageDuDomaine | undefined;
  if (page) { tenter(seance, () => { seance.ouvert = 'domaine'; seance.domaine = { page, tenue: {} }; }); return true; }
  const regle = seance.ouvert === 'domaine' && seance.domaine && cible.closest<HTMLElement>('[data-commerce-service], [data-commerce-choisi], [data-commerce-voie]');
  if (regle) { tenter(seance, () => { seance.domaine = { ...seance.domaine!, tenue: tenueAuClic(seance.domaine!.tenue, regle.dataset) }; }); return true; }
  if (aOuvrir) { tenter(seance, () => {
    seance.ouvert = aOuvrir as typeof seance.ouvert;
    seance.aborde = null;
  }); return true; }
  const offre = cible.closest<HTMLElement>('[data-offre]')?.dataset.offre;
  if (offre) { tenter(seance, () => {
    seance.ouvert = null;
    seance.aborde = offre;
    poserLeCoup(seance, jouerLeJeu(table(seance), offresDuLieu(etat(seance)).find((x) => x.id === offre)!.jeu, seance.panneau));
  }); return true; }
  if (cible.closest('[data-geste="nuit"]')) { tenter(seance, () => poserLeCoup(seance, seance.joueur.nuit(seance.panneau))); return true; }
  return false;
};
/** L'origine de l'histoire et la composition de qui la vit. Rend `true` si le clic y a servi. */
const cliquerLOrigine = (seance: Seance, cible: Element): boolean => {
  const dite = cible.closest<HTMLElement>('[data-origine-dite]')?.dataset.origineDite;
  if (dite !== undefined) {
    seance.origine = dite || seance.origine;
    seance.origineDite = dite !== '';
    if (seance.enComposition) seance.enComposition = { ...seance.enComposition, ouvert: false };
    const tenue = seance.o.partie.etat().party.length > 0 && !seance.joueur.devantLOrigine(seance.origine!).refus;
    const premier = seance.origineDite && !tenue && seance.campagne.prets.find((p) => !seance.joueur.devantLOrigine(seance.origine!, p).refus);
    if (premier) prendreLePret(seance, premier.id);
    else rendre(seance);
    return true;
  }
  if (cible.closest('[data-geste="creer"]')) { tenter(seance, () => {
    const depuis = seance.campagne.prets.find((p) => p.id === seance.pret) ?? seance.campagne.prets.find((p) => !seance.joueur.devantLOrigine(seance.origine!, p).refus)!;
    seance.pret = null;
    composer(seance, seance.joueur.aComposer(seance.origine!, depuis), 'metier');
  }); return true; }
  const volet = cible.closest<HTMLElement>('[data-volet-du-heros]')?.dataset.voletDuHeros;
  if (seance.enComposition && (volet || cible.closest('[data-geste="composer"]'))) {
    seance.enComposition = { ...seance.enComposition, ouvert: true, volet: (volet ?? seance.enComposition.volet) as 'peuple' | 'metier' };
    rendre(seance);
    return true;
  }
  if (seance.enComposition && cible.closest('[data-geste="autre-nom"]')) {
    const { brouillon, volet: montre, noms } = seance.enComposition;
    tenter(seance, () => composer(seance, { ...brouillon, label: '' }, montre, noms + 1));
    return true;
  }
  const auChoix = cible.closest<HTMLElement>('[data-choix]')?.dataset;
  if (auChoix && seance.enComposition) {
    const { brouillon, volet: montre } = seance.enComposition;
    const choix = auChoix.choix as ChoixDuPersonnage;
    const suivant = seance.joueur.apresLeChoix(brouillon, choix, auChoix.choisi!);
    if (choix !== 'classe') { tenter(seance, () => composer(seance, suivant, montre)); return true; }
    seance.enComposition = { ...seance.enComposition, brouillon: suivant };
    rendre(seance);
    return true;
  }
  const pris = cible.closest<HTMLElement>('[data-heros-pret]')?.dataset.herosPret;
  if (pris) { prendreLePret(seance, pris); return true; }
  return false;
};
/** Le départ, le tour et la semaine. Rend `true` si le clic y a servi. */
const cliquerLaRoute = (seance: Seance, cible: Element): boolean => {
  const vers = cible.closest<HTMLElement>('[data-partir]:not(:disabled)')?.dataset.partir;
  if (vers) { sortir(seance, vers); return true; }
  if (cible.closest('[data-tour]')) {
    if (seance.tableEnLigne) ordonner(seance, seance.tableEnLigne);
    else resoudre(seance);
    return true;
  }
  if (cible.closest('[data-repartir]:enabled')) { tenter(seance, () => repartir(seance)); return true; }
  if (cible.closest('[data-interlude]')) tenter(seance, () => {
    if (seance.fermerLeLieu) poserLeCoup(seance, jouerLeJeu(seance.o, seance.fermerLeLieu, seance.panneau));
    ouvrirLaSemaine(seance);
  });
  return false;
};

/** Branche les touches et les clics de la page de `seance`. */
export function brancherLaSeance(seance: Seance) {
  const { section, vie } = seance;
  seance.brancher((jeu) => jouerLeGeste(seance, jeu), (reglage) => jouerLeReglageDuMenu(seance, reglage));
  addEventListener('keydown', (e) => {
    if (!section.hidden && !combatOuvert()) presserDevant(section, e);
  }, { signal: vie });
  // L'échoppe s'ouvre à la chose que la bande veut, avant que le même clic n'y mène.
  section.addEventListener('click', (e) => {
    const voulu = (e.target as Element).closest<HTMLElement>('[data-voulu]')?.dataset.voulu;
    if (voulu) seance.regard = { ...REGARD_NEUF, onglet: RECOMMANDE, choisi: voulu };
  }, { capture: true });
  section.addEventListener('click', (e) => { seance.regarde = (e.target as Element).closest<HTMLElement>('[data-detail]')?.dataset.detail ?? seance.regarde; }, { capture: true });
  const clics = [cliquerLaPage, cliquerLaSemaine, cliquerLeRecit, cliquerLeLieu, cliquerLOrigine, cliquerLaRoute];
  section.addEventListener('click', (e) => { clics.some((cliquer) => cliquer(seance, e.target as Element)); });
  // Un nom proposé se remplace d'une frappe.
  section.addEventListener('focusin', (e) => (e.target as Element).closest<HTMLInputElement>('[data-champ="nom-du-heros"]')?.select(), { signal: vie });
  section.addEventListener('change', (e) => {
    const nom = (e.target as Element).closest<HTMLInputElement>('[data-champ="nom-du-heros"]');
    if (!nom || !seance.enComposition) return;
    const { brouillon, volet } = seance.enComposition;
    tenter(seance, () => composer(seance, { ...brouillon, label: nom.value.trim() }, volet));
  }, { signal: vie });
}
