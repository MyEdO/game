/**
 * CASCADE séquentielle influençable — cœur générique (régime choisi par l'utilisateur pour les jets
 * de NUIT et de VOYAGE : un jet à la suite de l'autre, chacun influençable par la Chance/Résilience/
 * Pacte, AVANT que sa conséquence ne soit validée). Cf. docs/superpowers/specs/2026-06-14-multi-roll-
 * modal-design.md, Étape 3.
 *
 * Le JET d'une étape est kind-agnostique (Test « +0 » sur `step.target`, géré par `FLOWS.cascade`).
 * La CONSÉQUENCE d'une étape dépend de son `kind` et vit dans la table des appliers (`applierDe`, code,
 * identique hôte/invité — jamais une closure dans le pending, qui est snapshoté/transmis en coop).
 * Une conséquence peut INSÉRER des étapes suivantes (dépendance : un abri réussi réduit le nombre de
 * jets d'Exposition des campeurs).
 *
 * Deux pilotes du MÊME plan d'étapes (zéro duplication de la logique de conséquence) :
 *  - INTERACTIF (`advanceCascade` au fil de la fenêtre de la cascade) — nuit d'une journée, halte ;
 *  - IMMÉDIAT (`runCascadeImmediate`) — repos de plusieurs jours, reprise auto, triche de recette :
 *    on lance chaque étape (RNG, sans influence) et on applique sa conséquence, sans modale.
 */
import { aggregateBatchStep } from './agregatDeBande';
import { t } from '../i18n';
import { stepInteraction } from './interactionDEtape';
import type { PlayerText } from '../i18n/playerText';
import type { IconId } from '../data/schemas/icons';
import { catalogueDu } from '../engine/catalogueDu';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Applique, FaitApplique } from '../engine/faits';
import { garderLesFichesDesPnj } from './combatPlacement';
import type { IdDeVoie } from './designations';
import { type Combatant } from '../engine/types';
import type { CascadeStep, PendingCascade, RowSurface, BatchParticipant } from './pendings/cascade';
import type { Cloture, Suite } from './pendings/cloture';
import type { PendingBase } from './fluxDeJet/contrat';
import { refuserGeste } from './refusVisible';
import type { BuiltCascadeStep } from './stepBrand';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { avecLesRangeesDe } from './bandes';
import { avecLaLigneDe, candidatsDeLEtape, composerLeJet, participantsDuJet } from './jetDeGroupe';
import { libelleDuTeste } from './rollSeam';
import { surfaceDeLEtapeA, deNuDOffice } from './surfaceDesJets';
import { defautInterne } from '../lib/defautInterne';
import { garanti } from '../lib/garanti';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { attaqueOrpheline } from './etapeDAttaque';
import { avecLIncantation, ciblesDesLancements, incantationDeLEtape, incantationOrpheline } from './etapeDIncantation';
import { recapDe, type RecapLine } from './recapLine';
import { inBattleId, porteurParId } from './monde/combatants';
import { voileDuLieu } from './meteoDuLieu';
import { drDuChefDeGuerreEnVue } from './monde/commandTeam';
import { touchActors } from './combatOrParty';
import { estJete, type JetDeTest } from '../engine/tests';
import { issueDeTest } from '../engine/issueDeTest';
import { type AuteurDuGeste, journaliser } from './combatLog';
import { tablesPosees } from './tablesPosees';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { MAIN_RENDUE, type SignalDeSuite } from './effets/marche';
import { rendreALEquipage } from './effets/equipage';
import { tenuParUnHumain } from './sieges';
import { voyageursDuMeta } from './voyageursDuTrajet';
import { noterAuProcesVerbal } from './voyageCadence';
import { faitsDe } from '../engine/faits';
import {
  assertBandeDeclarePossession,
  assertDejaDitesPorteSesLignes,
  assertIdsUniques,
  type BornesDuFragment,
  collecterSousFenetre,
  compteurDeSequence,
  enFinDeSequence,
  fenetreInsertion,
  fenetrePour,
  fusionnerLesBornes,
  idDeLEtapeEnValidation,
  jointe,
  poserLaFenetreDInsertion,
} from './sequenceOuverte';
import {
  deStepResolved,
  ecrireLesTirages,
  etapeJetee,
  issueEntiere,
  jetDeLaRangee,
  jetDeLEtape,
  stepReady,
  unwitnessedTraceLines,
} from './jetDeLEtape';
import { deNuJete, liveTableDecl, tableStepDef, tableStepResolved, tirageDeTable } from './tableDEtape';
import { elanDeLEtape } from './combat/elanDeLOppose';
import { refermer } from './stateFields';

/**
 * Conséquence d'une étape, appliquée à la VALIDATION. Mute le héros (via get/set), renvoie ce qu'il a
 * appliqué (`applique`, #295 Lot 0, #4574) et d'éventuelles étapes à INSÉRER juste après
 * l'étape courante (dépendance). Vit dans les tables du jeu — pas dans le pending (coop). `step.result` est
 * garanti non-null si `step.target != null`. `ctx` donne les étapes DÉJÀ jouées
 * (`ctx.steps[0..index-1]` committées) : une escalade cumulative (Exposition au froid : 1ᵉʳ échec →
 * −10 CT/Ag/Dex, 2ᵉ → reste, 3ᵉ → Blessures) lit le nombre d'échecs précédents de CE héros — c'est
 * cette dépendance qui rend la séquence séquentielle.
 *
 * `hero` : le porteur de l'étape (`step.actorId`), lu par `porteurParId` comme sa possession et sa surface (#1426).
 *
 * `applique` (`Applique` : ses entrées de journal et ses faits : la conséquence, jamais le jet que sa rangée dit, `cascade-consequence-guard.test.ts`) est la SEULE voie de dénouement,
 * écrite par le seul goulot `commitStep` — aucun canal de chaîne libre n'existe dans ce type, le compilateur interdit
 * toute réapparition.
 *
 * `insert` est MURÉ (#1262 V2) : une étape insérée porte la marque `BuiltCascadeStep`, donc elle sort
 * d'un constructeur de la porte (`rollSeam`/`revealStep`) — un littéral d'étape monté à la main dans
 * une conséquence ne compile pas. C'est le second canal d'entrée d'étapes du moteur, après la file
 * (`openSequence`) : les deux sont fermés par le type.
 *
 * `stopSequence` (#1426) — LE VERBE SYMÉTRIQUE D'`insert` : la conséquence a repris la main sur la
 * suite du monde (un péril d'auteur ouvre un combat, une transition de scène), et les étapes qui
 * RESTAIENT n'ont plus lieu d'être. Le séquenceur TRONQUE alors la séquence à l'étape courante, au
 * goulot UNIQUE (`commitStep`) que partagent les trois pilotes.
 *
 * C'est la troncature — et non l'ouverture du combat — qui garantit la PARITÉ DE FLUX RNG avec la
 * boucle `for … break` qu'elle remplace : sans elle, les périls suivants rejoueraient leurs dés
 * (au retour du combat pour le pilote interactif, immédiatement pour les deux autres), là où la
 * boucle d'origine sortait sans les tirer.
 *
 * `dejaDites` : l'applier DÉCLARE avoir déjà écrit les entrées de son `applique` au journal, par la voie unique
 * (`journaliser`), et le goulot ne les ré-écrit pas — elles restent AFFICHÉES sur l'étape (`outcome`).
 * Il EXIGE des lignes à désigner (`assertDejaDitesPorteSesLignes`).
 * La classe : un applier qui déclenche LUI-MÊME une continuation écrivante (une reprise) doit dire ce
 * que son dé a DÉCIDÉ avant ce que la continuation en FAIT ; le goulot, qui journalise après l'applier,
 * arriverait derrière. Sépare « affiché sur l'étape » de « journalisé », sans second canal de texte.
 *
 * `suite` : la suite que le goulot joue À LA PLACE de celle de l'étape (`meta.apresSuite`). `nombreDAttaquesSubies` rend
 * une suite vide : il a remis la sienne à la série qu'il ouvre (`SerieSubie.apresSuite`, jouée par `fermerLaSerieSubie`),
 * dont aucun dé ne porte de suite. `operationsDe` rend la sienne au fait de la touche que ses ops ont écrite.
 *
 * `faitsDesEtapesValidees` : les faits que l'application de l'étape a produits pour des étapes DÉJÀ validées de la
 * séquence, par id ; chacune les reçoit au commit. Un seul cas réel : la reprise d'une fenêtre de Blessure critique
 * applique aussi les Blessures subies aux fenêtres d'avant, validées sans rien appliquer (#4574).
 */
