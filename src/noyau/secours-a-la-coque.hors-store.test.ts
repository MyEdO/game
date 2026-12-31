/**
 * Un membre d'équipage lève l'État de sa coque (`EtatData.recover`), en combat par une Action, en voyage par une étape :
 * catalogue de fixture, gestes du noyau. MDG 67 l.27, MDG 68 l.24, MDG 70 l.21-25 ; MDG 72 l.34, l.48 ; MSRC 29 l.59
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { ConditionInstance, Combatant } from '../engine/types';
import { projeterLesEtats } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { garanti } from '../lib/garanti';
import { reliefEtToitureDeTest } from '../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { offresDeLActif } from './verbesDeLaBarre';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { avecLaPosition } from './compagnies';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { deDeCombat, franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { franchirLesEtapesSansSiege } from './piloteDeCascade';
import { TIME_COST } from '../engine/timeCost';
import { planDeDescente, planEnMer } from './aubeDeVoyage.testkit';
import { runSeaDay } from './voyageEnMer/journee';
import { runRiverDays } from './riverVoyageFlow';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { Scene } from './monde/scene';
import type { MapRoute, WorldMap } from './worldMap';

const NEF = 'nef-de-fixture';
const CHARIOT = 'chariot-de-fixture';
const BRASIER = 'brasier-de-fixture';
const FILETS = 'filets-de-fixture';
const EAU = 'eau-de-fixture';
const LOURD = 'lourd-de-fixture';
const ESSIEU = 'essieu-de-fixture';
const BRECHE = 'breche-de-fixture';
const VOIE = 'voie-de-fixture';
const PERDU = 'naufrage';
const COQUE = 'coque-campagne';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const etat = (id: string, corps: object) => ({ id, type: 'etats', label: id, desc: 'État de test.', source: SOURCE, marqueCouleur: '#779966', persistsAfterCombat: true, ...corps });
const finDeRound = (flow: object) => ({ effects: [{ trigger: 'onRoundEnd', on: 'soi', flow }] });
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const ENJEU = { stake: 'Test de test.', form: 'descripteur' };
const comparer = (condition: string, op: string, value: unknown) => ({ kind: 'compare', subject: { who: 'target', etat: condition }, op, value });

const vehicule = (id: string, voies: string[]) => ({
  ...vehiculeDuLivreDeTest(id), voies: voies.map((voie) => ({ voie: { id: voie } })),
  hull: { char: { endurance: 30, B: 40 }, bodyShape: 'vehicule' },
});
const CAT = (() => {
  const base = livreDe(avecLeCalendrierDeFixture(catalogueDuBanc()));
  return catalogueDeTest({
    ...base,
    'etats.json': [...base['etats.json']!,
      etat(BRASIER, { ...finDeRound(ops({ op: 'wounds', amount: { stacks: 'self' }, ignoreTB: true, ignoreAP: true })), recover: { skill: { id: 'athletisme' }, ...ENJEU } }),
      etat(FILETS, { nonCumulable: true, recover: { characteristic: 'force', difficulty: 'accessible', drCible: 10, ...ENJEU } }),
      etat(EAU, {
        recover: { characteristic: 'force', difficulty: 'intermediaire', aLaReussite: 0, rounds: 10, ...ENJEU },
        aLaSortie: [{ op: 'removeCondition', id: { id: LOURD }, all: true }],
        ...finDeRound({ kind: 'si', condition: { kind: 'all', of: [comparer(EAU, '<', 15), comparer(LOURD, '>', 0)] }, alors: ops({ op: 'removeCondition', id: { id: LOURD }, all: true }) }),
      }),
      etat(BRECHE, { ...finDeRound(ops({ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true })), recover: { skill: { id: 'metier', spec: 'charpentier' }, ...ENJEU } }),
      etat(VOIE, { ...finDeRound(ops({ op: 'condition', id: { id: PERDU } })), recover: { skill: { id: 'athletisme' }, ...ENJEU } }),
      etat(LOURD, { passive: [{ op: 'moveMod', mod: -1 }] }),
      etat(ESSIEU, { recover: { skill: { id: 'charme' }, difficulty: 'accessible', ...ENJEU } }),
    ],
    'vehicles.json': [...base['vehicles.json']!,
      {
        ...vehicule(NEF, ['maritime', 'fluvial']), manoeuvre: 0, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] },
        propulsions: [{ propulsion: { id: 'voile' }, m: 8, crew: 2 }],
      },
      vehicule(CHARIOT, ['terrestre']),
    ],
  } as never);
})();

const route = (id: string, corps: Partial<MapRoute>): MapRoute => ({ id, a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, modes: ['mer'], ...corps } as MapRoute);
const MER = route('mer', { voie: { id: 'maritime' }, seaHeading: 'est' });
const FLEUVE = route('fleuve', { voie: { id: 'fluvial' }, modes: ['barge-fluviale'] });
const carte: WorldMap = {
  id: 'm', label: 'Eaux',
  places: [
    { id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [MER, FLEUVE],
};
/** Deux héros, tous deux bateliers. MSRC 27 l.7 */
const HEROS = tousLesHerosDeScenario(idsDeTest).slice(0, 2)
  .map((h) => ({ ...h, skills: [...h.skills.filter((c) => c.id !== 'voile'), { id: 'voile', spec: 'chaland', characteristic: 'agilite' as const, advances: 40 }] }));
