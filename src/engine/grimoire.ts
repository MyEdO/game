/**
 * Grimoire — apprentissage et mémorisation des sorts (LDB 46 « Mémoriser des
 * Sorts » l.16-20, 47 « Grimoires » l.19-21, et Talents de lanceur, LDB 10) :
 *
 *  - Magie mineure : « mémorise de façon permanente un nombre de Sorts égal à
 *    votre Bonus de Force Mentale » au Talent (LDB 10 l.714) → GRATUITS tant que
 *    le héros en connaît moins que BFM ; ensuite par bandes INCLUSIVES
 *    (« Jusqu'à Bonus FM ×1 : 50 PX », ×2 : 100…).
 *  - Magie des Arcanes (Domaine) : sorts du Domaine + Sorts d'Arcane communs,
 *    par bandes de Bonus d'Intelligence à 100/200/300… PX (mêmes bandes
 *    inclusives — aucun sort inclus au Talent, LDB 10 l.680-686).
 *  - Invocation (Culte) : « l'un des Miracles de son culte » au Talent (le 1er
 *    est inclus) ; suivants à 100 PX × Miracles connus.
 *  - Béni (Culte) : « reçoit les SIX Bénédictions de son culte » (LDB 41,
 *    Bénédictions par culte — table verbatim ci-dessous), aucun achat.
 *  - Magie du Chaos : chaque sort = reprise du Talent (100 PX + 1 Corruption).
 *
 * Objet grimoire (LDB 46 l.95-97, 47 l.19-21) : ÉLIGIBILITÉ (`canCastFromGrimoire`) et mains qu'elle prend
 * (`refusDeLireAuGrimoire`) ; son NI de lecture est le champ `niDuGrimoire` de la règle « Test d'Incantation ».
 */
import { Combatant, type ItemInstance } from './types';
import { bonus, effectiveChar } from './characteristics';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  entreeDeLEdition,
  regle,
  type Catalogue,
  type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
import { effectiveTalents, prixRemise } from './talentEffects';
import { domainesPratiques } from './talentsPossedes';
import type { CastingKind } from './combatFeatures/types';
import { itemCapability } from './capabilities';
import type { CastingNumberMod } from './castingNumber';
import { flowPorteUneOp } from './flowCore';
import { groupesDe, groupMatch } from './groups';
import { sortsDisponibles, sortsOuverts } from './sortsDuPnj';
import { activeLoadout, deuxMainsUtilisables } from './items';
import type { RaisonDuRefus } from './journal';
import { nomDe } from './nom';
import { hashSeed, type DiceSpec } from './dice';

type SpellData = EntreeDuDataset<'spells'>;

export interface CasterTalent {
  kind: CastingKind;
  /** Domaine (Feu, Ombres, Nécromancie…) ou Culte (Sigmar…), si spécialisé. */
  spec?: string;
  /** Le Talent par son id. */
  talentId: string;
  /** Nombre de prises du Talent (`times`). */
  niveau: number;
}

/** Talents de lanceur du porteur — lus du REGISTRE de talents (castingKind), specs = `spec` de l'instance
 *  (« Invocation (Sigmar) » → 'Sigmar'), jamais un name-match : ajouter un Talent de lanceur = une def. */
export function casterTalents(c: Combatant, cat: Catalogue = catalogueDuProcessus()): CasterTalent[] {
  const out: CasterTalent[] = [];
  for (const t of effectiveTalents(c, cat)) {
    const kind = entreeDe('talents', t.talentId, cat)?.combat?.castingKind;
    if (!kind) continue;
    out.push({ kind, spec: t.spec || undefined, talentId: t.talentId, niveau: t.times ?? 1 });
  }
  return out;
}

/** Famille d'achat d'un sort (pour le comptage et l'éligibilité). */
function familyOf(spell: SpellData): CasterTalent['kind'] | null {
  return spell.family; // famille STABLE portée par la donnée, jamais déduite du libellé `type` (multilangue)
}

