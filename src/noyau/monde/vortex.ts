/** L'ESPÉRANCE D'UN SORT QUI TOUCHE APRÈS SA POSE, pure : ce que valent pour son lanceur le premier déplacement de ses vortex vers
 *  chaque cap, et les groupes qu'il désigne. VDM 02 l.80-81 ; VDM 07 l.465 */
import { DIR8_ORDER, type Dir8 } from '../../geometry/dir8';
import { porteeEnCases } from '../../engine/grid';
import type { Combatant } from '../../engine/types';
import type { SpellData } from '../../data';
import { choixDuLancement, groupesDuSort, vortexDuSort, type VortexDeclare } from '../../engine/spellRange';
import { evalCondition } from '../../engine/flowCore';
import { effectivelyHostile } from '../../engine/relations';
import { formulaExpectation } from '../../engine/ops';
import { maxBy } from '../../engine/pick';
import { testValue } from '../../engine/skills';
import { getTestPolicy } from '../../engine/testPolicy';
import { cibleDuTest, probabiliteDeReussite } from '../../engine/tests';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { deplacementDuVortex } from '../../data/schemas/catalogue/effectTables';
import { combatConditionCtx, optionsAdmises } from '../combat/flowEval';
import { drsAttendus, nombreDeDesignations, valeurNetteDeZone, type SpellEvalCtx } from './aiSpellValue';
import { balayes, casesCouvrent, centreAuContact, discTiles, trajetDuVortex } from './zones';
import type { Corps } from './footprint';
import type { Pt } from './path';

/** Ce que vaut le Sort `spell` pour `caster` sur `touches`, le mal fait aux siens déduit. */
const nette = (caster: Combatant, spell: SpellData, touches: readonly Combatant[], ctx: SpellEvalCtx): number =>
  valeurNetteDeZone(caster, spell, touches.filter((c) => effectivelyHostile(caster, c)), touches.filter((c) => !effectivelyHostile(caster, c)), ctx);

/** Le cap où le vortex `v` de `spell`, de `rayon` cases, vaut le plus pour `caster`, l'espérance de ce choix et les cases qu'il y
 *  balaie : son Test réussi, la direction choisie ; raté, l'un des huit caps. VDM 02 l.80-81 */
export function meilleurCap(
  caster: Combatant & Corps, spell: SpellData, v: VortexDeclare, rayon: number, presents: readonly Combatant[], metresPerTile: number, ctx: SpellEvalCtx, cat: Catalogue,
): { cap: Dir8; valeur: number; cases: Pt[] } {
  const { distance, trajectoire } = deplacementDuVortex(v.mouvements, cat);
  const cases = porteeEnCases(formulaExpectation({ dice: distance }, caster, cat), metresPerTile);
  const trajet = (depart: Dir8, cap: Dir8): Pt[] => trajetDuVortex(centreAuContact(caster, rayon, depart, cat), cap, cases);
  const vers = (depart: Dir8, cap: Dir8): number => nette(caster, spell, balayes(presents, trajet(depart, cap), rayon, cat), ctx);
  const p = probabiliteDeReussite(cibleDuTest(testValue(caster, trajectoire, undefined, cat), trajectoire.difficulty, 0, getTestPolicy(cat)), undefined, cat);
  const valeur = (cap: Dir8): number => p * vers(cap, cap) + (1 - p) * DIR8_ORDER.reduce((n, tire) => n + vers(cap, tire), 0) / DIR8_ORDER.length;
  const mieux = maxBy(DIR8_ORDER, valeur)!;
  return { cap: mieux.item, valeur: mieux.value, cases: trajet(mieux.item, mieux.item).flatMap((c) => discTiles(c, rayon, c.z)) };
}

/** Celui des `points` où le Sort `spell`, de `rayon` cases, vaut le plus pour `caster`, le premier à égalité. LDB 48 l.137 */
export const meilleurPoint = (caster: Combatant, spell: SpellData, rayon: number, presents: readonly Combatant[], points: readonly Pt[], ctx: SpellEvalCtx, cat: Catalogue): Pt | undefined =>
  maxBy(points, (p) => nette(caster, spell, balayes(presents, [p], rayon, cat), ctx))?.item;

/** Un groupe désignable : son centre, et ceux que la Zone d'Effet couvre autour de lui. VDM 07 l.465 */
interface Groupe { centre: Combatant; couverts: readonly Combatant[] }

/** De `groupes`, celui où le Sort `spell` vaut le plus pour `caster`, le premier à égalité ; `null` s'il n'y vaut rien. */
export function meilleurGroupe(caster: Combatant, spell: SpellData, groupes: readonly Groupe[], ctx: SpellEvalCtx): { item: Groupe; value: number } | null {
  const mieux = maxBy(groupes, (g) => nette(caster, spell, g.couverts, ctx));
  return mieux && mieux.value > 0 ? mieux : null;
}

/** Ce que `caster` attend du Sort `spell`, qui touche après sa pose dans `rayon` cases, sous l'option de lancement qui vaut le
 *  plus (`option`) : sa valeur et les cases qu'il menace ; `aPortee` : qui il peut désigner. VDM 02 l.80 ; VDM 07 l.465 */
export function meilleurePose(
  caster: Combatant & Corps, spell: SpellData, rayon: number, presents: readonly Combatant[], aPortee: (c: Combatant) => boolean, metresPerTile: number, ctx: SpellEvalCtx, cat: Catalogue,
): { option?: string; valeur: number; cases: Pt[] } {
  const estimer = (sort: SpellData): { valeur: number; cases: Pt[] } => {
    const vortex = vortexDuSort(sort.effects);
    if (vortex) {
      const { valeur, cases } = meilleurCap(caster, sort, vortex, rayon, presents, metresPerTile, ctx, cat);
      return { valeur: valeur * (vortex.nombre ?? 1), cases };
    }
    const noeud = groupesDuSort(sort.effects);
    if (!noeud) return { valeur: 0, cases: [] };
    const zone = (c: Combatant): Pt[] => (c.pos ? discTiles(c.pos, rayon, c.pos.z) : []);
    let groupes: Groupe[] = presents
      .filter((c) => aPortee(c) && (!noeud.parmi || evalCondition(noeud.parmi, combatConditionCtx(c, { ...drsAttendus(ctx), caster, catalogue: cat }), cat)))
      .map((centre) => ({ centre, couverts: presents.filter((c) => casesCouvrent(zone(centre), c, cat)) }));
    const total = { valeur: 0, cases: [] as Pt[] };
    for (let n = nombreDeDesignations(noeud, drsAttendus(ctx), caster, cat); n > 0; n--) {
      const mieux = meilleurGroupe(caster, sort, groupes, ctx);
      if (!mieux) break;
      total.valeur += mieux.value;
      total.cases.push(...zone(mieux.item.centre));
      groupes = groupes.map((g) => ({ ...g, couverts: g.couverts.filter((c) => !mieux.item.couverts.includes(c)) }));
    }
    return total;
  };
  const choix = choixDuLancement(spell.effects);
  if (!choix) return estimer(spell);
  const poses = optionsAdmises(choix.noeud.options, caster, caster, cat).map((o) => ({ option: o.id, ...estimer({ ...spell, effects: choix.sous(o.flow) as SpellData['effects'] }) }));
  return maxBy(poses, (p) => p.valeur)!.item;
}
