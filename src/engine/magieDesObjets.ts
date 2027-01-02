/**
 * LA MAGIE D'UN OBJET DORT, S'ÉVEILLE ET S'ÉTEINT (MyEdO/game#738) : seul écrivain d'`ItemInstance.magieEndormie`, lu
 * sur les Qualités de l'objet (`magieSi`, `entretien`, `QualityInstance.jusquA`), son porteur et où il se trouve, et du
 * sommeil d'une rune (`QualityInstance.rune`), lu sur les objets runiques voisins (`jugerLesRunesVoisines`). Les lecteurs qui agissent passent par `resolveQualities`, `sansMagieEndormie` et `passifsDeLaFiche`
 * (`engine/qualities/dispatch.ts`). ADE II 21 l.159-172, l.287-295 ; DPG 33 l.35-43
 */
import { buildActorView } from './actorView';
import type { Combatant, ItemInstance, QualityInstance, SommeilDeRune } from './types';
import type { EntreeDuJournal } from './journal';
import { refKey } from './careerSlots';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { dawnMinute, dayIndex, daysPerYear, MINUTES_PER_DAY } from './clock';
import { evalCondition, type MagieEnLecture } from './conditionsDuFlux';
import type { DiceSpec } from './dice';
import { parOrdreDeForge } from './fabriqueDId';
import { type Condition } from './flowCore';
import { castBlockedBy, priestCult } from './canauxDeMagie';
import { qualitesDeLObjet, sourceDeSaQualite } from './qualities/dispatch';
import { memeSource, sommeilDesObjetsMagiques } from './suspension';
import { itemLabel } from './items/don';
import { recomputeLoadout } from './items/armesDuPorteur';
import { loseWounds } from './conditions';
import { capricesDe, type RuneReveillee } from './defautDeRune';
import type { Applique } from './faits';

/** Où et quand se juge la magie des objets d'un porteur. */
export interface CirconstancesDeLaMagie { gameTime: number; pleinAir: boolean }

type Qualite = { instance: QualityInstance; data: EntreeDuDataset<'qualities'> };

/** Le matin dont relève la minute `minute` : le jour de la dernière aube. ADE II 21 l.172 */
export const matinDe = (minute: number, cat: Catalogue): number => dayIndex(minute - dawnMinute(cat));

/** `c` peut-il prononcer un mot : aucun contrecoup ne lui interdit la Compétence Langue, aucune séquelle ne lui ôte la
 *  parole. LDB 46 ; LDB 18 l.223-283 ; ADE II 21 l.161 */
const peutParler = (c: Combatant, cat: Catalogue): boolean =>
  castBlockedBy(c, 'langue', cat) === null && !c.traumas?.some((t) => entreeDe('traumas', t.traumaId, cat)?.effetCrb?.atteinte === 'parole');

/** Les Qualités de `it` dont dépend l'éveil de sa magie. */
const qualitesQuiEndorment = (it: ItemInstance, cat: Catalogue): Qualite[] =>
  (it.qualities ?? []).flatMap((instance) => {
    const data = entreeDe('qualities', instance.id, cat);
    return data && (data.magieSi || data.entretien || instance.jusquA !== undefined) ? [{ instance, data }] : [];
  });

/** Donne son terme à chaque Qualité de `it` qui en a un (`dureeEnAnnees`) et ne l'a pas encore, `lancer` tirant ses années depuis la minute
 *  `maintenant`. VDM 77 l.24 */
export function daterLesQualites(it: ItemInstance, maintenant: number, lancer: (de: DiceSpec) => number, cat: Catalogue): void {
  const duree = (q: QualityInstance) => (q.jusquA === undefined ? entreeDe('qualities', q.id, cat)?.dureeEnAnnees : undefined);
  if (!it.qualities.some(duree)) return;
  it.qualities = it.qualities.map((q) => { const de = duree(q); return de ? Object.assign({ ...q }, { jusquA: maintenant + lancer(de) * daysPerYear(cat) * MINUTES_PER_DAY }) : q; });
}

