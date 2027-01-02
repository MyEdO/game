/**
 * Grimoire : apprentissage et mémorisation des sorts. Le prix de chaque Sort est la donnée du Talent qui l'ouvre
 * (`combat.apprentissage`). LDB 10 l.105-109, l.623, l.679-719 ; LDB 46 l.16-20 ; LDB 47 l.19-21 ; CRB 021 ; ADE3 53 l.13-15
 *
 * Objet grimoire (LDB 46 l.98-100, LDB 47 l.19-21) : ÉLIGIBILITÉ (`canCastFromGrimoire`) et mains qu'elle prend
 * (`refusDeLireAuGrimoire`) ; son NI de lecture est le champ `niDuGrimoire` de la règle « Test d'Incantation ».
 */
import { Combatant, type ItemInstance } from './types';
import { bonus, caracDeProfil } from './characteristics';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  estPropose,
  entreeDeLEdition,
  regle,
  type Catalogue,
  type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { effectiveTalents } from './talentsPossedes';
import { collecteDeLaFiche, surFichesFigees } from './fichesFigees';
import { prixRemise } from './talentEffects';
import type { CastingKind } from './combatFeatures/types';
import { itemCapability } from './capabilities';
import { effectiveCastingNumber, type CastingNumberMod } from './castingNumber';
import { flowPorteUneOp } from './flowCore';
import { groupesDe, groupMatch } from './groups';
import { sortsDisponibles, sortsOublies, sortsOuverts } from './sortsDuPnj';
import { activeLoadout, deuxMainsUtilisables } from './items/lots';
import { canauxDuDomaine } from './items/gabarit';
import type { RaisonDuRefus } from './raisonsDuRefus';
import { carrieresAtteintes } from './advancement';
import { slotCovers, talentSlotsUpTo } from './careerSlots';
import { entreesDeNiveau } from '../data/schemas/catalogue/porteurs';
import { nomDe } from './nom';
import { maxBy } from './pick';
import { ventsDominants, type MagicEnvironment } from './magicEnvironment';
import { copieDeSort, politiqueDIncantation } from './politiqueDIncantation';
import { resolveQualities } from './qualities/dispatch';
import { avecSesParticularites } from './items/connaissance';
import { findTableEntry } from './tables';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { hashSeed, type DiceSpec } from './dice';
import { competencesDeBase } from './skills';
import { memeSpecialisation, refCouvre, type RefDesignee, type Id } from '../data/schemas/grammaire/ref';
import { refLabel } from '../data/schemas/catalogue/libelles';

type SpellData = EntreeDuDataset<'spells'>;

type Apprentissage = NonNullable<NonNullable<EntreeDuDataset<'talents'>['combat']>['apprentissage']>;

/** Un nombre, ou le Bonus d'une Caractéristique du lanceur, au moins 1. LDB 10 l.679-685, l.711 */
export type NombreOuBonus = Apprentissage['offerts'];

/** Un Talent qui fait de son porteur un lanceur de sorts, avec sa famille de lancement. */
export interface CasterTalent {
  kind: CastingKind;
  /** Domaine (Feu, Ombres, Nécromancie…) ou Culte (Sigmar…), si spécialisé. */
  spec?: string;
  /** Le Talent par son id. */
  talentId: string;
  /** Nombre de prises du Talent (`times`). */
  niveau: number;
  /** Le Talent n'ouvre que les Sorts de son Domaine (`combat.domaine`), sans les Sorts d'Arcane communs. HEPG 38 l.23 */
  seulDomaine?: true;
  /** Ce que coûtent ses Sorts ; absent : rien. */
  apprentissage?: Apprentissage;
  /** Le nombre de Sorts offerts que son acquisition a fixé (`TalentInstance.sortsOfferts`). LDB 10 l.711 */
  sortsOfferts?: number;
  /** Les seuls Sorts que ses Carrières lui laissent de ce Talent (`sortsDuTalentBorne`) ; absent : tous. */
  sortsAdmis?: readonly string[];
}

/** Les seuls Sorts du Talent `talent` que les Carrières de `c` lui laissent (`talentsBornes`) ; `undefined` si aucune ne le
 *  borne, ou si une autre qu'il a prise l'offre à l'un de ses Niveaux. CRB 071 l.289 ; VDM 15 l.92-100 */
function sortsDuTalentBorne(c: Combatant, talent: RefDesignee, cat: Catalogue): readonly string[] | undefined {
  const siennes = Object.keys(carrieresAtteintes(c)).map((id) => {
    const borne = entreeDe('careers', id, cat)?.talentsBornes?.find((b) => b.talent.id === talent.id && memeSpecialisation(b.talent.spec, talent.spec));
    return { id, borne };
  });
  const bornes = siennes.flatMap(({ borne }) => borne?.spells ?? []);
  if (!bornes.length) return undefined;
  const ouverte = siennes.some(({ id, borne }) => !borne
    && talentSlotsUpTo(entreesDeNiveau(id, cat), Infinity, cat).some((s) => slotCovers(s, talent.id, talent.spec, cat)));
  return ouverte ? undefined : bornes;
}

/** Talents de lanceur du porteur — lus du REGISTRE de talents (castingKind), specs = `spec` de l'instance
 *  (« Invocation (Sigmar) » → 'Sigmar'), jamais un name-match : ajouter un Talent de lanceur = une def. */
export function casterTalents(c: Combatant, cat: Catalogue = catalogueDuProcessus()): CasterTalent[] {
  return collecteDeLaFiche(c, 'talentsDeLanceur', cat, () => collecterLesTalentsDeLanceur(c, cat));
}

function collecterLesTalentsDeLanceur(c: Combatant, cat: Catalogue): CasterTalent[] {
  const out: CasterTalent[] = [];
  for (const t of effectiveTalents(c, cat)) {
    const combat = entreeDe('talents', t.talentId, cat)?.combat;
    if (!combat?.castingKind) continue;
    const sortsAdmis = sortsDuTalentBorne(c, { id: t.talentId, spec: t.spec }, cat);
    out.push({
      kind: combat.castingKind, spec: combat.domain?.id ?? (t.spec || undefined), talentId: t.talentId, niveau: t.times ?? 1,
      ...(combat.domain ? { seulDomaine: true as const } : {}), ...(combat.apprentissage ? { apprentissage: combat.apprentissage } : {}), ...(sortsAdmis ? { sortsAdmis } : {}), ...('sortsOfferts' in t ? { sortsOfferts: t.sortsOfferts } : {}),
    });
  }
  return out;
}

/** Famille d'achat d'un sort (pour le comptage et l'éligibilité). */
function familyOf(spell: SpellData): SpellData['famille'] {
  return spell.famille; // famille STABLE portée par la donnée, jamais déduite du libellé `type` (multilangue)
}

/** Les Domaines d'Arcane que `c` pratique, dans l'ordre de ses Talents. */
export function domainesPratiques(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  return [...new Set(casterTalents(c, cat).flatMap((t) => (t.kind === 'arcane' && t.spec ? [t.spec] : [])))];
}

/** Les Domaines d'Arcane que `c` pratique et dont le Talent ouvre `spell` (`talentOuvre`). */
function domainesOuvrant(c: Combatant, spell: SpellData, cat: Catalogue): string[] {
  return [...new Set(casterTalents(c, cat).flatMap((t) => (t.kind === 'arcane' && t.spec && talentOuvre(t, spell, cat) ? [t.spec] : [])))];
}

/** Les Domaines sous lesquels `c` a retenu le sort `spellId` (`Combatant.sortsParDomaine`). HEPG 35 l.27 */
export function domainesRetenus(c: Pick<Combatant, 'sortsParDomaine'>, spellId: string): string[] {
  return Object.entries(c.sortsParDomaine ?? {}).flatMap(([domaine, sorts]) => (sorts?.includes(spellId) ? [domaine] : []));
}

/** Les sorts connus de `c`, chacun autant de fois qu'il est retenu sous un Domaine : ce que compte leur prix.
 *  HEPG 35 l.27 */
export function sortsRetenus(c: Pick<Combatant, 'spells' | 'sortsParDomaine'>): string[] {
  return (c.spells ?? []).flatMap((id) => Array<string>(Math.max(1, domainesRetenus(c, id).length)).fill(id));
}

