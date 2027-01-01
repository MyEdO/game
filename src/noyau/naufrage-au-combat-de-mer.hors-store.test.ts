/** La coque du groupe coulée dans un combat qu'ouvre le voyage en mer. MDG 70 l.5, l.23 ; #4119 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { poserLesBlessures } from '../engine/characteristics';
import { describe, it, expect } from 'vitest';
import { runSeaDay } from './voyageEnMer/journee';
import { planEnMer } from './aubeDeVoyage.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { CreatureData } from '../data';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { Combatant } from '../engine/types';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { avecRencontres, type AuthoredEnemy } from './monde/encounterAuthoring';
import type { SeaVoyageState } from './voyageEnMer/etat';
import type { WorldMap } from './worldMap';
import { stacks } from '../engine/pionsDEtat';
import { resolveAttack } from './combat/resolution';
import { applyAttackResult } from './combat/toucheDuCoup';
import { PASSE } from './laissezPasser.testkit';
import { lesDesA } from './battleRng.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { garanti } from '../lib/garanti';
import { banc, freshState, get, set, poserLeBancDeMer, poserLesEvenementsDeBord } from '../voyageEnMer.testkit';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeMer();

const MONSTRE = 'monstre-de-fixture';
const monstre = {
  id: MONSTRE, type: 'creatures', label: 'Monstre de fixture', titre: null, folder: null,
  char: { 'capacite-de-combat': 60, force: 120, endurance: 90, agilite: 10, initiative: 20, B: 300 },
  traits: [{ id: 'taille', arg: 'monstrueuse' }, { id: 'arme', value: 20 }],
  skills: [], talents: [], optionals: [], trappings: [], spells: [], followsCharacterRules: false,
  source: { book: 'livre-de-base', page: 1 },
} as unknown as CreatureData;

const coqueDuGroupe = (): Combatant => garanti(get().battle!.combatants.find((c) => estLeNavireDeCampagne(c, get().vessel)), 'coque', 'coque du groupe');

/** Le combat s'ouvre dans la traversée, sur une coque à 0 Blessure et des héros que ses coups laissent debout. */
function ouvrirLeCombat(cadence: 'jourParJour' | 'commande', { sea, map = carteDeMer, ia = false, kmDone = 0 }: { sea?: Pick<SeaVoyageState, 'forcedEventId'>; map?: WorldMap; ia?: boolean; kmDone?: number }): void {
  set({ party: get().party.map((h) => ({ ...h, wounds: blessuresDeBase(200), aiControlled: ia })), vessel: { ...get().vessel!, wounds: { current: 0, max: 50 }, daysToEvent: 5 } } as never);
  const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), map.routes[0], { cadence })!;
  set({ travelPlan: { ...plan, kmDone, sea: { ...plan.sea, ...sea } } });
  runSeaDay(get, set);
  for (let i = 0; i < 40 && !get().battle; i++) avanceEtapeCascade(get);
  lancerLeRoundDu(banc);
}

/** `assaillant` frappe la coque du groupe de `arme` : le coup est un Critique qui la perce, elle sombre au fil des Rounds. */
function coulerLaCoque(assaillant: Combatant, arme: Combatant['weapons'][number]): void {
  lesDesA(10, 50, () => {
    const { res } = garanti(resolveAttack(get, assaillant, coqueDuGroupe(), arme, () => 6), assaillant.id, 'attaque');
    applyAttackResult(get, set, assaillant, coqueDuGroupe(), arme, res, { suite: { passe: PASSE } });
    draineCascade(get);
  });
  expect(stacks(coqueDuGroupe(), 'voie-d-eau'), 'prémisse : le coup perce la coque').toBeGreaterThan(0);
  expect(get().suspendedCascades.map((c) => c.purpose), 'prémisse : la journée de mer attend sous le combat').toContain('travelDay');
  for (let r = 0; get().battle && r < 30; r++) {
    franchirLeRound(banc, []);
    if (get().battle) lancerLeRoundDu(banc);
  }
}

/** Le navire est perdu, le combat clos sans issue ; les nages jouées et le document lu, rien de la traversée ne revient ni n'attend. */
function leNaufrageClotLaTraversee(): void {
  const vues: string[] = [];
  const jouer = () => { for (let i = 0; i < 40 && get().pendingCascade; i++) { vues.push(get().pendingCascade!.purpose); avanceEtapeCascade(get); } };
  expect([get().battle, get().vessel, get().travelPlan]).toEqual([null, null, null]);
  jouer();
  expect(get().document?.genre).toBe('naufrage');
  get().fenetreFermer('document');
  jouer();
  expect(vues.filter((p) => p !== 'test'), 'ni journée de mer, ni carte du pont, ni Round').toEqual([]);
  expect([get().pendingCascade, get().suspendedCascades]).toEqual([null, []]);
}