/** Une rencontre d'une coque du groupe et d'une coque ennemie servie par un marin, à `metresPerTile`. */
const scene = (metresPerTile: number, vehiculeDuGroupe: string, equipage: readonly string[] = []): Scene => ({
  type: 'scene', id: 's', label: 'Rencontre', metresPerTile, dimensions: { w: 12, h: 12 }, ...reliefEtToitureDeTest(),
  layers: [{ z: 0, tiles: new Array(144).fill(metresPerTile >= 4 ? 'eau' : 'herbe') }],
  entities: [
    { id: COQUE, kind: 'personnage', vehicule: { id: vehiculeDuGroupe }, pos: { x: 6, y: 6 }, facing: 'E', equipage: personnagesDeScene(...equipage) },
    { id: 'coque-ennemie', kind: 'personnage', vehicule: { id: vehiculeDuGroupe }, pos: { x: 1, y: 1 }, equipage: personnagesDeScene('gabier') },
    { id: 'gabier', kind: 'personnage', pos: { x: 1, y: 1 }, statblock: { type: 'statblock', label: 'Gabier', char: { 'capacite-de-combat': 30, force: 60, endurance: 30, agilite: 60, B: 12, M: 4 } } },
  ],
  dialogues: [], triggers: [], flags: {},
  encounters: [{ id: 'enc', members: [
    { entityId: { id: 'coque-ennemie' }, camp: 'ennemis' }, { entityId: { id: 'gabier' }, camp: 'ennemis' },
    { entityId: { id: COQUE }, camp: 'groupe', ...(vehiculeDuGroupe === NEF ? { navireDeCampagne: true } : {}) },
  ] }],
} as unknown as Scene);

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (p) => banc.setState(p);
const pion = (id: string, value = 1, over: Partial<ConditionInstance> = {}): ConditionInstance => ({ id, value, ...over });
const combattant = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const coque = (id = COQUE): Combatant => (get().battle ? combattant(id) : garanti(get().travelPlan?.vehicle, id, 'coque du trajet'));
const pions = (id: string, porteur = COQUE) => stacks(coque(porteur), id, CAT);
const porter = (etats: ConditionInstance[], id = COQUE) => projeterLesEtats(coque(id), etats);

const ouvrir = (metresPerTile: number, vehiculeDuGroupe: string, equipage?: readonly string[]) => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  get().lancerLaScene(scene(metresPerTile, vehiculeDuGroupe, equipage));
  set({
    party: structuredClone(HEROS), battle: null, travelPlan: null, worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 480,
    vessel: vehiculeDuGroupe === NEF ? { uid: 'nef-1', vehicleId: NEF, jauges: moralDeTest() } : null,
  });
};
/** Ouvre le combat, le tour à `actif`. */
const combattre = (actif: string) => {
  get().lancerLeCombat('enc');
  lancerLeRoundDu(banc);
  banc.abandonner();
  donnerUnTourNeuf(banc, actif);
};
/** Les secours que l'actif offre, comme sa barre les lit. */
const offres = () => {
  const s = get();
  const { battle } = s;
  return offresDeLActif({ active: combattant(battle!.order[battle!.turn]), battle: battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s })
    .filter(({ args }) => args.shipId).map(({ args, gate }) => [args.crewId, args.afflictionId, gate.ok]);
};
/** Joue le Test ouvert au dé `de` ; rend l'étape. */
const jeter = (de: number): CascadeStep => {
  const p = garanti(get().pendingCascade, 'secours', 'étape ouverte');
  const step = p.participants[p.cursor];
  avanceEtapeCascade(get, () => de);
  franchirLesEtapesSansSiege(get, set);
  return step;
};
/** Le marin `id` combat `etat` au dé `de` ; rend le DR de son Test. */
const secourir = (id: string, visee: string, de: number, engin = COQUE): number => {
  get().seRemettre(id, visee, engin);
  const { target } = jeter(de);
  return Math.floor(garanti(target, visee, 'cible du Test') / 10) - Math.floor(de / 10);
};

