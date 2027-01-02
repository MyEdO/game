/** LDB 13 l.106. */
import { z } from 'zod';
import type { IconIdGenerated } from '../../icones.generated';
import { document } from '../../grammaire/document';
import { blocageDeLivraison } from '../../grammaire/valeurs/enums';
import { foyerDeRegleSchema } from '../../grammaire/valeurs/enjeu';
import { modeDeToucheSchema } from '../../grammaire/valeurs/combat';
import { ref } from '../../grammaire/ref';
import { flowSchema } from '../../grammaire/mecanique/declarationsRecursives';
import { noeudTest } from '../../grammaire/mecanique/tests';
import { rangeDAvanceSchema } from '../../grammaire/rangeDAvance';
import { champsDeMarqueFacultative, META_DE_LA_MARQUE } from '../../grammaire/marque';
import { nommerChamps } from '../../grammaire/meta';

export const file = 'actions.json';
export const famille = 'entite';

/** Où l'action naît par défaut au combat ; le placement du joueur reste libre (`Combatant.barre`).
 *   • `action`, `situation`, `gestes` → l'onglet de la barre de l'actif qui la range : les attaques et les déplacements
 *     de base ; ce que la situation ouvre (un État, l'arme tenue, un adversaire, une pièce, un navire) ; ce qui ouvre un
 *     choix parmi ce que l'actif possède ou connaît (sorts, objets, Compétences, soins) ;
 *   • `geste-d-etat` → ce que l'ÉTAT du porteur ouvre, pas ce que son arme offre ;
 *   • `gouttiere-arche` → le geste adossé à la jauge qu'il défait ;
 *   • `selecteur-de-sets` → la commutation d'un set d'armes ;
 *   • `coin-de-tour` → la fin du tour, isolée des onglets ;
 *   • `bandeau-de-phase` → le bandeau de phase hors ciblage : la pause d'initiative de Round ;
 *   • `interlude` → le même bandeau, pendant un ciblage par la carte : l'action s'affiche tant que le mode courant
 *     (`currentTargetingMode`) est celui de son `mode`, et son geste est la sortie de ce ciblage. Elle exige donc
 *     `mode`, `run` et `exitSafe` ;
 *   • `pastille-etat` → la pastille de l'État concerné : la réaction que cet État ouvre vit sur lui (arbitrage HUD
 *     2026-08-16) ;
 *   • `pastille-entite` → la pastille de l'entité sur le champ ;
 *   • `frise` → la frise d'initiative ;
 *   • `geste-secondaire` → aucune case propre : l'action naît du geste secondaire de la case d'une autre entrée, qu'elle
 *     nomme (`hote`). Elle exige donc `hote` et `candidates` (la population qu'elle couvre : le geste n'est offert que
 *     sur les cases dont le candidat en fait partie). */
const surfaceSchema = z.enum([
  'action', 'situation', 'gestes', 'geste-d-etat', 'gouttiere-arche', 'selecteur-de-sets', 'coin-de-tour',
  'bandeau-de-phase', 'interlude', 'pastille-etat', 'pastille-entite', 'frise', 'geste-secondaire',
]);

