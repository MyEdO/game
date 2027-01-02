/**
 * LA CLASSE COOP DE CHAQUE ACTION MANUSCRITE DU NOYAU (#2724), module feuille : `netOwnership` en dérive la route de la
 * classe `monde` sans dépendre de `intentionsDeSiege`, qui dépend de lui.
 *
 * TOUTE action du store a sa classe coop :
 *  - les verbes de jet (`jet<Verbe>`, le flux en argument, clôture `jetValider` comprise) : classe
 *    dérivée de `FLOW_VERBS` (`coopFlowIntents`) — un flux ajouté à la table n'a AUCUNE ligne à écrire ici ;
 *  - tout autre verbe : une entrée de `CLASSE_DES_ACTIONS_DU_NOYAU` (verbes de `ActionsDuNoyau`), table TOTALE sur
 *    `ActionManuscrite` — une action ajoutée sans classe ne compile pas.
 * `invité` = le geste du siège qui possède ce qu'il vise (le héros, l'objet, la possession), que l'hôte route à ce siège
 * (`netOwnership.ROUTES`) et que tout autre siège se voit refuser avant tout effet (`refusDeLIntention`, #5287) ; `monde`
 * = la décision de groupe qui n'appartient à aucun combattant, que joue le siège du monde (`worldSeat`), hôte ou invité,
 * et que tout autre siège se voit refuser avant tout effet (`refusDeLIntention`, #4813) ; `hôte` = l'administration de la
 * partie (attribution des sièges, contenu du projet) ; `local` = état d'écran du client, jamais un intent. La
 * machinerie (`MachinerieDuNoyau`) n'est pas un verbe et n'a pas de classe (#3370).
 */
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { LOCALES_AU_CLIENT } from './coop';
import type { NomDeVerbeDeJet } from './flowVerbs';

export type ClasseCoop = 'invité' | 'monde' | 'hôte' | 'local';

/** Actions d'un état de store `S` dont la classe coop s'ÉCRIT (hors surface dérivée `coopFlowIntents` : les verbes de jet). */
export type ActionManuscrite<S = ActionsDuNoyau> = Exclude<
  { [K in keyof S]-?: NonNullable<S[K]> extends (...args: never[]) => unknown ? K : never }[keyof S],
  NomDeVerbeDeJet
>;

/**
 * Élections LOCALES d'écran (`targetingModes.TargetingMode.electionLocale`) : l'action n'écrit que le
 * champ nommé, hors instantané (`coop.instantaneDeLaCoop`) ; le COMMIT qui suit est exposé.
 */
const ELECTIONS_LOCALES = { designerLeSupport: 'dispelCarrierId' } as const satisfies { [A in ActionManuscrite]?: (typeof LOCALES_AU_CLIENT)[number] };

/** Classe qu'une action manuscrite peut prendre. */
type ClasseAdmise<A> = A extends keyof typeof ELECTIONS_LOCALES ? 'local' : ClasseCoop;

/** Table TOTALE des classes coop d'un état de store `S`. */
export type TableDesClasses<S = ActionsDuNoyau> = { [A in ActionManuscrite<S>]: ClasseAdmise<A> };

