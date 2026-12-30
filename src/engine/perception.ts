/** Ce qu'un corps aperçoit d'un autre, au-delà de la Ligne de Vue : invisibilité, travestissement, et ce qui les perce. */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { groupesDe, groupMatch } from './groups';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { campOf } from './relations';
import { effetsAgissants } from './suspension';
import { hasTrait } from './traits/dispatch';
import { opsDuPorteur } from './trauma';
import { effectiveTalents } from './talentsPossedes';
import type { ActiveEffect, Combatant } from './types';

type Inapercu = Extract<OpPassive, { op: 'inapercu' }>;
/** L'op qui cache un corps. */
type Cache = Inapercu & { forme: keyof typeof PERCE };
type TestDeReperage = NonNullable<Inapercu['reperage']>;

/** Ce que `percer` nomme pour chaque forme d'`inapercu` qui cache un corps, `null` pour celle que rien ne perce. */
const PERCE = { invisible: 'invisible', leurre: 'illusion', tapi: null } as const;

/** L'op `o` cache-t-elle le corps de son porteur, et non un de ses objets ou sa seule apparence ? */
const cacheLeCorps = (o: Inapercu): o is Cache => o.objet === undefined && o.forme in PERCE;

/** Les ops `nom` de `c`, celles qu'une aura ou une zone lui projettent comprises. */
const ops = <N extends OpPassive['op']>(c: Combatant, nom: N, cat: Catalogue): Extract<OpPassive, { op: N }>[] => [
  ...opsDuPorteur(c, nom, cat),
  ...(c.passifsProjetes ?? []).flatMap(({ op }) => (op.op === nom ? [op as Extract<OpPassive, { op: N }>] : [])),
];

/** `c` est-il d'un de ces `groupes` ou porte-t-il un de ces `traits`, absents : quel qu'il soit ? */
const desGroupes = (groupes: readonly string[] | undefined, c: Combatant, cat: Catalogue, traits?: readonly string[]): boolean =>
  (!groupes && !traits) || !!groupes?.some((g) => groupMatch(g, groupesDe(c, cat), cat)) || !!traits?.some((id) => hasTrait(c.traits, id, cat));

/** L'op `percer` `p` perce-t-elle la forme de `o` ? */
const perceLaForme = (p: Extract<OpPassive, { op: 'percer' }>, o: Cache): boolean => { const quoi = PERCE[o.forme]; return quoi !== null && p.quoi.includes(quoi); };

/** L'op `inapercu` trompe-t-elle `observateur` (ses `groupes`, et ceux qu'elle excepte) ? */
const trompe = (o: Cache, observateur: Combatant, cat: Catalogue): boolean =>
  desGroupes(o.groupes, observateur, cat) && !((o.saufGroupes || o.saufTraits) && desGroupes(o.saufGroupes, observateur, cat, o.saufTraits));

/** L'op `percer` vaut-elle pour `cible` (ses `groupes`) ? */
const vautPour = (o: Extract<OpPassive, { op: 'percer' }>, cible: Combatant, cat: Catalogue): boolean =>
  desGroupes(o.groupes, cible, cat, o.traits);

/** Ce qu'un effet de `cible` cache d'elle : ses ops `inapercu`, sous un `tantQue` comprises, hors celles qui cachent un de ses objets. */
const cachesDeLEffet = (e: ActiveEffect) =>
  (e.passive ?? []).flatMap((o) => (o.op === 'tantQue' ? o.passive : [o])).flatMap((o) => (o.op === 'inapercu' && cacheLeCorps(o) ? [o] : []));

/** Ce qui farde l'apparence d'un corps visible, et que son op laisse déceler. EDOC 13 l.288 */
const fardsDeLEffet = (e: ActiveEffect): Inapercu[] => (e.passive ?? []).flatMap((o) => (o.op === 'inapercu' && o.forme === 'sansTache' && o.reperage ? [o] : []));

/** La marque que garde l'observateur d'avoir repéré `cible` sous un `cache` qu'aucun effet ne porte : un Trait, une aura, une zone. */
const marqueDeReperage = (cible: Combatant, cache: Cache): string => `inapercu-repere:${cible.id}:${cache.forme}`;

/** L'effet qui garde chez l'observateur la marque `effectId` jusqu'à la fin de la rencontre. */
const marqueDObservateur = (effectId: string, cat: Catalogue): ActiveEffect => {
  const source = { kind: 'regle', id: 'adversaire-invisible' } as const;
  return { effectId, label: garanti(entreeDe('regles', source.id, cat), source.id, 'règle').label, source, bonus: 0, duration: { scale: 'permanent' }, finDeRencontre: true };
};