describe('en combat, un membre d’équipage paie l’Action et retire l’État de sa coque (MDG 67 l.27, MDG 68 l.24 ; MDG 72 l.34, l.48)', () => {
  const [marin, autre] = HEROS.map((h) => h.id);
  beforeEach(() => { ouvrir(4, NEF); combattre(COQUE); });

  it('au tour de la coque, chaque marin en état d’agir a une offre par État récupérable', () => {
    porter([pion(BRASIER, 3), pion(FILETS), pion(LOURD)]);
    expect(offres()).toEqual([[marin, BRASIER, true], [marin, FILETS, true], [autre, BRASIER, true], [autre, FILETS, true]]);
  });

  it('un Test réussi éteint un pion, et un de plus par DR ; le marin est engagé pour le Round, sa case aussi', () => {
    porter([pion(BRASIER, 8), pion(FILETS)]);
    banc.jouerLaCase('secours-a-la-coque', { crewId: marin, afflictionId: BRASIER, shipId: COQUE });
    const { target } = jeter(1);
    expect(pions(BRASIER)).toBe(8 - 1 - Math.floor(target! / 10));
    expect(get().battle!.crewActed).toEqual({ [COQUE]: [marin] });
    expect(offres().map(([, , ouverte]) => ouverte)).toEqual([false, false, true, true]);
    get().seRemettre(marin, BRASIER, COQUE);
    expect(get().pendingCascade).toBeNull();
  });

  it('un Test raté paie l’Action et n’éteint rien', () => {
    porter([pion(BRASIER, 3)]);
    secourir(marin, BRASIER, 100);
    expect([pions(BRASIER), get().battle!.crewActed]).toEqual([3, { [COQUE]: [marin] }]);
  });

  it('un marin inconscient ou hors du bord n’a pas l’offre', () => {
    porter([pion(BRASIER)]);
    porter([pion('inconscient')], marin);
    expect(offres()).toEqual([[autre, BRASIER, true]]);
    combattant(COQUE).crewIds = [marin];
    expect(offres()).toEqual([]);
    get().seRemettre(autre, BRASIER, COQUE);
    expect([get().pendingCascade, pions(BRASIER)]).toEqual([null, 1]);
  });

  it('les débris : les Tests des marins cumulent sur l’État, le total atteint le lève (MDG 67 l.27)', () => {
    porter([pion(FILETS)]);
    const premier = secourir(marin, FILETS, 10);
    expect(premier).toBeLessThan(10);
    expect(coque().conditions).toEqual([expect.objectContaining({ id: FILETS, drCumule: premier })]);
    for (let total = premier, n = 0; total < 10 && n < 10; n++) {
      donnerUnTourNeuf(banc, COQUE, { crewActed: {} });
      total += secourir(n % 2 ? marin : autre, FILETS, 10);
      expect(pions(FILETS)).toBe(total < 10 ? 1 : 0);
    }
    expect(pions(FILETS)).toBe(0);
  });

  describe('écoper (MDG 70 l.21-25)', () => {
    const ecoper = (n: number) => {
      for (let i = 0; i < n; i++) { donnerUnTourNeuf(banc, COQUE, { crewActed: {} }); get().seRemettre(marin, EAU, COQUE); }
    };

    it('dix Rounds de travail ouvrent le Test, qui ôte un pion par DR sans pion d’office ; retombée sous la moitié, l’eau rend le navire léger', () => {
      porter([pion(EAU, 16), pion(LOURD)]);
      ecoper(9);
      expect([get().pendingCascade, combattant(marin).tache, pions(EAU), get().battle!.crewActed]).toEqual([null, { etat: EAU, rounds: 9 }, 16, { [COQUE]: [marin] }]);
      ecoper(1);
      const { target } = jeter(10);
      const dr = Math.floor(target! / 10) - 1;
      expect(dr).toBeGreaterThan(1);
      expect([pions(EAU), pions(LOURD), combattant(marin).tache]).toEqual([16 - dr, 1, undefined]);
      franchirLeRound(banc, [COQUE]);
      lancerLeRoundDu(banc);
      expect([pions(EAU), pions(LOURD)]).toEqual([16 - dr, 0]);
    });

    it('un DR nul n’ôte rien ; la cale vidée rend le navire léger dans le geste', () => {
      porter([pion(EAU, 1), pion(LOURD)]);
      ecoper(10);
      const p = get().pendingCascade!;
      jeter(Math.floor(p.participants[p.cursor].target! / 10) * 10);
      expect([pions(EAU), pions(LOURD)]).toEqual([1, 1]);
      ecoper(10);
      jeter(1);
      expect([pions(EAU), pions(LOURD)]).toEqual([0, 0]);
    });

    it('toute autre Action rompt le compte des Rounds', () => {
      porter([pion(EAU, 16), pion(BRASIER, 9)]);
      ecoper(4);
      donnerUnTourNeuf(banc, COQUE, { crewActed: {} });
      secourir(marin, BRASIER, 100);
      expect(combattant(marin).tache).toBeUndefined();
      ecoper(1);
      expect(combattant(marin).tache).toEqual({ etat: EAU, rounds: 1 });
    });
  });

  it('l’IA engage un marin de sa coque qui brûle, et laisse les débris (MDG 68 l.24)', () => {
    porter([pion(FILETS), pion(BRASIER, 9)], 'coque-ennemie');
    deDeCombat(1);
    let engages: string[] | undefined;
    banc.subscribe(({ battle }) => { engages ??= battle?.crewActed?.['coque-ennemie']; });
    jouerLeTourDeLIA(banc, COQUE, 'coque-ennemie');
    expect(pions(BRASIER, 'coque-ennemie')).toBeLessThan(9);
    expect(coque('coque-ennemie').conditions).toContainEqual(expect.objectContaining({ id: FILETS, value: 1 }));
    expect(engages).toEqual(['gabier']);
  });
});

