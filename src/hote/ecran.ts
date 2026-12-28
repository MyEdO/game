/**
 * L'ÉCRAN D'UN HÔTE QUI DESSINE LA PARTIE (#2928, #3328), commun aux hôtes qui la montrent au joueur : chaque zone de
 * l'écran et ses éléments (`elements.ts`). La fenêtre qui tient la main (son titre, son étape, son corps : qui agit
 * contre qui, ses jets, le DR net, l'issue ; ses réglages, les options du coup, puis ses gestes), le panneau du
 * combat (le round et le tour, l'ordre du tour, l'actif, ce que la barre et l'aperçu disent, la fin du combat, la barre des offres) et
 * le journal ; en exploration, les gestes du groupe ; chaque héros du groupe en carte, qui ouvre sa fiche ; le panneau que
 * l'hôte tient ouvert : la fiche d'un combattant, en statbloc, ou la création d'un héros (`creation.ts`).
 * À l'écran, ce qui se lit d'un coup d'œil ; le reste au détail d'un élément, montré à la demande.
 * Chaque texte vient du catalogue (`t()`) et des lecteurs du noyau ; l'hôte n'écrit aucun libellé, et le joueur ne lit
 * aucun id.
 */
import {
  lieuDuGroupe,
  type FaitDuTour,
  couperLeTrajet,
  ACTIONS,
  CHAR_LABELS,
  campDuGroupe,
  campOf,
  fragmentDeRecuperation,
  facesDuDe,
  formatDice,
  fourchette,
  CADRE,
  carnetEnVue,
  type IntrigueEnVue,
  type GainDAmbition,
  texteDuGain,
  LARGEUR_DU_SYMBOLE,
  DECOR_DU_PLAN_VIDE,
  EMPRISE_ENTIERE,
  testSkillLabel,
  DESSINS_DES_PARTS,
  findSpellById,
  niDuSortPour,
  formatSpellDuration,
  formatSpellRange,
  formatSpellTarget,
  apercuDuPreview,
  referenceDuSujet,
  armeDeLaRecharge,
  armesDuCombattant,
  iconeDeLObjet,
  sureteDe,
  rechargeDuTour,
  refusDeLaPiece,
  vehiculeDeBord,
  activeCombatant,
  marcheDe,
  routeDuTrace,
  reloadProgressOf,
  seuilDeRecharge,
  attackTestOf,
  objetDuNarratif,
  unitesDeLObjet,
  emplacementsRapides,
  etatDeLaBarre,
  batailleEnVue,
  intentionDeRenvoi,
  partieEnCours,
  refusDeRenvoyer,
  refusDOuvrirLaCreation,
  fenetreDuJeu,
  bandeCourante,
  cleDuGeste,
  dayIndex,
  formatJourImperial,
  jourImperial,
  toDate,
  libelleDeDistance,
  clockLabel,
  heureImperiale,
  avitaillementEnVue,
  VERBE_DE_CHOIX,
  type AxeDuChoix,
  type FenetreAChoix,
  conditionLabel,
  libelleDuTestAnnonce,
  difficultyText,
  documentEnVue,
  accueilDeLArrivee,
  compagnieTenante,
  employeurDuGroupe,
  retenusDuGroupe,
  herosDuGroupeEmployes,
  lieuEnVue,
  type VisiteurEnVue,
  type GesteDuService,
  MINUTES_PER_DAY,
  avecLeMontant,
  argentEnMots,
  formatMoney,
  scoreDuMoral,
  semainesDuConseil,
  catalogueDu,
  entreeDe,
  premiereVoie,
  voieSansVehicule,
  COUCHES_DE_PAYSAGE,
  type EntreeDuDataset,
  RYTHME_DES_ACTIVITES,
  type Catalogue,
  pursuitOf,
  enCourse,
  roleDansLaPoursuite,
  courseEnPointsOf,
  ecartAuPlusProche,
  type CourseEnPoints,
  taverneEnVue,
  enCo,
  fromBrass,
  toBrass,
  totalDesBourses,
  type DepartEnVue,
  type ExpeditionEnVue,
  type PreparatifEnVue,
  type AfficheEnVue,
  type RecrutementEnVue,
  libelleDuStatut,
  faitsDeLEtape,
  tonDuFait,
  faitsDe,
  gainsSommes,
  defenseAttendueDe,
  fenetreDAttaque,
  fenetreDIncantation,
  expositionEnJeu,
  fenetreDeDefense,
  fenetreDuSoin,
  fenetreDeManoeuvre,
  infirmerieEnVue,
  type HealMode,
  type RaisonDuRefus,
  enTeteDuPorteur,
  porteurDeLaFiche,
  fenetreDesParticipants,
  libelleDuDepot,
  forcesAPreparer,
  lieuDeLActivite,
  banqueDInterlude,
  type LieuDInterlude,
  acteursEnJeu,
  chanceDisponible,
  porteurParId,
  agressionDe,
  atteintsDuCoup,
  faitsDeLaPratique,
  locationLabel,
  refLabel,
  nomDeLObjetOuvre,
  traumaFicheById,
  type EtapeDeConvalescence,
  codexLookupById,
  LIBELLES_DE_CHAMBRE,
  TITRE_DE_LA_NUIT,
  toneOf,
  nomEnVue,
  porteurEnVue,
  isInanimate,
  isVehicle,
  refusDuSiege,
  renvoiDeLArticle,
  renvoyable,
  distanceEnMots,
  echelleDe,
  estContinue,
  type CombatEvent,
  type FaitApplique,
  type Equipe,
  type Money,
  type IconId,
  type MarcheEnVue,
  type IdDeCouche,
  type LieuDuPlan,
  type LieuMisEnPage,
  type PlanDeLaCarte,
  type PlanMisEnPage,
  type PorteParole,
  type GesteDuNoyau,
  type FenetreDAttaque,
  type FenetreDIncantation,
  type Echelle,
  type IssueDuLancer,
  type EntreeDuCoup,
  compagnieDeLaPlace,
  placeDuHeros,
  type EntreeDuJournal,
  type Jeu,
  type JetEnVue,
  type LigneDeJet,
  type LigneDuJournal,
  type LigneDeDR,
  type LigneDeSource,
  type ModLine,
  type TrajetEnVue,
  libelleDeLaLigne,
  montantAffiche,
  type DayPhaseId,
  ordreDuRoundSuivant,
  aAgiCeRound,
  humanizeLevee,
  humanizeRefus,
  opRow,
  libelleDElan,
  libelleDeLUnite,
  offresDuLot,
  depenseOfferteDe,
  relanceGratuiteDeLaFenetre,
  verbeDeJetDe,
  etatDeLaJauge,
  jaugesTenues,
  palierDeLaJauge,
  shipOfCrew,
  allureLabel,
  chancesDeLaLigne,
  type Combatant,
  type RollVerb,
} from '../noyau/index';
import { NOM_DE_VERBE } from './verbes.generated';
import { avecSigne, enScore } from '../lib/avecSigne';
import {
  compteEnLettres,
  deElide,
  listeEt,
  pluriel,
  t,
  type MsgKey,
} from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import {
  combattantDeLEcran,
  consigneDeLaCarte,
  etiquetteAuNiveau,
  LARGEUR_DU_PION,
  marqueAuNiveau,
  ordreEnVue,
  piedsDesPions,
  resteDuTrajet,
  teintesDesFactions,
  teinteDeLEcu,
  type Projection,
  texteDeLaGeole,
} from './projection';
import type { FenetreADessiner, GesteDeLaFenetre } from './gestes';
import {
  RESERVES,
  libelleDeLaSource,
  libelleDeLObjetPossede,
  libelleDuStupefiant,
  libelleDuTraumatisme,
  detailDeLEntree,
  redigerLEntree,
  texteAuJournal,
  texteAuSiege,
  seLitAuSiege,
  redigerSansRattache,
  texteDeDuree,
  texteDeLaMeteoEnMer,
  texteDeLEstimation,
  texteDesSoupcons,
  texteDuVentDuFleuve,
  tonDeLEntree,
} from './journal';
import { repliqueDite } from './nouvelles';
import { domainesDeLaPartie, type DomaineEnVue } from './domaines';
import { redigerLeDocument } from './document';
import { avitaillement, escale } from './escale';
import { interpolerLEnjeu, texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { cibleCodex } from '../data/schemas/catalogue/references';
import { bord } from './bord';
import { textesDuChapitre, zonesDuChapitre, type ZonesDuChapitre } from './chapitre';
import { recitDeLaFenetre } from './recit';
import { zonesDeLaCreation, type ZonesDeLaCreation } from './creation';
import { apercuDuRenvoyable, sensDeLaDate, sensDuCalendrier } from './ficheDePnj';
import {
  boutonDeFiche,
  etatsEnPuces,
  ICONE_DE_SORT,
  nombre,
  reservesDuPorteur,
  trahison,
  voletDuTerme,
  zonesDeLaFiche,
  type ZonesDeLaFiche,
  epreuveDeRoute,
} from './fiche';
import { listesDeGarnitures, nomDePastille, viderLeRapide } from './rapides';
import type { ContenuDUnJeu } from './contenu';
import { zonesDeLaPartie, type ZonesDeLaPartie } from './groupe';
import type { RosterMontre } from './roster';
import { ligneDeLObjectif } from './objectif';
import {
  avecCout,
  CHOIX_EN_BOUTONS,
  elementsDesGestes,
  idDuGeste,
  jauge,
  ligne,
  puce,
  type Bouton,
  type Choix,
  type Element,
  type Entite,
  type FicheOuverte,
  type Formulaire,
  type Icone,
  type Jet,
  boutonDeGeste,
  boutonDuNoyau,
  entite,
  formulaireDuNoyau,
  type Jeu as JeuDeLHote,
  type RangeePosable,
  type LieuDuGeste,
  type Ligne,
  type PanneauDeLHote,
  type Paysage,
  type Portrait,
  type Plan,
  type PionDuPlan,
  type PointDuPlan,
  type Puce,
  puceDeBourse,
  rangeesPosables,
  type Saisie,
  type Ton,
  type Touche,
  TOUCHES_RAPIDES,
  type ZoneDuKit,
  attenteDuChoix,
  saisieDeValeurs,
} from './elements';
import { fermetureDuCompendium, zonesDeConsultation, type ZonesDuCompendium } from './compendium';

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
   * porte déjà les boutons ne s'y redit pas, `choixPortes`, `src/hote/ecran.ts`.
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

type Combat = NonNullable<Projection['combat']>;

/** Les modificateurs de la cible et de DR, chacun une puce, puis chaque source d'Avantage ou de Désavantage que porte la
 *  cible, son libellé et son sens. CRB 024 l.50-54 */
const puces = (id: string, cat: Catalogue, mods: readonly ModLine[] | undefined, modsDR?: readonly LigneDeDR[], sources?: readonly LigneDeSource[]): Puce[] => {
  const nommee = (p: Puce, m: Pick<ModLine, 'label' | 'ref'>): Puce => {
    const apercu = m.ref && apercuDuRenvoyable(renvoyable(m.ref.category, m.ref.id, m.label, cat), cat);
    return apercu ? { ...p, apercu } : p;
  };
  return [
    ...(mods ?? []).map((m, i) => nommee(puce(`${id}/m${i}`, libelleDeLaLigne(m), montantAffiche(m)), m)),
    ...(modsDR ?? []).map((m, i) => nommee(puce(`${id}/mDR${i}`, m.label, montantAffiche(m)), m)),
    ...(sources ?? []).map((s) => nommee(puce(`${id}/${s.cause}`, libelleDeLaLigne(s), montantAffiche(s)), s)),
  ];
};

type LigneDeTest = Extract<LigneDeJet, { genre: 'test' }>;

const difficulteDuJet = (c: LigneDeTest['composition']): string | null =>
  c?.difficulty ? difficultyText(c.difficulty, c.difficultyCombined) : null;

/** Le détail d'un jet : la composition de sa cible, puis `enPlus` ; `null` sans rien à dire. */
function detailDuJet(l: LigneDeTest, enPlus: readonly string[]): string | null {
  const { composition: c, cible } = l;
  if (cible === null || !c) return null;
  const difficulte = difficulteDuJet(c);
  const lignes = [
    ...(c.base === null ? [] : [t('ecran.jet.base', { base: c.base })]),
    ...(difficulte === null ? [] : [difficulte]),
    ...(c.difficultyParts ?? []).map((m) => t('ecran.jet.part', { libelle: m.label, valeur: avecSigne(m.value) })),
    ...(c.clamped ? [t(c.clamped < 0 ? 'ecran.jet.plafond' : 'ecran.jet.plancher', { cible, ecart: avecSigne(c.clamped) })] : []),
    ...enPlus,
  ];
  return lignes.length ? lignes.join('\n') : null;
}

/** Un jet dont seules les parties de `parties` sont dites. */
const jet = (id: string, parties: Partial<Omit<Jet, 'type' | 'id'>> & { libelle: string }): Jet => ({
  type: 'jet', id, ton: 'neutre', qui: null, combattant: null, cible: null, resultat: null, dr: null, verdict: null, modificateurs: [], detail: null, ...parties,
});

/** Qui jette (`id`, `null` : nul ne jette) : son nom en vue (`nomEnVue`) et son id, `null` hors de vue (`porteurEnVue`) ou
 *  sans corps à l'écran (`combattantDeLEcran`), tel le porteur du brouillon d'une création. #6048 */
const jeteur = (etat: Jeu, id: string | null): Pick<Jet, 'qui' | 'combattant'> =>
  id === null ? { qui: null, combattant: null } : { qui: nomEnVue(etat, id), combattant: porteurEnVue(etat, id) && combattantDeLEcran(etat, id) ? id : null };

const verdictDuTest = (reussi: boolean) => ({ verdict: t(reussi ? 'ecran.jet.reussite' : 'ecran.jet.echec'), ton: reussi ? 'reussite' as const : 'echec' as const });

/** Une rangée du duel, avec le détail de la cible quand elle est publiée. */
function jetDuDuel(etat: Jeu, id: string, l: LigneDeTest, enPlus: readonly string[] = []): Jet {
  const element = jetDeLaLigne(etat, id, l);
  if (l.etat === 'masque' || l.porteurHorsDeVue) return element;
  return {
    ...element,
    detail: detailDuJet(l, enPlus),
  };
}

/** Le DR net d'un Test opposé tranché. */
const drNet = (id: string, dr: number): Ligne => ligne(id, t('ecran.drNet', { dr: avecSigne(dr) }));

/** Une posture de tir, en lecture seule (son contrôle vit à la console) : son état, ce qu'elle change à la demande, ou
 *  ce que dit une posture armée que ce tir ne prend pas. */
const posture = (id: string, p: FenetreDAttaque['tirDansLeTas'], sansObjet: 'attaque.tas.noteSansObjet' | 'attaque.immobile.noteSansObjet'): Puce | null =>
  p && puce(id, p.etat, null, p.sansObjet ? t(sansObjet, { raison: humanizeRefus(p.sansObjet) }) : p.note, p.sansObjet ? 'alerte' : 'neutre');

/** Le corps de la fenêtre d'attaque : l'arme, la cible, les Dégâts, les postures de tir, la ligne de l'attaquant et
 *  celle de la défense (à jeter ou tombées ; l'issue que l'inversion du dé donnerait au détail de l'attaquant), le DR
 *  net, l'issue ou l'attente d'une Défense. */
function corpsDeLAttaque(etat: Jeu, a: FenetreDAttaque, lecture: JetEnVue | undefined): Element[] {
  const cible = jeteur(etat, a.cibleId);
  const inversion = a.influences.inversion?.apercu ?? null;
  const jetDAttaque = lecture?.lignes.find((l) => l.id === 'attaquant');
  const jetDeDefense = lecture?.lignes.find((l) => l.id === 'defenseur');
  const defense = jetDeDefense?.genre === 'test' ? jetDuDuel(etat, 'defense', jetDeDefense) : null;
  const defenseAnnoncee = defense && jetDeDefense?.genre === 'test' && jetDeDefense.etat === 'aJouer'
    ? { ...defense, detail: difficulteDuJet(jetDeDefense.composition) } : defense;
  const detailDInversion = inversion ? [t('ecran.attaque.inversion', { d100: inversion.roll, dr: avecSigne(inversion.sl), verdict: verdictDuTest(inversion.success).verdict })] : [];
  const issueVisible = lecture?.lignes.every((l) => l.etat === 'revele');
  const elements: (Element | null)[] = [
    ligne('arme', a.arme),
    a.degats === null ? null : puce('degats', t('ecran.degats'), avecSigne(a.degats)),
    ligne('cible', t('ecran.attaque.cible', { cible: cible.qui ?? '' })),
    a.toucheDOffice === null ? null : ligne('toucheDOffice', a.toucheDOffice),
    a.sansEquipe === null ? null : ligne('sansEquipe', a.sansEquipe, 'alerte'),
    a.sansEffet === null ? null : ligne('sansEffet', a.sansEffet, 'alerte'),
    posture('tirDansLeTas', a.tirDansLeTas, 'attaque.tas.noteSansObjet'),
    posture('tirImmobile', a.tirImmobile, 'attaque.immobile.noteSansObjet'),
    a.bloque === null ? null : ligne('bloque', humanizeRefus(a.bloque), 'alerte'),
    jetDAttaque?.genre === 'test' ? jetDuDuel(etat, 'jet', jetDAttaque, detailDInversion) : null,
    defenseAnnoncee,
    lecture?.oppose ? drNet('drNet', lecture.oppose.drNet) : null,
    issueVisible && a.issue ? ligne('issue', texteDuCoup(a.issue.coup)) : null,
    a.attente === null ? null : ligne('attente', a.attente),
  ];
  return elements.filter((e): e is Element => e !== null);
}

/** La ligne d'un coup, rédigée comme au journal. */
const texteDuCoup = (coup: EntreeDuCoup): string => garanti(redigerLEntree(coup), 'coup', 'ligne du coup');

const ISSUE_DU_LANCER = {
  lance: 'incantation.issue.lance', lanceCritique: 'incantation.issue.lanceCritique', maladresse: 'incantation.issue.maladresse', echec: 'incantation.issue.echec',
} as const;

/** L'issue d'une incantation : la touche d'un Projectile se rédige comme au journal. LDB 46 l.22-32 */
function texteDuLancer(i: IssueDuLancer): string {
  if (i.id === 'touche') return texteDuCoup(i.coup);
  if (i.id === 'tropFaible') return t('incantation.issue.tropFaible', { dr: i.dr, ni: i.ni });
  if (i.id === 'nonMaitrisee') return t('incantation.issue.nonMaitrisee', { competence: testSkillLabel(i.competence) });
  return t(ISSUE_DU_LANCER[i.id]);
}

/** La taille d'une Zone d'Effet à l'échelle `echelle` : le diamètre d'un disque, les côtés d'une ligne ou la longueur d'un
 *  mur sur un plan sans cases, un compte de cases sinon. */
function dimensionsDeLaZone(forme: NonNullable<FenetreDIncantation['zone']>['forme'], echelle: Echelle): PlayerText {
  if (forme.kind === 'ligne') return t('ecran.incantation.ligne', { largeur: estContinue(echelle) ? distanceEnMots(forme.largeur, echelle) : forme.largeur, distance: distanceEnMots(forme.longueur, echelle) });
  if (forme.kind === 'mur' && forme.largeur !== undefined) return t('ecran.incantation.ligne', { largeur: estContinue(echelle) ? distanceEnMots(forme.largeur, echelle) : forme.largeur, distance: distanceEnMots(forme.longueur, echelle) });
  if (forme.kind === 'mur') return t('ecran.incantation.mur', { distance: distanceEnMots(forme.longueur, echelle) });
  const distance = distanceEnMots(forme.cote, echelle);
  return estContinue(echelle) ? t('ecran.incantation.disque', { distance }) : t('ecran.incantation.cote', { cote: forme.cote, distance });
}

/** Le corps de la fenêtre d'incantation (`fenetreDIncantation`) : le NI effectif au-dessus du Sort et de sa cible, la
 *  Zone d'Effet, la ligne du lanceur (à jeter ou tombée) ou l'absence de Test, les pas de Surincantation qui restent, le risque de
 *  surmenage, les cibles supplémentaires à désigner sur la carte, l'issue. */
function corpsDeLIncantation(etat: Jeu & { readonly catalogue?: Catalogue }, f: FenetreDIncantation, l: LigneDeJet | undefined): Element[] {
  const cible = f.surSoi ? t('ecran.incantation.surSoi') : garanti(nomEnVue(etat, f.cibleId), f.cibleId, 'cible de l’incantation');
  const avantLeJet = l?.etat === 'aJouer';
  const revele = l ? l.etat === 'revele' : f.jete;
  const s = revele ? f.surincantation : null;
  const elements: (Element | null)[] = [
    f.ni === null ? null : ligne('ni', t('ecran.incantation.ni', { ni: f.ni })),
    ligne('sort', f.zone?.aPoser ? f.sort : t('ecran.incantation.sort', { sort: f.sort, cible })),
    f.zone && (avantLeJet || revele) ? puce('zone', t('ecran.incantation.zone'), dimensionsDeLaZone(f.zone.forme, echelleDe(etat.scene)), null, f.zone.aPoser ? 'alerte' : 'neutre') : null,
    f.ligne ? null : ligne('sansTest', t('cf.libelleSansTest')),
    l && l.genre !== 'test' ? jetDeLaLigne(etat, 'jet', l) : null,
    l?.genre === 'test' ? {
      ...jetDeLaLigne(etat, 'jet', l),
      libelle: !f.priere && l.reference?.genre === 'competence' ? refLabel('skills', l.reference) : l.test,
      modificateurs: puces('jet', catalogueDu(etat), l.mods, l.modsDR, l.sources),
    } : null,
    s && (s.option || s.budget > 0) ? puce('surincantation', t('ecran.incantation.surincantation'), s.option ? t('ecran.incantation.dr', s.option) : t('ecran.incantation.pas', { restant: s.restant, budget: s.budget })) : null,
    s && s.surmenage !== null ? puce('surmenage', t('ecran.incantation.surmenage'), t('ecran.incantation.risque', { chance: s.surmenage }), null, s.surmenage > 0 ? 'alerte' : 'neutre') : null,
    s?.cibles?.surLaCarte ? ligne('cibles', t('ecran.incantation.cibles', { designees: s.cibles.designees, capacite: s.cibles.capacite })) : null,
    revele && f.issue ? ligne('issue', texteDuLancer(f.issue)) : null,
  ];
  return elements.filter((e): e is Element => e !== null);
}

/** Une ligne de jet d'une fenêtre (`jetsEnVue`) : qui jette, le Test, la table ou le dé, et ce qui est tombé : le dé
 *  et son verdict, ou ce que la table ou le dé lit. */
function jetDeLaLigne(etat: Jeu & { readonly catalogue?: Catalogue }, id: string, l: LigneDeJet): Jet {
  const qui = l.porteurHorsDeVue ? { qui: t('vision.horsDeVue'), combattant: null } : jeteur(etat, l.qui);
  const cat = catalogueDu(etat);
  const r = l.reference;
  const teste = l.genre === 'test' && (r?.genre === 'competence' || r?.genre === 'caracteristique')
    ? renvoyable(r.genre === 'competence' ? 'skills' : 'characteristics', r.id, l.test, cat) : null;
  const apercu = teste && apercuDuRenvoyable(teste, cat);
  const nomme = apercu ? { apercu } : {};
  const chances = l.genre === 'test' && etat.scene && l.etat !== 'masque' ? chancesDeLaLigne(l, cat) : null;
  switch (l.genre) {
    case 'test':
      if (l.etat === 'masque') return jet(id, { ...qui, libelle: l.test, resultat: t('ecran.jet.cache') });
      return jet(id, {
        ...qui, ...nomme, ...(l.poste ? { poste: l.poste } : {}), ...(l.objet ? { objet: l.objet } : {}), ...(l.porteur ? { porteur: l.porteur } : {}), libelle: l.test, cible: l.cible === null ? null : t('ecran.jet.cible', { cible: l.cible }), modificateurs: [...(l.porteurHorsDeVue ? [] : puces(id, cat, l.mods, l.modsDR, l.sources)), ...(l.jet?.ecarte === undefined ? [] : [puce(`${id}/ecarte`, t('ecran.jet.deEcarte'), String(l.jet.ecarte))])],
        ...(chances === null ? {} : { chances: { pourcent: chances, dit: t(l.sources?.some((x) => x.sens === 'avantage') ? 'ecran.jet.chances.avantage' : 'ecran.jet.chances', { chances }) } }),
        ...(l.jet ? {
          resultat: String(l.jet.d100),
          dr: l.jet.dr === null || l.seuil ? null : t('ecran.jet.dr', { dr: avecSigne(l.jet.dr) }),
          ...verdictDuTest(l.jet.verdict === 'reussite'),
          ...(l.jet.stupefiant ? { verdict: libelleDuStupefiant(l.jet.verdict) } : {}),
          ...(l.jet.sansDe ? { verdict: t('jet.reussiteDOffice') } : {}),
          ...(l.jet.critique ? { critique: true as const } : {}),
          ...(l.seuil ? { verdict: l.jet.verdict === 'reussite' ? l.seuil.reussite : l.seuil.echec, ton: 'neutre' as const } : {}),
        } : {}),
      });
    case 'table': return jet(id, { ...qui, libelle: l.table, ...(l.jet ? { resultat: String(l.jet.effectif), verdict: l.jet.ligne } : {}) });
    case 'de': return jet(id, { ...qui, libelle: l.de, ...(l.jet ? { resultat: String(l.jet.naturel), verdict: l.jet.total === l.jet.naturel || l.jet.lecture !== String(l.jet.total) ? l.jet.lecture : t('ecran.jet.total', { total: l.jet.total }) } : {}) });
  }
}

/** Les enjeux du négoce sont les variations du résolveur métier. Ni le libellé de l'étape
 * ni la sélection qui restait ouverte derrière le jet ne déterminent le lot. */
function termesDuJet(id: string, j: JetEnVue): Ligne[] {
  const m = j.marchandage;
  if (!m) return [];
  const lignes: Ligne[] = [];
  const lot = [m.lot, m.enc === undefined ? null : t('ecran.marche.enc', { enc: m.enc })].filter(Boolean).join(t('ecran.separateur'));
  const estimation = !j.oppose && m.estimation ? t('ecran.jet.estimation', { prix: formatMoney(m.estimation) }) : '';
  if (lot || estimation) lignes.push(ligne(`${id}/estimation`, [lot, estimation].filter(Boolean).join(t('ecran.separateur'))));
  for (const [i, b] of (m.billets ?? []).entries()) {
    const de = formatMoney(b.de);
    const prix = b.vers && { de, vers: formatMoney(b.vers) };
    const texte = t('ecran.jet.billet', { classe: b.classe, prix: prix ? t('ecran.jet.prix', prix) : de });
    lignes.push({ ...ligne(`${id}/${prix ? 'consequence' : 'estimation'}/${i}`, texte), ...(prix && prix.de !== prix.vers ? { prix, libellePrix: b.classe } : {}) });
    b.paliers.forEach((p, k) => lignes.push(ligne(`${id}/billet/${i}/${k}`, t('ecran.jet.palier', { seuil: p.seuil, prix: formatMoney(p.prix) }))));
  }
  for (const [i, e] of m.enjeux.entries()) {
    const issue = e.issue === 'stupefiant' ? libelleDuStupefiant('reussite')
      : 'seuil' in e ? t(`ecran.jet.${e.issue}`, { seuil: e.seuil }) : t(`ecran.jet.${e.issue}`);
    const enPlus = e.issue === 'negociateur';
    const pourcent = enPlus ? Math.abs(e.pourcent) : e.pourcent;
    const texte = e.issue === 'mefiance' ? issue : t(enPlus ? 'ecran.jet.supplement' : 'ecran.jet.variation', { issue, pourcent: enPlus || !pourcent ? String(pourcent) : avecSigne(pourcent) });
    const perte = e.issue === 'perdu' || 'seuil' in e;
    const enjeu = { issue, pourcent, enPlus, ...('seuil' in e ? { seuil: e.seuil } : {}), ...(e.issue === 'mefiance' ? { mefiance: true } : {}) };
    lignes.push({ ...ligne(`${id}/enjeu/${i}`, texte, perte ? 'echec' : 'reussite'), enjeu });
  }
  return lignes;
}

/** Les conséquences en vue des jets tombés de `j`, dans l'ordre de ses rangées : leur rang (après la méfiance du marchand), leur
 *  rangée, le fait et sa puce sous l'espace `cle`. */
export function faitsDuJet(etat: Jeu, cle: string, j: JetEnVue): { rang: number; rangee: number; fait: FaitVisible; puce: Puce }[] {
  const depuis = j.marchandage?.mefiance ? 1 : 0;
  return j.lignes.flatMap((l, rangee) => (l.etat !== 'revele' || l.porteurHorsDeVue ? [] : (l.consequences ?? []).flatMap((c) => {
    // Inverse de consequenceEnVue : le détail porte toutes les données du fait sauf le
    // camp privé, déjà traduit en ton. Jamais de relecture de l'état caché du jet.
    return c.qui && !c.porteurHorsDeVue ? [{ fait: { ...c.detail, genre: c.genre, valeur: c.valeur, cible: c.qui } as FaitVisible, ton: c.ton, rangee }] : [];
  }))).map(({ fait, ton, rangee }, i) => ({ rang: depuis + i, rangee, fait, puce: puceDuFait(etat, cle, fait, depuis + i, ton) }));
}

/** Le porteur `id` est-il du camp du groupe de `etat` (`campDuGroupe`) ? */
const estDuGroupe = (etat: Jeu, id: string): boolean => {
  const porteur = porteurParId(etat, id);
  return !!porteur && campOf(porteur) === campDuGroupe(etat);
};

/** Ce que la fenêtre dit de la manœuvre d'un aéronef : sans Test, ou le Test d'une pointe de vitesse, ce qu'elle donne et ce que
 *  coûte un échec. DPG 28 l.19-21 ; DPG 29 l.58 */
function manoeuvreAnnoncee(etat: Jeu): Ligne[] {
  const fenetre = fenetreDeManoeuvre(etat);
  if (!fenetre) return [];
  if (!fenetre.pointe) return [ligne('manoeuvre/sansTest', t('ecran.manoeuvre.sansTest', { metres: fenetre.distance.courante }))];
  const { difficulte, metres, auPlus, drDEchec, altitude } = fenetre.pointe;
  return [ligne('manoeuvre/pointe', t('ecran.manoeuvre.pointe', { difficulte: difficultyText(difficulte), metres, auPlus, dr: avecSigne(-drDEchec), des: formatDice(altitude) }))];
}

/** Le groupe est normalement la réponse. Quand son jet est figé et l'autre camp répond,
 * sa place et le verdict restent ceux du groupe, sans permuter les rangées du noyau. */
function elementsDuJet(etat: Jeu & { readonly catalogue?: Catalogue }, j: JetEnVue, i: number): Element[] {
  const id = `jets/${i}`;
  const duel = j.flux === 'cascade' && j.sorte === 'oppose' && j.lignes.length === 2;
  const duGroupe = (l: LigneDeJet) => l.qui !== null && estDuGroupe(etat, l.qui);
  const gauche = duel && duGroupe(j.lignes[0]) && !duGroupe(j.lignes[1]) ? 0 : 1;
  const jets = j.lignes.map((l, k) => j.flux === 'defense' && l.genre === 'test' && l.id === 'defenseur' && l.etat === 'aJouer'
    ? jetDuDuel(etat, 'defense/jet', l) : jetDeLaLigne(etat, `${id}/${duel ? k === 0 ? 'fige' : 'reponse' : k}`, l));
  if (duel && gauche === 1) jets.reverse();
  if (j.marchandage) jets[0].marchandage = true;
  const elements: Element[] = [...puces(id, catalogueDu(etat), undefined, j.modsDR), ...jets, ...termesDuJet(id, j)];
  if (j.oppose) {
    if (duel) {
      const gagne = j.oppose.gagnante === gauche;
      const nul = j.oppose.gagnante === null;
      const texte = nul ? t('ecran.jet.nul') : j.marchandage ? t(gagne ? 'ecran.jet.marcheGagne' : 'ecran.jet.marchePerdu') : t(gagne ? 'ecran.jet.gagne' : 'ecran.jet.perdu');
      elements.push(ligne(`${id}/issue`, texte, nul ? 'neutre' : gagne ? 'reussite' : 'echec'));
    }
    elements.push(drNet(`${id}/drNet`, j.oppose.drNet));
  }
  // Une révélation porte déjà ses faits en puces dans revelationDeLEtape.
  const pc = etat.pendingCascade;
  if ((j.flux === 'cascade' || j.flux === 'cascadeEnBande') && pc?.participants[pc.cursor]?.reveal) return elements;
  const faits = faitsDuJet(etat, id, j);
  if (jets.length > 1 && !duel) jets.forEach((x, k) => {
    const suites = faits.filter((f) => f.rangee === k).map(({ fait, puce: p }) => (fait.cible === x.combattant ? p : { ...p, libelle: [nomEnVue(etat, fait.cible), p.libelle].filter(Boolean).join(t('ecran.separateur')) }));
    if (suites.length) x.suites = suites;
  });
  if (j.marchandage?.mefiance) elements.push(ligne(`${id}/consequence/0`, t('mefiance.marchand', { marchand: j.marchandage.mefiance }), 'echec'));
  for (const { rang, fait, puce: p } of faits) {
    const prix = fait.genre === 'prix' && fait.prix && { de: formatMoney(fait.prix.de), vers: formatMoney(fait.prix.vers) };
    const qui = j.lignes.length > 1 && !duel ? nomEnVue(etat, fait.cible) : null;
    const libellePrix = [qui, p.libelle, p.valeur].filter(Boolean).join(t('ecran.separateur'));
    const texte = [libellePrix, prix && t('ecran.jet.prix', prix)].filter(Boolean).join(t('ecran.separateur'));
    elements.push({ ...ligne(`${id}/consequence/${rang}`, texte, p.ton, p.detail), ...(prix ? { prix, libellePrix } : {}) });
  }
  return elements;
}

/** Ce que la fenêtre dit d'un héros du groupe, porté par sa carte (`herosDuGroupe`) plutôt que par son corps : en
 *  route (`Projection.voyage`), chaque jet qu'il jette, sans redire son nom ; à la halte (`Projection.repos`), son couchage et sa
 *  pitance, en listes comme tout choix d'une carte, et ce qui l'attend cette nuit en puces d'alerte. `restants` : les
 *  jets de la fenêtre (`jetsEnVue`) qu'aucune carte ne porte. */
function surLesCartes(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection): { restants: Element[]; parHeros: Map<string, Element[]> } {
  const cat = catalogueDu(etat);
  const vues = p.jets;
  const jets = vues.flatMap((j, i) => elementsDuJet(etat, j, i));
  const parHeros = new Map<string, Element[]>();
  const poser = (h: string, e: Element) => parHeros.set(h, [...(parHeros.get(h) ?? []), e]);
  for (const d of p.repos?.dormeurs ?? []) {
    [choixDuDormeur('couchage', d.couchage, cat), choixDuDormeur('pitance', d.pitance, cat)].forEach((c) => poser(d.id, { ...c, type: 'liste' }));
    d.alertes.forEach((a, i) => {
      const regle = REGLE_DE_L_ALERTE[a.genre];
      const lue = regle && entreeDe('regles', regle, cat);
      const apercu = lue && apercuDuRenvoyable(renvoyable('regles', lue.id, lue.label, cat), cat);
      poser(d.id, { ...puce(`alerte/${i}`, texteDeLAlerte(a), null, null, 'alerte'), ...(apercu ? { apercu } : {}) });
    });
  }
  if (!p.voyage) return { restants: jets, parHeros };
  const qui = new Map<string, string | null>(vues.flatMap((j, i) => j.lignes.map((l, k) => [`jets/${i}/${k}`, l.qui] as const)));
  const groupe = new Set(etat.party.map((h) => h.id));
  const restants: Element[] = [];
  for (const e of jets) {
    const h = qui.get(e.id);
    if (h && groupe.has(h)) poser(h, { ...(e as Jet), qui: null });
    else restants.push(e);
  }
  return { restants, parHeros };
}

const etapeEnCours = ({ pendingCascade: pc }: Jeu) => pc?.participants[pc.cursor];

/** Les noms d'un camp, chaque homonyme compté une fois. */
const nomsRegroupes = (noms: readonly string[]): string => noms.flatMap((n, k) => {
  const memes = noms.filter((m) => m === n).length;
  return noms.indexOf(n) === k ? [memes > 1 ? t('ecran.arrivee.plusieurs', { nom: n, n: memes }) : n] : [];
}).join(', ');

/** L'écart de chaque poursuivi d'une poursuite complexe à ceux qui le chassent encore. AA 10 l.310, l.346 */
function ecartsDesPoursuivis(etat: Jeu, course: CourseEnPoints): Element[] {
  const fuit = roleDansLaPoursuite(etat, course) === 'fleeing';
  const chasseurs = enCourse(etat, course, 'pursuing');
  return enCourse(etat, course, 'fleeing').map(({ id, label }) => ({
    ...jauge(`poursuite/terre/${id}`, label, [Math.max(0, Math.min(course.evasion, ecartAuPlusProche(course, id))), course.evasion]),
    course: {
      role: t('pursuit.poursuivant'), nom: nomsRegroupes(chasseurs.filter((c) => !course.depasses[c.id]?.includes(id)).map((c) => c.label)),
      issues: fuit ? [t('pursuit.rattrapes'), t('pursuit.semes')] as const : [t('pursuit.rejointe'), t('pursuit.echappee')] as const,
    },
  }));
}

/** Les étapes d'une manche de Poursuite en mer. MDG 13 l.376 */
const MANCHE_EN_MER: ReadonlySet<string> = new Set(['equipage-poursuite', 'mer-voile-du-poursuivant']);

// Seule la distance publique est projetée. Les tests adverses restent ceux de la cascade.
function ecartDePoursuite(etat: Jeu, cle: string): Element[] {
  if (cle !== 'cascade' && cle !== 'voyage') return [];
  const mer = etat.travelPlan?.sea?.crisis;
  if (mer?.kind === 'poursuite') {
    return [{ ...jauge('poursuite/mer', mer.label, [Math.max(0, mer.distance), mer.escapeAt]), course: { role: t('pursuit.poursuivant'), nom: mer.label, issues: [t('pursuit.abordage'), t('pursuit.semes')],
      ...(MANCHE_EN_MER.has(etapeEnCours(etat)?.kind ?? '') ? {} : { horsManche: true as const }) } }];
  }
  const enPoints = courseEnPointsOf(etat);
  if (enPoints) return ecartsDesPoursuivis(etat, enPoints);
  const course = pursuitOf(etat);
  if (!course) return [];
  const role = roleDansLaPoursuite(etat, course);
  const fuit = role === 'fleeing';
  const nom = nomsRegroupes(enCourse(etat, course, fuit ? 'pursuing' : 'fleeing').map((c) => c.label));
  return [{
    ...jauge('poursuite/terre', t('step.manche', { n: String(course.manche), quoi: t(fuit ? 'pursuit.openFleeing' : 'pursuit.openPursuing') }), [Math.max(0, course.distance), course.escapeAt]),
    course: { role: t(fuit ? 'pursuit.poursuivant' : 'pursuit.proie'), nom, issues: fuit ? [t('pursuit.rattrapes'), t('pursuit.semes')] : [t('pursuit.rejointe'), t('pursuit.echappee')] },
  }];
}

/** Ce que les dés de l'arrivage mettent à l'étal (`offresDuLot`), une ligne par cargaison. */
const arrivage = (etat: Jeu & { readonly catalogue?: Catalogue }): Element[] => {
  const offres = offresDuLot({ ...etat, catalogue: catalogueDu(etat) });
  if (!offres) return [];
  return offres.length ? offres.map((o, k) => ligne(`issue/${k}`, `${o.label} · ${t('ecran.commerce.encA', { enc: o.enc, prix: formatMoney(enCo(o.basePrice)) })}`)) : [ligne('issue', t('ecran.marche.vide'))];
};

/** Le corps de la fenêtre qui tient la main : sur l'étape d'attaque de la cascade, la fenêtre d'attaque
 *  (`fenetreDAttaque`) ; sur son étape de Défense, qui attaque qui (`fenetreDeDefense`) et le jet de sa réaction avant
 *  le dé ; puis les jets de la fenêtre (`jetsEnVue`), l'issue de la Défense, ce que l'étape de la cascade révèle ou
 *  annonce, le Sauvetage par le Destin et la victoire en attente ; les éléments propres à la fenêtre ont pour id la clé
 *  qu'en donne le noyau (`fenetreDuJeu`). */
function corpsDeLaFenetre(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection, jetsRestants: Element[], navire: Plan['navire']): Element[] {
  const cat = catalogueDu(etat);
  const { cle } = garanti(fenetreDuJeu(etat), 'fenetre', 'fenêtre qui tient la main');
  const { jets } = p;
  const pc = etat.pendingCascade;
  const jetDeLEtape = pc?.participants[pc.cursor]?.jet;
  const attaque = jetDeLEtape === 'attaque' ? fenetreDAttaque(etat) : null;
  if (attaque) return corpsDeLAttaque(etat, attaque, jets.find((j) => j.flux === 'attaque'));
  const incantation = jetDeLEtape === 'incantation' ? fenetreDIncantation(etat) : null;
  if (incantation) return corpsDeLIncantation(etat, incantation, jets.find((j) => j.flux === 'incantation')?.lignes[0]);
  const defense = jetDeLEtape === 'defense' ? fenetreDeDefense(etat) : null;
  const defenseVisible = jets.find((j) => j.flux === 'defense')?.lignes.every((l) => l.etat === 'revele');
  const nom = (id: string) => garanti(nomEnVue(etat, id), id, 'combattant de la Défense');
  return [
    ...(defense ? [ligne('defense/qui', t('ecran.defense.qui', { attaquant: nom(defense.attaquantId), defenseur: nom(defense.defenseurId), arme: defense.arme }))] : []),
    ...textesDuChapitre(etat, cle),
    ...patientDuSoin(etat),
    ...trajetsDeLaCarte(p, cat),
    ...ecranDuLieu(etat, p),
    ...echoppe(etat, p),
    ...marche(p, cat),
    ...depart(p, cat),
    ...(cle === 'port' ? escale(etat) : []),
    ...(cle === 'marcheDeTerre' && etat.vessel && avitaillementEnVue(etat, etat.vessel).carburants.length ? avitaillement(etat) : []),
    ...voyage(p, navire, cat),
    ...incidentDeNavigation(etat, cle),
    ...annoncesDeLEtape(etat, cle, jets),
    ...ecartDePoursuite(etat, cle),
    ...recitDuVoyage(etat, p),
    ...herosDeLInterlude(etat, p),
    ...champDeBataille(etat),
    ...nuitDuRepos(p, cle, etat.vessel?.vehicleId, cat),
    ...(cle === 'jeuxDeTaverne' ? tablesDeJeu(etat) : []),
    ...jetsRestants,
    ...manoeuvreAnnoncee(etat),
    ...(cle === 'etalLot' ? arrivage(etat) : []),
    ...(defenseVisible && defense?.issue ? [ligne('defense/issue', texteDuCoup(defense.issue.coup))] : []),
    ...revelationDeLEtape(etat),
    ...issueDeLEtape(etat),
    ...corruptionEnJeu(etat, cle),
    ...destinEnJeu(etat, cle),
    ...victoire(etat),
    ...texteDuDocument(etat),
  ];
}

/** Le nom du mode `m` d'un trajet, et l'allure de l'attelage qui le fait ou la machine qu'on pousse. */
const nomDuMode = (m: TrajetEnVue['modes'][number]): string => {
  const allure = m.allure === null ? m.rythme && t('ecran.bien.vapeurForcee') : allureLabel(m.allure);
  return allure ? t('ecran.carte.allure', { mode: m.mode.nom, allure: allure.toLowerCase() }) : m.mode.nom;
};

/** Ce que le mode `m` ajoute à l'id de son véhicule, pour un hôte qui nomme chaque choix : l'allure ou le rythme forcé. */
export const conduiteDuMode = ({ allure, rythme }: TrajetEnVue['modes'][number]): string | null => allure ?? (rythme ? `vapeur-${rythme}` : null);

/** Le mode `m` d'un trajet en clair : son nom (`nomDuMode`), la vitesse d'un véhicule possédé et le Test de sa machine, ses jours de route, les vivres qui y manquent et le prix de son passage. */
export const libelleDuMode = (m: TrajetEnVue['modes'][number], cat: Catalogue): string =>
  [m.jours === null ? nomDuMode(m) : t('ecran.carte.mode', { mode: nomDuMode(m), jours: m.jours }), ...(m.kmh ? [t('ecran.bien.kmh', { kmh: m.kmh.toLocaleString('fr') })] : []), ...(m.epreuve ? [epreuveDeRoute(m.epreuve, cat)] : []), ...(m.jours !== null && m.vivres !== null ? [t('wm.vivres', { dispo: m.vivres, requis: m.jours })] : []), ...(m.prix ? [formatMoney(m.prix)] : []), ...(m.contourne ? [t('ecran.carte.contourne')] : [])].join(' · ');

const DESSIN_DE_L_ORDRE = { embusquer: 'scenario/embuscade', reperer: 'action/viser', infiltrer: 'interface/cle' } as const satisfies Record<TrajetEnVue['ordres'][number]['ordre'], string>;

/** Le départ d'un trajet, un choix (`id` : la route) titré de sa longueur : chacun de ses modes (`libelleDuMode`), pressé
 *  quand son ordre est déjà donné, fermé avec sa raison (`trajetEnEntite`), puis les ordres qui s'y donnent sans partir (`TrajetEnVue.ordres`) ; au kit, le lieu où
 *  il mène, son dessin, sa durée et les classes de place qui s'y achètent. */
const departDuTrajet = (tr: TrajetEnVue, cat: Catalogue): Choix => ({
  type: 'choix', id: tr.route, ton: 'neutre', focus: false, refus: null, libelle: libelleDeDistance(tr.distance),
  valeurs: [...tr.modes.map((m) => ({
    ...boutonDeGeste(m.allure === 'pas' || !conduiteDuMode(m) ? m.mode.id : `${m.mode.id}/${conduiteDuMode(m)}`, libelleDuMode(m, cat), m.geste, humanizeRefus(m.refus, cat), m.donne),
    sur: tr.destination, dessin: m.mode.icone, couple: { rubrique: nomDuMode(m), valeur: [dureeDuMode(tr, m), ...(m.epreuve && m.kmh ? [t('ecran.bien.kmh', { kmh: m.kmh.toLocaleString('fr') }), epreuveDeRoute(m.epreuve, cat)] : [])].filter(Boolean).join(' · ') },
    ...(m.prix && { prix: formatMoney(m.prix) }),
    ...(m.classes.length && { classes: m.classes.map((c) => ({ ...boutonDeGeste(c.id, c.nom, c.geste, humanizeRefus(c.refus, cat)), prix: formatMoney(c.prix) })) }),
  })), ...tr.ordres.map((o) => ({ ...boutonDeGeste(o.ordre, t(`ecran.carte.${o.ordre}`), o.geste, humanizeRefus(o.refus, cat), o.donne), sur: tr.destination, dessin: DESSIN_DE_L_ORDRE[o.ordre] }))],
});
/** Les jours de route du mode `m` et les nuits qu'ils laissent en chemin, à l'auberge ou dehors ; vide sans devis. */
function dureeDuMode(tr: TrajetEnVue, { jours }: TrajetEnVue['modes'][number]): string {
  if (jours === null) return '';
  const nuits = jours - 1;
  return [t('ecran.carte.jours', { n: jours, s: pluriel(jours) }), ...(nuits ? [t(tr.auberges ? 'ecran.carte.nuitsALAuberge' : 'ecran.carte.nuitsEnRoute', { n: nuits, s: pluriel(nuits) })] : [])].join(' · ');
}

/** Le lieu `l` du plan `plan` en point du plan, sous l'`id` et le `nom` de son plan, à son `ton`, `elements` sous lui :
 *  sa position, son symbole ou sa sortie, et le rang du cartouche de son nom quand il porte un nom ; mis en page, à chaque niveau, son
 *  symbole à son échelle (`marqueAuNiveau`) et son nom posé (`etiquetteAuNiveau`, quand il porte un nom), son emblème et
 *  la teinte de l'écu de sa marque (`teinteDeLEcu`). */
const pointDuLieu = (plan: PlanDeLaCarte | PlanMisEnPage, l: LieuDuPlan | LieuMisEnPage, id: string, nom: string, ton: Ton, elements: Element[]): PointDuPlan => {
  const ecu = 'echelleSansNom' in plan && 'apparition' in l ? teinteDeLEcu(plan, l) : null;
  return {
    type: 'point', id, nom, x: l.x, y: l.y, ton, elements,
    ...(l.symbole && { symbole: l.symbole }),
    ...(l.bandeau && nom && { bandeau: l.bandeau }),
    ...(l.embleme && { embleme: l.embleme }),
    ...(l.sortie && { sortie: l.sortie }),
    ...('etablissements' in l && { ...(l.icone && { dessin: l.icone }), nature: l.taille ?? l.etablissements[0] ?? '' }),
    ...('echelleSansNom' in plan && 'apparition' in l && {
      auNiveau: plan.niveaux.map((_, n) => ({ echelle: marqueAuNiveau(plan, l, n)?.echelle ?? 1, etiquette: nom ? etiquetteAuNiveau(l, n) : null })),
    }),
    ...(ecu && { tenant: ecu }),
  };
};

/** Le pion de chaque compagnie du plan mis en page `plan` (`piedsDesPions`, les noms au corps que le plan leur donne) :
 *  sa teinte, son effectif, son emblème, sa pointe à chaque niveau et le tracé qui lui reste en marche. */
const pionsDuPlan = (plan: PlanMisEnPage): PionDuPlan[] => {
  const teinte = teintesDesFactions(plan);
  const pieds = plan.niveaux.map((_, n) => piedsDesPions(plan, n, 1));
  const auPlan = (p: { x: number; y: number }) => ({ x: p.x / plan.cadre.w, y: p.y / plan.cadre.h });
  return plan.compagnies.map((c) => ({
    id: c.id, nom: c.nom, teinte: teinte(c.faction), effectif: c.effectif,
    ...(c.faction?.embleme && { embleme: c.faction.embleme }),
    largeur: plan.symbole * LARGEUR_DU_PION,
    auNiveau: pieds.map((p) => auPlan(garanti(p.get(c.id), c.id, 'pion de compagnie'))),
    reste: [...resteDuTrajet(plan, c)],
  }));
};

/** Le cadre d'un plan de la carte du monde (`CADRE`), ce qu'il en montre, la typographie de ses noms, la boîte où
 *  il se montre, ses niveaux de zoom et ses pions : ceux que le noyau met en page (`PlanMisEnPage`), sinon le cadre
 *  entier, chaque nom sous son point, sans boîte, un seul niveau, aucun pion. */
const miseEnPageDeLaCarte = (plan: PlanDeLaCarte | PlanMisEnPage): Pick<Plan, 'cadre' | 'emprise' | 'noms' | 'ecran' | 'niveaux' | 'pions'> => ('emprise' in plan
  ? { cadre: plan.cadre, emprise: plan.emprise, noms: { corps: plan.corps, interligne: plan.interligne, halo: plan.halo }, ecran: plan.ecran, niveaux: plan.niveaux, pions: pionsDuPlan(plan) }
  : { cadre: { w: CADRE.w, h: CADRE.h }, emprise: EMPRISE_ENTIERE, noms: null, ecran: null, niveaux: [1], pions: [] });

/** Le plan de la carte en élément : chaque lieu à sa place (`pointDuLieu`), celui du groupe en `alerte`, chaque route
 *  qui part d'ici en `reussite`, et son décor, à sa mise en page (`miseEnPageDeLaCarte`). */
export const planDeLaCarte = (id: string, plan: PlanDeLaCarte | PlanMisEnPage): Plan => ({
  type: 'plan', id,
  points: plan.lieux.map((l) => pointDuLieu(plan, l, l.id, l.nom, l.ici ? 'alerte' : 'neutre', [])),
  traits: plan.routes.map((r) => ({ id: r.route, de: r.de, vers: r.vers, trace: r.trace, ...(r.voie && { voie: r.voie }), ton: r.depuisIci ? 'reussite' : 'neutre' })),
  ...miseEnPageDeLaCarte(plan),
  symbole: plan.symbole,
  decor: plan.decor,
  esquisse: null,
  surligne: null,
});

/** Un trajet qui part d'ici en entité `trajet/<route>` : sa destination et son départ (`departDuTrajet`). Le même
 *  élément part du lieu (`ecranDuLieu`) et de la carte (`trajetsDeLaCarte`). */
const trajetEnEntite = (tr: TrajetEnVue, cat: Catalogue): Entite => ({ type: 'entite', id: `trajet/${tr.route}`, ton: 'neutre', nom: tr.vers, elements: [departDuTrajet(tr, cat)] });

/** Une expédition vers un lieu lointain en entité `trajet/<lieu>` : sa distance et le bouton de ses préparatifs. */
const expeditionEnEntite = ({ lieu, vers, distance, jours, geste, refus }: ExpeditionEnVue, cat: Catalogue): Entite => ({ type: 'entite', id: `trajet/${lieu}`, ton: 'neutre', nom: vers, elements: [{
  type: 'choix', id: lieu, ton: 'neutre', focus: false, refus: null, libelle: libelleDeDistance(distance),
  valeurs: [boutonDeGeste('preparatifs', t('ecran.carte.expedition', { jours }), geste, humanizeRefus(refus, cat))],
}] });

/** La carte du monde ouverte (`Projection.carte`) : son plan (`planDeLaCarte`), hors de lui chaque trajet qui part
 *  d'ici (`trajetEnEntite`) ; puis la reprise d'un voyage interrompu. */
function trajetsDeLaCarte(p: Projection, cat: Catalogue): Element[] {
  const c = p.carte;
  if (!c) return [];
  return [
    { ...planDeLaCarte('carte/plan', c.plan), nom: c.nom },
    ...c.trajets.map((tr) => trajetEnEntite(tr, cat)),
    ...(c.reprendre ? [boutonDeGeste('carte/reprendre', t('ecran.carte.reprendre'), c.reprendre, null)] : []),
  ];
}

/**
 * La colonie où le groupe se trouve, ou ses Entreprises et les biens de ses héros sur place. La vue du lieu et l'interlude
 * présentent les mêmes comptes, à côté des actes réellement ouverts par le noyau. MyEdO/game#5236 ; MyEdO/game#7472
 */
function domaineSurPlace(etat: Jeu): Entite[] {
  const ici = domainesDeLaPartie(etat).find((d) => d.ici);
  if (!ici) return [];
  const etablissements = ici.etablissements.filter((e) => ici.colonie || e.entreprise || e.duGroupe);
  if (!ici.colonie && !etablissements.length) return [];
  const faits = (liste: DomaineEnVue['faits']) => liste.map((f, i) => puce(`fait/${i}`, f.libelle, f.valeur));
  return [{
    type: 'entite', id: `domaine/${ici.id}`, nom: ici.nom, ton: 'neutre',
    elements: [
      ...faits(ici.faits),
      ...etablissements.map((e): Entite => ({
        type: 'entite', id: `etablissement/${e.id}`, nom: e.nom, ton: 'neutre',
        elements: [puce('sorte', e.sorte, null), ...faits(e.faits)],
      })),
    ],
  }];
}

/** Le titre d'une affiche de recrutement, et son annonce ; dite par des Signes secrets, leur nom, et trois mots au plus.
 *  EDO 01 l.204-218 ; LDB 09 l.502 */
export const titreDeLAffiche = ({ metier, signes, proposee }: AfficheEnVue): string => (signes !== null && !proposee ? signes : t('ecran.preparatifs.onRecherche', { metier }));
export const annonceDeLAffiche = ({ metier, vers, parJour, contact, lieu, signes, proposee }: AfficheEnVue): string => {
  if (signes !== null && !proposee) return t('ecran.preparatifs.signe', { metier, lieu });
  const annonce = { montant: argentEnMots(parJour), contact, lieu };
  return vers === null ? t('ecran.preparatifs.annonceDesRangs', annonce) : t('ecran.preparatifs.annonce', { vers, ...annonce });
};

/** Le geste `g` d'un service : une offre qui engage le groupe en entité `offre/<id>`, nommée par son libellé, ce qu'elle
 *  engage (le récit, le poseur, le montant et le délai de l'objectif, ou les gages de la semaine) puis le bouton `prendre`,
 *  fermé par sa raison, la forme d'une annonce du carnet (`carnet`, `hotes/kit/carnet.ts`) ; l'affiche d'une compagnie qui
 *  recrute, sous la même forme, son annonce en récit (`annonceDeLAffiche`), et `decliner` quand elle la propose au groupe ; tout autre geste, son
 *  bouton. MyEdO/game#7024 ; MyEdO/game#7025 */
function gesteDuServiceEnElement(g: GesteDuService, cat: Catalogue): Element {
  const refus = humanizeRefus(g.refus, cat);
  if (g.affiche) return entite(`offre/${g.id}`, titreDeLAffiche(g.affiche), [ligne('recit', annonceDeLAffiche(g.affiche)), boutonDeGeste('prendre', g.libelle, g.geste, refus),
    ...(g.decliner ? [boutonDeGeste('decliner', g.decliner.libelle, g.decliner.geste, null)] : [])]);
  const e = g.engage;
  if (!e) return boutonDeGeste(g.id, g.libelle, g.geste, refus);
  const engage = [
    ...(e.recit ? [ligne('recit', e.recit)] : []),
    ...(e.poseur ? [puce('poseur', t('carnet.poseur'), e.poseur.nom)] : []),
    ...(e.montantAuSolde === undefined ? [] : [puce('montant', t('carnet.montant'), formatMoney(fromBrass(e.montantAuSolde)))]),
    ...(e.gages === undefined ? [] : [puce('gages', t('ecran.gages'), formatMoney(fromBrass(e.gages)))]),
    ...(e.delaiJours === undefined ? [] : [puce('delai', t('carnet.delai'), t('op.frag.jours', { n: e.delaiJours, s: pluriel(e.delaiJours) }))]),
  ];
  return { type: 'entite', id: `offre/${g.id}`, ton: 'neutre', nom: g.libelle, elements: [...engage, boutonDeGeste('prendre', t('lieu.prendre'), g.geste, refus)] };
}

/** Ce que dit d'abord le porte-parole de `parole` : un capitaine, s'il se rendrait et à quelle condition ; un envoyé, ce qu'il apporte ou réclame. MyEdO/game#7712 */
export const repliqueDuPorteParole = (parole: PorteParole['parole']): string => (parole.de === 'capitaine'
  ? t(parole.offre === null ? 'ecran.porteParole.capitaine' : `ecran.porteParole.capitaine.${parole.offre}`)
  : parole.pour === 'proposition' ? t('ecran.porteParole.envoye.proposition', { parole: parole.parole, faction: parole.faction })
    : t('ecran.porteParole.envoye.du', { faction: parole.faction }));

/** Le geste `g` envers qui parle au lieu : son bouton et son prix, puis son Test avec ses chances et ce qu'il engage. */
const gesteDePourparler = (g: GesteDuService, cat: Catalogue): Element[] => {
  const note = [
    g.test && [testSkillLabel(g.test), g.test.chances === undefined ? '' : t('ecran.enScene.chances', { chances: g.test.chances })].filter(Boolean).join(' '), g.note,
  ].filter(Boolean).join(' · ');
  return [boutonDeGeste(g.id, avecLeMontant(g.libelle, g.prix), g.geste, humanizeRefus(g.refus, cat)), ...(note ? [ligne(`${g.id}/note`, note)] : [])];
};

/** Ce qui vaut son accueil au héros de `v` : son écart, l'étiquette qui lui manque, et la source de la règle. GMB 33 l.23-25 */
export const detailDeLAccueil = (v: VisiteurEnVue): string => [
  t('ecran.lieu.ecart', { n: v.ecart, s: pluriel(v.ecart) }), ...(v.etiquette === null ? [] : [t('ecran.lieu.sansEtiquette', { etiquette: v.etiquette })]), ...(v.source === null ? [] : [v.source]),
].join(' · ');

/** L'écran du lieu (`lieuEnVue`), dont le nom est le titre de la fenêtre : la date impériale (`lieu/date`), puis sa
 *  description (`lieu/description`), quand il en a une ; le plan de la carte vu d'ici (`lieu/plan`, `planDeLaCarte`, rien sous ses lieux) et le bouton
 *  qui ouvre la carte (`lieu/carte`) ; sous leur titre (`lieu/services`), chacun de ses services en entité, son fond
 *  (`fond`), son icône (`icone`), le boniment de son hôte (`accueil`), chaque rangée vue de son tirage (`vue/<étape>`), son texte au détail, l'accueil réservé à chaque héros (`accueil/<héros>`, `detailDeLAccueil`), et ce qu'on y fait (`gesteDuServiceEnElement`), chacun des points d'intérêt de son plan et son
 *  entrée ; son site (`site`), ses fouilles puis l'entrée ou la sortie ; sous leur titre (`lieu/compagnies`), chaque
 *  compagnie auprès de qui le groupe joue (`compagnie/<id>`), ce qu'elle fait (`but`) et ses gestes (`gesteDePourparler`) ; chaque porte-parole (`porteParole/<id>`), pour qui il parle (`role`), ce qu'il dit (`parole`) et les siens, en `alerte` s'il attend la réponse ; puis, sous leur titre (`lieu/trajets`), chaque trajet qui en part, sa destination et son départ
 *  (`departDuTrajet`), chaque lieu lointain et ses préparatifs (`expeditionEnEntite`), et sous le leur (`lieu/marche`) les rôles de marche de chaque membre du groupe (`marche/<héros>`),
 *  le sien pressé, ceux où il pratique une Compétence à part (`pratique`). */
function ecranDuLieu(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection): Element[] {
  const cat = catalogueDu(etat);
  const l = lieuEnVue(etat);
  if (!l) return [];
  return [
    { ...ligne('lieu/date', jourImperial(p.temps.date)), ...sensDeLaDate(p.temps.date, cat) },
    ...(l.prose ? [ligne('lieu/description', l.prose)] : []),
    planDeLaCarte('lieu/plan', l.plan),
    boutonDeGeste('lieu/carte', l.carte.libelle, l.carte.geste, humanizeRefus(l.carte.refus, cat)),
    ...(l.services.length || l.pointsDInteret.length ? [ligne('lieu/services', t('ecran.lieu.services'))] : []),
    ...l.services.map((svc): Entite => ({
      type: 'entite', id: `service/${svc.id}`, ton: 'neutre', nom: svc.nom,
      elements: [
        ...(svc.fond ? [{ type: 'fond', id: 'fond', fond: svc.fond } as const] : []),
        { type: 'icone', id: 'icone', icone: svc.icone },
        ...(svc.accueil ? [ligne('accueil', svc.accueil)] : []),
        ...svc.vues.map((v) => puce(`vue/${v.etape}`, v.libelle, v.rangee, v.texte)),
        ...svc.visiteurs.map((v) => puce(`accueil/${v.id}`, v.nom, v.traits.join(' · '), detailDeLAccueil(v))),
        ...svc.gestes.map((g) => gesteDuServiceEnElement(g, cat)),
      ],
    })),
    ...l.pointsDInteret.map(({ id, nom, geste: g }): Entite => ({
      type: 'entite', id: `poi/${id}`, ton: 'neutre', nom, elements: [boutonDeGeste(g.id, g.libelle, g.geste, humanizeRefus(g.refus, cat))],
    })),
    ...(l.site ? [entite('site', l.site.nom, l.site.gestes.map((g) => boutonDuNoyau(g.id, g, cat)))] : []),
    ...(l.compagnies.length ? [ligne('lieu/compagnies', t('ecran.lieu.compagnies'))] : []),
    ...l.compagnies.map((c) => entite(`compagnie/${c.id}`, c.nom, [...(c.but === null ? [] : [ligne('but', t(`lieu.but.${c.but}`))]), ...c.gestes.flatMap((g) => gesteDePourparler(g, cat))])),
    ...l.porteParole.map((p) => entite(`porteParole/${p.id}`, p.nom, [ligne('role', p.role), ligne('parole', repliqueDuPorteParole(p.parole)), ...p.gestes.flatMap((g) => gesteDePourparler(g, cat))], p.pressant ? 'alerte' : 'neutre')),
    ...(l.trajets.length ? [ligne('lieu/trajets', t('ecran.lieu.trajets'))] : []),
    ...l.trajets.map((tr) => trajetEnEntite(tr, cat)),
    ...l.expeditions.map((x) => expeditionEnEntite(x, cat)),
    ...(l.marcheurs.length ? [ligne('lieu/marche', t('ecran.lieu.marche'))] : []),
    ...l.marcheurs.map((m): Entite => {
      const choix = (id: string, libelle: string, roles: typeof m.roles): Element[] => (roles.length ? [{
        type: typeDuChoix(roles.length), id, ton: 'neutre', focus: false, refus: null, libelle,
        valeurs: roles.map((r) => boutonDeGeste(r.id, r.competence ?? r.libelle, r.geste, humanizeRefus(r.refus, cat), r.tenu)),
      }] : []);
      return { type: 'entite', id: `marche/${m.id}`, ton: 'neutre', nom: m.nom, elements: [
        ...choix('role', m.roles.find((r) => r.tenu)?.libelle ?? '', m.roles.filter((r) => r.competence === null)),
        ...choix('pratique', t('ecran.lieu.pratique'), m.roles.filter((r) => r.competence !== null)),
      ] };
    }),
    ...domaineSurPlace(etat),
  ];
}

/** Un choix de valeurs en boutons, en liste au-delà de `CHOIX_EN_BOUTONS`. */
const typeDuChoix = (n: number): Choix['type'] => (n > CHOIX_EN_BOUTONS ? 'liste' : 'choix');

/** Ce que la clôture de l'interlude `itl` fera payer : les établissements qui y perdraient un niveau, les dettes et les quotas de ses membres. */
export const echeancesDeLInterlude = (itl: NonNullable<Projection['interlude']>) => [
  ...itl.entretiensManques.map((e, i) => ligne(`repit/entretien/${i}`, t('ecran.repit.entretien', e), 'alerte')),
  ...itl.dettes.map((d, i) => ligne(`repit/dette/${i}`, t(!d.payee ? 'ecran.repit.detteEntiere' : d.reste ? 'ecran.repit.detteDue' : 'ecran.repit.dettePayee', { nom: d.nom, payee: formatMoney(d.payee ?? fromBrass(0)), reste: formatMoney(d.reste ?? fromBrass(0)) }), d.reste ? 'alerte' : 'neutre')),
  ...itl.quotas.map((q, i) => ligne(`repit/quota/${i}`, t(q.paye ? 'ecran.repit.quotaPaye' : 'ecran.repit.quotaDu', { nom: q.nom, sorte: q.sorte, montant: formatMoney(q.montant) }), q.paye ? 'neutre' : 'alerte')),
];

/** L'interlude ouvert (`Projection.interlude`) : sa durée, son rythme au détail (`RYTHME_DES_ACTIVITES`), l'événement
 *  régional, la perte de la clôture, les établissements qui y perdraient un niveau et les quotas de ses membres ; chaque héros en entité, ses Activités restantes en jauge sur celles qu'il a
 *  reçues, ses PX, sa bourse et l'Événement de sa période en puces, l'Activité qu'il compose en entité à son nom, son
 *  icône et son enjeu, puis chaque choix de cette Activité, chaque valeur dite avec son coût, la sienne pressée et
 *  chacune fermée avec sa raison, et le bouton qui la pratique ; ses Activités jouées par leur verbe, un bouton sans
 *  cible, un choix de ses cibles sinon, chacune dite avec son prix et fermée avec sa raison ; son dépôt, chaque genre
 *  nommé ; puis les dépôts en banque (`libelleDuDepot`), chacun le bouton de son retrait. */
function herosDeLInterlude(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection): Element[] {
  const cat = catalogueDu(etat);
  const itl = p.interlude;
  if (!itl) return [];
  return [
    ligne('repit/semaines', t('ecran.repit.semaines', { semaines: itl.semaines, s: pluriel(itl.semaines) }), 'neutre', t('ecran.repit.rythme', {
      ...RYTHME_DES_ACTIVITES, s: pluriel(RYTHME_DES_ACTIVITES.parSemaine),
    })),
    ...(itl.regional ? [ligne('repit/regional', t('ecran.repit.regional', { evenement: itl.regional.nom }))] : []),
    ...(itl.gaspille ? [ligne('repit/cloture', t('ecran.repit.cloture', { montant: formatMoney(itl.gaspille) }), 'alerte')] : []),
    ...echeancesDeLInterlude(itl),
    ...(itl.achats ?? []).map((g) => boutonDuNoyau(`repit/achats/${g.id}`, g, cat)),
    ...itl.heros.map((h): Entite => ({
      type: 'entite', id: `repit/${h.id}`, ton: h.restantes ? 'neutre' : 'alerte', nom: h.nom,
      elements: [
        jauge('restantes', t('ecran.repit.restantes'), [h.restantes, h.recues]),
        puce('px', t('ecran.repit.px'), String(h.px)),
        puceDeBourse(h.bourse, t('ecran.repit.bourse')),
        ...(h.evenement ? [puce('evenement', t('ecran.repit.evenement'), h.evenement.nom)] : []),
        ...(h.composee ? [{
          type: 'entite', id: 'composee', ton: 'neutre', nom: h.composee.libelle,
          elements: [{ type: 'icone', id: 'icone', icone: h.composee.icone }, ...(h.composee.enjeu ? [ligne('enjeu', h.composee.enjeu)] : [])],
          ...lieuDUneActivite(etat, h.id, h.composee.id),
        } satisfies Entite] : []),
        ...(itl.achats === null ? gestesDActiviteDeLInterlude(etat, h) : []),
      ],
    })),
    ...domaineSurPlace(etat),
    ...(itl.achats === null && itl.depots.length ? [{ type: 'entite', id: 'repit/depots', ton: 'neutre', nom: t('ecran.repit.depots'), elements: itl.depots.map((d, i) => boutonDeGeste(String(i), libelleDuDepot(d), d.geste, humanizeRefus(d.refus, cat))), lieu: laBanque(cat) } satisfies Entite] : []),
  ];
}

/** Le lieu `l` de la ville tel que le kit le montre (`LieuDuGeste`). */
const lieuDuGeste = ({ accueil, ...l }: LieuDInterlude): LieuDuGeste => ({ ...l, ...(accueil ? { hote: { dit: accueil } } : {}) });

/** La banque (`banqueDInterlude`), sous le geste des dépôts. */
const laBanque = (cat: Catalogue): LieuDuGeste => ({ ...lieuDuGeste(banqueDInterlude(cat)), quoi: t('ecran.repit.banque') });

/** Le lieu où le héros `heroId` mène l'Activité `id` ; celui d'une Activité qui prépare la bataille (`forces`), hors les
 *  murs, sous les Puissances des deux armées. ADE II 08 l.65 */
function lieuDUneActivite(etat: Jeu & { readonly catalogue?: Catalogue }, heroId: string, id: string, forces: ReturnType<typeof forcesAPreparer> = null): { lieu?: LieuDuGeste } {
  const l = lieuDeLActivite(etat, heroId, id);
  if (!l) return {};
  return { lieu: { ...lieuDuGeste(l), ...(forces ? {
    quoi: t('ecran.repit.bataille'), quartier: t('ecran.repit.horsLesMurs'), attend: t('ecran.repit.auCamp'),
    sous: t('ecran.repit.forces', { allie: forces.allie.nom, puissance: forces.allie.puissance, ennemi: forces.ennemi.nom, adverse: forces.ennemi.puissance }),
  } : {}) } };
}

/** La catégorie du Compendium des valeurs d'un axe de l'interlude, dont chacune montre l'aperçu au survol. */
const CATEGORIE_DE_L_AXE: Readonly<Partial<Record<string, string>>> = { activite: 'activities', talent: 'talents', ouvrage: 'trappings', sort: 'spells', benediction: 'spells', dieu: 'gods' };

type HerosDInterlude = NonNullable<Projection['interlude']>['heros'][number];
type JeuDeLInterlude = Jeu & { readonly catalogue?: Catalogue };

/** L'aperçu de l'entrée `id` de la catégorie `categorie` du Compendium, sous le nom `nom`. */
const apercuDeLEntree = (cat: Catalogue, categorie: string | undefined, id: unknown, nom: string) => (categorie && typeof id === 'string' ? apercuDuRenvoyable(renvoyable(categorie, id, nom, cat), cat) : undefined);

/** Le dessin de l'Activité `id` et le lieu où le héros `heroId` la mène (`lieuDUneActivite`). */
const aSonLieu = (etat: JeuDeLInterlude, heroId: string, id: string, forces: ReturnType<typeof forcesAPreparer> = null) => ({ dessin: entreeDe('activities', id, catalogueDu(etat))?.icon, ...lieuDUneActivite(etat, heroId, id, forces) });

/** Les choix de l'Activité que compose le héros `h` de l'interlude, chaque valeur sous l'aperçu de l'entrée du catalogue qu'elle prend
 *  (`CATEGORIE_DE_L_AXE`). */
export function compositionDeLInterlude(etat: JeuDeLInterlude, h: HerosDInterlude): (Choix | Formulaire)[] {
  const cat = catalogueDu(etat);
  const heros = porteurParId(etat, h.id);
  return h.composition.map((c): Choix | Formulaire => c.quantite || c.texte ? formulaireDuNoyau(
    `${c.axe}/${h.id}`, t('verbe.valider'), { geste: { verbe: VERBE_DE_CHOIX, args: ['interlude', c.axe] }, refus: null }, [
      { id: 'valeur', ton: 'neutre', nom: 'valeur', optionnel: false, libelle: c.libelle, ...(c.quantite ? { type: 'saisieNombre', ...c.quantite } : { type: 'saisieTexte', valeur: c.texte?.valeur ?? '' }) },
      { type: 'fixe', id: 'pid', nom: 'pid', optionnel: false, valeur: h.id },
    ], cat,
  ) : ({
    type: typeDuChoix(c.valeurs.length), id: c.axe, ton: 'neutre', libelle: c.libelle, focus: false, refus: null,
    valeurs: c.valeurs.map((v, i) => ({
      ...boutonDeGeste(`${c.axe}/${i}`, avecCout(v.libelle, v.cout), v.geste, humanizeRefus(v.refus, cat), v.choisie), apercu: apercuDeLEntree(cat, CATEGORIE_DE_L_AXE[c.axe], v.geste.args[2], v.libelle),
      ...(c.axe === 'activite' && typeof v.geste.args[2] === 'string' ? { detail: trahison(etat, heros, [{ trigger: 'onActivite', activite: v.geste.args[2] }]) } : {}),
      ...(c.axe === 'activite' ? aSonLieu(etat, h.id, String(v.geste.args[2])) : {}),
    })),
  }));
}

/** Le formulaire de dépôt du héros `h` à la banque, chaque genre nommé ; aucun quand il n'y dépose pas. LDB 23 l.164-176 */
export function depotDeLInterlude(etat: JeuDeLInterlude, h: HerosDInterlude): Formulaire[] {
  const cat = catalogueDu(etat);
  return h.depot ? [{ ...formulaireDuNoyau(`depot/${h.id}`, t('ecran.repit.depot'), h.depot, h.depot.refus ? [] : [
    saisieDeValeurs('genre', t('ecran.repit.genre'), h.depot.genres.map((g) => ({ ...g, libelle: t(`interlude.genre.${g.valeur}`), refus: humanizeRefus(g.refus, cat) }))),
    { type: 'saisieNombre', id: 'montant', ton: 'neutre', nom: 'montant', optionnel: false, libelle: t('ecran.repit.montant'), valeur: h.depot.pas, min: h.depot.pas, max: h.depot.max, pas: h.depot.pas },
  ], cat), lieu: laBanque(cat) }] : [];
}

/** Les choix (`compositionDeLInterlude`), les Activités jouées par leur verbe et le dépôt (`depotDeLInterlude`) d'un héros de l'interlude,
 *  chaque geste au lieu de la ville où il se joue. */
function gestesDActiviteDeLInterlude(etat: JeuDeLInterlude, h: HerosDInterlude): Element[] {
  const cat = catalogueDu(etat);
  const heros = porteurParId(etat, h.id);
  const composition = etat.interlude?.perHero[h.id]?.composition;
  return [
    ...compositionDeLInterlude(etat, h),
    ...(h.pratiquer ? [{ ...boutonDuNoyau('pratiquer', { ...h.pratiquer, libelle: avecCout(h.pratiquer.libelle, h.pratiquer.cout) }, cat), detail: heros && composition ? trahison(etat, heros, faitsDeLaPratique(heros, composition, cat)) : null }] : []),
    ...h.activites.map((a): Bouton | Choix => {
      const fiche = { apercu: apercuDeLEntree(cat, 'activities', a.activite, a.libelle) };
      return a.cible
        ? { type: typeDuChoix(a.gestes.length), id: a.id, ton: 'neutre', libelle: a.libelle, focus: false, refus: humanizeRefus(a.refus, cat), valeurs: a.gestes.map((g, i) => ({ ...boutonDeGeste(`${a.id}/${i}`, avecCout(g.libelle, g.cout), g.geste, humanizeRefus(g.refus, cat)), ...fiche })), ...(a.activite ? lieuDUneActivite(etat, h.id, a.activite) : {}) }
        : { ...boutonDuNoyau(a.id, a.gestes[0], cat), ...fiche, ...aSonLieu(etat, h.id, a.id, forcesAPreparer(etat)) };
    }),
    ...depotDeLInterlude(etat, h),
  ];
}

/** Le ton de l'issue d'une bataille, par le camp qui l'emporte. */
const TON_DE_L_ISSUE = { allie: 'reussite', ennemi: 'echec' } as const satisfies Record<Equipe, Ton>;

/** La bataille de masse ouverte (`batailleEnVue`) : son Round, chaque armée en entité, sa Puissance en jauge et le bonus
 *  de ses Tests ce Round, son terrain et sa Menace, puis chaque Scène en entité, son effet (sa description au détail),
 *  sa position, ses postes en choix (chaque PJ libre pressé quand il y est posté) et son engagement fermé avec sa
 *  raison ; l'aléa du Round, ou les gestes qui le tirent ; les gestes du Round ; l'issue. */
function champDeBataille(etat: Jeu & { readonly catalogue?: Catalogue }): Element[] {
  const b = batailleEnVue(etat);
  if (!b) return [];
  const cat = catalogueDu(etat);
  return [
    ...(b.round ? [ligne('bataille/round', b.round)] : []),
    ...b.armees.map((a): Entite => ({
      type: 'entite', id: `armee/${a.camp}`, ton: 'neutre', nom: a.nom,
      elements: [
        jauge('puissance', t('ecran.bataille.puissance'), [a.puissance, a.max], t('ecran.bataille.depart', { puissance: a.puissance, depart: a.depart })),
        ...(a.bonus ? [puce('bonus', t('ecran.bataille.bonus'), avecSigne(a.bonus))] : []),
      ],
      ...(a.choc ? { choc: { ote: String(a.choc.ote), jet: jet('choc', {
        libelle: t('ecran.bataille.puissance'), cible: t('ecran.jet.cible', { cible: a.choc.puissance }), resultat: String(a.choc.jet), dr: t('ecran.jet.dr', { dr: avecSigne(a.choc.dr) }),
        ...verdictDuTest(a.choc.reussi), modificateurs: a.choc.bonus ? [puce('bonus', t('ecran.bataille.bonus'), avecSigne(a.choc.bonus))] : [],
      }) } } : {}),
    })),
    ...(b.terrain ? [ligne('bataille/terrain', b.terrain)] : []),
    ...(b.menace ? [ligne('bataille/menace', t('ecran.bataille.menace', { penalite: b.menace }), 'alerte')] : []),
    ...b.scenes.map((sc): Entite => ({
      type: 'entite', id: `scene/${sc.id}`, ton: sc.resolue ? 'reussite' : 'neutre', nom: sc.libelle, icone: sc.icone,
      elements: [
        { ...puce('effet', sc.effet, null, sc.desc), apercu: apercuDuRenvoyable(renvoyable('activities', sc.id, sc.libelle, cat), cat) },
        ...(sc.position ? [puce('position', sc.position, null)] : []),
        ...(sc.postes ? [{
          type: 'choix', id: 'postes', ton: 'neutre', libelle: t('ecran.bataille.postes'), focus: false, refus: null,
          valeurs: sc.postes.map((p, i): Bouton => ({ type: 'bouton', id: String(i), libelle: p.nom, jeu: { type: p.geste.verbe, args: p.geste.args }, presse: p.poste, focus: false, detail: null, touche: null, refus: null, sur: p.id, ...(p.test ? { exige: `${p.test.test} · ${t('ecran.jet.cible', { cible: p.test.cible })}` } : {}) })),
        } satisfies Choix] : []),
        boutonDuNoyau('engager', sc.engager, cat),
      ],
    })),
    ...(b.alea ? [ligne('bataille/alea', t('ecran.bataille.alea', { alea: b.alea.libelle }), 'neutre', b.alea.texte)] : []),
    ...(b.tirerAlea ? [boutonDuNoyau('bataille/tirerAlea', b.tirerAlea, cat)] : []),
    ...(b.choisirAlea.length ? [{
      type: 'liste', id: 'bataille/choisirAlea', ton: 'neutre', libelle: t('ecran.bataille.choisirAlea'), focus: false, refus: null,
      valeurs: b.choisirAlea.map((g, i): Bouton => ({ ...boutonDuNoyau(String(i), g, cat), apercu: { nom: g.libelle, nature: t('ecran.bataille.facteur'), texte: g.texte } })),
    } satisfies Choix] : []),
    ...b.gestes.map((g, i): Bouton => ({ ...boutonDuNoyau(`bataille/geste/${i}`, g, cat), ...(g.heros ? { sur: g.heros } : {}) })),
    ...(b.issue ? [ligne('bataille/issue', b.issue.texte, b.issue.gagnant ? TON_DE_L_ISSUE[b.issue.gagnant] : 'neutre', b.issue.rounds)] : []),
  ];
}

type Repos = NonNullable<Projection['repos']>;

/** L'entrée de règle qui dit ce que coûte l'alerte d'un dormeur, à son survol. MyEdO/game#6891 */
const REGLE_DE_L_ALERTE = { ventreVide: 'faim-et-soif', expositions: 'exposition', refusDeRecuperation: null } as const satisfies Record<Repos['dormeurs'][number]['alertes'][number]['genre'], string | null>;

/** Ce qui attend un dormeur cette nuit, en texte. */
function texteDeLAlerte(a: Repos['dormeurs'][number]['alertes'][number]): string {
  switch (a.genre) {
    case 'refusDeRecuperation': return fragmentDeRecuperation(a.motif);
    case 'ventreVide': return t('rf.ventreVide');
    case 'expositions': return t('rf.expositions', { n: a.n });
  }
}

/** La nuit en tête de la scène : le titre de son toit, son lieu (une route : ses deux extrémités), ses nuits et sa
 *  qualité hors de la normale. */
function momentDuRepos(r: Repos): string {
  const lieu = 'nom' in r.lieu ? r.lieu.nom : t('rf.lieuRoute', { from: r.lieu.route.deNom, to: r.lieu.route.versNom });
  return [`${t(TITRE_DE_LA_NUIT[r.toit])} — ${lieu}`, ...(r.nuits > 1 ? [t('rf.nuits', { n: r.nuits })] : []), ...(r.qualite === 'normale' ? [] : [t(`rf.qualite.${r.qualite}`)])].join(' · ');
}

/** Le temps de la nuit en texte : le Plein air qui en dispense, sinon le mauvais temps et la tente qui en abrite, en
 *  alerte ; rien par temps clément. */
function tempsDuRepos(nuit: Repos['temps']): { texte: string; alerte: boolean } | null {
  if (nuit.pleinAir) return { texte: t('rf.pleinAirDispense'), alerte: false };
  if (nuit.severite === 'clement') return null;
  return { texte: [t(nuit.severite === 'extreme' ? 'rf.tempsDeChien' : 'rf.mauvaisTemps'), ...(nuit.abrite ? [t('rf.tenteAbrite')] : [])].join(' — '), alerte: true };
}

/** Un réglage d'un dormeur en choix : chaque valeur que le lieu lui offre, la sienne pressée, chacune fermée par sa raison. */
const choixDuDormeur = (id: string, c: Repos['dormeurs'][number]['pitance'], cat: Catalogue): Choix => ({
  type: 'choix', id, ton: 'neutre', libelle: c.libelle, focus: false, refus: null,
  valeurs: c.valeurs.map((v, i): Bouton => {
    const lit = 'chambre' in v ? (v as Repos['dormeurs'][number]['couchage']['valeurs'][number]).chambre : null;
    const detail = lit && lit.occupants.length ? t(LIBELLES_DE_CHAMBRE[lit.couchage].prise, { n: lit.numero, lits: lit.lits }) : null;
    const occupe = lit?.occupants.length ?? 0;
    return {
      type: 'bouton', id: String(i), libelle: v.libelle, jeu: { type: v.geste.verbe, args: v.geste.args }, presse: v.choisie, focus: false, detail, touche: null, refus: humanizeRefus(v.refus, cat),
      ...(lit && occupe ? { jauge: { type: 'jauge', id: 'lits', ton: 'neutre', libelle: t('rf.chambres'), courant: occupe, max: lit.lits, texte: t('rf.occupation', { n: occupe, lits: lit.lits }) } } : {}),
    };
  }),
});

/** Le dessin de chaque offre de la maison. */
const DESSIN_DE_L_OFFRE: Record<NonNullable<Repos['offres']>[number]['id'], IconId> = { commune: 'repos/lit', chambre: 'interface/cle', belle: 'interface/cle', grande: 'interface/cle', repas: 'repos/ragout' };

/** La nuit à régler (`Projection.repos`) : la tête de sa scène (`scene` : le paysage de la halte, le temps sous le ciel de
 *  nuit, la nuit et son lieu), le temps qu'il fait (en alerte quand il expose), puis la note, en alerte quand les bourses ne la couvrent
 *  pas ; la nuit de chaque dormeur est sur sa carte (`surLesCartes`). */
function nuitDuRepos(p: Projection, cle: string, navire: string | undefined, cat: Catalogue): Element[] {
  const r = p.repos;
  if (!r) return [];
  const temps = tempsDuRepos(r.temps);
  return [
    ...scene(p.temps, paysageDeLaHalte(r, p.voyage, navire, cat), { ciel: 'arche-nuit', moment: momentDuRepos(r), meteo: null, jourDeRoute: null }, cat),
    ...(r.toit === 'auberge' ? [ligne(`${cle}/qualite/${r.qualite}`, t('rf.auberge', { qualite: t(`rf.qualite.${r.qualite}`) }))] : []),
    ...(r.offres ?? []).map((o) => ({
      ...puce(`${cle}/offre/${o.id}`, t(`rf.offre.${o.id}`, { lits: o.lits ?? 0 }), formatMoney(o.prix), o.risque ? t('rf.risque', { n: o.risque }) : null, o.risque ? 'alerte' : 'neutre'),
      prise: r.dormeurs.some((h) => [...h.couchage.valeurs, ...h.pitance.valeurs].some((v) => v.choisie && ('chambre' in v && v.chambre ? (v as Repos['dormeurs'][number]['couchage']['valeurs'][number]).chambre?.couchage : v.valeur) === o.id)),
      dessin: DESSIN_DE_L_OFFRE[o.id],
    })),
    ...(temps ? [ligne(`${cle}/temps`, temps.texte, temps.alerte ? 'alerte' : 'neutre')] : []),
    ...(r.note ? [ligne(`${cle}/note`, t('rf.note', { cout: formatMoney(r.note.cout), bourse: formatMoney(r.note.bourse) }), r.note.couverte ? 'neutre' : 'alerte')] : []),
  ];
}

function tablesDeJeu(etat: Jeu & { readonly catalogue?: Catalogue }): Element[] {
  const cat = catalogueDu(etat);
  const salle = taverneEnVue(etat, cat);
  if (!salle) return [];
  const tables = salle.tables.map((table): Entite => ({
    type: 'entite', id: 'taverne/jeu/' + table.id, nom: table.nom, ton: 'neutre',
    elements: table.joueurs.map((h) => {
      const id = `taverne/${table.id}/${h.id}`;
      const champ = (nom: string) => ({ id: id + '/' + nom, nom, optionnel: false, ton: 'neutre' as const });
      const premier = h.options.find((o) => !o.refus);
      const [seul, autre] = h.options;
      const champs: Saisie[] = [
        { ...champ('gameId'), type: 'fixe', valeur: table.id },
        seul && !autre ? { ...champ('opponent'), type: 'fixe', valeur: seul.valeur } : { ...champ('opponent'), type: 'saisieChoix', libelle: t('tavern.visAvis'), attente: attenteDuChoix(t('tavern.visAvis')), valeurs: h.options.map((o) => ({
          libelle: o.nom, valeur: o.valeur, presse: o === premier, refus: humanizeRefus(o.refus, cat),
        })) },
      ];
      if (table.allies.length) champs.push({ ...champ('allyProfil'), type: 'saisieChoix', libelle: t('tavern.allie'), attente: attenteDuChoix(t('tavern.allie')),
        valeurs: table.allies.map((a, i) => ({ libelle: a.nom, valeur: a.id, presse: !i, refus: null })) });
      champs.push({ ...champ('stakeBrass'), type: 'saisieNombre', libelle: t('tavern.miseUnitaire'), valeur: h.mise, min: table.miseMin, max: Math.max(table.miseMin, h.bourse), pas: 1 });
      if (table.effectifReglable) champs.push({ ...champ('tablePlayers'), type: 'saisieNombre', libelle: t('tavern.effectif'), valeur: 2, min: 2, max: 12, pas: 1 });
      return auSiege(etat, { type: 'formulaire', verbe: NOM_DE_VERBE.jouerALaTaverne, id, libelle: seul && !autre ? t('tavern.jouerContre', { who: h.nom, adversaire: seul.nom }) : t('tavern.jouerAvec', { who: h.nom }),
        refus: premier ? null : humanizeRefus(h.options[0]?.refus ?? { motif: 'personneDansLaSalle' }, cat), focus: false, champs: [
          { type: 'fixe', id: id + '/heroId', nom: 'heroId', optionnel: false, valeur: h.id },
          { ...champ('partie'), type: 'saisieObjet', libelle: `${table.test} ${h.score} · ${h.argent}`, champs },
        ] });
    }),
  }));
  const bilan = salle.bilan && redigerLEntree(salle.bilan);
  return [...(bilan ? [ligne('taverne/bilan', bilan)] : []), ...tables];
}

type Recit = NonNullable<Projection['recit']>;

/** Le ton de chaque issue d'un récit de voyage. */
const TON_DU_RECIT = { arrivee: 'reussite', interruption: 'alerte', arret: 'alerte', embuscade: 'echec' } as const satisfies Record<Recit['issue'], Ton>;
const TITRE_DU_RECIT = { arrivee: 'trm.titreArrivee', interruption: 'trm.titreInterrompu', arret: 'trm.titreArret', embuscade: 'trm.titreEmbuscade' } as const satisfies Record<Recit['issue'], string>;
const SUITE_DU_RECIT = { arrivee: null, interruption: 'trm.piedInterrompu', arret: 'trm.piedSurcharge', embuscade: 'trm.piedEmbuscade' } as const satisfies Record<Recit['issue'], string | null>;

/** La route d'un récit : d'où, vers où, sa longueur et son mode, puis hors d'une arrivée ce qui reste, ou les portes
 *  de l'arrivée quand il en reste moins d'une unité. */
function routeDuRecit(r: Recit): string {
  const route = t('trm.route', { de: deElide(r.de), vers: r.vers, distance: libelleDeDistance(r.distance), mode: r.mode.nom.toLowerCase() });
  const reste = r.reste && (Math.round(r.reste.valeur) > 0 ? t('trm.restants', { distance: libelleDeDistance(r.reste) }) : t('trm.auxPortes', { lieu: r.vers }));
  return [route, ...(reste ? [reste] : [])].join(t('ecran.separateur'));
}

/** Le texte d'un événement est distinct des lignes de routine du journal. Les valeurs du dé viennent de
 *  l'événement, y compris si un modificateur a changé le résultat retenu. */
function evenementsDeRoute(evenements: Voyage['evenements']): Ligne[] {
  return evenements.flatMap((e, i) => {
    const id = `evenement/${i}`;
    const tirage = e.jet && t(e.jet.naturel === e.jet.effectif ? 'ecran.voyage.tirage' : 'ecran.voyage.tirageModifie', { de: formatDice(e.de), ...e.jet });
    return [{ ...ligne(id, tirage ? [e.title, tirage].join(t('ecran.separateur')) : e.title, e.tone), evenement: { titre: e.title, de: e.jet ? String(e.jet.effectif) : null } }, ...(e.text ? [ligne(`${id}/texte`, e.text)] : [])];
  });
}

/** Instantané de la journée close. La variation de coque est celle de cette journée, indépendamment de toute
 *  réparation ultérieure. Une ligne réservée à un siège ne se lit qu'à lui (`texteAuSiege`). */
function detailsDeLaJournee(etat: Jeu, j: Recit['journees'][number]): Ligne[] {
  const lignes = j.lignes.flatMap((l, k) => {
    const texte = texteAuSiege(l.entree, etat);
    return texte === null ? [] : [ligne(String(k), texte, tonDeLEntree(l.entree), proseDeLaRangee(l.entree))];
  });
  return [...navigationDuJour(j), ...evenementsDeRoute(j.evenements), ...lignes];
}

/** La tranche de vol `tr` : son vent, ce que la propulsion y a parcouru ou son temps au sol, la tempête tenue ou fuie. EER 014 l.11-29 */
function ligneDeLaTranche(tr: NonNullable<Recit['journees'][number]['air']>['tranches'][number], id: string): Ligne[] {
  const duree = garanti(clockLabel(tr.minutes, { exact: true }), id, 'durée de la tranche de vol');
  const vol = tr.propulsion === undefined ? tr.km > 0 ? t('recap.air.remorque', { km: Math.round(tr.km), duree }) : t('recap.air.auSol', { duree })
    : t(tr.km < 0 ? 'recap.air.recul' : 'recap.air.vol', { propulsion: refLabel('propulsions', { id: tr.propulsion }), km: Math.round(Math.abs(tr.km)), duree });
  return [
    ligne(`${id}/vent`, t('recap.air.vent', { heure: heureImperiale(toDate(tr.debut)), vent: texteDuVentDuFleuve(tr.vent) })),
    ligne(`${id}/vol`, vol, tr.km < 0 ? 'alerte' : 'neutre'),
    ...(tr.tempete ? [ligne(`${id}/tempete`, t(`recap.air.tempete.${tr.tempete}`), 'alerte')] : []),
  ];
}

/** Le dernier vent consigné, lisible aussi en cours de traversée. */
function navigationDuJour(j: Recit['journees'][number], meteoSeule = false): Ligne[] {
  const { mer, fleuve, air } = j;
  const navigation: Ligne[] = [];
  if (mer) {
    navigation.push(
      ligne('mer/temps', texteDeLaMeteoEnMer({ meteo: mer.meteo, ventDe: mer.windFrom, cap: mer.heading })),
    );
    if (meteoSeule) return navigation;
    const p = mer.progression;
    if (p) {
      const cause = p.cause === 'encalmine'
        ? ('ancre' in p ? t('recap.mer.cause.encalmine.ancre') : t('recap.mer.cause.encalmine.derive', { derive: p.derive }))
        : p.cause === 'affale'
          ? ('ancre' in p ? t('recap.mer.cause.affale.ancre')
            : t(p.vent === 1 ? 'recap.mer.cause.affale.arriere' : p.vent === 0 ? 'recap.mer.cause.affale.lateral' : 'recap.mer.cause.affale.face', { derive: p.derive }))
          : t(p.cause === 'test' ? 'recap.mer.cause.test' : p.cause === 'manqueDeBras' ? 'recap.mer.cause.manqueDeBras' : p.cause === 'avaries' ? 'recap.mer.cause.avaries' : 'recap.mer.cause.echoue');
      navigation.push(ligne('mer/progression', cause, p.cause === 'avaries' || p.cause === 'echoue' ? 'alerte' : 'neutre'));
    }
    if (mer.panne) navigation.push(ligne('mer/panne', t('recap.mer.panne', mer.panne), 'alerte'));
    navigation.push(
      ligne('mer/bord', t('ecran.voyage.bord', { variation: avecSigne(mer.hullDelta), moral: mer.morale, humeur: mer.humeur })),
      ligne('mer/restant', t('ecran.voyage.restant', { jours: mer.daysLeft })),
    );
    if (mer.waterLitres !== undefined) navigation.push(ligne('mer/eau', t('ecran.voyage.eau', { litres: mer.waterLitres })));
  }
  if (fleuve) {
    navigation.push(ligne('fleuve/vent', texteDuVentDuFleuve(fleuve.vent)),
      ligne('fleuve/effet', t('ecran.voyage.effetDuVent', { effet: avecSigne(fleuve.pourcentageDuVent) })));
    if (fleuve.derive) navigation.push(ligne('fleuve/derive', t('fleuve.modificateurDeDerive'), 'alerte'));
    if (fleuve.echoue) navigation.push(ligne('fleuve/echoue', t('recap.fleuve.echoue'), 'alerte'));
    if (fleuve.panne) navigation.push(ligne('fleuve/panne', t('recap.fleuve.panne', fleuve.panne), 'alerte'));
    if (fleuve.sansBarreur) navigation.push(ligne('fleuve/barre', t('fleuve.sansBarreur'), 'alerte'));
    if (fleuve.sansReparateur) navigation.push(ligne('fleuve/reparation', humanizeRefus({ motif: 'sansReparateur' }), 'alerte'));
  }
  if (air) {
    const premiere = meteoSeule ? Math.max(0, air.tranches.length - 1) : 0;
    air.tranches.slice(premiere).forEach((tr, i) => navigation.push(...ligneDeLaTranche(tr, `air/${premiere + i}`)));
    const { carburant, altitude } = air;
    if (carburant) navigation.push(ligne('air/carburant', t('recap.air.carburant', { cargaison: refLabel('cargoes', { id: carburant.cargaison }), brule: carburant.brule, reste: carburant.reste })));
    navigation.push(ligne('air/altitude', altitude ? t('recap.air.altitude', { altitude }) : t('recap.air.altitude.sol')));
  }
  return navigation;
}

/** Le récit du trajet que le groupe vient de faire (`Projection.recit`) : son issue au ton de l'issue, la route faite,
 *  puis la durée du voyage arrivé, ou chaque journée en entité (sa longueur, ses heures de route, ses lignes à leur
 *  ton), et ce qui permet de repartir. */
function recitDuVoyage(etat: Jeu, p: Projection): Element[] {
  const r = p.recit;
  if (!r) return [];
  const accueil = accueilDeLArrivee(etat, r);
  const duree = r.dureeMin ? clockLabel(r.dureeMin, { exact: true }) : undefined;
  const suite = SUITE_DU_RECIT[r.issue];
  return [
    ligne('recit/issue', t(TITRE_DU_RECIT[r.issue], { lieu: r.vers }), TON_DU_RECIT[r.issue]),
    ligne('recit/route', routeDuRecit(r)),
    ...(duree ? [ligne('recit/duree', t('trm.dureeVoyage', { duree }))] : []),
    ...r.journees.flatMap((j, i): Entite[] => {
      if (r.issue === 'arrivee' && !j.mer && !j.fleuve && !j.air && !j.evenements.length) return [];
      return [{
        type: 'entite', id: `recit/jour/${i}`, ton: 'neutre',
        nom: t('trm.jour', { n: i + 1, distance: libelleDeDistance({ valeur: j.jusqua - j.depuis, unite: r.distance.unite }), heures: Math.round(j.heures) }),
        elements: detailsDeLaJournee(etat, j),
      }];
    }),
    ...(suite ? [ligne('recit/suite', t(suite))] : []),
    ...(accueil ? [
      { type: 'entite', id: 'arrivee/' + accueil.enceinte, nom: r.vers, ton: 'neutre', elements: [
        ...(accueil.prose ? [ligne('description', accueil.prose)] : []),
        ...accueil.services.map((svc): Entite => ({
          type: 'entite', id: 'service/' + svc.id, nom: svc.nom, ton: 'neutre',
          elements: [{ type: 'icone', id: 'icone', icone: svc.icone }, ...(svc.accueil ? [ligne('accueil', svc.accueil)] : [])],
        })),
        ...accueil.routes.map((route) => puce('depart/' + route.id, route.vers, libelleDeDistance(route.distance))),
      ] } satisfies Entite,
      planDeLaCarte('arrivee/plan', accueil.plan),
    ] : []),
  ];
}

/** L'échoppe ouverte (`Projection.marchand`) : la bourse du groupe ; chaque famille de l'étal en entité, chaque article en
 *  bouton qui en met une unité au panier, son prix au libellé, pressé quand le panier en tient, une bête suivie de son dressage
 *  à juger ou reconnu (AA 09 l.67) ; le panier, chaque ligne
 *  en bouton qui en ôte une unité, et le paiement de son total ; chaque héros et ses possessions, les pareilles en un bouton qui en
 *  met une au lot ou l'en retire, leur nombre et le gain d'une au libellé ; le cours du prochain exemplaire vendu ; puis la vente du lot. Chaque objet a l'aperçu de son entrée. */
function echoppe(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection): Element[] {
  const m = p.marchand;
  if (!m) return [];
  const cat = catalogueDu(etat);
  const apercuDeLArticle = (nom: string, id: string) => apercuDuRenvoyable(renvoiDeLArticle(id, nom, cat), cat);
  const aPrix = (nom: string, prix: Money | null | undefined) => (prix ? t('ecran.aCout', { nom, prix: argentEnMots(prix) }) : nom);
  return [
    { ...puceDeBourse(m.bourse), valeur: argentEnMots(m.bourse) },
    ...m.etal.map((f): Entite => ({
      type: 'entite', id: `etal/${f.id}`, ton: 'neutre', nom: f.nom,
      elements: f.articles.flatMap((a): Element[] => {
        const nom = a.recoursDeGuilde ? t('mf.guildeArticleARechercher', { article: a.nom }) : a.nom;
        const d = a.dressage;
        return [
          { ...boutonDeGeste(a.id, aPrix(nom, a.prix), a.ajouter.geste, humanizeRefus(a.ajouter.refus, cat), a.auPanier > 0), apercu: apercuDeLArticle(a.nom, a.id) },
          ...(!d ? [] : d.reconnus ? [puce(`dressage/${a.id}`, t('ecran.echoppe.dressage', { nom: a.nom }), d.reconnus.join(', ') || t('ecran.echoppe.dressage.aucun'))]
            : [boutonDeGeste(`dressage/${a.id}`, t('ecran.echoppe.jugerLeDressage', { nom: a.nom }), d.juger.geste, humanizeRefus(d.juger.refus, cat))]),
        ];
      }),
    })),
    {
      type: 'entite', id: 'panier', ton: 'neutre', nom: t('ecran.echoppe.panier'),
      elements: [
        ...m.panier.lignes.map((l) => ({ ...boutonDeGeste(l.id, aPrix(t('ecran.echoppe.ligne', { nom: l.nom, qty: l.qty }), l.sousTotal), l.oter, null), apercu: apercuDeLArticle(l.nom, l.id) })),
        boutonDeGeste('payer', toBrass(m.panier.total) ? t('ecran.echoppe.payer', { total: argentEnMots(m.panier.total) }) : t('verbe.marchand.payer'), m.panier.payer.geste, humanizeRefus(m.panier.payer.refus, cat)),
      ],
    },
    ...m.vente.heros.map((h): Entite => ({
      type: 'entite', id: `vente/${h.id}`, ton: 'neutre', nom: h.nom,
      elements: h.possessions.map((o) => ({ ...boutonDeGeste(o.uid, o.uids.length > 1 ? t('ecran.echoppe.pareilles', { nom: o.nom, qty: o.uids.length, prix: argentEnMots(o.gain) }) : aPrix(o.nom, o.gain), o.basculer, humanizeRefus(o.refus, cat), o.auLot), apercu: apercuDuRenvoyable(renvoyable('trappings', o.objet ?? undefined, o.nom, cat), cat) })),
    })),
    ...m.vente.cours.map((c) => ligne(`cours/${c.marche}`, t('ecran.echoppe.cours', { objet: c.objet, part: c.part }))),
    boutonDeGeste('vendre', toBrass(m.vente.total) ? t('ecran.echoppe.vendre', { total: argentEnMots(m.vente.total) }) : t('verbe.marchand.vendre'), m.vente.vendre.geste, humanizeRefus(m.vente.vendre.refus, cat)),
  ];
}

type Voyage = NonNullable<Projection['voyage']>;

/** La teinte de chaque moment du jour : celle de son ciel (`ciel-…`) et de sa brume (`brume-…`). */
const TEINTE_DU_MOMENT = { aube: 'aube', matin: 'jour', midi: 'jour', apresmidi: 'jour', crepuscule: 'soir', soir: 'nuit', nuit: 'nuit' } as const satisfies Record<DayPhaseId, string>;
type Teinte = (typeof TEINTE_DU_MOMENT)[DayPhaseId];

/** La lumière des plans de terre à la teinte `t` : leurs couleurs au jour, leurs silhouettes sinon. */
const lumiere = (t: Teinte) => (t === 'jour' ? 'jour' : 'ombre');

type Voie = EntreeDuDataset<'voiesDeDeplacement'>;

/** La voie d'id `id`, que le catalogue de la partie porte. */
const voieDe = (id: string | undefined, cat: Catalogue): Voie => garanti(entreeDe('voiesDeDeplacement', id, cat), id, 'voie de déplacement');

/** Les couches des plans `plans` d'un décor de voie : chacun à la teinte `t`, sinon à sa lumière, sinon seul. */
const couchesDesPlans = (plans: readonly string[], t: Teinte): IdDeCouche[] => plans.map((plan) =>
  garanti([`${plan}-${t}`, `${plan}-${lumiere(t)}`, plan].find((id) => id in COUCHES_DE_PAYSAGE), plan, 'couche du paysage') as IdDeCouche);

/** Ce que la météo `meteo` du jour pose au paysage, puis la vignette. */
const fermeture = (meteo: Voyage['meteo'] | undefined): IdDeCouche[] => [...(meteo?.couche ? [meteo.couche] : []), 'voile-coins'];

/** Ce qui ferme un paysage sur la voie `voie` à la teinte `t` : son premier plan, la météo `meteo` du jour, la vignette. */
const avantDuPaysage = (voie: Voie, t: Teinte, meteo: Voyage['meteo'] | undefined): IdDeCouche[] => {
  return [...couchesDesPlans(voie.decor.avant, t), ...fermeture(meteo)];
};

/** L'équipage `e` d'un paysage : sa couche, et celle de sa lanterne quand `lanterne` ; `null`, aucune. */
const couchesDeLEquipage = (e: string | null, lanterne: boolean) => (e === null ? [] : [`equipage-${e}`, ...(lanterne ? [`lanterne-${e}`] : [])]) as IdDeCouche[];

/** L'équipage du trajet : le bateau de sa voie ; sans lui, sur la route, les marcheurs, les cavaliers ou l'attelage ;
 *  `null`, hors d'elle, à une voie qui n'en dessine aucun. */
const equipage = (v: Voyage, voie: Voie): string | null =>
  voie.decor.equipage ?? (voie.procedure !== 'route' ? null : v.mode.id === 'pied' || v.mode.id === 'monture' ? v.mode.id : 'attelage');

/** L'objet du temps d'une scène : `ciel`, la couche du ciel de son arche ; `moment`, ce qui se dit du moment ; `meteo`,
 *  le pictogramme de la météo du jour (`null` : sans) ; `jourDeRoute`, le jour du trajet (`null` : hors d'un trajet). */
type Temps = { ciel: IdDeCouche; moment: string; meteo: IconId | null; jourDeRoute: number | null };

/** Ce qu'une scène montre du monde : ses couches, de la plus lointaine à la plus proche, et la procédure de sa voie. */
type Vue = Pick<Paysage, 'paysage' | 'voie'>;

/** La tête d'une scène du monde à l'heure `heure` (`Projection.temps`) : son paysage `paysage` ; puis son objet du temps : le ciel du moment dans son arche, le jour de la semaine (hors d'un
 *  intercalaire), la date impériale et le jour de route, le pictogramme de la météo et ce qui se dit du moment. */
function scene(heure: Projection['temps'], paysage: Vue, temps: Temps, cat: Catalogue): Element[] {
  const semaine = heure.date.semaine;
  const date = jourImperial(heure.date);
  const route = temps.jourDeRoute === null ? null : temps.jourDeRoute === 1 ? t('ecran.voyage.premierJour') : t('ecran.voyage.jourDeRoute', { jour: temps.jourDeRoute });
  return [
    { type: 'paysage', id: 'scene/paysage', ...paysage } satisfies Paysage,
    { type: 'paysage', id: 'scene/ciel', paysage: [temps.ciel] } satisfies Paysage,
    ...(semaine ? [{ ...ligne('scene/jour', semaine.nom), ...sensDuCalendrier('calendarWeekdays', semaine, cat) }] : []),
    { ...ligne('scene/date', route ? t('ecran.voyage.date', { date, route }) : date), ...sensDeLaDate(heure.date, cat) },
    ...(temps.meteo ? [{ type: 'icone', id: 'scene/meteo', icone: temps.meteo } satisfies Icone] : []),
    ligne('scene/moment', temps.moment),
  ];
}

/** Le paysage du trajet au moment `moment` : le relief de son profil et la lanterne de l'équipage, sinon le ciel du moment, le relief de la voie, l'équipage, sa lanterne quand le jour baisse, puis ce
 *  qui ferme le paysage. */
function paysageDuVoyage(v: Voyage, moment: DayPhaseId, cat: Catalogue): Vue {
  const t = TEINTE_DU_MOMENT[moment];
  const voie = voieDe(v.voie, cat);
  const e = equipage(v, voie);
  return {
    voie: voie.procedure,
    paysage: v.relief ? [v.relief, ...couchesDeLEquipage(e, true), ...fermeture(v.meteo)]
      : [`ciel-${t}`, ...couchesDesPlans(voie.decor.relief, t), ...couchesDeLEquipage(e, t === 'soir' || t === 'nuit'), ...avantDuPaysage(voie, t, v.meteo)],
  };
}

/** Le paysage d'une halte : au campement, la halte que donne le profil de voyage du pays (`halte`) ; sinon la nuit sur son
 *  relief, le toit de la nuit (le feu du campement, les fenêtres d'un logis, le bord et ses lanternes sur la voie du trajet `v`, hors d'un trajet celle du navire du groupe `navire`), puis ce qui
 *  ferme le paysage. */
function paysageDeLaHalte({ toit, halte: duPays }: Pick<Repos, 'toit' | 'halte'>, v: Voyage | null, navire: string | undefined, cat: Catalogue): Vue {
  const voie = toit === 'bord' ? voieDe(v?.voie ?? premiereVoie(navire, cat), cat)
    : garanti(voieSansVehicule(cat), toit, 'voie de la route');
  const halte = toit === 'bord' ? couchesDeLEquipage(voie.decor.equipage ?? null, true)
    : [toit === 'campement' ? 'halte-feu' : 'halte-toit'] satisfies IdDeCouche[];
  if (toit === 'campement' && (v?.relief || duPays)) return { voie: voie.procedure, paysage: [v?.relief ?? 'ciel-nuit', duPays ?? 'halte-feu', ...fermeture(v?.meteo)] };
  return { voie: voie.procedure, paysage: ['ciel-nuit', ...couchesDesPlans(voie.decor.relief, 'nuit'), ...halte, ...avantDuPaysage(voie, 'nuit', v?.meteo)] };
}

/** La frise du trajet, en plan d'une seule ligne : le départ nommé, chaque nuit passée en route à sa distance, sans nom,
 *  qui porte le croissant de la nuit passée, là où est le groupe (`ici`, en `reussite`, sans nom), l'arrivée nommée ; la
 *  route faite en `alerte`, celle qui reste en `neutre` ; sans décor (`DECOR_DU_PLAN_VIDE`), et la coque `navire` qui le porte. */
function friseDuVoyage(v: Voyage, navire: Plan['navire']): Plan {
  const point = (id: string, nom: string, km: number, ton: Ton, elements: Element[] = []): Plan['points'][number] => ({ type: 'point', id, nom, x: v.km > 0 ? km / v.km : 1, y: 0, ton, elements });
  const nuit: Icone = { type: 'icone', id: 'nuit', icone: 'voyage/nuit-passee' };
  const faits = [point('depart', v.de, 0, 'neutre'), ...v.journees.map((j, i) => point(`nuit/${i}`, '', j.jusqua, 'neutre', [nuit])), point('ici', '', v.fait, 'reussite')];
  const points = [...faits, point('arrivee', v.vers, v.km, 'neutre')];
  return { type: 'plan', id: 'voyage/frise', ...(navire && { navire }), cadre: null, emprise: EMPRISE_ENTIERE, noms: null, ecran: null, niveaux: [1], pions: [], symbole: LARGEUR_DU_SYMBOLE, decor: DECOR_DU_PLAN_VIDE, esquisse: null, surligne: null, points, traits: points.slice(1).map((p, i) => ({ id: p.id, de: points[i].id, vers: p.id, trace: [points[i], p].map(({ x, y }) => ({ x, y })), ton: i < faits.length - 1 ? 'alerte' : 'neutre' })) };
}

/** La carte du trajet, en plan mis en page sur ses deux bouts : chaque lieu que la carte montre, nommé s'il est le
 *  départ ou l'arrivée du trajet, l'arrivée en `reussite`, chaque route
 *  en `neutre` ; quand elle montre les deux bouts du trajet, là où est le groupe sur sa route (`ici`, en `alerte`) et
 *  la part faite de cette route en `alerte` ; le décor de la carte. */
function carteDuVoyage(v: Voyage): Plan {
  const lieu = (id: string) => v.carte.lieux.find((l) => l.id === id);
  const [de, vers] = [lieu(v.depart), lieu(v.arrivee)];
  const part = v.km > 0 ? v.fait / v.km : 1;
  const nom = (id: string) => (id === v.depart ? v.de : id === v.arrivee ? v.vers : '');
  const lieux = v.carte.lieux.map((l) => pointDuLieu(v.carte, l, `lieu/${l.id}`, nom(l.id), l.id === v.arrivee ? 'reussite' : 'neutre', []));
  const routes = v.carte.routes.filter((r) => r.route !== v.route).map((r) => ({ id: r.route, de: `lieu/${r.de}`, vers: `lieu/${r.vers}`, trace: r.trace, ...(r.voie && { voie: r.voie }), ton: 'neutre' as const }));
  const voie = v.carte.routes.find((r) => r.route === v.route)?.voie;
  if (!de || !vers) return { type: 'plan', id: 'voyage/carte', points: lieux, traits: routes, ...miseEnPageDeLaCarte(v.carte), symbole: v.carte.symbole, decor: v.carte.decor, esquisse: null, surligne: null };
  const { fait, reste } = couperLeTrajet(v.carte, { route: v.route, de: v.depart, vers: v.arrivee }, part);
  return {
    type: 'plan', id: 'voyage/carte',
    points: [...lieux, { type: 'point', id: 'ici', nom: '', ...reste[0], ton: 'alerte', elements: [] }],
    traits: [...routes, { id: 'reste', de: 'ici', vers: `lieu/${v.arrivee}`, trace: reste, ...(voie && { voie }), ton: 'neutre' }, { id: 'fait', de: `lieu/${v.depart}`, vers: 'ici', trace: fait, ...(voie && { voie }), ton: 'alerte' }],
    ...miseEnPageDeLaCarte(v.carte),
    symbole: v.carte.symbole,
    decor: v.carte.decor,
    esquisse: null,
    surligne: null,
  };
}

/** Les décisions du bord se présentent aussi à quai, après clôture du trajet. Seule
 *  la fenêtre qui tient la main reçoit ses éléments, sans anticiper la suivante. */
function incidentDeNavigation(etat: Jeu & { readonly catalogue?: Catalogue }, cle: string): Element[] {
  if (cle === 'relacheATerre' && etat.pendingShoreLeave) {
    return [ligne('relache/port', etat.pendingShoreLeave.to.label)];
  }
  if (cle === 'depart' && etat.pendingDeparture) return [ligne('depart/cause', t(`ecran.depart.${etat.pendingDeparture.cause}`))];
  const conseil = etat.pendingCouncil;
  if (cle === 'conseil' && conseil) {
    if (conseil.phase === 'choix') {
      const n = semainesDuConseil(etat);
      return [puce('conseil/solde', t('crew.soldeDue', { n, s: n > 1 ? 's' : '' }), formatMoney(fromBrass(n * conseil.wageBrass)))];
    }
    const { before } = conseil;
    const after = scoreDuMoral(etat.vessel?.jauges, catalogueDu(etat));
    return [
      ...(before === undefined ? [] : [ligne('conseil/moral', t('crew.moraleDelta', { delta: avecSigne(after - before), before: enScore(before), after: enScore(after) }))]),
      ...(conseil.results ?? []).map((r, i) => ligne(`conseil/facteur/${i}`,
        (r.issue ?? []).map((l) => (l.sorte === 'fait' && l.fait.genre === 'jauge' ? t('crew.moraleFacteur', { facteur: r.label, delta: avecSigne(l.fait.valeur), total: enScore(l.fait.total) }) : redigerSansRattache(l))).join(t('ecran.separateur')) || r.label, r.tone)),
    ];
  }
  return [];
}

/** Ce qui expose à la Corruption et ce que coûte chaque issue du Test, le dé à jeter. LDB 19 l.29-58 */
function corruptionEnJeu(etat: Jeu & { readonly catalogue?: Catalogue }, cle: string): Element[] {
  const f = cle === 'cascade' ? expositionEnJeu(etat) : null;
  if (!f || !etat.pendingCascade!.participants[etat.pendingCascade!.cursor].participants!.some((r) => porteurEnVue(etat, r.id))) return [];
  const issue = ({ reussi, de, a }: (typeof f.issues)[number]): string => {
    if (!reussi) return t('ecran.jet.echec');
    if (a === undefined) return de ? t('ecran.corruption.reussiteDes', { de }) : t('ecran.jet.reussite');
    return a === de ? t('ecran.corruption.reussiteA', { de }) : t('ecran.corruption.reussiteDe', { de, a });
  };
  return [
    ...(f.origine ? [ligne('corruption/enjeu', t('ecran.corruption.origine', { origine: f.origine }))] : []),
    entite('enjeu', t('ecran.corruption.decide'), f.issues.map((x, k) =>
      puce(`issue/${k}`, issue(x), x.points ? t('ecran.corruption.points', { n: x.points, s: pluriel(x.points) }) : t('ecran.corruption.aucun')))),
  ];
}

/** Un seul enjeu pour toute la bande, sauf si ses postes le détaillent déjà ; une fois tirée, la rangée du Critique d'un
 *  navire dit sa prose (AGENTS.md règle 5). Le choix sans jet a lui
 *  aussi un porteur dont il faut respecter la visibilité avant de lire les valeurs du catalogue. */
function annoncesDeLEtape(etat: Jeu & { readonly catalogue?: Catalogue }, cle: string, jets: Projection['jets']): Element[] {
  const pc = etat.pendingCascade;
  const e = pc?.participants[pc.cursor];
  if (cle !== 'cascade' || !e) return [];
  // À une conversation, l'enjeu que l'auteur a écrit se lit sous le jet.
  if (e.stake && 'authored' in e.stake && etat.scene && !etat.battle && (!e.actorId || porteurEnVue(etat, e.actorId))) return [ligne('cascade/enjeu', e.stake.authored, 'alerte')];
  const navigation = e.kind === 'fleuveChoixDObstacle' || e.kind === 'fleuvePerilNavigation' || e.kind === 'fleuveDetectionDePeril' || e.kind === 'fleuveManoeuvreDEcluse';
  const ref = e.stake && 'key' in e.stake ? e.stake : undefined;
  const enjeu = ref && (navigation || ref.key.dataset === 'flux')
    && (!e.actorId || porteurEnVue(etat, e.actorId))
    && !e.participants?.some((p) => !porteurEnVue(etat, p.id))
    && !jets.some((j) => j.lignes.some((l) => l.etat === 'masque' || l.porteurHorsDeVue || (l.genre === 'test' && l.poste?.enjeux?.length)))
    ? interpolerLEnjeu(ref, texteDeLEnjeu(ref.key, catalogueDu(etat))?.texte) : undefined;
  if (navigation) {
    return [
      { type: 'icone', id: 'voyage/peril', icone: 'nautique/bois-flottant' },
      ...(enjeu ? [ligne('voyage/enjeu', enjeu, 'alerte')] : []),
    ];
  }
  const tiree = (e.kind === 'critiqueDeNavire' || e.kind === 'critiqueDeStructure') && e.table?.result && (!e.actorId || porteurEnVue(etat, e.actorId)) ? ref?.key : undefined;
  if (tiree?.entryCategory && tiree.entryId) {
    return [ligne('critique/rangee', garanti(codexLookupById(tiree.entryCategory, tiree.entryId)?.desc, tiree.entryId, 'prose de la rangée de Critique au Codex'))];
  }
  return enjeu ? [ligne('cascade/enjeu', enjeu, 'alerte')] : [];
}

/** Le trajet en cours (`Projection.voyage`) : hors d'une halte, qui tient la sienne (`nuitDuRepos`), la tête de sa scène
 *  (`scene` : son paysage, le ciel du moment, le jour de route, la météo et le moment du jour, un jour de route par
 *  nuit passée en route) ; puis le titre de sa carte et sa carte (`carteDuVoyage`), la distance qui reste avant l'arrivée dans son unité,
 *  le choix de sa cadence, celle qu'il joue pressée, et sa frise (`friseDuVoyage`). */
function voyage(p: Projection, navire: Plan['navire'], cat: Catalogue): Element[] {
  const v = p.voyage;
  if (!v) return [];
  const dernier = v.journees[v.journees.length - 1];
  const m = p.temps.moment;
  const moment = v.meteo ? t('ecran.voyage.moment', { moment: m.nom, meteo: v.meteo.nom.toLocaleLowerCase('fr') }) : m.nom;
  const temps: Temps = { ciel: `arche-${m.id}`, moment, meteo: v.meteo && v.meteo.icone, jourDeRoute: v.journees.length + 1 };
  return [
    ...(p.repos ? [] : scene(p.temps, paysageDuVoyage(v, m.id, cat), temps, cat)),
    ligne('voyage/titre', t('ecran.voyage.titre', { arrivee: v.vers })),
    carteDuVoyage(v),
    ...evenementsDeRoute(v.evenements),
    ...(dernier ? navigationDuJour(dernier, true) : []),
    puce('voyage/reste', t(`distance.${v.unite}`), String(Math.round(v.km - v.fait))),
    ...(v.cadences.length ? [{
      type: 'choix', id: 'voyage/cadence', ton: 'neutre', libelle: t('ecran.voyage.cadence'), focus: false, refus: null,
      valeurs: v.cadences.map((c) => boutonDeGeste(c.cadence, t(`ecran.cadence.${c.cadence}`), c.geste, null, c.cadence === v.cadence)),
    } satisfies Choix] : []),
    friseDuVoyage(v, navire),
  ];
}

/** Le nom du préparatif `p` : celui de ses vivres, sinon ses trois premiers objets, l'un ou l'autre. */
function nomDuPreparatif({ sorte, objets }: PreparatifEnVue): string {
  if (sorte === 'vivres') return t('ecran.preparatifs.vivres');
  const noms = objets.slice(0, OBJETS_NOMMES).map((o, i) => (i ? o.charAt(0).toLowerCase() + o.slice(1) : o));
  const dernier = noms.pop() ?? '';
  return noms.length ? t('ecran.preparatifs.ou', { liste: noms.join(', '), dernier }) : dernier;
}
const OBJETS_NOMMES = 3;

/** Ce que sert le préparatif `p` du départ `d` : les bouches et les jours de ses vivres, l'Activité qu'il ouvre, ce qu'il
 *  apporte au Test du départ, sinon l'usage de sa sorte. */
function usageDuPreparatif({ sorte, activite, aide, requis }: PreparatifEnVue, { bouches, jours }: DepartEnVue): string {
  if (sorte === 'vivres') return t(bouches > 1 ? 'ecran.preparatifs.rations' : 'ecran.preparatifs.rationsPourUn', { rations: requis, bouches: compteEnLettres(bouches, 'f'), jours: compteEnLettres(jours) });
  if (activite) return t('ecran.preparatifs.activite', { activite: deElide(activite.nom.charAt(0).toLowerCase() + activite.nom.slice(1)) });
  if (sorte === 'carte' || sorte === 'orientation' || sorte === 'activite') {
    if (aide && 'mod' in aide) return t('ecran.preparatifs.mod', { mod: avecSigne(aide.mod) });
    if (aide && 'dr' in aide) return t('ecran.preparatifs.dr', { dr: avecSigne(aide.dr) });
    return t('ecran.preparatifs.orientation');
  }
  return t(`ecran.preparatifs.${sorte}`);
}

/** Le recrutement au poste `r.poste` d'un départ : ceux qui s'engagent ici, en entités (`candidat/<id>`), leur
 *  métier et leur Compétence, leurs gages et leur engagement, fermé de sa raison ; l'affiche (`affiche`), son titre, son
 *  annonce, ses gages et sa pose ; puis le retour au matériel. EDO 01 l.204-218 ; MyEdO/game#5602 */
function recrutement(r: RecrutementEnVue, cat: Catalogue): Element[] {
  const { affiche } = r;
  return [
    ligne('recrutement/poste', t('ecran.preparatifs.pourLePoste', { poste: r.poste.charAt(0).toLowerCase() + r.poste.slice(1) })),
    ...r.candidats.map((c) => entite(`candidat/${c.id}`, c.nom, [
      ligne('metier', t('ecran.preparatifs.competence', { metier: c.metier, competence: c.competence, valeur: c.valeur })),
      ...(c.trait ? [ligne('trait', c.trait)] : []),
      puce('gages', t('verbe.preparatifs.paie'), t('ecran.preparatifs.gagesDeLaSemaine', { montant: argentEnMots(c.gages) })),
      boutonDeGeste('engager', t('ecran.preparatifs.engager'), c.geste, humanizeRefus(c.refus, cat)),
    ])),
    ...(r.candidats.length ? [] : [ligne('recrutement/personne', t('ecran.preparatifs.nulAuLieu'))]),
    ...(affiche ? [entite('affiche', titreDeLAffiche(affiche), [
      ligne('annonce', annonceDeLAffiche(affiche)),
      ...(affiche.autresGages ? [boutonDeGeste('gages', t('ecran.preparatifs.gages', { montant: argentEnMots(affiche.parJour) }), affiche.autresGages, null)] : []),
      boutonDeGeste('afficher', t(affiche.posee ? 'ecran.preparatifs.retirer' : 'ecran.preparatifs.afficher'), affiche.geste, null),
    ])] : []),
    boutonDeGeste('retour', t('ecran.preparatifs.retour'), r.retour, null),
  ];
}

/** Le départ que le groupe prépare (`Projection.depart`) : la date (`depart/date`), où il mène, son profil, sa saison et ses jours ; chaque
 *  préparatif en entité (`necessaire/<id>`, `utile/<id>`), au ton de ce qu'il en porte, son usage, son compte et son achat,
 *  fermé de sa raison ; chaque poste de la route, qui le tient et le recrutement de qui le tiendrait (`poste/<id>`, `recrutement`) ; les vivres trop courts ; l'argent gardé
 *  pour la route et au cas où, que deux boutons règlent ; puis l'achat du tout. MyEdO/game#5602 */
function depart(p: Projection, cat: Catalogue): Element[] {
  const d = p.depart;
  if (!d) return [];
  const { argent, epargner } = d;
  const montant = (garde: 'passages' | 'peages' | 'auberges' | 'epargne') => puce(garde, t(`ecran.preparatifs.${garde}`), argentEnMots(argent[garde]));
  const du = (frais: 'passages' | 'peages' | 'auberges') => (toBrass(argent[frais]) > 0 ? [montant(frais)] : []);
  return [
    ligne('depart/date', jourImperial(p.temps.date)),
    ligne('depart/vers', t('ecran.preparatifs.vers', { lieu: d.vers })),
    ligne('depart/sous', [d.profil, d.saison.charAt(0).toLowerCase() + d.saison.slice(1), t(d.allerRetour ? 'ecran.preparatifs.allerRetour' : 'ecran.preparatifs.aller', { jours: d.jours })].join(t('ecran.separateur'))),
    ...d.preparatifs.map((x): Entite => ({
      ...entite(`${x.necessaire ? 'necessaire' : 'utile'}/${x.id}`, nomDuPreparatif(x), [
        ligne('usage', usageDuPreparatif(x, d)),
        puce('compte', t('ecran.preparatifs.porte'), t('ecran.preparatifs.compte', { present: x.present, requis: x.requis })),
        ...(x.achat ? [boutonDeGeste('acheter', t(x.achat.unites > 1 ? 'ecran.preparatifs.acheterPlusieurs' : 'ecran.preparatifs.acheter', { n: x.achat.unites, prix: argentEnMots(x.achat.prix) }), x.achat.geste, null)]
          : [ligne('etat', humanizeRefus(x.refus, cat) ?? t('ecran.preparatifs.pret'), x.refus ? 'neutre' : 'reussite')]),
      ], x.present >= x.requis ? 'reussite' : x.necessaire ? 'alerte' : 'neutre'),
      icone: x.icone,
    })),
    ...(d.cargaison ? [entite('cargaison', t('ecran.preparatifs.cargaison'), [
      ...(d.cargaison.vers.length ? [ligne('usage', t('ecran.preparatifs.aLivrer', { lieux: d.cargaison.vers.join(', ') }))] : []),
      puce('charge', t('ecran.marche.charge'), t('ecran.marche.enc', { enc: d.cargaison.enc })),
      puce('valeur', t('ecran.preparatifs.valeur'), argentEnMots(d.cargaison.valeur)),
    ])] : []),
    ...d.postes.map((x) => entite(`poste/${x.activite?.id ?? 'route'}`, x.activite?.nom ?? t('ecran.preparatifs.trouverLaRoute'), [
      ...(x.requis === undefined ? [] : [puce('compte', t('ecran.preparatifs.presents'), t('ecran.preparatifs.compte', { present: x.qui.length, requis: x.requis }))]),
      x.qui.length ? ligne('qui', x.fauteDeVivres ? t('ecran.preparatifs.fauteDeVivres', { qui: x.qui.join(', ') }) : x.qui.join(', ')) : ligne('qui', t(x.requis === undefined ? 'ecran.preparatifs.personne' : 'ecran.preparatifs.aucun'), 'alerte'),
      ...(x.recruter ? [boutonDeGeste('recruter', t('ecran.preparatifs.recruter'), x.recruter, null)] : []),
    ], x.qui.length >= (x.requis ?? 1) ? 'neutre' : 'alerte')),
    ...(d.recrutement ? recrutement(d.recrutement, cat) : []),
    ...(d.vivres ? [ligne('depart/vivres', t(d.vivres.jours > 1 ? 'ecran.preparatifs.vivresPour' : d.vivres.jours === 1 ? 'ecran.preparatifs.vivresPourUn' : 'ecran.preparatifs.sansVivres', d.vivres), 'alerte')] : []),
    entite('argent', t('ecran.preparatifs.argent'), [
      puce('bourse', t('ecran.bourse'), argentEnMots(argent.bourse)),
      ...du('passages'), ...du('peages'), ...du('auberges'), montant('epargne'),
      ...(epargner.moins ? [boutonDeGeste('moins', t('ecran.preparatifs.garderMoins'), epargner.moins, null)] : []),
      ...(epargner.plus ? [boutonDeGeste('plus', t('ecran.preparatifs.garderPlus'), epargner.plus, null)] : []),
    ]),
    ...(d.tout ? [boutonDeGeste('tout', t('ecran.preparatifs.toutAcheter', { prix: argentEnMots(d.tout.prix) }), d.tout.geste, null)] : []),
  ];
}

/** Ce qu'un lot en vue a d'illicite ici : sa nature, les marchandises licites qui le cachent chez son porteur, ses papiers ; rien
 *  d'un lot licite. Salzenmund 69 l.46 ; Salzenmund 71 l.49 */
export const pucesDeContrebande = (l: Pick<MarcheEnVue['cargaison'][number]['lots'][number], 'nature' | 'couverture' | 'enRegle'>): Puce[] => [
  ...(l.nature === null ? [] : [puce('nature', t('ecran.marche.nature'), l.nature)]),
  ...(l.couverture ? [puce('couverture', t('ecran.marche.couverture'), t('ecran.marche.encDeCouverture', { licite: l.couverture.licite, illicite: l.couverture.illicite }), t(l.couverture.cachee ? 'ecran.marche.cachee' : 'ecran.marche.aDecouvert'))] : []),
  ...(l.enRegle ? [puce('papiers', t('ecran.marche.papiers'), t('ecran.marche.enRegle'))] : []),
];

/** Le marché de cargaison ouvert (`Projection.marche`) : la bourse, la recherche de contrebande, chaque offre en entité, son
 *  Enc disponible, sa nature illicite, son prix
 *  par Enc, la qualité de son vin ou son évaluation, puis le bouton qui en compose l'achat, pressé quand il se compose,
 *  et son estimation (le porteur, l'Enc et la conclusion de l'achat en composition sont des réglages de la fenêtre) ;
 *  chaque lot des porteurs du groupe en entité, son porteur et son Enc, son prix de base, sa vente, son bradage, puis
 *  son transfert vers un porteur co-localisé. */
function marche(p: Projection, cat: Catalogue): Element[] {
  const m = p.marche;
  if (!m) return [];
  const enc = (n: number) => t('ecran.marche.enc', { enc: n });
  const marchandage = m.marchandage
    ? t('ecran.marche.testeur', { nom: m.marchandage.nom, valeur: m.marchandage.valeur })
    : t('ecran.marche.sansMarchandeur');
  const parEnc = (prix: Money) => puce('prix', t('ecran.marche.prix'), t('ecran.marche.parEnc', { prix: formatMoney(prix) }));
  return [
    puce('marche/lieu', t('ecran.marche.lieu'), m.lieu),
    puceDeBourse(m.bourse),
    puce('marche/stock', t('ecran.marche.stock'), enc(m.offres.reduce((n, o) => n + o.dispo, 0))),
    puce('marche/charge', t('ecran.marche.charge'), enc(m.cargaison.flatMap((c) => c.lots).reduce((n, l) => n + l.enc, 0))),
    puce('marche/marchandage', t('ecran.marche.marchandage'), marchandage),
    ...(m.milieu ? [boutonDuNoyau('marche/milieu', { ...m.milieu, libelle: t('ecran.marche.milieu') }, cat)] : []),
    ...(m.production.length ? [puce('marche/production', t('ecran.marche.production'), m.production.join(', '))] : []),
    ...(m.demande.length ? [puce('marche/demande', t('ecran.marche.demande'), m.demande.join(', '))] : []),
    ...m.porteurs.map((c) => puce('marche/porteur/' + c.id, t('ecran.marche.porteur'), t('valeur.porteur', { nom: c.nom, libre: c.libre, capacite: c.capacite }))),
    ...(!m.offres.length ? [ligne('marche/vide', t('ecran.marche.vide'), 'neutre',
      m.chanceDeMarchand === null ? null : t('ecran.marche.chance', { chance: m.chanceDeMarchand }))] : []),
    ...m.offres.map((o): Entite => ({
      type: 'entite', id: `offre/${o.id}`, ton: 'neutre', nom: o.nom,
      elements: [
        puce('dispo', t('ecran.marche.dispo'), enc(o.dispo)),
        ...(o.nature === null ? [] : [puce('nature', t('ecran.marche.nature'), o.nature)]),
        parEnc(o.prixParEnc),
        ...(o.qualite ? [{ ...puce('qualite', t('ecran.marche.qualite'), o.qualite.fiable ? o.qualite.nom : t('ecran.marche.incertaine', { qualite: o.qualite.nom })), ton: o.qualite.fiable ? 'neutre' : 'alerte' } satisfies Puce] : []),
        ...(o.evaluer ? [boutonDuNoyau('evaluer', { ...o.evaluer, libelle: t('ecran.marche.evaluer') }, cat)] : []),
        puce('estimation', t('ecran.marche.estimation', { enc: o.acheter.enc }), formatMoney(o.acheter.estimation)),
        ...(o.acheter.surcharge ? [ligne('surcharge', t('ecran.marche.surcharge'), 'alerte')] : []),
        ...(o.acheter.compose && o.acheter.refus ? [ligne('refus', humanizeRefus(o.acheter.refus, cat), 'alerte')] : []),
        boutonDeGeste('acheter', t('ecran.marche.acheter'), o.acheter.geste, null, o.acheter.compose),
      ],
    })),
    ...m.cargaison.flatMap((c) => c.lots.map((l): Entite => ({
      type: 'entite', id: `lot/${l.uid}`, ton: 'neutre', nom: l.nom,
      elements: [
        puce('porteur', c.nom, enc(l.enc)),
        puce('quantite', t('ecran.marche.quantite'), enc(l.enc)),
        ...pucesDeContrebande(l),
        parEnc(l.prixParEnc),
        ...(l.devis && !l.vendre.refus ? [
          puce('estimation', t('ecran.marche.vente'), formatMoney(l.devis.estimation)),
          puce('acheteur', t('ecran.marche.acheteur'), l.devis.cible === null ? t('ecran.marche.acheteurConnu') : t(l.devis.ragot ? 'ecran.marche.ragot' : 'ecran.marche.cible', { cible: l.devis.cible })),
          puce('marchandage', t('ecran.marche.marchandage'), marchandage),
        ] : []),
        puce('braderie', t('ecran.marche.braderie'), l.devis?.braderie && !l.brader.refus ? formatMoney(l.devis.braderie) : humanizeRefus(l.brader.refus, cat)),
        boutonDuNoyau('vendre', { ...l.vendre, libelle: t('ecran.marche.vendre') }, cat),
        boutonDuNoyau('brader', { ...l.brader, libelle: t('ecran.marche.brader') }, cat),
        formulaireDuNoyau('deplacer', t('ecran.marche.deplacer'), { geste: { verbe: l.deplacer.geste.verbe, args: [l.uid] }, refus: l.deplacer.refus }, l.deplacer.refus ? [] : [
          saisieDeValeurs('vers', t('ecran.marche.vers'), l.deplacer.vers.map((p, i) => ({ libelle: t('valeur.porteur', { nom: p.nom, libre: p.libre, capacite: p.capacite }), valeur: p.id, refus: null, presse: i === 0 }))),
          { type: 'saisieNombre', id: 'encombrement', ton: 'neutre', nom: 'encombrement', optionnel: false, libelle: t('ecran.marche.aDeplacer'), valeur: l.deplacer.enc, min: 1, max: l.deplacer.max, pas: 1 },
        ], cat),
      ],
    }))),
  ];
}

/** L'élément `e` refait par `f`, ses enfants d'abord (les éléments d'une entité, les valeurs d'un choix, les éléments
 *  des points d'un plan, ceux de sa `page`), à toute profondeur. */
export function refaire(e: Element, f: (x: Element) => Element): Element {
  const parEnfant = (x: Element) => refaire(x, f);
  const page = 'page' in e && e.page ? { page: { ...e.page, elements: e.page.elements.map(parEnfant) } } : {};
  if (e.type === 'entite') return f({ ...e, elements: e.elements.map(parEnfant), ...page });
  if (e.type === 'bouton' && e.classes) return f({ ...e, classes: e.classes.map(parEnfant).filter((x): x is Bouton => x.type === 'bouton'), ...page });
  if (e.type === 'choix' || e.type === 'liste') return f({ ...e, valeurs: e.valeurs.map(parEnfant).filter((x): x is Bouton => x.type === 'bouton'), ...page });
  if (e.type === 'plan') return f({ ...e, points: e.points.map((p) => ({ ...p, elements: p.elements.map(parEnfant) })) });
  return f({ ...e, ...page });
}

/** Les clés des choix de fenêtre (`fenetreChoisir`) que jouent les boutons de `elements`, à toute profondeur
 *  (`refaire`) : un choix que le corps porte ne se redessine ni en réglage ni en geste. */
function choixPortes(elements: readonly Element[]): Set<string> {
  const cles = new Set<string>();
  elements.forEach((e) => refaire(e, (x) => {
    if (x.type === 'bouton' && 'type' in x.jeu && x.jeu.type === VERBE_DE_CHOIX) cles.add(cleDuGeste({ verbe: VERBE_DE_CHOIX, fenetre: x.jeu.args[0] as FenetreAChoix, axe: x.jeu.args[1] as AxeDuChoix }));
    return x;
  }));
  return cles;
}

/** Le refus du siège local pour le jeu `jeu` (`refusDuSiege`) : celui de son verbe, le premier d'une suite ; `null`
 *  pour un jeu de l'hôte. */
function refusDuSiegeAuJeu(etat: Jeu, jeu: JeuDeLHote): string | null {
  if ('type' in jeu) return humanizeRefus(refusDuSiege(etat, jeu));
  return 'suite' in jeu ? jeu.suite.reduce<string | null>((r, a) => r ?? humanizeRefus(refusDuSiege(etat, a)), null) : null;
}

/** L'élément `e` refusé d'abord au siège local qui ne joue pas son geste (`refusDuSiege`, #5298), comme son clic : un
 *  bouton, par son jeu ; un formulaire, par son verbe et ses saisies fixes à leur position ; un choix dont le siège
 *  refuse toutes les valeurs, par ce refus. */
function auSiege(etat: Jeu, e: Element): Element {
  switch (e.type) {
    case 'bouton': return { ...e, refus: refusDuSiegeAuJeu(etat, e.jeu) ?? e.refus };
    case 'formulaire': return { ...e, refus: humanizeRefus(refusDuSiege(etat, { type: e.verbe, args: e.champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined)) })) ?? e.refus };
    case 'choix':
    case 'liste': {
      const refus = e.valeurs.map((v) => refusDuSiegeAuJeu(etat, v.jeu));
      const commun = refus.length && refus.every((r) => r !== null) ? refus[0] : null;
      return { ...e, refus: commun ?? e.refus };
    }
    default: return e;
  }
}

