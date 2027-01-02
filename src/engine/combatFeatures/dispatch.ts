/**
 * Dispatcher PUR des capacités de TALENTS (LDB 10) : agrège les champs du registre par porteur
 * (niveau = `times` du talent) et expose des helpers typés consommés par combat.ts / combat/ /
 * rollFlowSpecs / store. Aucune mutation. Même patron que `engine/qualities/dispatch.ts`.
 */
import type {
  ActiveEffect,
  Combatant,
  EffectSource,
  LigneDeDR,
  LigneDeModificateur,
  LigneDeSource,
  RangeBandId,
  ReverseQuery,
  Weapon,
  CoverClass,
  ContexteDeTest,
} from '../types';
import { isShieldItem } from '../items/arme';
import { contexteTenu } from '../tests';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { libelleDeLaCible, refLabel } from '../../data/schemas/catalogue/libelles';
import { COVER_ORDER } from '../cover';
import { ligneDeRegle } from '../reglesChiffrees';
import { canStrikeFirst, coupsRestants, hasQuality, qualityIndice, resolveQualities } from '../qualities/dispatch';
import { weaponLoaded } from '../weaponLoad';
import { indiceDeRecharge } from '../crewedWeapon';
import { groupeAPoudre } from '../weaponGroup';
import { tailleCourante } from '../size';
import { groupeDeLArme } from '../../data/schemas/catalogue/objets';
import type { TrappingData } from '../../data/schemas/trappings.types';
import type { QualityRef } from '../../data/schemas/grammaire/reference';
import type { DiceSpec } from '../dice';
import { garanti } from '../../lib/garanti';
import type { CombatFeature, CombatFeatureCtx, CastingKind, GenreDeDeuxJets } from './types';
import { refCouvre, type RefDesignee } from '../../data/schemas/grammaire/ref';
import type { ModeDeTouche } from '../../data/schemas/grammaire/valeurs/combat';
import type { EcartDeStatut } from '../../data/schemas/grammaire/valeurs/recolte';
import type { RoleDansLaPoursuite } from '../../data/schemas/grammaire/valeurs/poursuite';
import { effectiveTalents, type PorteurDeTalents } from '../talentsPossedes';
import { featuresOf, levelSum } from './talents';
import { effetsAgissants, passifsPosesSur, traitsAgissants } from '../suspension';
import { groupMatch } from '../groups';
import { toBrass } from '../money';
import { viseLeTest } from '../talentsPossedes';
import { parcoursDonne } from '../careerSlots';

export { featuresOf } from './talents';

/** Famille d'incantation d'un Talent par son `id` STABLE (« magie-mineure », « beni ») via sa DONNÉE
 *  composée par le catalogue, ou undefined. */
export function castingKindOf(talentId: string, cat: Catalogue = catalogueDuProcessus()): CastingKind | undefined {
  return entreeDe('talents', talentId, cat)?.combat?.castingKind;
}

/** Domaine d'Arcane du lanceur (LDB 46) : la spécialisation du talent à `castingKind:'arcane'` (Magie des
 *  Arcanes — Métal, Bêtes…), ou le Domaine qu'il fixe (`combat.domain`), ou undefined. Source DONNÉE (`combat.castingKind`), consommée pour les
 *  exemptions d'armure, le domaine d'incantation, le Souffle de breathType. */
export function arcaneDomainOf(c: PorteurDeTalents, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  for (const t of effectiveTalents(c, cat)) if (t.spec && castingKindOf(t.talentId, cat) === 'arcane') return entreeDe('talents', t.talentId, cat)?.combat?.domain?.id ?? t.spec;
  return undefined;
}

/** `id` STABLE du Domaine d'Arcane du lanceur : la spec du Talent Magie des Arcanes EST un id de
 *  `domains.json`. Le RUNTIME en aval
 *  (breathType, attributs de Domaine) lit par `findDomainById`. undefined si pas de Domaine / non spécialisé. */
export function arcaneDomainIdOf(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return arcaneDomainOf(c, cat);
}

/** Domaine du Chaos du lanceur (EDOC 085-106) : la spécialisation du talent à `castingKind:'chaos'` (Magie du
 *  Chaos — Nurgle/Slaanesh/Tzeentch/Indivisible), ou undefined. Miroir d'`arcaneDomainOf` — source DONNÉE
 *  (`combat.castingKind`), consommée par tout Sort d'Arcanes du Chaos « se manifestant selon le Domaine »
 *  (Allure démoniaque : sélection de la colonne du Tableau des aspects démoniaques). Sans Talent Magie du
 *  Chaos → undefined (un Sort d'Arcanes du Chaos est réservé aux porteurs du Talent, EDOC 103 l.3-5). */
export function chaosDomainOf(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  for (const t of effectiveTalents(c, cat)) if (castingKindOf(t.talentId, cat) === 'chaos') return t.spec;
  return undefined;
}

/** Le sort relève-t-il de la Magie du Chaos : par sa famille, ou par son lanceur (`chaosDomainOf`). EDOC 103 l.3-5 */
export function estMagieDuChaos(spell: { famille?: string }, caster: Combatant | undefined, cat: Catalogue): boolean {
  return spell.famille === 'chaos' || (caster !== undefined && chaosDomainOf(caster, cat) !== undefined);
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

/** Pénalité de défense après une double frappe (LDB 10 l.769), celle de la capacité qui la porte ; 0 sans. */
export function dualStrikeDefensePenalty(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).find(({ def }) => def.dualStrikeDefense !== undefined)?.def.dualStrikeDefense ?? 0;
}

/** Le NI le plus haut d'un Sort que `c` incante en Action gratuite ; 0 sans la capacité. LDB 10 l.677 ; CRB 021 l.728 */
export function niDIncantationLibre(c: Combatant, cat: Catalogue): number {
  return featuresOf(c, cat).reduce((ni, { def }) => Math.max(ni, def.incantationLibre?.niMax ?? 0), 0);
}

/** Le Momentum que dépense cette incantation de `c`. CRB 021 l.728 */
export const momentumDIncantationLibre = (c: Combatant, cat: Catalogue): number =>
  Math.max(0, ...featuresOf(c, cat).map(({ def }) => def.incantationLibre?.momentum ?? 0));