/** Les PRÉDICATS d'offre qu'une action nomme (`gate`), implémentés par `ACTION_GATES` (`src/noyau/gestesOfferts.ts`). */
export const GATES_D_ACTION = [
  'toujours', 'hors-verrou-d-etat', 'peut-agir', 'peut-agir-hors-empoignade', 'action-libre', 'action-de-plus-offerte', 'action-a-acheter', 'avantage-de-groupe', 'avantage-suffisant', 'adversaire-au-contact', 'action-libre-hors-frenesie', 'action-libre-hors-frenesie-fantassin',
  'mouvement-intact', 'mouvement-restant-fantassin', 'deplacement-annulable', 'charge-possible', 'cible-a-charger', 'mouvement-restant', 'desengagement',
  'course-possible', 'depense-offerte', 'determination-en-reserve', 'pietinement-gratuit', 'set-commutable', 'etat-porte', 'sans-l-etat',
  'remede-atteignable', 'etat-recuperable-par-test', 'geste-offert-ouvert', 'secours-ouvert', 'sous-l-ivresse', 'avantage-sous-plafond', 'tir-immobile-armable', 'tir-dans-le-tas-armable',
  'battement-cible-eligible', 'distraire-cible-eligible', 'sort-focalisable', 'magie-du-tour-ouverte', 'incantation-libre-ouverte', 'mains-pour-le-grimoire', 'consommable-prenable', 'ramassable-par-l-actif', 'coop', 'equipage-suffisant',
  'arme-a-recharger', 'piece-a-desamorcer', 'arme-qui-entrave', 'chanteur-disponible', 'pieces-au-navire', 'fantassin', 'pas-deja-en-joue', 'cible-a-viser', 'set-de-melee', 'tireur',
  'arme-de-repousse', 'engage', 'battement-connu', 'distraire-connu', 'frenesie-possible', 'equipe-a-aider', 'monte', 'monture-dans-l-etat', 'monture-a-diriger', 'poste-servi', 'poste-a-bord-servi', 'place-a-bord',
  'a-la-barre', 'appareil-au-sol', 'appareil-en-vol', 'altitude-a-prendre', 'altitude-a-perdre', 'appareil-a-manoeuvrer', 'coque-qui-plonge', 'plongee-ouverte', 'coque-en-plongee', 'bord-en-flammes', 'navire', 'vehicule', 'pause-de-round', 'reserve-a-evacuer', 'mouvement-non-entame',
  'momentum-transmissible', 'battement-de-lame-connu', 'adversaire-a-battre', 'porte-bouclier-du-crb', 'reaction-de-bouclier-disponible',
  'desarmement-connu', 'coup-bas-connu', 'a-mains-nues', 'renversement-connu', 'adversaire-a-renverser', 'desarmer-connu', 'adversaire-a-desarmer', 'adversaire-a-intimider', 'dressage-en-combat', 'animal-a-dresser', 'emprise-en-combat', 'animal-a-influencer', 'charme-en-combat', 'adversaire-a-charmer', 'ordre-en-combat', 'adversaire-aux-ordres', 'influence-ouverte', 'rang-a-transmettre', 'manoeuvre-ouverte', 'casque-a-visiere', 'rune-a-reveiller',
  'plateau-a-quitter', 'sortie-possible', 'passage-a-ramper', 'vol-a-tenir', 'vol-a-finir', 'au-sol', 'gouffre-a-sauter', 'saut-possible',
] as const;
export type GateDAction = (typeof GATES_D_ACTION)[number];

/** Les SÉLECTEURS de candidats qu'une action nomme (`candidates`), implémentés par `ACTION_CANDIDATES`. */
export const SELECTEURS_D_ACTION = [
  'montures-adjacentes', 'stations-a-prendre', 'pieces-servables', 'pieces-a-bord', 'piece-poussable', 'cibles-soin', 'cibles-aspersion', 'cibles-noyees', 'inconscients-a-achever', 'sorts-dissipables',
  'sorts-a-dissiper', 'competences-avantage', 'competences-de-defense', 'attaques-de-trait', 'attaques-de-zone', 'sorts-du-heros', 'sorts-en-action-gratuite', 'sorts-sans-test', 'parchemins', 'runes-a-frapper', 'etats-retirables', 'gestes-offerts', 'gestes-offerts-de-mouvement', 'gestes-offerts-gratuits', 'etats-de-la-coque',
  'consommables', 'objets-portes', 'armes-a-distance', 'armes-a-recharge', 'armes-qui-entravent', 'runes-a-reveiller', 'munitions-compatibles', 'manoeuvres-sur-soi',
  'manoeuvres-sur-soi-gratuites', 'sets-d-armes', 'objets-au-sol', 'allies-a-portee-de-voix', 'allies-a-encourager', 'allies-sans-bouclier-adjacents', 'cibles-de-la-monture',
] as const;
export type SelecteurDAction = (typeof SELECTEURS_D_ACTION)[number];

/** Les ENTRÉES d'offre qu'une action nomme (`run`), implémentées par `ENTREES_PAR_RUN` : chaque verbe de la barre
 *  (`VerbesDeLaBarre`, `src/noyau/actionsDuNoyau.ts`), puis les entrées hors de la barre. */
