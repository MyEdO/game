/**
 * Les PASSAGES d'une scène : les cases dont le terrain désigne une règle à `passage` (`terrains.json › passage`,
 * `regles.json › passage`). Qui y tient, debout ou À Terre, et ce qu'y subit chaque occupant se lit de la seule donnée.
 * LSS 38 l.13-27
 */
import { conditionGating } from '../../engine/porteeDUnTest';
import { hasCondition } from '../../engine/conditions';
import { isOutOfAction, poserLEtat } from '../../engine/poseDesEtats';
import { conditionLockCtx } from '../../engine/actorView';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { reglesIgnorees } from '../../engine/combatFeatures/dispatch';
import { SIZE_ORDER, tailleCourante } from '../../engine/size';
import { passifsPosesSur } from '../../engine/suspension';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from '../../engine/ops/passifs';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import type { Occupant, Passage } from '../../data/schemas/grammaire/passage';
import { entreeDe, regleActive, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { footprintN, footprintTiles, porteParLaScene } from './footprint';
import { DIR8_DELTA, DIR8_ORDER } from '../../geometry/dir8';
import { tileAt, type Scene } from './scene';
import { terrainEntree, tousLesTerrains } from './terrain';
import { COND } from '../../engine/etatsNommes';

interface PassageDeRegle { id: string; label: string; passage: Passage }

/** Le passage du terrain `terrain`, et la règle qui le décrit ; `undefined` ailleurs. */
function passageDuTerrain(terrain: string, cat: Catalogue): PassageDeRegle | undefined {
  const regle = entreeDe('regles', terrainEntree(terrain, cat)?.passage?.id, cat);
  return regle?.passage && { id: regle.id, label: regle.label, passage: regle.passage };
}

/** Le passage de la case `p` ; aucun au déplacement libre, dont le sol n'en porte pas (`sceneSchema`). */
export const passageDeLaCase = (scene: Scene, { x, y, z = 0 }: { x: number; y: number; z?: number }, cat: Catalogue): PassageDeRegle | undefined =>
  scene.deplacement === 'libre' ? undefined : passageDuTerrain(tileAt(scene, x, y, z, cat), cat);

const tientDebout = (c: Combatant, { debout }: Passage): boolean => SIZE_ORDER[tailleCourante(c)] <= SIZE_ORDER[debout];
const tientATerre = (c: Combatant, { rampant }: Passage): boolean => !rampant || SIZE_ORDER[tailleCourante(c)] <= SIZE_ORDER[rampant];

/** Les terrains où `c` ne tient pas (`MoveEnv.terrainsFermes`), dans la posture que ses statuts lui laissent
 *  (`conditionGating`) ou `aTerre` : trop grand pour s'y tenir debout, il n'y entre qu'À Terre, si sa Taille l'y admet ; `undefined` quand aucun ne lui est fermé. LSS 38 l.15, l.25 */
export function terrainsFermesA(c: Combatant, cat: Catalogue, aTerre: boolean = conditionGating(c, cat).rampe): ReadonlySet<string> | undefined {
  if (passifsPosesSur(c).some((o) => o.op === 'ignorerLesRegles' && o.regles.includes('espace-clos'))) return undefined; // ADE3 87 l.15
  const fermes = tousLesTerrains(cat).filter(({ id }) => {
    const p = passageDuTerrain(id, cat)?.passage;
    return p && !tientDebout(c, p) && !(tientATerre(c, p) && aTerre);
  });
  return fermes.length ? new Set(fermes.map(({ id }) => id)) : undefined;
}

/** Les passages sous l'empreinte de `c`, un par règle. */
function passagesSous(scene: Scene, c: Combatant, cat: Catalogue): PassageDeRegle[] {
  if (scene.deplacement === 'libre' || !c.pos || porteParLaScene(c)) return [];
  const { z = 0 } = c.pos;
  const parRegle = new Map<string, PassageDeRegle>();
  for (const { x, y } of footprintTiles(c.pos, footprintN(c, cat))) {
    const p = passageDeLaCase(scene, { x, y, z }, cat);
    if (p) parRegle.set(p.id, p);
  }
  return [...parRegle.values()];
}

/** Celles des lignes `occupants` dont la Condition tient sur `c`. */
export function occupantsVises(occupants: readonly Occupant[], c: Combatant, cat: Catalogue): Occupant[] {
  const vue = conditionLockCtx(c, cat);
  return occupants.filter(({ when: si }) => !si || evalCondition(si, vue, cat));
}

/** Les passifs que chaque passage projette sur qui s'y tient, par id : ceux de ses lignes, l'Esquive fermée à qui
 *  n'ignore pas la règle « espace clos », et À Terre qui ne se quitte pas pour qui ne s'y tient pas debout.
 *  LSS 38 l.15-17, l.25-27 */
export function passifsDesPassages(scene: Scene | null, combatants: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): Map<string, PassiveMod[]> {
  const parOccupant = new Map<string, PassiveMod[]>();
  if (!scene) return parOccupant;
  for (const c of combatants) {
    if (isOutOfAction(c, cat)) continue;
    const mods = passagesSous(scene, c, cat).flatMap((p): PassiveMod[] => {
      const ops: PassiveMod['op'][] = [
        ...occupantsVises(p.passage.occupants, c, cat).flatMap(({ passive }) => passive ?? []),
        ...(reglesIgnorees(c, undefined, cat).has('espace-clos') ? [] : [{ op: 'esquiveInterdite' as const }]),
        ...(tientDebout(c, p.passage) ? [] : [{ op: 'etatTenace' as const, etat: { id: COND.aTerre }, verrou: true as const }]),
      ];
      return structuredClone(ops).map((op) => ({ op, src: { category: 'regles', id: p.id }, label: p.label }));
    });
    if (mods.length) parOccupant.set(c.id, mods);
  }
  return parOccupant;
}

/** Ce que subit `c` sur une Maladresse dans le passage où il se tient, à la place du tableau des Oups, sous la règle
 *  `maladresse-en-passage` ; `undefined` ailleurs. LSS 38 l.23 */
export function maladresseDuPassage(scene: Scene, c: Combatant, cat: Catalogue): { regle: string; ops: GameOp[] } | undefined {
  for (const p of passagesSous(scene, c, cat)) {
    const ops = occupantsVises(p.passage.occupants, c, cat).flatMap(({ maladresse }) => maladresse ?? []);
    if (ops.length) return regleActive('maladresse-en-passage', cat) ? { regle: p.id, ops } : undefined;
  }
  return undefined;
}

/** La règle du passage qui ne s'ouvre à `c` qu'À Terre, sous lui ou à une case de lui ; `undefined` si aucun, ou s'il y
 *  est déjà. LSS 38 l.15, l.25 */
export function passageARamper(scene: Scene, c: Combatant, cat: Catalogue): string | undefined {
  if (!c.pos || c.mountId || porteParLaScene(c) || isOutOfAction(c, cat) || hasCondition(c, COND.aTerre, cat)) return undefined;
  const { x, y, z = 0 } = c.pos;
  const cases = [{ x, y }, ...DIR8_ORDER.map((d) => ({ x: x + DIR8_DELTA[d].gx, y: y + DIR8_DELTA[d].gy }))];
  for (const p of cases) {
    const ici = passageDeLaCase(scene, { ...p, z }, cat);
    if (ici && !tientDebout(c, ici.passage) && tientATerre(c, ici.passage)) return ici.id;
  }
  return undefined;
}

/** `c` se met À Terre au nom de la règle `regle`, qui signe l'État qu'il prend de plein gré. LSS 38 l.15, l.25 */
export const seMettreATerreAuPassage = (c: Combatant, regle: string, cat: Catalogue): EntreeDuJournal[] =>
  poserLEtat(c, COND.aTerre, 1, cat, { source: { entite: { kind: 'regle', id: regle } } });

/** À l'ouverture du combat, chacun qui se tient à pied dans un passage trop bas pour lui y est déjà À Terre. LSS 38 l.15, l.25 */
export function prendreLesPostures(scene: Scene, combatants: readonly Combatant[], cat: Catalogue): void {
  for (const c of combatants) {
    if (c.mountId || c.riderId) continue;
    const bas = passagesSous(scene, c, cat).find((p) => !tientDebout(c, p.passage));
    if (bas) seMettreATerreAuPassage(c, bas.id, cat);
  }
}
