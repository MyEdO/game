/**
 * Dispatcher PUR des capacités de TALENTS (LDB 10) : agrège les champs du registre par porteur
 * (niveau = `times` du talent) et expose des helpers typés consommés par combat.ts / combatFlow /
 * rollFlowSpecs / store. Aucune mutation. Même patron que `engine/qualities/dispatch.ts`.
 */
import type { Combatant, EffectSource, RangeBandId, ReverseQuery, Weapon } from '../types';
import { isShieldItem } from '../items';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { canStrikeFirst, coupsRestants, resolveQualities } from '../qualities/dispatch';
import { weaponLoaded } from '../weaponLoad';
import { indiceDeRecharge } from '../crewedWeapon';
import { groupeAPoudre } from '../weaponGroup';
import { effectiveSize } from '../size';
import { groupeDeLArme } from '../../data/schemas/catalogue/objets';
import type { CombatFeature, CombatFeatureCtx, CastingKind, GenreDeDeuxJets } from './types';
import { refCouvre } from '../../data/schemas/grammaire/ref';
import type { ModeDeTouche } from '../../data/schemas/grammaire/valeurs';
import { effectiveTalents } from '../talentEffects';
import { featuresOf, levelSum } from './talents';

export { featuresOf } from './talents';

/** Famille d'incantation d'un Talent par son `id` STABLE (« magie-mineure », « beni ») via sa DONNÉE
 *  composée par le catalogue, ou undefined. */
export function castingKindOf(talentId: string, cat: Catalogue = catalogueDuProcessus()): CastingKind | undefined {
  return entreeDe('talents', talentId, cat)?.combat?.castingKind;
}

/** Domaine d'Arcane du lanceur (LDB 46) : la spécialisation du talent à `castingKind:'arcane'` (Magie des
 *  Arcanes — Métal, Bêtes…), ou undefined. Source DONNÉE (`combat.castingKind`), consommée pour les
 *  exemptions d'armure, le domaine d'incantation, le Souffle de breathType. */
export function arcaneDomainOf(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  for (const t of effectiveTalents(c, cat)) if (castingKindOf(t.talentId, cat) === 'arcane') return t.spec;
  return undefined;
}

/** `id` STABLE du Domaine d'Arcane du lanceur : la spec du Talent Magie des Arcanes EST un id de
 *  `domains.json`. Le RUNTIME en aval
 *  (breathType, attributs de Domaine) lit par `findDomainById`. undefined si pas de Domaine / non spécialisé. */
export function arcaneDomainIdOf(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return arcaneDomainOf(c, cat);
}

/** Domaine du Chaos du lanceur (EDOC 13) : la spécialisation du talent à `castingKind:'chaos'` (Magie du
 *  Chaos — Nurgle/Slaanesh/Tzeentch/Indivisible), ou undefined. Miroir d'`arcaneDomainOf` — source DONNÉE
 *  (`combat.castingKind`), consommée par tout Sort d'Arcanes du Chaos « se manifestant selon le Domaine »
 *  (Allure démoniaque : sélection de la colonne du Tableau des aspects démoniaques). Sans Talent Magie du
 *  Chaos → undefined (un Sort d'Arcanes du Chaos est réservé aux porteurs du Talent, EDOC 13 l.264-266). */
export function chaosDomainOf(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  for (const t of effectiveTalents(c, cat)) if (castingKindOf(t.talentId, cat) === 'chaos') return t.spec;
  return undefined;
}

/** LDB 14 l.78. LDB 10 l.50 */
export function offHandPenalty(c: Combatant, base: number, cat: Catalogue = catalogueDuProcessus()): number {
  let pen = base;
  for (const { def, ctx } of featuresOf(c, cat)) {
    if (def.offHandPenalty) {
      const { perLevel, zeroAt } = def.offHandPenalty;
      pen = ctx.level >= zeroAt ? 0 : Math.min(0, pen + perLevel * ctx.level);
    }
  }
  return pen;
}