/** Nombre de sorts CONNUS de la famille (référence des bandes de coût). */
export function knownCount(c: Combatant, family: CasterTalent['kind'], cat: Catalogue = catalogueDuProcessus()): number {
  let n = 0;
  for (const x of c.spells ?? []) {
    const sp = entreeDe('spells', x, cat);
    if (sp && familyOf(sp) === family) n++;
  }
  return n;
}

/** Nombre de Sorts connus d'un Domaine PRÉCIS : de son `domainId`, que le Domaine liste (`extraSpells`), ou commun et
 *  lancé dans ce Domaine (`domaineDuLancement`) — LDB 46 l.177 ; VDM 02 l.190 ; LRCC 23 l.105 ; LDB 47 l.309. */
export function domainSpellsKnown(c: Combatant, domainId: string, cat: Catalogue = catalogueDuProcessus()): number {
  const listes = entreeDe('domains', domainId, cat)?.extraSpells ?? [];
  let n = 0;
  for (const x of c.spells ?? []) {
    const sp = entreeDe('spells', x, cat);
    if (listes.some((id) => id === x) || sp?.domainId?.id === domainId || (sp?.commun && domaineDuLancement(c, sp, cat) === domainId)) n++;
  }
  return n;
}

/**
 * Domaines ADMIS par une entrée d'Arcane — LISTE, jamais un Domaine unique. Un Rituel imprime sa
 * rubrique **Type** (`VDM 02 l.381` : « Un lanceur de sorts qui ne pratique pas l'un des Domaines
 * listés ne peut pas y prendre part »), qui admet de UN à HUIT Domaines ; un Sort ordinaire admet son
 * `domainId` et les Domaines qui le listent (`extraSpells`, LRCC 23 l.105, VDM 15 l.404). `null` = aucune
 * restriction : Sort d'Arcane commun (`commun`, LDB 47 l.309), ou Rituel ouvert à tout Domaine (liste vide).
 * Liste vide = aucun Domaine ne l'ouvre. MyEdO/game#5868
 */
export function arcaneDomainsOf(spell: SpellData, cat: Catalogue = catalogueDuProcessus()): string[] | null {
  const listed = spell.ritual?.domains;
  if (listed) return listed.length ? listed : null;
  if (spell.commun) return null;
  const listants = collectionDuCatalogue('domains', cat).filter((d) => d.extraSpells?.includes(spell.id)).map((d) => d.id);
  return spell.domainId ? [spell.domainId.id, ...listants] : listants;
}

/** Le sort est-il un Sort d'Arcanes du Chaos : de la Magie du Chaos, d'aucun Dieu Sombre (`gods.json`). EDOC 13 l.264-266 */
function estArcaneDuChaos(spell: SpellData, cat: Catalogue): boolean {
  return spell.family === 'chaos' && !collectionDuCatalogue('gods', cat).some((g) => g.chaosSpells?.includes(spell.id));
}

/** LDB 10 ; LDB 46 l.12-14 ; EDOC 13 l.262 ; VDM 02 l.381, l.499 */
export function talentOuvre(t: Pick<CasterTalent, 'kind' | 'spec'>, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  const fam = familyOf(spell);
  if (t.kind === 'chaos') {
    if (fam === 'arcane') return arcaneDomainsOf(spell, cat) === null;
    return fam === 'chaos' && (t.spec == null || estArcaneDuChaos(spell, cat) || entreeDe('gods', t.spec, cat)?.chaosSpells?.includes(spell.id) === true);
  }
  if (fam !== t.kind) return false;
  if (fam === 'arcane') {
    const allowed = arcaneDomainsOf(spell, cat);
    return allowed == null || t.spec == null || allowed.includes(t.spec);
  }
  // Culte ou Dieu par `gods.id` (miracles/blessings), JAMAIS le `subType` (libellé d'affichage).
  if (fam === 'invocation') return t.spec == null || entreeDe('gods', t.spec, cat)?.miracles?.includes(spell.id) === true;
  if (fam === 'beni') return t.spec == null || entreeDe('gods', t.spec, cat)?.blessings?.includes(spell.id) === true;
  return true;
}

