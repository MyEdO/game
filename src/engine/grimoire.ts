/**
 * Grimoire — apprentissage et mémorisation des sorts (LDB 46 « Mémoriser des
 * Sorts » l.16-20, 47 « Grimoires » l.19-21, et Talents de lanceur, LDB 10) :
 *
 * Le prix de chaque Sort est la donnée du Talent qui l'ouvre (`combat.apprentissage`).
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
import { effectiveTalents } from './talentEffects';
import type { CastingKind } from './combatFeatures/types';
import { itemCapability } from './capabilities';
import type { CastingNumberMod } from './castingNumber';
import { flowPorteUneOp } from './flowCore';
import { groupesDe, groupMatch } from './groups';
import { sortsDisponibles, sortsOuverts } from './sortsDuPnj';
import { activeLoadout, deuxMainsUtilisables } from './items';
import type { RaisonDuRefus } from './journal';
import { carrieresAtteintes } from './advancement';
import { slotCovers, talentSlotsUpTo } from './careerSlots';
import { entreesDeNiveau } from '../data/schemas/catalogue/porteurs';
import { memeSpecialisation, type RefDesignee } from '../data/schemas/grammaire/ref';
import { nomDe } from './nom';

type SpellData = EntreeDuDataset<'spells'>;

type Apprentissage = NonNullable<NonNullable<EntreeDuDataset<'talents'>['combat']>['apprentissage']>;

/** Un nombre, ou le Bonus d'une Caractéristique du lanceur, au moins 1. LDB 10 l.680-686, l.714 */
export type NombreOuBonus = Apprentissage['offerts'];

export interface CasterTalent {
  kind: CastingKind;
  /** Domaine (Feu, Ombres, Nécromancie…) ou Culte (Sigmar…), si spécialisé. */
  spec?: string;
  /** Le Talent par son id. */
  talentId: string;
  /** Nombre de prises du Talent (`times`). */
  niveau: number;
  /** Ce que coûtent ses Sorts ; absent : rien. */
  apprentissage?: Apprentissage;
  /** Les seuls Sorts que ses Carrières lui laissent de ce Talent (`sortsDuTalentBorne`) ; absent : tous. */
  sortsAdmis?: readonly string[];
}

/** Les seuls Sorts du Talent `talent` que les Carrières de `c` lui laissent (`talentBorne`) ; `undefined` si aucune ne le
 *  borne, ou si une autre qu'il a prise l'offre à l'un de ses Niveaux. CRB 071 l.289 */
function sortsDuTalentBorne(c: Combatant, talent: RefDesignee, cat: Catalogue): readonly string[] | undefined {
  const siennes = Object.keys(carrieresAtteintes(c)).map((id) => {
    const borne = entreeDe('careers', id, cat)?.talentBorne;
    return { id, borne: borne && borne.talent.id === talent.id && memeSpecialisation(borne.talent.spec, talent.spec) ? borne : undefined };
  });
  const bornes = siennes.flatMap(({ borne }) => borne?.sorts ?? []);
  if (!bornes.length) return undefined;
  const ouverte = siennes.some(({ id, borne }) => !borne
    && talentSlotsUpTo(entreesDeNiveau(id, cat), Infinity, cat).some((s) => slotCovers(s, talent.id, talent.spec, cat)));
  return ouverte ? undefined : bornes;
}

/** Talents de lanceur du porteur — lus du REGISTRE de talents (castingKind), specs = `spec` de l'instance
 *  (« Invocation (Sigmar) » → 'Sigmar'), jamais un name-match : ajouter un Talent de lanceur = une def. */
