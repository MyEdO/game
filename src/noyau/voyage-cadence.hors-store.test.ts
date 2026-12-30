import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { emptyScene } from './monde/scene';
import { avanceEtapeCascade } from './cascade.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { etatInitialDuJeu } from './etat';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { runSeaDay } from './voyageEnMer/journee';
import { runRiverDays } from './riverVoyageFlow';
import { seedBattleRng } from './battleRng';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { KINDS_SOUS_ORDRES, DEFAULT_VOYAGE_ORDERS, noterAuProcesVerbal, type VoyageCadence } from './voyageCadence';
import { creditBourse } from './bourseFlow';
import { createHero } from '../engine/character';
import { buildScene } from './mapSpec';
import type { Combatant, SkillInstance } from '../engine/types';
import type { WorldMap } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { inscritAuRole, type CascadeStep } from './pendings/cascade';
import { fixtureText } from '../i18n/fixtureText';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { planEnMer, planDeDescente } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';

let banc: Banc;
// La saison du jour de mer se lit au calendrier de fixture : l'époque y tombe au printemps.
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.recomposer(avecLeCalendrierDeFixture(banc.getState().catalogue));
});

/**
 * CADENCE DE VOYAGE (#232) — la couche PARTAGÉE mer ⇄ fluvial : ordres COMMANDÉE (routine auto-résolue,
 * PV du jour) vs JOUR-PAR-JOUR (modale par jet). « Aucun jet silencieux » : chaque jet auto-résolu laisse
 * sa ligne au procès-verbal — on compte les lignes vs les jets. Les crises interrompent quand même.
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const NET0 = etatInitialDuJeu().net;

const seaMap: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};

function freshSea() {
  seedBattleRng(1);
  banc.setState({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, worldMap: seaMap, ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }), travelPlan: null, travelRecap: null,
    pendingRest: null,
    gameTime: 8 * 60, lastUpkeepDay: 0,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() },
    journal: [], net: { ...banc.getState().net, mode: 'local' },
  } as never);
}

describe('couche voyageCadence — la liste FERMÉE des Tests sous ordres', () => {
  it('KINDS_SOUS_ORDRES : une liste pour les deux routes ; crises, embuscade, voyage rapide et Expositions hors route restent dehors', () => {
    for (const k of ['equipage-progression', 'equipage-affaler', 'equipage-phare', 'equipage-orientation', 'equipage-entretien', 'fleuveExpositionTirage', 'fleuveExposition']) expect(new Set<string>(KINDS_SOUS_ORDRES).has(k), k).toBe(true);
    for (const k of ['equipage-poursuite', 'equipage-tourbillon', 'equipage-embuscade', 'equipage-extermination', 'testDEquipage', 'equipage-voyage-rapide', 'exposition-nocturne', 'expositionHydrique']) expect(new Set<string>(KINDS_SOUS_ORDRES).has(k), k).toBe(false);
  });
});

/**
 * Le jour SOUS ORDRES (`voyageCadence.traverseeCommandee`) se joue d'un bloc — un jour de routine, sur
 * chaque route — seulement en mode LOCAL : la résolution sans fenêtre est hôte-seule
 * (`docs/architecture.md`, « Coop en ligne — limitations connues »). Mesuré par `partirEnVoyage`, la porte
 * que le joueur clique.
 */