/** Le sort `spell` se retient-il sous un Domaine : commun ou à plusieurs Vents. HEPG 35 l.27, l.43 */
const seRetientSousUnDomaine = (spell: SpellData): boolean => spell.commun === true || spell.ventsDeMagie !== undefined;

/** Les Domaines sous lesquels `c` peut encore retenir `spell` : chaque Domaine qu'il pratique pour un Sort commun, un
 *  seul des siens pour un Sort à plusieurs Vents ; aucun pour un sort déjà connu sans inscription. HEPG 35 l.27, l.43 */
export function domainesOuRetenir(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): string[] {
  if (!seRetientSousUnDomaine(spell)) return [];
  const retenus = domainesRetenus(c, spell.id);
  if (c.spells?.includes(spell.id) && (spell.ventsDeMagie || !retenus.length)) return [];
  return domainesOuvrant(c, spell, cat).filter((d) => !retenus.includes(d));
}

/** Retient le sort `spell` : l'ajoute aux sorts connus de `c` et, s'il se retient sous un Domaine, l'inscrit sous
 *  `domaine`, le premier que `c` peut encore lui donner (`domainesOuRetenir`) à défaut. Seule écriture des deux, avec `oublierLeSort`.
 *  LDB 46 l.20 ; HEPG 35 l.27 */
export function retenirLeSort(c: Combatant, spell: SpellData, domaine: string | undefined, cat: Catalogue = catalogueDuProcessus()): void {
  const sous = domaine ?? (c.spells?.includes(spell.id) ? undefined : domainesOuRetenir(c, spell, cat)[0]);
  if (!c.spells?.includes(spell.id)) c.spells = [...(c.spells ?? []), spell.id];
  if (sous !== undefined) c.sortsParDomaine = { ...c.sortsParDomaine, [sous]: [...(c.sortsParDomaine?.[sous] ?? []), spell.id] };
}

/** `c` oublie le sort `spellId` : sous le seul `domaine` s'il le retient encore sous un autre, sinon entièrement.
 *  CRB 070 l.208 ; CRB 021 l.35 ; HEPG 35 l.27 */
export function oublierLeSort(c: Combatant, spellId: string, domaine?: string): void {
  const gardes = domaine === undefined ? [] : domainesRetenus(c, spellId).filter((d) => d !== domaine);
  if (!gardes.length) c.spells = c.spells?.filter((id) => id !== spellId);
  if (c.sortsParDomaine) c.sortsParDomaine = Object.fromEntries(Object.entries(c.sortsParDomaine).map(([d, sorts]) => [d, gardes.includes(d) ? sorts : sorts?.filter((id) => id !== spellId)]));
}

/** Le sort connu `id` de `c` tel qu'il se nomme : sous chaque Domaine où il est retenu dès que `c` en pratique plusieurs,
 *  seul sinon. HEPG 35 l.27 */
export function sortDesigne(c: Combatant, id: string, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  const sous = domainesPratiques(c, cat).length > 1 ? domainesRetenus(c, id) : [];
  return sous.length ? sous.map((spec) => ({ id, spec })) : [{ id }];
}

/** Le nom du sort `id` que `c` a : avec le Domaine sous lequel il le retient quand il n'y en a qu'un (`sortDesigne`), son
 *  libellé sinon, le lancement réglant le Domaine. HEPG 35 l.27-29 */
export function nomDuSort(c: Combatant, id: string, cat: Catalogue = catalogueDuProcessus()): string {
  const [ref, ...autres] = sortDesigne(c, id, cat);
  return refLabel('spells', autres.length ? { id } : ref, undefined, cat);
}

/** Nombre de sorts de la famille parmi `connus` (référence des bandes de coût). */
export function knownCount(connus: readonly string[], famille: CasterTalent['kind'], cat: Catalogue = catalogueDuProcessus()): number {
  let n = 0;
  for (const x of connus) {
    const sp = entreeDe('spells', x, cat);
    if (sp && familyOf(sp) === famille) n++;
  }
  return n;
}

/** Nombre de Sorts connus d'un Domaine PRÉCIS : de son `domainId`, que le Domaine liste (`extraSpells`), ou retenu
 *  sous lui (`domainesRetenus`), sous le premier Domaine où il se lance sans inscription ; hors de ceux que compte un des
 *  Domaines `anterieurs`. LDB 46 l.180 ; VDM 10 l.190 ; LRCC 23 l.105 ; LDB 47 l.307 ; HEPG 35 l.25-27 */
export function domainSpellsKnown(c: Combatant, domainId: string, cat: Catalogue = catalogueDuProcessus(), anterieurs: readonly string[] = []): number {
  const sous = (id: string, domaine: string): boolean => {
    if (entreeDe('domains', domaine, cat)?.extraSpells?.some((x) => x === id)) return true;
    const sp = entreeDe('spells', id, cat);
    if (!sp || !seRetientSousUnDomaine(sp)) return sp?.domain?.id === domaine;
    const retenus = domainesRetenus(c, id);
    return retenus.length ? retenus.includes(domaine) : domainesDuLancement(c, sp, cat)[0] === domaine;
  };
  return (c.spells ?? []).filter((id) => sous(id, domainId) && !anterieurs.some((d) => sous(id, d))).length;
}

/**
 * Domaines ADMIS par une entrée d'Arcane — LISTE, jamais un Domaine unique. Un Rituel imprime sa
 * rubrique **Type** (`VDM 12 l.23` : « Un lanceur de sorts qui ne pratique pas l'un des Domaines
 * listés ne peut pas y prendre part »), qui admet de UN à HUIT Domaines ; un Sort ordinaire admet son
 * `domainId` et les Domaines qui le listent (`extraSpells`, LRCC 23 l.105, VDM 98 l.39). `null` = aucune
 * restriction : Sort d'Arcane commun (`commun`, LDB 47 l.307), ou Rituel ouvert à tout Domaine (liste vide).
 * Liste vide = aucun Domaine ne l'ouvre. Un Sort à plusieurs Vents admet chacun des siens (`vents`), qu'il exige
 * ensemble (`canaliseSesVents`). MyEdO/game#5868 ; HEPG 37 l.5
 */
export function arcaneDomainsOf(spell: SpellData, cat: Catalogue = catalogueDuProcessus()): string[] | null {
  const listed = spell.ritual?.domains;
  if (listed) return listed.length ? listed : null;
  if (spell.commun) return null;
  if (spell.ventsDeMagie) return [...spell.ventsDeMagie];
  const listants = collectionDuCatalogue('domains', cat).filter((d) => d.extraSpells?.includes(spell.id)).map((d) => d.id);
  return spell.domain ? [spell.domain.id, ...listants] : listants;
}

/** Le sort est-il un Sort d'Arcanes du Chaos : de la Magie du Chaos, d'aucun Dieu Sombre (`gods.json`). EDOC 103 l.3-5 */
export function estArcaneDuChaos(spell: SpellData, cat: Catalogue): boolean {
  return spell.famille === 'chaos' && !collectionDuCatalogue('gods', cat).some((g) => g.chaosSpells?.includes(spell.id));
}

/** Le nombre de Bénédictions au choix que donne chaque Talent de Prière du culte de `t` (`gods.json › prieresAuChoix`),
 *  `undefined` si son culte n'en donne pas au choix. ADE3 53 l.13-15 */
function prieresAuChoixDe(t: Pick<CasterTalent, 'kind' | 'spec'>, cat: Catalogue): { beni: number; invocation: number } | undefined {
  return (t.kind === 'beni' || t.kind === 'invocation') && t.spec ? entreeDe('gods', t.spec, cat)?.prieresAuChoix : undefined;
}

/** Les Miracles que le culte de `dieu` ouvre à ses fidèles, les facultatifs sous leur règle (`miracles-facultatifs`). PDTC 35 l.5 */
export function miraclesDuDieu(dieu: string | undefined, cat: Catalogue): readonly Id<'spell'>[] {
  const { miracles = [], miraclesFacultatifs } = entreeDe('gods', dieu, cat) ?? {};
  return miraclesFacultatifs && regle('miracles-facultatifs', cat) ? [...miracles, ...miraclesFacultatifs] : miracles;
}

