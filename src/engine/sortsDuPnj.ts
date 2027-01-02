/**
 * LES SORTS QU'UN LANCEUR CHOISIT : les listes qu'ouvrent ses Talents et ses Traits, chacune au nombre que le livre
 * chiffre (`offertsDuTalent`). Un héros les choisit à sa création (`choixDeSorts`) ; un PNJ (#3715) porte ceux de son
 * auteur (`SceneEntity.combat.spells`), puis ce qui reste à chaque nombre, tiré sur le flux de l'id du porteur.
 * Un Talent qui n'en offre aucun et les Traits Lanceur de Sorts et Miracles (LDB 85 l.207, l.233) n'en chiffrent pas :
 * arbitrage du 2026-11-08 au ticket #3715. Une liste imprimée au profil fait foi.
 */
import { effectRef, type ActiveEffect, type Combatant, type ModLine } from './types';
import { profilDuPorteur, type PorteurDeFiche } from './statblock';
import {
  arcaneDomainsOf,
  casterTalents,
  offertsDuTalent,
  talentOuvre,
  type CasterTalent,
  sortAccessible,
  sortDeLEdition,
  canaliseSesVents,
} from './grimoire';
import { castInfoIsPrayer } from './canauxDeMagie';
import { groupesDe } from './groups';
import type { SourceDeDes } from './dice';
import { sameInstance } from './grantedTraits';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, estPropose, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { listesHorsDesDomaines } from '../data/schemas/catalogue/ids';
import { dataLabel } from '../data/schemas/dataLabel';
import { cibleEnVue, refLabel } from '../data/schemas/catalogue/libelles';
import type { TraitInstance } from './statEntry';
import { traitLisible } from './traits/dispatch';
import { t } from '../i18n';
import type { NomDeDonnee } from '../i18n/playerText';
import type { RaisonDuRefus } from './raisonsDuRefus';
import { quotasDesGabarits, sortsConnusDesGabarits } from './gabaritsDeCreature';
import type { GabaritApplique } from '../data/schemas/grammaire/gabaritDeCreature';
import { effetsAgissants, traitsAgissants } from './suspension';
import { passifsAvecLesTraits, passivePartLine } from './trauma';

type SpellData = EntreeDuDataset<'spells'>;

/** Une liste de sorts qu'ouvre un Talent ou un Trait de lanceur, et le nombre de Sorts qu'il en donne d'office. */
export interface ListeDeSorts {
  /** Le Talent ou le Trait qui l'ouvre, avec sa spécialisation. */
  libelle: NomDeDonnee;
  /** Ce qui distingue son tirage parmi les listes du porteur. */
  cle: string;
  /** Absent : l'auteur en choisit autant qu'il veut, rien n'est tiré. */
  quota?: number;
  /** L'auteur en choisit autant qu'il veut ; `quota` n'est que ce qui se tire sans ses choix. */
  libre?: true;
  admet: (sp: SpellData) => boolean;
}

/** Les quotas de sorts qu'un gabarit de créature fixe : Magie mineure, Domaine, et sorts de Domaines nommés. CRB 113 l.119 ;
 *  TNP 08 l.19 ; MyEdO/game#6005 */
export type QuotasDeSorts = NonNullable<EntreeDuDataset<'creatureTemplates'>['spells']>;

/** Les sorts que le profil du porteur `p` imprime, `undefined` s'il n'en fige aucun : une fiche de héros fige les siens,
 *  même aucun (#5704). */
export function sortsImprimes(p: PorteurDeFiche | undefined, cat: Catalogue = catalogueDuProcessus()): readonly string[] | undefined {
  if (p?.heros) return p.heros.spells;
  const imprimes = profilDuPorteur(p, cat)?.spells;
  return imprimes?.length ? imprimes : undefined;
}

/** Le nombre de Sorts qu'un Talent de lanceur `ct` de `c` donne d'office : ceux des `quotas` d'un gabarit pour Magie
 *  mineure, un Domaine nommé et un Domaine, sinon ceux qu'il offre (`offertsDuTalent`). */
function quotaDuTalent(c: Combatant, ct: CasterTalent, cat: Catalogue, quotas: QuotasDeSorts | undefined): number | undefined {
  const { kind, spec, apprentissage } = ct;
  if (quotas && kind === 'mineure') return quotas.mineure;
  const nomme = kind === 'arcane' ? quotas?.parDomaine?.find((q) => q.domain.id === spec) : undefined;
  if (nomme) return nomme.count;
  if (quotas && !apprentissage?.domains && (kind === 'arcane' || kind === 'chaos')) return quotas.domain;
  return offertsDuTalent(c, ct, cat);
}