/** Le patient du soin en attente (`fenetreDuSoin`), et le Round de son traitement s'il en dure plusieurs ; le soigneur est celui qui tient la fenêtre et jette. */
function patientDuSoin(etat: Jeu): Element[] {
  const f = fenetreDuSoin(etat);
  return f ? [
    ligne('soin', t('ecran.soin.patient', { patient: garanti(nomEnVue(etat, f.patientId), f.patientId, 'patient du soin') })),
    ...(f.traitement ? [ligne('traitement', t('ecran.soin.traitement', f.traitement))] : []),
  ] : [];
}

/** Le dessin de chaque acte de soin du corps ; l'acte d'un État porte celui de son État (`dessinDeLActe`). */
const DESSIN_DE_L_ACTE = {
  blessures: 'journal/soin', traumatisme: 'medical/dechirure', chirurgie: 'medical/scalpel', reeducation: 'medical/bequille',
  infection: 'medical/infection', maladie: 'medical/infection', incision: 'medical/scalpel', aideMedicale: 'medical/soins-payants', bandage: 'medical/soins-payants', remede: 'objet/consommable',
} as const satisfies Partial<Record<HealMode, string>>;
const dessinDeLActe = (acte: HealMode, cat: Catalogue): string => DESSIN_DE_L_ACTE[acte as keyof typeof DESSIN_DE_L_ACTE] ?? entreeDe('etats', acte, cat)?.icon ?? DESSIN_DE_L_ACTE.blessures;