describe('jour SOUS ORDRES — d’un bloc en local ; en coop ou jour par jour, la fenêtre du jour s’ouvre (fleuve comme mer)', () => {
  const departs = {
    fleuve: (cadence: VoyageCadence) => {
      seedBattleRng(7);
      get().fixerLeGroupe(riverCrew());
      get().chargerLeProjet({ scenes: [quai('quai-a', 'Grünburg'), quai('quai-b', 'Altdorf')], entryId: 'quai-a', worldMap: riverMap(45), projet: null });
      set({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] } as never);
      creditBourse(get, set, get().party[0].id, { gold: 500, silver: 0, brass: 0 });
      return () => get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence });
    },
    mer: (cadence: VoyageCadence) => {
      freshSea();
      return () => get().partirEnVoyage('r1', 'mer', { cadence });
    },
  };
  const cas: { mode: 'local' | 'hote'; cadence: VoyageCadence; fenetre: boolean }[] = [
    { mode: 'local', cadence: 'commande', fenetre: false },
    { mode: 'hote', cadence: 'commande', fenetre: true },
    { mode: 'local', cadence: 'jourParJour', fenetre: true },
  ];
  for (const [route, depart] of Object.entries(departs)) {
    for (const { mode, cadence, fenetre } of cas) {
      it(`${route}, ${mode}, ${cadence} : ${fenetre ? 'fenêtre du jour' : 'jour joué d’un bloc'}`, () => {
        const partir = depart(cadence);
        set({ net: { ...NET0, mode, mySeat: 0 } } as never);
        partir();
        expect(get().pendingCascade?.purpose ?? null).toBe(fenetre ? 'travelDay' : null);
      });
    }
    it(`${route} : donnés à la première fenêtre, les ordres sont ceux du premier jour, au même dénouement (#4173)`, () => {
      const jouer = (cadence: VoyageCadence) => {
        depart(cadence)();
        if (cadence === 'jourParJour') {
          expect(get().pendingCascade, 'chemin : le premier jour attend').toMatchObject({ purpose: 'travelDay' });
          get().fixerLaCadence('commande');
        }
        expect(get().pendingCascade?.purpose, 'le premier jour ne rouvre aucune fenêtre').not.toBe('travelDay');
        return { gameTime: get().gameTime, fait: get().travelPlan?.kmDone ?? null };
      };
      expect(jouer('jourParJour')).toEqual(jouer('commande'));
    });
  }
});

