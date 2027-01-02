/**
 * Le Sort que porte un objet (`TrappingData.lecture`) : le Test que le lecteur d'un parchemin y joue, ou aucun à l'anneau,
 * et ce que son usage lui fait. ADE II 21 l.416-422, l.463-465 ; VDM 74 l.9-17. Et son écriture en cours de partie
 * (`TrappingData.ecriture`) : VDM 74 l.19-27. Et la copie d'un Sort dans un grimoire (`copieDeSort`) : VDM 76 l.30-31
 */
import { modificateurAuChoix, objetJoueAuJet } from './porteeDUnTest';
import type { Combatant, Difficulty, ItemInstance } from './types';
import type { Condition, Flow } from './flowCore';
import { avecLArgument } from './marcheDuFlux';
import type { RaisonDuRefus } from './raisonsDuRefus';
import type { TrappingData } from '../data/schemas/trappings.types';
import type { SortTire, SortTireDeRangee } from '../data/schemas/grammaire/valeurs/objets';
import {
  collectionDuCatalogue,
  entreeDe,
  estPropose,
  type EntreeDuDataset,
  regle,
} from '../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { garanti } from '../lib/garanti';
import type { DiceSpec } from './dice';
import { findTableEntry } from './tables';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { argumentDeLObjet } from './argumentDeLObjet';
import { refusDUsage } from './consumables';
import { ficheDObjetPorte } from './items/naissance';
import { modeleSu } from './items/connaissance';
import { sertLeMetier } from './items/gabarit';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { hasTalent, composantLie, castInfoIsPrayer, estUneRune } from './canauxDeMagie';
import type { JetDeTest } from './tests';
import { mainsLibres } from './items/lots';
import { resteAApprendre } from './items/connaissance';
import { peutTenter, possesses, refusNePeutTenter } from './skills';
import {
  canCastFromGrimoire,
  casterTalents,
  grimoiresPortes,
  livreSousSerrure,
  sortsLisibles,
  sortDeLEdition,
  ventQuiManqueAuLivre,
  rituelJouable,
} from './grimoire';
import type { MagicEnvironment } from './magicEnvironment';
import { copieDeSort } from './politiqueDIncantation';
import { itemCapability } from './capabilities';
import { sortsConnus } from './sortsDuPnj';
import { nomDe } from './nom';
import { isHeld } from './weaponLoad';
import { resolveQualities } from './qualities/dispatch';
import { dataLabel } from '../data/schemas/dataLabel';

type Position = NonNullable<Combatant['pos']>;
type CopieDeSort = NonNullable<ReturnType<typeof copieDeSort>>;

/** L'objet (`uid`) dont un porteur lance le Sort : la spécialisation de Langue de ses mots de commande et la Difficulté de
 *  leur Test (parchemin), ou `sansTest` (anneau de sort), avec l'Incantation Imparfaite que coûte chaque usage et le DR que donne l'objet ; ou l'objet posé à la
 *  case `pos` où il frappe une rune, d'un Test de `skill` ; ou, sans objet, ce que lui coûte celui qu'un effet lui ouvre sans Test
 *  (`sortSansTest`). ADE II 21 l.418, l.463 ; SHP 06 l.23 ; DPG 34 l.441-443 ; EDOC 084 l.36 ; PDTC 63 l.126 */
export type LectureDeSort = { uid?: undefined; sansTest: true; imparfaite: 'mineure'; fortune: number } | { uid: string; langue: string; difficulty: Difficulty } | { uid: string; sansTest: true; imparfaite?: 'mineure'; dr?: number } | { uid: string; skill: { id: string }; difficulty: Difficulty; pos: Position };

/** Le Sort que la fiche `t` porte elle-même, `undefined` sans lui. ADE II 21 l.465 */
export const sortDeLaFiche = (t: Pick<TrappingData, 'lecture'> | undefined): string | undefined =>
  (t?.lecture && 'spell' in t.lecture ? t.lecture.spell?.id : undefined);