describe('à pied, sur un chariot dont l’État d’un autre livre demande une autre Compétence (EtatData.recover)', () => {
  const [marin, autre] = HEROS.map((h) => h.id);
  beforeEach(() => { ouvrir(2, CHARIOT, [marin]); });

  it('le membre d’équipage paie l’Action de son tour ; qui n’est pas à bord n’a pas l’offre', () => {
    combattre(marin);
    porter([pion(ESSIEU, 9)]);
    expect(offres()).toEqual([[marin, ESSIEU, true]]);
    const dr = secourir(marin, ESSIEU, 1);
    expect([pions(ESSIEU), get().battle!.acted, get().battle!.crewActed]).toEqual([9 - 1 - dr, true, {}]);
    donnerUnTourNeuf(banc, autre);
    expect(offres()).toEqual([]);
  });

  it('le marin de l’IA éteint son véhicule à son tour (MDG 68 l.24)', () => {
    combattre(marin);
    porter([pion(BRASIER, 9)], 'coque-ennemie');
    deDeCombat(1);
    jouerLeTourDeLIA(banc, marin, 'gabier');
    expect(pions(BRASIER, 'coque-ennemie')).toBeLessThan(9);
  });
});

const embarquer = () => set({ travelPlan: { ...garanti(planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER), MER.id, 'traversée'), orders: { cadence: 'jourParJour' } } });

it('en mer, chaque marin teste sur le pont, sous les Précipitations du jour (MDG 63 l.26)', () => {
  ouvrir(4, NEF);
  embarquer();
  const plan = get().travelPlan!;
  set({ travelPlan: { ...plan, sea: { ...plan.sea!, weather: { ...plan.sea!.weather!, precipitations: 'tres-abondantes' } } } });
  porter([pion(BRASIER)]);
  runSeaDay(get, set);
  const p = get().pendingCascade!;
  expect(p.participants[p.cursor].participants?.map((r) => r.mods?.filter(({ value }) => value < 0).length)).toEqual([1, 1]);
});

