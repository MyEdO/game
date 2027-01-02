import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { voileDuLieu } from '../meteoDuLieu';
import { nomDe } from '../../engine/nom';
import { facesDesVictimes } from '../visionDuGroupe';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { AttaqueJetee, AttaqueDue, AttaqueEnCours } from '../pendings/attaque';
import type { SuiteDeCoup, TirSansVictime } from '../pendings/coup';
import { defenseSubOf, porteeDuCoup, retientSesCoups } from './oppositionDuCoup';
import type { Combatant, HitLocation, Weapon } from '../../engine/types';
import { t as tr } from '../../i18n';
import { deDuJeteur } from '../testSansFenetre';
import {
  resolveMelee,
  resolveRanged,
  resolveStrayRangedHit,
  coupAApplique,
  coupAuJet,
  rateSurLocalisationAbsente,
} from '../../engine/toucheResolue';
import { combatValue, defaultParryWeapon } from '../../engine/modeDeCombat';
import { attackModifiers, crowdMod, composeAttack, hydrateAttackTR, isHelplessTarget } from '../../engine/modificateursDAttaque';
import {
  assertAttackWeapon,
  toucheSansLaLigne,
  localisationRelanceeDe,
  finishMelee,
  attaqueDeMeleeDOffice,
  defenseDOffice,
  localisationsAbsentes,
  toucheAvecPrise,
  jetDAttaque,
  jeterLAttaque,
  tueDOffice,
  seDefend,
} from '../../engine/combat';
import type { AttackResult, RollBreakdown, LignesDeDefense, DerivationDeTouche } from '../../engine/modeDeCombat';
import type { DesDuCoup } from '../../engine/combat';
import { ligneDeRegle } from '../../engine/reglesChiffrees';
import { chargeAdvantage, reachTiles } from '../../engine/engagement';
import { regleDElanJoue } from '../../engine/elan';
import { hasFreeWeaponAttack, refusMouvementEntame, refusRampe } from '../refusDuTour';
import { adversairesEngages, bouclierQuiCouvreEnJeu } from './surnombre';
import { aMemeAltitude, distanceDeContact, distanceAuSol } from '../monde/footprint';
import { agressionDe, enfreint } from '../infraction';
import { ecartDeLocalisation, secondeArmeSansMomentum } from '../../engine/combatFeatures/dispatch';
import { LOCALISATIONS_DE_COUP } from '../../engine/localisations';
import { localisationsProches } from '../../engine/localisationDuCoup';
import { reverseRoll } from '../../engine/tests';
import { evaluateTest, relancer, cibleBrute, avecLaSourceDuPorteur, rejeuSansLaLigne, bumpSL, cibleDuJetDeCombat } from '../../engine/tests';
import type { De, Jeteur, TestResult, DeJete } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import { dataLabel } from '../../data/schemas/dataLabel';
import { isInanimate } from '../../engine/structures';
import { cargaisonExposeeDe } from '../../engine/navalTraits';
import { emplacementDuJet } from '../../engine/shipBuild';
import { auContactDeLaSerie, inBattleId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { peutPrendrePourCible, hasCondition, inattaquable } from '../../engine/conditions';
import { issuesDuTest } from '../../engine/porteeDUnTest';
import { relanceContre } from '../../engine/activeFlags';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { corpsQuiPorte, mouvementDeMarche, dmgProxyDuCoup, combatGeomOf, meleeWeaponInRange } from '../mount';
import { motifDeSeparation } from '../monde/shipPostes';
import { provenanceDuCoup } from '../planDeNavire';
import { quiDefend } from '../conduiteDeCoque';
import { seLargue } from '../../engine/weaponGroup';
import { enCourant, pathTo, tileKey, reachable } from '../monde/path';
import { moveEnv } from '../monde/combatGeometry';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { revealPurpose } from '../effets/journal';
import { aiDriven, defenseSurfaced } from '../netOwnership';
import { agitEnHeros } from '../sieges';
import { surfaceOf } from '../surfaceDesJets';
import { pushDie } from '../etapesSansTest';
import { rollLine } from '../ligneDeJet';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { localisationAuPalier } from '../../engine/manoeuvreDuCoup';
import type { AttackEnv } from './environnement';
import type { JeuAvecCatalogue } from './arme';
import {
  refusDuDetourne,
  banRangedActive,
  crowdEligible,
  engagesDuTirDansLaMelee,
  enSecondeMain,
  firedWeapon,
  surprendreParLInvisible,
  applyIncomingAdvantage,
  refusDeLArmeSansCible,
  paireDeLaDoubleFrappe,
  paireDesDeuxArmes,
} from './arme';
import { attackEnv, distanceDeLAttaque, visibiliteDeLAttaque, feinteDuCoupEnAttente } from './environnement';
import { defenseDeLaFenetre, modesDeDefenseDus } from './defense';
import { withAttackerAt } from './meteo';
import type { AttackPreview } from './apercu';
import { previewAttack } from './apercu';
import { atteintsDuCoup } from './critique';
import { toucheDuMemeJet } from './lancer';
import type { AttackPlan } from './deplacement';
import { budgetDeCharge, bestAdjacentReachable, casesDuMouvement, displayedReach } from './deplacement';
import { attaqueEnCours } from './attaqueEnCours';
import { resolveMeleePassive } from '../../engine/attaqueSansOpposition';
import { sansLesDR } from '../../engine/drDeLEchange';
import { contexteEnMelee, defenseAuTir } from './choixDeDefense';
import { regimeDesBlessures } from '../../engine/regimeDesBlessures';
import { campOf } from '../../engine/relations';
import { isUnarmed } from '../../engine/items/arme';
import type { Scene } from '../monde/scene';
import { verticalTiles } from '../monde/relief';
import { COND } from '../../engine/etatsNommes';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { exposesALEquipage } from '../monde/coqueDeCampagne';

/** Ce que dit au joueur la cause `blocked` d'`attackEnv` qui empêche le coup de `arme` sur `cible`. */
function refusDuTir(blocked: NonNullable<AttackEnv['blocked']>, arme: Weapon, cible: Combatant): RaisonDuRefus {
  if (blocked === 'cibleInattaquable') return { motif: blocked, qui: nomDe(cible) };
  if (blocked === 'ligneDeVue') return { motif: 'ligneDeVueMasquee' };
  if (blocked === 'bordFerme' || blocked === 'enPlongee' || blocked === 'cibleHorsDeLEau') return { motif: blocked };
  return { motif: blocked === 'temps' ? 'tirEmpecheParLeTemps' : blocked, arme: dataLabel(arme.label) };
}

/** `cible` est-elle plus loin d'`active` en hauteur qu'au sol : le refus qui dit l'écart ; `null` sinon. LDB 15 l.12 */
function refusDeHauteur(scene: Scene, active: Combatant, cible: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const a = garanti(active.pos, active.id, 'case de l’attaquant'), b = garanti(cible.pos, cible.id, 'case de la cible');
  const metres = Math.round((b.h ?? 0) - (a.h ?? 0));
  return verticalTiles(a.h ?? 0, b.h ?? 0, sceneMetresPerTile(scene)) > distanceAuSol(scene, { ...active, pos: a }, { ...cible, pos: b }, cat)
    ? { motif: metres > 0 ? 'tropHaut' : 'tropBas', qui: nomDe(cible), metres: Math.abs(metres) } : null;
}

/** Cause d'un `resolveAttack` nul : attaquant détourné de la cible, arme à distance bannie, puis la cause d'`attackEnv` ; en mêlée, la cible hors d'Allonge. */
export function refusDuJetNul(get: Get<JeuAvecCatalogue>, attacker: Combatant, target: Combatant, arme: Weapon, tirImmobile?: boolean): RaisonDuRefus {
  const detourne = refusDuDetourne(get, attacker, target);
  if (detourne) return detourne;
  const { blocked } = attackEnv(get, attacker, target, arme, { tirImmobile });
  if (blocked === 'cibleInattaquable' || blocked === 'allongeDuBord') return refusDuTir(blocked, arme, target);
  if (arme.type !== 'distance') return { motif: 'meleeOutOfRange' };
  if (banRangedActive(get().battle)) return { motif: 'armesADistanceBannies', arme: dataLabel(arme.label) };
  return refusDuTir(blocked ?? 'ligneDeVue', arme, target);
}

/** Le coup dont la suite est `suite` est-il gratuit ou supplémentaire : une gratuite qui rend l'Action, un maillon du
 *  balayage, la 2ᵉ frappe du Maniement de deux armes. CRB 115 l.220 */
export const coupGratuit = (suite: SuiteDeCoup | undefined): boolean =>
  !!suite && (!!suite.restitution || !!suite.secondeFrappe || suite.enchainement?.mode === 'chaine');

/** L'attaque en attente `pa` est-elle le coup PRINCIPAL de `attacker` : ni balayage, ni 2ᵉ frappe, ni manœuvre
 *  gratuite. LDB 10 l.769 ; LDB 14 l.9 ; LDB 85 l.41-43 */
export const coupPrincipal = (s: JeuAvecCatalogue, attacker: Combatant, pa: AttaqueDue): boolean =>
  (agitEnHeros(s, attacker) || aiDriven(s, attacker)) && !pa.cleave && !pa.dualSecond && !pa.freeManeuverId && !pa.suite;

/** Le coup principal `pa` se joue-t-il sur une attaque gratuite d'Arme de `attacker` (`gratuitesDArmeRestantes`) ? LDB 21 l.33 ; EDOC 084 l.59 */
export const coupDeLaGratuiteDArme = (s: JeuAvecCatalogue, attacker: Combatant, pa: AttaqueDue): boolean =>
  coupPrincipal(s, attacker, pa) && hasFreeWeaponAttack(attacker, catalogueDu(s));

/** L'attaque en attente `pa` est-elle gratuite ou supplémentaire ? CRB 115 l.220 */
export const attaqueGratuite = (s: JeuAvecCatalogue, attacker: Combatant, pa: AttaqueDue): boolean =>
  pa.suite ? coupGratuit(pa.suite) : !!pa.freeManeuverId || !!pa.dualSecond || !!pa.cleave || coupDeLaGratuiteDArme(s, attacker, pa);

/** Les dés tombés d'un coup sur `target`, qui jette le sien quand il s'`oppose` : personne ne le tient (`defenseSurfaced`). */
const desDuCoup = (get: Get, attaque: De, target: Combatant, oppose: boolean): DesDuCoup =>
  ({ attaque, ...(oppose ? { defense: deDuJeteur(get, target.id), relanceDeDefense: deDuJeteur(get, target.id) } : {}) });

/** Le tir que joue `tirer` aux dés `des`, l'attaque relancée d'office au dé que rend `jeter` contre la même défense s'il manque une cible
 *  qui l'offre (`relanceContre`), sauf `offerte` : la fenêtre qui tient l'attaque l'offre elle-même (`relanceOfferte`). HEPG 42 l.65 */
function tirAvecSaRelance(target: Combatant, offerte: boolean, des: DesDuCoup, jeter: Jeteur, tirer: (des: DesDuCoup) => AttackResult): AttackResult {
  const premier = tirer(des);
  if (premier.hit || offerte || !relanceContre(target, 'distance')) return premier;
  const defense = premier.defenderDetail?.roll;
  return relancer(() => tirer({ attaque: jeter, ...(defense === undefined ? {} : { defense }) }));
}

/** Le coup de `attacker` sur `target`, son d100 rendu par `jeter` quand rien ne refuse le jet. */
export function resolveAttack(
  get: Get,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon, // #1026
  jeter: Jeteur,
  location?: HitLocation,
  fromCharge?: boolean,
  dansLeTas?: boolean,
  tirImmobile?: boolean,
  retenu?: boolean, // LDB 18 l.30 ; AA 45 l.37
  tirIndirect?: boolean,
  feinte?: RefDesignee, // CRB 021 l.262
  sansOpposition?: boolean, // CRB 086 l.246
  gratuite?: boolean, // CRB 115 l.220
  emplacement?: DerivationDeTouche['emplacement'], // EDOC 047 l.5
): { res: AttackResult; weapon: Weapon; defenseEnv: LignesDeDefense } | null {
  // Hors bataille (série d'attaques subies, `serieSubie`), aucune file de combat.
  const s = get();
  const { battle, catalogue: cat } = s;
  const dansSaFenetre = attaqueEnCours(s)?.attackerId === attacker.id && surfaceOf(get, attacker.id);
  const withhold = retientSesCoups(s, retenu, attacker, target);
  const mpt = sceneMetresPerTile(s.scene);
  if (refusDuDetourne(get, attacker, target)) return null; // LDB 09 l.219 ; RM 48 l.257
  // Restriction d'armes à distance de la rencontre (#471, `EncounterDef.banRanged`, NADJ 21 l.131) —
  // convergence UNIQUE joueur ET IA (tout tir passe par `resolveAttack`) : refus AVANT le jet, même
  // chemin de refus silencieux que la LdV bloquée ci-dessous (`blocked`). Défaut effectif : `banRangedActive`.
  if (banRangedActive(battle) && weapon.type === 'distance') return null;
  // La série d'attaques subies déclare le contact de mêlée, sans case (MDG 79 l.65).
  if (weapon.type === 'melee' && !auContactDeLaSerie(s, attacker, target)) {
    const grille = garanti(battle, attacker.id, 'combat de la mêlée');
    if (distanceDeLAttaque({ ...s, battle: grille }, attacker, target, weapon, cat) > reachTiles(weapon, echelleDe(s.scene))) return null;
  }
  // LDB 16 l.125
  const { env, blocked, flankRear } = attackEnv(get, attacker, target, weapon, { dansLeTas, tirImmobile });
  if (blocked) return null; // pas de Ligne de Vue (mur/décor/fumée) → pas de tir (LDB 13 l.114)
  if (weapon.type === 'distance') {
    const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
    const dist = distanceDeLAttaque(s, attacker, target, weapon, cat);
    // Les lignes de contexte de la défense que le jet lit, rendues pour que l'attente les fige.
    const { meilleure, lignes: lignesDeDefense } = defenseAuTir(s, attacker, target, weapon, dist);
    const auTir = seLargue(weapon, cat) ? undefined : meilleure;
    const modsDR = visibiliteDeLAttaque(get, attacker, weapon, dist * mpt, tirIndirect);
    const defense = dansLeTas ? undefined : defenseAutoDuTir(get, target, auTir, lignesDeDefense); // LDB 14 l.104
    const res = tirAvecSaRelance(target, dansSaFenetre, desDuCoup(get, jeter, target, !!defense), jeter, (des) =>
      resolveRanged(resolveTrapping, attacker, target, weapon, des, dist, location, env, defense, mpt, withhold, modsDR, provenanceDuCoup(s, attacker, target), cat, emplacement));
    return { res, weapon, defenseEnv: lignesDeDefense };
  }
  // LDB 14 l.181-182
  const dmgProxy = dmgProxyDuCoup(battle?.combatants, attacker, { fromCharge, gratuite }, cat);
  // Défenseur SURFACÉ (`defenseSurfaced`) : sa défense se joue dans SA fenêtre, jamais ici — on résout le
  // seul jet d'ATTAQUANT (`defense:'aucune'`) et l'interposition (`openSurfacedDefense`, chemin piloté) ou la
  // fenêtre réactive (`maybeOpenDefense`, chemin IA) opposera le jet de défense au jet figé.
  const defenseur = sansOpposition ? undefined : quiDefend(s, attacker, target);
  const contre = contexteEnMelee(s, defenseur ?? target, attacker, weapon);
  const { defenseEnv: lignesDeDefense } = contre;
  const reponse = defenseur && defenseDeLaFenetre(s, defenseur, target, contre, feinte);
  const sub = defenseur && reponse && defenseSubOf(s, defenseur, reponse);
  const defense = reponse && defenseur && seDefend(defenseur, cat) && !defenseSurfaced(s, defenseur) ? reponse.mode : 'aucune';
  return { res: resolveMelee(attacker, target, weapon, { ...desDuCoup(get, jeter, defenseur ?? target, defense !== 'aucune'), ...(dansSaFenetre ? {} : { relanceDAttaque: jeter }) }, { defense, ...(sub ? { sub } : {}), location, emplacement, cote: provenanceDuCoup(s, attacker, target).cote, env, defenseEnv: lignesDeDefense, dmgProxy, withhold, flankRear, bouclierDuBinome: bouclierQuiCouvreEnJeu(get(), target, attacker, weapon, cat) }, cat), weapon, defenseEnv: lignesDeDefense };
}

/** Un tir qui frappe au hasard un autre que sa cible : ses victimes éligibles, et la touche que chacune subirait ; `coque`, celle qui y tient
 *  pour sa Cargaison. */
interface TirAuHasard { eligibles: readonly Combatant[]; touche: (victime: Combatant) => AttackResult; coque?: Combatant }

/** Ce que le tir au hasard lit de son attente. */
type GesteDuTir = Pick<AttaqueDue, 'dansLeTas' | 'withhold' | 'siege' | 'center' | 'defended' | 'localisationChoisie' | 'lieuDuCritique'>;

/**
 * Ce que le tir de `attacker` sur `target`, au jet FINAL `res`, frappe au hasard, `null` quand il n'engage que sa cible ou
 * que la défense de celle-ci est due (`modesDeDefenseDus`) : `res` n'en porte aucune et elle n'y a pas renoncé (`defended`).
 * « Tirer dans le tas » qui touche, l'un du groupe ; l'échange perdu par la seule ligne du tir dans la mêlée
 * (`toucheSansLaLigne`), l'un des engagés de la cible autre que le tireur. La touche est acquise et ses Dégâts recalculés sur
 * la victime ; une source d'Avantage n'a jamais fait manquer un tir. Le pilonnage d'une case y détone : aucun dé ne choisit.
 * LDB 14 l.104, l.114 ; LDB 17 l.24 ; CRB 036 l.203 ; AA 78 l.33 ; AA 85 l.13 ; DPG 27 l.115
 */
export function tirAuHasard(
  s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult,
  { dansLeTas, withhold, siege, center, defended, localisationChoisie: lieu, lieuDuCritique }: GesteDuTir,
): TirAuHasard | null {
  const cat = catalogueDu(s);
  const ligne = res.attackerDetail;
  if (weapon.type !== 'distance' || !s.battle || !ligne || seLargue(weapon, cat) || (res.hit || rateSurLocalisationAbsente(res)) !== !!dansLeTas) return null; // EERC 030 l.39
  if (!dansLeTas && !siege && !defended && !res.defenderDetail && modesDeDefenseDus(s, attacker, target, weapon).length) return null;
  const battle = withAttackerAt(s.battle, attacker);
  const detail = sansLesDR(ligne, cat);
  const rendre = (possibles: readonly Combatant[], atk: TestResult, incident: NonNullable<AttackResult['incidents']>[number]): TirAuHasard | null => (possibles.length ? {
    eligibles: center ? possibles.slice(0, 1) : possibles,
    touche: (victime) => ({
      ...resolveStrayRangedHit(attacker, victime, weapon, atk, { fige: lieuDuCritique ?? res.critLocation, ...provenanceDuCoup(s, attacker, victime), catalogue: cat }, detail, retientSesCoups(s, withhold, attacker, victime), lieu),
      incidents: [incident],
      echangeVise: { ...res, cibleId: target.id },
    }),
  } : null);
  if (dansLeTas) {
    const foule = crowdEligible(s.scene, battle, attacker, target, cat);
    const { atk, reussiteDueAuBonus } = jetDansLeTas(detail, foule.length, cat);
    return rendre(foule, atk, { genre: 'tirDansLeTas', reussiteDueAuBonus });
  }
  const l = ligneDeRegle('tir-dans-un-combat-au-corps-a-corps', 'tir-dans-la-melee', { canal: 'distance' }, cat);
  const penalite = l && 'sens' in l ? (l.sens === 'desavantage' ? { ...l, sens: l.sens } : null) : l;
  if (!penalite) return null;
  const engages = engagesDuTirDansLaMelee(battle, attacker, target, cat).filter((c) => c.id !== attacker.id);
  const atk = engages.length ? toucheSansLaLigne(attacker, target, weapon, res, penalite, bouclierQuiCouvreEnJeu(s, target, attacker, weapon, cat), cat) : null;
  return atk && rendre(engages, atk, { genre: 'tirDevieDansLaMelee' });
}

/** Ceux que frappe à l'Équipage de la coque `coque` (`exposesALEquipage`) un coup à distance au d100 `jet`, inversé sur la table de
 *  Localisation du navire ; aucun quand il se lit ailleurs. MDG 68 l.7-20 ; MSRC 29 l.7-27 */
export function frappesALEquipage(s: JeuAvecCatalogue, coque: Combatant, jet: number): Combatant[] {
  const cat = catalogueDu(s);
  if (!s.battle || !entreeDe('localisationsDeCoque', emplacementDuJet(coque, jet, undefined, cat), cat)?.frappeEquipage) return [];
  return exposesALEquipage(s, coque, s.battle.combatants.filter((c) => coque.crewIds?.includes(c.id)), cat);
}

/**
 * Ce que le tir de `attacker` sur la coque `coque`, au jet FINAL `res`, frappe à l'Équipage : les marins exposés, et la touche du
 * même jet sur chacun, la coque elle-même à sa Cargaison ; `null` quand la coque l'encaisse, sa Localisation visée ou lue ailleurs, ou aucun marin n'étant exposé.
 * Une attaque de corps à corps contre le navire porte sur une autre partie. MDG 68 l.7-20, l.47 ; MSRC 29 l.7-27
 */
export function tirSurLEquipage(s: JeuAvecCatalogue, attacker: Combatant, coque: Combatant, weapon: Weapon, res: AttackResult): TirAuHasard | null {
  if (weapon.type !== 'distance' || !res.hit || res.emplacement) return null;
  const eligibles = frappesALEquipage(s, coque, res.attackerRoll);
  const touche = (marin: Combatant): AttackResult => {
    if (marin.id === coque.id) return { ...res, emplacement: structuredClone(cargaisonExposeeDe(coque, catalogueDu(s))?.localisation) };
    const coup = toucheDuMemeJet(s, { mode: 'melee', weapon, res }, attacker, marin);
    return { ...garanti(coup.mode === 'melee' ? coup.res : undefined, marin.id, 'touche du tir sur le marin'), ...(res.munition ? { munition: res.munition } : {}) };
  };
  return eligibles.length ? { eligibles, touche, coque } : null;
}

/** Le jet `detail` d'un tir réussi dans une foule de `nombre`, tel qu'il touche : à 0 DR, les seuls DR ajoutés au jet posé en
 *  sus à toute politique de DR, quand il ne réussit que par le bonus. LDB 14 l.104 ; LDB 17 l.24 */
function jetDansLeTas(detail: RollBreakdown, nombre: number, cat: Catalogue): { atk: TestResult; reussiteDueAuBonus: boolean } {
  const policy = getTestPolicy(cat);
  const cm = crowdMod(nombre, cat);
  const tir = hydrateAttackTR(detail, cat);
  if (!cm || 'sens' in cm || tir.forcee || rejeuSansLaLigne(detail, cm, policy).success) return { atk: tir, reussiteDueAuBonus: false };
  const seuil = { ...tir, clamped: undefined, ...rejeuSansLaLigne(tir, { ...cm, value: tir.target - (tir.clamped ?? 0) - tir.roll } as typeof cm, policy), base: tir.base };
  return { atk: bumpSL(seuil, tir.sl - evaluateTest(tir.roll, cibleBrute(tir), tir.base, policy, cat).sl - seuil.sl, policy), reussiteDueAuBonus: true };
}

/** Qui encaisse le coup en attente `pa` au jet final `jet`, et la touche qu'il subit : la cible, ou celui que le tir frappe
 *  au hasard (`tirAuHasard`) ou à l'Équipage (`tirSurLEquipage`), seul éligible ou désigné par `victimeId` ; sinon les `eligibles`
 *  entre lesquels un dé tranchera. LDB 14 l.104, l.114 ; CRB 036 l.203 ; MDG 68 l.20 */
export function victimeEnVue(
  s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon, pa: GesteDuTir, jet: AttackResult, victimeId?: string,
): { victime: Combatant; lance: AttackResult; eligibles?: undefined } | TirAuHasard {
  const hasard = tirAuHasard(s, attacker, target, weapon, jet, pa) ?? (pa.center ? null : tirSurLEquipage(s, attacker, target, weapon, jet));
  if (!hasard) return { victime: target, lance: jet };
  const { eligibles, touche } = hasard;
  const victime = eligibles.length === 1 ? eligibles[0] : eligibles.find((c) => c.id === victimeId);
  return victime ? { victime, lance: touche(victime) } : hasard;
}

/** Les touches possibles du coup en attente (`victimeEnVue`), chacune sur celui qu'elle frappe. */
function touchesEnVue(s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon, pa: GesteDuTir, jet: AttackResult): { victime: Combatant; lance: AttackResult }[] {
  const vue = victimeEnVue(s, attacker, target, weapon, pa, jet);
  return vue.eligibles ? vue.eligibles.map((victime) => ({ victime, lance: vue.touche(victime) })) : [vue];
}

/** `victimeEnVue` au moment de porter le coup : `null` quand le dé de la victime s'est ouvert à la porte, l'applier
 *  `victimeDuTir` reprenant le coup. LDB 14 l.104, l.114 ; CRB 036 l.203 */
export function victimeDuCoup(
  get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, pa: AttaqueJetee, victimeId?: string,
): { victime: Combatant; lance: AttackResult } | null {
  const vue = victimeEnVue(get(), attacker, target, weapon, pa, pa.result, victimeId);
  if (!vue.eligibles) return vue;
  pousserLaVictimeDuTir(get, set, vue.eligibles, { pa: structuredClone(pa) }, vue.coque);
  return null;
}

/** Pousse le dé qui désigne parmi `eligibles` celui que frappe le tir `tir` ; la `coque` y est sa Cargaison. LDB 14 l.104, l.114 ; CRB 036 l.203 ; MDG 68 l.20 */
export function pousserLaVictimeDuTir(get: Get, set: SetFn, eligibles: readonly Combatant[], tir: TirSansVictime, coque?: Combatant): void {
  pushDie(set, {
    id: 'victimeDuTir', kind: 'victimeDuTir', icon: 'navigation/des', worldOwner: true,
    label: tr('step.victimeDuTir', { victimes: facesDesVictimes(get(), eligibles, coque) }),
    spec: { n: 1, sides: eligibles.length },
    meta: { differeLaSuite: true, tirAuHasard: { ...tir, parmi: eligibles.map((c) => c.id) } },
  }, revealPurpose('sequence', false));
}

/** Les Localisations où l'attaquant du coup `pa` de `attacker` sur `cible` peut porter sa touche, sur celui qu'elle frappe ou frappera au
 *  hasard : toutes au palier de sa manœuvre, celles que son Talent met à portée d'un jet sans lieu visé ; aucune à choisir, vide.
 *  AA 85 l.13 ; LDB 10 l.492 */
export function localisationsAChoisir(s: JeuAvecCatalogue, pa: AttaqueDue, attacker: Combatant, cible: Combatant): ReadonlySet<HitLocation> {
  const { weapon, result } = pa;
  if (!weapon || !result) return new Set();
  const cat = catalogueDu(s);
  const touchees = touchesEnVue(s, attacker, cible, weapon, pa, result).filter(({ victime, lance }) => lance.hit && !isInanimate(victime));
  if (touchees.some(({ lance }) => localisationAuPalier(weapon, lance.attackerDetail?.sl ?? 0))) return new Set(LOCALISATIONS_DE_COUP);
  const ecart = pa.location ? 0 : ecartDeLocalisation(attacker, cat);
  const proches = new Set(touchees.flatMap(({ victime, lance }) => (ecart && lance.attackerDetail ? localisationsProches(reverseRoll(lance.attackerDetail.roll), ecart, victime, cat) : [])));
  return proches.size > 1 ? proches : new Set();
}

/** La Localisation que l'attaquant qui a forcé son jet donne au Critique du coup `pa`, sur celui qu'il frappe ou frappera au
 *  hasard : son `lieu` déjà choisi, `null` quand il reste à choisir ; `null` sans Critique à localiser. LDB 17 l.68 ;
 *  #1595 c.6226467544, c.6228496170 R1 */
export function critiqueALocaliser(s: JeuAvecCatalogue, pa: AttaqueEnCours, attacker: Combatant, cible: Combatant, weapon: Weapon): { lieu: HitLocation | null } | null {
  if (!pa.forcee || !pa.result) return null;
  const touche = touchesEnVue(s, attacker, cible, weapon, pa, pa.result)
    .find(({ victime, lance }) => coupAuJet(victime, coupAApplique(lance, pa.grapple, victime), weapon, attacker, catalogueDu(s)).compte.relance);
  return touche ? { lieu: localisationRelanceeDe(touche.lance) ?? null } : null;
}

/** Le coup `pa`, son Critique à localiser (`critiqueALocaliser`) mis à `lieu` : sur l'échange visé, ou au geste quand il frappe
 *  au hasard (`AttaqueDue.lieuDuCritique`) ; `null` sans Critique à localiser. LDB 17 l.68 */
export function localiserLeCritique(s: JeuAvecCatalogue, pa: AttaqueEnCours, attacker: Combatant, cible: Combatant, weapon: Weapon, lieu: HitLocation): AttaqueEnCours | null {
  if (!pa.result || !critiqueALocaliser(s, pa, attacker, cible, weapon)) return null;
  if (touchesEnVue(s, attacker, cible, weapon, pa, pa.result).every(({ victime }) => localisationsAbsentes(victime, catalogueDu(s)).has(lieu))) return null; // EERC 030 l.39 ; EDOC 084 l.51
  return tirAuHasard(s, attacker, cible, weapon, pa.result, pa) ? { ...pa, lieuDuCritique: lieu } : { ...pa, result: { ...pa.result, critLocation: lieu } };
}

/** L'attaque en attente laisse-t-elle à son attaquant la Localisation de sa touche (`localisationsAChoisir`) ? AA 85 l.13 ; LDB 10 l.492 */
export function localisationAChoisir(s: JeuAvecCatalogue): boolean {
  const { battle } = s;
  const pa = attaqueEnCours(s);
  const cible = pa && inBattleId(battle, pa.targetId);
  const attaquant = pa && inBattleId(battle, pa.attackerId);
  return !!cible && !!attaquant && localisationsAChoisir(s, pa, attaquant, cible).size > 0;
}

/** Défense RAW contre le tir (Protectrice 2+ / Bout Portant / tireur Engagé) : un défenseur dont la
 *  défense n'est PAS surfacée oppose AUTOMATIQUEMENT sa meilleure défense (la Ligne de Vue est acquise).
 *  Un défenseur SURFACÉ (`defenseSurfaced` : héros manuel, ennemi conduit par le siège MJ) la joue dans SA
 *  fenêtre réactive → `undefined`, comme une cible sans défense. Le camp ne décide de rien : un héros `aiControlled` n'est pas surfacé.
 *  Les lignes de contexte de la défense (`defenseEnv`) pèsent aussi sur la défense contre un tir. LDB 14 l.40-44 ;
 *  LDB 14 l.79, l.182 ; CRB 024 l.31 */
function defenseAutoDuTir(get: Get, target: Combatant, best: ReturnType<typeof defenseAuTir>['meilleure'], lignesDeDefense: LignesDeDefense): Parameters<typeof resolveRanged>[8] {
  if (defenseSurfaced(get(), target) || isHelplessTarget(target, get().catalogue)) return undefined;
  return best && { ...best, defenseEnv: lignesDeDefense };
}

/** Une attaque au jet d'attaquant IMPOSÉ `jet` : la 2ᵉ du Maniement de deux armes (`PendingDualStrike.jet`), un tir relancé ; un
 *  défenseur SURFACÉ (#998) oppose sa défense dans SA fenêtre (`openSurfacedDefense` au chemin piloté,
 *  `maybeOpenDefense` à celui de la machine).
 *  LDB 10 l.763-769 ; LDB 14 l.78 ; LDB 14 l.114 ; LDB 16 l.113 ; LDB 16 l.125 */
export function resolveDualSecond(
  get: Get,
  set: SetFn,
  attacker: Combatant,
  target: Combatant,
  offWeapon: Weapon,
  jet: number | DeJete,
  opts?: { location?: HitLocation },
): { res: AttackResult; weapon: Weapon; defenseEnv: LignesDeDefense } {
  const s = get();
  const cat = s.catalogue;
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  // L'arme que lira l'application (`attackWeaponOf`) : munition et règles contextuelles de Groupe (LDB 62) comprises.
  const arme = enSecondeMain(firedWeapon(resolveTrapping, s.scene, attacker, target, offWeapon.uid, s.battle?.combatants, undefined, undefined, cat, false, voileDuLieu(s, attacker)));
  surprendreParLInvisible(get, attacker, target);
  applyIncomingAdvantage(get, set, attacker, target, arme); // LDB 14 l.202 ; LDB 16 l.125
  const { env } = attackEnv(get, attacker, target, arme, {});
  const tenu = surfaceOf(get, attacker.id);
  const rejeter = deDuJeteur(get, attacker.id);
  if (arme.type === 'distance') {
    const mpt = sceneMetresPerTile(s.scene);
    const dist = distanceDeLAttaque(s, attacker, target, arme, cat);
    // Les lignes de contexte de la défense que le jet lit, rendues pour que l'attente les fige.
    const { meilleure: auTir, lignes: lignesDeDefense } = defenseAuTir(s, attacker, target, arme, dist);
    const defense = defenseAutoDuTir(get, target, auTir, lignesDeDefense);
    const res = tirAvecSaRelance(target, tenu, desDuCoup(get, jet, target, !!defense), rejeter, (des) =>
      resolveRanged(resolveTrapping, attacker, target, arme, des, dist, opts?.location, env, defense, mpt, false, visibiliteDeLAttaque(get, attacker, arme, dist * mpt), provenanceDuCoup(s, attacker, target), cat));
    return { res, weapon: arme, defenseEnv: lignesDeDefense };
  }
  const defenseur = quiDefend(s, attacker, target);
  const contre = contexteEnMelee(s, defenseur ?? target, attacker, arme);
  const { defenseEnv: lignesDeDefense } = contre;
  const avantLeJet = { kind: 'melee' as const, location: opts?.location, env, oppose: !!defenseur };
  const m = attackModifiers(attacker, target, arme, avantLeJet, cat);
  const valeur = combatValue(attacker, 'melee', arme, cat); // `TestResult.base` : départage du Test opposé (LDB 12 l.160), même grandeur que `rollMeleeAttacker`
  // Cible par le MONTEUR CANONIQUE (#1153) : plafond des Difficultés (LDB 14 l.89-94) puis MÊME
  // écrêtage que `rollTest` — la 2ᵉ frappe vise la cible que le moteur jetterait pour la 1ʳᵉ.
  const toHit = rollLine({
    actor: attacker, difficulty: 'intermediaire', combat: { kind: 'melee', weapon: arme },
    surLaCible: m.mods, plafond: 'difficultes',
  }, cat).target;
  const atk = attaqueDeMeleeDOffice(attacker, arme, cat, jet, tenu ? undefined : rejeter, (de) =>
    jeterLAttaque(jetDAttaque(attacker, arme, 'melee', cat), de, cibleDuJetDeCombat(toHit), valeur, target, 'melee', m.sources, cat, opts?.location));
  // MÊME composition que la cible montée ci-dessus (`mods`, plafond compris) : les deux branches la
  // reçoivent FIGÉE — la 2ᵉ frappe annonce la Difficulté qui a fait sa cible.
  const compo = composeAttack(attackModifiers(attacker, target, arme, { ...avantLeJet, solde: atk.soldeDAvantage }, cat), cat);
  const reponse = !defenseur || !seDefend(defenseur, cat) || defenseSurfaced(s, defenseur) ? undefined : defenseDeLaFenetre(s, defenseur, target, contre, undefined);
  const sub = defenseur && reponse && defenseSubOf(s, defenseur, reponse);
  const provenance = { ...provenanceDuCoup(s, attacker, target), catalogue: cat };
  const res = !defenseur || !reponse
    ? resolveMeleePassive(attacker, target, arme, atk, provenance, opts?.location, env, { gratuite: true }, false, compo)
    : finishMelee(attacker, target, arme, atk, defenseDOffice(defenseur, reponse.mode, deDuJeteur(get, defenseur.id), deDuJeteur(get, defenseur.id), lignesDeDefense, defaultParryWeapon(defenseur, cat), arme, sub, cat), reponse.mode, provenance, opts?.location, env, lignesDeDefense, { gratuite: true }, defaultParryWeapon(defenseur, cat), false, sub, compo, bouclierQuiCouvreEnJeu(get(), target, attacker, arme, cat), cat);
  if (toucheAvecPrise(res) && tueDOffice(target, 'melee', cat)) res.autoKill = true;
  return { res, weapon: arme, defenseEnv: lignesDeDefense };
}

/** L'aperçu de la 2ᵉ frappe de `attacker` sur `target` à l'arme `off`, celle que lit `resolveDualSecond`. LDB 14 l.179 */
export const apercuDeLaSeconde = (get: Get<JeuAvecCatalogue>, attacker: Combatant, target: Combatant, off: Weapon): AttackPreview => {
  const s = get();
  const cat = catalogueDu(s);
  return previewAttack(get, attacker, target, undefined, { weapon: enSecondeMain(firedWeapon(objetDuNarratif(s.campaignNarratif, cat), s.scene, attacker, target, off.uid, s.battle?.combatants, undefined, undefined, cat, false, voileDuLieu(s, attacker))) });
};

/** Cibles de la 2ᵉ frappe du Maniement de deux armes : aucune si l'arme secondaire ne peut plus frapper
 *  (`refusDeLArmeSansCible`, munition dépensée par la 1ʳᵉ frappe), sinon les adversaires actifs qu'elle atteint
 *  (`previewAttack` : Allonge, ou portée et Ligne de Vue du tir), hors celles que le dieu d'un attaquant conduit par la
 *  machine protège (`enfreint`). Sans position connue → non filtré sur la distance. LDB 10 l.769 ; LDB 13 l.114 ;
 *  LDB 40 l.25-31 */
export function dualStrikeTargets(get: Get<Jeu & JeuAvecCatalogue>, attacker: Combatant, offWeapon: Weapon): Combatant[] {
  if (refusDeLArmeSansCible(get, attacker, offWeapon)) return [];
  const cat = catalogueDu(get());
  return (get().battle?.combatants ?? []).filter((c) => {
    if (!peutPrendrePourCible(attacker, c, cat) || refusDuDetourne(get, attacker, c)) return false;
    if (aiDriven(get(), attacker) && enfreint(attacker, atteintsDuCoup(get, attacker, c, offWeapon).map(agressionDe), get().gameTime, cat)) return false;
    if (!attacker.pos || !c.pos) return true;
    const p = apercuDeLaSeconde(get, attacker, c, offWeapon);
    return p.inRange && !p.blocked;
  });
}

/** L'arme à laquelle `c` tue sans jet `cible`, un adversaire Inconscient et vivant (un allié : lecture maison) : une arme prête
 *  (`refusDeLArmeSansCible`), hors des Mains nues, qui l'atteint (`previewAttack`), de corps à corps sous le régime `ldb`, celle
 *  d'un coup qui la tue d'office (`tueDOffice`) sous `crb`. LDB 18 l.36 ; AA 46 l.9 ; CRB 036 l.185 */
export function armeDuCoupDeGrace(get: Get<Jeu & JeuAvecCatalogue>, c: Combatant, cible: Combatant): Weapon | undefined {
  const s = get();
  const cat = catalogueDu(s);
  if (campOf(cible) === campOf(c) || !hasCondition(cible, COND.inconscient, cat) || cible.dead || cible.outOfRencontre || cible.mortEnSuspens
    || inattaquable(cible, c, cat) || refusDuDetourne(get, c, cible)) return undefined;
  const { regime } = regimeDesBlessures(cat);
  return c.weapons.find((w) => {
    if (isUnarmed(w) || (regime === 'ldb' && w.type !== 'melee') || refusDeLArmeSansCible(get, c, w)) return false;
    const p = previewAttack(get, c, cible, undefined, { weapon: w });
    if (!p.inRange || p.blocked) return false;
    return regime !== 'crb' || tueDOffice(cible, porteeDuCoup(s, c, cible, { distanceTiles: distanceDeLAttaque(s, c, cible, w, cat) }, w, cat), cat);
  });
}

/** Les cibles que la 2ᵉ frappe en attente (`pendingDualStrike`) peut viser (`dualStrikeTargets`) : celles que
 *  `frapperDeLaSecondeArme` accepte. */
export function ciblesDeLaDoubleFrappe(s: Jeu): Combatant[] {
  const ds = s.pendingDualStrike;
  const attaquant = ds && s.battle ? inBattleId(s.battle, ds.attackerId) : undefined;
  const secondaire = attaquant?.weapons.find((w) => w.uid === ds?.offWeaponUid);
  return attaquant && secondaire ? dualStrikeTargets(() => s, attaquant, secondaire) : [];
}

/** Ce qui empêche le jet de l'aperçu `p` sur `cible` : la cause d'`attackEnv` (cible hors d'atteinte, Ligne de Vue, temps), puis la portée ; `null` s'il se
 *  jette. Lu par `attackPlan` et la fenêtre d'attaque (`fenetreDAttaque.bloque`). */
export function refusDeLApercu(p: Pick<AttackPreview, 'blocked' | 'inRange' | 'weapon'>, cible: Combatant): RaisonDuRefus | null {
  if (p.blocked) return refusDuTir(p.blocked, p.weapon, cible);
  return p.inRange ? null : { motif: 'cibleHorsDePortee' };
}

/** L'arme de l'autre main que l'attaque de la seconde arme frapperait après le coup de `attacker` à l'arme `armeUid` contre
 *  `cible`, au cœur qui la joue : l'autre arme de la paire (`paireDesDeuxArmes`), ou pour un porteur
 *  `secondeArmeSansMomentum` celle de `paireDeLaDoubleFrappe`, quand elle atteint encore la cible.
 *  CRB 036 l.209, l.214 ; DPG 34 l.47 */
export function armeDeLAutreMain(get: Get, attacker: Combatant, cible: Combatant, armeUid: string | undefined): Weapon | undefined {
  const cat = get().catalogue;
  if (!regleDElanJoue('secondeArmeParMomentum', cat) || !armeUid || isOutOfAction(attacker, cat)) return undefined;
  const paire = secondeArmeSansMomentum(attacker, cat) ? paireDeLaDoubleFrappe(get, attacker) : paireDesDeuxArmes(get, attacker);
  const autre = paire?.principale.uid === armeUid ? paire.secondaire : paire?.secondaire.uid === armeUid ? paire.principale : undefined;
  return autre && dualStrikeTargets(get, attacker, autre).some((t) => t.id === cible.id) ? autre : undefined;
}

/** Ce qu'un clic sur CET ennemi ferait : attaque directe (Allonge / tir), Charge implicite
 *  (non Engagé + Mouvement intact + mêlée, portée de Course — LDB 15 l.35-37), ou
 *  rejoindre-et-attaquer dans la Marche restante, Engagé avec elle seule compris (pas une Charge → pas de bonus). Pure-store. */
export function attackPlan(get: Get<JeuAvecCatalogue>, active: Combatant, target: Combatant, opts?: { reach?: number; forceMelee?: boolean; weaponUid?: string }): AttackPlan {
  const battle = get().battle!, cat = catalogueDu(get());
  const scene = get().scene!;
  const separation = motifDeSeparation(battle.combatants, active, target, cat, opts?.forceMelee ? undefined : opts?.weaponUid ?? active.mannedPoste?.item.uid);
  if (separation) return { kind: 'bloque', reason: { motif: separation } };
  // Géométrie de COMBAT (LDB 14) : un cavalier mesure reach/adjacence depuis l'empreinte de sa MONTURE
  // (le couple partage position+empreinte, souvent 2×2) ; idem si la CIBLE est montée. Un chef de pièce
  // de MÊLÉE servie (bélier, #210) mesure depuis l'empreinte de la COQUE — `combatGeomOf` (SOURCE UNIQUE).
  const geom = combatGeomOf(battle, active);
  const tgtGeom = combatGeomOf(battle, target);
  // `opts` (attaque CHOISIE : arme tenue vs attaque naturelle gratuite) : `reach` impose l'Allonge (gratuites
  // de mêlée = 1, géométrie PERSONNELLE — soi, ou le corps qui le porte — jamais la coque d'une pièce que cette attaque
  // naturelle ne concerne pas) ; sans `reach`, chaque arme de mêlée TENUE est évaluée avec SA PROPRE
  // géométrie (`meleeWeaponInRange`, #BUG-A) — une arme personnelle n'hérite jamais de l'allonge de la
  // coque servie, et réciproquement la pièce (bélier) reste disponible même chef loin. `forceMelee` ignore
  // la branche distance même avec une arme à distance tenue.
  const inMeleeRange = opts?.reach != null
    ? distanceDeContact(get().scene, corpsQuiPorte(battle.combatants, active), tgtGeom, cat) <= opts.reach
    : !!meleeWeaponInRange(get().scene, battle, active, target);
  if (inMeleeRange) return { kind: 'attaque' };
  // L'arme du SET ACTIF décide : quand l'option ÉPINGLE une arme (`weaponUid` → pièce de poste servie, canon
  // OU bélier), on tranche par SON type ; sinon repli sur l'arme par défaut du set (`assertAttackWeapon` sur
  // TOUTES les armes tenues — poste inclus). Ne PAS passer par `personalWeaponsOf` ici : un chef qui ne porte
  // QUE la pièce servie (bélier, #210) n'a aucune arme personnelle et ferait échouer l'invariant mains-nues.
  // `assertAttackWeapon(active.weapons)` seul masquait le canon d'un poste RANGED (arme d'équipe, MDG 58) : le
  // tir joueur retombait sur une arme perso de mêlée et refusait « hors de portée » (#BUG-A). Gate PRÉ-clic
  // (parité sort) : sans Ligne de Vue (LDB 13 l.114) ou au-delà de la bande Extrême (Portée ×3), refuser AVANT
  // la modale — sinon « Lancer » fabrique un raté garanti qui consomme l'Action. Les gates de la résolution
  // restent (défense en profondeur). Le gate de RESSOURCE (Recharge/munition) est porté par `firedAttackBlock`
  // (concern orthogonal), rejoué par le clic ET le survol sur ce `{kind:'attack'}`.
  const armeDecisive = () => (opts?.weaponUid ? active.weapons.find((w) => w.uid === opts.weaponUid) : undefined)
    ?? assertAttackWeapon(active.weapons, false, cat);
  if (!opts?.forceMelee && armeDecisive().type === 'distance') {
    const refus = refusDeLApercu(previewAttack(get, active, target, undefined, { weaponUid: opts?.weaponUid }), target);
    return refus ? { kind: 'bloque', reason: refus } : { kind: 'attaque' };
  }
  // Mêlée hors d'Allonge :
  if (!aMemeAltitude(tgtGeom, geom, cat)) return { kind: 'bloque', reason: { motif: 'enVol', qui: nomDe(tgtGeom.altitude ? tgtGeom : geom) } }; // LDB 85 l.437
  // Une STRUCTURE (ADE II 29) est inanimée : pas de Charge ni d'approche-puis-frappe implicite (la
  // frapper est une ACTION délibérée, sans +1 Avantage ni `fromCharge` qui bloquerait « Renoncer »).
  // On refuse → le joueur s'approche par un clic-sol normal (undoable), puis frappe une fois au contact.
  if (isInanimate(target)) return { kind: 'bloque', reason: { motif: 'approcheToiPourFrapper' } };
  const engages = adversairesEngages({ active, battle }, cat);
  if (engages.some((a) => a.id !== target.id)) return { kind: 'bloque', reason: { motif: 'desengageAvantDeRejoindre' } };
  const enMarche = moveEnv(scene, battle, geom, cat);
  if (!engages.length && !refusMouvementEntame(battle) && !refusRampe(active, cat)) {
    // Charge (LDB 15 l.35-37) : manœuvre PLEINE, portée `budgetDeCharge`, arrivée adjacente la moins chère.
    const echelle = echelleDe(scene);
    const env = enCourant(enMarche);
    const budget = budgetDeCharge(battle, active, target, echelle, cat);
    const reach = reachable(scene, active.pos!, budget, env, cat);
    const dest = bestAdjacentReachable(reach, scene, geom, tgtGeom, cat);
    if (!dest) return { kind: 'bloque', reason: refusDeHauteur(scene, geom, tgtGeom, cat) ?? { motif: 'chargeHorsPortee' } };
    return { kind: 'charge', dest, path: pathTo(scene, active.pos!, dest, env, cat) ?? [], adv: chargeAdvantage(mouvementDeMarche(battle, active, get().catalogue), distanceAuSol(scene, { ...geom, pos: active.pos! }, { ...target, pos: target.pos! }, cat), budget, echelle) };
  }
  // Mouvement entamé, À Terre, ou Engagé avec la cible (LDB 15 l.43-49 ; CRB 035 l.41, l.45) : rejoindre dans la Marche restante.
  const reach = engages.length ? casesDuMouvement(scene, battle, active, cat) : displayedReach(get);
  const dest = bestAdjacentReachable(reach, scene, geom, tgtGeom, cat);
  if (!dest) return { kind: 'bloque', reason: refusDeHauteur(scene, geom, tgtGeom, cat) ?? { motif: 'meleeOutOfRange' } };
  return { kind: 'deplacementEtAttaque', dest, path: pathTo(scene, active.pos!, dest, enMarche, cat) ?? [], cost: reach.get(tileKey(dest.x, dest.y, dest.z))! };
}

/** Le jet d'attaque de l'attente `pa` et ce qu'il fige, au d100 que `jeter` rend ; `null` quand aucun jet n'est possible.
 *  L'arme du JET est celle de l'APPLICATION (`attackWeaponOf`, #1026), arme naturelle synthétisée d'une gratuite de
 *  créature comprise, et se fige comme l'OBJET tiré (#1153) : toute influence de la ligne résolue (Chance, Relancer, dé
 *  choisi, Résilience) re-dérive AVEC elle, sans repasser par le choix d'arme (`pickAttackWeaponList`), qui reprend la
 *  mêlée dès qu'elle est à portée. `weaponUid` n'est JAMAIS réécrit : il porte le choix du JOUEUR, et son absence
 *  discrimine l'attaque naturelle. Les issues données à la seule Empoignade (`issuesDuTest`) n'y valent que déclarée.
 *  LDB 14 l.157, l.181 ; LDB 18 l.30 ; AA 45 l.37 ; CRB 021 l.262 ; VDM 57 l.125 */
export function jeterLAttaqueEnAttente(get: Get, pa: AttaqueDue, attacker: Combatant, target: Combatant, weapon: Weapon, jeter: Jeteur): Pick<AttaqueJetee, 'result' | 'defenseEnv' | 'localisationChoisie' | 'lieuDuCritique'> & { weapon: Weapon } | null {
  const s = get();
  const resoudre = () => resolveAttack(get, attacker, target, weapon, jeter, pa.location ?? undefined, pa.fromCharge, pa.dansLeTas, pa.tirImmobile, pa.withhold, pa.siege, pa.feinte ? feinteDuCoupEnAttente(s) : undefined, pa.sansOpposition, attaqueGratuite(s, attacker, pa), pa.emplacement);
  const r = pa.grapple ? avecLaSourceDuPorteur(attacker.id, (jet) => (jet.attaque ? issuesDuTest(attacker, jet, s.catalogue, 'empoignade')[0] ?? null : null), resoudre) : resoudre();
  return r && { result: r.res, weapon: r.weapon, defenseEnv: r.defenseEnv, localisationChoisie: undefined, lieuDuCritique: undefined };
}