describe('traversée COMMANDÉE (mer) — routine auto-résolue, PV du jour, aucun jet silencieux', () => {
  beforeEach(freshSea);

  it('une journée commandée n’ouvre AUCUNE cascade de Test de routine ; les jets tombent au PV du jour', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'commande' });
    // La boucle a déroulé toute la journée sans s’arrêter sur un Test de routine → halte de nuit atteinte.
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
    expect(get().travelPlan!.sea!.daysAtSea).toBe(1);
    const day = get().travelPlan!.log!.slice(-1)[0]!;
    // PV structuré : une ligne de JET par contributeur des Tests de routine (chaque jet a sa trace).
    expect((day.entries?.length ?? 0)).toBeGreaterThan(0);
    for (const e of day.entries!) expect(e.d).toBeTruthy(); // anatomie de jet (RollRow), pas du texte muet
    // Progression ET Orientation quotidiennes se sont jouées AU PV (ids `sea-<kind>-…`).
    const ids = day.entries!.map((e) => e.id ?? '');
    expect(ids.some((i) => i.startsWith('mer-equipage-progression'))).toBe(true);
    expect(ids.some((i) => i.startsWith('mer-equipage-orientation'))).toBe(true);
    // L'instantané du jour de mer : la météo par axe, la coque en DELTA du jour (l'état courant se lit sur
    // `vessel.wounds`).
    expect(Object.keys(day.sea!.meteo).sort()).toEqual(['precipitations', 'temperature', 'vent', 'visibilite']);
    expect(typeof day.sea!.hullDelta).toBe('number');
  });

  it('l’entretien du minuit se joue lui aussi sans fenêtre, ses jets au journal ; jour par jour, il s’ouvre (#4172)', () => {
    const minuit = (cadence: VoyageCadence) => {
      freshSea();
      get().partirEnVoyage('r1', 'mer', { cadence });
      set({ pendingCascade: null, pendingRest: null, journal: [], lastUpkeepDay: 0, gameTime: 23 * 60, party: get().party.map((h, i) => (i ? h : { ...h, items: [], hunger: { days: 1, tests: 0, failures: 0 } })) } as never);
      set({ vessel: { ...get().vessel!, provisions: undefined } });
      get().avancerLeTemps(120);
      return [get().pendingCascade?.purpose, get().party[0].hunger?.tests];
    };
    expect(minuit('commande')).toEqual([undefined, 1]);
    expect(get().journal.length).toBeGreaterThan(0);
    expect(minuit('jourParJour')).toEqual(['upkeep', 0]);
  });

  it('chaque ligne du PV NOMME la Compétence lancée (Z5), DIT sa Difficulté, et porte le rôle en PROVENANCE (#1112 G5)', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'commande' });
    const day = get().travelPlan!.log!.slice(-1)[0]!;
    const crewLines = day.entries!.filter((e) => (e.id ?? '').startsWith('mer-equipage-progression'));
    expect(crewLines.length).toBeGreaterThan(0);
    const skillLabels = new Set(collectionDuCatalogue('skills', get().catalogue).map((s) => s.label));
    const roleLabels = new Set(collectionDuCatalogue('crewRoles', get().catalogue).map((r) => r.label));
    for (const e of crewLines) {
      // Z5 : le libellé de la LIGNE est une Compétence du catalogue — jamais un libellé de rôle.
      expect(skillLabels.has(e.d!.label.replace(/ \(.*\)$/, ''))).toBe(true);
      expect(roleLabels.has(e.d!.label)).toBe(false);
      // La Difficulté posée à la construction de l'étape voyage jusqu'à la ligne.
      expect(e.d!.difficulty).toBe('intermediaire');
      // Le RÔLE tenu est la provenance (libellé d'entrée), et la rubrique groupe les contributeurs.
      expect(roleLabels.has((e.label ?? '').replace(' ★', ''))).toBe(true);
      expect(e.group).toBeTruthy();
    }
    expect(new Set(crewLines.map((e) => e.group)).size).toBe(1); // un seul Test → une seule rubrique
  });

  it('le jet d’un marin embauché a sa ligne au PV, sous son rôle', () => {
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0])! });
    const result = { roll: 40, target: 51, sl: drFixe(1), success: verdictFixe(true) };
    noterAuProcesVerbal(get, set, {
      id: 'pv-du-jour', kind: 'equipage-progression', label: fixtureText('Progression'), result,
      participants: [{ id: inscritAuRole('timonier'), porteurDuMonde: fixtureText('Timonier'), roleId: 'timonier', base: 51, target: 51, teste: { skill: { id: 'voile' } }, difficulty: 'intermediaire', result }],
    }, []);
    expect(get().travelPlan!.procesVerbal!.map((l) => [l.actorId, l.d?.roll])).toEqual([[inscritAuRole('timonier'), 40]]);
  });

  it('le rôle, la Compétence et le succès à zéro DR au PV viennent du catalogue du voyage', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0])!;
    const catalogue = get().catalogue;
    const catalogues = [false, true, false].map((variante) => catalogueDeTest({
      ...livreDe(catalogue),
      'skills.json': collectionDuCatalogue('skills', catalogue).map((fiche) => fiche.id === 'voile'
        ? { ...fiche, label: variante ? 'Voile B' : 'Voile A' } : fiche),
      'crew-roles.json': collectionDuCatalogue('crewRoles', catalogue).map((fiche) => fiche.id === 'timonier'
        ? { ...fiche, label: variante ? 'Timonier B' : 'Timonier A' } : fiche),
      regles: { ...catalogue.composition.regles, 'equipage-zero-dr-succes': variante },
    }));
    const result = { roll: 40, target: 40, sl: drFixe(0), success: verdictFixe(true) };
    const step: CascadeStep = {
      id: 'pv-du-jour', kind: 'equipage-progression', label: fixtureText('Progression'), result,
      participants: [{ id: get().party[0].id, roleId: 'timonier', base: 40, target: 40, teste: { skill: { id: 'voile' } }, difficulty: 'intermediaire', result }],
    };
    const lignes = catalogues.map((catalogue) => {
      set({ travelPlan: plan });
      noterAuProcesVerbal(() => ({ ...get(), catalogue }), set, step, []);
      const ligne = get().travelPlan!.procesVerbal![0];
      const journal = get().travelPlan!.sea!.lines;
      return [ligne.label, ligne.d?.label, journal[journal.length - 1]];
    });
    expect(lignes).toEqual([
      ['Timonier A', 'Voile A', { sorte: 'testDEquipage', libelle: 'Progression', dr: 0, reussi: false }],
      ['Timonier B', 'Voile B', { sorte: 'testDEquipage', libelle: 'Progression', dr: 0, reussi: true }],
      ['Timonier A', 'Voile A', { sorte: 'testDEquipage', libelle: 'Progression', dr: 0, reussi: false }],
    ]);
  });

  it('aucun jet silencieux : chaque Test de routine du jour a au moins une ligne au PV (lignes ≥ jets)', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'commande' });
    const day = get().travelPlan!.log!.slice(-1)[0]!;
    // Un RÉSUMÉ DR par Test (ligne « … : DR … → succès/échec ») au journal du jour, + les entrées.
    const drLines = day.lines.filter((l) => l.entree.sorte === 'testDEquipage').length;
    const kinds = new Set(day.entries!.map((e) => (e.id ?? '').split('-')[1]));
    expect(drLines).toBeGreaterThanOrEqual(kinds.size); // au moins une trace par nature de Test joué
  });

  /**
   * #1291 — UNE surface par dé. Le PV structuré du jour montre déjà, rangée par rangée, le dé de chaque
   * contributeur d'une BANDE : le journal ne le redit plus (le pilote déclare `rowSurface: 'pv'`). Les
   * étapes MONO du MÊME tableau (Forcer le rythme) n'ont AUCUNE rangée au PV — leur ligne de dé reste au
   * journal, et le compte rendu du jour la garde avec les autres lignes du jour.
   */
  it('bande à surface PV : son dé est AU PV et PLUS au journal ; le MONO du même tableau garde SA ligne', () => {
    // Rythme FORCÉ à +1 M (MDG 13 l.95-107 : à la voile, seul +1 est jouable) → un mono `mer-forcer-le-rythme`
    // rejoint le tableau du jour, aux côtés des bandes Progression/Orientation.
    // Un barreur qui peut tenter la Voile (LDB 09 l.30) : aucun prétiré ne l'a.
    banc.setState({ party: get().party.map((h, i) => (i === 0 ? { ...h, skills: [...h.skills, { id: 'voile', characteristic: 'agilite' as const, advances: 10 }] } : h)) });
    get().partirEnVoyage('r1', 'mer', { cadence: 'commande', rythme: 1 });
    const day = get().travelPlan!.log!.slice(-1)[0]!;
    const jets = get().journal.flatMap((e) => (e.sorte === 'jet' ? [e] : []));
    const dit = JSON.stringify(get().journal);
    const rows = (day.entries ?? []).filter((e) => e.d);
    expect(rows.length).toBeGreaterThan(0);
    for (const e of rows) {
      expect(jets.filter((j) => j.camp.roll === e.d!.roll && j.camp.cible === e.d!.target), `dé de bande RE-dit au journal (${e.id}) :\n${dit}`).toEqual([]);
    }
    // Forcer le rythme (MDG 13 l.95-107) : étape MONO du tableau auto-résolu, sans rangée au PV : sa ligne est au journal et aux lignes du jour.
    const monos = jets.filter((j) => 'teste' in j.camp.sujet && ['voile', 'ramer'].includes(j.camp.sujet.teste.skill?.id ?? ''));
    expect(monos, `entrée de dé du MONO attendue au journal :\n${dit}`).toEqual([expect.objectContaining({ camp: expect.objectContaining({ dr: expect.any(Number) }) })]);
    expect(day.lines.map((l) => l.entree).filter((e) => e.sorte === 'jet'), 'le compte rendu du jour garde ce dé').toEqual(monos);
  });
});

