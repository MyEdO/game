import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { entreeDeJalon } from '../engine/journal';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { createHero, skillCharacteristicById } from '../engine/character';
import { MINUTES_PER_DAY } from '../engine/clock';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant, ItemInstance, SkillInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { critiqueLu } from '../engine/shipCritical.testkit';
import { runAirDays } from './altitudeDuVol';
import { type TrancheDeVol } from './airVoyageFlow';
import type { CampaignVessel } from './etat';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { avanceJusquAuGenre, draineCascade, type PoseDe } from './cascade.testkit';
import { seaMagicContext } from './combatOrParty';
import { positionDuGroupe } from './compagnies';
import { fixerLesCritiquesDuNavire } from './voyageEnMer/coque';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { buildScene } from './mapSpec';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { devisDeTrajet, refusDuTrajet } from './devisDeTrajet';
import { refusDeDepart } from './travelFlow';
import type { MapRoute, MapRouteTrace, WorldMap } from './worldMap';

/** LE VOL (EER 014 l.7-45 ; DPG 21 l.31-33 ; DPG 29 l.21-66), joué par les verbes de la partie, dés posés à la fenêtre. */
let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const A = lieuDeTest('A');
const B = lieuDeTest('B');
const MOYEN = 'dirigeable-moyen';
const HEURE = 60;
const AUBE = 5 * HEURE;

const apprend = (c: Combatant, id: string, spec?: string): void => {
  c.skills.push({ id, spec, characteristic: skillCharacteristicById(id), advances: 60 } as SkillInstance);
};

/** Trois aérostiers, dont `pilotes` savent la Voile (Aéronef) et le Savoir (Ingénierie). */
function equipage(pilotes: number): Combatant[] {
  return ['Anton', 'Berta', 'Clara'].map((label, i) => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label, motivation: 'explorer', seed: 20 + i, id: `aero-${i}` });
    apprend(h, 'perception');
    if (i < pilotes) { apprend(h, 'voile', 'aeronef'); apprend(h, 'savoir', 'ingenierie'); }
    return h;
  });
}

const trajet = (km: number, extra: Partial<MapRouteTrace> = {}): MapRoute =>
  ({ id: 'r-ciel', a: { id: A }, b: { id: B }, km, modes: [MOYEN, 'gyrocoptere', 'pied'], voie: { id: 'aerien' }, perilDie: 0, ...extra });

const carte = (route: MapRoute): WorldMap => ({
  id: 'm', label: 'Le ciel',
  places: [
    { id: A, label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'aire-a' } },
    { id: B, label: 'Nuln', pos: { x: 90, y: 0 }, scene: { id: 'aire-b' } },
  ],
  routes: [route],
});
const aire = (id: string, label: string) => buildScene({ id, label, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });

interface Depart { km?: number; pilotes?: number; charbon?: number; heure?: number; navire?: string; route?: Partial<MapRouteTrace> }

/** Le groupe et son aéronef à quai en A. */
function aQuai({ km = 100, pilotes = 2, charbon = 80, heure = AUBE, navire = MOYEN, route = {} }: Depart = {}): void {
  banc = ouvrirLeBanc();
  get().fixerLeGroupe(equipage(pilotes));
  get().chargerLeProjet({ scenes: [aire('aire-a', 'Altdorf'), aire('aire-b', 'Nuln')], entryId: 'aire-a', worldMap: carte(trajet(km, route)), projet: null });
  const vessel: CampaignVessel = {
    uid: 'aeronef-1', vehicleId: navire, jauges: {}, escale: A,
    cargo: charbon ? [{ uid: 'soute', cargoId: 'charbon', enc: charbon, basePriceGold: 1 }] : [],
  };
  set({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [], gameTime: MINUTES_PER_DAY + heure, vessel });
}

const REUSSI = 3;
const RATE = 99;
/** Force et direction du vent du départ, au d10 de leur table (MSRC 28 l.5-17). */
const VENT = { calme: 1, modere: 5, fort: 7, tresFort: 9 } as const;
const SOUFFLE = { arriere: 1, cote: 5, contraire: 9 } as const;
type Vent = [force: keyof typeof VENT, direction: keyof typeof SOUFFLE];

type Des = Partial<Record<string, number>>;
/** Les d10 d'une revue du vent : elle le laisse ; elle le change, et le second dé le fait forcir ; un seul au bout de l'échelle. */
const TIENT = [5];
const FORCIT = [1, 1];
const BASCULE = [1];
let revues: number[][] = [];

/** Pose les dés des Tests par leur genre : des réussites, sauf `des`. */
const pose = (des: Des): PoseDe => (e) => des[e.kind] ?? (e.target != null ? REUSSI : undefined);

/** Les d10 que le monde tire (`revues`, dans leur ordre), 5 quand la liste est vide : aucune revue ne change alors le vent. */
function surLesRevues<T>(jeu: () => T): T {
  const des = revues.flat();
  revues = [];
  const int = vi.spyOn(battleRng(), 'int').mockImplementation((min, max) => (max === 10 ? des.shift() ?? 5 : min + Math.floor((max - min) / 2)));
  try { return jeu(); } finally { int.mockRestore(); }
}

type Choix = Partial<Record<string, string | string[]>>;
/** Joue la cascade ouverte jusqu'à la halte ou l'arrivée ; rend les genres joués. */
const joueLeJour = (des: Des = {}, choix: Choix = {}): string[] => surLesRevues(() => draineCascade(get, 200, pose(des), (e) => {
  const c = choix[e.kind];
  return Array.isArray(c) ? c.shift() : c;
}));
const decolle = ([force, direction]: Vent = ['calme', 'arriere'], { mode = MOYEN, auSol = [] as number[][] } = {}) => {
  revues = [[VENT[force], SOUFFLE[direction]], ...auSol];
  surLesRevues(() => get().partirEnVoyage('r-ciel', mode, { cadence: 'jourParJour' }));
};
const dort = () => surLesRevues(() => { get().fenetreValider('repos'); while (get().pendingCascade && get().pendingCascade!.purpose !== 'travelDay') draineCascade(get, 1); });
/** Joue la cascade ouverte jusqu'à la première étape du genre `genre`. */
const jusquA = (genre: string) => surLesRevues(() => avanceJusquAuGenre(get, genre, pose({})));
const charbonEnSoute = () => (get().vessel?.cargo ?? []).reduce((n, l) => n + (l.cargoId === 'charbon' ? l.enc : 0), 0);
const dernierJour = () => garanti(get().travelPlan?.log?.[get().travelPlan!.log!.length - 1] ?? get().travelRecap?.days.slice(-1)[0], 'vol', 'jour clos');
const tranches = (): TrancheDeVol[] => garanti(dernierJour().air, 'vol', 'instantané du jour').tranches;