/** L'infirmerie ouverte (`infirmerieEnVue`) : le patient, le praticien, le compte de l'acte choisi, et le choix de l'acte des
 *  réglages `reglages`, chacun à son dessin, ce qu'il exige et son prix. */
function infirmerie(etat: Jeu & { readonly catalogue?: Catalogue }, reglages: ZonesDeLEcran['fenetre.reglages']): Partial<ZonesDeLEcran> {
  const v = infirmerieEnVue(etat);
  if (!v) return {};
  const soin = fenetreDuSoin(etat), reglageDeLActe = soin && cleDuGeste(soin.mode.geste);
  const { patient } = v, prix = etat.pendingHeal ? v.actes.get(etat.pendingHeal.mode)?.prix : null;
  const nommer = (b: Bouton): Bouton => {
    const [, , valeur] = 'args' in b.jeu ? b.jeu.args : [];
    const [acte, a] = [...v.actes].find(([id]) => id === valeur) ?? [];
    return acte && a ? { ...b, dessin: dessinDeLActe(acte, catalogueDu(etat)), ...(a.exige ? { exige: a.exige } : {}), ...(a.prix ? { prix: formatMoney(a.prix) } : {}) } : b;
  };
  return {
    'soins.patient': [{
      type: 'entite', id: patient.id, ton: 'neutre', nom: garanti(nomEnVue(etat, patient.id), patient.id, 'patient de l’infirmerie'),
      elements: [
        jauge('blessures', t('ecran.jauge.blessures'), [patient.wounds.current, patient.wounds.max]),
        ...v.plaies.map(({ plaie, acte }) => ligne(`plaie/${plaie.uid}`, t(`ecran.soin.plaie.${acte}`, { plaie: plaie.label, localisation: locationLabel(plaie.location, patient.bodyShape) }), 'neutre', t(`ecran.soin.attente.${acte}`, { plaie: plaie.label }))),
      ],
    }],
    'soins.praticien': v.praticien ? [{
      type: 'entite', id: 'praticien', ton: 'neutre', nom: v.praticien.nom,
      elements: [ligne('soins', t('ecran.soin.chez', { praticien: v.praticien.nom })), ...(v.praticien.valeur === null ? [] : [ligne('sous', t('ecran.soin.praticien', { test: v.praticien.test, valeur: v.praticien.valeur }))])],
    }] : [],
    'soins.compte': prix ? [puce('aPayer', t('ecran.soin.aPayer'), formatMoney(prix)), puceDeBourse(v.bourse, t('ecran.soin.bourseDuGroupe'))] : [],
    'fenetre.reglages': reglages.map((g) => ((g.type === 'choix' || g.type === 'liste') && g.id === reglageDeLActe ? { ...g, valeurs: g.valeurs.map(nommer) } : g)),
  };
}