export const RUNS_D_ACTION = [
  'armerLIntention', 'armerLeMode', 'armerLAttaque', 'lancerLAttaqueDeZone', 'prendreLaVisee', 'rechargerLArme', 'mettreFinALEntrave',
  'approvisionnerLArme', 'basculerLeModeDeTouche', 'basculerLaPosture', 'aspergerDEau', 'secourirUnNoye', 'achever', 'prendreLaDefensive', 'prendreLActionDePlus', 'acheterUneAction', 'rompreLEngagement',
  'quitterLeCombat', 'gagnerLAvantage', 'seRemettre', 'jouerLeGesteOffert', 'seRelever', 'seMettreATerre', 'basculerLeVol', 'faireUnBattement', 'tenterDeDistraire', 'tenterDeDesarmer', 'tenterUnCoup', 'entrerEnFrenesie',
  'manoeuvrerSurSoi', 'monterEnSelle', 'mettrePiedATerre', 'calmerLaMonture', 'dirigerLaMonture', 'prendreLaStation', 'servirLePoste', 'quitterLePoste', 'pousserLEngin', 'aiderLEquipe',
  'transmettreLeMomentum', 'encourager', 'tenterDIntimider', 'transmettreLeMomentumAuRang', 'transmettreLaProtection', 'manoeuvrerLeNavire', 'decoller', 'sePoser', 'plonger', 'remonter', 'prendreDeLAltitude', 'perdreDeLAltitude', 'eteindreLaCoque', 'desarmerLaPiece', 'chanterLaChanson', 'annulerLeDeplacement', 'terminerLeTour',
  'utiliserLObjet', 'poserLObjet', 'ramasserLObjet', 'incanterLeSort', 'incanterEnActionGratuite', 'focaliserLeSort', 'dissiperLeSort', 'prendreLaPanoplie', 'basculerLaVisiere', 'reveillerLaRune',
  'immuniserALaPsychologie', 'ignorerLesCritiques', 'ignorerLIvresse', 'retirerUnEtat', 'lancerLeRound', 'leverLaMain', 'fermerLeBalayage',
  'renoncerALaSecondeFrappe', 'renoncerALaCarte', 'renoncerALaZone', 'renoncerAuSortJete', 'desarmerLaBatterie', 'validerLaDesignation', 'resterSurPlace', 'quitterLaFocalisation',
] as const;
export type RunDAction = (typeof RUNS_D_ACTION)[number];

/** Les PORTÉES d'intention qu'une action nomme (`intent`), implémentées par `INTENT_REACH` (`src/noyau/localIntent.ts`). */
export const PORTEES_D_INTENTION = ['portee-mouvement', 'portee-course', 'portee-charge', 'portee-arme', 'portee-saut'] as const;
export type PorteeDIntention = (typeof PORTEES_D_INTENTION)[number];

/** Les modes ARMABLES de `battle.action` (`BattleState.action`) : le `mode` d'une action `armed`, et `teleportation`,
 *  armé par la résolution d'un sort de Téléportation (`combat/`), jamais par une case. */
export const MODES_ARMABLES = ['incantation', 'soins', 'dissipation', 'bordee', 'poussee', 'teleportation'] as const;
export type BattleActionMode = (typeof MODES_ARMABLES)[number];

/** Les MODES de ciblage qu'une action nomme (`mode`), implémentés par `TARGETING_MODES` (`src/noyau/targetingModes.ts`) :
 *  les modes armables, l'attaque par défaut, et les fenêtres qui détiennent le ciblage (`detenteurDuCiblage`). */
export const MODES_DE_CIBLAGE = [...MODES_ARMABLES, 'attaque', 'surincantation', 'frappeMortelle', 'deuxArmes', 'designation', 'poseDeLaZone'] as const;
export type IdDeModeDeCiblage = (typeof MODES_DE_CIBLAGE)[number];

/** Ce que l'acte consomme dans l'économie du Tour. */
const coutActionSchema = z.enum(['action', 'mouvement', 'gratuit', 'aucun']);

/** Le dessin de chaque part de l'économie du Tour qu'un écran montre en pastille (`src/data/schemas/icons`). */
export const DESSINS_DES_PARTS = {
  mouvement: 'ressource/mouvement',
  gratuit: 'action/ramasser',
} as const satisfies Partial<Record<z.infer<typeof coutActionSchema>, IconIdGenerated>>;

/** LDB 09 l.126 */
const encouragementSchema = nommerChamps(z.strictObject({ bonus: z.number().int().min(1), rounds: z.number().int().min(1) }), { bonus: { label: 'Bonus' }, rounds: { label: 'Durée (Rounds)', hint: 'Le Round en cours compris' } });

