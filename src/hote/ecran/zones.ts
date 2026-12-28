import type { Equipe } from '../../noyau/index';
import type { ZonesDuChapitre } from '../chapitre';
import type { ZonesDeLaCreation } from '../creation';
import type { ZonesDeLaFiche } from '../fiche';
import type { ZonesDeLaPartie } from '../groupe';
import type { Bouton, Choix, Element, Entite, Formulaire, Ligne, Puce, Ton, ZoneDuKit } from '../elements';
import type { ZonesDuCompendium } from '../compendium';

/**
 * @contrat Vue
 * Chaque zone de l'écran et ses éléments, dans l'ordre où elle les montre, la création comprise (`ZonesDeLaCreation`).
 *
 * Une zone vide n'a rien à montrer : hors combat, les zones `combat.*` ; en combat, `exploration.gestes` ; sans
 * fenêtre, les zones `fenetre.*` ; sans conversation, ou sous une fenêtre, les zones `dialogue.*` ; sans fiche, les
 * zones `fiche.*` ; sans création, les zones `creation.*` ; sans possession choisie, `fiche.objet`. Le Compendium que
 * l'hôte tient en panneau (`PanneauDeLHote`) ajoute ses zones (`ZonesDuCompendium`, sans atelier :
 * `zonesDeConsultation`) et `compendium.gestes` ; sans lui, elles sont absentes.
 *
 * Chaque élément porte son `type` (sa forme de donnée, jamais une fenêtre), son `id`, stable dans sa zone, son `ton`
 * quand il dit un texte (`neutre`, `reussite`, `echec`, `alerte` : une variation du thème de l'hôte) et ses textes,
 * déjà dits en mots du joueur : Godot n'écrit aucun libellé. À l'écran, ce qui se lit d'un coup d'œil ; le `detail`
 * d'un jet ou d'une puce (la composition d'une cible, ce qu'une posture change) et le `refus` d'un geste se disent au
 * survol, dans la bulle du thème.
 *
 * Les gestes sont des éléments : un `bouton` porte l'intention qu'il joue (`jeu` : `{ type, args }`, le verbe et ses
 * arguments, le flux et l'id désigné posés, celui qu'une offre déclare compris, `{ suite }`, les verbes d'un geste
 * d'exploration, `{ fiche }` ou `{ creation }`, l'entrée de la méthode du même nom), `presse`, `focus` (le geste que la
 * fenêtre joue à l'Entrée : le geste `attendu` de son drive s'il prend le focus, à défaut la valeur
 * recommandée d'une rangée de choix, à défaut le premier bouton) et `refus` (pourquoi il ne se joue pas, dit sous lui ; le geste désactivé) ; un
 * `choix` ou une `liste` porte son `refus` et chacune de ses valeurs en bouton, refusée avec lui ; un `formulaire`
 * porte son verbe, son `refus` et ses saisies dans l'ordre de ses paramètres (`fixe`, posée par la fenêtre,
 * `saisieChoix`, `saisieNombre` et ses bornes, `saisieTexte`,
 * `saisieMultiligne` (un texte sur plusieurs lignes), `saisieJson`, `saisieObjet` et ses champs), dont Godot lit les
 * valeurs à l'instant où il se joue ; une saisie optionnelle laissée vide clôt les arguments, une saisie requise
 * laissée vide part `null`. Seuls les gestes `ouvert` de la fenêtre (`fenetreADessiner`, `src/hote/gestes.ts`) se
 * dessinent. Un geste du noyau (bouton, valeur d'un choix, formulaire) que la route de son verbe refuse au siège local
 * porte d'abord ce refus, celui que son clic dit (`refusDuSiege`), et un choix dont le siège refuse toutes les valeurs
 * le porte aussi.
 */