/** Classe coop de chaque action manuscrite du noyau. */
export const CLASSE_DES_ACTIONS_DU_NOYAU = {
  // ═══ invité : COMBAT (le clic du champ, les verbes de la barre, les OUVREURS de flux) ═══
  // Le clic du champ (`cliquerLaCase`) : en combat, routé par ce qu'il désigne ; hors combat, le geste du siège du monde
  // (`netOwnership.ROUTES`), comme la porte (`actionnerLaPorte`), en combat au siège de l'actif.
  cliquerLaCase: 'invité', actionnerLaPorte: 'invité', effacerLApercu: 'invité',
  // Les verbes de la barre de l'actif (`VerbesDeLaBarre`), jugés chez l'hôte par l'offre qui les déclare : le siège de
  // l'actif (repli universel). L'armement d'une intention (`armerLIntention`) reste à l'émetteur, plus bas.
  armerLeMode: 'invité', armerLAttaque: 'invité', lancerLAttaqueDeZone: 'invité', prendreLaVisee: 'invité',
  rechargerLArme: 'invité', mettreFinALEntrave: 'invité', approvisionnerLArme: 'invité', basculerLeModeDeTouche: 'invité', basculerLaPosture: 'invité',
  aspergerDEau: 'invité', secourirUnNoye: 'invité', achever: 'invité', prendreLaDefensive: 'invité', prendreLActionDePlus: 'invité', acheterUneAction: 'invité', rompreLEngagement: 'invité', quitterLeCombat: 'invité', gagnerLAvantage: 'invité',
  seRelever: 'invité', seMettreATerre: 'invité', basculerLeVol: 'invité', faireUnBattement: 'invité', tenterDeDistraire: 'invité', tenterDeDesarmer: 'invité', tenterUnCoup: 'invité',
  entrerEnFrenesie: 'invité', manoeuvrerSurSoi: 'invité', monterEnSelle: 'invité', mettrePiedATerre: 'invité', calmerLaMonture: 'invité', dirigerLaMonture: 'invité', prendreLaStation: 'invité',
  servirLePoste: 'invité', quitterLePoste: 'invité', pousserLEngin: 'invité', aiderLEquipe: 'invité', transmettreLeMomentum: 'invité', encourager: 'invité', tenterDIntimider: 'invité', transmettreLeMomentumAuRang: 'invité', transmettreLaProtection: 'invité',
  ramasserLObjet: 'invité', manoeuvrerLeNavire: 'invité', decoller: 'invité', sePoser: 'invité', plonger: 'invité', remonter: 'invité', prendreDeLAltitude: 'invité', perdreDeLAltitude: 'invité', eteindreLaCoque: 'invité', desarmerLaPiece: 'invité', chanterLaChanson: 'invité',
  annulerLeDeplacement: 'invité', terminerLeTour: 'invité', desarmerLeMode: 'invité',
  // Les gestes d'un lanceur et d'un porteur, en combat comme hors combat : `netOwnership.ROUTES`.
  incanterLeSort: 'invité', incanterEnActionGratuite: 'invité', focaliserLeSort: 'invité', quitterLaFocalisation: 'invité', seRemettre: 'invité', jouerLeGesteOffert: 'invité', dissiperLeSort: 'invité', utiliserLObjet: 'invité', poserLObjet: 'invité',
  prendreLaPanoplie: 'invité', garnirLEmplacement: 'invité', basculerLaVisiere: 'invité', reglerLaLampe: 'invité', reveillerLaRune: 'invité', depenserLaDetermination: 'invité',
  // Le franchissement d'une arête (escalade, chute volontaire, enjambement d'une croisée #700) : la possession de l'actif
  // (repli universel) ; la DÉCLARATION de rangée d'une chute est routée par le siège du tombant (`netOwnership`).
  franchirLArete: 'invité',
  // Le réglage d'un jet en attente (`jetRegler`, `REGLAGES_DU_JET`) : routé par le porteur de son jet, ou par celui de
  // sa rangée ou de sa valeur quand le réglage le déclare, `netOwnership.ROUTES`.
  jetRegler: 'invité',
  // La sortie d'une fenêtre (`fenetreFermer`) : routée sur la fenêtre de son 1ᵉʳ argument, par le siège que son
  // registre déclare (`sortie` : son propriétaire, ou le siège du monde), `netOwnership.ROUTES`.
  fenetreFermer: 'invité',
  // La validation d'une fenêtre (`fenetreValider`) : routée sur la fenêtre de son 1ᵉʳ argument, par le siège que son
  // registre déclare (`validation` : le siège du monde, ou chaque siège à quorum), `netOwnership.ROUTES`.
  fenetreValider: 'invité',
  // Le choix d'une fenêtre (`fenetreChoisir`) : routé sur la fenêtre de son 1ᵉʳ argument, par le siège que son choix
  // déclare (`CHOIX_DES_FENETRES`) ; le choix du monde se refuse au siège qui ne le tient pas (`refusDuChoix`).
  fenetreChoisir: 'invité',
  // (Psychologie de COMBAT et à la rencontre : passent par les verbes de jet de la cascade.)
  // Demande de pause au prochain Round : POSER et RETIRER passent par le même verbe (interrupteur
  // de la frise) — une bascule dont un seul sens serait répliqué laisserait la table bloquée.
  leverLaMain: 'invité',
  // ═══ invité : GROUPE — composition (chaque siège SES emplacements, tranchée par `ROUTES`), carnet d'enquête (#670,
  // `TOUJOURS` : épingle de groupe, nouveauté vue par siège), et le geste d'un héros du groupe hors combat, au siège de ce
  // héros (1ᵉʳ argument) : son Activité de marche (EDOC 053), sa mise à la table de jeu. ═══
  recruterLeHeros: 'invité', renvoyerLeHeros: 'invité', remplacerLeHeros: 'invité', epinglerLIndice: 'invité', epinglerLObjectif: 'invité',
  affecterAuRang: 'invité', marquerLesIndices: 'invité', affecterAuRoleDeMarche: 'invité', jouerALaTaverne: 'invité',
  engagerLeHeros: 'invité', mettreEnReserve: 'invité',
  // L'ouverture de la création en cours (#6048) : tout siège, le corps refusant une seconde (`netOwnership.ROUTES`).
  ouvrirLaCreation: 'invité',
  // Le lien d'un Homme de main à son patron (LDB 75 l.11) : le siège qui tient l'Homme de main (1ᵉʳ argument).
  affecterAuPatron: 'invité',
  // La part d'un héros dans une dépense commune (MyEdO/game#3004) : le siège qui tient ce héros (2ᵉ argument).
  reglerLaPart: 'invité',
  // Le rang d'un membre de la bande (MyEdO/game#7875) : le siège qui tient ce membre (1ᵉʳ argument).
  poserLeCombattant: 'invité', designerLeLieutenant: 'invité', retirerLeLieutenant: 'invité', fixerLaProgression: 'invité',
  // La fouille d'un site (Lustria 84 l.44) : le siège qui tient le héros qui fouille (1ᵉʳ argument).
  fouillerLeSite: 'invité',
  // L'infirmerie : le siège du monde ; au Test de sortie d'un État, aussi celui de son porteur (1ᵉʳ argument).
  ouvrirLeMedecin: 'invité',
  // ═══ invité : INTERLUDE (LDB 23) — chaque Activité vise un héros (1er argument ou pending/dépôt),
  // possession validée par `intentAllowedFor`. Composer et pratiquer une Activité : `fenetreChoisir('interlude', …)`. ═══
  commanderLObjet: 'invité', deposerALaBanque: 'invité', retirerDeLaBanque: 'invité', solderLaFaveur: 'invité',
  // Préparation de bataille : le héros MENEUR est le 1ᵉʳ argument ; les postes de l'armée, partagés, restent au siège du
  // monde (`fenetreChoisir('batailleDeMasse', 'ajouterAuPoste', …)`).
  menerLActionDeBataille: 'invité',
  // ═══ invité : ce que possède un héros — sa progression (PX), son historique, ses faveurs, ses panoplies (1ᵉʳ argument),
  // ses objets (le porteur de l'objet, lu dans l'état) et ses possessions (leur propriétaire, `siegeDe`) : le siège de
  // son propriétaire, `netOwnership.ROUTES` (#5287). ═══
  acheterLaCaracteristique: 'invité', acheterLaCompetence: 'invité', acheterLeTalent: 'invité', quitterLeTalent: 'invité', acheterLeTrait: 'invité', donnerDesPx: 'invité', acheterLeSort: 'invité', apprendreLeProdige: 'invité', entrainerLaMainSecondaire: 'invité',
  fixerLAmbition: 'invité', declarerLEtape: 'invité',
  changerDeCarriere: 'invité', changerDeCarriereParActivite: 'invité', designerLeCreneau: 'invité', acheterLaComposante: 'invité', prendreDansSesPoches: 'invité', ecrireLHistorique: 'invité', tirerLaDestinee: 'invité', tirerSurLaFiche: 'invité',
  suivreLePlanDuHeros: 'invité',
  rompreLaFaveur: 'invité', creerLaPanoplie: 'invité', supprimerLaPanoplie: 'invité', garnirLaPanoplie: 'invité',
  equiperLObjet: 'invité', rangerLObjet: 'invité', verserLaDose: 'invité', ecrireLeSort: 'invité', poserLePrisme: 'invité', nourrirLObjet: 'invité', libererLOccupant: 'invité', transmettreLObjet: 'invité', poserLApparence: 'invité', poserLeRangement: 'invité',
  designerLObjet: 'invité', entrainerLaProthese: 'invité', evaluerLObjet: 'invité', reparerParLeMetier: 'invité',
  reparerLeMecanisme: 'invité', forcerLeMecanisme: 'invité',
  cederLaPossession: 'invité', renommerLaPossession: 'invité', recupererLaPossession: 'invité',
  remiserLaPossession: 'invité', embarquer: 'invité', debarquer: 'invité', monterLaBete: 'invité', quitterLaSelle: 'invité', attelerLaBete: 'invité', detelerLaBete: 'invité',
  forcerLaBete: 'invité', menagerLaBete: 'invité',
  // L'approvisionnement d'une pièce, geste de combat comme `approvisionnerLArme` : la possession de l'actif (repli
  // universel).
  approvisionnerLaPiece: 'invité',
  // L'ordre d'une compagnie au tour de campagne, ses hommes, leur solde, l'indemnité des habitants, ses captifs, les chefs et les factions à qui elle a affaire et le poste d'un de ses héros : le siège qui la tient (`siegeDeLaCompagnie`, MyEdO/game#5221).
  ordonner: 'invité', passerChezSoi: 'invité', envoyerUnEclaireur: 'invité', affecterDesHommes: 'invité', faireBatir: 'invité', fixerLaSolde: 'invité', indemniserLesHabitants: 'invité', prendreLePoste: 'invité', peserSurUneVoix: 'invité', parlerAuConseil: 'invité', voterAuConseil: 'invité', briguerUnSiege: 'invité', proposerUneAffaire: 'invité', quitterLeCommandement: 'invité',
  deciderDuCaptif: 'invité', echangerDesCaptifs: 'invité', deciderDeLaCaptivite: 'invité', vendreDuCoffre: 'invité', utiliserLeCoffre: 'invité', racheterLeSien: 'invité', tenterLEvasion: 'invité', traiterAvecLeChef: 'invité', traiterAvecUneFranche: 'invité', proposerUnAccord: 'invité', traiterAvecUneFaction: 'invité', sommerLaPlace: 'invité', rendreLaPlace: 'invité',
  // ═══ monde : la décision de GROUPE hors de tout combattant, au siège du monde (`worldSeat`, #4530, #4813) ═══
  // Exploration : la carte, le lieu, le voyage, la fouille, l'offre d'une entité (pastille), le Test que le monde fixe
  // (LDB 12 l.137), le pas, le pivot du regard et le meneur commun.
  ouvrirLaCarte: 'monde', ouvrirLesPreparatifs: 'monde', releverLeGroupe: 'monde', prendreLaSuite: 'monde', changerDeCadre: 'monde', ouvrirLeLieu: 'monde', prendreLOffre: 'monde', partirEnVoyage: 'monde', marchanderLeBillet: 'monde',
  reprendreLeVoyage: 'monde', fixerLaCadence: 'monde', fouillerLaPiece: 'monde', jouerAction: 'monde',
  tenterLeTest: 'monde', avancerDUnPas: 'monde', pivoterLeGroupe: 'monde',
  designerLeMeneur: 'monde', fixerLaDestinee: 'monde', repartirLaCharge: 'monde',
  // L'entrée du groupe sur un site, sa sortie (Lustria 84 l.9-11) et son combat contre la garde (Lustria 84 l.44-51).
  entrerAuSite: 'monde', quitterLeSite: 'monde', affronterLaGarde: 'monde',
  // La création d'une compagnie (MyEdO/game#5251), le passage d'un héros d'une compagnie à une autre (#5303) et le lieu
  // de la réserve (MyEdO/game#5302) : des décisions de groupe, celles du siège du monde.
  creerLaCompagnie: 'monde', changerDeCompagnie: 'monde', installerLeMembre: 'monde',
  // Lieu et bourse du groupe : médecin, échoppe, marché terrestre, cale, port, navire.
  ouvrirLaBoutique: 'monde', ouvrirLeMarche: 'monde', chercherLaContrebande: 'monde', evaluerLeVin: 'monde',
  deplacerLaCargaison: 'monde', ouvrirLePort: 'monde', ouvrirEntretienDuNavire: 'monde', plongerEnMer: 'monde', reparerLeNavire: 'monde', armerLeNavire: 'monde', desarmerLeNavire: 'monde', monterLaPiece: 'monde',
  reparerParLeGroupe: 'monde', reparerEnRoute: 'monde', carenerLeNavire: 'monde', installerLAmelioration: 'monde', recruterLEquipage: 'monde',
  renvoyerLEquipage: 'monde', avitaillerLeNavire: 'monde',
  // Les rôles du groupe à bord et aux stations.
  affecterAuRoleABord: 'monde', affecterALaStation: 'monde',
  // La table de jeu, le repos, le temps, la Chance regagnée (règle optionnelle).
  ouvrirLesJeux: 'monde', ouvrirLeRepos: 'monde', laisserPasserLeTemps: 'monde', restaurerLaFortune: 'monde',
  // La révélation du tour de campagne (MyEdO/game#5753).
  resoudreLeTour: 'monde',
  // ═══ hôte / local : l'administration de la partie, l'état d'écran du client ═══
  // Élection LOCALE d'écran, hors réseau PAR CONSTRUCTION (même famille que `localIntent`) : le clic
  // qui élit le porteur du mode Dissiper n'engage rien — il ouvre le choix du Sort CHEZ CE JOUEUR.
  // `emettreIntentInvite` (`reseau.ts`) le joue dans le store de l'émetteur et n'envoie aucun intent ; le
  // COMMIT, lui (`dissiperLeSort`), est exposé. Voyager le ferait naître chez l'HÔTE.
  designerLeSupport: 'local',
  // ── Sièges de la coop : l'attribution des héros, des emplacements, du rôle MJ et des compagnies (`noyau/sieges.ts`) ─
  affecterLeHerosAuSiege: 'hôte', affecterLEmplacementAuSiege: 'hôte', affecterLeSiegeMJ: 'hôte', affecterLeParticipantAuSiege: 'hôte',
  affecterLaCompagnieAuSiege: 'hôte',
  // L'état propre du projet, que la save de l'hôte garde (`noyau/contenuDuProjet.ts`).
  poserLeContenuDuProjet: 'hôte',
  // L'armement d'une intention, verbe de la barre : n'écrit que `localIntent`, l'état local de l'émetteur.
  armerLIntention: 'local',
} as const satisfies TableDesClasses;

type Classes = typeof CLASSE_DES_ACTIONS_DU_NOYAU;
/** Actions manuscrites d'une classe donnée. */
export type ActionDeClasse<C extends ClasseCoop> = { [K in keyof Classes]: Classes[K] extends C ? K : never }[keyof Classes];

/** Les verbes d'une classe donnée, lus à la table. */
const actionsDeClasse = <C extends ClasseCoop>(c: C): readonly ActionDeClasse<C>[] =>
  (Object.keys(CLASSE_DES_ACTIONS_DU_NOYAU) as (keyof Classes)[]).filter((a): a is ActionDeClasse<C> => CLASSE_DES_ACTIONS_DU_NOYAU[a] === c);

/** Les verbes de classe `invité`. */
export const ACTIONS_INVITEES: readonly ActionDeClasse<'invité'>[] = actionsDeClasse('invité');

/** Les verbes de classe `monde` : la route de chacun est celle du siège du monde (`netOwnership.ROUTE_DU_MONDE`). */
export const ACTIONS_DU_MONDE: readonly ActionDeClasse<'monde'>[] = actionsDeClasse('monde');
