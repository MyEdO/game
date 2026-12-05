/**
 * LE PANNEAU D'UN HÔTE ET LE JEU QUI LE CHANGE (#5205) : la transition commune aux hôtes du panneau qu'ils tiennent
 * par-dessus la partie (`PanneauDeLHote` : la fiche, la création d'un héros, le Compendium) sous un `Jeu` (`./elements`) : un
 * appel ou une suite d'appels joués par la porte (`jouerLAppel`), la fiche ouverte ou fermée, un geste de la création,
 * un geste du Compendium ; la
 * création qu'un appel demande (`demandeUnHeros`) ; les lignes que le journal ajoute. Ce que chaque hôte fait d'un
 * résultat (ses jetons vidés ou programmés) et le roster de son jeu sont à lui (`HoteDuPanneau`). Un état de
 * l'hôte, jamais de la partie.
 */
import { horlogeVirtuelle, pagesDeCreation, type ResultatDeLAppel } from '../noyau/index';
import { compendiumOuvert, gesteDesZones, gesteDuCompendium, jouerAuCompendium, zonesDeConsultation } from './compendium';
import { apresLaCreation } from './creation';
import { lignesDuJournal } from './ecran';
import type { Appel, CompendiumOuvert, CreationOuverte, Jeu, Ligne, PanneauDeLHote } from './elements';
import { idDEntropie } from './entropie';
import { envoyerLIntention, jouerLAppel } from './geste';
import { fenetreADessiner } from './gestes';
import { ErreurDeGeste, valider, type PartieAuGroupe } from './partie';
import { engagerLeHeros, type RosterDuJeu } from './roster';

/** La partie que tient un hôte : la partie au groupe, le rang de la prochaine ligne du journal et le jour de la
 *  dernière (`lignesDuJournal`). */
export interface PartieDeLHote extends PartieAuGroupe {
  lignes: number;
  jour: number | null;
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

/** La création ouverte sur le prochain brouillon de la partie de `o` (`Partie.tirerUnBrouillon`), à sa première page. */
function creationNeuve(o: PartieDeLHote): CreationOuverte {
  const brouillon = o.partie.tirerUnBrouillon();
  return { brouillon, page: pagesDeCreation(brouillon, o.partie.etat().catalogue)[0] };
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
    return { compendium: { session: compendiumOuvert(null, [], cible, o.partie.etat().catalogue), fiche: panneau && 'fiche' in panneau ? panneau.fiche : null } };
  }
  valider(ouvert, `compendium : ${g.geste}, sans Compendium ouvert`);
  return compendiumApres(ouvert!, gesteDesZones(zonesDeConsultation(ouvert!.session), ouvert!.session, jeu));
}

/** Le panneau que tient l'hôte après le jeu `jeu` sous le panneau `panneau`, chaque appel joué sur `o` remis à
 *  `hote.apresLAppel` : un appel, sauf un formulaire des zones du Compendium ouvert, qui s'y joue, ou une suite
 *  d'appels qui s'arrête dès qu'une fenêtre tient la main (`fenetreADessiner`) ; la fiche ouverte, ou fermée ; un
 *  geste du Compendium (`panneauDuCompendium`) ; un geste de la création, dont l'engagement écrit l'entrée du héros au
 *  roster de son jeu (`hote.roster`) et envoie l'intention qui l'engage au groupe, puis ferme la création. */
export function panneauApres(o: PartieDeLHote, jeu: Jeu, panneau: PanneauDeLHote, hote: HoteDuPanneau): PanneauDeLHote {
  const jouer = (a: Appel) => hote.apresLAppel(jouerLAppel(o.partie, a));
  if ('type' in jeu) {
    const ouvert = panneau && 'compendium' in panneau ? panneau.compendium : null;
    const formulaire = ouvert && gesteDuCompendium(zonesDeConsultation(ouvert.session), ouvert.session, jeu);
    if (formulaire) return compendiumApres(ouvert!, formulaire);
    jouer(jeu);
    return panneau;
  }
  if ('suite' in jeu) {
    const [premier, ...reste] = jeu.suite;
    jouer(premier);
    for (const a of reste) {
      if (fenetreADessiner(o.partie.etat())) break;
      jouer(a);
    }
    return panneau;
  }
  if ('fiche' in jeu) return jeu.fiche ? { fiche: jeu.fiche } : sansLePanneau(panneau, 'fiche');
  if ('compendium' in jeu) return panneauDuCompendium(o, jeu, panneau);
  if ('creation' in jeu) {
    const g = jeu.creation;
    if (g === null) return sansLePanneau(panneau, 'creation');
    if (g.geste === 'ouvrir') return { creation: creationNeuve(o) };
    const ouverte = panneau && 'creation' in panneau ? panneau.creation : null;
    if (!ouverte) throw new ErreurDeGeste('regle', `creation : ${g.geste}, sans création ouverte`);
    if (g.geste !== 'engager') return { creation: apresLaCreation(ouverte, g, o.partie.etat().catalogue) };
    const engage = engagerLeHeros(hote.roster, o.partie.etat(), ouverte.brouillon, idDEntropie);
    if ('refus' in engage) throw new ErreurDeGeste('regle', engage.refus);
    hote.apresLAppel(envoyerLIntention(o.partie, engage.intention));
    return null;
  }
  throw new ErreurDeGeste('validation', `jeu hors du panneau : ${Object.keys(jeu).join(', ')}`);
}