/** `spell` est-il de l'édition de la partie (`entreeDeLEdition`) ? */
export const sortDeLEdition = (spell: SpellData, cat: Catalogue): boolean =>
  entreeDeLEdition(spell, collectionDuCatalogue('spells', cat), coeurDeLaPartie(cat), cat);

/**
 * Le porteur des Groupes `groupes` peut-il apprendre `spell`, de l'édition de la partie (`entreeDeLEdition`), au regard
 * des listes PROPRES d'un Groupe (`groups.json` `pettySpells`) : un sort qu'un Groupe liste n'est ouvert qu'à ses membres (LRCC 23 l.37) ; le membre d'un Groupe à
 * listes propres n'apprend ni la Magie mineure ordinaire ni les Sorts d'Arcane communs (LRCC 23 l.15, l.37), sauf
 * règle `magie-skaven-sorts-ordinaires`. MyEdO/game#5888
 */
export function sortAccessible(groupes: readonly string[], spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!sortDeLEdition(spell, cat)) return false;
  const aListesPropres = collectionDuCatalogue('groups', cat).filter((g) => g.pettySpells?.length);
  const listants = aListesPropres.filter((g) => g.pettySpells!.includes(spell.id));
  if (listants.length) return listants.some((g) => groupMatch(g.id, groupes, cat));
  if (spell.family !== 'mineure' && spell.commun !== true) return true;
  return !aListesPropres.some((g) => groupMatch(g.id, groupes, cat)) || regle('magie-skaven-sorts-ordinaires', cat);
}

/** Ids des sorts de Magie mineure que `c` peut apprendre (`sortAccessible`). LDB 10 l.714 ; LRCC 23 l.37 */
export function magieMineureOuverte(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  const groupes = groupesDe(c, cat);
  return collectionDuCatalogue('spells', cat).filter((sp) => sp.family === 'mineure' && sortAccessible(groupes, sp, cat)).map((sp) => sp.id);
}

/**
 * Le Domaine où `c` lance `spell` : un Sort qu'un Domaine du lanceur liste (`arcaneDomainsOf`) est un sort de CE
 * Domaine à tous égards (LRCC 23 l.105, VDM 15 l.404), son `domainId` d'abord ; un Sort d'Arcane commun est du
 * premier Domaine que pratique le lanceur (LDB 47 l.309) ; à défaut, son `domainId`. Un Rituel garde le sien.
 * MyEdO/game#5888
 */
export function domaineDuLancement(c: Combatant, spell: SortAuDomaine, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const sp = entreeDe('spells', spell.id, cat);
  const admis = sp?.family === 'arcane' && !sp.ritual ? arcaneDomainsOf(sp, cat) : [];
  const pratiques = domainesPratiques(c, cat);
  return (admis === null ? pratiques[0] : admis.find((d) => pratiques.includes(d))) ?? spell.domainId?.id;
}

/** Ce que `domaineDuLancement` lit d'un sort : son id au catalogue et son Domaine. */
type SortAuDomaine = { id?: string; domainId?: { id: string } };

/** `spell` rendu au Domaine où `c` le lance (`domaineDuLancement`), pour les lecteurs d'attributs de Domaine. */
export function auDomaineDuLancement<S extends SortAuDomaine>(c: Combatant, spell: S, cat: Catalogue = catalogueDuProcessus()): S {
  const id = domaineDuLancement(c, spell, cat);
  return id === spell.domainId?.id ? spell : { ...spell, domainId: id ? { id } : undefined };
}

/** `spell` s'apprend-il par une prise de la Magie du Chaos `t`, un Point de Corruption compris ? Un Rituel ne coûte que ses
 *  PX imprimés. LDB 10 l.706-708 ; VDM 02 l.381-383 */