/** LDB 10 ; LDB 46 l.12-14 ; EDOC 102 l.5 ; VDM 12 l.23, l.139 ; CRB 021 l.744 ; CRB 070 l.397 ; CRB 071 l.289 ; ADE3 53 l.13-15 */
export function talentOuvre(t: Pick<CasterTalent, 'kind' | 'spec' | 'seulDomaine' | 'apprentissage' | 'sortsAdmis'>, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (t.sortsAdmis && !t.sortsAdmis.includes(spell.id)) return false;
  const fam = familyOf(spell);
  if (t.kind === 'chaos') {
    if (fam === 'arcane') return arcaneDomainsOf(spell, cat) === null;
    return fam === 'chaos' && (t.spec == null || estArcaneDuChaos(spell, cat) || entreeDe('gods', t.spec, cat)?.chaosSpells?.includes(spell.id) === true);
  }
  const benitAuChoix = t.kind === 'invocation' && prieresAuChoixDe(t, cat) !== undefined;
  if (fam !== (benitAuChoix ? 'beni' : t.kind)) return false;
  if (fam === 'arcane') {
    const allowed = arcaneDomainsOf(spell, cat);
    const libres = t.apprentissage?.domains;
    if (libres) return !spell.ritual && libres.some((d) => allowed?.includes(d));
    return allowed == null ? !t.seulDomaine : t.spec == null || allowed.includes(t.spec);
  }
  // Culte ou Dieu par `gods.id` (miracles/blessings), JAMAIS le `subType` (libellé d'affichage).
  if (fam === 'invocation') return t.spec == null || miraclesDuDieu(t.spec, cat).includes(spell.id);
  if (fam === 'beni') return t.spec == null || entreeDe('gods', t.spec, cat)?.blessings?.includes(spell.id) === true;
  return true;
}

/** `spell` est-il de l'édition de la partie (`entreeDeLEdition`) ? */
export const sortDeLEdition = (spell: SpellData, cat: Catalogue): boolean =>
  entreeDeLEdition(spell, collectionDuCatalogue('spells', cat), coeurDeLaPartie(cat), cat);

/** Les Sorts de n'importe quel Domaine que l'édition offre, Rituels et sort de l'effet `source` exceptés. EDOC 104 l.25 */
export const sortsDeToutDomaine = (source: string | undefined, cat: Catalogue): SpellData[] =>
  collectionDuCatalogue('spells', cat).filter((s) => (s.famille === 'arcane' || s.famille === 'chaos') && s.cn !== null && !s.isRitual && s.id !== source && sortDeLEdition(s, cat));

/**
 * Le porteur des Groupes `groupes` peut-il apprendre `spell`, de l'édition de la partie (`entreeDeLEdition`) : l'un des
 * siens quand le Sort nomme les Groupes qui l'apprennent (`onlyGroups`, Lustria 53 l.136), et au regard des listes PROPRES d'un Groupe (`groups.json` `pettySpells`) : un sort qu'un Groupe liste n'est ouvert qu'à ses membres (LRCC 23 l.37) ; le membre d'un Groupe à
 * listes propres n'apprend ni la Magie mineure ordinaire ni les Sorts d'Arcane communs (LRCC 23 l.15, l.37), sauf
 * règle `magie-skaven-sorts-ordinaires`. MyEdO/game#5888
 */
export function sortAccessible(groupes: readonly string[], spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!sortDeLEdition(spell, cat)) return false;
  if (spell.onlyGroups && !spell.onlyGroups.some((g) => groupMatch(g, groupes, cat))) return false;
  const aListesPropres = collectionDuCatalogue('groups', cat).filter((g) => g.pettySpells?.length);
  const listants = aListesPropres.filter((g) => g.pettySpells!.includes(spell.id));
  if (listants.length) return listants.some((g) => groupMatch(g.id, groupes, cat));
  if (spell.famille !== 'mineure' && spell.commun !== true) return true;
  return !aListesPropres.some((g) => groupMatch(g.id, groupes, cat)) || regle('magie-skaven-sorts-ordinaires', cat);
}

/** La Compétence Focalisation que `c` teste pour le Domaine `domaine` : l'une de celles qui le canalisent
 *  (`canauxDuDomaine`), à défaut celle d'un Domaine qui réunit son Vent (`plafondDeFocalisation`), toute Focalisation sans
 *  Domaine ; à défaut d'une Focalisation imprimée, celle que donne une op `competenceDeBase` (`competencesDeBase`).
 *  LDB 09 l.44 ; LDB 46 l.133 ; LDB 50 l.43 ; CRB 115 l.280 ; HEPG 38 l.11 */
export function focalisationDuDomaine(c: Combatant, domaine: string | undefined, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  const parmi = (specs: readonly string[] | undefined): RefDesignee | undefined => {
    const canalise = (s: RefDesignee) => (specs ?? [s.spec]).some((spec) => refCouvre(s, { id: 'focalisation', spec }));
    return c.skills.find((s) => s.advances >= 1 && canalise(s)) ?? competencesDeBase(c, { id: 'focalisation' }, cat).find((o) => canalise(o.skill))?.skill;
  };
  if (domaine === undefined) return parmi(undefined);
  const canaux = canauxDuDomaine(domaine, cat);
  return parmi(canaux) ?? parmi(collectionDuCatalogue('domains', cat).filter((d) => d.plafondDeFocalisation?.some((v) => canaux.includes(v))).map((d) => d.id));
}

/** Un Talent de `c` qui ouvre un Domaine réunissant le Vent de `domaine` le lui rend-il toujours accessible. HEPG 38 l.21 */
export const ventToujoursAccessible = (c: Combatant, domaine: string | undefined, cat: Catalogue): boolean =>
  casterTalents(c, cat).some((t) => t.seulDomaine && entreeDe('domains', t.spec, cat)?.plafondDeFocalisation?.some((v) => v === domaine));

/** Les DR que les Talents de `c` ajoutent au surplus de Surincantation d'un Sort lancé dans `domaine`. HEPG 38 l.21 */
export const surplusDesTalents = (c: Combatant, domaine: string | undefined, cat: Catalogue): number =>
  casterTalents(c, cat).reduce((n, t) => n + (t.seulDomaine && t.spec === domaine ? t.niveau * (entreeDe('talents', t.talentId, cat)?.combat?.surincantationParNiveau ?? 0) : 0), 0);

/** `c` pratique-t-il chaque Vent du Sort `spell`, et en a-t-il la Focalisation ; vrai d'un Sort sans `vents`. HEPG 37 l.5 */
export function canaliseSesVents(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!spell.ventsDeMagie) return true;
  const pratiques = domainesPratiques(c, cat);
  return spell.ventsDeMagie.every((v) => pratiques.includes(v) && focalisationDuDomaine(c, v, cat) !== undefined);
}

/**
 * Les Domaines où `c` peut lancer `spell`, parmi ceux qu'il pratique : un Sort qu'un Domaine liste (`arcaneDomainsOf`) est
 * un sort de CE Domaine à tous égards (LRCC 23 l.105, VDM 98 l.39), son `domainId` d'abord ; un Sort d'Arcane commun se
 * lance dans ceux où il est retenu, dans tous sans inscription (LDB 47 l.307, HEPG 35 l.27-29) ; un Sort à plusieurs
 * Vents, dans l'un des siens (HEPG 37 l.11). Aucun pour un Rituel, qui garde le sien. MyEdO/game#5888
 */
export function domainesDuLancement(c: Combatant, spell: Pick<SortAuDomaine, 'id'>, cat: Catalogue = catalogueDuProcessus()): string[] {
  const sp = entreeDe('spells', spell.id, cat);
  if (sp?.famille !== 'arcane' || sp.ritual) return [];
  return collecteDeLaFiche(c, `domaines|${sp.id}`, cat, () => collecterLesDomaines(c, sp, cat));
}

function collecterLesDomaines(c: Combatant, sp: SpellData, cat: Catalogue): string[] {
  const ouvrants = domainesOuvrant(c, sp, cat);
  const admis = arcaneDomainsOf(sp, cat);
  if (admis) return admis.filter((d) => ouvrants.includes(d));
  const retenus = domainesRetenus(c, sp.id);
  const inscrits = ouvrants.filter((d) => retenus.includes(d));
  return inscrits.length ? inscrits : ouvrants;
}

/** Le Domaine où `c` lance `spell`, parmi `domainesDuLancement` : celui que `spell` porte, sinon celui de sa Focalisation
 *  en cours, sinon le premier ; à défaut, le `domainId` du sort, ou le premier de ses Vents. HEPG 35 l.29 ; HEPG 37 l.11 */