describe('traversée JOUR-PAR-JOUR (mer) — cadence manuelle inchangée', () => {
  beforeEach(freshSea);

  it('chaque Test de Navigation ouvre sa cascade (pendingCascade), rien n’est auto-résolu', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const p = get().pendingCascade;
    expect(p?.purpose).toBe('travelDay');
    expect(get().travelPlan!.procesVerbal ?? []).toHaveLength(0); // pas de PV auto en cadence manuelle
  });
});

describe('interruptions (mer) — la route commandée NE muselle PAS les crises', () => {
  beforeEach(freshSea);

  it('une Poursuite en cours force la cascade INTERACTIVE même en route COMMANDÉE (jamais auto-résolue)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0], { cadence: 'commande' })!;
    plan.sea!.crisis = { kind: 'poursuite', label: 'Nef corsaire', distance: 5, escapeAt: 100, foeM: 5, foeTest: { id: 'voile' }, foeSkill: 50 };
    set({ travelPlan: plan } as never);
    runSeaDay(get, set);
    // Une crise en cours bascule la journée ENTIÈRE en cascade interactive (`seaDayAllRoutine`,
    // #275 Ronde 2 cran 3) — décision requise → PAS le PV silencieux.
    expect(get().pendingCascade).toBeTruthy();
    expect(get().pendingCascade!.purpose).toBe('travelDay');
  });
});