/** Pénalité de défense après une double frappe (LDB 10 l.773), celle de la capacité qui la porte ; 0 sans. */
export function dualStrikeDefensePenalty(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).find(({ def }) => def.dualStrikeDefense !== undefined)?.def.dualStrikeDefense ?? 0;
}

/** Le porteur attaque de sa seconde arme sans dépenser le Momentum. CRB 021 l.232 */
export function secondeArmeSansMomentum(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.secondeArmeSansMomentum);
}

/** Les racines d'apparence des armes qui gagnent la Parade quand le porteur combat à deux armes. CRB 021 l.232 */
export function formesParantesADeuxArmes(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  return featuresOf(c, cat).flatMap(({ def }) => def.paradeADeuxArmes ?? []);
}

/** Modes d'attaque conférés par les capacités du combattant (ex. 'dual-wield' via Maniement de deux armes). */
export function attackModesFor(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  const out: string[] = [];
  for (const { def } of featuresOf(c, cat)) if (def.attackModes) out.push(...def.attackModes);
  return out;
}

/** Bonus de Dégâts des talents pour CETTE attaque : Coup puissant (mêlée), Tir précis (distance),
 *  Combat déloyal (Bagarre), Charge berserk/Déterminé (en Charge). LDB 10. */
export function talentDamageBonus(c: Combatant, weapon: Weapon, charged: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  const melee = weapon.type === 'melee';
  const brawl = melee && weapon.subType === 'bagarre'; // Groupe « Bagarre » (id)
  return (
    (melee ? levelSum(c, (d) => !!d.meleeDamageBonus, cat) : levelSum(c, (d) => !!d.rangedDamageBonus, cat)) +
    (brawl ? levelSum(c, (d) => !!d.brawlDamageBonus, cat) : 0) +
    (charged && melee ? levelSum(c, (d) => !!d.chargeDamageBonus, cat) : 0)
  );
}

/** Tueur (LDB 10) : Bonus de Force = Bonus d'Endurance de la cible s'il est plus élevé. */
export function isSlayer(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.slayer);
}

/** Robuste (LDB 10) : réduit tous les Dégâts subis de niveau (min 1 Blessure — plancher déjà garanti). */
export function talentDamageReduction(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d.damageReduction, cat);
}

/** Frappe blessante (LDB 10) : +niveau Blessures quand on inflige une Blessure Critique. */
export function talentCritExtraWounds(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d.critExtraWounds, cat);
}

/** Tir sûr (LDB 10) : PA de la cible ignorés au tir (niveau). */
export function talentRangedAPIgnore(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d.rangedAPIgnore, cat);
}

/** La pénalité de Localisation visée est-elle annulée ? À distance, par `ignoreCalledShotRanged` ; en mêlée à la Tête,
 *  quand l'arme `weapon` porte l'une des qualités que nomme un `ignoreCalledShotHead` de `c`. LDB 10 */
export function ignoresCalledShotPenalty(
  c: Combatant,
  kind: 'melee' | 'distance',
  location: string | null | undefined,
  weapon: Weapon,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  if (kind === 'distance') return featuresOf(c, cat).some(({ def }) => def.ignoreCalledShotRanged);
  if (location !== 'tete') return false;
  const qualites = new Set(resolveQualities(weapon, cat).map((r) => r.id));
  return featuresOf(c, cat).some(({ def }) => def.ignoreCalledShotHead?.some((id) => qualites.has(id)));
}

/** Les règles chiffrées dont `c` ignore les lignes à l'arme `arme` : `reglesIgnorees` de ses Talents et Psychologies
 *  (`featuresOf`), et ceux de l'arme, sinon de son Groupe (`groupeDeLArme`). LDB 10 « Tireur d'élite », « Combattant en
 *  espace clos » ; LDB 62 l.74 ; LDB 62 l.101 ; CRB 086 l.198 */