/** Le porteur attaque de sa seconde arme sans dépenser le Momentum. CRB 021 l.232 */
export function secondeArmeSansMomentum(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.secondeArmeSansMomentum);
}

/** Le porteur fait-il du Test combiné de contexte `contexte` un Test simple de sa plus haute Compétence ? LDB 10 l.354 */
export function combineAuPlusHaut(c: Combatant, contexte: ContexteDeTest | undefined, cat: Catalogue): boolean {
  return contexte !== undefined && featuresOf(c, cat).some(({ def }) => def.combineAuPlusHaut === contexte);
}

/** Le porteur échange-t-il, à un Test combiné de contexte `contexte`, l'échec de la Compétence `ratee` contre celui de l'autre ? CRB 021 l.580 */
export function echangeDeLecture(c: Combatant, contexte: ContexteDeTest | undefined, ratee: RefDesignee | undefined, cat: Catalogue): boolean {
  return ratee !== undefined && featuresOf(c, cat).some(({ def: { echangeDeLecture: e } }) => e !== undefined && e.contexte === contexte && refCouvre(e.skill, ratee));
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

/** `c` sait-il se battre une arme dans chaque main ? LDB 10 l.763-769 ; CRB 021 l.230-232 */
export const manieDeuxArmes = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean =>
  secondeArmeSansMomentum(c, cat) || attackModesFor(c, cat).includes('dual-wield');

/** Les circonstances d'une attaque que lisent les Dégâts en plus (`degatsEnPlus`) et la Localisation visée
 *  (`localisationVisee`) : la Charge, la visée, et le solde d'Avantage du jet au-dessus de zéro. */
export type CirconstancesDuCoup = Partial<Record<'charge' | 'visee' | 'avantage', boolean>>;

/** Les Dégâts que les capacités de `c` ajoutent à cette attaque de `weapon`, chacun par niveau, à son canal, à son Groupe
 *  et dans sa circonstance (`degatsEnPlus`), moins ceux que son Indice compte déjà (`talentsInclus`). LDB 10 l.166, l.206,
 *  l.285, l.342 ; CRB 021 l.9, l.71, l.632, l.676 ; MyEdO/game#7793 */
export function talentDamageBonus(c: Parameters<typeof featuresOf>[0], weapon: Weapon, du: CirconstancesDuCoup, cat: Catalogue = catalogueDuProcessus()): number {
  const groupe = groupeDeLArme(weapon, cat);
  const inclus = ('talentsInclus' in weapon.damage && weapon.damage.talentsInclus) || 0;
  return featuresOf(c, cat).reduce((total, { def, ctx }) => (def.degatsEnPlus ?? []).reduce((n, d) => (
    d.canal === weapon.type && (!d.groupe || d.groupe.id === groupe) && (!d.circonstance || du[d.circonstance]) ? n + d.damage * ctx.level : n
  ), total), 0) - inclus;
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

/** La pénalité `mod` de la Localisation visée `location`, ce que les capacités de `c` en laissent au `canal`, dans la
 *  circonstance `du` (`localisationVisee`) ; nulle en mêlée à la Tête, quand l'arme `weapon` porte l'une des qualités que
 *  nomme un `ignoreCalledShotHead` de `c`, et contre la cible que vise son Sort (op `localisationVisee`). LDB 10 ; CRB 021 l.101, l.175 ; PDTC 27 l.63 */
export function penaliteDeLocalisationVisee(
  c: Combatant, mod: number, canal: Weapon['type'], location: string | undefined, weapon: Weapon, du: CirconstancesDuCoup, cat: Catalogue = catalogueDuProcessus(), cible?: Pick<Combatant, 'id'>,
): number {
  if (cible && passifsPosesSur(c).some((op) => op.op === 'localisationVisee' && op.cibleDuSort === cible.id)) return 0;
  const features = featuresOf(c, cat);
  if (canal === 'melee' && location === 'tete') {
    const qualites = new Set(resolveQualities(weapon, cat).map((r) => r.id));
    if (features.some(({ def }) => def.ignoreCalledShotHead?.some((id) => qualites.has(id)))) return 0;
  }
  return features.reduce((m, { def: { localisationVisee: v } }) => {
    if (v?.canal !== canal) return m;
    return v.dr === undefined || (v.sansPenaliteSi && du[v.sansPenaliteSi]) ? 0 : Math.max(m, v.dr);
  }, mod);
}

/** Les Défauts que `c` ignore en employant `arme` : ceux de cette arme comme ceux de l'armure qu'elle frappe, l'arme étant
 *  du canal et de l'un des Groupes que nomme la capacité, et portant l'Atout qu'elle exige (`defautsIgnores`). CRB 021 l.302, l.676 */
export function defautsIgnoresDe(c: Combatant, arme: Weapon, cat: Catalogue): string[] {
  const groupe = groupeDeLArme(arme, cat);
  return featuresOf(c, cat).flatMap(({ def }) => (def.defautsIgnores ?? [])
    .filter((d) => (!d.canal || d.canal === arme.type) && (!d.groupes || d.groupes.some((g) => g === groupe)) && (!d.avecAtout || hasQuality(arme, d.avecAtout.id, cat)))
    .map((d) => d.defaut.id));
}

/** Les Atouts que gagne une arme improvisée aux mains de `c`. CRB 021 l.640 */
export const qualitesDesImprovisees = (c: Combatant, cat: Catalogue): QualityRef['id'][] => featuresOf(c, cat).flatMap(({ def }) => def.qualitesDesImprovisees ?? []);

/** `c` se dégage-t-il de l'attaquant par une Esquive gagnée. CRB 021 l.616 */
export const esquiveDegage = (c: Combatant, cat: Catalogue): CombatFeature['esquiveDegage'] => featuresOf(c, cat).find(({ def }) => def.esquiveDegage)?.def.esquiveDegage;

/** Toute chute de `c` compte-t-elle comme délibérée. CRB 021 l.109 */
export const chuteToujoursDeliberee = (c: Combatant, cat: Catalogue): boolean => featuresOf(c, cat).some(({ def }) => def.chuteToujoursDeliberee);

/** Les règles chiffrées dont `c` ignore les lignes à l'arme `arme` : `reglesIgnorees` de ses Talents et Psychologies
 *  (`featuresOf`), et ceux de l'arme, sinon de son Groupe (`groupeDeLArme`). LDB 10 « Tireur d'élite », « Combattant en
 *  espace clos » ; LDB 62 l.74 ; LDB 62 l.101 ; CRB 021 l.336, l.588 ; CRB 086 l.198 */
export function reglesIgnorees(
  c: Combatant, arme: Pick<Weapon, 'trappingId' | 'weaponGroup' | 'subType'> | undefined, cat: Catalogue = catalogueDuProcessus(),
): ReadonlySet<NonNullable<CombatFeature['reglesIgnorees']>[number]> {
  const groupe = arme && entreeDe('weaponGroups', groupeDeLArme(arme, cat), cat);
  const deLArme = (arme && entreeDe('trappings', arme.trappingId, cat)?.reglesIgnorees) ?? (groupe?.kind === 'weapon' ? groupe.reglesIgnorees : undefined);
  return new Set([...featuresOf(c, cat).flatMap(({ def }) => def.reglesIgnorees ?? []), ...passifsPosesSur(c).flatMap((o) => (o.op === 'ignorerLesRegles' ? o.regles : [])), ...(deLArme ?? [])]);
}

/** À plus de combien de mètres de tout adversaire `c` se place avant la bataille, hors de sa vue (`infiltration`) ; `undefined` : il se place à son bord. MyEdO/game#5215 */
export const distanceDInfiltration = (c: Combatant, cat: Catalogue): number | undefined => featuresOf(c, cat).find(({ def }) => def.infiltration)?.def.infiltration?.distanceM;

/** Ce que pèse `c` dans l'effectif et les pertes de sa bande (`demiPerte`). MyEdO/game#5215 */
export const poidsDansLaBande = (c: Combatant, cat: Catalogue): number => (featuresOf(c, cat).some(({ def }) => def.demiPerte) ? 0.5 : 1);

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

/** Ce qui borne le Tir rapide de `c` à une attaque unique avant le Round (`attaqueAvantLeRound`) ; sans borne, `undefined`.
 *  CRB 021 l.254 */
export const attaqueAvantLeRoundDe = (c: Combatant, cat: Catalogue): CombatFeature['attaqueAvantLeRound'] =>
  featuresOf(c, cat).find(({ def }) => def.attaqueAvantLeRound)?.def.attaqueAvantLeRound;

/** Les armes dont `c` peut faire un Tir rapide : à distance et chargées, à l'Atout que borne `attaqueAvantLeRound`.
 *  LDB 11 l.103 ; CRB 021 l.254 */
export function armesDuTirRapide(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon[] {
  if (!tirRapideDe(c, cat)) return [];
  const qualite = attaqueAvantLeRoundDe(c, cat)?.quality.id;
  return c.weapons.filter((w) => w.type === 'distance' && weaponLoaded(c, w) && (qualite === undefined || hasQuality(w, qualite, cat)));
}

/** LDB 10 l.994 ; LDB 10 l.62 */
export function reloadDRBonus(c: Combatant, weapon: Weapon | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const blackpowder = !!weapon && groupeAPoudre(groupeDeLArme(weapon, cat), cat);
  return levelSum(c, (d) => d.reloadDR === 'all' || (d.reloadDR === 'blackpowder' && blackpowder), cat);
}

/** Les Actions que `porteur` dépense pour recharger `arme` (munition fusionnée) servie par `present` membres d'équipage.
 *  CRB 086 l.264-266, l.294-296 ; CRB 021 l.498 ; AA 79 l.11-16 (maison) */
export function actionsDeRecharge(porteur: Combatant, arme: Weapon, present: number | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const reduit = featuresOf(porteur, cat).some(({ def }) => def.reduitLaRecharge) ? 1 : 0;
  const repetee = coupsRestants(porteur, arme, cat) > 0 ? 1 : 0;
  return Math.max(0, indiceDeRecharge({ ...arme, reload: Math.max(0, (arme.reload ?? 0) - reduit) }, present, cat) - repetee);
}

/** Sprinter / Fuite ! (LDB 10) : +1 Mouvement en Course / en Fuite. */
export function runMovementBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).some(({ def }) => def.runBonus) ? 1 : 0;
}
/** Le bonus de Mouvement à la fuite que donnent les capacités de combat de `c`. */
export function fleeMovementBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).some(({ def }) => def.fleeBonus) ? 1 : 0;
}

