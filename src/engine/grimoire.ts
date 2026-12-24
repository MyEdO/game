/**
 * Grimoire : apprentissage et mémorisation des sorts, au barème du Talent de lanceur (`talents.json › baremeDesSorts`).
 * LDB 10 l.105-109, l.625, l.680-722 ; LDB 46 l.16-20 ; LDB 47 l.19-21 ; CRB 021
 *
 * Objet grimoire (LDB 46 l.95-97, 47 l.19-21) : ÉLIGIBILITÉ (`canCastFromGrimoire`) et NI de lecture
 * (`GRIMOIRE_NI_MODS`), mains qu'elle prend (`refusDeLireAuGrimoire`).
 */
import { Combatant, type CharKey, type ItemInstance } from './types';
import { bonus, caracDeProfil } from './characteristics';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { effectiveTalents } from './talentEffects';
import type { CastingKind } from './combatFeatures/types';
import { itemCapability } from './capabilities';
import type { CastingNumberMod } from './castingNumber';
import { groupesDe, groupMatch } from './groups';
import { sortsDisponibles } from './sortsDuPnj';
import { activeLoadout, deuxMainsUtilisables } from './items';
import type { RaisonDuRefus } from './journal';
import { nomDe } from './nom';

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

/** Le nombre de Bénédictions au choix que donne chaque Talent de Prière du culte de `t` (`gods.json › prieresAuChoix`),
 *  `undefined` si son culte n'en donne pas au choix. ADE3 53 l.13-15 */
function prieresAuChoixDe(t: Pick<CasterTalent, 'kind' | 'spec'>, cat: Catalogue): { beni: number; invocation: number } | undefined {
  return (t.kind === 'beni' || t.kind === 'invocation') && t.spec ? entreeDe('gods', t.spec, cat)?.prieresAuChoix : undefined;
}

/** LDB 10 ; LDB 46 l.12-14 ; EDOC 13 l.262 ; ADE3 53 l.13-15 */
export function talentOuvre(t: Pick<CasterTalent, 'kind' | 'spec'>, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  const fam = familyOf(spell);
  if (t.kind === 'chaos') {
    if (fam === 'arcane') return spell.commun === true;
    return fam === 'chaos' && (t.spec == null || estArcaneDuChaos(spell, cat) || entreeDe('gods', t.spec, cat)?.chaosSpells?.includes(spell.id) === true);
  }
  const benitAuChoix = t.kind === 'invocation' && prieresAuChoixDe(t, cat) !== undefined;
  if (fam !== (benitAuChoix ? 'beni' : t.kind)) return false;
  if (fam === 'arcane') {
    const allowed = arcaneDomainsOf(spell, cat);
    return allowed == null || t.spec == null || allowed.includes(t.spec);
  }
  // Culte ou Dieu par `gods.id` (miracles/blessings), JAMAIS le `subType` (libellé d'affichage).
  if (fam === 'invocation') return t.spec == null || entreeDe('gods', t.spec, cat)?.miracles?.includes(spell.id) === true;
  if (fam === 'beni') return t.spec == null || entreeDe('gods', t.spec, cat)?.blessings?.includes(spell.id) === true;
  return true;
}

/**
 * Le porteur des Groupes `groupes` peut-il apprendre `spell` au regard des listes PROPRES d'un Groupe (`groups.json`
 * `pettySpells`) : un sort qu'un Groupe liste n'est ouvert qu'à ses membres (LRCC 23 l.37) ; le membre d'un Groupe à
 * listes propres n'apprend ni la Magie mineure ordinaire ni les Sorts d'Arcane communs (LRCC 23 l.15, l.37), sauf
 * règle `magie-skaven-sorts-ordinaires`. MyEdO/game#5888
 */