export function reglesIgnorees(
  c: Combatant, arme: Pick<Weapon, 'trappingId' | 'weaponGroup' | 'subType'> | undefined, cat: Catalogue = catalogueDuProcessus(),
): ReadonlySet<NonNullable<CombatFeature['reglesIgnorees']>[number]> {
  const groupe = arme && entreeDe('weaponGroups', groupeDeLArme(arme, cat), cat);
  const deLArme = (arme && entreeDe('trappings', arme.trappingId, cat)?.reglesIgnorees) ?? (groupe?.kind === 'weapon' ? groupe.reglesIgnorees : undefined);
  return new Set([...featuresOf(c, cat).flatMap(({ def }) => def.reglesIgnorees ?? []), ...(deLArme ?? [])]);
}

/** Tireur embusqué (LDB 10) : ajuste le modificateur `mod` de la bande de portée `band`. */
export function sniperRangeAdjust(c: Combatant, band: RangeBandId, mod: number, cat: Catalogue = catalogueDuProcessus()): number {
  if (mod >= 0 || !featuresOf(c, cat).some(({ def }) => def.sniper)) return mod;
  if (band === 'longue') return 0;
  return Math.ceil(mod / 2);
}

/** Combat instinctif (LDB 10) : +10 × niveau à l'Initiative de combat. */
export function talentInitiativeBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return 10 * levelSum(c, (d) => !!d.initiativeBonus, cat);
}

/** Tir rapide (LDB 10) : la capacité de pré-emption d'initiative à distance de `c` (`strikeFirstRanged`), le talent
 *  qui la lui confère et son niveau ; aucune sans elle. */
export const tirRapideDe = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): CombatFeatureCtx | undefined =>
  featuresOf(c, cat).find(({ def }) => def.strikeFirstRanged)?.ctx;

/** Tir rapide (LDB 10) : pré-emption d'initiative gratuite avec une arme à distance CHARGÉE. */
export function canPreemptRanged(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!tirRapideDe(c, cat)) return false;
  return c.weapons.some((w) => w.type === 'distance' && weaponLoaded(c, w));
}

/** LDB 10 l.998 ; LDB 10 l.62 */
export function reloadDRBonus(c: Combatant, weapon: Weapon | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const blackpowder = !!weapon && groupeAPoudre(groupeDeLArme(weapon, cat), cat);
  return levelSum(c, (d) => d.reloadDR === 'all' || (d.reloadDR === 'blackpowder' && blackpowder), cat);
}

/** Les Actions que `porteur` dépense pour recharger `arme` (munition fusionnée) servie par `present` membres d'équipage.
 *  CRB 086 l.264-266, l.294-296 ; CRB 021 l.498 ; AA 10 l.236-241 (maison) */
export function actionsDeRecharge(porteur: Combatant, arme: Weapon, present: number | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const reduit = featuresOf(porteur, cat).some(({ def }) => def.reduitLaRecharge) ? 1 : 0;
  const repetee = coupsRestants(porteur, arme, cat) > 0 ? 1 : 0;
  return Math.max(0, indiceDeRecharge({ ...arme, reload: Math.max(0, (arme.reload ?? 0) - reduit) }, present, cat) - repetee);
}

/** Sprinter / Fuite ! (LDB 10) : +1 Mouvement en Course / en Fuite. */
export function runMovementBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).some(({ def }) => def.runBonus) ? 1 : 0;
}
export function fleeMovementBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).some(({ def }) => def.fleeBonus) ? 1 : 0;
}

/** Fuite ! variante AA 13 l.68 : +1 Mouvement pour la Cible d'une Poursuite (0 sans la capacité). GÉNÉRIQUE : tout
 *  talent effectif déclarant `pursuitTargetBonus`. */
export function pursuitTargetMovementBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).some(({ def }) => def.pursuitTargetBonus) ? 1 : 0;
}