export interface ZonesDeLEcran extends ZonesDeLaFiche, ZonesDeLaCreation, ZonesDeLaPartie, Partial<ZonesDuChapitre>, Partial<ZonesDuCompendium> {
  /** le titre de la fenêtre qui tient la main. */
  'fenetre.titre': Ligne[];
  /** l'étape de séquence quand elle n'est pas le titre, et le nom de qui tient la main quand aucun jet du corps ne
   *  porte son combattant (`Jet.combattant`). */
  'fenetre.etape': Ligne[];
  /**
   * qui agit contre qui, les jets à lancer ou tombés, le DR net, l'issue ou l'attente ; le texte du document remis
   * (`documentEnVue`, surface du noyau), dont `fenetre.titre` porte le titre ; le Coup Critique qu'une étape révèle :
   * sa localisation, les Blessures perdues et chaque État infligé en puces, au ton du camp de la victime, puis chacun
   * de ses effets, son explication au détail.
   */
  'fenetre.corps': Element[];
  /**
   * les réglages du jet et les gestes qu'une fenêtre lue règle : les options du coup ; un axe de choix dont le corps
   * porte déjà les boutons ne s'y redit pas, `choixPortes`, `src/hote/ecran/siege.ts`.
   */
  'fenetre.reglages': (Bouton | Choix | Formulaire)[];
  /** les pas de sa séquence. */
  'fenetre.gestes': (Bouton | Choix | Formulaire)[];
  /** le round et le tour, puis l'état de l'objectif de la bataille quand il a un but au sol. */
  'combat.tour': Ligne[];
  /**
   * l'ordre du tour en vue, de haut en bas : la tête de l'ordre du round suivant (`ordreDuRoundSuivant`), un rang
   * `suite/<id>` pour chacun de ses `TETE_DU_ROUND_SUIVANT` premiers à jouer en vue, le premier au plus bas ; la ligne
   * `round`, le round qui commence ; puis l'actif et ceux qui restent à jouer ce round, un rang `ordre/<id>` chacun,
   * l'actif en bas.
   * sous la relance d'Initiative à chaque round, ni rang `suite/<id>` ni ligne `round` : l'ordre n'est pas tiré.
   * chaque rang : le portrait, les Blessures en jauge, un ennemi en `echec` ; l'actif, en rang `ordre/`, en `alerte`.
   * chaque rang porte le bouton qui ouvre la fiche du combattant : `fiche/<id>` en rang `ordre/` (celui de la carte d'un
   * héros hors combat), `fiche/suite/<id>` en rang `suite/`.
   */
  'combat.ordre': (Entite | Ligne)[];
  /**
   * l'actif en entité : son portrait, ses Blessures en jauge quand `combat.rapides` est vide (sinon l'ordre du tour
   * les dit sous son portrait), son Avantage en puce, son Action en puce, en `reussite`
   * tant qu'elle reste à jouer, chacun de ses États en puce ; d'une coque, sa hauteur en vol (`etat/altitude`) et ses
   * Critiques (`etat/critique/<id>`) aussi, comme à son rang de l'ordre et à l'aperçu de la cible.
   * son Mouvement en entité `mouvement` : un jeton par case (`jeton/<n>`), en `reussite` tant qu'il reste, sauf sur un plan sans cases, puis ce qui
   * reste sur le total en ligne `reste`.
   * aucune quand une fenêtre de jet tient la main : la fenêtre prend sa place.
   * aucune quand le combat est fini : la victoire ou la défaite se pose seule sur son voile.
   */
  'combat.actif': Entite[];
  /**
   * quand aucune fenêtre ne tient la main, la raison d'une barre fermée et la fin du tour qu'un premier geste a armée
   * en laissant l'Action intacte ; la fin du combat.
   */
  'combat.avis': Ligne[];
  /** ce que l'aperçu du premier clic coûte ou vise, que Godot montre au-dessus de sa case. */
  'combat.apercu': Ligne[];
  /**
   * chaque offre de l'actif qui déclare son geste (`gesteDeLOffre`) en bouton, l'armée pressée (`offreArmee`) et
   * désarmée par son bouton, rangée sous la part de l'économie du tour qu'elle prend, un choix qui la nomme une fois,
   * celles qui n'en prennent aucune sous le tour. Seuls l'Action (`economie/action`) et le tour (`economie/aucun`),
   * emplacements fixes, gardent leurs offres fermées, refusées avec leur raison ; toute autre part ne montre que ses
   * offres ouvertes, absente sans elles. Une offre par candidat, le sort, l'arme ou l'attaque de trait, est un choix à
   * elle sous sa part, de son nom court, en liste au-delà de sept candidats ouverts, chaque candidat ouvert un bouton qui le nomme et joue
   * le verbe de son offre, l'armé pressé ; absente sans candidat ouvert.
   * hors de la barre ouverte (un jet, le tour d'un adversaire), un combat en cours ne sert que la fin du tour sous le tour,
   * refusée de la raison de la barre (`combat.barre.raison`), son `jeu` une suite vide.
   */
  'combat.offres': Choix[];
  /**
   * les six emplacements rapides de l'actif d'un siège (`emplacementsRapides`), rang par rang en `rapide/<rang>`,
   * aucun hors de la barre ouverte : hors de son tour, sous une fenêtre qui tient la main.
   * une case pleine en bouton : le nom du sort ou de l'objet, le dessin de son action, le geste de son offre, pressé
   * quand elle est armée, refusé avec sa raison.
   * une case dont rien ne s'offre plus reste à son rang, refusée, son `jeu` une suite vide.
   * une case libre en ligne « Libre ».
   */
  'combat.rapides': (Bouton | Ligne)[];
  /**
   * chaque geste d'exploration en bouton qui le nomme, avec ou sans scène, sa suite de verbes en `jeu`, refusé avec sa raison,
   * dont l'offre de chaque entité à portée du groupe, « Gustav : Parler », dont celle du décor d'un objet posé au sol,
   * « Dague : Ramasser » (le meneur le reçoit), que le clic sur ce décor joue aussi ; aucun quand une fenêtre tient la
   * main ou pendant une conversation.
   */
  'exploration.gestes': Bouton[];
  /** à l'infirmerie, le patient en entité : ses Blessures en jauge, chaque plaie qui attend une opération en ligne
   *  (`plaie/<uid>`), ce qu'elle attend au détail. */
  'soins.patient'?: ZoneDuKit<Entite[]>;
  /** le praticien qui tient l'infirmerie, le titre de sa page en ligne `soins`, son Test et sa valeur en ligne `sous` ; aucun quand les héros se soignent. */
  'soins.praticien'?: ZoneDuKit<Entite[]>;
  /** entre héros, celui qui soignera (`heros/<id>`), son Test en ligne `test` ; aucun chez un praticien ou sans soin à jouer. */
  'soins.soigneur'?: ZoneDuKit<Entite[]>;
  /** ce que l'acte choisi coûte (`aPayer`) et la bourse qui le paie (`bourse`) ; aucune quand il est gratuit. */
  'soins.compte'?: ZoneDuKit<Puce[]>;
  /** les services du lieu de commerce, chacun une entité : ce qui se pose dans sa scène (`offre/<id>`, un porteur et ses lots
   *  `lot/<uid>`, le navire, qui accueille), chaque chose que l'on compose ou traite à sa `page`, la sienne quand il n'en a qu'une. */
  'commerce.services'?: ZoneDuKit<Entite[]>;
  /** ce que le lieu produit et ce qu'il demande. */
  'commerce.rumeur'?: ZoneDuKit<Puce[]>;
  /** le joueur qui tient la main au commerce, vu d'un autre siège, ce qu'il fait en ligne `sous`. */
  'commerce.main'?: ZoneDuKit<Entite[]>;
  /** ce qui se tient au lieu où l'on arrive : qui accueille (`accueil`) et ses gestes, le navire du groupe et ses mesures. */
  'escale.services'?: ZoneDuKit<Entite[]>;
  /** chaque départ de ce lieu : sa voie et sa longueur (`sous`), la place qu'une voiture vend (`place`), un bouton par moyen. */
  'escale.departs'?: ZoneDuKit<Entite[]>;
  /** le lieu où le groupe se tient, son nom ; ce qu'on y vit en ligne `sous` ; à un commerce, le titre de ses services (`services`),
   *  leur note (`pied`), et ce que fait un héros, une puce à son id ; à une escale, le récit de l'arrivée (`recit`), le titre
   *  de ses départs (`departs`) et le temps qu'il y fait (puce `ciel`). */
  'exploration.lieu'?: ZoneDuKit<Entite[]>;
  /** le héros qui parle pour le groupe, à une conversation : son portrait, son nom, ce qu'il y porte. */
  'dialogue.heros'?: ZoneDuKit<Entite[]>;
  /**
   * la conversation en cours, `Projection.conversation`, quand aucune fenêtre ne la suspend : le nom de son
   * interlocuteur, son portrait et ce qu'il est à sa `page`.
   */
  'dialogue.orateur': Ligne[];
  /** la réplique du nœud. */
  'dialogue.replique': Ligne[];
  /**
   * chaque réponse visible en bouton qui la choisit : son Test annoncé, son libellé puis son coût, refusée avec sa
   * raison ; à sa `page`, son libellé nu, les puces `test` et `prix`.
   */
  'dialogue.reponses': Bouton[];
  /**
   * en combat, le journal en pastille, son nom et son dessin :
   * elle ouvre la chronique entière ; hors combat, aucune.
   */
  'journal.titre': Entite[];
  /** hors combat, chaque héros du groupe en carte (`herosDuGroupe`) ; en combat, aucune : l'ordre du tour les porte.
   *  Chaque carte : sa carrière, ses Blessures, le bouton qui ouvre sa fiche,
   *  pressé quand elle est ouverte, qui la ferme alors, ses États, chacun pressé qui ouvre le Compendium sur lui (la
   *  puce d'un terme de la fiche, `fiche.porteur`), puis ce que la fenêtre dit de lui : le jet qu'il jette
   *  en route et les gestes qui le désignent, sa nuit à la halte ; avant le lancement et hors du repos, « Renvoyer », dont le `jeu` est
   *  l'intention du noyau qui le renvoie (`intentionDeRenvoi`), refusé avec sa raison (`refusDeRenvoyer`), puis, quand
   *  l'hôte a un roster, « Modifier », qui ouvre la création sur lui, refusé avec sa raison (`refusDOuvrirLaCreation`). */
  'groupe.heros': Entite[];
  /** « Fermer », qui ferme le Compendium tenu en panneau (`{ compendium: null }`) et rouvre la fiche d'où il s'est
   *  ouvert. */
  'compendium.gestes'?: Bouton[];
  /** Le carnet d'enquête, sa pastille, ses affaires visibles et les documents des stades révélés. */
  'carnet.titre': Entite[];
  /** Les affaires connues avec leurs indices, rumeurs et boutons de lecture et d’épinglage ; le titre d'un stade lu
   *  (`titre/<stade>`) porte en `page` le document qu'il nomme. */
  'carnet.affaires': Entite[];
  /** Les documents liés aux stades révélés, chacun présent une fois même si plusieurs indices le citent. */
  'carnet.documents': Entite[];
}

/** Le ton de l'issue d'une bataille, par le camp qui l'emporte. */
export const TON_DE_L_ISSUE = { allie: 'reussite', ennemi: 'echec' } as const satisfies Record<Equipe, Ton>;