/** Les dés du monde s'arrêtent à la fenêtre, où le test les pose. */
const fixerLesDes = (): void => { setDesFixes(true); onTestFinished(resetDesFixes); };

beforeEach(() => { revues = []; });

describe('le jour de vol', () => {
  it('deux pilotes : quatre tranches coupées aux revues, 40 Enc de charbon, 144 km, halte à bord jusqu’à l’aube', () => {
    aQuai({ km: 500 });
    decolle();
    expect(get().vessel?.escale).toBeUndefined();
    const depart = get().gameTime;
    const genres = joueLeJour();
    expect(genres, 'aucune revue ne peut lever de tempête sur un vent calme').not.toContain('volGuet');
    expect(tranches().map((tr) => [(tr.debut - MINUTES_PER_DAY) / HEURE, tr.minutes / HEURE, tr.km, tr.propulsion]))
      .toEqual([[5, 7, 42, 'turbine-aeronautique'], [12, 6, 36, 'turbine-aeronautique'], [18, 6, 36, 'turbine-aeronautique'], [24, 5, 30, 'turbine-aeronautique']]);
    expect(get().travelPlan?.kmDone).toBe(144);
    expect(charbonEnSoute()).toBe(40);
    expect(dernierJour().air).toMatchObject({ altitude: 100, carburant: { cargaison: 'charbon', brule: 40, reste: 40 } });
    expect(get().pendingRest?.travelHalt).toBe(true);
    expect(get().gameTime).toBe(depart + 13 * HEURE);
    dort();
    expect(get().gameTime).toBe(depart + MINUTES_PER_DAY);
    expect(get().travelPlan?.air?.altitude).toBe(100);
  });

  it('un seul pilote : douze heures de vol, atterrissage, nuit au sol, décollage au matin', () => {
    aQuai({ km: 500, pilotes: 1 });
    decolle();
    const genres = joueLeJour();
    expect(genres.slice(-1)).toEqual(['volAtterrissage']);
    expect(tranches().map((tr) => tr.minutes / HEURE)).toEqual([7, 5]);
    expect(get().travelPlan?.air?.altitude).toBe(0);
    expect(get().pendingRest?.travelHalt).toBe(true);
    dort();
    expect(joueLeJour().filter((k) => k === 'volDecollage')).toHaveLength(1);
  });

  it('un seul pilote, de nuit : le départ attend l’aube ; deux pilotes s’envolent', () => {
    aQuai({ pilotes: 1, heure: 22 * HEURE });
    decolle();
    expect(get().travelPlan).toBeNull();
    expect(get().pendingDeparture).toMatchObject({ cause: 'nuit', mode: MOYEN });
    aQuai({ km: 500, heure: 22 * HEURE });
    decolle();
    const depart = get().gameTime;
    joueLeJour();
    expect(tranches().map((tr) => tr.minutes / HEURE)).toEqual([2, 5]);
    expect(get().gameTime, 'la nuit volée se passe à la halte').toBe(depart);
    dort();
    expect(get().gameTime).toBe(depart + 7 * HEURE);
  });

  it('l’arrivée avance l’horloge des heures volées et pose l’appareil à quai', () => {
    aQuai({ km: 60 });
    decolle();
    const depart = get().gameTime;
    joueLeJour();
    expect(get().travelPlan).toBeNull();
    expect(positionDuGroupe(get())?.lieu).toBe(B);
    expect(get().gameTime).toBe(depart + 10 * HEURE);
    expect(get().vessel?.escale).toBe(B);
    expect(get().travelRecap?.days.slice(-1)[0].air?.altitude).toBe(0);
  });

  it('l’atterrissage raté à l’arrivée retarde l’heure d’arrivée', () => {
    aQuai({ km: 60 });
    decolle();
    const depart = get().gameTime;
    joueLeJour({ volAtterrissage: RATE });
    const retard = tranches().slice(-1)[0];
    expect(retard).toMatchObject({ km: 0 });
    expect(retard.propulsion).toBeUndefined();
    expect(retard.minutes).toBeGreaterThanOrEqual(HEURE);
    expect(get().gameTime).toBe(depart + 10 * HEURE + retard.minutes);
  });
});

describe('le décollage', () => {
  it('raté : les heures perdues au sol, puis l’envol ; stupéfiant : la coque prend le dé', () => {
    aQuai({ km: 500, pilotes: 1 });
    set({ party: get().party.map((h) => ({ ...h, characteristics: { ...h.characteristics, agilite: 10 }, skills: h.skills.map((c) => (c.id === 'voile' ? { ...c, advances: 1 } : c)) })) });
    const cible = () => garanti(get().pendingCascade?.participants.find((e) => e.kind === 'volDecollage'), 'volDecollage', 'étape');
    decolle();
    jusquA('volDecollage');
    expect(cible().stake).toMatchObject({ key: { kind: 'vol-decollage' } });
    revues = [[10]];
    joueLeJour({ volDecollage: RATE });
    const [sol, vol] = tranches();
    expect(sol.propulsion).toBeUndefined();
    expect([sol.km, sol.minutes % HEURE]).toEqual([0, 0]);
    expect(sol.minutes).toBeGreaterThanOrEqual(HEURE);
    expect(vol.propulsion).toBe('turbine-aeronautique');
    expect(sol.minutes + vol.minutes).toBe(7 * HEURE);
    expect(get().vessel?.wounds, 'le dé de 10, moins le BE 4 d’une coque de 20 (MSRC 29 l.5)').toEqual({ current: 14, max: 20 });
  });
});

