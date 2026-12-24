/**
 * LA MAGIE D'UN OBJET DORT, S'ÉVEILLE ET S'ÉTEINT (MyEdO/game#738) : seul écrivain d'`ItemInstance.magieEndormie`, lu
 * sur les Qualités de l'objet (`magieSi`, `entretien`, `QualityInstance.jusquA`), son porteur et où il se trouve. Les
 * lecteurs qui agissent passent par `resolveQualities`, `sansMagieEndormie` et `passifsDeLaFiche`
 * (`engine/qualities/dispatch.ts`). ADE II 04 l.159-172, l.289-297
 */
import type { Combatant, ItemInstance, QualityInstance } from './types';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { dawnMinute, dayIndex } from './clock';
import { evalCondition, type Condition, type MagieEnLecture } from './flowCore';
import { castBlockedBy, priestCult } from './magic';
import { recomputeLoadout } from './items';
import { loseWounds } from './conditions';
import type { Applique } from './faits';

/** Où et quand se juge la magie des objets d'un porteur. */
export interface CirconstancesDeLaMagie { gameTime: number; pleinAir: boolean }

type Qualite = { instance: QualityInstance; data: EntreeDuDataset<'qualities'> };

/** Le matin dont relève la minute `minute` : le jour de la dernière aube. ADE II 04 l.172 */
export const matinDe = (minute: number, cat: Catalogue): number => dayIndex(minute - dawnMinute(cat));

/** `c` peut-il prononcer un mot : aucun contrecoup ne lui interdit la Compétence Langue, aucune séquelle ne lui ôte la
 *  parole. LDB 46 ; LDB 18 l.225-285 ; ADE II 04 l.161 */
const peutParler = (c: Combatant, cat: Catalogue): boolean =>
  castBlockedBy(c, 'langue', cat) === null && !c.traumas?.some((t) => entreeDe('traumas', t.traumaId, cat)?.effetCrb?.atteinte === 'parole');

/** Les Qualités de `it` dont dépend l'éveil de sa magie. */
const qualitesQuiEndorment = (it: ItemInstance, cat: Catalogue): Qualite[] =>
  (it.qualities ?? []).flatMap((instance) => {
    const data = entreeDe('qualities', instance.id, cat);
    return data && (data.magieSi || data.entretien || instance.jusquA !== undefined) ? [{ instance, data }] : [];
  });

/** La Qualité posée `q` est-elle échue à la minute `a` ? ADE II 04 l.163, l.293 */
const echue = ({ jusquA }: QualityInstance, a: number): boolean => jusquA !== undefined && jusquA <= a;

/** La Condition `condition` de la magie de `it`, que tient `c`, est-elle remplie sous `ou` ; `arg` : l'argument de la
 *  Qualité qui la porte. ADE II 04 l.159-167 ; SHP 06 l.23 */
export function sousSaMagie(condition: Condition, c: Combatant, it: Pick<ItemInstance, 'identified' | 'tenuDepuis'>, ou: CirconstancesDeLaMagie, cat: Catalogue, arg?: string): boolean {
  const aujourdhui = dayIndex(ou.gameTime);
  const magie: MagieEnLecture = {
    arg,
    pleinAir: ou.pleinAir,
    motPrononce: it.identified !== false && peutParler(c, cat),
    joursDeRespect: (dieu) => aujourdhui - (priestCult(c, cat) === dieu ? c.dernierPeche ?? -Infinity : it.tenuDepuis?.jour ?? aujourdhui),
  };
  return evalCondition(condition, { flags: {}, gameTime: ou.gameTime, magie }, cat);
}

