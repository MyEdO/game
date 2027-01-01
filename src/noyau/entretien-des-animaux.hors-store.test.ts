/**
 * L'entretien quotidien des bêtes possédées qui suivent le groupe (#6146) : un soigneur à Soin aux animaux en garde six,
 * chaque bête négligée fait un Test de Résistance par jour, et son Échec la laisse Exténuée. LDB 09 l.521 ;
 * AA 66 l.7, l.9, AA 74 l.206 ; LDB 18 l.336 ; LDB 66 l.14
 */
import { buildNightCascade } from './restFlow.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lesDesA } from './battleRng.testkit';
import { sleepParty } from './restFlow';
import { openRestNight } from './ouvertureDuRepos';
import { serviceBrass } from './chambresDuRepos';
import { runCascadeImmediate } from './piloteDeCascade';
import { tableTotale } from '../lib/tableTotale';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Composition } from '../data/schemas/catalogue/catalogue';
import { draineEtapes } from './cascade.testkit';
import { bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { verserEnBourse } from './bourse.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { AILLEURS, ASSOCIE, honnetes, monter, PATRON, VILLE } from './personnel.testkit';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { CONSCIENCE_PROFESSIONNELLE } from '../engine/gages';
import { refuserLesMarquesEtrangeres } from '../data/schemas/grammaire/etablissement';

type Bete = Possession & { nature: 'bete' };

const SOIN_AUX_ANIMAUX = { id: 'soin-aux-animaux', characteristic: 'intelligence', advances: 10 } as const;

const heros = (id: string, soigneur = false): Combatant =>
  combattantDeTest({ id, camp: 'groupe', label: id, ...(soigneur ? { skills: [{ ...SOIN_AUX_ANIMAUX }] } : {}) });

/** Une bête de statbloc, animal par son Trait Dressé (Dompté) sauf `animal: false`. */
const bete = (uid: string, ownerId: string, extra: Partial<Bete> & { animal?: boolean } = {}): Bete => {
  const { animal = true, ...reste } = extra;
  return {
    uid, nature: 'bete', ownerId, label: uid, location: { kind: 'avec-son-proprietaire' }, items: [],
    ref: { custom: { type: 'statblock', label: `Bête ${uid}`, char: { M: 4, force: 30, endurance: 30, B: 12 }, traits: animal ? [{ id: 'dresse-dompte' }] : [] } },
    ...reste,
  };
};

const banc = (party: Combatant[], possessions: Bete[], regles: Composition['regles'] = {}): Banc =>
  ouvrirLeBanc({ catalogue: catalogueDuBanc(regles), etat: { party, possessions } });

const possession = (b: Banc, uid: string): Bete => {
  const p = b.getState().possessions.find((x) => x.uid === uid);
  if (p?.nature !== 'bete') throw new Error(`bête ${uid} absente`);
  return p;
};
const extenue = (b: Banc, uid: string): number => possession(b, uid).corps?.conditions?.find((c) => c.id === 'extenue')?.value ?? 0;

/** Une nuit réglée où chacun de `ids` couche en chambre, sauf dit autrement par `couchages`. */
const pendingDe = (ids: string[], couchages: Record<string, string> = {}, days = 1) => ({
  places: { auberge: true }, couchages: [{ id: 'commune' }, { id: 'repas' }], quality: 'normale', jours: days, phase: 'setup',
  perHero: tableTotale(ids, (id) => ({ lodging: couchages[id] ?? 'chambre-1', food: 'repas' })),
}) as never;

/** Les porteurs appelés par les bandes `kind` de la nuit réglée. */
const appeles = (steps: ReturnType<typeof buildNightCascade>['steps'], kind: string): string[] =>
  steps.filter((s) => s.kind === kind).flatMap((s) => s.participants?.map((r) => r.id) ?? []);

const ECHEC = 96;
const REUSSITE = 5;

describe('bête négligée (AA 66 l.9)', () => {
  it.each([1, 3])('sleepParty sur %i nuit(s), groupe sans soigneur : un Échec par jour, un Exténué par Échec sur la possession', (nuits) => {
    const b = banc([heros('h1')], [bete('mule', 'h1')]);
    lesDesA(5, ECHEC, () => { sleepParty(b.getState, b.setState as never, nuits, { fedDaily: 'offert' }); draineEtapes(b.getState); });
    expect(extenue(b, 'mule')).toBe(nuits);
    expect(possession(b, 'mule').corps?.hunger?.days).toBe(nuits);
  });

  it('une bête dressée que porte `sansSubsistance` ne se garde ni ne se néglige : ni faim, ni Test (VDM 83 l.195)', () => {
    const sobre = bete('sobre', 'h1', { ref: { custom: { type: 'statblock', label: 'Sobre', char: { M: 4, force: 30, endurance: 30, B: 12 }, traits: [{ id: 'dresse-dompte' }, { id: 'familier-cree' }] } } });
    const b = banc([heros('h1')], [sobre, bete('mule', 'h1')]);
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1']), { fedDaily: 'offert' });
    expect(appeles(steps, 'animal-neglige')).toEqual(['mule']);
    expect(possession(b, 'sobre').corps?.hunger).toBeUndefined();
    expect(possession(b, 'mule').corps?.hunger?.days).toBe(1);
  });

  it('sleepParty, la bête réussit : aucun Exténué', () => {
    const b = banc([heros('h1')], [bete('mule', 'h1')]);
    lesDesA(5, REUSSITE, () => { sleepParty(b.getState, b.setState as never, 1, { fedDaily: 'offert' }); draineEtapes(b.getState); });
    expect(extenue(b, 'mule')).toBe(0);
  });

  it.each([
    ['blessée', 3],
    ['indemne', undefined],
  ] as const)('nuit réglée, bête %s négligée en Échec : l’Exténué survit et ses Blessures ne remontent pas', (_cas, blessures) => {
    const b = banc([heros('h1')], [bete('mule', 'h1', blessures === undefined ? {} : { blessures })]);
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1']), { fedDaily: 'offert' });
    expect(appeles(steps, 'animal-neglige')).toEqual(['mule']);
    lesDesA(5, ECHEC, () => runCascadeImmediate(b.getState, b.setState, steps));
    expect(extenue(b, 'mule')).toBe(1);
    expect(possession(b, 'mule').blessures).toBe(blessures);
  });

  it('un soigneur reprend la bête : pas de Test, pas de faim, l’Exténué antérieur se dissipe', () => {
    const b = banc([heros('h1', true)], [bete('mule', 'h1', { corps: { conditions: [{ id: 'extenue', value: 1 }] } })]);
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1']), { fedDaily: 'offert' });
    expect(appeles(steps, 'animal-neglige')).toEqual([]);
    runCascadeImmediate(b.getState, b.setState, steps);
    expect(possession(b, 'mule').corps).toBeUndefined();
  });

  it('négligée la nuit 1, soignée la nuit 2 : la seconde nuit récupère normalement', () => {
    const b = banc([heros('h1')], [bete('mule', 'h1', { blessures: 3 })]);
    lesDesA(5, ECHEC, () => { sleepParty(b.getState, b.setState as never, 1, { fedDaily: 'offert' }); draineEtapes(b.getState); });
    expect(extenue(b, 'mule'), 'prémisse : négligée et en Échec').toBe(1);
    expect(possession(b, 'mule').blessures, 'prémisse : la nuit privée ne soigne pas').toBe(3);
    b.setState({ party: [heros('h1', true)] });
    lesDesA(5, REUSSITE, () => { sleepParty(b.getState, b.setState as never, 1, { fedDaily: 'offert' }); draineEtapes(b.getState); });
    expect(extenue(b, 'mule')).toBe(0);
    expect(possession(b, 'mule').corps?.hunger).toBeUndefined();
    expect(possession(b, 'mule').blessures ?? Infinity).toBeGreaterThan(3);
  });
});

describe('répartition des bêtes entre les soigneurs (AA 66 l.9 ; LDB 09 l.521)', () => {
  it('un soigneur couvre six bêtes, les siennes d’abord : seule la septième dans l’ordre du registre teste', () => {
    const autres = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].map((uid) => bete(uid, 'h2'));
    const b = banc([heros('h1', true), heros('h2')], [...autres, bete('sienne', 'h1')], { 'animaux-par-soigneur': 6 });
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1', 'h2']), { fedDaily: 'offert' });
    expect(appeles(steps, 'animal-neglige')).toEqual(['b6']);
  });

  it('une bête qui n’est pas un animal ne teste pas', () => {
    const b = banc([heros('h1')], [bete('automate', 'h1', { animal: false })]);
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1']), { fedDaily: 'offert' });
    expect(appeles(steps, 'animal-neglige')).toEqual([]);
  });
});