export function domaineDuLancement(c: Combatant, spell: SortAuDomaine, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const possibles = domainesDuLancement(c, spell, cat);
  const focalise = c.focus?.spell === spell.id ? c.focus?.domaine : undefined;
  return [spell.domain?.id, focalise].find((d) => d !== undefined && possibles.includes(d))
    ?? possibles[0] ?? spell.domain?.id ?? entreeDe('spells', spell.id, cat)?.ventsDeMagie?.[0];
}

/** Ce que `domaineDuLancement` lit d'un sort : son id au catalogue et son Domaine ; `auDomaineDuLancement`, son NI. */
type SortAuDomaine = { id?: string; domain?: { id: string }; cn?: number | null };

/** Les parts que deux lanceurs unissent dans `spell`, vides d'un Sort qu'un seul lance. VDM 98 l.37 */
export const partsDuSort = (spell: SortAuDomaine, cat: Catalogue): NonNullable<SpellData['parts']> => entreeDe('spells', spell.id, cat)?.parts ?? [];

/** `spell` se lance-t-il : il a un NI imprimé, ou une part à NI par Domaine (`partsDuSort`). LDB 46 l.20 ; VDM 98 l.37 */
export const aUnNi = (spell: SortAuDomaine, cat: Catalogue): boolean => spell.cn != null || partsDuSort(spell, cat).length > 0;

/** `spell` rendu au Domaine où `c` le lance (`domaineDuLancement`), au NI de sa part d'un Sort uni (`partsDuSort`). VDM 98 l.37 */
export function auDomaineDuLancement<S extends SortAuDomaine>(c: Combatant, spell: S, cat: Catalogue = catalogueDuProcessus()): S {
  const id = domaineDuLancement(c, spell, cat);
  const part = spell.cn === null ? partsDuSort(spell, cat).find((p) => p.id === id) : undefined;
  return id === spell.domain?.id && !part ? spell : { ...spell, domain: id ? { id } : undefined, ...(part && { cn: part.cn }) };
}

/** Un Sort payé est-il une prise de plus du Talent `t` (`unePrise`) ? Un Rituel ne coûte que ses PX imprimés.
 *  LDB 10 l.703-705 ; VDM 12 l.23-25 */
export const vautUnePrise = (t: Pick<CasterTalent, 'apprentissage'>, spell: SpellData): boolean => t.apprentissage?.unePrise === true && !spell.ritual;

/** Les Points de Corruption que vaut l'apprentissage de `spell` par le Talent `t`. LDB 10 l.703-705 ; CRB 021 l.119 */
export const corruptionDuSort = (t: Pick<CasterTalent, 'apprentissage'>, spell: SpellData): number => spell.ritual ? 0 : t.apprentissage?.corruption ?? 0;

/**
 * Le Dieu Sombre sous lequel `c` lance `spell` : celui qui l'accorde (`gods.json › chaosSpells`), le sien d'abord ; pour un
 * Sort du Chaos d'aucun dieu et un Sort d'Arcane commun qu'aucun Domaine ne lui ouvre, celui de sa Magie du Chaos.
 * CRB 070 l.397 ; CRB 074
 */
export function dieuDuLancement(c: Combatant, spell: SortAuDomaine, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const sp = entreeDe('spells', spell.id, cat);
  if (!sp || (sp.famille !== 'chaos' && !sp.commun)) return undefined;
  const siens = casterTalents(c, cat).flatMap((t) => (t.kind === 'chaos' && t.spec ? [t.spec] : []));
  const accordants = collectionDuCatalogue('gods', cat).filter((g) => g.chaosSpells?.includes(sp.id)).map((g) => g.id);
  if (accordants.length) return accordants.find((g) => siens.includes(g)) ?? accordants[0];
  return domaineDuLancement(c, sp, cat) ? undefined : siens[0];
}

/** Le Domaine que porte la famille d'incantation `famille`, dont les Sorts n'en nomment aucun (`domains.json › famille`). */
export const domaineDeLaFamille = (famille: string | undefined, cat: Catalogue): string | undefined =>
  famille && collectionDuCatalogue('domains', cat).find((d) => d.famille === famille)?.id;

/** Le Domaine d'un Sort pour un objet qui en sert un : le sien, sinon celui de sa famille. */
export const domaineAssocie = (spell: SortAuDomaine & { famille?: string }, cat: Catalogue): string | undefined =>
  spell.domain?.id ?? domaineDeLaFamille(spell.famille, cat);

/** Le Talent `t`, de `talents`, prend-il `spell` parmi les Prières au choix de son culte (`prieresAuChoixDe`) : Béni les
 *  premières que `c` connaît, à son nombre, Invocation celles qui les suivent ; vrai de tout autre culte. ADE3 53 l.13-15 */
function prendLaPriere(c: Combatant, talents: readonly CasterTalent[], t: CasterTalent, spell: SpellData, cat: Catalogue): boolean {
  const auChoix = prieresAuChoixDe(t, cat);
  if (!auChoix) return true;
  const connues = (c.spells ?? []).filter((id) => entreeDe('gods', t.spec, cat)?.blessings.some((b) => b === id));
  const rang = connues.includes(spell.id) ? connues.indexOf(spell.id) : connues.length;
  const deBeni = talents.some((x) => x.kind === 'beni' && x.spec === t.spec) ? auChoix.beni : 0;
  return t.kind === 'beni' ? rang < deBeni : rang >= deBeni;
}

/** Le Talent de `talents` qui ouvre `spell` : le premier qui le prend (`prendLaPriere`), ou, d'Arcane, celui de `domaine`, à défaut du Domaine où `c` le
 *  lance (`domaineDuLancement`). */
function talentDuSort(c: Combatant, talents: readonly CasterTalent[], spell: SpellData, cat: Catalogue, domaine = domaineDuLancement(c, spell, cat)): CasterTalent | undefined {
  const premier = talents.find((t) => talentOuvre(t, spell, cat) && prendLaPriere(c, talents, t, spell, cat));
  if (premier?.kind !== 'arcane') return premier;
  return talents.find((t) => t.kind === 'arcane' && t.spec !== undefined && t.spec === domaine && talentOuvre(t, spell, cat)) ?? premier;
}

/** Les sorts connus de `c`, hors Rituels, que le Talent `talent` lui ouvre ; la Magie du Chaos ne compte que ceux qu'aucun
 *  autre Talent n'ouvre ; un sort retenu sous des Domaines (`domainesRetenus`) est du Talent de chacun. LDB 10 l.703-705 ;
 *  VDM 12 l.23-25 ; CRB 021 l.35 ; HEPG 35 l.27 */
export function sortsDuTalent(c: Combatant, talent: Pick<CasterTalent, 'talentId' | 'spec'>, cat: Catalogue = catalogueDuProcessus()): string[] {
  const talents = casterTalents(c, cat);
  const ordonnes = [...talents.filter((t) => t.kind !== 'chaos'), ...talents.filter((t) => t.kind === 'chaos')];
  return (c.spells ?? []).filter((id) => {
    const sp = entreeDe('spells', id, cat);
    const sous = domainesRetenus(c, id).find((d) => d === talent.spec);
    const ouvrant = sp && !sp.ritual ? talentDuSort(c, ordonnes, sp, cat, sous) : undefined;
    return ouvrant !== undefined && ouvrant.talentId === talent.talentId && ouvrant.spec === (talent.spec || undefined);
  });
}

/** Le Talent du héros qui rend CE sort apprenable (`talentDuSort`, `canaliseSesVents`), sous `domaine` s'il s'y retient. */
export function eligibleTalent(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), domaine?: string): CasterTalent | undefined {
  if (!sortAccessible(groupesDe(c, cat), spell, cat) || !canaliseSesVents(c, spell, cat)) return undefined;
  return talentDuSort(c, casterTalents(c, cat), spell, cat, domaine);
}

/** Le Talent suspendu (`suppressTalents`) sans lequel rien n'ouvre `spell` à `c`, sinon `null` ; un effet `sortOuvert` en
 *  tient lieu. CRB 070 l.193 */
export function talentSuspenduDuSort(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): string | null {
  if (eligibleTalent(c, spell, cat) || sortsOuverts(c, cat).some((o) => o.spell === spell.id)) return null;
  const sansSuspension = { ...c, activeEffects: c.activeEffects?.filter((e) => !e.suppressedSource) };
  return eligibleTalent(sansSuspension, spell, cat)?.talentId ?? null;
}