/** `c` ne gagne aucun Brisé quand il choisit de Fuir. CRB 021 l.278 */
export function fuitSansBrise(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.fuiteSansBrise);
}

/** Le Désengagement réussi de `c` lui verse-t-il un Move de plus. CRB 021 l.278 */
export const verseUnMoveDeFuite = (c: Combatant, cat: Catalogue): boolean => featuresOf(c, cat).some(({ def }) => def.moveDeFuite);

/** `c` peut-il poursuivre l'adversaire qui se Désengage de lui. CRB 021 l.510 */
export const poursuitQuiSeDesengage = (c: Combatant, cat: Catalogue): boolean => featuresOf(c, cat).some(({ def }) => def.poursuitQuiSeDesengage);

/** Ce que les Talents de `c`, qui court par `mouvementPar` au rôle `role`, apportent à sa poursuite (`poursuite`) : les DR
 *  de ses Tests et son Mouvement de plus ; `surTerrain` dit si l'un des milieux de la spécialisation est celui de la
 *  course. AA 86 l.65 ; CRB 021 l.161, l.278, l.510, l.538, l.628, l.656 */
export function apportsDePoursuite(
  c: Combatant, course: { role: RoleDansLaPoursuite; mouvementPar: string; surTerrain: (milieux: readonly string[]) => boolean }, cat: Catalogue,
): { drs: LigneDeDR[]; mouvement: number } {
  const apports = effectiveTalents(c, cat).flatMap((t) => {
    const def = entreeDe('talents', t.talentId, cat);
    const apport = def?.combat?.poursuite;
    if (!apport || (apport.role && apport.role !== course.role) || (apport.mouvementPar && apport.mouvementPar.id !== course.mouvementPar)) return [];
    if (apport.surSonTerrain && !(t.spec && course.surTerrain(entreeDe('terrainsDElection', t.spec, cat)?.milieux ?? []))) return [];
    return [{ ...apport, ref: { category: 'talents' as const, id: t.talentId } }];
  });
  return {
    drs: apports.flatMap(({ dr, ref }) => (dr ? [{ label: libelleDeLaCible(ref, cat), dr, famille: 'jet' as const, ref }] : [])),
    mouvement: apports.reduce((n, a) => n + (a.movement ?? 0), 0),
  };
}