export type CascadeApplier = (
  get: Get,
  set: Set,
  step: CascadeStep,
  hero: Combatant | undefined,
  ctx: { steps: CascadeStep[]; index: number },
) => {
  applique?: Applique; dejaDites?: true; insert?: readonly BuiltCascadeStep[]; stopSequence?: true; suite?: Suite;
  faitsDesEtapesValidees?: Readonly<Record<string, FaitApplique[]>>;
} | void;

/** La conséquence d'un `kind`, lue aux tables posées (`TablesDuJeu.appliers`). L'affichage de
 *  l'issue de modale a pour source UNIQUE l'`Applique` de l'applier (#295 Lot 2 : sans entrée, la rangée ✓/✗ ±DR
 *  porte alors seule le verdict), sans repli de secours. Ajouter un kind ne touche JAMAIS l'UI. */
export function applierDe(kind: string): CascadeApplier | undefined {
  return tablesPosees().appliers[kind];
}

/** La séquence de `purpose` qu'ouvrent les étapes `etapes`, la première prêtant son `label` et son `icon` à la fenêtre. */
const ouvrirSur = (get: Get, etapes: CascadeStep[], purpose: PendingCascade['purpose']): PendingCascade =>
  poserLeCurseur(get, { title: etapes[0].label ?? t('fenetre.consequences'), icon: etapes[0].icon ?? 'action/attaquer', purpose, cursor: 0, participants: etapes, seq: etapes.length });

/** La séquence `same` et les `etapes` qui s'y ajoutent, le curseur posé sur l'étape qui y arrive. */
function ajouterALaSequence(get: Get, same: PendingCascade, etapes: readonly CascadeStep[]): PendingCascade {
  const participants = enFinDeSequence([...same.participants, ...etapes], same.cursor);
  return poserLeCurseur(get, { ...same, participants }, participants[same.cursor] !== same.participants[same.cursor]);
}

/** Pousse UNE étape déjà formée dans la séquence de `purpose` (doctrine du slot ci-dessus). Quand
 *  l'étape OUVRE la séquence, elle PRÊTE son `label`/`icon` au titre de la fenêtre (« Surprise »,
 *  « Imparfaite »…) — la situation qui l'a ouverte est le titre juste ; repli générique
 *  « Conséquences » si l'étape n'en porte pas. La variante FABRIQUE reçoit le COMPTEUR MONOTONE de la
 *  séquence (`PendingCascade.seq`), d'où elle dérive un id unique — jamais la longueur du tableau, qui
 *  recule à chaque troncature. SOURCE UNIQUE de l'append d'une étape (`pushCombatStep`
 *  = `pushStep(…, 'combat')`, `pushReveal` route par ici TOUTE révélation, #942 L8).
 *
 *  `purpose` accepte une FONCTION de l'état : un appelant qui n'a que `set` (les sites de conséquence
 *  d'attaque n'ont pas tous le `get`) doit pouvoir choisir sa séquence d'accueil SUR l'état — elle est
 *  alors évaluée DANS le même `set` atomique que l'append, donc sur l'état qui reçoit l'étape.
 *
 *  La FABRIQUE peut rendre `undefined` : un constructeur de la porte qui REFUSE sa déclaration
 *  (`jetMonte.refusePorte`) n'a aucune étape à donner, et l'index d'append n'est connu qu'ici — sans
 *  cette sortie, l'appelant devrait mimer la doctrine du slot pour décider en amont.
 *
 *  PENDANT l'application d'une étape (#1508), la poussée n'écrit PAS dans le store : elle est collectée
 *  par la fenêtre d'insertion et fusionnée par `commitStep` sur le tableau du pilote, juste derrière
 *  l'étape courante. Le store reste la destination de toute poussée faite HORS application.
 *
 *  `avantLeCurseur` : hors application, l'étape prend la place du curseur, et celle qui y attendait la suit (la porte
 *  d'un geste qu'un jet ou une offre de la séquence tient, `infraction.ouvrirLaPorte`). MyEdO/game#7680
 *
 *  `joindre` : ce que l'étape fait, réunie à une étape qui attend déjà dans son accueil, `null` si elle ne s'y réunit pas ; elle ne
 *  prend alors aucun rang. MyEdO/game#7875
 *
 *  L'invariant de possession de bande (`assertBandeDeclarePossession`, ci-dessous) s'applique à l'APPEND
 *  comme à l'ouverture : une bande sans possession glissée par cette voie échapperait sinon à la garde. */
export function pushStep(set: Set, step: CascadeStep | ((index: number) => CascadeStep | undefined), purpose: PendingCascade['purpose'] | ((s: Jeu) => PendingCascade['purpose']), { avantLeCurseur, joindre }: { avantLeCurseur?: true; joindre?: (tenue: CascadeStep, neuve: CascadeStep) => CascadeStep | null } = {}): void {
  set((s) => {
    const p = typeof purpose === 'function' ? purpose(s) : purpose;
    const cur = s.pendingCascade;
    const same = cur && cur.purpose === p ? cur : null;
    const fenetre = fenetrePour(same, p);
    const compteur = compteurDeSequence(s, p);
    const st = typeof step === 'function' ? step(compteur) : step;
    if (!st) return {};
    assertBandeDeclarePossession([st]);
    const reunie = joindre && jointe(fenetre ? fenetre.inseres : same?.participants ?? [], fenetre ? 0 : same?.cursor ?? 0, st, joindre);
    if (reunie && fenetre) { fenetre.inseres = reunie; return {}; }
    if (reunie && same) return { pendingCascade: { ...same, participants: reunie } };
    assertIdsUniques([st], same?.participants ?? []);
    // PENDANT une application : COLLECTÉE, pas écrite — `commitStep` la fusionnera sur le tableau du
    // pilote (le store n'est pas l'hôte du tableau tant qu'une étape se valide).
    if (fenetre) { collecterSousFenetre(fenetre, [st]); return {}; }
    // L'append est une PORTE du curseur : une étape qui atterrit SOUS le curseur passe par le seam
    // (`poserLeCurseur`), comme à l'ouverture. `pushStep` n'a pas de `get` — l'état de CE `set` fait
    // office de lecture, il est celui qui reçoit l'étape.
    const g = (() => s) as Get;
    if (same && avantLeCurseur) return { pendingCascade: poserLeCurseur(g, { ...same, participants: [...same.participants.slice(0, same.cursor), st, ...same.participants.slice(same.cursor)], seq: compteur + 1 }) };
    // APPEND : le curseur ne bouge QUE s'il était en bilan (`cursor === participants.length`) — sinon
    // il reste posé sur l'étape en cours, et ce n'est pas une ARRIVÉE (cf. `franchirLesHotesOrphelins`).
    if (same) return { pendingCascade: ajouterALaSequence(g, { ...same, seq: compteur + 1 }, [st]) };
    const fresh = ouvrirSur(g, [st], p);
    // Slot occupé par un AUTRE purpose : on le SUSPEND (jamais un écrasement) — même `set` atomique
    // que `suspendActiveCascade`, dont `pushStep` n'a pas le `get`.
    return cur ? { pendingCascade: fresh, suspendedCascades: [...s.suspendedCascades, cur] } : { pendingCascade: fresh };
  });
}

/**
 * Ouvre une séquence interactive (≥ 1 étape influençable). Le curseur démarre sur la 1ʳᵉ étape.
 * Applique la DOCTRINE DU SLOT ci-dessus (append même purpose / suspension sinon) : aucun écrasement.
 * `restNights` du fragment déjà en place l'emporte (`??`) — un séjour multi-nuits porte SON compteur,
 * un fragment appendu ne le réécrit pas ; les bornes booléennes, elles, s'ADDITIONNENT (`||`).
 */
export function startCascade(
  get: Get,
  set: Set,
  opts: BornesDuFragment & { title: PlayerText; icon?: IconId; purpose: PendingCascade['purpose']; steps: CascadeStep[] },
): void {
  const { title, icon, purpose, steps, ...bornes } = opts;
  if (!steps.length) return;
  assertBandeDeclarePossession(steps);
  const cur = get().pendingCascade;
  const same = cur && cur.purpose === purpose ? cur : null;
  assertIdsUniques(steps, same?.participants ?? []);
  // PENDANT une application : même fenêtre, même compteur que `pushStep` — collectées, pas écrites.
  const fenetre = fenetrePour(same, purpose);
  if (fenetre) { collecterSousFenetre(fenetre, steps, bornes); return; }
  if (same) {
    // APPEND au fragment en place : le curseur en BILAN (`cursor === participants.length`) se retrouve
    // POSÉ sur la première étape appendue — même porte que l'ouverture (`poserLeCurseur`).
    set({
      pendingCascade: ajouterALaSequence(get, { ...same, ...fusionnerLesBornes(same, bornes), seq: same.seq + steps.length }, steps),
    });
    return;
  }
  if (cur) suspendActiveCascade(get, set);
  set({
    pendingCascade: poserLeCurseur(get, {
      title, icon, purpose, participants: steps, seq: steps.length, cursor: 0, ...bornes,
    }),
  });
}