export const vautUnePrise = (t: Pick<CasterTalent, 'kind'>, spell: SpellData): boolean => t.kind === 'chaos' && !spell.ritual;

/**
 * Le Dieu Sombre sous lequel `c` lance `spell` : celui qui l'accorde (`gods.json › chaosSpells`), le sien d'abord ; pour un
 * Sort du Chaos d'aucun dieu et un Sort d'Arcane commun qu'aucun Domaine ne lui ouvre, celui de sa Magie du Chaos.
 * CRB 070 l.397 ; CRB 074
 */
export function dieuDuLancement(c: Combatant, spell: SortAuDomaine, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const sp = entreeDe('spells', spell.id, cat);
  if (!sp || (sp.family !== 'chaos' && !sp.commun)) return undefined;
  const siens = casterTalents(c, cat).flatMap((t) => (t.kind === 'chaos' && t.spec ? [t.spec] : []));
  const accordants = collectionDuCatalogue('gods', cat).filter((g) => g.chaosSpells?.includes(sp.id)).map((g) => g.id);
  if (accordants.length) return accordants.find((g) => siens.includes(g)) ?? accordants[0];
  return domaineDuLancement(c, sp, cat) ? undefined : siens[0];
}

/** Le Domaine que porte la famille d'incantation `famille`, dont les Sorts n'en nomment aucun (`domains.json › famille`). */
export const domaineDeLaFamille = (famille: CastingKind | undefined, cat: Catalogue): string | undefined =>
  famille && collectionDuCatalogue('domains', cat).find((d) => d.famille === famille)?.id;

/** Le Domaine d'un Sort pour un objet qui en sert un : le sien, sinon celui de sa famille. */
export const domaineAssocie = (spell: SortAuDomaine & { family?: CastingKind }, cat: Catalogue): string | undefined =>
  spell.domainId?.id ?? domaineDeLaFamille(spell.family, cat);

/** Sorts connus que seule la Magie du Chaos ouvre : un par prise du Talent (LDB 10 l.706-708). */
function sortsDesPrises(c: Combatant, cat: Catalogue): number {
  const talents = casterTalents(c, cat);
  return (c.spells ?? []).map((id) => entreeDe('spells', id, cat)).filter((sp): sp is SpellData =>
    sp !== undefined && talents.some((t) => vautUnePrise(t, sp) && talentOuvre(t, sp, cat))
    && !talents.some((t) => t.kind !== 'chaos' && talentOuvre(t, sp, cat))).length;
}

/** Le Talent du héros qui rend CE sort apprenable (`talentOuvre`). */
export function eligibleTalent(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): CasterTalent | undefined {
  if (!sortAccessible(groupesDe(c, cat), spell, cat)) return undefined;
  return casterTalents(c, cat).find((t) => talentOuvre(t, spell, cat));
}

/** Le Talent suspendu (`suppressTalents`) sans lequel rien n'ouvre `spell` à `c`, sinon `null` ; un effet `sortOuvert` en
 *  tient lieu. CRB 070 l.193 */
export function talentSuspenduDuSort(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): string | null {
  if (eligibleTalent(c, spell, cat) || sortsOuverts(c).some((o) => o.spell === spell.id)) return null;
  const sansSuspension = { ...c, activeEffects: c.activeEffects?.filter((e) => !e.suppressedSource) };
  return eligibleTalent(sansSuspension, spell, cat)?.talentId ?? null;
}

/** Le Rituel `spell` se joue-t-il : il déclare ses effets et ses conséquences (`echec`, séquence vide quand le
 *  livre n'en imprime aucune). Sinon sa dette est au manifeste. VDM 02 l.391-393 */
export function rituelJouable(spell: SpellData): boolean {
  return spell.ritual !== undefined && spell.echec !== undefined && spell.effects !== undefined && flowPorteUneOp(spell.effects, () => true);
}