/** La fiche de lecture de l'objet `item` et les Sorts qu'il porte, ceux de sa fiche (`recueil` quand elle en laisse le choix)
 *  ou celui de sa spécialisation ; `null` s'il n'en porte aucun, ou s'il reste à achever (`ebauche`) ; ou celui que son esprit retient, sans Test. LRCC 21 l.334 ; VDM 77 l.28 */
export function parcheminDe(
  item: Pick<ItemInstance, 'trappingId' | 'spec' | 'ebauche' | 'sortRetenu'>, resoudre: TrappingResolver,
): { sorts: string[]; recueil?: true; lecture: NonNullable<TrappingData['lecture']> } | null {
  if (item.sortRetenu) return { sorts: [item.sortRetenu], lecture: { sansTest: true } };
  const fiche = ficheDObjetPorte(item, resoudre);
  const lecture = fiche?.lecture;
  if (!lecture || item.ebauche) return null;
  if ('sansTest' in lecture && lecture.spells) return { sorts: [...lecture.spells], recueil: true, lecture };
  const sort = sortDeLaFiche(fiche) ?? item.spec;
  return sort === undefined ? null : { sorts: [sort], lecture };
}

/** Le refus d'agir par `item`, que `c` ne tient pas ; `null` s'il le tient. VDM 77 l.28 */
export const refusDeTenir = (c: Combatant, item: ItemInstance): RaisonDuRefus | null =>
  (isHeld(c, item) ? null : { motif: 'objetNonPorte', qui: nomDe(c), objet: dataLabel(item.label) });

/** Le refus de tenir `item` en combat, les mains de `c` prises ; `null` hors combat ou une main libre. VDM 77 l.28 */
export const refusDeMain = (c: Combatant, item: ItemInstance, enCombat: boolean, cat: Catalogue): RaisonDuRefus | null =>
  (enCombat && !mainsLibres(c, cat) ? { motif: 'mainOccupee', qui: nomDe(c), objet: dataLabel(item.label) } : null);

/** Le bonus que `c` peut jouer au jet `jet` (`modificateurAuChoix`), celui d'un objet s'il a, en combat, une main pour lui, et une autre pour le
 *  Composant qu'exige le Domaine du Sort. VDM 77 l.26 ; LDB 48 l.790 */
export const bonusAuChoixDuJet = (c: Combatant, jet: JetDeTest, enCombat: boolean, cat: Catalogue): ReturnType<typeof modificateurAuChoix> =>
  modificateurAuChoix(c, jet, cat, !enCombat || mainsLibres(c, cat) > (jet.sort !== undefined && composantLie(c, jet.sort) && entreeDe('domains', jet.domaine, cat)?.composant?.requis ? 1 : 0));

/** `c` a-t-il pris, pour ce jet de sources `sources`, l'objet dans la seule main qui aurait tenu son Composant ? VDM 77 l.26 */
export const objetAuLieuDuComposant = (c: Combatant, sources: Parameters<typeof objetJoueAuJet>[0], enCombat: boolean, cat: Catalogue): boolean =>
  enCombat && objetJoueAuJet(sources) && mainsLibres(c, cat) < 2;

/** Le refus d'énoncer le mot de pouvoir de `item`, dont il reste à apprendre ; `null` s'il est su. VDM 77 l.28 */
const refusDuMot = (c: Combatant, item: ItemInstance): RaisonDuRefus | null =>
  (resteAApprendre(item) ? { motif: 'motDePouvoirInconnu', qui: nomDe(c), objet: dataLabel(item.label) } : null);

/** L'esprit de `item` peut-il retenir `sort` : du Domaine de sa Qualité (`memoireDeSort`), sans autre Sort en mémoire. VDM 77 l.28 */
export const retientLeSort = (item: ItemInstance, sort: Pick<EntreeDuDataset<'spells'>, 'domain' | 'isRitual'>, cat: Catalogue): boolean =>
  !item.destroyed && !resteAApprendre(item) && !!item.etat?.esprit && !item.sortRetenu && !sort.isRitual
  && resolveQualities(item, cat).some((q) => q.caps?.memoireDeSort && q.instance.arg !== undefined && q.instance.arg === sort.domain?.id);

/** Un parchemin porté et un Sort qu'il porte, un parmi d'autres quand il est un `recueil`. */
export interface ParcheminPorte { item: ItemInstance; sort: string; recueil?: true }