/** L'issue entière (`issueEntiere`) de chaque Test joué de l'étape, sous le Péché d'avant sa conséquence, et l'épreuve du moteur de
 *  la coque sur laquelle il porte (`meta.hullId`, MDG 56 l.117), puis l'issue du Test figé qui s'y oppose
 *  (`OpposedFreeze.issueDuFige`) ; un pourcentage pur (`'seuil'`) n'est pas un Test. MSRC 56 l.9-15 ; LDB 12 l.160 ; LDB 17 l.81 ; LDB 40 l.36 */
function issuesDeLEtape(get: Get, step: CascadeStep): Cloture[] {
  const coqueId = step.meta?.hullId;
  const { catalogue } = get();
  const pecheDe = (actorId: string): number => porteurParId(get(), actorId)?.sinPoints ?? 0;
  const issueDe = (actorId: string, result: CascadeStep['result'], jet: JetDeTest, tue: boolean): Cloture[] =>
    (!result ? [] : [{
      verbe: 'issueDuTest', actorId, issue: issueDeTest(result, step.requireSL && !step.meta?.opposed ? { requis: step.requireSL } : { gagne: result.success, net: result.sl }, catalogue), de: estJete(result) ? result.roll : null, jet, peche: pecheDe(actorId),
      ...(tue ? { tue } : {}), ...(step.meta?.contrecoupJoue ? { contrecoupJoue: true as const } : {}), ...(estJete(result) && result.statuQuo ? { statuQuo: true as const } : step.meta?.opposed ? { oppose: result.success ? 'gagne' as const : 'perdu' as const } : {}),
    }, ...(coqueId !== undefined && jet.teste.skill && !tue && estJete(result) && !result.statuQuo
      ? [{ verbe: 'eprouverLeMoteur' as const, coqueId, teste: structuredClone(jet.teste.skill), reussi: result.success, sl: result.sl, roll: result.roll }] : [])]);
  if (stepInteraction(step) === 'batch') return (step.participants ?? []).flatMap((p) => issueDe(p.id, issueEntiere(p), jetDeLaRangee(p, catalogue), (step.meta?.issueTue ?? p.meta?.issueTue) === true));
  if (step.target == null || step.evaluation === 'seuil' || !step.actorId || step.meta?.opposeEnAttente) return [];
  const { result, meta } = step;
  const { attackerId, test, aT } = (estJete(result) && meta?.opposed?.issueDuFige && meta.opposed) || {};
  return [
    ...issueDe(step.actorId, issueEntiere(step), jetDeLEtape(step, catalogue), meta?.issueTue === true),
    ...(attackerId && test && aT && result ? [{
      verbe: 'issueDuTest' as const, actorId: attackerId, issue: issueDeTest(aT, { gagne: !result.success, net: aT.sl }, catalogue), de: aT.roll, jet: { porteur: attackerId, teste: test }, peche: pecheDe(attackerId),
      ...(meta?.issueTue === true ? { tue: true as const } : {}), ...(estJete(result) && result.statuQuo ? { statuQuo: true as const } : { oppose: result.success ? 'perdu' as const : 'gagne' as const }),
    }] : []),
  ];
}

/** LA conséquence d'une RANGÉE de bande, posée sur elle (`outcome`, `faits`) : le pendant, rangée par rangée, de ce
 *  que `commitStep` pose sur l'étape. Rend les lignes posées, que l'appelant journalise. */
export function denouerLaRangee(row: BatchParticipant, a: Applique): RecapLine[] {
  const lignes = recapDe(a);
  row.outcome = lignes;
  if (faitsDe(a).length) row.faits = faitsDe(a);
  return lignes;
}

/** La clôture `issueChoisie` du jet `jet` de `actorId` dont il a décidé l'issue par un usage de séance. HEPG 17 l.21 */
export const issueDecideeDe = (actorId: string, { decidee }: Pick<PendingBase, 'decidee'>): Cloture[] =>
  (decidee?.de ? [{ verbe: 'issueChoisie', actorId, de: decidee.de }] : []);

/** Les issues décidées des jets de l'étape `step`. HEPG 17 l.21 */
const issuesDecideesDeLEtape = (step: CascadeStep): Cloture[] =>
  [...(step.actorId ? issueDecideeDe(step.actorId, step) : []), ...(step.participants ?? []).flatMap((r) => issueDecideeDe(r.id, r))];

/** La suite d'une étape que son geste clôt (`passerLEtapeCourante`) : `MAIN_RENDUE` dit que la fenêtre ou le coup qu'elle a ouvert
 *  tient la main, et que la suite confiée à l'étape lui revient. */
export type SuiteDeLaCloture = () => SignalDeSuite | void;

/**
 * CE QUE LE PILOTE DIT AU GOULOT (#1508) — `commitStep` ne devine rien de la séquence qu'il
 * valide : le pilote la tient, il la nomme.
 *
 * `seq` est REQUIS, et c'est le geste : le compteur d'identité vit chez le pilote (il le reçoit de
 * `commitStep` et le repose à chaque écriture du slot), donc lui seul en connaît la valeur courante.
 * Un pilote qui l'omettrait ne compile pas — mieux qu'une erreur nommée, qui se découvrirait en jeu.
 *
 * `purpose` est l'ANCRE de la fenêtre d'insertion : c'est par lui qu'une poussée faite pendant
 * l'application reconnaît la séquence à laquelle elle appartient, y compris quand cette séquence est un
 * tableau LOCAL absent du slot.
 */
interface PiloteDuCommit {
  seq: number;
  purpose?: PendingCascade['purpose'];
  /** Le slot porte le tableau du pilote (`avanceUnPas`, `resolveRemainingCascade`) : le goulot repart des participants
   *  COURANTS (post-applier) pour préserver ses appends. */
  liveMerge?: boolean;
  /** Le jet a été posé PAR le pilote : aucune fenêtre ne l'a montré, le goulot lui donne sa ligne. */
  unwitnessed?: boolean;
  /** L'appelant DÉCLARE que les rangées de ses bandes se montrent ailleurs qu'au journal (#1291) : le goulot
   *  les écrit au compte rendu du trajet (`noterAuProcesVerbal`). */
  rowSurface?: RowSurface;
  /** La SUITE d'une étape que son geste clôt (`passerLEtapeCourante`, #3981) : sa conséquence, jouée dans la fenêtre d'insertion. */
  suiteDeLaCloture?: SuiteDeLaCloture;
}

/** Marque le Round où `jeteurId`, au combat, a réussi le Test `test` au DR d'un Chef de guerre en vue
 *  (`drDuChefDeGuerreEnVue`). LDB 10 l.1081 */
export function marquerLeChefDeGuerre(get: Get, set: Set, jeteurId: string, test: SujetDuJet): void {
  const { battle, scene, catalogue } = get();
  const jeteur = battle ? inBattleId(battle, jeteurId) : undefined;
  if (!battle || !jeteur || !drDuChefDeGuerreEnVue(battle, scene, voileDuLieu(get(), jeteur), jeteur, test, catalogue)) return;
  jeteur.chefDeGuerreRound = battle.round;
  set(touchActors(get()));
}

/** Applique la conséquence d'une étape + ses insertions ; renvoie le tableau d'étapes mis à jour, les
 *  lignes de journal, et `suspended` (l'applier a fait basculer le slot ACTIF vers un AUTRE contexte —
 *  `lancerLeCombat`, cf. `suspendActiveCascade` — PENDANT sa propre exécution), dont `parked` (la séquence du
 *  slot est en pile : l'applier l'a PARQUÉE, il n'a pas seulement vidé le slot). Partagé par les trois
 *  pilotes (interactif, « tout résoudre », immédiat).
 *
 *  `unwitnessed` : le pilote DÉCLARE qu'aucune fenêtre n'a montré le jet de cette étape (pilote
 *  immédiat) — le goulot en dérive alors la ligne de dé (`unwitnessedTraceLines`). `rowSurface` : le
 *  même pilote DÉCLARE où ses RANGÉES de bande se montrent, quand ce n'est pas le journal (#1291). */