/** Porte-bouclier (LDB 10 l.968). Bouclier = `isShieldItem`. */
export function shieldAdvantageLevel(c: Combatant, parryWeapon: Weapon | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (!parryWeapon || !isShieldItem(parryWeapon)) return 0;
  return levelSum(c, (d) => !!d.shieldAdvantage, cat);
}

/** Réaction défensive à coût d'Avantages de réserve (Porte-Bouclier variante AA 86 l.79) : coût en
 *  Avantages (0 = capacité absente) de la réaction offerte quand on se défend au Bouclier. Bouclier requis
 *  (`isShieldItem`). GÉNÉRIQUE — tout talent effectif déclarant `advantageDefenseReaction`. */
export function shieldReactionCost(c: Combatant, parryWeapon: Weapon | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (!parryWeapon || !isShieldItem(parryWeapon)) return 0;
  for (const { def } of featuresOf(c, cat)) if (def.advantageDefenseReaction) return def.advantageDefenseReaction.avantage;
  return 0;
}

/** Les mètres dont la réaction au bouclier de `c` repousse l'adversaire ; `undefined` sans elle. AA 86 l.79 ; CRB 021 l.592 */
export const metresDeLaPoussee = (c: Combatant, cat: Catalogue): number | undefined => featuresOf(c, cat).find(({ def }) => def.advantageDefenseReaction)?.def.advantageDefenseReaction?.metres;

/** Contre-attaque sur un Test opposé de défense gagné en mêlée : `choisie` = le porteur peut la refuser ;
 *  `plafond` = nombre par Round (absent : sans plafond). */
export interface ContreSurDefense { choisie: boolean; plafond?: number }

/** Contre-attaque sur Test opposé de DÉFENSE gagné en mêlée — lue en DONNÉES (capacité GÉNÉRIQUE
 *  `counterOnDefenseWin`), arme de PARADE Rapide exigée par `counterRequiresFastParry`, déclaration et
 *  plafond par Niveau portés par `counterDeclaredPerLevel`. Une contre-attaque non déclarée prime.
 *  LDB 85 l.71 ; LDB 10 l.1033. */
export function contreSurDefenseGagnee(
  c: Combatant,
  parryWeapon: Weapon | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ContreSurDefense | null {
  const fast = canStrikeFirst(parryWeapon ? [parryWeapon] : [], cat);
  const porteuses: { cap: Pick<CombatFeature, 'counterOnDefenseWin' | 'counterRequiresFastParry' | 'counterDeclaredPerLevel'>; niveau: number }[] = [
    ...traitsAgissants(c).map((t) => ({ cap: entreeDe('traits', t.id, cat)?.capabilities ?? {}, niveau: 1 })),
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

/** Contre-attaques déjà portées ce Round quand le plafond est atteint, sinon `null`. LDB 10 l.1033. */
export function contresEpuisees(c: Combatant, contre: ContreSurDefense): number | null {
  const portees = c.ripostesThisRound ?? 0;
  return contre.plafond != null && portees >= contre.plafond ? portees : null;
}

/** Le porteur lance-t-il deux fois le dé `genre` pour garder l'un par ses capacités de combat ? MSRC 61 l.181 ; AA 86 l.57 */
export const capaciteDeDeuxJets = (c: Combatant, genre: GenreDeDeuxJets, cat: Catalogue): boolean =>
  featuresOf(c, cat).some(({ def }) => def.deuxJets?.includes(genre));

/** L'effet actif (op `critTwice`) qui fait lancer deux fois au porteur le dé `genre`. LDB 41 l.170 */
export const effetDeDeuxJets = (c: Combatant, genre: GenreDeDeuxJets): ActiveEffect | undefined =>
  effetsAgissants(c).find((e) => e.deuxJets?.includes(genre));

/** Le porteur lance-t-il deux fois le dé `genre` pour garder l'un, par ses capacités de combat ou un effet actif ?
 *  MSRC 61 l.181 ; LDB 41 l.170 */
export function lanceDeuxFois(c: Combatant, genre: GenreDeDeuxJets, cat: Catalogue = catalogueDuProcessus()): boolean {
  return capaciteDeDeuxJets(c, genre, cat) || effetDeDeuxJets(c, genre) !== undefined;
}

/** Les personnes que la Maîtrise du combat de `c` ajoute à son camp `camp` du Surnombre. LDB 10 l.761 ; CRB 021 l.137 */
export function outnumberCountBonus(c: Combatant, camp: NonNullable<CombatFeature['outnumberCount']>[number], cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d.outnumberCount?.includes(camp), cat);
}

/** Poids d'un combattant au décompte de domination de fin de Round (AA 84 l.43) : 1, ou 2 pour un porteur
 *  de Coude-à-coude en mode « Avantage de groupe » (AA 86 l.43, « compte comme deux combattants »). */
export function advantageTransferWeight(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).reduce((m, { def }) => Math.max(m, def.transferWeight ?? 1), 1);
}

/** Artilleur / Rechargement rapide — variante AA (AA 86 l.9) : recharger compte comme une Action
 *  Évaluer → +1 Avantage supplémentaire au rechargement. Lu par le flux de rechargement (mode groupe). */
export function reloadGrantsAssessAdvantage(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.reloadAssessAdvantage);
}

/** Cavalier émérite — variante AA (AA 86 l.25) : Taille considérée = celle de la monture contre la Peur/
 *  Terreur causée UNIQUEMENT par la Taille de l'adversaire. Lu par la résolution de peur montée. */
export function fearSizeAsMount(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.fearSizeAsMount);
}

/** `c` dirige-t-il l'Action de sa monture sans Test ni Action ? AA 67 l.15 */
export const dirigeSansAction = (c: Combatant, cat: Catalogue): boolean => featuresOf(c, cat).some(({ def }) => def.dirigeSansAction);