/** Les parchemins écrits que porte `c`, chacun avec chaque Sort qu'il porte. */
export const parcheminsDe = (c: Pick<Combatant, 'items'>, resoudre: TrappingResolver): ParcheminPorte[] =>
  (c.items ?? []).flatMap((item) => {
    const p = item.destroyed ? null : parcheminDe(item, resoudre);
    return p ? p.sorts.map((sort) => ({ item, sort, ...(p.recueil ? { recueil: p.recueil } : {}) })) : [];
  });

/** Les parchemins de `c` que le groupe connaît (`modeleSu`), donc leur Sort. ADE II 21 l.41 */
export const parcheminsSus = (c: Pick<Combatant, 'items'>, resoudre: TrappingResolver): ParcheminPorte[] =>
  parcheminsDe(c, resoudre).filter(({ item }) => modeleSu(item) !== undefined);

/** La lecture par `c` du Sort `sort` sur `item` à l'heure `maintenant`, ou ce qui la refuse, `tient` jugeant la condition de
 *  l'usage. ADE II 21 l.418, l.463-465 ; VDM 74 l.11-13 ; LDB 10 l.649 ; SHP 06 l.23 ; LRCC 21 l.334, l.342 */
export function lectureDe(
  c: Combatant, item: ItemInstance, sort: string, maintenant: number, tient: (condition: Condition) => boolean, resoudre: TrappingResolver, cat: Catalogue,
): { lecture: LectureDeSort } | { refus: RaisonDuRefus } {
  const p = parcheminDe(item, resoudre);
  const domaine = p && 'sansTest' in p.lecture ? p.lecture.domain?.id : undefined;
  if (!p?.sorts.includes(sort) || (domaine !== undefined && entreeDe('spells', sort, cat)?.domain?.id !== domaine)) return { refus: { motif: 'supportSansCeSort', qui: nomDe(c), sort: { id: sort } } };
  const refus = refusDUsage(c, item, maintenant, resoudre, cat, sort) ?? (item.sortRetenu ? refusDeTenir(c, item) ?? refusDuMot(c, item) : null);
  if (refus) return { refus };
  if ('sansTest' in p.lecture) {
    const { when: condition, imparfaite, dr } = p.lecture;
    if (condition && !tient(condition)) return { refus: { motif: 'conditionDOptionNonTenue', condition } };
    return { lecture: { uid: item.uid, sansTest: true, ...(imparfaite ? { imparfaite } : {}), ...(dr === undefined ? {} : { dr }) } };
  }
  if ('famille' in p.lecture) return { refus: { motif: 'supportSansCeSort', qui: nomDe(c), sort: { id: sort } } };
  const { talent, langue: magique, difficulty: difficulte, difficulteDesAutresLangues } = p.lecture;
  if (!hasTalent(c, talent.id, cat)) return { refus: { motif: 'talentManquant', qui: nomDe(c), talent } };
  const langue = item.langue ?? magique;
  const skill = { id: 'langue', spec: langue };
  if (!possesses(c, skill, cat)) return { refus: refusNePeutTenter(c, { skill }) };
  return { lecture: { uid: item.uid, langue, difficulty: langue === magique ? difficulte : difficulteDesAutresLangues } };
}

/** Les runes que `c` sait frapper sur l'objet posé `objet`, vides sans leur Talent. DPG 34 l.443 */
export function runesAFrapper(c: Combatant, { trappingId }: Pick<ItemInstance, 'trappingId'>, cat: Catalogue): string[] {
  const lecture = entreeDe('trappings', trappingId, cat)?.lecture;
  if (!lecture || !('famille' in lecture) || !hasTalent(c, lecture.talent.id, cat)) return [];
  return collectionDuCatalogue('spells', cat).flatMap((s) => (s.famille === lecture.famille ? [s.id] : []));
}

