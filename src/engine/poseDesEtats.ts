/** Poser et retirer un État : pions, sources, durées. */
import { solderLesCritiques } from './suiviDesCritiques';
import { elanDe, perdreLElan, regleDElanJoue } from './elan';
import { degatsDeLEtatIgnores, traitCapability } from './traits/dispatch';
import { etatEcarteParLArmure } from './typesDeDegats';
import { plaiesOuvertesActives } from './plaiesOuvertes';
import { regimeDesBlessures } from './regimeDesBlessures';
import { constaterDeces } from './fortune';
import type { FabriqueDId } from './fabriqueDId';
import { Combatant, ActiveEffect, ConditionInstance, effectRef, type ConditionId, type EffectSource, type Entrave } from './types';
import { evalCondition } from './conditionsDuFlux';
import { conditionLockCtx } from './actorView';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, entreeOfferteDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import { type Applique, type DureeDuFait, type FaitDAvantage, type FaitDEtat, entreeDeFait } from './faits';
import { campOf, estUnHeros } from './relations';
import { groupAdvantage } from './advantagePool';
import { bonus, effectiveChar } from './characteristics';
import { passiveMods, opsDuPorteur } from './trauma';
import { settleHealedCriticals } from './evolutionDesTraumas';
import { incomingDamageNullified } from './mitigation';
import { effetsAgissants, memeSource, passifsPosesSur, passifsRecus } from './suspension';
import { eviterLePremier, eviteToujours } from './premierEvite';
import { featuresOf } from './combatFeatures/talents';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { applyOps } from './ops';
import type { ETATS_A_AUTEUR } from './etatsAAuteur.generated';
import { ETATS_HORS_DE_COMBAT } from './etatsHorsDeCombat';
import { encumbrancePenalties, palierAtteint } from './encumbrance';
import { hasActiveFlag } from './activeFlags';
import { isVehicle } from './coque';
import { cappedHealAmount } from './healing';
import { isInanimate, isObjet } from './structures';
import { featureLevel } from './combatFeatures/dispatch';
import { nomDe } from './nom';
import { effectiveTalents } from './talentEffects';
import { entreeDeSansObjet, type SourceDuFait } from './journal';
import { type RaisonDuRefus } from './raisonsDuRefus';
import {
  empileSurPionExistant,
  etatExige,
  etatNonCumulable,
  exigerUnEtatCompte,
  type FaitsDeLaPose,
  inscriptible,
  laPerteDElanRevientALEffet,
  onConditionGained,
  type PionLie,
  pionsPortes,
  type PorteurDEtats,
  type PoseDEtat,
} from './pionsDEtat';
import { COND } from './etatsNommes';

/** La durée d'une pose, que son fait porte. */
export type DureeDeLaPose = { roundsLeft: number } | { depuis: number; minutes: number } | { finDeRencontre: true };
/** Ce que dit une pose au-delà de son État et de son compte. */
export type ModalitesDePose = { pose?: Omit<PoseDEtat, 'derivedFrom' | 'source'>; duree?: DureeDeLaPose; source?: SourceDuFait };

/** La durée `d` d'une pose, à l'échéance que porte l'instance (`untilTime`). */
const dureeDeLInstance = (d: DureeDeLaPose | undefined) => (d && 'depuis' in d ? { untilTime: d.depuis + d.minutes } : d);
/** La durée `d` d'une pose, telle que son fait la dit. */
const dureeDuFait = (d: DureeDeLaPose): DureeDuFait =>
  ('roundsLeft' in d ? { rounds: d.roundsLeft } : 'minutes' in d ? { minutes: d.minutes } : { rencontre: true });

/** Les États dont la pose, ou les ops qu'ils jouent sur leur porteur, peuvent le mettre hors de combat, dérivés de
 *  `etats.json` (`scripts/gen-etats-a-auteur.mjs`) : leur pose nomme son auteur (`poserLEtat`). #5347 */
export type EtatAAuteur = (typeof ETATS_A_AUTEUR)[number];
/** Un id d'État dont la pose se passe d'auteur : un littéral connu hors `ETATS_A_AUTEUR`. Un id lu d'une donnée
 *  (`string`) peut en être un : sa pose nomme son auteur. */
export type EtatSansAuteur<N extends string> = string extends N ? never : N extends EtatAAuteur ? never : N;

/** La pose d'un État par `auteur` : la source de l'État (la dernière pose qui en nomme une la porte), et l'auteur de la
 *  bascule hors de combat qu'elle cause (`basculerHorsDeCombat`) ; ses conséquences vont dans `suites`. Rend le fait de
 *  l'élan que la pose fait perdre, `null` sans perte. #5347 ; LDB 16 l.7 ; CRB 042 l.55 */
export function poserEtat(
  c: Combatant, id: string, value: number, auteur: string | null, pose: PoseDEtat, duree: DureeDeLaPose | undefined, cat: Catalogue, suites: Applique,
): FaitDAvantage | null {
  return basculerHorsDeCombat(c, auteur, () => poserEtatSansBascule(c, id, value, auteur, pose, duree, cat, suites), cat);
}

/** La pose d'un État et ce qu'elle fait à l'élan : sa perte à toute pose (`etat`), ou au seul pion gagné d'une Condition
 *  (`conditionGagnee`, mesuré par `faitsDesPoses`) ; la réaction `onConditionGained` suit la même règle, une par pose.
 *  Un État hors de l'édition de la partie ne se pose pas (`entreeOfferteDe`). CRB 116 l.3-35 ; #1816 ; LDB 16 l.7 */
function poserEtatSansBascule(
  c: Combatant, id: string, value: number, sourceId: string | null, pose: PoseDEtat, duree: DureeDeLaPose | undefined, cat: Catalogue, suites: Applique,
): FaitDAvantage | null {
  etatExige(id, cat);
  if (entreeDe('etats', id, cat) && !entreeOfferteDe('etats', id, cat)) return null;
  const gagnes = pionsDuGain(c, id, value, pose, cat);
  if (gagnes <= 0) return null;
  const pions = gagnes + pionsDeLaSurcharge(c, id, pose, cat);
  const elanAvant = elanDe(c) !== 0 && !groupAdvantage(cat);
  const aLaPose = regleDElanJoue('etat', cat);
  const perteALaPose = elanAvant && aLaPose && !laPerteDElanRevientALEffet(c, cat) ? perdreLElan(c, 'tout', 'etat', cat, sourceId) : null; // LDB 16 l.7
  const gagne = faitsDesPoses(c, [id], () => poserLesPions(c, id, pions, sourceId, pose, duree, cat, suites)).length > 0;
  const faits: FaitsDeLaPose = {
    elanEnJeu: elanAvant && (aLaPose || (gagne && entreeDe('etats', id, cat)?.condition === true && regleDElanJoue('conditionGagnee', cat))),
    ...(pose.source && { source: pose.source }),
  };
  const perteAuGain = faits.elanEnJeu && !aLaPose && !laPerteDElanRevientALEffet(c, cat) ? perdreLElan(c, 'tout', 'conditionGagnee', cat, sourceId) : null; // CRB 042 l.7
  // EDOC 053 l.50
  if (gagne && id === COND.extenue && c.etapeDeRepos && c.etapeDeRepos.au === undefined) delete c.etapeDeRepos;
  if (aLaPose || gagne) onConditionGained?.(c, id, faits);
  return perteALaPose ?? perteAuGain;
}

/** Les `value` pions de l'État `id` que gagne `c`, un de moins à chaque gain qu'une de ses capacités réduit (`gainReduit`),
 *  sinon au premier d'une période (`premierEvite`), puis multipliés (`gainMultiplie`) ; aucun d'un État
 *  qu'il évite toujours. CRB 021 l.332, l.624 ; ADE II 21 l.483, l.501 ; DPG 34 l.201 ; RM 48 l.380 */