/** Valeur réduite d'un Rituel (`SpellData['ritual']['reduced']`) et la clause qui l'ouvre. */
export type RitualReduced = NonNullable<NonNullable<SpellData['ritual']>['reduced']>;

/**
 * DIFFICULTÉ RÉDUITE d'un Rituel pour CE lanceur (`VDM 02 l.398` : « **NI :** 50 (25) », `l.400` :
 * « **PX d'apprentissage :** 200 (100) » ; la rubrique **Type** du même Rituel nomme qui en
 * bénéficie). La clause vise les Domaines que le LANCEUR pratique — ses Talents, jamais le Domaine
 * du Rituel. `null` si le Rituel n'imprime pas de parenthèses ou si le lanceur n'y a pas droit.
 */
export function ritualReduction(c: Combatant, spell: { ritual?: { reduced?: RitualReduced } }, cat: Catalogue = catalogueDuProcessus()): RitualReduced | null {
  const red = spell.ritual?.reduced;
  if (!red) return null;
  for (const t of casterTalents(c, cat)) {
    if (t.kind === 'chaos' && red.chaosMagic) return red;
    if (t.kind === 'arcane' && t.spec != null && red.domains.some((d) => d === t.spec)) return red;
  }
  return null;
}

/** Ce qu'un élève lit de son maître : les sorts qu'il lui enseigne et le Niveau de Carrière qui en borne le nombre. */
export type MaitreDesSorts = Pick<Combatant, 'spells' | 'careerLevel'>;

/** Verdict d'apprentissage de `spell` par `c` (LDB 46 l.14-20, LDB 10, #2312) ; l'élève d'une espèce à `sortsDuMaitre`
 *  n'apprend que de son `maitre`, ou rien quand elle est à zéro. VDM 13 l.284, l.290 */
export type VerdictApprentissage = 'dejaConnu' | 'nonEligible' | 'horsDuMaitre' | 'eligible';

export function verdictApprentissage(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), maitre?: MaitreDesSorts): VerdictApprentissage {
  if ((c.spells ?? []).some((x) => x === spell.id)) return 'dejaConnu';
  const max = entreeDe('species', c.species, cat)?.sortsDuMaitre;
  if (max === 0 || !eligibleTalent(c, spell, cat)) return 'nonEligible';
  if (max !== undefined && !maitre?.spells?.includes(spell.id)) return 'horsDuMaitre';
  return 'eligible';
}

/** Le nombre de sorts, Rituels compris, que `c` tient de son `maitre` : un par Niveau de Carrière de celui-ci, au plus
 *  `SpeciesData.sortsDuMaitre` ; `null` pour une espèce sans cette borne. VDM 13 l.284 */
export function plafondDesSorts(c: Pick<Combatant, 'species'>, maitre: MaitreDesSorts | undefined, cat: Catalogue = catalogueDuProcessus()): number | null {
  const max = entreeDe('species', c.species, cat)?.sortsDuMaitre;
  return max === undefined ? null : Math.min(max, maitre?.careerLevel ?? 1);
}

/**
 * Coût en PX pour APPRENDRE `spell` maintenant (LDB 10 — Talents de lanceur) ;
 * null si `verdictApprentissage` n'est pas `eligible`.
 *  - Bénédictions : 0 (« reçoit les six Bénédictions de son culte »).
 *  - Rituels : les PX IMPRIMÉS par la rubrique **PX d'apprentissage** (`VDM 02 l.383` : « Un
 *    lanceur de sorts peut acquérir un Rituel en dépensant le nombre de PX indiqués »), réduits
 *    pour les lanceurs que la rubrique **Type** désigne (`ritualReduction`) — aucune bande.
 *  - Magie mineure : BFM sorts INCLUS au Talent (l.714 « vous mémorisez… un
 *    nombre de Sorts égal à votre Bonus de Force Mentale ») → 0 PX tant que
 *    connus < BFM ; ensuite 50 × bande (« Jusqu'à BFM ×N » — bande INCLUSIVE :
 *    à exactement BFM×N connus, le suivant est encore dans la bande N).
 *  - Arcanes : 100 × bande de BInt (mêmes bandes inclusives, rien d'inclus).
 *  - Invocation : le 1er Miracle est inclus au Talent (0), puis 100 × connus.
 *  - Chaos : le Sort de chaque prise du Talent est inclus (0, `sortsDesPrises`) ; au-delà, 100 PX, une prise
 *    de plus (LDB 10 l.706-708), et +1 Point de Corruption dans les deux cas — appliqués par l'acheteur.
 */