// ── FLUVIAL (#91) : la journée de descente de ROUTINE s’auto-résout SANS modale par jet ───────────────

function riverSkill(c: Combatant, skillId: string, advances: number, spec?: string): void {
  const ex = c.skills.find((s) => s.id === skillId && (s.spec ?? null) === (spec ?? null));
  if (ex) ex.advances = Math.max(ex.advances, advances);
  else c.skills.push({ id: skillId, spec, advances } as SkillInstance);
}

function riverCrew(): Combatant[] {
  const gunnar = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Gunnar', seed: 11, id: 'r-gunnar' });
  riverSkill(gunnar, 'ramer', 50);
  riverSkill(gunnar, 'voile', 45);
  riverSkill(gunnar, 'metier', 40, 'Construction de bateaux');
  return [gunnar];
}

const quai = (id: string, label: string) => buildScene({ id, label, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });

function riverMap(km: number): WorldMap {
  return {
    id: 'm', label: 'Le Reik',
    places: [
      { id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } },
      { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } },
    ],
    routes: [{ id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km, modes: ['barge-fluviale', 'pied'], voie: { id: 'fluvial' }, inns: true, perilDie: 0 }],
  };
}

describe('descente FLUVIALE COMMANDÉE (#91) — routine sans modale par jet', () => {
  beforeEach(() => {
    seedBattleRng(7);
    const g = get();
    g.fixerLeGroupe(riverCrew());
    g.chargerLeProjet({ scenes: [quai('quai-a', 'Grünburg'), quai('quai-b', 'Altdorf')], entryId: 'quai-a', worldMap: riverMap(90), projet: null });
    set({ money: { gold: 500, silver: 0, brass: 0 }, travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [], net: { ...get().net, mode: 'local' } } as never);
  });

  it('une journée de routine s’auto-résout d’un bloc (aucun pendingCascade) et enchaîne la halte', () => {
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale', { cadence: 'commande' })!;
    expect(plan.orders!.cadence).toBe('commande');
    set({ travelPlan: plan } as never);
    runRiverDays(get, set);
    expect(get().pendingCascade).toBeNull(); // #91 : plus de modale par jet en route commandée
    expect(get().pendingRest).toBeTruthy(); // la journée s’est jouée puis la halte de nuit s’ouvre
    expect(get().travelPlan!.log, 'le jour joué est relevé').toHaveLength(1);
  });

  it('en JOUR-PAR-JOUR la même journée ouvre la cascade influençable (comportement historique)', () => {
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale', { cadence: 'jourParJour' })!;
    set({ travelPlan: plan } as never);
    runRiverDays(get, set);
    expect(get().pendingCascade).toBeTruthy();
    expect(get().pendingCascade!.purpose).toBe('travelDay');
  });

  it('#351 : un péril-à-choix (Barrage) injecté en cadence COMMANDÉE bascule le jour en INTERACTIF (pas de résolution silencieuse)', () => {
    const routeWithPeril = { ...get().worldMap!.routes[0], riverPerils: [{ perilId: 'barrage', chance: 100 }] };
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), routeWithPeril, 'barge-fluviale', { cadence: 'commande' })!;
    set({ travelPlan: plan, worldMap: { ...get().worldMap!, routes: [routeWithPeril] } } as never);
    runRiverDays(get, set);
    // Le pilote du jour s'arrête sur le choix sans défaut (`cascade.runCascadeImmediate`) : la fenêtre
    // s'ouvre sur la décision, jamais tranchée en silence.
    expect(get().pendingCascade).toBeTruthy();
    expect(get().pendingCascade!.purpose).toBe('travelDay');
  });
});

