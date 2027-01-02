/**
 * LE PANNEAU D'UN HÔTE ET LE JEU QUI LE CHANGE (#5205) : la transition commune aux hôtes du panneau qu'ils tiennent
 * par-dessus la partie (`PanneauDeLHote` : la fiche, la création d'un héros, le Compendium) sous un `Jeu` (`./elements`) : un
 * appel ou une suite d'appels joués par la porte (`jouerLAppel`), la fiche ouverte ou fermée, un geste de la création,
 * un geste du Compendium ; la
 * création qu'un appel demande (`demandeUnHeros`) ; les lignes que le journal ajoute. Ce que chaque hôte fait d'un
 * résultat (ses jetons vidés ou programmés) et le roster de son jeu sont à lui (`HoteDuPanneau`). Le panneau est un état
 * de l'hôte ; la création en cours qu'il montre est à la partie (`creationDuSiege`, #6048).
 */
import {
  cleDuGesteDeCreation,
  creationDuSiege,
  draftFromHero,
  estEquipee,
  ficheDuPorteur,
  fenetreDuJeu,
  GESTES_DE_LA_CREATION,
  herosDuRosterOfferts,
  horlogeVirtuelle,
  idDeRosterDuHeros,
  refusDOuvrirLaCreation,
  type GesteDuJeu,
  type FicheDuPorteur,
  type ResultatDeLAppel,
  humanizeRefus,
} from '../noyau/index';
import { NOM_DE_VERBE } from './verbes.generated';
import { GENRE_DU_HEROS } from '../lib/idDeHerosDuRoster';
import { garanti } from '../lib/garanti';
import { jusquAuBout } from '../lib/jusquAuBout';
import type { Stockage } from '../lib/stockage';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import { compendiumOuvert, gesteDesZones, gesteDuCompendium, jouerAuCompendium, zonesDeConsultation } from './compendium';
import { lignesDuJournal } from './ecran/ensemble';
import type { Appel, CompendiumOuvert, CreationOuverte, FicheOuverte, Jeu, Ligne, PanneauDeLHote } from './elements';
import { graineDEntropie, idDEntropie } from './entropie';
import { envoyerLIntention, jouerLAppel } from './geste';
import { fenetreADessiner } from './gestes';
import { ErreurDeGeste, valider, type PartieAuGroupe } from './partie';
import type { EtatPourLaProjection } from './formesDeLaProjection';
import { choisirSansJoueur, jouerLesGestesAttendus } from './rencontre';
import { jouerUnReglage } from './reglages';
import { chargerLeRoster, engagerLeHeros, retirerDuRoster, type RosterDuJeu, type RosterTenu } from './roster';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

type Possessions = FicheDuPorteur['possessions'];

/** La partie que tient un hôte : la partie au groupe, le rang de la prochaine ligne du journal et le jour de la
 *  dernière (`lignesDuJournal`), et le roster de son jeu, absent d'un jeu qui n'en garde pas. */
export interface PartieDeLHote extends PartieAuGroupe {
  lignes: number;
  jour: number | null;
  roster?: RosterTenu;
}

/** Ce que l'hôte joint au jeu : ce qu'il fait du résultat de chaque appel joué (ses jetons vidés, programmés), et le
 *  roster de son jeu où l'engagement d'un héros écrit son entrée (`engagerLeHeros`), `null` sans. */
export interface HoteDuPanneau {
  apresLAppel: (resultat: ResultatDeLAppel) => void;
  roster: RosterDuJeu | null;
}

/** Ce qu'un geste laisse à l'hôte : le panneau qu'il tient, les lignes que le journal ajoute, et les résultats de ses
 *  appels, reprises de l'horloge comprises, dans leur ordre. */
export interface CoupJoue {
  panneau: PanneauDeLHote;
  journal: Ligne[];
  resultats: ResultatDeLAppel[];
}

/** L'événement du noyau qui demande la création d'un héros neuf (`EVT.HEROS_A_CREER`, `src/noyau/bus.ts`). */
export const demandeUnHeros = (e: ResultatDeLAppel['evenements'][number]): boolean => e.type === 'emis' && e.evt === 'heros_a_creer';

/** L'appel du geste `g` de la création en cours (`GESTES_DE_LA_CREATION`) : son verbe sur la fenêtre et l'axe qu'il
 *  pose, puis la valeur `valeur` d'un choix. */
