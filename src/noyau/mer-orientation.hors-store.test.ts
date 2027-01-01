/** L'orientation en mer : cartes marines, Planque, phare et clocher du port d'arrivée. MDG 64 l.3-47 */
import { garanti } from '../lib/garanti';
import { refDuDegre } from '../engine/ciel';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { continueSeaDayAfterExhaustion } from './voyageEnMer/journee';
import { jouerLaFile } from './critiqueDeNavire.testkit';
import { seedBattleRng, battleRng } from './battleRng';
import { modificateurDeDifficulte, type Combatant, type ItemInstance } from '../engine/types';
import { toBrass } from '../engine/money';
import { bourseOf } from '../engine/bourse';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { bankWithdraw } from './interlude/banque';
import { traumaById } from '../engine/evolutionDesTraumas';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { WorldMap } from './worldMap';
import type { CascadeStep } from './pendings/cascade';
import type { TravelRecapDay } from './devisDeTrajet';
import { navigationDuNavire } from './shipCrew';
import { applierDe } from './cascade';
import { MINUTES_PER_DAY } from '../engine/clock';
import { membresHorsDifficulte, appliquerEnChaine, avanceEtapeCascade } from './cascade.testkit';
import { crewRoleValue } from '../engine/crewMorale';
import { orientationOutcome, savoirOceansBonus, rangeesDuChangementDeCap } from '../engine/seaNavigation';
import { dataLabel } from '../data/schemas/dataLabel';
import { findTableEntry } from '../engine/tables';
import type { SignalDuPort } from '../data/schemas/defs/mer/naval-ports';
import { entreeDeDonnee } from '../engine/journal';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { GenreDeCascade } from './tablesPosees';
import { desEnSuite } from '../engine/dice.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { planEnMer } from './aubeDeVoyage.testkit';
import { rangeeDuRole } from './equipageEnCombat.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { freshState, get, set, banc, stepCascade, reperesDe, poserLeBancDeMer } from '../voyageEnMer.testkit';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeMer();

