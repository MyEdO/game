/** Les ÉTAPES sans Test : affichage, couture, monde, dé nu, incantation. */
import type { PendingTestRetenu } from './pendings/incident';
import type { IconId } from '../data/schemas/icons';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { SeuilDeSauvegarde } from '../engine/traits/dispatch';
import type { CascadeStep, PendingCascade, SeuilVerdict } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { IncantationDue } from './pendings/incantation';
import type { PendingWardSave, PendingAbsorption, PendingCasseDArme } from './pendings/suiteDuCoup';
import type { BuiltCascadeStep } from './stepBrand';
import type { PlayerText } from '../i18n/playerText';
import type { RecapLine } from './recapLine';
import type { FaitApplique } from '../engine/faits';
import { pushStep } from './cascade';
import { type GenreDEtape, type GenreDeCascade } from './tablesPosees';
import { tirageVisible } from './netOwnership';
import type { DiceSpec } from '../engine/dice';
import { rollDice } from '../engine/dice';
import { battleRng } from './battleRng';
import { refusePorte, type StakeRef } from './jetMonte';
import { champsDuJeuDeGroupe } from './jetDeGroupe';

/** Ce qui est vrai de TOUTE étape d'AFFICHAGE : une conséquence DÉJÀ arrivée, donnée à LIRE. Zéro dé,
 *  zéro décision — l'étape est l'interaction `'affichage'` (`stepInteraction`), acquittée par « Continuer ». */
interface DisplayBase extends Pick<CascadeStep, 'annulable' | 'decideur' | 'aLaMain' | 'lot'> {
  id: string;
  kind: GenreDeCascade;
  label: PlayerText;
  icon?: IconId;
  /** Ce qui vient d'arriver, en lignes déjà écrites (`RecapLine[]`), rendues par le renderer partagé. */
  outcome?: RecapLine[];
  /** Les faits appliqués dont `outcome` est la lecture (#4574). */
  faits?: FaitApplique[];
  /** CHARGE de l'applier « reprise de fuite » (`combat/`) : qui fuit, devant qui, et combien de
   *  rangs de Brisé attendent la fin du coup gratuit (LDB 15 l.68). */
  fuite?: NonNullable<CascadeStep['fuite']>;
  meta?: CascadeStepMeta;
  /** L'étape attend ce qu'un réglage engage (`CascadeStep.aEngager`). */
  aEngager?: true;
}

/**
 * DÉCLARATION d'une étape d'AFFICHAGE — deux possessions EXCLUSIVES, et le compilateur tient l'exclusion :
 *  - `actorId` : le CONCERNÉ (l'arbitre route la fenêtre à son siège — la conséquence est la SIENNE) ;
 *  - `worldOwner` : aucun personnage n'est concerné (la vérification d'un péril de la route, le d100
 *    du monde) — même sentinel que `worldStep` et `monoStep` (porteur `monde`) : l'arbitre
 *    route au siège du monde (`WORLD_STEP_OWNER`, `sieges.seatOwns`). Sans cette
 *    entrée, une étape sans concerné devait mentir en nommant un porteur, ou rester hors de la porte.
 */
export type DisplaySpec = DisplayBase & (
  | { actorId: string; worldOwner?: never }
  | { worldOwner: true; actorId?: never }
);

/**
 * CONSTRUCTEUR d'étape d'AFFICHAGE (#1262) — la forme la plus pauvre de la porte, et c'est le point :
 * `reveal`, `table`, `options`, `target` n'y sont PAS déclarables. Une conséquence sans dé rendue par
 * `revealToStep` prendrait la forme d'une RÉVÉLATION — rangée `TableRollLine` et dé à l'appui — et
 * annoncerait un tirage qui n'a pas eu lieu (une lame arrachée des mains, une fuite qui reprend) ; en
 * plus, ce mint DÉRIVE `id` et `kind` de la `RevealEntry`, ce que les appliers déclarés par `kind`
 * ne survivraient pas.
 *
 * Rien à refuser ici : une étape d'affichage est prête (`stepReady`) dès que rien ne lui reste à engager
 * (`aEngager`).
 */
