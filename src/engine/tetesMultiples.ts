/**
 * Les têtes d'un porteur (capacité `tetesMultiples`), comptées par l'Indice de son Trait. TOS 15 l.251 ; CRB 115 l.154
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { TraitCapabilities } from '../data/schemas/defs/creatures/traits';
import type { Id } from '../data/schemas/grammaire/ref';
import type { CriticalResolved } from './critical';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { isEffectOp } from './flowCore';
import { reecrireFlow } from './marcheDuFlux';
import { traitsAgissants, type PorteurDeTraits } from './suspension';

type RegleDesTetes = NonNullable<TraitCapabilities['tetesMultiples']>;

/** Les têtes en état d'agir de `c` et la règle de son Trait ; `undefined` sans plusieurs têtes. */
export function tetesDe(c: PorteurDeTraits, cat: Catalogue): { trait: Id<'trait'>; tetes: number; regle: RegleDesTetes } | undefined {
  for (const t of traitsAgissants(c)) {
    const def = entreeDe('traits', t.id, cat);
    const regle = def?.capabilities?.tetesMultiples;
    if (regle && t.value !== undefined && t.value > 1) return { trait: def.id, tetes: t.value, regle };
  }
  return undefined;
}

/** Le Critique `crit` tel que le subit `c` : à la tête, quand il en a plusieurs, ce qui le tuerait ou lui poserait un des États
 *  de la règle met une tête hors d'état à la place (son Indice baisse de 1). TOS 15 l.251 ; CRB 115 l.154 */
export function critiqueDUneTete(c: PorteurDeTraits, crit: CriticalResolved, cat: Catalogue): CriticalResolved {
  const porteur = crit.critique.localisation === 'tete' ? tetesDe(c, cat) : undefined;
  if (!porteur) return crit;
  const perdue: GameOp = { op: 'indiceMod', trait: { id: porteur.trait }, amount: -1 };
  const abat = (o: GameOp) => o.op === 'kill' || (o.op === 'condition' && porteur.regle.etats.some((e) => e === o.id.id));
  const uneTete = (ops: readonly GameOp[], due = ops.some(abat)): GameOp[] => [...ops.filter((o) => !abat(o)), ...(due ? [perdue] : [])];
  return {
    ...crit,
    critique: { ...crit.critique, mortelle: false },
    ops: uneTete(crit.ops, crit.critique.mortelle || crit.ops.some(abat)),
    ...(crit.testFlow ? { testFlow: reecrireFlow(crit.testFlow, (n) => (n.kind === 'effet' && isEffectOp(n.effet) ? { ...n, effet: { ...n.effet, ops: uneTete(n.effet.ops) } } : n)) } : {}),
  };
}