/** Porte-bouclier (LDB 10 l.972). Bouclier = `isShieldItem`. */
export function shieldAdvantageLevel(c: Combatant, parryWeapon: Weapon | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (!parryWeapon || !isShieldItem(parryWeapon)) return 0;
  return levelSum(c, (d) => !!d.shieldAdvantage, cat);
}

/** Réaction défensive à coût d'Avantages de réserve (Porte-Bouclier variante AA 13 l.84) : coût en
 *  Avantages (0 = capacité absente) de la réaction offerte quand on se défend au Bouclier. Bouclier requis
 *  (`isShieldItem`). GÉNÉRIQUE — tout talent effectif déclarant `advantageDefenseReaction`. */
export function shieldReactionCost(c: Combatant, parryWeapon: Weapon | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (!parryWeapon || !isShieldItem(parryWeapon)) return 0;
  for (const { def } of featuresOf(c, cat)) if (def.advantageDefenseReaction) return def.advantageDefenseReaction.avantage;
  return 0;
}

/** Contre-attaque sur un Test opposé de défense gagné en mêlée : `choisie` = le porteur peut la refuser ;
 *  `plafond` = nombre par Round (absent : sans plafond). */
export interface ContreSurDefense { choisie: boolean; plafond?: number }

/** Contre-attaque sur Test opposé de DÉFENSE gagné en mêlée — lue en DONNÉES (capacité GÉNÉRIQUE
 *  `counterOnDefenseWin`), arme de PARADE Rapide exigée par `counterRequiresFastParry`, déclaration et
 *  plafond par Niveau portés par `counterDeclaredPerLevel`. Une contre-attaque non déclarée prime.
 *  LDB 85 l.71 ; LDB 10 l.1037. */
export function contreSurDefenseGagnee(
  c: Combatant,
  parryWeapon: Weapon | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ContreSurDefense | null {
  const fast = canStrikeFirst(parryWeapon ? [parryWeapon] : [], cat);
  const porteuses: { cap: Pick<CombatFeature, 'counterOnDefenseWin' | 'counterRequiresFastParry' | 'counterDeclaredPerLevel'>; niveau: number }[] = [
    ...(c.traits ?? []).map((t) => ({ cap: entreeDe('traits', t.id, cat)?.capabilities ?? {}, niveau: 1 })),
    ...featuresOf(c, cat).map(({ def, ctx }) => ({ cap: def, niveau: ctx.level })),
  ];
  let plafond = 0;
  for (const { cap, niveau } of porteuses) {
    if (!cap.counterOnDefenseWin || (cap.counterRequiresFastParry && !fast)) continue;
    if (!cap.counterDeclaredPerLevel) return { choisie: false };
    plafond += niveau;
  }
  return plafond > 0 ? { choisie: true, plafond } : null;
}

/** Contre-attaques déjà portées ce Round quand le plafond est atteint, sinon `null`. LDB 10 l.1037. */
export function contresEpuisees(c: Combatant, contre: ContreSurDefense): number | null {
  const portees = c.ripostesThisRound ?? 0;
  return contre.plafond != null && portees >= contre.plafond ? portees : null;
}

/** L'entité qui fait voler à `c` TOUS les Avantages adverses au lieu de +1 sur un opposé gagné, `undefined` sans elle.
 *  LDB 10 (Renversement) */
export function sourceDuVolDeTousLesAvantages(c: Combatant, cat: Catalogue = catalogueDuProcessus()): EffectSource | undefined {
  return featuresOf(c, cat).find(({ def }) => def.stealAdvantage)?.ctx.source;
}

/** Frappe blessante — variante « Nouveaux talents et talents mis à jour » (AA 13 l.57) : porte-t-il la
 *  capacité PERMANENTE « deux lancers, garde le préféré » sur le tableau de Blessures Critiques ? Même
 *  drapeau conceptuel que `hasActiveFlag(c, 'critRollTwice')` (Bénédiction de Sauvagerie, LDB 41,
 *  temporaire) — les deux sources s'ORent au point de résolution du Critique (`combatFlow.ts`). */
export function hasCritRollTwiceTalent(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.critRollTwice);
}

