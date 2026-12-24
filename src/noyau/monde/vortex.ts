/** L'ESPÉRANCE D'UN VORTEX, pure : ce que vaut pour son lanceur le premier déplacement vers chaque cap. VDM 02 l.80-81 */
import { DIR8_ORDER, type Dir8 } from '../../geometry/dir8';
import { porteeEnCases } from '../../engine/grid';
import { echelleDe } from '../../geometry/grid';
import type { Combatant } from '../../engine/types';
import type { SpellData } from '../../data';
import type { VortexDeclare } from '../../engine/spellRange';
import { effectivelyHostile } from '../../engine/relations';
import { formulaExpectation } from '../../engine/ops';
import { maxBy } from '../../engine/pick';
import { testValue } from '../../engine/skills';
import { getTestPolicy } from '../../engine/testPolicy';
import { cibleDuTest, probabiliteDeReussite } from '../../engine/tests';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { valeurNetteDeZone, type SpellEvalCtx } from './aiSpellValue';
import { balayes, centreAuContact, trajetDuVortex } from './zones';
import type { Corps } from './footprint';
import type { Scene } from './scene';

/** Le cap où le vortex `v` de `spell`, de `rayon`, vaut le plus pour `caster`, et l'espérance de ce choix : son Test réussi,
 *  la direction choisie ; raté, l'un des huit caps. VDM 02 l.80-81 */
export function meilleurCap(
  caster: Combatant & Corps, spell: SpellData, v: VortexDeclare, rayon: number, presents: readonly Combatant[], scene: Scene | null, ctx: SpellEvalCtx, cat: Catalogue,
): { cap: Dir8; valeur: number } {
  const echelle = echelleDe(scene);
  const distance = porteeEnCases(formulaExpectation({ dice: v.distance }, caster, cat), echelle);
  const nette = (depart: Dir8, cap: Dir8): number => {
    const touches = balayes(scene, presents, trajetDuVortex(centreAuContact(scene, caster, rayon, depart, cat), cap, distance, echelle), rayon, cat);
    return valeurNetteDeZone(caster, spell, touches.filter((c) => effectivelyHostile(caster, c)), touches.filter((c) => !effectivelyHostile(caster, c)), ctx);
  };
  const p = probabiliteDeReussite(cibleDuTest(testValue(caster, v.trajectoire, undefined, cat), v.trajectoire.difficulty, 0, getTestPolicy(cat)), undefined, cat);
  const valeur = (cap: Dir8): number => p * nette(cap, cap) + (1 - p) * DIR8_ORDER.reduce((n, tire) => n + nette(cap, tire), 0) / DIR8_ORDER.length;
  const mieux = maxBy(DIR8_ORDER, valeur)!;
  return { cap: mieux.item, valeur: mieux.value };
}