/** Le texte du document remis (`documentEnVue`) ; son titre est celui de la fenêtre. */
function texteDuDocument(etat: Jeu): Element[] {
  const doc = documentEnVue(etat);
  return doc ? [ligne('lecture', redigerLeDocument(doc).texte)] : [];
}

/** La victoire en attente, telle que son récit la dit (`recitDeLaFenetre`) : la suite de son titre, une ligne par
 *  morceau, ses pertes, puis ses vaincus ; le butin, le dépeçage et la sortie restent les gestes de la fenêtre. */
function victoire(etat: Jeu): Element[] {
  const r = etat.pendingVictory ? recitDeLaFenetre(etat) : null;
  return r ? [...r['recit.titre'].flatMap((e) => e.elements), ...r['recit.pertes'], ...r['recit.vaincus'].filter((e) => e.type === 'ligne')] : [];
}

/** Le Sauvetage par le Destin en attente : ce qui emporte le héros, ce qu'il subit sans sacrifice au détail (sa mort, ou
 *  le coup ou le sort avant les Dégâts), et ses Points de Destin. */
function destinEnJeu(etat: Jeu, cle: string): Element[] {
  const p = etat.pendingFateSave;
  const heros = p && porteurParId(etat, p.heroId);
  if (!heros) return [];
  const [enjeu, refus] = p.source === 'avantLesDegats'
    ? [t(`ecran.destin.avantLesDegats.${p.touche.mode}`), t(`ecran.destin.refus.avantLesDegats.${p.touche.mode}`)]
    : [t(`ecran.destin.cause.${p.cause.genre}`), t('ecran.destin.refus')];
  return [ligne(`${cle}/enjeu`, enjeu, 'alerte', refus), puce(`${cle}/points`, t('ecran.destin'), String(heros.fate ?? 0))];
}

