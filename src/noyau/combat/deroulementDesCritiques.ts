/** Les critiques d’un coup, planifiés puis joués un à un. */
import { hitLocationByShape } from '../../engine/localisationDuCoup';
import { provenanceDuCoup } from '../planDeNavire';
import { issueAgregee, reverseRoll } from '../../engine/tests';
import type { SauvegardeSuite } from '../pendings/coup';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type {
  PendingDeviation,
  PendingCritSeverity,
  CoupSuspendu,
  CoupAReprendre,
  CoupDeTouche,
  DecisionDeCritique,
  DeviationCtx,
  GardeDeSeverite,
  IllusionDeCritique,
  SeveriteAReposer,
} from '../pendings/critique';
import type { CascadeTableDecl, CascadeStep } from '../pendings/cascade';
import type { PendingAmorti } from '../pendings/suiteDuCoup';
import type { Combatant, HitLocation, Weapon } from '../../engine/types';
import { t as tr } from '../../i18n';
import type { FaitApplique, FaitDObjet } from '../../engine/faits';
import { locationLabel, profilDuCoup, jugerLaLocalisation, toucheATrancher, toucheAvecPrise, localisationATirer } from '../../engine/combat';
import { compteDuCoup, apresDeviations, coupAApplique, toucheAuJetPose } from '../../engine/toucheResolue';
import type { CompteDuCoup } from '../../engine/combat';
import type { AttackResult } from '../../engine/modeDeCombat';
import { avantageDuCoup, avantagesAuJet, etatDAvantage } from './advantagePool';
import { qualiteACapacite, severiteDesCritiquesDe } from '../../engine/qualities/dispatch';
import { degatsDArmureEnPlus, severiteEnPlus } from '../../engine/combatFeatures/dispatch';
import type { SpellLike } from '../../engine/canauxDeMagie';
import { demandesDeDes } from '../../engine/faitsDOp';
import { reecrireLesOps } from '../../engine/marcheDuFlux';
import { applyOps } from '../../engine/ops';
import { attribuerLesEffetsPoses, sourceDuCtx, durationFromCtx, type OpsCtx } from '../../engine/ops/contexte';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { critiqueDoc } from '../../data/schemas/catalogue/criticals';
import type { JeuDeCritique } from '../../data/schemas/catalogue/criticals';
import { inBattleId, porteurParId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { campOf } from '../../engine/relations';
import { damageArmour, deviatableArmourAt } from '../../engine/items/usure';
import { consumeActiveFlag, hasActiveFlag } from '../../engine/activeFlags';
import { jeuDeCritique, estUnCoupCritique, regimeDePorteur, severiteDuPorteur, critTableKeyFor, opsIllusoires } from '../../engine/critical';
import type { OrigineCritique, CriticalResolved, CritTableKey } from '../../engine/critical';
import { poserDesSequellesPassageres } from '../../engine/trauma';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { tableDeLocalisation } from '../tablesDeLocalisation';
import { echelleDe } from '../../geometry/grid';
import { porteeEnCases } from '../../engine/grid';
import { combatantsWithinRadius } from '../monde/combatGeometry';
import { revealPurpose } from '../effets/journal';
import { ouvrirLesDes } from '../effets/ops';
import { tenuParUnHumain } from '../sieges';
import { routeTriggeredTest } from './testsSubis';
import { toucheAuJet } from './hitModifiers';
import { pushStep } from '../cascade';
import { recompteurDuCoup } from './compteDuCoupSuspendu';
import { pushChoice, choiceStep } from '../rollSeam';
import { gardeDeDeuxJets, plusBas, tableStep } from '../etapesATable';
import { stepPrecision } from '../libellesDeJet';
import type { TableSpec } from '../etapesATable';
import type { BuiltCascadeStep } from '../stepBrand';
import type { EntreeDuJournal } from '../../engine/journal';
import { gardeDuCritique } from './arme';
import { rederiverSesArmes } from '../../engine/items/lacher';
import { reponseAuCritique } from '../../engine/petitsProdiges';
import { dataLabel } from '../../data/schemas/dataLabel';

/** Tables d'étape des Blessures critiques du LDB (une par table de rattachement — les six Localisations
 *  s'y projettent par `critTableKeyFor`). Les fourchettes et les ids STABLES viennent de la DONNÉE
 *  (`criticals.json`, lue par `critTableRows`, famille mémoïsée sur les datasets du seam) ; la ligne
 *  d'affichage est le libellé de l'entrée atteinte. */
export const CRIT_TABLE_IDS: Record<CritTableKey, string> = {
  tete: 'criticals-tete', bras: 'criticals-bras', corps: 'criticals-corps', jambe: 'criticals-jambe',
};
/** LDB 18 l.53 ; CRB 038 l.45-53 ; AA 45 l.15 ; #974 */
export function tableDeSeverite(jeu: JeuDeCritique, key: CritTableKey, cat: Catalogue): string {
  return jeu === 'ldb' ? CRIT_TABLE_IDS[key] : critiqueDoc(jeu, key, cat).id;
}

/** LDB 18 l.17+53 ; LDB 41 l.170 ; CRB 038 l.45-53 ; AA 45 l.15 */
export function critSeverityDecl(
  target: Combatant, location: HitLocation, overkill: number, twice: boolean | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), severite = 0, origine?: OrigineCritique,
): CascadeTableDecl {
  const jeu = jeuDeCritique(twice, cat);
  return {
    tableId: tableDeSeverite(jeu, critTableKeyFor(location), cat),
    mod: severiteDuPorteur(jeu, target, overkill, cat, origine) + severite, clamp: 'minimum',
    ...(hasActiveFlag(target, 'critiqueFatal') ? { forcedRoll: DE_DU_CRITIQUE_FATAL } : {}),
  };
}
/** VDM 45 l.133 */
const DE_DU_CRITIQUE_FATAL = 100;