/** Le sort `sp` est-il de la liste que les `quotas` d'un gabarit comptent au Talent `ct` : les seuls sorts d'un Domaine
 *  nommé, les seuls sorts d'Arcane communs d'un Talent sans Domaine. TNP 07 l.19 ; TNP 08 l.19 */
function admisParLesQuotas(ct: CasterTalent, sp: SpellData, cat: Catalogue, quotas: QuotasDeSorts | undefined): boolean {
  if (!quotas || ct.kind !== 'arcane' || ct.apprentissage?.domains) return true;
  if (ct.spec === undefined) return sp.commun === true;
  return !quotas.parDomaine?.some((q) => q.domain.id === ct.spec) || arcaneDomainsOf(sp, cat)?.includes(ct.spec) === true;
}

/** LDB 85 l.207 ; LDB 47 l.5-11, l.307 ; EDOC 102 l.5, EDOC 103 l.3-5 ; VDM 96 l.75. */
function ouvertureDuDomaine(tr: TraitInstance, cat: Catalogue): ListeDeSorts['admet'] | undefined {
  const domaine = tr.arg;
  if (domaine == null || !entreeDe('traits', tr.id, cat)?.capabilities?.spellcaster) return undefined;
  if (!entreeDe('domains', domaine, cat) && !listesHorsDesDomaines(tr.id, cat).some((liste) => liste.id === domaine)) return undefined;
  if (domaine === 'arcane') return (sp) => sp.commun === true;
  return (sp) => sp.famille === domaine || domainesDuSort(sp, cat).includes(domaine);
}

function domainesDuSort(sp: SpellData, cat: Catalogue): readonly string[] {
  if (sp.famille === 'arcane') return sp.ventsDeMagie ? [] : arcaneDomainsOf(sp, cat) ?? [];
  if (sp.famille !== 'chaos') return [];
  return collectionDuCatalogue('gods', cat).flatMap((dieu) => dieu.chaosSpells?.includes(sp.id) ? [dieu.id] : []);
}

/** EDOC 100 l.20, EDOC 103 l.15 ; LDB 85 l.207. */
export function sortDeDomaineAccessibleParTrait(sp: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (sp.ritual) return false;
  const domaines = domainesDuSort(sp, cat);
  return sp.famille === 'arcane'
    ? domaines.some((id) => !!entreeDe('domains', id, cat)?.arcane)
    : domaines.length > 0;
}

function traitsOctroyesTemporairement(c: Combatant): TraitInstance[] {
  return (c.activeEffects ?? []).flatMap(({ grantedTrait, duration }) =>
    grantedTrait && duration.scale !== 'permanent' ? [grantedTrait] : []);
}

/** Les sorts que `c` connaît, hors de ceux qu'un effet `sortOuvert` lui ouvre (`sortsOuverts`) ou qu'il a oubliés (`sortsOublies`). EDOC 100 l.20, EDOC 103 l.15 ;
 *  LDB 85 l.207 ; Lustria 86 l.82 */
export function sortsConnus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  const oublies = sortsOublies(c);
  const appris = sortsAppris(c, cat);
  return oublies.size ? appris.filter((id) => !oublies.has(id)) : appris;
}

/** Les sorts dont un effet prive `c` jusqu'à son terme (`ActiveEffect.sortOublie`), grimoire compris. EDOC 104 l.116 */
export const sortsOublies = (c: Combatant): ReadonlySet<string> => new Set(effetsAgissants(c).flatMap((e) => (e.sortOublie === undefined ? [] : [e.sortOublie])));

/** Les Sorts que `c` peut oublier au hasard : ceux qu'il connaît, hors de ses Prières. EDOC 104 l.116 */
export const sortsAOublier = (c: Combatant, cat: Catalogue): string[] => sortsConnus(c, cat).filter((id) => {
  const sort = entreeDe('spells', id, cat);
  return !!sort && !castInfoIsPrayer(sort);
});

function sortsAppris(c: Combatant, cat: Catalogue): string[] {
  const connus = c.spells ?? [];
  const domaines = traitsOctroyesTemporairement(c).flatMap((trait) => {
    const admet = ouvertureDuDomaine(trait, cat);
    return admet ? [admet] : [];
  });
  if (!domaines.length) return connus;
  const offerts = collectionDuCatalogue('spells', cat)
    .filter((sp) => !sp.ritual && sortDeLEdition(sp, cat) && domaines.some((admet) => admet(sp)))
    .map((sp) => sp.id);
  return [...new Set([...connus, ...offerts])];
}

