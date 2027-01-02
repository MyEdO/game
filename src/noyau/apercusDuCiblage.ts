/** Ce que le survol d’un ciblage montre : les pièces qui voient, le geste armé et son couvert. */
import { voileDuLieu } from './meteoDuLieu';
import type { PlayerText } from '../i18n/playerText';
import { poserLElan } from '../engine/elan';
import type { Get } from './flowTypes';
import type { Combatant, FireArc, ModLine, ShipPoste } from '../engine/types';
import { memeSource } from '../engine/suspension';
import { refDeRegle } from '../engine/reglesChiffrees';
import type { DifficultyShown } from '../engine/modificateursDAttaque';
import { belowMinRangeBand, rangeBandName } from '../engine/toucheResolue';
import { rangeBandId } from '../engine/modificateursDAttaque';
import { castInfo } from '../engine/canauxDeMagie';
import { degatsDuProjectile } from '../engine/testDeMagie';
import { isMagicMissile, missileDamage, toucheParLIncantation } from '../engine/magic';
import { overcastSourceOf } from '../engine/overcast';
import { porteeDeLaPiece } from '../engine/volley';
import { isOutOfAction } from '../engine/poseDesEtats';
import { avantageApresDepense } from './combat/advantagePool';
import { viseLesMorts } from '../engine/spellRange';
import { type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { type Pt } from './monde/path';
import { sceneMetresPerTile, echelleDe } from '../geometry/grid';
import { corpsDe, directionDesCorps } from './monde/footprint';
import { distanceDeCombat } from './monde/lineOfSight';
import { isMerScene } from './monde/scene';
import { targetArc } from './monde/fireArc';
import { capEnCombat } from './planDeNavire';
import { bearingPostes, piecesDuBord } from './monde/shipBattery';
import { motifDeSeparation, serveTargetPoste, isPassengerInBattle, shipOfCrew } from './monde/shipPostes';
import { spellAffinity } from '../engine/polariteDesOps';
import { campOf } from '../engine/relations';
import { inBattleId } from './monde/combatants';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { previewAttack, previewCast, type AttackPreview } from './combat/apercu';
import { firedAttackBlock } from './combat/environnement';
import { armeDeLaGratuite, activeCombatant } from './combat/arme';
import { castTargetSightBlocked } from './combat/deplacement';
import { sortElu, castTargetBlock } from './combat/incantation';
import { piecesQuiTirent } from './combat/meteo';
import { selectedAttackOption } from './combatManeuvers';
import { type AttackOption } from './effetsDeManoeuvre';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { seLargue } from '../engine/weaponGroup';
import { equipageAbstrait } from './shipCrew';
import { distanceEnMots } from './codex/mots/conditions';

export type HoverTargeting =
  | { kind: 'none' }
  /** Cible refusée au clic — le SURVOL n'en rend RIEN (arbitrage 2026-08-24) : la raison sert au CLIC,
   *  qui la dit par `refuserGeste`. `engaged` = mêlée verrouillée par l'Engagement (Désengagement
   *  requis) ; `unloaded` = arme à Recharge non chargée (recharger d'abord) ; `noammo` = plus de
   *  munition ; `sous-effectif` = machine de guerre ADE II sous la moitié de l'Équipe requise
   *  (ADE II 29 l.124) ; `entrave` = l'arme entrave un combattant (LDB 62 l.256) ; `approche-non-armee` = hors de
   *  portée ET la Charge n'est pas armée (spec HUD § 2026-08-19) ; `sans-sort-dissipable` = mode Dissiper armé, mais la cible ne porte aucun Sort
   *  permanent (LDB 46 l.161-165) ; `hors-d-etat` = le porteur ne peut agir (LDB 16 l.125) ou un État
   *  verrouille son Action (LDB 16 l.52) ; `cible-imposee` = la Frénésie ou un effet impose une autre cible
   *  (LDB 21 l.33) ; `cible-gratuite` = cible hors de ce que la gratuite armée admet ; `action-depensee` = l'approche
   *  d'une attaque qui coûte l'Action, l'Action dépensée ; `tirEmpecheParLeTemps` = le temps rend l'arme inutilisable
   *  (`AttackPreview.blocked` à `'temps'`) ; `cibleInattaquable` = le temps de la cible est suspendu (ADE3 47 l.57) ; `sans-soin-de-combat` = mode Soin armé, allié soignable à portée, mais aucun
   *  soin de combat ne s'offre (`ouvertureDuSoin`). */
  | { kind: 'invalid'; reason: 'los' | 'range' | 'engaged' | 'arc' | 'interdite' | NonNullable<ReturnType<typeof firedAttackBlock>>['motif'] | 'tirEmpecheParLeTemps' | 'cibleInattaquable' | 'approche-non-armee' | 'sans-sort-dissipable' | 'hors-d-etat' | 'cible-imposee' | 'cible-gratuite' | 'action-depensee' | 'frappe-en-attente' | 'sans-soin-de-combat' | 'structureInentamable' }
  | {
      kind: 'ok';
      /** Style de la ligne de visée : pointillée (tir/sort) ou pleine (mêlée, déplacement compris). */
      line: 'dashed' | 'solid';
      /** Nom de l'arme ou du sort. */
      title: PlayerText;
      /** Libellé de la compétence employée (« Projectiles (Arcs) », « Langue (Magick) »…) ; absent, le geste ne jette aucun Test. */
      skill?: PlayerText;
      /** Valeur de compétence NUE, et l'écart `base → cible` que le réticule affiche à côté : `mod`
       *  couvre TOUT ce qui sépare les deux — modificateurs situationnels, Difficulté, plafond des
       *  Difficultés et écrêtage de la cible (peut être 0). */
      base: number;
      mod: number;
      /** Dégâts AVANT le DR du jet (arme : Force incluse ; Projectile magique : sort + BFM). null = sans dégâts (buff). */
      dmg: number | null;
      /** Chemin RÉEL du déplacement combiné (Charge / rejoindre) — tracé au survol à la place de la ligne droite. */
      path?: { x: number; y: number }[];
      /** Difficulté que dira le jet de ce geste (`difficultyOf` sur l'aperçu qui a fait `base`/`mod`) :
       *  le cran de l'échelle, ou le modificateur combiné quand elle n'en atteint aucun. */
      difficulty?: DifficultyShown;
    };

// ───────────────────────────────────────────────────────────────────────────
// Affordances (réticule au survol)
// ───────────────────────────────────────────────────────────────────────────

/** Les pièces de `ship` qui tirent au bord `side` (`piecesQuiTirent`) et dont la vue atteint `target` : celle de leur chef
 *  posté en état d'agir, sinon celle de la coque. PUR. LDB 13 l.114 ; EDOC 052 l.29, l.33 */
function piecesQuiVoient(get: Get, ship: Combatant, side: ShipPoste['side'], target: Combatant): ShipPoste[] {
  const { battle } = get();
  const cat = catalogueDu(get());
  return piecesQuiTirent(get, ship, side).filter((p) => {
    const chef = p.crewIds?.length ? inBattleId(battle, p.crewIds[0]) : undefined;
    const tireur = chef?.pos && !chef.outOfRencontre && !isOutOfAction(chef, cat) ? chef : ship;
    return !castTargetSightBlocked(get, tireur, target, p.item.uid);
  });
}

/**
 * BORDÉE — les pièces du bord `side` (à défaut, celui qui porte) qui tirent sur cette cible, ou ce qui EMPÊCHE la volée.
 * MESURE UNIQUE du survol, du commit (`ouvrirLaBordee`, `tirerLaBordeeDeLIA`), de la volée et de l'IA de coque : chaque pièce
 * chargée du bord à sa portée (`porteeDeLaPiece`), dans les bandes de `portee-d-une-arme`. LDB 62 l.196-204 ; MDG 73 l.73
 */
export function batteryBlock(get: Get, ship: Combatant, target: Combatant, side: FireArc = targetArc(capEnCombat(get(), ship.id) ?? 'N', directionDesCorps(get().scene, corpsDe(ship)!, corpsDe(target)!, catalogueDu(get())))):
  { postes: ShipPoste[] } | { reason: 'arc' | 'range' | 'los' | 'tirEmpecheParLeTemps' | 'cibleInattaquable'; refus: RaisonDuRefus } {
  const s = get();
  const cat = catalogueDu(s);
  const combattants = s.battle?.combatants ?? [];
  if (isPassengerInBattle(target, combattants, isMerScene(s.scene), cat))
    return { reason: 'cibleInattaquable', refus: { motif: 'bordeeSurPassager', qui: nomDe(target), navire: nomDe(garanti(shipOfCrew(combattants, target.id), target.id, 'navire du passager')) } };
  const chargees = bearingPostes(ship, side, cat); // MDG 57 l.37
  if (!chargees.length) {
    const montees = (ship.postes ?? []).filter((p) => p.side === side && !seLargue(p.item, cat));
    const coincee = montees.find((p) => p.loaded !== false && p.minuterie); // DPG 30 l.165-167
    if (coincee?.minuterie) return { reason: 'arc', refus: { motif: 'pieceCoincee', arme: dataLabel(coincee.item.label), rounds: coincee.minuterie.rounds } };
    return { reason: 'arc', refus: { motif: montees.length ? 'bordeeDechargee' : 'bordeeNoArc', navire: nomDe(ship), cote: side } };
  }
  const quiTirent = piecesQuiTirent(get, ship, side);
  if (!quiTirent.length) return { reason: 'tirEmpecheParLeTemps', refus: { motif: 'tirEmpecheParLeTemps', arme: dataLabel(chargees[0]!.item.label) } };
  const eaux = quiTirent.flatMap((p) => { const motif = motifDeSeparation(s.battle?.combatants ?? [], ship, target, cat, p.item.uid); return motif === 'enPlongee' || motif === 'cibleHorsDeLEau' ? [motif] : []; });
  if (eaux.length === quiTirent.length) return { reason: 'los', refus: { motif: eaux[0]! } };
  const voient = piecesQuiVoient(get, ship, side, target);
  const crew = (s.battle?.combatants ?? []).filter((c) => ship.crewIds?.includes(c.id));
  const abstrait = equipageAbstrait(get, ship);
  const distance = distanceDeCombat(s.scene, ship, target, cat, voileDuLieu(s, ship));
  const metres = sceneMetresPerTile(s.scene);
  const aPortee = (voient.length ? voient : quiTirent).flatMap((poste) => {
    const portee = porteeDeLaPiece(ship, poste, crew, abstrait, cat);
    const bande = portee ? rangeBandId(distance, portee, metres, ship, target, cat) : undefined;
    return bande === null ? [] : [{ poste, tropProche: !!portee && !!poste.item.minRangeBand && belowMinRangeBand(distance, portee, poste.item.minRangeBand, metres, ship, target, cat) && rangeBandName(distance, portee, metres, ship, target, cat) }];
  });
  const postes = aPortee.flatMap(({ poste, tropProche }) => (tropProche ? [] : [poste]));
  // ADE II 29 l.142-144
  const [{ poste: proche, tropProche } = {}] = aPortee;
  if (!postes.length && proche && tropProche) return { reason: 'range', refus: { motif: 'tirTropProche', arme: dataLabel(proche.item.label), bande: dataLabel(tropProche) } };
  if (!postes.length) return { reason: 'range', refus: { motif: 'bordeeHorsPortee', navire: nomDe(ship) } };
  if (!voient.length) return { reason: 'los', refus: { motif: 'ligneDeVueMasquee' } };
  // MDG 72 l.34
  if (!piecesDuBord(s.battle, ship, postes, abstrait, cat).length) return { reason: 'arc', refus: { motif: 'bordeeSansServant', navire: nomDe(ship) } };
  return { postes };
}

/** Mode BORDÉE (navire) : le bord qui porte est dérivé de la cible (`targetArc`) ; réticule si une pièce
 *  du bord porte ET la cible est à portée (`batteryBlock`, même mesure qu'au commit) ; son titre dit le bord, la distance
 *  et la bande de portée de chaque pièce. LDB 62 l.196-204 */
export function batteryAffordance(get: Get, active: Combatant, target: Combatant): HoverTargeting {
  if (campOf(target) === campOf(active) || isOutOfAction(target, catalogueDu(get()))) return { kind: 'none' };
  const block = batteryBlock(get, active, target);
  if ('refus' in block) return { kind: 'invalid', reason: block.reason };
  const s = get(), cat = catalogueDu(s);
  const side = targetArc(capEnCombat(s, active.id) ?? 'N', directionDesCorps(s.scene, corpsDe(active)!, corpsDe(target)!, cat));
  const crew = (s.battle?.combatants ?? []).filter((c) => active.crewIds?.includes(c.id));
  const abstrait = equipageAbstrait(get, active);
  const distance = distanceDeCombat(s.scene, active, target, cat, voileDuLieu(s, active));
  const bandes = new Set(block.postes.flatMap((poste) => {
    const portee = porteeDeLaPiece(active, poste, crew, abstrait, cat);
    const bande = portee === null ? null : rangeBandName(distance, portee, sceneMetresPerTile(s.scene), active, target, cat);
    return bande === null ? [] : [bande];
  }));
  const portee = [distanceEnMots(distance, echelleDe(s.scene)), ...bandes].join(', ');
  return { kind: 'ok', line: 'dashed', title: t('consigne.titre.bordee', { bord: t(`bord.${side}`), portee }), skill: t('fenetre.tirDeBatterie'), base: 0, mod: 0, dmg: null };
}

/** Le sort, ou l'une de ses options, peut-il viser un cadavre. LDB 42 l.110 ; CRB 067 l.93 ; HEPG 42 l.17 */
const peutViserLesMorts = (spell: Pick<EntreeDuDataset<'spells'>, 'target' | 'surincantation'>): boolean =>
  [spell.target, ...(spell.surincantation ?? []).flatMap((g) => (g.options ?? []).map((o) => o.valeursDuSort?.target))].some((target) => viseLesMorts({ target: target ?? null }));

/** Mode incantation : mêmes gates que castSpell (équipe → portée → LdV). */
export function castAffordance(get: Get, active: Combatant, target: Combatant): HoverTargeting {
  const s = get();
  const cat = catalogueDu(s);
  const spell = sortElu(s, active);
  if (!spell) return { kind: 'none' };
  const missile = isMagicMissile(spell);
  // Côté ciblable dérivé de l'EFFET du sort (spellAffinity), non du seul flag Projectile : un sort
  // offensif non-Projectile (Choc, Sommeil…) se cible sur l'ennemi, comme le tir.
  const aff = spellAffinity(spell, cat);
  // Inconscient, un combattant reste une cible, pour ses alliés comme pour ses ennemis. LDB 48 l.544 ; CRB 071 l.139
  const vif = !target.dead && !target.outOfRencontre;
  const enemyOk = vif && campOf(target) !== campOf(active);
  const allyOk = vif && campOf(target) === campOf(active);
  const mortOk = !!target.dead && peutViserLesMorts(spell);
  if (!mortOk && !(aff === 'ennemi' ? enemyOk : aff === 'allie' ? allyOk : enemyOk || allyOk))
    return { kind: 'none' };
  // Portée puis Ligne de Vue : la MÊME mesure que le clic et que `castSpell` (`castTargetBlock`) — une
  // 2ᵉ écriture ferait diverger ce que le survol montre de ce que le geste fait.
  const horsAtteinte = castTargetBlock(get, active, spell, target);
  if (horsAtteinte) return horsAtteinte.reason === 'cible-invalide' ? { kind: 'none' } : { kind: 'invalid', reason: horsAtteinte.reason };
  const pv = previewCast(s, { missile: toucheParLIncantation(spell) }, active, target, spell, null, cat);
  const dmg = missile ? missileDamage(spell, active, cat, target) : null;
  return {
    kind: 'ok',
    line: 'dashed',
    title: dataLabel(spell.label),
    skill: testSkillLabel(castInfo(spell), cat),
    base: pv.base,
    mod: pv.target - pv.base,
    // Dégâts d'un Projectile AVANT DR et Surincantation — parité arme (Force incluse).
    dmg: dmg ? degatsDuProjectile(active, dmg.damage, 0, 0, overcastSourceOf(spell), cat) : null,
  };
}

/**
 * Ce geste se résout-il par un Test d'ARME — donc par `previewAttack`, donc par une Difficulté de
 * combat composée (`LDB 14 l.89-94`) ?
 *
 * PRÉDICAT UNIQUE, consommé par le réticule (`attackAffordance`) ET par l'aperçu d'attaque de la
 * projection (`apercuDuPreview`, lu par `apercuDe`) : sans lui, chacun tenait SA liste de `targeting`,
 * et l'aperçu nommait une Difficulté d'arme là où le réticule se taisait (Empoignade, `LDB 14 l.159`).
 * Les gestes qui n'en sont PAS : servir une pièce (on rejoint une équipe),
 * zone (Souffle/Vomi/Langue/Regard), « Au contact » (Corps à corps opposé, `LDB 62 l.174`) et
 * Empoignade — tous des Tests dont la Difficulté ne se compose pas depuis une arme.
 */
export function gesteAuTestDArme(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, active: Combatant, target: Combatant, option: AttackOption): boolean {
  return option.targeting === 'melee' && !pieceQueLeClicSert(get, active, target);
}

/** La pièce de `target` que le clic d'`active` rejoint (`serveTargetPoste`) ; aucune sous une attaque qu'il a armée, qui la vise. AA 79 l.7 */
export function pieceQueLeClicSert(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, active: Combatant, target: Combatant): ShipPoste | undefined {
  const { battle, scene } = get();
  return battle && battle.selectedAttack === undefined ? serveTargetPoste(scene, active, target, battle.combatants, catalogueDu(get())) : undefined;
}

/**
 * L'aperçu d'attaque DU GESTE — SOURCE UNIQUE des deux choses qu'un geste combiné change par rapport
 * à une frappe sur place : l'attaquant est à sa case d'ARRIVÉE (`dest`), et l'arme est celle que
 * l'option ARMÉE épingle (`option.weaponUid`), ou l'arme synthétisée de sa gratuite (`option.freeManeuverId`,
 * même règle que `attackWeaponOf`), et l'Avantage qui lui RESTE une fois le coût du geste débité
 * (`avantageApresDepense`, le solde que `campSpend` pose au commit). Le réticule au survol et l'aperçu d'attaque de la projection
 * passent tous deux par ici — sinon ils annoncent deux armes, donc deux Difficultés, pour un seul clic.
 */
export function apercuDuGeste(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, active: Combatant, target: Combatant, option: AttackOption, dest?: Pt): AttackPreview {
  const weapon = (option.freeManeuverId ? armeDeLaGratuite(active, option.freeManeuverId, option.weaponUid, catalogueDu(get())) : null) ?? undefined;
  const attaquant = { ...active, ...(dest ? { pos: dest } : {}) };
  poserLElan(attaquant, avantageApresDepense(get, active, option.cost.advantage ?? 0));
  return previewAttack(get, attaquant, target, undefined, { weaponUid: option.weaponUid, weapon });
}

/** L'aperçu de l'attaque armée de l'actif sur le combattant `cible` — MÊME chemin que le réticule (option armée, arme
 *  épinglée), porté de `dest`. `undefined` sans attaque armée ou hors Test d'arme (`gesteAuTestDArme`). */
export function apercuSurLaCible(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, cible: string, dest?: Pt): AttackPreview | undefined {
  const s = get();
  const { battle } = s;
  const active = battle && activeCombatant(battle), target = battle && inBattleId(battle, cible);
  if (!active || !target) return undefined;
  const option = selectedAttackOption(s.scene, active, battle, catalogueDu(s));
  if (!option || !gesteAuTestDArme(get, active, target, option)) return undefined;
  return apercuDuGeste(get, active, target, option, dest);
}

/** L'aperçu d'attaque de l'aperçu tap-1 ARMÉ (`battle.preview`), de sa case d'arrivée ; `undefined` hors aperçu à cible. */
export function apercuDuPreview(get: Get<Jeu & Partial<CatalogueDeLaPartie>>): AttackPreview | undefined {
  const pv = get().battle?.preview;
  return pv && 'targetId' in pv ? apercuSurLaCible(get, pv.targetId, 'dest' in pv ? pv.dest : undefined) : undefined;
}

/** La ligne du couvert de la cible qu'un aperçu d'attaque applique (`attackEnv`), telle quelle ; `null` sans couvert. */
export const couvertDeLApercu = (p: AttackPreview): ModLine | null =>
  [...(p.difficultyParts ?? []), ...p.mods].find((m) => memeSource(m.ref, refDeRegle('cible-sous-couverture'))) ?? null;

/** Ce qui REFUSE l'attaque armée `option` de `active` sur `target` : le code que l'affordance rend en
 *  `invalid`, et la raison que le clic dit. */
export type RefusDAttaque = { reason: Extract<HoverTargeting, { kind: 'invalid' }>['reason']; raison: RaisonDuRefus };