describe.each([
  ['en mer', embarquer, () => runSeaDay(get, set)],
  ['au fleuve', () => set({ travelPlan: { ...garanti(planDeDescente(get, FLEUVE.id, lieuDeTest('A'), lieuDeTest('B'), FLEUVE, 'barge-fluviale'), FLEUVE.id, 'descente'), orders: { cadence: 'jourParJour' } } }), () => runRiverDays(get, set)],
] as const)('%s, l’équipage secourt sa coque avant le reste du jour (MDG 68 l.24, MDG 70 l.21-25 ; MSRC 29 l.59)', (_ou, partir, jour) => {
  beforeEach(() => { ouvrir(4, NEF); partir(); });
  const courante = () => { const p = get().pendingCascade; return p?.participants[p.cursor]; };
  const secours = () => courante()?.kind === 'liberation';

  it('l’incendie s’éteint Round après Round, chaque marin son Test, puis le trajet reprend', () => {
    porter([pion(BRASIER, 3)]);
    const blessures = coque().wounds.current;
    const depuis = get().gameTime;
    jour();
    expect([courante()?.kind, courante()?.participants?.map((r) => r.id)]).toEqual(['liberation', get().party.map((h) => h.id)]);
    jeter(100);
    expect(secours()).toBe(true);
    expect([pions(BRASIER), coque().wounds.current]).toEqual([3, blessures - 3]);
    jeter(1);
    expect([pions(BRASIER), get().vessel!.conditions]).toEqual([0, undefined]);
    expect(get().gameTime - depuis).toBeCloseTo(2 * TIME_COST.combatRound);
    expect([courante() !== undefined, secours()]).toEqual([true, false]);
  });

  it('le Test que le Round écoulé ouvre passe avant la manche suivante, qui l’attend (#4987)', () => {
    porter([pion(BRASIER, 3)]);
    jour();
    const rien = { kind: 'sequence' as const, etapes: [] };
    set({ scheduledEffects: [{ executeAt: get().gameTime + TIME_COST.combatRound, flow: { kind: 'test', test: { characteristic: 'force' }, reussite: rien, echec: rien } }] });
    jeter(100);
    expect(courante()?.kind).toBe('testDeScene');
    jeter(100);
    expect([secours(), pions(BRASIER)]).toEqual([true, 3]);
  });

  it('la sauvegarde relit l’étape ouverte, l’État et son cumul à l’identique', () => {
    porter([pion(BRASIER, 3), pion(FILETS, 1, { drCumule: 4 })]);
    jour();
    const garde = structuredClone([get().pendingCascade, coque().conditions]);
    const save = sauverLeBanc(banc);
    set({ travelPlan: null, pendingCascade: null });
    chargerSurLeBanc(banc, save);
    banc.recomposer(CAT);
    expect([get().pendingCascade, coque().conditions]).toEqual(garde);
    jeter(1);
    expect(coque().conditions).toEqual([expect.objectContaining({ id: FILETS, drCumule: 4 })]);
  });

  it('l’eau s’écope après dix Rounds, que l’horloge compte', () => {
    porter([pion(EAU, 1), pion(LOURD)]);
    const depuis = get().gameTime;
    jour();
    expect(secours()).toBe(true);
    jeter(1);
    expect(get().gameTime - depuis).toBeCloseTo(10 * TIME_COST.combatRound);
    expect(coque().conditions).toEqual([]);
  });

  it('un État qui ne presse pas ne passe pas avant la journée : un Test par jour, à la fin', () => {
    porter([pion(FILETS)]);
    jour();
    expect(secours()).toBe(false);
    const jouees: CascadeStep[] = [];
    for (let i = 0; i < 80 && get().pendingCascade && !jouees.some((e) => e.kind === 'liberation'); i++) {
      const cur = courante()!;
      if (cur.kind === 'liberation') expect(cur.extendedDrTarget).toBe(10);
      jouees.push(cur);
      avanceEtapeCascade(get);
    }
    expect(jouees[jouees.length - 1]?.kind).toBe('liberation');
  });

  it('quand nul ne sait tenter son Test, la journée se joue sous l’État', () => {
    porter([pion(BRECHE)]);
    jour();
    expect([courante() !== undefined, secours(), pions(BRECHE)]).toEqual([true, false, 1]);
  });

  it('la coque qui sombre clôt la traversée, et tout le bord nage (MDG 70 l.23 ; MSRC 28 l.24, MSRC 29 l.59)', () => {
    porter([pion(VOIE)]);
    jour();
    jeter(100);
    expect([get().travelPlan, get().vessel]).toEqual([null, null]);
    expect(get().pendingCascade?.participants.map(({ kind, actorId }) => ({ kind, actorId }))).toEqual(get().party.map(({ id }) => ({ kind: 'naufrageNatation', actorId: id })));
  });
});