function pionsDuGain(c: Combatant, id: string, value: number, pose: PoseDEtat, cat: Catalogue): number {
  if (value <= 0) return value;
  if (eviteToujours(c, { quoi: 'etat', id }, cat)) return 0;
  if (pose.derivedFrom) return value;
  const reduit = featuresOf(c, cat).some(({ def }) => def.gainReduit?.etats.some((r) => r === id)) || eviterLePremier(c, { quoi: 'etat', id }, cat);
  const facteur = opsDuPorteur(c, 'gainMultiplie', cat).reduce((n, o) => (o.etat?.id === id ? n * o.facteur : n), 1);
  return (reduit ? value - 1 : value) * facteur;
}

/** Les pions d'Exténué que gagne de plus `c` Surchargé, au palier atteint (`extenueSupplementaire`), hors fatigue de la
 *  Surcharge et pions dérivés. LDB 61 l.33 ; LDB 51 l.195 */
function pionsDeLaSurcharge(c: Combatant, id: string, pose: PoseDEtat, cat: Catalogue): number {
  if (id !== COND.extenue || pose.derivedFrom || pose.deLaSurcharge || palierAtteint(c, cat) === 0) return 0;
  return encumbrancePenalties(c, cat).extenueSupplementaire;
}

/** L'État `portant` compte-t-il ses Rounds (`roundsDepuisLaPose`) depuis la pose de l'État `id` : la porte d'un de ses
 *  effets périodiques l'exige. LDB 16 l.74 ; CRB 042 l.103 */
const compteDepuis = (portant: string, id: string, cat: Catalogue): boolean =>
  !!entreeDe('etats', portant, cat)?.effects?.some(({ tousLes, flow }) => {
    if (tousLes == null || flow.kind !== 'test') return false;
    const porte = flow.test.when; // lecture déclarée : la porte AUTHORÉE nomme l'État dont la pose ouvre le compte, aucun Test ne se décide ici
    return !!porte && (porte.kind === 'all' ? porte.of : [porte]).some((c) => c.kind === 'compare' && 'etat' in c.subject && c.subject.etat === id);
  });

/** L'échéance que la durée `d` donne à chacun des pions qu'elle pose, `undefined` sans Rounds ni horloge. LDB 18 l.74 ; CRB 038 l.117 */
const echeanceDuPion = (d: DureeDeLaPose | undefined): Pick<PionLie, 'jusquA' | 'roundsLeft'> | undefined =>
  (!d || 'finDeRencontre' in d ? undefined : 'depuis' in d ? { jusquA: d.depuis + d.minutes } : { roundsLeft: d.roundsLeft });

/** Le verrou que `pose` met sur chacun de ses pions, `undefined` sans verrou. CRB 038 l.114, l.170, l.172 */
const verrouDuPion = ({ lockedUntil, unlockBy, deverrouillerSeulement }: PoseDEtat): Pick<PionLie, 'lockedUntil' | 'unlockBy' | 'deverrouillerSeulement'> | undefined =>
  (lockedUntil || unlockBy ? { ...(lockedUntil && { lockedUntil }), ...(unlockBy && { unlockBy, ...(deverrouillerSeulement && { deverrouillerSeulement }) }) } : undefined);

/** L'instance `inst`, reposée pour `duree`, dure la plus longue des deux : sans durée, puis l'horloge, puis la rencontre, puis les Rounds.
 *  LDB 16 l.115 */
function garderLaPlusLongue(inst: ConditionInstance, duree: ReturnType<typeof dureeDeLInstance>): void {
  const { roundsLeft, untilTime, finDeRencontre } = inst;
  if (roundsLeft == null && untilTime == null && !finDeRencontre) return;
  delete inst.roundsLeft;
  delete inst.untilTime;
  delete inst.finDeRencontre;
  if (!duree) return;
  const horloges = [untilTime, 'untilTime' in duree ? duree.untilTime : undefined].filter((x) => x != null);
  const rounds = [roundsLeft, 'roundsLeft' in duree ? duree.roundsLeft : undefined].filter((x) => x != null);
  if (horloges.length) inst.untilTime = Math.max(...horloges);
  else if (finDeRencontre || 'finDeRencontre' in duree) inst.finDeRencontre = true;
  else inst.roundsLeft = Math.max(...rounds);
}

/** L'entrave que la pose de `sourceId` donne à ses pions, `undefined` si elle n'oppose rien. LDB 16 l.66 */
function entraveDeLaPose({ escapeStrength, escapeThreshold, entangleOnFail, struggleDamage }: PoseDEtat, sourceId: string | null): Entrave | undefined {
  const entrave: Entrave = {
    ...(sourceId != null && { sourceId }), ...(escapeStrength != null && { escapeStrength }), ...(escapeThreshold != null && { escapeThreshold }),
    ...(entangleOnFail && { entangleOnFail }), ...(struggleDamage != null && { struggleDamage }),
  };
  return Object.keys(entrave).length ? entrave : undefined;
}

/** Les pions que pose `poserEtatSansBascule`, et leurs suites immédiates, versées à `suites`. */
function poserLesPions(
  c: Combatant, id: string, value: number, sourceId: string | null, pose: PoseDEtat, dureeDeLaPose: DureeDeLaPose | undefined, cat: Catalogue, suites: Applique,
): void {
  const { armeQuiEntrave, difficulty: difficulte, derivedFrom, source, blesse, magique, emplacement, regenerable } = pose;
  const etats = inscriptible(c).conditions;
  const existing = etats.find((x) => x.id === id);
  // CRB 038 l.111+114+117+155 ; LDB 18 l.74
  const parPion = !etatNonCumulable(id, cat) && !derivedFrom;
  const echeance = parPion ? echeanceDuPion(dureeDeLaPose) : undefined;
  const verrou = parPion && (pose.pionDistinct || echeance) ? verrouDuPion(pose) : undefined;
  const { lockedUntil, unlockBy } = verrou ? {} : pose;
  const duree = echeance ? undefined : dureeDeLInstance(dureeDeLaPose);
  const partage = !!existing && natifs(existing) > 0;
  const parEntrave = parPion && entreeDe('etats', id, cat)?.recover?.opposedBy === 'source';
  const entrave = parEntrave ? entraveDeLaPose(pose, sourceId) : undefined;
  const auteur = parEntrave ? null : sourceId;
  if (existing) {
    if (existing.reveilALArretDuSaignement) {
      delete existing.reveilALArretDuSaignement;
      if (duree) Object.assign(existing, duree);
    }
    empileSurPionExistant(existing, value, cat);
    if (lockedUntil != null) existing.lockedUntil = lockedUntil;
    if (unlockBy != null) existing.unlockBy = unlockBy;
    if (derivedFrom) existing.derivedFrom = derivedFrom;
    if (auteur != null) existing.sourceId = auteur;
    if (!echeance) garderLaPlusLongue(existing, duree);
  } else {
    etats.push({
      id, value: etatNonCumulable(id, cat) ? Math.min(1, value) : value, ...duree,
      ...(lockedUntil != null ? { lockedUntil } : {}),
      ...(unlockBy != null ? { unlockBy } : {}),
      ...(derivedFrom ? { derivedFrom } : {}),
      ...(auteur != null ? { sourceId: auteur } : {}),
      ...(entreeDe('etats', id, cat)?.effects?.some((e) => e.trigger === 'onRoundEnd' && e.tousLes != null) ? { roundsDepuisLaPose: 0 } : {}),
      ...(!derivedFrom && opsDuPorteur(c, 'retraitDiffere', cat).some((o) => o.etat.id === id) ? { retraitDiffere: true as const } : {}),
    });
    if (id === COND.inconscient && pose.causeDInconscience && !isInanimate(c) && regimeDesBlessures(cat).regime === 'crb') {
      if (pose.causeDInconscience === 'hemorragie') etats[etats.length - 1].reveilALArretDuSaignement = true;
      amorcerLaMortParCritiques(c, cat);
    }
  }
  if (!existing) for (const x of etats) if (x.roundsDepuisLaPose && compteDepuis(x.id, id, cat)) x.roundsDepuisLaPose = 0; // LDB 16 l.74 ; CRB 042 l.103
  if (pose.critiqueId && !derivedFrom && etatNonCumulable(id, cat)) {
    const inst = existing ?? etats[etats.length - 1];
    if (!inst.critiquesLies?.includes(pose.critiqueId)) (inst.critiquesLies ??= []).push(pose.critiqueId);
  }
  if (!derivedFrom && etatNonCumulable(id, cat)) lierLePionUnique(existing ?? etats[etats.length - 1], source, partage, regenerable);
  if (parPion && (echeance || verrou || pose.critiqueId || armeQuiEntrave != null || source || magique || entrave || difficulte || blesse || emplacement || regenerable)) {
    const inst = existing ?? etats[etats.length - 1];
    const fin = natifs(inst);
    for (let rang = fin - value + 1; rang <= fin; rang++) {
      (inst.pionsLies ??= []).push({ rang, ...(pose.critiqueId && { critiqueId: pose.critiqueId }), ...verrou, ...echeance,
        ...(armeQuiEntrave != null && { armeQuiEntrave }), ...(source && { source: structuredClone(source) }), ...(magique && { magique }), ...(entrave && { entrave }), ...(difficulte && { difficulty: difficulte }), ...(blesse && { blesse }), ...(emplacement && { emplacement }), ...(regenerable && { regenerable }) });
    }
  }
  if (id === COND.hemorragique || id === COND.inconscient) {
    resoudreHemorragieImmediate(c, suites, cat);
  }
}