/** Le libellé d'un besoin de privation sur sa puce. */
const LIBELLE_DE_PRIVATION = {
  faim: 'prov.faim', soif: 'prov.soif', froid: 'exp.labelFroid', chaleur: 'exp.labelChaleur', air: 'suff.libelle',
} as const satisfies Record<Extract<FaitVisible, { genre: 'privation' }>['besoin'], MsgKey>;

/** La puce d'une désignation : l'option retenue pour l'emplacement de carrière, le composant et son Sort, la personne
 *  désignée. LDB 09 l.34-44 ; LDB 46 l.113 ; VDM 10 l.327 */
function puceDeDesignation(d: Extract<FaitVisible, { genre: 'designation' }>['designe'], cle: string, ton: Ton): Puce {
  switch (d.quoi) {
    case 'creneau': return puce(cle, 'competence' in d ? refLabel('skills', d.competence) : refLabel('talents', d.talent), t('ecran.designation.creneau'), null, ton);
    case 'composant': return puce(cle, d.objet.nom, t('ecran.designation.composant', { spell: refLabel('spells', d.sort) }), null, ton);
    case 'domaine': return puce(cle, d.objet.nom, t('ecran.designation.domaine', { domaine: refLabel('domains', d.domaine) }), null, ton);
    case 'personne': return puce(cle, t('ecran.designation.personne'), d.personne.nom, null, ton);
    case 'nom': return puce(cle, t('ecran.designation.nom'), d.nom, null, ton);
  }
}

