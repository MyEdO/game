/**
 * LE JET D'ATTAQUE, celui que joue une étape d'attaque (`meta.coup`, `etapeDAttaque.ts`) : son cycle (`fluxDAttaque`), que le flux
 * `cascade` sert tant qu'elle est courante, sa re-dérivation à chaque influence, et l'Annuler d'avant le dé.
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { voileDuLieu } from '../meteoDuLieu';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { relanceContre } from '../../engine/activeFlags';
import { catalogueDu } from '../../engine/catalogueDu';
import { REDERIVATIONS, frozenDifficulty, hydrateAttackTR, paireTenue } from '../../engine/modificateursDAttaque';
import { jetDAttaque, deAuChoixContre, finishMelee} from '../../engine/combat';
import { finishRanged } from '../../engine/toucheResolue';
import { substitutionJetee, type AttackResult } from '../../engine/modeDeCombat';
import { entreeDeFait } from '../../engine/faits';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { nomDe } from '../../engine/nom';
import { inversionsDeLArme } from '../../engine/qualities/dispatch';
import { effetAgissant } from '../../engine/suspension';
import { TestOutcome } from '../../engine/testOutcome';
import { getTestPolicy } from '../../engine/testPolicy';
import { bestForcedRoll, bumpSL, cibleDe, forcedTR, jeterLeDe, type JetDeTest, type TestResult } from '../../engine/tests';
import { sommeDesModificateursDR, type Combatant, type Weapon } from '../../engine/types';
import { sceneMetresPerTile } from '../../geometry/grid';
import { garanti } from '../../lib/garanti';
import { defenseDuPilote } from '../altitudeDuVol';
import { bus, EVT } from '../bus';
import { annulerLEtapeCourante } from '../piloteDeCascade';
import { ev, prolonger } from '../combatLog';
import { attaqueDeLEtape, avecLAttaque } from '../etapeDAttaque';
import type { Jeu } from '../etat';
import { malusDeLaLigneDeCombat } from '../ligneDeJet';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { actorIn, inBattleId, porteurParId } from '../monde/combatants';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import type { AttaqueDue, AttaqueEnCours } from '../pendings/attaque';
import { provenanceDuCoup } from '../planDeNavire';
import { deDuJet, type RollFlowHandlers } from '../fluxDeJet/contrat';
import { makeRollFlow } from '../rollFlowFactory';
import { jeterAuDe } from '../rollSeam';
import { campSpend, rendreLAttaqueAchetee } from './advantagePool';
import { previewAttack } from './apercu';
import { attackWeaponOf, firedWeapon } from './arme';
import { lancerLAttaque } from './lancement';
import { plancherOpposeForce, porteeDuCoup, retientSesCoups } from './oppositionDuCoup';
import { jeterLAttaqueEnAttente } from './resolution';
import { bouclierDuBinomeEnDefense } from './surnombre';
import { clearApproachMoves } from './tourPilote';
import { rederivePassiveAttack, attaqueDuTest } from '../../engine/attaqueSansOpposition';
import { placeCombatant } from '../monde/spawn';
import { bestDefenseMode } from './choixDeDefense';

/** Le jet que joue l'étape d'attaque courante : le cycle de l'attaque, sur l'attaque que l'étape porte (`meta.coup`). Son premier
 *  jet est métier (`lancerLAttaque`), sa clôture celle de l'étape (`jetDAttaque`, `clotureDeLaCascade.ts`). */