/** Le porteur lance-t-il deux fois le dé `genre` pour garder l'un ? MSRC 17 l.307 */
export function lanceDeuxFois(c: Combatant, genre: GenreDeDeuxJets, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.deuxJets?.includes(genre));
}

/** Les personnes que la Maîtrise du combat de `c` ajoute à son camp `camp` du Surnombre. LDB 10 l.765 ; CRB 021 l.137 */
export function outnumberCountBonus(c: Combatant, camp: NonNullable<CombatFeature['outnumberCount']>[number], cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d.outnumberCount?.includes(camp), cat);
}

/** L'entité qui fait prendre à `c` 1 Avantage dans la réserve adverse (variante « Avantage de groupe » du Renversement),
 *  `undefined` sans elle. AA 13 l.92-98 */
export function sourceDuVolDUnAvantage(c: Combatant, cat: Catalogue = catalogueDuProcessus()): EffectSource | undefined {
  return featuresOf(c, cat).find(({ def }) => def.stealOne)?.ctx.source;
}


/** Poids d'un combattant au décompte de domination de fin de Round (AA 11 l.44) : 1, ou 2 pour un porteur
 *  de Coude-à-coude en mode « Avantage de groupe » (l.4387, « compte comme deux combattants »). */
export function advantageTransferWeight(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).reduce((m, { def }) => Math.max(m, def.transferWeight ?? 1), 1);
}

/** Artilleur / Rechargement rapide — variante AA (l.4353/4434) : recharger compte comme une Action
 *  Évaluer → +1 Avantage supplémentaire au rechargement. Lu par le flux de rechargement (mode groupe). */
export function reloadGrantsAssessAdvantage(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.reloadAssessAdvantage);
}

/** Cavalier émérite — variante AA (l.4369) : Taille considérée = celle de la monture contre la Peur/
 *  Terreur causée UNIQUEMENT par la Taille de l'adversaire. Lu par la résolution de peur montée. */
export function fearSizeAsMount(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.fearSizeAsMount);
}

/** Coût d'Avantage d'une Retraite stratégique (Désengagement, mode groupe AA 11 l.37 : 2 Avantages) pour
 *  `c` : abaissé au `retreatCost` déclaré par un Talent (Impitoyable AA 13 l.74 → 1). Défaut 2. Lu par le
 *  Désengagement en mode « Avantage de groupe ». */
export function retreatAdvantageCost(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).reduce((m, { def }) => (def.retreatCost != null ? Math.min(m, def.retreatCost) : m), 2);
}

/** Impitoyable (LDB 10 l.591) : au Désengagement « Sacrifier l'Avantage », le porteur GARDE niveau
 *  Avantages au lieu de tomber à 0 (0 si le talent est absent). Mode Livre de base uniquement. */
export function keptAdvantageOnDisengage(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d.keepAdvantageOnDisengage, cat);
}

/** Impitoyable (LDB 10 l.591) : le porteur peut se Désengager en Sacrifiant l'Avantage même sans être
 *  strictement supérieur en Avantage à ses adversaires (Mode Livre de base). */
export function canDisengageWithLessAdvantage(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.disengageWithLessAdvantage);
}

/** Battement — variante AA (l.4361) : le combattant porte le Talent qui l'autorise à déclarer une manœuvre
 *  de Battement (Action, Test de Corps à corps NON opposé retirant de l'Avantage à la réserve adverse). */
export function hasBattement(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.battement);
}

/** Le combattant porte-t-il un Talent qui lui fait armer le mode de touche `mode`. CRB 021 l.63 */
export function armeLeModeDeTouche(c: Combatant, mode: ModeDeTouche, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.armeLeModeDeTouche === mode);
}