/** L'étape de sévérité `etape` d'une Blessure critique que `inflige` porte : doublée par la porte de garde sous
 *  `garde` (`gardeDuCritique`), au choix de l'invocateur qu'elle nomme s'il est en jeu, imposée au plus bas sous `auPlusBas`, son second jet inversé du premier sous
 *  `inversible`. LDB 41 l.170 ; AA 86 l.57 ; CRB 086 l.304 ; ADE II 21 l.246 */
function etapeDeSeverite(get: Get, etape: TableSpec, inflige: string, garde: GardeDeSeverite | undefined): BuiltCascadeStep | undefined {
  if (!garde || etape.table.forcedRoll !== undefined) return tableStep(etape);
  const choisit = garde.choisit && porteurParId(get(), garde.choisit) ? garde.choisit : inflige;
  return gardeDeDeuxJets(get, etape, choisit, { impose: garde.mode === 'auPlusBas' ? plusBas : undefined, inverse: garde.mode === 'inversible' });
}

/** Issue d'une Blessure critique appliquée : `letale` (le caller finalise via `finalizeHeroDeath`),
 *  `subie`, `reportee` — sa file s'ouvre à la porte, et joue son après (`critiqueDeNavire.ts`) —, ou `aucune` —
 *  personne n'encaisse de Blessure critique (EDOC 047 l.25 ; #4202). */
export type IssueDuCritique = 'letale' | 'subie' | 'reportee' | 'aucune';

/** Les ops d'une Blessure critique qui s'appliquent d'emblée, et celles qui attendent les dés de la porte : de la première qui en
 *  demande un, ou du désarmement dont la retenue dure autant que les effets de la liste (AA 55 l.15), à la dernière. Au membre
 *  tiré (CRB 038 l.160), toutes l'attendent. */
export function partagerLesOpsDuCritique(cible: Combatant, ops: GameOp[], ctx: OpsCtx): { immediates: GameOp[]; auxDes: GameOp[] } {
  const demandes = (liste: GameOp[]) => demandesDeDes(liste, cible, { ...ctx }).length > 0;
  if (!demandes(ops)) return { immediates: ops, auxDes: [] };
  const rang = ctx.membreAleatoire ? 0 : ops.findIndex((o) => o.op === 'disarm' || demandes([o]));
  return { immediates: ops.slice(0, rang), auxDes: ops.slice(rang) };
}

/** DÉCLARATION de l'étape UNIQUE d'une Blessure critique (#1426) : le d100 de SÉVÉRITÉ (LDB 18) et la
 *  décision Dévier/Subir (LDB 63 l.30) sont la MÊME fenêtre. `severite` = la table reste à tirer (le
 *  Critique n'existe qu'APRÈS le dé — il est posé par le PLI post-dé, table `plis`) ;
 *  `pretire` = le mode de touche désigne la rangée (`critiqueDesigne`), le Critique voyage alors dans la charge dès le
 *  mint. CRB 021 l.191 */
interface DeviationStepSpec {
  targetId: string;
  /** La décision est-elle OFFERTE ? Sans voies, l'étape ne porte que le tirage — le Critique est subi. */
  offerte: boolean;
  severite?: PendingCritSeverity;
  pretire?: PendingDeviation;
}