describe('Carte marine (MDG 78-81) — Orientation & Planque (#147)', () => {
  beforeEach(freshState);


  it.each([0, 2, 3])('Carte portée par le Navigateur : le réglage %i donne exactement ces DR au total (MDG 80 l.27)', (bonus) => {
    banc.recomposer(catalogueDuBanc({ 'mer-carte-orientation-dr': bonus }));
    function orienter(avecCarte: boolean) {
      freshState();
      const [navigateur, ...autres] = get().party;
      const carte = itemFromTrappingById('carte-marine', idsDeTest, undefined, { trajet: { route: 'r1', jour: 0 } })!;
      set({ party: [{
        ...navigateur,
        shipRole: 'navigateur',
        skills: [{ id: 'orientation', characteristic: 'intelligence', advances: 40 }],
        items: avecCarte ? [carte] : [],
      }, ...autres] });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      for (let i = 0; i < 30; i++) {
        const p = get().pendingCascade;
        const etape = p?.participants[p.cursor];
        expect(etape).toBeDefined();
        if (etape!.kind === 'equipage-orientation') break;
        avanceEtapeCascade(get, () => 29);
      }
      const p = get().pendingCascade!;
      const etape = p.participants[p.cursor];
      expect(etape.kind).toBe('equipage-orientation');
      expect(etape.participants!.find((r) => r.id === navigateur.id))
        .toMatchObject({ roleId: 'navigateur', essential: true, teste: { skill: { id: 'orientation' } } });
      avanceEtapeCascade(get, () => 29);
      const [bilan] = reperesDe(get().journal);
      expect(bilan).toBeDefined();
      return bilan.dr;
    }
    expect(orienter(true) - orienter(false)).toBe(bonus);
  });

  function driveDayCaptureOrientation(): { plat: number; carte: NonNullable<CascadeStep['modsDR']> } | undefined {
    let extra: ReturnType<typeof driveDayCaptureOrientation>;
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      // À Moral 75 (bande crewTestDR 0), le DR plat isole le sabotage ; la Carte marine se nomme.
      if (cur?.kind === 'equipage-orientation') {
        extra = { plat: Number(cur.meta?.aggregateFlatDR ?? 0), carte: (cur.meta?.aggregateDRMods ?? []).filter((m) => m.ref?.category === 'trappings') };
      }
      stepCascade();
    }
    return extra;
  }

  it('un héros portant la Carte marine de la route → +2 DR au Test d’Orientation quotidien (règle maison mer-carte-orientation-dr)', () => {
    const chart = itemFromTrappingById('carte-marine', idsDeTest, undefined, { trajet: { route: 'r1', jour: 0 } })!;
    set({ party: get().party.map((h, i) => (i === 0 ? { ...h, items: [...(h.items ?? []), chart] } : h)) } as never);
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(driveDayCaptureOrientation()).toEqual({ plat: 0, carte: [{ label: chart.label, famille: 'jet', dr: 2, ref: { category: 'trappings', id: 'carte-marine' } }] });
  });

  it('la Carte marine d’une autre route → aucun bonus d’Orientation : elle aide entre ses deux ports (MDG 80 l.27)', () => {
    const chart = itemFromTrappingById('carte-marine', idsDeTest, undefined, { trajet: { route: 'une-autre-route', jour: 0 } })!;
    set({ party: get().party.map((h, i) => (i === 0 ? { ...h, items: [...(h.items ?? []), chart] } : h)) } as never);
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(driveDayCaptureOrientation()).toEqual({ plat: 0, carte: [] });
  });

  it('sans Carte marine → aucun bonus d’Orientation', () => {
    get().partirEnVoyage('r1', 'mer');
    expect(driveDayCaptureOrientation()).toEqual({ plat: 0, carte: [] });
  });

  it('#214 : un saboteur authoré sur la coque de campagne pèse (−DR) sur les Tests d’équipage de VOYAGE, clampé [-5,0]', () => {
    set({ vessel: { ...get().vessel!, saboteurDR: -3 } });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(driveDayCaptureOrientation()).toEqual({ plat: -3, carte: [] }); // MDG 72 l.40-42

    freshState();
    set({ vessel: { ...get().vessel!, saboteurDR: -9 } }); // hors fourchette RAW → clampé à -5
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(driveDayCaptureOrientation()).toEqual({ plat: -5, carte: [] });
  });

  describe('Planque indiquée sur une carte (MDG 80 l.29)', () => {
    /** Le retrait d'une planque trouvée à coup sûr (seuil 100) sans SA carte, les objets de chacun posés par `sacs`. */
    function retirer(sacs: (laSienne: ItemInstance, uneAutre: ItemInstance) => ItemInstance[][]) {
      const [laSienne, uneAutre] = [1, 2].map(() => itemFromTrappingById('carte-marine', idsDeTest)!);
      const items = sacs(laSienne, uneAutre);
      set({
        party: get().party.map((h, i) => ({ ...h, items: items[i] ?? [] })),
        bank: [{ uid: 'depot-1', heroId: get().party[0].id, kind: 'planque', brass: 1000, rate: 100, carte: laSienne.uid }],
      });
      bankWithdraw(get, set, 'depot-1');
    }

    it.each([
      ['du dépositaire', (c: ItemInstance) => [[c]]],
      ['d’un compagnon', (c: ItemInstance) => [[], [c]]],
    ] as const)('la carte est au sac %s : le trésor se récupère sans dé', (_ou, sacs) => {
      retirer(sacs);
      expect(get().pendingCascade).toBeNull();
      expect(get().bank).toHaveLength(0);
      expect(toBrass(bourseOf(get().party[0]))).toBe(1000);
    });

    it('la carte est passée en d’autres mains, une autre Carte marine au sac : le d100 de la planque la perd', () => {
      retirer((_laSienne, uneAutre) => [[uneAutre]]);
      expect(get().pendingCascade?.participants.map((p) => [p.kind, p.target]), 'le d100 de la planque est une étape de la porte').toEqual([['deBancaire', 100]]);
      avanceEtapeCascade(get, () => 99);
      expect(get().bank).toHaveLength(0);
      expect(toBrass(bourseOf(get().party[0]))).toBe(0);
    });
  });
});