/** La Qualité posée `q` est-elle échue à la minute `a` ? ADE II 21 l.163, l.291 */
const echue = ({ jusquA }: QualityInstance, a: number): boolean => jusquA !== undefined && jusquA <= a;

/** La Condition `condition` de la magie de `it`, que tient `c`, est-elle remplie sous `ou` ; `arg`, `tue` : ceux de la
 *  Qualité qui la porte. ADE II 21 l.159-167 ; SHP 06 l.23 */
export function sousSaMagie(condition: Condition, c: Combatant, it: Pick<ItemInstance, 'tenuDepuis'>, ou: CirconstancesDeLaMagie, cat: Catalogue, { arg, tue }: Pick<QualityInstance, 'arg' | 'tue'> = {}): boolean {
  const aujourdhui = dayIndex(ou.gameTime);
  const magie: MagieEnLecture = {
    arg,
    pleinAir: ou.pleinAir,
    motPrononce: !tue && peutParler(c, cat),
    joursDeRespect: (dieu) => aujourdhui - (priestCult(c, cat) === dieu ? c.dernierPeche ?? -Infinity : it.tenuDepuis?.jour ?? aujourdhui),
  };
  const vue = buildActorView(c, cat);
  return evalCondition(condition, { flags: {}, gameTime: ou.gameTime, party: [c], caster: vue, target: vue, magie }, cat);
}

/** L'état de `it`, que tient `c`, sous `ou` : ses Qualités, depuis quand il le tient, et ce qui l'endort : `tue`, qui tait tous ceux du porteur, ou sa Particularité. */
function etatDeLaMagie(c: Combatant, it: ItemInstance, tue: ItemInstance['magieEndormie'], ou: CirconstancesDeLaMagie, cat: Catalogue): Pick<ItemInstance, 'qualities' | 'tenuDepuis' | 'magieEndormie'> {
  const durables = it.qualities.filter((q) => !echue(q, ou.gameTime) || entreeDe('qualities', q.id, cat)?.subType === 'particularite');
  const qualities = durables.length === it.qualities.length ? it.qualities : durables;
  const enJeu = qualitesQuiEndorment({ ...it, qualities }, cat);
  const aujourdhui = dayIndex(ou.gameTime);
  const tenuDepuis = !enJeu.some((q) => q.data.magieSi) ? undefined
    : it.tenuDepuis?.porteur === c.id ? it.tenuDepuis : { porteur: c.id, jour: aujourdhui };
  const cause = enJeu.find(({ instance, data }) => (data.subType === 'particularite' && echue(instance, ou.gameTime))
    || (data.entretien !== undefined && it.nourriLe !== matinDe(ou.gameTime, cat))
    || (data.magieSi !== undefined && !sousSaMagie(data.magieSi, c, { tenuDepuis }, ou, cat, instance)));
  return { qualities, tenuDepuis, magieEndormie: tue && (it.artefact || qualitesDeLObjet({ ...it, qualities }, cat).some((q) => q.caps?.objetMagique)) ? tue : cause && { category: 'qualities', id: cause.instance.id } };
}

/** Accorde la magie de chaque objet de `c` aux circonstances `ou`, et rejoue `recomputeLoadout` si un objet s'éveille,
 *  s'endort ou perd une Qualité échue ; rend si `c` a changé. SEUL écrivain de `magieEndormie`. ADE II 21 l.159-172, l.291 */