/** Coût d'Avantage d'une Retraite stratégique (Désengagement, mode groupe AA 84 l.36 : 2 Avantages) pour
 *  `c` : abaissé au `retreatCost` déclaré par un Talent (Impitoyable AA 86 l.71 → 1). Défaut 2. Lu par le
 *  Désengagement en mode « Avantage de groupe ». */
export function retreatAdvantageCost(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).reduce((m, { def }) => (def.retreatCost != null ? Math.min(m, def.retreatCost) : m), 2);
}

/** Impitoyable (LDB 10 l.589) : au Désengagement « Sacrifier l'Avantage », le porteur GARDE niveau
 *  Avantages au lieu de tomber à 0 (0 si le talent est absent). Mode Livre de base uniquement. */
export function keptAdvantageOnDisengage(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d.keepAdvantageOnDisengage, cat);
}

/** Impitoyable (LDB 10 l.589) : le porteur peut se Désengager en Sacrifiant l'Avantage même sans être
 *  strictement supérieur en Avantage à ses adversaires (Mode Livre de base). */
export function canDisengageWithLessAdvantage(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.disengageWithLessAdvantage);
}

/** Battement — variante AA (AA 86 l.17) : le combattant porte le Talent qui l'autorise à déclarer une manœuvre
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

/** Battre `c` est-il sans mérite pour un Échelon plus haut ? LDB 10 l.611 */
export const vaincuSansMerite = (c: Combatant, cat: Catalogue): boolean => featuresOf(c, cat).some(({ def }) => def.vaincuSansMerite);

/** De combien `c` déplace le jet inversé qui localise sa touche, par niveau de son Talent ; 0 sans lui. LDB 10 l.492 */
export function ecartDeLocalisation(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return featuresOf(c, cat).reduce((s, { def, ctx }) => s + (def.deplaceLaLocalisation ?? 0) * ctx.level, 0);
}

/** Les paliers du Désarmer que déclare un Talent de `c`. LDB 10 l.306 */
export const paliersDuDesarmer = (c: Combatant, cat: Catalogue): CombatFeature['desarmer'] => featuresOf(c, cat).find(({ def }) => def.desarmer)?.def.desarmer;

/** Le DR auquel la frappe de `c` en mode Désarmement désarme. CRB 021 l.195 */
export const drDuDesarmement = (c: Combatant, cat: Catalogue): number | undefined => featuresOf(c, cat).find(({ def }) => def.drDuDesarmement)?.def.drDuDesarmement;

/** Le dé de la distance, en pieds, où vole une arme que `c` désarme. LDB 10 l.306 ; CRB 021 l.195 */
export const volDeLArmeDesarmee = (c: Combatant, cat: Catalogue): DiceSpec =>
  garanti(featuresOf(c, cat).find(({ def }) => def.volDeLArmeDesarmee)?.def.volDeLArmeDesarmee, c.id, 'distance de l’arme désarmée');

/** La ruse d'un Talent (`CombatFeature.ruse`). */
export type RuseDuTalent = NonNullable<CombatFeature['ruse']>;

/** La ruse que le combattant déclare par l'action `action`, celle de son Talent ; `undefined` sans lui. LDB 10 l.95, l.362, l.451 ;
 *  CRB 021 l.199 */
export function ruseDe(c: Combatant, action: string, cat: Catalogue = catalogueDuProcessus()): (RuseDuTalent & { source: EffectSource }) | undefined {
  const trait = featuresOf(c, cat).find(({ def }) => def.ruse?.action.id === action);
  return trait?.def.ruse && { ...trait.def.ruse, source: trait.ctx.source };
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

/** Combien d'Avantages `c` garde de ceux qu'un ennemi lui fait perdre au contact du rang, un par niveau. LDB 10 l.277 */
export const avantagesGardes = (c: Combatant, cat: Catalogue): number => levelSum(c, (d) => !!d.gardeLAvantagePerdu, cat);

/** `c` transmet-il le Momentum au rang, et le reçoit-il. CRB 021 l.228 */
export function transmetLElanAuRang(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.transmetLElanAuRang);
}

/** Le porteur entre-t-il en Frénésie sans Test (`frenesieMaitrisee`). CRB 021 l.59 */
export function frenesieMaitrisee(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.frenesieMaitrisee);
}

/** Les États dont une capacité du catalogue ignore des pions (`pionsIgnores`). */
const etatsAuxPionsIgnores = memoParIdentite((cat: Catalogue): ReadonlySet<string> => new Set(
  [...collectionDuCatalogue('talents', cat), ...collectionDuCatalogue('psychologies', cat)]
    .flatMap(({ combat }): CombatFeature[] => (combat ? [combat, ...('parPrise' in combat ? combat.parPrise ?? [] : [])] : []))
    .flatMap((def) => (def.pionsIgnores ?? []).map((p) => p.etat.id)),
));

/** Les pions de l'État `etat` dont `c` ignore les pénalités, ou les effets de fin de Round (`pionsIgnores`).
 *  LDB 10 « Endurci » ; DPG 21 l.187 */
export function pionsIgnores(c: Combatant, etat: string, de: NonNullable<CombatFeature['pionsIgnores']>[number]['de'], cat: Catalogue): number {
  if (!etatsAuxPionsIgnores(cat).has(etat)) return 0;
  return featuresOf(c, cat).reduce((total, { def, ctx }) => (def.pionsIgnores ?? []).reduce((n, p) => (
    p.etat.id === etat && p.de === de ? n + (p.base ?? 0) + ctx.level : n
  ), total), 0);
}

/** Le couvert `cover` de `cible` contre l'arme `arme` d'`attaquant`, décalé des crans que leurs capacités lui donnent
 *  (`cransDeCouvert`) : ceux de la cible d'abord, puis ceux de l'attaquant. DPG 21 l.71, l.85 */