/** Le Rituel `spell` se joue-t-il : il déclare ses effets et ses conséquences (`echec`, séquence vide quand le
 *  livre n'en imprime aucune). VDM 12 l.33-35 */
export function rituelJouable(spell: SpellData): boolean {
  return spell.ritual !== undefined && spell.echec !== undefined && spell.effects !== undefined && flowPorteUneOp(spell.effects, () => true);
}

/** Valeur réduite d'un Rituel (`SpellData['ritual']['reduced']`) et la clause qui l'ouvre. */
export type RitualReduced = NonNullable<NonNullable<SpellData['ritual']>['reduced']>;

/**
 * DIFFICULTÉ RÉDUITE d'un Rituel pour CE lanceur (`VDM 12 l.40` : « **NI :** 50 (25) », `l.42` :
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

/** Ce qui borne un apprentissage : le Domaine sous lequel retenir le sort, le maître de qui le tenir. */
export interface ApprentissageDuSort { domaine?: string; maitre?: MaitreDesSorts }

/** Verdict d'apprentissage de `spell` par `c`, sous `domaine` ou, absent, sous le premier où il peut le retenir
 *  (`domainesOuRetenir`) (LDB 46 l.14-20, LDB 10, #2312 ; HEPG 35 l.27) ; l'élève d'une espèce à `sortsDuMaitre`
 *  n'apprend que de son `maitre`, ou rien quand elle est à zéro. VDM 82 l.104, l.110 */
export type VerdictApprentissage = 'dejaConnu' | 'nonEligible' | 'horsDuMaitre' | 'eligible';

/** Le verdict de `c` devant le Sort `spell` (`VerdictApprentissage`). */
export function verdictApprentissage(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), { domaine, maitre }: ApprentissageDuSort = {}): VerdictApprentissage {
  const offerts = domainesOuRetenir(c, spell, cat);
  if (c.spells?.includes(spell.id) && (domaine === undefined || !offerts.length || domainesRetenus(c, spell.id).includes(domaine))) return 'dejaConnu';
  const max = entreeDe('species', c.species, cat)?.sortsDuMaitre;
  if (max === 0 || (domaine !== undefined && !offerts.includes(domaine)) || !eligibleTalent(c, spell, cat)) return 'nonEligible';
  if (max !== undefined && !maitre?.spells?.includes(spell.id)) return 'horsDuMaitre';
  return 'eligible';
}

/** Un nombre du barème d'un Talent pour `c` : le sien, ou le Bonus de la Caractéristique de son profil. LDB 10 l.679-685, l.711 */
const nombreDuBareme = (c: Combatant, n: NombreOuBonus, cat: Catalogue): number =>
  (typeof n === 'number' ? n : bonus(caracDeProfil(c, n.bonusOf, cat)));

/** Le nombre de sorts que le Talent `t` donne à `c` au choix : celui de son culte (`prieresAuChoixDe`), sinon celui que son
 *  acquisition a fixé (`fixerLesSortsOfferts`) ou que chiffre son barème (`apprentissage.offerts`), à chaque prise s'ils en valent une ; `undefined` s'il n'en offre aucun. ADE3 53 l.13-15 ;
 *  LDB 10 l.623, l.701-705, l.711 ; CRB 021 l.31, l.117, l.348, l.466-468, l.744 */
export function offertsDuTalent(c: Combatant, t: CasterTalent, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const auChoix = prieresAuChoixDe(t, cat);
  if (auChoix) return t.kind === 'beni' ? auChoix.beni : auChoix.invocation;
  const bareme = t.apprentissage;
  return bareme?.offerts ? (t.sortsOfferts ?? nombreDuBareme(c, bareme.offerts, cat)) * (bareme.unePrise ? t.niveau : 1) : undefined;
}

/** Fixe sur l'instance du Talent `ref` que `c` vient d'acquérir le nombre de Sorts qu'un Bonus lui offre. LDB 10 l.711 */
export function fixerLesSortsOfferts(c: Combatant, ref: RefDesignee, cat: Catalogue): void {
  const offerts = entreeDe('talents', ref.id, cat)?.combat?.apprentissage?.offerts;
  if (offerts === undefined || typeof offerts === 'number') return;
  c.talents = c.talents.map((t) => (t.talentId === ref.id && memeSpecialisation(t.spec, ref.spec) && t.sortsOfferts === undefined ? { ...t, sortsOfferts: nombreDuBareme(c, offerts, cat) } : t));
}

/** Le nombre de sorts, Rituels compris, que `c` tient de son `maitre` : un par Niveau de Carrière de celui-ci, au plus
 *  `SpeciesData.sortsDuMaitre` ; `null` pour une espèce sans cette borne. VDM 82 l.104 */
export function plafondDesSorts(c: Pick<Combatant, 'species'>, maitre: MaitreDesSorts | undefined, cat: Catalogue = catalogueDuProcessus()): number | null {
  const max = entreeDe('species', c.species, cat)?.sortsDuMaitre;
  return max === undefined ? null : Math.min(max, maitre?.careerLevel ?? 1);
}

/** Le coût en PX d'apprendre `spell` maintenant (`prixDuSort`), payant depuis le livre porté qui le contient (`pxDuLivre`) ; `null` si `verdictApprentissage` n'est pas `eligible`. */
export function spellCost(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), conditions: ApprentissageDuSort = {}): number | null {
  if (verdictApprentissage(c, spell, cat, conditions) !== 'eligible') return null;
  const px = prixDuSort(c, spell, sortsRetenus(c), cat, conditions.domaine);
  return px === null ? null : prixRemise(c, px > 0 ? Math.max(0, px + pxDuLivre(c, spell.id, cat)) : px, (o) => o.spells === true, cat); // HEPG 19 l.23 ; VDM 76 l.88, l.90
}

/** Le prix en PX de `spell` pour `c`, sous `domaine` s'il s'y retient, quand il connaît déjà les sorts `connus` (`sortsRetenus`),
 *  dans l'ordre d'achat : celui qu'un Rituel imprime, rien sous ce que le Talent offre (`offertsDuTalent`), sinon le
 *  barème du Talent (`combat.apprentissage`) ; rien sans barème ; `null` sans Talent (`eligibleTalent`). VDM 12 l.25 ;
 *  LDB 10 l.623, l.679-685, l.701-705, l.711 ; CRB 021 l.31-35, l.115-121, l.346, l.466, l.744 ; HEPG 35 l.27 ; ADE3 53 l.13-15 */
export function prixDuSort(c: Combatant, spell: SpellData, connus: readonly string[], cat: Catalogue = catalogueDuProcessus(), domaine?: string): number | null {
  const avecLesConnus: Combatant = { ...c, spells: [...new Set(connus)] };
  const talent = eligibleTalent(avecLesConnus, spell, cat, domaine);
  if (!talent) return null;
  if (spell.ritual) return ritualReduction(c, spell, cat)?.xp ?? spell.ritual.xp;
  const bareme = talent.apprentissage;
  if (!bareme) return 0;
  const tenus = sortsDuTalent(avecLesConnus, talent, cat).length;
  if (tenus < (offertsDuTalent(c, talent, cat) ?? 0)) return 0;
  return prixAuBareme(c, bareme, bareme.domains || talent.seulDomaine || talent.kind === 'chaos' || prieresAuChoixDe(talent, cat) ? tenus : knownCount(connus, talent.kind, cat), cat);
}

/** Le prix d'un sort de plus au barème `bareme` pour `c`, qui en tient `comptes`. LDB 10 l.679-685, l.701-705 ; CRB 021 l.31-35 */
function prixAuBareme(c: Combatant, bareme: Apprentissage, comptes: number, cat: Catalogue): number {
  const tranche = Math.min(bareme.plafond ?? Infinity, Math.ceil(comptes / Math.max(1, nombreDuBareme(c, bareme.tranche, cat))));
  return bareme.cout + bareme.pas * (Math.max(1, tranche) - 1);
}

/** [maison] Le prix en PX de `spell` pour un combattant qu'aucun Talent n'y ouvre, un Démon ou un lanceur par Trait : celui d'un Rituel,
 *  sinon le barème du Talent de sa famille, sans sort offert ; rien d'une famille sans barème. LDB 85 l.205 ; MyEdO/game#6675 */