/** Les voies de la Déviation Critique. LDB 63 l.30 */
const voiesDeLaDeviation = () => [{ key: 'devier', label: tr('opt.devier') }, { key: 'subir', label: tr('opt.subir') }];

/** L'étape `etapeId` de la sévérité `severite`, sa Déviation `offerte` ou non, doublée par sa garde. Le titre porte la Localisation, dont la
 *  table se tire ; avant le dé, l'enjeu est celui du Tableau. */
export function etapeDuCritique(get: Get, { etapeId, offerte, severite }: SeveriteAReposer, cat: Catalogue): BuiltCascadeStep | undefined {
  const { location, overkill, origine, attackerId, targetId, ctx } = severite;
  const cible = garanti(porteurParId(get(), targetId), targetId, 'cible de la Blessure critique');
  return etapeDeSeverite(get, {
    id: etapeId, kind: 'deviation', actorId: targetId, icon: 'journal/critique',
    label: stepPrecision(tr('step.blessureCritique'), locationLabel(location, cible.bodyShape)),
    table: critSeverityDecl(cible, location, overkill, !!ctx.critTwice, cat, ctx.severite, origine),
    critSeverity: severite,
    meta: { differeLaSuite: true },
    ...(offerte ? { options: voiesDeLaDeviation(), defaultChoice: 'devier' } : {}),
    stake: combatStakeRef('critique-severite', undefined, cat),
  }, attackerId || targetId, ctx.critTwice);
}

/** Le choix qu'ouvre à la cible, tenue par un joueur, le petit prodige dont elle peut répondre à la Blessure critique (`reponseAuCritique`),
 *  avant son dé. `undefined` sans lui, ou quand sa garde vaut déjà. ADE3 84 l.11 */
function etapeDeLaReponse(get: Get, charge: SeveriteAReposer, cat: Catalogue): BuiltCascadeStep | undefined {
  const { targetId, ctx } = charge.severite;
  const cible = porteurParId(get(), targetId);
  const prodige = cible && ctx.critTwice?.mode !== 'auPlusBas' && tenuParUnHumain(get(), targetId) ? reponseAuCritique(cible, cat) : undefined;
  return prodige && choiceStep({
    id: `${charge.etapeId}-reponse`, kind: 'reponseAuCritique', actorId: targetId, icon: 'journal/critique', label: dataLabel(prodige.label),
    options: [{ key: 'non', label: tr('opt.subirLeJet') }, { key: 'oui', label: tr('opt.payerLesDR', { n: prodige.reponse }) }], defaultChoice: 'non',
    severiteAReposer: charge, meta: { differeLaSuite: true },
  });
}

/** Pousse l'étape « Blessure critique » — tirage de sévérité et/ou choix Dévier/Subir dans UNE fenêtre, la sévérité
 *  doublée par sa garde (`etapeDeSeverite`). Builder UNIQUE des 3 chemins. Rend l'id de l'étape poussée. */
export function pushDeviationStep(get: Get, set: SetFn, spec: DeviationStepSpec, cat: Catalogue): string {
  let etapeId = '';
  // UNE INSTANCE = UN ID : deux Critiques sur la MÊME cible à la MÊME localisation dans la même
  // séquence (Balayage, deux frappes du Maniement de deux armes) portaient le même id d'étape — les
  // seams keyés par id (`liveMerge` de `commitStep`, la pose du dé `jetImposerLeResultat('cascadeTirage')`) ne les
  // distinguaient plus. L'INDEX d'append est le discriminant canonique de la porte (`rollSeam`, forme
  // FABRIQUE : « il distingue deux étapes de MÊME clé dans une séquence »).
  if (spec.severite) {
    const { severite } = spec;
    const auteur = porteurParId(get(), severite.attackerId);
    pushStep(set, (index) => {
      etapeId = `cons-deviation-${spec.targetId}-${severite.location}-${index}`;
      const charge: SeveriteAReposer = { etapeId, offerte: spec.offerte, severite };
      return etapeDeLaReponse(get, charge, cat) ?? etapeDuCritique(get, charge, cat);
    }, 'combat');
    if (auteur) while (consumeActiveFlag(auteur, 'deuxJetsUneFois')); // CRB 066 l.175
    return etapeId;
  }
  const dev = spec.pretire!;
  pushChoice(set, (index) => ({
    id: (etapeId = `cons-deviation-${dev.targetId}-${index}`), kind: 'deviation', actorId: dev.targetId, icon: 'feu/explosif',
    label: tr('step.critDevier'),
    options: voiesDeLaDeviation(),
    defaultChoice: 'devier', deviation: dev, reveal: dev.reveal, meta: { differeLaSuite: true },
  }));
  return etapeId;
}