export function commitStep(get: Get, set: Set, steps: CascadeStep[], i: number, pilote: PiloteDuCommit): { steps: CascadeStep[]; suspended: boolean; parked: boolean; rangDeParcage: number; aOuvertOuEtendu: boolean; seq: number; bornes: BornesDuFragment | null } {
  const { liveMerge = false, unwitnessed = false, rowSurface } = pilote;
  const before = get().pendingCascade;
  const pileDEntree = get().suspendedCascades;
  // Étape « batch » (participants — seam de jet #275 Décision 4 cran 1) : AGRÈGE les contributeurs
  // (déjà tous résolus, `stepReady`) en UN `CascadeRoll` scalaire — l'applier lit `step.result` comme
  // n'importe quelle étape mono, kind-agnostique du nombre de rangées. `aggregate:'none'` (#351) : jets
  // INDÉPENDANTS — RIEN à agréger, l'applier lit CHAQUE `participants[i].result` lui-même.
  let step = steps[i];
  if (!step.committed && step.participants && !step.result && step.aggregate !== 'none') step = { ...step, result: aggregateBatchStep(step, get().catalogue) };
  const hero = step.actorId ? porteurParId(get(), step.actorId) : undefined;
  // TRACE des jets qu'aucune SURFACE n'a montrés — AVANT la conséquence : le dé se lit d'abord, l'effet
  // ensuite, comme dans la fenêtre qui ne s'est pas ouverte.
  const traces = unwitnessedTraceLines(get, step, unwitnessed, rowSurface);
  // L'auteur des lignes de l'étape, l'entité de son geste (`meta.source`) et qui s'y oppose : son jet comme sa conséquence les nomment ;
  // une étape de trajet sans acteur a pour auteur la compagnie qui marche. #5876
  const voyageurs = voyageursDuMeta(step.meta);
  const auteur: AuteurDuGeste = step.actorId ? { actorId: step.actorId, entite: step.meta?.source, targetId: step.meta?.opposed?.attackerId } : voyageurs === 'groupe' ? {} : { actorId: voyageurs.compagnie };
  if (rowSurface === 'pv') noterAuProcesVerbal(get, set, step, traces.map(({ entree }) => entree));
  // FENÊTRE D'INSERTION (#1508) ouverte le temps que l'applier — et la continuation qui le suit —
  // tournent : une étape poussée pendant ce temps est la SUITE IMMÉDIATE de celle-ci, pas la fin de la
  // séquence. Rendue à sa valeur précédente ensuite (un applier peut en déclencher un autre).
  const fenetreAvant = fenetreInsertion;
  // L'ANCRE et le COMPTEUR viennent du PILOTE, jamais d'une devinette sur le slot : le tableau en cours
  // de validation n'y est pas toujours (pilote immédiat, étape insérée sous « Tout résoudre » qui ne
  // réécrit le slot qu'à la fin). Devinés, ils redonnaient une LONGUEUR — qui recule à chaque
  // troncature — et une ancre `undefined` qui renvoyait la poussée au store, où le `set` final l'écrase.
  // Le `max` garde le compteur MONOTONE si le slot a avancé de son côté (poussée hors fenêtre), et au-dessus des rangs
  // de la séquence de même `purpose` que le tableau d'un pilote immédiat laisse au slot.
  const enSlot = get().pendingCascade;
  const seqBase = Math.max(pilote.seq, enSlot && enSlot.purpose === pilote.purpose ? enSlot.seq : 0);
  poserLaFenetreDInsertion({ apres: step.id, inseres: [], retires: [], seqBase, purpose: pilote.purpose, dernier: null, bornes: null, englobante: fenetreAvant, pile: pileDEntree.length, immediat: !liveMerge });
  let out: ReturnType<CascadeApplier>;
  let lines: RecapLine[];
  let insereesParLApplier: CascadeStep[];
  let retires: string[];
  let bornes: BornesDuFragment | null;
  let quittee: boolean;
  try {
    for (const { entree, porteur } of traces) journaliser(get, set, [entree], 'information', porteur === undefined ? auteur : { actorId: porteur });
    const differesAvant = comptePorteursDeSuite(get());
    const issues = step.committed ? [] : issuesDeLEtape(get, step);
    const elan = step.committed ? [] : elanDeLEtape(get, step);
    out = applierDe(step.kind)?.(get, set, step, hero, { steps, index: i });
    const signal = pilote.suiteDeLaCloture?.();
    // `applique` (#295 Lot 0, #4574) : rendu en LIGNES STRUCTURÉES (#349, `recapDe`) — seule voie de
    // dénouement. Le journal reçoit les mêmes entrées (`l.entree`), par le routage UNIQUE `journaliser` : combat
    // ouvert → `battle.log`, sinon `journal`.
    const conclusion = out?.applique ? recapDe(out.applique) : [];
    if (out?.dejaDites) assertDejaDitesPorteSesLignes(step, conclusion);
    lines = out?.dejaDites ? [...conclusion, ...recapDe(elan)] : [...recapDe(elan), ...conclusion];
    journaliser(get, set, out?.dejaDites ? elan : lines.map((l) => l.entree), out?.dejaDites ? 'information' : tablesPosees().tempsForts[step.kind] ?? 'information', auteur);
    const differe = signal === MAIN_RENDUE || comptePorteursDeSuite(get()) > differesAvant ? MAIN_RENDUE : undefined;
    // La CONSÉQUENCE est dite ; la CONTINUATION que l'étape porte (#1508 — le reste du lot/de la pile que
    // son dé a fait attendre) se joue MAINTENANT, jamais avant : c'est ce qui garde l'ordre de l'auteur
    // dans le journal, et ce qui laisse la conséquence se mesurer sur l'état qu'elle a elle-même produit.
    // Rejouée ICI, au goulot, et pas dans l'applier : un applier qui rejouerait lui-même sa suite le
    // ferait avant ce journal, et toute grandeur lue par différence après coup (les Blessures d'une
    // chute) serait faussée par ce que la suite a déjà changé. Un applier qui a poussé une étape qui attend
    // (`differeLaSuite`) la lui CONFIE (`cloturer`) : elle se joue à sa fermeture (#4011).
    cloturer(get, set, differe, [...issues, ...issuesDecideesDeLEtape(step), ...(out?.suite ?? step.meta?.apresSuite ?? [])]);
  } finally {
    quittee = !fenetreInsertion;
    insereesParLApplier = fenetreInsertion?.inseres ?? [];
    retires = fenetreInsertion?.retires ?? [];
    bornes = fenetreInsertion?.bornes ?? null;
    poserLaFenetreDInsertion(fenetreAvant);
  }
  // LDB 17 l.32 : jouée, l'étape n'attend plus le sort de son coup.
  if (get().critiquesSuspendus.some((c) => c.etapeId === step.id)) set((s) => ({ critiquesSuspendus: s.critiquesSuspendus.filter((c) => c.etapeId !== step.id) }));
  // L'étape VALIDÉE garde sa conséquence (`outcome`) pour rester LISIBLE dans la pile à l'écran. Une
  // étape d'AFFICHAGE porte son contenu d'avance (`outcome` pré-rempli) avec un applier muet → on le
  // PRÉSERVE (sinon le journal vide l'effacerait à la validation).
  const shown = lines.length ? lines : (step.outcome ?? []);
  const faits = faitsDe(lines.map((l) => l.entree));
  // Tableau AU SLOT (`liveMerge`) : l'applier d'une conséquence de combat FOLDÉE (déviation) re-déclenche
  // le reste de l'attaque, qui APPEND des étapes au pending (via pushReveal). On repart alors des
  // participants COURANTS (post-applier) pour préserver ces appends — le pending est EN PHASE ici. Le pilote
  // IMMÉDIAT ne l'active pas : son tableau est local, hors du slot. SUSPENDUE (slot occupé par un autre contexte) → `get().pendingCascade`
  // vaut `null`, `vive` aussi : ni fusion, ni crash. Le compteur de `vive` compte
  // ces appends : il passe au tableau rendu.
  const enVol = liveMerge ? get().pendingCascade : null;
  const vive = enVol && enVol.participants.length >= steps.length && enVol.participants[i]?.id === step.id ? enVol : null;
  const base = vive?.participants ?? steps;
  // Le MÉMO DE PLI (`foldMemo`) ne vaut que tant que l'étape est COURANTE et son dé RE-POSABLE : au
  // COMMIT, l'étape est jouée, plus rien ne se re-pose — et le mémo porte les dérivées des dés
  // EXPLORÉS PUIS ABANDONNÉS, qui n'appartiennent qu'au siège qui pose. Purgé ICI, seul site qui
  // étampe `committed` — les trois pilotes y passent.
  // La CONTINUATION (#1508) se rend au MÊME endroit et pour la MÊME raison : au commit, la suite que
  // l'étape faisait attendre vient d'être jouée — ou reportée sur le dé qu'elle a rouvert, qui en porte
  // sa propre copie. La garder ici la ferait rejouer au rechargement d'une sauvegarde.
  const validees = out?.faitsDesEtapesValidees;
  let next = base.map((x, k) => {
    if (k !== i) return validees?.[x.id] && x.committed ? { ...x, faits: [...(x.faits ?? []), ...validees[x.id]] } : x;
    const { foldMemo: _joue, ...sansMemo } = x;
    const { apresSuite: _suite, ...meta } = x.meta ?? {};
    return { ...sansMemo, ...(x.meta ? { meta } : {}), ...(step.result ? { result: step.result } : {}), committed: true, outcome: shown, ...(faits.length ? { faits } : {}) };
  });
  // LES DEUX voies d'insertion d'un applier, fusionnées ICI et nulle part ailleurs (#1508) : ce qu'il
  // DÉCLARE en rendant la main (`insert`), et ce qu'il a POUSSÉ pendant qu'il tournait (la fenêtre) —
  // dans cet ordre, tous deux derrière l'étape courante. Le tableau rendu est celui que les TROIS
  // pilotes relisent, donc l'insertion ne dépend plus de qui pilote.
  // Elles tiennent de la scène de l'étape qui les ouvre (`sceneDeLEtape`).
  const inseres = [...(out?.insert ?? []), ...insereesParLApplier]
    .map((x) => (step.sceneDeLEtape && !x.sceneDeLEtape ? { ...x, sceneDeLEtape: step.sceneDeLEtape } : x));
  if (inseres.length) next = [...next.slice(0, i + 1), ...inseres, ...next.slice(i + 1)];
  // Une étape TOMBÉE pendant l'application (`laisserTomberLesEtapes`) ne revient pas avec le tableau du pilote.
  if (retires.length) next = next.filter((x) => !retires.includes(x.id));
  // TRONCATURE (`stopSequence`) : les étapes restantes n'existent plus — aucun pilote n'a de « reste »
  // à résoudre, à préserver dans `suspendedCascades`, ni à rejouer. Lue ICI, une seule fois, pour les
  // trois. `insert` d'une même conséquence reste honoré : on tronque APRÈS lui (une conséquence peut
  // vouloir sa suite immédiate et rien d'autre) — et APRÈS les étapes que CETTE application a glissées
  // derrière elle (#1508 : le dé qu'elle vient d'ouvrir EST sa conséquence, pas le « reste » qu'elle
  // annule ; le tronquer le ferait tomber en silence). Une étape dont le groupe a quitté la scène tronque de même. #4115
  if (out?.stopSequence || horsDeSaScene(get(), step)) next = [...next.slice(0, i + 1 + inseres.length), ...next.slice(i + 1 + inseres.length).filter((x) => x.attendLaFin && !x.committed)];
  next = enFinDeSequence(sansLesEtapesDUneAutreScene(get(), next), i + 1);
  if (rowSurface === 'tirages' && i === next.length - 1) ecrireLesTirages(get, next);
  // NOTRE cascade a été PARQUÉE pendant l'exécution de l'applier — `suspendActiveCascade` (couture
  // universelle `lancerLeCombat`/`quitterLaScene`, qui vide le slot ; ou `startCascade` d'un AUTRE `purpose`,
  // #942 L1, qui le rend à la nouvelle cascade) : elle est dans `suspendedCascades`. Le retour l'expose,
  // JAMAIS écrit ici — ressusciter le slot écraserait le contexte qui l'a pris.
  // Un combat QUITTÉ (`dropBattleSequences`, qui ferme la fenêtre d'insertion) l'a levée : le slot est à la scène d'arrivée.
  // La PILE est le signe EXACT (pas la simple différence de référence du slot) : un applier qui APPEND
  // (conséquence foldée, liveMerge) ou qui rend la main à une cascade SUIVANTE de son propre flux
  // (journée de mer → jour d'après) ne parque rien et n'est pas une suspension.
  // Le pilote IMMÉDIAT, dont la séquence est un tableau local hors du slot, lit à côté le RANG où le slot
  // l'aurait parquée (`rangDeParcage`) et `aOuvertOuEtendu` : le slot actif a changé (ouverture, append ou re-pose),
  // ou la pile porte au-dessus du rang ce que l'applier a ouvert puis parqué. Un slot inchangé,
  // une insertion collectée dans les étapes du pilote ou une ouverture sans survivant ne lèvent pas ce signal.
  const after = get().pendingCascade;
  const pile = get().suspendedCascades;
  const parked = before !== null && pile.lastIndexOf(before) >= 0;
  const suspended = before !== null && (after === null || parked || quittee);
  const rangDeParcage = pile === pileDEntree ? pile.length : rangApresLesAnterieures(pile, pileDEntree, before);
  const aOuvertOuEtendu = (after !== null && after !== before) || pile.length > rangDeParcage;
  // Les BORNES des fragments collectés (`startCascade` sous fenêtre) : le pilote les fusionne à SON
  // écriture du slot, comme l'append hors fenêtre les fusionne au store (`startCascade`).
  return { steps: next, suspended, parked, rangDeParcage, aOuvertOuEtendu, seq: Math.max(seqBase, vive?.seq ?? 0) + inseres.length, bornes };
}

