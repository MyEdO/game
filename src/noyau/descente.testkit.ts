/** La descente du Reik au banc : l'équipage de barge, la carte à deux quais et le groupe amarré à Grünburg. MSRC 07 */
import { verserEnBourse } from './bourse.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { createHero, skillCharacteristicById } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Combatant, SkillInstance } from '../engine/types';
import type { Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { buildScene } from './mapSpec';
import type { MapRoute, MapRouteTrace, WorldMap } from './worldMap';

/** `c` tient au moins `advances` Augmentations en Compétence `skillId` (spécialisée `spec`). */
export function aguerrir(c: Combatant, skillId: string, advances: number, spec?: string): void {
  const ex = c.skills.find((s) => s.id === skillId && (s.spec ?? null) === (spec ?? null));
  if (ex) ex.advances = Math.max(ex.advances, advances);
  else c.skills.push({ id: skillId, spec, characteristic: skillCharacteristicById(skillId), advances } as SkillInstance);
}

/** Un équipage de barge : Gunnar le batelier (Ramer/Voile), plus deux passagers sans compétence de marin. */
export function equipageDeBarge(withSavoir = false): Combatant[] {
  const gunnar = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Gunnar', seed: 11, id: 'r-gunnar' });
  aguerrir(gunnar, 'ramer', 50);
  aguerrir(gunnar, 'voile', 35, 'chaland');
  aguerrir(gunnar, 'metier', 40, 'construction-de-bateaux');
  const otto = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Otto', seed: 12, id: 'r-otto' });
  const lise = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'erudit', label: 'Lise', seed: 13, id: 'r-lise' });
  const trio = [gunnar, otto, lise];
  if (withSavoir) for (const h of trio) aguerrir(h, 'savoir', 40, 'voies-fluviales');
  return trio;
}

const route = (km: number, extra: Partial<MapRouteTrace> = {}): MapRoute => ({
  id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km, modes: ['barge-fluviale', 'pied'], voie: { id: 'fluvial' }, aval: { id: lieuDeTest('B') }, courantNegligeable: true, inns: true, perilDie: 0, ...extra,
});

export function riverMap(km: number, extra: Partial<MapRouteTrace> = {}): WorldMap {
  return {
    id: 'm', label: 'Le Reik',
    places: [
      { id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } },
      { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } },
    ],
    routes: [route(km, extra)],
  };
}

export const quai = (id: string, label: string) => buildScene({ id, label, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });

/** Le péril `eaux-peu-profondes` du catalogue `cat`, réécrit pour échouer le bateau à coup sûr, sans Dégâts propres. */
export const perilsAEchouageCertain = (cat: Catalogue): Catalogue['river-perils.json'] => {
  const perils = cat['river-perils.json'];
  return { ...perils, perils: perils.perils.map((p) => (p.id === 'eaux-peu-profondes' ? { ...p, onHit: { hullDamage: 0, echouageChancePct: 100 } } : p)) };
};

/** L'équipage sait-il les voies fluviales, la longueur de la route (km) et ce que son tracé a de particulier. */
export type TrajetDuBanc = [avecSavoir?: boolean, km?: number, trace?: Partial<MapRouteTrace>];

/** Charge le projet et l'équipage, bourse garnie, au quai de Grünburg. */
export function mettreAQuai(banc: Banc, ...[avecSavoir = false, km = 45, trace = {}]: TrajetDuBanc): void {
  seedBattleRng(7);
  const jeu = banc.getState();
  jeu.fixerLeGroupe(equipageDeBarge(avecSavoir));
  jeu.chargerLeProjet({ scenes: [quai('quai-a', 'Grünburg'), quai('quai-b', 'Altdorf')], entryId: 'quai-a', worldMap: riverMap(km, trace), projet: null });
  banc.setState({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 500, silver: 0, brass: 0 });
}