describe('les propulsions', () => {
  it('la soute vide en route : le reste de la tranche aux ailettes', () => {
    aQuai({ km: 500, charbon: 20 });
    decolle();
    joueLeJour({}, { volPropulsion: 'turbine-aeronautique' });
    const [un, deux, trois] = tranches();
    expect([un.propulsion, un.minutes]).toEqual(['turbine-aeronautique', 7 * HEURE]);
    expect([deux.propulsion, deux.minutes, deux.km]).toEqual(['turbine-aeronautique', 5 * HEURE, 30]);
    expect([trois.propulsion, trois.minutes, trois.km]).toEqual(['ailettes', HEURE, 2]);
    expect(charbonEnSoute()).toBe(0);
  });

  it('le choix s’offre à la première tranche, la turbine d’office quand la soute couvre la tranche, les ailettes sinon', () => {
    const defautAvec = (charbon: number) => {
      aQuai({ km: 500, charbon });
      decolle();
      return jusquA('volPropulsion');
    };
    expect(defautAvec(80)).toMatchObject({ defaultChoice: 'turbine-aeronautique', options: [{ key: 'turbine-aeronautique' }, { key: 'ailettes' }] });
    expect(defautAvec(8).defaultChoice).toBe('ailettes');
    aQuai({ km: 500 });
    decolle();
    revues = [TIENT, BASCULE];
    expect(joueLeJour().filter((k) => k === 'volPropulsion'), 'au départ, puis au vent changé').toHaveLength(2);
  });
});

describe('l’altitude choisie (EER 014 l.11, l.45 ; DPG 29 l.27)', () => {
  const PLAFOND = 2000;
  const auBallon = (n: number) => subirLesCritiques(banc, { file: Array.from({ length: n }, () => ({ id: 'ballon' })) }, { altitude: 5 });
  /** Le premier jour de vol à `pieds`, sous `propulsion`, la soute à `charbon` : ce qu'il a brûlé. */
  const unJour = (pieds: number | undefined, propulsion: string, charbon = 120): number => {
    aQuai({ km: 900, charbon });
    decolle();
    joueLeJour({}, { volPropulsion: propulsion, ...(pieds ? { volAltitude: String(pieds) } : {}) });
    return charbon - charbonEnSoute();
  };
  const offre = () => garanti(jusquA('volAltitude').options, 'volAltitude', 'options').map(({ key, detail }) => [key, detail]);

  it('la croisière, puis chaque tranche jusqu’au plafond en vigueur, le charbon de l’heure au détail', () => {
    aQuai({ km: 500 });
    decolle();
    expect(offre()).toEqual([
      ['100', 'Aucun carburant de plus'], ['500', 'Aucun carburant de plus'], ['1000', '2 Enc de Charbon de plus par heure'],
      ['1500', '4 Enc de Charbon de plus par heure'], [String(PLAFOND), '6 Enc de Charbon de plus par heure'],
    ]);
    expect(get().pendingCascade!.participants[get().pendingCascade!.cursor].defaultChoice).toBe('100');
    aQuai({ km: 500 });
    auBallon(2);
    decolle();
    expect(offre().map(([pieds]) => pieds), 'deux Critiques du ballon').toEqual(['100', '500', '1000']);
    aQuai({ km: 500 });
    auBallon(3);
    decolle();
    expect(offre().map(([pieds]) => pieds), 'trois').toEqual(['100', '500']);
  });

  it.each([['turbine-aeronautique', 40], ['ailettes', 0]])('à 1 000 pieds, 2 Enc de plus par heure sous %s ; en croisière, le charbon de la marche seule', (propulsion, marche) => {
    expect(unJour(undefined, propulsion)).toBe(marche);
    expect(unJour(100, propulsion)).toBe(marche);
    expect(unJour(500, propulsion)).toBe(marche);
    expect(unJour(1000, propulsion)).toBe(marche + 24 * 2);
    expect(get().travelPlan?.air?.altitude).toBe(1000);
    expect(dernierJour().air).toMatchObject({ altitude: 1000, carburant: { brule: marche + 48, reste: 120 - marche - 48 } });
  });

  it('le lendemain reprend l’altitude choisie, bornée au plafond en vigueur', () => {
    unJour(1000, 'ailettes', 170);
    dort();
    expect(jusquA('volAltitude').defaultChoice).toBe('1000');
    unJour(2000, 'ailettes', 170);
    auBallon(1);
    dort();
    expect(jusquA('volAltitude').defaultChoice).toBe('1500');
    jusquA('volPropulsion');
    expect(get().travelPlan?.air?.altitude).toBe(1500);
  });

  it('la soute vide, l’appareil redescend à 500 pieds, au journal, et vole aux ailettes', () => {
    expect(unJour(1000, 'ailettes', 20)).toBe(20);
    expect(get().travelPlan?.air?.altitude).toBe(500);
    expect(faitsDe(get().journal).flatMap((f) => (f.genre === 'jauge' && f.jauge === 'altitude' ? [[f.valeur, f.total]] : []))).toEqual([[-500, 500]]);
    expect(tranches().map(({ propulsion, minutes, km }) => [propulsion, minutes / HEURE, km]), 'dix heures à 1 000 pieds, puis le reste du jour')
      .toEqual([['ailettes', 7, 14], ['ailettes', 3, 6], ['ailettes', 3, 6], ['ailettes', 6, 12], ['ailettes', 5, 10]]);
  });

  it('une altitude que la soute ne tient pas n’est pas offerte', () => {
    aQuai({ km: 500, charbon: 0 });
    decolle();
    expect(offre().map(([pieds]) => pieds)).toEqual(['100', '500']);
  });

  it('l’appareil qui ne brûle aucune cargaison monte sans surcoût', () => {
    aQuai({ km: 150, pilotes: 1, navire: 'gyrocoptere', charbon: 5 });
    set({ party: get().party.slice(0, 1) });
    decolle(['calme', 'arriere'], { mode: 'gyrocoptere' });
    expect(offre().map(([, detail]) => detail)).toEqual(offre().map(() => 'Aucun carburant de plus'));
    joueLeJour({}, { volAltitude: '1000' });
    expect([charbonEnSoute(), tranches().reduce((n, { minutes }) => n + minutes, 0)]).toEqual([5, 7.5 * HEURE]);
  });
});