/** L'état de `it`, que tient `c`, sous `ou` : ses Qualités, depuis quand il le tient, et la Particularité qui l'endort. */
function etatDeLaMagie(c: Combatant, it: ItemInstance, ou: CirconstancesDeLaMagie, cat: Catalogue): Pick<ItemInstance, 'qualities' | 'tenuDepuis' | 'magieEndormie'> {
  const durables = it.qualities.filter((q) => !echue(q, ou.gameTime) || entreeDe('qualities', q.id, cat)?.subType === 'particularite');
  const qualities = durables.length === it.qualities.length ? it.qualities : durables;
  const enJeu = qualitesQuiEndorment({ ...it, qualities }, cat);
  const aujourdhui = dayIndex(ou.gameTime);
  const tenuDepuis = !enJeu.some((q) => q.data.magieSi) ? undefined
    : it.tenuDepuis?.porteur === c.id ? it.tenuDepuis : { porteur: c.id, jour: aujourdhui };
  const cause = enJeu.find(({ instance, data }) => (data.subType === 'particularite' && echue(instance, ou.gameTime))
    || (data.entretien !== undefined && it.nourriLe !== matinDe(ou.gameTime, cat))
    || (data.magieSi !== undefined && !sousSaMagie(data.magieSi, c, { ...it, tenuDepuis }, ou, cat, instance.arg)));
  return { qualities, tenuDepuis, magieEndormie: cause?.instance.id };
}

/** Accorde la magie de chaque objet de `c` aux circonstances `ou`, et rejoue `recomputeLoadout` si un objet s'éveille,
 *  s'endort ou perd une Qualité échue ; rend si `c` a changé. SEUL écrivain de `magieEndormie`. ADE II 04 l.159-172, l.293 */
export function synchroniserLaMagieDesObjets(c: Combatant, ou: CirconstancesDeLaMagie, cat: Catalogue): boolean {
  let change = false;
  let rejouer = false;
  for (const it of c.items ?? []) {
    if (it.magieEndormie === undefined && !it.tenuDepuis && !qualitesQuiEndorment(it, cat).length) continue;
    const etat = etatDeLaMagie(c, it, ou, cat);
    const bascule = etat.magieEndormie !== it.magieEndormie || etat.qualities !== it.qualities;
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

/** La Qualité de `it` à nourrir chaque matin et ce qu'elle prend, ou `undefined`. ADE II 04 l.172 */
export const entretienDeLObjet = (it: Pick<ItemInstance, 'qualities'>, cat: Catalogue): { qualite: string; du: NonNullable<Qualite['data']['entretien']> } | undefined =>
  it.qualities.flatMap(({ id }) => { const du = entreeDe('qualities', id, cat)?.entretien; return du ? [{ qualite: id, du }] : []; })[0];

/** La Qualité de `it` qui retient un occupant et la table que tire sa libération, ou `undefined`. ADE II 04 l.179 */
export const occupantDeLObjet = (it: Pick<ItemInstance, 'qualities'>, cat: Catalogue): { qualite: string; table: NonNullable<Qualite['data']['liberation']> } | undefined =>
  it.qualities.flatMap(({ id }) => { const table = entreeDe('qualities', id, cat)?.liberation; return table ? [{ qualite: id, table }] : []; })[0];

/** Chaque matin passé de la minute `depuis` à la minute `a`, `c` nourrit ses objets à nourrir (`aNourrir`) : la veille
 *  servie, l'entretien ; sinon la reprise ; rien s'il ne lui restait aucune Blessure. Rend si un objet l'a été. ADE II 04 l.172 */
export function nourrirLesObjets(c: Combatant, depuis: number, a: number, sortie: Applique, cat: Catalogue): boolean {
  let nourri = false;
  const affames = c.dead ? [] : (c.items ?? []).flatMap((it) => { const entretien = it.aNourrir && entretienDeLObjet(it, cat); return entretien ? [{ it, ...entretien }] : []; });
  if (!affames.length) return false;
  for (let matin = matinDe(depuis, cat) + 1; matin <= matinDe(a, cat); matin++) for (const { it, qualite, du } of affames) {
    const cout = it.nourriLe === matin - 1 ? du.blessures : du.reprise;
    if (c.wounds.current <= cout) continue;
    loseWounds(c, cout, null, sortie, 'sans', cat, undefined, { entite: { kind: 'qualite', id: qualite } }); // ADE II 04 l.172
    it.nourriLe = matin;
    nourri = true;
  }
  return nourri;
}
