/**
 * LA DÉFENSE d'un combattant : ses lignes de contexte (`defenseEnv`), la ligne de son jet (`ligneDeDefense`), la meilleure
 * de ses réactions (`bestDefenseMode`, `defenseAuTir`), et les Compétences dont il peut se défendre (`competencesDeDefense`).
 */
import { catalogueDu } from '../engine/catalogueDu';
import { refKey } from '../engine/careerSlots';
import { reglesIgnorees } from '../engine/combatFeatures/dispatch';
import {
  defaultParryWeapon, defenseTargetMods, defenseTestOf, defenseValue, defenseValueModParts, ESQUIVE,
  type ContexteDeDefense, type DefenseMode, type LignesDeDefense, type ModeDeDefenseArmee, type SubstitutionJetee,
} from '../engine/combat';
import { effetActif, isOutOfAction } from '../engine/conditions';
import { EFFET_BATTU } from '../engine/effetsActifs';
import { meleeReachRank } from '../engine/engagement';
import { REACH_IDS } from '../engine/items';
import { sansEsquive } from '../engine/jambes';
import { incantationArcane, knowsCastingSkill } from '../engine/magic';
import { armeContreLeTir, bestRangedDefense, meilleureDefense } from '../engine/meilleureDefense';
import { lignesDuTestALObjet } from '../engine/qualities/dispatch';
import { ligneDeRegle, ligneParSeuil } from '../engine/reglesChiffrees';
import { campOf } from '../engine/relations';
import { sizeGap } from '../engine/size';
import { combatSubstitute } from '../engine/skillCombatApps';
import { isBestial } from '../engine/traits/dispatch';
import type { Combatant, Weapon } from '../engine/types';
import { regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { sceneMetresPerTile } from '../geometry/grid';
import { garanti } from '../lib/garanti';
import { bouclierDuBinomeEnJeu } from './combat/surnombre';
import type { BattleState, Jeu } from './etat';
import { rollLine, type RollLineParts } from './ligneDeJet';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { estUnEspaceClos } from './monde/path';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { terrainSousLeCorps } from './monde/spawn';
import { terrainEntree } from './monde/terrain';
import { mountedDodgeMods } from './mount';
import { groupesDesPresents } from './personneChoisie';
import { eclairagePourLePorteur } from './visionState';
/**
 * Le combat VU AVEC l'attaquant à la position qu'il OCCUPERA au moment de frapper.
 *
 * Un geste combiné (Charge, rejoindre-puis-attaquer) s'aperçoit depuis sa case d'ARRIVÉE : les
 * appelants passent un attaquant `{ ...actif, pos: destination }`. Or l'environnement du Test se lit
 * sur `battle.combatants` — Surnombre (`LDB 14 l.110`), Empoignade, occupants de la Ligne de Vue, monture :
 * sans substitution, l'attaquant y reste à sa case de DÉPART et ne se compte pas au contact de sa
 * propre cible, si bien que l'aperçu annonce un palier que le jet contredit (mesuré 2026-08-23,
 * #1411 P2-D : survol « Intermédiaire (+0) », modale « Accessible (+20) »).
 *
 * Substitution PAR ID, à l'identité près : quand l'attaquant EST déjà l'objet du combat, le `battle`
 * repart tel quel (aucune copie, aucun changement de comportement pour les appelants sur place).
 */
export function withAttackerAt(battle: BattleState, attacker: Combatant): BattleState {
  const i = battle.combatants.findIndex((c) => c.id === attacker.id);
  if (i < 0 || battle.combatants[i] === attacker) return battle;
  const combatants = battle.combatants.slice();
  combatants[i] = attacker;
  return { ...battle, combatants };
}

/** Environnement de défense — SOURCE UNIQUE des lignes de contexte du jet de défense de `defenseur`, par mode,
 *  symétrique d'`attackEnv` : l'aperçu et le jet les lisent, l'attente (`PendingAttack`, `PendingDefense`) les fige à
 *  sa création ; le réglage de l'arme de parade (`armeDeParade`, celle que le jet lira) les recalcule. Esquive : la monture
 *  (`mountedDodgeMods`) et le sol profond sous le défenseur. Parade : `attaquant` dans le noir pour le défenseur
 *  (`eclairagePourLePorteur` sous le champ de lumière de l'attaque), les rangées de `cible-dissimulee` au canal
 *  du Corps à corps, contre la mêlée comme contre le tir ; l'espace clos du pareur à l'Allonge de `armeDeParade` ; la
 *  rangée de `defense-contre-les-grosses-creatures` à l'écart de Taille, hors Nuée. Sans attaquant (Désengagement),
 *  l'Esquive seule. PUR.
 *  LDB 14 l.74, l.79, l.82, l.184 ; LDB 85 l.253, l.370 ; CRB 024 l.31 ; CRB 036 l.72-74, l.151 ; CRB 115 l.230, l.308 */
export function defenseEnv(s: Jeu & Partial<CatalogueDeLaPartie>, defenseur: Combatant, attaquant: Combatant | undefined, armeDeParade: Weapon | undefined): LignesDeDefense {
  const cat = catalogueDu(s);
  const caseDuDefenseur = defenseur.pos ?? s.partyPos;
  // Le sol sous le défenseur (`terrains.json › difficulte`) : LDB 14 l.82.
  const sol = s.scene ? terrainEntree(terrainSousLeCorps(s.scene, caseDuDefenseur, cat), cat)?.difficulte : undefined;
  const esquive = [
    ...mountedDodgeMods(defenseur, cat),
    ...(sol === 'profond' ? [ligneDeRegle('neige-eau-terrain-difficile', 'esquive-en-terrain-profond', undefined, cat)].filter((l) => l !== null) : []),
  ];
  if (!attaquant) return { parade: [], esquive };
  const enBataille = s.battle && withAttackerAt(s.battle, attaquant);
  const eclairage = eclairagePourLePorteur({ ...s, battle: enBataille ?? null }, defenseur, caseDuDefenseur, attaquant.pos ?? caseDuDefenseur, cat);
  const noir = eclairage === 'noir'
    ? (['combat-rapproche-dans-le-noir', 'obscurite'] as const).map((cle) => ligneDeRegle('cible-dissimulee', cle, { canal: 'melee' }, cat))
    : [];
  const rang = meleeReachRank(armeDeParade);
  const clos = rang !== null && rang > REACH_IDS.indexOf('moyenne') && !reglesIgnorees(defenseur, armeDeParade, cat).has('espace-clos') && estUnEspaceClos(s.scene!, caseDuDefenseur, cat)
    ? [ligneDeRegle('espace-clos', 'parade-allonge-superieure', { canal: 'melee' }, cat)]
    : [];
  const plusGrand = attaquant.swarm || defenseur.swarm ? null : ligneParSeuil('defense-contre-les-grosses-creatures', sizeGap(attaquant.size, defenseur.size, cat), cat);
  const deLArme = lignesDuTestALObjet(armeDeParade, () => groupesDesPresents(s, defenseur), cat); // ADE II 04 l.168
  const sansAllonge = reglesIgnorees(attaquant, undefined, cat).has('allonge-longueur-d-arme'); // CRB 021 l.336
  return { parade: [...noir, ...clos, plusGrand, ...deLArme].filter((l) => l !== null), esquive, ...(sansAllonge ? { sansAllonge } : {}) };
}

/** La ligne ENTIÈRE du jet de défense `mode` avant le dé, valeur et cible comprises : ce que le défenseur lit de sa
 *  propre réaction. Montée comme `rollMeleeDefender` la jette (valeur `defenseValue`, nommée en base NUE et
 *  `defenseValueModParts`, modificateurs qui font la cible `defenseTargetMods`, LDB 13 l.118), par le monteur canonique en mode plafonné. `sub` : la Compétence
 *  substituée (LDB 09 l.207, l.287). */
export function ligneDeDefense(
  defender: Combatant,
  ctx: ContexteDeDefense & { mode: DefenseMode; sub?: SubstitutionJetee },
  cat: Catalogue,
): RollLineParts {
  const { mods, modsDR, sources } = defenseTargetMods(defender, ctx.mode, ctx.defenseEnv, ctx.parryWeapon, ctx.vsWeapon, cat, ctx.sub?.skillId);
  return {
    ...rollLine({
      difficulty: 'intermediaire', // LDB 13 l.118
      valeur: defenseValue(defender, ctx.mode, ctx.parryWeapon, ctx.sub?.base, cat), dansLaValeur: defenseValueModParts(defender, ctx.mode, ctx.parryWeapon, cat), valeurEtrangere: true,
      surLaCible: mods, surLeDR: modsDR, plafond: 'difficultes', sources,
    }, cat),
    ...(ctx.mode === 'parade' ? { combat: true as const } : {}), // CRB 036 l.72-74
  };
}

/** La réaction de `defender` à une Melee Attack jouée contre `contre` (`ContexteDeDefense`) : la meilleure de celles qu'il a
 *  (`meilleureDefense`), l'Esquive seule quand il ne pare pas (`esquiveSeule`). LDB 13 l.161-167 */
export function bestDefenseMode(defender: Combatant, cat: Catalogue, contre: ContexteDeDefense): ModeDeDefenseArmee {
  if (sansEsquive(defender)) return 'parade';
  if (esquiveSeule(defender, cat)) return 'esquive';
  return garanti(meilleureDefense(defender, ['parade', 'esquive'], contre, cat), defender.id, 'défense');
}

/** Ce contre quoi `defenseur` se défend du coup de mêlée ou de la manœuvre de `attaquant` : son arme de parade, l'arme
 *  `arme` qui le frappe, et ses lignes de contexte (`defenseEnv`). */
export function contexteEnMelee(s: Jeu & Partial<CatalogueDeLaPartie>, defenseur: Combatant, attaquant: Combatant, arme: Weapon | undefined): ContexteDeDefense & { defenseEnv: LignesDeDefense } {
  const parryWeapon = defaultParryWeapon(defenseur, catalogueDu(s));
  return { parryWeapon, vsWeapon: arme, defenseEnv: defenseEnv(s, defenseur, attaquant, parryWeapon) };
}

/** La défense de `cible` contre le tir de `arme` par `attaquant`, à `distance` cases (`bestRangedDefense`), `undefined`
 *  sans opposition, et ses lignes de contexte à l'arme qui parera. LDB 13 l.135 ; LDB 14 l.40-44, l.79, l.184 ; CRB 024 l.31 */
export function defenseAuTir(
  s: Jeu & Partial<CatalogueDeLaPartie>, attaquant: Combatant, cible: Combatant, arme: Weapon, distance: number,
): { meilleure: ReturnType<typeof bestRangedDefense>; lignes: LignesDeDefense } {
  const cat = catalogueDu(s);
  const lignes = defenseEnv(s, cible, attaquant, armeContreLeTir(cible, cat));
  const meilleure = bestRangedDefense(
    objetDuNarratif(s.campaignNarratif, cat), attaquant, cible, arme, distance, true, sceneMetresPerTile(s.scene), bouclierDuBinomeEnJeu(s, cible, cat), cat, lignes);
  return { meilleure, lignes };
}

/** `defender` ne s'oppose à une Melee Attack que par l'Esquive : Bestial, ou battu. LDB 85 l.59 ; CRB 115 l.23 ; CRB 021 l.63 */
export const esquiveSeule = (defender: Combatant, cat: Catalogue): boolean => isBestial(defender.traits, cat) || !!effetActif(defender, EFFET_BATTU);

/** La clé de la Compétence de sa meilleure défense, hors de toute attaque : la posture prise sans la désigner. */
export function cleDeLaMeilleureDefense(c: Combatant, cat: Catalogue): string | undefined {
  const { skill } = defenseTestOf(c, bestDefenseMode(c, cat, {}), undefined, undefined, cat);
  return skill && refKey(skill.id, skill.spec);
}

/** Les Compétences dont `c` peut se défendre sur le champ, chacune une fois : la Parade de l'arme principale puis de chaque
 *  arme de mêlée tenue, l'Esquive, la Compétence sociale qu'un adversaire lui ouvre, et la Langue du Contresort ; aucune
 *  quand la règle `combat-sur-la-defensive` est éteinte.
 *  LDB 13 l.108-110, l.161-167 ; LDB 09 l.207, l.287 ; CRB 034 l.43-45 ; LDB 46 l.156-162 */
export function competencesDeDefense(battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue): RefDesignee[] {
  if (!regleActive('combat-sur-la-defensive', cat)) return [];
  const parantes = esquiveSeule(c, cat) ? [] : [undefined, ...c.weapons.filter((w) => w.type === 'melee')];
  const incantation = incantationArcane().skill;
  const refs: RefDesignee[] = [
    ...parantes.flatMap((w) => defenseTestOf(c, 'parade', w, undefined, cat).skill ?? []),
    ...(sansEsquive(c) ? [] : [ESQUIVE]),
    ...battle.combatants.filter((x) => campOf(x) !== campOf(c) && !isOutOfAction(x, cat)).map((x) => combatSubstitute(c, x, 'defense', cat)).flatMap((sub) => (sub ? [{ id: sub.skillId }] : [])),
    ...(knowsCastingSkill(c, incantation, cat) ? [incantation] : []),
  ];
  return [...new Map(refs.map((r) => [refKey(r.id, r.spec), { id: r.id, ...(r.spec ? { spec: r.spec } : {}) }])).values()];
}