const champs = {
  surface: surfaceSchema,
  /** Id de PRÉDICAT enregistré dans `ACTION_GATES` (`src/noyau/gestesOfferts.ts`), ou LISTE d'ids :
   *  ils se composent alors par l'ET séquentiel d'`actionGate` (toutes passent, sinon la première
   *  raison refusée est rendue). Une condition de plus sur une action = un id de plus ici. */
  gate: z.union([z.enum(GATES_D_ACTION), z.array(z.enum(GATES_D_ACTION)).min(2)]),
  /** Id de SÉLECTEUR impur enregistré dans `ACTION_CANDIDATES` (liste des cibles/objets offerts). */
  candidates: z.enum(SELECTEURS_D_ACTION).optional(),
  /** Id de l'ENTRÉE d'`ENTREES_PAR_RUN` (`src/noyau/verbesDeLaBarre.ts`) : le verbe qui joue l'offre et ses arguments,
   *  résolu au chargement du registre. Absent = `blocked`. */
  run: z.enum(RUNS_D_ACTION).optional(),
  /** Id de `TargetingMode` (`src/noyau/targetingModes.ts`) armé par cette action. */
  mode: z.enum(MODES_DE_CIBLAGE).optional(),
  /** Id de PORTÉE d'INTENTION (`INTENT_REACH`, `src/noyau/localIntent.ts`) : la case ARME le mode
   *  local qui peint cette portée sur le champ. Le clic qui suit reste le geste par défaut du grid,
   *  et dissout l'intention (spec zone 4). */
  intent: z.enum(PORTEES_D_INTENTION).optional(),
  /** L'action ARME son `mode` : il s'écrit dans `battle.action` (mode à bouton). */
  armed: z.literal(true).optional(),
  /** POSTURE de tir pré-armée basculée par cette action (`BattleState.stances`, champ du
   *  `AttaqueDue` qu'elle pré-remplit) — exigée par le verbe `basculerLaPosture`. */
  stance: z.enum(['tirImmobile', 'dansLeTas']).optional(),
  /** Le mode de touche basculé par cette action (`Combatant.modeDeTouche`), exigé par le verbe `basculerLeModeDeTouche`. */
  modeDeTouche: modeDeToucheSchema.optional(),
  coutAction: coutActionSchema,
  /** L'acte se range d'avance dans la barre de son porteur (`gestesHabituels`). */
  rangeDAvance: rangeDAvanceSchema.optional(),
  /** Ce que l'acte consomme quand l'acteur est monté ; absent = `coutAction`. CRB 036 l.239 */
  coutDuCavalier: coutActionSchema.optional(),
  /** Ce que l'acte coûte à la réserve d'Avantage du camp. AA 84 l.31-37 */
  coutEnAvantage: z.number().int().min(1).optional(),
  /** Le Test opposé d'un coup payé à la réserve : l'adversaire le jette, contre l'auteur (`opposed`) ; `reussite`, ce que
   *  l'adversaire gagne à l'emporter, `echec`, ce que gagne l'auteur. AA 84 l.33-34 */
  coup: noeudTest(flowSchema, { difficulteRequise: true }).optional(),
  /** Ce que l'acte réussi donne à ceux qu'il encourage : un bonus aux Tests de Psychologie, et ses Rounds, celui en cours compris. LDB 09 l.126 */
  encouragement: encouragementSchema.optional(),
  /** FOYER de la règle : l'entrée Codex qui la porte (jamais une phrase recomposée). */
  rule: foyerDeRegleSchema.optional(),

  /** Dette BLOQUANTE : l'action est déclarée mais aucun verbe ne la joue encore. */
  blocked: blocageDeLivraison.optional(),
  /** L'action joue l'autre Test qui retire l'État de `rule` (`EtatData.recover.autrement`). EDOC 043 l.47 */
  autrement: z.literal(true).optional(),
  /** Ce que mime la figurine de qui la joue (`hotes/pions/gestesDesActions.ts`). */
  mime: z.enum(['roulade']).optional(),
  /** SORTIE D'INTERLUDE ATTEIGNABLE À ÉCHAP (`surface: 'interlude'` uniquement) : `false` = son
   *  geste COMMET quelque chose (un renoncement, un placement) — la touche d'annulation ne
   *  doit jamais le déclencher, seul le clic explicite le fait. `true` = la sortie ne perd rien
   *  (retour à la modale, désarmement d'un mode). */
  exitSafe: z.boolean().optional(),
  /** RÔLE SÉMANTIQUE de la sortie d'interlude (`surface: 'interlude'` uniquement, requis) : ce que
   *  le joueur FAIT en la prenant. `valide` = elle mène le geste à son terme (« Terminer »,
   *  « Valider », « Rester sur place ») ; `renonce` = elle abandonne ou revient en arrière
   *  (« Renoncer », « Retour », « Annuler »). C'est un rôle, PAS un style : la proéminence du
   *  bouton s'en DÉDUIT au rendu (même doctrine que `RollShell`), elle ne se déclare pas ici. */
  role: z.enum(['valide', 'renonce']).optional(),
  /** ENTRÉE HÔTE d'un geste secondaire (`surface: 'geste-secondaire'` uniquement, requis) : l'action
   *  dont l'alvéole porte le geste. Déclaré ICI pour qu'aucune console ne teste un id. */
  hote: ref('action').optional(),
  /** Le rendu de l'action résolue (`rendus.json`) : la traînée d'un déplacement à son allure, l'impact joué sous la
   *  vignette de son geste (`src/noyau/effetsDeLAppel.ts`) ; `null` : la vignette seule. */
  rendu: ref('rendu').nullable(),
  ...champsDeMarqueFacultative,
};

