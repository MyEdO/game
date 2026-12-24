import { expect, it, vi } from 'vitest';
import { resetData, setDataset } from '../data/overrides';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nomDe } from '../engine/nom';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { lesDesA } from './battleRng.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { avanceEtapeCascade } from './cascade.testkit';
import { checkBattleOver } from './combatFlow';
import { avecRencontres } from './monde/encounterAuthoring';
import { emptyScene } from './monde/scene';
import { runSeaDay } from './seaVoyageFlow';
import type { WorldMap } from './worldMap';
import { entreeDeMaladie } from '../engine/journal.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';

const carte: WorldMap = {
  id: 'carte-test', label: 'Traversée',
  places: [
    { id: lieuDeTest('A'), label: 'Port A', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Port B', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [{
    id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est',
    ambush: { scene: { id: 'abordage' }, encounter: 'ecumeurs', at: 0.5 },
  }],
};

const panne = 'Fuite de vapeur du banc';
const estLaPanne = (e: EntreeDuJournal): boolean => e.sorte === 'donnee' && e.cible.category === 'steamBreakdowns' && e.cible.id === 'panne-test';
/** La clé d'identité d'une entrée du journal, pour compter ses occurrences. */
const cle = (e: unknown): string => JSON.stringify(e);

it.each([
  { voie: 'sans vigie', vapeur: false },
  { voie: 'sans vigie après la sauvegarde de vapeur', vapeur: true },
])('#4184 — $voie : la reprise classe chaque ligne et chaque entrée au jour du combat', ({ vapeur }) => {
  const banc = ouvrirLeBanc();
  const get = banc.getState;
  const set = banc.setState;
  const abordage = avecRencontres(emptyScene('abordage', 10, 10), [{
    id: 'ecumeurs',
    enemies: [{
      statblock: { type: 'statblock', label: 'Écumeur', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } },
      pos: { x: 5, y: 5 },
    }],
  }]);

  const [heros] = tousLesHerosDeScenario(idsDeTest);
  set({ party: [heros] });
  get().chargerLeProjet({
    scenes: [emptyScene('port-a', 2, 2), emptyScene('port-b', 2, 2), abordage],
    entryId: 'port-a', worldMap: carte, projet: null,
  });
  set({
    party: [{
      ...heros, shipRole: vapeur ? 'timonier' : 'repos', maladiesSurvecues: ['mal-de-mer'],
      ...(vapeur ? { skills: [...(heros.skills ?? []), { id: 'metier', characteristic: 'intelligence', advances: 10, spec: 'ingenieur' }] } : {}),
    }],
    vessel: {
      uid: 'navire-test', vehicleId: 'cogue', jauges: moralDeTest(),
      ...(vapeur ? { upgrades: [{ id: 'propulsion-a-vapeur' }] } : {}),
    },
    gameTime: 8 * 60, lastUpkeepDay: 0,
  });
  seedBattleRng(7);
  const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'commande' })!;
  const compteur = 5;
  set({ travelPlan: { ...plan, kmDone: 270 }, vessel: { ...get().vessel!, daysToEvent: compteur } });

  if (vapeur) {
    setDataset('steamBreakdowns', [{
      id: 'panne-test', min: 1, max: 100, label: panne, desc: 'La chaudière fuit.',
      failDamage: { dice: { n: 1, sides: 10, plus: -5 } },
      source: { book: 'mer-des-griffes', page: 99 },
    }]);
    banc.recomposerSurLaBase();
    try {
      const rng = battleRng();
      const tirer = rng.int;
      let premierD100 = true;
      vi.spyOn(rng, 'int').mockImplementation((min, max) => {
        if (min !== 1 || max !== 100 || !premierD100) return tirer(min, max);
        premierD100 = false;
        return 55;
      });
      runSeaDay(get, set);
    } finally {
      vi.restoreAllMocks();
      resetData();
    }
    const jour = get().pendingCascade!;
    const fuite = jour.participants[jour.cursor];
    expect([fuite.kind, fuite.actorId]).toEqual(['mer-fuite-de-vapeur', heros.id]);
    expect(get().battle).toBeNull();
    get().affecterAuRoleABord(heros.id, 'capitaine');
    get().jetLancer('cascade', fuite.id);
    get().jetImposerLeResultat('cascade', 1, fuite.id);
    get().jetValider('cascade');
  } else {
    runSeaDay(get, set);
  }
  banc.reprendreTout();

  const combat = get().battle;
  expect(combat, 'l’embuscade ancrée ouvre le combat').toBeTruthy();
  const [suspendu] = get().suspendedCascades;
  expect(get().suspendedCascades.map((c) => c.purpose)).toEqual(['travelDay']);
  expect(suspendu.participants.find((etape) => etape.kind === 'equipage-embuscade')?.worldOwner).toBe(true);
  if (!vapeur) expect(suspendu.participants.map((etape) => etape.kind)).toEqual(['equipage-embuscade']);
  const interrompu = get().travelPlan!;
  expect(interrompu.log ?? []).toEqual([]);
  expect(get().vessel?.daysToEvent).toBe(compteur - 1);
  const pvAuCombat = interrompu.procesVerbal ?? [];
  expect(interrompu.sea!.lines.filter(estLaPanne)).toHaveLength(vapeur ? 1 : 0);
  expect(pvAuCombat.map((e) => e.d?.roll)).toEqual(vapeur ? [55] : []);

  set({ battle: { ...combat!, combatants: combat!.combatants.map((c) => c.kind === 'ennemi' ? { ...c, dead: true } : c) } });
  checkBattleOver(get, set);
  expect(get().pendingVictory).toBeTruthy();
  get().fenetreFermer('victoire');
  banc.reprendreTout();

  const jouerJusquALaHalte = () => {
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      if (get().pendingCascade) avanceEtapeCascade(get);
      else if (get().travelPlan?.interrupted) get().reprendreLeVoyage();
      else break;
      banc.reprendreTout();
    }
    expect(get().pendingRest, 'la journée ouvre sa halte').toBeTruthy();
  };
  jouerJusquALaHalte();
  const premierSoir = get().travelPlan!;
  expect([premierSoir.sea!.daysAtSea, get().vessel?.daysToEvent, premierSoir.log?.length]).toEqual([1, compteur - 1, 1]);
  const [premierJour] = premierSoir.log!;
  const entreesDuPremierJour = premierJour.entries ?? [];
  expect(entreesDuPremierJour.map((e) => e.stake && 'key' in e.stake ? e.stake.key.kind : undefined))
    .toEqual(vapeur ? ['equipage-progression', 'equipage-orientation'] : []);
  expect(entreesDuPremierJour.slice(0, pvAuCombat.length)).toEqual(pvAuCombat);
  expect(premierSoir.procesVerbal ?? []).toEqual([]);
  const entreesAuCombat = interrompu.sea!.lines.map(cle);
  for (const entree of new Set(entreesAuCombat)) {
    expect(premierJour.lines.filter((l) => cle(l.entree) === entree)).toHaveLength(entreesAuCombat.filter((e) => e === entree).length);
  }
  expect(premierJour.sea, 'le jour porte sa météo, une fois').toMatchObject({ meteo: expect.any(Object), windFrom: expect.any(String), heading: premierSoir.sea!.heading });

  lesDesA(4, 1, () => {
    get().fenetreValider('repos');
    banc.reprendreTout();
    jouerJusquALaHalte();
  });

  const deuxiemeSoir = get().travelPlan!;
  expect([deuxiemeSoir.sea!.daysAtSea, get().vessel?.daysToEvent, deuxiemeSoir.log?.length]).toEqual([2, compteur - 2, 2]);
  const [jourConserve, lendemain] = deuxiemeSoir.log!;
  expect(jourConserve).toEqual(premierJour);
  expect(lendemain.sea, 'le lendemain porte sa propre météo').toMatchObject({ meteo: expect.any(Object), windFrom: expect.any(String), heading: deuxiemeSoir.sea!.heading });
  expect(lendemain.lines.filter((l) => estLaPanne(l.entree))).toEqual([]);
  for (const entree of entreesDuPremierJour) expect(lendemain.entries).not.toContainEqual(entree);
});

