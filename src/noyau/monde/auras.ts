/**
 * AURAS de combat : les `passive` d'une aura (`TraitData.aura`, `TalentData.aura`, `ActiveEffect.aura`) projetés sur chaque autre
 * combattant à portée, géométrie de combat (`distanceDeCombat`, relief compris, #805). Le porteur n'est jamais touché ;
 * l'émetteur (trait ou effet) voyage avec chaque op projetée (`PassiveMod.src`, #2097). LDB 85 l.262 ; LRCC 23 l.411 ; DPG 21 l.117
 */
import { campOf } from '../../engine/relations';
import { isOutOfAction } from '../../engine/conditions';
import { valeurSansTirage } from '../../engine/formule';
import type { OpPassive, PassiveMod } from '../../engine/ops';
import { effectiveTalents } from '../../engine/talentsPossedes';
import { traitAuras } from '../../engine/traits/dispatch';
import { effectRef, type Combatant } from '../../engine/types';
import type { CodexTarget } from '../../engine/ruleRefs';
import { distanceDeCombat } from './footprint';
import { type Scene } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { effetsAgissants } from '../../engine/suspension';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';

type AuraPortee = NonNullable<Combatant['activeEffects']>[number]['aura'] & {};

/** Un passif d'aura au Niveau `n` de son Talent : son montant multiplié. DPG 21 l.117 */
const auNiveau = (op: OpPassive, n: number): OpPassive =>
  ('amount' in op && typeof op.amount === 'number' ? { ...op, amount: op.amount * n } as OpPassive : op);

/** `c` subit-il un État ? Un corps étranger logé dans une plaie (`blessureRetenueParPion`) n'en est pas un. */
const subitUnEtat = (c: Combatant, cat: Catalogue): boolean =>
  (c.conditions ?? []).some(({ id, value }) => (value ?? 1) > 0 && !entreeDe('etats', id, cat)?.blessureRetenueParPion);

/** Les auras qu'émet `c` : celles de ses traits, de ses Talents, puis de ses effets actifs, sans celles que ses États
 *  suspendent (`horsDesEtats`). */
function aurasEmises(c: Combatant, cat: Catalogue): { aura: AuraPortee; src: CodexTarget | undefined }[] {
  const auras = [
    ...traitAuras(c.traits, cat).map(({ traitId, aura }) => ({ aura: aura as AuraPortee, src: { category: 'traits', id: traitId } as CodexTarget })),
    ...effectiveTalents(c, cat).flatMap(({ talentId, times }) => {
      const aura = entreeDe('talents', talentId, cat)?.aura as AuraPortee | undefined;
      return aura ? [{ aura: { ...aura, passive: aura.passive.map((op) => auNiveau(op, times ?? 1)) }, src: { category: 'talents', id: talentId } as CodexTarget }] : [];
    }),
    ...effetsAgissants(c).flatMap((e) => (e.aura ? [{ aura: e.aura, src: effectRef(e) }] : [])),
  ];
  return subitUnEtat(c, cat) ? auras.filter(({ aura }) => !aura.horsDesEtats) : auras;
}

/** Les `passifsProjetes` de chaque combattant (par id), recalculés intégralement ; absent = aucune aura. */
export function aurasDuCombat(scene: Scene | null, combatants: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): Map<string, PassiveMod[]> {
  const mpt = sceneMetresPerTile(scene);
  const out = new Map<string, PassiveMod[]>();
  for (const src of combatants) {
    if (isOutOfAction(src, cat) || !src.pos) continue;
    for (const { aura, src: emetteur } of aurasEmises(src, cat)) {
      const rangeM = valeurSansTirage(aura.portee, src, cat);
      for (const c of combatants) {
        if (c.id === src.id || isOutOfAction(c, cat) || !c.pos) continue;
        const sameCamp = campOf(c) === campOf(src);
        if (aura.affects === 'ennemis' && sameCamp) continue;
        if (aura.affects === 'allies' && !sameCamp) continue;
        if (distanceDeCombat(scene, src, c) * mpt > rangeM) continue;
        const projected = structuredClone(aura.passive).map((op) => (emetteur ? { op, src: emetteur } : { op }));
        out.set(c.id, [...(out.get(c.id) ?? []), ...projected]);
      }
    }
  }
  return out;
}