export const fluxDAttaque = (): RollFlowHandlers => makeRollFlow<AttaqueEnCours>({
  attaque: true,
  attente: { lire: attaqueDeLEtape, ranger: avecLAttaque },
  issueDejaJouee: () => true,
  malus: (s, p, actor, _p, get) => {
    const cible = actor && actorIn(s, p.targetId);
    return cible ? malusDeLaLigneDeCombat(previewAttack(get, actor, cible, p.location ?? undefined, {
      dansLeTas: p.dansLeTas, tirImmobile: p.tirImmobile, weaponUid: p.weaponUid, harpoonRopeCut: p.harpoonRopeCut, tirIndirect: p.siege, emplacement: p.emplacement,
      weapon: attackWeaponOf(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s.scene, s.battle, actor, cible, p, catalogueDu(s), voileDuLieu(s, actor)),
    }), catalogueDu(s)) : undefined;
  },
  onRoll: (get, set) => lancerLAttaque(get, set, jeterAuDe(get().catalogue)),
  rolled: (p) => !!p.result,
  actor: (s, p) => porteurParId(s, p.attackerId),
  // Résolveur UNIQUE (`caps.forced`) : jet normal (`jeterLAttaqueEnAttente`) OU Résilience (LDB 17 l.68) selon `forced`.
  // Dé choisi (`picker`) : le d100 de l'attaquant — son inverse donne la localisation (LDB 13 l.142).
  caps: {
    forcer: true,
  },
  // ACCESSEUR DE DÉ : le d100 de l'attaquant (son inverse donne la localisation, LDB 13 l.142).
  die: {
    read: (p, _a, _p, s) => {
      const ad = p.result?.attackerDetail;
      return ad ? { ...deDuJet(hydrateAttackTR(ad, catalogueDu(s ?? {}))), roll: p.result!.attackerRoll } : null;
    },
    write: (s, p, actor, get, tr) => {
      const t = actorIn(s, p.targetId);
      return actor && t ? { result: rederiveAttack(objetDuNarratif(s.campaignNarratif, get().catalogue), s, actor, t, p, tr, get().catalogue) } : null;
    },
    // Test opposé : « vous l'emportez avec au moins DR +1 » (LDB 17 l.68) — cf. INVARIANT de `resolve`.
    floorSL: (p) => plancherOpposeForce(p.result?.defenderDetail?.sl ?? 0, false)
      - sommeDesModificateursDR(frozenDifficulty(p.result?.attackerDetail)?.modsDR),
    teste: (s, p, actor) => { const t = actorIn(s, p.targetId); return actor && t ? jetDeLAttaque(s, p, actor, t).teste : undefined; },
    contexte: (s, p) => { const t = actorIn(s, p.targetId); const actor = porteurParId(s, p.attackerId); return { ...(actor && t ? jetDeLAttaque(s, p, actor, t) : {}), ...(t && p.weapon && relanceContre(t, p.weapon.type) ? { relanceOfferte: { apres: 'echec' as const } } : {}) }; },
    jetRelance: 'attaque',
    auChoix: (s, p) => {
      const [attaquant, cible, cat] = [porteurParId(s, p.attackerId), actorIn(s, p.targetId), catalogueDu(s)];
      if (!attaquant || !cible || !p.weapon) return false;
      const portee = porteeDuCoup(s, attaquant, cible, p, p.weapon, cat);
      return deAuChoixContre(cible, portee, cat);
    },
  },
  resolve: (s, p, actor, get, forced) => {
    const target = actorIn(s, p.targetId);
    if (!actor || !target) return null;
    if (forced) {
      const { attackerDetail: ad, defenderDetail } = p.result ?? {};
      if (!ad) return null; // rien à forcer sans jet d'attaque
      // INVARIANT (#1000) : ce forçage-ci porte TOUJOURS sa garantie, car l'étape de l'attaque est validée
      // quand celle de la défense s'ouvre (`coupAuJet.resoudreLeCoup`, #5636).
      const defSL = defenderDetail?.sl ?? 0;
      // Dé PAR DÉFAUT : « vous choisissez le résultat » (LDB 17 l.68) = LE MEILLEUR (`bestForcedRoll`,
      // policy-aware), jamais le dé raté courant. Test opposé : « vous l'emportez avec au moins DR +1 ».
      const aDie = bestForcedRoll(ad.target, undefined, get().catalogue);
      const minimum = plancherOpposeForce(defSL, false) - sommeDesModificateursDR(frozenDifficulty(ad).modsDR);
      const atk2 = forcedTR(jetDeLAttaque(s, p, actor, target), aDie, cibleDe({ ...hydrateAttackTR(ad, get().catalogue), drDAvantage: undefined }), { plancher: minimum }, ad.nue, undefined, get().catalogue);
      return { result: rederiveAttack(objetDuNarratif(s.campaignNarratif, get().catalogue), s, actor, target, p, atk2, get().catalogue) };
    }
    return jeterLAttaqueEnAttente(get, p, actor, target, attackWeaponOf(objetDuNarratif(s.campaignNarratif, get().catalogue), s.scene, s.battle, actor, target, p, get().catalogue, voileDuLieu(s, actor)), jeterAuDe(get().catalogue));
  },
  // LDB 17 l.23 ; LDB 12 l.40 ; LDB 14 l.114
  reresolve: (s, p, actor, get) => {
    const target = actorIn(s, p.targetId);
    if (!target) return null;
    const cat = catalogueDu(s);
    const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
    const { attackerDetail } = p.result ?? {};
    if (!attackerDetail) return jeterLAttaqueEnAttente(get, p, actor, target, attackWeaponOf(resolveTrapping, s.scene, s.battle, actor, target, p, cat, voileDuLieu(s, actor)), jeterAuDe(cat));
    const pose = hydrateAttackTR(attackerDetail, cat);
    const jet = jetDeLAttaque(s, p, actor, target);
    const cible = cibleDe(pose);
    const atk2 = jeterLeDe(jet, jeterAuDe(cat)(jet, cible), cible, pose.base, undefined, cat);
    return { result: rederiveAttack(resolveTrapping, s, actor, target, { ...p, localisationAuPalier: undefined }, atk2, cat), localisationAuPalier: undefined, lieuDuCritique: undefined };
  },
  // 2ᵉ frappe du Maniement de deux armes : un jet IMPOSÉ (d100 inversé), engagé dès que la cible est choisie.
  // LDB 10 l.763-769
  jetImpose: (p) => !!p.dualSecond,
  // Issue CANONIQUE : l'attaquant l'emporte (`attackerDetail.success`) contre la cible visée (LDB 17 l.23) ; le jet imposé compte réussi.
  outcome: (p) => {
    const ad = p.result?.attackerDetail;
    return TestOutcome.seal({ roll: ad?.roll ?? 0, target: ad?.target ?? 0, success: !!p.dualSecond || !!ad?.success, sl: ad?.sl ?? 0 }, ad);
  },
  perdu: (p) => !!p.result && !p.result.hit,
  bonus: {
    guard: (p) => !!p.result?.attackerDetail,
    derive: (s: Jeu & Partial<CatalogueDeLaPartie>, p, actor) => {
      const target = actorIn(s, p.targetId);
      if (!target) return null;
      const ad = p.result!.attackerDetail!;
      const atk2 = bumpSL(hydrateAttackTR(ad, catalogueDu(s)), 1, getTestPolicy(catalogueDu(s)), catalogueDu(s));
      return { result: rederiveAttack(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s, actor, target, p, atk2, catalogueDu(s)) };
    },
  },
  // Inversion de Test (LDB 23 l.207 « Entraînement au Combat » : Corps à corps/Projectiles — CHOIX
  // du joueur, #558).
  reverse: {
    skillOf: (s, p, actor) => {
      const target = actorIn(s, p.targetId); if (!target) return null;
      // la COMPÉTENCE réellement lancée, LDB 23 l.207 ; DPG 21 l.205
      const cat = catalogueDu(s);
      const parLArme = inversionsDeLArme(armeDuJet(s, p, actor, target), 'attaque', { attaquant: actor, cible: target }, cat).length > 0; // DPG 34 l.103
      return { ...jetDeLAttaque(s, p, actor, target).teste, parLArme, ...(p.tourbillon && paireTenue(actor, cat) ? { contexte: 'tourbillonADeuxArmes' as const } : {}) };
    },
    current: (p, _p, s) => {
      const ad = p.result?.attackerDetail;
      return ad ? hydrateAttackTR(ad, catalogueDu(s)) : null;
    },
    evaluate: (s: Jeu & Partial<CatalogueDeLaPartie>, p, actor, _get, tr) => {
      const target = actorIn(s, p.targetId); if (!target) return null;
      const ad = p.result!.attackerDetail!;
      // `tr.success` = issue RÉELLE du dé renversé (le jeton, libre, peut ne PAS convertir un échec
      // — ni forcer un succès, `forcedTR`) ; seule la voie Talent (gate stricte échec→succès dans
      // `applyReverse`) garantit `tr.success:true` par construction.
      const atk2 = { ...tr, base: hydrateAttackTR(ad, catalogueDu(s)).base };
      const result = rederiveAttack(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s, actor, target, p, atk2, catalogueDu(s));
      return { patch: () => ({ result }), issue: { ...tr, sl: result.attackerDetail?.sl ?? tr.sl } };
    },
  },
  refusDAnnuler: refusDAnnulerLAttaque,
  // « Annuler » : défaire la charge misclic AVANT le jet
  // (positions/orientation/Mouvement/Avantage +1 rendu/chargedThisTurn), no-op sur une 2ᵉ frappe
  // imposée, fin de balayage pour un cleave, sinon l'étape se franchit.
  onCancel: (get, set, pa) => {
    // Prix de la déclaration payé et non joué (`coutPaye`) : rendu AVANT tout jet, quel que soit le geste.
    if (!pa.result && pa.coutPaye) {
      const attacker = inBattleId(get().battle, pa.attackerId);
      if (attacker) rendreLAttaqueAchetee(get, attacker, pa.coutPaye.advantage);
      const b = get().battle;
      if (b) set({ battle: { ...b, movementUsed: Math.max(0, (b.movementUsed ?? 0) - pa.coutPaye.movement) } });
      if (attacker) attacker.aiming = pa.coutPaye.visee; // CRB 036 l.175
    }
    // Charge : Annuler AVANT tout jet (`result===null`) DÉFAIT le misclic tant que rien ne l'a engagé
    // (`refusDAnnulerLAttaque`) — comme annuler un déplacement, mais pour la manœuvre combinée
    // « déplacement + attaque ». On restaure positions, orientation, Mouvement, Avantage (+1 de charge rendu) et
    // `chargedThisTurn`. LDB 15 l.35
    if (pa.fromCharge) {
      const battle = get().battle;
      if (pa.result || !battle || !pa.chargeUndo) return;
      const u = pa.chargeUndo;
      for (const c of battle.combatants) { const p = u.pos[c.id]; if (p) placeCombatant(c, get().scene, p, get().catalogue, battle); } // restaure TOUS (un grand a pu en déplacer d'autres)
      const attacker = inBattleId(battle, pa.attackerId);
      if (attacker) { attacker.gainedAdvThisRound = u.gainedAdvBefore; attacker.chargedThisTurn = u.chargedBefore; attacker.chargeAvecAvantage = u.avecAvantageBefore; delete attacker.elanDeCharge; attacker.aiming = u.visee; }
      const rendu = attacker && u.advGained ? campSpend(get, attacker, u.advGained) : null; // rend le +1 Avantage de la charge
      clearApproachMoves(attacker); // la charge est DÉFAITE (position d'avant restaurée) : aucune approche due (LDB 21 l.27)
      const log = attacker && rendu ? prolonger(get(), battle.log, [ev('detail', entreeDeFait(attacker, rendu), attacker.id)]) : battle.log;
      set({ facing: { ...u.facing }, battle: { ...battle, log, movementUsed: u.movementUsed, movedPreAction: u.movedPreAction, action: null, reachable: new Map(), preview: null } });
      annulerLEtapeCourante(get, set);
      bus.emit(EVT.SCENE_DIRTY);
      return;
    }
    if (pa.cleave) return get().fenetreFermer('frappeMortelle'); // annuler = terminer le balayage (sa sortie ferme l'offre, `fermerLEnchainement`)
    annulerLEtapeCourante(get, set);
  },
});