// CRB 042 l.55+135
function saignementRetientLeReveil(c: Combatant, cat: Catalogue): boolean {
  return pionsPortes(c, COND.hemorragique) > 0 && regimeDesBlessures(cat).regime === 'crb';
}

/** Consomme la durée du sommeil sans annoncer un réveil empêché. CRB 042 l.55+135 */
export function differerReveilDuDormeur(c: Combatant, echu: (x: ConditionInstance) => boolean, cat: Catalogue): boolean {
  const inc = inscriptible(c).conditions?.find((x) => x.id === COND.inconscient);
  if (!inc || !echu(inc) || !saignementRetientLeReveil(c, cat)) return false;
  delete inc.roundsLeft;
  delete inc.untilTime;
  inc.reveilALArretDuSaignement = true;
  return true;
}

/** Un État est-il VERROUILLÉ ? Quatre formes, d'un même verdict :
 *  - le passif projeté qui le verrouille (op `etatTenace { verrou }`, LSS 38 l.15) ;
 *  - `unlockBy` (acte de soin, LDB 18) : l'acte NOMMÉ le lève, via `releaseConditionLocks` ;
 *  - `lockedUntil` de l'INSTANCE (LDB 18) : prédicat posé par le Critique qui a posé l'État ;
 *  - `lockedUntil` du TYPE (`etats.json`) : prédicat vrai de TOUTE instance de cet État, quelle que soit
 *    son origine — À Terre à 0 Blessure, LDB 18 l.15.
 *  Le prédicat s'évalue contre la vue du porteur (`conditionLockCtx`) ; les sujets hors de cette vue sont
 *  refusés AU PARSE. Tant qu'un verrou tient, le retrait natif (`retirerLEtat`) est inerte sur cet État. */
export function isConditionLocked(inst: ConditionInstance, c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return raisonVerrouEtat(inst, c, cat) !== undefined;
}

/** POURQUOI cet État ne se lève pas maintenant — la raison DU VERROU QUI TIENT, `undefined` si aucun.
 *  Les formes sont évaluées séparément, chacune avec SA raison : l'acte de soin attendu
 *  (`unlockBy`), le passif projeté qui le verrouille (op `etatTenace`, LSS 38 l.15), le prédicat posé par le Critique (`lockedUntil` d'instance), puis celui du TYPE
 *  (`EtatData.lockedUntil`, dont la raison est la donnée `lockedReason`). `isConditionLocked` lit ce
 *  même verdict : une seule évaluation, jamais deux copies du OU. */
export function raisonVerrouEtat(inst: ConditionInstance, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | undefined {
  // CRB 042 l.55. L'ordre des deux poses n'importe pas et le verrou individuel reste intact.
  if (inst.id === COND.inconscient && saignementRetientLeReveil(c, cat)) return { motif: 'etatVerrouille' };
  const acte = acteQuiLeve(inst);
  if (acte != null) return { motif: inst.unlockBy == null ? 'verrouJusquALaFinDeLaRencontre' : 'verrouParActe', acte };
  const passage = passifsRecus(c).find((m) => m.op.op === 'etatTenace' && m.op.verrou && m.op.etat.id === inst.id)?.src;
  if (passage) return { motif: 'verrouDUnPassif', etat: { id: inst.id }, par: passage };
  if (effetsAgissants(c).some((e) => e.etatRetenu === inst.id)) return { motif: 'etatVerrouille' }; // ZI 49 l.109
  const type = entreeDe('etats', inst.id, cat);
  if (inst.pionsLies && natifs(inst) > 0 && nombreProtege(inst, c, cat) >= natifs(inst)) return { motif: 'etatVerrouille' };
  if (!inst.lockedUntil && !type?.lockedUntil) return undefined; // aucun prédicat : rien à projeter
  const vue = conditionLockCtx(c, cat);
  if (inst.lockedUntil && !evalCondition(inst.lockedUntil, vue, cat)) return { motif: 'etatVerrouille' };
  if (type?.lockedUntil && !evalCondition(type.lockedUntil, vue, cat)) return { motif: 'verrouDeLEtat', etat: { id: inst.id } };
  return undefined;
}

/** La raison du verrou qui tient l'État `name` de `c` (`raisonVerrouEtat`), `undefined` s'il est absent ou libre. */
export function raisonVerrouDe(c: Combatant, name: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | undefined {
  const inst = c.conditions.find((x) => x.id === name);
  return inst && raisonVerrouEtat(inst, c, cat);
}

/** Blessures que la dépense d'un point de Détermination REND en retirant cet État (`EtatData.resolveHeals`,
 *  LDB 17 l.61) — EFFECTIVES : même plafond que le soin lui-même (`cappedHealAmount`, LDB 62 l.248). */
export function soinDeDetermination(c: Combatant, conditionId: string, cat: Catalogue): number {
  exigerUnEtatCompte(conditionId, cat);
  return cappedHealAmount(c, entreeDe('etats', conditionId, cat)?.resolveHeals ?? 0, cat);
}

/** L'acte de soin qui lève `inst` : son verrou d'acte, ou l'Aide médicale qui finit un État de rencontre. LDB 18 l.53 */
const acteQuiLeve = (inst: ConditionInstance): import('./types').ConditionUnlock | undefined =>
  inst.unlockBy ?? (inst.finDeRencontre ? 'medicalAid' : undefined);

/** Un acte `act` LÈVE-t-il un verrou d'État `unlockBy` (LDB 18) ? Le soin magique compte AUSSI comme Aide
 *  Médicale (LDB 18 l.309) → `magic` lève `medicalAid` ET `magic` ; sinon l'acte ne lève que son homonyme
 *  (Aide Médicale ne lève pas un verrou de Chirurgie ; la Chirurgie ne lève pas un verrou magique). */
function actLifts(unlockBy: import('./types').ConditionUnlock, act: import('./types').ConditionUnlock): boolean {
  return unlockBy === act || (act === 'magic' && unlockBy === 'medicalAid');
}

/** `c` porte-t-il un État dont l'acte `act` lève le verrou (`releaseConditionLocks` en retirerait un) ? */
export function aUnVerrouLevePar(c: Combatant, act: import('./types').ConditionUnlock): boolean {
  return [...c.conditions, ...etatsMisDeCote(c)].some((inst) => { const acte = acteQuiLeve(inst); return (acte != null && actLifts(acte, act)) || inst.pionsLies?.some((p) => p.unlockBy && actLifts(p.unlockBy, act)); });
}

/** Les instances d'État que les effets actifs de `c` ont mises de côté (`ActiveEffect.etatMisDeCote`). CRB 042 l.137 */
const etatsMisDeCote = (c: Combatant): ConditionInstance[] => (c.activeEffects ?? []).flatMap((e) => (e.etatMisDeCote ? [e.etatMisDeCote] : []));

/** Applique un acte de soin `act` : RETIRE tout État dont le verrou `unlockBy` est levé par cet acte (LDB 18 :
 *  « ne peut être retiré QUE par [acte] » ⇒ l'acte est ce qui le soigne), et lève le même verrou d'une instance mise de
 *  côté (`etatsMisDeCote`). SOURCE UNIQUE appelée à chaque point de soin (`receiveMedicalAid`/soin magique →
 *  medicalAid/magic ; fin de Chirurgie → surgery). Pur ; renvoie le journal. CRB 042 l.137 */
export function releaseConditionLocks(
  c: Combatant, act: import('./types').ConditionUnlock, cat: Catalogue = catalogueDuProcessus(), critiqueId?: string | null,
): Applique {
  const sortie: Applique = [];
  // Sans plaie sélectionnée, une seule chirurgie vise le premier critique encore verrouillé.
  const choisi = critiqueId !== undefined ? critiqueId : (act === 'surgery'
    ? c.conditions.flatMap((inst) => inst.pionsLies ?? []).find((p) => p.unlockBy === act && p.critiqueId)?.critiqueId : undefined);
  for (const inst of [...inscriptible(c).conditions]) {
    // « cannot be removed until » débloque (l.115), « only ... through » retire le seul pion visé (l.170+172).
    const vises = inst.pionsLies?.filter((p) => p.unlockBy && actLifts(p.unlockBy, act) && (choisi === undefined || p.critiqueId === choisi));
    if (vises?.length) {
      const retraits = new Set(vises.filter((p) => !p.deverrouillerSeulement));
      for (const p of vises) delete p.unlockBy;
      sortie.push(entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: inst.id, valeur: retraits.size ? -retraits.size : 0, verrouLeve: true }));
      if (retraits.size) retirerPionsCibles(c, inst, (p) => retraits.has(p), sortie, cat);
    }
    const acte = acteQuiLeve(inst);
    if (acte == null || !actLifts(acte, act)) continue;
    delete inst.unlockBy; // le verrou tombe → le retrait n'est plus inerte
    delete inst.finDeRencontre;
    const avant = inst.value;
    const consequences: Applique = [];
    retireEtat(c, inst.id, avant, 'natifs', consequences, cat); // LDB 18 l.53, l.306-309
    const apres = c.conditions.find((x) => x.id === inst.id)?.value ?? 0;
    sortie.push(entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: inst.id, valeur: apres - avant, verrouLeve: true }));
    sortie.push(...consequences);
  }
  for (const inst of etatsMisDeCote(c)) {
    for (const p of inst.pionsLies ?? []) if (p.unlockBy && actLifts(p.unlockBy, act) && (choisi === undefined || p.critiqueId === choisi)) delete p.unlockBy;
    const acte = acteQuiLeve(inst);
    if (acte == null || !actLifts(acte, act)) continue;
    delete inst.unlockBy;
    delete inst.finDeRencontre;
  }
  return sortie;
}