/** Un sort qu'une source ouvre à son porteur, et la source qui le lui ouvre, telle qu'une ligne de jet la nomme. */
export type SortOuvert = NonNullable<ActiveEffect['sortOuvert']> & Pick<ModLine, 'label' | 'ref'>;

/** Les sorts que les effets et les passifs `sortOuvert` de `c`, les siens et ceux qu'on lui projette, lui ouvrent, avec leur modificateur s'il les connaît et la
 *  divinité sous laquelle il les prie. Lustria 86 l.82 ; Salzenmund 59 l.95 ; #6733 */
export function sortsOuverts(c: Combatant, cat: Catalogue = catalogueDuProcessus()): SortOuvert[] {
  return [
    ...effetsAgissants(c).flatMap((e) => (e.sortOuvert ? [{ ...e.sortOuvert, label: e.label, ref: cibleEnVue(effectRef(e)) }] : [])),
    ...[...passifsAvecLesTraits(c, cat), ...(c.passifsProjetes ?? [])].flatMap((m) => {
      const o = m.op;
      if (o.op !== 'sortOuvert' || !o.spell) return [];
      const { label, ref } = passivePartLine(m, o.mod ?? 0, cat);
      return [{ spell: o.spell.id, ...(o.mod === undefined ? {} : { mod: o.mod }), ...(o.dieu ? { dieu: o.dieu.id } : {}), ...(o.sansTest ? { sansTest: o.sansTest } : {}), label, ref }];
    }),
  ];
}

/** Le support que nomme qui lance sans Test un Sort qu'il connaît aussi (`sortSansTest`). EDOC 084 l.36 */
export const SANS_TEST = 'sans-test';

/** Ce que coûte à `c` de lancer sans Test, sur le support `uid`, le Sort `sort` qu'un effet lui ouvre ainsi (`sortOuvert.sansTest`) : sa
 *  seule voie sans autre support s'il ne le connaît pas, celle qu'il nomme (`SANS_TEST`) s'il le connaît. EDOC 084 l.36 */
export const sortSansTest = (c: Combatant, sort: string, uid: string | undefined, cat: Catalogue): NonNullable<ActiveEffect['sortOuvert']>['sansTest'] =>
  uid === SANS_TEST || (uid === undefined && !sortsConnus(c, cat).includes(sort)) ? sortsOuverts(c, cat).find((o) => o.spell === sort && o.sansTest)?.sansTest : undefined;

/** Les Sorts que `c` connaît et qu'un effet lui ouvre aussi sans Test. EDOC 084 l.36 */
export const sortsAussiSansTest = (c: Combatant, cat: Catalogue): string[] => {
  const connus = sortsConnus(c, cat);
  return [...new Set(sortsOuverts(c, cat).flatMap((o) => (o.sansTest && connus.includes(o.spell) ? [o.spell] : [])))];
};

/** Les sorts que `c` lance : ceux qu'il connaît (`sortsConnus`) et ceux qu'un effet lui ouvre (`sortsOuverts`). */
export function sortsDisponibles(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  const oublies = sortsOublies(c);
  return [...new Set([...sortsConnus(c, cat), ...sortsOuverts(c, cat).map((o) => o.spell).filter((id) => !oublies.has(id))])];
}

/** La clé de la liste qu'ouvre un Talent de lanceur, ou le Trait `talentId` spécialisé en `spec` (`ListeDeSorts.cle`). */
export const cleDeLaListe = (t: Pick<CasterTalent, 'talentId' | 'spec'>): string => `${t.talentId}:${t.spec ?? ''}`;

/** Les listes de sorts que les Talents de lanceur (`casterTalents`) et les Traits Lanceur de Sorts (`spellcaster`) ou
 *  d'une famille d'incantation (`castingKind`, l'`arg` en spécialisation) ouvrent à `c`, sous les listes propres de
 *  ses Groupes (`sortAccessible`). Un quota exclut les Rituels. */