const appelDeLaCreation = (g: GesteDuJeu, ...valeur: string[]): Appel => ({ type: g.verbe, args: [g.fenetre, ...(g.axe ? [g.axe] : []), ...valeur] });

/** La création en cours du siège de `o` montrée à sa première page : sans `heroId`, reprise si le siège en a une, sinon
 *  ouverte (`ouvrirLaCreation`), à engager au roster sous un id de son entropie ; avec, ouverte sur le héros du groupe
 *  `heroId`, à engager en sa place sous l'id de son entrée de roster (`idDeRosterDuHeros`), ou un id de son entropie s'il
 *  n'en a pas, au brouillon exact de cette entrée, sinon à celui que son héros rend (`draftFromHero`). L'appel est
 *  remis à `hote.apresLAppel` ; son refus (`refusDOuvrirLaCreation`) sinon, sans rien envoyer. La page se lit au
 *  brouillon quand il arrive (`CreationOuverte`) : chez un invité, l'ouverture part à l'hôte. */
function creationMontree(o: PartieDeLHote, hote: HoteDuPanneau, heroId?: string, origine?: string): { creation: CreationOuverte } | { refus: string } {
  const etat = o.partie.etat();
  if (heroId === undefined && creationDuSiege(etat)) return { creation: { page: null } };
  const refus = refusDOuvrirLaCreation(etat, { heroId });
  if (refus) return { refus: humanizeRefus(refus, etat.catalogue) };
  const heros = etat.party.find((h) => h.id === heroId);
  const roster = heros ? chargerLeRoster(hote.roster, etat.catalogue) : [];
  const idDeLEntree = (heros && idDeRosterDuHeros(roster, heros)) ?? idDEntropie(GENRE_DU_HEROS);
  const depart = heros && (roster.find((e) => e.hero.id === idDeLEntree)?.draft ?? draftFromHero(heros, graineDEntropie(), etat.catalogue));
  const ne = origine === undefined ? {} : { origine };
  hote.apresLAppel(jouerLAppel(o.partie, { type: NOM_DE_VERBE.ouvrirLaCreation, args: depart ? [{ idDeLEntree, heroId, ...ne }, depart] : [{ idDeLEntree, ...ne }] }));
  return { creation: { page: null } };
}

/** Le panneau `panneau` sans le panneau `cle` : sans panneau s'il est celui ouvert, l'autre laissé ouvert sinon. */
const sansLePanneau = (panneau: PanneauDeLHote, cle: 'fiche' | 'creation' | 'compendium'): PanneauDeLHote => (panneau && cle in panneau ? null : panneau);

/** Le Compendium `ouvert` après le geste `g`, joué sur sa session (`jouerAuCompendium`). */
const compendiumApres = (ouvert: CompendiumOuvert, g: Parameters<typeof jouerAuCompendium>[1]): PanneauDeLHote => ({ compendium: { ...ouvert, session: jouerAuCompendium(ouvert.session, g) } });

/** Le panneau `panneau` après le jeu `jeu` du Compendium : fermé (`null`), la fiche d'où il s'est ouvert rouverte ; un
 *  renvoi (`suivre`), que tout terme de l'écran qui désigne une entrée porte, joué sur le Compendium ouvert, ou qui
 *  l'ouvre sur son entrée par-dessus la fiche ouverte (`compendiumOuvert`), sous le catalogue de la partie de `o` ; un
 *  autre geste, celui d'un bouton de ses zones (`gesteDesZones`, `zonesDeConsultation`). */
function panneauDuCompendium(o: PartieDeLHote, jeu: { compendium: Parameters<typeof jouerAuCompendium>[1] | null }, panneau: PanneauDeLHote): PanneauDeLHote {
  const ouvert = panneau && 'compendium' in panneau ? panneau.compendium : null;
  const g = jeu.compendium;
  if (g === null) return ouvert?.fiche ? { fiche: ouvert.fiche } : sansLePanneau(panneau, 'compendium');
  if (g.geste === 'suivre') {
    if (ouvert) return compendiumApres(ouvert, g);
    const { geste: _, ...cible } = g;
    const catalogue = o.partie.etat().catalogue;
    return { compendium: { session: compendiumOuvert(null, [], cible, catalogue, coeurDeLaPartie(catalogue)), fiche: panneau && 'fiche' in panneau ? panneau.fiche : null } };
  }
  valider(ouvert, `compendium : ${g.geste}, sans Compendium ouvert`);
  return compendiumApres(ouvert!, gesteDesZones(zonesDeConsultation(ouvert!.session), ouvert!.session, jeu));
}