export function spellCost(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), maitre?: MaitreDesSorts): number | null {
  if (verdictApprentissage(c, spell, cat, maitre) !== 'eligible') return null;
  const px = prixDuSort(c, spell, c.spells ?? [], cat);
  return px === null ? null : prixRemise(c, px, (o) => o.sorts === true, cat); // HEPG 19 l.23
}

/** Le prix en PX de `spell` pour `c` quand il connaît déjà les sorts `connus`, dans l'ordre d'achat (bandes de la Magie
 *  mineure, prises du Chaos) ; `null` sans Talent qui l'ouvre (`eligibleTalent`). Le barème est celui de `spellCost`. */
export function prixDuSort(c: Combatant, spell: SpellData, connus: readonly string[], cat: Catalogue = catalogueDuProcessus()): number | null {
  const talent = eligibleTalent(c, spell, cat);
  if (!talent) return null;
  if (spell.ritual) return ritualReduction(c, spell, cat)?.xp ?? spell.ritual.xp;
  const fam = talent.kind;
  if (fam === 'beni') return 0;
  const avecLesConnus: Combatant = { ...c, spells: [...connus] };
  if (fam === 'chaos') return sortsDesPrises(avecLesConnus, cat) < talent.niveau ? 0 : 100;
  const known = knownCount(avecLesConnus, fam, cat);
  if (fam === 'mineure') {
    const band = Math.max(1, bonus(effectiveChar(c, 'force-mentale', cat)));
    if (known < band) return 0; // inclus au Talent (LDB 10 l.714)
    return 50 * Math.ceil(known / band);
  }
  if (fam === 'arcane') {
    const band = Math.max(1, bonus(effectiveChar(c, 'intelligence', cat)));
    return 100 * Math.max(1, Math.ceil(known / band));
  }
  // Invocation
  return known === 0 ? 0 : 100 * known;
}