/** L'entrée que les deux raffinements lisent, au type de ses champs. */
type EntreeAction = { id: string } & z.output<z.ZodObject<typeof champs>>;

/** Champs qu'une variante de `actions.json` peut republier (`variantOf`), lus sur l'entrée effective du catalogue composé
 *  (`entreeDe`). LDB 13 l.106 ; #1816 */
export const VARIANT_RESOLVED_FIELDS = ['source', 'maison', 'gate', 'coutAction', 'coutDuCavalier'] as const;

const doc = document(
  'actions',
  famille,
  champs,
  {
    surface: { label: 'Surface d’accueil', hint: 'Onglet de la barre de l’actif ou zone du combat où l’action naît par défaut' },
    gate: {
      label: 'Prédicat d’autorisation',
      hint: 'Identifiant (ou liste, toutes devant passer) qui autorise ou refuse l’action',
    },
    candidates: { label: 'Sélecteur de cibles/objets', hint: 'Identifiant du sélecteur qui liste ce que l’action propose' },
    run: {
      label: 'Geste d’exécution',
      hint: 'Identifiant de l’entrée qui déclare le verbe jouant l’action ; absent, l’action est en dette',
    },
    mode: { label: 'Mode de ciblage', hint: 'Identifiant du mode de ciblage armé par l’action' },
    intent: { label: 'Portée d’intention', hint: 'Identifiant de portée peinte sur le champ tant que l’action est armée' },
    armed: { label: 'Arme son mode', hint: 'Le mode de ciblage de l’action s’arme à son bouton' },
    stance: {
      label: 'Posture de tir pré-armée',
      hint: 'Posture basculée par cette action (tenir sa position/foncer dans la mêlée)',
    },
    modeDeTouche: { label: 'Mode de touche', hint: 'Mode que l’action arme : la prochaine Melee Attack le consomme' },
    coutAction: { label: 'Coût en Action', hint: 'Ce que l’acte consomme dans l’économie du Tour (Action/Mouvement/gratuit/aucun)' },
    rangeDAvance: { label: 'Rangée d’avance', hint: 'L’acte prend d’avance une place dans la barre de combat de son porteur' },
    coutDuCavalier: { label: 'Coût du cavalier', hint: 'Ce que l’acte consomme quand l’acteur est monté ; vide : le même coût' },
    coutEnAvantage: { label: 'Coût en Avantage', hint: 'Ce que l’acte prend à la réserve d’Avantage du camp' },
    coup: { label: 'Coup payé', hint: 'Test opposé que l’adversaire jette contre l’auteur : réussi, ce qu’il gagne ; raté, ce que l’auteur lui inflige ou gagne' },
    encouragement: { label: 'Encouragement', hint: 'Ce que gagnent aux Tests de Psychologie ceux que l’acte encourage' },
    rule: { label: 'Règle associée', hint: 'Entrée Codex qui porte la règle' },
    autrement: { label: 'Autre Test', hint: 'L’action joue le second Test qui retire l’État, au lieu du premier' },
    mime: { label: 'Mime', hint: 'Mouvement que joue la figurine de l’auteur de l’action' },
    blocked: { label: 'Dette bloquante', hint: 'Action déclarée sans verbe qui la joue' },
    exitSafe: { label: 'Sortie sans perte', hint: 'La touche d’annulation peut déclencher cette sortie sans rien commettre' },
    role: { label: 'Rôle de la sortie', hint: 'Valide le geste, ou y renonce — la proéminence du bouton s’en déduit' },
    hote: { label: 'Action hôte', hint: 'Action dont l’alvéole porte ce geste secondaire' },
    rendu: { label: 'Rendu', hint: 'Rendu visuel et sonore de l’action résolue (`rendus.json`) : traînée d’un déplacement, impact sous la vignette de son geste ; vide : la vignette seule' },
    ...META_DE_LA_MARQUE,
  },
  {
    codex: { keys: ['actions'] },
    edit: { none: 'registre de routage édité au fichier', dataset: 'actions' },
  },
  {
    exiges: ['icon'],
    variantes: VARIANT_RESOLVED_FIELDS,
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const a = v as EntreeAction;
    if (!a.run && !a.blocked) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : ni geste (run), ni dette déclarée (blocked)` });
    }
    if ((a.run === 'basculerLaPosture') !== !!a.stance) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : la bascule de posture et le champ stance vont ensemble (run basculerLaPosture ⇔ stance)` });
    }
    if ((a.run === 'basculerLeModeDeTouche') !== !!a.modeDeTouche) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : la bascule de mode de touche et le champ modeDeTouche vont ensemble (run basculerLeModeDeTouche ⇔ modeDeTouche)` });
    }
    if ((a.run === 'tenterUnCoup') !== !!a.coup || (a.coup && (!a.coup.test.opposed || a.coutEnAvantage === undefined))) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : un coup payé porte son prix (coutEnAvantage) et son Test opposé (coup.test.opposed), et lui seul (run tenterUnCoup ⇔ coup)` });
    }
    if (a.run && a.blocked) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : dette déclarée alors que l’action se joue (run)` });
    }
    if (a.surface === 'interlude' && (!a.mode || !a.run || a.exitSafe === undefined)) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : action d’interlude sans mode de ciblage, sans geste de sortie ou sans exitSafe` });
    }
    if (a.armed && !a.mode) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : action armée sans mode de ciblage (mode) — rien ne s’écrirait dans battle.action` });
    }
    if (a.armed && a.mode && !(MODES_ARMABLES as readonly string[]).includes(a.mode)) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : action armée sur le mode « ${a.mode} », qui n’est pas un mode armable de battle.action (${MODES_ARMABLES.join(', ')})` });
    }
    if (a.exitSafe !== undefined && a.surface !== 'interlude') {
      ctx.addIssue({ code: 'custom', message: `${a.id} : exitSafe hors d’une action d’interlude (aucune touche d’annulation ne la vise)` });
    }
    if (a.surface === 'interlude' && !a.role) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : sortie d’interlude sans role (valide/renonce) — sa proéminence ne peut pas se déduire` });
    }
    if (a.role && a.surface !== 'interlude') {
      ctx.addIssue({ code: 'custom', message: `${a.id} : role hors d’une action d’interlude (aucun bandeau de phase ne la rend)` });
    }
    if (a.surface === 'pastille-entite' && !a.candidates) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : pastille d'entité sans population portée (candidates) — aucune entité ne pourrait la porter` });
    }
    if (a.surface === 'geste-secondaire' && (!a.hote || !a.candidates)) {
      ctx.addIssue({ code: 'custom', message: `${a.id} : geste secondaire sans entrée hôte (hote) ou sans population couverte (candidates)` });
    }
    if (a.hote && a.surface !== 'geste-secondaire') {
      ctx.addIssue({ code: 'custom', message: `${a.id} : hote hors d’un geste secondaire (aucune alvéole ne le porterait)` });
    }
      }),
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        const actions = v as EntreeAction[];
        const par = new Map(actions.map((a) => [a.id, a]));
        for (const a of actions) {
          if (!a.hote) continue;
          const hote = par.get(a.hote.id);
          if (!hote) {
            ctx.addIssue({ code: 'custom', message: `${a.id} : hote « ${a.hote.id} » absent du registre` });
          } else if (hote.surface === 'geste-secondaire') {
            ctx.addIssue({ code: 'custom', message: `${a.id} : hote « ${a.hote.id} » est lui-même un geste secondaire (aucune alvéole au bout)` });
          }
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