/** La fiche `ouverte` après un geste qui a laissé à son porteur les possessions `apres`, de `avant` : ce qui reste de la possession
 *  choisie, sinon la suivante de son sac, à défaut la précédente ; telle quelle si le geste n'y a pas touché. MyEdO/game#7875 */
function ficheApres(ouverte: FicheOuverte, avant: Possessions, apres: Possessions): FicheOuverte {
  const choisie = avant.find((p) => p.uid === ouverte.objet);
  if (!choisie) return ouverte;
  const reste = (p: Possessions[number]) => apres.find((x) => p.exemplaires.some(({ uid }) => x.exemplaires.some((y) => y.uid === uid)));
  const sac = avant.filter((p) => !estEquipee(p)), rang = sac.indexOf(choisie);
  const suite = reste(choisie) ?? (rang < 0 ? undefined : [...sac.slice(rang + 1), ...sac.slice(0, rang).reverse()].map(reste).find((p) => p));
  return suite && suite.uid === choisie.uid && suite.nombre === choisie.nombre ? ouverte : { porteur: ouverte.porteur, ...(suite ? { objet: suite.uid } : {}) };
}

/** Le panneau que tient l'hôte après le jeu `jeu` sous le panneau `panneau`, chaque appel joué sur `o` remis à
 *  `hote.apresLAppel` : un appel, sauf un formulaire des zones du Compendium ouvert, qui s'y joue, ou une suite
 *  d'appels qui s'arrête dès qu'une fenêtre que l'appel suivant ne vise pas tient la main (`fenetreDuJeu`) ; la fiche ouverte, ou fermée ; un
 *  geste du Compendium (`panneauDuCompendium`) ; un geste de la création en cours du siège, joué par sa fenêtre : la
 *  page, un geste offert du brouillon, l'abandon, l'engagement (`GESTES_DE_LA_CREATION`), qui écrit d'abord l'entrée
 *  du héros au roster de son jeu (`hote.roster`), puis l'engage au groupe et ferme la page ; un héros du roster recruté au groupe, ou retiré du roster. La fiche ouverte suit ce que ses appels font de la
 *  possession choisie (`ficheApres`). */
export function panneauApres(o: PartieDeLHote, jeu: Jeu, panneau: PanneauDeLHote, hote: HoteDuPanneau): PanneauDeLHote {
  const jouer = (a: Appel) => hote.apresLAppel(jouerLAppel(o.partie, a));
  const possessions = () => (panneau && 'fiche' in panneau && ficheDuPorteur(o.partie.etat(), panneau.fiche.porteur)?.possessions) || [];
  const avant = possessions();
  const suivi = () => (panneau && 'fiche' in panneau ? { fiche: ficheApres(panneau.fiche, avant, possessions()) } : panneau);
  if ('type' in jeu) {
    const ouvert = panneau && 'compendium' in panneau ? panneau.compendium : null;
    const formulaire = ouvert && gesteDuCompendium(zonesDeConsultation(ouvert.session), ouvert.session, jeu);
    if (formulaire) return compendiumApres(ouvert!, formulaire);
    jouer(jeu);
    return suivi();
  }
  if ('suite' in jeu) {
    const [premier, ...reste] = jeu.suite;
    jouer(premier);
    for (const a of reste) {
      const tenue = fenetreDuJeu(o.partie.etat());
      if (tenue && a.args[0] !== tenue.cle) break;
      jouer(a);
    }
    return suivi();
  }
  if ('fiche' in jeu) return jeu.fiche ? { fiche: jeu.fiche } : sansLePanneau(panneau, 'fiche');
  if ('compendium' in jeu) return panneauDuCompendium(o, jeu, panneau);
  if ('creation' in jeu) {
    const g = jeu.creation;
    const enCours = creationDuSiege(o.partie.etat());
    if (g === null) {
      if (enCours) jouer(appelDeLaCreation(GESTES_DE_LA_CREATION.abandonner));
      return sansLePanneau(panneau, 'creation');
    }
    if (g.geste === 'ouvrir') {
      const montree = creationMontree(o, hote, ...g.args);
      if ('refus' in montree) throw new ErreurDeGeste('regle', montree.refus);
      return montree;
    }
    const ouverte = panneau && 'creation' in panneau ? panneau.creation : null;
    if (!ouverte || !enCours) throw new ErreurDeGeste('regle', `creation : ${g.geste}, sans création ouverte`);
    if (g.geste === 'page') return { creation: { page: g.args[0] } };
    if (g.geste !== 'engager') {
      jouer(appelDeLaCreation(GESTES_DE_LA_CREATION.jouer, cleDuGesteDeCreation(g)));
      return panneau;
    }
    if ('idDeLEntree' in enCours.entree) {
      const engage = engagerLeHeros(hote.roster, o.partie.etat(), enCours.brouillon, idDEntropie, enCours.entree.idDeLEntree, enCours.entree.heroId);
      if ('refus' in engage) throw new ErreurDeGeste('regle', engage.refus);
    }
    jouer(appelDeLaCreation(GESTES_DE_LA_CREATION.engager));
    return creationDuSiege(o.partie.etat()) ? panneau : null;
  }
  if ('roster' in jeu) {
    const g = jeu.roster, etat = o.partie.etat();
    if ('retirer' in g) {
      retirerDuRoster(hote.roster, etat.catalogue, g.retirer);
      return panneau;
    }
    if ('recruter' in g) {
      const offert = garanti(herosDuRosterOfferts(etat, chargerLeRoster(hote.roster, etat.catalogue)).find((h) => h.id === g.recruter), g.recruter, 'héros du roster');
      if (offert.refus) throw new ErreurDeGeste('regle', humanizeRefus(offert.refus, etat.catalogue));
      hote.apresLAppel(envoyerLIntention(o.partie, offert.recrutement));
      return panneau;
    }
  }
  throw new ErreurDeGeste('validation', `jeu hors du panneau : ${Object.keys(jeu).join(', ')}`);
}