/** Ce que frappe `c` de la rune `sort` sur l'objet `objet`, posé à la case `pos` à sa portée, ou ce qui la refuse. DPG 34 l.441-443 */
export function frappeDe(c: Combatant, objet: ItemInstance, pos: Position, sort: string, cat: Catalogue): { lecture: LectureDeSort } | { refus: RaisonDuRefus } {
  const lecture = entreeDe('trappings', objet.trappingId, cat)?.lecture;
  if (!lecture || !('famille' in lecture) || entreeDe('spells', sort, cat)?.famille !== lecture.famille) return { refus: { motif: 'supportSansCeSort', qui: nomDe(c), sort: { id: sort } } };
  const { talent, skill, difficulty: difficulte, outillage: { role, metiers } } = lecture;
  if (!hasTalent(c, talent.id, cat)) return { refus: { motif: 'talentManquant', qui: nomDe(c), talent } };
  if (!possesses(c, skill, cat)) return { refus: refusNePeutTenter(c, { skill }) };
  const metier = metiers?.find((spec) => !(c.items ?? []).some((i) => !i.destroyed && sertLeMetier({ id: i.trappingId, spec: i.spec }, role, { id: 'metier', spec }, cat)));
  return metier === undefined ? { lecture: { uid: objet.uid, skill: { ...skill }, difficulty: difficulte, pos: { ...pos } } } : { refus: { motif: 'sansOutils', qui: nomDe(c), metier: { id: 'metier', spec: metier } } };
}

/** Ce que l'usage réussi du parchemin `item` fait à son lecteur, `undefined` sans effet. ADE II 21 l.416 ; VDM 74 l.9 */
export function effetsDeLaLecture(item: ItemInstance, resoudre: TrappingResolver, cat: Catalogue): Flow | undefined {
  const fiche = ficheDObjetPorte(item, resoudre);
  const effets = fiche?.lecture && 'effects' in fiche.lecture ? fiche.lecture.effects : undefined;
  return effets && avecLArgument(effets, argumentDeLObjet(item, fiche, cat));
}

/** Les Sorts que `c` peut lier à un objet : ceux qu'il connaît ou lit à son grimoire, hors des Rituels. VDM 74 l.23 ;
 *  ADE II 21 l.398 */
export function sortsLiables(c: Combatant, cat: Catalogue): EntreeDuDataset<'spells'>[] {
  const connus = new Set(sortsConnus(c, cat));
  return collectionDuCatalogue('spells', cat).filter((s) => s.cn !== null && !s.isRitual && (connus.has(s.id) || canCastFromGrimoire(c, s, cat)));
}

/** Les Rituels que `c` peut écrire, connus ou lus à son grimoire. VDM 74 l.52 */
const rituelsLiables = (c: Combatant, cat: Catalogue): EntreeDuDataset<'spells'>[] => {
  const connus = new Set(sortsConnus(c, cat));
  return collectionDuCatalogue('spells', cat).filter((s) => s.isRitual && rituelJouable(s) && (s.cn !== null || s.ritual?.cnFrom !== undefined) && (connus.has(s.id) || canCastFromGrimoire(c, s, cat)));
};

/** Les Sorts que `c` peut écrire selon `ecriture`, et les Rituels quand elle en règle l'écriture. VDM 74 l.23, l.52 */
export const sortsAEcrire = (c: Combatant, { rituel }: NonNullable<TrappingData['ecriture']>, cat: Catalogue): EntreeDuDataset<'spells'>[] =>
  [...sortsLiables(c, cat), ...(rituel ? rituelsLiables(c, cat) : [])];

/** Le refus de lier `sort` par `c` (`sortsLiables`, `rituelsLiables`), ou `null`. */
export const refusDeLier = (c: Combatant, sort: string, cat: Catalogue): RaisonDuRefus | null =>
  ([...sortsLiables(c, cat), ...rituelsLiables(c, cat)].some((s) => s.id === sort) ? null : { motif: 'spellUnknown', qui: nomDe(c), sort: { id: sort } });

/** Ce qui s'écrit sur le support vierge `item` : l'objet du catalogue et son écriture ; `null` si rien ne s'y écrit. VDM 74 l.24 */
export function ecritureSur(item: Pick<ItemInstance, 'trappingId' | 'destroyed'>, cat: Catalogue): { ecrit: EntreeDuDataset<'trappings'>; ecriture: NonNullable<TrappingData['ecriture']> } | null {
  if (!item.trappingId || item.destroyed) return null;
  for (const ecrit of collectionDuCatalogue('trappings', cat)) {
    if (ecrit.ecriture?.supports.some((x) => x.id === item.trappingId)) return { ecrit, ecriture: ecrit.ecriture };
  }
  return null;
}