/** Le combattant porte-t-il un Talent qui lui fait déclarer le Test opposé du Désarmer. LDB 10 l.306 */
export function hasDesarmer(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.desarmer);
}

/** Le Distraire d'un Talent (`CombatFeature.distraire`). */
export type DistraireDuTalent = NonNullable<CombatFeature['distraire']>;

/** Le Distraire que le combattant déclare, celui de son Talent ; `undefined` sans lui. LDB 10 l.364 ; CRB 021 l.199 */
export function distraireDe(c: Combatant, cat: Catalogue = catalogueDuProcessus()): DistraireDuTalent | undefined {
  return featuresOf(c, cat).find(({ def }) => def.distraire)?.def.distraire;
}

/** La Compétence en laquelle la cible d'une Melee Attack de `c` défend quand il la feinte ; `undefined` sans Talent.
 *  CRB 021 l.262 */
export function feinteDe(c: Combatant, cat: Catalogue = catalogueDuProcessus()): NonNullable<CombatFeature['feinte']> | undefined {
  return featuresOf(c, cat).find(({ def }) => def.feinte)?.def.feinte;
}

/** `c` couvre-t-il le désengagement de ses alliés. CRB 021 l.228 */
export function couvreLeDesengagement(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.couvreLeDesengagement);
}

/** `c` transmet-il le Momentum au rang, et le reçoit-il. CRB 021 l.228 */
export function transmetLElanAuRang(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.transmetLElanAuRang);
}

/** Cœur vaillant (LDB 10) : récupération du Brisé même Engagé. */
export function hasBraveheart(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.braveheart);
}

/** Le porteur entre-t-il en Frénésie sans Test (`frenesieMaitrisee`). CRB 021 l.59 */
export function frenesieMaitrisee(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.frenesieMaitrisee);
}

/** Endurci (LDB 10) : PB d'Hémorragique ignorés (niveau). */
export function bleedIgnoreLevel(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d.bleedIgnore, cat);
}

/** Niveau GÉNÉRIQUE d'une capacité de combat booléenne, par clé (somme des niveaux des talents qui la
 *  portent). Permet à la DONNÉE (un État qui déclare `stacksReducedBy: '<clé>'`) de lire une capacité
 *  sans la coder en dur — ex. Hémorragique réduit par Endurci (`bleedIgnore`). */
export function featureLevel(c: Combatant, key: keyof CombatFeature, cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d[key], cat);
}

/** Agrège les capacités de combat BOOLÉENNES de `c` en `Record<clé, niveau>` (somme des niveaux des
 *  features qui portent le drapeau) — vue éditable lue par la Condition `capability` (Cœur vaillant
 *  `braveheart`…). Champs non-booléens (offHandPenalty/reloadDR/attackModes) ignorés. */
export function aggregateCapabilities(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { def, ctx } of featuresOf(c, cat))
    for (const [k, v] of Object.entries(def)) if (v === true) out[k] = (out[k] ?? 0) + ctx.level;
  return out;
}

/** Harmonisation aethyrique (LDB 10) : pas d'Imparfaite sur un double RÉUSSI de Focalisation. */
export function hasFocusHarmony(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.focusNoMiscastOnDouble);
}

/** Diction instinctive (LDB 10) : pas d'Imparfaite sur un double RÉUSSI de Langue (Magick). */
export function hasInstinctiveDiction(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.castNoMiscastOnDouble);
}

/** Effrayant : Indice de Peur du porteur, 0 sinon ; la somme des niveaux des capacités `causesFear`, ou le plus
 *  haut Indice chiffré (`peurChiffree`), celui de sa Taille effective s’il est dit. LDB 10 « Effrayant » ; CRB 021 l.290 */