/** La puce d'une progression acquise : ce qu'elle acquiert et son gain, le Niveau d'une carrière, le palier d'une
 *  prothèse. LDB 07 l.91-148 ; LDB 46 l.14-20 ; CRB 038 l.280 ; LDB 73 l.19, l.23 */
function puceDAcquis(a: Extract<FaitVisible, { genre: 'acquis' }>['acquis'], cle: string, ton: Ton): Puce {
  const gain = avecSigne(1);
  switch (a.quoi) {
    case 'caracteristique': return puce(cle, CHAR_LABELS[a.caracteristique.id], gain, null, ton);
    case 'competence': return puce(cle, refLabel('skills', a.competence), gain, null, ton);
    case 'talent': return puce(cle, refLabel('talents', a.talent), gain, null, ton);
    case 'talentQuitte': return puce(cle, refLabel('talents', a.talent), avecSigne(-1), null, ton);
    case 'sort': return puce(cle, refLabel('spells', a.sort), gain, null, ton);
    case 'main': return puce(cle, t('ecran.acquis.main'), gain, null, ton);
    case 'maitrise': return puce(cle, a.objet.nom, t('ecran.acquis.maitrise'), null, ton);
    case 'carriere': return puce(cle, a.carriere.nom, t('ecran.acquis.niveau', { n: a.niveau }), null, ton);
    case 'passage': return puce(cle, a.carriere.nom, t('ecran.acquis.passage', { n: a.niveau }), null, ton);
    case 'palier': return puce(cle, a.objet.nom, a.palier, null, ton);
  }
}

/** La valeur d'une étape de convalescence sur sa puce. LDB 18 l.204, l.222, l.231 */
const texteDeLEtape = (e: EtapeDeConvalescence): string =>
  (e.etape === 'raccourcie' ? t('ecran.convalescence.raccourcie', { jours: e.jours, reste: e.reste })
    : e.etape === 'diagnostiquee' ? t('ecran.convalescence.diagnostiquee', { reste: e.reste })
    : t(`ecran.convalescence.${e.etape}`));

/** La puce d'un fait que révèle l'étape courante, sous l'espace `cle`, au ton de son fait (`tonDuFait`). */
export type FaitVisible<F = FaitApplique> = F extends FaitApplique ? Omit<F, 'camp'> : never;
export function puceDuFait(etat: Jeu, cle: string, f: FaitVisible, i: number, ton: Ton): Puce {
  switch (f.genre) {
    case 'localisation': return puce(`${cle}/localisation`, t('ecran.critique.localisation'), locationLabel(f.valeur, porteurParId(etat, f.cible)?.bodyShape), null, ton);
    case 'blessures': return puce(`${cle}/blessures/${i}`, t('ecran.jauge.blessures'), avecSigne(f.valeur), null, ton);
    case 'avantage': return puce(`${cle}/avantage/${i}`, libelleDeLUnite('nom', undefined, f.unite), avecSigne(f.valeur), null, ton);
    case 'etat': return puce(`${cle}/etat/${f.id}/${i}`, conditionLabel(f.id), avecSigne(f.valeur), null, ton);
    case 'psychologie': return 'trauma' in f
      ? puce(`${cle}/psychologie/${f.trauma}/${i}`, t('rf.nightmaresLabel'), avecSigne(f.valeur), null, ton)
      : puce(`${cle}/psychologie/${f.id}/${i}`, refLabel('psychologies', { id: f.id }), avecSigne(f.valeur), null, ton);
    case 'privation': return puce(`${cle}/privation/${f.besoin}/${i}`, t(LIBELLE_DE_PRIVATION[f.besoin]),
      'souffle' in f ? t('ecran.privation.souffle', { s: f.souffle })
        : 'heuresAvantMort' in f ? t('ecran.privation.heuresAvantMort', { n: f.heuresAvantMort })
        : 'roundsAvantMort' in f ? t('ecran.privation.roundsAvantMort', { n: f.roundsAvantMort, s: pluriel(f.roundsAvantMort) })
        : avecSigne(f.valeur), null, ton);
    case 'sequelle': {
      const localisation = locationLabel(f.localisation, f.forme);
      const libelle = listeEt(f.fiches.map(libelleDuTraumatisme));
      if ('convalescence' in f) return puce(`${cle}/sequelle/${i}`, t('tra.locSuffix', { label: libelle, loc: localisation }), texteDeLEtape(f.convalescence), null, ton);
      const detail = f.valeur > 0 ? f.fiches.flatMap((x) => ('fiche' in x ? traumaFicheById(x.fiche).desc ?? [] : [])).join('\n\n') : '';
      return puce(`${cle}/sequelle/${i}`, libelle, localisation, detail || null, ton);
    }
    case 'maladie': return puce(`${cle}/maladie/${f.id}/${i}`, refLabel('maladies', { id: f.id }),
      f.issue === 'perteLocalisee' && f.perdue ? t('ecran.maladie.perteLocalisee.perdue')
        : f.issue === 'incisee' ? t('ecran.maladie.incisee', { symptome: refLabel('symptoms', { id: f.symptome }) })
        : t(`ecran.maladie.${f.issue}`), null, ton);
    case 'mutation': return puce(`${cle}/mutation/${f.id}/${i}`, refLabel('mutations', { id: f.id }),
      f.duree && !('parRound' in f.duree) ? texteDeDuree(f.duree) : t('ecran.mutation.acquise'), null, ton);
    case 'monture': return puce(`${cle}/monture/${i}`, t('ecran.monture'), avecSigne(f.valeur), f.monture.nom, ton);
    case 'chute': return puce(`${cle}/chute/${i}`, t('ecran.chute', { m: f.valeur }), null, null, ton);
    case 'martyr': return puce(`${cle}/martyr/${i}`, t('ecran.martyr'), f.pretre, null, ton);
    case 'dureeDeMaladie': return puce(`${cle}/dureeDeMaladie/${f.id}/${i}`, refLabel('maladies', { id: f.id }), t('ecran.maladie.jours', { n: avecSigne(f.valeur) }), null, ton);
    case 'aideMedicale': return puce(`${cle}/aideMedicale/${i}`, t('ecran.aideMedicale'), null, null, ton);
    case 'ivresse': return puce(`${cle}/ivresse/${i}`, t('ecran.ivresse'), f.valeur === -1 ? t('ecran.ivresse.dissipee', { duree: texteDeDuree(f.duree) }) : f.valeur === 0 ? t('ecran.ivresse.ivre') : avecSigne(Math.min(0, ...Object.values(f.malus))), null, ton);
    case 'corruption': return puce(`${cle}/corruption/${i}`, t('ecran.corruption'), avecSigne(f.valeur), null, ton);
    case 'argent': return puce(`${cle}/argent/${i}`, t('ecran.argent'), avecSigne(f.valeur, (v) => formatMoney(fromBrass(v))), null, ton);
    case 'standing': return puce(`${cle}/standing/${i}`, t('ecran.standing'), libelleDuStatut(f.statut), null, ton);
    case 'niveauDeCarriere': return puce(`${cle}/niveauDeCarriere/${f.raison}/${i}`, t('ecran.niveauDeCarriere'), t(`ecran.niveauDeCarriere.${f.raison}`, { niveau: f.niveau }), null, ton);
    case 'trainDeVie': return puce(`${cle}/trainDeVie/${i}`, t('ecran.trainDeVie'), `−${formatMoney(fromBrass(-f.valeur))}`, null, ton);
    case 'gages': return puce(`${cle}/gages/${i}`, t('ecran.gages'), f.depart ? t('ecran.gages.depart') : formatMoney(fromBrass(f.valeur)), null, ton);
    case 'logement': return puce(`${cle}/logement/${i}`, t('ecran.logement'), f.depart ? t('ecran.logement.depart') : `−${formatMoney(fromBrass(-f.valeur))}`, null, ton);
    case 'mort': return puce(`${cle}/mort/${i}`, t('ecran.mort'), null, null, ton);
    case 'mortSuspendue': return puce(`${cle}/mortSuspendue/${i}`, t('ecran.mortSuspendue'), null, null, ton);
    case 'presence': return puce(`${cle}/presence/${f.raison}/${i}`, t(`ecran.presence.${f.raison}`), null, null, ton);
    case 'reserve': return puce(`${cle}/reserve/${f.champ}/${i}`, t(RESERVES[f.champ].libelle), avecSigne(f.valeur), null, ton);
    case 'peche': return puce(`${cle}/peche/${i}`, t('ecran.fiche.pointsDePeche'), avecSigne(f.valeur), null, ton);
    case 'px': return puce(`${cle}/px/${i}`, t('ecran.experience'), avecSigne(f.valeur), null, ton);
    case 'activites': return puce(`${cle}/activites/${i}`, t('ecran.activites'), avecSigne(f.valeur), null, ton);
    case 'ouvrage': return puce(`${cle}/ouvrage/${f.etape}/${i}`, 'ouvrage' in f ? nomDeLObjetOuvre(f.ouvrage) : refLabel('activities', f.activite),
      f.etape === 'abandonne' ? t('ecran.ouvrage.abandonne') : f.etape === 'engage' || f.etape === 'commence' ? t('ecran.ouvrage.engage', { dr: f.dr }) : f.valeur === 1 ? avecSigne(f.bonus) : t('ecran.jet.echec'), null, ton);
    case 'depot': return puce(`${cle}/depot/${f.depot}/${i}`, t(`interlude.genre.${f.depot}`),
      f.valeur === 0 ? t('ecran.depot.solde') : avecSigne(f.valeur * f.montant, (v) => formatMoney(fromBrass(v))), null, ton);
    case 'effet': {
      if ('effetActif' in f) return puce(`${cle}/effet/actif/${i}`, libelleDeLaSource(f.effetActif), f.valeur === 0 ? texteDeDuree(f.duree) : avecSigne(f.valeur), null, ton);
      const rangee = opRow(f.op);
      if (f.valeur === -1) return puce(`${cle}/effet/${f.op.op}/${i}`, rangee.t === 'ref' ? rangee.show : humanizeLevee(f.op), avecSigne(f.valeur), null, ton);
      const arme = f.arme?.nom ?? null;
      return rangee.t === 'ref' ? puce(`${cle}/effet/${f.op.op}/${i}`, rangee.show, f.envers?.nom ?? rangee.badge ?? null, arme, ton) : puce(`${cle}/effet/${f.op.op}/${i}`, rangee.text, null, arme, ton);
    }
    case 'prix': return puce(`${cle}/prix/${i}`, t(`ecran.prix.${f.sens}`), t('ecran.prix.pourcent', { variation: avecSigne(f.valeur) }), null, ton);
    case 'possession': return puce(`${cle}/possession/${i}`, libelleDeLObjetPossede(f.objet), avecSigne(f.valeur), null, ton);
    case 'jauge': {
      const { id, nom } = typeof f.jauge === 'string' ? { id: f.jauge, nom: t(`ecran.jauge.${f.jauge}`) } : f.jauge;
      return puce(`${cle}/jauge/${id}/${i}`, nom, avecSigne(f.valeur), f.facteur?.nom ?? null, ton);
    }
    case 'equipage': return puce(`${cle}/equipage/${i}`, t('ecran.bien.equipage'), avecSigne(f.valeur), f.role?.nom ?? null, ton);
    case 'chargement': return puce(`${cle}/chargement/${f.contenu}/${i}`, f.objet ? f.objet.nom : t('ecran.bien.eau'), avecSigne(f.valeur), f.porteur?.nom ?? null, ton);
    case 'amelioration': return puce(`${cle}/amelioration/${f.amelioration.id}/${i}`, f.amelioration.nom, avecSigne(f.valeur), null, ton);
    case 'designation': return puceDeDesignation(f.designe, `${cle}/designation/${f.designe.quoi}/${i}`, ton);
    case 'acquis': return puceDAcquis(f.acquis, `${cle}/acquis/${f.acquis.quoi}/${i}`, ton);
    case 'objet': return puce(`${cle}/objet/${i}`, 'armure' in f.objet ? t('ecran.objet.armure', { lieu: locationLabel(f.objet.armure, 'forme' in f ? f.forme : undefined) }) : f.objet.nom,
      t(f.issue === 'identifiee' && f.magie ? 'ecran.objet.identifiee.magie' : f.issue === 'ajustee' && f.reste !== undefined ? 'ecran.objet.ajustement' : `ecran.objet.${f.issue}`),
      f.issue === 'evaluee' && f.estimation ? texteDeLEstimation(f.estimation) : f.issue === 'meprise' && f.soupcons ? texteDesSoupcons(f.soupcons)
        : f.issue === 'dressageJuge' ? f.dressages.map((d) => refLabel('traits', d)).join(', ') || t('ecran.echoppe.dressage.aucun') : null, ton);
  }
}

/** Ce que les lignes `journal` donnent au groupe (`gainsSommes`) : chaque héros qui reçoit, ses biens et son argent en
 *  puces. MyEdO/game#7459 */
export function gainsDuGroupe(etat: Jeu, journal: readonly LigneDuJournal[]): Entite[] {
  const gains = gainsSommes(faitsDe(journal.map((l) => (l.de === 'journal' ? l.entree : l.evenement.entree))));
  return etat.party.flatMap((h): Entite[] => {
    const puces = gains.filter((f) => f.cible === h.id).map((f, i) => puceDuFait(etat, 'gains', f, i, tonDuFait(f)));
    return puces.length ? [{ type: 'entite', id: `gains/${h.id}`, nom: garanti(nomEnVue(etat, h.id), h.id, 'héros qui reçoit'), ton: 'neutre', elements: puces }] : [];
  });
}

/** Ce que l'étape courante de la cascade révèle (fin de round, entrée de scène, mutation, Coup Critique…) : chacun de
 *  ses faits en puce (`faitsDeLEtape` : appliqués, ou prévus par sa fenêtre), puis ses lignes, qu'aucun fait ne lit. Un
 *  Critique désigné dit la prose de sa rangée, lue au Codex, sa rédaction au détail (AGENTS.md règle 5). */
function revelationDeLEtape(etat: Jeu): Element[] {
  const pc = etat.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  const r = etape?.reveal;
  if (!etape || !r) return [];
  return [
    ...faitsDeLEtape(etat, etape).map((f, i) => puceDuFait(etat, r.kind, f, i, tonDuFait(f))),
    ...r.lines.flatMap((l, i) => {
      const rangee = rangeeDuCritique(l);
      if (rangee) return [ligne(`${r.kind}/effet/${i}`, garanti(codexLookupById(rangee.category, rangee.id)?.desc, rangee.id, 'prose de la rangée de Critique au Codex'), 'neutre', redigerSansRattache(l))];
      const texte = seLitAuSiege(l, etat) ? redigerSansRattache(l) : null;
      return texte === null ? [] : [ligne(`revelation/${i}`, texte, tonDeLEntree(l))];
    }),
  ];
}

/** La prose de la rangée qu'une entrée de Critique désigne, lue au Codex (AGENTS.md règle 5) ; le journal et le récit ne lèvent jamais. */
const proseDeLaRangee = (l: EntreeDuJournal): string | null => {
  const r = rangeeDuCritique(l);
  return r ? codexLookupById(r.category, r.id)?.desc ?? null : null;
};

/** La rangée de table qu'une entrée de Critique désigne ; aucune pour le marin qui encaisse à l'Équipage (MDG 13 l.584). */
export function rangeeDuCritique(l: EntreeDuJournal) {
  switch (l.sorte) {
    case 'critique': case 'critiqueDeStructure': return l.critique.rangee;
    case 'critiqueDeNavire': return 'rangee' in l.critique ? l.critique.rangee : null;
    default: return null;
  }
}

/** Ce que l'étape courante de la cascade dit sans le révéler (`outcome` posé par son monteur : un affichage, le contexte
 *  d'un choix), chaque ligne à son ton ; une révélation le dit déjà (`revelationDeLEtape`). */
function issueDeLEtape(etat: Jeu): Element[] {
  const pc = etat.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  if (!etape || etape.reveal) return [];
  return (etape.outcome ?? []).flatMap((l, i) => { const texte = texteAuSiege(l.entree, etat); return texte === null ? [] : [ligne(`issue/${i}`, texte, tonDeLEntree(l.entree))]; });
}

/** Le Mouvement de l'actif, `[restant, total]` : un jeton par case, en `reussite` tant qu'il reste, puis ce qui reste ; sur un
 *  plan sans cases, ce qui reste seul, en mètres. */
const mouvementEnJetons = ([restant, total]: readonly [number, number], echelle: Echelle): Entite => ({
  type: 'entite', id: 'mouvement', ton: 'neutre', nom: t('ecran.jauge.mouvement'),
  elements: estContinue(echelle) ? [ligne('reste', t('ecran.jauge', { courant: distanceEnMots(restant, echelle), max: distanceEnMots(total, echelle) }))] : [
    ...Array.from({ length: total }, (_, i) => puce(`jeton/${i}`, t('ecran.jauge', { courant: i + 1, max: total }), null, null, i < restant ? 'reussite' : 'neutre')),
    ligne('reste', t('ecran.jauge', { courant: restant, max: total })),
  ],
});

/** La réserve du véhicule qu'est `porteur`, ou qui le porte, parmi `combattants` : sur son maximum en vigueur (`sureteDe`), hors de sa plage sûre, en `alerte` ; en détail,
 *  le palier sous elle. EW 18 l.7-15 ; DPG 30 l.117 */
function reserveDeLActif(combattants: readonly Combatant[], porteur: Combatant, cat: Catalogue): Puce[] {
  const coque = shipOfCrew(combattants, porteur.id) ?? porteur;
  const reserve = jaugesTenues(coque, cat).find((j) => j.surete);
  const surete = reserve && sureteDe(coque, reserve, cat);
  if (!surete) return [];
  const { min, max } = surete;
  const { score } = etatDeLaJauge(coque.jauges, reserve);
  const bas = palierDeLaJauge(reserve, min - 1);
  return [puce('reserve', reserve.label, t('ecran.jauge', { courant: score, max }), bas ? t('ecran.reserve.auBas', { score: min - 1, palier: bas.label }) : null, score < min || score > max ? 'alerte' : 'neutre')];
}

/** Les coups coincés dans les pièces de la coque qu'est `porteur`, ou qui le porte, et les Rounds qu'ils y restent (`ShipPoste.minuterie`). DPG 30 l.165-167 */
const minuteriesDeLActif = (combattants: readonly Combatant[], porteur: Combatant): Puce[] =>
  ((shipOfCrew(combattants, porteur.id) ?? porteur).postes ?? []).flatMap(({ item, minuterie: m }) => (m
    ? [puce(`minuterie/${item.uid}`, item.label, t(m.explosion ? 'ecran.piece.vaEclater' : 'ecran.piece.coincee', { n: m.rounds, s: m.rounds > 1 ? 's' : '' }), null, 'alerte')] : []));

/** Les coups qui restent, par munition, à la pièce que sert `porteur`, ou à toutes celles de la coque qu'il est. */
function munitionsDeLActif(porteur: Combatant): Puce[] {
  const lots = (porteur.mannedPoste ? [porteur.mannedPoste] : porteur.postes ?? []).flatMap((p) => p.ammo ?? []);
  const id = (m: (typeof lots)[number]) => m.trappingId ?? m.uid;
  return [...new Set(lots.map(id))].map((x) => lots.filter((m) => id(m) === x)).map((memes) =>
    puce(`munitions/${id(memes[0])}`, memes[0].label, String(memes.reduce((n, m) => n + unitesDeLObjet(m), 0))));
}

/** Le véhicule où l'actif `c` est à bord : chacun de ses États, ce qui en reste et ce qui
 *  le lève, les places tenues de chaque bord, ses pièces hors service, puis celle qu'il sert, son prix, et pourquoi elle ne tire
 *  pas (`refusDeLaPiece`). EW 16 l.11-31 ; EW 18 l.7-15 ; EW 19 l.5-9 */
function vehiculeDeLActif(combatants: Combatant[], c: Combatant, cat: Catalogue): Element[] {
  const coque = vehiculeDeBord(combatants, c, cat);
  if (!coque) return [];
  const fiche = entreeDe('vehicles', coque.creatureId, cat);
  const tenues = (id: string) => combatants.filter((x) => coque.crewIds?.includes(x.id) && fiche?.stations?.some((s) => s.bord?.id === id && s.station.id === x.station)).length;
  const piece = coque.postes?.find((p) => p.item.uid === c.mannedPoste?.item.uid);
  const refus = humanizeRefus(refusDeLaPiece(combatants, piece?.item.uid, cat), cat);
  return [
    ...etatsEnPuces(coque, cat).map((p, i) => {
      const etat = coque.conditions[i];
      if (!etat) return p;
      const { id, roundsLeft: n } = etat;
      const dits = [n && t('ecran.vehicule.etat.rounds', { n, s: n > 1 ? 's' : '' }), entreeDe('etats', id, cat)?.recover?.enjeu].filter(Boolean);
      return { ...p, id: `vehicule/${p.id}`, detail: dits.length ? dits.join(' ') : null };
    }),
    ...(fiche?.bords ?? []).map((b) => puce(`bord/${b.id}`, t(b.ferme ? 'ecran.bord.ferme' : 'ecran.bord.ouvert'), t('ecran.jauge', { courant: tenues(b.id), max: b.places }))),
    ...(coque.postes ?? []).filter((p) => p.horsService).map((p) => puce(`horsService/${p.item.uid}`, p.item.label, t('ecran.piece.horsService'), null, 'alerte')),
    ...(piece?.cout ? [puce('piece', piece.item.label, `${piece.cout.points} ${entreeDe('jauges', piece.cout.en.id, cat)?.label}`, null, refus ? 'alerte' : 'neutre')] : []),
    ...(refus ? [ligne('piece/refus', refus, 'alerte')] : []),
  ];
}

/** L'actif du combat : son nom, son portrait, ses Blessures en jauge tant qu'il n'a pas ses emplacements rapides
 *  (`avecRapides` : ses Blessures se lisent alors sous son portrait dans l'ordre du tour, #6296), son Mouvement en
 *  jetons (`mouvementEnJetons`), puis son Avantage, son Action, la réserve du véhicule qu'il est ou qui le porte, les coups coincés dans ses pièces, ceux qui leur restent et chacun de ses États en puces ; les armes qu'il tient
 *  (`armesDuCombattant`), chacune à sa main et à son dessin, ses réserves sur un Test (`reservesDuPorteur`), et le
 *  rechargement de l'arme que son tour recharge (`rechargeDuTour`) : le cumul de son porteur sur le seuil que le flux
 *  vise (`seuilDeRecharge`). LDB 62 l.335 ; CRB 086 l.296 */
function actifDuCombat(etat: Jeu & { readonly catalogue?: Catalogue }, actif: NonNullable<Combat['actif']>, avecRapides: boolean): Entite {
  const cat = catalogueDu(etat);
  const b = garanti(etat.battle, actif.id, 'combat de l’actif');
  const porteur = garanti(porteurParId(etat, actif.id), actif.id, 'actif du combat');
  const arme = armesDuCombattant(porteur, cat).tenues.map(({ arme: w, hand }): Puce => ({ ...puce(hand, t(`ecran.objet.${hand}`), w.label), icone: iconeDeLObjet(w, cat) }));
  const recharge = rechargeDuTour(porteur, b, undefined, cat);
  const vers = recharge && armeDeLaRecharge(objetDuNarratif(etat.campaignNarratif, cat), recharge.porteur, recharge.arme, b.combatants, cat);
  return {
    type: 'entite', id: actif.id, ton: 'neutre', nom: actif.nom,
    elements: [
      { type: 'portrait', id: 'portrait', combattant: actif.id },
      ...(avecRapides ? [] : [jauge('blessures', t('ecran.jauge.blessures'), actif.pb)]),
      mouvementEnJetons(actif.mouvement, echelleDe(etat.scene)),
      puce('avantage', libelleDeLUnite('nom', undefined, actif.uniteDElan), String(actif.avantage)),
      puce('action', t('ecran.action'), t(`ecran.action.${actif.action}`), null, actif.action === 'libre' ? 'reussite' : 'neutre'),
        ...reserveDeLActif(b.combatants, porteur, cat),
        ...minuteriesDeLActif(b.combatants, porteur),
        ...munitionsDeLActif(porteur),
        ...etatsEnPuces(porteur, cat),
        ...vehiculeDeLActif(b.combatants, porteur, cat),
    ],
    ...(arme.length ? { arme } : {}),
    reserves: reservesDuPorteur(porteur, 'test', chanceDisponible(porteur, acteursEnJeu(etat))),
    ...(recharge && vers ? {
      charge: jauge('charge', t('ecran.jauge.charge'), [reloadProgressOf(recharge.porteur, recharge.arme), seuilDeRecharge(recharge.porteur, vers, cat).seuil]),
    } : {}),
  };
}

/** La ligne de l'aperçu d'une marche (`routeDuTrace`) : ce qu'elle parcourt, le cap d'arrivée, son prix et ce qui reste à la réserve, ce
 *  qui l'arrête et ceux qu'il éperonne ; l'invite tant qu'aucun pas n'est tracé. EW 18 l.31-41 */
function apercuDeLaMarche(etat: Jeu & { readonly catalogue?: Catalogue }, { trace }: Extract<NonNullable<NonNullable<Jeu['battle']>['preview']>, { kind: 'marche' }>): Ligne | null {
  const cat = catalogueDu(etat), b = etat.battle, actif = b ? activeCombatant(b) : undefined;
  const coque = b && actif ? vehiculeDeBord(b.combatants, actif, cat) : undefined, marche = marcheDe(coque, cat);
  const route = b && coque && routeDuTrace(etat.scene, b, coque, trace, cat);
  if (!marche || !route) return null;
  if (!route.points) return ligne('apercu', t('ecran.apercu.marche.vide', { points: marche.points, jauge: marche.jauge }));
  const dite = t(route.arrete ? 'ecran.apercu.marche.arrete' : 'ecran.apercu.marche', {
    distance: distanceEnMots(route.cases, echelleDe(etat.scene)), cap: t(`incantation.direction.${route.cap}`), points: route.points, jauge: marche.jauge, reste: marche.points - route.points,
  });
  const noms = listeEt(route.traverses.flatMap((c) => nomEnVue(etat, c.id) ?? []));
  return ligne('apercu', noms ? t('ecran.apercu.marche.eperonne', { route: dite, noms }) : dite, route.arrete || noms ? 'alerte' : 'neutre');
}

/** La ligne de l'aperçu du premier clic : le Mouvement qu'il coûte, ou la cible qu'il vise (`nomEnVue`), ouverte sur
 *  les Blessures de la cible en vue (`porteurEnVue`) en jauge et ses États en puces (`etatsEnPuces`), l'arme et le jet d'attaque qu'il prépare (`apercuDuPreview`) : son Test, le
 *  nombre à atteindre, ses modificateurs et la composition de sa cible (`jetDuDuel`), avant le dé, ses Dégâts
 *  (`AttackPreview.dmg`), ce que la cible y opposera (`defenseAttendueDe`), l'élan qu'une Charge gagne (`chargeAdvantage`, `libelleDElan`) en note, et
 *  ce que l'attaque coûterait à un prêtre qu'elle ferait pécher (`trahison`) ; `null` sans aperçu. */