/** Ce que joue l'écriture `ecriture` du Sort `sort` : son Test étendu, ou celui d'un Rituel ; `null` quand elle n'en admet pas. VDM 74 l.26, l.55 */
export const testDeLEcriture = ({ test, drCible, rituel }: NonNullable<TrappingData['ecriture']>, sort: Pick<EntreeDuDataset<'spells'>, 'isRitual'>) =>
  (sort.isRitual ? rituel ?? null : { test, drCible });

/** Le refus d'écrire par `c` ce que porte `ecriture`, et, `sort` nommé, d'y lier ce Sort ; ou `null`. VDM 74 l.23-26, l.52-55 */
export function refusDEcrire(c: Combatant, ecriture: NonNullable<TrappingData['ecriture']>, sort: string | undefined, cat: Catalogue): RaisonDuRefus | null {
  const { talent, outil, test, rituel } = ecriture;
  if (!hasTalent(c, talent.id, cat)) return { motif: 'talentManquant', qui: nomDe(c), talent };
  if (!c.items?.some((i) => i.trappingId === outil.id && !i.destroyed)) return { motif: 'outilManquant', qui: nomDe(c), objet: outil };
  const sansTest = ({ skill }: typeof test): RaisonDuRefus | null => (peutTenter(c, { skill }, cat) ? null : refusNePeutTenter(c, { skill }));
  if (sort === undefined) return rituel && !sansTest(rituel.test) ? null : sansTest(test);
  const liable = sortsAEcrire(c, ecriture, cat).find((s) => s.id === sort);
  const joue = liable && testDeLEcriture(ecriture, liable);
  return joue ? sansTest(joue.test) : { motif: 'spellUnknown', qui: nomDe(c), sort: { id: sort } };
}

/** Les Sorts que `c` peut copier dans son grimoire `livre` : ceux qu'il connaît, et ceux qu'il lit au lieu `lieu` dans un autre
 *  de ses grimoires, à NI imprimé, ni Prière ni rune, hors de ceux déjà écrits ; aucun dans un livre sous serrure, ni sans les règles de la copie. VDM 76 l.30-31, l.66, l.86-87 */
export function sortsACopier(c: Combatant, livre: ItemInstance, lieu: () => MagicEnvironment, cat: Catalogue): EntreeDuDataset<'spells'>[] {
  if (!itemCapability(livre, 'isGrimoire') || livre.destroyed || !copieDeSort(cat) || livreSousSerrure(livre, cat)) return [];
  const autres = grimoiresPortes(c).filter((i) => i.uid !== livre.uid && ventQuiManqueAuLivre(i, lieu, cat) === null);
  const sources = new Set([...sortsConnus(c, cat), ...autres.flatMap((i) => sortsLisibles(i, cat))]);
  return collectionDuCatalogue('spells', cat).filter((s) => s.cn !== null && sources.has(s.id) && !livre.sortsEcrits?.includes(s.id) && !castInfoIsPrayer(s) && !estUneRune(s));
}

/** `c` copie-t-il les Sorts en sorcier : il a un Talent de lanceur d'Arcane ? VDM 76 l.30-31 */
export const copieEnSorcier = (c: Combatant, cat: Catalogue): boolean => casterTalents(c, cat).some((t) => t.kind === 'arcane');

/** La durée de la copie de `sort` selon `copie`, en minutes, abrégée par les DR `dr` d'une copie en hâte. VDM 76 l.30-31 */
export function minutesDeLaCopie({ minutes, minutesParNi, enHate }: CopieDeSort, sort: Pick<EntreeDuDataset<'spells'>, 'cn'>, dr = 0): number {
  const pleine = minutes + minutesParNi * (sort.cn ?? 0);
  return dr > 0 ? Math.max(enHate.minutesAuMoins, pleine - enHate.minutesParDR * dr) : pleine;
}

