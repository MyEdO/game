/** La touche résolue : localisation, dégâts et suites. */
import { nomDe } from './nom';
import { cibleDuJetDeCombat, isDoubleRoll, TestResult, type JetDeTest, type De } from './tests';
import { EFFET_BATTU } from './effetsActifs';
import { type CampDeLaRencontre } from './relations';
import { bonusDeForce, bonusPassifDeForce } from './characteristics';
import { mitigationDuCoup, woundsFromHit } from './woundsCalc';
import { immuniteAuCoup } from './immunites';
import { peutEtreEmpoigne } from './grapple';
import { isStructure } from './structures';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDu } from './catalogueDu';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { regimeDesBlessures } from './regimeDesBlessures';
import { defenseurImmobile } from './shipBuild';
import { Combatant, HitLocation, Weapon, RangeBandId, avecDR, type LigneDeDR, type LigneDeModificateur } from './types';
import { maxBy } from './pick';
import { cannotDefend } from './porteeDUnTest';
import { effetActif } from './conditions';
import { armeSousLaConsequence, effectiveWeaponDamage } from './weaponDamage';
import { appliquerAtoutOptionnel } from './atoutsOptionnels';
import { sansEsquive } from './jambes';
import { traitCapability } from './traits/dispatch';
import type { ChiffresDuCoup, EntreeDuCoup } from './journal';
import { paIgnoresParLaTouche, type JetPourToucher } from './items/armure';
import { porteeDeTir } from './items/munitions';
import { damageArmour, casserLaPieceBaclee } from './items/usure';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { blessuresApresAbsorption } from './mitigation';
import { qualityDamageStep, pareLesTirs, pareToutTir, bouclierQuiCompte, rangedOpposeWeapon, resolveQualities } from './qualities/dispatch';
import { RANGEES_DE_REGLE } from './ruleRefs';
import { refDeRegle } from './reglesChiffrees';
import { reglesIgnorees } from './combatFeatures/dispatch';
import { isEngagedWith } from './engagement';
import { jeuDeCritique, critiquesDuCoup, estUnCoupCritique, type CompteDesCritiques, type OrigineCritique } from './critical';
import { capacitesDeLArmureA } from './pieceDArmure';
import { garanti } from '../lib/garanti';
import {
  applyHit,
  attaqueDeMeleeDOffice,
  causeDuCoupCritique,
  combineOpposed,
  type CompteDuCoup,
  defenseDOffice,
  type DesDuCoup,
  finishMelee,
  jetDAttaque,
  jeterLAttaque,
  lieuxDuCoup,
  localisationATirer,
  localisationRelanceeDe,
  localisationsAbsentes,
  rollMeleeAttacker,
  seDefend,
  toucheAvecPrise,
  tueDOffice,
  woundsAtCritLocation,
} from './combat';
import {
  type AttackOptions,
  type AttackResult,
  attackTestLabel,
  combatBaseValue,
  combatValue,
  combatValueModParts,
  defaultParryWeapon,
  type DefenseMode,
  defenseValue,
  type DerivationDeTir,
  type DerivationDeTouche,
  detailDuJet,
  type JetDePiece,
  type LignesDeDefense,
  type ModeDeDefenseArmee,
  paExterneA,
  paMagiqueExterneA,
  type RollBreakdown,
  type ToucheDuCoup,
} from './modeDeCombat';
import {
  type AttackComposition,
  attackModifiers,
  bandeDuCoup,
  bd,
  combineMods,
  composeAttack,
  frozenDifficulty,
  isHelplessTarget,
  localisationDuCoup,
  malusDeCombat,
  rangeBandAt,
  rangeBandId,
} from './modificateursDAttaque';
import { passiveOutcome, type PorteeDuCoup, resolveMeleePassive } from './attaqueSansOpposition';