/** Le coup d'arme que porte la `suite` d'un Test d'amorti, porté ou sans jet propre. VDM 69 l.50 */
export const coupDeLAmorti = (suite: PendingAmorti['suite']): { attackerId: string | null; weapon: Weapon; res: AttackResult } => (suite.mode === 'sansJet' ? suite.sansJet : suite);

/** La `suite` d'un Test d'amorti, sa touche devenue `res`. VDM 69 l.50 */
export const avecLaTouche = (suite: PendingAmorti['suite'], res: AttackResult): PendingAmorti['suite'] =>
  (suite.mode === 'sansJet' ? { ...suite, sansJet: { ...suite.sansJet, res } } : { ...suite, res });

/** Le coup manqué de `suite`, fait touche à `dr` DR par le même jet, à la Localisation du jet et sans Coup Critique. VDM 78 l.89 */
export function rattraperLeCoup(s: Jeu & Partial<CatalogueDeLaPartie>, suite: Extract<SauvegardeSuite, { mode: 'melee' }>, dr: number): typeof suite {
  const cat = catalogueDu(s);
  const [attaquant, cible] = [porteurParId(s, suite.attackerId), porteurParId(s, suite.targetId)];
  const jet = suite.res.attackerDetail;
  if (!attaquant || !cible || !jet) return suite;
  const res = toucheAuJetPose(attaquant, cible, suite.weapon, { ...jet, ...issueAgregee(dr, true) }, dr, { ...provenanceDuCoup(s, attaquant, cible), catalogue: cat }, !!suite.res.retenu, suite.res.dmgProxy, hitLocationByShape(reverseRoll(jet.roll), cible.bodyShape, cat));
  return { ...suite, res: { ...res, rattrape: true } };
}

/** Le rayon où se renvoie un tir, en mètres. VDM 69 l.50 */
const RAYON_DU_RENVOI_M = 2;

/** Les corps que peut toucher le coup que `porteur` renvoie : l'assaillant au corps à corps, ceux des 2 m au tir. VDM 69 l.50 */
export function corpsDuRenvoi(s: Jeu, porteur: Combatant, assaillant: Combatant, weapon: Weapon): Combatant[] {
  if (weapon.type !== 'distance') return [assaillant];
  return porteur.pos ? combatantsWithinRadius(s.scene, porteur.pos, porteur.altitude, porteeEnCases(RAYON_DU_RENVOI_M, echelleDe(s.scene)), s.battle?.combatants ?? [], (c) => c.id !== porteur.id && !c.dead) : [];
}

/** Ce que le plan des Blessures critiques d'un coup lit — arme ou Projectile. */
interface PlanDesCritiques {
  /** Absent d'une touche sans auteur. */
  attacker: Combatant | undefined;
  target: Combatant;
  /** Le coup que la fenêtre suspend, et que sa reprise ré-entre. */
  coup: CoupSuspendu;
  /** Les décisions déjà tranchées (reprise). */
  decides: readonly DecisionDeCritique[];
}

/** L'arme du coup, absente d'un Projectile magique. */
export const armeDuCoup = (coup: CoupSuspendu): Weapon | undefined => {
  if (coup.mode === 'sansJet') return armeDuCoup(coup.sansJet);
  return coup.mode === 'melee' ? coup.weapon : undefined;
};

const libelleDuCoup = (coup: CoupSuspendu): string | undefined => {
  if (coup.mode === 'sansJet') return libelleDuCoup(coup.sansJet);
  return coup.mode === 'melee' ? coup.weapon?.label : coup.touche.spell.label;
};

/** Le Projectile magique du coup, absent d'un coup d'arme. */
const projectileDuCoup = (coup: CoupSuspendu): SpellLike | undefined => {
  if (coup.mode === 'sansJet') return projectileDuCoup(coup.sansJet);
  return coup.mode === 'projectile' ? coup.touche.spell : undefined;
};

/** Ce que le coup d'`auteur` ajoute au jet d'une Blessure critique d'origine `origine` à `lieu` : son Projectile magique,
 *  sinon les Qualités de son arme `arme` (`severiteDesCritiquesDe`), et les capacités de l'auteur sur un Coup Critique
 *  seul. ADE II 21 l.147 ; HEPG 30 l.45 ; DPG 21 l.109 */