/** Le RANG qui suit la dernière entrée ANTÉRIEURE à l'applier dans la pile de sortie (`0` si aucune ne l'est) :
 *  une entrée de la pile d'entrée, le slot d'entrée, ou une séquence qui porte une de leurs étapes (par
 *  référence : `dropSceneEntrySteps` et `reconcileSuspended` réécrivent une séquence sans recréer ses étapes).
 *  Sous ce rang, tout précède l'applier ; au-dessus, tout vient de lui. */
function rangApresLesAnterieures(pile: PendingCascade[], pileDEntree: PendingCascade[], slotDEntree: PendingCascade | null): number {
  const anterieures = slotDEntree ? [...pileDEntree, slotDEntree] : pileDEntree;
  const etapes = new Set(anterieures.flatMap((c) => c.participants));
  for (let k = pile.length - 1; k >= 0; k--) {
    const c = pile[k];
    if (anterieures.includes(c) || c.participants.some((st) => etapes.has(st))) return k + 1;
  }
  return 0;
}

/** Cascade EN COURS de résolution suspendue EN PLEIN VOL (`commitStep` a détecté `suspended`) : MET À
 *  JOUR dans `suspendedCascades` l'entrée poussée par `suspendActiveCascade` (référence `stale`, poussée
 *  DEPUIS le slot actif AVANT que l'applier n'y touche) — `patch` = ses étapes À JOUR (celles que
 *  `commitStep` vient de committer/insérer), `null` = on la RETIRE (séquence FINIE : plus aucune étape
 *  restante à préserver). Ne ressuscite JAMAIS le slot actif (propriété, à ce moment, d'un AUTRE contexte,
 *  ex. combat) : SEULE la pile est touchée. No-op si `stale` n'y est plus (déjà résumée entre-temps,
 *  cas extrême hors coop synchrone). */
export function reconcileSuspended(get: Get, set: Set, stale: PendingCascade, patch: Partial<PendingCascade> | null): void {
  const stack = get().suspendedCascades;
  const idx = stack.lastIndexOf(stale);
  if (idx < 0) return;
  set({ suspendedCascades: patch ? stack.map((x, k) => (k === idx ? { ...x, ...patch } : x)) : stack.filter((_, k) => k !== idx) });
}

/** SUSPEND la cascade ACTIVE (si une l'est) : la pousse en tête de `suspendedCascades` (pile LIFO) et
 *  vide le slot `pendingCascade`. Primitive GÉNÉRIQUE (kind-agnostique, aucune mention de domaine) —
 *  déclenchée par la couture universelle `lancerLeCombat`/`quitterLaScene` (noyau/combat/ouverture.ts,
 *  noyau/entreeEnScene.ts) : un combat qui s'ouvre PENDANT une cascade active (ex. un abordage déclenché par
 *  l'applier d'une étape de voyage) ne doit ni écraser ni perdre les étapes restantes — le slot
 *  `pendingCascade` redevient disponible pour les cascades DU COMBAT (jets d'attaque…), gates d'action
 *  inchangés (`targetingModes.ts`/`combat/gestes/` continuent de lire `pendingCascade` = la cascade
 *  ACTIVE). No-op si aucune cascade n'est active. */