export function couvertSelonLesCapacites(cover: CoverClass, attaquant: Combatant, cible: Combatant, arme: Weapon, cat: Catalogue): CoverClass {
  const apres = (c: CoverClass, porteur: Combatant, cote: 'attaque' | 'defense'): CoverClass => featuresOf(porteur, cat)
    .flatMap(({ def }) => def.cransDeCouvert ?? [])
    .reduce<CoverClass>((classe, m) => (
      m.cote !== cote || classe === 'none' || (m.depuis && !m.depuis.some((d) => d === classe)) || (m.avecAtout && !hasQuality(arme, m.avecAtout.id, cat))
        ? classe : COVER_ORDER[Math.min(COVER_ORDER.length - 1, Math.max(0, COVER_ORDER.indexOf(classe) + m.crans))]
    ), c);
  return apres(apres(cover, cible, 'defense'), attaquant, 'attaque');
}

/** Les lignes que le couvert `couvert` de `cible` ajoute à l'attaque d'`attaquant` à l'arme `arme`, sur le canal de leur
 *  rangée ; aucune à qui en ignore la règle. LDB 14 l.72, l.81, l.86 ; DPG 21 l.71, l.85 ; CRB 021 l.588 ; CRB 036 l.159 */
export function lignesDuCouvert(couvert: CoverClass, attaquant: Combatant, cible: Combatant, arme: Weapon, cat: Catalogue): LigneDeModificateur[] {
  const cover = couvertSelonLesCapacites(couvert, attaquant, cible, arme, cat);
  if (cover === 'none' || reglesIgnorees(attaquant, arme, cat).has('cible-sous-couverture')) return [];
  const canal = arme.type === 'distance' ? 'distance' : 'melee';
  return ([cover, 'couvert-ou-a-terre'] as const).map((rangee) => ligneDeRegle('cible-sous-couverture', rangee, { canal }, cat))
    .filter((l): l is LigneDeModificateur => l !== null);
}

/** Les PA de plus que `c` entame de `arme`, par niveau de la capacité (`degatsDArmureEnPlus`). DPG 21 l.71 */
export const degatsDArmureEnPlus = (c: Combatant, arme: Weapon, cat: Catalogue): number =>
  levelSum(c, (d) => !!d.degatsDArmureEnPlus && hasQuality(arme, d.degatsDArmureEnPlus.avecAtout.id, cat), cat);

/** Les Atouts de `arme` dont `c` relève l'Indice, chacun à son nouvel Indice (`indiceDAtoutEnPlus`). DPG 21 l.179 */
export function atoutsRelevesDe(c: Combatant, arme: Weapon, cat: Catalogue): QualityRef[] {
  const groupe = groupeDeLArme(arme, cat);
  return featuresOf(c, cat).flatMap(({ def: { indiceDAtoutEnPlus: r }, ctx }) => {
    const indice = r && r.groupes.some((g) => g === groupe) ? qualityIndice(arme, r.atout.id, cat) : null;
    return r && indice != null ? [{ id: r.atout.id, value: indice + ctx.level }] : [];
  });
}

/** Ce que `c` ajoute au jet de Blessure critique d'un Coup Critique de `arme` (`severiteEnPlus`). DPG 21 l.109 */
export function severiteEnPlus(c: Combatant, arme: Weapon, cat: Catalogue): number {
  const groupe = groupeDeLArme(arme, cat);
  return featuresOf(c, cat).reduce((n, { def: { severiteEnPlus: s }, ctx }) => (s && s.groupe.id === groupe ? n + s.parNiveau * ctx.level : n), 0);
}

/** Les États de `c` sans effet sur une attaque, la sienne comme celle qui le vise. DPG 21 l.195 */
export const etatsSansEffetSurLAttaque = (c: Combatant, cat: Catalogue): ReadonlySet<string> =>
  new Set(featuresOf(c, cat).flatMap(({ def }) => def.etatsSansEffetSurLAttaque ?? []));

/** Ce qui évite la Surprise à `c`, chaque entrée à l'entité qui la donne (`contreLaSurprise`). LDB 10 l.471 ; LDB 11 l.17, l.168 */
export const recoursContreLaSurprise = (c: Combatant, cat: Catalogue): (NonNullable<CombatFeature['contreLaSurprise']> & { source: EffectSource })[] =>
  featuresOf(c, cat).flatMap(({ def, ctx }) => (def.contreLaSurprise ? [{ ...def.contreLaSurprise, source: ctx.source }] : []));

/** Les attaques d'en dessous que `c` surprend, chacune à l'entité qui la donne (`surprendreDEnDessous`). DPG 21 l.195 */
export const surprisesDEnDessous = (c: Combatant, cat: Catalogue): (NonNullable<CombatFeature['surprendreDEnDessous']> & { source: EffectSource })[] =>
  featuresOf(c, cat).flatMap(({ def, ctx }) => (def.surprendreDEnDessous ? [{ ...def.surprendreDEnDessous, source: ctx.source }] : []));

/** Le prix en Points de Chance du tourbillon de `c`, `undefined` sans la capacité. DPG 21 l.203 */
export const prixDuTourbillon = (c: Combatant, cat: Catalogue): number | undefined =>
  featuresOf(c, cat).find(({ def }) => def.tourbillon !== undefined)?.def.tourbillon;

/** Niveau GÉNÉRIQUE d'une capacité de combat booléenne, par clé (somme des niveaux des talents qui la
 *  portent). */
export function featureLevel(c: Combatant, key: keyof CombatFeature, cat: Catalogue = catalogueDuProcessus()): number {
  return levelSum(c, (d) => !!d[key], cat);
}

