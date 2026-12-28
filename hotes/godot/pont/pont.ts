/**
 * LE PONT DE L'HÔTE GODOT (#2928, contrat `CONTRAT.md`) : le transport JSON entre Godot et le noyau. Une méthode reçoit
 * au plus une chaîne JSON et rend toujours une chaîne JSON, `{ ok: true, … }` ou `{ ok: false, erreur }` ; elle ne lève
 * jamais. Le pont ne porte aucune règle : un geste passe par le module commun des hôtes (`src/hote/`), la vue est faite
 * des lecteurs du noyau, les jetons programmés sont tenus par numéro et rejoués quand Godot les rend. Le panneau que
 * l'écran tient ouvert, un seul à la fois (la fiche d'un combattant en statbloc, la création d'un héros), est un état
 * du pont, que les méthodes `fiche` et `creation` posent, jamais de la partie ; seul
 * l'engagement du héros créé la touche, et l'Effet de scène qui demande un héros neuf
 * (`demandeUnHeros`) ouvre la création comme « Nouveau héros ». Les modèles servis (`modeles`) sont un état du pont
 * aussi, que l'atelier et le combat lisent : chaque combattant dessiné se compose sur la base comme une composition de
 * l'atelier (`composerSurLaBase`).
 */
/**
 * @contrat En-tête
 * v8 (#2928, #2948, #3086, #3253, #3508).
 *
 * Godot est un hôte du noyau, au même titre que l'hôte texte (`hotes/texte/`) : il envoie des gestes et lit une vue
 * faite des lecteurs du noyau. Le pont (`pont.ts`) ne porte aucune règle ; il passe par le module commun des hôtes
 * (`src/hote/`). Ticket : #2928. Les tests `*.hors-store.test.ts` de ce dossier vérifient ce contrat.
 */
import { type CategorieDErreur, ErreurDeGeste } from '../../../src/hote/partie';
import { type ContenuDUnJeu, catalogueDeLaPartie } from '../../../src/hote/contenu';
import { type Livre, entreesDesFiches } from '../../../src/noyau';
import { type ErreurGlobale, type EtatDuPont, type MethodesDuPont, demarree } from './etat';
import { METHODES_DE_LA_PARTIE } from './methodes/partie';
import { METHODES_DES_SAUVEGARDES } from './methodes/sauvegardes';
import { METHODES_DU_GROUPE } from './methodes/groupe';
import { METHODES_DU_MONDE } from './methodes/monde';
import { METHODES_DES_REGLAGES } from './methodes/reglages';
import { METHODES_DU_SALON } from './methodes/salon';
import { METHODES_DE_L_ATELIER } from './methodes/atelier';
import { METHODES_DE_L_EDITEUR } from './methodes/editeur';
import { METHODES_DU_COMPENDIUM } from './methodes/compendium';
import { clore } from './tenue';
import type { Stockage } from '../../../src/lib/stockage';
import { type ReseauDuPont, salonSurLeReseau } from './salonDuReseau';
import { chargerLesPreferences } from '../../../src/hote/preferences';
import { mettreAJourLeRoster } from '../../../src/hote/roster';
import { reglesDuStockage } from '../../../src/hote/reglesMaison';
import { ecouterLesErreurs } from '../../../src/lib/tracesDePage';
import { bulleDeLApercu } from './vue';
import { enOctets } from './octets';
import type { MorceauxDuPont } from './monde';

/** La catégorie d'une erreur du pont : celle d'un geste, ou `interne` pour une levée qu'aucun contrôle n'attendait. */
export type CategorieDuPont = CategorieDErreur | 'interne';

/** Une réponse du pont, avant sa mise en JSON. */
type Reponse = ({ ok: true } & Record<string, unknown>) | { ok: false; erreur: { categorie: CategorieDuPont; message: string } };

/** Le pont des planches et recettes figées sur le contenu `contenu` du jeu, avec la géométrie de chaque décor
 *  disponible localement. */
export function creerPontFige(contenu: ContenuDUnJeu<Livre>) {
  return creerPont(null, null, contenu, false);
}