/** Re-dérive une attaque FIGÉE avec un jet d'attaquant modifié (Chance +1 DR / Résilience / dé
 *  choisi) : Test opposé si un défenseur a joué, attaque passive sinon — partagé attaque/force.
 *  La Difficulté VOYAGE avec le résultat d'origine (`frozenDifficulty`) : ce re-jet n'a plus le
 *  contexte (distance, env, flanc/dos) qui l'a composée, et dépenser un point ne la change pas. */
export function rederiveAttack(resolveTrapping: TrappingResolver, s: Jeu & Partial<CatalogueDeLaPartie>, attacker: Combatant, target: Combatant, p: AttaqueDue, atk2: TestResult, cat: Catalogue): AttackResult {
  const { scene } = s;
  const combatants = s.battle?.combatants;
  const provenance = provenanceDuCoup(s, attacker, target);
  // L'arme FIGÉE au jet prime : `Combatant.weapons` ne porte que le loadout ACTIF, donc un uid seul
  // peut être introuvable et rendre la main à l'auto-choix (un tir au contact redeviendrait une frappe).
  const weapon = p.weapon ?? firedWeapon(resolveTrapping, scene, attacker, target, p.weaponUid, combatants, p.harpoonRopeCut, undefined, cat, false, voileDuLieu(s, attacker));
  const r = p.result!;
  const compo = frozenDifficulty(r.attackerDetail);
  const { dmgProxy } = r;
  const retenu = retientSesCoups(s, p.withhold);
  const lieu = p.localisationAuPalier ?? p.location ?? undefined;
  if (!compo) {
    // Symétrie avec `rederivePassiveAttack` : une re-dérivation qui recompose faute de Difficulté
    // transportée ne peut pas être SILENCIEUSE (patron `REDERIVATIONS`).
    REDERIVATIONS.recomposees += 1;
    console.error('[combat] rederiveAttack : re-dérivation SANS Difficulté transportée — le détail d’origine n’en portait pas.');
  }
  if (r.defenderDetail) {
    const dd = r.defenderDetail;
    const def: TestResult = hydrateAttackTR(dd, cat);
    // BRANCHER PAR LE TYPE DE L'ARME FIGÉE, comme `combat/oppositionDuCoup` : un TIR défendu (Bout
    // Portant, `LDB 14 l.40`) reste un Test de Projectiles. `finishMelee` le rendait « Corps à corps »
    // avec une base de Capacité de Combat, quelle que soit l'arme en main.
    // Mode et arme de parade viennent du jet du DÉFENSEUR (figés dans son détail), les lignes de contexte de la
    // défense de la résolution (`defenseEnv`) — jamais un défaut forgé.
    // LDB 18 l.30 ; AA 45 l.37
    const mode = dd.mode ?? bestDefenseMode(target, cat, { parryWeapon: r.parryWeapon, vsWeapon: weapon, defenseEnv: p.defenseEnv });
    // La Compétence substituée vient du jet de défense figé. LDB 09 l.207, l.287 ; DPG 28 l.23 ; EW 19 l.116
    const sub = r.opposant !== undefined ? defenseDuPilote({ ...s, catalogue: cat }, garanti(inBattleId(s.battle, r.opposant), r.opposant, 'pilote opposé'), target)
      : dd.competenceSubstituee && substitutionJetee(target, dd.competenceSubstituee, cat);
    const binome = combatants ? bouclierDuBinomeEnDefense(scene, combatants, target, cat) : undefined;
    return weapon.type === 'distance'
      ? finishRanged(resolveTrapping, attacker, target, weapon, atk2, def, mode, { fige: r.critLocation, ...provenance, emplacement: p.emplacement }, p.distanceTiles, lieu, [], r.parryWeapon, p.defenseEnv, sceneMetresPerTile(scene), compo, retenu, binome, cat, frozenDifficulty(dd))
      : finishMelee(attacker, target, weapon, atk2, def, mode, { fige: r.critLocation, ...provenance, emplacement: p.emplacement }, lieu, [], p.defenseEnv, dmgProxy, r.parryWeapon, retenu, sub, compo, binome, cat, frozenDifficulty(dd));
  }
  return rederivePassiveAttack(attacker, target, weapon, atk2, weapon.type === 'distance' ? 'distance' : 'melee',
    { fige: r.critLocation, ...provenance, emplacement: p.emplacement, catalogue: cat }, lieu, retenu, compo, dmgProxy);
}