export function suspendActiveCascade(get: Get, set: Set): void {
  const p = get().pendingCascade;
  if (!p) return;
  set({ ...refermer('pendingCascade'), suspendedCascades: [...get().suspendedCascades, p] });
}

/** Le groupe a-t-il quitté la scène de l'étape (`CascadeStep.sceneDeLEtape`) ? #4115 */
function horsDeSaScene(s: Pick<Jeu, 'scene'>, st: CascadeStep | undefined): boolean {
  return st?.sceneDeLEtape !== undefined && st.sceneDeLEtape !== s.scene?.id;
}

/** `etapes` sans celles, à jouer, dont le groupe a quitté la scène (`horsDeSaScene`). MyEdO/game#6190 */
export function sansLesEtapesDUneAutreScene(s: Pick<Jeu, 'scene'>, etapes: CascadeStep[]): CascadeStep[] {
  return etapes.some((x) => !x.committed && horsDeSaScene(s, x)) ? etapes.filter((x) => x.committed || !horsDeSaScene(s, x)) : etapes;
}

/** La séquence est-elle parquée derrière une étape hors de sa scène (`horsDeSaScene`) ? Lu à sa reprise et à son
 *  dénouement. #4115 */
export function parqueeHorsDeSaScene(s: Pick<Jeu, 'scene'>, c: Pick<PendingCascade, 'participants' | 'cursor'>): boolean {
  return horsDeSaScene(s, c.participants[c.cursor - 1]);
}

/** Une étape de la séquence `p` est-elle en cours de validation, sous cette application ou l'une de celles qui l'englobent ? */
export function enValidation(p: PendingCascade): boolean {
  for (let f = fenetreInsertion; f; f = f.englobante) if (p.participants.some((x) => x.id === f!.apres)) return true;
  return false;
}

/** Une étape poussée maintenant ouvrirait-elle sa séquence, hors combat et hors de toute application ? */
export const slotLibre = (get: Get): boolean => !get().battle && !get().pendingCascade && idDeLEtapeEnValidation() === null;

/** LA SORTIE UNIQUE des PNJ hébergés (`pnjsHeberges`) : chacun quitte les acteurs en jeu quand plus rien ne le porte —
 *  ni un lancement qui le vise (`ciblesDesLancements`), ni une étape de la séquence au slot ou en pile (`porteursDeLEtape`),
 *  ni celle qu'elle fait attendre (`opposeEnAttente`), ni celui que vise l'une d'elles (`choiceTargetId`),
 *  Colère des dieux et Test qui la suit compris —, et sa fiche se garde telle quelle sous SA scène
 *  (`garderLesFichesDesPnj`) : héberger n'est pas une rencontre ; un membre du bord revient à l'équipage (`rendreALEquipage`). #5166 #2333 #5350 */
export function libererLesPnjsHeberges(get: Get, set: Set): void {
  const s = get();
  const enFile = [s.pendingCascade, ...s.suspendedCascades].flatMap((c) => c?.participants ?? []);
  enFile.push(...s.deferredUpkeepQueue);
  const etapes = enFile.flatMap((st) => (st.meta?.opposeEnAttente ? [st, st.meta.opposeEnAttente.etape] : [st]));
  const portes = new Set([...ciblesDesLancements(s), ...etapes.flatMap((st) => [...porteursDeLEtape(st), ...(st.meta?.choiceTargetId ? [st.meta.choiceTargetId] : [])])]);
  const libres = s.pnjsHeberges.filter((h) => !portes.has(h.fiche.id));
  if (!libres.length) return;
  set({ pnjsHeberges: s.pnjsHeberges.filter((h) => !libres.includes(h)) });
  for (const h of libres) {
    if (h.sceneId === undefined) get().ecrireAuJournal(rendreALEquipage(get, set, h.fiche, h.poste));
    else garderLesFichesDesPnj(get, set, [h.fiche], h.sceneId);
  }
}

/** La séquence du slot est celle d'un pilote À CONTEXTE, hors combat (#4075) : la condition sous laquelle
 *  `piloteImmediat` parque au rang ce qu'un applier ouvre, lue sur la séquence qu'il a posée au slot
 *  (`repriseDe` : `sansContexte` marque le pilote sans contexte). Prend l'état, pas `get` : lisible dans un `set((s) => …)`. */
export function sequenceDuPiloteAContexteHorsCombat(s: Pick<Jeu, 'pendingCascade' | 'battle'>): boolean {
  const reprise = s.pendingCascade?.piloteImmediat;
  return !!reprise && !reprise.sansContexte && !s.battle;
}

/**
 * LES SÉQUENCES D'UN COMBAT QU'ON QUITTE sans son issue (la retraite d'une rencontre en impasse) — couture du changement
 * de scène (`quitterLaScene`, noyau/entreeEnScene.ts), qui lève `battle` : les séquences de combat (`purpose: 'combat'`),
 * au slot comme en pile, narrent une bataille qu'on ne joue plus et partent avec elle, AVANT que sa clôture
 * (`cloreLeCombatQuitte`) n'ouvre la séquence de sa fin de rencontre, que la transition parque et que la scène
 * d'arrivée reprend. Celles d'un autre purpose (le jour de voyage qu'un combat a parqué) restent, comme les étapes encore
 * dues d'une séquence de combat qui lui survivent (`CascadeStep.survitAuCombat`), chaque séquence réduite à elles : au
 * slot, en pile, ou collectées par l'étape de combat qui le quitte. La fenêtre d'insertion de cette étape se ferme : ce
 * qu'elle pousse ensuite va au slot de la scène d'arrivée (`commitStep`).
 * #5590 #5612 ; MyEdO/game#7318
 */
export function dropBattleSequences(get: Get, set: Set): void {
  const s = get();
  const fenetre = fenetreInsertion?.purpose === 'combat' ? fenetreInsertion : null;
  const dues = (etapes: readonly CascadeStep[]): PendingCascade[] => {
    const restent = etapes.filter((st) => st.survitAuCombat && !st.committed && st.id !== fenetre?.apres);
    return restent.length ? [ouvrirSur(get, restent, 'affichage')] : [];
  };
  const pile = s.suspendedCascades.flatMap((c) => (c.purpose === 'combat' ? dues(c.participants) : [c]));
  const auSlot = s.pendingCascade?.purpose === 'combat' ? s.pendingCascade.participants : [];
  set({ ...(auSlot.length ? refermer('pendingCascade') : {}), suspendedCascades: [...pile, ...dues([...auSlot, ...(fenetre?.inseres ?? [])])] });
  if (fenetre) poserLaFenetreDInsertion(null);
}

/**
 * PURGE les étapes d'ENTRÉE DE ZONE des cascades PARQUÉES — couture du changement de scène
 * (`quitterLaScene`, noyau/entreeEnScene.ts). Une carte narrative d'entrée parquée (par un combat, par une
 * autre séquence) narre la scène qu'on QUITTE : reprise plus tard, elle s'afficherait par-dessus la
 * scène SUIVANTE. Les dés de naissance de ses PNJ (`naissances.ts`) partent avec elle : ceux qui attendaient encore
 * la rendent à naître (`Jeu.scenesNees`). La purge est bornée à CETTE classe d'étapes (`deLEntree`) —
 * toute autre séquence parquée (un jour de voyage suspendu par un abordage, un Test de rencontre)
 * traverse la transition INTACTE, avec son curseur. Une séquence vidée de toutes ses étapes sort de
 * la pile ; une séquence MIXTE garde son curseur POSÉ SUR LA MÊME ÉTAPE — il est décalé du nombre
 * d'étapes purgées qui le précédaient, puis borné au reste (sinon les étapes appendues DERRIÈRE la
 * carte seraient sautées : curseur en fin = état BILAN, la modale de reprise ne les jouerait jamais).
 */