export function prixSansTalent(c: Combatant, spell: SpellData, connus: readonly string[], cat: Catalogue): number {
  if (spell.ritual) return spell.ritual.xp;
  const kind = familyOf(spell);
  const bareme = collectionDuCatalogue('talents', cat).find(({ combat }) => combat?.castingKind === kind && !combat.domain)?.combat?.apprentissage;
  return bareme ? prixAuBareme(c, bareme, knownCount(connus, kind, cat), cat) : 0;
}

/** Un sort apprenable, le Domaine sous lequel le retenir (absent : il ne se retient sous aucun), et son coût. */
export interface SortApprenable { spell: SpellData; domaine?: string; cost: number }

/** Tous les sorts apprenables MAINTENANT par le héros, une fois par Domaine où il peut les retenir, de son `maitre` s'il
 *  les tient de lui, avec leur coût ; aucun d'un livre écarté (`estPropose`). */
export function learnableSpells(c: Combatant, cat: Catalogue = catalogueDuProcessus(), maitre?: MaitreDesSorts): SortApprenable[] {
  return surFichesFigees([c], () => collectionDuCatalogue('spells', cat).filter((spell) => estPropose(spell, cat)).flatMap((spell) => {
    const domaines = domainesOuRetenir(c, spell, cat);
    return (domaines.length ? domaines : [undefined]).flatMap((domaine) => {
      const cost = spellCost(c, spell, cat, { domaine, maitre });
      return cost === null ? [] : [{ spell, cost, ...(domaine ? { domaine } : {}) }];
    });
  }));
}

/** Les grimoires lisibles du paquetage de `c` : capacité par objet `isGrimoire`, non gatée sur le port. LDB 47 l.19-21 */
export const grimoiresPortes = (c: Combatant): ItemInstance[] => (c.items ?? []).filter((i) => itemCapability(i, 'isGrimoire') && !i.destroyed);

/** Les Qualités de `livre` qui ont la capacité `cle`, aucune sans les règles des grimoires de VDM 76 (`copieDeSort`). */
const qualitesDuLivre = (livre: ItemInstance | undefined, cle: 'niDesSorts' | 'pxDesSorts' | 'sortsFermes' | 'sansSort', cat: Catalogue) =>
  (livre?.qualities.length && copieDeSort(cat) ? resolveQualities(livre, cat).filter((q) => q.caps?.[cle] !== undefined) : []);

/** Les modificateurs du NI d'un Sort lu dans `livre` : ceux de sa graphie de part et d'autre de celui de la lecture (`niDuGrimoire`).
 *  LDB 47 l.21 ; VDM 76 l.22-23, l.87-89 */
export function niModsAuLivre(livre: ItemInstance | undefined, cat: Catalogue): CastingNumberMod[] {
  const deltas = (quand: 'avant' | 'apres') => qualitesDuLivre(livre, 'niDesSorts', cat)
    .flatMap(({ caps, data }) => { const delta = caps?.niDesSorts?.[quand]; return delta && data ? [{ delta, source: data.source }] : []; });
  return [...deltas('avant'), ...politiqueDIncantation('niDuGrimoire', cat), ...deltas('apres')];
}

/** Ce qui ferme `livre`, `undefined` d'un livre ouvert : la serrure qui le tient tout entier (`serrure`), sinon le Test étendu qui ouvre
 *  un à un ses Sorts. VDM 76 l.86-87, l.92, l.94 */
export function fermetureDuLivre(livre: ItemInstance, cat: Catalogue) {
  const fermetures = qualitesDuLivre(livre, 'sortsFermes', cat).flatMap(({ caps }) => caps?.sortsFermes ?? []);
  return fermetures.find((f) => 'serrure' in f) ?? fermetures[0];
}

/** Une serrure tient-elle `livre` fermé ? VDM 76 l.86-87 */
export const livreSousSerrure = (livre: ItemInstance, cat: Catalogue): boolean => {
  const fermeture = fermetureDuLivre(livre, cat);
  return !!fermeture && 'serrure' in fermeture;
};

/** `livre` une fois sa serrure ouverte : sans la Qualité qui le fermait. VDM 76 l.86-87 */
export const livreSansSerrure = (livre: ItemInstance, cat: Catalogue): ItemInstance => {
  const serrures = qualitesDuLivre(livre, 'sortsFermes', cat).flatMap(({ id, caps }) => (caps?.sortsFermes && 'serrure' in caps.sortsFermes ? [id] : []));
  return { ...livre, qualities: livre.qualities.filter((q) => !serrures.includes(q.id)) };
};

/** Un Sort écrit dans `livre` n'y est-il lisible qu'une fois noté `sortsDechiffres` : celui d'un livre fermé, ou d'un faux ? VDM 76 l.92-94 */
export const litSortParSort = (livre: ItemInstance, cat: Catalogue): boolean => !!fermetureDuLivre(livre, cat) || qualitesDuLivre(livre, 'sansSort', cat).length > 0;

/** Les Sorts de `livre` qui s'y lisent : aucun sous serrure, tous d'un livre ouvert, sinon ceux qu'a ouverts leur Test, ou qu'on a copiés
 *  dans un faux (`litSortParSort`). VDM 76 l.86-87, l.92-94 */
export const sortsLisibles = (livre: ItemInstance, cat: Catalogue): string[] => {
  const ecrits = livre.sortsEcrits ?? [];
  if (!ecrits.length || !litSortParSort(livre, cat)) return ecrits;
  return livreSousSerrure(livre, cat) ? [] : ecrits.filter((id) => livre.sortsDechiffres?.includes(id));
};

/** Ce qu'ajoute aux PX d'un Sort le grimoire de `c` où il se lit, le moins cher de tous ; rien sans un tel livre. VDM 76 l.88, l.90 */
function pxDuLivre(c: Combatant, sortId: string, cat: Catalogue): number {
  const ecarts = grimoiresPortes(c).filter((i) => sortsLisibles(i, cat).includes(sortId))
    .map((i) => qualitesDuLivre(i, 'pxDesSorts', cat).reduce((n, { caps }) => n + (caps?.pxDesSorts ?? 0), 0));
  return ecarts.length ? Math.min(...ecarts) : 0;
}

/** Le grimoire du paquetage de `c` où se lit le Sort `sortId` (`sortsLisibles`) : un livre lisible partout d'abord (`lisibleSousLeVent`),
 *  puis celui au NI le plus bas (`niModsAuLivre`). LDB 47 l.19-21 ; VDM 76 l.21-29, l.66, l.87-89 */
export function carriedGrimoire(c: Combatant, sortId: string, cat: Catalogue = catalogueDuProcessus()): ItemInstance | undefined {
  const livres = grimoiresPortes(c).filter((i) => sortsLisibles(i, cat).includes(sortId));
  if (livres.length < 2) return livres[0];
  const partout = livres.filter((i) => !i.capabilities?.lisibleSousLeVent);
  const sort = entreeDe('spells', sortId, cat);
  const ni = (i: ItemInstance): number => effectiveCastingNumber(sort?.cn ?? 0, { kind: sort?.isRitual ? 'rituel' : 'sort' }, niModsAuLivre(i, cat));
  return maxBy(partout.length ? partout : livres, (i) => -ni(i))?.item;
}

/** Le Domaine dont le Vent manque au lieu `lieu` pour lire le grimoire `livre`, `null` s'il s'y lit. VDM 76 l.66 */
export function ventQuiManqueAuLivre(livre: Pick<ItemInstance, 'capabilities'> | undefined, lieu: () => MagicEnvironment, cat: Catalogue): string | null {
  const vent = livre?.capabilities?.lisibleSousLeVent?.id;
  return vent === undefined || !copieDeSort(cat) || ventsDominants(lieu())?.includes(vent) ? null : vent;
}

/** Le nombre de Sorts qu'un grimoire contient. VDM 76 l.21 */
const combienDeSorts = (cat: Catalogue): number => garanti(entreeDe('regles', 'lecture-au-grimoire', cat)?.sortsDuGrimoire, 'lecture-au-grimoire', 'Sorts d’un grimoire');

/** Les Sorts du Domaine `domaine` qu'un grimoire peut contenir : d'Arcane à NI imprimé, hors Rituel, d'un livre proposé
 *  (`estPropose`). VDM 10 l.23 */
const sortsDeGrimoire = (domaine: string, cat: Catalogue): string[] => collectionDuCatalogue('spells', cat)
  .filter((sp) => sp.famille === 'arcane' && !sp.ritual && sp.cn != null && estPropose(sp, cat) && arcaneDomainsOf(sp, cat)?.includes(domaine)).map((sp) => sp.id);