it('#4574 — au recap du jour de mer, la contraction du mal de mer garde le ton que son issue authore', () => {
  const banc = ouvrirLeBanc();
  const get = banc.getState;
  const set = banc.setState;
  const traversee: WorldMap = { ...carte, routes: [{ ...carte.routes[0], ambush: undefined }] };
  const [heros] = tousLesHerosDeScenario(idsDeTest);
  set({ party: [heros] });
  get().chargerLeProjet({
    scenes: [emptyScene('port-a', 2, 2), emptyScene('port-b', 2, 2)],
    entryId: 'port-a', worldMap: traversee, projet: null,
  });
  set({
    party: [{ ...heros, shipRole: 'repos' }],
    vessel: { uid: 'navire-test', vehicleId: 'cogue', jauges: moralDeTest() },
    gameTime: 8 * 60, lastUpkeepDay: 0,
  });
  seedBattleRng(7);
  set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), traversee.routes[0], { cadence: 'commande' })! });
  const rng = battleRng();
  const tirer = rng.int;
  vi.spyOn(rng, 'int').mockImplementation((min, max) => (min === 1 && max === 100 ? 96 : tirer(min, max)));
  try {
    runSeaDay(get, set);
    banc.reprendreTout();
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      if (get().pendingCascade) avanceEtapeCascade(get);
      else if (get().travelPlan?.interrupted) get().reprendreLeVoyage();
      else break;
      banc.reprendreTout();
    }
  } finally {
    vi.restoreAllMocks();
  }
  expect(get().pendingRest, 'la journée ouvre sa halte').toBeTruthy();
  const [jour] = get().travelPlan!.log!;
  const contraction = jour.lines.filter((l) => l.entree.sorte === 'fait' && l.entree.fait.genre === 'maladie');
  expect(contraction.map((l) => l.entree), 'une contraction, dite par son fait').toEqual([entreeDeMaladie(heros.id, 'mal-de-mer', nomDe(heros))]);
});
