import { traitsPortes } from '../../engine/talentsPossedes';
import { voileDuLieu } from '../meteoDuLieu';
import { nomDe } from '../../engine/nom';
import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { GardeDeSeverite } from '../pendings/critique';
import type { AttaqueDue, AttaqueEnCours } from '../pendings/attaque';
import type { Combatant, HitLocation, Weapon } from '../../engine/types';
import { ev, prolonger } from '../combatLog';
import { manieSansAugmentation, tirInterdit } from '../../engine/modeDeCombat';
import { viseLaCible, rangeBandId, paireTenue } from '../../engine/modificateursDAttaque';
import { canFireWhileEngaged, freeAttackWeapon } from '../../engine/combat';
import { armeALaBandeDuTir } from '../../engine/toucheResolue';
import { rangeeDeRegle } from '../../engine/reglesChiffrees';
import { engagesDe, isEngaged, detourneDe, areInContact, seraAverti } from '../../engine/engagement';
import { campGain, direAuJournal } from './advantagePool';
import { impossibleHorsDeSaTaille } from '../../engine/size';
import { refusDAttaquer } from '../refusDuTour';
import { effectifAuContactParmi } from './surnombre';
import { auContact } from '../monde/footprint';
import { qualitesGagnees, armureIgnoreeEnPlus, inversionsDeLArme, qualiteACapacite, resolveQualities } from '../../engine/qualities/dispatch';
import {
  reglesIgnorees,
  capaciteDeDeuxJets,
  effetDeDeuxJets,
  qualitesDesImprovisees,
  atoutsRelevesDe,
  defautsIgnoresDe,
  prixDuTourbillon,
  armesDuTirRapide,
} from '../../engine/combatFeatures/dispatch';
import { applyOps } from '../../engine/ops';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { IdsParEspace } from '../../data/schemas/_ids.generated';
import type { file as fichierDesActions } from '../../data/schemas/defs/combat/actions';
import { isInanimate, ramVsNonDoor } from '../../engine/structures';
import { inBattleId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { apercoit, demasquer, nEstQueTapi } from '../../engine/perception';
import { bandeDe, campOf, relationBetween } from '../../engine/relations';
import { assautDuCamp } from '../blocs';
import { loadRegister, weaponLoaded, objetSourceDeLArme } from '../../engine/weaponLoad';
import { auService } from '../../engine/items/postes';
import { weaponWithAmmo, loadedAmmo, munitionDuCoup, porteeDeTir, libelleMunitionRequise, munitionQuiManque } from '../../engine/items/munitions';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { itemCapability } from '../../engine/capabilities';
import { isOutOfAction, armeTientUnPion } from '../../engine/poseDesEtats';
import { incomingAdvantage } from '../../engine/porteeDUnTest';
import { armeDesTentacules, attaqueNaturelle } from '../../engine/creatureAttacks';
import { capacitesDeLArmureA } from '../../engine/pieceDArmure';
import { peutDepenserLaChance } from '../../engine/fortune';
import { passiveMods } from '../../engine/trauma';
import { effectiveWeapon, sansEquipe } from '../../engine/weaponDamage';
import type { WeaponContext } from '../../engine/weaponDamage';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import type { Scene } from '../monde/scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { pickAttackWeaponList } from '../mount';
import { distanceDeCombat, SANS_VOILE, type VoileDeVue } from '../monde/lineOfSight';
import { servingCrewPresent, posteDeLaBataille } from '../monde/shipPostes';
import { survole } from '../shipManeuver';
import { PIEDS_PAR_YARD } from '../../engine/airNavigation';
import { armeServie, serviceDeLaPiece } from '../../engine/warMachineCrew';
import { pushCrewOk } from '../siegePush';
import { maniementRetenu, seLargue } from '../../engine/weaponGroup';
import type { Pt } from '../monde/path';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { memoireDeLInvisible } from './turnHooks';
import { refusDeLaPiece } from '../effetsDeManoeuvre';
import { appliquerAtoutOptionnel } from '../../engine/atoutsOptionnels';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { armeDeLaManoeuvre, manoeuvresAccordees } from '../../engine/manoeuvreDuCoup';
import type { firedAttackBlock } from './environnement';
import { attaqueEnCours } from './attaqueEnCours';
import { COND } from '../../engine/etatsNommes';
import { armeTenueDe } from '../../engine/items/lots';
import { isUnarmed } from '../../engine/items/arme';

 // alias : `t` est un identifiant local très fréquent ici (cibles/jets)

/** La garde de la sévérité d'une Blessure critique que `c` inflige avec `arme` : au choix du porteur (`capaciteDeDeuxJets` `critique`) ou de l'invocateur de l'effet qui la double
 *  (`effetDeDeuxJets`), au choix entre le jet et ses chiffres inversés (`inversionsDeLArme`), imposée au plus bas
 *  (capacité `critiqueAuPlusBas` de l'arme, ou d'une pièce que `cible` porte à `lieu`), un seul jet sans aucune ou quand
 *  un choix et le plus bas s'annulent (valeur maison, #6968). Point de fusion unique. LDB 41 l.170 ; AA 86 l.57 ;
 *  CRB 086 l.304 ; CRB 024 l.54 ; ADE II 21 l.246, l.362 ; DPG 34 l.103 ; LSS 05 l.59 */
export function gardeDuCritique(
  c: Combatant | undefined | null, arme: Weapon | undefined, cible: Combatant, lieu: HitLocation, cat: Catalogue,
): GardeDeSeverite | undefined {
  if (!c) return undefined;
  const auChoix = choixDeLaSeverite(c, cat) ?? (inversionsDeLArme(arme, 'critique', { attaquant: c, cible }, cat).length ? { mode: 'inversible' as const } : undefined);
  const auPlusBas = qualiteACapacite(arme, 'critiqueAuPlusBas', cat) !== undefined
    || capacitesDeLArmureA(cible, lieu, cat).some((caps) => caps.critiqueAuPlusBas);
  if (auPlusBas) return auChoix ? undefined : { mode: 'auPlusBas' };
  return auChoix;
}

/** Qui choisit entre les deux jets de sévérité de `c` : lui-même par sa capacité, sinon l'invocateur de l'effet. LDB 41 l.170 ; AA 86 l.57 */
function choixDeLaSeverite(c: Combatant, cat: Catalogue): GardeDeSeverite | undefined {
  if (capaciteDeDeuxJets(c, 'critique', cat)) return { mode: 'auChoix' };
  const effet = effetDeDeuxJets(c, 'critique');
  const invocateur = effet?.source?.lancer?.parId;
  return effet && { mode: 'auChoix', ...(invocateur ? { choisit: invocateur } : {}) };
}

export type JeuAvecCatalogue = Jeu & Partial<CatalogueDeLaPartie>;
export type ActionId = IdsParEspace[typeof fichierDesActions];
export type SpellData = EntreeDuDataset<'spells'>;
export type ManeuverDef = EntreeDuDataset<'maneuvers'>;

/** Résout sous son id stable un sort du flux de combat. */
export const resolveSpell = (id: string, cat: Catalogue) => entreeDe('spells', id, cat);
 // relance d'Initiative par Round (LDB 13 l.43)
// Géométrie de combat (`combatGeometry`) et gestes de placement (`combatPlacement`) — usage interne.


// ---------------------------------------------------------------------------
// Helpers internes
// ---------------------------------------------------------------------------

export function activeCombatant(battle: BattleState): Combatant | undefined {
  return inBattleId(battle, battle.order[battle.turn]);
}

// effets de bord de tour (onTurnStart/onTurnEnd, dont la sortie de Frénésie en données) + gate d'action (Mandragore)
// usage interne (applyCast : exécuteur de Flow de sort EN COMBAT, after-aware → canal de journal unique ; Surprise : opposition figée + bande de guetteurs)
// Sauvegardes post-touche en registre `HitModifier` ordonné (noyau/combat/hitModifiers, module FEUILLE) : SITE UNIQUE
// des sauvegardes de touche (applyAttackResult, applyCast), et leur prévision (`faitsAuJet`).

/** L'Avantage que l'État du défenseur accorde à l'assaillant, lu en DONNÉES (`incomingAdvantage` →
 *  `passive` `incomingAdvantage`, kind `etat`), jamais par le nom de l'État. Le gain profite au jet en cours puis
 *  persiste : à appeler une seule fois par attaque, avant le 1er jet, pas sur une relance. LDB 14 l.202 ; LDB 16 l.125 */
export function applyIncomingAdvantage(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon): void {
  const adv = incomingAdvantage(target, weapon.type, get().catalogue);
  if (adv > 0) direAuJournal(get, set, attacker, campGain(get, attacker, adv, 'contenu'));
}

/** Le coup d'un invisible que `target` n'aperçoit pas : elle est Surprise, et sait qu'on l'attaque, sauf d'un corps caché (effet
 *  `memoireDeLInvisible`, qui ouvre son Test de repérage des Rounds suivants) ; celui d'un leurre le démasque à ses yeux (`demasquer`). À appeler avant le premier dé du coup. VDM 75 l.447 */
export function surprendreParLInvisible(get: Get, attacker: Combatant, target: Combatant): void {
  const { battle, catalogue: cat, forgerUnId } = get();
  if (!battle || isInanimate(target) || isOutOfAction(target, cat)) return;
  demasquer(target, attacker);
  // Un leurre laisse voir le corps : seul l'invisible échappe à `apercoit`.
  if (apercoit(target, attacker, cat)) return;
  const tapi = nEstQueTapi(attacker, cat);
  const source = { kind: 'regle', id: tapi ? 'se-cacher' : 'adversaire-invisible' } as const;
  battle.log = prolonger(get(), battle.log, applyOps(target, [{ op: 'condition', id: { id: COND.surpris }, value: 1 }], { idNeuf: forgerUnId, caster: attacker, auteurId: null, catalogue: cat, source }).map((e) => ev('etat', e, target.id)));
  if (tapi) return;
  const memoire = memoireDeLInvisible(attacker.id);
  if (target.activeEffects?.some((e) => e.effectId?.startsWith(memoire))) return;
  target.activeEffects = [...(target.activeEffects ?? []), {
    effectId: `${memoire}${battle.round}`, label: garanti(entreeDe('regles', source.id, cat), source.id, 'règle').label, source, bonus: 0, duration: { scale: 'permanent' }, finDeRencontre: true,
  }];
}

/**
 * Arme RÉELLEMENT employée par une attaque PILOTÉE (`AttaqueDue`) — SOURCE UNIQUE (#1026) consommée
 * par l'application (`coupAuJet.resoudreLeCoup`) ET par la modale d'attaque : deux résolutions séparées peuvent
 * rendre des armes de type/portée différents pour le MÊME `pa`, donc deux verdicts d'interposition
 * (`surfacedDefensePending`) opposés — l'écran annoncerait le résultat puis la fenêtre l'invaliderait.
 *
 * Arme d'une gratuite : `armeDeLaGratuite`. LDB 85 l.387 ; LDB 85 l.405
 */
export function attackWeaponOf(resolveTrapping: TrappingResolver, scene: Scene | null, battle: BattleState | null, attacker: Combatant, target: Combatant, pa: AttaqueEnCours, cat: Catalogue = catalogueDuProcessus(), voile: VoileDeVue = SANS_VOILE): Weapon {
  // L'attaque NATURELLE prime : son arme est SYNTHÉTISÉE (aucune arme tenue ne la porte), donc le
  // repli par uid ne peut pas la rendre. Le JET la reçoit d'ici (`jetDAttaque.fluxDAttaque`).
  const freeNatural = pa.freeManeuverId ? armeDeLaGratuite(attacker, pa.freeManeuverId, pa.weaponUid, cat) : null;
  // Sinon l'arme FIGÉE au jet (#1153) : `Combatant.weapons` ne porte que le loadout ACTIF, un uid seul
  // peut donc être introuvable et rendre la main à l'auto-choix. `firedWeapon` : pending pas encore
  // lancé (`openAttackCascade`, `frapperEnBalayage`) ou 2ᵉ frappe (`frapperDeLaSecondeArme`).
  const arme = freeNatural ?? pa.weapon ?? firedWeapon(resolveTrapping, scene, attacker, target, pa.weaponUid, battle?.combatants, pa.harpoonRopeCut, pa.atoutChoisi, cat, !!pa.center, voile);
  const auDe: Weapon = { ...arme, ...(pa.deImpose === undefined ? {} : { critiqueChoisi: true }), ...(pa.interrupt ? { horsDeLAction: 'tirRapide' } : {}) };
  const enMain: Weapon = pa.dualSecond ? enSecondeMain(auDe) : pa.dualMode ? { ...auDe, desDeuxArmes: true } : auDe;
  // DPG 21 l.203
  if (pa.tourbillon && !enMain.sansCritique) return { ...enMain, sansCritique: true };
  // AA 85 l.7-30
  return pa.manoeuvre ? armeDeLaManoeuvre(enMain, garanti(entreeDe('maneuvers', pa.manoeuvre, cat), pa.manoeuvre, 'manœuvre déclarée')) : enMain;
}

/** L'attaque en cours (`attaqueEnCours`) qu'un combattant porte à l'arme tenue sur son Action, `undefined` pour une gratuite,
 *  un balayage, une 2ᵉ frappe ou une interruption. */
function attaqueDeLAction(s: Jeu & Partial<CatalogueDeLaPartie>): { attaquant: Combatant; cible: Combatant; arme: Weapon; cat: Catalogue } | undefined {
  const { battle } = s;
  const pa = attaqueEnCours(s);
  const attaquant = pa && battle ? inBattleId(battle, pa.attackerId) : undefined;
  const cible = pa && battle ? inBattleId(battle, pa.targetId) : undefined;
  if (!pa || !battle || !attaquant || !cible || pa.freeManeuverId || pa.cleave || pa.dualSecond || pa.interrupt || pa.suite) return undefined;
  const cat = catalogueDu(s);
  return { attaquant, cible, arme: attackWeaponOf(objetDuNarratif(s.campaignNarratif, cat), s.scene, battle, attaquant, cible, pa, cat, voileDuLieu(s, attaquant)), cat };
}

/** Le prix en Points de Chance du tourbillon que la Melee Attack en cours (`attaqueEnCours`) offre à son attaquant,
 *  `undefined` hors de son Action, sans la capacité ou sans la Chance qu'il coûte. DPG 21 l.203 */
export function tourbillonOffert(s: Jeu & Partial<CatalogueDeLaPartie>): number | undefined {
  const coup = attaqueDeLAction(s);
  if (!coup || coup.arme.type !== 'melee') return undefined;
  const prix = prixDuTourbillon(coup.attaquant, coup.cat);
  return prix !== undefined && peutDepenserLaChance(coup.attaquant, prix, coup.cat) ? prix : undefined;
}

/** La manœuvre que l'attaque en attente offre à son attaquant de déclarer, et l'effet qu'elle usera (`manoeuvresAccordees`) :
 *  à la portée de son arme, contre l'adversaire qu'il vise ou contre qui il était Engagé au Round passé. AA 85 l.9, l.28 */
export function manoeuvreOfferte(s: Jeu & Partial<CatalogueDeLaPartie>): ReturnType<typeof manoeuvresAccordees>[number] | undefined {
  const coup = attaqueDeLAction(s);
  if (!coup) return undefined;
  const { attaquant, cible, arme, cat } = coup;
  const ouverte = { visee: viseLaCible(attaquant, cible), engagement: !!attaquant.engagesDuRoundPasse?.includes(cible.id) };
  return manoeuvresAccordees(attaquant, cat).find(({ def }) => def.ciblage === arme.type && def.surLAttaque && ouverte[def.surLAttaque.apres]);
}

/** L'arme `w` de la 2ᵉ frappe du Maniement de deux armes, dans la main secondaire. LDB 10 l.761-769 ; DPG 34 l.45 */
export const enSecondeMain = (w: Weapon): Weapon => ({ ...w, hand: 'secondaire', desDeuxArmes: true });

/** Arme de l'attaque gratuite de créature `maneuverId` de `attacker` : celle du jet piloté
 *  (`attackWeaponOf`) et de l'aperçu du geste (`apercuDuGeste`). `null` quand
 *  l'attaque épingle une arme PORTÉE (`weaponUid`) : c'est alors elle qui frappe. LDB 85 l.387 */
export function armeDeLaGratuite(attacker: Combatant, maneuverId: string, weaponUid: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Weapon | null {
  if (weaponUid != null && attacker.weapons.some((w) => w.uid === weaponUid)) return null;
  const attaque = attaqueNaturelle(traitsPortes(attacker, cat), maneuverId, cat);
  if (!attaque) throw new Error(`armeDeLaGratuite : ${attacker.id} n'a aucune attaque naturelle « ${maneuverId} »`);
  return armeDesTentacules(attacker, attaque) ?? freeAttackWeapon(attaque, cat);
}

/** Arme effectivement tirée : mêlée au contact, distance sinon (Atout Pistolet pour tirer en Combat
 *  rapproché — LDB Armes LDB 62 l.282), AUGMENTÉE de la munition pour un héros (Dégâts + Atouts combinés).
 *  Centralisé pour que résolution / Chance / application voient la MÊME arme (munition, Empaleuse, reload), à la bande de
 *  son tir (`armeALaBandeDuTir`), sous le voile de sa vue `voile`, sauf `versUneCase`. AA 49 l.15, l.19 ; MDG 58 l.35 ; AA 78 l.33, l.35 */
export function firedWeapon(
  resolveTrapping: TrappingResolver, scene: Scene | null, attacker: Combatant, target: Combatant,
  weaponUid: string | undefined = undefined,
  combatants: Combatant[] | undefined = undefined,
  harpoonRopeCut: boolean | undefined = undefined,
  atoutChoisi: AttaqueDue['atoutChoisi'] = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  versUneCase = false,
  voile: VoileDeVue = SANS_VOILE,
): Weapon {
  // Choix explicite du joueur (uid) sinon auto-choix PAR-ARME (#BUG-A, poule-et-œuf) : chaque candidate de
  // mêlée est évaluée avec SA PROPRE géométrie (`pickAttackWeaponList`) — un cavalier au contact par sa
  // monture choisit la mêlée (LDB 14), un chef de bélier via l'empreinte de LA PIÈCE, mais une arme
  // personnelle (épée du chef) ne bénéficie JAMAIS de l'allonge de la coque servie.
  const arme = pickAttackWeaponList(scene, combatants, attacker, target, weaponUid);
  const base = appliquerAtoutOptionnel(arme, loadRegister(attacker, arme).atoutEntame ?? (atoutChoisi && arme.uid === atoutChoisi.weaponUid ? atoutChoisi.id : undefined), cat);
  const ammo = base.type === 'distance' ? munitionDuCoup(resolveTrapping, attacker, base, cat) : undefined;
  let w = ammo ? weaponWithAmmo(base, ammo, cat, atoutChoisi && arme.uid === atoutChoisi.weaponUid ? atoutChoisi.id : undefined) : base;
  const { surchauffe } = loadRegister(attacker, arme);
  if (surchauffe && 'flat' in w.damage) w = { ...w, damage: { ...w.damage, flat: w.damage.flat + surchauffe.damage } }; // LRC 073 l.51
  // MDG 58 l.13-25 ; ADE II 29 l.124 ; DPG 27 l.7
  if (combatants && attacker.mannedPoste) w = armeServie(w, serviceDeLaPiece(attacker.mannedPoste, attacker, combatants, cat), cat);
  // Règles d'arme CONTEXTUELLES de Groupe (LDB 62) repliées sur le profil : Lance de cavalerie hors Charge
  // → improvisée (l.58) ; Fléau sans la Spécialisation → Dangereuse + aucun Atout (l.146-147). Liées ICI —
  // funnel UNIQUE attaquant ⊕ arme ⊕ contexte — donc la MÊME arme transformée sert la touche/les Dégâts
  // (`resolveAttack` → `applyHit`) ET la Maladresse sur un RATÉ : `coupAuJet.resoudreLeCoup` et l'IA RE-DÉRIVENT l'arme
  // par `firedWeapon`, si bien que `dangerousNine` voit la Dangereuse du Fléau sans compétence.
  const employee = effectiveWeapon(w, weaponContextOf(attacker, w, target, { harpoonRopeCut, sansEquipe: !!combatants && tireSansEquipe(scene, attacker, w, combatants, cat) }, cat), cat);
  if (versUneCase || employee.type !== 'distance') return employee;
  return armeALaBandeDuTir(employee, {
    distanceTiles: distanceDeCombat(scene, attacker, target, cat, voile), rangeM: porteeDeTir(resolveTrapping, attacker, employee, cat), metresPerTile: sceneMetresPerTile(scene), ignorees: reglesIgnorees(attacker, employee, cat), tireur: attacker, cible: target,
  }, cat);
}

/** `attacker` tire `w` sans équipe : servants aptes de la pièce qu'il sert (`servingCrewPresent`), sinon lui et ses
 *  alliés au contact (`effectifAuContactParmi`). Faux pour une arme sans `perteSansEquipe`. AA 78 l.15 ; ZI 44 l.53 ;
 *  #4202 */
export function tireSansEquipe(scene: Scene | null, attacker: Combatant, w: Weapon, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!w.perteSansEquipe) return false;
  const servants = attacker.mannedPoste?.item.uid === w.uid ? servingCrewPresent(attacker, combatants, cat) : undefined;
  return sansEquipe(servants ?? effectifAuContactParmi(scene, combatants, attacker, campOf(attacker), cat));
}

/** Ce que le porteur `c` change à l'arme `w` qu'il emploie contre `cible`. CRB 021 l.302, l.640 ; EER 010 l.539 ; DPG 21 l.91, l.179 */
export const ceQueLePorteurChange = (c: Combatant, w: Weapon, cible: Combatant | undefined, cat: Catalogue): Pick<WeaponContext, 'atoutsDesImprovisees' | 'defautsIgnores' | 'qualitesConferees' | 'passifsConferes' | 'atoutsReleves'> => {
  const recus = passiveMods(c, cat);
  const coup = { attaquant: c, cible: cible ?? null };
  return { atoutsDesImprovisees: qualitesDesImprovisees(c, cat), defautsIgnores: defautsIgnoresDe(c, w, cat), qualitesConferees: qualitesGagnees(w, recus, coup, cat), passifsConferes: armureIgnoreeEnPlus(w, recus, coup, cat), atoutsReleves: atoutsRelevesDe(c, w, cat) };
};

/** LDB 62 l.174 */
export function weaponContextOf(attacker: Combatant, w: Weapon, target: Combatant | undefined = undefined, opts: { harpoonRopeCut?: boolean; sansEquipe?: boolean } | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): WeaponContext {
  const objetSource = objetSourceDeLArme(attacker, w);
  return {
    charged: !!attacker.chargedThisTurn || !!w.enCharge,
    mounted: !!attacker.mountId,
    sansAugmentation: manieSansAugmentation(attacker, w, w.type === 'distance' ? 'distance' : 'melee', cat), // LDB 62 l.137 ; CRB 086 l.19
    auContact: !!target && areInContact(attacker, target),
    improvised: !!target && ramVsNonDoor(w, target, cat), // Bélier hors-porte → improvisée (ADE II 29 l.140)
    // Mode de tir « corde séparée » (Lance-harpon, ADE II 12 l.75) : choix joueur (`opts`, #476) GATÉ sur
    // la capacité de l'arme (`ItemCapabilities.ropeMode`) — jamais un id d'arme en dur.
    harpoonRopeCut: !!opts?.harpoonRopeCut && !!objetSource && itemCapability(objetSource, 'ropeMode'),
    maniement: maniementRetenu(attacker, w, w.hands, cat), // AA 53 l.11 ; AA 59 l.7
    sansEquipe: !!opts?.sansEquipe, // AA 78 l.15 ; ZI 44 l.53
    cible: target, // EER 010 l.539 ; EER 010 l.579 ; EER 093 l.33
    ...ceQueLePorteurChange(attacker, w, target, cat),
  };
}

/** Restriction d'armes à distance EFFECTIVE (#471, NADJ 21 l.131 : « la PLUPART des lois locales
 *  interdisent de faire appel à des projectiles ») — SEUL point de résolution du défaut, consommé
 *  par `firedAttackBlock` (gate joueur/IA) ET `resolveAttack` (application). `banRanged` explicite
 *  PRIME (`true`/`false` = dérogation assumée par l'auteur) ; absent + `firstBlood` = interdit PAR
 *  DÉFAUT (le duel judiciaire est la seule rencontre où le RAW pose la restriction par défaut) ;
 *  absent hors `firstBlood` = autorisé (défaut historique, non-régression). */
export function banRangedActive(battle: BattleState | null | undefined): boolean {
  return battle?.banRanged ?? (battle?.victoryCondition?.type === 'firstBlood');
}

/** Le combattant `c` est-il du camp ASSAILLANT d'une rencontre de siège (`EncounterDef.siege` — #1680, commentaire
 *  5546039260 du 2026-09-04, verbatims au foyer unique : JSDoc de `siege`, `data/schemas/defs-scenes/scene.ts`) — SEUL
 *  point de résolution, consommé par `buildAiInput` pour offrir (ou non) les structures destructibles au choix de cible
 *  de l'IA. Rien n'est dérivé d'un autre champ, ni de `victoryCondition`, ni de la présence d'une structure dans la
 *  scène. MyEdO/game#7566 */
export function assiege(battle: BattleState, c: Combatant): boolean {
  return battle.siege !== undefined && assautDuCamp(battle, battle.siege, bandeDe(c));
}

function effectifDeLArmeSuffisant(active: Combatant, arme: Weapon, combatants: Combatant[], cat: Catalogue): boolean {
  const poste = active.mannedPoste;
  return !poste || arme.uid !== poste.item.uid || pushCrewOk(poste, arme, combatants, cat);
}

/** L'attaque de `attaquant` sur `cible`, dont il est détourné (`detourneDe`), refusée. LDB 09 l.219 ; RM 48 l.257-259 */
export function refusDuDetourne(get: Get<JeuAvecCatalogue>, attaquant: Combatant, cible: Combatant): Extract<RaisonDuRefus, { motif: 'detourneDeLaCible' }> | null {
  return detourneDe(attaquant, cible, get().battle?.combatants ?? [], catalogueDu(get()))
    ? { motif: 'detourneDeLaCible', qui: nomDe(attaquant), cible: nomDe(cible), ...(seraAverti(attaquant, cible) ? { averti: true } : {}) } : null;
}

/** Les armes que `c` peut choisir pour le coup `pa` : celles du Tir rapide (`armesDuTirRapide`), sinon toutes celles qu'il
 *  tient. LDB 11 l.103 ; CRB 021 l.254 */
export const armesDuCoup = (c: Combatant, pa: Pick<AttaqueEnCours, 'interrupt'>, cat: Catalogue): Weapon[] =>
  (pa.interrupt ? armesDuTirRapide(c, cat) : c.weapons).filter((w) => !isUnarmed(w) && !!w.uid);

/** Les deux armes de `c` (`paireTenue`), chacune prête (`refusDeLArmeSansCible`) ; `undefined` sans paire.
 *  LDB 10 l.763-769 ; LDB 14 l.136 ; CRB 036 l.209 */
export function paireDesDeuxArmes(get: Get<JeuAvecCatalogue>, c: Combatant): { principale: Weapon; secondaire: Weapon } | undefined {
  const paire = paireTenue(c, catalogueDu(get()));
  return paire && !refusDeLArmeSansCible(get, c, paire.principale) && !refusDeLArmeSansCible(get, c, paire.secondaire) ? paire : undefined;
}

/** Les deux armes de la double frappe du Talent de `c` : sa paire (`paireDesDeuxArmes`), sinon l'arme tenue qui compte pour
 *  deux (`compteDouble`), prête. LDB 10 l.763-769 ; DPG 34 l.45 */
export function paireDeLaDoubleFrappe(get: Get<JeuAvecCatalogue>, c: Combatant): { principale: Weapon; secondaire: Weapon } | undefined {
  const cat = catalogueDu(get());
  const double = (w: Weapon): boolean => w.derivedFromItem == null && resolveQualities(w, cat).some((q) => q.caps?.compteDouble) && !refusDeLArmeSansCible(get, c, w);
  const paire = paireDesDeuxArmes(get, c);
  if (paire) return paire;
  const arme = c.weapons.find(double);
  return arme && { principale: arme, secondaire: arme };
}

/** Refus d'une attaque de `active` à l'arme `w` qui ne dépendent pas de la cible : effectif de la pièce
 *  servie, portée que ses statuts interdisent (`refusDAttaquer`), arme qui entrave un combattant
 *  par un pion qu'elle tient (`armeTientUnPion`), arme impossible hors de sa Taille (`impossibleHorsDeSaTaille`), puis, pour un tir, légalité et ressource, celles de sa pièce comprises (`refusDeLaPiece`).
 *  LDB 14 l.41 ; LDB 62 l.333 ; NADJ 21 l.131 ; AA 78 l.15 ; CRB 042 l.61 ; LDB 62 l.256 ; CRB 086 l.238 ; ADE II 12 l.108 */
export function refusDeLArmeSansCible(get: Get<JeuAvecCatalogue>, active: Combatant, w: Weapon): ReturnType<typeof firedAttackBlock> {
  const b = get().battle;
  const tir = { qui: nomDe(active), arme: dataLabel(w.label) };
  if (!effectifDeLArmeSuffisant(active, w, b?.combatants ?? [], catalogueDu(get())))
    return { motif: 'equipeTropReduite', ...tir };
  const interdite = refusDAttaquer(active, w.type === 'distance' ? 'distance' : 'melee', catalogueDu(get()));
  if (interdite) return interdite;
  const { uid } = armeTenueDe(w, active.weapons);
  if (uid != null && armeTientUnPion(b?.combatants ?? [], uid))
    return { motif: 'armeQuiEntrave', ...tir };
  if (impossibleHorsDeSaTaille(w, active.size, catalogueDu(get()))) // ADE II 12 l.108
    return { motif: 'armeHorsDeSaTaille', ...tir };
  if (w.type !== 'distance') return null;
  if (tirInterdit(active, w, catalogueDu(get())))
    return { motif: 'sansSpecialisationDeTir', ...tir };
  // Tir en étant *Engagé* : impossible sauf Atout d'arme Pistolet (`LDB 14 l.41`, `LDB 62 l.282-283`).
  // Refus AVANT les gates de ressource : recharger ne débloquerait rien.
  if (isEngaged(active, b?.combatants ?? []) && !canFireWhileEngaged(w, catalogueDu(get())))
    return { motif: 'engageSansPistolet', ...tir };
  // Restriction d'armes à distance de la rencontre (#471, NADJ 21 l.131) — même refus AVANT tout autre
  // gate de ressource (Recharge/munition), pour ne pas dire « recharger » à une arme de toute façon bannie.
  if (banRangedActive(b)) return { motif: 'armesADistanceBannies', arme: tir.arme };
  const piece = refusDeLaPiece(b?.combatants ?? [], w.uid, catalogueDu(get()));
  if (piece) return piece;
  const munition = munitionQuiManque(objetDuNarratif(get().campaignNarratif, catalogueDu(get())), active, w, catalogueDu(get()));
  if (munition !== undefined) return { motif: 'sansMunition', arme: tir.arme, munition };
  if (!weaponLoaded(active, w)) return { motif: 'armeARecharger', ...tir };
  return null;
}

/** Ce qui retient les armes de tir que tient `c` (`refusDeLArmeSansCible`), toutes refusées ; `null` s'il n'en tient aucune ou si l'une est prête. */
export function refusDeSesTirs(get: Get<JeuAvecCatalogue>, c: Combatant): ReturnType<typeof refusDeLArmeSansCible> {
  const refus = c.weapons.filter((w) => w.type === 'distance').map((w) => refusDeLArmeSansCible(get, c, w));
  return refus.every((r) => r !== null) ? refus[0] ?? null : null;
}

/** La hauteur d'où `c` largue, à l'unité de la Portée de sa pièce. DPG 27 l.115 */
export const hauteurDeLargage = (c: Pick<Combatant, 'altitude'>): number => (c.altitude ?? 0) / PIEDS_PAR_YARD;

/** Ce qui empêche `tireur` de larguer la bombe de sa pièce `arme`, sur la case `pt` si elle est dite ; `null` pour une pièce
 *  qui ne se largue pas. DPG 27 l.109-115 */
export function refusDuLargage(s: JeuAvecCatalogue, tireur: Combatant, arme: Weapon, pt?: Pt): RaisonDuRefus | null {
  const { scene, battle } = s;
  const cat = catalogueDu(s);
  if (!seLargue(arme, cat) || !scene || !battle || arme.uid === undefined) return null;
  const servie = posteDeLaBataille(arme.uid, battle.combatants);
  if (!servie) return null;
  const { porteur: coque, poste } = servie;
  if ((coque.altitude ?? 0) <= 0) return { motif: 'auSol', qui: nomDe(coque) };
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const enMain = auService(tireur, poste);
  const munition = libelleMunitionRequise(resolveTrapping, arme, cat);
  if (munition !== undefined && !loadedAmmo(resolveTrapping, enMain, arme, cat)) return { motif: 'sansMunition', arme: dataLabel(arme.label), munition };
  const portee = porteeDeTir(resolveTrapping, enMain, arme, cat);
  if (portee == null || rangeBandId(hauteurDeLargage(coque), portee, 1, tireur, null, cat) == null) return { motif: 'largageTropHaut' };
  return pt && !survole(scene, battle, coque, pt, cat) ? { motif: 'largageHorsDeLAppareil' } : null;
}
/** Les engagés de `cible`, `attaquant` compris, quand son tir est un tir dans la mêlée : la rangée en vigueur existe et
 *  la cible est engagée avec l'un de ceux que nomme son `engageeAvec` (un allié de l'attaquant, ou quiconque) ; aucun
 *  sinon. LDB 14 l.112 ; CRB 036 l.203 */
export function engagesDuTirDansLaMelee(battle: BattleState, attaquant: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const rangee = rangeeDeRegle('tir-dans-un-combat-au-corps-a-corps', 'tir-dans-la-melee', cat);
  if (!rangee) return [];
  const engages = engagesDe(cible, battle.combatants, cat);
  const allie = (c: Combatant) => relationBetween({ id: attaquant.id, camp: campOf(attaquant) }, { id: c.id, camp: campOf(c) }) === 'allie';
  return rangee.engageeAvec !== 'allie' || engages.some(allie) ? engages : [];
}

/** LDB 14 l.104. */
export function crowdEligible(scene: Scene | null, battle: BattleState, attacker: Combatant, target: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return battle.combatants.filter(
    (c) => c.id !== attacker.id && !isOutOfAction(c, cat) && c.pos && auContact(scene, c, target, cat),
  );
}