export function synchroniserLaMagieDesObjets(c: Combatant, ou: CirconstancesDeLaMagie, cat: Catalogue): boolean {
  let change = false;
  let rejouer = false;
  const tue = sommeilDesObjetsMagiques(c);
  for (const it of c.items ?? []) {
    if (!tue && it.magieEndormie === undefined && !it.tenuDepuis && !qualitesQuiEndorment(it, cat).length) continue;
    const etat = etatDeLaMagie(c, it, tue, ou, cat);
    const bascule = (etat.magieEndormie !== it.magieEndormie && !memeSource(etat.magieEndormie, it.magieEndormie)) || etat.qualities !== it.qualities;
    if (!bascule && etat.tenuDepuis === it.tenuDepuis) continue;
    for (const cle of ['qualities', 'tenuDepuis', 'magieEndormie'] as const) {
      if (etat[cle] === undefined) delete (it as Partial<ItemInstance>)[cle];
      else Object.assign(it, { [cle]: etat[cle] });
    }
    change = true;
    rejouer ||= bascule;
  }
  if (rejouer) recomputeLoadout(c, cat);
  return change;
}

/** Un objet présent devant les Règles de l'Orgueil et de la Jalousie : où il est, le nom de qui le porte, lu quand une rune s'endort, et la Chance de qui
 *  s'en sert. Deux exemplaires d'un même `uid` (un combattant et sa copie) sont le même objet, là où est le premier, à la
 *  première Chance dite. */
export interface ObjetPresent<L> { objet: ItemInstance; ou: L; porteur?: () => string; chance?: number }

/** Le rang d'une rune ou d'un objet : sa minute de gravure, avant tout autre sans elle, puis l'ordre de forge (`parOrdreDeForge`). */
type Rang = { le: number; uid: string };
const parAnciennete = (a: Rang, b: Rang): number => (a.le === b.le ? parOrdreDeForge(a.uid, b.uid) : a.le - b.le);

/** Les Qualités du catalogue qui sont des runes, par id. */
const runesDuCatalogue = memoParIdentite((cat: Catalogue): ReadonlyMap<string, NonNullable<Qualite['data']['rune']>> =>
  new Map(collectionDuCatalogue('qualities', cat).flatMap(({ id, rune }) => (rune ? [[id, rune]] : []))));

/** Le jugement « l'objet porte-t-il une rune ? » sous `cat`. */
export function porteUneRuneSous(cat: Catalogue): (it: Pick<ItemInstance, 'qualities'>) => boolean {
  const desRunes = runesDuCatalogue(cat);
  return ({ qualities }) => {
    for (const q of qualities) if (desRunes.has(q.id)) return true;
    return false;
  };
}

/** Juge les runes des objets `presents`, à `ecartMeters` l'un de l'autre, et écrit en place celles qui dorment. Orgueil : de deux
 *  objets voisins à la même combinaison de runes, seul le plus ancien agit, hors l'objet aux seules runes exemptes ; Jalousie,
 *  ensuite : d'une même rune maîtresse sur deux objets voisins, seule la plus ancienne agit. Un objet qu'une règle éteint n'en
 *  éteint aucun par elle, ni celui dont aucune rune n'agit, ni une rune qui n'agit pas, par son défaut capricieux (`capricesDe`,
 *  `reveillees`) ; ce défaut ne se dit que d'une rune qu'aucune des deux règles n'endort. SEUL écrivain de `QualityInstance.rune.dort`. Rend les exemplaires changés et ce que le journal en dit.
 *  DPG 33 l.35-43, l.60 ; DPG 34 l.155 */