export function listesDeSorts(c: Combatant, cat: Catalogue = catalogueDuProcessus(), quotas?: QuotasDeSorts): ListeDeSorts[] {
  const parTalent = casterTalents(c, cat).map((ct): ListeDeSorts => {
    const quota = quotaDuTalent(c, ct, cat, quotas);
    const libre = !quotas && ct.kind === 'arcane';
    return {
      libelle: refLabel('talents', { id: ct.talentId, spec: ct.spec }, undefined, cat),
      cle: cleDeLaListe(ct),
      ...(quota === undefined ? {} : { quota }),
      ...(libre ? { libre } : {}),
      admet: (sp) => talentOuvre(ct, sp, cat) && admisParLesQuotas(ct, sp, cat, quotas) && (quota === undefined || libre || !sp.ritual),
    };
  });
  const temporaires = traitsOctroyesTemporairement(c);
  const parTrait = traitsAgissants(c).flatMap((tr): ListeDeSorts[] => {
    const cap = entreeDe('traits', tr.id, cat)?.capabilities;
    const kind = cap?.castingKind;
    const ouverture = cap?.spellcaster && temporaires.some((temporaire) => sameInstance(temporaire, tr))
      ? ouvertureDuDomaine(tr, cat) : undefined;
    const admet = cap?.spellcaster
      ? ouverture ?? ((sp: SpellData) => sp.famille === 'mineure' || sp.famille === 'arcane' || sp.famille === 'chaos')
      : kind ? (sp: SpellData) => talentOuvre({ kind, spec: tr.arg }, sp, cat)
      : undefined;
    if (!admet) return [];
    const libelle = cap?.spellcaster ? dataLabel(traitLisible(tr, undefined, cat)) : refLabel('traits', { id: tr.id, spec: tr.arg }, undefined, cat);
    return [{ libelle, cle: cleDeLaListe({ talentId: tr.id, spec: tr.arg }), admet }];
  });
  const groupes = groupesDe(c, cat);
  return [...parTalent, ...parTrait].map((l) => ({ ...l, admet: (sp) => l.admet(sp) && sortAccessible(groupes, sp, cat) && canaliseSesVents(c, sp, cat) }));
}

/** Les choix `choisis` répartis sur les listes `listes` : chacun sur une liste sans quota ou `libre` qui l'admet, sinon sur la
 *  première qui l'admet sous son quota. `pris`, les choix de chaque liste ; `admis`, les choix placés ; `refus`, la
 *  raison du premier choix qu'aucune ne prend. */
function repartir(listes: readonly ListeDeSorts[], choisis: readonly string[], cat: Catalogue): { pris: string[][]; admis: string[]; refus?: RaisonDuRefus } {
  const pris = listes.map((): string[] => []);
  const admis: string[] = [];
  let refus: RaisonDuRefus | undefined;
  for (const id of choisis) {
    const sp = entreeDe('spells', id, cat);
    const ouvertes = sp ? listes.flatMap((l, i) => (l.admet(sp) ? [i] : [])) : [];
    const i = ouvertes.find((k) => listes[k].quota === undefined || listes[k].libre) ?? ouvertes.find((k) => pris[k].length < listes[k].quota!);
    if (i !== undefined) {
      pris[i].push(id);
      admis.push(id);
      continue;
    }
    refus ??= ouvertes.length
      ? { motif: 'quota', sort: { id }, liste: listes[ouvertes[0]].libelle, n: listes[ouvertes[0]].quota! }
      : { motif: 'horsListes', sort: { id } };
  }
  return { pris, admis, refus };
}

/** Une liste à quota où un héros choisit : ce qu'il en retient, et ce qu'elle lui offre hors des choix d'une autre et des
 *  livres écartés (`estPropose`). */
export interface ChoixDeSorts extends ListeDeSorts {
  quota: number;
  retenus: readonly string[];
  offerts: readonly string[];
}

/** Les listes où `c` choisit les sorts que ses Talents lui donnent (`listesDeSorts` à quota), chacune à son nombre et sans
 *  Rituel, ses choix `choisis` répartis. */
export function choixDeSorts(c: Combatant, choisis: readonly string[], cat: Catalogue = catalogueDuProcessus()): ChoixDeSorts[] {
  const listes = listesDeSorts(c, cat).flatMap(({ libre: _, quota, ...l }) => (quota ? [{ ...l, quota, admet: (sp: SpellData) => !sp.ritual && l.admet(sp) }] : []));
  const { pris } = repartir(listes, choisis, cat);
  return listes.map((l, i) => {
    const ailleurs = pris.flatMap((ids, k) => (k === i ? [] : ids));
    return { ...l, retenus: pris[i], offerts: collectionDuCatalogue('spells', cat).filter((sp) => l.admet(sp) && !ailleurs.includes(sp.id) && (estPropose(sp, cat) || pris[i].includes(sp.id))).map((sp) => sp.id) };
  });
}

