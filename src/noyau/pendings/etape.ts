import type { CodexTarget } from '../../engine/ruleRefs';
import type { IdDeVoie } from '../designations';
import type { IconId } from '../../data/schemas/icons';
import type { PairedSense } from '../../engine/ops/contexte';
import type { Difficulty, ContexteDeTest, LigneDeDR } from '../../engine/types';
import type { Status } from '../../engine/money';
import type { RefusNonTentable, RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Scene } from '../monde/scene';
import type { EchecSansJet, CeQueTeste } from '../../engine/tests';
import type { ModLine } from '../../engine/combat';
import type { StakeRef } from '../../data';
import type { CiblePsy } from '../../engine/psych/ciblage';
import type { RecapLine } from '../recapLine';
import type { FaitApplique } from '../../engine/faits';
import type { RollParticipant } from '../fluxDeJet/contrat';
import type { PlayerText } from '../../i18n/playerText';
import type { SupportDetail } from '../../engine/skills';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { GenreDeCascade } from '../tablesPosees';
import type { PendingMutationStep, PendingMiscastStep, PendingBladeTrap, PendingDeuxJets, PendingTestRetenu } from './incident';
import type { RevealEntry, PendingDeviation, PendingCritSeverity, SeveriteAReposer } from './critique';
import type { PendingWardSave, PendingAbsorption, PendingCasseDArme } from './suiteDuCoup';
import type { LotDeDes } from './lotDeDes';
import type {
  SeuilVerdict,
  CascadeRoll,
  CascadeTableDecl,
  CascadeDeDecl,
  CascadeStep,
  CascadeSecondRead,
  BatchParticipant,
  CascadeAggregate,
} from './cascade';
import type { CandidatDuTest } from './test';
import type { DepenseCommune } from './butin';
import { type CascadeStepMeta } from './metaDEtape';
import { type Effect } from '../../data/schemas/defs-scenes/effets';

/**
 * COMMENT le dé d'une étape se LIT (#1426). Absente = `'test'` : la lecture WFRP complète (LDB 12 l.28).
 *
 * `'seuil'` = POURCENTAGE PUR (`dé ≤ nombre visé`, MSRC 40 l.140, MDG 81 l.55) : aucune bande, aucun
 * DR, aucun écrêtage, aucune Difficulté — et un VERDICT exigé ici (#2389), que la rangée rend tel quel.
 */
export type LectureDuDe =
  | { evaluation?: 'test'; verdict?: undefined }
  | { evaluation: 'seuil'; verdict: SeuilVerdict; difficulty?: undefined };

/**
 * Une ÉTAPE influençable d'une CASCADE séquentielle (bilan de nuit, journée de voyage…). Le `kind`
 * détermine la CONSÉQUENCE (appliée à la validation par `applierDe(kind)`, cf. noyau/cascade.ts) ;
 * le jet lui-même est kind-agnostique (Test de `base`+difficulté sur `target`). `meta` porte les
 * paramètres sérialisables de la conséquence (ex. `days`, `count`) — PAS de closure (coop : le pending
 * est snapshoté/transmis). Une étape SANS `target` est un simple passage (rare).
 *
 * Étend `RollParticipant` : une étape MONO est le jet d'un porteur, avec les mêmes drapeaux d'influence
 * qu'une rangée, SAUF `interactive` (#1262 V2 L4) : un slot d'étape est passif quand son jet est POSÉ et que
 * son porteur n'est pas SURFACÉ (`surfaceDesJets.surfaceOf`), définition DÉRIVÉE que nul producteur ne déclare. La
 * surface d'une étape se décide par sa POSSESSION (`modalArbiter`) et son INTERACTION (`stepInteraction`).
 * Les RANGÉES gardent le leur (`BatchParticipant`, homonyme mais autre champ : il dit qui JOUE, et
 * c'est `surfaceRow` qui le pose).
 */