/** Les méthodes du pont, par nom, dans l'ordre où le contrat les décrit. */
const METHODES: MethodesDuPont = {
  ...METHODES_DE_LA_PARTIE,
  ...METHODES_DES_SAUVEGARDES,
  ...METHODES_DU_GROUPE,
  ...METHODES_DU_MONDE,
  ...METHODES_DES_REGLAGES,
  ...METHODES_DU_SALON,
  ...METHODES_DE_L_ATELIER,
  ...METHODES_DE_L_EDITEUR,
  ...METHODES_DU_COMPENDIUM,
};

/**
 * @contrat Transport
 * - `wfrpPont.appeler(methode, entree?)` est la porte des outils (tests, vues figées, `recette.mjs`) ; Godot
 *   appelle `appelerEnOctets`, hors du choix d'un fichier sur le disque du joueur
 *   (`wfrpPont.choisirUnFichier(accepte, rendre)` : la planche d'un calque, section « Éditeur », le fichier d'export
 *   d'un héros, méthode `roster`), qui lit le document de la page et `FileReader` à son appel seulement, hors de
 *   l'exécution de la construction. `methode` est le nom d'une méthode ; `entree` est une chaîne JSON qui encode un
 *   objet, ou rien (absente ou `null`) pour une méthode sans entrée. Elle rend toujours une chaîne JSON.
 * - La réponse vaut `{ "ok": true, … }` ou `{ "ok": false, "erreur": { "categorie", "message" } }`. `appeler` ne lève
 *   jamais.
 * - Une clé de l'entrée que la méthode ne lit pas se refuse.
 * - `wfrpPont.appelerEnOctets(methode, entree?)` est la porte des transports de Godot.
 * - Elle rend la chaîne d'`appeler`, sauf pour une réponse réussie de `morceaux`.
 * - Celle-ci est l'en-tête d'`enOctets` (`pont/octets.ts`) : ses tableaux en bornes, `octets` sa longueur.
 * - `wfrpPont.octets()` rend un `ArrayBuffer`, les octets de la dernière réponse d'`appelerEnOctets`.
 * - Il vaut `null` quand elle n'en porte pas : autre méthode, ou refus.
 */