/** Les caches de `cible` qu'aucun de ses effets ne porte : ceux d'un Trait, d'une aura ou d'une zone. */
function cachesSansEffet(cible: Combatant, cat: Catalogue): Cache[] {
  const desEffets = new Set(effetsAgissants(cible).flatMap(cachesDeLEffet).map((o) => JSON.stringify(o)));
  return ops(cible, 'inapercu', cat).filter(cacheLeCorps).filter((o) => !desEffets.has(JSON.stringify(o)));
}

/** Rien d'autre que la cachette où il se tient ne cache-t-il `c` ? CRB 027 l.31 */
export const nEstQueTapi = (c: Combatant, cat: Catalogue): boolean => ops(c, 'inapercu', cat).filter(cacheLeCorps).every((o) => o.forme === 'tapi');

/** Les vapeurs qu'un regard perce : le brouillard, la brume et la fumée, ou les vapeurs magiques avec elles. */
export type VapeursPercees = 'naturelles' | 'toutes';

/** Les vapeurs que perce le regard de `c` (op `percer`, sans Test), `null` pour aucune. VDM 04 l.434 ; MDG 06 l.261 ; DPG 34 l.183 */
export function vapeursPercees(c: Combatant, cat: Catalogue): VapeursPercees | null {
  const quoi = ops(c, 'percer', cat).flatMap((o) => (o.test ? [] : o.quoi));
  return quoi.includes('vapeurMagique') ? 'toutes' : quoi.includes('fumee') ? 'naturelles' : null;
}

/** Le Test au prix duquel `c` perce l'obscurité magique (op `percer`), absent sans lui. VDM 04 l.434 */
export const testDesTenebres = (c: Combatant, cat: Catalogue): TestDeReperage | undefined =>
  ops(c, 'percer', cat).find((o) => o.test && o.quoi.includes('tenebres'))?.test;

/** La marque que garde `c` d'avoir percé les ténèbres posées par le lancer de `casterId`. */
const marqueDesTenebres = (casterId: string): string => `tenebres-percees:${casterId}`;

/** `c`, qui ne perce l'obscurité magique qu'au prix d'un Test, l'a-t-il encore à réussir contre celle de `casterId` ? VDM 04 l.434 */
export const tenebresAPercer = (c: Combatant, casterId: string | undefined, cat: Catalogue): boolean =>
  !!testDesTenebres(c, cat) && !(c.activeEffects ?? []).some((e) => e.effectId === marqueDesTenebres(casterId ?? ''));

/** `c` a percé les ténèbres de `casterId`, jusqu'à la fin de la rencontre. VDM 04 l.434 */
export function percerLesTenebres(c: Combatant, casterId: string, cat: Catalogue): void {
  (c.activeEffects ??= []).push(marqueDObservateur(marqueDesTenebres(casterId), cat));
}

/** Ce qui cache `cible`, ou farde l'apparence de l'adversaire qu'il voit (`fardsDeLEffet`), et que `observateur` peut encore percer par un Test : un de ses effets (`ActiveEffect.repereePar`), ou ce
 *  qu'elle tient d'un Trait, d'une aura ou d'une zone ; et les Tests que lui ouvrent leur op `inapercu` ou son op `percer`.
 *  CRB 071 l.565-571 ; EDOC 13 l.288 ; LDB 48 l.625-637 ; VDM 04 l.434 ; ADE3 71 l.81 */
export function reperagesOuverts(observateur: Combatant, cible: Combatant, cat: Catalogue): { effet?: ActiveEffect; tests: TestDeReperage[] }[] {
  const visible = apercoit(observateur, cible, cat, 'adversaire');
  if (visible && campOf(observateur) === campOf(cible)) return [];
  const percants = ops(observateur, 'percer', cat).filter((o) => vautPour(o, cible, cat));
  const testsDe = (caches: readonly Inapercu[]): TestDeReperage[] =>
    caches.flatMap((o) => [...(o.reperage ? [o.reperage] : []), ...percants.flatMap((p) => (p.test && cacheLeCorps(o) && perceLaForme(p, o) ? [p.test] : []))])
      .filter((r) => !r.talent || effectiveTalents(observateur, cat).some((x) => x.talentId === r.talent!.id));
  const sansEffet = visible ? [] : cachesSansEffet(cible, cat), duCorps = visible ? fardsDeLEffet : cachesDeLEffet;
  return [
    ...effetsAgissants(cible).filter((e) => !e.repereePar?.includes(observateur.id) && duCorps(e).length)
      .map((effet) => ({ effet, tests: testsDe(duCorps(effet)) })),
    ...(sansEffet.length ? [{ tests: testsDe(sansEffet) }] : []),
  ];
}

