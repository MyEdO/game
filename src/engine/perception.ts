/** Ce qu'un corps aperçoit d'un autre, au-delà de la Ligne de Vue : invisibilité, travestissement, et ce qui les perce. */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupesDe, groupMatch } from './groups';
import type { OpPassive } from './ops';
import { campOf } from './relations';
import { effetsAgissants } from './suspension';
import { opsDuPorteur } from './trauma';
import { effectiveTalents } from './talentsPossedes';
import type { ActiveEffect, Combatant } from './types';

type TestDeReperage = NonNullable<Extract<OpPassive, { op: 'inapercu' }>['reperage']>;

/** Ce que `percer` nomme pour chaque forme d'`inapercu`. */
const PERCE = { invisible: 'invisible', leurre: 'illusion' } as const;

/** Les ops `nom` de `c`, celles qu'une aura ou une zone lui projettent comprises. */
const ops = <N extends OpPassive['op']>(c: Combatant, nom: N, cat: Catalogue): Extract<OpPassive, { op: N }>[] => [
  ...opsDuPorteur(c, nom, cat),
  ...(c.passifsProjetes ?? []).flatMap(({ op }) => (op.op === nom ? [op as Extract<OpPassive, { op: N }>] : [])),
];

/** L'op `percer` vaut-elle pour `cible` (ses `groupes`) ? */
const vautPour = (o: Extract<OpPassive, { op: 'percer' }>, cible: Combatant, cat: Catalogue): boolean =>
  !o.groupes || o.groupes.some((g) => groupMatch(g, groupesDe(cible, cat), cat));

/** Ce qu'un effet de `cible` cache d'elle : ses ops `inapercu`, sous un `tantQue` comprises. */
const cachesDeLEffet = (e: ActiveEffect) =>
  (e.passive ?? []).flatMap((o) => (o.op === 'tantQue' ? o.passive : [o])).flatMap((o) => (o.op === 'inapercu' ? [o] : []));

/** Les effets de `cible` que `observateur` peut encore percer par un Test (`ActiveEffect.repereePar`), et les Tests que lui
 *  ouvrent leur op `inapercu` ou son op `percer`. CRB 071 l.565-571 ; LDB 48 l.625-637 ; VDM 04 l.434 */
export function reperagesOuverts(observateur: Combatant, cible: Combatant, cat: Catalogue): { effet: ActiveEffect; tests: TestDeReperage[] }[] {
  if (apercoit(observateur, cible, cat, 'adversaire')) return [];
  const percants = ops(observateur, 'percer', cat).filter((o) => vautPour(o, cible, cat));
  return effetsAgissants(cible).filter((e) => !e.repereePar?.includes(observateur.id)).flatMap((effet) => {
    const caches = cachesDeLEffet(effet);
    if (!caches.length) return [];
    const tests = caches.flatMap((o) => [...(o.reperage ? [o.reperage] : []), ...percants.flatMap((p) => (p.test && p.quoi.includes(PERCE[o.forme]) ? [p.test] : []))]);
    return [{ effet, tests: tests.filter((r) => !r.talent || effectiveTalents(observateur, cat).some((x) => x.talentId === r.talent!.id)) }];
  });
}

/** `observateur` aperçoit-il `cible`, la Ligne de Vue mise à part ? `comme` : son `corps`, qu'un leurre laisse voir ; un
 *  `adversaire` à viser ; ou `net`, sans le malus d'un invisible repéré. Le même camp s'aperçoit toujours. LDB 48 l.625-637 ;
 *  VDM 04 l.434 ; VDM 08 l.259-272 ; VDM 12 l.556 */
export function apercoit(
  observateur: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus(), comme: 'corps' | 'adversaire' | 'net' = 'corps',
): boolean {
  if (observateur.id === cible.id || campOf(observateur) === campOf(cible)) return true;
  const caches = ops(cible, 'inapercu', cat).filter((o) => comme !== 'corps' || o.forme !== 'leurre');
  if (!caches.length || ops(cible, 'revele', cat).length) return true;
  const percants = ops(observateur, 'percer', cat).filter((o) => !o.test && vautPour(o, cible, cat));
  const reperes = new Set(effetsAgissants(cible).flatMap((e) => (e.repereePar?.includes(observateur.id)
    ? cachesDeLEffet(e).map((o) => JSON.stringify(o)) : [])));
  return caches.every((o) => percants.some((p) => p.quoi.includes(PERCE[o.forme]))
    || (reperes.has(JSON.stringify(o)) && (comme !== 'net' || o.forme !== 'invisible')));
}