/** Les sorts de `choisis` que retiennent les listes de `c` (`choixDeSorts`), dans l'ordre du choix. */
export function sortsRetenus(c: Combatant, choisis: readonly string[], cat: Catalogue = catalogueDuProcessus()): string[] {
  const retenus = choixDeSorts(c, choisis, cat).flatMap((l) => l.retenus);
  return choisis.filter((id) => retenus.includes(id));
}

/** Le refus des sorts `choisis` par l'auteur pour `c`, qui applique les gabarits `gabarits`, `undefined` s'il les
 *  admet : un profil qui imprime ses sorts, un gabarit qui les donne (`sortsConnusDesGabarits`, TT 10 l.227), un sort
 *  d'aucune liste que `c` ouvre (`listesDeSorts`), un sort au-delà du quota de chaque liste qui l'admet
 *  (`quotasDesGabarits`). Un id absent du catalogue n'est pas le sien : le schéma de la scène le refuse déjà
 *  (`refs('spell')`). MyEdO/game#6016 */
export function refusDesSortsChoisis(c: Combatant, choisis: readonly string[], cat: Catalogue = catalogueDuProcessus(), gabarits?: readonly GabaritApplique[]): RaisonDuRefus | undefined {
  const connus = choisis.filter((id) => entreeDe('spells', id, cat));
  if (!connus.length) return undefined;
  if (sortsImprimes(c.porteurDeFiche, cat)) return { motif: 'sortsImprimes' };
  if (sortsConnusDesGabarits(gabarits, cat).length) return { motif: 'sortsDuGabarit' };
  return repartir(listesDeSorts(c, cat, quotasDesGabarits(gabarits, cat)), connus, cat).refus;
}

/** Le flux de dés où se tirent les sorts de la liste de clé `cle` du porteur `id`. */
export const fluxDesSorts = (id: string, cle: string): string => `sorts:${id}:${cle}`;

/** Les sorts du PNJ `c` : ceux qu'imprime son profil (`sortsImprimes`), tels quels ; sinon ses sorts déjà connus
 *  (Bénédictions de Béni, `applyTalentAcquisition`), puis les choix admis de `choisis` (`refusDesSortsChoisis`), puis,
 *  pour chaque liste à quota, ce que les choix y laissent, tiré parmi les sorts qu'elle admet et qu'il ne connaît pas,
 *  sur le flux `sorts:<id>:<cle>` de `des` (`fluxDesSorts`) ; `pour` : la seule liste, par sa clé, qui se tire. */
export function sortsDuPnj(c: Combatant, choisis: readonly string[], des: SourceDeDes, cat: Catalogue = catalogueDuProcessus(), quotas?: QuotasDeSorts, pour?: string): string[] {
  const connus = [...(c.spells ?? [])];
  if (sortsImprimes(c.porteurDeFiche, cat)) return connus;
  const listes = listesDeSorts(c, cat, quotas);
  const { pris, admis } = repartir(listes, choisis, cat);
  for (const id of admis) if (!connus.includes(id)) connus.push(id);
  listes.forEach((l, i) => {
    if (pour !== undefined && l.cle !== pour) return;
    const flux = des(fluxDesSorts(c.id, l.cle));
    const offerts = collectionDuCatalogue('spells', cat).filter((sp) => l.admet(sp) && !sp.ritual && !connus.includes(sp.id)).map((sp) => sp.id);
    for (let n = (l.quota ?? 0) - pris[i].length; n > 0 && offerts.length; n--) {
      const tire = flux.parmi(offerts, t('pnj.de.sort', { liste: l.libelle }))!;
      offerts.splice(offerts.indexOf(tire), 1);
      connus.push(tire);
    }
  });
  return connus;
}

/** Les sorts du PNJ `c` sous ses `gabarits` : ses sorts et ceux qu'ils donnent (`sortsConnusDesGabarits`) ; à défaut, `sortsDuPnj` aux
 *  quotas qu'ils portent (`quotasDesGabarits`). TT 10 l.227 ; MyEdO/game#6016 */
export function sortsSousSesGabarits(c: Combatant, choisis: readonly string[], des: SourceDeDes, cat: Catalogue, gabarits: PorteurDeFiche['gabarits']): string[] {
  const donnes = sortsConnusDesGabarits(gabarits, cat);
  return donnes.length ? [...new Set([...c.spells ?? [], ...donnes])] : sortsDuPnj(c, choisis, des, cat, quotasDesGabarits(gabarits, cat));
}
