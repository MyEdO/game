/**
 * AURAS de combat : les `passive` d'une aura (`TraitData.aura`, `TalentData.aura`, `ActiveEffect.aura`) projetés sur chaque autre
 * combattant à portée, géométrie de combat (`distanceDeCombat`, relief compris, #805). Le porteur n'est jamais touché ;
 * l'émetteur, trait, Talent ou effet (`PassiveMod.src`, #2097) et combattant (`PassiveMod.de`), voyage avec chaque op projetée.
 * LDB 85 l.262 ; LRCC 23 l.411 ; ADE3 71 l.15
 */
import { campOf } from '../../engine/relations';
import { bonusDe } from '../../engine/characteristics';
import { isOutOfAction } from '../../engine/conditions';
import type { PassiveMod } from '../../engine/ops';
import { partageLaVie, type Possession } from '../../engine/possession';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { effectiveTalents } from '../../engine/talentsPossedes';
import { traitAuras } from '../../engine/traits/dispatch';
import { effectRef, type Combatant } from '../../engine/types';
import type { CodexTarget } from '../../engine/ruleRefs';
import { distanceDeCombat } from './footprint';
import { type Scene } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';

type AuraPortee = NonNullable<Combatant['activeEffects']>[number]['aura'] & {};

/** Les auras qu'émet `c` : celles de ses traits, celles de ses Talents effectifs, puis celles de ses effets actifs. */
function aurasEmises(c: Combatant): { aura: AuraPortee; src: CodexTarget | undefined }[] {
  return [
    ...traitAuras(c.traits).map(({ traitId, aura }) => ({ aura: aura as AuraPortee, src: { category: 'traits', id: traitId } as CodexTarget })),
    ...effectiveTalents(c).flatMap(({ talentId }) => {
      const aura = entreeDe('talents', talentId, catalogueDuProcessus())?.aura;
      return aura ? [{ aura: aura as AuraPortee, src: { category: 'talents', id: talentId } as CodexTarget }] : [];
    }),
    ...(c.activeEffects ?? []).flatMap((e) => (e.aura ? [{ aura: e.aura, src: effectRef(e) }] : [])),
  ];
}

/** Les `auraMods` de chaque combattant (par id), recalculés intégralement ; absent = aucune aura. Une aura au `maitre` ne
 *  touche que le propriétaire de la bête émettrice dont la vie est liée à la sienne (`partageLaVie`) ; sans case ni l'un ni
 *  l'autre, hors rencontre, ils sont ensemble. ADE3 70 l.27 ; ADE3 71 l.15 */
export function aurasDuCombat(scene: Scene | null, combatants: readonly Combatant[], possessions: readonly Possession[]): Map<string, PassiveMod[]> {
  const mpt = sceneMetresPerTile(scene);
  const out = new Map<string, PassiveMod[]>();
  for (const src of combatants) {
    if (isOutOfAction(src)) continue;
    for (const { aura, src: emetteur } of aurasEmises(src)) {
      const auMaitre = aura.affects === 'maitre';
      const lien = auMaitre ? possessions.find((p) => p.uid === src.id && partageLaVie(p, catalogueDuProcessus())) : undefined;
      if (auMaitre && !lien) continue;
      const rangeM = aura.rangeMeters ?? bonusDe(src, aura.rangeChar!);
      for (const c of combatants) {
        if (c.id === src.id || isOutOfAction(c) || (lien && c.id !== lien.ownerId)) continue;
        const sameCamp = campOf(c) === campOf(src);
        if (aura.affects === 'ennemis' && sameCamp) continue;
        if (aura.affects === 'allies' && !sameCamp) continue;
        const ensemble = auMaitre && !src.pos && !c.pos;
        if (!ensemble && (!src.pos || !c.pos || distanceDeCombat(scene, src, c) * mpt > rangeM)) continue;
        const projected = structuredClone(aura.passive).map((op) => ({ op, ...(emetteur ? { src: emetteur } : {}), de: src.id }));
        out.set(c.id, [...(out.get(c.id) ?? []), ...projected]);
      }
    }
  }
  return out;
}