/** Résout une attaque de mêlée (Test opposé de Corps à corps) sur ses dés tombés `des` ; voie instantanée. */
export function resolveMelee(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  des: DesDuCoup,
  opts: AttackOptions = {},
  cat: Catalogue = catalogueDuProcessus(),
): AttackResult {
  weapon = appliquerAtoutOptionnel(weapon, undefined, cat);
  // Seul un tiers défend un OBJET INANIMÉ (`SubstitutionJetee.par`).
  const jeteur = opts.sub?.par ?? defender;
  const defenseMode = seDefend(jeteur, cat) ? opts.defense ?? 'parade' : 'aucune';
  const atk = attaqueDeMeleeDOffice(attacker, weapon, cat, des.attaque, des.relanceDAttaque, (de) => rollMeleeAttacker(attacker, defender, weapon, de, opts.location, opts.env, opts.flankRear, cat, opts.emplacement));
  const autoKill = tueDOffice(defender, 'melee', cat);
  let res: AttackResult;
  // Difficulté COMPOSÉE ICI, une fois, avec les mods COMPLETS (flanc/dos compris — `rollMeleeAttacker`
  // les a déjà pesés sur la cible) : les deux branches la reçoivent FIGÉE, aucune ne la recompose
  // d'un contexte plus pauvre (#1153 L4).
  const compo = composeAttack(attackModifiers(attacker, defender, weapon, { kind: 'melee', location: opts.location, emplacement: opts.emplacement, env: opts.env, flankRear: opts.flankRear, solde: atk.soldeDAvantage, oppose: !!opts.sub?.par }, cat), cat);
  if (defenseMode === 'aucune') {
    res = resolveMeleePassive(attacker, defender, weapon, atk, { catalogue: cat, cote: opts.cote, emplacement: opts.emplacement }, opts.location, opts.env, opts.dmgProxy, opts.withhold, compo);
  } else {
    const def = defenseDOffice(jeteur, defenseMode, garanti(des.defense, jeteur.id, 'dé de sa défense'), des.relanceDeDefense, opts.defenseEnv, defaultParryWeapon(jeteur, cat), weapon, opts.sub, cat);
    res = finishMelee(attacker, defender, weapon, atk, def, defenseMode, { catalogue: cat, cote: opts.cote, emplacement: opts.emplacement }, opts.location, opts.env, opts.defenseEnv, opts.dmgProxy, defaultParryWeapon(defender, cat), opts.withhold, opts.sub, compo, opts.bouclierDuBinome, cat);
  }
  if (autoKill && toucheAvecPrise(res)) res.autoKill = true;
  return res;
}

/** Nom de la bande de portée — pour l'affichage. */
export function rangeBandName(
  distanceTiles: number, rangeM: number, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'> | null | undefined, cat: Catalogue = catalogueDuProcessus(),
): string | null {
  return rangeBandAt(distanceTiles, rangeM, metresPerTile, tireur, cible, cat, undefined)?.label ?? null;
}

/** Le tir est-il REFUSÉ car la cible est plus PROCHE que la bande minimale autorisée de l'arme (machines de
 *  siège ADE II 29 l.142/144 : « à Bout Portant » / « distance inférieure à leur Portée Courte ») ? C'est
 *  un REFUS, pas un malus. `false` si l'arme n'a pas de minimale, ou si la cible est HORS de portée (autre
 *  gate) — on ne refuse QUE parce qu'elle est trop proche. */
export function belowMinRangeBand(
  distanceTiles: number, rangeM: number, minBand: RangeBandId, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'> | null | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const cur = rangeBandId(distanceTiles, rangeM, metresPerTile, tireur, cible, cat);
  if (cur == null) return false; // hors de portée : géré ailleurs, pas « trop proche »
  const ordre: readonly RangeBandId[] = RANGEES_DE_REGLE['portee-d-une-arme'];
  return ordre.indexOf(cur) < ordre.indexOf(minBand);
}

/** L'arme arrose-t-elle en jet (capacité `jet`) ? EW 19 l.66 */
export const enJet = (weapon: Pick<Weapon, 'qualities'>, cat: Catalogue): boolean => resolveQualities(weapon, cat).some((r) => r.caps?.jet);

/** Les Dégâts de l'arme de `attaquant` au jet `roll` gagné de `dr`. LDB 13 l.153 ; LDB 62 l.242, l.264 */
export function degatsAuDR(attaquant: Combatant, arme: Weapon, roll: number, dr: number, cat: Catalogue): number {
  const { dmgDR, bonus: plus } = qualityDamageStep(arme, { effDR: dr, units: roll % 10, charged: !!attaquant.chargedThisTurn }, [], cat);
  return effectiveWeaponDamage(arme, { bf: bonusDeForce(attaquant, cat), passif: bonusPassifDeForce(attaquant, cat) }, cat) + Math.max(0, dmgDR) + plus;
}

/**
 * Modes de défense AUTORISÉS contre une attaque à DISTANCE. Défaut RAW : AUCUN (LDB 13 l.135, le tir
 * est un Test de Projectiles non opposé). Trois exceptions, indépendantes (le défenseur choisit parmi
 * les modes obtenus) :
 *  - Parade : bouclier/arme **Protectrice 2+**, projectile en Ligne de Vue (LDB 62 l.294), ou bouclier du binôme
 *    `bouclierDuBinome` Protectrice 2+ (ZI 44 l.55) ;
 *  - Parade : tireur **Engagé** avec sa cible (tir au contact) → « n'importe quelle Corps à corps » (LDB 14 l.44) ;
 *  - Esquive : tir à **Bout Portant** (LDB 14 l.40), ou bouclier qui compte (`bouclierQuiCompte`) de 2 PA ou plus, à
 *    toute portée (CRB 087 l.36).
 * Une arme en jet (`enJet`) n'offre que l'Esquive, à toute portée (EW 19 l.66) ; une arme dont une qualité porte
 * `sansOpposition` n'offre que la Parade d'une arme qui pare tout tir (`pareToutTir`).
 * `[]` = tir non défendable → résolution non opposée habituelle.
 */