/** Tous les sorts apprenables MAINTENANT par le héros, avec leur coût. */
export function learnableSpells(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { spell: SpellData; cost: number }[] {
  const out: { spell: SpellData; cost: number }[] = [];
  for (const sp of collectionDuCatalogue('spells', cat)) {
    const cost = spellCost(c, sp, cat);
    if (cost != null) out.push({ spell: sp, cost });
  }
  return out;
}

/** Les grimoires lisibles du paquetage de `c` : capacité par objet `isGrimoire`, non gatée sur le port. LDB 47 l.19-21 */
const grimoiresPortes = (c: Combatant): ItemInstance[] => (c.items ?? []).filter((i) => itemCapability(i, 'isGrimoire') && !i.destroyed);

/** Le grimoire du paquetage de `c` qui contient le Sort `sortId`. LDB 47 l.19-21 ; VDM 12 l.645-653 */
export const carriedGrimoire = (c: Combatant, sortId: string): ItemInstance | undefined => grimoiresPortes(c).find((i) => i.sortsEcrits?.includes(sortId));

/** Le nombre de Sorts qu'un grimoire contient. VDM 12 l.645 */
const SORTS_D_UN_GRIMOIRE = 4;

/** Les Sorts du Domaine `domaine` qu'un grimoire peut contenir : d'Arcane à NI imprimé, hors Rituel. VDM 02 l.23 */
const sortsDeGrimoire = (domaine: string, cat: Catalogue): string[] => collectionDuCatalogue('spells', cat)
  .filter((sp) => sp.family === 'arcane' && !sp.ritual && sp.cn != null && arcaneDomainsOf(sp, cat)?.includes(domaine)).map((sp) => sp.id);

/** Les jets qui écrivent un grimoire. VDM 12 l.645-653 */
export type ChampDuGrimoire = 'grimoire' | 'rituel' | 'domaine' | `ecrit${number}`;

/** La face du jet `champ` au dé `de`, `undefined` tant qu'il n'est pas tombé. */
type LancerDuGrimoire = (champ: ChampDuGrimoire, de: DiceSpec) => number | undefined;

/** L'élément de `liste` que désigne le jet `champ`, le seul sans jet ; `undefined` tant qu'il n'est pas tombé. */
function designe<T>(liste: readonly T[], champ: ChampDuGrimoire, lancer: LancerDuGrimoire): T | undefined {
  const rang = liste.length > 1 ? lancer(champ, { n: 1, sides: liste.length }) : 1;
  return rang === undefined ? undefined : liste[rang - 1];
}

/** Quatre Sorts distincts du Domaine `domaine`, un jet chacun ; `undefined` tant qu'un jet manque. VDM 02 l.23 ; VDM 12 l.645 */
function sortsTires(domaine: string, lancer: LancerDuGrimoire, cat: Catalogue): string[] | undefined {
  const reste = sortsDeGrimoire(domaine, cat);
  const ecrits: string[] = [];
  while (ecrits.length < SORTS_D_UN_GRIMOIRE && reste.length) {
    const sort = designe(reste, `ecrit${ecrits.length + 1}`, lancer);
    if (sort === undefined) return undefined;
    ecrits.push(sort);
    reste.splice(reste.indexOf(sort), 1);
  }
  return ecrits;
}

/** Le contenu d'un grimoire sans auteur connu : un Rituel (`grimoire-rituel-pourcent`), sinon quatre Sorts d'un Domaine à
 *  Vent ; `undefined` tant qu'un jet manque. VDM 12 l.645-653 ; VDM 02 l.23 */
function contenuDeGrimoire(lancer: LancerDuGrimoire, cat: Catalogue): string[] | undefined {
  const rituels = collectionDuCatalogue('spells', cat).filter((sp) => sp.ritual && sp.cn != null).map((sp) => sp.id);
  const jet = lancer('grimoire', { n: 1, sides: 100 });
  if (jet === undefined) return undefined;
  if (jet <= regle('grimoire-rituel-pourcent', cat) && rituels.length) {
    const rituel = designe(rituels, 'rituel', lancer);
    return rituel === undefined ? undefined : [rituel];
  }
  const domaines = collectionDuCatalogue('domains', cat).filter((d) => d.wind && sortsDeGrimoire(d.id, cat).length >= SORTS_D_UN_GRIMOIRE).map((d) => d.id);
  if (!domaines.length) return [];
  const domaine = designe(domaines, 'domaine', lancer);
  return domaine === undefined ? undefined : sortsTires(domaine, lancer, cat);
}

/** L'objet `objet`, écrit par les jets de `lancer` (`contenuDeGrimoire`) si c'est un grimoire vierge et qu'ils sont tous tombés.
 *  VDM 12 l.645-653 */
export function ecrireLeGrimoire<T extends Pick<ItemInstance, 'capabilities' | 'sortsEcrits'>>(objet: T, lancer: LancerDuGrimoire, cat: Catalogue): T {
  if (!itemCapability(objet, 'isGrimoire') || objet.sortsEcrits) return objet;
  const sortsEcrits = contenuDeGrimoire(lancer, cat);
  return sortsEcrits?.length ? { ...objet, sortsEcrits } : objet;
}

/** Les jets d'un grimoire que fixe son `identite` : le même livre s'écrit toujours pareil. */
export const jetsDeLIdentite = (identite: string): LancerDuGrimoire => (champ, { sides }) => 1 + (hashSeed(`grimoire:${identite}:${champ}`) % sides);

/** Écrit chaque grimoire vierge que `c` tient de sa dotation, que fixe l'identité de l'objet : des Sorts de son Domaine
 *  d'Arcane, celui de son auteur. Un héros sans Domaine le garde vierge jusqu'à son Talent ; un autre porteur tient celui
 *  d'un inconnu (`contenuDeGrimoire`). Mute `c`. VDM 02 l.23, l.367-369 ; LDB 47 l.21-23 */
export function ecrireLesGrimoires(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  const vierges = grimoiresPortes(c).filter((i) => !i.sortsEcrits);
  if (!vierges.length) return;
  const domaine = casterTalents(c, cat).find((t) => t.kind === 'arcane' && t.spec)?.spec;
  for (const it of vierges) {
    const fixe = jetsDeLIdentite(`${c.id}:${it.uid}`);
    const ecrits = domaine ? sortsTires(domaine, fixe, cat) : c.kind === 'heros' ? [] : contenuDeGrimoire(fixe, cat);
    if (ecrits?.length) it.sortsEcrits = ecrits;
  }
}

/** Le prédicat « `c` lit ce Sort à son grimoire », ses sorts, Groupes et Talents lus une fois : un Sort d'Arcane à NI
 *  imprimé, qu'un de ses grimoires contient (`ItemInstance.sortsEcrits`), hors de ceux qu'il lance sans livre (`sortsDisponibles`), qu'un de ses Talents ouvre (`talentOuvre`).
 *  LDB 46 l.95-97 ; LDB 47 l.19-21 ; VDM 12 l.644-652 */
function lectureAuGrimoire(c: Combatant, cat: Catalogue): (spell: SpellData) => boolean {
  const ecrits = new Set(grimoiresPortes(c).flatMap((i) => i.sortsEcrits ?? []));
  if (!ecrits.size) return () => false;
  const disponibles = new Set(sortsDisponibles(c, cat));
  const groupes = groupesDe(c, cat);
  const talents = casterTalents(c, cat);
  return (spell) => ecrits.has(spell.id) && spell.family === 'arcane' && spell.cn != null && !disponibles.has(spell.id)
    && talents.some((ct) => talentOuvre(ct, spell, cat)) && sortAccessible(groupes, spell, cat);
}

/** Sort lançable DEPUIS le grimoire porté (`lectureAuGrimoire`). Ne chiffre AUCUN NI. */
export function canCastFromGrimoire(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  return lectureAuGrimoire(c, cat)(spell);
}

/** Ids des sorts que `c` lit à son grimoire (`lectureAuGrimoire`), dans l'ordre du catalogue. */
export function sortsDuGrimoire(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  return collectionDuCatalogue('spells', cat).filter(lectureAuGrimoire(c, cat)).map((sp) => sp.id);
}

/** Ce qui empêche `c` de tenir le grimoire où il lit `spell` (`canCastFromGrimoire`), `null` d'un sort qu'il n'y lit
 *  pas : une main inutilisable, ou, `enCombat`, une main que son set actif occupe. LDB 47 l.21 ; `VDM 12 l.650` ;
 *  CRB 070 l.123 ; LDB 18 l.263 */
export function refusDeLireAuGrimoire(c: Combatant, spell: SpellData, enCombat: boolean, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const set = enCombat ? activeLoadout(c) : null;
  if (!set?.main && !set?.secondaire && deuxMainsUtilisables(c, cat)) return null;
  return !canCastFromGrimoire(c, spell, cat) ? null : { motif: 'grimoireMainsPrises', qui: nomDe(c), sort: { id: spell.id } };
}

/** NI d'un Rituel accompli entre deux aventures. VDM 02 l.777 */
export const ACTIVITE_NI_MODS: CastingNumberMod[] = [
  {
    divide: 2,
    round: 'superieur',
    scope: { kinds: ['rituel'] },
    source: { book: 'vents-de-la-magie', page: 34 },
  },
];