/** Le panneau `panneau` après les événements `evenements` : la création du siège montrée (`creationMontree`) quand l'un
 *  d'eux demande un héros (`demandeUnHeros`), sauf déjà montrée ; laissé tel quel quand son ouverture se refuse. */
export function panneauDesEvenements(o: PartieDeLHote, panneau: PanneauDeLHote, evenements: ResultatDeLAppel['evenements'], hote: HoteDuPanneau): PanneauDeLHote {
  if ((panneau && 'creation' in panneau) || !evenements.some(demandeUnHeros)) return panneau;
  const montree = creationMontree(o, hote);
  return 'refus' in montree ? panneau : montree;
}

/** Les lignes du journal `journal` à la suite de celles de `o` (`lignesDuJournal`) : le rang de sa prochaine ligne et
 *  le jour de la dernière avancés. */
export function lignesSuivantes(o: PartieDeLHote, journal: ResultatDeLAppel['journal']): Ligne[] {
  const { lignes, jour } = lignesDuJournal(o.partie.etat(), o.lignes, journal, o.jour);
  o.lignes += journal.length;
  o.jour = jour;
  return lignes;
}

/** Le journal que la partie `o`, relue d'une sauvegarde, a gardé, en ses premières lignes, chaque jour à sa date. */
export function journalRelu(o: PartieDeLHote): Ligne[] {
  const { journal, reperesDuJournal } = o.partie.etat();
  return lignesSuivantes(o, journal.map((entree, i) => ({ de: 'journal', entree, heure: reperesDuJournal[i].heure })));
}

/** Ce que l'hôte sans stockage dont l'horloge se vide après chaque appel (`horlogeVirtuelle`) recueille des appels joués
 *  sur `o` : `vider` reçoit un résultat puis ses reprises de l'horloge, et cède après chacune ; `clore` en rend le coup :
 *  le panneau `panneau`, rouvert sur la création quand un événement la demande (`panneauDesEvenements`), les lignes du
 *  journal de chaque résultat et ces résultats. `ecouter` reçoit chaque résultat dès qu'il tombe, la partie dans l'état
 *  qu'il laisse, comme l'`ecouter` de `jouerLaRencontre` (`EcouteDeLaRencontre`, `src/hote/rencontre.ts`). */