export function jugerLesRunesVoisines<L>(presents: readonly ObjetPresent<L>[], reveillees: readonly RuneReveillee[], ecartMeters: (a: L, b: L) => number, cat: Catalogue): { touches: Set<ItemInstance>; dits: EntreeDuJournal[] } {
  const objets = new Map<string, ObjetPresent<L> & Rang & { exemplaires: ItemInstance[]; runes: { q: QualityInstance; i: number; data: NonNullable<Qualite['data']['rune']> }[] }>();
  const desRunes = runesDuCatalogue(cat);
  const estRunique = porteUneRuneSous(cat);
  for (const p of presents) {
    if (!estRunique(p.objet)) continue;
    const vu = objets.get(p.objet.uid);
    if (vu) { vu.exemplaires.push(p.objet); vu.chance ??= p.chance; continue; }
    if (p.objet.destroyed) continue;
    const runes = p.objet.qualities.flatMap((q, i) => { const data = desRunes.get(q.id); return data ? [{ q, i, data }] : []; });
    objets.set(p.objet.uid, { ...p, uid: p.objet.uid, exemplaires: [p.objet], runes, le: Math.max(...runes.map(({ q }) => q.rune?.le ?? -Infinity)) });
  }
  const touches = new Set<ItemInstance>();
  const dits: EntreeDuJournal[] = [];
  if (objets.size < 2 && ![...objets.values()].some((o) => o.runes.some(({ q }) => q.rune?.dort || q.rune?.defaut === 'capricieuse'))) return { touches, dits };
  const { voisinageM } = garanti(entreeDe('regles', 'runes-naines-regles', cat)?.runesNaines, 'runes-naines-regles', 'voisinage de deux objets runiques');
  const parUid = [...objets.values()];
  const caprices = new Map(parUid.map((o) => [o, capricesDe(o.objet, o.chance ?? 0, reveillees, cat)]));
  /** Chaque candidat qu'un plus ancien de même `cle`, qui agit et voisin, endort. */
  const endormis = <C extends Rang & { cle: string; agit: boolean; objet: (typeof parUid)[number] }>(motif: SommeilDeRune['motif'], candidats: C[]): Map<C, SommeilDeRune> => {
    const dorment = new Map<C, SommeilDeRune>();
    const veillent = new Map<string, C[]>();
    for (const c of candidats.sort(parAnciennete)) {
      const aines = veillent.get(c.cle) ?? [];
      const aine = aines.find((a) => ecartMeters(a.objet.ou, c.objet.ou) <= voisinageM);
      if (aine) dorment.set(c, { motif, objet: itemLabel(aine.objet.objet, cat), ...(aine.objet.porteur === undefined ? {} : { porteur: aine.objet.porteur() }) });
      else if (c.agit) veillent.set(c.cle, [...aines, c]);
    }
    return dorment;
  };
  const inertes = new Map([...endormis('orgueil', parUid.filter((o) => !o.runes.every(({ data }) => data.exempteDOrgueil))
    .map((o) => ({ le: o.le, uid: o.uid, objet: o, agit: o.runes.some(({ i }) => !caprices.get(o)![i]), cle: o.runes.map(({ q }) => refKey(q.id, q.arg)).sort().join('|') })))].map(([c, s]) => [c.objet, s]));
  const jalouses = new Map([...endormis('jalousie', parUid.filter((o) => !inertes.has(o)).flatMap((o) => o.runes.filter(({ data }) => data.majeure)
    .map(({ q, i }) => ({ le: q.rune?.le ?? -Infinity, uid: o.uid, objet: o, agit: !caprices.get(o)![i], cle: q.id }))))].map(([c, s]) => [`${c.uid}|${c.cle}`, s]));
  for (const o of parUid) {
    const voulus = (it: ItemInstance): (SommeilDeRune | undefined)[] => {
      const siens = it === o.objet ? caprices.get(o)! : capricesDe(it, o.chance ?? 0, reveillees, cat);
      return it.qualities.map(({ id }, i) => (desRunes.has(id) ? inertes.get(o) ?? jalouses.get(`${o.uid}|${id}`) ?? siens[i] : undefined));
    };
    const avant = o.runes.find(({ q }) => q.rune?.dort)?.q.rune?.dort;
    const apres = voulus(o.objet).find((s) => s);
    for (const it of o.exemplaires) {
      const siens = voulus(it);
      if (it.qualities.every((q, i) => memeSommeil(q.rune?.dort, siens[i]))) continue;
      it.qualities = it.qualities.map((q, i) => endormie(q, siens[i]));
      touches.add(it);
    }
    if (avant?.motif !== apres?.motif && (apres || avant?.motif !== 'capricieuse') && o.runes.some(({ q }) => !q.tue)) dits.push({ sorte: 'sommeilDeRune', objet: dataLabel(itemLabel(o.objet, cat)), sommeil: apres ?? null });
  }
  return { touches, dits };
}