/** Le porteur a-t-il un État dont le retrait est VERROUILLÉ par la Chirurgie (LDB 18 : Hémorragie interne) ?
 *  Rend la Chirurgie proposable/soignante à l'Infirmerie même sans Blessure Critique chirurgicale porteuse. */
export function hasSurgeryLockedCondition(c: Combatant): boolean {
  return (c.conditions ?? []).some((x) => x.unlockBy === 'surgery' || x.pionsLies?.some((p) => p.unlockBy === 'surgery'));
}

/**
 * RETRAIT d'État — `porSaSource` réservé à la réconciliation des États DÉRIVÉS : elle EST la source du
 * pion marqué, elle seule peut donc l'emporter. Tout autre retrait (sommeil, soin, Détermination,
 * dissipation) s'arrête à la part NATIVE du pion : un État qu'un fait passif toujours vivant porte ne
 * se retire pas à la main (`LDB 20 l.182` ; le fait le reposerait de toute façon à la réconciliation).
 * Le VERROU (LDB 18) ne protège que des retraits NATIFS : un pion part avec sa source, verrouillé ou
 * non (#1695) — sinon il survivrait au fait qui le porte.
 *
 * Pions de l'État `name` qu'un retrait peut ôter à `c` : aucun si l'État est absent ou verrouillé (LDB 18),
 * hors pions qu'un canal passif porte ; tous par sa source (`parSaSource`) ; au repos (`parLeRepos`), sans ceux qui portent
 * leur propre échéance, et aucun d'un État qu'un passif projeté rend tenace (op `etatTenace`), sauf `eprouve`, son
 * Test réussi. LSS 36 l.9 ; MDG 53 l.62
 */
export function pionsRetirables(c: Combatant, name: string, parSaSource = false, cat: Catalogue = catalogueDuProcessus(), parLeRepos = false, eprouve = false): number {
  etatExige(name, cat);
  const existing = c.conditions.find((x) => x.id === name);
  if (!existing || (!parSaSource && isConditionLocked(existing, c, cat))) return 0;
  if (parLeRepos && passifsPosesSur(c).some((op) => op.op === 'etatTenace' && op.etat.id === name && !(eprouve && op.test))) return 0;
  return parSaSource ? existing.value : Math.max(0, natifs(existing) - nombreProtege(existing, c, cat, parLeRepos));
}
const natifs = (inst: ConditionInstance) => inst.value - (inst.derivedFrom?.stacks ?? 0);
/** Le pion `p` a-t-il sa propre suite (échéance, verrou, main, arme, Critique), au-delà de sa seule provenance ? */
const aSaSuite = ({ rang: _rang, source: _source, magique: _magique, blesse: _blesse, regenerable: _regenerable, ...suite }: PionLie): boolean => Object.keys(suite).length > 0;

/** Les exceptions que chaque Trait oppose aux Dégâts d'un État (`etatSansDegats`), par id de Trait. VDM 83 l.151 */
const exceptionsDesTraits = memoParIdentite((cat: Catalogue) => {
  const parTrait = new Map<string, NonNullable<NonNullable<EntreeDuDataset<'traits'>['capabilities']>['etatSansDegats']>>();
  for (const { id, capabilities } of collectionDuCatalogue('traits', cat)) if (capabilities?.etatSansDegats) parTrait.set(id, capabilities.etatSansDegats);
  return parTrait;
});

/** L'exception par laquelle les Dégâts de l'État `id` ne blessent pas `c` : celle d'un de ses Traits dont il a le Talent. VDM 83 l.151 */
export const exceptionDeLEtat = (c: Combatant, id: string, cat: Catalogue) => (c.traits ?? [])
  .flatMap((x) => exceptionsDesTraits(cat).get(x.id) ?? [])
  .find((x) => x.etat.id === id && effectiveTalents(c, cat).some((y) => y.talentId === x.talent.id));

/** Les pions de l'État `id` de `c` qui lui infligent leurs Dégâts : aucun sous l'Immunité à leur Type
 *  (`degatsDeLEtatIgnores`) ; les seuls marqués `blesse` sous une exception (`exceptionDeLEtat`), les seuls `magique` quand
 *  il ne subit que les attaques magiques ; sinon tous. Lu par le déclenchement des effets d'État, l'op `wounds` d'un État,
 *  l'entretien hors combat et l'IA. LDB 85 l.134, l.174 ; VDM 83 l.151 */
