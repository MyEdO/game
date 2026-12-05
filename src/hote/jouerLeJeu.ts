/**
 * LE PANNEAU D'UN HÔTE ET LE JEU QUI LE CHANGE (#5205) : la transition commune aux hôtes du panneau qu'ils tiennent
 * par-dessus la partie (`PanneauDeLHote` : la fiche, la création d'un héros, le Compendium) sous un `Jeu` (`./elements`) : un
 * appel ou une suite d'appels joués par la porte (`jouerLAppel`), la fiche ouverte ou fermée, un geste de la création,
 * un geste du Compendium ; la
 * création qu'un appel demande (`demandeUnHeros`) ; les lignes que le journal ajoute. Ce que chaque hôte fait d'un
 * résultat (ses jetons vidés ou programmés) et le roster de son jeu sont à lui (`HoteDuPanneau`). Le panneau est un état
 * de l'hôte ; la création en cours qu'il montre est à la partie (`creationDuSiege`, #6048).
 */
import { cleDuGesteDeCreation, creationDuSiege, horlogeVirtuelle, pagesDeCreation, type ResultatDeLAppel } from '../noyau/index';
import { GENRE_DU_HEROS } from '../lib/idDeHerosDuRoster';
import { compendiumOuvert, gesteDesZones, gesteDuCompendium, jouerAuCompendium, zonesDeConsultation } from './compendium';
import { lignesDuJournal } from './ecran';
import type { Appel, CompendiumOuvert, CreationOuverte, Jeu, Ligne, PanneauDeLHote } from './elements';
import { idDEntropie } from './entropie';
import { jouerLAppel } from './geste';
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

/** La création en cours du siège de `o` montrée à sa première page : reprise si le siège en a une, sinon ouverte
 *  (`ouvrirLaCreation`), à engager au roster sous un id de son entropie, l'appel remis à `hote.apresLAppel`. */
function creationMontree(o: PartieDeLHote, hote: HoteDuPanneau): CreationOuverte {
  if (!creationDuSiege(o.partie.etat())) hote.apresLAppel(jouerLAppel(o.partie, { type: 'ouvrirLaCreation', args: [{ idDeLEntree: idDEntropie(GENRE_DU_HEROS) }] }));
  const etat = o.partie.etat();
  return { page: pagesDeCreation(creationDuSiege(etat)!.brouillon, etat.catalogue)[0] };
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
 *  geste du Compendium (`panneauDuCompendium`) ; un geste de la création en cours du siège, joué par sa fenêtre : la
 *  page, un geste offert du brouillon (`fenetreChoisir`), l'abandon (`fenetreFermer`), l'engagement, qui écrit d'abord
 *  l'entrée du héros au roster de son jeu (`hote.roster`), puis l'engage au groupe (`fenetreValider`) et ferme la page. */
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
    const enCours = creationDuSiege(o.partie.etat());
    if (g === null) {
      if (enCours) jouer({ type: 'fenetreFermer', args: ['creation'] });
      return sansLePanneau(panneau, 'creation');
    }
    if (g.geste === 'ouvrir') return { creation: creationMontree(o, hote) };
    const ouverte = panneau && 'creation' in panneau ? panneau.creation : null;
    if (!ouverte || !enCours) throw new ErreurDeGeste('regle', `creation : ${g.geste}, sans création ouverte`);
    if (g.geste === 'page') return { creation: { page: g.args[0] } };
    if (g.geste !== 'engager') {
      jouer({ type: 'fenetreChoisir', args: ['creation', 'jouer', cleDuGesteDeCreation(g)] });
      return panneau;
    }
    if ('idDeLEntree' in enCours.entree) {
      const engage = engagerLeHeros(hote.roster, o.partie.etat(), enCours.brouillon, idDEntropie, enCours.entree.idDeLEntree);
      if ('refus' in engage) throw new ErreurDeGeste('regle', engage.refus);
    }
    jouer({ type: 'fenetreValider', args: ['creation'] });
    return creationDuSiege(o.partie.etat()) ? panneau : null;
  }
  throw new ErreurDeGeste('validation', `jeu hors du panneau : ${Object.keys(jeu).join(', ')}`);
}

/** Le panneau `panneau` après les événements `evenements` : la création du siège montrée (`creationMontree`) quand l'un
 *  d'eux demande un héros (`demandeUnHeros`), sauf déjà montrée ou celle d'un autre siège en cours. */
export function panneauDesEvenements(o: PartieDeLHote, panneau: PanneauDeLHote, evenements: ResultatDeLAppel['evenements'], hote: HoteDuPanneau): PanneauDeLHote {
  const etat = o.partie.etat();
  const autre = etat.creation && !creationDuSiege(etat);
  return (panneau && 'creation' in panneau) || autre || !evenements.some(demandeUnHeros) ? panneau : { creation: creationMontree(o, hote) };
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
 *  l'horloge comprises. */
function sousLHorloge(o: PartieDeLHote, jouer: (hote: HoteDuPanneau) => PanneauDeLHote): CoupJoue {
  const resultats: ResultatDeLAppel[] = [];
  const apresLAppel = (r: ResultatDeLAppel): void => {
    resultats.push(r);
    horlogeVirtuelle((id) => {
      const repris = o.jetons.reprendre(id);
      resultats.push(repris);
      return o.jetons.programmes(repris);
    }, o.jetons.programmes(r)).vider();
  };
  const hote = { apresLAppel, roster: null };
  const panneau = panneauDesEvenements(o, jouer(hote), resultats.flatMap((r) => r.evenements), hote);
  return {
    panneau,
    journal: lignesSuivantes(o, resultats.flatMap((r) => r.journal)),
    resultats,
  };
}

/** Joue sur `o` le jeu `jeu` d'un élément, sous le panneau `panneau`, en hôte sans stockage (`sousLHorloge`) : rend le
 *  panneau suivant (`panneauApres`) et les lignes du journal que ses appels écrivent. */
export const jouerLeJeu = (o: PartieDeLHote, jeu: Jeu, panneau: PanneauDeLHote): CoupJoue => sousLHorloge(o, (hote) => panneauApres(o, jeu, panneau, hote));

/** Remet à l'hôte sans stockage (`sousLHorloge`) le résultat `r` d'un appel que l'hôte a joué sur `o` hors d'un élément,
 *  sous le panneau `panneau` : rend le panneau suivant et les lignes du journal que `r` et ses reprises écrivent. */
export const jouerLeResultat = (o: PartieDeLHote, r: ResultatDeLAppel, panneau: PanneauDeLHote): CoupJoue => sousLHorloge(o, (hote) => {
  hote.apresLAppel(r);
  return panneau;
});