/**
 * UNE seule définition du défaut de cadence. `DEFAULT_VOYAGE_ORDERS` est la SOURCE : les deux
 * constructeurs de plan et le verbe du noyau (`fixerLaCadence`) la consomment — un plan bâti sans cadence explicite
 * porte donc exactement ces ordres, quel que soit le mode de voyage.
 */
describe('DEFAULT_VOYAGE_ORDERS — source unique du défaut de cadence (mer ⇄ fleuve ⇄ store)', () => {
  beforeEach(() => {
    seedBattleRng(7);
    const g = get();
    g.fixerLeGroupe(riverCrew());
    g.chargerLeProjet({ scenes: [quai('quai-a', 'Grünburg'), quai('quai-b', 'Altdorf')], entryId: 'quai-a', worldMap: riverMap(45), projet: null });
    set({ money: { gold: 500, silver: 0, brass: 0 }, travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [], net: { ...get().net, mode: 'local' } } as never);
  });

  it('buildRiverPlan sans cadence → DEFAULT_VOYAGE_ORDERS (aucun littéral en dur)', () => {
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    expect(plan.orders).toEqual(DEFAULT_VOYAGE_ORDERS);
  });

  it('fixerLaCadence rebâtit les ordres depuis DEFAULT_VOYAGE_ORDERS quand le plan n’en portait pas', () => {
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, orders: undefined } } as never);
    get().fixerLaCadence('commande');
    expect(get().travelPlan!.orders).toEqual({ ...DEFAULT_VOYAGE_ORDERS, cadence: 'commande' });
  });
});

/**
 * #1117 G1 — DURCISSEMENT Z5 des rangées d'équipage : le producteur ne fournit plus de libellé de
 * ligne, il fournit la Compétence lancée en référence (+ le rôle en id, provenance). Le libellé se DÉRIVE au
 * fabricant par le résolveur canonique — « Voile (Chaland) », jamais « Timonier ».
 */
describe('rangées d’équipage — le libellé de ligne est DÉRIVÉ de la Compétence lancée (#1117 G1)', () => {
  beforeEach(freshSea);

  it('chaque contributeur porte sa paire Compétence + son rôle en ID (provenance)', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    let guard = 0;
    while (guard++ < 30 && get().pendingCascade) {
      const p = get().pendingCascade!;
      const cur = p.participants[p.cursor];
      if (cur?.participants?.length) {
        for (const part of cur.participants) {
          expect(part.teste.skill, 'la Compétence lancée est une DONNÉE (id), pas un texte').toBeTruthy();
          expect(part.roleId, 'le rôle tenu voyage en id — provenance').toBeTruthy();
          // Le libellé RENDU vient du catalogue, spécialisation comprise.
          const attendu = refLabel('skills', part.teste.skill!, undefined, get().catalogue);
          expect(attendu.length).toBeGreaterThan(0);
          expect(collectionDuCatalogue('crewRoles', get().catalogue).some((r) => r.label === attendu), 'jamais un libellé de RÔLE').toBe(false);
        }
        return;
      }
      avanceEtapeCascade(get);
    }
  });
});