/**
 * @contrat Erreurs
 * - `validation` : méthode inconnue (le message nomme les méthodes) ; fiche qui n'est ni `null` ni
 *   `{ porteur, objet?, nombre? }` d'un héros, d'un combattant en vue ou d'un PNJ connu de la scène en exploration (le
 *   message nomme les porteurs admis), ou dont l'`objet` n'est pas l'`uid` d'une possession de la fiche (le message
 *   les nomme) ; geste de la création qu'aucun bouton de l'écran n'offre ; entrée illisible, qui n'est pas un objet, ou avec une clé hors
 *   contrat ; aucune partie avant `demarrer` ou `ouvrir`, ou après la fin d'une session d'invité (`nouvelles` en
 *   donne la raison, `quittee`) ; `demarrer`, `ouvrir` ou `charger` sur une partie ouverte ou pendant une jonction ; `lancer`
 *   d'une campagne qui n'est pas du jeu (le message nomme les ids), ou sur une partie déjà en cours ; scénario
 *   inconnu, graine non entière ; verbe
 *   inconnu (le message nomme les gestes de la fenêtre qui tient la main et les voisins de nom) ; argument de forme
 *   fausse, en trop ou manquant, id que l'état ne désigne pas ; verbe qui lève ; intention hors de l'allowlist d'un
 *   siège ; jeton inconnu ou déjà repris ; `composer` avant tout `modeles`, ou sur une base qu'il n'a pas servie ;
 *   composition de `composer` ou de `presetDeComposition` absente ou hors de son schéma (`lireComposition`, le
 *   message porte le chemin de chaque faute, `(racine)` pour la composition entière) ; surcharges `emblemes` de
 *   `composer` hors de leur schéma (`lireSurchargesDEmblemes`, même forme de message) ; `preset` de
 *   `presetDeComposition` qui n'est l'id d'aucun preset de `catalogues` (le message nomme les ids) ; `editer` sur une
 *   campagne qui n'est pas du jeu (le message nomme les ids), d'un `projet` servi illisible, d'un autre id ou que la
 *   porte refuse, avant toute carte ouverte, d'un geste qui n'est ni un geste du pointeur bien formé, ni l'issue d'un
 *   enregistrement en cours, ni celui d'un bouton des zones de l'éditeur, ni un formulaire que portent les zones de
 *   l'éditeur, saisi de ses arguments (`gesteDuFormulaire`) ; `morceaux` d'une source hors de `partie` et `edition`,
 *   dont `volume`, `toits` ou `couronnes` n'est pas une liste de clés, de source `edition` avant toute carte ouverte,
 *   ou sans scène ; `retrait` ou `vision` sans scène ; fiche d'un combattant hors de la vue du groupe
 *   (`porteurEnVue`, la raison en mots du joueur)
 * - `permission` : intention d'un siège qui ne tient pas la main
 * - `regle` : campagne que le groupe ne lance pas (`refusDeLancer`, sa raison : groupe vide, siège invité à
 *   pourvoir) ; geste de la création refusé (sa raison : la page qui ne se quitte pas, l'engagement que la partie
 *   refuse) ; verbe de la barre refusé par le refus de son geste (`refusDuGeste`, sa raison) : barre non ouverte,
 *   aucune entrée pertinente qui déclare ce geste, argument qui ne désigne aucun candidat de l'entrée, entrée fermée
 *   par ses gates ; valeur d'un formulaire tiré du schéma que la session d'édition n'écrit pas (sa raison, section
 *   « Éditeur ») ; en combat, verbe de classe `monde` hors du siège du monde, chez l'hôte verbe de classe `invité` ou de
 *   jet que sa route refuse au siège local, et chez un invité verbe de classe `hôte` ou intention qui porte un siège
 *   (`refusDeLIntention`, sa raison) ; en combat comme hors combat, `regle` porte la raison du refus (`refuserGeste`)
 * - `interne` : levée qu'aucun contrôle n'attendait
 *
 * Les trois premières catégories sont celles du module commun (`CategorieDErreur`, `src/hote/partie.ts`) ; le texte
 * de chaque message vient de lui ou du noyau.
 */
/** La réponse de la méthode `methode` de `pont` sur l'entrée `json`, jamais une levée. */
function repondre(pont: EtatDuPont, methode: string, json?: string | null): Reponse {
  try {
    const faire = Object.prototype.hasOwnProperty.call(METHODES, methode) ? METHODES[methode] : null;
    if (!faire) throw new ErreurDeGeste('validation', `méthode inconnue : ${String(methode)} (méthodes : ${Object.keys(METHODES).join(', ')})`);
    if (pont.ouverte?.miroir && pont.ouverte.partie.etat().net.mode !== 'invite') clore(pont, pont.ouverte, true);
    return { ok: true, ...faire(pont, json) };
  } catch (erreur) {
    return erreur instanceof ErreurDeGeste
      ? { ok: false, erreur: { categorie: erreur.categorie, message: erreur.message } }
      : { ok: false, erreur: { categorie: 'interne', message: erreur instanceof Error ? erreur.message : String(erreur) } };
  }
}