function recueil(o: PartieDeLHote, ecouter?: (r: ResultatDeLAppel) => void) {
  const resultats: ResultatDeLAppel[] = [];
  const noter = (r: ResultatDeLAppel): void => {
    resultats.push(r);
    ecouter?.(r);
  };
  const recevoir = (r: ResultatDeLAppel): ReturnType<PartieDeLHote['jetons']['programmes']> => {
    noter(r);
    return o.jetons.programmes(r);
  };
  function* vider(r: ResultatDeLAppel): Generator<void, void> {
    yield* horlogeVirtuelle((id) => recevoir(o.jetons.reprendre(id)), recevoir(r)).viderParReprise();
  }
  const hote: HoteDuPanneau = { apresLAppel: (r) => jusquAuBout(vider(r)), roster: o.roster?.de ?? null };
  const clore = (panneau: PanneauDeLHote): CoupJoue => {
    const suivant = panneauDesEvenements(o, panneau, resultats.flatMap((r) => r.evenements), hote);
    return { panneau: suivant, journal: lignesSuivantes(o, resultats.flatMap((r) => r.journal)), resultats };
  };
  return { hote, noter, vider, clore };
}

/** Le premier refus de `resultats`, rédigé sous le catalogue de la partie de `o` ; `null` sans refus. #6853 */
export const refusDesResultats = (o: Pick<PartieDeLHote, 'partie'>, resultats: readonly ResultatDeLAppel[]): string | null =>
  humanizeRefus(resultats.find((r) => r.refus)?.refus ?? null, o.partie.etat().catalogue);

/** La fenêtre qui tient la main sur la création en cours du siège n'attend-elle que son dé : une étape à dé ou à table,
 *  que le joueur ne peut fixer ou qu'il a fixée, ou le bilan de ses jets ? PUR. MyEdO/game#7883 */
function deNuDeLaCreation(s: EtatPourLaProjection): boolean {
  const f = creationDuSiege(s) && fenetreDuJeu(s);
  if (!f || f.cle !== 'cascade') return false;
  const jet = f.etape && (f.etape.de ?? f.etape.table);
  if (f.etape && !jet) return false;
  return !jet || !!jet.result || !fenetreADessiner(s)!.gestes.some((g) => g.verbe === NOM_DE_VERBE.jetImposerLeResultat && g.ouvert);
}

/** Joue sur `o` le jeu `jeu` d'un élément, sous le panneau `panneau`, en hôte sans stockage (`recueil`), puis les dés nus
 *  qu'il lance sur la création (`deNuDeLaCreation`) : rend le panneau suivant (`panneauApres`) et les lignes du journal que ses appels écrivent ; `ecouter` reçoit chaque résultat
 *  dès qu'il tombe. */
export function jouerLeJeu(o: PartieDeLHote, jeu: Jeu, panneau: PanneauDeLHote, ecouter?: (r: ResultatDeLAppel) => void): CoupJoue {
  const { hote, noter, clore } = recueil(o, ecouter);
  const suivant = panneauApres(o, jeu, panneau, hote);
  jouerLesGestesAttendus(o, [], { ecouter: noter, choisir: choisirSansJoueur }, (s) => (deNuDeLaCreation(s) ? null : true));
  return clore(suivant);
}

/** Remet à l'hôte sans stockage (`recueil`) le résultat `r` d'un appel que l'hôte a joué sur `o` hors d'un élément,
 *  sous le panneau `panneau` : rend le panneau suivant et les lignes du journal que `r` et ses reprises écrivent ;
 *  `ecouter` reçoit chacun dès qu'il tombe. */
export const jouerLeResultat = (...args: Parameters<typeof resultatParReprise>): CoupJoue => jusquAuBout(resultatParReprise(...args));

/** `jouerLeResultat`, qui cède après chaque reprise de l'horloge : la page d'un hôte reste vivante pendant un tour du
 *  monde. MyEdO/game#5982 */
export function* resultatParReprise(o: PartieDeLHote, r: ResultatDeLAppel, panneau: PanneauDeLHote, ecouter?: (r: ResultatDeLAppel) => void): Generator<void, CoupJoue> {
  const { vider, clore } = recueil(o, ecouter);
  yield* vider(r);
  return clore(panneau);
}

/** Joue sur la partie `o` le réglage `reglage` pressé aux options, une préférence persistée à `stockage` (`jouerUnReglage`), et la reprise
 *  de sa cadence quand il la change : un jeton qu'elle programme et que nul ne reprend tient l'automate arrêté
 *  (`planifierLeTickAuto`) ; `null` quand rien ne se joue. */
export function jouerLeReglage(o: PartieDeLHote, stockage: Stockage | null, reglage: Appel, panneau: PanneauDeLHote, cat: Catalogue = catalogueDuProcessus()): CoupJoue | null {
  const reprise = jouerUnReglage(stockage, null, reglage, o.partie, cat);
  return reprise && jouerLeResultat(o, reprise, panneau);
}
