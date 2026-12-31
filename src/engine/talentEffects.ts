/**
 * Effets des Talents qui influencent la création / les attributs — PILOTÉS PAR LES DONNÉES :
 * chaque talent de talents.json porte `passive: OpPassive[]` (charMod/moveMod/attrMod/grantCareerSkill/
 * grantCareerTalent…), posés par l'extraction des livres ; un supplément qui ajoute un talent étiqueté
 * pareil est couvert sans code, par le vocabulaire `GameOp` unifié (aucun champ bespoke).
 *
 * Sémantique des passifs de Caractéristique (clés STABLES, ≠ libellés — multilangue ; descriptions LDB 10) :
 *  - `charMod{characteristic,mod:5}` : « Vous gagnez un bonus permanent de +5 à votre Caractéristique X de
 *    départ (ne compte pas comme des Augmentations) » — Guerrier né, Tireur de précision, Très fort,
 *    Très résistant, Vivacité, Réflexes foudroyants, Doigts de fée, Perspicace, Imperturbable, Affable ;
 *  - `attrMod{attr:'wounds',mod:{bonusOf:'endurance'}}` (Dur à cuire) : « autant de Points de Blessure
 *    supplémentaires que votre Bonus d'Endurance » — recalculé si le BE augmente, par acquisition ;
 *  - `attrMod{attr:'fortune',mod:1}` (Chanceux) : « maximum de Points de Chance = Points de Destin + niveaux » ;
 *  - `attrMod{attr:'resolve',mod:1}` (Obstiné) : « Ajoutez votre niveau au maximum de votre réserve » ;
 *  - `moveMod{mod:1}` (Véloce) : « Vous gagnez +1 à votre Attribut de Mouvement » ;
 *  - Âme pure (seuil de Corruption +niveau) : via `combat.corruptionThreshold` (combatFeatures/talents,
 *    `talentFormule`).
 *
 * `grantCareerSkill` (op) : « Ajoutez la Compétence X à n'importe quelle Carrière que vous entamez.
 * Si la Compétence est déjà incluse dans votre Carrière, vous pouvez à la place acheter la Compétence
 * pour 5 PX de moins par Augmentation » — Maître artisan (Métier), Oreille absolue
 * (Divertissement (Chant)), Sorcier ! (Langue (Magick)), Voyageur aguerri (Savoir (Région)),
 * Artiste (Art). Son analogue `grantCareerTalent` ajoute un TALENT à toute carrière (Flagellant → Frénésie).
 *
 * Costaud (Encombrement) est déjà appliqué par items.maxEncumbrance ; Petit/Massif (Taille)
 * par l'espèce. Les autres talents (combat, social…) sont hors périmètre.
 */