export function ouvertAuxGroupes(groupes: readonly string[], spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  const aListesPropres = collectionDuCatalogue('groups', cat).filter((g) => g.pettySpells?.length);
  const listants = aListesPropres.filter((g) => g.pettySpells!.includes(spell.id));
  if (listants.length) return listants.some((g) => groupMatch(g.id, groupes, cat));
  if (spell.family !== 'mineure' && spell.commun !== true) return true;
  return !aListesPropres.some((g) => groupMatch(g.id, groupes, cat)) || regle('magie-skaven-sorts-ordinaires', cat);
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

/** Le Domaine que porte la famille d'incantation `famille`, dont les Sorts n'en nomment aucun (`domains.json › famille`). */
export const domaineDeLaFamille = (famille: CastingKind | undefined, cat: Catalogue): string | undefined =>
  famille && collectionDuCatalogue('domains', cat).find((d) => d.famille === famille)?.id;

/** Le Domaine d'un Sort pour un objet qui en sert un : le sien, sinon celui de sa famille. */
export const domaineAssocie = (spell: SortAuDomaine & { family?: CastingKind }, cat: Catalogue): string | undefined =>
  spell.domainId?.id ?? domaineDeLaFamille(spell.family, cat);

/** Sorts connus que seule la Magie du Chaos ouvre : ceux des prises du Talent. LDB 10 l.706-708 */
function sortsDesPrises(c: Combatant, cat: Catalogue): number {
  const talents = casterTalents(c, cat);
  return (c.spells ?? []).map((id) => entreeDe('spells', id, cat)).filter((sp): sp is SpellData =>
    sp !== undefined && talents.some((t) => t.kind === 'chaos' && talentOuvre(t, sp, cat))
    && !talents.some((t) => t.kind !== 'chaos' && talentOuvre(t, sp, cat))).length;
}

/** Une quantité du barème pour `c` : son nombre, ou le Bonus de la Caractéristique de son profil. */
const quantiteDuBareme = (c: Combatant, q: number | { bonusOf: CharKey }, cat: Catalogue): number =>
  (typeof q === 'number' ? q : bonus(caracDeProfil(c, q.bonusOf, cat)));

/** Le nombre de sorts que le Talent `t` donne à `c` au choix : celui de son culte (`prieresAuChoixDe`), sinon du barème du
 *  Talent (`baremeDesSorts › offerts`) ; `undefined` s'il n'en chiffre aucun. */
export function offertsDuTalent(c: Combatant, t: CasterTalent, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const auChoix = prieresAuChoixDe(t, cat);
  if (auChoix) return t.kind === 'beni' ? auChoix.beni : auChoix.invocation;
  const bareme = entreeDe('talents', t.talentId, cat)?.baremeDesSorts;
  return bareme?.offerts === undefined ? undefined : quantiteDuBareme(c, bareme.offerts, cat) * (bareme.parPrise ? t.niveau : 1);
}

/** Les sorts de `c` que compte le barème de `t` : ceux de sa famille, ceux des prises du Chaos (`sortsDesPrises`), ou, sous
 *  Invocation d'un culte à Bénédictions au choix, celles que Béni ne donne pas. ADE3 53 l.15 */
function connusAuBareme(c: Combatant, t: CasterTalent, cat: Catalogue): number {
  if (t.kind === 'chaos') return sortsDesPrises(c, cat);
  if (t.kind !== 'invocation' || !prieresAuChoixDe(t, cat)) return knownCount(c, t.kind, cat);
  const deBeni = casterTalents(c, cat).reduce((n, x) => n + (x.kind === 'beni' ? offertsDuTalent(c, x, cat) ?? 0 : 0), 0);
  return Math.max(0, knownCount(c, 'beni', cat) - deBeni);
}

/** Le prix en PX que le Talent `t` donne à `spell` pour `c`, `null` s'il ne l'ouvre pas ou n'en donne plus : les PX
 *  imprimés d'un Rituel (VDM 02 l.383, `ritualReduction`), rien sous ce qu'il offre (`offertsDuTalent`), puis son
 *  barème, `null` d'un Talent sans barème qui a tout donné. LDB 10 l.625, l.682-722 ; CRB 021 l.35-43 ; ADE3 53 l.13-15 */
function prixParLeTalent(c: Combatant, t: CasterTalent, spell: SpellData, cat: Catalogue): number | null {
  if (!talentOuvre(t, spell, cat)) return null;
  if (spell.ritual) return ritualReduction(c, spell, cat)?.xp ?? spell.ritual.xp;
  const offerts = offertsDuTalent(c, t, cat);
  const connus = connusAuBareme(c, t, cat);
  const bareme = entreeDe('talents', t.talentId, cat)?.baremeDesSorts;
  if (!bareme) return connus < (offerts ?? Number.POSITIVE_INFINITY) ? 0 : null;
  if (connus < (offerts ?? 0)) return 0;
  const rang = bareme.bande === undefined ? 1 : Math.max(1, Math.ceil(connus / Math.max(1, quantiteDuBareme(c, bareme.bande, cat))));
  return bareme.px * Math.min(rang, bareme.bandes ?? Number.POSITIVE_INFINITY);
}

/** Le Talent de `c` par lequel `spell` s'apprend quand il connaît les sorts `connus`, et son prix (`prixParLeTalent`) ;
 *  `undefined` sans Talent qui l'ouvre, ou d'un sort fermé à ses Groupes (`ouvertAuxGroupes`). */
function apprentissageDuSort(c: Combatant, spell: SpellData, connus: readonly string[], cat: Catalogue): { talent: CasterTalent; prix: number } | undefined {
  if (!ouvertAuxGroupes(groupesDe(c, cat), spell, cat)) return undefined;
  const avecLesConnus: Combatant = { ...c, spells: connus.filter((id) => id !== spell.id) };
  for (const talent of casterTalents(c, cat)) {
    const prix = prixParLeTalent(avecLesConnus, talent, spell, cat);
    if (prix !== null) return { talent, prix };
  }
  return undefined;
}

/** Le Talent du héros qui rend CE sort apprenable (`apprentissageDuSort`). */
export function eligibleTalent(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): CasterTalent | undefined {
  return apprentissageDuSort(c, spell, c.spells ?? [], cat)?.talent;
}

/** Le Talent `talentId` se reprend-il à chaque sort acheté (`baremeDesSorts › parPrise`) ? LDB 10 l.708 */
export const talentRepris = (talentId: string, cat: Catalogue): boolean => entreeDe('talents', talentId, cat)?.baremeDesSorts?.parPrise === true;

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

/** Verdict d'apprentissage de `spell` par `c` (LDB 46 l.14-20, LDB 10, #2312). */
export type VerdictApprentissage = 'dejaConnu' | 'nonEligible' | 'eligible';

export function verdictApprentissage(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): VerdictApprentissage {
  if ((c.spells ?? []).some((x) => x === spell.id)) return 'dejaConnu';
  return eligibleTalent(c, spell, cat) ? 'eligible' : 'nonEligible';
}

/** Coût en PX pour apprendre `spell` maintenant (`prixDuSort`) ; `null` si `verdictApprentissage` n'est pas `eligible`. */
export function spellCost(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): number | null {
  if (verdictApprentissage(c, spell, cat) !== 'eligible') return null;
  return prixDuSort(c, spell, c.spells ?? [], cat);
}

/** Le prix en PX de `spell` pour `c` quand il connaît déjà les sorts `connus`, dans l'ordre d'achat ; `null` sans Talent
 *  par lequel l'apprendre (`apprentissageDuSort`). */
export function prixDuSort(c: Combatant, spell: SpellData, connus: readonly string[], cat: Catalogue = catalogueDuProcessus()): number | null {
  return apprentissageDuSort(c, spell, connus, cat)?.prix ?? null;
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
 *  LDB 46 l.95-97 ; LDB 47 l.19-21 ; VDM 12 l.644-652 */
function lectureAuGrimoire(c: Combatant, cat: Catalogue): (spell: SpellData) => boolean {
  if (!carriedGrimoire(c)) return () => false;
  const disponibles = new Set(sortsDisponibles(c, cat));
  const groupes = groupesDe(c, cat);
  const talents = casterTalents(c, cat);
  return (spell) => spell.family === 'arcane' && spell.cn != null && !disponibles.has(spell.id)
    && talents.some((ct) => talentOuvre(ct, spell, cat)) && ouvertAuxGroupes(groupes, spell, cat);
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

/** NI d'un Sort lu au grimoire (LDB 47 l.21, `VDM 12 l.646-647`) — modificateurs en donnée, passés
 *  par la primitive UNIQUE `effectiveCastingNumber` comme tout autre porteur. */
export const GRIMOIRE_NI_MODS: CastingNumberMod[] = [
  {
    multiply: 2,
    scope: { kinds: ['sort'] },
    source: { book: 'vents-de-la-magie', page: 164 },
    desc: 'Lors du lancement de Sort son NI est doublé.',
  },
  {
    multiply: 4,
    scope: { kinds: ['rituel'] },
    source: { book: 'vents-de-la-magie', page: 164 },
    desc: "Dans le cas d'un Rituel, son NI est quadruplé.",
  },
];