describe('à l’auberge, l’écurie soigne la bête du maître qui y dort (LDB 66 l.14)', () => {
  const NUIT = (b: Banc) => serviceBrass('ecurie-nuit', b.getState().catalogue);
  const solde = (b: Banc) => b.getState().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0);
  /** Seule l'écurie touche la bourse. */
  const SANS_VOLEUR = { 'voleurs-de-la-chambre-commune': false };
  const crediter = (b: Banc, sous: number) => verserEnBourse(b.getState, b.setState as never, 'h1', fromBrass(sous));

  it.each(['chambre-1', 'commune'])('maître en %s, sans soigneur : une nuit payée, aucun Test', (couchage) => {
    const b = banc([heros('h1')], [bete('mule', 'h1')]);
    crediter(b, 5 * NUIT(b));
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1'], { h1: couchage }), { fedDaily: 'offert' });
    expect([solde(b), appeles(steps, 'animal-neglige')]).toEqual([4 * NUIT(b), []]);
  });

  it('un maître à l’auberge, l’autre dehors : seule la bête du premier est à l’écurie', () => {
    const b = banc([heros('h1'), heros('h2')], [bete('logee', 'h1'), bete('dehors', 'h2')]);
    crediter(b, 5 * NUIT(b));
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1', 'h2'], { h2: 'dehors' }), { fedDaily: 'offert' });
    expect([solde(b), appeles(steps, 'animal-neglige')]).toEqual([4 * NUIT(b), ['dehors']]);
  });

  it.each([[true, []], [false, ['mule']]] as const)('bourse trop courte, soigneur présent %s : la bête revient aux soigneurs', (soigneur, negligees) => {
    const b = banc([heros('h1', soigneur)], [bete('mule', 'h1')]);
    crediter(b, NUIT(b) - 1);
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1']), { fedDaily: 'offert' });
    expect([solde(b), appeles(steps, 'animal-neglige')]).toEqual([NUIT(b) - 1, negligees]);
  });

  it('deux jours d’entretien en retard : l’écurie ne soigne que la nuit dormie à l’auberge', () => {
    const b = banc([heros('h1')], [bete('mule', 'h1')]);
    crediter(b, 5 * NUIT(b));
    b.setState((s) => ({ gameTime: s.gameTime + 2 * MINUTES_PER_DAY }));
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1']), { fedDaily: 'offert' });
    expect([solde(b), appeles(steps, 'animal-neglige')]).toEqual([4 * NUIT(b), ['mule', 'mule']]);
  });

  it('trois nuits : une écurie par nuit, jamais négligée', () => {
    const b = banc([heros('h1')], [bete('mule', 'h1')], SANS_VOLEUR);
    crediter(b, 5 * NUIT(b));
    lesDesA(5, REUSSITE, () => {
      openRestNight(b.getState, b.setState as never, pendingDe(['h1'], { h1: 'commune' }, 3), 3);
      draineEtapes(b.getState, 400, () => REUSSITE);
    });
    expect([solde(b), possession(b, 'mule').corps?.hunger]).toEqual([2 * NUIT(b), undefined]);
  });

  /** Le groupe se couche à chaque instant de `couchers` (jour, heure), à l'auberge ou sous `lodging`, un soigneur ou non,
   *  `nuits` écuries en bourse : celles qu'il paie, et les jours négligés de sa mule avant chaque coucher et au minuit `fin`. */
  function sejour(couchers: [number, number][], { cat = catalogueDuBanc(SANS_VOLEUR), nuits = 20, fin, lodging = 'commune' }: { cat?: ReturnType<typeof catalogueDuBanc>; nuits?: number; fin?: number; lodging?: string } = {}) {
    const b = ouvrirLeBanc({ catalogue: cat, etat: {
      party: [heros('h1')], possessions: [bete('mule', 'h1')],
      gameTime: 10 * MINUTES_PER_DAY + 6 * 60, lastUpkeepDay: 10, derniereAubeDeLaReserve: 10, lastNightDay: 10,
    } });
    crediter(b, nuits * NUIT(b));
    const faims: number[] = [];
    const jusquA = (jour: number, heure: number) => {
      b.getState().avancerLeTemps(jour * MINUTES_PER_DAY + heure * 60 - b.getState().gameTime);
      draineEtapes(b.getState, 400, () => REUSSITE);
      faims.push(possession(b, 'mule').corps?.hunger?.days ?? 0);
    };
    lesDesA(5, REUSSITE, () => {
      for (const [jour, heure] of couchers) {
        jusquA(jour, heure);
        openRestNight(b.getState, b.setState as never, pendingDe(['h1'], { h1: lodging }), 1);
        draineEtapes(b.getState, 400, () => REUSSITE);
      }
      if (fin !== undefined) jusquA(fin, 0);
    });
    return { payees: nuits - solde(b) / NUIT(b), faims };
  }

  describe.each([['4e', catalogueDuBanc], ['5e', catalogueDuJeu5e]] as const)('coucher après minuit, %s', (_coeur, composer) => {
    it.each<[string, [number, number][], { nuits?: number; fin?: number; lodging?: string }, { payees: number; faims: number[] }]>([
      ['trois soirs à 1 h : une écurie par nuit, soignée jusqu’au minuit suivant compris', [[11, 1], [12, 1], [13, 1]], { fin: 14 }, { payees: 3, faims: [1, 0, 0, 0] }],
      ['trois soirs à 20 h : une écurie par nuit, le pas d’après minuit n’en paie pas d’autre', [[10, 20], [11, 20], [12, 20]], { fin: 13 }, { payees: 3, faims: [0, 0, 0, 0] }],
      ['à 1 h puis à 20 h le même jour : le minuit ne se paie qu’une fois', [[11, 1], [11, 20]], { fin: 13 }, { payees: 1, faims: [1, 1, 1] }],
      ['à 1 h, le surlendemain n’est plus couvert', [[11, 1]], { fin: 13 }, { payees: 1, faims: [1, 1] }],
      ['à minuit juste : la nuit se paie', [[11, 0]], { fin: 12 }, { payees: 1, faims: [1, 0] }],
      ['à 1 h, bourse trop courte : rien n’est couvert', [[11, 1]], { nuits: 0.5, fin: 12 }, { payees: 0, faims: [1, 2] }],
      ['à 1 h, dehors : rien n’est payé', [[11, 1]], { fin: 12, lodging: 'dehors' }, { payees: 0, faims: [1, 2] }],
    ])('%s', (_cas, couchers, plus, attendu) => {
      expect(sejour(couchers, { cat: composer(SANS_VOLEUR), ...plus })).toEqual(attendu);
    });
  });
});