/** Le jet de l'attaque `p` de `actor` sur `target` : l'arme FIGÉE au jet fait foi, jamais un re-choix qui pourrait
 *  basculer mêlée/distance. Spécialisation comprise, LDB 23 l.207 */
function jetDeLAttaque(s: Jeu & Partial<CatalogueDeLaPartie>, p: AttaqueDue, actor: Combatant, target: Combatant): ReturnType<typeof jetDAttaque> & Pick<JetDeTest, 'attaque'> {
  const weapon = armeDuJet(s, p, actor, target);
  const cat = catalogueDu(s);
  return { ...jetDAttaque(actor, weapon, weapon.type === 'distance' ? 'distance' : 'melee', cat), attaque: attaqueDuTest(porteeDuCoup(s, actor, target, p, weapon, cat), target, p.location) };
}

/** L'arme du jet d'attaque `p` : celle qu'il a figée, sinon celle qu'il emploiera. */
const armeDuJet = (s: Jeu & Partial<CatalogueDeLaPartie>, p: AttaqueDue, actor: Combatant, target: Combatant): Weapon =>
  p.weapon ?? firedWeapon(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s.scene, actor, target, p.weaponUid, s.battle?.combatants, p.harpoonRopeCut, undefined, catalogueDu(s), false, voileDuLieu(s, actor));