export function displayStep(spec: DisplaySpec): BuiltCascadeStep {
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(spec.worldOwner ? { worldOwner: true } : { actorId: spec.actorId }),
    ...(spec.outcome ? { outcome: spec.outcome } : {}),
    ...(spec.faits ? { faits: spec.faits } : {}),
    ...(spec.fuite ? { fuite: spec.fuite } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
    ...(spec.annulable ? { annulable: spec.annulable } : {}),
    ...(spec.decideur ? { decideur: spec.decideur } : {}),
    ...(spec.aLaMain ? { aLaMain: spec.aLaMain } : {}),
    ...(spec.aEngager ? { aEngager: true } : {}),
    ...(spec.lot ? { lot: spec.lot } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `displayStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** CONSTRUCTEUR d'étape de COUTURE : du monde, ou d'`actorId` dont elle clôt l'étape, rien à lire, tirer ni choisir ; son applier insère la suite de la séquence,
 *  et une étape qu'il ouvre peut prendre la main avant la suivante. MyEdO/game#7557 */
export function coutureStep({ actorId, ...spec }: Pick<DisplayBase, 'id' | 'kind' | 'label' | 'icon' | 'meta'> & { actorId?: string }): BuiltCascadeStep {
  return { ...displayStep({ ...spec, ...(actorId ? { actorId } : { worldOwner: true }) }), couture: true };
}

/** DÉCLARATION d'un dé à SEUIL en ÉTAPE (#1426) — le nombre visé, ce qui se joue, son possesseur. */
interface WorldStepBase {
  id: string;
  kind: GenreDEtape;
  label: PlayerText;
  icon?: IconId;
  /** Le NOMBRE VISÉ du pourcentage (`dé ≤ cible`). Aucune Difficulté ne s'y applique : ce n'est pas un Test. */
  cible: number;
  /** Ce que la rangée DIT selon l'issue (#2389) — exigé par `LectureDuDe`. */
  verdict: SeuilVerdict;
  /** Intitulé rendu en position de « compétence » sur la rangée. Défaut : le libellé de la situation. */
  rollLabel?: string;
  stake?: StakeRef;
  meta?: CascadeStepMeta;
  sceneDeLEtape?: CascadeStep['sceneDeLEtape'];
}

/** Possession EXCLUSIVE, patron de `DisplaySpec` : `actorId` le CONCERNÉ, routé et tranché d'office comme toute étape de
 *  porteur (`cascade.poserLeCurseur`) ; `worldOwner` aucun personnage concerné (`WORLD_STEP_OWNER`). */
export type WorldStepSpec = WorldStepBase & (
  | { actorId: string; worldOwner?: never }
  | { worldOwner: true; actorId?: never }
);

/**
 * CONSTRUCTEUR d'un dé de MONDE (#1426) — la JUMELLE DÉCLARATIVE d'`openWorldTest` : même étape, même
 * évaluation `'seuil'`, la possession déclarée par la spec (`WorldStepSpec`) ; `openWorldTest`
 * l'OUVRE seule, `worldStep` la rend à un flux qui compose SA séquence (périls d'auteur d'une route,
 * Exposition hydrique d'une étape). Sans elle, un flux qui veut N dés de monde dans une même cascade
 * n'avait que le littéral monté à la main — la porte le refuse par le type (`BuiltCascadeStep`).
 *
 * Aucune Difficulté n'entre ici : un pourcentage d'auteur n'en a pas, et `evaluation:'seuil'` interdit
 * qu'on lui en fabrique une (ni bande, ni DR, ni écrêtage — cf. `CascadeStep.evaluation`).
 */
export function worldStep(spec: WorldStepSpec): BuiltCascadeStep {
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(spec.worldOwner ? { worldOwner: true } : { actorId: spec.actorId }),
    rollLabel: spec.rollLabel ?? spec.label,
    base: spec.cible,
    target: spec.cible,
    evaluation: 'seuil',
    verdict: spec.verdict,
    result: null,
    ...(spec.stake ? { stake: spec.stake } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
    ...(spec.sceneDeLEtape ? { sceneDeLEtape: spec.sceneDeLEtape } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `worldStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/**
 * DÉCLARATION d'un DÉ NU en ÉTAPE (#1508) — quels dés, ce qu'ils décident, pour qui. Le PENDANT du
 * `tableStep` pour les tirages dont le TOTAL est la conséquence (hauteur d'une chute, unités d'une
 * amputation, magnitude d'un effet, distance d'une dispersion) : ni table à lire, ni cible à battre.
 */
export interface DieStepSpec {
  id: string;
  kind: GenreDeCascade;
  label: PlayerText;
  icon?: IconId;
  /** Les DÉS — REQUIS : un dé nu n'a aucune table où les prendre, et sans dés il serait une étape
   *  prête d'office, validée sans qu'aucun dé ne tombe. */
  spec: DiceSpec;
  /** PORTEUR du dé : l'arbitre route la fenêtre à son siège. Absent UNIQUEMENT sur un dé de MONDE
   *  (`worldOwner`), où aucun personnage n'est concerné — même exclusion que `TableSpec`. */
  actorId?: string;
  worldOwner?: boolean;
  /** Un moment PARTAGÉ : le dé d'un porteur qu'aucun siège ne tient, montré à tous (owner `'*'`). */
  groupOwner?: true;
  mod?: number;
  /** Dé IMPOSÉ par le producteur (injection d'un résolveur moteur) — le tirage n'en est pas moins
   *  posé par la porte : l'étape naît NON RÉSOLUE, la fenêtre la joue. */
  forcedRoll?: number;
  /** Unité du total, pour la rangée qui le montre (« m », « jours »). */
  unite?: string;
  /** LECTURE EN SEUIL du tirage (#1508, `seuilAtteint`) : l'Indice contre lequel le total se lit.
   *  Déclaré à l'étape — c'est lui que la rangée MONTRE (« 1d10 : 8 ≥ Protection (6+) »). */
  seuil?: SeuilDeSauvegarde;
  /** LECTURE DÉ PAR DÉ d'un lot (`CascadeDeDecl.chacunSous`). MDG 74 l.56-71 */
  chacunSous?: number;
  /** Tirage que seul le siège MJ lit (`CascadeDeTirage.auMJ`). MyEdO/game#7472 */
  auMJ?: true;
  /** CHARGE de l'étape de sauvegarde (#1508) : les seuils restants + la suite du coup suspendu, que
   *  l'applier ré-entre : la donnée vit SUR l'étape. */
  wardSave?: PendingWardSave;
  /** CHARGE de l'étape d'absorption : l'objet qui retranche le dé, et la suite du coup suspendu. ADE II 21 l.479 */
  absorption?: PendingAbsorption;
  /** CHARGE d'une étape de la grappe de dés d'une CASSE D'ARME (#1508 T3b-4) : les dés déjà tombés +
   *  le point d'application qui les consommera (`applyOups`/`applyBladeTrap`). */
  casse?: PendingCasseDArme;
  /** CHARGE de l'étape de dés d'une ligne de DR : le Test qui les attend (`cascade.devancerDesDes`). EDO 21 l.25 */
  testRetenu?: PendingTestRetenu;
  stake?: StakeRef;
  meta?: CascadeStepMeta;
}

/**
 * CONSTRUCTEUR d'étape à DÉ NU (#1508) — CALQUE de `tableStep` : le dé n'est PAS tombé, l'étape est
 * l'interaction `'de'` (`cascade.stepInteraction`), et c'est la fenêtre qui le jette (ou le pose,
 * option « Dés fixés », gate `netOwnership.canFixDie`).
 *
 * LES DÉS sont le garde-fou, comme la cible l'est pour un mono : une déclaration à `n`/`sides` non
 * positifs ne tire rien, et l'étape serait « prête » d'office — la porte la REFUSE (DEV : throw ;
 * PROD : journalisée, aucun tirage ouvert) plutôt que d'ouvrir une fenêtre sans dé.
 */
export function dieStep(spec: DieStepSpec): BuiltCascadeStep | undefined {
  if (!(spec.spec.n > 0) || !(spec.spec.sides > 0)) {
    refusePorte(`dé « ${spec.id} » (${spec.kind}) : dés non tirables (${spec.spec.n}d${spec.spec.sides}) `
      + '— l\'étape serait un pur affichage, validé sans qu\'aucun dé ne tombe. Aucun tirage ouvert.');
    return undefined;
  }
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(spec.worldOwner ? { worldOwner: true } : { actorId: spec.actorId }),
    ...(spec.groupOwner ? { groupOwner: true } : {}),
    de: {
      spec: { ...spec.spec }, // #2097
      ...(spec.mod != null ? { mod: spec.mod } : {}),
      ...(spec.forcedRoll != null ? { forcedRoll: spec.forcedRoll } : {}),
      ...(spec.unite ? { unite: spec.unite } : {}),
      ...(spec.seuil ? { seuil: spec.seuil } : {}),
      ...(spec.chacunSous !== undefined ? { chacunSous: spec.chacunSous } : {}),
      ...(spec.auMJ ? { auMJ: spec.auMJ } : {}),
    },
    ...(spec.wardSave ? { wardSave: spec.wardSave } : {}),
    ...(spec.absorption ? { absorption: spec.absorption } : {}),
    ...(spec.casse ? { casse: spec.casse } : {}),
    ...(spec.testRetenu ? { testRetenu: spec.testRetenu } : {}),
    ...(spec.stake ? { stake: spec.stake } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `dieStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** Le total du dé du monde `spec` tombé en silence, sans étape ; `undefined` quand le siège MJ doit le voir (`tirageVisible`). MyEdO/game#7472 */
export const deEnSilence = (get: Get, spec: DiceSpec): number | undefined => (tirageVisible(get()) ? undefined : rollDice(spec, battleRng()));

/**
 * APPEND d'une étape à DÉ NU dans la séquence en cours (#1508) — patron de `pushReveal` : une
 * conséquence à dé s'AJOUTE à la cascade qui la produit (doctrine du slot, `cascade.pushStep`), jamais
 * dans une fenêtre neuve.
 *
 * Le COMPTEUR MONOTONE de la séquence (`PendingCascade.seq`) est versé dans l'id : c'est lui qui rend
 * l'étape UNIQUE, et c'est donc cet id qui sert d'identité à une grappe de dés
 * (`noyau/effets/ops.groupeDe`). Un compteur, jamais la longueur du tableau : celle-ci recule à
 * chaque troncature, et re-servirait l'id d'une étape survivante.
 */
export function pushDie(set: Set, spec: DieStepSpec, purpose: PendingCascade['purpose'] | ((s: Jeu) => PendingCascade['purpose'])): void {
  pushStep(set, (index) => dieStep({ ...spec, id: `${spec.id}-${index}` }), purpose);
}

/** DÉCLARATION d'une étape d'incantation : le lancement qu'elle joue (`CascadeStepMeta.incantation`), son lanceur, les candidats de son
 *  Test de groupe (`candidatsDuTest`, #6561) ; `groupOwner`, le Sort d'un ennemi, un moment partagé (owner `'*'`). */
export interface IncantationSpec extends Pick<DisplayBase, 'id' | 'label' | 'icon'>, Pick<CascadeStep, 'candidats'> {
  actorId: string;
  incantation: IncantationDue;
  groupOwner?: true;
}

/** CONSTRUCTEUR d'étape d'incantation : son jet vit sous sa charge (`etapeDIncantation.ts`), jamais dans l'étape ; ce qui l'a
 *  ouverte attend sa fin (`differeLaSuite`). */
export function incantationStep(spec: IncantationSpec): BuiltCascadeStep {
  return {
    ...displayStep({ id: spec.id, kind: 'incantation', label: spec.label, icon: spec.icon, actorId: spec.actorId, meta: { incantation: spec.incantation, differeLaSuite: true } }),
    ...(spec.groupOwner ? { groupOwner: true } : {}),
    ...champsDuJeuDeGroupe(spec),
  };
}