describe('l’écurie d’une Entreprise de la compagnie (AA 66 l.9 ; ADE3 15 l.21)', () => {
  const [RELAIS, RELAIS_VORACE] = ['relais-de-fixture', 'relais-vorace-de-fixture'];
  const source = { book: 'archives-de-l-empire-3', page: 21 };
  const niveau = (plus: object) => ({ price: { montant: { brass: 100 }, payeur: 'heros' }, source, ...plus });
  const PERSONNEL = [{ id: 'valets', count: 1 }];
  const catalogue = catalogueAvec({
    'lieux-services.json': [{
      id: RELAIS, type: 'lieux-services', label: 'Relais de fixture', source,
      niveaux: [niveau({}), niveau({ personnel: PERSONNEL, apporte: { ecurie: { poste: 'valets' } } })],
      marques: [{ id: 'valets', label: 'Valets', poste: { conscience: true } }, { id: 'cour', label: 'Cour', apporte: { ecurie: { poste: 'valets' } } }],
    }, {
      id: RELAIS_VORACE, type: 'lieux-services', label: 'Relais vorace de fixture', source,
      niveaux: [niveau({}), niveau({ personnel: PERSONNEL, apporte: { ecurie: { poste: 'valets' }, ravitaillement: -1 } })],
      marques: [{ id: 'valets', label: 'Valets', poste: { conscience: true } }],
    }] as never,
  }, { regles: { 'animaux-par-soigneur': 6, 'animaux-par-soigneur-a-l-ecurie': 12 } });
  const VALET = [{ id: 'valets' }];
  const PARTI = [{ id: 'valets', attente: true }];
  const TREIZE = Array.from({ length: 13 }, (_, k) => `b${k + 1}`);
  /** Les bêtes négligées d'une nuit parmi treize de `PATRON`, et ce qui reste à celui-ci des sous qu'il avait. */
  function nuit(monde: Parameters<typeof monter>[0], { soigneur = false, sous = 0, lodging = 'dehors', etat = {}, location = { kind: 'avec-son-proprietaire' } }: {
    soigneur?: boolean; sous?: number; lodging?: string; etat?: Parameters<Banc['setState']>[0]; location?: Bete['location'];
  } = {}) {
    const b = monter({ catalogue, sorte: RELAIS, niveau: 2, ...monde });
    b.setState({ party: [heros(PATRON, soigneur), heros(ASSOCIE)], possessions: TREIZE.map((uid) => bete(uid, PATRON, { location })) });
    b.setState(etat);
    if (sous) verserEnBourse(b.getState, b.setState as never, PATRON, fromBrass(sous));
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe([PATRON, ASSOCIE], { [PATRON]: lodging }), { fedDaily: 'offert' });
    return { negligees: appeles(steps, 'animal-neglige'), reste: toBrass(bourseOf(b.getState().party[0]!)) };
  }

  it.each<[string, Parameters<typeof monter>[0], number]>([
    ['à l’écurie, douze', { marques: PARTI }, 12],
    ['à l’écurie d’un associé de la compagnie, douze', { marques: PARTI, investisseurs: [ASSOCIE] }, 12],
    ['niveau sans écurie, six', { niveau: 1 }, 6],
    ['en un autre lieu, six', { marques: PARTI, ici: AILLEURS }, 6],
    ['écurie d’une Entreprise étrangère à la compagnie, six', { marques: PARTI, investisseurs: ['etranger'] }, 6],
  ])('un soigneur, %s', (_cas, monde, couvertes) => {
    expect(nuit(monde, { soigneur: true }).negligees).toEqual(TREIZE.slice(couvertes));
  });

  it.each<[string, Parameters<typeof monter>[0], number]>([
    ['présent, douze', { marques: VALET }, 12],
    ['deux présents, toutes', { marques: [{ id: 'valets', compte: 2 }] }, 13],
    ['parti, aucune', { marques: PARTI }, 0],
    ['les bêtes en un autre lieu, aucune', { marques: VALET, ici: AILLEURS }, 0],
  ])('un palefrenier sans soigneur, %s', (_cas, monde, couvertes) => {
    expect(nuit(monde).negligees).toEqual(TREIZE.slice(couvertes));
  });

  it('le palefrenier passe avant l’écurie payée de l’auberge : seule la treizième bête la paie', () => {
    const prix = serviceBrass('ecurie-nuit', catalogue);
    expect(nuit({ marques: VALET }, { sous: 5 * prix, lodging: 'commune' })).toEqual({ negligees: [], reste: 4 * prix });
  });

  it('couché après minuit, le palefrenier passe aussi avant l’écurie payée', () => {
    const prix = serviceBrass('ecurie-nuit', catalogue);
    const apresMinuit: Parameters<Banc['setState']>[0] = { gameTime: 11 * MINUTES_PER_DAY + 60, lastUpkeepDay: 11, derniereAubeDeLaReserve: 10, lastNightDay: 10 };
    expect(nuit({ marques: VALET }, { sous: 5 * prix, lodging: 'commune', etat: apresMinuit })).toEqual({ negligees: [], reste: 4 * prix });
  });

  it.each([
    ['avec palefrenier, sans rien payer', VALET, 0],
    ['sans palefrenier, une écurie payée', PARTI, 1],
  ])('arrivé à 0 h 30, couché à 1 h à l’auberge, reparti pour une nuit dehors : le minuit suivant est couvert, %s', (_cas, marques, payees) => {
    const prix = serviceBrass('ecurie-nuit', catalogue);
    const b = monter({ catalogue, sorte: RELAIS, niveau: 2, marques, ici: AILLEURS });
    b.setState({
      party: [heros(PATRON), heros(ASSOCIE)], possessions: [bete('mule', PATRON)],
      gameTime: 10 * MINUTES_PER_DAY + 8 * 60, lastUpkeepDay: 10, derniereAubeDeLaReserve: 10, lastNightDay: 10,
    });
    verserEnBourse(b.getState, b.setState as never, PATRON, fromBrass(5 * prix));
    const jusquA = (jour: number, minutes: number) => {
      b.getState().avancerLeTemps(jour * MINUTES_PER_DAY + minutes - b.getState().gameTime);
      draineEtapes(b.getState, 400, () => REUSSITE);
    };
    const aller = (lieu: typeof VILLE) => b.setState((s) => ({ compagnies: s.compagnies.map((c) => ({ ...c, position: { lieu } })) }));
    const dormir = (lodging: string) => {
      openRestNight(b.getState, b.setState as never, pendingDe([PATRON, ASSOCIE], { [PATRON]: lodging, [ASSOCIE]: lodging }), 1);
      draineEtapes(b.getState, 400, () => REUSSITE);
    };
    const faim = () => possession(b, 'mule').corps?.hunger?.days ?? 0;
    const faims: number[] = [];
    lesDesA(5, REUSSITE, () => {
      jusquA(11, 30);
      faims.push(faim());
      aller(VILLE);
      jusquA(11, 60);
      dormir('commune');
      aller(AILLEURS);
      jusquA(11, 20 * 60);
      dormir('dehors');
      faims.push(faim());
    });
    const reste = b.getState().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0);
    expect({ payees: 5 - reste / prix, faims }).toEqual({ payees, faims: [1, 0] });
  });

  /** Les deux lieux du banc, quartiers d'une même ville. DSLF 059 l.5 */
  const EN_QUARTIERS: Parameters<Banc['setState']>[0] = (s) => ({ worldMap: s.worldMap && {
    ...s.worldMap, regions: [{ id: 'r-ville', label: 'Ville', plan: { pos: { x: 0, y: 0 } } }], places: s.worldMap.places.map((p) => ({ ...p, region: { id: 'r-ville' } })),
  } as never });
  it.each([
    ['un palefrenier', { marques: VALET }, false],
    ['un soigneur', { marques: PARTI }, true],
  ] as const)('%s sert aussi un autre quartier de la ville de l’Entreprise', (_cas, monde, soigneur) => {
    expect(nuit({ ...monde, marques: [...monde.marques], ici: AILLEURS }, { soigneur, etat: EN_QUARTIERS }).negligees).toEqual(TREIZE.slice(12));
  });

  it.each([
    ['en fonction, un palefrenier : douze', 1, false, 12],
    ['vacante, un palefrenier : aucune', 0, false, 0],
    ['vacante, un soigneur : six', 0, true, 6],
  ] as const)('l’écurie d’une Entreprise %s (Lustria 86 l.30)', (_cas, echange, soigneur, couvertes) => {
    expect(nuit({ sorte: RELAIS_VORACE, marques: VALET }, { soigneur, etat: { ravitaillementEchange: { [VILLE]: echange } } }).negligees).toEqual(TREIZE.slice(couvertes));
  });

  it.each([
    ['posé', { niveau: 1, choix: 'cour' }, 12],
    ['d’un niveau au-dessus', { niveau: 2, choix: 'cour' }, 0],
  ] as const)('l’écurie d’un aménagement %s', (_cas, origine, couvertes) => {
    expect(nuit({ niveau: 1, marques: [...VALET, { id: 'cour', origine }] }).negligees).toEqual(TREIZE.slice(couvertes));
  });

  const DEPOSEES: Bete['location'] = { kind: 'au-lieu', ref: { lieu: VILLE } };
  const bacle = (surOrdre: boolean): string => findEffectTableById(CONSCIENCE_PROFESSIONNELLE, catalogue).entries
    .find(({ conscience }) => conscience?.bacle && !!conscience.bacle.ordre === surOrdre)!.id!;
  const SUR_ORDRE = [{ id: 'valets', conscience: bacle(true) }];
  const DOS_TOURNE = [{ id: 'valets', conscience: bacle(false) }];
  const ORDRE: Parameters<Banc['setState']>[0] = (s) => ({ worldMap: s.worldMap && {
    ...s.worldMap, places: s.worldMap.places.map((p) => ({ ...p, ...(p.services ? { services: p.services.map((x) => ({ ...x, ordre: true as const })) } : {}) })),
  } });
  it.each<[string, object[], Parameters<typeof nuit>[1] & { ici?: typeof VILLE }, number]>([
    ['honnête, douze', [honnetes('valets', 1)], {}, 12],
    ['honnête, les bêtes déposées et la compagnie ailleurs, douze', [honnetes('valets', 1)], { ici: AILLEURS, location: DEPOSEES }, 12],
    ['qui attend un ordre, aucune', SUR_ORDRE, {}, 0],
    ['qui a son ordre, douze', SUR_ORDRE, { etat: ORDRE }, 12],
    ['qui attend un ordre, un soigneur du groupe : douze', SUR_ORDRE, { soigneur: true }, 12],
    ['sous l’œil du patron, douze', DOS_TOURNE, {}, 12],
    ['le patron dans un autre quartier, douze', DOS_TOURNE, { ici: AILLEURS, location: DEPOSEES, etat: EN_QUARTIERS }, 12],
    ['le patron dans une autre ville, aucune', DOS_TOURNE, { ici: AILLEURS, location: DEPOSEES }, 0],
  ])('un palefrenier %s (AA 74 l.203-206)', (_cas, marques, { ici = VILLE, ...options }, couvertes) => {
    expect(nuit({ marques, ici }, options).negligees).toEqual(TREIZE.slice(couvertes));
  });

  it('une écurie dont le poste n’est pas de la sorte se refuse, au niveau et à l’aménagement', () => {
    const refus = (poste: string) => {
      const chemins: string[] = [];
      const ecurie = { apporte: { ecurie: { poste } } };
      refuserLesMarquesEtrangeres({ marques: [{ id: 'valets', poste: {} }, { id: 'cour', ...ecurie }] as never, niveaux: [ecurie] as never }, { addIssue: ({ path }: { path: string[] }) => chemins.push(path.join('.')) } as never);
      return chemins;
    };
    expect([refus('valets'), refus('cour'), refus('inconnu')]).toEqual([[], ...Array.from({ length: 2 }, () => ['marques.1.apporte.ecurie.poste.0', 'niveaux.0.apporte.ecurie.poste.0'])]);
  });
});