import type { z } from 'zod';
import type { Combatant, CharKey, TalentInstance } from './types';
import type { OpPassive, GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { reserveVarieeSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { ChampDeReserve, FaitDeReserve } from './faits';
import { campOf } from './relations';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { modeleDe, type ChampsDesReserves } from './modeleDeProgression';
import { wildcardSpecs, inCareerStatus, refKey, parseRefKey, type CareerSlot, type InCareerStatus } from './careerSlots';
import type { RefASpecialisation, RefDesignee } from '../data/schemas/grammaire/ref';
import { opsDuPorteur, passiveMods, sommeAttrMods } from './trauma';
import { memeSpecialisation } from '../data/schemas/grammaire/ref';
import { effetsAgissants, passifsPosesSur } from './suspension';
import { fixerLesSortsOfferts, retenirLeSort } from './grimoire';

export {
  effectiveTalents,
  talentPassiveMods,
  traitsPortes,
  talentsOctroyes,
} from './talentsPossedes';

/**
 * Caractéristique « +5 de départ » conférée par un talent (clé courte), sinon null, par `id`.
 * Lit le premier `charMod{characteristic, mod}` dont `characteristic` est une CharKey dans `passive` du talent.
 */
export function talentCharBonusById(talentId: string, cat: Catalogue = catalogueDuProcessus()): CharKey | null {
  for (const op of entreeDe('talents', talentId, cat)?.passive ?? []) {
    if (op.op === 'charMod') return op.characteristic;
  }
  return null;
}

/**
 * Applique l'effet d'acquisition d'un Talent (création OU achat PX) — mute le héros. Référence
 * STRUCTURÉE : `talentId` STABLE + `spec` concret (cult de « Béni » : « Sigmar »…).
 * Le +5 Caractéristique et le +1 Mouvement sont des PASSIFS CONTINUS de `passive: OpPassive[]` (charMod/moveMod),
 * lus par le collecteur `passiveMods`.
 * Les Blessures suivent le Talent à la réconciliation (`blessuresReconciliees`) ; Chance et Détermination
 * sont recalculées par l'appelant (fortuneMax / resolveMax).
 */
export function applyTalentAcquisition(hero: Combatant, talentId: string, spec: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): void {
  fixerLesSortsOfferts(hero, { id: talentId, spec }, cat);
  // LDB 10 l.105-109 ; LDB 41 l.5 ; ADE3 53 l.13
  if (entreeDe('talents', talentId, cat)?.specsSource === 'cultBlessings' && spec) {
    const dieu = entreeDe('gods', spec, cat);
    for (const id of dieu?.prieresAuChoix ? [] : dieu?.blessings ?? []) {
      const benediction = entreeDe('spells', id, cat);
      if (benediction) retenirLeSort(hero, benediction, undefined, cat);
    }
  }
}

/** `applyTalentAcquisition` de chaque Talent du porteur, une fois par acquisition (`times`) : assemblage
 *  d'un héros (`assemblerLeHeros`) comme spawn d'une créature ou d'un statbloc (`noyau/monde/spawn.ts`). */
export function appliquerAcquisitions(porteur: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  for (const t of porteur.talents ?? []) for (let i = 0; i < (t.times ?? 1); i++) applyTalentAcquisition(porteur, t.talentId, t.spec, cat);
}

/** Σ des `attrMods{attr}` d'effets ACTIFS (op `attrMod` exécutée — buff temporaire, ext. consommables) —
 *  s'ajoute aux `attrMod` passifs dans les maxima dérivés, expire avec l'effet porteur. */
function activeAttrSum(hero: Combatant, attr: 'fortune' | 'resolve'): number {
  return effetsAgissants(hero).reduce((s, e) => s + (e.attrMods?.[attr] ?? 0), 0);
}

type Reserve = 'fortune' | 'resolve';

/** Champ de la réserve que gonfle un `attrMod{attr}` de `hero` (CRB 116 l.35). */
const champDeLaReserve = (hero: Combatant, attr: Reserve): Reserve => (attr === 'fortune' ? 'fortune' : modeleDe(hero).reserves.determination);

/** Le champ du modèle (`ChampsDesReserves`) qui porte la base du maximum de chaque réserve regagnée. LDB 17 l.41,
 *  l.53 ; CRB 116 l.35 */
const BASE_DES_RESERVES = { fortune: 'baseDeLaFortune', resolve: 'resilience' } as const satisfies Record<Reserve, keyof ChampsDesReserves>;

/** Chaque réserve regagnée de `hero`, sans double, et le champ qui porte la base de son maximum (`BASE_DES_RESERVES`). */
export function basesDesReserves(hero: Pick<Combatant, 'progression'>): { champ: Reserve; base: ChampsDesReserves[(typeof BASE_DES_RESERVES)[Reserve]] }[] {
  const { reserves } = modeleDe(hero);
  return [...new Set<Reserve>(['fortune', reserves.determination])].map((champ) => ({ champ, base: reserves[BASE_DES_RESERVES[champ]] }));
}

/** Maximum de la réserve `champ` : sa base (`BASE_DES_RESERVES`), plus les `attrMod` passifs de tout porteur
 *  (Chanceux, Obstiné, LDB 10) et les effets actifs qui la gonflent. */
function maxDeLaReserve(hero: Combatant, champ: Reserve, cat: Catalogue): number {
  const base = hero[modeleDe(hero).reserves[BASE_DES_RESERVES[champ]]] ?? 0;
  return (['fortune', 'resolve'] as const)
    .filter((attr) => champDeLaReserve(hero, attr) === champ)
    .reduce((s, attr) => s + sommeAttrMods(passiveMods(hero, cat), attr, hero, cat) + activeAttrSum(hero, attr), base);
}

/** Maximum de Points de Chance (de Fortune). LDB 17 l.41 ; LDB 10 l.158 ; CRB 116 l.35 */
export function fortuneMax(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return maxDeLaReserve(hero, 'fortune', cat);
}

/** Maximum de Détermination. LDB 17 l.53 ; CRB 116 l.35 */
export function resolveMax(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return maxDeLaReserve(hero, modeleDe(hero).reserves.determination, cat);
}

/** Résilience de `hero`. LDB 17 l.49-53 ; CRB 116 l.35 */
export function resilienceDe(hero: Combatant): number {
  return hero[modeleDe(hero).reserves.resilience] ?? 0;
}

/** Détermination de `hero`. LDB 17 l.53 ; CRB 116 l.35 */
export function determinationDe(hero: Combatant): number {
  return hero[modeleDe(hero).reserves.determination] ?? 0;
}

/** La réserve de `c` est-elle à l'IA : celle d'un héros est à son joueur, sa cadence automatique comprise. */
export const reserveALIA = (c: Combatant): boolean => c.camp !== 'groupe' || !!c.aiControlled;

/** La notion qu'un producteur fait varier (`reserveVarieeSchema`). CRB 116 l.35 */
export type ReserveVariee = z.output<typeof reserveVarieeSchema>;

/** Les Indices permanents, dont la perte réduit la réserve qu'ils bornent (`varierLIndice`). LDB 17 l.7 ; CRB 116 l.35 */
const INDICES = ['fate', 'resilience', 'perteDeResilience'] as const satisfies readonly ReserveVariee[];
/** Un indice du héros (Destin, Résilience) que fait varier `varierLIndice`. */
export type IndiceVarie = (typeof INDICES)[number];
/** Les réserves de Points qui fluctuent en jeu (`varierLaReserve`). LDB 17 l.17, l.53 */
export type ReserveCourante = Exclude<ReserveVariee, IndiceVarie>;
const estUnIndice = (reserve: ReserveVariee): reserve is IndiceVarie => (INDICES as readonly ReserveVariee[]).includes(reserve);

/** Le champ qu'écrit la réserve `reserve` de `hero`. CRB 116 l.35 */
export const champVarie = (hero: Combatant, reserve: ReserveVariee): ChampDeReserve =>
  (reserve === 'fate' || reserve === 'fortune' ? reserve : modeleDe(hero).reserves[reserve]);

/** Ce que porte la réserve `reserve` de `hero`, lu sur le champ que `varierLaReserve` fait varier. CRB 116 l.35 ; #6017 */
export const valeurDeLaReserve = (hero: Combatant, reserve: ReserveVariee): number => hero[champVarie(hero, reserve)] ?? 0;

/** Le champ d'effet actif qui compte les points que l'effet accorde le temps qu'il dure et qui ne sont pas encore
 *  dépensés, par réserve. LDB 48 l.165, l.175 ; HEPG 49 l.45 */
export const POINTS_ACCORDES: Partial<Record<ReserveVariee, 'grantedFortune' | 'grantedFate' | 'grantedDetermination'>> = { fortune: 'grantedFortune', fate: 'grantedFate', determination: 'grantedDetermination' };
/** Les réserves dont des points s'accordent pour un temps, et leur champ (`POINTS_ACCORDES`). */
export const reservesAccordees = () => Object.entries(POINTS_ACCORDES) as [ReserveVariee, NonNullable<(typeof POINTS_ACCORDES)[ReserveVariee]>][];

/** `n` points dépensés du champ `champ` de `hero` se prennent d'abord sur ceux que ses effets accordent ; rend ceux qu'un effet
 *  accordait corrupteurs (`ActiveEffect.fortuneCorruptrice`). LDB 46 l.75 */
function entamerLesPointsAccordes(hero: Combatant, champ: ChampDeReserve, n: number): number {
  let reste = n;
  let corrupteurs = 0;
  hero.activeEffects = hero.activeEffects?.map((e) => {
    let suivant = e;
    for (const [reserve, cle] of reservesAccordees()) {
      const pris = champVarie(hero, reserve) === champ ? Math.min(reste, suivant[cle] ?? 0) : 0;
      if (pris <= 0) continue;
      suivant = { ...suivant, [cle]: (suivant[cle] ?? 0) - pris };
      reste -= pris;
      if (e.fortuneCorruptrice) corrupteurs += pris;
    }
    return suivant;
  });
  return corrupteurs;
}

/** Le champ `champ` de `hero` est-il une réserve qui ne se regagne pas (`reserveFermee`) ? RM 48 l.313 */
export const reserveEstFermee = (hero: Combatant, champ: ChampDeReserve, cat: Catalogue): boolean =>
  opsDuPorteur(hero, 'reserveFermee', cat).some((o) => champVarie(hero, o.reserve) === champ);

/** Le plus que `hero` peut regagner d'un coup de la réserve `reserve` : la Détermination jusqu'à son maximum (`resolveMax`),
 *  la Chance sous le plafond de ses effets (`regainDeFortune`). LDB 17 l.81 ; CRB 070 l.206 */
function regainPermis(hero: Combatant, reserve: ReserveVariee, cat: Catalogue): number {
  if (reserve === 'determination') return Math.max(0, resolveMax(hero, cat) - valeurDeLaReserve(hero, reserve));
  if (champVarie(hero, reserve) !== 'fortune') return Infinity;
  return Math.min(...effetsAgissants(hero).flatMap((e) => (e.regainDeFortune?.jusqua === 'intermedeOuTrahison' ? e.regainDeFortune.plafond ?? [] : [])));
}

/** Variation `delta` de la réserve `reserve` de `hero` (`ecrireLaReserve`), un regain au plus à `regainPermis` ; une perte
 *  entame d'abord les points que ses effets accordent. LDB 17 l.81 ; CRB 116 l.35 ; HEPG 49 l.45 ; RM 48 l.313 */
export function varierLaReserve(hero: Combatant, reserve: ReserveCourante, delta: number, cat: Catalogue = catalogueDuProcessus()): FaitDeReserve | null {
  return ecrireEtEntamer(hero, reserve, delta > 0 ? Math.min(delta, regainPermis(hero, reserve, cat)) : delta, cat);
}

/** `ecrireLaReserve`, une perte entamant d'abord les points accordés. HEPG 49 l.45 */
function ecrireEtEntamer(hero: Combatant, reserve: ReserveVariee, delta: number, cat: Catalogue): FaitDeReserve | null {
  const fait = ecrireLaReserve(hero, reserve, delta, cat);
  const corrupteurs = fait && fait.valeur < 0 ? entamerLesPointsAccordes(hero, champVarie(hero, reserve), -fait.valeur) : 0;
  return fait && corrupteurs ? { ...fait, corrupteurs } : fait;
}

/** Les Points de la réserve `champ` de `hero` que ses effets lui accordent encore (`POINTS_ACCORDES`). */
const pointsAccordes = (hero: Combatant, champ: ChampDeReserve): number =>
  reservesAccordees().reduce((s, [reserve, cle]) => (champVarie(hero, reserve) !== champ ? s : s + (hero.activeEffects ?? []).reduce((n, e) => n + (e[cle] ?? 0), 0)), 0);

/** Variation `delta` de l'Indice `indice` de `hero` : son fait, puis, à la baisse, celui de chaque réserve que sa nouvelle
 *  taille ne contient plus, hors les Points qu'un effet accorde. LDB 17 l.7 ; CRB 116 l.35 */
export function varierLIndice(hero: Combatant, indice: IndiceVarie, delta: number, cat: Catalogue = catalogueDuProcessus()): FaitDeReserve[] {
  const avant = maximaDesReserves(hero, cat);
  const fait = ecrireEtEntamer(hero, indice, delta, cat);
  if (!fait) return [];
  const reductions = (['fortune', 'determination'] as const).flatMap((reserve) => {
    const champ = champVarie(hero, reserve) as Reserve;
    const max = maximaDesReserves(hero, cat)[champ] ?? 0;
    const perte = Math.min((avant[champ] ?? 0) - max, (hero[champ] ?? 0) - pointsAccordes(hero, champ) - max);
    return perte > 0 ? ecrireLaReserve(hero, reserve, -perte, cat) ?? [] : [];
  });
  return [fait, ...reductions];
}

/** Variation `delta` de `reserve`, désignée par la donnée : un Indice (`varierLIndice`) ou une réserve (`varierLaReserve`). */
export const varierCeQueDitLaDonnee = (hero: Combatant, reserve: ReserveVariee, delta: number, cat: Catalogue): FaitDeReserve[] =>
  (estUnIndice(reserve) ? varierLIndice(hero, reserve, delta, cat) : [varierLaReserve(hero, reserve, delta, cat)].filter((f) => f !== null));

/** Variation `delta` de la réserve `reserve` de `hero`, plancher 0, aucune hausse d'une réserve fermée (`reserveFermee`) ; le
 *  fait de la variation RÉELLE, `null` sans variation. LDB 17 ; CRB 116 l.35 ; RM 48 l.313 */
export function ecrireLaReserve(hero: Combatant, reserve: ReserveVariee, delta: number, cat: Catalogue): FaitDeReserve | null {
  const champ = champVarie(hero, reserve);
  if (delta > 0 && reserveEstFermee(hero, champ, cat)) return null;
  const avant = hero[champ] ?? 0;
  const total = Math.max(0, avant + delta);
  if (total === avant) return null;
  hero[champ] = total;
  return { genre: 'reserve', cible: hero.id, camp: campOf(hero), champ, valeur: total - avant, total };
}

/** La Résilience et la Détermination PROPRES de `hero` à afficher, `null` pour celle qui se lit sur le Destin ou la
 *  Fortune. CRB 116 l.35 */
export function reservesPropres(hero: Combatant): { resilience: number | null; determination: number | null } {
  const { resilience, determination } = modeleDe(hero).reserves;
  return {
    resilience: resilience === 'resilience' ? (hero.resilience ?? null) : null,
    determination: determination === 'resolve' ? (hero.resolve ?? null) : null,
  };
}

/** Maximum de chaque réserve de `hero`, par champ. */
export function maximaDesReserves(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): Partial<Record<Reserve, number>> {
  return { fortune: fortuneMax(hero, cat), [modeleDe(hero).reserves.determination]: resolveMax(hero, cat) };
}

/** Reporte sur chaque réserve de `hero` la hausse de son maximum depuis `avant` (`maximaDesReserves` pris avant
 *  l'achat) : Chanceux, Obstiné, LDB 10 l.158. */
export function reporterLaHausseDesMaxima(hero: Combatant, avant: Partial<Record<Reserve, number>>, cat: Catalogue = catalogueDuProcessus()): void {
  for (const [champ, max] of Object.entries(maximaDesReserves(hero, cat)) as [Reserve, number][]) {
    if (reserveEstFermee(hero, champ, cat)) continue;
    hero[champ] = (hero[champ] ?? 0) + max - (avant[champ] ?? 0);
  }
}

/** Une Compétence ajoutée aux listes de carrière, et les PX qu'elle ôte à l'Augmentation que la Carrière donnait déjà. */
interface AjoutDeCompetence { ref: RefASpecialisation; remise: number;
  /** La spécialisation générique que nomme l'ajout, dont le porteur choisit un cas par Carrière (`cleDeLAjout`). LDB 11 l.204 */
  generique?: string }

/** Les cas de la spécialisation générique `spec` de la Compétence `id` : « (Région) » en nomme une au choix. LDB 11 l.204 */
const casDe = (id: string, spec: string | undefined, cat: Catalogue): string[] =>
  (spec === undefined ? [] : (entreeDe('skills', id, cat)?.specs ?? []).flatMap((s) => (s.generique === spec ? [s.id] : [])));

/** La clé sous laquelle une Carrière retient (`careerSlotChoices`) le cas choisi de la générique `generique`. LDB 11 l.204 */
const cleDeLAjout = (id: string, generique: string): string => `generique:${refKey(id, generique)}`;

/** Les Compétences qu'ajoute l'op `op` : l'emplacement `choix` désigné par la spécialisation `spec` du Talent qui la porte,
 *  ouvert sans elle, celui des cas d'une spécialisation générique (`casDe`), ou, `duLieu`, chaque Savoir des régions `ici` où se tient le porteur. LDB 10 l.70, l.741, l.887 ;
 *  CRB 021 l.566 */
function ajoutsDeLOp(op: Extract<OpPassive, { op: 'grantCareerSkill' }>, spec: string | undefined, ici: readonly string[], cat: Catalogue): AjoutDeCompetence[] {
  const { skill: { id, choix, ...reste }, remise = 0 } = op;
  if (op.duLieu) return ici.map((savoir) => ({ ref: { id, spec: savoir }, remise }));
  const cas = casDe(id, reste.spec, cat);
  if (cas.length) return [{ ref: { id, choix: cas }, remise, generique: reste.spec }];
  if (choix == null) return [{ ref: { id, spec: reste.spec }, remise }];
  return [{ ref: spec ? { id, spec } : { id, choix }, remise }];
}

/** Les ajouts de Compétences du Talent `t`, les Savoirs du lieu parmi `ici`. LDB 10 l.70, l.741, l.887 ; CRB 021 l.566 */
const ajoutsDuTalent = (t: Pick<TalentInstance, 'talentId' | 'spec'>, cat: Catalogue, ici: readonly string[]): AjoutDeCompetence[] =>
  (entreeDe('talents', t.talentId, cat)?.passive ?? []).flatMap((op) => (op.op === 'grantCareerSkill' ? ajoutsDeLOp(op, t.spec, ici, cat) : []));

/** Compétences que le Talent `t` ajoute aux listes de carrière, où que se tienne son porteur. LDB 10 l.70, l.741, l.887 */
export const competencesAjouteesPar = (t: Pick<TalentInstance, 'talentId' | 'spec'>, cat: Catalogue = catalogueDuProcessus()): RefASpecialisation[] =>
  ajoutsDuTalent(t, cat, []).map(({ ref }) => ref);

/** Les ajouts de Compétences aux listes de carrière de `hero`, par ses Talents (`ajoutsDuTalent`) et par les effets qu'il
 *  porte (`ActiveEffect.passive`), les Savoirs du lieu parmi `ici`. Salzenmund 65 l.90 */
const ajoutsDeCompetence = (hero: Combatant, cat: Catalogue, ici: readonly string[]): AjoutDeCompetence[] => [
  ...hero.talents.flatMap((t) => ajoutsDuTalent(t, cat, ici)),
  ...passifsPosesSur(hero).flatMap((op) => (op.op === 'grantCareerSkill' ? ajoutsDeLOp(op, undefined, ici, cat) : [])),
];

/** Compétences ajoutées aux listes de carrière de `hero` (`ajoutsDeCompetence`), les Savoirs du lieu parmi `ici`. */
export const careerSkillAdditions = (hero: Combatant, cat: Catalogue = catalogueDuProcessus(), ici: readonly string[] = []): RefASpecialisation[] =>
  ajoutsDeCompetence(hero, cat, ici).map(({ ref }) => ref);

/** Talents que le Talent `talentId` ajoute aux listes de carrière (« Le Talent X est ajouté à la liste des Talents
 *  de n'importe laquelle de vos Carrière », LDB 10 l.465 — Flagellant → Frénésie). */
export function talentsAjoutesPar(talentId: string, cat: Catalogue = catalogueDuProcessus()): RefASpecialisation[] {
  const out: RefASpecialisation[] = [];
  for (const op of entreeDe('talents', talentId, cat)?.passive ?? []) if (op.op === 'grantCareerTalent') out.push(op.talent);
  return out;
}

/**
 * Talents ajoutés aux listes de carrière par les talents possédés (`talentsAjoutesPar`) OU par un Trait porté
 * (« peut acheter les Talents suivants comme s'ils étaient des Augmentations de Carrière au coût en PX normal »,
 * MDG 34 l.58 — Marque de Khorne) OU par ce que posent sur lui ses effets et d'autres porteurs (`passifsPosesSur` ; Salzenmund 65 l.90 ; ADE3 14 l.21) : l'op `grantCareerTalent` (data-driven, par id).
 */
export function careerTalentAdditions(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): RefASpecialisation[] {
  return [...passifsAppris(hero, cat), ...passifsPosesSur(hero)].flatMap((op) => (op.op === 'grantCareerTalent' ? [op.talent] : []));
}

/** Les ops passives des Talents que `hero` a acquis et des Traits qu'il porte. */
const passifsAppris = (hero: Combatant, cat: Catalogue): OpPassive[] => [
  ...hero.talents.flatMap((t) => entreeDe('talents', t.talentId, cat)?.passive ?? []),
  ...(hero.traits ?? []).flatMap((t) => entreeDe('traits', t.id, cat)?.passive ?? []),
];

/** Les listes de Talents vendues à leur propre prix que portent `passifs` : lecteur UNIQUE de l'op `ouvrirDesTalents`. */
const listesDeTalents = (passifs: readonly OpPassive[]) => passifs.flatMap((op) => (op.op === 'ouvrirDesTalents' ? [op] : []));

/** Les Talents que les listes de `hero` (`listesDeTalents`) lui ouvrent, hors de sa Carrière. #7491 */
export const talentsOuverts = (hero: Combatant, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] =>
  listesDeTalents(passifsAppris(hero, cat)).flatMap((l) => l.talents);

/** Le prix en PX du Talent (`id`, `spec`) dans les listes de `hero`, le plus bas de celles qui le vendent : `pxParConnu`
 *  pour chacun déjà compté (`inclus`) ou déjà possédé de sa liste ; `undefined` si aucune ne le vend. #7491 */
export function prixDuTalentOuvert(hero: Combatant, { id, spec }: RefDesignee, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const possede = (t: RefDesignee) => hero.talents.some((p) => p.talentId === t.id && memeSpecialisation(p.spec, t.spec));
  const prix = listesDeTalents(passifsAppris(hero, cat)).filter((l) => ajoutCouvre(l.talents, id, spec))
    .map((l) => l.pxParConnu * (l.inclus + l.talents.filter(possede).length));
  return prix.length ? Math.min(...prix) : undefined;
}

/** Les ids des Talents que vend une liste d'un Talent ou d'un Trait de `cat`, porté ou non. */
export const talentsVendusParListe = (cat: Catalogue): Set<string> =>
  new Set([...collectionDuCatalogue('talents', cat), ...collectionDuCatalogue('traits', cat)]
    .flatMap((e) => listesDeTalents(e.passive ?? []).flatMap((l) => l.talents.map((t) => t.id))));

/** Ajouts de carrière DÉPLIÉS en références désignées : un ajout à `choix` couvre son pool (LDB 10 l.465/741 ;
 *  EDOC 104 l.133). Lecture UNIQUE des ajouts, Compétences (`competenceEnCarriere`) comme Talents
 *  (`talentsAjoutesALaCarriere`). */
export function deplierAjouts(ajouts: readonly RefASpecialisation[], kind: 'skill' | 'talent', cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  return ajouts.flatMap((a): RefDesignee[] =>
    a.choix == null
      ? [{ id: a.id, ...(a.spec != null ? { spec: a.spec } : {}) }]
      : wildcardSpecs({ optionId: a.id, ...(Array.isArray(a.choix) ? { specOptions: a.choix } : {}) }, kind, cat).map((spec) => ({ id: a.id, spec })),
  );
}

/** L'ajout désigne-t-il exactement (id, spec) ? */
function ajoutCouvre(ajouts: readonly RefDesignee[], id: string, spec: string | undefined): boolean {
  return ajouts.some((a) => a.id === id && memeSpecialisation(a.spec, spec));
}

/** LDB 10 l.70, l.741, l.887 */
export function competencesAjouteesALaCarriere(hero: Combatant, cat: Catalogue = catalogueDuProcessus(), ici: readonly string[] = []): RefDesignee[] {
  return deplierAjouts(careerSkillAdditions(hero, cat, ici), 'skill', cat);
}

/** Statut « en carrière » d'une Compétence (LDB 07 l.76 ; LDB 10 l.741) : un emplacement cumulé la couvre
 *  (`inCareerStatus`), sinon un ajout de carrière déplié (`deplierAjouts`), Savoirs du lieu `ici` compris → `'ajout'`.
 *  Un ajout générique ne couvre qu'un cas par Carrière, celui qu'elle retient (`retenirLAjout`), autre que ceux qu'elle donne.
 *  `remise` : la plus haute des ajouts qui la couvrent, quand la Carrière la donnait déjà, ou un autre cas de la même générique.
 *  LDB 10 l.741 ; LDB 11 l.204 ; CRB 021 l.566 */
export function competenceEnCarriere(
  hero: Combatant,
  slots: CareerSlot[],
  designations: Record<string, string>,
  skillId: string,
  spec: string | undefined,
  cat: Catalogue = catalogueDuProcessus(),
  ici: readonly string[] = [],
): { statut: InCareerStatus | 'ajout'; remise: number } {
  const statut = inCareerStatus(slots, designations, skillId, spec, undefined, cat);
  const donnee = (id: string, s: string | undefined): boolean => inCareerStatus(slots, designations, id, s, undefined, cat) != null;
  const remises = ajoutsDeCompetence(hero, cat, ici).flatMap(({ ref, remise, generique }): number[] => {
    const cas = deplierAjouts([ref], 'skill', cat);
    if (generique === undefined) return ajoutCouvre(cas, skillId, spec) ? [statut == null ? 0 : remise] : [];
    if (!ajoutCouvre(statut == null ? cas : [...cas, { id: ref.id, spec: generique }], skillId, spec)) return [];
    const retenu = designations[cleDeLAjout(ref.id, generique)];
    const libre = retenu === undefined || donnee(ref.id, parseRefKey(retenu).spec);
    if (statut == null && !libre && retenu !== refKey(skillId, spec)) return [];
    return [[generique, ...cas.map((c) => c.spec)].some((s) => donnee(ref.id, s)) ? remise : 0];
  });
  return { statut: statut ?? (remises.length ? 'ajout' : null), remise: Math.max(0, ...remises) };
}

/** La Carrière `career` de `hero` retient (`id`, `spec`) pour le cas de chaque ajout générique qui le couvre. LDB 11 l.204 */
export function retenirLAjout(hero: Combatant, career: string, { id, spec }: RefDesignee, cat: Catalogue = catalogueDuProcessus()): void {
  for (const { ref, generique } of ajoutsDeCompetence(hero, cat, [])) {
    if (generique === undefined || !ajoutCouvre(deplierAjouts([ref], 'skill', cat), id, spec)) continue;
    hero.careerSlotChoices = { ...hero.careerSlotChoices, [career]: { ...hero.careerSlotChoices?.[career], [cleDeLAjout(id, generique)]: refKey(id, spec) } };
  }
}

/** Talents AJOUTÉS à la carrière, dépliés (`deplierAjouts`). Source UNIQUE des rangées d'avancement et de
 *  l'achat (`talentEnCarriere`). */
export function talentsAjoutesALaCarriere(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  return deplierAjouts(careerTalentAdditions(hero, cat), 'talent', cat);
}

/** Statut « en carrière » d'un Talent (LDB 07 l.103) : un emplacement du niveau courant le couvre
 *  (`inCareerStatus`), sinon un ajout de carrière (`talentsAjoutesALaCarriere`) → `'ajout'`. */
export function talentEnCarriere(
  hero: Combatant,
  slots: CareerSlot[],
  designations: Record<string, string>,
  talentId: string,
  spec: string | undefined,
  allSlotsForUniqueness: CareerSlot[] = slots,
  cat: Catalogue = catalogueDuProcessus(),
): InCareerStatus | 'ajout' {
  const statut = inCareerStatus(slots, designations, talentId, spec, allSlotsForUniqueness, cat);
  if (statut) return statut;
  return ajoutCouvre(talentsAjoutesALaCarriere(hero, cat), talentId, spec) ? 'ajout' : null;
}

/** Le prix `px` moins la meilleure remise passive de `hero` qui vise cet achat (`vise`), arrondi au supérieur. HEPG 19 l.23-25 ; arrondi maison (lacune) */
export function prixRemise(hero: Combatant, px: number, vise: (o: Extract<GameOp, { op: 'remiseEnPx' }>) => boolean, cat: Catalogue): number {
  const pct = passiveMods(hero, cat).reduce((n, { op }) => (op.op === 'remiseEnPx' && vise(op) ? Math.max(n, op.pct) : n), 0);
  return Math.ceil((px * (100 - pct)) / 100);
}