export function talentFearIndice(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const taille = effectiveSize(c.size);
  const chiffres = featuresOf(c, cat).flatMap(({ def }) => (def.peurChiffree ? [def.peurChiffree.parTaille?.[taille] ?? def.peurChiffree.indice] : []));
  return Math.max(levelSum(c, (d) => !!d.causesFear, cat), ...chiffres);
}

/** Négociateur : LDB 10 l.818 ; appliqué par `engine/bargain`. */
export function hasBargainBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.bargainBonus);
}

/** Inversion d'un Test RATÉ de la Compétence `q.skill` (Sociable → Ragot, Pharmacologie →
 *  Métier (Apothicaire)…), dans le contexte que le Talent déclare (Pilote, Pansement de fortune) : renvoie le plafond de DR éventuel (`capDR`), `null` si aucun talent ne
 *  s'applique. Réf STRUCTURÉE par id. LDB 10. */
export function talentReverseFailed(c: Combatant, q: ReverseQuery, cat: Catalogue = catalogueDuProcessus()): { capDR?: number } | null {
  const teste = q.skill;
  if (!teste) return null;
  for (const { def } of featuresOf(c, cat)) {
    const rf = def.reverseFailed;
    if (!rf || (rf.contexte != null && rf.contexte !== q.contexte)) continue;
    if (rf.skills.some((s) => refCouvre(s, teste))) return { capDR: rf.capDR };
  }
  return null;
}

/** Costaud (LDB 10) : limite d'Encombrement +2 × niveau. Remplace le check `talentId === 'costaud'`. */
export function talentEncumbranceBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return 2 * levelSum(c, (d) => !!d.encumbranceBonus, cat);
}

/** Cœur PUR de `traitEncumbranceFactor` — le plus grand `encumbranceFactor` porté l'emporte (JAMAIS
 *  cumulatif : une seule Taille de capacité à la fois). Exporté pour un test direct sans dépendance au
 *  catalogue de traits. */
export function maxEncumbranceFactor(capabilities: { encumbranceFactor?: number }[]): number {
  return capabilities.reduce((f, d) => (d.encumbranceFactor ? Math.max(f, d.encumbranceFactor) : f), 1);
}

/** Encombrement portable ×N (ADE II 2 l.751, folio 31) : facteur MULTIPLICATIF sur (Bonus de Force +
 *  Bonus d'Endurance), porté par le Trait RACIAL (`capabilities.encumbranceFactor`, Ogre) — composé par
 *  `items.maxEncumbrance`. 1 = aucune capacité de ce type (aucun effet sur `maxEncumbrance`). */
export function traitEncumbranceFactor(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return maxEncumbranceFactor((c.traits ?? []).map((t) => ({
    encumbranceFactor: entreeDe('traits', t.id, cat)?.capabilities?.encumbranceFactor,
  })));
}

/** Chirurgie (LDB 10) : le combattant peut opérer (mode de soin chirurgical). Remplace `talentId === 'chirurgie'`. */
export function hasSurgery(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.surgery);
}

/** CRB 021 l.680 */
export function soinAuxUnites(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.soinAuxUnites);
}

/** Commandant d'équipe (AA 13 l.29-35) : le combattant porte le Talent qui l'autorise à diriger une
 *  équipe d'artillerie (Arme d'équipe) à portée de voix. Lu par l'affordance + la substitution de score. */
export function hasCommandTeam(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.commandTeam);
}

/** Chansons de marin CONNUES du combattant (MDG 09 l.36 : « Chaque fois qu'un Personnage achète un
 *  nouveau niveau dans ce Talent, il apprend une nouvelle chanson ») — les SPECS de ses acquisitions du
 *  Talent à `seaShanty` (ids de `sea-shanties.json`, résolus en `SeaShantyData` par `findSeaShantyById`). */
export function knownShanties(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  const out: string[] = [];
  for (const { def, ctx } of featuresOf(c, cat)) if (def.seaShanty && ctx.spec) out.push(ctx.spec);
  return out;
}