/** Les jets qui écrivent un grimoire : `rangee-…`, l'étape de son tirage composé, et sa relance. VDM 76 l.21-29, l.81-95 */
export type ChampDuGrimoire = 'grimoire' | 'rituel' | 'domaine' | 'pieges' | `ecrit${number}` | `piege${number}` | `rangee-${string}`;

/** La face du jet `champ` au dé `de`, sur la table `table` s'il en tire une ; `undefined` tant qu'il n'est pas tombé. */
type LancerDuGrimoire = (champ: ChampDuGrimoire, de: DiceSpec, table?: string) => number | undefined;

/** Ce qu'écrivent les jets d'un grimoire : ses Sorts, ceux qui sont des pièges, et ses Particularités s'il est d'un tirage composé. */
interface ContenuDeGrimoire { sorts: string[]; pieges?: string[]; qualities?: string[] }

/** L'élément de `liste` que désigne le jet `champ`, le seul sans jet ; `undefined` tant qu'il n'est pas tombé. */
function designe<T>(liste: readonly T[], champ: ChampDuGrimoire, lancer: LancerDuGrimoire): T | undefined {
  const rang = liste.length > 1 ? lancer(champ, { n: 1, sides: liste.length }) : 1;
  return rang === undefined ? undefined : liste[rang - 1];
}

/** `nombre` Sorts distincts de `fonds`, un jet `champ` chacun, ou tous s'ils sont moins ; `undefined` tant qu'un jet manque. VDM 10 l.23 ; VDM 76 l.21, l.54, l.76 */
function sortsTires(fonds: readonly string[], lancer: LancerDuGrimoire, nombre: number, champ: 'ecrit' | 'piege' = 'ecrit'): string[] | undefined {
  const reste = [...fonds];
  const ecrits: string[] = [];
  while (ecrits.length < nombre && reste.length) {
    const sort = designe(reste, `${champ}${ecrits.length + 1}`, lancer);
    if (sort === undefined) return undefined;
    ecrits.push(sort);
    reste.splice(reste.indexOf(sort), 1);
  }
  return ecrits;
}

type SortieDeGrimoire = Extract<EntreeDuDataset<'generateurs'>['sortie'], { genre: 'grimoire' }>;
type FondsDeSorts = SortieDeGrimoire['fonds']['parRangee'][string];

/** Les Sorts du fonds `fonds`, hors Rituel, d'un livre proposé, au NI `niMax` au plus, que n'importe quel lanceur peut apprendre (`sortAccessible`). VDM 76 l.85-95 */
const sortsDuFonds = ({ domains = [], communs, mineurs }: FondsDeSorts, niMax: number, cat: Catalogue): string[] => {
  const duDomaine = new Set(domains.flatMap((d) => sortsDeGrimoire(d.id, cat)));
  return collectionDuCatalogue('spells', cat).filter((sp) => sp.cn != null && sp.cn <= niMax && !sp.ritual && estPropose(sp, cat) && sortAccessible([], sp, cat)
    && (duDomaine.has(sp.id) || (communs && sp.famille === 'arcane' && sp.commun) || (mineurs && sp.famille === 'mineure'))).map((sp) => sp.id);
};

/** Le contenu que tirent les étapes `etapes` et que lit `sortie` : chaque étape à son dé, les jets de plus d'une relance, qui n'en
 *  rouvrent aucune, le Domaine parmi ceux du fonds qui ont un Sort à ce NI, puis les Sorts ; `undefined` tant qu'un jet manque. VDM 76 l.81-95 */
function contenuTire(etapes: EntreeDuDataset<'generateurs'>['etapes'], sortie: SortieDeGrimoire, lancer: LancerDuGrimoire, cat: Catalogue): ContenuDeGrimoire | undefined {
  const rangeeDe = (etape: string, champ: ChampDuGrimoire = `rangee-${etape}`): string | undefined => {
    const tirage = etapes.find((e) => e.id === etape)?.tirage;
    const table = garanti(tirage?.sur === 'table' ? tirage.table.id : undefined, etape, 'table de l’étape');
    const jet = lancer(champ, effectTableDie(table, cat), table);
    return jet === undefined ? undefined : garanti(findTableEntry(findEffectTableById(table, cat).entries, jet).id, table, 'rangée tirée');
  };
  const tirees = new Map(etapes.map((e) => [e.id, rangeeDe(e.id)]));
  const lue = <V>({ etape, parRangee }: { etape: { id: string }; parRangee: Readonly<Record<string, V>> }): V | undefined => parRangee[tirees.get(etape.id) ?? ''];
  const [nombre, niMax, fonds, apports] = [lue(sortie.count), lue(sortie.niMax), lue(sortie.fonds), sortie.apports.map(lue)];
  if (nombre === undefined || niMax === undefined || !fonds || apports.includes(undefined)) return undefined;
  const relances = sortie.apports.flatMap(({ etape, parRangee }, i) => Array.from({ length: apports[i]?.relances ?? 0 }, (_, n) => {
    const rangee = rangeeDe(etape.id, `rangee-${etape.id}-${n + 1}`);
    return rangee === undefined ? undefined : parRangee[rangee];
  }));
  if (relances.includes(undefined)) return undefined;
  const recus = [...apports, ...relances].flatMap((a) => a ?? []);
  const qualities = [...new Set(recus.flatMap((a) => a.qualities?.map((q) => q.id) ?? []))];
  const domaines = (fonds.domains ?? []).filter((d) => sortsDuFonds({ domains: [d] }, niMax, cat).length);
  const domaine = designe(domaines, 'domaine', lancer);
  if (domaines.length && !domaine) return undefined;
  const ecrivables = new Set([{ ...fonds, domains: domaine && [domaine] }, ...recus.flatMap((a) => a.ajoute ?? [])].flatMap((f) => sortsDuFonds(f, niMax, cat)));
  const sorts = sortsTires([...ecrivables], lancer, nombre);
  return sorts && { sorts, qualities };
}

/** Le contenu d'un grimoire sans auteur connu : un Rituel (`grimoire-rituel-pourcent`), sinon celui du générateur de grimoires
 *  (`contenuTire`) sous les règles de VDM 76, ou quatre Sorts d'un Domaine à Vent ; `undefined` tant qu'un jet manque.
 *  VDM 76 l.21-29, l.81-95 ; VDM 10 l.23 */
function contenuDeGrimoire(lancer: LancerDuGrimoire, cat: Catalogue): ContenuDeGrimoire | undefined {
  const rituels = collectionDuCatalogue('spells', cat).filter((sp) => sp.ritual && sp.cn != null && estPropose(sp, cat)).map((sp) => sp.id);
  const jet = lancer('grimoire', { n: 1, sides: 100 });
  if (jet === undefined) return undefined;
  if (jet <= regle('grimoire-rituel-pourcent', cat) && rituels.length) {
    const rituel = designe(rituels, 'rituel', lancer);
    return rituel === undefined ? undefined : { sorts: [rituel] };
  }
  const [compose] = copieDeSort(cat) ? collectionDuCatalogue('generateurs', cat).flatMap(({ etapes, sortie }) => (sortie.genre === 'grimoire' ? [{ etapes, sortie }] : [])) : [];
  if (compose) return contenuTire(compose.etapes, compose.sortie, lancer, cat);
  const domaines = collectionDuCatalogue('domains', cat).filter((d) => d.ventDeMagie && sortsDeGrimoire(d.id, cat).length >= combienDeSorts(cat)).map((d) => d.id);
  if (!domaines.length) return { sorts: [] };
  const domaine = designe(domaines, 'domaine', lancer);
  const sorts = domaine === undefined ? undefined : sortsTires(sortsDeGrimoire(domaine, cat), lancer, combienDeSorts(cat));
  return sorts && { sorts };
}

/** Ceux des Sorts `ids` au NI le plus haut, `nombre` au moins, ex æquo compris. VDM 76 l.76 */
function lesPlusPuissants(ids: readonly string[], nombre: number, cat: Catalogue): string[] {
  const ni = (id: string): number => entreeDe('spells', id, cat)?.cn ?? 0;
  const seuil = ids.map(ni).sort((a, b) => b - a)[nombre - 1] ?? 0;
  return ids.filter((id) => ni(id) >= seuil);
}