describe('entretien laborieux des animaux (règle maison, AA 66 l.7)', () => {
  it('Accessible : le soigneur fait un Test de Soin aux animaux Accessible ; son Échec fait tester ses bêtes', () => {
    const b = banc([heros('h1', true)], [bete('mule', 'h1')], { 'entretien-des-animaux-laborieux': 'accessible' });
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1']), { fedDaily: 'offert' });
    const soin = steps.find((s) => s.kind === 'soin-des-animaux');
    expect(soin?.participants?.map((r) => r.id)).toEqual(['h1']);
    expect(soin?.participants?.[0]?.difficulty).toBe('accessible');
    expect(appeles(steps, 'animal-neglige'), 'aucun Test de bête avant l’Échec du soigneur').toEqual([]);
    lesDesA(5, ECHEC, () => runCascadeImmediate(b.getState, b.setState, steps));
    expect(extenue(b, 'mule')).toBe(1);
    expect(possession(b, 'mule').corps?.hunger?.days).toBe(1);
  });

  it('« Non » : le soigneur ne teste pas', () => {
    const b = banc([heros('h1', true)], [bete('mule', 'h1')], { 'entretien-des-animaux-laborieux': 'off' });
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1']), { fedDaily: 'offert' });
    expect(appeles(steps, 'soin-des-animaux')).toEqual([]);
  });
});