describe('un Critique du moteur (EER 014 l.99)', () => {
  const MOTEUR = critiqueLu('dirigeable', 'moteur', null).critique.rangee.id;
  const avarier = (n: number) => set({ vessel: { ...get().vessel!, criticals: Array<string>(n).fill(MOTEUR) } });

  it('réduit la vitesse d’un quart, turbines et ailettes ; deux se multiplient', () => {
    const kmh = (critiques: number, propulsion: string) => {
      aQuai({ km: 500 });
      avarier(critiques);
      decolle();
      joueLeJour({}, { volPropulsion: propulsion });
      return tranches()[0].km / (tranches()[0].minutes / HEURE);
    };
    expect([0, 1, 2].map((n) => kmh(n, 'turbine-aeronautique'))).toEqual([6, 4.5, 3.375]);
    expect([0, 1].map((n) => kmh(n, 'ailettes'))).toEqual([2, 1.5]);
  });

  it('retire un DR au Test de Voile du décollage', () => {
    const drDuDecollage = (critiques: number) => {
      aQuai();
      avarier(critiques);
      decolle();
      const { id } = jusquA('volDecollage');
      surLesRevues(() => draineCascade(get, 1, pose({})));
      return garanti(get().pendingCascade?.participants.find((e) => e.id === id)?.result?.sl, id, 'DR');
    };
    expect([1, 2].map((n) => drDuDecollage(n) - drDuDecollage(0))).toEqual([-1, -2]);
  });
});

describe('le vent', () => {
  it('le louvoyage réussi garde la part du vent de côté ; raté, elle est perdue ; sous 0 DR, la réussite est un échec', () => {
    const kmDeLaPremiere = (de: number, savoir = true) => {
      aQuai({ km: 500 });
      if (!savoir) set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'savoir') })) });
      decolle(['modere', 'cote']);
      joueLeJour({ volVirementDeBord: de });
      return tranches()[0].km;
    };
    expect(kmDeLaPremiere(REUSSI)).toBeCloseTo(44.1);
    expect(kmDeLaPremiere(RATE)).toBe(42);
    const cible = () => {
      aQuai({ km: 500 });
      decolle(['modere', 'cote']);
      return garanti(jusquA('volVirementDeBord').target, 'louvoyage', 'cible');
    };
    const juste = Math.floor(cible() / 10) * 10; // réussite à 0 DR
    expect(kmDeLaPremiere(juste)).toBeCloseTo(44.1);
    expect(kmDeLaPremiere(juste, false), 'sans Savoir (Ingénierie), −3 DR').toBe(42);
  });
});

describe('les ailettes au vent contraire (EER 014 l.41)', () => {
  it('elles n’y perdent rien, la turbine un cinquième ; l’arrière les aide', () => {
    const kmh = (direction: Vent[1], propulsion: string) => {
      aQuai({ km: 500 });
      decolle(['fort', direction]);
      joueLeJour({}, { volPropulsion: propulsion });
      return tranches()[0].km / (tranches()[0].minutes / HEURE);
    };
    expect(kmh('contraire', 'ailettes')).toBe(2);
    expect(kmh('contraire', 'turbine-aeronautique')).toBeCloseTo(4.8);
    expect(kmh('arriere', 'ailettes')).toBeCloseTo(2.4);
  });
});

