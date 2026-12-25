/**
 * AURAS de combat : les `passive` d'une aura (`TraitData.aura`, `TalentData.aura`, `ActiveEffect.aura`) projetés sur chaque autre
 * combattant à portée, géométrie de combat (`distanceDeCombat`, relief compris, #805). Le porteur n'est touché que d'une aura à `chacun` ;
 * l'émetteur, trait, Talent ou effet (`PassiveMod.src`, #2097) et combattant (`PassiveMod.de`), voyage avec chaque op projetée.
 * LDB 85 l.262 ; LRCC 23 l.411 ; ADE3 71 l.15 ; VDM 13 l.469 ; DPG 21 l.117
 */
import { campOf } from '../../engine/relations';
import { bonusDe } from '../../engine/characteristics';
import { isOutOfAction } from '../../engine/conditions';
import { valeurSansTirage } from '../../engine/formule';
import { groupesDe, groupMatch } from '../../engine/groups';
import type { OpPassive, PassiveMod } from '../../engine/ops';
import { estLieeAuMaitre, type Possession } from '../../engine/possession';
import { effectiveTalents } from '../../engine/talentsPossedes';
import { memeSource } from '../../engine/suspension';
import { traitAuras } from '../../engine/traits/dispatch';
import { effectRef, type Combatant } from '../../engine/types';
import type { CodexTarget } from '../../engine/ruleRefs';
import { distanceDeCombat } from './lineOfSight';
import { type Scene } from './scene';
import { type BattleZone, poseurDeLaZone, zoneCovers, zoneSansEffetSur, zoneTargets } from './zones';
import { sceneMetresPerTile } from '../../geometry/grid';
import { effetsAgissants, traitSuspendu } from '../../engine/suspension';
import { isEngagedWith } from '../../engine/engagement';
import { vivante } from '../../engine/structures';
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
    ...traitAuras(c.traits?.filter((t) => !traitSuspendu(c, t.id)), cat).map(({ traitId, aura }) => ({ aura: aura as AuraPortee, src: { category: 'traits', id: traitId } as CodexTarget })),
    ...effectiveTalents(c, cat).flatMap(({ talentId, times }) => {
      const aura = entreeDe('talents', talentId, cat)?.aura as AuraPortee | undefined;
      return aura ? [{ aura: { ...aura, passive: aura.passive.map((op) => auNiveau(op, times ?? 1)) }, src: { category: 'talents', id: talentId } as CodexTarget }] : [];
    }),
    ...effetsAgissants(c).flatMap((e) => (e.aura ? [{ aura: e.aura, src: effectRef(e) }] : [])),
  ];
  return subitUnEtat(c, cat) ? auras.filter(({ aura }) => !aura.horsDesEtats) : auras;
}

/** Les `passifsProjetes` de chaque combattant (par id), recalculés intégralement ; absent = aucune aura. Une aura au `maitre` ne
 *  touche que le propriétaire de la bête émettrice qui lui est liée (`estLieeAuMaitre`) ; sans case, hors rencontre, un
 *  propriétaire et ses bêtes liées sont ensemble. Une aura `sourceUnique` ne se reçoit que d'un porteur de sa source.
 *  ADE3 70 l.27 ; ADE3 71 l.15 ; VDM 13 l.469 */
export function aurasDuCombat(scene: Scene | null, combatants: readonly Combatant[], possessions: readonly Possession[], cat: Catalogue = catalogueDuProcessus()): Map<string, PassiveMod[]> {
  const mpt = sceneMetresPerTile(scene);
  const out = new Map<string, PassiveMod[]>();
  const maitres = new Map(possessions.filter((p) => estLieeAuMaitre(p, cat)).map((p) => [p.uid, p.ownerId]));
  const maitreOuSoi = (c: Combatant): string => maitres.get(c.id) ?? c.id;
  for (const src of combatants) {
    if (isOutOfAction(src, cat)) continue;
    for (const { aura, src: emetteur } of aurasEmises(src, cat)) {
      const auMaitre = aura.affects === 'maitre';
      const rangeM = aura.rangeMeters !== undefined ? valeurSansTirage(aura.rangeMeters, src) : bonusDe(src, aura.rangeChar!, undefined, cat);
      for (const c of combatants) {
        if ((c.id === src.id && aura.affects !== 'chacun') || isOutOfAction(c, cat) || (auMaitre && c.id !== maitres.get(src.id))) continue;
        if (aura.sourceUnique && out.get(c.id)?.some((m) => memeSource(m.src, emetteur))) continue;
        if (aura.cibleVivante && !vivante(c, cat)) continue; // CRB 115 l.96
        const sameCamp = campOf(c) === campOf(src);
        if ((aura.affects === 'ennemis' || aura.affects === 'engages') && sameCamp) continue;
        if (aura.affects === 'engages' && !isEngagedWith(src, c, cat)) continue; // LDB 48 l.530
        if (aura.affects === 'allies' && !sameCamp) continue;
        if (aura.groupes && !aura.groupes.some((g) => groupMatch(g, groupesDe(c, cat), cat))) continue;
        const ensemble = !src.pos && !c.pos && maitreOuSoi(c) === maitreOuSoi(src);
        if (!ensemble && (!src.pos || !c.pos || distanceDeCombat(scene, src, c) * mpt > rangeM)) continue;
        const projected = structuredClone(aura.passive).map((op) => ({ op, ...(emetteur ? { src: emetteur } : {}), de: src.id }));
        out.set(c.id, [...(out.get(c.id) ?? []), ...projected]);
      }
    }
  }
  return out;
}

/** Les passifs que les `zones` donnent à ceux qu'elles couvrent et concernent (`zoneTargets`), et à ceux d'entre eux qu'elles ont pris
 *  (`BattleZone.pris`, LDB 49 l.31), par id : une seule fois chaque passif d'un même
 *  Sort, sans cumul. VDM 02 l.349-351 ; LDB 46 l.119 */
export function passifsDesZones(scene: Scene | null, combatants: readonly Combatant[], zones: readonly BattleZone[] = [], cat: Catalogue = catalogueDuProcessus()): Map<string, PassiveMod[]> {
  const out = new Map<string, PassiveMod[]>();
  for (const zone of zones) {
    if (!zone.passive && !zone.passiveDesPris) continue;
    const src = zone.source && effectRef({ source: zone.source });
    const caster = poseurDeLaZone(zone, combatants);
    for (const c of combatants) {
      if (isOutOfAction(c, cat) || !zoneCovers(zone, c, scene, cat) || !zoneTargets(zone, c, caster, cat) || zoneSansEffetSur(zone, c, cat)) continue;
      const recus = out.get(c.id) ?? [];
      const neufs = [...(zone.passive ?? []), ...(zone.pris?.includes(c.id) ? zone.passiveDesPris ?? [] : [])].filter((op) => !recus.some((m) => memeSource(m.src, src) && JSON.stringify(m.op) === JSON.stringify(op)));
      out.set(c.id, [...recus, ...structuredClone(neufs).map((op) => ({ op, kind: 'magique' as const, ...(src ? { src } : {}), ...(zone.casterId ? { de: zone.casterId } : {}) }))]);
    }
  }
  return out;
}