describe('Signal du port d’arrivée — phare (MDG 64 l.33) et clocher (MDG 64 l.47)', () => {
  const carteASignal = (signal: SignalDuPort, km: number): WorldMap => ({
    id: 'm2', label: 'Mer des Griffes',
    places: [
      { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
      { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: [], signal } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
  });

  /** Météo du jour posée par la météo imposée du navire (MDG 79 l.73), `visibilite` comprise. */
  function freshLighthouseState(km = 1, signal: SignalDuPort = 'phare', visibilite = 'degage') {
    seedBattleRng(1);
    const [a, b] = tousLesHerosDeScenario(idsDeTest);
    const vigie = { ...a, skills: [{ id: 'perception', characteristic: 'initiative', advances: 0 }], traumas: [traumaById('surdite', 'tete')] };
    const timonier = { ...b, skills: [{ id: 'voile', spec: 'cogue', characteristic: 'dexterite', advances: 30 }], traumas: [] };
    set({
      party: [vigie, timonier],
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      battle: null,
      worldMap: carteASignal(signal, km),
      ...avecLaPosition(get(), { lieu: lieuDeTest('A') }),
      travelPlan: null,
      travelRecap: null,
      pendingRest: null,
      pendingCascade: null,
      suspendedCascades: [],
      gameTime: 8 * 60,
      lastUpkeepDay: 0,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }], meteosImposees: [{ label: 'Visibilité du banc', jusqua: 8 * 60 + 30 * MINUTES_PER_DAY, meteo: { precipitations: { id: 'aucune' }, temperature: { id: 'mediane' }, visibilite: { id: visibilite }, vent: { id: 'brise-fraiche' } } }] },
      journal: [],
    } as never);
  }

  /** Joue le PREMIER jour de mer jusqu'à l'étape du phare, ou jusqu'à l'Orientation (bâtie après lui) s'il n'y en a pas. */
  function premierJourDeMer(km: number, signal: SignalDuPort = 'phare', visibilite = 'degage') {
    freshLighthouseState(km, signal, visibilite);
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    let phare: CascadeStep | undefined;
    let progression: CascadeStep | undefined;
    let milesToday = 0;
    let orientation = false;
    for (let i = 0; i < 30; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'equipage-phare') { phare = cur; break; }
      if (cur?.kind === 'equipage-orientation') { orientation = true; break; }
      if (cur?.kind === 'equipage-progression') progression = cur;
      // Le choix de Progression (MDG 73 l.9) se répond par défaut — voie d'équipage.
      avanceEtapeCascade(get);
      if (cur?.kind === 'equipage-progression') milesToday = get().travelPlan?.sea?.milesToday ?? 0;
    }
    return { phare, progression, milesToday, orientation };
  }

  it('la Vigie SOURDE n’est PAS pénalisée au Test de Perception du phare (sense "vue" posé par kind "equipage-phare")', () => {
    const { phare, progression } = premierJourDeMer(1);
    expect(phare).toBeTruthy(); // l'étape du phare a bien été atteinte (port à phare, km 1 → dans la portée dès le jour 1)
    // Dé-navalisation (#328) : `sense`/`roleId` ne sont plus des champs du participant GÉNÉRIQUE —
    // l'effet du sens « vue » est BAKÉ dans la présentation `base` À LA CONSTRUCTION (`crewRoleValue`,
    // kind 'equipage-phare' = Perception visuelle). On l'OBSERVE : la base de la Vigie SOURDE au phare = sa
    // valeur de Perception avec sens « vue » (non pénalisée), non la valeur sans sens (pénalisée).
    const vigie = get().party.find((h) => h.traumas?.some((t) => t.traumaId === 'surdite'))!;
    const vigieRole = entreeDe('crewRoles', 'vigie', get().catalogue)!;
    const vigiePart = phare!.participants!.find((x) => x.id === vigie.id);
    expect(vigiePart).toBeTruthy();
    expect(vigiePart!.base).toBe(crewRoleValue(vigie, vigieRole, navigationDuNavire(get, get().travelPlan!.vehicle!), 'vue').value);
    // Autre étape (Progression, sans sens narratif dédié) : base résolue SANS sens — comportement historique.
    expect(progression).toBeTruthy();
    for (const part of progression!.participants!) expect(typeof part.base).toBe('number');
  });

  // MDG 64 l.35-42
  it.each([
    [5, 'facile'],
    [5.2, 'intermediaire'],
    [10.2, 'difficile'],
    [15.2, null],
  ] as const)('à %s milles restants, le Test de phare est %s', (milesRestants, difficulte) => {
    const { milesToday } = premierJourDeMer(1000);
    expect(milesToday).toBeGreaterThan(0);
    const jour = premierJourDeMer(milesToday + milesRestants);
    expect(jour.milesToday).toBe(milesToday);
    if (difficulte === null) { expect(jour.orientation).toBe(true); expect(jour.phare).toBeUndefined(); return; }
    expect(membresHorsDifficulte(jour.phare!, difficulte)).toEqual([]); // MDG 72 l.9
    expect(Number(jour.phare!.meta?.aggregateFlatDR ?? 0)).toBe(Number(jour.progression!.meta?.aggregateFlatDR ?? 0));
  });

  const visibilites = [
    ['brume', 'Brume', -1],
    ['brouillard', 'Brouillard', -2],
    ['puree-de-pois', 'Purée de pois', -3],
  ] as const;

  // MDG 63 l.74-83, MDG 64 l.33, l.47
  it.each(visibilites)('%s : DR du repérage du phare, du clocher et cible du d100', (visibilite, label, value) => {
    function reperer(signal: SignalDuPort, meteo: string) {
      const { phare, progression } = premierJourDeMer(1, signal, meteo);
      expect(phare?.kind).toBe('equipage-phare');
      expect(progression?.kind).toBe('equipage-progression');
      expect(progression!.meta?.aggregateDRMods ?? []).toEqual([]);
      avanceEtapeCascade(get, () => 29);
      const joue = get().pendingCascade?.participants.find((st) => st.id === phare!.id);
      return { mods: phare!.meta?.aggregateDRMods ?? [], result: joue!.result!, rangs: joue!.participants!.map((part) => part.result) };
    }
    const phareDegage = reperer('phare', 'degage');
    const phareMasque = reperer('phare', visibilite);
    const clocherDegage = reperer('clocher', 'degage');
    const clocherMasque = reperer('clocher', visibilite);
    expect(phareDegage.mods).toEqual([]);
    expect(phareMasque.rangs).toEqual(phareDegage.rangs);
    expect(phareMasque.result.sl).toBe(phareDegage.result.sl + value);
    expect(phareMasque.mods).toEqual([{ label, dr: value, famille: 'circonstance', ref: refDuDegre('visibilite', visibilite) }]);
    expect(clocherDegage.mods).toEqual([]);
    expect(clocherMasque).toEqual(clocherDegage);
  });

  // MDG 64 l.5-7 ; MDG 72 l.9-15
  it.each(visibilites)('%s : la Vigie et le Navigateur prennent un seul malus au total de l’Orientation', (visibilite, label, value) => {
    function orienter(meteo: string) {
      freshLighthouseState(1000, 'phare', meteo);
      const [vigie, navigateur] = get().party;
      set({ party: [
        { ...vigie, shipRole: 'vigie' },
        { ...navigateur, shipRole: 'navigateur', skills: [...navigateur.skills, { id: 'orientation', characteristic: 'intelligence', advances: 20 }] },
      ] });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      for (let i = 0; i < 30; i++) {
        const p = get().pendingCascade;
        const step = p?.participants[p.cursor];
        if (!step || step.kind === 'equipage-orientation') break;
        if (step.kind === 'equipage-progression') expect(step.meta?.aggregateDRMods ?? []).toEqual([]);
        avanceEtapeCascade(get, () => 29);
      }
      const p = get().pendingCascade!;
      const orientation = p.participants[p.cursor];
      expect(orientation.kind).toBe('equipage-orientation');
      expect(orientation.participants!.map((part) => [part.roleId, !!part.essential])).toEqual([['vigie', false], ['navigateur', true]]);
      avanceEtapeCascade(get, () => 29);
      const [compteRendu] = reperesDe(get().journal);
      expect(compteRendu).toBeDefined();
      return {
        mods: orientation.meta?.aggregateDRMods ?? [],
        dr: compteRendu.dr,
        cibles: orientation.participants!.map((part) => part.target),
      };
    }
    const degage = orienter('degage');
    const masque = orienter(visibilite);
    expect(degage.mods).toEqual([]);
    expect(masque.cibles).toEqual(degage.cibles);
    expect(masque.dr).toBe(degage.dr + value);
    expect(masque.mods).toEqual([{ label, dr: value, famille: 'circonstance', ref: refDuDegre('visibilite', visibilite) }]);
  });

  it('l’Orientation perd le malus du brouillard quand la Vigie et le Navigateur le percent tous deux (DPG 34 l.183)', () => {
    const malus = (porteurs: number) => {
      freshLighthouseState(1000, 'phare', 'brouillard');
      const [vigie, navigateur] = get().party;
      const talisman = { ...itemFromTrappingById('amulette', idsDeTest)!, uid: 'talisman', equipped: true, qualities: [{ id: 'rune-de-clairvoyance' }] };
      set({ party: [
        { ...vigie, shipRole: 'vigie' as const },
        { ...navigateur, shipRole: 'navigateur' as const, skills: [...navigateur.skills, { id: 'orientation', characteristic: 'intelligence' as const, advances: 20 }] },
      ].map((h, i) => (i < porteurs ? { ...h, items: [...(h.items ?? []), talisman] } : h)) });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      const etape = () => { const p = get().pendingCascade!; return p.participants[p.cursor]; };
      for (let i = 0; i < 30 && etape().kind !== 'equipage-orientation'; i++) avanceEtapeCascade(get, () => 29);
      expect(etape().kind).toBe('equipage-orientation');
      return (etape().meta?.aggregateDRMods ?? []).map((m) => m.dr);
    };
    expect([malus(0), malus(1), malus(2)]).toEqual([[-2], [-2], []]);
  });

  it('clocher : le Test de Perception est AUDITIF — la Vigie SOURDE y est pénalisée (MDG 64 l.47)', () => {
    const { phare } = premierJourDeMer(1, 'clocher');
    expect(phare).toBeTruthy();
    const vigie = get().party.find((h) => h.traumas?.some((t) => t.traumaId === 'surdite'))!;
    const vigiePart = phare!.participants!.find((x) => x.id === vigie.id)!;
    // La base est nue, la Surdité sort en composante nommée : la cible porte la valeur AUDITIVE.
    const ouie = crewRoleValue(vigie, entreeDe('crewRoles', 'vigie', get().catalogue)!, navigationDuNavire(get, get().travelPlan!.vehicle!), 'ouie').value!;
    expect(vigiePart.target).toBe(ouie + modificateurDeDifficulte(vigiePart.difficulty!, '4e'));
  });

  // MDG 64 l.35-42, l.47
  it.each([
    [2.5, 'facile'],
    [2.6, 'intermediaire'],
    [7.2, 'difficile'],
    [7.6, null],
  ] as const)('clocher à %s milles restants : distances du tableau divisées par 2, Test %s', (milesRestants, difficulte) => {
    const { milesToday } = premierJourDeMer(1000, 'clocher');
    expect(milesToday).toBeGreaterThan(0);
    const jour = premierJourDeMer(milesToday + milesRestants, 'clocher');
    expect(jour.milesToday).toBe(milesToday);
    if (difficulte === null) { expect(jour.orientation).toBe(true); expect(jour.phare).toBeUndefined(); return; }
    expect(membresHorsDifficulte(jour.phare!, difficulte)).toEqual([]); // MDG 72 l.9
  });

  /** Progression du jour posée par son applier à `dr` DR sur une traversée de `km` milles, sous une Légère brise
   *  imposée (M de la cogue intact, MDG 63 l.112-122), sans voguer de nuit (MDG 78 l.75) : milles du jour, M qui les a
   *  donnés, étape du signal insérée. */
  function progressionDuJour(km: number, signal: SignalDuPort, dr: number) {
    freshLighthouseState(km, signal);
    banc.recomposer(catalogueDuBanc({ 'mer-voguer-de-nuit': false }));
    set({ vessel: { ...get().vessel!, meteosImposees: [{ label: 'Légère brise', jusqua: get().gameTime + 30 * MINUTES_PER_DAY, meteo: { visibilite: { id: 'degage' }, vent: { id: 'legere-brise' } } }] } });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const etape: CascadeStep = { id: 'equipage-progression', kind: 'equipage-progression', label: fixtureText('equipage-progression'), result: { roll: 0, target: 0, sl: drFixe(dr), success: verdictFixe(dr >= 1) } };
    const sortie = applierDe('equipage-progression')!(get, set, etape, undefined, { steps: [], index: 0 });
    const sea = get().travelPlan!.sea!;
    return { milesToday: sea.milesToday, effM: sea.effMToday, signal: sortie?.insert?.find((st) => st.kind === 'equipage-phare') };
  }

  it('la Progression, les voiles affalées et leur Critique lisent le catalogue du voyage', () => {
    freshLighthouseState(1000);
    banc.recomposer(catalogueDuBanc({ 'mer-voguer-de-nuit': false }));
    const origine = get().catalogue;
    const meteo = garanti(origine['weather.json'], 'weather.json', 'document');
    const navigation = garanti(origine['sea-navigation.json'], 'sea-navigation.json', 'document');
    const source = { book: 'livre-vent-de-test', page: 1 };
    const catalogueDuVent = (a: boolean) => catalogueDeTest({
      ...livreDe(origine),
      'books.json': [...origine['books.json'], { id: source.book, type: 'books', label: 'Vent de test', abbr: 'TEST', langue: 'VF', folder: null }],
      'weather.json': {
        ...meteo,
        vents: meteo.vents.map((vent) => vent.id === 'legere-brise'
          ? { ...vent, source, effet: { ...vent.effet, arriere: { ...vent.effet.arriere, pctSail: a ? 0 : 40 } } }
          : vent),
      },
      'sea-navigation.json': { ...navigation, vent: { ...navigation.vent, affaler: { difficulty: a ? 'intermediaire' : 'difficile', driftPctOfSpeed: a ? 25 : 50, failCritLocation: { id: 'greement' } } } },
    });
    const catA = catalogueDuVent(true);
    const catB = catalogueDuVent(false);
    const navigationB = garanti(catB['sea-navigation.json'], 'sea-navigation.json', 'document');
    const catBEchec = catalogueDeTest({
      ...livreDe(catB),
      'sea-navigation.json': { ...navigationB, vent: { ...navigationB.vent, affaler: { ...navigationB.vent.affaler, driftPctOfSpeed: 25, failCritLocation: { id: 'coque' } } } },
    });
    const equipage = structuredClone(get().party);
    const navire = structuredClone(get().vessel!);
    const cibles: number[] = [];
    for (const cat of [catA, catB, catA]) {
      const a = cat === catA;
      set({ vessel: structuredClone(navire), party: structuredClone(equipage) });
      const getDuVoyage = () => ({ ...get(), catalogue: cat });
      expect(get().catalogue).toBe(origine);
      const plan = planEnMer(getDuVoyage, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'jourParJour' })!;
      const sea = { ...plan.sea!, windFrom: 'ouest' as const, weather: { ...plan.sea!.weather!, vent: 'legere-brise' as const, precipitations: 'aucune' as const } };
      set({ travelPlan: { ...plan, sea } });
      const contexte = { steps: [], index: 0 };
      applierDe('equipage-progression')!(getDuVoyage, set, {
        id: 'equipage-progression', kind: 'equipage-progression', label: fixtureText('Progression'),
        result: { roll: 50, target: 50, sl: drFixe(0), success: verdictFixe(false) },
      }, undefined, contexte);
      expect(get().travelPlan!.sea).toMatchObject({ effMToday: a ? 5 : 7, milesToday: a ? 45 : 63 });

      set({ travelPlan: { ...plan, sea: { ...sea, weather: { ...sea.weather, vent: 'violente-tempete' } } } });
      const suite = applierDe('merProgressionChoix')!(getDuVoyage, set, {
        id: 'merProgressionApresLesEvenements', kind: 'merProgressionChoix', label: fixtureText('Progression'),
        meta: { construireLaProgression: true },
      }, undefined, contexte);
      const affaler = suite?.insert?.find((st) => st.kind === 'equipage-affaler');
      if (!affaler) throw new Error('la progression n’a pas proposé le Test pour affaler les voiles');
      const difficulte = a ? 'intermediaire' : 'difficile';
      expect(membresHorsDifficulte(affaler, difficulte)).toEqual([]);
      const timonier = affaler.participants!.find((p) => p.id === equipage[1].id)!;
      expect(timonier.roleId).toBe('timonier');
      cibles.push(timonier.target!);
      expect(get().travelPlan!.sea).toMatchObject({ sailsDown: true, milesToday: a ? 23 : 45 });

      const de = vi.spyOn(battleRng(), 'int').mockReturnValue(1);
      try {
        const getALEchec = () => ({ ...get(), catalogue: a ? cat : catBEchec });
        applierDe('equipage-affaler')!(getALEchec, set, {
          ...affaler, result: { roll: 80, target: 50, sl: drFixe(-3), success: verdictFixe(false) },
        }, undefined, contexte);
        jouerLaFile(get);
        expect(get().vessel!.criticals).toEqual([a ? 'cordages-rompus' : 'coque-abimee']);
      } finally {
        de.mockRestore();
      }
    }
    expect(cibles[1] - cibles[0]).toBe(modificateurDeDifficulte('difficile', '4e') - modificateurDeDifficulte('intermediaire', '4e'));
    expect(cibles[2]).toBe(cibles[0]);
  });


  // MDG 78 l.56-77 ; MDG 64 l.35-42, l.47 — #4419 : M 5 sans voguer de nuit à −3 DR = 31,5 milles, arrondis à 32.
  it.each([
    ['phare', 5, 'facile'],
    ['phare', 10, 'intermediaire'],
    ['phare', 15, 'difficile'],
    ['clocher', 2.5, 'facile'],
    ['clocher', 7.5, 'difficile'],
  ] as const)('%s à %s milles restants pile après une Progression à demi-mille : Test %s', (signal, milesRestants, difficulte) => {
    const jour = progressionDuJour(32 + milesRestants, signal, -3);
    expect(jour.effM).toBe(5);
    expect(jour.milesToday).toBe(32);
    expect(jour.signal).toBeTruthy();
    expect(membresHorsDifficulte(jour.signal!, difficulte)).toEqual([]); // MDG 72 l.9
  });

  /** Signal repéré (applier de l'étape) puis Orientation du jour, sur le voyage en cours vers le port B : le
   *  navigateur, au `savoirDuNavigateur`, sait moins des Océans que la vigie. */
  function signalRepereEtOrientation(signal: SignalDuPort, savoirDuNavigateur = 5) {
    premierJourDeMer(1, signal);
    const [a, b] = get().party;
    const savant = (h: Combatant, advances: number): Combatant => ({ ...h, skills: [{ id: 'orientation', characteristic: 'intelligence', advances }, ...(advances ? [{ id: 'savoir', spec: 'oceans', characteristic: 'intelligence', advances }] : [])] } as Combatant);
    const vigie = savant(a, 40), navigateur = savant(b, savoirDuNavigateur);
    set({ party: [vigie, navigateur] });
    const etape = (kind: GenreDeCascade, sl: number, participants?: CascadeStep['participants']): CascadeStep =>
      ({ id: kind, kind, label: fixtureText(kind), result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(sl >= 1) }, ...(participants ? { participants } : {}) });
    applierDe('equipage-phare')!(get, set, etape('equipage-phare', 1), undefined, { steps: [], index: 0 });
    const rangees = [rangeeDuRole(get, vigie, 'vigie'), { ...rangeeDuRole(get, navigateur, 'navigateur'), essential: true }];
    const sortie = applierDe('equipage-orientation')!(get, set, etape('equipage-orientation', 0, rangees), undefined, { steps: [], index: 0 });
    return { savoirDe: (h: Combatant) => savoirOceansBonus(h, get().catalogue), vigie, navigateur, orientation: reperesDe(sortie?.applique ?? []) };
  }

  it('clocher repéré : Orientation à +2 DR forfaitaires, quel que soit Savoir (Océans) (MDG 64 l.47)', () => {
    const { savoirDe, navigateur, orientation } = signalRepereEtOrientation('clocher');
    expect(savoirDe(navigateur)).toBeGreaterThan(2);
    expect(orientation).toEqual([{ nature: 'reperes', dr: 2, phare: { signal: 'clocher', dr: 2 }, repere: expect.any(String) }]);
  });

  it('phare repéré : Orientation au premier chiffre du Savoir (Océans) du navigateur, pas du plus savant du bord (MDG 64 l.31)', () => {
    const { savoirDe, vigie, navigateur, orientation } = signalRepereEtOrientation('phare');
    const dr = savoirDe(navigateur);
    expect(dr).toBeGreaterThan(2);
    expect(savoirDe(vigie)).toBeGreaterThan(dr);
    expect(orientation).toEqual([{ nature: 'reperes', dr, phare: { signal: 'phare', dr }, repere: expect.any(String) }]);
  });

  it('phare repéré par un navigateur SANS Savoir (Océans) : aucun bonus d’Orientation (MDG 64 l.31)', () => {
    const { savoirDe, navigateur, orientation } = signalRepereEtOrientation('phare', 0);
    expect(savoirDe(navigateur)).toBe(0);
    expect(orientation, 'sans bonus, aucun signal n’est dit').toEqual([{ nature: 'reperes', dr: 0, repere: expect.any(String) }]);
  });

  /** C7 (#7079) — MUTATION : inverser `cote` dans l'applier `equipage-orientation` (voyageEnMer/). */
  it.each([[1, 'tribord'], [10, 'babord']] as const)('dérive majeure, d10 du côté à %i : le changement de cap suit les repères et nomme son côté %s (MDG 64 l.18-27)', (face, cote) => {
    premierJourDeMer(1, 'phare');
    const etape: CascadeStep = { id: 'equipage-orientation', kind: 'equipage-orientation', label: fixtureText('equipage-orientation'), result: { roll: 0, target: 0, sl: drFixe(-10), success: verdictFixe(false) } };
    const sortie = appliquerEnChaine(get, set, etape, desEnSuite([8, face]));
    const cat = get().catalogue;
    const reperes = orientationOutcome(-10, false, cat);
    expect(reperes.outcome).toBe('derive-majeure');
    const quartDeTour = findTableEntry(rangeesDuChangementDeCap(cat), 8 + reperes.courseChangeBonus);
    expect(quartDeTour.issue).toBe('quart-de-tour');
    const navigation = { category: 'seaNavigation', id: 'sea-navigation' } as const;
    expect(sortie.applique).toEqual([
      entreeDeDonnee(navigation, { nature: 'reperes', dr: -10, repere: dataLabel(reperes.desc) }),
      entreeDeDonnee(navigation, { nature: 'changementDeCap', cote, rangee: dataLabel(quartDeTour.desc) }),
    ]);
  });

  // MDG 64 l.7, l.27
  it.each([
    [100, 30, 70],
    [20, 30, 0],
  ])('Changement de cap 12 (demi-tour) : parti au km %s avec %s milles du jour, la journée finit au km %s', (matin, milles, soir) => {
    premierJourDeMer(1000);
    const plan = get().travelPlan!;
    set({ pendingCascade: null, travelPlan: { ...plan, kmDone: matin, log: [{ kmFrom: 0, kmTo: matin, hours: 24, lines: [] }], sea: { ...plan.sea!, milesToday: milles, causeDuJour: { cause: 'test' } } } });
    const derive: CascadeStep = { id: 'equipage-orientation', kind: 'equipage-orientation', label: fixtureText('equipage-orientation'), result: { roll: 99, target: 40, sl: drFixe(-6), success: verdictFixe(false) } };
    const sortie = appliquerEnChaine(get, set, derive, desEnSuite([10]));
    const demiTour = findTableEntry(rangeesDuChangementDeCap(get().catalogue), 12);
    expect(demiTour.issue).toBe('demi-tour');
    expect(sortie.applique).toContainEqual(entreeDeDonnee({ category: 'seaNavigation', id: 'sea-navigation' }, { nature: 'changementDeCap', rangee: dataLabel(demiTour.desc) }));
    const journees: TravelRecapDay[] = [];
    banc.subscribe((s, p) => {
      const apres = s.travelPlan?.log ?? [];
      if (apres.length > (p.travelPlan?.log ?? []).length) journees.push(...apres.slice((p.travelPlan?.log ?? []).length));
    });
    continueSeaDayAfterExhaustion(get, set);
    expect(journees).toHaveLength(1);
    expect(journees[0]).toMatchObject({ kmFrom: matin, kmTo: soir });
    expect(get().travelPlan!.kmDone).toBe(soir);
  });

  // MDG 63 l.130, MDG 64 l.27
  it('Changement de cap 12 (demi-tour) un jour de voiles affalées : la dérive sous le vent ne s’inverse pas', () => {
    premierJourDeMer(1000);
    const plan = get().travelPlan!;
    set({ pendingCascade: null, travelPlan: { ...plan, kmDone: 100, sea: { ...plan.sea!, milesToday: -30, causeDuJour: { cause: 'affale', derive: 30, vent: -1 } } } });
    const derive: CascadeStep = { id: 'equipage-orientation', kind: 'equipage-orientation', label: fixtureText('equipage-orientation'), result: { roll: 99, target: 40, sl: drFixe(-6), success: verdictFixe(false) } };
    const sortie = appliquerEnChaine(get, set, derive, desEnSuite([10]));
    const demiTour = findTableEntry(rangeesDuChangementDeCap(get().catalogue), 12);
    expect(demiTour.issue).toBe('demi-tour');
    expect(sortie.applique).toContainEqual(entreeDeDonnee({ category: 'seaNavigation', id: 'sea-navigation' }, { nature: 'changementDeCap', rangee: dataLabel(demiTour.desc) }));
    expect(get().travelPlan!.sea!.milesToday).toBe(-30);
  });
});