function apercuDe(etat: Jeu & { readonly catalogue?: Catalogue }, c: Combat): Ligne | null {
  const a = c.apercu;
  if (!a) return null;
  const enRoute = etat.battle?.preview;
  if (enRoute?.kind === 'deplacementEtAttaque' && enRoute.cap) {
    return ligne('apercu', t('ecran.apercu.route', { cap: t(`incantation.direction.${enRoute.cap}`), distance: distanceEnMots(enRoute.cost, echelleDe(etat.scene)) }));
  }
  if (enRoute?.kind === 'marche') return apercuDeLaMarche(etat, enRoute);
  const cout = a.cout === null ? null : t('ecran.apercu', { cout: estContinue(echelleDe(etat.scene)) ? distanceEnMots(a.cout, echelleDe(etat.scene)) : a.cout });
  const cible = a.cible === null ? null : nomEnVue(etat, a.cible);
  if (!cible) return cout === null ? null : ligne('apercu', cout);
  const attaque = apercuDuPreview(() => etat);
  const actif = c.actif && porteurParId(etat, c.actif.id);
  const sujet = attaque && actif && attackTestOf(actif, attaque.weapon, attaque.kind, { cat: catalogueDu(etat) });
  const page = attaque && actif && sujet && jetDuDuel(etat, 'jet', {
    genre: 'test', id: 'jet', etat: 'aJouer', reference: referenceDuSujet(sujet), qui: actif.id, test: testSkillLabel(sujet) ?? attaque.weapon.label,
    cible: attaque.target, jet: null, mods: attaque.mods, modsDR: attaque.modsDR, sources: attaque.sources, composition: attaque,
  });
  const visee = a.cible !== null && porteurEnVue(etat, a.cible) ? porteurParId(etat, a.cible) : null;
  const victime = a.cible === null ? undefined : porteurParId(etat, a.cible);
  const atteints = !victime ? [] : attaque && actif ? atteintsDuCoup(() => etat, actif, victime, attaque.weapon, { dansLeTas: etat.battle?.stances?.[actif.id]?.dansLeTas }) : [victime];
  const infraction = trahison(etat, actif ?? undefined, atteints.map(agressionDe));
  const opposee = visee && attaque && actif ? defenseAttendueDe(etat, actif, visee, attaque.weapon) : undefined;
  const preview = etat.battle?.preview;
  const charge = preview?.kind === 'charge' ? preview.adv : 0;
  return {
    ...ligne('apercu', cout ?? t('ecran.apercu.cible', { cible }), 'neutre', infraction),
    ...(page || infraction ? { page: { type: 'entite', id: 'apercu', ton: 'neutre', nom: cible, elements: [
      ...(visee ? [jauge('blessures', t('ecran.jauge.blessures'), [visee.wounds.current, visee.wounds.max]), ...etatsEnPuces(visee, catalogueDu(etat))] : []),
      ...(attaque && page ? [ligne('arme', attaque.weapon.label), page, puce('degats', t('ecran.degats'), avecSigne(attaque.dmg))] : []),
      ...(opposee ? [puce('oppose', t('ecran.apercu.oppose', { cible }), opposee.label)] : []),
      ...(charge ? [ligne('note', t('ecran.apercu.charge', { gain: libelleDElan('fragmentDeGain', { n: charge }, catalogueDu(etat)) }))] : []),
      ...(infraction ? [ligne('infraction', infraction, 'alerte')] : []),
    ] } } : {}),
  };
}

/** Les refus qui ferment un candidat sans le retirer de la barre : il y reste, sa raison dite. EW 16 l.29-31 ; EW 19 l.5-7 */
const REFUS_DITS: ReadonlySet<RaisonDuRefus['motif']> = new Set(['pieceDejaTiree', 'pieceHorsService', 'pieceCoincee', 'vehiculeEpave', 'reserveDuVehicule', 'stationDejaServie', 'vehiculeArrete', 'vehiculeDejaAvance', 'tropGrandPourLaPlace', 'allieRetenu', 'embarquementCapacite']);

/** Les parts de l'économie du tour montrées en emplacements fixes : les plaques de l'Action et le coin du tour. */
const EMPLACEMENTS_FIXES: ReadonlySet<string> = new Set(['action', 'aucun']);

/** La page du sort `id` sous le catalogue `cat`, ouverte par ce qui le lance (`voletDuTerme`) : la part de l'économie
 *  du tour `cout` qu'il prend d'abord, puis chaque fait que sa donnée porte ; son détail, montré au survol, en dit le
 *  nom puis une ligne « libellé : valeur » par fait de la page. Son NI est celui que `lanceur` y oppose
 *  (`niDuSortPour`). */
function ficheDuSort(etat: Jeu, lanceur: Combatant, id: string, cout: (typeof ACTIONS)[number]['coutAction'], cat: Catalogue): Required<Pick<Bouton, 'page'>> & Pick<Bouton, 'detail'> {
  const s = garanti(findSpellById(id), id, 'sort de la fiche');
  const ni = niDuSortPour(etat, lanceur, s, cat);
  const faits = ([
    [t('codex.fiche.cout2'), t(`ecran.economie.${cout}`)],
    [t('codex.fiche.niveauDIncantation'), ni === null ? null : String(ni)],
    [t('codex.fiche.portee'), s.range ? formatSpellRange(s.range) : null],
    [t('codex.fiche.cible'), s.target ? formatSpellTarget(s.target) : null],
    [t('codex.fiche.duree'), s.duration ? formatSpellDuration(s.duration, cat) : null],
  ] as const).flatMap(([libelle, valeur]): [string, string][] => (valeur === null ? [] : [[libelle, valeur]]));
  const page = garanti(voletDuTerme(`sort/${id}`, renvoyable('spells', id, s.label, cat), ICONE_DE_SORT, cat, { faits }).page, id, 'page du sort');
  return { page, detail: [page.nom, ...page.elements.flatMap((e) => (e.type === 'puce' && e.valeur !== null ? [`${e.libelle} : ${e.valeur}`] : []))].join('\n') };
}

/** La place de la barre de l'actif où se dessine l'action de chaque surface (`surface` d'`actions.json`) : ses trois
 *  onglets (un geste sur un État avec la situation), ses outils (la gouttière, la frise, le bandeau de phase et
 *  l'interlude), les pastilles du champ, l'État de l'actif qu'elle vise, la fin du tour. */
const PLACE_DE_LA_SURFACE: Record<(typeof ACTIONS)[number]['surface'], NonNullable<Bouton['place']>> = {
  action: 'action', situation: 'situation', gestes: 'gestes', 'geste-d-etat': 'situation', 'pastille-etat': 'etat', 'selecteur-de-sets': 'gestes', 'geste-secondaire': 'gestes',
  'gouttiere-arche': 'outils', frise: 'outils', 'bandeau-de-phase': 'outils', interlude: 'outils', 'pastille-entite': 'champ', 'coin-de-tour': 'fin',
};

/** La touche d'une offre de la barre, par l'id de son action ; une autre n'en a pas. */
const TOUCHES_DES_OFFRES: Partial<Record<string, Touche>> = { 'fin-de-tour': 'fin_de_tour' };

/** L'action d'une offre de la barre, par son id. */
const actionDeLOffre = (id: string) => garanti(ACTIONS.find((a) => a.id === id), id, 'action de l’offre');

/** Le choix d'une part de l'économie du tour `e`, de ses boutons, en `alerte` quand l'un est pressé. */
function partDuTour(e: (typeof ACTIONS)[number]['coutAction'], valeurs: Bouton[]): Choix {
  const dessin: IconId | undefined = (DESSINS_DES_PARTS as Partial<Record<string, IconId>>)[e];
  return {
    type: 'choix', id: `economie/${e}`, ton: valeurs.some((b) => b.presse) ? 'alerte' : 'neutre', libelle: t(`ecran.economie.${e}`), focus: false, refus: null, valeurs,
    ...(dessin ? { icone: dessin } : {}),
  };
}

/** Le tour d'un combat en cours dont la barre n'est pas ouverte : les `sorties` du ciblage que la carte tient, et la fin du
 *  tour fermée de la `raison` de la barre, sans suite. */
function tourTenu(raison: string, sorties: Bouton[]): Choix {
  const fin = actionDeLOffre('fin-de-tour');
  return partDuTour('aucun', [...sorties, {
    type: 'bouton', id: fin.id, libelle: fin.label, jeu: { suite: [] }, presse: false, focus: false, detail: null, touche: TOUCHES_DES_OFFRES[fin.id] ?? null, refus: raison, icone: fin.icon,
    place: PLACE_DE_LA_SURFACE[fin.surface],
  }]);
}

/** Les offres de l'actif, chacune un bouton qui joue son geste (`Offre.geste`), au dessin de son action, pressée quand
 *  elle est armée ; rangées par la part de l'économie du tour qu'elles prennent, chaque part un choix qui la nomme une
 *  fois, au dessin de sa part (`DESSINS_DES_PARTS`), en `alerte` quand l'une de ses offres est armée, celles qui n'en
 *  prennent aucune (la fin du tour) sous le tour. Les parts aux emplacements fixes (`EMPLACEMENTS_FIXES`) gardent leurs
 *  offres fermées, refusées avec leur raison ; une autre part ne porte que ses offres ouvertes et n'est pas projetée sans
 *  elles. Une offre qui s'offre par candidat (le sort, l'arme, l'attaque de trait) est un choix à elle, au dessin de son
 *  action, de son nom court (`nomDePastille`), ouvert sur une page au nom de son action (ce que la liste demande), en `alerte` quand l'un de ses candidats est armé, sous sa part, en liste au-delà de `CHOIX_EN_BOUTONS`
 *  candidats ouverts : chaque candidat ouvert un bouton qui le nomme et joue son geste, ouvert sur la page de son sort
 *  (`ficheDuSort`) ou de sa munition, son stock (`unitesDeLObjet`) en exemplaires comme un objet du héros (`nombre`) ; sans candidat ouvert, ni fermé d'un refus dit (`REFUS_DITS`), elle n'est
 *  pas projetée. Une offre sans geste, dont la case attend un paramètre que seule la console choisit, n'a pas de bouton.
 *  Chaque offre porte la place de la barre où se dessine son action (`PLACE_DE_LA_SURFACE`), et le candidat d'une
 *  pastille du champ l'entité qui le porte (`sur`).
 *  Hors de la barre ouverte, un combat en cours ne porte que les sorties du ciblage que la carte
 *  tient et la fin du tour fermée (`tourTenu`). */
function offresDuCombat(etat: Jeu & { readonly catalogue?: Catalogue }, c: Combat): Choix[] {
  const cat = catalogueDu(etat);
  const raison = c.fin === null && c.barre.raison !== null ? humanizeRefus(c.barre.raison, cat) : null;
  if (c.offres === null) return raison === null ? [] : [tourTenu(raison, [])];
  const barre = etatDeLaBarre(etat);
  const items = barre.forme === 'ouverte' ? barre.active.items ?? [] : [];
  const offres = c.offres.liste.filter((o) => o.geste || o.candidats.some((k) => k.geste));
  const action = (o: (typeof offres)[number]) => actionDeLOffre(o.id);
  const place = (o: (typeof offres)[number]): Pick<Bouton, 'place'> => ({ place: PLACE_DE_LA_SURFACE[action(o).surface] });
  const apercuDeLAction = ({ rule, label }: (typeof ACTIONS)[number]) => {
    if (!rule) return undefined;
    const { category, id } = cibleCodex(rule);
    return apercuDuRenvoyable(renvoyable(category, id, label, cat), cat);
  };
  const jeuDe = (g: GesteDuNoyau): Bouton['jeu'] => ({ type: g.verbe, args: g.args });
  const bouton = (o: (typeof offres)[number]): Bouton => ({
    type: 'bouton', id: o.id, libelle: action(o).label, jeu: jeuDe(garanti(o.geste, o.id, 'geste de l’offre')), presse: o.armee, focus: false, detail: null, touche: TOUCHES_DES_OFFRES[o.id] ?? null, refus: humanizeRefus(o.refus, cat), icone: action(o).icon,
    apercu: apercuDeLAction(action(o)), ...place(o),
  });
  if (raison !== null) return [tourTenu(raison, offres.map(bouton))];
  const pageDuCandidat = (o: (typeof offres)[number], k: (typeof offres)[number]['candidats'][number]): Pick<Bouton, 'page' | 'detail'> => {
    if (k.ctx.spellId && barre.forme === 'ouverte') return ficheDuSort(etat, barre.active, k.ctx.spellId, action(o).coutAction, cat);
    const munition = k.ctx.ammoUid && items.find((i) => i.uid === k.ctx.ammoUid);
    if (!munition) return { detail: null };
    const r = renvoyable('trappings', munition.trappingId, munition.label, cat);
    const stock = nombre(unitesDeLObjet(munition));
    return { page: voletDuTerme(`munition/${munition.uid}`, r, iconeDeLObjet(munition, cat), cat, { parts: stock === null ? [] : [puce('nombre', stock, null)] }).page, detail: null };
  };
  const parCandidat = (o: (typeof offres)[number]): Choix[] => {
    const valeurs = o.candidats.flatMap((k): Bouton[] => (k.geste && (k.refus === null || REFUS_DITS.has(k.refus.motif)) ? [{
      type: 'bouton', id: `${o.id}/${Object.values(k.ctx).join('/')}`, libelle: k.nom, jeu: jeuDe(k.geste), presse: k.armee, focus: false,
      touche: null, refus: humanizeRefus(k.refus, cat), ...pageDuCandidat(o, k),
      ...(['champ', 'etat'].includes(PLACE_DE_LA_SURFACE[action(o).surface]) && k.porteur !== undefined ? { sur: k.porteur } : {}),
    }] : []));
    return valeurs.length ? [{
      type: valeurs.length > CHOIX_EN_BOUTONS ? 'liste' : 'choix', id: `offre/${o.id}`, ton: o.candidats.some((k) => k.armee) ? 'alerte' : 'neutre', libelle: nomDePastille(o.id), focus: false, refus: null, icone: action(o).icon, valeurs,
      page: { type: 'entite', id: o.id, ton: 'neutre', nom: action(o).label, elements: [] },
      ...place(o),
    }] : [];
  };
  return [...new Set(offres.map((o) => o.economie))].flatMap((e): Choix[] => {
    const part = offres.filter((o) => o.economie === e);
    const uniques = part.filter((o) => !o.candidats.length && o.geste && (EMPLACEMENTS_FIXES.has(e) || o.refus === null));
    return [
      ...(uniques.length ? [partDuTour(e, uniques.map(bouton))] : []),
      ...part.filter((o) => o.candidats.length).flatMap(parCandidat),
    ];
  });
}

/** La touche du rang `i` des emplacements rapides (`TOUCHES_RAPIDES`). */
const toucheDuRang = (i: number): Touche => garanti(TOUCHES_RAPIDES[i], String(i), 'touche du rang');

/** Les emplacements rapides de l'actif d'une barre ouverte (`etatDeLaBarre`, la condition des offres), rang par rang : une
 *  case pleine en bouton qui joue le geste de son offre (une suite vide sans offre), pressé quand elle est armée, refusé
 *  de sa raison, ouvert sur la page de son sort et détaillé d'elle (`ficheDuSort`), sinon détaillé de son nom entier ;
 *  une case libre en ligne. Chaque case porte la touche de son rang (`toucheDuRang`), pas de son contenu. */
function rapidesDuCombat(etat: Jeu & { readonly catalogue?: Catalogue }): (Bouton | Ligne)[] {
  const barre = etatDeLaBarre(etat);
  if (barre.forme !== 'ouverte') return [];
  const cat = catalogueDu(etat);
  return emplacementsRapides(etat, barre.active).map((r, i): Bouton | Ligne => (r
    ? {
      type: 'bouton', id: `rapide/${i}`, libelle: r.label, jeu: r.geste ? { type: r.geste.verbe, args: r.geste.args } : { suite: [] }, presse: r.armee, focus: false, touche: toucheDuRang(i), refus: humanizeRefus(r.refus, cat), icone: r.icon,
      ...(r.sort ? ficheDuSort(etat, barre.active, r.sort, actionDeLOffre(r.entree.actionId).coutAction, cat) : { detail: r.label }),
    }
    : { ...ligne(`rapide/${i}`, t('ecran.rapide.libre')), touche: toucheDuRang(i) }));
}

/** La garniture de l'emplacement rapide `id` (celui de sa case, `rapidesDuCombat`) d'une barre ouverte, que l'hôte ouvre sur
 *  lui : ce que la case tait (son refus, sinon son détail), le bouton qui la vide si elle est pleine, puis tout ce que
 *  l'actif peut y ranger (`garnituresDe`), les modèles d'abord, groupés par leur action, puis les actions par leur part de
 *  l'économie du tour (`listesDeGarnitures`). `null` hors de la barre ouverte. MyEdO/game#7778 */
export function garnitureDuRapide(etat: Jeu & { readonly catalogue?: Catalogue }, id: string): Entite | null {
  const barre = etatDeLaBarre(etat);
  const cases = rapidesDuCombat(etat);
  const k = cases.findIndex((e) => e.id === id);
  if (barre.forme !== 'ouverte' || k < 0) return null;
  const occupant = cases[k];
  return {
    type: 'entite', id, ton: 'neutre', nom: t('ecran.rapide.titre', { n: k + 1 }),
    elements: [
      ...(occupant.type === 'bouton'
        ? [ligne(`${id}/occupant`, [occupant.detail, occupant.refus].filter(Boolean).join('\n')), viderLeRapide(barre.active, k, id)]
        : [ligne(`${id}/occupant`, t('ecran.rapide.changer'))]),
      ...listesDeGarnitures(etat, barre.active, k, id),
    ],
  };
}

/** Les premiers à jouer du round suivant que la colonne de l'ordre montre en tête : de la mise en page. */
export const TETE_DU_ROUND_SUIVANT = 3;

/** L'ordre du tour en vue (`ordreEnVue`), de haut en bas : la tête de l'ordre du round suivant (`ordreDuRoundSuivant`),
 *  ses `TETE_DU_ROUND_SUIVANT` premiers à jouer en rangs `suite/`, le premier au plus bas, sous eux le round qui
 *  commence (`round`) ; puis ceux qui restent à jouer ce round (à partir de `battle.turn` dans `battle.order`) en rangs
 *  `ordre/`, l'actif en bas, en `alerte`. Sous la relance d'Initiative, l'ordre suivant n'est pas tiré : ni `suite/`
 *  ni `round`. Chaque rang : son portrait, ses Blessures en jauge, un ennemi en `echec`, le bouton qui ouvre sa fiche
 *  (`boutonDeFiche`), pressé quand elle est ouverte (`ouverte`), qui la ferme alors, et ses États (`etatsEnPuces`). */
function ordreDuTour(etat: Jeu & { readonly catalogue?: Catalogue }, c: Pick<Combat, 'round'> & { actif: Pick<NonNullable<Combat['actif']>, 'id'> | null }, ouverte: FicheOuverte | null): (Entite | Ligne)[] {
  const b = garanti(etat.battle, 'ordre', 'combat en cours');
  const cat = catalogueDu(etat);
  const enVue = ordreEnVue(etat);
  const rangs = (famille: 'suite' | 'ordre', ids: string[]): Entite[] => ids.flatMap((id): Entite[] => {
    const x = porteurParId(etat, id);
    if (!x) return [];
    const presse = ouverte?.porteur === id;
    const ton: Ton = famille === 'ordre' && id === c.actif?.id ? 'alerte' : campOf(x) !== 'neutre' && !estDuGroupe(etat, id) ? 'echec' : 'neutre';
    return [{
      type: 'entite', id: `${famille}/${id}`, ton, nom: garanti(nomEnVue(etat, id), id, 'nom du rang de l’ordre'),
      elements: [
        { type: 'portrait', id: 'portrait', combattant: id },
        jauge('blessures', t('ecran.jauge.blessures'), [x.wounds.current, x.wounds.max]),
        boutonDeFiche(famille === 'ordre' ? `fiche/${id}` : `fiche/suite/${id}`, t('ecran.fiche.ouvrir'), presse ? null : { porteur: id }, presse),
      ],
      etats: etatsEnPuces(x, cat),
    }];
  }).reverse();
  const suite = ordreDuRoundSuivant(b);
  return [
    ...(suite ? [...rangs('suite', suite.filter((id) => enVue.includes(id)).slice(0, TETE_DU_ROUND_SUIVANT)), ligne('round', t('ecran.round', { round: c.round + 1 }))] : []),
    ...rangs('ordre', enVue.filter((id) => !aAgiCeRound(b, id))),
  ];
}

/** Les zones du tour du combat `c` (`null` : hors combat), de son round, de son tour et de son actif seuls : le round
 *  et le tour en ligne, décomposés (`Ligne.tour`), l'état de l'objectif (`ligneDeLObjectif`), l'ordre du tour (`ordreDuTour`), la fiche `ouverte` pressée à son
 *  rang, et le titre du journal. */
export function zonesDuTour(
  etat: Jeu & { readonly catalogue?: Catalogue }, c: (Pick<Combat, 'round' | 'tour' | 'tours'> & { actif: Pick<NonNullable<Combat['actif']>, 'id'> | null }) | null, ouverte: FicheOuverte | null,
): Pick<ZonesDeLEcran, 'combat.tour' | 'combat.ordre' | 'journal.titre'> {
  return {
    'combat.tour': c ? [{
      ...ligne('tour', c.tour === null ? t('ecran.round', { round: c.round }) : t('ecran.tour', { round: c.round, tour: c.tour, tours: c.tours })),
      tour: { round: c.round, tour: c.tour, tours: c.tours },
    }, ...ligneDeLObjectif(etat)] : [],
    'combat.ordre': c ? ordreDuTour(etat, c, ouverte) : [],
    'journal.titre': c ? [{ type: 'entite', id: 'journal', ton: 'neutre', nom: t('ecran.journal'), elements: [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }] }] : [],
  };
}

/** Le ton de chaque issue du combat. */
const TON_DE_LA_FIN: Record<NonNullable<Combat['fin']>, Ton> = { victoire: 'reussite', defaite: 'echec', fuite: 'echec' };

/** Ce que le panneau du combat dit hors de ses jauges, quand aucune fenêtre ne tient la main : pourquoi la barre est
 *  fermée, ce que la carte attend du joueur (`consigneDuCiblage`), la fin du tour armée par un premier geste qui laisserait l'Action intacte (`finDeTourArmee`) ; la fin du
 *  combat. */
function avisDuCombat(etat: Jeu & { readonly catalogue?: Catalogue }, c: Combat, fenetreOuverte: boolean, cat: Catalogue): Ligne[] {
  const attendue = fenetreOuverte || c.fin ? null : consigneDeLaCarte(etat);
  return [
    ...(attendue === null ? [] : [ligne('consigne', attendue)]),
    ...(c.barre.raison === null || fenetreOuverte || attendue !== null ? [] : [ligne('raison', humanizeRefus(c.barre.raison, cat), 'alerte')]),
    ...(c.finDeTourArmee && !fenetreOuverte ? [ligne('finDeTourArmee', t('ecran.finDeTourArmee'), 'alerte')] : []),
    ...(c.fin && !fenetreOuverte ? [ligne('fin', t('ecran.fin', { issue: t(`ecran.fin.${c.fin}`) }), TON_DE_LA_FIN[c.fin])] : []),
  ];
}

/** Les gestes de la fenêtre `gestes` qu'une carte porte : en route (`Projection.voyage`), chaque bouton qui désigne un héros du
 *  groupe, sur la carte de ce héros ; `restants` : les autres. */
function gestesDesCartes(etat: Jeu, p: Projection, gestes: (Bouton | Choix | Formulaire)[]): { restants: (Bouton | Choix | Formulaire)[]; parHeros: Map<string, Bouton[]> } {
  const parHeros = new Map<string, Bouton[]>();
  if (!p.voyage) return { restants: gestes, parHeros };
  const groupe = new Set(etat.party.map((h) => h.id));
  const restants: (Bouton | Choix | Formulaire)[] = [];
  for (const g of gestes) {
    const h = g.type === 'bouton' && 'args' in g.jeu ? g.jeu.args.find((a): a is string => typeof a === 'string' && groupe.has(a)) : undefined;
    if (h && g.type === 'bouton') parHeros.set(h, [...(parHeros.get(h) ?? []), g]);
    else restants.push(g);
  }
  return { restants, parHeros };
}

/** La dépense de réserve (`characteristics.options`) que joue chaque influence d'un jet. LDB 17 l.23-24, l.68 ; CRB 025 l.9-10, l.32 */
const DEPENSE_DE_L_INFLUENCE: Readonly<Partial<Record<RollVerb, readonly ['chance' | 'resilience', string]>>> = {
  relancer: ['chance', 'relancer'], ajouterUnDR: ['chance', 'ajouterUnDR'], gagnerUnAvantage: ['chance', 'gagnerUnAvantage'], forcerLaReussite: ['resilience', 'je-ne-faillirai-pas'],
};

/** Ce qu'une influence du jet fait et ce qu'elle coûte, au survol de son bouton : la dépense de réserve qu'elle joue
 *  (`DEPENSE_DE_L_INFLUENCE`), sans son prix quand la relance est `gratuite`, ou le Sombre Pacte. LDB 19 l.17 ; MyEdO/game#6888 */
function influenceExpliquee<E extends Element>(e: E, g: GesteDeLaFenetre | undefined, gratuite: (rangee: string | undefined) => boolean, cat: Catalogue): E {
  const verbe = g && e.type === 'bouton' ? verbeDeJetDe(g.verbe) : null;
  if (!g || !verbe) return e;
  if (verbe === 'pactiser') {
    const pacte = apercuDuRenvoyable(renvoyable('regles', 'sombre-pacte', t('verbe.pactiser'), cat), cat);
    return pacte ? { ...e, apercu: { ...pacte, lignes: [{ nom: t('ecran.jet.cout'), valeur: t('ecran.jet.cout.corruption') }] } } : e;
  }
  const [reserve, id] = DEPENSE_DE_L_INFLUENCE[verbe] ?? [];
  const depense = reserve && id ? depenseOfferteDe(reserve, id, cat) : undefined;
  if (!reserve || !depense) return e;
  return { ...e, apercu: { nom: depense.label, ...(verbe === 'relancer' && gratuite(g.rangee) ? {} : { lignes: [{ nom: t('ecran.jet.cout'), valeur: t(`ecran.jet.cout.${reserve}`) }] }), ...(depense.desc ? { texte: depense.desc } : {}) } };
}

/** Chaque héros du groupe, ou le temps qu'une compagnie l'emploie, chacun de ceux qu'elle emploie (`employeurDuGroupe`),
 *  ceux que l'IA tient (`compagnieTenante`) après les autres, puis ses retenus (`retenusDuGroupe`), en carte (`heros/`) : son portrait, son nom, sa carrière en ligne s'il en a une, ses Blessures
 *  en jauge, le bouton qui ouvre sa fiche, pressé quand elle est ouverte, qui la ferme alors, ses États en puces, ou sa mort, puis
 *  ce que la fenêtre dit de lui (`surLesCartes`) et les gestes qui le désignent (`gestesDesCartes`), `gestes` ; en `alerte` quand l'un d'eux a le
 *  focus : c'est à lui d'agir ; tant qu'aucune partie n'est en cours (`partieEnCours`), hors du repos, le bouton qui le renvoie,
 *  refusé par `refusDeRenvoyer`, puis, sous le roster `roster` de l'hôte (`null` : sans), celui qui ouvre la création
 *  sur lui, refusé par `refusDOuvrirLaCreation` ; `bourses`, chacun porte la sienne. */
function herosDuGroupe(etat: Jeu & { readonly catalogue?: Catalogue }, roster: RosterMontre | null, ouverte: FicheOuverte | null, gestes: Map<string, Bouton[]>, parHeros: Map<string, Element[]>, bourses: boolean): Entite[] {
  const employeur = employeurDuGroupe(etat);
  const heros = employeur ? herosDuGroupeEmployes(etat, employeur.id) : etat.party;
  const [auSiegeMeme, tenusParLIA] = [heros.filter((h) => !compagnieTenante(etat, h.id)), heros.filter((h) => compagnieTenante(etat, h.id))];
  const captifs = new Map(retenusDuGroupe(etat).map((d) => [d.heros.id, d]));
  return [...auSiegeMeme, ...tenusParLIA, ...[...captifs.values()].map((d) => d.heros)].map((h): Entite => {
    const f = garanti(enTeteDuPorteur(etat, h.id), h.id, 'héros du groupe');
    const presse = ouverte?.porteur === h.id;
    return {
      ...(bourses && { bourse: puceDeBourse(totalDesBourses([h])) }),
      type: 'entite', id: `heros/${h.id}`, ton: (gestes.get(h.id) ?? []).some((g) => g.focus) ? 'alerte' : 'neutre', nom: f.nom,
      elements: [
        { type: 'portrait', id: 'portrait', combattant: h.id },
        ...(f.carriere === null ? [] : [ligne('carriere', f.carriere.libelle)]),
        jauge('blessures', t('ecran.jauge.blessures'), f.blessures),
        boutonDeFiche(`fiche/${h.id}`, t('ecran.fiche.ouvrir'), presse ? null : { porteur: h.id }, presse),
        ...(h.dead ? [puce('mort', t('ecran.mort'), null, null, 'alerte')] : etatsEnPuces(garanti(porteurDeLaFiche(etat, h.id), h.id, 'héros du groupe'), catalogueDu(etat))),
        ...(captifs.has(h.id) ? [ligne('geole', texteDeLaGeole(etat, captifs.get(h.id)!), 'alerte')] : []),
        ...(parHeros.get(h.id) ?? []),
        ...(gestes.get(h.id) ?? []),
        ...(partieEnCours(etat) || etat.pendingRest ? [] : [{ type: 'bouton', id: `renvoyer/${h.id}`, libelle: t('ecran.groupe.renvoyer'), jeu: intentionDeRenvoi(h.id), presse: false, focus: false, detail: null, touche: null, refus: humanizeRefus(refusDeRenvoyer(etat, h.id), catalogueDu(etat)) } satisfies Bouton]),
        ...(partieEnCours(etat) || etat.pendingRest || !roster ? [] : [{ type: 'bouton', id: `modifier/${h.id}`, libelle: t('party.hero.edit'), jeu: { creation: { geste: 'ouvrir', args: [h.id] } }, presse: false, focus: false, detail: null, touche: null, refus: humanizeRefus(refusDOuvrirLaCreation(etat, { heroId: h.id }), catalogueDu(etat)) } satisfies Bouton]),
      ],
    };
  });
}