describe('la tempête', () => {
  /** Vent Fort contraire au départ, qui passe Très fort à la première revue. */
  const enTempete = (apres: number[][] = []) => { aQuai({ km: 500 }); decolle(['fort', 'contraire']); revues = [FORCIT, ...apres]; };

  it('au départ : l’appareil attend au sol que le vent faiblisse', () => {
    aQuai({ km: 500 });
    decolle(['tresFort', 'cote'], { auSol: [BASCULE] });
    joueLeJour();
    expect(tranches()[0]).toMatchObject({ km: 0, minutes: 7 * HEURE });
    expect(tranches()[1].km).toBeGreaterThan(0);
  });

  it('le télescope du guetteur lui donne 20 de plus à son guet (VDM 21 l.109)', () => {
    const cible = (items: ItemInstance[]) => {
      aQuai({ km: 500 });
      set({ party: get().party.map((h) => ({ ...h, items })) });
      decolle(['fort', 'contraire']);
      revues = [FORCIT];
      jusquA('volGuet');
      const { participants, cursor } = get().pendingCascade!;
      return participants[cursor].target!;
    };
    expect(cible([{ ...garanti(itemFromTrappingById('telescope', idsDeTest), 'telescope', 'objet'), equipped: true }]) - cible([])).toBe(20);
  });

  it('annoncée par le guetteur : se poser avant ; non annoncée : le choix de tempête', () => {
    enTempete();
    const vu = joueLeJour({}, { volTempeteAvant: 'sePoser' });
    expect(vu).toContain('volTempeteAvant');
    expect(vu).not.toContain('volTempete');
    expect(tranches().slice(1).every((tr) => tr.km === 0 && !tr.propulsion)).toBe(true);
    enTempete();
    const surpris = joueLeJour({ volGuet: RATE });
    expect(surpris).not.toContain('volTempeteAvant');
    expect(surpris).toContain('volTempete');
  });

  it('se poser : raté, l’appareil doit tenir l’air', () => {
    enTempete();
    const genres = joueLeJour({ volAtterrissage: RATE }, { volTempeteAvant: 'continuer', volTempete: ['sePoser', 'tenir', 'tenir'] });
    expect(genres.slice(genres.indexOf('volTempete'), genres.indexOf('volTempete') + 3)).toEqual(['volTempete', 'volAtterrissage', 'volTenirLAir']);
    expect(tranches()[1]).toMatchObject({ tempete: 'tenir', km: 0 });
  });

  it('tenir l’air : aucun km, charbon doublé ; raté, un Critique et 2d10 pieds perdus', () => {
    enTempete();
    fixerLesDes();
    joueLeJour({ volTenirLAir: RATE, localisationDeNavire: 65 }, { volTempeteAvant: 'continuer', volTempete: 'tenir' });
    expect(get().vessel?.criticals).toEqual(['moteur-aerien', 'moteur-aerien', 'moteur-aerien']);
    const [avant, dedans] = tranches();
    expect(avant.km).toBeGreaterThan(0);
    expect(dedans).toMatchObject({ km: 0, tempete: 'tenir', minutes: 6 * HEURE });
    expect(get().travelPlan?.air?.altitude, 'trois tranches à 10 pieds').toBe(100 - 30);
    // 7 h de marche, puis 17 h au double : 41 h à 10 Enc par 6 h.
    expect(dernierJour().air?.carburant?.brule).toBe(Math.ceil((41 * 10) / 6));
  });

  it('tombé trop bas, l’appareil s’écrase : trajet arrêté, navire perdu, le groupe à pied au lieu le plus proche (EER 014 l.109)', () => {
    enTempete([[10, 10], TIENT, [10, 10]]);
    const depart = get().gameTime;
    const genres = joueLeJour({ volTenirLAir: RATE, ecrasementSaut: RATE }, { volTempeteAvant: 'continuer', volTempete: 'tenir', ecrasementDestin: 'oui' });
    expect(faitsDe(get().journal).flatMap((f) => (f.genre === 'jauge' && f.jauge === 'altitude' ? [[f.valeur, f.total]] : []))).toEqual([[-20, 80], [-80, 0]]);
    expect(critiquesDeNavireDe(get().journal).map((c) => c.localisation)).toEqual(['coque', 'coque']);
    expect(genres.slice(genres.indexOf('ecrasementSaut'))).toEqual(['ecrasementSaut', 'ecrasementDestin', 'ecrasementDestin', 'ecrasementDestin']);
    expect([get().travelPlan, get().vessel, get().pendingRest]).toEqual([null, null, null]);
    expect(positionDuGroupe(get())?.lieu).toBe(A);
    expect(get().gameTime).toBeGreaterThan(depart);
    expect(get().party.map((h) => [h.wounds.current === h.wounds.max, !!h.outOfRencontre])).toEqual([[true, false], [true, false], [true, false]]);
    expect(get().journal.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'perche' ? [e.detail.redescend] : []))).toEqual([true, true, true]);
    expect(get().journal).toContainEqual(entreeDeJalon({ flux: 'voyage', moment: 'ecrasement', lieu: { id: A, nom: 'Altdorf' } }));
  });

  it('fuir : l’appareil recule de 125 % de sa vitesse, jamais sous 0 km, jusqu’à ce que le vent faiblisse', () => {
    enTempete([TIENT, BASCULE]);
    const genres = joueLeJour({}, { volTempeteAvant: 'continuer', volTempete: 'fuir' });
    const [avant, fuite, encore, repris] = tranches();
    expect(genres.filter((k) => k === 'volTempete'), 'se poser se retente à chaque revue').toHaveLength(2);
    expect(avant.km).toBeCloseTo(42 * 0.8);
    expect([fuite.tempete, encore.tempete, repris.tempete]).toEqual(['fuir', 'fuir', undefined]);
    expect(fuite.km + encore.km).toBeCloseTo(-avant.km);
    expect(fuite.km).toBeCloseTo(-avant.km);
    expect(repris.km).toBeGreaterThan(0);
    expect(get().travelPlan?.kmDone).toBeCloseTo(repris.km);
  });
});

describe('« Tenir l’air » raté (EER 014 l.29)', () => {
  /** En vol dans la tempête levée de `direction`, ses dés posés. */
  const enTempete = (direction: 'cote' | 'contraire') => {
    aQuai({ km: 500 });
    decolle(['fort', direction]);
    fixerLesDes();
    revues = [FORCIT, BASCULE];
  };
  const TENIR = { volTempeteAvant: 'continuer', volTempete: 'tenir' };
  const suiteDe = (genres: string[], n: number) => genres.slice(genres.indexOf('volTenirLAir') + 1).slice(0, n);
  const altitudes = () => faitsDe(get().journal).flatMap((f) => (f.genre === 'jauge' && f.jauge === 'altitude' ? [f.valeur] : []));

  it.each([
    ['de face', 'contraire', 40, 12, 'coque-aerien', []],
    ['de côté', 'cote', 40, 7, 'ballon-aerien', []],
    ['de face, au Pont', 'contraire', 55, 9, 'pont-aerien', ['testDeclencheEnBande']],
  ] as const)('vent %s : le Critique, une seule perte d’altitude, puis la tranche', (_, direction, d100, pieds, critique, epreuve) => {
    enTempete(direction);
    const volees: number[] = [];
    const genres = surLesRevues(() => draineCascade(get, 200, (e) => {
      if (['localisationDeNavire', 'altitudePerdue', 'testDeclencheEnBande'].includes(e.kind)) volees.push(get().travelPlan!.air!.jour!.tranches.length);
      return pose({ volTenirLAir: RATE, localisationDeNavire: d100, altitudePerdue: pieds })(e);
    }, (e) => TENIR[e.kind as keyof typeof TENIR]));
    expect(suiteDe(genres, 3 + epreuve.length)).toEqual(['localisationDeNavire', 'altitudePerdue', ...epreuve, 'volRevueDuVent']);
    expect(new Set(volees), 'la tranche attend la file').toEqual(new Set([1]));
    expect(get().vessel?.criticals).toEqual([critique]);
    expect(altitudes()).toEqual([-pieds]);
    expect(tranches()[1]).toMatchObject({ km: 0, tempete: 'tenir', minutes: 6 * HEURE });
  });

  it('le Pont frappe qui n’a pas pris d’autre station, l’épingle du joueur d’abord (EER 014 l.83)', () => {
    const eprouves = (epingle?: string) => {
      enTempete('contraire');
      const livre = livreDe(get().catalogue);
      banc.recomposer(catalogueDeTest({ ...livre, 'vehicles.json': livre['vehicles.json']!.map((x) => (x.id === MOYEN ? { ...x, stations: [...x.stations!, { station: { id: 'greement' as never } }] } : x)) }));
      if (epingle) set({ party: get().party.map((h, i) => (i ? h : { ...h, station: epingle })) });
      const ids: string[] = [];
      surLesRevues(() => draineCascade(get, 200, (e) => {
        if (e.kind === 'testDeclencheEnBande') ids.push(...(e.participants ?? []).map((r) => r.id));
        return pose({ volTenirLAir: RATE, localisationDeNavire: 55, altitudePerdue: 5 })(e);
      }, (e) => TENIR[e.kind as keyof typeof TENIR]));
      return [...new Set(ids)];
    };
    expect(eprouves()).toEqual(['aero-0', 'aero-1', 'aero-2']);
    expect(eprouves('greement')).toEqual(['aero-1', 'aero-2']);
  });

  it('une brèche vide 10 Enc de la cale, une seule fois, au journal ; celle d’avant ne se repaie pas (EER 014 l.66)', () => {
    const selPerdu = (d100: number, criticals: string[]) => {
      enTempete('contraire');
      set({ vessel: { ...get().vessel!, criticals, cargo: [{ uid: 'fret', cargoId: 'sel', enc: 25, basePriceGold: 1 }, ...get().vessel!.cargo!] } });
      joueLeJour({ volTenirLAir: RATE, localisationDeNavire: d100, altitudePerdue: 5 }, TENIR);
      const pertes = faitsDe(get().journal).flatMap((f) => (f.genre === 'chargement' && f.objet?.id === 'sel' ? [f.valeur] : []));
      return [pertes, get().vessel!.cargo!.find((l) => l.cargoId === 'sel')?.enc];
    };
    expect(selPerdu(40, [])).toEqual([[-10], 15]);
    expect(selPerdu(65, ['coque-aerien'])).toEqual([[], 25]);
  });

  it('le moteur touché ralentit dès la tranche suivante (EER 014 l.99)', () => {
    enTempete('contraire');
    joueLeJour({ volTenirLAir: RATE, localisationDeNavire: 65, altitudePerdue: 5 }, TENIR);
    expect(tranches()[2].km / (tranches()[2].minutes / HEURE)).toBeCloseTo(6 * 0.75 * 0.8);
  });

  it('au quatrième Critique du ballon, l’appareil se pose avant la tranche (EER 014 l.103)', () => {
    enTempete('cote');
    set({ vessel: { ...get().vessel!, criticals: Array<string>(3).fill('ballon-aerien') } });
    const genres = joueLeJour({ volAtterrissage: RATE, volTenirLAir: RATE, localisationDeNavire: 40 }, { ...TENIR, volTempete: 'sePoser' });
    expect(genres.slice(genres.indexOf('volAtterrissage'))).toEqual(expect.arrayContaining(['volTenirLAir', 'localisationDeNavire', 'volAtterrissage']));
    expect(suiteDe(genres, 2)).toEqual(['localisationDeNavire', 'volAtterrissage']);
    expect(get().travelPlan?.air?.altitude).toBe(0);
    expect(tranches().some((tr) => tr.tempete)).toBe(false);
  });
});

