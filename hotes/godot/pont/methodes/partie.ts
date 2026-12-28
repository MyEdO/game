import { graineDEntropie } from '../../../../src/hote/entropie';
import { type EtatDuPont, type MethodesDuPont, type Tenue, demarree, poserLOuverture, sansPartie } from '../etat';
import { chargerLesPreferences } from '../../../../src/hote/preferences';
import { clore, fermerLaPartie, garderLePointDeReprise, hoteDe, suite, tenir } from '../tenue';
import { ErreurDeGeste, entreesDuJeu, nouvellesEntrees, ouvrirAuGroupe, ouvrirLeLancement, valider } from '../../../../src/hote/partie';
import { entreeDe } from '../entrees';
import { zonesDeLAccueil } from '../../../../src/hote/accueil';
import { nouvelEntete, ouvrirLaPartie } from '../../../../src/hote/partieDeTest';
import { coeurARouvrir } from '../../../../src/hote/groupe';
import { campagneDuJeu, humanizeRefus, lancementDuProjet, partieEnCours, refusDeLancer } from '../../../../src/noyau';
import { zonesDesScenarios } from '../../../../src/hote/scenarios';
import { vueDe } from '../vue';
import { estObjet } from '../../../../src/lib/objet.mjs';
import { panneauApres } from '../../../../src/hote/jouerLeJeu';
import type { Appel } from '../../../../src/hote/elements';

/** Les clés de l'entrée d'un geste : celles d'une suite, ou celles d'un verbe (`Geste`). */
const clesDuGeste = (e: Record<string, unknown>): readonly string[] => ('suite' in e ? ['suite'] : ['type', 'args', 'siege']);

/** La graine des dés d'une partie du jeu : celle de l'entrée `e`, sinon tirée de l'entropie de l'hôte. */
const graineDUnePartieDuJeu = (e: Record<string, unknown>): number => (e.graine as number | undefined) ?? graineDEntropie();

/** La partie du jeu ouverte au groupe à la graine `graine` sous le cœur de règles `coeur` (absent : celui du jeu), les
 *  réglages reposés : celle du pont. */
const ouvrirLaPartieDuJeu = (pont: EtatDuPont, graine: number, coeur: unknown): Tenue => {
  chargerLesPreferences(pont.stockage);
  return (pont.ouverte = tenir(pont, ouvrirAuGroupe(entreesDuJeu(graine, pont.regles, coeur), pont.contenu, pont.persisterLeHeros, pont.premierJeton)));
};