export function pionsQuiBlessent(c: Combatant, id: string, cat: Catalogue): number {
  const inst = c.conditions?.find((x) => x.id === id);
  if (!inst || degatsDeLEtatIgnores(c.traits, id, cat)) return 0;
  const epargne = !!exceptionDeLEtat(c, id, cat);
  const type = entreeDe('etats', id, cat)?.typeDeDegats?.id;
  const [nullifie, nullifieLaMagie] = [false, true].map((magique) => incomingDamageNullified(c, { types: type ? [type] : [], magique, provenance: 'autre' }, cat));
  if (nullifie && nullifieLaMagie) return 0;
  return epargne || nullifie ? inst.pionsLies?.filter((p) => (!epargne || p.blesse) && (!nullifie || p.magique)).length ?? 0 : inst.value ?? 1;
}

/** Deux provenances sont-elles la même, préparation et lanceur compris ? MSRC 09 l.7-23 ; EDOC 104 l.52 */
const memeProvenance = (a: EffectSource | undefined, b: EffectSource | undefined): boolean =>
  !!a && !!b && a.kind === b.kind && a.id === b.id && a.preparation === b.preparation && a.lancer?.parId === b.lancer?.parId;

/** `c` porte-t-il un pion de l'État `id` venu de `source` ? CRB 071 l.77 */
export const porteUnPionDe = (c: Combatant, id: string, source: EffectSource | undefined): boolean =>
  !!c.conditions.find((x) => x.id === id)?.pionsLies?.some((p) => memeProvenance(p.source, source));

/** L'objet à qui sont dus tous les pions de l'État `id` de `c`, sous une même préparation, `undefined` si l'un d'eux a une
 *  autre cause. CRB 042 l.119+135 */
function objetDeLEtat(c: Combatant, id: string): EffectSource | undefined {
  const inst = c.conditions.find((x) => x.id === id);
  if (!inst) return undefined;
  const causes = Array.from({ length: natifs(inst) }, (_, k) => inst.pionsLies?.find((p) => p.rang === k + 1 && p.source));
  const refs = [...causes.map((p) => (p ? effectRef(p) : undefined)), ...(inst.derivedFrom?.stacks ? [inst.derivedFrom.src] : [])];
  const [premiere] = refs;
  const preparation = causes[0]?.source?.preparation;
  return premiere?.category === 'trappings' && refs.every((r) => memeSource(r, premiere)) && causes.every((p) => p?.source?.preparation === preparation)
    ? { kind: 'objet', id: premiere.id, ...(preparation ? { preparation } : {}) } : undefined;
}

/** La règle qui a posé seule l'État non cumulable `inst`, `undefined` s'il a une autre cause. LSS 38 l.15 */
export function regleDeLaPose(inst: ConditionInstance | undefined, cat: Catalogue): EntreeDuDataset<'regles'> | undefined {
  const source = inst?.pionsLies?.[0]?.source;
  return source?.kind === 'regle' ? entreeDe('regles', source.id, cat) : undefined;
}

/** Le lien neuf du pion unique de `inst`. */
function ajouterLePion(inst: ConditionInstance): PionLie {
  const lien: PionLie = { rang: 1 };
  (inst.pionsLies ??= []).push(lien);
  return lien;
}

/** Le pion d'un État non cumulable n'est dû à sa `source` que s'il l'a posé seul : une autre cause qui le
 *  `partage`, ou le même Sort d'un autre lanceur, le garde. LDB 16 l.115 ; CRB 040 l.7 ; LDB 46 l.122 */
export function lierLePionUnique(inst: ConditionInstance, source: EffectSource | undefined, partage: boolean, regenerable?: string): void {
  const lien = inst.pionsLies?.find((p) => p.rang === 1);
  if (partage && lien?.regenerable !== regenerable) delete lien?.regenerable;
  if (!partage && source) { Object.assign(lien ?? ajouterLePion(inst), { source: structuredClone(source), ...(regenerable && { regenerable }) }); return; }
  if (!lien?.source || memeProvenance(source, lien.source)) return;
  delete lien.source;
  if (!aSaSuite(lien)) delete inst.pionsLies;
}

/** Le pion `p` résiste-t-il à un retrait ? Une échéance tient seule un pion de Blessure critique, et tout pion au repos.
 *  CRB 038 l.111-117 ; CRB 028 l.214 ; CRB 042 l.93-95 */
function protege(p: PionLie, c: Combatant, cat: Catalogue, parLeRepos: boolean): boolean {
  return (p.jusquA != null && (parLeRepos || p.critiqueId != null)) || (p.roundsLeft != null && p.critiqueId != null) || p.unlockBy != null || (!!p.lockedUntil && !evalCondition(p.lockedUntil, conditionLockCtx(c, cat), cat));
}

function nombreProtege(inst: ConditionInstance, c: Combatant, cat: Catalogue, parLeRepos = false): number {
  return inst.pionsLies?.filter((p) => protege(p, c, cat, parLeRepos)).length ?? 0;
}

/** Associe la main au dernier saignement natif. CRB 038 l.132 */
export function lierMainAuSaignement(c: Combatant, main: NonNullable<PionLie['main']>): boolean {
  const inst = inscriptible(c).conditions.find((x) => x.id === COND.hemorragique);
  if (!inst || natifs(inst) <= 0) return false;
  const rang = natifs(inst);
  const lien = inst.pionsLies?.find((p) => p.rang === rang);
  if (lien) lien.main = main;
  else (inst.pionsLies ??= []).push({ rang, main });
  return true;
}

/** Le premier pion libre part en premier. Les apports dérivés ne font pas partie des rangs.
 *  À l'échéance, seuls les pions de cette horloge disparaissent. CRB 038 l.111-117+132 */
function retirerPionsLies(c: Combatant, inst: ConditionInstance, n: number, cat: Catalogue, cible?: (p: PionLie) => boolean, portee: PorteeDuRetrait = 'natifs', verrouCompris = false): void {
  if (!inst.pionsLies?.length) return;
  const avant = inst.pionsLies;
  let retraits = 0;
  let precedent = 0;
  const restants: PionLie[] = [];
  for (const p of avant) {
    if (!cible) retraits += Math.min(n - retraits, p.rang - precedent - 1);
    precedent = p.rang;
    if (cible ? cible(p) : retraits < n && (verrouCompris || !protege(p, c, cat, auRepos(portee)))) retraits++;
    else restants.push({ ...p, rang: p.rang - retraits });
  }
  if (restants.length) inst.pionsLies = restants;
  else delete inst.pionsLies;
  if (c.handGates && avant.some((p) => p.main)) {
    c.handGates = c.handGates.filter((main) => !avant.some((p) => p.main === main) || restants.some((p) => p.main === main));
    if (!c.handGates.length) delete c.handGates;
  }
}

/** Les pions liés de l'État `id` de `c` que `vise` désigne passent aux premiers rangs natifs, d'où un retrait part. LDB 16 l.66 */
export function mettreEnTete(c: Combatant, id: ConditionId, vise: (p: PionLie) => boolean): void {
  const inst = inscriptible(c).conditions.find((x) => x.id === id);
  if (!inst?.pionsLies) return;
  const rangs = Array.from({ length: natifs(inst) }, (_, k) => inst.pionsLies?.find((p) => p.rang === k + 1));
  const [vises, autres] = [rangs.filter((p) => p && vise(p)), rangs.filter((p) => !p || !vise(p))];
  inst.pionsLies = [...vises, ...autres].flatMap((p, k) => (p ? [{ ...p, rang: k + 1 }] : []));
}

function retirerPionsCibles(c: Combatant, inst: ConditionInstance, cible: (p: PionLie) => boolean, journal: Applique, cat: Catalogue): void {
  const n = inst.pionsLies?.filter(cible).length;
  if (!n) return;
  retirerPionsLies(c, inst, n, cat, cible);
  inst.value -= n;
  if (!inst.value) purgerEtats(c, (x) => x === inst, journal, cat);
  else journal.push(...solderLesCritiques(c, cat));
}