describe('la tempête, au bord des tranches', () => {
  it('le décollage retardé ne s’achève pas dans la tempête qui s’est levée', () => {
    aQuai({ km: 500, heure: 11 * HEURE });
    decolle(['fort', 'contraire']);
    revues = [FORCIT];
    const genres = joueLeJour({ volDecollage: RATE });
    expect(genres.filter((k) => /^vol(Decollage|Guet|Tempete|Atterrissage)/.test(k))).toEqual(['volDecollage']);
    expect(tranches().every((tr) => !tr.propulsion && tr.km === 0)).toBe(true);
    expect(get().travelPlan?.air?.altitude).toBe(0);
  });

  it('retardé jusqu’à midi pile, il attend au sol que la tempête levée à midi tombe, puis s’envole sans nouveau Test', () => {
    aQuai({ km: 500, heure: 11 * HEURE });
    decolle(['fort', 'contraire']);
    const de = jusquA('volDecollage').target! + 1;
    revues = [FORCIT, BASCULE];
    const genres = joueLeJour({ volDecollage: de });
    expect(genres.filter((k) => /^vol(Decollage|Tempete|Atterrissage)/.test(k))).toEqual(['volDecollage']);
    expect(tranches().map((tr) => [tr.minutes / HEURE, tr.km > 0])).toEqual([[1, false], [6, false], [6, true], [5, true]]);
  });

  it('retardé jusqu’au soir d’un seul pilote, il reste au sol : ni vol, ni atterrissage à rater', () => {
    aQuai({ km: 500, heure: 17 * HEURE, pilotes: 1 });
    decolle();
    expect(joueLeJour({ volDecollage: RATE, volAtterrissage: RATE })).not.toContain('volAtterrissage');
    expect(get().travelPlan).toMatchObject({ kmDone: 0, air: { altitude: 0 } });
    expect(get().vessel?.wounds).toBeUndefined();
  });

  it('fuir par vent de côté allonge la route, sans rien reprendre du chemin fait', () => {
    aQuai({ km: 500 });
    decolle(['fort', 'cote']);
    revues = [FORCIT, BASCULE];
    joueLeJour({}, { volTempeteAvant: 'continuer', volTempete: 'fuir' });
    const [avant, fuite, repris] = tranches();
    expect(fuite).toMatchObject({ tempete: 'fuir', minutes: 6 * HEURE });
    expect(fuite.km).toBeCloseTo(-6 * 6 * 1.25);
    expect(get().travelPlan?.km).toBeCloseTo(500 + 45);
    expect(repris.km).toBeGreaterThan(0);
    expect(get().travelPlan?.kmDone).toBeCloseTo(tranches().slice(2).reduce((n, tr) => n + tr.km, avant.km));
  });

  it('le soir d’un seul pilote : l’atterrissage raté dans la tempête le fait tenir l’air jusqu’à la revue suivante', () => {
    aQuai({ km: 500, pilotes: 1 });
    decolle(['fort', 'contraire']);
    revues = [FORCIT];
    const atterrissages = [RATE, REUSSI];
    const genres = surLesRevues(() => draineCascade(get, 200, (e) => (e.kind === 'volAtterrissage' ? atterrissages.shift() : pose({})(e)), (e) => ({ volTempeteAvant: 'continuer', volTempete: 'tenir' } as Choix)[e.kind] as string | undefined));
    expect(genres.filter((k) => k === 'volAtterrissage')).toHaveLength(2);
    expect(tranches().map((tr) => [tr.minutes / HEURE, tr.tempete])).toEqual([[7, undefined], [5, 'tenir'], [1, 'tenir']]);
    expect(get().travelPlan?.air?.altitude).toBe(0);
  });

  it('se poser avant la tempête, raté : les heures perdues passent au sol', () => {
    aQuai({ km: 500 });
    decolle(['fort', 'contraire']);
    revues = [FORCIT];
    joueLeJour({ volAtterrissage: RATE }, { volTempeteAvant: 'sePoser' });
    const [, retard] = tranches();
    expect(retard).toMatchObject({ km: 0, debut: MINUTES_PER_DAY + 12 * HEURE });
    expect(retard.minutes % HEURE).toBe(0);
    expect(get().travelPlan?.air?.altitude).toBe(0);
  });
});

