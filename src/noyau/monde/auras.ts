/**
 * AURAS de combat : les `passive` d'une aura (`TraitData.aura`, `ActiveEffect.aura`) projetés sur chaque autre
 * combattant à portée, géométrie de combat (`distanceDeCombat`, relief compris, #805). Le porteur n'est jamais touché ;
 * l'émetteur (trait ou effet) voyage avec chaque op projetée (`PassiveMod.src`, #2097). LDB 85 l.262 ; LRCC 23 l.411
 */
import { campOf } from '../../engine/relations';
import { valeurSansTirage } from '../../engine/formule';
import { isOutOfAction } from '../../engine/conditions';
import { groupesDe, groupMatch } from '../../engine/groups';
import type { PassiveMod } from '../../engine/ops';
import { traitAuras } from '../../engine/traits/dispatch';
import { effectRef, type Combatant } from '../../engine/types';
import type { CodexTarget } from '../../engine/ruleRefs';
import { distanceDeCombat } from './footprint';
import { type Scene } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { effetsAgissants } from '../../engine/suspension';

type AuraPortee = NonNullable<Combatant['activeEffects']>[number]['aura'] & {};

/** Les auras qu'émet `c` : celles de ses traits, puis celles de ses effets actifs. */
function aurasEmises(c: Combatant): { aura: AuraPortee; src: CodexTarget | undefined }[] {
  return [
    ...traitAuras(c.traits).map(({ traitId, aura }) => ({ aura: aura as AuraPortee, src: { category: 'traits', id: traitId } as CodexTarget })),
    ...effetsAgissants(c).flatMap((e) => (e.aura ? [{ aura: e.aura, src: effectRef(e) }] : [])),
  ];
}

/** Les `passifsProjetes` de chaque combattant (par id), recalculés intégralement ; absent = aucune aura. */
export function aurasDuCombat(scene: Scene | null, combatants: readonly Combatant[]): Map<string, PassiveMod[]> {
  const mpt = sceneMetresPerTile(scene);
  const out = new Map<string, PassiveMod[]>();
  for (const src of combatants) {
    if (isOutOfAction(src) || !src.pos) continue;
    for (const { aura, src: emetteur } of aurasEmises(src)) {
      const rangeM = valeurSansTirage(aura.portee, src);
      for (const c of combatants) {
        if (c.id === src.id || isOutOfAction(c) || !c.pos) continue;
        const sameCamp = campOf(c) === campOf(src);
        if (aura.affects === 'ennemis' && sameCamp) continue;
        if (aura.affects === 'allies' && !sameCamp) continue;
        if (aura.groupes && !aura.groupes.some((g) => groupMatch(g, groupesDe(c)))) continue;
        if (distanceDeCombat(scene, src, c) * mpt > rangeM) continue;
        const projected = structuredClone(aura.passive).map((op) => (emetteur ? { op, src: emetteur } : { op }));
        out.set(c.id, [...(out.get(c.id) ?? []), ...projected]);
      }
    }
  }
  return out;
}