export function rangedDefenseModes(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  distanceTiles: number | undefined,
  los: boolean,
  metresPerTile: number,
  bouclierDuBinome: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ('parade' | 'esquive')[] {
  if (cannotDefend(defender, cat) || defenseurImmobile(defender, cat)) return []; // LDB 16 ; EW 19 l.116
  if (enJet(weapon, cat)) return sansEsquive(defender) ? [] : ['esquive']; // EW 19 l.66
  if (resolveQualities(weapon, cat).some((r) => r.caps?.sansOpposition)) return los && (defender.weapons ?? []).some((w) => pareToutTir(w, cat)) ? ['parade'] : []; // CRB 086 l.212 ; HEPG 30 l.51
  const modes = new Set<'parade' | 'esquive'>();
  if (isEngagedWith(attacker, defender)) modes.add('parade'); // tireur Engagé (LDB 14 l.44) : toute Corps à corps
  else if (los && (rangedOpposeWeapon(defender.weapons, cat) || pareLesTirs(bouclierDuBinome, cat))) modes.add('parade'); // bouclier Protectrice 2+ en Ligne de Vue (LDB 62 l.294) ; ZI 44 l.55
  if (porteeDuTir(distanceTiles, porteeDeTir(resolveTrapping, attacker, weapon, cat), metresPerTile, attacker, defender, cat, reglesIgnorees(attacker, weapon, cat)) === 'bout-portant')
    modes.add('esquive'); // Bout Portant (LDB 14 l.40)
  if ((bouclierQuiCompte(defender, bouclierDuBinome, weapon.type, cat)?.pa ?? 0) >= 2) modes.add('esquive'); // CRB 087 l.36
  if (sansEsquive(defender)) modes.delete('esquive');
  return [...modes];
}

/** `defender` ne s'oppose à une Melee Attack que par l'Esquive : Bestial, ou battu. LDB 85 l.59 ; CRB 115 l.23 ; CRB 021 l.63 */
export const esquiveSeule = (defender: Combatant, cat: Catalogue): boolean => traitCapability(defender.traits, 'bestial', cat) || !!effetActif(defender, EFFET_BATTU);

/** Meilleure défense AUTO contre un tir (cible NON-héros, ou résolution synchrone) : parmi les modes
 *  RAW autorisés (`rangedDefenseModes`), celui de plus haute valeur effective. `undefined` = aucune
 *  défense → tir non opposé. La Parade utilise l'arme Protectrice 2+ si présente, sinon la main. */
export function bestRangedDefense(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  distanceTiles: number | undefined,
  los: boolean,
  metresPerTile: number,
  bouclierDuBinome: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { mode: 'parade' | 'esquive'; parryWeapon?: Weapon; bouclierDuBinome?: Weapon } | undefined {
  const modes = rangedDefenseModes(resolveTrapping, attacker, defender, weapon, distanceTiles, los, metresPerTile, bouclierDuBinome, cat);
  if (!modes.length) return undefined;
  const parryWeapon = defaultParryWeapon(defender, cat, rangedOpposeWeapon(defender.weapons, cat)?.uid);
  const valOf = (m: 'parade' | 'esquive') => defenseValue(defender, m, m === 'parade' ? parryWeapon : undefined, undefined, cat);
  const best = maxBy(modes, valOf)!.item; // `modes` non vide (garde ci-dessus) ; first-max = mode le plus défensif.
  return best === 'parade' ? { mode: best, parryWeapon, bouclierDuBinome } : { mode: best, bouclierDuBinome };
}

/** Résout une attaque à distance (Test de Projectiles, non opposé). */
export function resolveRanged(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  des: DesDuCoup,
  distanceTiles: number | undefined,
  location: HitLocation | undefined,
  env: LigneDeModificateur[] | undefined,
  defense: { mode: ModeDeDefenseArmee; parryWeapon?: Weapon; defenseEnv?: LignesDeDefense; bouclierDuBinome?: Weapon } | undefined,
  metresPerTile: number,
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
  modsDR: LigneDeDR[] | undefined = undefined,
  provenance: Pick<DerivationDeTir, 'deFace' | 'cote'>, // ADE3 27 l.15 ; EER 014 l.49
  cat: Catalogue = catalogueDuProcessus(),
  emplacement: DerivationDeTouche['emplacement'] = undefined, // EDOC 047 l.5
): AttackResult {
  weapon = appliquerAtoutOptionnel(weapon, undefined, cat);
  const atkVal = combatValue(attacker, 'distance', weapon, cat);
  const rangeM = porteeDeTir(resolveTrapping, attacker, weapon, cat);
  const ignorees = reglesIgnorees(attacker, weapon, cat);
  if (distanceTiles != null && rangeM != null && rangeBandId(distanceTiles, rangeM, metresPerTile, attacker, defender, cat, ignorees) == null)
    return { hit: false, attackerRoll: 0, netSL: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: { genre: 'horsDePortee', attaquant: nomDe(attacker) } };
  const avantLeJet = { kind: 'distance' as const, location, emplacement, distanceTiles, env, metresPerTile, resolveTrapping };
  const m = attackModifiers(attacker, defender, weapon, avantLeJet, cat);
  const jet: JetDeTest = { ...jetDAttaque(attacker, weapon, 'distance', cat), malus: malusDeCombat(avecDR(m, modsDR ?? []), combatValueModParts(attacker, 'distance', weapon, cat), cat) };
  const portee = porteeDuTir(distanceTiles, rangeM, metresPerTile, attacker, defender, cat, ignorees);
  const atk = jeterLAttaque(jet, des.attaque, cibleDuJetDeCombat(atkVal, 'intermediaire', combineMods(m.mods, cat)), combatBaseValue(attacker, 'distance', weapon, { cat }), defender, portee, m.sources, cat, localisationDuCoup(attacker, weapon, location)); // LDB 12 l.160 ; LDB 16 l.113
  const atkBd = bd(attackTestLabel(attacker, weapon, 'distance', cat), atkVal, atk, composeAttack(avecDR(attackModifiers(attacker, defender, weapon, { ...avantLeJet, solde: atk.soldeDAvantage }, cat), modsDR ?? []), cat), cat);
  // Tir DÉFENDU (RAW : Protectrice 2+ LDB 62 l.294 / Bout Portant 14 l.40 / tireur Engagé 14 l.41) →
  // Test OPPOSÉ, cœur partagé avec la mêlée (`combineOpposed`). L'Inconscient ne se défend pas.
  if (defense && !isHelplessTarget(defender, cat)) {
    const def = defenseDOffice(defender, defense.mode, garanti(des.defense, defender.id, 'dé de sa défense'), des.relanceDeDefense, defense.defenseEnv, defense.parryWeapon ?? defaultParryWeapon(defender, cat), weapon, undefined, cat);
    return combineOpposed(attacker, defender, weapon, atk, def, defense.mode, atkBd, { ...provenance, catalogue: cat, emplacement }, { location, parryWeapon: defense.parryWeapon, defenseEnv: defense.defenseEnv, withhold, bouclierDuBinome: defense.bouclierDuBinome }, cat);
  }
  const res = passiveOutcome(attacker, defender, weapon, atk, atkBd, 'distance', { ...provenance, catalogue: cat, emplacement }, location, undefined, withhold);
  if (toucheAvecPrise(res) && tueDOffice(defender, portee, cat)) res.autoKill = true;
  return res;
}

/** La portée d'un tir à `distanceTiles` cases d'une arme de Portée `rangeM` : bout portant dans sa première bande. */
export function porteeDuTir(
  distanceTiles: number | undefined, rangeM: number | null | undefined, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'>,
  cat: Catalogue, ignorees: ReturnType<typeof reglesIgnorees>,
): PorteeDuCoup {
  return distanceTiles != null && rangeM != null && rangeBandId(distanceTiles, rangeM, metresPerTile, tireur, cible, cat, ignorees) === 'bout-portant' ? 'bout-portant' : 'distance';
}

/** `arme` au tir `tir`, ses Dégâts ajustés de l'Indice de son Tir de zone : plus à Bout portant, moins à Portée Extrême ; une
 *  arme sans Portée tire à Bout portant. Sans `tir`, l'arme hors de toute bande. AA 49 l.15, l.19 ; MDG 58 l.35-37 */
export function armeALaBandeDuTir(
  arme: Weapon, tir: { distanceTiles: number | undefined; rangeM: number | null; metresPerTile: number; ignorees: ReturnType<typeof reglesIgnorees>; tireur: Pick<Combatant, 'altitude'>; cible: Combatant } | null, cat: Catalogue,
): Weapon {
  const { degatsDeBande = 0, ...reste } = arme;
  const nue = degatsDeBande ? armeSousLaConsequence(reste, { damageBonus: -degatsDeBande }) : arme;
  const deZone = tir && tir.distanceTiles != null && nue.type === 'distance' ? resolveQualities(nue, cat).find((q) => q.caps?.areaFire) : undefined;
  if (!tir || tir.distanceTiles == null || !deZone) return nue;
  const bande = tir.rangeM == null ? 'bout-portant' : bandeDuCoup(tir.distanceTiles, tir.rangeM, tir.metresPerTile, tir.tireur, tir.cible, cat, tir.ignorees);
  const damageBonus = (deZone.indice ?? 1) * (bande === 'bout-portant' ? 1 : bande === 'extreme' ? -1 : 0);
  return damageBonus ? { ...armeSousLaConsequence(nue, { damageBonus }), degatsDeBande: damageBonus } : nue;
}

/** Jet d'attaque FIGÉ d'un TIR (Test de Projectiles, mods de portée/Taille/État inclus) — mirror de
 *  `rollMeleeAttacker` pour la défense réactive : l'IA fige son tir, le héros oppose ensuite sa défense. */
export function rollRangedAttacker(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  de: De,
  distanceTiles: number | undefined,
  location: HitLocation | undefined,
  env: LigneDeModificateur[] | undefined,
  metresPerTile: number,
  cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const m = attackModifiers(attacker, defender, weapon, { kind: 'distance', location, distanceTiles, env, metresPerTile, resolveTrapping }, cat);
  const jet: JetDeTest = { ...jetDAttaque(attacker, weapon, 'distance', cat), malus: malusDeCombat(m, combatValueModParts(attacker, 'distance', weapon, cat), cat) };
  const cible = cibleDuJetDeCombat(combatValue(attacker, 'distance', weapon, cat), 'intermediaire', combineMods(m.mods, cat));
  const portee = porteeDuTir(distanceTiles, porteeDeTir(resolveTrapping, attacker, weapon, cat), metresPerTile, attacker, defender, cat, reglesIgnorees(attacker, weapon, cat));
  return jeterLAttaque(jet, de, cible, combatBaseValue(attacker, 'distance', weapon, { cat }), defender, portee, m.sources, cat, localisationDuCoup(attacker, weapon, location)); // LDB 12 l.160
}

/** Test OPPOSÉ d'un TIR DÉFENDU (RAW Protectrice 2+/Bout Portant/tireur Engagé) à partir des jets
 *  d'attaque/défense DÉJÀ obtenus — mirror de `finishMelee` pour le tir : construit le breakdown
 *  « Projectiles » (mods de portée) puis délègue au cœur partagé `combineOpposed`. */
export function finishRanged(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  def: TestResult,
  defenseMode: DefenseMode, // le tir n'ouvre que Parade/Esquive (cf. rangedDefenseModes) — une défense substituée n'y parvient jamais
  derivation: DerivationDeTir,
  distanceTiles: number | undefined,
  location: HitLocation | undefined,
  env: LigneDeModificateur[] | undefined,
  parryWeapon: Weapon | undefined,
  defenseEnv: LignesDeDefense | undefined,
  metresPerTile: number,
  compo: AttackComposition | undefined = undefined, // Difficulté FIGÉE par le jet d'origine (#1153 L4) ; absente = composée ici
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
  bouclierDuBinome: Weapon | undefined = undefined, // ZI 44 l.55
  cat: Catalogue = catalogueDuProcessus(),
  compoDefense: AttackComposition | undefined = undefined, // la même, du jet du défenseur
): AttackResult {
  const atkBd = bd(attackTestLabel(attacker, weapon, 'distance', cat), combatValue(attacker, 'distance', weapon, cat), atk, compo ?? composeAttack(attackModifiers(attacker, defender, weapon, { kind: 'distance', location, emplacement: derivation.emplacement, distanceTiles, env, metresPerTile, resolveTrapping, solde: atk.soldeDAvantage }, cat), cat), cat);
  return combineOpposed(attacker, defender, weapon, atk, def, defenseMode, atkBd, derivation, { location, parryWeapon, defenseEnv, withhold, bouclierDuBinome, compoDefense }, cat);
}

/**
 * Touche « accidentelle » de Projectiles sur une autre victime que la cible (Tir dans la mêlée, LDB 14 l.114 ; Tirer
 * dans le tas, LDB 14 l.104) : la touche `atk` que le jet d'origine aurait eue (`rejeuSansLaLigne`), sans le DR des
 * lignes de DR de son origine, que son détail compte. LDB 13 l.183 ; LDB 14 l.13, l.114 ; CRB 024 l.81 ; CRB 036 l.72
 */
export function resolveStrayRangedHit(
  attacker: Combatant,
  victim: Combatant,
  weapon: Weapon,
  atk: TestResult,
  derivation: DerivationDeTir,
  /** Ligne du tir d'ORIGINE : sa Difficulté est TRANSPORTÉE (c'est le même jet), et ce qui sépare
   *  la cible de `atk` de la cible d'origine devient une ligne NOMMÉE — sans quoi la touche déviée
   *  afficherait une cible chargée sans rien pour l'expliquer (#1153 L4). */
  origine: RollBreakdown,
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
  lieu?: HitLocation, // AA 85 l.13
): AttackResult {
  const cat = catalogueDu(derivation);
  const base = combatValue(attacker, 'distance', weapon, cat);
  const src = frozenDifficulty(origine);
  const porte = src.circCombined + src.mods.reduce((s, m) => s + m.value, 0);
  const devie = atk.target - (atk.clamped ?? 0) - base - porte;
  const compo: AttackComposition = {
    ...src,
    mods: devie ? [...src.mods, { label: 'Tir dévié', value: devie, famille: 'jet', ref: refDeRegle('tir-dans-un-combat-au-corps-a-corps') }] : src.mods,
  };
  const atkBd = bd(`${attackTestLabel(attacker, weapon, 'distance', cat)} (dévié)`, base, atk, compo, cat);
  return applyHit(attacker, victim, weapon, atkBd, Math.max(0, atkBd.sl), atk.isDouble && origine.success, derivation, lieu, undefined, undefined, withhold);
}

/**
 * Touche dont le jet pour toucher est DÉJÀ POSÉ (`atkBd`) : pièce d'une bordée (MDG 73 l.73), tourbillon
 * (DPG 21 l.203). `lieu` : la Localisation d'un coup sans dé (EW 18 l.41), qui n'a pas de double. Réussi → `applyHit` à la Localisation `lieu`, celle du dé par défaut ; Critique : LDB 13 l.183, MDG 70 l.5.
 */
export function toucheAuJetPose(attacker: Combatant, defender: Combatant, weapon: Weapon, atkBd: RollBreakdown | JetDePiece, dr: number, derivation: DerivationDeTir, withhold = false, dmgProxy?: AttackOptions['dmgProxy'], lieu?: HitLocation): AttackResult {
  // Arbitrage A6 du 2026-10-13 (#1765, commentaire 6142721431).
  if (!atkBd.success) return { hit: false, attackerRoll: atkBd.roll, ...detailDuJet(atkBd), netSL: dr, critical: false, advantageTo: null, defenderDefeated: false, issue: { genre: 'manque', attaquant: nomDe(attacker), cible: nomDe(defender) } };
  return applyHit(attacker, defender, weapon, atkBd, dr, !lieu && isDoubleRoll(atkBd.roll), derivation, lieu, dmgProxy, undefined, withhold);
}

/** Touche d'une frappe passive, portée par le Test de défense GAGNÉ (`defBd`) au DR du Test opposé. Le
 *  double de la défense est le Critique d'`applyCoupCritiqueSec` (LDB 14 l.3). LDB 10 l.1033 ; LDB 85 l.71 ;
 *  AA 86 l.79 ; LDB 13 l.123, l.151, l.183 ; LDB 62 l.246 ; #1595 c.6234104573. */
export function toucheDuTestDeDefense(defenseur: Combatant, attaquant: Combatant, arme: Weapon, defBd: RollBreakdown, dr: number, derivation: DerivationDeTouche): AttackResult {
  return { ...applyHit(defenseur, attaquant, arme, defBd, dr, false, derivation, undefined, { gratuite: true }), frappePassive: true };
}

/** La cible après `n` Déviations à `loc`, puis sa pièce Bâclée cassée sous `casse`, sur une COPIE. Sous `usee`, chaque
 *  Déviation use sa pièce, même menacée d’un dé. LDB 63 l.19, l.21, l.32 ; LDB 60 l.50 ; ADE3 27 l.25 ;
 *  #1595 c.6228496170 Q1. */
export function apresDeviations(
  cible: Combatant, loc: HitLocation, n: number, opts: { casse?: boolean; usee?: boolean } = {}, cat: Catalogue = catalogueDuProcessus(),
): Combatant {
  if (n === 0 && !opts.casse) return cible;
  const copie = structuredClone(cible);
  for (let i = 0; i < n; i++) damageArmour(copie, loc, cat, opts.usee);
  if (opts.casse) casserLaPieceBaclee(copie, loc, cat);
  return copie;
}

/** L'armure que `cible` porte à `lieu` ignore-t-elle cette Blessure critique d'un coup au jet `jet`
 *  (`critiquesIgnores`) ? LDB 63 l.76 ; ADE II 21 l.341 ; #1595 c.6221792068 Q3, c.6228496170 Q3, Q4a. */
export function critiqueIgnore(
  { origine, relance }: { origine: OrigineCritique; relance: boolean }, jet: number, cible: Combatant, lieu: HitLocation, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  return capacitesDeLArmureA(cible, lieu, cat).some(({ critiquesIgnores: motif }) =>
    (motif === 'jetImpair' && relance && estUnCoupCritique(origine) && jet % 2 === 1) || (motif === 'avantZeroBlessure' && cible.wounds.current > 0));
}

/** Le compte sans les Blessures critiques que l'armure ignore, chacune à sa Localisation (`porteurA`, absente tant qu'elle
 *  reste à tirer). */
export function sansLesCritiquesIgnores(
  compte: CompteDesCritiques, jet: number, porteurA: (origine: OrigineCritique) => { cible: Combatant; lieu: HitLocation } | undefined, cat: Catalogue = catalogueDuProcessus(),
): CompteDesCritiques {
  return { ...compte, critiques: compte.critiques.filter(({ origine }) => {
    const porteur = porteurA(origine);
    return !porteur || !critiqueIgnore({ origine, relance: compte.relance }, jet, porteur.cible, porteur.lieu, cat);
  }) };
}

/** Le compte sans son Coup Critique : ses autres Blessures critiques restent. */
const sansLeCoupCritique = (compte: CompteDesCritiques): CompteDesCritiques =>
  ({ ...compte, critiques: compte.critiques.filter((c) => !estUnCoupCritique(c.origine)) });

/** Le coup touche et n'est pas IGNORÉ (sauvegarde, projectile détruit, Destin dépensé, coup renvoyé) : il porte ses effets de touche,
 *  même sans prise. LDB 85 l.98, l.278 ; LDB 47 l.356 ; LDB 85 l.75, l.417 ; LDB 14 l.157 ; CRB 025 l.25. */
export function toucheNonIgnoree(res: Pick<AttackResult, 'hit' | 'sansPrise'>): boolean {
  return res.hit && res.sansPrise !== 'sauvegarde' && res.sansPrise !== 'bouclier-anti-fleches' && res.sansPrise !== 'destin' && res.sansPrise !== 'renvoi';
}

/** Le coup a-t-il raté sur une Localisation absente, son Test réussi : ni échec au jet, ni défaite. EERC 030 l.39 */
export function rateSurLocalisationAbsente(res: Pick<AttackResult, 'issue'>): boolean {
  return 'lieu' in res.issue;
}


/** Le compte d'une touche d'arme après `n` Déviations (`usee` : `apresDeviations`), au jet comme à l'application ; ne tire rien.
 *  LDB 18 l.44, l.53, l.55 ; LDB 63 l.19, l.21, l.30, l.32, l.76 ; LDB 60 l.50 ; AA 45 l.43 ;
 *  #1595 c.6221792068 Q3, c.6228496170 Q1. */
export function compteDuCoup(
  res: AttackResult, arme: Weapon, attaquant: Combatant | undefined, cible: Combatant, n: number, cat: Catalogue = catalogueDuProcessus(), usee = false,
): CompteDuCoup {
  const coup = { coupCritique: causeDuCoupCritique(res), prise: toucheAvecPrise(res), current: cible.wounds.current };
  const relancee = localisationRelanceeDe(res);
  const aTirer = localisationATirer(res);
  const lieux: Pick<CompteDuCoup, 'lieu' | 'lieuDuDouble' | 'lieuATirer'> = {
    ...lieuxDuCoup(res.location, relancee, cat), ...(aTirer && jeuDeCritique(false, cat) !== 'crb' ? { lieuATirer: true } : {}),
  };
  const { lieu, lieuDuDouble } = lieux;
  const devie = apresDeviations(cible, lieu, n, { usee }, cat);
  let blessures = coup.prise ? (res.woundsLost ?? 0) : 0;
  if (relancee && !lieuDuDouble) {
    blessures = woundsAtCritLocation(res, arme, attaquant, apresDeviations(cible, lieu, n, { casse: true, usee }, cat), lieu, cat);
  } else if (coup.prise && n > 0 && !res.degatsTransferes) {
    const dmg = res.damage ?? 0;
    const pa = paExterneA(res.paExterne, lieu);
    const magiques = paMagiqueExterneA(res.paExterne, lieu);
    const apres = woundsFromHit(arme, devie, lieu, dmg, pa, 1, attaquant, cat, magiques, res.netSL);
    const avant = woundsFromHit(arme, cible, lieu, dmg, pa, 1, attaquant, cat, magiques, res.netSL);
    blessures += Math.max(0, apres - avant);
  }
  blessures = blessuresApresAbsorption(blessures, res);
  const compte = critiquesDuCoup(cible, { ...coup, touche: true, relance: relancee !== undefined || aTirer, blessures }, undefined, cat);
  // CRB 038 l.57
  if (res.retenu && regimeDesBlessures(cat).regime === 'crb') {
    return { compte: { ...compte, critiques: [] }, ...lieux, coupCritique: false };
  }
  // CRB 038 l.51-53 ; EDOC 084 l.51
  if (lieuDuDouble && localisationsAbsentes(cible, cat).has(lieuDuDouble)) {
    return { compte: sansLeCoupCritique(compte), ...lieux, coupCritique: false };
  }
  const coupCritique = compte.critiques.some((c) => estUnCoupCritique(c.origine));
  return {
    compte: sansLesCritiquesIgnores(compte, res.attackerRoll, (origine) => {
      const duCoupCritique = estUnCoupCritique(origine);
      if (aTirer && (lieux.lieuATirer || duCoupCritique)) return undefined;
      return lieuDuDouble && duCoupCritique ? { cible, lieu: lieuDuDouble } : { cible: devie, lieu };
    }, cat),
    ...lieux, coupCritique,
  };
}

/** Le coup tel qu'il s'appliquera, Empoignade déclarée comprise ; un coup déjà sans prise n'empoigne pas. LDB 14 l.157 ;
 *  LDB 85 l.98 ; #1595 c.6230022636 ; #6166. */
export function coupAApplique(res: AttackResult, grapple: boolean | undefined, cible: Pick<Combatant, 'bodyShape' | 'inert'>): AttackResult {
  return grapple && toucheAvecPrise(res) && peutEtreEmpoigne(cible) ? { ...res, woundsLost: 0, autoKill: false, sansPrise: 'empoignade' } : res;
}

/** L'entrée de journal du coup `res` sur ses chiffres, au jet comme à l'application ; une Structure n'a pas de Localisation. AA 77 l.13 */
function entreeDuCoup(res: Pick<AttackResult, 'issue' | 'incidents' | 'sansPrise' | 'emplacement'>, { lieu, ...reste }: ChiffresDuCoup): EntreeDuCoup {
  const incidents = res.incidents?.length ? { incidents: res.incidents } : {};
  if (!('mitigation' in res.issue)) return { sorte: 'coup', issue: res.issue, ...incidents };
  const chiffres: ChiffresDuCoup = { ...(lieu !== undefined && !isStructure({ bodyShape: res.issue.forme }) ? { lieu } : {}), ...reste };
  return { sorte: 'coup', issue: res.issue, chiffres: { ...chiffres, ...(res.emplacement ? { emplacement: res.emplacement } : {}) }, ...(res.sansPrise ? { sansPrise: res.sansPrise } : {}), ...incidents };
}

/** Le coup au jet `res` tel que l'appelant le passe : son entrée de journal et `compteDuCoup`, sans les
 *  `runHitModifiers` de l'application (`src/noyau/combat/hitModifiers.ts`). LDB 18 l.44 ; AA 45 l.43. */
export function coupAuJet(
  cible: Combatant, res: AttackResult, arme: Weapon, attaquant: Combatant, cat: Catalogue = catalogueDuProcessus(),
): { entree: EntreeDuCoup; compte: CompteDesCritiques } {
  const { compte, lieu, lieuDuDouble, lieuATirer } = compteDuCoup(res, arme, attaquant, cible, 0, cat);
  const relance = !lieuDuDouble && localisationRelanceeDe(res) !== undefined;
  const location = relance ? lieu : res.location;
  const chiffres: ChiffresDuCoup = { ...(location && !lieuATirer ? { lieu: location } : {}), relance: lieuATirer ? 'aTirer' : relance, critique: compte.critiques.length > 0, degats: res.damage ?? 0, blessures: compte.blessures };
  return { entree: entreeDuCoup(res, chiffres), compte };
}

/** L'issue d'un combat, lue au camp du groupe. LDB 13 l.19 ; CRB 033 l.19 */
export type IssueDuCamp = 'victoire' | 'defaite' | 'fuite';
/** L'issue de chaque camp d'une bataille, neutres exclus : celle du groupe, toujours. MyEdO/game#5210 */
export type IssuesDesCamps = Readonly<{ groupe: IssueDuCamp } & Partial<Record<CampDeLaRencontre, IssueDuCamp>>>;

/** Une touche sans attaque, à ses Dégâts `degats` sur `lieu`, au jet `jet` : son entrée de journal, ses Blessures à perdre.
 *  LDB 14 l.30, l.34 ; LDB 13 l.159 ; MDG 58 l.29 ; AA 79 l.38 */
export function coupSansJet(arme: Weapon, attaquant: Combatant, cible: Combatant, lieu: HitLocation, degats: number, jet: JetPourToucher, cat: Catalogue): { entree: EntreeDuCoup; blessures: number } {
  const blessures = woundsFromHit(arme, cible, lieu, degats, -paIgnoresParLaTouche(cible, lieu, arme, jet, cat), 1, attaquant, cat);
  const immunite = immuniteAuCoup(cible, arme, cat);
  const issue: ToucheDuCoup = { genre: 'touche', attaquant: nomDe(attaquant), cible: nomDe(cible), forme: cible.bodyShape, mitigation: mitigationDuCoup(arme, cible, lieu, attaquant, cat), ...(cible.id === attaquant.id ? { surSoi: true } : {}), ...(immunite ? { immunite } : {}) };
  return { entree: entreeDuCoup({ issue, ...(immunite ? { sansPrise: 'immunite' as const } : {}) }, { lieu, relance: false, critique: false, degats }), blessures };
}

/** L'entrée du coup porté à une cible sans défense. LDB 16 l.113 */
export const coupSansDefense = (attaquant: Combatant, cible: Combatant): EntreeDuCoup =>
  ({ sorte: 'coup', issue: { genre: 'sansDefense', attaquant: nomDe(attaquant), cible: nomDe(cible) } });

/** L'entrée de la touche d'un Projectile magique au jet d'incantation : sa Localisation, ses Dégâts, ses Blessures, la
 *  marque Critique de l'incantation. LDB 46 l.30 ; LDB 18 l.53 */
export function coupDuProjectile(m: { issue: ToucheDuCoup; location?: HitLocation; damage?: number; woundsLost?: number; isCritical?: boolean }): EntreeDuCoup {
  return entreeDuCoup(m, { ...(m.location ? { lieu: m.location } : {}), relance: false, critique: !!m.isCritical, degats: m.damage ?? 0, blessures: m.woundsLost ?? 0 });
}

/** L'entrée de journal d'un coup APPLIQUÉ : Localisation, Blessures et Blessures critiques infligées (`critiques`)
 *  telles que l'application les a écrites. LDB 18 l.53, l.55 ; LDB 63 l.32. */
export function coupApplique(res: AttackResult): EntreeDuCoup {
  return entreeDuCoup(res, {
    ...(res.location ? { lieu: res.location } : {}),
    relance: res.location !== undefined && localisationRelanceeDe(res) === res.location,
    critique: (res.critiques ?? 0) > 0,
    degats: res.damage ?? 0,
    blessures: res.woundsLost ?? 0,
  });
}