/** L'entité qui donne à `c` la capacité de combat `key`, `undefined` sans elle. */
export function sourceDeLaCapacite(c: Combatant, key: keyof CombatFeature, cat: Catalogue = catalogueDuProcessus()): EffectSource | undefined {
  return featuresOf(c, cat).find(({ def }) => def[key])?.ctx.source;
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

/** Effrayant : Indice de Peur du porteur, 0 sinon ; la somme des niveaux des capacités `causesFear`, ou le plus
 *  haut Indice chiffré (`peurChiffree`), celui de sa Taille effective s’il est dit. LDB 10 « Effrayant » ; CRB 021 l.290 */
export function talentFearIndice(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const taille = tailleCourante(c);
  const chiffres = featuresOf(c, cat).flatMap(({ def }) => (def.peurChiffree ? [def.peurChiffree.parTaille?.[taille] ?? def.peurChiffree.indice] : []));
  return Math.max(levelSum(c, (d) => !!d.causesFear, cat), ...chiffres);
}

/** La source de la capacité `champ` de `c` qui nomme la Compétence testée `teste`. CRB 021 l.97, l.608 */
export function capaciteSurLaCompetence(
  c: Combatant, champ: 'relanceAdverseSurDouble' | 'doubleLeProgresEtendu', teste: RefDesignee | undefined, cat: Catalogue = catalogueDuProcessus(),
): CombatFeatureCtx['source'] | undefined {
  return teste && featuresOf(c, cat).find(({ def }) => def[champ]?.some((s) => refCouvre(s, teste)))?.ctx.source;
}

/** Un Talent de `c` le tient-il au-dessus, en `mesure`, de qui est des Groupes `devant` ? LDB 10 l.824 ; CRB 021 l.440 */
export function auDessusDe(c: Combatant, mesure: EcartDeStatut, devant: readonly string[], cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def: { auDessusDesAutres: tenu } }) => tenu?.mesure === mesure && !tenu.sauf.some((g) => groupMatch(g, devant, cat)));
}

/** La source d'Avantage du Talent de `c` qui l'introduit auprès d'un Échelon supérieur à un Test de `competence`.
 *  CRB 021 l.672 */
export function introduitAupres(c: Combatant, competence: string, cat: Catalogue = catalogueDuProcessus()): LigneDeSource | undefined {
  const id = featuresOf(c, cat).find(({ def }) => def.aupresDUnEchelonSuperieur?.some((s) => s === competence))?.ctx.source.id;
  return id === undefined ? undefined : { label: refLabel('talents', { id }, undefined, cat), sens: 'avantage', cause: `talents/${id}`, famille: 'jet', ref: { category: 'talents', id } };
}

/** Le Talent que doit donner le parcours d'une Carrière neuve de `c`, quand aucun autre des siens ne lève l'exigence de
 *  celui qui la pose, et que la Carrière `careerId` ne donne pas. CRB 021 l.171, l.374 */
export function parcoursManquant(c: Combatant, careerId: string, cat: Catalogue = catalogueDuProcessus()): { id: string } | undefined {
  const siennes = featuresOf(c, cat);
  return siennes.find(({ def: { entreeEnCarriere }, ctx }) => entreeEnCarriere?.parcoursAvec && !parcoursDonne(careerId, entreeEnCarriere.parcoursAvec.id, cat)
    && !siennes.some(({ def }) => def.entreeEnCarriere?.leve?.some((id) => id === ctx.source.id)))?.def.entreeEnCarriere?.parcoursAvec;
}

/** Un Talent de `c` lui fait-il compter la Carrière `careerId` de la Classe de la sienne ? CRB 021 l.440 */
export const carriereDeSaClasse = (c: Combatant, careerId: string, cat: Catalogue = catalogueDuProcessus()): boolean =>
  featuresOf(c, cat).some(({ def }) => def.entreeEnCarriere?.memeClasse?.some((id) => id === careerId));

/** Les PX que coûte toute Augmentation de la Compétence `skill` de `c`, si un de ses Talents en fixe le prix. CRB 021 l.382 */
export const prixFixeDUneAugmentation = (c: Combatant, skill: RefDesignee, cat: Catalogue = catalogueDuProcessus()): number | undefined =>
  featuresOf(c, cat).find(({ def }) => def.augmentationsA && viseLeTest(def.augmentationsA, { skill }, cat))?.def.augmentationsA?.px;

/** Le Test qui rapporte un gain de Carrière : la Carrière qui le vaut, son issue, et le Talent dont `c` a pris la voie. */
export interface GainDeCarriere { carriere: string | undefined; reussi: boolean; parTalent?: string }

/** Les Talents de `c` qui lui ouvrent d'autres Compétences que celle de son gain de Carrière. CRB 021 l.236, l.576 */
export const voiesDeGainParTalent = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): { talent: string; competences: readonly string[] }[] =>
  featuresOf(c, cat).flatMap(({ def, ctx }) => (def.revenus?.par ? [{ talent: ctx.source.id, competences: def.revenus.par }] : []));

/** Le gain de Carrière `brass`, en sous de cuivre, tel que les Talents de `c` l'ajustent à l'issue de son Test : multiplié,
 *  puis accru, jamais où il ne rapporte rien. CRB 021 l.169, l.238, l.736 */
export function gainAjusteParLesTalents(c: Combatant, brass: number, gain: GainDeCarriere, cat: Catalogue = catalogueDuProcessus()): number {
  const ajustements = featuresOf(c, cat).flatMap(({ def: { revenus }, ctx }) => {
    if (!revenus || (revenus.par && gain.parTalent !== ctx.source.id)) return [];
    if (revenus.parcoursAvec && !(gain.carriere && parcoursDonne(gain.carriere, revenus.parcoursAvec.id, cat))) return [];
    const { couronnes = 0, couronnesParNiveau = 0, facteur } = revenus[gain.reussi ? 'reussite' : 'echec'] ?? {};
    return { facteur, couronnes: couronnes + couronnesParNiveau * ctx.level };
  });
  const multiplie = ajustements.reduce((n, { facteur = 1 }) => n * facteur, brass);
  return multiplie > 0 ? multiplie + toBrass({ gold: ajustements.reduce((n, { couronnes }) => n + couronnes, 0), silver: 0, brass: 0 }) : 0;
}

type OuvragesDUnTalent = Pick<NonNullable<CombatFeature['concoction']>, 'metiers' | 'groupes'>;
type ConcoctionDUnTalent = NonNullable<CombatFeature['concoction']>;

/** Les ouvrages `vises` par un Talent comptent-ils `ouvrage` (absent : à choisir), fait par le Métier `metier` ?
 *  CRB 021 l.149, l.482 */
export const talentViseLOuvrage = ({ metiers, groupes }: OuvragesDUnTalent, metier: RefDesignee, ouvrage: TrappingData | undefined, cat: Catalogue = catalogueDuProcessus()): boolean =>
  metiers.some((m) => refCouvre(m, metier)) && (!ouvrage || !groupes || groupes.some((g) => g === groupeDeLArme(ouvrage, cat)));