/** L'état d'un pont neuf, aucune partie ouverte, les préférences du joueur posées depuis son stockage. */
function etatNeuf(stockage: Stockage | null, reseau: ReseauDuPont | null, contenu: ContenuDUnJeu<Livre>, secoursDesDecors: boolean): EtatDuPont {
  chargerLesPreferences(stockage);
  const rosterDuJeu = stockage && { stockage, jeu: contenu };
  const erreurs: ErreurGlobale[] = [];
  const dire = (erreur: unknown): void => {
    erreurs.push({ message: erreur instanceof Error ? erreur.message : String(erreur), source: 'reseau' });
  };
  const pont: EtatDuPont = {
    stockage,
    contenu,
    secoursDesDecors,
    catalogueDesScenarios: catalogueDeLaPartie(contenu.scenarios),
    entreesServies: entreesDesFiches(contenu.dossiers),
    rosterDuJeu,
    persisterLeHeros: (hero, cat) => mettreAJourLeRoster(rosterDuJeu, cat, hero),
    salon: reseau && salonSurLeReseau(reseau, dire, (ecouteur) => demarree(pont).partie.abonner(ecouteur)),
    erreurs,
    regles: reglesDuStockage(stockage),
    ouverte: null,
    jonction: null,
    quittee: null,
    rangDesAvis: 0,
    premierJeton: 0,
    ouverture: null,
    modeles: null,
    mondesPublies: {},
    revisionDuMonde: 0,
    edition: null,
    codex: null,
    enAttente: null,
    essai: null,
  };
  return pont;
}

/**
 * @contrat Méthodes
 * Le pont tient une partie à la fois, comme le noyau n'en tient qu'une par processus : `demarrer` (un scénario de
 * test, l'essai de l'éditeur), `ouvrir` (une partie au groupe, que `lancer` lance sur une campagne du jeu) ou
 * `charger` (une sauvegarde) l'ouvre, `quitter` la ferme, et une autre s'ouvre ensuite sous le même pont, sans
 * recharger la page. La file des résultats (section « Suite ») est celle de la partie : elle s'ouvre et se ferme
 * avec elle. Un `demarrer`, un `ouvrir` ou un `charger` refusé n'ouvre rien. Les sauvegardes vivent dans le
 * stockage que l'hôte donne au pont (`creerPont`) : celui de la page (`localStorage`), un fichier pour le pont du
 * processus. Les campagnes et les scénarios de test d'un jeu sont ceux que son point d'entrée remet au pont
 * (`creerPont`, `ContenuDUnJeu`), les scénarios joués avec le catalogue commun.
 */
/** Le pont sur le stockage `stockage` de son hôte (`null` : aucun, rien ne se sauvegarde), sur son réseau `reseau`
 *  (`null` : aucun, aucun salon) et sur le contenu `contenu` que le jeu lui remet, ses campagnes et ses scénarios de
 *  test joués avec le catalogue commun (`catalogueDeLaPartie`, qui lève sur un id remis déjà au catalogue) : ses
 *  méthodes, chacune appelée par `appeler`. */
export function creerPont(stockage: Stockage | null, reseau: ReseauDuPont | null, contenu: ContenuDUnJeu<Livre>, secoursDesDecors = true) {
  const pont = etatNeuf(stockage, reseau, contenu, secoursDesDecors);
  ecouterLesErreurs(({ message, source }) => { pont.erreurs.push({ message, source }); });
  /** Les octets de la dernière réponse d'`appelerEnOctets`, `null` sans octets. */
  let tenus: ArrayBuffer | null = null;
  return {
    /** Appelle la méthode `methode` sur l'entrée `json` : la réponse en JSON, jamais une levée. */
    appeler: (methode: string, json?: string | null): string => JSON.stringify(repondre(pont, methode, json), bulleDeLApercu),
    /** Appelle comme `appeler` ; une réponse réussie de `morceaux` rend l'en-tête d'`enOctets` et tient ses octets. */
    appelerEnOctets: (methode: string, json?: string | null): string => {
      const reponse = repondre(pont, methode, json);
      tenus = null;
      if (methode !== 'morceaux' || !reponse.ok) return JSON.stringify(reponse, bulleDeLApercu);
      const { entete, octets } = enOctets(reponse as unknown as MorceauxDuPont);
      tenus = octets;
      return JSON.stringify({ ok: true, ...entete } satisfies Reponse);
    },
    /** Les octets de la dernière réponse d'`appelerEnOctets`, `null` si elle n'en porte pas. */
    octets: (): ArrayBuffer | null => tenus,
  };
}

/** Le pont que la page expose à Godot. */
export type Pont = ReturnType<typeof creerPont>;