describe('la pitance du demigriffon (AA 70 l.29)', () => {
  const SEMAINE = 2 * 240;
  const demigriffon = (uid: string, ownerId: string, id = 'demigriffon-adulte'): Bete => ({ ...bete(uid, ownerId), ref: { id } });
  function auBanc(sous: number, betes: Bete[], ids: string[] = ['h1']): Banc {
    const b = banc(ids.map((id) => heros(id, true)), betes);
    if (sous) verserEnBourse(b.getState, b.setState as never, 'h1', fromBrass(sous));
    return b;
  }
  const solde = (b: Banc, id = 'h1') => toBrass(bourseOf(b.getState().party.find((h) => h.id === id)!));
  const dormir = (b: Banc, nuits: number, fedDaily: 'offert' | 'paye' = 'offert') =>
    lesDesA(5, ECHEC, () => { sleepParty(b.getState, b.setState as never, nuits, { fedDaily }); draineEtapes(b.getState); });

  it.each(['demigriffon-adulte', 'demigriffon'])('%s : 2 CO par semaine, prélevées une fois, et le soigneur le nourrit', (id) => {
    const b = auBanc(3 * SEMAINE, [demigriffon('griffe', 'h1', id)]);
    dormir(b, 1);
    expect(solde(b)).toBe(2 * SEMAINE);
    dormir(b, joursParSemaine(b.getState().catalogue) - 1);
    expect(solde(b), 'la même semaine').toBe(2 * SEMAINE);
    dormir(b, 1);
    expect(solde(b), 'la semaine suivante').toBe(SEMAINE);
    expect(extenue(b, 'griffe')).toBe(0);
  });

  it('plus d’une semaine d’une traite : deux semaines payées', () => {
    const b = auBanc(3 * SEMAINE, [demigriffon('griffe', 'h1')]);
    dormir(b, joursParSemaine(b.getState().catalogue) + 1);
    expect(solde(b)).toBe(SEMAINE);
  });

  it('impayée : la bête est négligée chaque jour, soigneur ou non, jusqu’à ce qu’on la paie', () => {
    const b = auBanc(SEMAINE - 1, [demigriffon('griffe', 'h1')]);
    dormir(b, 2);
    expect(solde(b)).toBe(SEMAINE - 1);
    expect(extenue(b, 'griffe')).toBe(2);
    expect(possession(b, 'griffe').corps?.hunger?.days).toBe(2);
    verserEnBourse(b.getState, b.setState as never, 'h1', fromBrass(1));
    lesDesA(5, REUSSITE, () => { sleepParty(b.getState, b.setState as never, 1, { fedDaily: 'offert' }); draineEtapes(b.getState); });
    expect(solde(b)).toBe(0);
    expect(possession(b, 'griffe').corps?.hunger).toBeUndefined();
  });

  it('deux bêtes et une seule semaine en bourse : l’une mange, l’autre non', () => {
    const b = auBanc(SEMAINE, [demigriffon('griffe', 'h1'), demigriffon('serre', 'h1')]);
    dormir(b, 1);
    expect(solde(b)).toBe(0);
    expect(['griffe', 'serre'].map((uid) => extenue(b, uid))).toEqual([0, 1]);
  });

  it('le couvert des héros et la pitance ne dépensent pas deux fois la même bourse', () => {
    const b = auBanc(SEMAINE, [demigriffon('griffe', 'h1')]);
    dormir(b, 1, 'paye');
    const reste = solde(b);
    expect(reste).toBeGreaterThanOrEqual(0);
    expect(reste, 'le couvert seul est payé').toBeGreaterThan(0);
    expect(extenue(b, 'griffe')).toBe(1);
  });

  it('la bourse du groupe paie, et une bête sans pitance propre ne coûte rien', () => {
    const b = auBanc(SEMAINE, [demigriffon('griffe', 'h2'), bete('mule', 'h1')], ['h1', 'h2']);
    dormir(b, 1);
    expect(solde(b)).toBe(0);
    expect(extenue(b, 'griffe')).toBe(0);
    dormir(b, 1);
    expect(extenue(b, 'mule')).toBe(0);
  });

  it('sa selle et son harnais coûtent le double de ceux d’un cheval, et se commandent', () => {
    const [cheval, sien] = ['selle-et-harnais', 'selle-et-harnais-de-demigriffon'].map((id) => entreeDe('trappings', id, catalogueDuBanc())!);
    expect(toBrass(sien.price as never)).toBe(2 * toBrass(cheval.price as never));
    expect(sien.availability).toBe('exotique');
  });
});