/** Retire de `c` les pions liés que `vise` désigne dans leur État, sans toucher leurs voisins, chaque retrait dit par son fait,
 *  `tous` quand l'État sort tout entier. CRB 038 l.117+155 ; LDB 62 l.256 ; CRB 086 l.238 */
export function retirerLesPions(c: Combatant, vise: (p: PionLie, inst: ConditionInstance) => boolean, journal: Applique, cat: Catalogue): void {
  for (const inst of [...c.conditions]) {
    const vises = new Set(inst.pionsLies?.filter((p) => vise(p, inst)));
    if (!vises.size) continue;
    journal.push(entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: inst.id, valeur: -vises.size, ...(vises.size === inst.value ? { tous: true } : {}) }));
    retirerPionsCibles(c, inst, (p) => vises.has(p), journal, cat);
  }
}

/** Retire de `c` les pions de la Blessure critique `occurrence` qu'il régénère ; un pion partagé demeure, délié d'elle.
 *  LDB 85 l.296 ; CRB 115 l.202 */
export function retirerLesPionsRegeneres(c: Combatant, occurrence: string, journal: Applique, cat: Catalogue): void {
  for (const x of inscriptible(c).conditions) if (x.critiquesLies) x.critiquesLies = x.critiquesLies.filter((id) => id !== occurrence);
  retirerLesPions(c, (p) => p.regenerable === occurrence, journal, cat);
}

/** L'arme d'uid `uid` tient-elle un pion d'un des `combattants` ? LDB 62 l.256 ; CRB 086 l.238 */
export function armeTientUnPion(combattants: readonly Combatant[], uid: string): boolean {
  return combattants.some((c) => c.conditions.some((x) => x.pionsLies?.some((p) => p.armeQuiEntrave === uid)));
}

/** Un pion lié dont l'échéance d'horloge est atteinte à la minute `a`. */
export const pionLieEchu = (a: number) => (p: PionLie): boolean => p.jusquA != null && p.jusquA <= a;

/** Retire les pions dont l’échéance individuelle est atteinte à la minute donnée. */
export function echoirPionsLies(c: Combatant, a: number, journal: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  retirerLesPions(c, pionLieEchu(a), journal, cat);
}

/** Les pions qu'un retrait peut ôter : les natifs libres (`pionsRetirables`), les mêmes sans échéance propre, ceux que le Test d'un
 *  État tenace rend au repos, les natifs
 *  verrou compris, ou tous ceux de sa source. CRB 042 l.33, l.93-95 */
type PorteeDuRetrait = 'natifs' | 'parLeRepos' | 'parLeReposEprouve' | 'verrouCompris' | 'parSaSource';

const auRepos = (portee: PorteeDuRetrait): boolean => portee === 'parLeRepos' || portee === 'parLeReposEprouve';

export function retireEtat(c: Combatant, name: string, value: number, portee: PorteeDuRetrait, a: Applique, cat: Catalogue, ctx?: OpsCtx): void {
  const existing = inscriptible(c).conditions.find((x) => x.id === name);
  const libres = Math.min(value, pionsRetirables(c, name, portee === 'parSaSource', cat, auRepos(portee), portee === 'parLeReposEprouve'));
  if (!existing) return;
  const n = portee === 'verrouCompris' ? Math.min(value, natifs(existing)) : libres;
  if (n <= 0) return;
  if (portee !== 'parSaSource') retirerPionsLies(c, existing, n, cat, undefined, portee, n > libres);
  existing.value -= n;
  if (existing.value <= 0) {
    const avant = new Set(c.conditions.map((x) => x.id));
    inscriptible(c).conditions = c.conditions.filter((x) => x.id !== name);
    const sansSonEtat = (e: ActiveEffect) => e.tantQueEtat === name && !e.flowAtExpiry;
    if (c.activeEffects?.some(sansSonEtat)) c.activeEffects = c.activeEffects.filter((e) => !sansSonEtat(e)); // CRB 070 l.448
    const sansSuite = portee === 'parSaSource' && existing.derivedFrom?.sansSuite;
    sortirEtats(c, [name], avant, () => !sansSuite, a, cat, ctx);
  }
  // POINT UNIQUE de retrait d'État → une Blessure critique dont tous les États associés sont tombés
  // est GUÉRIE (LDB 18 l.302) : octroie la cicatrice post-guérison (Blessure spectaculaire / Nez cassé, l.61/72).
  a.push(...settleHealedCriticals(c, cat), ...solderLesCritiques(c, cat));
}

/** Les ops que joue la sortie de `id` sur un porteur qui portait `portes` juste avant : `EtatData.aLaSortie`, hors
 *  la pose dont l'`unlessCondition` est portée. #4993 */
function opsDeSortie(id: string, portes: ReadonlySet<string>, cat: Catalogue): GameOp[] {
  return (entreeDe('etats', id, cat)?.aLaSortie ?? []).filter((o) => !(o.op === 'condition' && o.unlessCondition && portes.has(o.unlessCondition.id)));
}

/** Aucun objet ne naît d'une sortie jouée hors de tout contexte d'op. */
const SANS_FABRIQUE: FabriqueDId = () => { throw new Error('sortie d’État : une op qui crée un objet exige le contexte de son retrait'); };

/** LA SORTIE des États `ids`, dont la dernière instance vient de quitter `c`, qui portait `portesAvant` : la
 *  conséquence que chacun déclare (`opsDeSortie`) est jouée (`applyOps`), ses faits émis dans `a`, hors la pose que `garde`
 *  refuse au porteur ; `ctx` : l'op qui retire et son heure, sans laquelle une pose reste sans échéance.
 *  LDB 16 l.58, l.78, l.109, l.119, l.129 ; AA 42 l.11 ; TT 04 l.221. */
function sortirEtats(c: Combatant, ids: readonly string[], portesAvant: ReadonlySet<string>, garde: (x: ConditionInstance) => boolean, a: Applique, cat: Catalogue, ctx?: OpsCtx): void {
  for (const id of ids) {
    // Main ensanglantée (AA 46 l.49) : les gates de main (op `handGate`) durent « tant que vous êtes sous
    // l'effet de cet État ».
    if (id === COND.hemorragique) {
      delete c.handGates;
      if (c.conditions.some((x) => x.reveilALArretDuSaignement)) reprendreConnaissance(c, a, undefined, cat);
    }
    if (id === COND.inconscient) delete c.roundsAvantMortParCritiques; // CRB 038 l.92
    for (const op of opsDeSortie(id, portesAvant, cat)) {
      if (op.op === 'condition') {
        if (!garde({ id: op.id.id, value: 1 })) continue;
        if (ctx?.now === undefined) { a.push(...poserLEtat(c, op.id.id, 1, cat, { auteur: null, ...(etatReserveALaMagie(c, id, cat) && { pose: { magique: true } }) })); continue; }
      }
      a.push(...applyOps(c, [op], {
        idNeuf: ctx?.idNeuf ?? SANS_FABRIQUE, resolveTrapping: ctx?.resolveTrapping, now: ctx?.now, auteurId: null, source: { kind: 'etat', id }, catalogue: cat,
      }));
    }
  }
}

/** PURGE : retire de `c` toute instance d'État que `pred` désigne, verrou compris, par la même sortie que
 *  `retirerLEtat` ; une conséquence que `pred` désignerait n'est pas posée. */
export function purgerEtats(c: Combatant, pred: (x: ConditionInstance) => boolean, a: Applique, cat: Catalogue): void {
  const sortis = (c.conditions ?? []).filter(pred).map((x) => x.id);
  if (!sortis.length) return;
  const avant = new Set(c.conditions.map((x) => x.id));
  inscriptible(c).conditions = c.conditions.filter((x) => !pred(x));
  sortirEtats(c, sortis, avant, (x) => !pred(x), a, cat);
  a.push(...settleHealedCriticals(c, cat), ...solderLesCritiques(c, cat));
}