export const severiteDuCritique = (auteur: Combatant | undefined, coup: CoupSuspendu | undefined, arme: Weapon | undefined, origine: OrigineCritique, lieu: HitLocation, cat: Catalogue): number =>
  ((coup && projectileDuCoup(coup))?.severiteDesCritiques ?? severiteDesCritiquesDe(arme, lieu, cat))
  + (auteur && arme && estUnCoupCritique(origine) ? severiteEnPlus(auteur, arme, cat) : 0);

/**
 * LES BLESSURES CRITIQUES D'UN COUP, PLANIFIÉES (#1426 ; #1595 c.6220635824) — UNE fenêtre par Blessure
 * critique : le d100 de SÉVÉRITÉ (LDB 18) et la décision Dévier/Subir (LDB 63 l.30) sont la MÊME étape. Le
 * compte se refait à chaque entrée APRÈS les Déviations déjà tranchées (LDB 63 l.32) : Dévier la première
 * peut faire naître le dépassement (LDB 18 l.17). Rien n'est muté avant la dernière décision. Rend le plan
 * complet, ou `null` quand une fenêtre a SUSPENDU le coup — sa reprise ré-entre avec une décision de plus.
 *
 * AUCUNE gate de possession sur le TIRAGE : l'étape est poussée pour TOUT porteur, et c'est le SOCLE qui
 * décide de la fenêtre au rang du curseur (`cascade.poserLeCurseur`). La DÉCISION Dévier/Subir, elle, est
 * gatée par `tenuParUnHumain` (LDB 63 l.30) : sans humain, l'automate tranche AVANT toute poussée.
 */
export function planifierLesCritiques(get: Get, set: SetFn, p: PlanDesCritiques & { coup: CoupAReprendre }): { plan: DecisionDeCritique[]; compte: CompteDuCoup } | null {
  const { target } = p;
  const s = get();
  if (coupATirer(p.coup)) {
    pousserLaNouvelleLocalisation(get, set, target, 'localisationDuCoup', { coupALocaliser: { ...p.coup, attackerId: p.attacker?.id ?? '', targetId: target.id } });
    return null; // suspendu — la résolution part de l'applier 'localisationDuCoup'
  }
  const { plan, compte, fenetre } = deroulerLesCritiques(s, p, s.catalogue);
  if (!fenetre) return { plan, compte };
  const { entree, lieu: cloc, deviable, twice } = fenetre;
  const severite = severiteDuCritique(p.attacker, p.coup, armeDuCoup(p.coup), entree.origine, cloc, s.catalogue);
  pushDeviationStep(get, set, { targetId: target.id, offerte: deviable, severite: {
    ...p.coup, attackerId: p.attacker?.id ?? '', targetId: target.id, decides: plan, location: cloc, overkill: entree.overkill, origine: entree.origine,
    ctx: { attackerId: p.attacker?.id, weapon: libelleDuCoup(p.coup), ...(twice ? { critTwice: twice } : {}), severite },
  } }, s.catalogue);
  return null; // suspendu — la résolution part de l'applier 'deviation'
}

/** Le coup `coup` doit-il encore tirer sa nouvelle Localisation ? LDB 18 l.53 ; AA 45 l.11 */
function coupATirer(coup: CoupSuspendu): boolean {
  const touche = coup.mode === 'sansJet' ? coup.sansJet : coup;
  return localisationATirer(touche.mode === 'melee' ? touche.res : { hit: !!touche.touche.mres.hit, critLocation: touche.touche.critLocation });
}

/** La touche `touche`, sa nouvelle Localisation tombée sur `critLocation`. */
export function toucheLocalisee<T extends CoupDeTouche>(touche: T, critLocation: HitLocation): T {
  return touche.mode === 'melee' ? { ...touche, res: { ...touche.res, critLocation } } : { ...touche, touche: { ...touche.touche, critLocation } };
}

/** Pousse le tirage de la nouvelle Localisation de `porteur` sur la table de sa forme, à l'étape `kind` dont l'applier
 *  reprend ce que `meta` a suspendu. Rend l'id de l'étape. LDB 18 l.53 ; AA 45 l.11 ; CRB 038 l.51 */
export function pousserLaNouvelleLocalisation(
  get: Get, set: SetFn, porteur: Combatant, kind: 'localisationDuCoup' | 'localisationDuCritiqueSansTouche' | 'localisationDeCritique',
  meta: CascadeStep['meta'], tableId = tableDeLocalisation(porteur.bodyShape ?? 'humanoide', get().catalogue),
): string {
  let id = '';
  pushStep(set, (index) => tableStep({
    id: (id = `${kind}-${porteur.id}-${index}`), kind, label: tr('step.localisation'), icon: 'journal/critique', actorId: porteur.id,
    table: { tableId }, stake: combatStakeRef('critique-localisation', undefined, get().catalogue), meta: { ...meta, differeLaSuite: true },
  }), revealPurpose('sequence', false));
  return id;
}