/** Le panneau `panneau` après les événements `evenements` : la création ouverte sur un brouillon neuf quand l'un d'eux
 *  demande un héros (`demandeUnHeros`), sauf déjà ouverte. */
export function panneauDesEvenements(o: PartieDeLHote, panneau: PanneauDeLHote, evenements: ResultatDeLAppel['evenements']): PanneauDeLHote {
  return (panneau && 'creation' in panneau) || !evenements.some(demandeUnHeros) ? panneau : { creation: creationNeuve(o) };
}

/** Les lignes du journal `journal` à la suite de celles de `o` (`lignesDuJournal`) : le rang de sa prochaine ligne et
 *  le jour de la dernière avancés. */
export function lignesSuivantes(o: PartieDeLHote, journal: ResultatDeLAppel['journal']): Ligne[] {
  const { lignes, jour } = lignesDuJournal(o.partie.etat(), o.lignes, journal, o.jour);
  o.lignes += journal.length;
  o.jour = jour;
  return lignes;
}

/** Ce que l'hôte sans stockage dont l'horloge se vide après chaque appel (`horlogeVirtuelle`) laisse des appels que
 *  `jouer` remet à son `apresLAppel` sur `o` : le panneau que `jouer` rend, rouvert sur la création quand un événement
 *  la demande (`panneauDesEvenements`), les lignes du journal de chaque résultat et ces résultats, reprises de
 *  l'horloge comprises. `ecouter` reçoit chaque résultat dès qu'il tombe, la partie dans l'état qu'il laisse, comme
 *  l'`ecouter` de `jouerLaRencontre` (`EcouteDeLaRencontre`, `src/hote/rencontre.ts`). */
function sousLHorloge(o: PartieDeLHote, jouer: (hote: HoteDuPanneau) => PanneauDeLHote, ecouter?: (r: ResultatDeLAppel) => void): CoupJoue {
  const resultats: ResultatDeLAppel[] = [];
  const recevoir = (r: ResultatDeLAppel): void => {
    resultats.push(r);
    ecouter?.(r);
  };
  const apresLAppel = (r: ResultatDeLAppel): void => {
    recevoir(r);
    horlogeVirtuelle((id) => {
      const repris = o.jetons.reprendre(id);
      recevoir(repris);
      return o.jetons.programmes(repris);
    }, o.jetons.programmes(r)).vider();
  };
  const panneau = jouer({ apresLAppel, roster: null });
  return {
    panneau: panneauDesEvenements(o, panneau, resultats.flatMap((r) => r.evenements)),
    journal: lignesSuivantes(o, resultats.flatMap((r) => r.journal)),
    resultats,
  };
}

/** Joue sur `o` le jeu `jeu` d'un élément, sous le panneau `panneau`, en hôte sans stockage (`sousLHorloge`) : rend le
 *  panneau suivant (`panneauApres`) et les lignes du journal que ses appels écrivent ; `ecouter` reçoit chaque résultat
 *  dès qu'il tombe. */
export const jouerLeJeu = (o: PartieDeLHote, jeu: Jeu, panneau: PanneauDeLHote, ecouter?: (r: ResultatDeLAppel) => void): CoupJoue =>
  sousLHorloge(o, (hote) => panneauApres(o, jeu, panneau, hote), ecouter);

/** Remet à l'hôte sans stockage (`sousLHorloge`) le résultat `r` d'un appel que l'hôte a joué sur `o` hors d'un élément,
 *  sous le panneau `panneau` : rend le panneau suivant et les lignes du journal que `r` et ses reprises écrivent ;
 *  `ecouter` reçoit chacun dès qu'il tombe. */
export const jouerLeResultat = (o: PartieDeLHote, r: ResultatDeLAppel, panneau: PanneauDeLHote, ecouter?: (r: ResultatDeLAppel) => void): CoupJoue => sousLHorloge(o, (hote) => {
  hote.apresLAppel(r);
  return panneau;
}, ecouter);