/** Un Trait de `c` réserve-t-il l'État `id` aux sources magiques (`etatsDeSourceMagique`) ? VDM 83 l.155 */
export const etatReserveALaMagie = (c: Combatant, id: string, cat: Catalogue): boolean =>
  (c.traits ?? []).some((x) => entreeDe('traits', x.id, cat)?.capabilities?.etatsDeSourceMagique?.some((e) => e === id));

/** `entite` est-elle un mal que `c` ne porte que de magie : une maladie, un symptôme, un État réservé
 *  (`etatReserveALaMagie`) ? Ses suites en viennent aussi. VDM 83 l.155, l.159 */
export const suiteDUnMalMagique = (c: Combatant, entite: EffectSource | undefined, cat: Catalogue): boolean =>
  entite?.kind === 'maladie' || entite?.kind === 'symptome' || (entite?.kind === 'etat' && etatReserveALaMagie(c, entite.id, cat));

/** Les ops passives de `c` : ses passifs (`passiveMods`), ses Traits, inhérents compris (`passiveMods` ne lit que ceux
 *  appliqués en direct), et les objets qu'il possède, portés ou non. EERC 008 l.41 */
export function opsPassivesDe(c: Combatant, cat: Catalogue): OpPassive[] {
  return [
    ...passiveMods(c, cat).map((m) => m.op),
    ...(c.traits ?? []).flatMap((tr) => entreeDe('traits', tr.id, cat)?.passive ?? []),
    ...(c.items ?? []).flatMap((it) => it.passive ?? []),
  ];
}

/** `c` est-il immunisé à l'État `id` : un objet, qui n'en subit aucun (`isObjet`), une op `conditionWard` de ses ops passives (`opsPassivesDe`), ou une armure complète qui résiste
 *  à son Type (`etatEcarteParLArmure`). LDB 16 l.5 ; HEPG 09 l.80 ; EERC 008 l.41 ; ZI 47 l.137, l.247 ; AA 40 l.57 */
export function immuniseALEtat(c: Combatant, id: string, cat: Catalogue): boolean {
  return isObjet(c) || etatEcarteParLArmure(c, id, undefined, cat) || opsPassivesDe(c, cat).some((op) => op.op === 'conditionWard' && op.etats.some((e) => e === id));
}

/** La pose de `n` pions de `id` sur `c` : son fait, l'élan que la pose fait perdre, puis ses suites, à la `source` de
 *  `m` ; sur un porteur immunisé (`immuniseALEtat`) ou qui réserve l'État à la magie (`etatReserveALaMagie`), rien que la
 *  raison du refus (`entreeDeSansObjet`). Un État qui peut mettre hors de combat (`ETATS_A_AUTEUR`), ou lu d'une donnée,
 *  nomme son auteur. #5347 ; LDB 16 l.7 ; CRB 042 l.55 ; VDM 83 l.155 ; #7465 */
export function poserLEtat<N extends string>(
  c: Combatant, id: N, n: number, cat: Catalogue,
  ...[m]: [N] extends [EtatSansAuteur<N>] ? [m?: ModalitesDePose] : [m: ModalitesDePose & { auteur: string | null }]
): Applique;
export function poserLEtat(c: Combatant, id: string, n: number, cat: Catalogue, m: ModalitesDePose & { auteur?: string | null } = {}): Applique {
  if (n > 0 && immuniseALEtat(c, id, cat)) return [entreeDeSansObjet(nomDe(c), { op: 'condition', etat: id })];
  const suites: Applique = [];
  let perte: FaitDAvantage | null = null;
  const entite = m.source?.entite;
  if (etatReserveALaMagie(c, id, cat) && !m.pose?.magique && !suiteDUnMalMagique(c, entite, cat)) return [entreeDeSansObjet(nomDe(c), { op: 'condition', etat: id, magieSeule: true })];
  const provenance = entite?.kind === 'etat' ? objetDeLEtat(c, entite.id) : entite && ['objet', 'sort', 'priere', 'regle', 'symptome'].includes(entite.kind) || entite?.lancer ? entite : undefined;
  const faits = faitsDesPoses(c, [id], () => { perte = poserEtat(c, id, n, m.auteur ?? null, { ...m.pose, ...(provenance && { source: provenance }) }, m.duree, cat, suites); });
  const duree = m.duree && dureeDuFait(m.duree);
  return [
    ...faits.map((f) => entreeDeFait(c, duree ? { ...f, duree } : f, m.source)),
    ...(perte ? [entreeDeFait(c, perte, m.source)] : []),
    ...suites,
  ];
}

/** Le retrait de `n` pions de l'État `id` de `c`, ou de tous (`'tous'`), à la `portee` du retrait : son fait, à la
 *  `source` qui le cause, puis les suites de sortie. Le fait porte `tous` quand `c` ne porte plus l'État. Le premier
 *  retrait d'un État au retrait différé (`retraitDiffere`) n'ôte rien et consomme le différé. Les États de `c` déclarés
 *  retirés avec `id` (`EtatData.retireAvec`) partent tout entiers au même geste, que `c` porte `id` ou non. `ctx` : le contexte
 *  de l'op qui retire, que joue la sortie (`aLaSortie`).
 *  CRB 115 l.62 ; CRB 042 l.33 ; EER 084 l.77-85 */
export function retirerLEtat(
  c: Combatant, id: ConditionId, n: number | 'tous', cat: Catalogue, source?: SourceDuFait, portee: Exclude<PorteeDuRetrait, 'parSaSource'> = 'natifs', ctx?: OpsCtx,
): Applique {
  const avec = c.conditions.filter((x) => entreeDe('etats', x.id, cat)?.retireAvec?.some((e) => e === id)).map((x) => x.id);
  const vises = [id, ...avec].filter((vise) => {
    const differe = inscriptible(c).conditions.find((x) => x.id === vise && x.retraitDiffere);
    delete differe?.retraitDiffere;
    return !differe;
  });
  const suites: Applique = [];
  const ote = (vise: string): number | 'tous' => (vise === id ? n : 'tous');
  const faits = faitsDesPoses(c, vises, () => {
    for (const vise of vises) {
      const pions = ote(vise);
      retireEtat(c, vise, pions === 'tous' ? pionsPortes(c, vise) : pions, portee, suites, cat, ctx);
    }
  });
  return [...faits.map((f) => entreeDeFait(c, ote(f.id) === 'tous' && !porteEtat(c, f.id) ? { ...f, tous: true } : f, source)), ...suites];
}

/** Vérifie un état déjà porté, y compris pendant une partie composée sans sa déclaration. */
export function porteEtat(c: PorteurDEtats, id: ConditionId): boolean {
  return c.conditions.some((etat) => etat.id === id);
}

/** Le délai avant la mort d'un porteur de plus de Critiques que sa limite, qui vient de subir l'Inconscient. CRB 038 l.92 */
export function amorcerLaMortParCritiques(c: Combatant, cat: Catalogue): void {
  const be = limiteDeCritiques(c, cat);
  if ((c.criticalWounds ?? 0) > be) c.roundsAvantMortParCritiques = be;
}

export const seuilHemorragique = 10;

/** CRB 042 l.55. Le dernier des trois faits déclenche la mort, quel que soit leur ordre. */
export function hemorragieImmediate(c: Combatant, cat: Catalogue): boolean {
  if (c.dead || c.outOfRencontre) return false;
  if (c.mortEnSuspens?.cause.genre === 'hemorragie') return true;
  return c.wounds?.current === 0 && pionsPortes(c, COND.hemorragique) >= seuilHemorragique
    && porteEtat(c, COND.inconscient) && regimeDesBlessures(cat).regime === 'crb' && !hasActiveFlag(c, 'mortSuspendue');
}