/** Ce que dit la fiche de `objet` : les Sorts de tout exemplaire, ou ceux du fonds qu'elle nomme et leurs pièges, aux jets de `lancer`
 *  (`contenuDuGrimoire`) ; `null` si elle n'en dit rien, `undefined` tant qu'un jet manque. Lustria 27 l.41 ; VDM 76 l.21, l.54, l.76 */
function contenuDeLaFiche({ trappingId }: Pick<ItemInstance, 'trappingId'>, lancer: LancerDuGrimoire, cat: Catalogue): ContenuDeGrimoire | null | undefined {
  const fiche = entreeDe('trappings', trappingId, cat);
  if (fiche?.sortsEcrits) return { sorts: fiche.sortsEcrits };
  const contenu = fiche?.contenuDuGrimoire;
  if (!contenu) return null;
  const fonds = sortsDuFonds(contenu.fonds, Infinity, cat);
  const sorts = sortsTires(contenu.lesPlusPuissants ? lesPlusPuissants(fonds, contenu.count, cat) : fonds, lancer, contenu.count);
  if (!sorts || !contenu.piegesAuPlus) return sorts && { sorts };
  const nombre = lancer('pieges', { n: 1, sides: contenu.piegesAuPlus });
  const pieges = nombre === undefined ? undefined : sortsTires(sorts, lancer, nombre, 'piege');
  return pieges && { sorts, pieges };
}

/** L'objet `objet`, écrit par les jets de `lancer` (`contenuDeGrimoire`) si c'est un grimoire vierge et qu'ils sont tous tombés, avec
 *  les Particularités de son tirage, ou de ce que dit sa fiche (`contenuDeLaFiche`).
 *  VDM 76 l.21-29, l.76, l.81-95 */
export function ecrireLeGrimoire<T extends Pick<ItemInstance, 'capabilities' | 'sortsEcrits' | 'trappingId'> & Partial<Pick<ItemInstance, 'qualities' | 'identified' | 'sortsPieges'>>>(objet: T, lancer: LancerDuGrimoire, cat: Catalogue): T {
  if (!itemCapability(objet, 'isGrimoire') || objet.sortsEcrits) return objet;
  const siens = contenuDeLaFiche(objet, lancer, cat);
  const contenu = siens === null ? contenuDeGrimoire(lancer, cat) : siens;
  return contenu && (contenu.sorts.length || contenu.qualities) ? avecSesParticularites({ ...objet, sortsEcrits: contenu.sorts, ...(contenu.pieges ? { sortsPieges: contenu.pieges } : {}) }, contenu.qualities ?? [], cat) : objet;
}

/** Les jets d'un grimoire que fixe son `identite` : le même livre s'écrit toujours pareil. */
export const jetsDeLIdentite = (identite: string): LancerDuGrimoire => (champ, { sides }) => 1 + (hashSeed(`grimoire:${identite}:${champ}`) % sides);

/** Écrit chaque grimoire vierge que `c` tient de sa dotation, que fixe l'identité de l'objet : des Sorts de son Domaine
 *  d'Arcane, celui de son auteur. Qui est du groupe, sans Domaine, le garde vierge jusqu'à son Talent ; un autre porteur tient celui
 *  d'un inconnu (`contenuDeGrimoire`). Mute `c`. VDM 10 l.23, VDM 12 l.9-11 ; LDB 47 l.21-23 */
export function ecrireLesGrimoires(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  const vierges = grimoiresPortes(c).filter((i) => !i.sortsEcrits);
  if (!vierges.length) return;
  const domaine = casterTalents(c, cat).find((t) => t.kind === 'arcane' && t.spec)?.spec;
  for (const it of vierges) {
    const fixe = jetsDeLIdentite(`${c.id}:${it.uid}`);
    const siens = contenuDeLaFiche(it, fixe, cat) === null ? (domaine ? sortsTires(sortsDeGrimoire(domaine, cat), fixe, combienDeSorts(cat)) : c.camp === 'groupe' ? [] : null) : null;
    if (siens === null) Object.assign(it, ecrireLeGrimoire(it, fixe, cat));
    else if (siens?.length) it.sortsEcrits = siens;
  }
}

/** Le prédicat « `c` lit ce Sort à son grimoire », ses sorts, Groupes et Talents lus une fois : un Sort d'Arcane à NI
 *  imprimé, qui se lit dans un de ses grimoires (`sortsLisibles`), hors de ceux qu'il lance sans livre (`sortsDisponibles`) ou qu'il a oubliés (`sortsOublies`), qu'un de ses Talents ouvre (`talentOuvre`).
 *  LDB 46 l.98-100 ; LDB 47 l.19-21 ; VDM 76 l.20-28 ; CRB 070 l.123 */
function lectureAuGrimoire(c: Combatant, cat: Catalogue): (spell: SpellData) => boolean {
  const ecrits = new Set(grimoiresPortes(c).flatMap((i) => sortsLisibles(i, cat)));
  if (!ecrits.size) return () => false;
  const disponibles = new Set(sortsDisponibles(c, cat));
  const oublies = sortsOublies(c);
  const groupes = groupesDe(c, cat);
  const talents = casterTalents(c, cat).filter((ct) => !ct.apprentissage?.domains);
  return (spell) => ecrits.has(spell.id) && spell.famille === 'arcane' && aUnNi(spell, cat) && !disponibles.has(spell.id) && !oublies.has(spell.id)
    && talents.some((ct) => talentOuvre(ct, spell, cat)) && sortAccessible(groupes, spell, cat) && canaliseSesVents(c, spell, cat);
}

/** Sort lançable DEPUIS le grimoire porté (`lectureAuGrimoire`). Ne chiffre AUCUN NI. */
export function canCastFromGrimoire(c: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  return lectureAuGrimoire(c, cat)(spell);
}

/** Ids des sorts que `c` lit à son grimoire (`lectureAuGrimoire`), dans l'ordre du catalogue. */
export function sortsDuGrimoire(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  return collectionDuCatalogue('spells', cat).filter(lectureAuGrimoire(c, cat)).map((sp) => sp.id);
}

/** Ce qui empêche `c` de lire `spell` à son grimoire (`canCastFromGrimoire`), `null` d'un sort qu'il n'y lit
 *  pas : une main inutilisable, ou, `enCombat`, une main que son set actif occupe ; puis le Vent qui manque au lieu `lieu`
 *  (`ventQuiManqueAuLivre`). LDB 47 l.21 ; VDM 76 l.26, l.66 ; CRB 070 l.123 ; LDB 18 l.261 */
export function refusDeLireAuGrimoire(c: Combatant, spell: SpellData, enCombat: boolean, lieu: () => MagicEnvironment, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const set = enCombat ? activeLoadout(c) : null;
  const mainsPrises = !!set?.main || !!set?.secondaire || !deuxMainsUtilisables(c, cat);
  const vent = ventQuiManqueAuLivre(carriedGrimoire(c, spell.id, cat), lieu, cat);
  if ((!mainsPrises && vent === null) || !canCastFromGrimoire(c, spell, cat)) return null;
  const quoi = { qui: nomDe(c), sort: { id: spell.id } };
  return mainsPrises ? { motif: 'grimoireMainsPrises', ...quoi } : { motif: 'grimoireIllisible', ...quoi, domaine: { id: garanti(vent, spell.id, 'Vent du grimoire') } };
}

/** NI d'un Rituel accompli entre deux aventures. VDM 13 l.13 */
export const ACTIVITE_NI_MODS: CastingNumberMod[] = [
  {
    divide: 2,
    round: 'superieur',
    scope: { kinds: ['rituel'] },
    source: { book: 'vents-de-la-magie', page: 34 },
  },
];

/** Les sorts de `heros` que la perte de `talent` emporte, `apres` elle : ceux que ce Talent lui ouvrait (`sortsDuTalent`), et
 *  ceux que plus rien ne lui ouvre. CRB 021 l.35, l.81, l.350, l.470, l.746 */
export function sortsPerdusAvec(heros: Combatant, apres: Combatant, talent: Pick<CasterTalent, 'talentId' | 'spec'>, cat: Catalogue): string[] {
  const siens = sortsDuTalent(heros, talent, cat);
  return (heros.spells ?? []).filter((id) => {
    const sp = entreeDe('spells', id, cat);
    return siens.includes(id) || (sp !== undefined && eligibleTalent(heros, sp, cat) !== undefined && !eligibleTalent(apres, sp, cat));
  });
}