/** La première fenêtre du déroulé : la Blessure critique de rang `plan.length`, sa Localisation, la Déviation offerte, la
 *  garde de sa sévérité (`gardeDuCritique`). */
interface FenetreDuPlan { entree: CompteDuCoup['compte']['critiques'][number]; lieu: HitLocation; deviable: boolean; twice: GardeDeSeverite | undefined }

/** LE DÉROULÉ des Blessures critiques d'un coup jusqu'à sa première fenêtre, sans rien pousser ni muter : le compte
 *  après les Déviations décidées (`recompteurDuCoup`), les Déviations de l'automate, les entrées sans fenêtre. PUR ;
 *  partagé par le plan (`planifierLesCritiques`) et la prévision (`faitsAuJet`). LDB 18 l.53 ; LDB 63 l.30, l.32 ;
 *  LDB 60 l.50 ; #1595 c.6228496170 Q1. */
function deroulerLesCritiques(s: Jeu, p: PlanDesCritiques, cat: Catalogue): { plan: DecisionDeCritique[]; compte: CompteDuCoup; fenetre: FenetreDuPlan | null } {
  const { target } = p;
  const regime = regimeDePorteur(target, cat);
  const tenu = tenuParUnHumain(s, target.id);
  const recompter = recompteurDuCoup(p.attacker, target, p.coup, cat);
  const plan: DecisionDeCritique[] = [...p.decides];
  const devies = (): number => plan.filter((d) => d.deviation === 'devier').length;
  const subieLetale = (): boolean => plan.some((d) => d.deviation !== 'devier' && !!d.crit?.critique.mortelle); // LDB 18 l.53
  let compte = recompter(devies());
  for (; compte.compte.critiques[plan.length] && !subieLetale(); compte = recompter(devies())) {
    const entree = compte.compte.critiques[plan.length];
    const lieu = estUnCoupCritique(entree.origine) ? compte.lieuDuDouble ?? compte.lieu : compte.lieu;
    // La casse suit le Coup Critique : l'entrée qui le porte voit encore sa pièce (`appliquerLesCritiques`).
    const casse = compte.coupCritique && !compte.compte.critiques.slice(plan.length).some((c) => estUnCoupCritique(c.origine));
    const devie = apresDeviations(target, lieu, devies(), { casse }, cat);
    const deviable = regime.fenetre && !!regleActive('combat-deviation-critique', cat) && deviatableArmourAt(devie, lieu, cat);
    const twice = gardeDuCritique(p.attacker, armeDuCoup(p.coup), devie, lieu, cat);
    if (deviable && !tenu) { plan.push({ deviation: 'devier', auto: true }); continue; }
    if (!regime.fenetre) { plan.push({}); continue; }
    return { plan, compte, fenetre: { entree, lieu, deviable, twice } };
  }
  return { plan, compte, fenetre: null };
}

/** Le déroulé au jet (`deroulerLesCritiques`), passé les fenêtres sans Déviation offerte, et les Blessures critiques qu'il
 *  laisse à tirer. PUR. LDB 63 l.30 */
function deroulerAuJet(s: Jeu, p: PlanDesCritiques, cat: Catalogue): ReturnType<typeof deroulerLesCritiques> & { aTirer: CompteDuCoup['compte'] } {
  let d = deroulerLesCritiques(s, p, cat);
  for (; d.fenetre && !d.fenetre.deviable; d = deroulerLesCritiques(s, { ...p, decides: [...d.plan, {}] }, cat));
  return { ...d, aTirer: { ...d.compte.compte, critiques: d.compte.compte.critiques.filter((_, i) => d.plan[i]?.deviation !== 'devier') } };
}

/** Le compte du coup `res` au jet, après les Déviations de l'automate (`deroulerAuJet`) ; celui de la touche quand sa
 *  nouvelle Localisation reste à tirer, ou qu'elle tue d'office. PUR. LDB 63 l.30, l.32 ; LDB 18 l.53 ; LDB 16 l.113 */
export function compteAuJet(s: Jeu & Partial<CatalogueDeLaPartie>, res: AttackResult, arme: Weapon, attaquant: Combatant, cible: Combatant): CompteDuCoup {
  const cat = catalogueDu(s);
  if (localisationATirer(res) || (res.hit && res.autoKill)) return compteDuCoup(res, arme, attaquant, cible, 0, cat);
  const { compte, aTirer } = deroulerAuJet(s, { attacker: attaquant, target: cible, coup: { mode: 'melee', weapon: arme, res }, decides: [] }, cat);
  return { ...compte, compte: aTirer };
}