export function dropSceneEntrySteps(get: Get, set: Set): void {
  const stack = get().suspendedCascades;
  const sceneNeeDe = ({ meta }: CascadeStep) => (meta?.deDeNaissance && 'sceneId' in meta.deDeNaissance ? meta.deDeNaissance.sceneId : undefined);
  const deLEntree = (s: CascadeStep) => s.reveal?.kind === 'entreeEnScene' || sceneNeeDe(s) !== undefined;
  if (!stack.some((c) => c.participants.some(deLEntree))) return;
  const aNaitre = stack.flatMap((c) => c.participants.slice(c.cursor).map(sceneNeeDe));
  const next = stack
    .map((c) => {
      if (!c.participants.some(deLEntree)) return c;
      const participants = c.participants.filter((s) => !deLEntree(s));
      const dropped = c.participants.filter((s, i) => i < c.cursor && deLEntree(s)).length;
      return { ...c, participants, cursor: Math.min(Math.max(c.cursor - dropped, 0), participants.length) };
    })
    .filter((c) => c.participants.length > 0);
  set((s) => ({ suspendedCascades: next, scenesNees: s.scenesNees.filter((id) => !aNaitre.includes(id)) }));
}

/**
 * LE PORTEUR d'une étape — l'id qui route sa possession, sa surface et son affordance d'influence.
 * Une étape sans acteur nommé est portée par la compagnie que son `meta` nomme (`voyageursDuMeta`), tenue comme elle
 * (`sieges.tenuParUnHumain`, MyEdO/game#7138), sinon par le MONDE (`WORLD_STEP_OWNER`, `worldOwner` posé au mint) :
 * c'est la MÊME convention que `netOwnership.seatInfluences`/`canFixDie`, jamais un cas à part.
 */
export function porteurDe(st: CascadeStep): string {
  const voyageurs = voyageursDuMeta(st.meta);
  return st.decideur ?? st.actorId ?? (voyageurs === 'groupe' ? WORLD_STEP_OWNER : voyageurs.compagnie);
}

/**
 * LES PORTEURS d'une étape — le porteur de l'étape, ou CEUX DE SES RANGÉES quand elle en a (une bande
 * met N porteurs en jeu, et chaque siège tient la sienne), avec son `decideur`. EXPORTÉ (#1479) pour la porte des jets
 * (`surfaceDesJets.surfaceDesEtapes`) : la surface d'une séquence se dérive des MÊMES ids que sa possession.
 */
export function porteursDeLEtape(st: CascadeStep): string[] {
  return st.participants ? [...st.participants.map((p) => p.id), ...(st.decideur ? [st.decideur] : [])] : [porteurDe(st)];
}

/**
 * L'étape est-elle un TIRAGE (table ou jet) qu'AUCUN siège ne joue ? Le seul cas où le socle tire à la
 * place d'une fenêtre (cf. `poserLeCurseur` ci-dessous) — et il se juge au MÊME appel pour TOUT
 * porteur : `surfaceDesJets.surfaceOf(porteurDe(st))`. Un héros conduit par l'IA, un ennemi sans siège MJ,
 * un acteur inconnu ne tiennent aucune fenêtre ; le monde, lui, est toujours tenu par un siège humain
 * (`sieges.worldSeat`) — seule la cadence déférée à un automate l'en dessaisit.
 *
 * TABLE **ET** JET (#1479) : une étape MONO qu'aucun humain ne tient bloquait la séquence net — aucune
 * fenêtre ne la lançait, `stepReady` la refusait, `jetValider('cascade')` restait fermé pour toujours. Les BANDES
 * n'en sont pas (leurs rangées naissent déjà témoins-roulées, `surfaceDesJets.surfaceRow`), les CHOIX non plus
 * (une décision ne se tire pas : `choixSansSiege`).
 */
function tirageSansSiege(get: Get, st: CascadeStep | undefined): boolean {
  if (!st) return false;
  const interaction = stepInteraction(st);
  if (interaction !== 'table' && interaction !== 'de' && interaction !== 'jet') return false;
  if (interaction === 'jet' && (st.result || st.target == null)) return false;
  return deNuDOffice(get(), st) || !surfaceDeLEtapeA(get, st, porteurDe(st));
}
/** La rangée tirée par l'étape `st` se lit-elle à sa fenêtre (`TableStepDef.seLit`) ? */
const seLit = (s: Partial<CatalogueDeLaPartie>, st: CascadeStep): boolean => !!(st.table && tableStepDef(st.table.tableId, catalogueDu(s))?.seLit);
/** L'étape `st`, tirée d'office, reste-t-elle à sa fenêtre pour qui tient son porteur : sa rangée s'y lit (`seLit`), ou elle attend encore un choix ? */
const resteALaFenetre = (get: Get, st: CascadeStep): boolean => surfaceDeLEtapeA(get, st, porteurDe(st))
  && (!stepReady(st, get()) || seLit(get(), st));
/** La fenêtre ouverte n'a-t-elle rien à faire lire ni trancher : l'étape qu'elle porte s'est tirée d'office (`deNuDOffice`) à l'ouverture
 *  de la séquence, et le journal la dit ? PUR. MyEdO/game#7875 */
export function tirageSansLecture(s: Jeu & Partial<CatalogueDeLaPartie>): boolean {
  const st = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return !!st && deNuDOffice(s, st) && stepReady(st, s) && !seLit(s, st);
}

/** Le CHOIX que l'étape `st` prend d'office : son défaut authoré, quand personne ne tient son porteur, hors cadence
 *  (`rollSeam.openChoice`) ; `undefined` : il se tranche dans sa fenêtre. MyEdO/game#7452 */
function choixSansSiege(get: Get, st: CascadeStep | undefined): string | undefined {
  if (!st || st.chosen != null || stepInteraction(st) !== 'choix' || tenuParUnHumain(get(), porteurDe(st))) return undefined;
  return st.defaultChoice;
}

/**
 * ÉTAPE ORPHELINE AU CURSEUR (#1852) — le curseur n'arrive JAMAIS sur une étape-jet qui n'a pas de quoi
 * rendre un corps : sa fenêtre serait vide, donc invalidable, et la cadence Rapide/Auto la
 * re-conduirait sans fin (`combatAuto.jouerLeJetDeLEtape`).
 *
 * DEV : la violation THROW (le producteur fautif se voit au premier passage) ; en PROD elle se
 * journalise et l'étape est FRANCHIE — une partie en cours ne se fige pas sur une fenêtre morte.
 * Prédicats PURS : `etapeDAttaque.attaqueOrpheline`, `etapeDIncantation.incantationOrpheline`.
 *
 * Joué à l'ARRIVÉE du curseur seulement (ouverture, avancée, reprise, et l'append qui tire le curseur
 * hors du bilan) : le curseur POSÉ sur l'étape dont la fenêtre vient de rendre sa donnée n'est pas un
 * orphelin — il la quittera au geste suivant (`advanceCascade`), et un append fait pendant son
 * application (Critique, Maladresse) ne le déplace pas.
 */
function franchirLesHotesOrphelins(get: Get, p: PendingCascade): PendingCascade {
  let cursor = p.cursor;
  const s = get();
  while (cursor < p.participants.length && (incantationOrpheline(s, p.participants[cursor]) || attaqueOrpheline(s, p.participants[cursor]))) {
    const st = p.participants[cursor];
    // Le seam tourne DANS un `set` (`pushStep`) : la ligne va au journal technique, jamais au `battle.log`.
    defautInterne(`[cascade] étape orpheline « ${st.id} » (${st.kind}) : sa donnée manque `
      + '(combattants, enchaînement) — la fenêtre n\'aurait aucun corps à rendre. Étape franchie hors développement.');
    cursor++;
  }
  return cursor === p.cursor ? p : { ...p, cursor };
}

/** L'étape d'affichage où le curseur ARRIVE dit ce qu'elle va appliquer (`AnnonceDEtape`, table `annonces`),
 *  quand son monteur n'a rien pu en poser d'avance : son contenu dépend des dés tombés avant elle. */
function annoncerALArrivee(get: Get, p: PendingCascade): PendingCascade {
  const st = p.participants[p.cursor];
  const annonce = st && !st.outcome?.length && stepInteraction(st) === 'affichage' ? tablesPosees().annonces[st.kind] : undefined;
  if (!annonce) return p;
  const etat = get();
  const outcome = recapDe(annonce(etat, st, etat.catalogue));
  if (!outcome.length) return p;
  return { ...p, participants: p.participants.map((x, k) => (k === p.cursor ? { ...x, outcome } : x)) };
}