interface CascadeStepCore extends Omit<RollParticipant, 'interactive'> {
  /** Sous-titre de l'étape — CHAMP PILOTE du murage du texte joueur (#1318 V8a₀). RESSERRÉ ici et non
   *  sur `RollParticipant` : la marque entre par l'ÉTAPE de cascade, pas par toutes les rangées de tous
   *  les flux multi d'un coup.
   *
   *  LE MURAGE EST AUX PORTES : la voie canonique passe par les 6 constructeurs du seam (`rollSeam` :
   *  `monoStep`/`tableStep`/`choiceStep`/`quantityStep`/`displayStep`/`bandStep`), dont le
   *  `label` des SPECS est marqué lui aussi : la marque est exigée EN AMONT, au paramètre, et le cast
   *  interne `as BuiltCascadeStep` ne blanchit aucun libellé. Restent murés par le lint les deux voies de
   *  CONTENEUR (`Object.assign` sur une étape, `x as CascadeStep`).
   *
   *  `PlayerText` ne sort que de ses minteurs (leur liste : en-tête de `i18n/playerText.ts`) — un
   *  littéral ne s'y pose pas ; le cliquet `player-text-ratchet.test.ts` reste en tripwire. */
  label?: PlayerText;
  /** Genre de l'étape : clé de la table `appliers` (`GenreDEtape`), ou genre que l'hôte ou le jet traite
   *  (`GenreHote`). */
  kind: GenreDeCascade;
  /** Héros qui lance (résolu via `actorIn`). Absent → étape de groupe (rare). */
  actorId?: string;
  icon?: IconId;
  /** Étape de GROUPE (action collective : enfoncer une porte à plusieurs) — l'arbitre coop lui donne
   *  l'owner '*' (chacun pilote ses héros) au lieu de `actorId`. Absent sur les autres `kind` → repli sur `actorId` (identique à aujourd'hui). */
  groupOwner?: boolean;
  /** Le combattant dont le siège joue l'étape, quand personne ne tient ses porteurs : le patient d'un PNJ soigneur, le barreur
   *  d'un équipage de PNJ. */
  decideur?: string;
  /** L'étape garde sa fenêtre en cadence rapide, ses réglages au joueur : le soin de l'infirmerie. */
  aLaMain?: true;
  /** La scène où la conséquence de l'étape se joue (`worldStep`) : la séquence parquée derrière elle ne reprend pas hors
   *  de cette scène, ses étapes restantes tombent (`resumeSuspendedCascade`). #4115 */
  sceneDeLEtape?: Scene['id'];
  /** Étape tenue par le siège MONDE (#275 Décision 3 — désertion, Moral, périls sans acteur unique, Test
   *  d'un navire ; posée par `worldStep`, `monoStep` porteur `monde`, `displayStep`, `tableStep`) : aucun `actorId`, l'arbitre route l'owner au siège du monde
   *  (`sieges.seatOwns` via le sentinel `WORLD_STEP_OWNER`). */
  worldOwner?: boolean;
  /** Le nom de ce qui jette au siège MONDE sans fiche : un navire (MDG 54 l.59), une armée (ADE II 29 l.11), un artisan. */
  porteurDuMonde?: string;
  /** Étape de COUTURE (`etapesSansTest.coutureStep`) : aucun appel de la partie ne rend la main dessus
   *  (`cascade.franchirLesEtapesSansSiege`). MyEdO/game#7557 */
  couture?: true;
  /** Les membres qui peuvent jeter le Test de groupe de l'étape, quand plus d'un peut y participer, le porteur `actorId`
   *  étant l'un d'eux : les joueurs retiennent les participants par le réglage `participants`. Absent d'un Test à
   *  `voies`, dont les candidats sont ceux de sa voie retenue (`candidatsDeLEtape`). #6561 */
  candidats?: CandidatDuTest[];
  /** La voie retenue du Test de groupe à `voies` de l'étape : les joueurs la règlent (réglage `voie`). LDB 12 l.195 ;
   *  EDOC 050 l.9 */
  voie?: IdDeVoie;
  /** Chaque voie du Test de groupe de l'étape qu'au moins un membre peut tenter, quand plus d'une le peut : ses candidats
   *  sur cette seule voie et l'équipe que la porte y propose (`candidatsDuTest`). LDB 12 l.195 ; EDOC 050 l.9 */
  voies?: Record<IdDeVoie, { candidats: CandidatDuTest[]; equipe: string[] }>;
  /** Le Soutien que reçoit le porteur d'un Test de groupe, ses aidants nommés : les participants retenus le remplacent avec la ligne.
   *  LDB 12 l.187-200 ; #6561 */
  support?: SupportDetail;
  /** Libellé du Test affiché (« Résistance », « Calme », « Survie en extérieur »…) — la COMPÉTENCE
   *  lancée, pas la situation. LIÉ À `target` par le TYPE (cf. `CascadeStep` en fin d'interface) : une
   *  étape qui lance en porte un, une étape sans jet n'en porte pas. */
  rollLabel?: string;
  /** CONTEXTE du Test de l'étape (LDB 12 l.42), déclaré par son producteur (Psychologie, péril des eaux)
   *  — lu par l'inversion, qui n'offre une source qu'au Test que son passage vise. */
  contexte?: ContexteDeTest;
  /** Le Trait Psychologique que le Test de l'étape résiste (`rollStep`). CRB 028 l.220 */
  psych?: string;
  /** Le Statut de qui jette le Test adverse, et la Compétence de ce Test (`JetDeTest`). DSLF 024 l.27 */
  vsStatus?: Status;
  competenceAdverse?: string;
  /** L'autre partie du Test (`JetDeTest.autrePartie`). LDB 43 l.204 */
  autrePartie?: string;
  /** Les Groupes de l'interlocuteur, et l'État que la réussite retire (`JetDeTest`). DPG 34 l.249 ; LDB 48 l.351 */
  vsGroups?: readonly string[];
  etat?: string;
  /** Le sens que le Test sollicite, et les Groupes de la source du Trait Psychologique qu'il résiste (`JetDeTest`). LDB 10 l.1045, l.1073 */
  sense?: PairedSense;
  psychGroups?: readonly string[];
  /** Le Test de l'étape défend son porteur (`JetDeTest.enDefense`). CRB 036 l.175 */
  enDefense?: true;
  /** Le DR exigé du Test de l'étape (`FlowTest.requireSL`), lu par la suite (`auDRRequis`) ; le verdict du d100 reste
   *  l'issue du jet. LDB 12 l.92-94 ; ZI 13 l.51 */
  requireSL?: number;
  /** L'outil du jeteur (uid), qu'une Maladresse peut casser, et les lignes de DR qu'il ajoute au Test raté au DR exigé
   *  (`drDuJetDeCascade`). LDB 60 l.22, l.50, l.58 */
  itemUid?: string;
  drSiRate?: LigneDeDR[];
  /** ENJEU de l'étape (#331/#1117) : ce que le jet met en jeu — une RÉFÉRENCE de donnée (`StakeRef` :
   *  clé de dataset + valeurs calculées), JAMAIS un texte. Le résolveur UNIQUE (`resolveStake`) rend
   *  le texte ET la fiche de règle au moment de l'affichage : un producteur ne peut ni écrire l'enjeu
   *  ni nommer sa règle (arbitrage Z5 appliqué à sa propre zone). */
  stake?: StakeRef;
  /** Fiche de RÈGLE d'une étape SANS enjeu (choix de voie : la règle encadre le choix, aucun jet n'est
   *  encore mis en jeu). Une étape POURVUE d'un `stake` dérive sa règle du dataset — jamais ici. */
  stakeRule?: { category: string; id: string };
  /** Niveau de Compétence NU du Test (`skillBaseValue`, `LDB 09 l.17`) — affichage ET grandeur du
   *  départage à DR égal (`LDB 12 l.160`, `engine/testOppose.openValues`). CONTRAT UNIQUE : tout producteur
   *  d'étape (porte du seam `rollSeam.buildMonoStep` comme flux qui bâtit ses étapes à la main) y pose
   *  la NUE par l'accesseur, jamais une valeur fondue ni une soustraction ; les modificateurs — États,
   *  Encombrement, passifs, SOUTIEN (`soutienMod`) — vivent en lignes NOMMÉES de `mods`, et la
   *  Difficulté dans `difficulty`. La CIBLE (`target`), elle, dérive de la valeur fondue. */
  base?: number;
  /** La Difficulté que les circonstances composent quand elle n'est aucun cran de l'échelle, et ce qui la compose
   *  (`RollLineParts`). LDB 14 l.89-94 */
  difficultyCombined?: number;
  difficultyParts?: ModLine[];
  /** Modificateurs circonstanciels NOMMÉS de la ligne (compris dans `target`) — un malus RAW qui n'est
   *  PAS une Difficulté (dérive MSRC 28 l.22, hors de contrôle l.25, −5 cumulatif du redressement l.24)
   *  se nomme ICI : aucun +N anonyme dans la cible. La Difficulté, elle, voyage dans `difficulty`. */
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  /** Cible EFFECTIVE (difficulté déjà appliquée → Test « +0 » sur `target`). Absent → étape sans jet. */
  target?: number;
  /** ÉCRÊTAGE réellement subi par `target` aux bornes de `TestPolicy` (`engine/tests.clampTarget`) —
   *  une base SOUTENUE peut dépasser le plafond, et l'écart doit se NOMMER (« plafond 99 ») au lieu
   *  d'être avoué « autres » par le réconciliateur de `RollLine`. Mesuré à la construction. */
  clamped?: number;
  /** Le dé de l'étape, ou l'issue CONSTANTE d'une ligne que son porteur ne peut pas tenter (`EchecSansJet`,
   *  posée par `monoStep` depuis `rollStep` avec `refus`) : l'étape mono est le cas N=0 d'une bande. */
  result?: CascadeRoll | EchecSansJet | null;
  /** Refus NOMMÉ d'une ligne non tentable (LDB 09 l.30) — présent ssi `result` est `EchecSansJet`. */
  refus?: RefusNonTentable;
  /** Étape à TABLE (#942 L2) : un TIRAGE SUR TABLEAU est l'interaction `'table'` — le dé de l'étape se
   *  jette sur `table.tableId` (lecteur `tableStepDef`), `rollTableStep` pose `table.result` (dé
   *  naturel + dé effectif + id de ligne + lignes). Résolue → l'étape s'affiche comme les autres
   *  (rangée `TableRollLine` + lignes de l'entrée). Une étape peut porter `table` ET `reveal` (charge
   *  riche du Critique) : la déclaration du tirage et son rendu détaillé sont deux choses. */
  table?: CascadeTableDecl;
  /** Étape à DÉ NU (#1508) : un TIRAGE dont le TOTAL est la conséquence (hauteur d'une chute, unités
   *  d'une amputation, magnitude d'un effet, distance d'une dispersion) est l'interaction `'de'` —
   *  MÊME dé, MÊME pose, MÊME rangée qu'une table, sans lecture en table. `roulerDe` pose `de.result`
   *  (dé naturel + total). Le porteur du dé est UNIQUE sur l'étape : `de` et `table` sont deux
   *  LECTURES du même geste, jamais deux dés à jeter dans la même fenêtre. */
  de?: CascadeDeDecl;
  /** PROVENANCE du dé de cette étape : SAISI par le joueur (option de confort « Dés fixés »,
   *  `engine/fixedDie.ts`) et non tiré. Écrit par la fabrique de flux (`commit(..,{fixed:true})`) pour une
   *  étape-JET (flux `cascade`) comme pour une étape à TABLE ou à dé nu (flux `cascadeTirage`). Lu par la
   *  rangée (`RollRow.fixedMark`) et par le marquage du journal (`fixedDieMark.slotFixed`, qui parcourt
   *  les `participants` des slots ouverts). */
  fixed?: boolean;
  /** Paramètres sérialisables de la conséquence (jamais de closure — coop) ; cf. `CascadeStepMeta`
   *  (primitives + Flows `onSuccess`/`onFail` de l'étape générique `testDeclenche`). */
  meta?: CascadeStepMeta;
  /** Étape déjà validée (conséquence appliquée). */
  committed?: boolean;
  /** L'étape reste due quand on quitte le combat où elle s'est ouverte (`dropBattleSequences`). */
  survitAuCombat?: true;
  /** L'étape se joue quand rien d'autre n'attend dans sa séquence : ce qui y entre passe devant, et une troncature la garde
   *  (`cascade.enFinDeSequence`). LDB 17 l.32 : ce qu'un coup laisse se tranche avant elle. */
  attendLaFin?: true;
  /** L'étape s'annule avant son dé (`annulerLEtapeCourante`) : elle se valide sans jet, ce que son applier lit,
   *  et les étapes de `remplacement` prennent sa place. `par` : qui a déclaré la bande ; son siège seul l'annule et la règle,
   *  quels que soient ses porteurs. */
  annulable?: { remplacement?: readonly CascadeStep[]; par?: string };
  /** L'étape d'affichage attend qu'un réglage engage ce dont elle vit (`acteDeSoin.soinAEngager`) : elle ne se valide pas,
   *  elle se règle ou s'annule. */
  aEngager?: true;
  /** Les dés du monde tombés ensemble (`etalLotFlow`), chacun reposable (flux `lotDeDes`) tant que l'étape est courante. */
  lot?: LotDeDes;
  /** Conséquence appliquée à la validation (journal) — gardée pour rester lisible dans la pile.
   *  Ligne STRUCTURÉE (#349) : `RecapLine[]`. */
  outcome?: RecapLine[];
  /** Les faits appliqués dont `outcome` est la lecture (#4574), posés avec lui à la validation. */
  faits?: FaitApplique[];
  /** Charge RICHE d'une étape d'affichage (Coup Critique, entretien de Round, mutation, effet
   *  d'auteur, entrée de zone) — rendue par un panneau partagé, routé par `kind`. */
  reveal?: RevealEntry;
  /** Étape de CHOIX « déviation » (folding P3a) : porte le Critique pré-tiré + le contexte d'attaque
   *  (JSON-sérialisable) ; l'applier appelle `resolveDeviation(step.deviation, chosen)`. */
  deviation?: PendingDeviation;
  /** Étape à TABLE « sévérité du Critique » (#942 L4) : le d100 de la table de Blessures est resté à
   *  poser ; l'applier construit le Critique sur le dé posé et rejoue `applyAttackResult`. */
  critSeverity?: PendingCritSeverity;
  /** Étape de CHOIX « réponse à la Blessure critique » : la sévérité qui se tire ensuite. ADE3 84 l.11 */
  severiteAReposer?: SeveriteAReposer;
  /** Étape de SAUVEGARDE « 1d10 ≥ Indice » (#1508) : les seuils restants + la suite du coup suspendu.
   *  L'applier lit le dé (`seuilAtteint`) puis RÉ-ENTRE dans le site d'origine — patron de
   *  `critSeverity`, dont la charge rejoue `applyAttackResult` avec le Critique construit. */
  wardSave?: PendingWardSave;
  /** Étape d'ABSORPTION : l'objet qui retranche son dé des Blessures du coup, et la suite de ce coup, que l'applier
   *  ré-entre. ADE II 21 l.479 */
  absorption?: PendingAbsorption;
  /** Étape de la GRAPPE de dés d'une CASSE D'ARME (#1508 T3b-4) — Sauvegarde Solide (étape à DÉ lu en
   *  SEUIL) ou table des Incidents par Salve (étape à TABLE) : même charge pour les deux lectures, et
   *  l'applier ré-entre dans `applyOups`/`applyBladeTrap` avec le dé tombé — patron `wardSave`. */
  casse?: PendingCasseDArme;
  /** Étapes à TABLE de la MUTATION de Corruption (#942 L5) : les d100 des tirages chaînés (nature →
   *  Tableau → sous-table) sont restés à poser ; l'applier de chaque étape lit le dé posé, INSÈRE
   *  l'étape suivante s'il en reste une, et applique la mutation au dernier niveau. */
  mutation?: PendingMutationStep;
  /** Étape à TABLE de l'INCANTATION IMPARFAITE / Colère des dieux (#942 L6) : le d100 de la table est
   *  resté à poser ; l'applier lit le dé posé, INSÈRE l'étape de la relance prescrite s'il y en a une
   *  (LDB 46 l.56-57), et applique le contrecoup sur une ligne terminale. */
  incantationImparfaite?: PendingMiscastStep;
  /** Étape de CHOIX « piège-lame » (folding P3b) : contexte du Test opposé ; l'applier appelle
   *  `resolveBladeTrap(step.piegeLame, chosen === 'piege')`. */
  piegeLame?: PendingBladeTrap;
  /** Étape de CHOIX « deux jets, en garder un » (`etapesATable.gardeDeDeuxJets`) : l'étape doublée et ses deux jets
   *  tirés au montage ; l'applier insère l'étape doublée au jet gardé (`chosen`). MSRC 61 l.181 */
  deuxJets?: PendingDeuxJets;
  /** Étape de DÉS d'une ligne de DR (`LigneDeDR.auDe`) : le Test qui les a fait lancer, que l'applier rend à la séquence
   *  avec leur total. EDO 21 l.25 */
  testRetenu?: PendingTestRetenu;
  /** Étape de REPRISE « fuite » (LDB 15 l.68) : le coup dans le dos a SUSPENDU son application (choix
   *  de Déviation Critique du fuyard) ; une fois le Critique tranché, l'applier `mouvementDeFuite` complète la
   *  fuite (États Brisés + libération des Engagements + budget de Course) — jamais avant. */
  fuite?: { moverId: string; foeId: string; broken: number };
  /** DÉCLARATION d'une BANDE de Psychologie À LA RENCONTRE (LDB 21) : l'entrée de règle mise en jeu
   *  — type psy + source + cible + Indice — face à laquelle les héros appelés à l'entrée de scène sont
   *  les RANGÉES (`participants`, `aggregate:'none'`). L'applier 'psychologieDeRencontre' pose le `psychState`
   *  RANGÉE PAR RANGÉE ; Détermination (LDB 17 l.59) jouée par rangée (`BatchParticipant.immune`). */
  psychologieDeRencontre?: { kind: string; sourceId: string; sourceName: PlayerText; indice: number; cible?: CiblePsy } & Pick<Extract<Effect, { type: 'inflictPsychology' }>, 'difficulty' | 'echec'>;
  /** DÉCLARATION d'une BANDE de Psychologie EN COMBAT (LDB 21) : l'entrée de règle mise en jeu — type
   *  psy + source + cause + cible + Indice — face à laquelle les héros appelés sont les RANGÉES
   *  (`participants`, `aggregate:'none'`), et le Round que sa passe concerne (`round`, repère de
   *  `lastTestRound`). Moments : LDB 21 l.9, l.19, l.25, l.39, l.48. Le DR déjà cumulé (`extendedDrDone`)
   *  et l'allègement Sans Peur (`meta.sansPeur`) vivent PAR RANGÉE.
   *  Distinct d'`psychologieDeRencontre` (simple) car la Peur de combat est ÉTENDUE. Détermination = immunité
   *  (LDB 17 l.59), jouée par rangée (`BatchParticipant.immune`). */
  psychologieDeCombat?: { kind: string; sourceId: string; cause?: Id<'action'>; sourceName: PlayerText; indice: number; cible?: CiblePsy; round: number };
  /** Étape « choix » : options présentées au joueur (l'option retenue pilote la conséquence). Leur
   *  `label` est du TEXTE JOUEUR marqué (#1318 V8a₁), comme celui de l'étape qui les porte. `refus` =
   *  la CAUSE d'indisponibilité de CETTE option (coût d'Avantage hors de portée…), rendue au survol/
   *  focus/tap par `OptionChooser`/`GatedAction` — jamais en texte inline (arbitrage 2026-08-24). `exige` = le Test que l'option coûte ;
   *  `commune` = ce que le groupe en paiera.
   *  `rangee` = la fiche de Codex dont la prose suit le libellé. MyEdO/game#6769 */
  options?: { key: string; label: PlayerText; rangee?: CodexTarget; detail?: string; exige?: string; refus?: RaisonDuRefus; commune?: DepenseCommune }[];
  /** Option retenue (clé) — analogue de `result` pour une étape « choix ». */
  chosen?: string;
  /** Clé consommée par `runCascadeImmediate` (résolution immédiate) SEUL — SANS elle, une cascade
   *  immédiate s'arrête PENDANTE sur ce choix (#351) ; « Tout résoudre » (`resolveRemainingCascade`)
   *  s'arrête TOUJOURS sur un choix depuis 249e931f, ignore ce champ. */
  defaultChoice?: string;
  /** Étape « quantité » (6ᵉ interaction, #1279 Sf) : SAISIE NUMÉRIQUE BORNÉE — le joueur pose un
   *  NOMBRE entre `min` et `max` (pas `step`, défaut 1). Elle existe parce qu'une décision à plage
   *  large n'est pas une décision à options : « autant de points que vous le souhaitez, entre 1 et
   *  100 » (`NADJ 62 l.7`) sort en 100 boutons, complet et illisible. GÉNÉRIQUE : la plage est
   *  DÉCLARÉE par l'étape, aucun domaine n'est nommé ici. `unit` (pluriel, affichage) nomme ce qui se
   *  compte quand ce n'est pas évident. */
  quantity?: { min: number; max: number; step?: number; unit?: string };
  /** Nombre posé — analogue de `chosen` pour une étape « quantité ». Le mint (`rollSeam.quantityStep`)
   *  le pose À LA CONSTRUCTION à sa valeur d'ouverture : un compteur n'a pas d'état « vide », et une
   *  étape prête d'emblée reste jouable en résolution immédiate sans second champ de défaut. */
  amount?: number;
  /** SECONDE LECTURE du MÊME dé (Test combiné, `LDB 12 l.202-208`) — cf. `CascadeSecondRead`. */
  second?: CascadeSecondRead;
  /** Étape À PARTICIPANTS (batch multi, seam de jet #275 Décision 4 cran 1) : UNE rangée par
   *  contributeur GÉNÉRIQUE (`BatchParticipant`, résolu via le flux `cascadeEnBande`), influençable
   *  INDÉPENDAMMENT. Prête quand tous les participants INTERACTIFS ont `result` (`stepReady`) ;
   *  `commitStep` agrège alors (`aggregate`, défaut `summed-dr` ; `'none'` = jets INDÉPENDANTS, RIEN
   *  d'agrégé, #351) dans `step.result` avant d'invoquer l'applier — l'applier lit `step.result` comme
   *  une étape mono, kind-agnostique (sauf `'none'` : chaque `participants[i].result`). `target`/`base` de
   *  l'ÉTAPE restent absents (le jet vit sur chaque participant). Les paramètres de la formule d'agrégat
   *  (`aggregateFlatDR`/`aggregateCapTo`/`aggregateOpposeSl`) sont posés en `meta` NEUTRE à la
   *  construction par le flux propriétaire (le naval y verse Moral/Manque de bras/sabotage déjà chiffrés). */
  participants?: BatchParticipant[];
  /** Agrégation de `participants` (défaut `summed-dr`, Test d'équipage MDG 72 l.9 ; `'none'` = jets
   *  indépendants, #351). */
  aggregate?: CascadeAggregate;
  /** MÉMO du PLI post-dé de CETTE étape, keyé par la valeur du dé (`cascade.tableStepResolved`) : ce que
   *  le `kind` a dérivé la PREMIÈRE fois que ce dé est tombé sur cette étape. Existe parce qu'un pli peut
   *  être IMPUR (la sévérité d'un Critique consomme du RNG) : sans mémo, re-poser le MÊME dé rendrait une
   *  AUTRE conséquence. Porté par l'ÉTAPE (jamais un cache global) — il naît et meurt avec elle, et
   *  survit au snapshot JSON (sauvegarde, coop) comme le reste de l'étape. */
  foldMemo?: Record<string, CascadeStep>;
}