/** L'Atout Taille du coup de `auteur` entame l'armure de `cible` à `lieu`, d'un PA et de ceux que ses capacités ajoutent
 *  (`degatsDArmureEnPlus`) : le fait de la dernière pièce entamée. LDB 62 l.305 ; DPG 21 l.71 */
export function entamerLArmure(res: AttackResult, arme: Weapon, auteur: Combatant, cible: Combatant, lieu: HitLocation, cat: Catalogue): FaitDObjet | null {
  const profil = res.retenu ? profilDuCoup(arme, true, cat) : arme;
  if (!toucheAvecPrise(res) || !qualiteACapacite(profil, 'damagesArmour', cat)) return null;
  let fait: FaitDObjet | null = null;
  for (let i = 0; i <= degatsDArmureEnPlus(auteur, profil, cat); i++) fait = damageArmour(cible, lieu, cat) ?? fait;
  return fait;
}

/** Qui a opposé son Test au coup `res` porté à `cible` (`AttackResult.opposant`), la cible sans lui. DPG 28 l.23 */
export const opposantDuCoup = ({ battle }: Pick<Jeu, 'battle'>, cible: Combatant, { opposant }: Pick<AttackResult, 'opposant'>): Combatant =>
  (opposant === undefined ? undefined : inBattleId(battle, opposant)) ?? cible;

/**
 * LES FAITS AU JET d'une touche d'arme (#4574), ceux que son application posera. La touche passe d'abord par les
 * modificateurs de touche sans rien écrire (`toucheAuJet`), puis par l'Empoignade déclarée (`coupAApplique`) : sa
 * Localisation, les Blessures que la cible perdra et l'armure qu'entame l'Atout Taille, lus du déroulé de ses Blessures
 * critiques (`deroulerLesCritiques`) sur une copie de la cible, les Blessures d'un tiers qui encaisse à sa place, puis
 * son Avantage (`avantagesAuJet`). Une Déviation qu'un humain tranche borne la touche à sa Localisation ; un dé de
 * sauvegarde ou une nouvelle Localisation à tirer, ou un Destin à trancher, la borne aussi, avec l'Avantage de la touche seul ;
 * rien tant que la Localisation à tirer décide de la touche (`toucheATrancher`). Une mort automatique perd les Blessures
 * courantes. `frappeEnRetour` : la frappe passive due au défenseur. PUR. LDB 13 l.161 ; LDB 14 l.157 ; LDB 16 l.113 ; LDB 18 l.53 ; LDB 60 l.50 ; LDB 62 l.305 ;
 * LDB 63 l.30, l.32 ; LDB 85 l.98, l.278 ; LDB 43 l.107.
 */
export function faitsAuJet(
  s: Jeu & Partial<CatalogueDeLaPartie>, jete: AttackResult, arme: Weapon, attaquant: Combatant, cible: Combatant,
  grapple: boolean | undefined, differe: boolean, frappeEnRetour = false,
): FaitApplique[] {
  const cat = catalogueDu(s);
  if (toucheATrancher(jete, cible, cat)) return [];
  jete = jugerLaLocalisation(jete, attaquant, cible, cat);
  const blessures = (c: Combatant, n: number): FaitApplique[] => (n > 0 ? [{ genre: 'blessures', cible: c.id, camp: campOf(c), valeur: -n }] : []);
  const localisation = (valeur: HitLocation): FaitApplique => ({ genre: 'localisation', cible: cible.id, camp: campOf(cible), valeur });
  const opposant = opposantDuCoup(s, cible, jete);
  const touche = toucheAuJet(s, { attacker: attaquant, target: cible, weapon: arme, attaque: arme.type === 'melee' ? 'melee' : 'distance', res: jete, differe });
  const res = coupAApplique(touche.res, grapple, cible);
  if (touche.suspendu || (localisationATirer(res) && !res.autoKill)) {
    const avantage = res.hit && res.autoKill ? [] : avantageDuCoup('touche', res, arme, attaquant, opposant, etatDAvantage(s.battle, attaquant, opposant), differe, cat).faits;
    const { lieu, lieuATirer } = compteDuCoup(res, arme, attaquant, cible, 0, cat);
    return [...(res.hit && !lieuATirer ? [localisation(lieu)] : []), ...avantage];
  }
  if (res.hit && res.autoKill) return [localisation(res.location ?? 'corps'), ...blessures(cible, cible.wounds.current)];
  const tiers = touche.encaisses.flatMap(({ porteur, pb }) => blessures(porteur, Math.min(pb, porteur.wounds.current)));
  const p: PlanDesCritiques = {
    attacker: attaquant, target: cible, coup: { mode: 'melee', weapon: arme, res },
    decides: [],
  };
  const { aTirer, ...d } = deroulerAuJet(s, p, cat);
  const avantages = avantagesAuJet(s.battle, res, arme, attaquant, opposant, aTirer, differe, cat, frappeEnRetour);
  if (!res.hit) return avantages;
  const { compte, lieu, coupCritique } = d.compte;
  if (d.fenetre) return [localisation(lieu), ...tiers, ...avantages];
  const devies = d.plan.filter((x) => x.deviation === 'devier').length;
  const taille = entamerLArmure(res, arme, attaquant, structuredClone(apresDeviations(cible, lieu, devies, { casse: coupCritique }, cat)), lieu, cat);
  return [localisation(lieu), ...blessures(cible, Math.min(compte.blessures, cible.wounds.current)), ...(taille ? [taille] : []), ...tiers, ...avantages];
}