export function casterTalents(c: Combatant, cat: Catalogue = catalogueDuProcessus()): CasterTalent[] {
  const out: CasterTalent[] = [];
  for (const t of effectiveTalents(c, cat)) {
    const combat = entreeDe('talents', t.talentId, cat)?.combat;
    if (!combat?.castingKind) continue;
    const sortsAdmis = sortsDuTalentBorne(c, { id: t.talentId, spec: t.spec }, cat);
    out.push({
      kind: combat.castingKind, spec: t.spec || undefined, talentId: t.talentId, niveau: t.times ?? 1,
      ...(combat.apprentissage ? { apprentissage: combat.apprentissage } : {}), ...(sortsAdmis ? { sortsAdmis } : {}),
    });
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

/** LDB 10 ; LDB 46 l.12-14 ; EDOC 13 l.262 ; VDM 02 l.381, l.499 ; CRB 021 l.744 ; CRB 070 l.397 ; CRB 071 l.289 */
export function talentOuvre(t: Pick<CasterTalent, 'kind' | 'spec' | 'apprentissage' | 'sortsAdmis'>, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (t.sortsAdmis && !t.sortsAdmis.includes(spell.id)) return false;
  const fam = familyOf(spell);
  if (t.kind === 'chaos') {
    if (fam === 'arcane') return arcaneDomainsOf(spell, cat) === null;
    return fam === 'chaos' && (t.spec == null || estArcaneDuChaos(spell, cat) || entreeDe('gods', t.spec, cat)?.chaosSpells?.includes(spell.id) === true);
  }
  if (fam !== t.kind) return false;
  if (fam === 'arcane') {
    const allowed = arcaneDomainsOf(spell, cat);
    const libres = t.apprentissage?.domaines;
    if (libres) return !spell.ritual && libres.some((d) => allowed?.includes(d));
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
  const pratiques = casterTalents(c, cat).flatMap((t) => (t.kind === 'arcane' && t.spec ? [t.spec] : []));
  return (admis === null ? pratiques[0] : admis.find((d) => pratiques.includes(d))) ?? spell.domainId?.id;
}

/** Ce que `domaineDuLancement` lit d'un sort : son id au catalogue et son Domaine. */
type SortAuDomaine = { id?: string; domainId?: { id: string } };

/** `spell` rendu au Domaine où `c` le lance (`domaineDuLancement`), pour les lecteurs d'attributs de Domaine. */
export function auDomaineDuLancement<S extends SortAuDomaine>(c: Combatant, spell: S, cat: Catalogue = catalogueDuProcessus()): S {
  const id = domaineDuLancement(c, spell, cat);
  return id === spell.domainId?.id ? spell : { ...spell, domainId: id ? { id } : undefined };
}

/** Un Sort payé est-il une prise de plus du Talent `t` (`unePrise`) ? Un Rituel ne coûte que ses PX imprimés.
 *  LDB 10 l.706-708 ; VDM 02 l.381-383 */
export const vautUnePrise = (t: Pick<CasterTalent, 'apprentissage'>, spell: SpellData): boolean => t.apprentissage?.unePrise === true && !spell.ritual;

/** Les Points de Corruption que vaut l'apprentissage de `spell` par le Talent `t`. LDB 10 l.706-708 ; CRB 021 l.119 */
export const corruptionDuSort = (t: Pick<CasterTalent, 'apprentissage'>, spell: SpellData): number => spell.ritual ? 0 : t.apprentissage?.corruption ?? 0;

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

/** Le Talent de `talents` qui ouvre `spell` : le premier, ou, d'Arcane, celui du Domaine où `c` le lance
 *  (`domaineDuLancement`). */
function talentDuSort(c: Combatant, talents: readonly CasterTalent[], spell: SpellData, cat: Catalogue): CasterTalent | undefined {
  const premier = talents.find((t) => talentOuvre(t, spell, cat));
  if (premier?.kind !== 'arcane') return premier;
  const domaine = domaineDuLancement(c, spell, cat);
  return talents.find((t) => t.kind === 'arcane' && t.spec !== undefined && t.spec === domaine && talentOuvre(t, spell, cat)) ?? premier;
}

/** Les sorts connus de `c`, hors Rituels, que le Talent `talent` lui ouvre ; la Magie du Chaos ne compte que ceux qu'aucun
 *  autre Talent n'ouvre. LDB 10 l.706-708 ; VDM 02 l.381-383 ; CRB 021 l.35 */
export function sortsDuTalent(c: Combatant, talent: Pick<CasterTalent, 'talentId' | 'spec'>, cat: Catalogue = catalogueDuProcessus()): string[] {
  const talents = casterTalents(c, cat);
  const ordonnes = [...talents.filter((t) => t.kind !== 'chaos'), ...talents.filter((t) => t.kind === 'chaos')];
  return (c.spells ?? []).filter((id) => {
    const sp = entreeDe('spells', id, cat);
    const ouvrant = sp && !sp.ritual ? talentDuSort(c, ordonnes, sp, cat) : undefined;
    return ouvrant !== undefined && ouvrant.talentId === talent.talentId && ouvrant.spec === (talent.spec || undefined);
  });
}

/** Le Talent du héros qui rend CE sort apprenable (`talentDuSort`). */
export function eligibleTalent(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): CasterTalent | undefined {
  if (!sortAccessible(groupesDe(c, cat), spell, cat)) return undefined;
  return talentDuSort(c, casterTalents(c, cat), spell, cat);
}

/** Le Talent suspendu (`suppressTalents`) sans lequel rien n'ouvre `spell` à `c`, sinon `null` ; un effet `sortOuvert` en
 *  tient lieu. CRB 070 l.193 */
export function talentSuspenduDuSort(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): string | null {
  if (eligibleTalent(c, spell, cat) || sortsOuverts(c).some((o) => o.spell === spell.id)) return null;
  const sansSuspension = { ...c, activeEffects: c.activeEffects?.filter((e) => !e.suppressedSource) };
  return eligibleTalent(sansSuspension, spell, cat)?.talentId ?? null;
}

/** Le Rituel `spell` se joue-t-il : il déclare ses effets et ses conséquences (`ritual.echec`, séquence vide quand le
 *  livre n'en imprime aucune). Sinon sa dette est au manifeste. VDM 02 l.391-393 */
export function rituelJouable(spell: SpellData): boolean {
  return spell.ritual?.echec !== undefined && spell.effects !== undefined && flowPorteUneOp(spell.effects, () => true);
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

/** Le coût en PX d'apprendre `spell` maintenant (`prixDuSort`) ; `null` si `verdictApprentissage` n'est pas `eligible`. */
export function spellCost(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), maitre?: MaitreDesSorts): number | null {
  if (verdictApprentissage(c, spell, cat, maitre) !== 'eligible') return null;
  return prixDuSort(c, spell, c.spells ?? [], cat);
}

/** Le prix en PX de `spell` pour `c` quand il connaît déjà les sorts `connus`, dans l'ordre d'achat : celui qu'un Rituel
 *  imprime, sinon le barème du Talent qui l'ouvre (`combat.apprentissage`) ; rien sans barème ; `null` sans Talent
 *  (`eligibleTalent`). VDM 02 l.383 ; LDB 10 l.625, l.680-686, l.704-708, l.714 ; CRB 021 l.31-35, l.115-121, l.346, l.466,
 *  l.744 */
export function prixDuSort(c: Combatant, spell: SpellData, connus: readonly string[], cat: Catalogue = catalogueDuProcessus()): number | null {
  const talent = eligibleTalent(c, spell, cat);
  if (!talent) return null;
  if (spell.ritual) return ritualReduction(c, spell, cat)?.xp ?? spell.ritual.xp;
  const bareme = talent.apprentissage;
  if (!bareme) return 0;
  const avecLesConnus: Combatant = { ...c, spells: [...connus] };
  const nombre = (v: NombreOuBonus) => typeof v === 'number' ? v : Math.max(1, bonus(effectiveChar(c, v.bonusOf, cat)));
  const tenus = sortsDuTalent(avecLesConnus, talent, cat).length;
  if (tenus < nombre(bareme.offerts) * (bareme.unePrise ? talent.niveau : 1)) return 0;
  const comptes = bareme.domaines || talent.kind === 'chaos' ? tenus : knownCount(avecLesConnus, talent.kind, cat);
  const tranche = Math.min(bareme.plafond ?? Infinity, Math.ceil(comptes / nombre(bareme.tranche)));
  return bareme.cout + bareme.pas * (Math.max(1, tranche) - 1);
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

/** Un objet-grimoire dans le paquetage (LDB 47 l.19-21 — lecture à deux mains). Capacité par-OBJET
 *  `isGrimoire`, NON gatée sur le port (un grimoire dans le sac reste lisible) — lue PAR ID dans le
 *  catalogue (≠ nom — multilangue-safe). */
export function carriedGrimoire(c: Combatant): ItemInstance | undefined {
  return (c.items ?? []).find((i) => itemCapability(i, 'isGrimoire') && !i.destroyed);
}

/** Le prédicat « `c` lit ce Sort à son grimoire », ses sorts, Groupes et Talents lus une fois : un Sort d'Arcane à NI
 *  imprimé, hors de ceux qu'il lance sans livre (`sortsDisponibles`), qu'un de ses Talents ouvre (`talentOuvre`).
 *  LDB 46 l.95-97 ; LDB 47 l.19-21 ; VDM 12 l.644-652 ; CRB 070 l.123 */
function lectureAuGrimoire(c: Combatant, cat: Catalogue): (spell: SpellData) => boolean {
  if (!carriedGrimoire(c)) return () => false;
  const disponibles = new Set(sortsDisponibles(c, cat));
  const groupes = groupesDe(c, cat);
  const talents = casterTalents(c, cat).filter((ct) => !ct.apprentissage?.domaines);
  return (spell) => spell.family === 'arcane' && spell.cn != null && !disponibles.has(spell.id)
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