/** Doses de plus que `c` tire de l'ouvrage `ouvrage` fait par son Métier `metier`. CRB 021 l.482 */
export const dosesEnPlusDeLOuvrage = (c: Combatant, metier: RefDesignee, ouvrage: TrappingData, cat: Catalogue = catalogueDuProcessus()): number =>
  featuresOf(c, cat).reduce((n, { def: { dosesEnPlus }, ctx }) => n + (dosesEnPlus && talentViseLOuvrage(dosesEnPlus, metier, ouvrage, cat) ? dosesEnPlus.doses * ctx.level : 0), 0);

/** Les Talents de `c` qui lui font mener des ouvrages sans atelier, et lesquels. CRB 021 l.149 */
export const concoctionsDe = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): { talent: string; ouvrages: ConcoctionDUnTalent }[] =>
  featuresOf(c, cat).flatMap(({ def, ctx }) => (def.concoction ? [{ talent: ctx.source.id, ouvrages: def.concoction }] : []));

/** Les marins que valent `equipage` à l'équipage minimum d'une coque sur sa voie `voie`. CRB 021 l.452, l.732 */
export const brasDeLEquipage = (equipage: readonly Combatant[], voie: string | undefined, cat: Catalogue = catalogueDuProcessus()): number =>
  equipage.reduce((n, c) => n + (featuresOf(c, cat).some(({ def }) => def.compteDoubleDansLEquipage && def.compteDoubleDansLEquipage.id === voie) ? 2 : 1), 0);

/** Négociateur : LDB 10 l.814 ; appliqué par `engine/bargain`. */
export function hasBargainBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.bargainBonus);
}

/** Ce que multiplie `c` du nombre de personnes qu'il influence par la Compétence `par`. LDB 10 l.417-438, l.862-880 */
export const multiplicateurDAuditoire = (c: Combatant, par: string, cat: Catalogue): number =>
  Math.max(1, ...featuresOf(c, cat).flatMap(({ def: { auditoire }, ctx }) => (auditoire?.par.id === par ? [auditoire.fois[ctx.level - 1] ?? Infinity] : [])));

/** Ce que multiplie de la Sociabilité de `c` la cause qu'il défend devant l'auditoire de son Talent ; 1 sans. LDB 10 l.457 */
export const sociabiliteDeSaCause = (c: Combatant, par: string, cat: Catalogue): number => {
  const siennes = featuresOf(c, cat);
  return siennes.some(({ def }) => def.auditoire?.par.id === par) ? Math.max(1, ...siennes.map(({ def }) => def.sociabiliteDeSaCause ?? 1)) : 1;
};

/** Suborneur : la part d'un pot-de-vin que paie `c`, en pour cent. LDB 11 l.63 */
export const partDuPotDeVin = (c: Combatant, cat: Catalogue): number =>
  Math.min(100, ...featuresOf(c, cat).flatMap(({ def: { partDuPotDeVin: p }, ctx }) => (p ? [p[Math.min(ctx.level, p.length) - 1]] : [])));

/** Inversion d'un Test RATÉ de la Compétence `q.skill` (Sociable → Ragot, Pharmacologie →
 *  Métier (Apothicaire)…), dans le contexte que le Talent déclare (Pilote, Pansement de fortune) : renvoie le plafond de DR éventuel (`capDR`), `null` si aucun talent ne
 *  s'applique. Réf STRUCTURÉE par id. LDB 10. */
export function talentReverseFailed(c: Combatant, q: ReverseQuery, cat: Catalogue = catalogueDuProcessus()): { capDR?: number; libre?: true } | null {
  const teste = q.skill;
  if (!teste) return null;
  for (const { def } of featuresOf(c, cat)) {
    const rf = def.reverseFailed;
    if (!rf || (rf.contexte != null && !contexteTenu(rf.contexte, q, cat))) continue;
    if (rf.skills.some((s) => refCouvre(s, teste))) return { capDR: rf.capDR, ...(rf.libre ? { libre: true as const } : {}) };
  }
  return null;
}

/** Cœur PUR de `traitEncumbranceFactor` — le plus grand `encumbranceFactor` porté l'emporte (JAMAIS
 *  cumulatif : une seule Taille de capacité à la fois). Exporté pour un test direct sans dépendance au
 *  catalogue de traits. */
export function maxEncumbranceFactor(capabilities: { encumbranceFactor?: number }[]): number {
  return capabilities.reduce((f, d) => (d.encumbranceFactor ? Math.max(f, d.encumbranceFactor) : f), 1);
}

/** Encombrement portable ×N (ADE II 12 l.106, folio 31) : facteur MULTIPLICATIF sur (Bonus de Force +
 *  Bonus d'Endurance), porté par le Trait RACIAL (`capabilities.encumbranceFactor`, Ogre) — composé par
 *  `items.maxEncumbrance`. 1 = aucune capacité de ce type (aucun effet sur `maxEncumbrance`). */
export function traitEncumbranceFactor(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return maxEncumbranceFactor(traitsAgissants(c).map((t) => ({
    encumbranceFactor: entreeDe('traits', t.id, cat)?.capabilities?.encumbranceFactor,
  })));
}

/** Chirurgie (LDB 10) : le combattant peut opérer (mode de soin chirurgical). Remplace `talentId === 'chirurgie'`. */
export function hasSurgery(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.surgery);
}

/** Commandant d'équipe (AA 86 l.29-35) : le combattant porte le Talent qui l'autorise à diriger une
 *  équipe d'artillerie (Arme d'équipe) à portée de voix. Lu par l'affordance + la substitution de score. */
export function hasCommandTeam(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(c, cat).some(({ def }) => def.commandTeam);
}

/** Chansons de marin CONNUES du combattant (MDG 39 l.36 : « Chaque fois qu'un Personnage achète un
 *  nouveau niveau dans ce Talent, il apprend une nouvelle chanson ») — les SPECS de ses acquisitions du
 *  Talent à `seaShanty` (ids de `sea-shanties.json`, résolus en `SeaShantyData` par `findSeaShantyById`). */
export function knownShanties(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  const out: string[] = [];
  for (const { def, ctx } of featuresOf(c, cat)) if (def.seaShanty && ctx.spec) out.push(ctx.spec);
  return out;
}