/** Pourquoi l'Annuler d'avant le jet est refusé, `null` s'il est offert : la 2ᵉ frappe d'un Maniement de deux armes
 *  (LDB 10 l.763-769) ; un coup au prix payé (`AttaqueDue.suite`) ; une Charge dont la cible a répondu, ou dont
 *  l'approche a dû un Test (LDB 15 l.35 ; LDB 10 l.498 ; LDB 21 l.27) ; la frappe
 *  d'un héros qu'un autre conduit (`ActiveEffect.allegeance`), dont son joueur ne tient que le jet. Lu par `refusDAnnuler` et par
 *  la fenêtre (`fenetreDAttaque`). */
export function refusDAnnulerLAttaque(s: Jeu, pa: AttaqueDue): RaisonDuRefus | null {
  if (pa.result) return null;
  if (pa.dualSecond) return { motif: 'secondCoupImpose' };
  if (pa.suite) return { motif: 'coupEngage' };
  const attaquant = inBattleId(s.battle, pa.attackerId);
  if (attaquant && attaquant.camp === 'groupe' && effetAgissant(attaquant, 'allegeance')) return { motif: 'pasLaMain', qui: nomDe(attaquant) };
  if (pa.fromCharge && (!pa.chargeUndo || attaquant?.approcheEprouvee)) return { motif: 'chargeEngagee' };
  return null;
}