describe('sans pilote ou sans propulsion', () => {
  const tuerLesPilotes = () => set({ party: get().party.map((h) => (h.skills.some((c) => c.spec === 'aeronef') ? { ...h, dead: true } : h)) });
  const remorque = () => tranches().filter((tr) => !tr.propulsion && tr.km > 0);

  it('le pilote mort au sol, le groupe tire l’appareil six heures par jour, sans aucun Test de pilotage', () => {
    aQuai({ km: 200, pilotes: 1 });
    decolle();
    joueLeJour();
    const fait = get().travelPlan!.kmDone;
    tuerLesPilotes();
    dort();
    expect(joueLeJour()).not.toContain('volDecollage');
    expect(remorque().reduce((n, tr) => n + tr.minutes, 0)).toBe(6 * HEURE);
    expect(get().travelPlan?.kmDone).toBeCloseTo(fait + 12);
  });

  it('les pilotes morts en vol, l’appareil se pose avant d’être tiré', () => {
    aQuai({ km: 500 });
    decolle();
    joueLeJour();
    tuerLesPilotes();
    dort();
    joueLeJour();
    expect(tranches()[0]).toMatchObject({ km: 0 });
    expect(tranches().some((tr) => tr.propulsion)).toBe(false);
    expect(remorque()).not.toHaveLength(0);
    expect(get().travelPlan?.air?.altitude).toBe(0);
  });

  it('le réservoir vide en route : l’appareil arrive en remorque, sans refaire le plein', () => {
    aQuai({ km: 150, pilotes: 1, navire: 'gyrocoptere', charbon: 0 });
    set({ party: get().party.slice(0, 1) });
    decolle(['fort', 'contraire'], { mode: 'gyrocoptere' });
    const vols: TrancheDeVol[] = [];
    for (let i = 0; i < 6 && get().travelPlan; i++) {
      if (get().pendingRest) dort();
      joueLeJour();
      vols.push(...tranches());
    }
    expect(positionDuGroupe(get())?.lieu).toBe(B);
    expect(vols.filter((tr) => tr.propulsion).reduce((n, tr) => n + tr.minutes, 0)).toBe(8 * HEURE);
    expect(vols.reduce((n, tr) => n + tr.km, 0)).toBeCloseTo(150);
  });
});

describe('le ballon crevé (EER 014 l.103)', () => {
  const crever = (n: number) => subirLesCritiques(banc, { file: Array.from({ length: n }, () => ({ id: 'ballon' })) }, { altitude: 5 });
  const altitude = () => get().travelPlan?.air?.altitude;
  /** À cette croisière, sous l'altitude qui coûte du charbon. */
  const partiA = (altitudeDeCroisiere: number) => {
    aQuai({ km: 500 });
    const livre = livreDe(get().catalogue);
    const navigation = livre['air-navigation.json']!;
    banc.recomposer(catalogueDeTest({ ...livre, 'air-navigation.json': { ...navigation, altitudeDeCroisiere, hauteAltitude: { ...navigation.hauteAltitude, audelaDe: 5000 } } }));
  };

  it('un Critique : la croisière se borne au plafond abaissé, réparé elle le retrouve', () => {
    partiA(1800);
    crever(1);
    decolle();
    joueLeJour();
    expect([altitude(), dernierJour().air?.altitude]).toEqual([1500, 1500]);
    fixerLesCritiquesDuNavire(get, set, get().vessel!, []);
    dort();
    joueLeJour();
    expect(altitude()).toBe(1800);
  });

  it('un Critique en vol coûte le dé d’altitude, au journal ; au quatrième, seul l’atterrissage pose (DPG 29 l.21)', () => {
    aQuai({ km: 500 });
    decolle();
    joueLeJour();
    subirLesCritiques(banc, { file: [{ id: 'ballon' }] }, { altitude: 15 });
    expect(altitude()).toBe(85);
    expect(faitsDe(get().journal).flatMap((f) => (f.genre === 'jauge' ? [[f.jauge, f.valeur, f.total]] : []))).toContainEqual(['altitude', -15, 85]);
    subirLesCritiques(banc, { file: [{ id: 'ballon' }, { id: 'ballon' }, { id: 'ballon' }] }, { altitude: 5 });
    expect(altitude()).toBe(1);
  });

  it('quatre Critiques en vol : l’appareil se pose, dit pourquoi, et continue en remorque ; réparé, il redécolle', () => {
    aQuai({ km: 500 });
    decolle();
    joueLeJour();
    crever(4);
    dort();
    expect(jusquA('volAtterrissage').label).toBe('Atterrissage forcé : l’appareil ne tient plus l’air');
    const suite = joueLeJour();
    expect([altitude(), suite.includes('volDecollage'), tranches().some((tr) => tr.propulsion), tranches().some((tr) => tr.km > 0)]).toEqual([0, false, false, true]);
    const refusDits = () => get().journal.filter((e) => e.sorte === 'refus' && e.raison.motif === 'plafondNul').length;
    expect(refusDits()).toBe(0);
    dort();
    expect(joueLeJour()).not.toContain('volDecollage');
    expect([refusDits(), altitude()]).toEqual([1, 0]);
    fixerLesCritiquesDuNavire(get, set, get().vessel!, []);
    dort();
    expect(joueLeJour()).toContain('volDecollage');
    expect(altitude()).toBe(100);
  });

  it('au quai, quatre Critiques refusent le départ, trois non', () => {
    aQuai();
    crever(3);
    expect(refusDeDepart(get(), 'r-ciel', MOYEN)).toBeNull();
    crever(1);
    expect(refusDeDepart(get(), 'r-ciel', MOYEN)).toEqual({ motif: 'plafondNul' });
    fixerLesCritiquesDuNavire(get, set, get().vessel!, get().vessel!.criticals!.slice(1));
    expect(refusDeDepart(get(), 'r-ciel', MOYEN)).toBeNull();
  });
});