export type CascadeStepBase = CascadeStepCore & LectureDuDe;

/** Étape qui LANCE un dé : `target` (cible effective) et `rollLabel` (compétence lancée) vont
 *  ENSEMBLE — la ligne de jet a besoin des deux (`RollLine`, contrat d'affichage `docs/ajouter-un-flux-de-jet.md`). */
export type CascadeRollStep = CascadeStepCore & { target: number; rollLabel: string } & (
  /** CE QUE TESTE l'étape, Compétence, Caractéristique ou Puissance d'une armée (`CeQueTeste`, #4848), et à quelle Difficulté : son jet le nomme, l'inversion
   *  (Talent, jeton) le lit, comme `BatchParticipant.teste`. Un pourcentage pur (`'seuil'`) n'est pas un Test : son
   *  libellé nomme ce qui se joue. */
  | (Extract<LectureDuDe, { evaluation?: 'test' }> & { teste: CeQueTeste; difficulty: Difficulty })
  | (Extract<LectureDuDe, { evaluation: 'seuil' }> & { teste?: undefined; label: PlayerText }));

/** Étape qui lance un dé LU EN TEST (`LectureDuDe` `'test'`, LDB 12 l.28). */
export type CascadeTestStep = Extract<CascadeRollStep, { evaluation?: 'test' }>;
