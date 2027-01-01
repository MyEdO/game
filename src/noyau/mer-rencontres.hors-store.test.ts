/** Les rencontres en mer : embuscade ancrée et navire hostile. */
import { refDuDegre } from '../engine/ciel';
import type { CielEcrit } from '../data/schemas/grammaire/valeurs/meteo';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees } from './banc.testkit';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { embuscadeDuLarge, openAuthoredSeaAmbush } from './voyageEnMer/abordage';
import { runSeaDay } from './voyageEnMer/journee';
import type { SeaVoyageState } from './voyageEnMer/etat';
import { seedBattleRng } from './battleRng';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { avecRencontres, type AuthoredEnemy } from './monde/encounterAuthoring';
import { type Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import type { CascadeStep } from './pendings/cascade';
import { resolveVesselWeek } from './conseilDeBord';
import { navireVise } from './navireOps';
import { applierDe } from './cascade';
import { toutResoudre } from './piloteDeCascade';
import { stepInteraction } from './interactionDEtape';
import { minutesParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { checkBattleOver } from './combat/finDeCombat';
import type { CampaignVessel } from './etat';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { faitsDe, type FaitApplique } from '../engine/faits';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { planEnMer, tenirLeConseil } from './aubeDeVoyage.testkit';
import { moralDe, moralDeTest } from '../engine/moralDeTest.testkit';
import {
  freshState,
  get,
  set,
  banc,
  troisHeros,
  stepCascade,
  estLaMeteo,
  estMancheEnMer,
  etatDuPeril,
  poserLaRegle,
  poserLeBancDeMer,
} from '../voyageEnMer.testkit';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeMer();

describe('Embuscade maritime AUTHORÉE à ancrage déterministe — #212', () => {
  const abordageMap: WorldMap = {
    id: 'm', label: 'Mer des Griffes',
    places: [
      { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
      { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est', ambush: { scene: { id: 'ls-abordage' }, encounter: 'enc-abordage', at: 0.5 } }],
  };

  function portScene(id: string, nom: string): Scene {
    const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = nom; return s;
  }
  function abordageScene(surprise?: 'groupe' | 'ennemis'): Scene {
    const s = emptyScene('scene-test', 10, 10); s.id = 'ls-abordage'; s.label = 'Abordage';
    return avecRencontres(s, [{
      id: 'enc-abordage',
      surprise,
      enemies: [{ statblock: { type: 'statblock', label: 'Écumeur', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }],
    }]);
  }
  function freshAmbush(worldMap: WorldMap = abordageMap, scene = abordageScene()) {
    seedBattleRng(1); // RNG semé : le jour joué directement à l'étape 'equipage-embuscade' ne tire AUCUN événement de bord
    set({
      party: troisHeros(), battle: null, travelPlan: null, travelRecap: null,
      pendingRest: null, pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] }, journal: [],
    } as never);
    get().chargerLeProjet({ scenes: [portScene('port-a', 'Port A'), portScene('port-b', 'Port B'), scene], entryId: 'port-a', worldMap, projet: null });
    set({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] } } as never); // lancerLaScene remet le vessel de campagne — repose-le
  }

  /** Deux coques séparées de `ecartEnCases` cases de bord à bord, la première en x = 1. */
  function abordageAvecCoques(ecartEnCases: number, metresPerTile = 1, alliees: AuthoredEnemy[] = [
    { vehicule: { id: 'cogue' }, camp: 'groupe', navireDeCampagne: true, pos: { x: 1, y: 5 } },
  ]) {
    const scene = emptyScene('ls-abordage', ecartEnCases + 10, 10);
    scene.metresPerTile = metresPerTile;
    return avecRencontres(scene, [{
      id: 'enc-abordage',
      enemies: [...alliees, { vehicule: { id: 'cogue' }, pos: { x: 1 + (COTE_DE_LA_COGUE - 1) + ecartEnCases, y: 5 } }],
    }]);
  }

  const COTE_DE_LA_COGUE = 3;

  function jourDAbordageAvecVisibilite(visibilite: NonNullable<CielEcrit['visibilite']>['id'], scene = abordageScene()) {
    freshAmbush(abordageMap, scene);
    set({ vessel: {
      ...get().vessel!,
      meteosImposees: [{ label: 'Visibilité du banc', jusqua: get().gameTime + MINUTES_PER_DAY, meteo: { visibilite: { id: visibilite } } }],
    } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, kmDone: 280 } });
    runSeaDay(get, set);
    for (let i = 0; i < 30; i++) {
      const p = get().pendingCascade;
      const step = p?.participants[p.cursor];
      if (!step || step.kind === 'equipage-embuscade') break;
      avanceEtapeCascade(get, () => 29);
    }
    const p = get().pendingCascade!;
    const step = p.participants[p.cursor];
    expect(step.kind).toBe('equipage-embuscade');
    avanceEtapeCascade(get, () => 29);
    const joue = get().suspendedCascades.flatMap((suite) => suite.participants).find((st) => st.id === step.id);
    expect(get().battle).toBeTruthy();
    return { mods: step.meta?.aggregateDRMods ?? [], dr: joue!.result!.sl, rangs: joue!.participants!.map((part) => part.result) };
  }

  // MDG 63 l.74-83 ; MDG 73 l.25-30
  it.each([
    ['brume', 20, 'Brume', -1],
    ['brouillard', 10, 'Brouillard', -2],
    ['puree-de-pois', 5, 'Purée de pois', -3],
  ] as const)('%s : la Vigie teste à %s m et un mètre plus loin, à l’ouverture préparée', (visibilite, seuil, label, value) => {
    const auSeuil = jourDAbordageAvecVisibilite(visibilite, abordageAvecCoques(seuil));
    const auDela = jourDAbordageAvecVisibilite(visibilite, abordageAvecCoques(seuil + 1));
    const degage = jourDAbordageAvecVisibilite('degage', abordageAvecCoques(seuil + 1));
    expect(auSeuil).toEqual(degage);
    expect(auDela.rangs).toEqual(degage.rangs);
    expect(auDela.dr).toBe(degage.dr + value);
    expect(auDela.mods).toEqual([{ label, dr: value, famille: 'circonstance', ref: refDuDegre('visibilite', visibilite) }]);
  });

  it('Brouillard à 20 m de la coque d’embarquement malgré une autre coque déclarée à 10 m', () => {
    const rencontre = () => abordageAvecCoques(4, 5, [
      { label: 'Coque de la Vigie', vehicule: { id: 'cogue' }, camp: 'groupe', pos: { x: 1, y: 5 } },
      { label: 'Autre coque', vehicule: { id: 'langskip' }, camp: 'groupe', navireDeCampagne: true, pos: { x: 3, y: 5 } },
    ]);
    const degage = jourDAbordageAvecVisibilite('degage', rencontre());
    const brouillard = jourDAbordageAvecVisibilite('brouillard', rencontre());
    const coque = get().battle!.combatants.find((c) => c.label === 'Coque de la Vigie');
    expect(coque?.crewIds).toEqual(expect.arrayContaining(get().party.map((h) => h.id)));
    expect(brouillard.dr).toBe(degage.dr - 2);
    expect(brouillard.mods).toEqual([{ label: 'Brouillard', dr: -2, famille: 'circonstance', ref: refDuDegre('visibilite', 'brouillard') }]);
  });

  it('le repérage lit la coque hostile et la désignée dans le catalogue du voyage', () => {
    const ship = { crew: 1, longueurM: 6, capacity: 1, traits: [] };
    const propulsions = [{ propulsion: { id: 'avirons' as const }, m: 2, crew: 1 }];
    const hostile = { ...vehiculeDuLivreDeTest('hostile-du-reperage'), manoeuvre: 0, ship, propulsions };
    const repli = { ...vehiculeDuLivreDeTest('allie-du-reperage'), manoeuvre: 0, ship, propulsions };
    const designee = vehiculeDuLivreDeTest('cogue');
    const origine = get().catalogue;
    const catA = catalogueDeTest({
      'books.json': [{ id: 'livre-du-navire-de-test', type: 'books', label: 'Livre du repérage', abbr: 'VIG', langue: 'VF', folder: null }],
      'vehicles.json': [hostile, repli, { ...designee, ship, propulsions }],
      'propulsions.json': origine['propulsions.json'],
      'voies-de-deplacement.json': origine['voies-de-deplacement.json'],
      'skills.json': origine['skills.json'],
      'crew-roles.json': origine['crew-roles.json'],
      'crew-test-types.json': origine['crew-test-types.json'],
      'crew-morale.json': origine['crew-morale.json'],
      'weather.json': origine['weather.json'],
      'sea-navigation.json': origine['sea-navigation.json'],
      'tables.json': origine['tables.json'],
      'sea-cargo.json': origine['sea-cargo.json'],
      'sizes.json': origine['sizes.json'],
      'ship-construction.json': origine['ship-construction.json'],
      'stakes.json': origine['stakes.json'],
      'reglesOptionnelles.json': [
        ...REGLES_DES_FLUX,
        ...origine['reglesOptionnelles.json'].filter(({ id }) => [
          'mer-voguer-de-nuit', 'mer-survitesse-tests-par-jour', 'mer-salissures-difficulte',
          'mer-carte-orientation-dr', 'mer-retards-de-cap-cumules', 'mer-reparation-temporaire-difficulte', 'mer-reparation-temporaire-reparation-difficulte',
        ].some((requise) => requise === id)),
      ],
    });
    const catB = catalogueDeTest({ ...livreDe(catA), 'vehicles.json': [hostile, repli, { ...designee, ship, propulsions, hull: undefined }] });
    const scene = avecRencontres({ ...emptyScene('ls-abordage', 19, 10), metresPerTile: 1 }, [{
      id: 'enc-abordage', enemies: [
        { vehicule: { id: repli.id }, camp: 'groupe', pos: { x: 3, y: 5 } },
        { vehicule: { id: designee.id }, camp: 'groupe', navireDeCampagne: true, pos: { x: 2, y: 5 } },
        { vehicule: { id: hostile.id }, pos: { x: 15, y: 5 } },
      ],
    }]);
    for (const catalogue of [catA, catB, catA]) {
      freshAmbush(abordageMap, scene);
      set({ vessel: {
        ...get().vessel!, crew: [],
        meteosImposees: [{ label: 'Brouillard du banc', jusqua: get().gameTime + MINUTES_PER_DAY, meteo: { visibilite: { id: 'brouillard' } } }],
      } });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, kmDone: 280 } });
      const getDuVoyage = () => ({ ...get(), catalogue });
      const progression: CascadeStep = {
        id: 'equipage-progression', kind: 'equipage-progression', label: fixtureText('Progression'),
        result: { roll: 30, target: 40, sl: drFixe(1), success: verdictFixe(true) },
      };
      const sortie = applierDe('equipage-progression')!(getDuVoyage, set, progression, undefined, { steps: [], index: 0 });
      const vigie = sortie?.insert?.find((st) => st.kind === 'equipage-embuscade');
      expect(vigie).toBeDefined();
      expect(vigie!.meta?.aggregateDRMods ?? []).toEqual(catalogue === catA
        ? [{ label: 'Brouillard', dr: -2, famille: 'circonstance', ref: refDuDegre('visibilite', 'brouillard') }]
        : []);
    }
  });

  it('sans coque hostile authorée, l’ancrage de route ne devient pas une distance de repérage', () => {
    const degage = jourDAbordageAvecVisibilite('degage');
    expect(jourDAbordageAvecVisibilite('brouillard')).toEqual(degage);
    expect(degage.mods).toEqual([]);
  });

  it.each([
    { reussi: true, surprise: false },
    { reussi: false, surprise: true },
  ])('l’étape d’embuscade ouvre l’abordage authoré ; réussie $reussi → Test de Surprise $surprise (MDG 72 l.50)', ({ reussi, surprise }) => {
    freshAmbush(abordageMap, abordageScene('groupe'));
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0])! });
    const etape: CascadeStep = { id: 'equipage-embuscade', kind: 'equipage-embuscade', label: fixtureText('equipage-embuscade'), result: { roll: 0, target: 0, sl: drFixe(reussi ? 1 : -1), success: verdictFixe(reussi) } };
    applierDe('equipage-embuscade')!(get, set, etape, undefined, { steps: [], index: 0 });
    expect(get().scene!.id).toBe('ls-abordage');
    expect(get().battle).not.toBeNull();
    const enjeuSurprise = combatStakeRef('embuscade-reperer', undefined, get().catalogue);
    const enjeux = get().pendingCascade?.participants.map((p) => p.stake) ?? [];
    if (surprise) expect(enjeux).toContainEqual(enjeuSurprise);
    else expect(enjeux).not.toContainEqual(enjeuSurprise);
  });

  it('hors du tour de campagne, une rencontre qui attend un adversaire n’ouvre rien en mer (MyEdO/game#8024)', () => {
    const nommee = abordageScene();
    const enAttente: Scene = { ...nommee, entryPoints: { adverse: { x: 5, y: 5 } }, entities: [], encounters: [{ id: 'enc-abordage', members: [], adversaire: { id: 'adverse' } }] };
    const [route] = abordageMap.routes;
    freshAmbush();
    expect([embuscadeDuLarge({}, route), embuscadeDuLarge({ ambushFired: true }, route)]).toEqual([route.ambush, undefined]);
    freshAmbush(abordageMap, enAttente);
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), route)! });
    expect([embuscadeDuLarge({}, route), openAuthoredSeaAmbush(get, set, route), get().battle]).toEqual([undefined, false, null]);
  });

  it('franchissement de l’ancrage (kmDone ≥ at × km) → Test de Perception PUIS abordage, une seule fois — la cascade-jour SURVIT au combat (#284/#275)', () => {
    freshAmbush();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
    // Ancrage = 0.5 × 550 = 275 milles. On force `sea.crisis`-like via une progression déjà proche de l'ancrage :
    // kmDone 270, une progression du jour d'~20 milles franchit l'ancrage (290 ≥ 275).
    set({ travelPlan: { ...plan, kmDone: 270 } } as never);
    runSeaDay(get, set);
    // Déroule la cascade jusqu'à l'étape 'equipage-embuscade'.
    let guard = 0;
    while (get().pendingCascade && get().pendingCascade!.participants[get().pendingCascade!.cursor]?.kind !== 'equipage-embuscade' && guard++ < 30) stepCascade();
    const casc = get().pendingCascade;
    expect(casc).toBeTruthy();
    const embuscadeStep = casc!.participants[casc!.cursor];
    expect(embuscadeStep?.kind).toBe('equipage-embuscade'); // Test de Perception influençable (patron terrestre « Attaqués ! »)
    stepCascade(); // valide l'étape 'equipage-embuscade' → ouvre l'abordage (lancerLeCombat)
    expect(get().travelPlan!.sea!.ambushFired).toBe(true);
    expect(get().travelPlan!.interrupted).toBe(true);
    expect(get().battle).toBeTruthy(); // abordage ouvert par la couture partagée
    expect(get().scene!.id).toBe('ls-abordage');
    // La cascade-jour a été SUSPENDUE (pas perdue) : ses étapes restantes (Orientation/Extermination/
    // Entretien) vivent dans la pile, prêtes à reprendre au teardown de combat (#275 Ronde 2 cran 3).
    expect(get().pendingCascade).toBeNull(); // le slot est libre pour les cascades DU combat
    expect(get().suspendedCascades.length).toBe(1);
    expect(get().suspendedCascades[0].purpose).toBe('travelDay');
  });

  it('reprise après COMBAT ne double PAS l\'écran de victoire (décision ii, #275 Ronde 2 cran 3) : victoire d\'abord, cascade-jour ENSUITE', () => {
    freshAmbush();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, kmDone: 270 } } as never);
    runSeaDay(get, set);
    let guard = 0;
    while (get().pendingCascade && get().pendingCascade!.participants[get().pendingCascade!.cursor]?.kind !== 'equipage-embuscade' && guard++ < 30) stepCascade();
    stepCascade(); // valide 'equipage-embuscade' → ouvre l'abordage (lancerLeCombat), suspend la cascade-jour
    expect(get().battle).toBeTruthy();
    expect(get().suspendedCascades.length).toBe(1);

    // Victoire du combat (raccourci de test — la résolution d'attaque RÉELLE est couverte ailleurs) :
    // l'ennemi tombe, `checkBattleOver` pose `over:'victoire'` + `pendingVictory`.
    const battle = get().battle!;
    for (const c of battle.combatants) if (c.camp === 'ennemis') c.dead = true;
    set({ battle: { ...battle } });
    checkBattleOver(get, set);
    expect(get().pendingVictory).toBeTruthy();
    expect(get().battle?.over?.groupe).toBe('victoire');
    // AVANT la sortie de la victoire : la cascade-jour reste SUSPENDUE — l'écran de victoire passe devant.
    expect(get().pendingCascade).toBeNull();
    expect(get().suspendedCascades.length).toBe(1);

    get().fenetreFermer('victoire');
    // APRÈS la sortie de la victoire : elle s'efface ET la cascade-jour REPREND (teardown de combat,
    // couture universelle `resumeSuspendedCascade`).
    expect(get().pendingVictory).toBeNull();
    expect(get().battle).toBeNull();
    expect(get().suspendedCascades.length).toBe(0);
    expect(get().pendingCascade).toBeTruthy();
    expect(get().pendingCascade!.purpose).toBe('travelDay');
  });

  /** Entrées du jour clos de la traversée COMMANDÉE ci-dessous, sous la météo posée du plan (#3935). */
  const JOUR_CLOS_RELEVE = [
    { id: 'mer-equipage-progression-0-sorcier-de-test-0', actorId: 'sorcier-de-test', label: 'Capitaine', essentiel: true, icon: 'voyage/ancre', d: { label: 'Commandement', base: 34, modifier: 0, target: 34, roll: 1, success: verdictFixe(true), sl: drFixe(3), difficulty: 'intermediaire' }, tone: 'reussite', group: 'Tests de Navigation pour la progression du bateau', stake: { key: { dataset: 'voyage', kind: 'equipage-progression' } } },
    { id: 'mer-equipage-embuscade-0-sorcier-de-test-0', actorId: 'sorcier-de-test', label: 'Vigie', essentiel: true, icon: 'voyage/ancre', d: { label: 'Perception', base: 37, modifier: 0, target: 37, roll: 53, success: verdictFixe(false), sl: drFixe(-2), difficulty: 'intermediaire' }, tone: 'echec', group: 'Tests de Perception', stake: { key: { dataset: 'voyage', kind: 'equipage-embuscade' } } },
    { id: 'mer-equipage-orientation-0-sorcier-de-test-0', actorId: 'sorcier-de-test', label: 'Capitaine', icon: 'voyage/ancre', d: { label: 'Commandement', base: 34, modifier: 0, target: 34, roll: 99, success: verdictFixe(false), sl: drFixe(-6), difficulty: 'intermediaire' }, tone: 'echec', group: 'Tests d\'Orientation', stake: { key: { dataset: 'voyage', kind: 'equipage-orientation' } } },
  ];

  /**
   * TRAVERSÉE SOUS ORDRES (#1595) : l'embuscade ancrée n'exclut pas le jour du pilote immédiat. Le combat
   * qu'elle ouvre en plein vol parque la journée ENTIÈRE derrière lui ; le combat clos, le même pilote
   * reprend SANS fenêtre, et la clôture du jour se joue une fois. Le compte rendu du trajet porte les bandes
   * dès leur commit : celles d'avant l'embuscade à l'arrêt, puis le jour clos les garde toutes, chacune avec son
   * résumé DR au journal et aux lignes du jour.
   */
  it('traversée COMMANDÉE : routine sans fenêtre ; au franchissement, l’abordage parque le jour, qui reprend après la victoire et se clôt une fois, PV complet', () => {
    freshAmbush();
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'commande' })! } as never);
    runSeaDay(get, set);
    expect(get().pendingCascade, 'le jour de routine a ouvert une fenêtre').toBeNull();
    expect(get().battle).toBeNull();
    expect(get().travelPlan!.sea!.daysAtSea, 'le jour de routine ne s’est pas clos').toBe(1);

    freshAmbush();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'commande' })!;
    set({ travelPlan: { ...plan, kmDone: 270 } } as never);
    runSeaDay(get, set);
    expect(get().battle, 'l’embuscade n’a pas ouvert son combat').toBeTruthy();
    expect(get().pendingCascade, 'le jour s’est ouvert en fenêtre').toBeNull();
    const [parque] = get().suspendedCascades;
    expect(parque?.piloteImmediat, 'le jour parqué a perdu son contexte de lancement').toEqual({ rowSurface: 'pv', arret: 'ordres' });
    const joues = parque.participants.slice(0, parque.cursor);
    expect(joues.map((x) => x.kind)).toEqual(expect.arrayContaining(['equipage-progression', 'equipage-embuscade']));
    const resumesDR = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'testDEquipage');
    expect(get().travelPlan!.procesVerbal!.map((e) => e.id), 'à l’arrêt, le compte rendu du trajet ne porte pas les bandes déjà jouées, et elles seules').toEqual([
      'mer-equipage-progression-0-sorcier-de-test-0', 'mer-equipage-embuscade-0-sorcier-de-test-0',
    ]);
    expect(resumesDR(get().journal), 'à l’arrêt, une bande jouée n’a pas son résumé DR au journal').toHaveLength(2);
    expect(resumesDR(get().travelPlan!.sea!.lines), 'à l’arrêt, une bande jouée n’a pas son résumé DR aux lignes du jour').toEqual(resumesDR(get().journal));

    const battle = get().battle!;
    for (const c of battle.combatants) if (c.camp === 'ennemis') c.dead = true;
    set({ battle: { ...battle } });
    checkBattleOver(get, set);
    get().fenetreFermer('victoire');

    expect(get().pendingCascade, 'la reprise après la victoire a rouvert une fenêtre').toBeNull();
    expect(get().suspendedCascades).toEqual([]);
    expect(get().travelPlan!.sea!.daysAtSea, 'la clôture du jour ne s’est pas jouée une fois').toBe(1);
    expect(get().travelPlan!.log, 'la clôture du jour ne s’est pas jouée une fois').toHaveLength(1);
    const jourClos = get().travelPlan!.log!.slice(-1)[0]!;
    const [mer, equipage] = [true, false].map((s) => jourClos.entries!.filter((e) => !!e.id?.startsWith('mer-mer-') === s));
    expect(mer.map((e) => [e.actorId, e.group]), 'le mal de mer du premier jour se rend au compte rendu, une rangée par héros')
      .toEqual(get().party.map((h) => [h.id, 'Mal de mer du premier voyage']));
    expect(equipage, 'le jour clos ne garde pas les rangées d’avant le combat puis celles du reste, chacune une fois, telles qu’à la base').toEqual(JOUR_CLOS_RELEVE);
    expect(get().travelPlan!.procesVerbal ?? [], 'le jour clos n’a pas emporté le compte rendu du trajet').toEqual([]);
    const auJournal = resumesDR(get().journal);
    expect(auJournal, 'un Test d’équipage n’a pas son résumé DR au journal').toHaveLength(new Set(equipage.map((e) => e.group)).size);
    expect(new Set(auJournal.map((e) => JSON.stringify(e))).size, 'un résumé DR est écrit deux fois au journal').toBe(auJournal.length);
    expect(resumesDR(jourClos.lines.map((l) => l.entree)), 'un Test d’équipage n’a pas son résumé DR aux lignes du jour clos, une fois').toEqual(auJournal);
    for (const e of jourClos.entries!) {
      const de = `${e.d!.roll}/${e.d!.target}`;
      expect(get().journal.filter((l) => texteRedige(l).includes(de)), `le dé d’une bande au compte rendu est redit au journal (${e.id}, ${de})`).toEqual([]);
    }
  });

  it('route SANS embuscade authorée → le franchissement ne déclenche rien', () => {
    const noAmbush: WorldMap = { ...abordageMap, routes: [{ ...abordageMap.routes[0], ambush: undefined }] };
    freshAmbush(noAmbush);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), noAmbush.routes[0])!;
    set({ travelPlan: { ...plan, kmDone: 270 } } as never);
    runSeaDay(get, set);
    let guard = 0;
    while (get().pendingCascade && guard++ < 30) {
      const casc = get().pendingCascade!;
      if (casc.participants[casc.cursor]?.kind === 'equipage-embuscade') break;
      stepCascade();
    }
    expect(get().travelPlan?.sea?.ambushFired).toBeFalsy();
    expect(get().battle).toBeNull();
  });

  /**
   * #4075 M-I4 : la construction d'un jour de mer n'ouvre rien. Sans titulaire (rôles épinglés, `shipCrew`),
   * l'embuscade et la manche de crise sont des étapes du jour, ouvertes par leur applier sous le pilote du jour :
   * le jour interrompu attend en pile derrière le combat, il est annoncé, décompté et bâti une fois.
   */
  describe('abordage d’une étape du jour : le jour attend sous le combat et se dénoue une fois (#4075)', () => {
    type Soir = { jour: number; log: number; meteo: number; cpt: number | undefined };
    /** Les entrées écrites au journal depuis l'ouverture du banc, et le rang de la dernière vue au soir précédent. */
    let ecrites: EntreeDuJournal[] = [];
    let vues = 0;
    beforeEach(() => { ecrites = capterLesEntrees(banc); vues = 0; });
    const ancreA = (at: number): WorldMap => ({ ...abordageMap, routes: [{ ...abordageMap.routes[0], ambush: { scene: { id: 'ls-abordage' }, encounter: 'enc-abordage', at } }] });
    /** Le groupe aux rôles ÉPINGLÉS, le plan posé (compteur d'événement de bord à 3). */
    function monter(roles: string[], { cadence = 'jourParJour', kmDone = 270, at = 0.5, sea = {}, echoue }: { cadence?: 'jourParJour' | 'commande'; kmDone?: number; at?: number; sea?: Partial<SeaVoyageState>; echoue?: string } = {}) {
      const map = ancreA(at);
      freshAmbush(map);
      set({ party: get().party.map((h, i) => ({ ...h, shipRole: roles[i] })) } as never);
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), map.routes[0], { cadence })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 3 }, travelPlan: { ...plan, kmDone, sea: { ...plan.sea!, ...sea } } });
      if (echoue) etatDuPeril('echoue', echoue);
    }
    function gagner() {
      const b = get().battle!;
      set({ pendingRoundStart: null, battle: { ...b, combatants: b.combatants.map((c) => (c.camp === 'ennemis' ? { ...c, dead: true } : c)) } } as never);
      checkBattleOver(get, set);
      get().fenetreFermer('victoire');
      banc.reprendreTout();
    }
    /** Joue comme le joueur jusqu'au `n`-ième soir : étapes, victoire, repos, « Reprendre » quand la carte l'offre. */
    function jusquAuSoir(n: number): { soirs: Soir[]; combats: number } {
      const soirs: Soir[] = [];
      let combats = 0;
      for (let i = 0; i < 3000 && get().travelPlan && soirs.length < n; i++) {
        if (get().battle) { combats++; gagner(); continue; }
        if (get().pendingCascade) avanceEtapeCascade(get);
        else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
        else if (get().pendingRest) {
          const p = get().travelPlan!;
          const meteo = ecrites.slice(vues).filter(estLaMeteo).length;
          vues = ecrites.length;
          soirs.push({ jour: p.sea!.daysAtSea, log: p.log?.length ?? 0, meteo, cpt: get().vessel!.daysToEvent });
          if (soirs.length < n) get().fenetreValider('repos');
        } else if (get().pendingCouncil) tenirLeConseil(get);
        else if (get().travelPlan!.interrupted) get().reprendreLeVoyage();
        else break;
        banc.reprendreTout();
      }
      return { soirs, combats };
    }
    /** Au combat : le slot libre, le jour seul en pile, aucune halte ni journée comptée. */
    function leJourAttendSousLeCombat(cas: string) {
      expect(get().battle, `l’abordage est ouvert (${cas})`).toBeTruthy();
      expect(get().pendingCascade, `aucune séquence au slot sous le combat, fin de jour comprise (${cas})`).toBeNull();
      expect(get().suspendedCascades.map((c) => c.purpose), `le jour attend en pile (${cas})`).toEqual(['travelDay']);
      expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous le combat (${cas})`).toBe(0);
      expect(get().pendingRest, `aucune halte sous le combat (${cas})`).toBeNull();
    }

    const crise = { kind: 'poursuite', label: 'Pirates', distance: -50, escapeAt: 10, foeM: 6, foeTest: { id: 'voile' }, foeSkill: 50 } as const;
    for (const cadence of ['jourParJour', 'commande'] as const) it.each([
      { cas: 'B, aucun PJ au rôle de la Progression (repos ×3), embuscade ancrée', roles: ['repos', 'repos', 'repos'], opts: {} },
      { cas: 'B, aucun PJ au rôle de la Progression (artilleur, chirurgien, cuisinier), embuscade ancrée', roles: ['artilleur', 'chirurgien', 'cuisinier'], opts: {} },
      { cas: 'B2, échoué, embuscade ancrée sans vigie', roles: ['artilleur', 'chirurgien', 'cuisinier'], opts: { kmDone: 280, echoue: 'rocher' } },
      { cas: 'C, Poursuite « rattrapé » sans titulaire', roles: ['vigie', 'artilleur', 'chirurgien'], opts: { kmDone: 10, at: 1, sea: { crisis: crise } } },
    ])(`$cas (${cadence}) : le jour de l’abordage est annoncé, décompté, bâti et compté une fois ; l’événement de bord tombe au jour du livre`, ({ roles, opts }) => {
      monter(roles, { ...opts, cadence });
      runSeaDay(get, set);
      banc.reprendreTout();
      const { soirs, combats } = jusquAuSoir(3);
      expect(combats, 'un seul abordage').toBe(1);
      expect(soirs.slice(0, 2), 'une « Météo du jour » et un décompte par jour, chaque jour compté une fois').toEqual([
        { jour: 1, log: 1, meteo: 1, cpt: 2 },
        { jour: 2, log: 2, meteo: 1, cpt: 1 },
      ]);
      expect([soirs[2].jour, soirs[2].log, soirs[2].meteo], 'une météo inscrite au troisième jour, compté une fois').toEqual([3, 3, 1]);
      expect(soirs[2].cpt, 'l’événement de bord du jour 3 a épuisé son délai, le suivant se tire au jour 4 (MDG 79 l.11)').toBeUndefined();
      const recaps = get().travelPlan!.log ?? [];
      expect(recaps.map((d) => d.events?.length ?? 0), 'l’événement de bord appartient au jour 3').toEqual([0, 0, 1]);
      const manches = recaps.flatMap((d) => d.lines ?? []).filter((l) => estMancheEnMer(l.entree));
      expect(manches, 'la manche de crise jouée une fois, au procès-verbal').toHaveLength(opts.sea && 'crisis' in opts.sea ? 1 : 0);
    });

    for (const geste of ['Suivant', 'Tout résoudre'] as const) it.each([
      { cas: 'repli sans vigie après le Dégagement d’un échoué', roles: ['artilleur', 'chirurgien', 'cuisinier'], opts: { kmDone: 280, echoue: 'rocher' } },
      { cas: 'Test de Perception d’équipage après la Progression', roles: ['chansonnier', 'repos', 'repos'], opts: {} },
    ])(`embuscade en DERNIÈRE étape du jour au slot, par « ${geste} » ($cas) : le jour attend sous le combat, puis un seul soir`, ({ cas, roles, opts }) => {
      monter(roles, opts);
      runSeaDay(get, set);
      banc.reprendreTout();
      expect(get().pendingCascade?.purpose, 'prémisse : le jour tient le slot').toBe('travelDay');
      for (let i = 0; i < 50 && get().pendingCascade && !get().battle; i++) {
        const p = get().pendingCascade!;
        const st = p.participants[p.cursor];
        if (geste === 'Tout résoudre' && st && stepInteraction(st) !== 'choix') toutResoudre(get, set); else avanceEtapeCascade(get);
        banc.reprendreTout();
      }
      const [jour] = get().suspendedCascades;
      expect(jour?.participants.slice(-2).map((x) => x.kind), 'prémisse : l’embuscade est la dernière étape du jour avant le secours à la coque').toEqual(['equipage-embuscade', 'liberation']);
      leJourAttendSousLeCombat(cas);
      gagner();
      expect(jusquAuSoir(1).soirs, 'le jour se dénoue une fois').toEqual([{ jour: 1, log: 1, meteo: 1, cpt: 2 }]);
    });

    it.each(['jourParJour', 'commande'] as const)('embuscade sans vigie SEULE étape du jour, sous le pilote immédiat (%s) : le jour attend sous le combat, puis un seul soir', (cadence) => {
      monter(['repos', 'repos', 'repos'], { cadence });
      runSeaDay(get, set);
      banc.reprendreTout();
      expect(get().suspendedCascades[0]?.participants.map((x) => x.kind), 'prémisse : l’embuscade est la seule étape du jour avant le secours à la coque').toEqual(['equipage-embuscade', 'liberation']);
      leJourAttendSousLeCombat(cadence);
      gagner();
      expect(jusquAuSoir(1).soirs, 'le jour se dénoue une fois').toEqual([{ jour: 1, log: 1, meteo: 1, cpt: 2 }]);
    });

    it('après la fuite du moteur, le jour atteint l’embuscade sans vigie et se dénoue une fois', () => {
      freshAmbush();
      const livre = livreDe(get().catalogue);
      banc.recomposer(catalogueDeTest({
        ...livre,
        'critiques-de-coque.json': livre['critiques-de-coque.json']!.map((d) => (d.id !== 'navire-moteur' ? d
          : { ...d, entries: d.entries.filter(({ id }) => id === 'fuite-de-vapeur').map((r) => ({ ...r, min: 1, max: 100 })) })),
      }));
      const [timonier, ...compagnons] = get().party;
      set({
        party: [
          { ...timonier, shipRole: 'timonier', skills: [...(timonier.skills ?? []), { id: 'metier', characteristic: 'intelligence', advances: 10, spec: 'ingenieur' }] },
          ...compagnons.map((h) => ({ ...h, shipRole: 'repos' })),
        ],
        vessel: { ...get().vessel!, upgrades: [{ id: 'propulsion-a-vapeur' }] },
      });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 3 }, travelPlan: { ...plan, kmDone: 275 } });
      runSeaDay(get, set);
      for (let pas = 0; pas < 20 && (get().pendingCascade || get().pendingFateSave); pas++) {
        if (get().pendingFateSave) { get().fenetreChoisir('destin', 'issue', 'survivre'); continue; }
        const p = get().pendingCascade!;
        if (p.participants[p.cursor]?.kind === 'equipage-progression') break;
        stepCascade();
      }
      const jour = get().pendingCascade;
      const progression = jour?.participants[jour.cursor];
      expect(progression?.kind).toBe('equipage-progression');
      expect(progression?.participants?.map((r) => r.id)).toEqual([timonier.id]);
      get().jetLancer('cascadeEnBande', timonier.id);
      get().jetImposerLeResultat('cascadeEnBande', 99, timonier.id);
      get().jetValider('cascade');
      banc.reprendreTout();
      const fuite = avanceJusquAuGenre(get, 'testDeclencheEnBande');
      expect([fuite.participants?.map((r) => r.id), get().battle, get().pendingRest]).toEqual([[timonier.id], null, null]);

      get().affecterAuRoleABord(timonier.id, 'capitaine');
      avanceEtapeCascade(get, () => 1);
      banc.reprendreTout();
      expect(get().scene?.id).toBe('ls-abordage');
      leJourAttendSousLeCombat('vapeur');
      gagner();

      expect(jusquAuSoir(1).soirs).toEqual([{ jour: 1, log: 1, meteo: 1, cpt: 2 }]);
      expect(get().suspendedCascades).toEqual([]);
      expect(get().travelPlan!.log?.[0].lines?.filter((l) => l.entree.sorte === 'critiqueDeNavire').map((l) => l.entree)).toMatchObject([{ critique: { localisation: 'moteur', rangee: { id: 'fuite-de-vapeur' } } }]);
    });

    it.each([
      { kind: 'equipage-embuscade', roles: ['repos', 'repos', 'repos'], opts: {} },
      { kind: 'equipage-poursuite', roles: ['vigie', 'artilleur', 'chirurgien'], opts: { kmDone: 10, at: 1, sea: { crisis: crise } } },
      { kind: 'equipage-tourbillon', roles: ['vigie', 'artilleur', 'chirurgien'], opts: { kmDone: 10, at: 1, sea: { crisis: { kind: 'tourbillon', whirlpoolId: 'maelstrom', need: 999, progress: 0, label: 'Maelström' } as const } } },
    ])('étape du monde sans titulaire ($kind) : titrée par son enjeu, jamais par un Test que personne ne lance', ({ kind, roles, opts }) => {
      monter(roles, opts);
      runSeaDay(get, set);
      banc.reprendreTout();
      const etapes = [get().pendingCascade, ...get().suspendedCascades].flatMap((c) => c?.participants ?? []);
      const etape = etapes.find((e) => e.kind === kind);
      expect(etape?.worldOwner, `prémisse : l’étape ${kind} est portée par le monde`).toBe(true);
      expect(etape?.label).toBe(get().catalogue['stakes.json'].find((e) => e.cascade === 'voyage' && e.id === kind)?.label);
    });
  });
});

describe('Cogue pirate (#327 A5.3) — l’op `navireHostile` PRÉSENTE les 3 choix (couture RÉELLE, re-recette)', () => {
  beforeEach(freshState);

  /** Nomme l’événement de bord `cogue-pirate` d’avance et déroule la résolution RÉELLE du jour
   *  (`runSeaDay` → étape d’événement de bord → op `navireHostile` → `openPirateHail`) — PAS un step
   *  fabriqué : on vérifie que la COUTURE présente bien la cascade de choix (le lot D ne testait que les
   *  appliers, sur un step monté à la main → il passait alors que le joueur ne voyait rien). */
  function forceHail(id = 'cogue-pirate') {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: id } } });
    runSeaDay(get, set);
  }

  it('Langskip skaeling : aucune extorsion (MDG 79 l.62) — fuir ou combattre, jamais se soumettre', () => {
    forceHail('langskip-skaeling');
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(cur.kind).toBe('merPiratesSommation');
    expect(cur.options?.map((o) => o.key)).toEqual(['fuir', 'combattre']);
  });

  it.each([
    ['escaped', 10_000],
    ['caught', -10_000],
  ] as const)('C15 — la Poursuite en mer s’ouvre à mi-Distance de l’évasion, puis se clôt `%s` (#7051)', (issue, distance) => {
    forceHail();
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'fuir', cur.id);
    get().jetValider('cascade');
    const plan = get().travelPlan!;
    const crise = plan.sea!.crisis!;
    if (crise.kind !== 'poursuite') throw new Error('la fuite pose la Poursuite');
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, crisis: { ...crise, distance } } } });
    draineCascade(get);
    const jalons = (entrees: readonly EntreeDuJournal[] | undefined) => (entrees ?? []).filter((e) => e.sorte === 'jalon');
    const ouverture = entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', enMer: true, distance: crise.escapeAt / 2, evasion: crise.escapeAt });
    const cloture = entreeDeJalon({ flux: 'poursuite', moment: 'cloture', enMer: true, issue });
    // Rattrapé, l'abordage interrompt le jour : la clôture reste aux lignes du bord, que le récit du jour clôt.
    expect({ journal: jalons(get().journal), bord: jalons(get().travelPlan?.sea?.lines), abordage: !!get().battle }).toEqual(issue === 'escaped'
      ? { journal: [ouverture, cloture], bord: [], abordage: false }
      : { journal: [ouverture], bord: [ouverture, cloture], abordage: true });
  });

  it('la Poursuite se joue au M de conception du navire hostile sous le vent du jour (Cogue : voile M 5, +10 % au vent arrière ; MDG 54-58, MDG 63 l.112-122)', () => {
    forceHail();
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'fuir', cur.id);
    get().jetValider('cascade');
    const crise = get().travelPlan!.sea!.crisis;
    expect(crise?.kind === 'poursuite' && crise.foeM).toBe(6);
  });

  it('runSeaDay ouvre la cascade de CHOIX (fuir/combattre/soumettre) — AUCUNE auto-résolution silencieuse', () => {
    forceHail();
    const p = get().pendingCascade;
    expect(p).toBeTruthy();
    const cur = p!.participants[p!.cursor];
    expect(cur.kind).toBe('merPiratesSommation');
    expect(cur.options?.map((o) => o.key)).toEqual(['fuir', 'combattre', 'soumettre']); // les 3 choix présentés
    // Rien de tranché AVANT le choix : ni fuite (Poursuite), ni pillage — le joueur décide.
    expect(get().travelPlan!.sea!.crisis).toBeFalsy();
    expect(get().journal.some((l) => texteRedige(l).includes('prend la fuite'))).toBe(false);
  });

  it('branche PRÉSENTÉE « fuir » (défaut) → Poursuite (mute la crise, aucune perte silencieuse)', () => {
    forceHail();
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'fuir', cur.id);
    get().jetValider('cascade');
    expect(get().travelPlan!.sea!.crisis?.kind).toBe('poursuite');
  });

  // MDG 65 l.3 ; MDG 72 l.50 ; #383 ; #4148
  it.each([
    { equipage: 'compétent', sansCompetence: false },
    { equipage: 'SANS compétence navale (étape du monde, plancher de Manque de bras)', sansCompetence: true },
  ])('après « fuir », équipage $equipage : la Poursuite se joue jusqu’à son issue le jour de la sommation, après elle', ({ sansCompetence }) => {
    if (sansCompetence) set({ party: get().party.map((h) => ({ ...h, skills: [] })) });
    forceHail();
    expect(get().suspendedCascades.map((c) => c.purpose), 'la sommation s’ouvre sous le jour en vol').toEqual(['travelDay']);
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'fuir', cur.id);
    get().jetValider('cascade'); // ferme la sommation → `reprendreLaPile` rend le jour, sans `setTimeout`
    const crise = get().travelPlan!.sea!.crisis;
    if (crise?.kind !== 'poursuite') throw new Error('la fuite pose la Poursuite');
    const [depart, evasion] = [1000, 1400];
    set({ travelPlan: { ...get().travelPlan!, sea: { ...get().travelPlan!.sea!, paceToday: 'reussite', forcePace: 12, crisis: { ...crise, distance: depart, escapeAt: evasion, foeM: 1, foeSkill: 1 } } } }); // semé en plusieurs manches : aucun abordage n'interrompt le jour
    draineCascade(get);
    const journal = get().journal;
    const sommation = journal.findIndex((e) => e.sorte === 'jalon' && e.jalon.flux === 'poursuite');
    expect(get().journal[sommation], 'la Poursuite s’ouvre à mi-Distance de l’évasion').toEqual(entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', enMer: true, distance: crise.distance, evasion: crise.escapeAt }));
    const manches = journal.flatMap((e, k) => (estMancheEnMer(e) ? [k] : []));
    expect(sommation, 'la sommation est au journal du jour').toBeGreaterThanOrEqual(0);
    expect(manches[0], 'les manches suivent la sommation').toBeGreaterThan(sommation);
    const ecarts = manches.map((k) => { const e = journal[k]; return e.sorte === 'compte' && 'ecart' in e.compte ? Number(e.compte.ecart) : NaN; });
    expect(ecarts.every((ecart) => ecart % 10 === 0), 'chaque manche vaut dix Rounds (MDG 65 l.5)').toBe(true);
    const distance = ecarts.reduce((d, ecart) => d + ecart, depart);
    expect(manches.length, 'plusieurs manches le même jour').toBeGreaterThan(1);
    expect(distance, `les manches mènent la Distance à l’évasion (${ecarts.join(', ')})`).toBeGreaterThanOrEqual(evasion);
    expect(get().travelPlan!.sea!.crisis, 'la Poursuite est close').toBeUndefined();
    expect(journal.filter(estLaMeteo), 'le jour n’est bâti qu’une fois').toHaveLength(1);
    expect(get().travelPlan!.sea!.daysAtSea).toBe(1);
    expect(get().pendingRest, 'le jour se dénoue sur la halte').toBeTruthy();
  });

  it('branche PRÉSENTÉE « soumettre » → pillage (100 %) puis choix du tribut (étape insérée)', () => {
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-4', cargoId: 'vin', enc: 30, basePriceGold: 2 }] } } as never);
    forceHail();
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'soumettre', cur.id);
    get().jetValider('cascade');
    expect(get().vessel!.cargo!.reduce((n, l) => n + l.enc, 0)).toBe(0); // cale vidée (pirate-pillage-pct 100 %)
    const p2 = get().pendingCascade;
    expect(p2?.participants.some((s) => s.kind === 'merPiratesTribut')).toBe(true); // choix du tribut offert
  });

  /** Livre un marin au tribut de Stromfels par la sommation réelle (« soumettre », puis « livrer ») ; rend les faits
   *  d'équipage et de jauge que le tribut dit. */
  function livrerUnMarin(): FaitApplique[] {
    forceHail();
    const sommation = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'soumettre', sommation.id);
    get().jetValider('cascade');
    const tribut = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(tribut.kind).toBe('merPiratesTribut');
    const avant = get().journal.length;
    get().jetRegler('cascade', 'choix', 'livrer', tribut.id);
    get().jetValider('cascade');
    draineCascade(get);
    set({ pendingRest: null });
    return faitsDe(get().journal.slice(avant)).filter((f) => f.genre === 'equipage' || f.genre === 'jauge');
  }

  it('« livrer » : UN fait d’équipage, sans jet de Moral ; le déplaisir de Manann joue au seul recalcul qui suit, une fois pour deux tributs (MDG 74 l.13, l.40)', () => {
    const tribut = livrerUnMarin();
    const coque = navireVise(get())!.coque;
    expect(tribut).toEqual([{ genre: 'equipage', cible: coque.id, camp: 'groupe', raison: 'tribut', valeur: -1, effectif: get().party.length + 14, nominal: 15 }]); // héros et inscrits restants, sur 15 places (MDG 54 l.21-37)
    expect(moralDe(get().vessel)).toEqual(moralDe({ jauges: moralDeTest({ notes: ['deplaisir-de-manann'] }) }));
    livrerUnMarin();
    expect(moralDe(get().vessel).notes, 'deux tributs la même semaine').toEqual(['deplaisir-de-manann']);
    const semaine = (vessel: CampaignVessel, w: number) => resolveVesselWeek(vessel, [], null, w * minutesParSemaine(get().catalogue), [], get().catalogue);
    const facteurs = ({ recalcul }: ReturnType<typeof semaine>) => recalcul.dus.map((f) => f.id);
    const suivante = semaine(get().vessel!, 1);
    expect(facteurs(suivante), 'un seul jet au recalcul').toEqual(['deplaisir-de-manann']);
    expect(moralDe(suivante.vessel)).not.toHaveProperty('notes');
    expect(facteurs(semaine(suivante.vessel, 2)), 'la troisième semaine ne le rejoue pas').toEqual([]);
  });

  it('« livrer », règle `mer-moral-deplaisir-de-manann-au-tribut` désactivée : le tribut ne suscite aucun facteur', () => {
    poserLaRegle('mer-moral-deplaisir-de-manann-au-tribut', false);
    expect(livrerUnMarin().map((f) => f.genre)).toEqual(['equipage']);
    expect(moralDe(get().vessel)).not.toHaveProperty('notes');
  });
});