/**
 * LE CURSEUR SE POSE SUR UNE ÉTAPE — seam UNIQUE du pilote INTERACTIF (#1426), joué PARTOUT où le
 * curseur atteint une étape : ouverture (`startCascade`), APPEND (`pushStep`), avancée
 * (`advanceCascade`) et REPRISE d'une séquence parquée (`resumeSuspendedCascade`).
 *
 * UNE règle, quel que soit le PORTEUR de l'étape — un héros, un ennemi, le MONDE (`worldOwner`) : une
 * table se JOUE dans la fenêtre. Sa rangée s'affiche, « Lancer » est servi au siège qui la possède
 * (`modalArbiter`, entrée `cascade`), et l'option « Dés fixés » n'y ajoute que la POSE
 * du dé (`forcedDieRow.stepForcedDie`, gate `canFixDie`). Un siège possesseur DISTANT tient la
 * fenêtre : l'hôte attend, il ne tire pas à sa place.
 *
 * EXCEPTION UNIQUE, et elle n'est pas une exception au porteur : AUCUN siège humain ne tient l'étape
 * (`tirageSansSiege`, donc `surfaceDesJets.surfaceOf`) — cadence déférée à un automate, héros conduit par l'IA,
 * ennemi sans siège MJ, porteur introuvable. Le socle tire l'étape ICI — TABLE comme JET (#1479) —, prend le défaut
 * d'un CHOIX (`choixSansSiege`), et `advanceCascade` la FRANCHIT dans le même geste.
 *
 * Résolveur et composition sont ceux de la modale (`liveTableDecl` + `rollTableStep` +
 * `tableStepResolved`, calque `runCascadeImmediate` ; `roulerDeEtape` pour un jet) : le dé est consommé
 * au RANG de l'étape, jamais au build, et l'étape porte son résultat — le bilan le montre.
 */
export function poserLeCurseur(get: Get, p: PendingCascade, arrivee = true): PendingCascade {
  const pose = arrivee ? annoncerALArrivee(get, franchirLesHotesOrphelins(get, p)) : p;
  const st = pose.participants[pose.cursor];
  const remplacee = (etape: CascadeStep): PendingCascade => ({ ...pose, participants: pose.participants.map((x, k) => (k === pose.cursor ? etape : x)) });
  const chosen = choixSansSiege(get, st);
  if (chosen !== undefined) return remplacee({ ...st, chosen });
  if (!tirageSansSiege(get, st)) return pose;
  let resolue: CascadeStep;
  const interaction = stepInteraction(st);
  if (interaction === 'table') {
    const decl = liveTableDecl(get(), st);
    resolue = tableStepResolved(st, decl, tirageDeTable(decl, get), get);
  } else if (interaction === 'de') {
    const de = st.de!;
    resolue = deStepResolved(st, de, deNuJete(de));
  } else if (st.target != null) {
    resolue = { ...st, result: etapeJetee(st, get().catalogue) };
  } else return pose;
  return remplacee(resolue);
}

/**
 * PORTE PUBLIQUE du curseur (#1426), rendue en VALEUR — pose le curseur d'une cascade OUVERTE sur
 * l'étape `i` : un `{ …casc, cursor: i }` écrit à la main court-circuite le pilote, et une table qu'aucun
 * siège ne joue reste alors non tirée. En valeur, le site publie `pendingCascade` DANS LE MÊME `set`
 * qu'un autre champ : le réglage `participants` d'une incantation change son Soutien ET son étape, et deux
 * `set` successifs publient entre eux un état où les deux divergent (un abonné rend cet inter-état).
 */
export function curseurPose(get: Get, casc: PendingCascade, i: number): PendingCascade {
  return poserLeCurseur(get, { ...casc, cursor: i });
}

/** Le porteur du jet de groupe de l'étape `etape` : l'incantation qu'elle joue, le meneur du Test étendu qu'elle joue et ses
 *  aidants, sinon elle. */
export const porteurDuJetDeGroupe = (etape: CascadeStep): Parameters<typeof participantsDuJet>[0] => {
  const incantation = incantationDeLEtape(etape);
  if (incantation) return { actorId: incantation.casterId, support: incantation.soutien };
  const [meneur, ...aidants] = (etape.meta?.testEtendu && etape.participants) || [];
  return meneur ? { actorId: meneur.id, support: meneur.support, ...(aidants.length ? { aidants } : {}) } : etape;
};

/** Un dé de la bande `etape` est-il tombé à l'une des rangées que ses porteurs jouent ? */
export const bandeEntamee = (etape: Pick<CascadeStep, 'participants'>): boolean => !!etape.participants?.some((r) => r.interactive !== false && !!r.result);

/** L'étape `stepId` de la cascade ouverte, l'étape courante sans `stepId`, et son rang. */
function etapeDuReglage(get: Get, stepId: string | undefined): { pc: PendingCascade; i: number; etape: CascadeStep } | null {
  const pc = get().pendingCascade;
  const i = pc ? (stepId === undefined ? pc.cursor : pc.participants.findIndex((st) => st.id === stepId)) : -1;
  const etape = pc?.participants[i];
  return pc && etape ? { pc, i, etape } : null;
}

/** Les `participants` jettent le Test de groupe de l'étape `stepId` de la cascade ouverte, l'étape courante sans `stepId`
 *  (#6561), parmi les candidats de sa voie retenue (`candidatsDeLEtape`). Refus nommé d'une équipe qui ne compose pas le
 *  jet. LDB 12 l.187-200 */
export function poserLesParticipants(get: Get, set: Set, participants: readonly string[], stepId?: string): void {
  const lue = etapeDuReglage(get, stepId);
  if (!lue || !candidatsDeLEtape(lue.etape)) {
    refuserGeste(get, set, { motif: 'reglageAbsent' });
    return;
  }
  poserLeJetDuGroupe(get, set, lue, participants);
}

/** Le Test de groupe de l'étape `stepId` de la cascade ouverte, l'étape courante sans `stepId`, se jette sur la voie
 *  `voie` : l'équipe que la porte y a proposée (`CascadeStep.voies`) le jette. LDB 12 l.195 ; EDOC 050 l.9 */
export function poserLaVoie(get: Get, set: Set, voie: IdDeVoie, stepId?: string): void {
  const lue = etapeDuReglage(get, stepId);
  const equipe = lue?.etape.voies?.[voie]?.equipe;
  if (!lue || !equipe) {
    refuserGeste(get, set, { motif: 'reglageAbsent' });
    return;
  }
  poserLeJetDuGroupe(get, set, { ...lue, etape: { ...lue.etape, voie } }, equipe);
}

/** Les `participants` jettent le Test de groupe de l'étape `etape`, au rang `i` de la cascade `pc` : le jet qu'ils
 *  composent (`composerLeJet`) parmi ses candidats remplace l'étape, son outil compris, les rangées du Test étendu qu'elle joue
 *  (`avecLesRangeesDe`) ou le Soutien de l'incantation qu'elle joue, son sujet, son libellé et le jet figé qui lui fait face (`OpposedFreeze.selonLeJeteur`) compris, et le curseur se re-pose sur le nouveau porteur par la porte
 *  du pilote (`curseurPose`) — dans le même `set`, sans quoi un abonné rendrait un état où la fenêtre suit un porteur et
 *  l'étape l'autre. Refus nommé d'une équipe qui ne compose pas le jet. LDB 12 l.187-200 */
function poserLeJetDuGroupe(get: Get, set: Set, { pc, i, etape }: { pc: PendingCascade; i: number; etape: CascadeStep }, participants: readonly string[]): void {
  const jet = composerLeJet(garanti(candidatsDeLEtape(etape), etape.id, 'candidats du Test de groupe'), participants, (id) => porteurParId(get(), id));
  if ('refus' in jet) {
    refuserGeste(get, set, jet.refus);
    return;
  }
  const { id } = jet;
  const incantation = incantationDeLEtape(etape);
  const teste = jet.teste ? { teste: jet.teste, rollLabel: libelleDuTeste(jet.teste, get().catalogue) } : {};
  const opposed = etape.meta?.opposed;
  const aT = opposed?.selonLeJeteur?.[id];
  const face = opposed && aT ? { meta: { ...etape.meta, opposed: { ...opposed, aT } } } : {};
  const recible = etape.meta?.testEtendu ? avecLesRangeesDe(get, etape, jet) : incantation ? { ...avecLIncantation(etape, { ...incantation, soutien: jet.support }), actorId: id }
    : avecLaLigneDe({ ...etape, actorId: id, ...teste, ...face } as typeof etape, jet);
  set({ pendingCascade: curseurPose(get, { ...pc, participants: pc.participants.map((st, k) => (k === i ? recible : st)) }, pc.cursor) });
}

/** Le curseur a-t-il résolu d'office l'étape `avant`, posée `posee`, que la séquence franchit au même geste ? */
export const franchieDOffice = (get: Get, avant: CascadeStep, posee: CascadeStep): boolean =>
  posee !== avant && stepInteraction(avant) !== 'affichage' && !resteALaFenetre(get, posee);