/** Les méthodes de la partie : l'accueil, son ouverture, ses gestes, sa vue, ce qu'elle tient à dire et sa fermeture. */
export const METHODES_DE_LA_PARTIE = {
  /**
   * aucune
   *
   * @returns `{ zones }` : la zone de l'accueil (`ZonesDeLAccueil`, `src/hote/accueil.ts`), les entrées de l'hôte
   * avant toute partie.
   */
  accueil(pont, json) {
    entreeDe('accueil', json, []);
    return { zones: zonesDeLAccueil(pont.stockage, pont.contenu) };
  },
  /**
   * `{ scenario, graine? }` : l'id d'un scénario de test du catalogue de la partie (le catalogue commun et les
   * scénarios que le jeu remet à `creerPont`), la graine des dés (entier, 1 par défaut) ; ou
   * `{ essai: true, graine? }` : la dernière scène que l'éditeur a mise à l'essai (section « Éditeur »), refusé sans
   * elle
   *
   * @returns une `Suite` : le lancement du scénario, ou de l'essai
   */
  demarrer(pont, json) {
    const e = entreeDe('demarrer', json, (e) => ('essai' in e ? ['essai', 'graine'] : ['scenario', 'graine']));
    sansPartie(pont, 'demarrer');
    if ('essai' in e) {
      valider(e.essai === true && pont.essai, 'demarrer : essai, aucune scène mise à l’essai par editer');
      const entrees = nouvellesEntrees({ graine: e.graine as number | undefined, regles: pont.regles });
      const o = ouvrirLeLancement(entrees, pont.contenu, pont.essai!, pont.persisterLeHeros, pont.premierJeton);
      return suite(pont, (pont.ouverte = tenir(pont, o)));
    }
    valider(typeof e.scenario === 'string', 'demarrer : scenario, l’id d’un scénario de test');
    const entete = nouvelEntete(pont.catalogueDesScenarios, e.scenario as string, { graine: e.graine as number | undefined });
    const o = ouvrirLaPartie(pont.catalogueDesScenarios, pont.contenu, entete, pont.persisterLeHeros, pont.premierJeton);
    return suite(pont, (pont.ouverte = tenir(pont, o)));
  },
  /**
   * `{ graine?, coeur? }` : la graine des dés (entier ; sans elle, tirée de l'entropie de l'hôte, `graineDEntropie`) ;
   * le cœur de règles de la partie (`'4e'` ou `'5e'`, `coeurSchema` ; sans lui, celui du jeu)
   *
   * @returns une `Suite` : la partie ouverte au groupe, sans scène ni lancement. Son groupe se
   * compose par les verbes du noyau que portent les zones `groupe.pretires` et `groupe.heros` (`jouer`), par le
   * roster du jeu (`roster`) et par la création d'un héros (`creation`) ; `lancer` la lance. Elle s'ouvre aux
   * règles maison, à la cadence et aux dés fixés en vigueur (`reglages`), sous le cœur demandé. Refusé quand une partie
   * est ouverte ; refusé (`validation`) sur un cœur que `coeurSchema` refuse.
   */
  ouvrir(pont, json) {
    const e = entreeDe('ouvrir', json, ['graine', 'coeur']);
    sansPartie(pont, 'ouvrir');
    return suite(pont, ouvrirLaPartieDuJeu(pont, graineDUnePartieDuJeu(e), e.coeur));
  },
  /**
   * `{ coeur }` : le cœur de règles (`'4e'` ou `'5e'`), le `jeu` d'une valeur de la zone `groupe.coeur`
   *
   * @returns une `Suite` : la partie fermée, sa création en cours avec elle, puis rouverte au groupe à la même graine
   * sous ce cœur, comme `ouvrir` l'ouvre ; le cœur qu'elle a déjà la laisse telle quelle. Refusé (`validation`) sans
   * partie ouverte ou sur une valeur que l'écran n'offre pas (la partie en cours ne l'offre plus) ; refusé (`regle`)
   * avec la raison de la valeur refusée (salon ouvert, compagnie du groupe qui a un membre).
   */
  coeur(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('coeur', json, ['coeur']);
    const demande = coeurARouvrir(o.partie.etat(), e.coeur);
    if (!demande) return suite(pont, o);
    if ('refus' in demande) throw new ErreurDeGeste('regle', demande.refus);
    fermerLaPartie(pont, o);
    return suite(pont, ouvrirLaPartieDuJeu(pont, demande.graine, e.coeur));
  },
  /**
   * `{ lancer }` : l'id d'une campagne que le jeu remet à `creerPont`, le `jeu` d'un bouton de la zone
   * `groupe.campagnes`
   *
   * @returns une `Suite` : le lancement de la campagne (`campagneDuJeu`) par le groupe composé (`lancementDuProjet`),
   * sur la séquence unique du lancement, à sa scène d'entrée, sous l'identité de son document. Refusé (`validation`) sans
   * partie ouverte, sur un id qui n'est celui d'aucune campagne du jeu, ou quand la partie est déjà en cours
   * (`partieEnCours`, surface du noyau) ; refusé (`regle`) avec la raison du noyau quand le groupe ne se lance pas
   * (`refusDeLancer`).
   */
  lancer(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('lancer', json, ['lancer']);
    const campagne = pont.contenu.campagnes.find((c) => c.id === e.lancer);
    valider(campagne, `lancer : lancer, l’id d’une campagne du jeu (${pont.contenu.campagnes.map((c) => c.id).join(', ')})`);
    const etat = o.partie.etat();
    valider(!partieEnCours(etat), 'lancer : la partie est déjà en cours ; quitter, puis ouvrir, pour en lancer une autre');
    const refus = refusDeLancer(etat);
    if (refus) throw new ErreurDeGeste('regle', humanizeRefus(refus, etat.catalogue));
    const lancee = campagneDuJeu(campagne!);
    o.partie.lancer(lancementDuProjet(lancee, etat.party, lancee.startSceneId, lancee.projet));
    o.pas++;
    return suite(pont, o);
  },
  /**
   * aucune (le `jeu` `{ quitter: true }` du bouton de la zone `partie.gestes` la désigne à l'hôte)
   *
   * @returns rien : la partie ouverte est fermée, son point de reprise gardé à l'emplacement automatique quand le
   * noyau le dit à garder (`pointDeRepriseAGarder` : une campagne lancée, hors combat), ses jetons en attente perdus
   * (un jeton rendu après elle se refuse, `jeton inconnu`, aucun numéro ne resservant sous ce pont), ce que sa file
   * tenait encore perdu avec eux (section « Suite ») ; `ouvrir`,
   * `charger` ou `demarrer` en ouvre une autre. Les modèles servis, la carte ouverte par `editer` et la scène mise à
   * l'essai restent. Son salon est quitté (méthode `salon`) avant qu'elle ne se ferme. Le miroir d'un invité se ferme
   * sans point de reprise, ses réglages reposés, sans `quittee`. Refusé sans partie ouverte.
   */
  quitter(pont, json) {
    entreeDe('quitter', json, []);
    const o = demarree(pont);
    if (!o.miroir) garderLePointDeReprise(pont, o);
    if (pont.salon) {
      poserLOuverture(pont, null);
      pont.salon.quitter(o.partie.etat);
    }
    if (o.miroir) clore(pont, o, false);
    else fermerLaPartie(pont, o);
    return {};
  },
  /**
   * aucune
   *
   * @returns `{ zones: { 'scenarios.sections' } }` : le choix d'un scénario de test (`zonesDesScenarios`,
   * `src/hote/scenarios.ts`), avant ou après `demarrer` : une entité par section du catalogue (`SCENARIO_SECTIONS`)
   * qui en range un, chacun de ses scénarios en entité, son titre au nom, ce qu'il vérifie, son groupe et le bouton
   * qui le démarre, dont le `jeu` `{ scenario }` porte l'id que `demarrer` reçoit
   */
  scenarios(pont, json) {
    entreeDe('scenarios', json, []);
    return { zones: zonesDesScenarios(pont.catalogueDesScenarios) };
  },
  /**
   * aucune
   *
   * @returns `{ campagnes }` : l'id de chaque campagne que le jeu remet à `creerPont`, dans son ordre ; l'éditeur
   * ouvre la première sans paramètre `campagne` ni projet manuscrit servi (section « Éditeur »)
   */
  campagnes(pont, json) {
    entreeDe('campagnes', json, []);
    return { campagnes: pont.contenu.campagnes.map((c) => c.id) };
  },
  /**
   * aucune
   *
   * @returns `{ vue }`
   */
  vue(pont, json) {
    entreeDe('vue', json, []);
    return { vue: vueDe(pont, demarree(pont)) };
  },
  /**
   * un geste : `{ type, args?, siege? }` (un verbe de la partie, ses arguments, le siège qui le joue ; une offre se
   * joue par le verbe qu'elle déclare, `jeu` de son bouton) ou `{ suite }` (les verbes `{ type, args? }` d'un geste
   * d'exploration, joués dans l'ordre tant qu'aucune fenêtre ne tient la main)
   *
   * @returns une `Suite` ; pour `suite`, les jetons, le journal et les effets de chaque verbe joué, dans l'ordre
   */
  jouer(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('jouer', json, clesDuGeste);
    if ('suite' in e) valider(Array.isArray(e.suite) && e.suite.length > 0 && e.suite.every(estObjet), 'jouer : suite, une liste non vide de verbes { type, args }');
    o.panneau = panneauApres(o, e as unknown as Appel | { suite: Appel[] }, o.panneau, hoteDe(pont, o));
    return suite(pont, o);
  },
  /**
   * `{ jeton }` : le numéro d'un jeton programmé
   *
   * @returns une `Suite` qui porte la reprise du jeton
   */
  reprendre(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('reprendre', json, ['jeton']);
    valider(Number.isInteger(e.jeton), 'reprendre : jeton, le numéro d’un jeton programmé');
    o.jetons.reprendre(e.jeton as number);
    return suite(pont, o);
  },
  /**
   * aucune
   *
   * @returns `{ quittee: { lignes } }` d'abord, une fois, quand un miroir ou une jonction a fini depuis le
   * précédent `nouvelles` hors de `quitter` : les lignes du journal (section « Suite ») que chacun n'avait pas dites,
   * puis ses avis (`avis/<n>`), dont la raison de sa fin, ajoutées dans l'ordre des fins ; sinon une `Suite` quand
   * la partie ouverte a quelque chose à dire depuis la précédente : un résultat à sa file, ce que le réseau a écrit
   * hors appel (relevé), un avis du salon, une écriture de son état sans événement ni ligne (une présence),
   * l'ouverture du salon posée. Un refus `regle`
   * adressé par l'hôte à cet invité se dit une fois et dans son ordre d'arrivée. Quand les deux attendent, une
   * `Suite` passe d'abord, puis le refus à la relève suivante, même si un nouvel instantané est arrivé.
   * Sinon `{ rien: true }`, comme sans partie ouverte. Godot l'appelle sur la minuterie du panneau du salon, tant que les
   * zones de `salon` offrent « Quitter le salon », et après chaque geste de `salon`.
   */
  nouvelles(pont, json) {
    entreeDe('nouvelles', json, []);
    if (pont.quittee) {
      const { lignes } = pont.quittee;
      pont.quittee = null;
      return { quittee: { lignes } };
    }
    if (!pont.ouverte) return { rien: true };
    const o = pont.ouverte;
    o.partie.relever();
    if (!o.refusPrioritaire && (o.aDire || o.file.length)) return suite(pont, o);
    const refus = o.refusRecus.shift();
    if (refus !== undefined) {
      o.refusPrioritaire = false;
      throw new ErreurDeGeste('regle', refus);
    }
    return { rien: true };
  },
  /**
   * aucune
   *
   * @returns `{ erreurs: { message, source }[] }` : les événements `error` et `unhandledrejection` de la page, et
   * les levées du réseau hors d'un appel (un écouteur de la socket, une suite de sa minuterie, une panne du salon),
   * depuis le dernier relevé, puis vidés ; `source` vaut `fichier:ligne`, `unhandledrejection`, `reseau` ou `null`
   */
  erreursGlobales(pont, json) {
    entreeDe('erreursGlobales', json, []);
    return { erreurs: pont.erreurs.splice(0) };
  },
} satisfies MethodesDuPont;