/** Les zones de l'écran de la partie `etat`, de sa projection `p`, de la fenêtre qui tient la main `fenetre`, du
 *  panneau que l'hôte tient ouvert `panneau` : la fiche, la création (`zonesDeLaCreation`) ou le Compendium, du roster `roster` que
 *  l'hôte montre au groupe à composer (`null` : le jeu n'en a pas) et des campagnes `campagnes` que le jeu remet (`zonesDeLaPartie`), chaque geste
 *  refusé d'abord au siège local qui ne le joue pas (`auSiege`). */
export function zonesDeLEcran(etat: Jeu, p: Projection, fenetre: FenetreADessiner | null, panneau: PanneauDeLHote, roster: RosterMontre | null, campagnes: ContenuDUnJeu['campagnes']): ZonesDeLEcran {
  return refaireLesZones(zonesSansLeSiege(etat, p, fenetre, panneau, roster, campagnes), (x) => auSiege(etat, x));
}

/** Chaque élément des zones `zones` refait par `f`, à toute profondeur (`refaire`). */
export function refaireLesZones<Z extends { [K in keyof Z]: Element[] }>(zones: Z, f: (x: Element) => Element): Z {
  return Object.fromEntries(Object.entries<Element[]>(zones).map(([zone, elements]) => [zone, elements.map((e) => refaire(e, f))])) as Z;
}

/** L'intrigue `i` d'un objectif au carnet : sa cible, où elle en est, ses leviers et ses modificateurs, la réponse attendue,
 *  et ses actes, chacun avec la raison qui le ferme. MyEdO/game#7489 */
function intrigueEnElement(i: IntrigueEnVue, cat: Catalogue): Entite {
  return {
    type: 'entite', id: 'intrigue', nom: t('carnet.intrigue'), ton: 'neutre',
    elements: [
      puce('cible', t('carnet.intrigue.cible'), i.cible),
      puce('complexite', t('carnet.intrigue.complexite'), i.complexite),
      ...(i.adhesion ? [puce('adhesion', t('carnet.intrigue.adhesion'), i.adhesion)] : []),
      ...(i.rivaux ? [puce('rivaux', t('carnet.intrigue.rivaux'), String(i.rivaux))] : []),
      ...(i.reponse ? [puce('reponse', t('carnet.intrigue.reponse'), i.reponse.date)] : []),
      ...(i.reponse?.devinee ? [ligne('devinee', i.reponse.devinee)] : []),
      ...i.leviers.map((l, n): Entite => ({
        type: 'entite', id: `levier/${n}`, nom: l.nom, ton: 'neutre',
        elements: [
          puce('tactique', t('carnet.intrigue.tactique'), l.tactique),
          ...(l.dr === undefined ? [] : [puce('dr', t('carnet.intrigue.modificateur'), montantAffiche({ dr: l.dr }))]),
          ...(l.contrecoup === undefined ? [] : [puce('contrecoup', t('carnet.intrigue.contrecoup'), t('carnet.intrigue.pct', { pct: l.contrecoup }))]),
          ...(l.sourd ? [ligne('sourd', t('carnet.intrigue.sourd'))] : []),
        ],
      })),
      ...i.modificateurs.map((m, n) => puce(`modificateur/${n}`, [m.nom, m.tactique, m.heros].filter((x) => x !== undefined).join(' · '), montantAffiche(m))),
      ...i.actes.map((a): Entite => ({
        type: 'entite', id: `acte/${a.acte.id}`, nom: a.acte.nom, ton: 'neutre', elements: a.refus ? [ligne('refus', humanizeRefus(a.refus, cat))] : [],
      })),
    ],
  };
}

/** Le ton de la puce `etat` d'un objectif au carnet. MyEdO/game#7827 */
const TON_DE_L_ETAT = { 'en-cours': 'neutre', rempli: 'reussite', echoue: 'echec' } as const;

/** La dernière lecture d'abord, les indices épinglés en tête. Chaque document révélé se relit une seule fois
 * dans le volet des pièces, même quand il croise plusieurs pistes. Après les affaires, chaque objectif (`objectif/<id>`
 * nommé par son titre : son récit, son poseur, son montant, son échéance au jour impérial et les jours qui restent avant
 * elle, son état, puis le lieu que vise sa condition de solde) et chaque Ambition (`ambition/<id>/<porteur>`, son porteur, ce
 * qu'elle rapporte, la sorte sous laquelle elle est prise, ses étapes `etape/<id>`, franchies dites, ou le geste `declarer`) du groupe ; puis le choix d'une Ambition à chaque
 * emplacement libre (`choix/<héros>/<place>`, `choix/<place>` pour le groupe, ce que toutes les offertes rapportent, ou chacune le sien s'il diffère, ce qu'une de plus coûte, chaque offerte avec son récit, ses étapes et le geste
 * `choisir`, et `choisir/<sorte>` pour chaque autre sorte), celui d'un emplacement tenu dans l'Ambition qu'il tient, ou la raison qui la garde (`refus`) ; puis chaque rumeur entendue
 * (`rumeur/<id>`) : ce qu'elle dit, où et quel jour ; le carnet a
 * un titre dès qu'il a l'un ou l'autre. MyEdO/game#4411 ; MyEdO/game#7024 ; MyEdO/game#7315 ;
 * MyEdO/game#7128 */
function zonesDuCarnet(etat: Jeu & { readonly catalogue?: Catalogue }): Pick<ZonesDeLEcran, 'carnet.titre' | 'carnet.affaires' | 'carnet.documents'> {
  const { affaires, objectifs, choix, rumeurs } = carnetEnVue(etat);
  const cat = catalogueDu(etat);
  const gains = (id: string, libelle: string, tous: readonly GainDAmbition[]) => (tous.length ? [puce(id, libelle, tous.map(texteDuGain).join(' · '))] : []);
  const nomDuChoix = ({ heros, place, seule }: (typeof choix)[number]): string => {
    const deNom = heros && deElide(heros.nom.split(' ')[0]);
    if (seule) return deNom === undefined ? t('carnet.choix.groupe') : t('carnet.choix.heros', { deNom });
    return deNom === undefined ? place.nom : t('carnet.choix.heros.place', { place: place.nom, deNom });
  };
  /** Deux héros tiennent la même Ambition, chacun sous son id. */
  const idDAmbition = (id: string, porteur: string | undefined) => ['ambition', id, ...(porteur ? [porteur] : [])].join('/');
  const choixEnElement = (c: (typeof choix)[number]): Entite => {
    const rapports = c.offertes.map(({ recompenses }) => [...gains('progres', t('carnet.progres'), recompenses.progres), ...gains('accomplissement', t('carnet.accomplissement'), recompenses.accomplissement)]);
    const commun = rapports.every((r) => JSON.stringify(r) === JSON.stringify(rapports[0]));
    return {
      type: 'entite', id: ['choix', ...(c.heros ? [c.heros.id] : []), c.place.id].join('/'), ton: 'neutre',
      nom: nomDuChoix(c),
      elements: [
        ...(commun ? rapports[0] : []),
        ...(c.prochaine ? [puce('cout', t('carnet.cout'), t('carnet.cout.chance', { n: c.prochaine, s: pluriel(c.prochaine) }))] : []),
        ...c.offertes.map((o, k): Entite => ({
          type: 'entite', id: idDAmbition(o.ambition.id, c.heros?.id), nom: o.ambition.nom, ton: 'neutre',
          elements: [
            ...(commun ? [] : rapports[k]),
            ligne('recit', o.recit),
            boutonDeGeste('choisir', t('carnet.choisir'), o.choisir, null),
            ...o.comme.map(({ sorte, choisir }) => boutonDeGeste(`choisir/${sorte.id}`, t('carnet.choisirComme', { sorte: sorte.nom }), choisir, null)),
            ...o.etapes.map((e): Entite => ({ type: 'entite', id: `etape/${e.id}`, nom: e.nom, ton: 'neutre', elements: [] })),
          ],
        })),
      ],
    };
  };
  /** Ce que l'emplacement de l'Ambition tenue `id` par `porteur` lui ajoute : la raison qui la garde, ou de quoi changer. */
  const changer = (id: string, porteur: string | undefined): Element[] => {
    const c = choix.find((x) => x.tenue === id && x.heros?.id === porteur);
    if (!c) return [];
    return c.refus ? [ligne('refus', humanizeRefus(c.refus, cat))] : c.offertes.length ? [choixEnElement(c)] : [];
  };
  const rumeursEnElements = rumeurs.map((r): Entite => {
    const { nom, texte, precisions } = r.genre === 'prix'
      ? { nom: r.lieu.nom, texte: r.texte, precisions: [puce('biens', t('carnet.rumeur.biens'), r.biens.map((b) => b.nom).join(', '))] }
      : {
        ...('site' in r.sujet ? { nom: r.sujet.site.nom, texte: t(r.vue ? 'carnet.rumeur.siteVu' : 'carnet.rumeur.site') }
          : 'garnison' in r.sujet ? { nom: r.sujet.garnison.nom, texte: t(r.sujet.hommes ? 'carnet.rumeur.garnison' : 'carnet.rumeur.garnison.vide', { n: r.sujet.hommes }) }
          : { nom: r.sujet.objet.nom, texte: t('carnet.rumeur.detenteur', { compagnie: r.sujet.detenteur.nom, lieu: r.sujet.lieu.nom }) }),
        precisions: r.neeA && !r.vue ? [puce('neeA', t('carnet.rumeur.neeA'), r.neeA.nom)] : [],
      };
    return {
      type: 'entite', id: `rumeur/${r.id}`, nom, ton: 'neutre',
      elements: [
        puce('genre', t('carnet.rumeur'), null),
        ligne('recit', texte),
        ...precisions,
        puce('jour', t('carnet.rumeur.jour'), formatJourImperial(r.jour * MINUTES_PER_DAY, cat)),
      ],
    };
  });
  const documents = new Map<string, Entite>();
  const deBande = !affaires.length && !!etat.tourDeCampagne && etat.compagnies.some((c) => c.id === etat.compagnieDuGroupe && c.faction !== undefined);
  const titre = deBande ? t('carnet.deBande') : affaires.some((a) => a.lire) ? t('pont.carnetNouveau') : t('pont.carnet');
  const engagements = objectifs.map((o): Entite => (o.nature === 'objectif'
    ? {
      type: 'entite', id: `objectif/${o.objectif.id}`, nom: o.objectif.nom, ton: 'neutre',
      elements: [
        ligne('recit', o.texte),
        ...(o.poseur ? [puce('poseur', t('carnet.poseur'), o.poseur.nom)] : []),
        ...(o.montantAuSolde === undefined ? [] : [puce('montant', t('carnet.montant'), formatMoney(fromBrass(o.montantAuSolde)))]),
        ...(o.echeance === undefined ? [] : [puce('echeance', t('carnet.echeance'), formatJourImperial(o.echeance * MINUTES_PER_DAY, catalogueDu(etat)))]),
        ...(o.restant === undefined ? [] : [puce('restant', t('carnet.restant'), t('op.frag.jours', { n: o.restant, s: pluriel(o.restant) }))]),
        puce('etat', t(`carnet.etat.${o.etat}`), null, null, TON_DE_L_ETAT[o.etat]),
        ...(o.lieu ? [puce('lieu', t('carnet.lieu'), o.lieu.nom)] : []),
        ...(o.intrigue ? [intrigueEnElement(o.intrigue, cat)] : []),
        ...(o.suivre && etat.scene ? [boutonDeGeste('suivre', t(o.suivi ? 'carnet.suivi' : 'carnet.suivre'), o.suivre, null, o.suivi)] : []),
      ],
    }
    : {
      type: 'entite', id: idDAmbition(o.ambition.id, o.porteur?.id), nom: o.ambition.nom, ton: 'neutre',
      elements: [
        ...(o.porteur ? [puce('porteur', t('carnet.porteur'), o.porteur.nom)] : []),
        ...(o.comme ? [puce('comme', t('carnet.comme'), o.comme.nom)] : []),
        ...gains('accomplissement', t(o.accomplie ? 'carnet.recompenseRecue' : 'carnet.accomplissement'), o.recompenses.accomplissement),
        ...(o.accomplie ? [puce('accomplie', t('carnet.accomplie'), null)] : []),
        ...changer(o.ambition.id, o.porteur?.id),
        ...o.etapes.map(({ etape, franchie, declarer }): Entite => ({
          type: 'entite', id: `etape/${etape.id}`, nom: etape.nom, ton: 'neutre', elements: [
            ...(franchie ? [puce('franchie', t('carnet.franchie'), null)] : []),
            ...(declarer ? [boutonDeGeste('declarer', t('carnet.declarer'), declarer, null)] : []),
          ],
        })),
      ],
    })).concat(choix.filter((c) => c.tenue === null).map(choixEnElement));
  return {
    'carnet.titre': affaires.length || engagements.length || rumeurs.length ? [{ type: 'entite', id: 'carnet', ton: 'neutre', nom: titre, elements: [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }, ...(deBande ? [ligne('sous', t('carnet.deBande.sous'))] : [])] }] : [],
    'carnet.affaires': [...affaires.map((a): Entite => ({
      type: 'entite', id: `affaire/${a.id}`, nom: a.titre, ton: 'neutre',
      elements: [
        ...(a.lire ? [boutonDeGeste('lecture', t('carnet.lire'), a.lire, null)] : []),
        ...a.indices.map((i): Entite => ({
          type: 'entite', id: `indice/${i.id}`, nom: i.titre, ton: i.ecarte ? 'alerte' : 'neutre',
          elements: [
            puce('genre', t(i.genre === 'indice' ? 'carnet.indice' : 'carnet.rumeur'), null),
            ...(i.ecarte ? [puce('ecarte', t('carnet.ecarte'), null, null, 'alerte')] : []),
            ...(i.nouveau ? [puce('nouveau', t('carnet.nouveau'), null)] : []),
            boutonDeGeste('epingle', t(i.epingle ? 'carnet.detacher' : 'carnet.epingler'), i.epingler, null, i.epingle),
            ...i.lectures.flatMap(({ stade, texte, document }) => {
              const lue = texte ? [ligne(`lecture/${stade}`, texte)] : [];
              if (!document) return lue;
              const page: Entite = {
                type: 'entite', id: `document/${document.id}`, nom: document.titre, ton: 'neutre', elements: [ligne('texte', document.texte)],
              };
              documents.set(document.id, page);
              return [...lue, { ...ligne(`titre/${stade}`, document.titre), page }];
            }),
          ],
        })),
      ],
    })),
    ...engagements, ...rumeursEnElements],
    'carnet.documents': [...documents.values()],
  };
}

/** Le portrait de `id`, aucun hors de la vue du groupe ou sans corps à l'écran. */
export const visage = (etat: Jeu, id: string): Portrait[] =>
  porteurEnVue(etat, id) && combattantDeLEcran(etat, id) ? [{ type: 'portrait', id: 'portrait', combattant: id }] : [];

/** Le choix `e` des héros qui participent au Test, chacun à son visage ; tout autre élément tel quel. */
function testeursEnVue<E extends Element>(etat: Jeu, e: E): E {
  if (e.type !== 'choix' || !e.id.endsWith('#participants')) return e;
  const retenus = fenetreDesParticipants(etat)?.participants?.choisies ?? [];
  return { ...e, valeurs: e.valeurs.map((b) => {
    const liste = 'args' in b.jeu ? (b.jeu.args[2] as readonly string[]) : [];
    const qui = liste.find((x) => !retenus.includes(x)) ?? retenus.find((x) => !liste.includes(x));
    return qui ? { ...b, page: entite(qui, b.libelle, visage(etat, qui)) } : b;
  }) };
}

/** Les rangées `rangees` que le dé en main laisse poser, chacune à sa plage ; rien sans elles. */
const choixDeLaRangee = (rangees: readonly RangeePosable[]): Choix[] => (rangees.length ? [{
  type: 'liste', id: 'rangees', ton: 'neutre', libelle: t('ecran.jet.choisirLaRangee'), focus: false, refus: null,
  valeurs: rangees.map((r) => ({
    type: 'bouton', id: `rangees/${r.id}`, libelle: r.libelle, jeu: r.jeu, presse: false, focus: false, detail: fourchette(r.min, r.max, facesDuDe(r.de)), touche: null, refus: null,
  })),
}] : []);

/** Les zones de l'écran (`zonesDeLEcran`) avant le refus du siège local. */
function zonesSansLeSiege(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection, fenetre: FenetreADessiner | null, panneau: PanneauDeLHote, roster: RosterMontre | null, campagnes: ContenuDUnJeu['campagnes']): ZonesDeLEcran {
  const cat = catalogueDu(etat);
  const fiche = panneau && 'fiche' in panneau ? panneau.fiche : null;
  const c = p.combat;
  const rapides = c ? rapidesDuCombat(etat) : [];
  const clesDesGestes = new Set(p.fenetre?.gestes.map(cleDuGeste));
  const gestesDeLaFenetre = fenetre?.gestes.filter((g) => clesDesGestes.has(g.cle)) ?? [];
  const proprietaire = fenetreDuJeu(etat)?.proprietaire;
  const parElement = new Map(gestesDeLaFenetre.map((g) => [idDuGeste(g), g]));
  const relanceSansPrix = (rangee: string | undefined) => { const f = fenetreDuJeu(etat); return relanceGratuiteDeLaFenetre(etat, f && rangee ? { ...f, pid: rangee } : f); };
  const { restants: gestes, parHeros: gestesSurLesCartes } = gestesDesCartes(etat, p, elementsDesGestes(gestesDeLaFenetre).map((e) => influenceExpliquee(e, parElement.get(e.id), relanceSansPrix, cat)));
  const { restants: jetsRestants, parHeros: jetsSurLesCartes } = surLesCartes(etat, p);
  const semaine = fenetre?.disposition === 'activitesEnMer';
  const embarque = !!p.voyage && voieDe(p.voyage.voie, cat).procedure !== 'route';
  const aBord = semaine || embarque ? bord(etat, semaine, p.voyage ? p.voyage.journees.length + 1 : null) : [];
  const enPanneau = semaine || fenetre?.disposition === 'voyage';
  const corps = fenetre ? [...corpsDeLaFenetre(etat, p, jetsRestants, enPanneau ? undefined : aBord[0]), ...(enPanneau ? aBord : [])] : [];
  const portes = choixPortes(corps);
  const reglages = new Set(gestesDeLaFenetre.filter((g) => g.reglage).map((g) => g.cle));
  const ditParSonJet = corps.some((e) => e.type === 'jet' && e.combattant !== null && e.combattant === proprietaire);
  const testeurs = new Set([proprietaire, ...(bandeCourante(etat)?.participants ?? []).filter((r) => r.interactive !== false).map((r) => r.id)]);
  const etape = fenetre ? [fenetre.etape === fenetre.titre ? null : fenetre.etape, fenetre.proprietaire.genre === 'porteur' && !ditParSonJet ? fenetre.proprietaire.nom : null].filter((x): x is string => x !== null) : [];
  const enReglage = gestes.filter((g) => reglages.has(g.id) && !portes.has(g.id));
  const rangees = rangeesPosables(etat, gestesDeLaFenetre);
  return {
    'fenetre.titre': fenetre ? [ligne('titre', fenetre.titre)] : [],
    'fenetre.etape': etape.length ? [ligne('etape', etape.join(t('ecran.separateur')))] : [],
    'fenetre.corps': corps.map((e) => {
      const porteur = e.type === 'jet' && e.combattant !== null && testeurs.has(e.combattant) ? porteurParId(etat, e.combattant) : undefined;
      return porteur ? { ...e, reserves: reservesDuPorteur(porteur, 'test', chanceDisponible(porteur, acteursEnJeu(etat))) } : e;
    }),
    'fenetre.reglages': enReglage.map((g) => testeursEnVue(etat, g)),
    ...infirmerie(etat, enReglage),
    'fenetre.gestes': [...gestes.filter((g) => !reglages.has(g.id) && !portes.has(g.id)).map((g) => {
      const rangee = parElement.get(g.id)?.rangee;
      return g.type === 'bouton' && rangee ? { ...g, detail: nomEnVue(etat, rangee) } : g;
    }), ...choixDeLaRangee(rangees)],
    ...zonesDuTour(etat, c, fiche),
    'combat.actif': c?.actif && !c.fin && !fenetreDuJeu(etat)?.etape?.jet ? [actifDuCombat(etat, c.actif, rapides.length > 0)] : [],
    'combat.avis': c ? avisDuCombat(etat, c, fenetre !== null, cat) : [],
    'combat.apercu': c ? [apercuDe(etat, c)].flatMap((a) => (a === null ? [] : [a])) : [],
    'combat.offres': c ? offresDuCombat(etat, c) : [],
    'combat.rapides': rapides,
    'exploration.gestes': (fenetre ? [] : p.gestes?.liste ?? []).map((g, i): Bouton => ({
      type: 'bouton', id: `exploration/${i}`, libelle: g.libelle, jeu: { suite: g.gestes.map((x) => ({ type: x.verbe, args: x.args })) }, presse: false, focus: false, detail: null, touche: null, refus: humanizeRefus(g.refus ?? null, cat),
    })),
    ...zonesDuDialogue(p, fenetre !== null, cat),
    ...zonesDuCarnet(etat),
    ...zonesDuChapitre(etat, fenetreDuJeu(etat)?.cle),
    'groupe.heros': c ? [] : herosDuGroupe(etat, roster, fiche, gestesSurLesCartes, jetsSurLesCartes, !!p.carte),
    ...zonesDeLaFiche(etat, fiche),
    ...zonesDeLaCreation(etat, panneau && 'creation' in panneau ? panneau.creation : null, rangees),
    ...(panneau && 'compendium' in panneau ? {
      ...zonesDeConsultation(panneau.compendium.session),
      'compendium.gestes': fermetureDuCompendium('fermer'),
    } : {}),
    ...zonesDeLaPartie(etat, roster, campagnes),
  };
}

/** Les zones de la conversation en cours (`Projection.conversation`), quand aucune fenêtre ne la suspend : son
 *  interlocuteur, sa réplique, et chaque réponse visible en bouton qui la choisit : son Test annoncé
 *  (`libelleDuTestAnnonce`), son libellé, puis son prix, refusée avec sa raison. */
function zonesDuDialogue(p: Projection, fenetreOuverte: boolean, cat: Catalogue): Pick<ZonesDeLEcran, 'dialogue.orateur' | 'dialogue.replique' | 'dialogue.reponses'> {
  const v = fenetreOuverte ? null : p.conversation;
  const dite = v && repliqueDite(v);
  return {
    'dialogue.orateur': v?.orateur ? [ligne('orateur', v.orateur.nom)] : [],
    'dialogue.replique': dite ? [ligne('replique', dite)] : [],
    'dialogue.reponses': (v?.reponses ?? []).map((r): Bouton => ({
      type: 'bouton', id: `reponse/${r.id}`, libelle: [r.test && libelleDuTestAnnonce(r.test), avecLeMontant(r.label, r.prix)].filter(Boolean).join(' '),
      jeu: { type: r.geste.verbe, args: r.geste.args }, presse: false, focus: false, detail: null, touche: null, refus: humanizeRefus(r.refus ?? null, cat),
    })),
  };
}

/** Les zones qu'une suite remplit, chacune ajoutée à ce que l'écran montre déjà : les lignes du journal. */
export interface ZonesDeLaSuite {
  'journal.lignes': Ligne[];
}

/** Le ton d'un événement du journal de combat : le début d'un round en alerte ; un coup grave (Critique, mort) dit le
 *  camp qu'il frappe, celui du groupe en échec, l'autre en réussite. */
const tonDeLEvenement = (etat: Jeu, e: CombatEvent): Ton => {
  if (e.kind === 'round') return 'alerte';
  if (toneOf(e.kind) !== 'grave') return 'neutre';
  const frappe = e.targetId ?? e.actorId;
  return frappe && estDuGroupe(etat, frappe) ? 'echec' : 'reussite';
};

/** Le fait du tour `fait` se joue-t-il loin du groupe : rien n'y nomme sa compagnie, l'un de ses héros ou son lieu, et ce
 *  n'est pas un objectif de la partie. */
function seJoueAuLoin(s: Jeu, fait: FaitDuTour): boolean {
  if (fait.genre.startsWith('objectif-') && !('porteur' in fait && fait.porteur)) return false;
  const siens = new Set<unknown>([s.compagnieDuGroupe, ...s.party.map((h) => h.id), lieuDuGroupe(s)?.id].filter((x) => x !== undefined));
  const nomme = (x: unknown): boolean => (Array.isArray(x) ? x.some(nomme) : typeof x === 'object' && x !== null && 'id' in x && siens.has(x.id));
  return !Object.values(fait).some(nomme);
}

/** L'entrée `entree` se tait-elle au récit du groupe : des tirages, un fait du tour qui se joue au loin, l'ordre donné, ou ce
 *  qui arrive au membre d'une autre compagnie. MyEdO/game#7827 ; MyEdO/game#7875 */
function horsDuRecit(s: Jeu, entree: EntreeDuJournal): boolean {
  if (entree.sorte === 'tour') return entree.fait.genre === 'ordre' || seJoueAuLoin(s, entree.fait);
  const place = entree.sorte === 'fait' ? placeDuHeros(s, entree.fait.cible) : undefined;
  return entree.sorte === 'tirages' || (!!place && compagnieDeLaPlace(s, place) !== s.compagnieDuGroupe);
}

const DES_SEULS: ReadonlySet<EntreeDuJournal['sorte']> = new Set(['de', 'dePose', 'jet']);
/** La ligne `l` ne dit que le dé d'un combattant que le groupe ne voit pas (`porteurEnVue`), ou celui d'un objet (`isInanimate`). */
function deQuiNeSeLitPas(etat: Jeu, l: LigneDuJournal): boolean {
  if (l.de !== 'combat' || !DES_SEULS.has(l.evenement.entree.sorte) || l.evenement.actorId === undefined) return false;
  const qui = porteurEnVue(etat, l.evenement.actorId) && porteurParId(etat, l.evenement.actorId);
  return !qui || (isInanimate(qui) && !isVehicle(qui));
}

/** Les lignes que le journal ajoute, numérotées à la suite des `avant` lignes déjà écrites : une par événement, son
 *  ton dit ce qu'il pèse ; les sous-lignes d'un événement (`detail`) vont au détail de la ligne qui les précède dans
 *  l'appel, montré à la demande, comme les tirages d'une entrée (`detailDeLEntree`) ; le début d'un round, à son rang
 *  sous `journal/round/`. Un événement sans texte (`texteAuJournal`), ou le seul dé de qui le groupe ne voit pas ou d'un objet (`deQuiNeSeLitPas`), n'en écrit aucune. Chaque jour de jeu s'ouvre sur sa date, en
 *  alerte, dès qu'une ligne s'écrit un autre jour que `veille` (le jour de la dernière ligne déjà écrite, `null` avant
 *  la première) ; `jour` est celui de la dernière ligne de l'appel. */
export function lignesDuJournal(etat: Jeu & { readonly catalogue?: Catalogue }, avant: number, journal: readonly LigneDuJournal[], veille: number | null): { lignes: Ligne[]; jour: number | null } {
  let jour = veille;
  const lignes = journal.reduce<Ligne[]>((lignes, l, i) => {
    const entree = l.de === 'journal' ? l.entree : l.evenement.entree;
    const texte = texteAuJournal(entree, etat);
    if (!texte || deQuiNeSeLitPas(etat, l)) return lignes;
    const precedente = lignes[lignes.length - 1] as Ligne | undefined;
    if (l.de === 'combat' && l.evenement.kind === 'detail' && precedente) {
      const sous = redigerSansRattache(entree);
      return [...lignes.slice(0, -1), { ...precedente, detail: precedente.detail === null ? sous : `${precedente.detail}\n${sous}` }];
    }
    const ce = dayIndex(l.heure);
    const date = ce === jour ? [] : [{ ...ligne(`journal/jour/${ce}`, formatJourImperial(l.heure), 'alerte'), ...sensDeLaDate(toDate(l.heure), catalogueDu(etat), { semaine: true }) }];
    jour = ce;
    const id = l.de === 'combat' && l.evenement.kind === 'round' ? `journal/round/${avant + i}` : `journal/${avant + i}`;
    return [...lignes, ...date, {
      ...ligne(id, texte, l.de === 'journal' ? 'neutre' : tonDeLEvenement(etat, l.evenement), proseDeLaRangee(entree) ?? detailDeLEntree(entree)),
      ...(horsDuRecit(etat, entree) ? { horsRecit: true as const } : {}),
    }];
  }, []);
  return { lignes, jour };
}