/** Le refus de copier par `c` dans son grimoire `livre`, et, `sort` nommé, d'y copier ce Sort, `enHate` ou en profane sur un Test ;
 *  ou `null`. Un livre tient un Rituel seul, ou `grimoire-sorts-max` Sorts. VDM 76 l.21, l.30-31 */
export function refusDeCopier(c: Combatant, livre: ItemInstance, { talent, enHate: hate, profane }: CopieDeSort, cat: Catalogue, sort?: Pick<EntreeDuDataset<'spells'>, 'isRitual'>, enHate = false): RaisonDuRefus | null {
  if (!hasTalent(c, talent.id, cat)) return { motif: 'talentManquant', qui: nomDe(c), talent };
  const ecrits = livre.sortsEcrits ?? [];
  const objet = dataLabel(livre.label);
  if (ecrits.length >= regle('grimoire-sorts-max', cat) || ecrits.some((id) => entreeDe('spells', id, cat)?.isRitual)) return { motif: 'grimoirePlein', objet };
  if (sort?.isRitual && ecrits.length) return { motif: 'grimoireEntame', objet };
  const test = !copieEnSorcier(c, cat) ? profane.test : enHate ? hate.test : undefined;
  return test && !peutTenter(c, { skill: test.skill }, cat) ? refusNePeutTenter(c, { skill: test.skill }) : null;
}

/** Les Sorts de `tire` au Niveau d'Incantation le plus proche de `ni` sans le dépasser, au plus bas quand tous le dépassent ;
 *  jamais un Rituel ; ceux d'un livre écarté (`estPropose`) seulement quand aucun autre ne s'y tire. ADE II 21 l.400 */
export function sortsAuNi(tire: Pick<SortTireDeRangee, 'famille' | 'domain'>, ni: number, cat: Catalogue): EntreeDuDataset<'spells'>[] {
  const tous = collectionDuCatalogue('spells', cat).flatMap((s) => (s.famille === tire.famille && s.cn !== null && !s.isRitual && sortDeLEdition(s, cat)
    && (tire.domain ? s.domain?.id === tire.domain.id : s.famille !== 'arcane' || !!s.commun) ? [{ s, cn: s.cn }] : []));
  const proposes = tous.filter(({ s }) => estPropose(s, cat));
  const sorts = proposes.length ? proposes : tous;
  const atteints = sorts.filter(({ cn }) => cn <= ni);
  const retenu = atteints.length ? Math.max(...atteints.map(({ cn }) => cn)) : Math.min(...sorts.map(({ cn }) => cn));
  return sorts.filter(({ cn }) => cn === retenu).map(({ s }) => s);
}

/** Le Sort de `tire`, `lancer` rendant la face de chaque jet : le premier donne sa famille et son Domaine, quand `tire` ne les
 *  nomme pas ; le second, le Niveau d'Incantation au plus ; le dernier choisit parmi les Sorts à ce Niveau. Rien tant qu'un
 *  jet n'est pas tombé. ADE II 21 l.400-414, l.463 */
export function tirerLeSort(tire: SortTire, lancer: (champ: 'famille' | 'niveau' | 'sort', de: DiceSpec) => number | undefined, cat: Catalogue): string | undefined {
  const { id } = tire.table;
  const rangee = (champ: 'famille' | 'niveau'): SortTireDeRangee | undefined => {
    const jet = lancer(champ, effectTableDie(id, cat));
    if (jet === undefined) return undefined;
    const { ops } = findTableEntry(findEffectTableById(id, cat).entries, jet);
    return garanti(ops.flatMap((o) => (o.op === 'giveTrapping' && o.sortTire && 'ni' in o.sortTire ? [o.sortTire] : []))[0], id, 'Sort de la rangée tirée');
  };
  const porte = 'ni' in tire ? tire : rangee('famille');
  const niveau = porte && rangee('niveau');
  if (!niveau) return undefined;
  const sorts = sortsAuNi(porte, niveau.ni, cat);
  const rang = sorts.length > 1 ? lancer('sort', { n: 1, sides: sorts.length }) : 1;
  return rang === undefined ? undefined : garanti(sorts[rang - 1], porte.domain?.id ?? porte.famille, 'Sort tiré').id;
}