describe('la coque du groupe coule dans un combat ouvert par la traversée : naufrage, ni combat sans fin ni défaite', () => {
  it.each([
    { cas: 'nageurs tenus par le joueur, jour par jour', cadence: 'jourParJour', ia: false },
    { cas: 'nageurs menés par l’IA', cadence: 'jourParJour', ia: true },
    { cas: 'traversée commandée', cadence: 'commande', ia: false },
  ] as const)('monstre d’un événement du jour, sur le pont : $cas ; la suite de l’événement se joue', ({ cadence, ia }) => {
    freshState();
    const origine = get().catalogue;
    banc.recomposer(catalogueDeTest({ ...livreDe(origine), 'creatures.json': [...origine['creatures.json'], monstre] }));
    const suite: FlowDeScene = { kind: 'effet', effet: { type: 'setFlag', flag: 'suite' } };
    const assaut: FlowDeScene = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'combatEnMer', adversaire: { id: MONSTRE as never, count: 1 } }] } },
      { kind: 'test', test: { characteristic: 'agilite' }, reussite: suite, echec: suite },
    ] };
    poserLesEvenementsDeBord([{
      id: 'assaut-de-fixture', label: 'Assaut', min: null, max: null, desc: 'Un monstre attaque.',
      consequence: { kind: 'test', test: { characteristic: 'force' }, reussite: assaut, echec: assaut },
      source: { book: 'mer-des-griffes', page: 131 },
    }]);
    ouvrirLeCombat(cadence, { sea: { forcedEventId: 'assaut-de-fixture' }, ia });
    expect(coqueDuGroupe().crewIds, 'le groupe est à bord').toEqual(expect.arrayContaining(get().party.map((h) => h.id)));
    const adverse = garanti(get().battle!.combatants.find((c) => c.camp === 'ennemis'), MONSTRE, 'monstre');
    const { pos } = coqueDuGroupe();
    adverse.pos = { ...pos!, x: pos!.x + 2 };
    const [blesse] = get().party;
    const auCombat = garanti(get().battle!.combatants.find((c) => c.id === blesse.id), blesse.id, 'héros au combat');
    poserLesBlessures(auCombat, { ...auCombat.wounds, current: 150 });
    coulerLaCoque(adverse, adverse.weapons[0]);
    expect(get().party[0].wounds.current, 'ses Blessures du combat lui restent').toBeLessThanOrEqual(150);
    leNaufrageClotLaTraversee();
    expect(get().flags.suite).toBe(true);
  });

  it('embuscade d’auteur sur le pont, baliste d’une cogue du même modèle : la coque du groupe est la sienne, pas l’adverse', () => {
    freshState();
    const canonnier = 'enemy-enc-abordage-1';
    const ennemis: AuthoredEnemy[] = [
      { vehicule: { id: 'cogue' }, pos: { x: 15, y: 5 }, equipage: personnagesDeScene(canonnier), postes: [{ side: 'babord', engin: { id: 'baliste' }, munitions: { 'carreau-de-baliste': 10 }, selectedAmmo: { id: 'carreau-de-baliste' }, servants: personnagesDeScene(canonnier) }] },
      { statblock: { type: 'statblock', label: 'Canonnier', char: { 'capacite-de-combat': 30, 'capacite-de-tir': 60, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 15, y: 4 } },
      { vehicule: { id: 'cogue' }, camp: 'groupe', navireDeCampagne: true, pos: { x: 3, y: 5 } },
    ];
    const scene = avecRencontres({ ...emptyScene('ls-abordage', 24, 10), metresPerTile: 2 }, [{ id: 'enc-abordage', enemies: ennemis }]);
    const port = emptyScene('port-a', 2, 2);
    const map: WorldMap = { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], ambush: { scene: { id: scene.id }, encounter: 'enc-abordage', at: 0.5 } }] };
    const { vessel, party } = get();
    get().chargerLeProjet({ scenes: [port, scene], entryId: port.id, worldMap: map, projet: null });
    set({ vessel: { ...vessel!, fouling: { niveau: 5 }, modificateurs: [{ label: 'Crabes', m: -1, manDR: -1, jusqua: 'carenage' }] }, party });
    ouvrirLeCombat('jourParJour', { map, kmDone: 280 });
    expect(get().battle!.combatants.flatMap((c) => (c.creatureId === 'cogue' ? [[estLeNavireDeCampagne(c, get().vessel), c.carene]] : [])), 'la carène du groupe, et elle seule, pèse au combat : MDG 62 l.40-49, MDG 79 l.72')
      .toEqual([[false, undefined], [true, { m: -3, manDR: -4, navDR: -1 }]]);
    const chef = garanti(get().battle!.combatants.find((c) => c.id === canonnier), canonnier, 'canonnier');
    coulerLaCoque(chef, garanti(chef.weapons.find((w) => w.uid === chef.mannedPoste?.item.uid), canonnier, 'baliste servie'));
    leNaufrageClotLaTraversee();
  });
});