const memeSommeil = (a: SommeilDeRune | undefined, b: SommeilDeRune | undefined): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/** L'instance `q` au sommeil `sommeil`, éveillée sans lui. */
function endormie(q: QualityInstance, sommeil: SommeilDeRune | undefined): QualityInstance {
  if (q.majoration !== undefined || memeSommeil(q.rune?.dort, sommeil)) return q;
  const { rune: { dort: _quitte, ...gravure } = {}, ...reste } = q;
  const suivie = { ...gravure, ...(sommeil ? { dort: sommeil } : {}) };
  return Object.keys(suivie).length ? { ...reste, rune: suivie } : reste;
}

/** La Qualité de `it` à nourrir chaque matin et ce qu'elle prend, ou `undefined`. ADE II 21 l.172 */
export const entretienDeLObjet = (it: Pick<ItemInstance, 'qualities'>, cat: Catalogue): { qualite: string; du: NonNullable<Qualite['data']['entretien']> } | undefined =>
  it.qualities.flatMap(({ id }) => { const du = entreeDe('qualities', id, cat)?.entretien; return du ? [{ qualite: id, du }] : []; })[0];

type Liberation = NonNullable<Qualite['data']['liberation']>;
type LiberationDeLEsprit = Extract<Liberation, { auLieur: unknown }>;
type Occupant = { qualite: string; table: Exclude<Liberation, LiberationDeLEsprit> } | { qualite: string; esprit: string; issues: LiberationDeLEsprit };

/** La Qualité de `it` qui retient un occupant et la table que tire sa libération, ou l'esprit lié à l'objet et ce qu'il fait, l'objet
 *  brisé ; ou `undefined`. ADE II 21 l.177 ; VDM 77 l.29 */
export const occupantDeLObjet = (it: Pick<ItemInstance, 'qualities' | 'etat'>, cat: Catalogue): Occupant | undefined =>
  it.qualities.flatMap(({ id }): Occupant[] => {
    const liberation = entreeDe('qualities', id, cat)?.liberation;
    if (!liberation) return [];
    if (!('auLieur' in liberation)) return [{ qualite: id, table: liberation }];
    return it.etat?.esprit ? [{ qualite: id, esprit: it.etat.esprit, issues: liberation }] : [];
  })[0];

/** Chaque matin passé de la minute `depuis` à la minute `a`, `c` nourrit ses objets à nourrir (`aNourrir`) : la veille
 *  servie, l'entretien ; sinon la reprise ; rien s'il ne lui restait aucune Blessure. Rend si un objet l'a été. ADE II 21 l.172 */
export function nourrirLesObjets(c: Combatant, depuis: number, a: number, sortie: Applique, cat: Catalogue): boolean {
  let nourri = false;
  const affames = c.dead ? [] : (c.items ?? []).flatMap((it) => { const entretien = it.aNourrir && entretienDeLObjet(it, cat); return entretien ? [{ it, ...entretien }] : []; });
  if (!affames.length) return false;
  for (let matin = matinDe(depuis, cat) + 1; matin <= matinDe(a, cat); matin++) for (const { it, qualite, du } of affames) {
    const cout = it.nourriLe === matin - 1 ? du.blessures : du.reprise;
    if (c.wounds.current <= cout) continue;
    loseWounds(c, cout, null, sortie, 'sans', cat, undefined, { entite: sourceDeSaQualite(it, qualite, cat) }); // ADE II 21 l.172
    it.nourriLe = matin;
    nourri = true;
  }
  return nourri;
}