/** Ce que l'application des Blessures critiques planifiées lit. */
export interface ApplicationDesCritiques {
  get: Get;
  set: SetFn;
  target: Combatant;
  compte: CompteDuCoup;
  plan: readonly DecisionDeCritique[];
  log: EntreeDuJournal[];
  ctx: Omit<DeviationCtx, 'critTwice' | 'severite'>;
  auteur: Combatant | undefined;
  arme?: Weapon;
  /** Le porteur AVANT les Blessures du coup (restauration Destin, LDB 17 l.32). */
  avantLeCoup: Combatant;
  /** Le jet de toucher (révélation d'une Déviation de l'automate). */
  roll: number;
  /** Après une Blessure critique INFLIGÉE (Frappe blessante, `onCrit`). */
  apres?: (issue: IssueDuCritique, origine: OrigineCritique, lieu?: HitLocation) => void;
}

/** Ce que lit l'encaissement d'un coup d'arme planifié. */
export interface EncaissementDuCoup {
  coup: CoupSuspendu;
  get: Get;
  set: SetFn;
  auteur: Combatant | undefined;
  cible: Combatant;
  compte: CompteDuCoup;
  plan: readonly DecisionDeCritique[];
  log: EntreeDuJournal[];
  ctx: ApplicationDesCritiques['ctx'];
  /** Le jet de toucher (révélation d'une Déviation de l'automate). */
  roll: number;
  arme?: Weapon;
  /** La cible avant toute écriture du coup sur elle (`instantaneAvantLeCoup`, LDB 17 l.32). */
  avantLeCoup: Combatant;
}

/** La Blessure critique illusoire `crit` que le Sort `sort` fait croire à `porteur` à `lieu` : ses États et ses séquelles
 *  partent avec lui. RM 48 l.403-405 */
export function croireLeCritique(get: Get, set: SetFn, porteur: Combatant, lieu: HitLocation, crit: CriticalResolved, { sauf, mortelle, sort }: IllusionDeCritique, log: EntreeDuJournal[]): void {
  const cat = get().catalogue;
  const ctx: OpsCtx = {
    ...sort, idNeuf: get().forgerUnId, now: get().gameTime, location: lieu, auteurId: null, catalogue: cat,
    ...(crit.membreAleatoire ? { membreAleatoire: crit.membreAleatoire } : {}),
  };
  const rounds = sort.defaultDurationRounds;
  const { immediates, auxDes } = partagerLesOpsDuCritique(porteur, crit.critique.mortelle
    ? [{ op: 'condition', id: mortelle, carried: true, sansSuite: true }]
    : opsIllusoires(crit.ops, sauf, rounds), ctx);
  log.push({ sorte: 'critique', critique: crit.critique }, ...applyOps(porteur, immediates, ctx));
  if (crit.critique.mortelle) return;
  const avant = new Set(porteur.activeEffects);
  log.push(...poserDesSequellesPassageres(porteur, crit.traumas, durationFromCtx(ctx), crit.label, sourceDuCtx(ctx), cat));
  attribuerLesEffetsPoses(porteur, avant, ctx);
  rederiverSesArmes(porteur, cat);
  if (auxDes.length) ouvrirLesDes(get, set, porteur, auxDes, ctx);
  if (crit.testFlow) routeTriggeredTest(get, set, porteur, porteur, reecrireLesOps(crit.testFlow, (o) => opsIllusoires([o], sauf, rounds)), ctx);
}