/** CRB 042 l.55. Avec Destin, le balayage de la résolution offre le choix avant de constater la mort. */
export function resoudreHemorragieImmediate(c: Combatant, sortie: Applique, cat: Catalogue): void {
  if (!hemorragieImmediate(c, cat)) return;
  const auteur = sourceDeLEtat(c, COND.hemorragique);
  if ((c.fate ?? 0) > 0) c.mortEnSuspens ??= { cause: { genre: 'hemorragie' }, auteur };
  else constaterDeces(c, { genre: 'hemorragie' }, auteur, sortie, cat);
}

/** LDB 18 l.42-46 ; AA 45 l.43-45 ; CRB 038 l.96-98 ; MDG 70 l.5 ; MSRC 29 l.31 ; EDOC 047 l.25. */
export function usesSuddenDeath(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (isInanimate(c)) return false;
  if (estUnHeros(c) ? c.important !== false : campOf(c) === 'groupe') return false; // LDB 18 l.46 ; AA 45 l.45 ; MyEdO/game#5979
  const mode = regle('combat-mort-subite', cat);
  if (mode === 'off') return false;
  const { regime } = regimeDesBlessures(cat);
  // AA 45 l.45 écarte le porteur des figurants. CRB 038 l.98 l'exclut même en mode « tous ».
  const protegeParTalent = regime === 'crb' || (regime === 'aa' && mode === 'figurants');
  if (protegeParTalent && featureLevel(c, 'exclutMortSubite', cat) > 0) return false;
  return mode === 'tous' || regime === 'aa' || !c.important; // LDB 18 l.46
}

/** Mort subite qui met hors de combat à 0 Blessure, sans Inconscient : `aa` seulement (AA 45 l.43). En
 *  `ldb`, la sortie passe par le dépassement (LDB 18 l.46), qui pose l'Inconscient. */
export function horsDeCombatParMortSubite(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!c.wounds && c.wounds.current <= 0 && regimeDesBlessures(cat).regime === 'aa' && usesSuddenDeath(c, cat);
}

/** Terrassé : mort, ou Inconscient, ou figurant sorti par la Mort Subite, ou COQUE coulée, ou objet noté BE et B brisé à 0
 *  Blessure (EDO 80 l.11-17), ou objet INERTE détruit, que nulle Blessure n'abat, ou
 *  créature dont un Trait porte `horsDeCombatAZero` à 0 Blessure (LDB 85 l.98 ; CRB 115 l.88, l.362). Un héros à 0 PB reste actif (À Terre) — pas
 *  terrassé (LDB 18 l.15). Une Structure ou une coque à 0 reste en jeu (AA 77 l.22, MDG 70 l.5, MSRC 29 l.31). */
export function estTerrasse(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (c.dead || c.inert) return c.dead === true;
  if (isVehicle(c)) return ETATS_HORS_DE_COMBAT.vehicule.some((id) => porteEtat(c, id)); // MDG 70 l.23 ; EER 014 l.109
  if (isObjet(c)) return c.wounds.current <= 0;
  return porteEtat(c, ETATS_HORS_DE_COMBAT.personne) || horsDeCombatParMortSubite(c, cat)
    || (c.wounds?.current <= 0 && traitCapability(c.traits, 'horsDeCombatAZero', cat)); // LDB 85 l.98 ; CRB 115 l.88, l.362
}

/** Hors de combat : sorti de la rencontre, sa mort en suspens, ou terrassé. LDB 17 l.29 */
export function isOutOfAction(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return c.outOfRencontre === true || !!c.mortEnSuspens || estTerrasse(c, cat);
}

/** La primitive de bascule : `geste` joué sur `c` ; s'il le met hors de combat (`isOutOfAction`) ou à 0 Blessure, `auteur` en est
 *  l'auteur (`misHorsDeCombatPar`), `null` quand le chemin n'en a pas, et `source`, à 0 Blessure, en est la
 *  cause (`reduitAZero`). #5347 ; #5578 ; EDOC 104 l.52 */
export function basculerHorsDeCombat<T>(c: Combatant, auteur: string | null, geste: () => T, cat: Catalogue = catalogueDuProcessus(), { cause, source }: { cause?: 'maladresseDeSoin'; source?: EffectSource } = {}): T {
  const avant = isOutOfAction(c, cat);
  const pb = c.wounds?.current;
  const issue = geste();
  if (pb != null && c.wounds.current < pb) delete c.soinJusqua; // LDB 43 l.20
  // CRB 038 l.31. Toute perte effective expose une fois dans la journée, même sans Critique.
  if (pb != null && c.wounds.current < pb && !isInanimate(c) && plaiesOuvertesActives(cat)
    && !traitCapability(c.traits, 'etatsDeSourceMagique', cat)) c.plaieOuverte = true; // VDM 83 l.159
  // CRB 038 l.17. Les coups et les pertes hors attaque passent tous par la bascule.
  // Une scène ou un combat sans perte ne rend pas un jet déjà consommé.
  if (!cause && pb != null && c.wounds.current < pb && !c.perteDePBDansLaRencontre && regimeDesBlessures(cat).regime === 'crb') {
    c.soinRencontreUtilise = false;
    if (c.perteDePBDansLaRencontre === false) c.perteDePBDansLaRencontre = true;
  }
  if (!avant && (isOutOfAction(c, cat) || (pb != null && pb > 0 && c.wounds.current <= 0))) c.misHorsDeCombatPar = auteur;
  if (pb != null && pb > 0 && c.wounds.current <= 0) c.reduitAZero = source ? { source: structuredClone(source) } : {}; // #2097
  return issue;
}

/** La source de l'État `inst` : l'auteur de l'instance, ou celui du dernier pion encore présent qui en nomme un. #5347 */
export const sourceDeLInstance = (inst: ConditionInstance | undefined): string | null =>
  inst?.sourceId ?? inst?.pionsLies?.flatMap(({ entrave }) => entrave?.sourceId ?? []).pop() ?? null;

/** La source de l'État `id` que `c` porte (`sourceDeLInstance`), `null` sans source. #5347 */
export const sourceDeLEtat = (c: Combatant, id: ConditionId): string | null => sourceDeLInstance(c.conditions.find((x) => x.id === id));

/** Limite de Blessures Critiques actives (`inDeathCondition`). LDB 18 l.34. */
export function limiteDeCritiques(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return bonus(effectiveChar(c, 'endurance', cat));
}

/** Les faits d'État que `poser` a produits sur `c`, pour les États `ids` : la variation de leurs pions, sans ligne. */
export function faitsDesPoses(c: Combatant, ids: readonly ConditionId[], poser: () => void): FaitDEtat[] {
  const avant = ids.map((id) => pionsPortes(c, id));
  poser();
  return ids.flatMap((id, i): FaitDEtat[] => {
    const valeur = pionsPortes(c, id) - avant[i];
    return valeur ? [{ genre: 'etat', cible: c.id, camp: campOf(c), id, valeur }] : [];
  });
}

/** Reprendre connaissance (LDB 18 l.15), sauf verrou (LDB 16 l.105) : émet dans `a` le fait `inconscient` retiré, puis
 *  ses suites. SOURCE UNIQUE du réveil par les PB (soin `applyHealWounds`, repos `applyRecoveryDay`). */
export function reprendreConnaissance(c: Combatant, a: Applique, source: SourceDuFait | undefined, cat: Catalogue = catalogueDuProcessus()): void {
  const inc = c.conditions.find((x) => x.id === COND.inconscient);
  if (!inc || isConditionLocked(inc, c, cat)) return;
  if ((inc.roundsLeft != null || inc.untilTime != null) && regimeDesBlessures(cat).regime === 'crb') return;
  a.push(...retirerLEtat(c, COND.inconscient, inc.value, cat, source));
}