describe('l’Échec stupéfiant au double', () => {
  it('un double réussi que les DR ramènent à l’échec n’abîme pas la coque ; un double raté, si', () => {
    const coqueApres = (reussi: boolean) => {
      aQuai({ km: 500, pilotes: 1 });
      banc.recomposer(catalogueDeTest({ ...livreDe(get().catalogue), regles: { 'test-critiques-doubles': true } }));
      set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((c) => c.id !== 'savoir') })) });
      decolle();
      const cible = garanti(jusquA('volDecollage').target, 'volDecollage', 'cible');
      const double = !reussi ? RATE : Math.min(88, Math.floor(cible / 11) * 11);
      joueLeJour({ volDecollage: double });
      return get().vessel?.wounds?.current ?? 20;
    };
    expect(coqueApres(true)).toBe(20);
    expect(coqueApres(false)).toBeLessThan(20);
  });
});

describe('les refus de départ', () => {
  const refus = (mode = MOYEN) => refusDeDepart(get(), 'r-ciel', mode)?.motif ?? null;
  it.each([
    ['admis', () => aQuai(), MOYEN, null],
    ['sans navire', () => { aQuai(); set({ vessel: null }); }, MOYEN, 'sansNavire'],
    ['un autre appareil que celui de la route', () => aQuai({ navire: 'dirigeable-petit' }), MOYEN, 'pasAQuai'],
    ['à quai ailleurs', () => { aQuai(); set({ vessel: { ...get().vessel!, escale: B } }); }, MOYEN, 'pasAQuai'],
    ['sans pilote', () => aQuai({ pilotes: 0 }), MOYEN, 'nonTentable'],
    ['sous l’équipage minimal', () => { aQuai(); set({ party: get().party.slice(0, 2) }); }, MOYEN, 'equipageSousLeMinimum'],
    ['plus de monde que de places', () => aQuai({ navire: 'gyrocoptere', charbon: 0 }), 'gyrocoptere', 'equipageComplet'],
    ['au-delà du plafond de surcharge', () => aQuai({ charbon: 400 }), MOYEN, 'caleSurchargee'],
    ['autonomie plus courte que la route', () => { aQuai({ km: 200, navire: 'gyrocoptere', charbon: 0 }); set({ party: get().party.slice(0, 1) }); }, 'gyrocoptere', 'autonomieTropCourte'],
    ['autonomie suffisante', () => { aQuai({ km: 150, navire: 'gyrocoptere', charbon: 0 }); set({ party: get().party.slice(0, 1) }); }, 'gyrocoptere', null],
    ['à pied par la voie des airs', () => aQuai(), 'pied', 'modeNonDesservi'],
    ['un aéronef sur une route de terre', () => aQuai({ route: { voie: undefined } }), MOYEN, 'modeNonDesservi'],
  ] as const)('%s', (_cas, poser, mode, motif) => {
    poser();
    expect(refus(mode)).toBe(motif);
  });

  it('l’aéronef ne prend pas la mer, et une compagnie de l’IA ne prend pas l’air', () => {
    aQuai({ route: { modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'nord' } });
    expect(refus('mer')).toBe('aucunNavireEnEtat');
    aQuai();
    expect(refusDuTrajet(get(), { compagnie: 'autre' as never }, get().worldMap!.routes[0], A, MOYEN)).toEqual({ motif: 'modeNonDesservi' });
  });

  it('le devis d’un vol : la vitesse de la turbine, 24 h à deux pilotes, 12 h à un seul, aucun passage', () => {
    aQuai();
    const devis = () => devisDeTrajet(get(), 'groupe', get().worldMap!.routes[0], A, MOYEN);
    expect(devis()).toMatchObject({ kmh: 6, hours: 24, passage: null, coqueFluviale: null, coqueAerienne: { creatureId: MOYEN } });
    aQuai({ pilotes: 1 });
    expect(devis().hours).toBe(12);
  });
});

describe('la reprise', () => {
  it('une nuit coupée court ne revole pas les heures déjà volées', () => {
    aQuai({ km: 500 });
    decolle();
    joueLeJour();
    const jusqua = tranches().reduce((fin, tr) => Math.max(fin, tr.debut + tr.minutes), 0);
    set({ pendingRest: null });
    const reprise = get().gameTime;
    expect(reprise).toBeLessThan(jusqua);
    surLesRevues(() => runAirDays(get, set));
    joueLeJour();
    expect(tranches()[0].debut).toBe(jusqua);
    expect(get().gameTime, 'l’horloge va au soir du jour volé').toBe(jusqua + 13 * HEURE);
  });

  it('une sauvegarde en plein vol reprend au matin, en l’air, soute et vent gardés', () => {
    aQuai({ km: 500, charbon: 60 });
    decolle();
    joueLeJour();
    const vol = structuredClone(get().travelPlan!);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState() as never, 'x')), null);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat } = chargerLaSave(lue);
    expect(etat.travelPlan).toEqual(vol);
    banc = ouvrirLeBanc({ etat: { ...etat } });
    dort();
    joueLeJour();
    expect(tranches().map((tr) => [tr.propulsion, tr.km]))
      .toEqual([['turbine-aeronautique', 42], ['turbine-aeronautique', 30], ['ailettes', 2], ['ailettes', 12], ['ailettes', 10]]);
    expect(get().travelPlan?.kmDone).toBe(144 + 96);
  });

  it('la magie des mers ne souffle pas en vol', () => {
    aQuai({ km: 500 });
    decolle();
    expect(seaMagicContext({ ...get(), battle: { combatants: [get().travelPlan!.vehicle!] } } as never).atSea).toBe(false);
  });
});
