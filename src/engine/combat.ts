/**
 * Résolution du Combat — Livre de base, chapitre « Combat » (p. 158-161).
 *
 * Étapes : 1) Toucher (Test opposé de Corps à corps / Test de Projectiles)
 *          2) Localisation (jet du toucher inversé)
 *          3) Dégâts = Dégâts d'arme + DR
 *          4) Application = Dégâts − (Bonus d'Endurance + PA de la localisation)
 */
import { DE_CENT, type DiceSpec } from './dice';
import { critiqueDie, critTableKeyFor } from '../data/schemas/catalogue/criticals';
import { nomDe } from './nom';
import { armeAuPalier, critiqueAuPalier } from './manoeuvreDuCoup';
import { avecSesAcquis } from './suspension';
import {
  jeterLeDe,
  forcedTR,
  rejeuSansLaLigne,
  cibleDe,
  cibleDuTest,
  cibleDuJetDeCombat,
  type Cible,
  isDoubleRoll,
  cibleMesuree,
  reussiteForcee,
  TestResult,
  type JetDeTest,
  reverseRoll,
  meilleureIssue,
  avecSource,
  evaluerLeDeChoisi,
  deTombe,
  type De,
  type Jeteur,
} from './tests';
import { issuesDistinctes, partDesPaires, type IssuePesee } from './probabilitesDeTest';
import { resolveOpposed, type OpposedResult, opposedReasons } from './testOppose';
import { jeterDOffice } from './relanceTenue';
import {
  bonusDeForce,
  caracDeProfil,
  forceDuPorteur,
  effectiveArmourAt,
  bonusDe,
  bonusPassif,
} from './characteristics';
import { degatsDEnfoncement, mitigationDuCoup, woundsFromHit } from './woundsCalc';
import { immuniteAuCoup } from './immunites';
import { isInanimate, isObjet, isStructure, structureEnduranceMult, structureTaille, structureImmune, siegeMultiplier } from './structures';
import { isVehicle } from './coque';
import { type TestDesigne } from './skills';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { getTestPolicy } from './testPolicy';
import { catalogueDu } from './catalogueDu';
import { entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { fragiliteDuLieu } from './navalTraits';
import { regimeDesBlessures } from './regimeDesBlessures';
import { localisationDeLaCoque, emplacementDuJet, localisationApplicable } from './shipBuild';
import {
  Combatant,
  HitLocation,
  Weapon,
  verser,
  type LigneDeDR,
  type LigneDeModificateur,
  type LigneDeSource,
  type ModificateursDuTest,
  type Main,
} from './types';
import { localisationTouchee } from './localisationDuCoup';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { passifsDesObjetsPortes } from './passifsDObjet';
import { cannotDefend, type EtatTestCtx } from './porteeDUnTest';
import { opsPassivesDe } from './poseDesEtats';
import { effectiveWeaponDamage, effectiveWeapon } from './weaponDamage';
import { groupMatch, groupesDe } from './groups';
import { passiveMods } from './trauma';
import type { CreatureAttack } from './creatureAttacks';
import {
  effectiveSize,
  partDeTaille,
  SANS_PART_DE_TAILLE,
  type PartDeTaille,
  stepSize,
  forceOpposedOutcome,
  type IssuesSelonLaTaille,
  tailleCourante,
} from './size';
import { paIgnoresParLaTouche, type JetPourToucher } from './items/armure';
import { activeLoadout, armeTenueDe } from './items/lots';
import { mainsNuesDe, estUneVraieArme } from './items/armesDuPorteur';
import { buildWeapon } from './items/arme';
import { fixeeALaMain } from './items/naissance';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { appliquerProfilDuTrait } from './items/profilEffectif';
import { qualityInstance } from '../data/schemas/catalogue/objets';
import { assautFausse } from './ops/passifs';
import { blessuresApresAbsorption, incomingDamageNullified } from './mitigation';
import { sourceDuCoup } from './typesDeDegats';
import {
  qualityCritTriggered,
  parryDRAdjust,
  qualityDamageStep,
  canFireWhileEngaged as qCanFireWhileEngaged,
  attackDRAdjust,
  vsDefenseDRAdjust,
  drContreLeRalenti,
  compteLEchecReussi,
  protectriceQuiCompte,
  bouclierQuiCompte,
  bonusDOpposition,
  estDefensive,
  sansBouclier,
  resolveQualities,
  lignesDuTestRateALObjet,
} from './qualities/dispatch';
import { ligneDeRegle } from './reglesChiffrees';
import { spellEffectOps } from './flowCore';
import { talentDamageBonus, isSlayer, talentRangedAPIgnore, defautsIgnoresDe } from './combatFeatures/dispatch';
import { hullHitAdjust } from './shipMelee';
import { jeuDeCritique, relanceLaLocalisation, type CauseCoupCritique, type CompteDesCritiques } from './critical';
import {
  type AttackOptions,
  type AttackResult,
  attackTestLabel,
  attackTestOf,
  combatBaseValue,
  combatValue,
  combatValueModParts,
  defaultParryWeapon,
  defenseBaseValue,
  type DefenseMode,
  defenseValue,
  defenseValueModParts,
  type DerivationDeTouche,
  detailDuJet,
  type JetDePiece,
  type LignesDeDefense,
  paDOppositionDe,
  type PaExterne,
  paExterneA,
  paMagiqueExterneA,
  type RollBreakdown,
  type SansPrise,
  type SubstitutionJetee,
  testDeDefenseArmee,
  type ToucheDuCoup,
  testeSubstitue,
  naitreLaTouche,
} from './modeDeCombat';
import {
  type AttackComposition,
  attackModifiers,
  auResultatChoisi,
  bd,
  circonstancesDe,
  combineMods,
  composeAttack,
  DEFENSE_LABEL,
  defenseTargetMods,
  frozenDifficulty,
  hydrateAttackTR,
  inversionsALaParade,
  isHelplessTarget,
  localisationDuCoup,
  malusDeCombat,
  testDArmeOuDeCorpsACorps,
} from './modificateursDAttaque';
import { COND } from './etatsNommes';
import { PorteeDuCoup, attaqueDuTest, porteUneFrappeMortelle } from './attaqueSansOpposition';
import { avecLesDR, emporterLeResultatChoisi, sansLesDR } from './drDeLEchange';
import { psychDRAdjust } from './psych/drDuCoup';
import { t } from '../i18n';
import { lieuDeLaTouche } from './toucheResolue';

/** Jet de la seconde frappe du Maniement de deux armes : le lancer du tableau des Critiques que la Blessure critique
 *  infligée a tiré (`lancerDuTableau`, gardé par la porte quand il se tire deux fois) ; sans lui, le dé qui reste à lancer :
 *  celui de la table ; sans Localisation (objet inanimé, `isInanimate`), celui du Test. LDB 10 l.769 ;
 *  LDB 18 l.53 ; #1595 c.6229550544 ; #1667. */
export function lancerDeLaSecondeMain(
  touche: Pick<AttackResult, 'critical' | 'lancerDuTableau' | 'critLocation' | 'location'>,
  mainRoll: number,
  cat: Catalogue = catalogueDuProcessus(),
): { lancer: number } | { de: DiceSpec } {
  if (!touche.critical) return { lancer: reverseRoll(mainRoll) };
  if (touche.lancerDuTableau != null) return { lancer: touche.lancerDuTableau };
  const lieu = touche.critLocation && touche.critLocation !== 'aTirer' ? touche.critLocation : touche.location;
  return { de: lieu ? critiqueDie(jeuDeCritique(false, cat), critTableKeyFor(lieu), cat) : DE_CENT };
}

// ── Localisation des coups — FOYER UNIQUE data-driven (`src/data/localisation.json`) ──────────────
// Une coque encaisse un coup comme tout Combattant ; ses localisations sont celles de sa table (`tables-de-coque.json`).

/** Gréement d'un bateau — choisit la colonne de Localisation (MDG 59-70). */
export type ShipRig = 'avirons' | 'voile' | 'mixte';

export { locationLabel } from './types';

/** Main ensanglantée (AA 46 l.49) : la main tenant `weaponUid` est-elle « ensanglantée » (marqueur
 *  `handGates`, op `handGate`) ? Renvoie la main gatée (`'main'`/`'secondaire'`) — qui impose un Test de
 *  Dextérité (+20) AVANT l'Action, Échec → `disarm` — ou `null`. Sa durée est l'État que
 *  porte le marqueur (`GateDeMain.tantQue`), dont la sortie le lève (`sortirEtats`) : sa seule présence suffit ici. PUR — SOURCE UNIQUE des deux chemins (joueur/IA). */
export function attackHandGate(c: Combatant, weaponUid?: string): Main | null {
  if (!c.handGates?.length) return null;
  const lo = activeLoadout(c);
  // Main tenant l'arme : uid EXPLICITE → le slot correspondant (une arme NATURELLE/montée hors loadout →
  // `null`, jamais « tenue en main ») ; uid ABSENT (auto-choix joueur / IA) → main directrice par défaut.
  const frappe = weaponUid == null ? undefined : c.weapons.find((w) => w.uid === weaponUid);
  const uid = frappe ? armeTenueDe(frappe, c.weapons).uid : weaponUid;
  const hand: Main | null = uid == null ? 'main'
    : uid === lo?.secondaire ? 'secondaire' : uid === lo?.main ? 'main' : null;
  if (hand && c.handGates.some((g) => g.main === hand)) return hand;
  // Une arme à deux mains implique aussi la main secondaire. CRB 038 l.132
  const arme = frappe ?? (uid == null ? c.weapons.find((w) => w.hand === hand) : undefined);
  return arme?.hands === 2 ? c.handGates[0]?.main ?? null : null;
}

/** Détail d'un jet (pour l'affichage : base, modificateurs, cible, d100 et DR). */
// Le modificateur étiqueté (`ModLine`) est défini dans `types.ts` — FORME UNIQUE, lisible des
// collecteurs d'États comme du moteur de combat sans cycle d'import ; ré-exporté ici pour les
// lecteurs historiques (une définition, deux chemins d'import).
export type { ModLine } from './types';

export { blessuresApresAbsorption, woundsFromHit };

/** Atout Pistolet (LDB « Les armes » LDB 62 l.282 : « Vous pouvez utiliser cette arme pour attaquer
 *  en Combat rapproché »). Seule une arme à distance possédant cet Atout peut tirer en étant
 *  Engagé / au contact ; les autres armes à distance (arc, arbalète…) ne le peuvent pas. */
export function canFireWhileEngaged(weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  return qCanFireWhileEngaged(weapon, cat);
}

/** Choisit l'arme adaptée à la distance de la cible : au CONTACT (Combat rapproché) on privilégie
 *  une arme de mêlée — une arme à distance n'y tire qu'avec l'Atout Pistolet (LDB 62 l.282) ; à
 *  DISTANCE on privilégie une arme à distance. Dernier recours : la première arme. `undefined` si
 *  `weapons` est vide (structure/décor sans arme, ex. une porte survolée en combat — #203/régression
 *  écran noir) : à l'appelant de décider (aucune arme à afficher/tirer n'est un cas légitime).*/
export function attackWeapon(weapons: Weapon[], targetAdjacent: boolean, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  if (targetAdjacent) {
    return weapons.find((w) => w.type === 'melee') ?? weapons.find((w) => canFireWhileEngaged(w, cat)) ?? weapons[0];
  }
  return weapons.find((w) => w.type === 'distance') ?? weapons[0];
}

/** `attackWeapon` pour un ATTAQUANT en train d'agir (attaque/tir choisi ou évalué) : un tel combattant
 *  a TOUJOURS au moins une arme — `unarmedWeapon` en dernier recours (LDB 62 l.28).
 *  Échoue fort (jamais un cast de complaisance) si l'invariant est violé — ce combattant ne devrait
 *  jamais atteindre ce point sans arme. */
export function assertAttackWeapon(weapons: Weapon[], targetAdjacent: boolean, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const w = attackWeapon(weapons, targetAdjacent, cat);
  if (!w) throw new Error('assertAttackWeapon : combattant sans arme (invariant mains-nues/arme générique violé)');
  return w;
}

/** Jet de l'ATTAQUANT seul (`attackModifiers` : Précise, Viser, Avantage, États) — n'inclut
 *  PAS le jet de défense : sert au flux par modale (jet figé, appelé UNE fois). */
export function rollMeleeAttacker(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  de: De,
  location: HitLocation | undefined = undefined,
  env: LigneDeModificateur[] = [],
  flankRear: boolean | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  emplacement: DerivationDeTouche['emplacement'] = undefined,
): TestResult {
  const atkVal = combatValue(attacker, 'melee', weapon, cat);
  const m = attackModifiers(attacker, defender, weapon, { kind: 'melee', location, emplacement, env, flankRear }, cat);
  const jet: JetDeTest = { ...jetDAttaque(attacker, weapon, 'melee', cat), malus: malusDeCombat(m, combatValueModParts(attacker, 'melee', weapon, cat), cat) };
  const cible = cibleDuJetDeCombat(atkVal, 'intermediaire', combineMods(m.mods, cat));
  return jeterLAttaque(jet, de, cible, combatBaseValue(attacker, 'melee', weapon, { cat }), defender, 'melee', m.sources, cat, localisationDuCoup(attacker, weapon, location)); // LDB 12 l.160
}

/** Le jet d'attaque de `c` à l'arme `w`, sous le contexte des deux armes quand il frappe des deux. LDB 10 l.769 ; DPG 34 l.45 */
export const jetDAttaque = (c: Combatant, w: Weapon, kind: 'melee' | 'distance', cat: Catalogue): Pick<JetDeTest, 'porteur' | 'teste' | 'contexte' | 'arme'> & { teste: TestDesigne } =>
  ({ porteur: c.id, teste: attackTestOf(c, w, kind, { cat }), arme: w, ...(w.desDeuxArmes ? { contexte: 'desDeuxArmes' } : {}) });

/** Le d100 `de` de l'attaque `jetDuPorteur` contre `cible`, de valeur nue `base`, observé une fois, la cible portant les
 *  sources `sources` de ses modificateurs (`attackModifiers`) ; contre une cible `isHelplessTarget`, selon la règle
 *  `cible-sans-defense` (`auResultatChoisi`), à la Localisation `visee` s'il y en a une. LDB 12 l.160, LDB 16 l.113 ; CRB 024 l.50-54 ; CRB 036 l.183 */
export function jeterLAttaque(jetDuPorteur: JetDeTest, de: De, cibleNue: Cible, base: number, defender: Combatant, portee: PorteeDuCoup, sources: readonly LigneDeSource[], cat: Catalogue = catalogueDuProcessus(), visee: HitLocation | undefined = undefined): TestResult {
  const jet: JetDeTest = { ...jetDuPorteur, attaque: attaqueDuTest(portee, defender, visee) };
  const cible = sources.reduce(avecSource, cibleNue);
  const tire = deTombe(de, jet, cible);
  if (!isHelplessTarget(defender, cat)) return { ...jeterLeDe(jet, tire, cible), base };
  if (auResultatChoisi(cat)) return { ...jeterLeDe(jet, deAuChoixContre(defender, portee, cat) ? resultatChoisi(jet, cible, defender, visee, cat) : tire, cible), base };
  return { ...(tire.ecarte === undefined ? {} : { deEcarte: tire.ecarte }), ...forcedTR(jet, tire.roll, cible, { plancher: 0 }, base), isDouble: true };
}

/** Le dé que l'attaquant choisit contre `defender` sans défense : la réussite au meilleur DR, Critique compris, à une
 *  Localisation que `defender` a, `visee` ou celle du dé. CRB 036 l.183 ; EERC 030 l.39 ; lecture A47 de #6165 */
export function resultatChoisi(jet: JetDeTest, cible: Cible, defender: Combatant, visee: HitLocation | undefined, cat: Catalogue): number {
  const absentes = localisationsAbsentes(defender, cat);
  const rang = (r: number): [number, number, number, number] => {
    const e = evaluerLeDeChoisi(jet, r, cible, undefined, undefined, cat);
    const lieu = visee ?? localisationTouchee(reverseRoll(r), defender, cat);
    return [e.success ? 1 : 0, absentes.has(lieu) ? 0 : 1, e.isDouble ? 1 : 0, e.sl];
  };
  let choisi = 1;
  for (let r = 2; r <= 100; r++) {
    const [a, b] = [rang(r), rang(choisi)];
    const i = a.findIndex((n, k) => n !== b[k]);
    if (i >= 0 && a[i] > b[i]) choisi = r;
  }
  return choisi;
}

/** Le Test de défense de `defender` avant son dé (Parade = Corps à corps, Esquive = Agilité + avances ;
 *  « Sur la défensive »). Sa cible porte les valeurs et les sources de la composition entière de la défense
 *  (`defenseTargetMods`), que l'aperçu et la ligne résolue lisent ; `modsDR` : ses DR, hors de la cible. CRB 024 l.50-54, l.58-63 */
export function testDuDefenseur(
  defender: Combatant,
  mode: DefenseMode,
  defenseEnv: LignesDeDefense | undefined = undefined,
  parryWeapon: Weapon | undefined = defaultParryWeapon(defender), // arme de parade choisie (spé + pénalité main 2nde)
  vsWeapon: Weapon | undefined = undefined, // LDB 62 l.296-300
  sub: SubstitutionJetee | undefined = undefined, // la Compétence substituée (mode 'substituee')
  cat: Catalogue = catalogueDuProcessus(),
): { jet: JetDeTest & { readonly teste: TestDesigne }; cible: Cible; base: number; modsDR: readonly LigneDeDR[] } {
  const defVal = defenseValue(defender, mode, parryWeapon, sub, cat);
  const teste = mode !== 'substituee' ? testDeDefenseArmee(defender, mode, parryWeapon, cat) : sub && testeSubstitue(sub.competence);
  if (!teste) throw new Error('testDuDefenseur : défense substituée sans Compétence');
  const m = defenseTargetMods(defender, mode, defenseEnv, parryWeapon, vsWeapon, cat, sub);
  const mods = combineMods(m.mods, cat);
  // La Parade est un Test de Corps à corps fait en combat, l'Esquive non. CRB 036 l.72-74
  const cible = mode === 'parade' ? cibleDuJetDeCombat(defVal, 'intermediaire', mods) : cibleDuTest(defVal, 'intermediaire', mods);
  return {
    jet: { porteur: defender.id, teste, enDefense: true, ...(mode === 'parade' ? { arme: parryWeapon } : {}), ...(defenseEnv?.autrePartie !== undefined ? { autrePartie: defenseEnv.autrePartie } : {}), malus: malusDeCombat(m, defenseValueModParts(defender, mode, parryWeapon, cat, sub), cat) },
    cible: m.sources.reduce(avecSource, cible), base: defenseBaseValue(defender, mode, parryWeapon, sub, cat), modsDR: m.modsDR, // LDB 12 l.160
  };
}

/** Ce qui règle la défense, hors de qui se défend et comment (`testDuDefenseur`). */
type ReglagesDeDefense = Parameters<typeof testDuDefenseur> extends [Combatant, DefenseMode, ...infer R] ? R : never;

/** Jet du DÉFENSEUR seul (`testDuDefenseur`), le SEUL relancé par un point de Chance ; son DR compte au Test opposé
 *  (`combineOpposed`), comme celui de l'attaque. */
export function rollMeleeDefender(defender: Combatant, mode: DefenseMode, de: De, ...[defenseEnv, parryWeapon, vsWeapon, sub, cat]: ReglagesDeDefense): TestResult {
  const { jet, cible, base } = testDuDefenseur(defender, mode, defenseEnv, parryWeapon, vsWeapon, sub, cat);
  return { ...jeterLeDe(jet, de, cible, undefined, undefined, cat), base };
}

/** Contexte du Test de Force d'Empoignade : il implique un déplacement (LDB 16 l.64). */
export const GRAPPLE_TEST_CTX: EtatTestCtx = { movement: true };

/** Ce que la Taille impose au Test opposé de Force de `attaquant` contre `defenseur`, chacun compté de ses crans
 *  (`tailleEnForceOpposee`) ; `undefined` à Tailles égales. LDB 85 l.378 ; CRB 115 l.242 ; ZI 49 l.81 */
export function issuesSelonLaTaille(attaquant: Combatant, defenseur: Combatant, cat: Catalogue): IssuesSelonLaTaille | undefined {
  const [a, d] = [attaquant, defenseur].map((c) => stepSize(tailleCourante(c), passiveMods(c, cat).reduce((n, { op }) => (op.op === 'tailleEnForceOpposee' ? n + op.crans : n), 0)));
  const issues: IssuesSelonLaTaille = { attaquant: forceOpposedOutcome(a, d, cat), defenseur: forceOpposedOutcome(d, a, cat) };
  return issues.attaquant === 'normal' && issues.defenseur === 'normal' ? undefined : issues;
}

/** Arme du coup dans le dos d'une Fuite : c'est un **Test de Corps à corps** (LDB 15 l.63) → l'arme de
 *  MÊLÉE du frappeur, et les mains nues à défaut (arc en main : on frappe, on ne tire pas — `attackWeapon`
 *  ne convient pas, son dernier repli rend `weapons[0]`, fût-il une arme à distance). SOURCE UNIQUE : la
 *  spec du flux et l'application du résultat doivent voir la MÊME arme que le résolveur. */
export function backstabWeapon(foe: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon {
  return effectiveWeapon(foe.weapons.find((w) => w.type === 'melee') ?? mainsNuesDe(foe, cat), undefined, cat);
}

/** Arme de MÊLÉE de la main principale de `c`, la plus forte non Défensive ; Mains nues si cette main est
 *  vide. LDB 10 l.498 ; LDB 14 l.137 ; LDB 85 l.33-35, l.47 ; #1595 c.6237601266 (feuilles 2b, 2c). */
export function armeDeMainPrincipale(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const force = forceDuPorteur(c, cat);
  const tenues = c.weapons.filter((w) => w.type === 'melee' && w.hand !== 'secondaire' && !estDefensive(w, cat));
  return tenues.reduce<Weapon | undefined>((m, w) => (m && effectiveWeaponDamage(m, force, cat) >= effectiveWeaponDamage(w, force, cat) ? m : w), undefined) ?? mainsNuesDe(c, cat);
}

const objetTenu = (w: Weapon): boolean => estUneVraieArme(w) && w.derivedFromItem == null;

/** ADE II 12 l.93 */
const peutTomber = (cible: Combatant, w: Weapon, resolveTrapping: TrappingResolver, cat: Catalogue): boolean => objetTenu(w) && !fixeeALaMain(cible, w, resolveTrapping, cat);

/** L'arme tenue que `cible` perd au mode de touche `desarmement` : celle de la parade, sinon celle de la main, même
 *  Défensive ou à distance ; une arme de profil peut ne pas préciser sa main. CRB 021 l.195 */
export function armeDeLaParadeOuDeLaMain(cible: Combatant, parade: Weapon | undefined, resolveTrapping: TrappingResolver, cat: Catalogue): Weapon | undefined {
  const tenues = cible.weapons.filter((w) => w.mountSide === undefined && objetTenu(w));
  const arme = parade ? armeTenueDe(parade, cible.weapons) : tenues.find((w) => w.hand === 'main') ?? tenues.find((w) => w.hand === undefined);
  return arme && arme.mountSide === undefined && peutTomber(cible, arme, resolveTrapping, cat) ? arme : undefined;
}

/** L'arme tenue que `cible` perd à l'action `desarmer` : la principale, sinon une autre arme tenue. LDB 10 l.306 */
export function armeADesarmer(cible: Combatant, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  const arme = armeTenueDe(armeDeMainPrincipale(cible, cat), cible.weapons);
  if (peutTomber(cible, arme, resolveTrapping, cat)) return arme;
  return cible.weapons.find((w) => w.mountSide === undefined && peutTomber(cible, w, resolveTrapping, cat));
}

/** Arme d'une attaque gratuite, construite depuis sa manœuvre : libellé (`def.label`), NOM unique de la
 *  gratuite lu par tous les écrans ; groupe d'armes (`def.subType`) ; Dégâts de la manœuvre (`def.damage`),
 *  sinon l'Indice de l'instance du trait (BF inclus). STAMPE `attackKind` → la pose/Condition lit le champ
 *  STABLE, pas le nom. SOURCE UNIQUE du résolveur, de l'application et de l'IA. Arme NATURELLE (`natural`) :
 *  ADE II 12 l.7-108. Les ajustements de l'instance (`profilDArme`) s'y appliquent. LDB 85 l.9 ; LDB 85 l.387 ;
 *  LDB 85 l.237 ; LDB 85 l.47 ; LDB 85 l.405 */
export function freeAttackWeapon(gratuite: CreatureAttack, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const { def } = gratuite;
  const w = buildWeapon({
    label: def.label, attackKind: def.kind, natural: true, ...(def.subType ? { subType: def.subType.id } : {}),
    damage: def.damage ? { ...def.damage } : { plusBF: false, flat: gratuite.bonus, ...(gratuite.bfInclus ? { bfInclus: true as const } : {}), ...(gratuite.talentsInclus ? { talentsInclus: gratuite.talentsInclus } : {}) },
    uid: `gratuite-${gratuite.cle}`, // #2907
    ...(gratuite.qualites ? { qualities: gratuite.qualites.map(qualityInstance) } : {}),
  });
  return appliquerProfilDuTrait(w, { damage: w.damage, traitsConferes: def.confere, ajustements: gratuite.profilDArme }, cat); // ZI 15 l.19
}

/** Ce qui pèse sur le Test de Corps à corps de `foe` qui frappe `fuyard` dans le dos à l'arme `weapon` : ce qui pèse sur
 *  toute attaque, et le dos tourné. LDB 15 l.63 */
export function compositionDuCoupDansLeDos(foe: Combatant, fuyard: Combatant, weapon: Weapon, cat: Catalogue): ModificateursDuTest {
  const lignes = attackModifiers(foe, fuyard, weapon, { kind: 'melee' }, cat);
  verser(lignes, ligneDeRegle('fuite', 'dos-tourne', undefined, cat));
  return lignes;
}

/** Combine un jet d'attaque et un jet de défense DÉJÀ obtenus en AttackResult
 *  (Test opposé). drAdjust : Défensive (déf.) +1 DR / À Enroulement (att.) -1 DR,
 *  en Parade uniquement. */
export function finishMelee(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  def: TestResult,
  defenseMode: DefenseMode,
  derivation: DerivationDeTouche,
  location: HitLocation | undefined = undefined,
  env: LigneDeModificateur[] = [],
  defenseEnv: LignesDeDefense | undefined = undefined,
  dmgProxy: AttackOptions['dmgProxy'] | undefined = undefined, // Charge montée : Force+Taille de la monture (LDB 14 l.181), attaque gratuite (CRB 115 l.220)
  parryWeapon: Weapon | undefined = defaultParryWeapon(defender), // arme de parade choisie (spé + Atouts + pénalité main 2nde)
  withhold = false, // LDB 18 l.30 ; AA 45 l.37, l.39
  sub: SubstitutionJetee | undefined = undefined, // la Compétence substituée, et qui la jette
  compo: AttackComposition | undefined = undefined, // Difficulté FIGÉE par la résolution d'origine (#1153 L4) ; absente = composée ici
  bouclierDuBinome: Weapon | undefined = undefined, // ZI 44 l.53
  cat: Catalogue = catalogueDuProcessus(),
  compoDefense: AttackComposition | undefined = undefined, // la même, du jet du défenseur
): AttackResult {
  const atkBd = bd(attackTestLabel(attacker, weapon, 'melee', cat), combatValue(attacker, 'melee', weapon, cat), atk, compo ?? composeAttack(attackModifiers(attacker, defender, weapon, { kind: 'melee', location, emplacement: derivation.emplacement, env, solde: atk.soldeDAvantage, oppose: !!sub?.par }, cat), cat), cat);
  return combineOpposed(attacker, defender, weapon, atk, def, defenseMode, atkBd, derivation, { location, dmgProxy, parryWeapon, defenseEnv, withhold, sub, bouclierDuBinome, compoDefense }, cat);
}

/** Les lignes de DR que l'échange ajoute au Test de défense de `jeteur`, réussi ou non (`success`), contre l'arme `weapon` de
 *  `attacker` qui vise `defender`. LDB 60 l.22, l.58 ; LDB 62 l.221, l.238, l.329 ; CRB 070 l.448 ; HEPG 42 l.69 */
function drDeLaDefense(
  { attacker, defender, jeteur, weapon, mode, parryWeapon, bouclierDuBinome }: { attacker: Combatant; defender: Combatant; jeteur: Combatant; weapon: Weapon; mode: DefenseMode; parryWeapon: Weapon | undefined; bouclierDuBinome: Weapon | undefined },
  success: boolean, cat: Catalogue,
): LigneDeDR[] {
  const bouclierNul = assautFausse(defender, weapon.type, 'bouclierSansEffet', cat);
  return [
    ...vsDefenseDRAdjust(weapon, cat), ...drContreLeRalenti(attacker),
    ...bonusDOpposition(bouclierNul ? sansBouclier(jeteur, cat) : jeteur, mode, bouclierNul ? undefined : bouclierDuBinome, weapon.type, cat),
    ...(mode === 'parade' ? [...parryDRAdjust(parryWeapon, weapon, cat), ...lignesDuTestRateALObjet(parryWeapon, success, cat)] : []),
  ];
}

/** Ce que le départage d'un coup lit de l'échange, hors des jets : qui se défend (`jeteur`), comment et de quoi. */
export interface DefenseDuDepartage { jeteur: Combatant; mode: DefenseMode; parryWeapon: Weapon | undefined; bouclierDuBinome: Weapon | undefined }

/** Le jet `atk` d'un coup et sa ligne, les DR de l'échange comptés (`drDeLAttaque`). */
const attaqueComptee = (attacker: Combatant, defender: Combatant, weapon: Weapon, atk: TestResult, atkBd: RollBreakdown, cat: Catalogue) =>
  avecLesDR(atk, atkBd, drDeLAttaque(attacker, defender, weapon, atkBd.success, cat), cat);

/** Le jet `def` qui s'oppose à un coup et sa ligne, les DR de l'échange comptés (`drDeLaDefense`). */
const defenseComptee = (attacker: Combatant, defender: Combatant, weapon: Weapon, d: DefenseDuDepartage, def: TestResult, defBd: RollBreakdown, cat: Catalogue) =>
  avecLesDR(def, defBd, drDeLaDefense({ attacker, defender, weapon, ...d }, defBd.success, cat), cat);

/** Le départage du Test opposé d'un coup, et la ligne de chaque camp au DR qui le décide. LDB 12 l.160 */
function departagerLeCoup(
  attacker: Combatant, defender: Combatant, weapon: Weapon,
  { atk, atkBd, def, defBd, ...d }: { atk: TestResult; atkBd: RollBreakdown; def: TestResult; defBd: RollBreakdown } & DefenseDuDepartage,
  cat: Catalogue,
): { opp: OpposedResult; atkLine: RollBreakdown; defLine: RollBreakdown } {
  return opposerLesCamps(attaqueComptee(attacker, defender, weapon, atk, atkBd, cat), defenseComptee(attacker, defender, weapon, d, def, defBd, cat), cat);
}

/** Le Test opposé de deux camps déjà comptés (`attaqueComptee`, `defenseComptee`). LDB 12 l.160 ; LDB 17 l.68 */
function opposerLesCamps(a: ReturnType<typeof attaqueComptee>, d: ReturnType<typeof defenseComptee>, cat: Catalogue): { opp: OpposedResult; atkLine: RollBreakdown; defLine: RollBreakdown } {
  const [[attaque, atkLine], [defense, defLine]] = emporterLeResultatChoisi(a, d, cat);
  return { opp: resolveOpposed(attaque, defense, getTestPolicy(cat)), atkLine, defLine };
}

/** Un camp d'un coup avant le départage : les issues de son jet, et les DR qu'il compte après son dé. */
export interface CampDuCoup { readonly issues: readonly IssuePesee[]; readonly modsDR?: readonly LigneDeDR[] }

/** La part (0 à 1) des dés où le coup `attaque` de `attacker` contre `defense` est emporté par chaque camp, sur toutes les paires
 *  de dés et par le départage même du coup (`opposerLesCamps`). LDB 12 l.160 ; CRB 024 l.50-63, l.81-83 */
export function chancesDuCoupOppose(
  attacker: Combatant, defender: Combatant, weapon: Weapon, attaque: CampDuCoup, defense: CampDuCoup & DefenseDuDepartage, cat: Catalogue,
): { attaquant: number; defenseur: number } {
  const ligneDe = (t: TestResult, modsDR: readonly LigneDeDR[] | undefined): RollBreakdown =>
    bd('', 0, t, { mods: [], difficulty: 'intermediaire', circCombined: 0, ...(modsDR?.length ? { modsDR: [...modsDR] } : {}) }, cat);
  const camp = ({ issues, modsDR }: CampDuCoup, arme: Weapon | undefined, jeteur: Combatant, compter: (t: TestResult, ligne: RollBreakdown) => ReturnType<typeof attaqueComptee>) =>
    issuesDistinctes(issues.map(({ jet, paires }) => {
      const compte = compter(...sansEchecDeLArme(arme, jeteur, jet, ligneDe(jet, modsDR), cat));
      return { jet: compte[0], paires, compte };
    }));
  const a = camp(attaque, weapon.type === 'melee' ? weapon : undefined, attacker, (t, l) => attaqueComptee(attacker, defender, weapon, t, l, cat));
  const d = camp(defense, defense.mode === 'parade' ? defense.parryWeapon : undefined, defense.jeteur, (t, l) => defenseComptee(attacker, defender, weapon, defense, t, l, cat));
  const part = (camp: 'attaquant' | 'defenseur') => partDesPaires(a, d, (x, y) => opposerLesCamps(x.compte, y.compte, cat).opp.winner === camp);
  return { attaquant: part('attaquant'), defenseur: part('defenseur') };
}

/** Le jet d'attaque de l'échange `res` rejoué sans la ligne `ligne` (`rejeuSansLaLigne`), s'il touche alors `defender`, sa
 *  défense figée comprise ; `null` sinon. LDB 14 l.114 ; CRB 036 l.203 */
export function toucheSansLaLigne(
  attacker: Combatant, defender: Combatant, weapon: Weapon, res: AttackResult, ligne: Parameters<typeof rejeuSansLaLigne>[1], bouclierDuBinome: Weapon | undefined, cat: Catalogue,
): TestResult | null {
  const { attackerDetail, defenderDetail, parryWeapon } = res;
  if (!attackerDetail) return null;
  const ad = sansLesDR(attackerDetail, cat);
  const pose = hydrateAttackTR(ad, cat);
  const atk = { ...rejeuSansLaLigne(pose, ligne, getTestPolicy(cat)), base: pose.base };
  const atkBd = bd(ad.label, ad.base, atk, frozenDifficulty(ad), cat);
  // LDB 14 l.13 ; CRB 024 l.81
  if (!defenderDetail) return atkBd.success ? atk : null;
  const mode = defenderDetail.mode!;
  const defBd = sansLesDR(defenderDetail, cat);
  return departagerLeCoup(attacker, defender, weapon, { atk, atkBd, def: hydrateAttackTR(defBd, cat), defBd, jeteur: defender, mode, parryWeapon, bouclierDuBinome }, cat).opp.attackerWins ? atk : null;
}

/**
 * Cœur PARTAGÉ du Test OPPOSÉ — à partir des jets d'attaque/défense DÉJÀ obtenus + du breakdown
 * d'attaque `atkBd` (libellé « Corps à corps » vs « Projectiles », construit par l'appelant avec SES
 * mods : la mêlée via `finishMelee`, le tir DÉFENDU via `resolveRanged`). DR de l'échange : `drDeLAttaque`,
 * `drDeLaDefense` ; `protectriceQuiCompte` et `bouclierQuiCompte` aux dégâts.
 * LDB 62 l.221, l.238, l.294, l.329 ; LDB 12 l.160 ; CRB 087 l.34
 */
export function combineOpposed(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  def: TestResult,
  defenseMode: DefenseMode,
  atkBd: ReturnType<typeof bd>,
  derivation: DerivationDeTouche,
  opts: { location?: HitLocation; dmgProxy?: AttackOptions['dmgProxy']; parryWeapon?: Weapon; defenseEnv?: LignesDeDefense; withhold?: boolean; sub?: SubstitutionJetee; bouclierDuBinome?: Weapon; compoDefense?: AttackComposition },
  cat: Catalogue,
): AttackResult {
  const { location, dmgProxy } = opts;
  const jeteur = opts.sub?.par ?? defender;
  const parryWeapon = opts.parryWeapon ?? defaultParryWeapon(defender, cat);
  if (weapon.type === 'melee') [atk, atkBd] = sansEchecDeLArme(weapon, attacker, atk, atkBd, cat);
  const defLabel = defenseMode === 'substituee' ? (opts.sub?.label ?? DEFENSE_LABEL.parade)
    : defenseMode === 'parade' ? t('step.sujetPrecision', { sujet: DEFENSE_LABEL.parade, precision: parryWeapon.label }) : DEFENSE_LABEL.esquive;
  // Les modificateurs que le jet de défense a comptés (`defenseTargetMods`), son DR compté (`modsDR`) en sus. CRB 024 l.58-75
  let defBd = { ...bd(defLabel, defenseValue(jeteur, defenseMode, parryWeapon, opts.sub, cat), def, opts.compoDefense ?? composeAttack(defenseTargetMods(jeteur, defenseMode, opts.defenseEnv, parryWeapon, weapon, cat, opts.sub), cat), cat, defenseMode), ...(opts.sub ? { competenceSubstituee: opts.sub.competence } : {}) };
  if (defenseMode === 'parade') [def, defBd] = sansEchecDeLArme(parryWeapon, jeteur, def, defBd, cat);
  const opposant = opts.sub?.par && { opposant: opts.sub.par.id };
  const { opp, ...lignes } = departagerLeCoup(attacker, defender, weapon, { atk, atkBd, def, defBd, jeteur, mode: defenseMode, parryWeapon, bouclierDuBinome: opts.bouclierDuBinome }, cat);
  const usedParry = defenseMode === 'parade' ? parryWeapon : undefined; // arme de parade (Critiques opposés / Piège-lame)
  // La raison du départage, sur la ligne du camp qu'elle explique. LDB 12 l.160
  const [atkWhy, defWhy] = opposedReasons(opp);
  const atkLine = atkWhy ? { ...lignes.atkLine, decided: atkWhy } : lignes.atkLine;
  // CRB 036 l.72-74 ; CRB 038 l.57-59
  const retenu = opts.withhold && jeuDeCritique(false, cat) === 'crb' && peutRetenirSesCoups(effectiveWeapon(weapon, undefined, cat), cat);
  const defLine = defWhy ? { ...lignes.defLine, decided: defWhy } : lignes.defLine;
  if (opp.winner === 'defenseur') {
    return {
      hit: false,
      attackerRoll: atk.roll,
      defenderRoll: def.roll,
      netSL: opp.netSL,
      critical: false,
      advantageTo: 'defenseur',
      defenderDefeated: false,
      attackerDetail: atkLine,
      defenderDetail: defLine,
      parryWeapon: usedParry,
      ...opposant,
      ...(retenu ? { retenu: true as const } : {}),
      ...(dmgProxy ? { dmgProxy } : {}),
      issue: { genre: 'manque', attaquant: nomDe(attacker), cible: nomDe(defender) },
    };
  }
  if (opp.winner === 'egalite') {
    // Statu quo (LDB 12 l.160) : personne ne l'emporte.
    return {
      hit: false,
      attackerRoll: atk.roll,
      defenderRoll: def.roll,
      netSL: 0,
      critical: false,
      advantageTo: null,
      defenderDefeated: false,
      attackerDetail: atkLine,
      defenderDetail: defLine,
      parryWeapon: usedParry,
      ...opposant,
      ...(retenu ? { retenu: true as const } : {}),
      ...(dmgProxy ? { dmgProxy } : {}),
      issue: { genre: 'echangeNeutre', attaquant: nomDe(attacker), cible: nomDe(defender) },
    };
  }
  const critical = atk.isDouble && atkLine.success;
  // LDB 62 l.294 ; CRB 087 l.34 ; ZI 44 l.53
  const bouclierNul = assautFausse(defender, weapon.type, 'bouclierSansEffet', cat); // HEPG 42 l.69
  const protectrice = defenseMode === 'parade' && !bouclierNul ? protectriceQuiCompte(parryWeapon, opts.bouclierDuBinome, weapon.type, cat) : undefined;
  const bouclier = defenseMode === 'substituee' || bouclierNul ? undefined : bouclierQuiCompte(defender, opts.bouclierDuBinome, weapon.type, cat);
  const oppose = bouclier && bouclier.pa > (protectrice?.pa ?? 0) ? bouclier : protectrice;
  const res = applyHit(attacker, defender, weapon, atkLine, opp.netSL, critical, { ...derivation, catalogue: cat },
    localisationDuCoup(attacker, weapon, location), dmgProxy, oppose && paDOppositionDe(oppose, cat), opts.withhold);
  res.defenderRoll = def.roll;
  res.defenderDetail = defLine;
  res.parryWeapon = usedParry;
  Object.assign(res, opposant);
  if (res.hit && porteUneFrappeMortelle(attacker, defender, dmgProxy, cat)) res.cleave = true;
  return res;
}

/** Les lignes de DR que l'échange ajoute au Test d'ATTAQUE, réussi ou non (`success`) : SOURCE UNIQUE du Test opposé
 *  (`departagerLeCoup`) et de l'attaque passive (`passiveOutcome`). LDB 60 l.22/58 ; LDB 62 l.321/286 ; LDB 21 */
export function drDeLAttaque(attacker: Combatant, defender: Combatant, weapon: Weapon, success: boolean, cat: Catalogue): LigneDeDR[] {
  return [...lignesDuTestRateALObjet(weapon, success, cat), ...attackDRAdjust(weapon, success, cat), ...psychDRAdjust(attacker, defender, cat)];
}

/** Le coup part-il de corps à corps ou à bout portant ? CRB 036 l.183 */
export const dePres = (portee: PorteeDuCoup): boolean => portee === 'melee' || portee === 'bout-portant';

/** Le dé d'une attaque de portée `portee` contre `defender` est-il au choix de l'attaquant : cible sans défense, de corps à
 *  corps ou à bout portant, sous la règle `cible-sans-defense` au résultat choisi. CRB 036 l.183 */
export const deAuChoixContre = (defender: Combatant, portee: PorteeDuCoup, cat: Catalogue = catalogueDuProcessus()): boolean =>
  dePres(portee) && isHelplessTarget(defender, cat) && auResultatChoisi(cat);

/** `defender` peut-il renoncer à s'opposer à l'attaque, et compter sans défense : règle `cible-sans-defense`. CRB 036 l.187 */
export const defenseRenoncable = (cat: Catalogue): boolean => entreeDe('regles', 'cible-sans-defense', cat)?.defenseRenoncable === true;

/** Le coup de portée `portee` tue `defender` d'office : règle `combat-cible-sans-defense-letale` de corps à corps ou à bout
 *  portant sous la règle `cible-sans-defense` au résultat choisi, sinon règle `combat-cible-inconsciente` de corps à corps.
 *  `sansDefense` : la cible est sans défense, un renoncement compris. LDB 16 l.113 ; CRB 036 l.185, l.187 */
export function tueDOffice(defender: Combatant, portee: PorteeDuCoup, cat: Catalogue = catalogueDuProcessus(), sansDefense = isHelplessTarget(defender, cat)): boolean {
  if (!sansDefense || !dePres(portee)) return false;
  return auResultatChoisi(cat) ? regleActive('combat-cible-sans-defense-letale', cat) === true : portee === 'melee' && regleActive('combat-cible-inconsciente', cat) === 'mort-auto';
}

/** `defender` peut-il s'opposer à un coup de mêlée ? Un OBJET INANIMÉ (structure de siège, véhicule-coque, affût inerte)
 *  n'a ni CC/Ag, ni Parade, ni Esquive. */
export const seDefend = (defender: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean => !cannotDefend(defender, cat) && !isInanimate(defender);

/** Les d100 tombés d'un coup : celui de l'attaquant, celui du défenseur qui s'oppose, et ce que jette chacun s'il relance
 *  d'office (`jeterDOffice`), sans fenêtre pour le faire. */
export interface DesDuCoup { attaque: De; defense?: De; relanceDAttaque?: Jeteur; relanceDeDefense?: Jeteur }

/** Le jet d'attaque de mêlée de `attacker` que `lire` lit au dé `de`, relancé d'office au dé de `relance` (`jeterDOffice`). TT 11 l.104 */
export const attaqueDeMeleeDOffice = (attacker: Combatant, weapon: Weapon, cat: Catalogue, de: De, relance: Jeteur | undefined, lire: (de: De) => TestResult): TestResult =>
  jeterDOffice(attacker, 'attaque', attackTestOf(attacker, weapon, 'melee', { cat }).skill?.id, cat, de, relance, lire);

/** Le jet de défense de `defender` au dé `de`, que nulle fenêtre ne tient (`rollMeleeDefender`, `jeterDOffice`), inversé d'office
 *  quand l'arme de sa parade l'offre et qu'il y gagne. TT 11 l.100 ; LSS 10 l.55 */
export const defenseDOffice = (
  defender: Combatant, mode: DefenseMode, de: De, relance: Jeteur | undefined, defenseEnv: LignesDeDefense | undefined, parryWeapon: Weapon | undefined,
  vsWeapon: Weapon | undefined, sub: SubstitutionJetee | undefined, cat: Catalogue,
): TestResult => {
  const lire = (d: De) => rollMeleeDefender(defender, mode, d, defenseEnv, parryWeapon, vsWeapon, sub, cat);
  const jet = jeterDOffice(defender, 'defense', mode === 'substituee' ? sub?.competence.id : testDeDefenseArmee(defender, mode, parryWeapon, cat).skill?.id, cat, de, relance, lire);
  if (mode !== 'parade' || getTestPolicy(cat).inversion === 'avantage' || !inversionsALaParade(parryWeapon, vsWeapon, cat).length) return jet;
  const inverse = lire(reverseRoll(jet.roll));
  return meilleureIssue(inverse, jet) ? inverse : jet;
};

/** LDB 18 l.30 ; AA 45 l.39 ; AA 41 l.5 ; CRB 038 l.57-59 */
export function peutRetenirSesCoups(weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  return regimeDesBlessures(cat).regime === 'ldb' || (weapon.type === 'melee' && !weaponInflictsFlames(weapon));
}

/** Cause du Coup Critique d'une touche d'arme (LDB 13 l.183 ; LDB 62 l.246 ; AA 85 l.15) — le double prime.
 *  LDB 85 l.98 ; #1595 c.6229550544. */
export function causeDuCoupCritique(res: Pick<AttackResult, 'critical' | 'attackerRoll' | 'sansPrise' | 'critiqueAuPalier'>): CauseCoupCritique | null {
  if (!res.critical || res.sansPrise) return null;
  return isDoubleRoll(res.attackerRoll) ? 'double' : res.critiqueAuPalier ? 'palier' : 'empaleuse';
}

/** Le coup touche AVEC PRISE (`sansPrise` absent) : seul un tel coup porte ses Blessures et son Critique.
 *  LDB 85 l.98, l.278 ; LDB 14 l.157 ; #1595 c.6221792068 Q2. */
export function toucheAvecPrise(res: Pick<AttackResult, 'hit' | 'sansPrise'>): boolean {
  return res.hit && !res.sansPrise;
}

/** La nouvelle Localisation connue du coup, choisie ou tirée ; celle d'un coup sans prise n'est pas lue.
 *  LDB 18 l.53, l.55 ; AA 45 l.5 ; LDB 85 l.98 ; LDB 14 l.157. */
export function localisationRelanceeDe(res: Pick<AttackResult, 'hit' | 'sansPrise' | 'critLocation'>): HitLocation | undefined {
  return toucheAvecPrise(res) && res.critLocation !== 'aTirer' ? res.critLocation : undefined;
}

/** Le coup doit-il encore tirer sa nouvelle Localisation ? LDB 18 l.53 ; AA 45 l.11 ; LDB 85 l.98 ; LDB 14 l.157. */
export function localisationATirer(res: Pick<AttackResult, 'hit' | 'sansPrise' | 'critLocation'>): boolean {
  return toucheAvecPrise(res) && res.critLocation === 'aTirer';
}

/** Le compte d'un coup après ses Déviations. `coupCritique` : avant tout filtre, LDB 60 l.50. `lieuATirer` : le lieu et
 *  les Blessures sont ceux de la touche, que la nouvelle Localisation remplacera. LDB 18 l.53, l.55. */
export interface CompteDuCoup { compte: CompteDesCritiques; lieu: HitLocation; lieuDuDouble?: HitLocation; lieuATirer?: true; coupCritique: boolean }

/** CRB 038 l.45+51+53 ; LDB 18 l.53+55 ; AA 45 l.5+11 */
export function lieuxDuCoup(location: HitLocation | undefined, relancee: HitLocation | undefined, cat: Catalogue): Pick<CompteDuCoup, 'lieu' | 'lieuDuDouble'> {
  if (relancee && jeuDeCritique(false, cat) === 'crb') return { lieu: location ?? 'corps', lieuDuDouble: relancee };
  return { lieu: relancee ?? location ?? 'corps' };
}

/** Les Localisations que `cible` n'a pas (op passive `localisationAbsente`). EERC 030 l.39 ; EDOC 084 l.51 */
export function localisationsAbsentes(cible: Combatant, cat: Catalogue): ReadonlySet<HitLocation> {
  return new Set(opsPassivesDe(cible, cat).flatMap((op) => (op.op === 'localisationAbsente' ? op.localisations : [])));
}

/** Touché ou raté, le coup attend-il sa nouvelle Localisation : elle reste à tirer, sur une cible à qui il en manque une ?
 *  Jamais au cœur 5e, où le coup garde la sienne (`lieuxDuCoup`). LDB 18 l.53, l.55 ; CRB 038 l.51-53 */
export function toucheATrancher(res: Parameters<typeof localisationATirer>[0], cible: Combatant, cat: Catalogue): boolean {
  return localisationATirer(res) && jeuDeCritique(false, cat) !== 'crb' && localisationsAbsentes(cible, cat).size > 0;
}

/** Le coup `res` jugé à sa Localisation finale : il rate sur une Localisation absente de `cible`, sans Avantage pour
 *  personne ; une Localisation encore à tirer ne le juge pas. EERC 030 l.39 ; EDOC 084 l.51 ; LDB 18 l.53 ; PDTC 78 l.222 */
export function jugerLaLocalisation(res: AttackResult, attaquant: Combatant, cible: Combatant, cat: Catalogue): AttackResult {
  if (!res.hit || !res.location) return res;
  const absentes = localisationsAbsentes(cible, cat);
  if (!absentes.size || toucheATrancher(res, cible, cat)) return res;
  const { lieu } = lieuxDuCoup(res.location, localisationRelanceeDe(res), cat);
  if (!absentes.has(lieu)) return res;
  const porte = lieuDeLaTouche(cible, lieu, res.netSL, cat);
  if (porte !== lieu) return { ...res, critLocation: porte };
  return {
    ...res, hit: false, netSL: 0, critical: false, damage: 0, woundsLost: 0, autoKill: false, cleave: false, sansPrise: undefined,
    advantageTo: null, defenderDefeated: false,
    issue: { genre: 'localisationAbsente', attaquant: nomDe(attaquant), cible: nomDe(cible), lieu, ...(cible.bodyShape ? { forme: cible.bodyShape } : {}) },
  };
}

/** L'arme inflige-t-elle l'État *En flammes* (un onHitEffect posant la Condition `en-flammes`, ex. Épée
 *  ardente de Rhuin) ? Une telle arme NE peut PAS Retenir ses coups (AA 45 l.39). */
export function weaponInflictsFlames(weapon: Weapon): boolean {
  return (weapon.onHitEffects ?? []).some((e) =>
    spellEffectOps(e.flow).some((o) => o.op === 'condition' && o.id.id === COND.enFlammes),
  );
}

/** Le profil de l'arme pour CE coup, sans muter l'objet partagé — SOURCE UNIQUE d'`applyHit` et de
 *  `woundsAtCritLocation`. `retenu` = Retenir ses coups effectif (`AttackResult.retenu`).
 *  LDB 62 l.133 ; LDB 18 l.30 ; AA 45 l.37, l.39 ; AA 41 l.5. */
export function profilDuCoup(weapon: Weapon, retenu: boolean, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const w = effectiveWeapon(weapon, undefined, cat); // LDB 62 l.133 ; enchantements : recomputeLoadout (applyEnchants).
  if (!retenu || regimeDesBlessures(cat).regime === 'ldb') return w;
  // `resolveQualities` (avec Groupe) énumère propre+FAMILLE avant filtrage — sinon une qualité retirée
  // portée par la FAMILLE (ex. Dévastatrice de Poudre noire) survivrait au retrait (elle est absente de la liste
  // propre de l'arme, `resolveQualities` la réinjecterait). `noFamilyQualities` bloque cette ré-injection
  // SANS effacer `subType`/`weaponGroup` — `combatValue` doit voir la MÊME Spé (Retenir ses coups ne
  // change pas la compétence maniée).
  const kept = resolveQualities(w, cat)
    .filter((r) => !r.caps?.withheldOnRestraint)
    .map((r) => r.instance);
  return { ...w, qualities: kept, noFamilyQualities: true };
}

/** Le jet pour toucher de l'attaque `res`, tel qu'une autre cible du même coup le subit. LDB 62 l.252 ; AA 49 l.17 */
export const jetPourToucherDe = (res: Pick<AttackResult, 'attackerRoll' | 'critical' | 'defautsIgnores'>): JetPourToucher =>
  ({ roll: res.attackerRoll, critical: !!res.critical, ...(res.defautsIgnores ? { defautsIgnores: res.defautsIgnores } : {}) });

/** Les Dégâts que les objets portés de `c` ajoutent au coup de `w` : les PA de sa Localisation la mieux protégée, une fois
 *  par op (`weaponDamageMod.plusPA`). DPG 34 l.125 */
function degatsDesPAPortes(c: Combatant, w: Weapon, cat: Catalogue): number {
  const n = passifsDesObjetsPortes(c, cat).flatMap((p) => p.ops)
    .filter((op) => op.op === 'weaponDamageMod' && op.plusPA === w.type && (!op.chargeGated || !!c.chargedThisTurn)).length;
  return n && n * Math.max(...LOCALISATIONS_DE_COUP.map((l) => effectiveArmourAt(c, l, cat)));
}

/** Le jet `jet` de Corps à corps de `c` fait avec l'arme `w` et sa ligne `ligne` : raté, il compte comme réussi à 0 DR quand elle
 *  le veut (`compteLEchecReussi`). DPG 34 l.109 */
export function sansEchecDeLArme<L extends RollBreakdown>(w: Weapon | undefined, c: Combatant, jet: TestResult, ligne: L, cat: Catalogue): [TestResult, L] {
  if (!w || ligne.success || !compteLEchecReussi(w, cat)) return [jet, ligne];
  const { drComptes: _dr, modsDR: _mods, ...reste } = ligne;
  const reussi: TestResult = { ...reussiteForcee(jetDAttaque(c, w, 'melee', cat), jet.roll, cibleDe(jet), { impose: 0 }, jet.base, undefined, cat), sansDe: true };
  return [reussi, { ...reste, ...cibleMesuree(reussi), success: reussi.success, sl: reussi.sl } as L];
}

/** Ce que la Taille ajoute aux Dégâts du coup de `attacker` sur `defender` à l'arme `weapon`, seul calcul de la touche
 *  (`applyHit`) et de l'IA (`expectedDamage`) ; `coup` : le Bonus de Force et la Taille du coup, et s'il est gratuit ou
 *  supplémentaire. Rien pour une Nuée, ni contre elle, ni contre une coque. LDB 85 l.253, l.360-361 ; CRB 115 l.218-226, l.308 ;
 *  MDG 68 l.51 */
export function partDeTailleDuCoup(attacker: Combatant, defender: Combatant, weapon: Weapon, coup: { sb: number; size: Combatant['size']; gratuite: boolean | undefined }, cat: Catalogue): PartDeTaille {
  if (attacker.swarm || defender.swarm || hullHitAdjust(coup.size, weapon, defender, cat)) return SANS_PART_DE_TAILLE;
  return partDeTaille(coup.size, tailleCourante(defender), { bf: coup.sb, normal: weapon.type === 'melee' && !coup.gratuite }, cat);
}

/** Un passif de `defender`, ou d'une zone qui le couvre, fait-il un Coup critique du coup que lui porte `attacker` au jet `roll`
 *  (`critOnRoll.subi`) ? TT 11 l.200 */
const critiqueSubi = (attacker: Combatant, defender: Combatant, roll: number, cat: Catalogue): boolean =>
  [...passiveMods(defender, cat), ...(defender.passifsProjetes ?? [])].some(({ op }) => op.op === 'critOnRoll' && !!op.subi && roll % op.mod === op.equals
    && op.subi.some((g) => groupMatch(g, groupesDe(attacker, cat), cat)));

/** Le coup de `weapon` que `attacker` porte à `defender`, touché : ses Dégâts, sa Localisation, son Critique et ce que ses Atouts ajoutent. */
export function applyHit(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atkBd: RollBreakdown | JetDePiece,
  dr: number,
  critical: boolean,
  derivation: DerivationDeTouche,
  forcedLoc?: HitLocation,
  dmgProxy?: AttackOptions['dmgProxy'],
  paDOpposition: PaExterne | undefined = undefined, // LDB 62 l.294 ; CRB 087 l.34
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
): AttackResult {
  const cat = catalogueDu(derivation);
  defender = avecSesAcquis(defender); // AA 85 l.30
  const munition = isVehicle(defender) ? entreeDe('trappings', weapon.munition, cat) : undefined;
  const promis = munition?.critiqueDeCoque; // MSRC 39 l.177
  const critiqueDeLaMunition = promis && atkBd.success && atkBd.sl >= promis.dr && localisationApplicable(defender, promis.localisation.id, cat) ? promis.localisation : undefined;
  const auPalier = !!critiqueDeLaMunition || critiqueAuPalier(weapon, atkBd.sl); // AA 85 l.15
  weapon = armeAuPalier(weapon, atkBd.sl, cat);
  // LDB 18 l.30 ; AA 45 l.37, l.39.
  const effective = effectiveWeapon(weapon, undefined, cat);
  const withholding = withhold && peutRetenirSesCoups(effective, cat);
  const immunite = immuniteAuCoup(defender, effective, cat); // LDB 85 l.174 ; CRB 115 l.142
  const retenue = withholding ? regimeDesBlessures(cat).regime : undefined;
  weapon = profilDuCoup(weapon, withholding, cat);
  // Un OBJET INANIMÉ (structure/véhicule/affût) n'a PAS de Tableau de Localisation → aucune localisation
  // (l'affichage omet alors le membre, et le résolveur de Blessures l'ignore déjà : armure 0 partout).
  const loc = isInanimate(defender) ? undefined : lieuDeLaTouche(defender, forcedLoc ?? localisationTouchee(reverseRoll(atkBd.roll), defender, cat), dr, cat);
  const tiree = localisationDeLaCoque(defender, atkBd.roll, derivation.cote, cat);
  const imposee = critiqueDeLaMunition ?? munition?.sousLaFlottaison; // DPG 30 l.151
  const emplacement = imposee ? { id: imposee.id } : derivation.emplacement ?? (tiree && { id: tiree });
  // Coup Critique (LDB 13 l.183 ; LDB 62 l.246). Le compte des Blessures critiques, dépassement compris,
  // vit dans `critiquesDuCoup` (#1595 c.6220635824).
  const empale = atkBd.success && testDArmeOuDeCorpsACorps(atkBd) && qualityCritTriggered(weapon, atkBd.roll, cat);
  const isCritical = (critical || empale || auPalier || critiqueSubi(attacker, defender, atkBd.roll, cat) || !!weapon.critiqueChoisi) && !withholding && !weapon.sansCritique; // LDB 18 l.30 ; AA 45 l.37 ; DPG 21 l.203
  // Éthéré (LDB 85 l.134) : « ne peut être blessée que par les Attaques magiques » — une attaque
  // non magique (créature non Magique/Démoniaque, arme non magique) passe au travers : 0 Blessure.
  const dmgSize = dmgProxy?.size ?? tailleCourante(attacker); // Taille servant aux règles de DÉGÂTS (Atouts conférés + ×N)
  // MDG 68 l.41, l.49, l.51, l.53-72.
  const hullAdj = hullHitAdjust(dmgSize, weapon, defender, cat);
  const hullBlocked = !!hullAdj && 'blocked' in hullAdj;
  // AA 77 l.7
  const beMult = structureEnduranceMult(weapon, defender, tailleCourante(attacker), cat);
  const siege = siegeMultiplier(weapon, defender, cat);
  const fragile = isVehicle(defender) ? fragiliteDuLieu(defender, emplacement?.id ?? emplacementDuJet(defender, atkBd.roll, derivation.cote, cat), cat) : undefined;
  const mitigation = mitigationDuCoup(weapon, defender, loc, attacker, cat);
  const touche: ToucheDuCoup = {
    genre: 'touche', attaquant: nomDe(attacker), cible: nomDe(defender), forme: defender.bodyShape, mitigation,
    ...(beMult > 1 && mitigation.be === 'deduit' ? { structure: { be: bonusDe(defender, 'endurance', undefined, cat), mult: beMult, taille: effectiveSize(structureTaille(defender, cat)), tailleAttaquant: tailleCourante(attacker) } } : {}),
    ...(siege > 1 ? { siege } : {}),
    ...(fragile ? { fragile } : {}),
    ...(hullBlocked ? { coque: hullAdj.blocked === 'petites-armes' ? 'petites-armes' as const : 'taille' as const } : {}),
    ...(immunite ? { immunite } : {}),
  };
  if (incomingDamageNullified(defender, sourceDuCoup(weapon, attacker, cat), cat)) {
    return jugerLaLocalisation(naitreLaTouche({
      attackerRoll: atkBd.roll, ...detailDuJet(atkBd), netSL: dr, location: loc, ...(emplacement ? { emplacement } : {}),
      damage: 0, woundsLost: 0, critical: isCritical, ...(withholding ? { retenu: true as const } : {}), sansPrise: 'ethere', advantageTo: 'attaquant', defenderDefeated: false,
      issue: touche,
    }, 'gardee'), attacker, defender, cat);
  }
  // Charge montée (LDB 14 l.181) : DÉGÂTS calculés avec la Force (Bonus) et la Taille de la MONTURE.
  let sb = dmgProxy?.sb ?? bonusDeForce(attacker, cat);
  // Tueur (LDB 10) : « utilisez le Bonus d'Endurance de votre adversaire comme votre Bonus de Force
  // s'il est plus élevé ; déterminez toujours ce point avant toute autre règle ».
  if (isSlayer(attacker, cat)) sb = Math.max(sb, bonusDe(defender, 'endurance', undefined, cat));
  const weaponDmg = effectiveWeaponDamage(weapon, { bf: sb, passif: bonusPassif(attacker, 'force', cat) }, cat); // Dégâts réduits par l'usure de l'arme (LDB 62 l.133)
  const units = atkBd.roll % 10; // dé des unités (LDB 62 l.242/264) ; « 00 » → 0
  // Dévastatrice (max(DR, unités)) / Percutante (+unités), annulés par Inoffensive ; Atouts conférés
  // par la Taille (attaquant plus grand, LDB 85 l.360) fusionnés via `extra` (qualityDamageStep).
  // Épuisante (LDB 62 l.317) : Percutante/Dévastatrice de l'arme inertes hors Charge (`charged`).
  const taille = retenue === 'aa' ? SANS_PART_DE_TAILLE : partDeTailleDuCoup(attacker, defender, weapon, { sb, size: dmgSize, gratuite: dmgProxy?.gratuite }, cat); // AA 45 l.39
  const { dmgDR, bonus: dmgBonus } = qualityDamageStep(weapon, { effDR: dr, units, charged: !!attacker.chargedThisTurn || !!weapon.enCharge, coup: { attaquant: attacker, cible: defender } }, retenue === 'crb' ? [] : [...taille.atouts], cat);
  let damage = weaponDmg + Math.max(0, dmgDR) + dmgBonus;
  damage += talentDamageBonus(attacker, weapon, circonstancesDe(attacker, defender, atkBd.soldeDAvantage, weapon), cat);
  damage += degatsDesPAPortes(attacker, weapon, cat);
  // LDB 85 l.361 ; ordre vis-à-vis de l'encaisse : séquence LDB 13 l.149-163 (étape 3 Dégâts, étape 4 encaisse).
  damage = damage * taille.multiplicateur + taille.ajout;
  // LDB 63 l.84, l.88 ; LDB 63 l.76 ; CRB 021 l.676 ; #1595 c.6225326419 R2.
  const tirDeFace = weapon.type === 'distance' && !!derivation.deFace; // ADE3 27 l.15
  const defautsIgnores = defautsIgnoresDe(attacker, weapon, cat);
  const ignoredAP = loc ? paIgnoresParLaTouche(defender, loc, weapon, { roll: atkBd.roll, critical: isCritical, defautsIgnores, tirDeFace }, cat) : 0;
  // Tir sûr (LDB 10) : ignore niveau PA de la cible au tir.
  const sureShot = weapon.type === 'distance' ? talentRangedAPIgnore(attacker, cat) : 0;
  const paExterne: PaExterne[] = [...(paDOpposition ? [paDOpposition] : []), ...(sureShot ? [{ montant: -sureShot }] : [])];
  // Coque bloquée (MDG 68) : petites armes (l.605) / case « – » du tableau des Tailles (l.614) →
  // AUCUNE Blessure ni Critique de navire ; sinon plancher 0 pour une coque (un coup faible ricoche).
  // LDB 62 l.76 ; AA 78 l.56 ; #4202.
  const sansDegats = 'aucun' in weapon.damage;
  const sansPrise: SansPrise | undefined = hullBlocked ? 'coque-bloquee'
    : immunite ? 'immunite'
    : sansDegats ? 'sans-degats'
    : isStructure(defender) && structureImmune(weapon, defender, cat) ? 'structure-immune' : undefined;
  // EDO 80 l.13-17
  const armeDeBris = weapon.unarmed ? undefined : weapon;
  if (isObjet(defender) && !sansDegats) damage = degatsDEnfoncement(attacker, armeDeBris, dr, 0, defender.wounds.current, cat);
  // MDG 56 l.39
  const lieuDesPA = isVehicle(defender) ? 'corps' : loc;
  const woundsLost = hullBlocked || immunite || sansDegats ? 0
    : isObjet(defender) ? degatsDEnfoncement(attacker, armeDeBris, dr, bonusDe(defender, 'endurance', undefined, cat), defender.wounds.current, cat)
    // MDG 68 l.49, l.53-72 ; LDB 13 l.159-163.
    : woundsFromHit(weapon, defender, lieuDesPA, damage * (fragile?.facteur ?? 1) - (hullAdj && 'extraTB' in hullAdj ? hullAdj.extraTB : 0), paExterneA(paExterne, lieuDesPA) - ignoredAP, hullAdj ? 0 : 1, attacker, cat, paMagiqueExterneA(paExterne, loc), dr);
  const newWounds = defender.wounds.current - woundsLost;
  const defeated = newWounds <= 0;
  // LDB 18 l.53, l.55 ; AA 45 l.5, l.11 ; #1595 c.6226467544.
  const coupCritique = causeDuCoupCritique({ critical: isCritical, attackerRoll: atkBd.roll, sansPrise, ...(auPalier ? { critiqueAuPalier: true } : {}) });
  const relance = relanceLaLocalisation(defender, { coupCritique, prise: !sansPrise, current: defender.wounds.current }, undefined, cat);
  return jugerLaLocalisation(naitreLaTouche({
    attackerRoll: atkBd.roll,
    ...detailDuJet(atkBd),
    netSL: dr,
    location: loc,
    ...(emplacement ? { emplacement } : {}),
    damage: sansDegats ? 0 : damage,
    woundsLost,
    ...(paExterne.length ? { paExterne } : {}),
    ...(tirDeFace ? { tirDeFace } : {}),
    ...(defautsIgnores.length ? { defautsIgnores } : {}),
    critical: isCritical,
    ...(auPalier && isCritical ? { critiqueAuPalier: true as const } : {}),
    ...(withholding ? { retenu: true as const } : {}),
    ...(dmgProxy ? { dmgProxy } : {}),
    ...(sansPrise ? { sansPrise } : {}),
    advantageTo: 'attaquant',
    defenderDefeated: defeated,
    issue: touche,
  }, relance ? derivation.fige ?? (weapon.critiqueChoisi && loc ? loc : 'aTirer') : 'gardee'), attacker, defender, cat);
}

/** Blessures non critiques à la Localisation relancée (`CompteDesCritiques.relance`) ; queue d'`applyHit`.
 *  LDB 18 l.53, l.55 ; LDB 62 l.133 ; LDB 63 l.84, l.88. */
export function woundsAtCritLocation(
  res: AttackResult, weapon: Weapon, attaquant: Combatant | undefined, defender: Combatant, location: HitLocation, cat: Catalogue = catalogueDuProcessus(),
): number {
  // AA 77 l.13
  if (isStructure(defender)) throw new Error(`woundsAtCritLocation : ${defender.label} est une Structure — AA 77 l.13.`);
  return res.degatsTransferes || (!res.damage && !res.woundsLost) ? 0 // LDB 62 l.270
    : blessuresALaLocalisation({ ...res, critical: true }, weapon, attaquant, defender, location, cat);
}

/** Les Blessures des Dégâts `res.damage` du coup sur `defender`, à `location`. LDB 62 l.133 ; LDB 63 l.84, l.88 */
function blessuresALaLocalisation(
  res: AttackResult, weapon: Weapon, attaquant: Combatant | undefined, defender: Combatant, location: HitLocation, cat: Catalogue,
): number {
  const profil = profilDuCoup(armeAuPalier(weapon, res.attackerDetail?.sl ?? 0, cat), !!res.retenu, cat);
  const ignoredAP = paIgnoresParLaTouche(defender, location, profil, { ...jetPourToucherDe(res), tirDeFace: res.tirDeFace }, cat);
  return woundsFromHit(profil, defender, location, res.damage ?? 0, paExterneA(res.paExterne, location) - ignoredAP, 1, attaquant, cat, paMagiqueExterneA(res.paExterne, location), res.netSL);
}

/** Le coup `res`, ses Dégâts réduits de `retires` par le Test de `defender` ; à 0, il ne blesse pas. VDM 69 l.50 */
export function amortirLeCoup(res: AttackResult, retires: number, weapon: Weapon, attaquant: Combatant, defender: Combatant, cat: Catalogue): AttackResult {
  const amorti: AttackResult = { ...res, amortiParTest: true, damage: Math.max(0, (res.damage ?? 0) - Math.max(0, retires)) };
  return amorti.damage ? { ...amorti, woundsLost: blessuresALaLocalisation(amorti, weapon, attaquant, defender, res.location ?? 'corps', cat) }
    : { ...amorti, woundsLost: 0, sansPrise: 'sans-degats' };
}

/** Deux combattants au cœur 4e : Initiative décroissante, puis Agilité décroissante ; `0` pour une égalité exacte. LDB 13 l.31 */
export const comparerEn4e = (a: Combatant, b: Combatant, cat: Catalogue): number =>
  (b.initiative ?? caracDeProfil(b, 'initiative', cat)) - (a.initiative ?? caracDeProfil(a, 'initiative', cat)) || caracDeProfil(b, 'agilite', cat) - caracDeProfil(a, 'agilite', cat);