/** `observateur` peut-il repérer `cible` qui se tient en embuscade : il l'aperçoit, ou possède le Talent que chaque op qui la lui cache exige
 *  (`embusqueSaufTalent`) ? ADE3 71 l.83 */
export const decelableEnEmbuscade = (observateur: Combatant, cible: Combatant, cat: Catalogue): boolean => apercoit(observateur, cible, cat, 'adversaire')
  || ops(cible, 'inapercu', cat).filter(cacheLeCorps).every((o) => !o.embusqueSaufTalent || !trompe(o, observateur, cat) || effectiveTalents(observateur, cat).some((x) => x.talentId === o.embusqueSaufTalent!.id));

/** `observateur` a repéré `cible` : chaque effet qui la cache le retient (`repereePar`), et lui-même, jusqu'à la fin de la rencontre,
 *  ce qu'elle tient d'ailleurs (`marqueDeReperage`). VDM 12 l.554 */
export function reperer(observateur: Combatant, cible: Combatant, cat: Catalogue): void {
  for (const { effet } of reperagesOuverts(observateur, cible, cat)) {
    if (effet) effet.repereePar = [...(effet.repereePar ?? []), observateur.id];
    else {
      const marques = new Set(cachesSansEffet(cible, cat).map((o) => marqueDeReperage(cible, o)));
      observateur.activeEffects = [...(observateur.activeEffects ?? []).filter((e) => !marques.has(e.effectId ?? '')), ...[...marques].map((effectId) => marqueDObservateur(effectId, cat))];
    }
  }
}

/** Les effets de `cible` dont `observateur`, qui n'en gardait pas la marque (`repereePar`), perce l'illusion sans Test (op `percer`). DPG 34 l.189 */
export const illusionsPercees = (observateur: Combatant, cible: Combatant, cat: Catalogue): ActiveEffect[] =>
  (campOf(observateur) === campOf(cible) || !ops(observateur, 'percer', cat).some((o) => !o.test && o.quoi.includes('illusion') && vautPour(o, cible, cat)) ? []
    : effetsAgissants(cible).filter((e) => !e.repereePar?.includes(observateur.id) && cachesDeLEffet(e).some((o) => o.forme === 'leurre' && trompe(o, observateur, cat))));

/** `victime`, que `auteur` attaque, ne le prend plus pour autre chose que son adversaire. ISS 08 l.57 ; ISS 13 l.19 */
export function demasquer(victime: Combatant, auteur: Combatant): void {
  for (const e of effetsAgissants(auteur)) if (!e.repereePar?.includes(victime.id) && cachesDeLEffet(e).some((o) => o.forme === 'leurre')) e.repereePar = [...(e.repereePar ?? []), victime.id];
}

/** `observateur` aperçoit-il `cible`, la Ligne de Vue mise à part ? `comme` : son `corps`, qu'un leurre laisse voir ; un
 *  `adversaire` à viser ; ou `net`, sans le malus d'un invisible repéré. Le même camp s'aperçoit toujours. LDB 48 l.625-637 ;
 *  VDM 04 l.434 ; VDM 08 l.259-272 ; VDM 12 l.554 */
export function apercoit(
  observateur: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus(), comme: 'corps' | 'adversaire' | 'net' = 'corps',
): boolean {
  if (observateur.id === cible.id || campOf(observateur) === campOf(cible)) return true;
  const caches = ops(cible, 'inapercu', cat).filter(cacheLeCorps).filter((o) => (comme !== 'corps' || o.forme !== 'leurre') && trompe(o, observateur, cat));
  if (!caches.length || ops(cible, 'revele', cat).length) return true;
  const percants = ops(observateur, 'percer', cat).filter((o) => !o.test && vautPour(o, cible, cat));
  const reperes = new Set(effetsAgissants(cible).flatMap((e) => (e.repereePar?.includes(observateur.id)
    ? cachesDeLEffet(e).map((o) => JSON.stringify(o)) : [])));
  for (const o of cachesSansEffet(cible, cat)) if (observateur.activeEffects?.some((e) => e.effectId === marqueDeReperage(cible, o))) reperes.add(JSON.stringify(o));
  return caches.every((o) => percants.some((p) => perceLaForme(p, o))
    || (reperes.has(JSON.stringify(o)) && (comme !== 'net' || o.forme !== 'invisible')));
}
