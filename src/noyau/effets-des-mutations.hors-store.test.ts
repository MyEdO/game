/**
 * Ce que joue une mutation au fil du jeu : le lieu et la solitude, l'échec d'un Test de Force Mentale, le réveil, la Frénésie, l'État
 * Brisé, la Corruption reçue ou provoquée, la saleté, la lumière, la fuite, le regard, le Sort sans Test.
 * LDB 19 l.126-158 ; CRB 043 l.129 ; EDOC 084 l.36-176. #8033, #8068
 * Fixtures : une mutation par effet, chacune de la forme que la donnée porte.
 */
import { ouvrirLaFinDeRencontre } from './combat/contagionsDeFin';
import { finalizeBattle } from './combat/victoire';
import { acheverLesEffetsSansEtat } from './combat/testsSubis';
import { stacks } from '../engine/pionsDEtat';
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { attachMutation, type Mutation } from '../engine/corruption';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { activeSymptoms } from '../engine/passifsDeMaladie';
import { traitsPortes } from '../engine/talentsPossedes';
import { porteLOp } from '../engine/trauma';
import { testValue } from '../engine/skills';
import type { Combatant } from '../engine/types';
import type { Flow } from '../engine/flowCore';
import type { Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre } from './cascade.testkit';
import { runCombatFlow } from './combat/triggeredTest';
import { refusDeFuir } from './combat/desengagement';
import { fireWakeTriggers } from './clockHooks';
import { applyMutation } from './corruptionFlow';
import { effectiveMovement } from '../engine/encumbrance';
import { perceivedTiles, sceneLightSources } from './visionState';
import { combatantLights } from './monde/vision';
import type { SceneEntity } from './monde/scene';
import { cat, finDuRound, jouer, loin, lu, mener, ouvrir, pion } from './sortsJoues.testkit';

const ops = (...o: object[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } }) as unknown as Flow;
const D10 = { dice: { n: 1, sides: 10 } };
const aLEchec = (...o: object[]) => ({ trigger: 'onOwnTestFailed', on: 'soi', characteristic: 'force-mentale', flow: ops(...o) });
const recente = (trigger: string) => ({ trigger, on: 'soi', flow: ops({ op: 'effetDurable', effet: 'corruption-recente', durationHours: 192 }, { op: 'removeCondition', id: { id: 'extenue' }, all: true }) });
const sous = (...effets: string[]) => ({ kind: 'not', of: { kind: 'any', of: effets.map((effet) => ({ kind: 'has', who: 'target', what: 'effet', effet })) } });
const EFFETS = {
  morale: [aLEchec({ op: 'condition', id: { id: 'brise' }, value: 1 })],
  moralDePeur: [{ trigger: 'onOwnTestFailed', on: 'soi', psychType: 'peur', flow: ops({ op: 'condition', id: { id: 'brise' }, value: 1 }) }],
  animal: [aLEchec({ op: 'grantTrait', trait: { id: 'bestial' }, durationHours: D10 })],
  malaise: [aLEchec({ op: 'grantSymptom', symptom: { id: 'malaise' }, durationHours: D10 })],
  reves: [{ trigger: 'onWake', on: 'soi', flow: ops({ op: 'condition', id: { id: 'extenue' }, value: 1, durationHours: 2 }) }],
  frenesie: [{ trigger: 'onEtatPsychologique', psychType: 'frenesie', on: 'soi', flow: ops({ op: 'rollMutation', tantQuePsych: { id: 'frenesie' } }) }],
  aneanti: [{ trigger: 'onGainCondition', etat: 'brise', on: 'soi', flow: { kind: 'si', condition: sous('esprit-aneanti', 'esprit-brise'), alors: ops({
    op: 'atExpiry', effet: 'esprit-aneanti', durationRounds: D10, flow: ops({ op: 'effetDurable', effet: 'esprit-brise', durationRounds: 1 }, { op: 'condition', id: { id: 'brise' }, value: D10 }) }) } }],
  sublime: [recente('onMutation'), recente('onGainDeCorruption'), recente('onCorruptionProvoquee'), { trigger: 'onHorloge', tousLes: { semaines: 1 }, on: 'soi',
    flow: { kind: 'si', condition: { kind: 'not', of: { kind: 'effetDurable', id: 'corruption-recente' } }, alors: ops({ op: 'condition', id: { id: 'extenue' }, value: 1 }) } }],
  pattes: [{ trigger: 'onTurnStart', on: 'soi', flow: { kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'complexe' }, reussite: { kind: 'sequence', etapes: [] },
    echec: ops({ op: 'moveScale', num: 1, den: 2, jusquALaFinDuTourDuPorteur: true }) } }],
  repugnance: [{ trigger: 'onDeplacement', on: 'soi', flow: { kind: 'si', condition: { kind: 'all', of: [{ kind: 'regarde', vers: 'decor', auContact: true, decors: ['latrines'] }, sous('salete-affrontee')] },
    alors: ops({ op: 'effetDurable', effet: 'salete-affrontee', durationHours: 1 }, { op: 'grantSymptom', symptom: { id: 'nausee' }, durationHours: D10 }) } }],
};
type Declenchee = keyof typeof EFFETS;
const mutation = (id: string, passive: object[] = [], kind = 'mentale'): Mutation => ({ id, label: id, kind, passive }) as unknown as Mutation;
poserLeDataset('mutations', (livrees) => [...livrees, ...Object.entries(EFFETS).map(([id, effects]) => ({
  id, type: 'mutations', label: id, kind: 'mentale', effects, source: { book: 'livre-de-base', page: 1 },
}) as never)]);

const MARQUES = ['marque-a-la-tete', 'marque-ailleurs'];
poserLeDataset('traumas', (livrees) => [...livrees, ...MARQUES.map((id) => ({
  id, type: 'traumas', label: id, cosmetic: true, passiveKind: 'intrinseque', source: { book: 'livre-de-base', page: 1 },
  ops: id === MARQUES[0] ? [{ op: 'charMod', characteristic: 'sociabilite', mod: -1 }] : [],
}) as never)]);
poserLeDataset('symptoms', (livres) => [...livres, {
  id: 'croutes', type: 'symptoms', label: 'croutes', source: { book: 'livre-de-base', page: 1 }, aLaFin: { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' },
    reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'si', condition: { kind: 'location', is: 'tete' },
      alors: ops({ op: 'poserLaSequelle', trauma: { id: MARQUES[0] } }), sinon: ops({ op: 'poserLaSequelle', trauma: { id: MARQUES[1] } }) } },
} as never]);

const mutant = (m: Mutation, x = 5, plus: Partial<Combatant> = {}): Combatant => {
  const c = pion('m', 'groupe', x, plus);
  attachMutation(c, m, []);
  return c;
};
const avec = (id: Declenchee) => mutant(mutation(id));
const frappe = (b: Banc, qui: string, de: string, ...o: object[]): void => {
  runCombatFlow({ get: b.getState, set: b.setState, target: lu(b, qui), caster: lu(b, de), label: 'Fixture' }, ops(...o));
  jouer(b);
};
const effetDurableActif = (c: Combatant, effet: string): boolean => (c.activeEffects ?? []).some((e) => e.effectId === effet);
const traits = (c: Combatant, b: Banc): string[] => traitsPortes(c, cat(b)).map((t) => t.id);
const SEUL = [{ op: 'tantQue', when: { kind: 'seul' }, passive: [{ op: 'testMod', amount: -10 }, { op: 'grantTrait', trait: { id: 'stupide' } }] }];

describe('Seul (LDB 19 l.155 ; EDOC 084 l.174-176)', () => {
  const calme = (b: Banc) => testValue(lu(b, 'm'), { skill: { id: 'calme' } }, undefined, cat(b));

  it('en combat, sans un des siens debout ; hors combat, sans un compagnon', () => {
    for (const enCombat of [true, false]) {
      const [seul, accompagne] = [[], [pion('ami', 'groupe', 7)]].map((amis) => ouvrir('4e', [mutant(mutation('solitaire', SEUL)), ...amis, loin()], enCombat));
      expect([traits(lu(seul, 'm'), seul), traits(lu(accompagne, 'm'), accompagne)], String(enCombat)).toEqual([['stupide'], []]);
      expect(calme(seul) - calme(accompagne), String(enCombat)).toBeLessThanOrEqual(-10);
    }
  });

  it('la chute du dernier allié l’isole', () => {
    const b = ouvrir('4e', [mutant(mutation('solitaire', SEUL)), pion('ami', 'groupe', 7), loin()]);
    b.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'ami' ? { ...c, dead: true } : c)) } }));
    expect(traits(lu(b, 'm'), b)).toEqual(['stupide']);
  });
});

describe('Un Test de Force Mentale raté (LDB 19 l.158 ; EDOC 084 l.156, l.170, l.181)', () => {
  const rate = (id: Declenchee, skill: string, de = 97, enCombat = true): Banc => {
    const b = ouvrir('4e', [avec(id), loin()], enCombat);
    runCombatFlow({ get: b.getState, set: b.setState, target: lu(b, 'm'), caster: lu(b, 'm'), label: 'Fixture' },
      { kind: 'test', test: { skill: { id: skill }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } } as unknown as Flow);
    jouer(b, { de });
    return b;
  };

  it('Brisé à l’échec du Calme, ni à sa réussite, ni à l’échec d’un Test d’une autre Caractéristique', () => {
    expect([rate('morale', 'calme'), rate('morale', 'calme', 3), rate('morale', 'esquive')].map((b) => stacks(lu(b, 'm'), 'brise'))).toEqual([1, 0, 0]);
  });

  it.each([['en combat', true], ['hors combat', false]] as const)('un Trait ou un Symptôme pour 1d10 heures, %s', (_ou, enCombat) => {
    const b = rate('animal', 'calme', 97, enCombat);
    expect(traits(lu(b, 'm'), b)).toContain('bestial');
    const malade = rate('malaise', 'calme', 97, enCombat);
    expect(activeSymptoms(lu(malade, 'm')).map((s) => s.inst.symptom)).toContain('malaise');
  });
});

describe('Un Test de Peur raté (CRB 043 l.129)', () => {
  it.each([['raté', 97], ['réussi', 3]] as const)('%s, devant qui l’inspire, en combat', (_issue, de) => {
    const brises = [mutant(mutation('moralDePeur')), mutant(mutation('sans-effet'))].map((c) => {
      const b = ouvrir('5e', [c, pion('effroi', 'ennemis', 7, { causesPeur: 1 } as Partial<Combatant>)]);
      lesDesA(de, de, () => finDuRound(b));
      return stacks(lu(b, 'm'), 'brise');
    });
    expect(brises[0] - brises[1]).toBe(de === 97 ? 1 : 0);
  });

  it('ni l’échec d’un autre Test de Calme', () => {
    const b = ouvrir('5e', [mutant(mutation('moralDePeur')), loin()]);
    runCombatFlow({ get: b.getState, set: b.setState, target: lu(b, 'm'), caster: lu(b, 'm'), label: 'Fixture' },
      { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } } as unknown as Flow);
    jouer(b, { de: 97 });
    expect(stacks(lu(b, 'm'), 'brise')).toBe(0);
  });
});

describe('Au fil du temps', () => {
  it('Exténué deux heures au réveil (LDB 19 l.148)', () => {
    const b = ouvrir('4e', [avec('reves'), pion('ami', 'groupe', 7)], false);
    fireWakeTriggers(b.getState, b.setState, b.getState().party);
    expect([stacks(lu(b, 'm'), 'extenue'), stacks(lu(b, 'ami'), 'extenue')]).toEqual([1, 0]);
    b.getState().avancerLHorloge(119);
    expect(stacks(lu(b, 'm'), 'extenue')).toBe(1);
    b.getState().avancerLHorloge(2);
    expect(stacks(lu(b, 'm'), 'extenue')).toBe(0);
  });

  it('Exténué à chaque semaine sans Corruption reçue ni provoquée, délivré dès qu’elle vient (EDOC 084 l.167)', () => {
    const b = ouvrir('4e', [avec('sublime'), pion('ami', 'groupe', 7)], false);
    const semaine = () => { b.getState().avancerLHorloge(8 * MINUTES_PER_DAY); jouer(b); return stacks(lu(b, 'm'), 'extenue'); };
    expect(semaine()).toBeGreaterThan(0);
    frappe(b, 'm', 'm', { op: 'corruption', amount: 1 });
    expect([stacks(lu(b, 'm'), 'extenue'), effetDurableActif(lu(b, 'm'), 'corruption-recente')]).toEqual([0, true]);
    frappe(b, 'm', 'm', { op: 'condition', id: { id: 'extenue' }, value: 2 });
    frappe(b, 'ami', 'm', { op: 'corruption', amount: 1 });
    expect(stacks(lu(b, 'm'), 'extenue'), 'provoquée chez un autre').toBe(0);
  });

  it('la semaine où la mutation vient ne l’épuise pas (EDOC 084 l.167)', () => {
    const b = ouvrir('4e', [pion('m', 'groupe', 5, { corruption: 5 }), pion('ami', 'groupe', 7)], false);
    applyMutation(b.getState, b.setState, lu(b, 'm'), {}, undefined, 'sublime' as never);
    jouer(b);
    expect(lu(b, 'm').mutations?.map((m) => m.id)).toEqual(['sublime']);
    b.getState().avancerLHorloge(8 * MINUTES_PER_DAY - 1);
    expect(stacks(lu(b, 'm'), 'extenue')).toBe(0);
    b.getState().avancerLHorloge(8 * MINUTES_PER_DAY);
    expect(stacks(lu(b, 'm'), 'extenue')).toBeGreaterThan(0);
  });

  it('la Corruption que son Trait donne en fin de rencontre est de son fait (EDOC 084 l.167)', () => {
    const b = ouvrir('4e', [mutant({ ...mutation('sublime'), passive: [{ op: 'grantTrait', trait: { id: 'corruption', arg: 'mineure' } }] } as Mutation), pion('ami', 'groupe', 7), loin()]);
    ouvrirLaFinDeRencontre(b.getState, b.setState, b.getState().battle!.combatants);
    jouer(b, { de: 97 });
    expect([lu(b, 'loin').corruption, effetDurableActif(lu(b, 'm'), 'corruption-recente')]).toEqual([1, true]);
  });
});

describe('Ses états', () => {
  it('en Frénésie, une mutation de plus, le temps de la Frénésie (EDOC 084 l.84)', () => {
    const apres = (finir: (b: Banc) => void) => {
      const b = ouvrir('4e', [avec('frenesie'), loin()]);
      frappe(b, 'm', 'm', { op: 'beginPsych', psychType: { id: 'frenesie' }, active: true });
      expect(lu(b, 'm').mutations).toHaveLength(2);
      finir(b);
      return b.getState().party[0].mutations?.map((m) => m.id);
    };
    expect(apres((b) => {
      frappe(b, 'm', 'm', { op: 'endPsych', psychType: { id: 'frenesie' } });
      acheverLesEffetsSansEtat(b.getState, b.setState);
      b.setState({ party: [lu(b, 'm')] });
    })).toEqual(['frenesie']);
    expect(apres((b) => finalizeBattle(b.getState, b.setState)), 'la rencontre finie').toEqual(['frenesie']);
  });

  it('Brisé, l’immunité psychologique, puis 1d10 Brisé qui ne la relancent pas (EDOC 084 l.162)', () => {
    const IMMUN = [{ op: 'tantQue', when: { kind: 'effetDurable', id: 'esprit-aneanti' }, passive: [{ op: 'grantTrait', trait: { id: 'immunite-psychologique' } }] }];
    const b = ouvrir('4e', [mutant(mutation('aneanti', IMMUN)), loin()]);
    frappe(b, 'm', 'm', { op: 'condition', id: { id: 'brise' }, value: 1 });
    expect(traits(lu(b, 'm'), b)).toEqual(['immunite-psychologique']);
    const avant = stacks(lu(b, 'm'), 'brise');
    for (let i = 0; i < 12 && effetDurableActif(lu(b, 'm'), 'esprit-aneanti'); i++) finDuRound(b, { de: 97 });
    expect([traits(lu(b, 'm'), b), effetDurableActif(lu(b, 'm'), 'esprit-aneanti')]).toEqual([[], false]);
    expect(stacks(lu(b, 'm'), 'brise')).toBeGreaterThan(avant);
  });

  it('soumis à un état psychologique, le Trait Corruption (EDOC 084 l.158)', () => {
    const MODELE = [{ op: 'tantQue', when: { kind: 'has', who: 'target', what: 'psych', ref: { id: 'frenesie' } }, passive: [{ op: 'grantTrait', trait: { id: 'corruption', arg: 'mineure' } }] }];
    const b = ouvrir('4e', [mutant(mutation('modele', MODELE)), loin()]);
    expect(traits(lu(b, 'm'), b)).toEqual([]);
    frappe(b, 'm', 'm', { op: 'beginPsych', psychType: { id: 'frenesie' }, active: true });
    expect(traits(lu(b, 'm'), b)).toEqual(['corruption']);
  });

  it('il ne fuit pas de lui-même (EDOC 084 l.171)', () => {
    const refus = (passive: object[], brise = false) => {
      const b = ouvrir('4e', [mutant(mutation('masochiste', passive), 5, brise ? { conditions: [{ id: 'brise', value: 1 }] } : {}), pion('e', 'ennemis', 6)]);
      const { battle, scene } = b.getState();
      return refusDeFuir({ active: lu(b, 'm'), battle: battle!, scene } as never, cat(b));
    };
    const RETENU = expect.objectContaining({ motif: 'retenuAuCombat' });
    expect([refus([]), refus([{ op: 'forbidFlee', volontaire: true }])]).toEqual([null, RETENU]);
    expect([refus([{ op: 'forbidFlee', volontaire: true }], true), refus([{ op: 'forbidFlee' }], true)], 'Brisé, il doit fuir').toEqual([null, RETENU]);
  });
});

describe('Ses pattes et sa peau', () => {
  it('sans son Test d’Athlétisme, il marche à demi-allure ce tour (EDOC 084 l.94)', () => {
    const allure = (de: number) => {
      const b = ouvrir('4e', [avec('pattes'), loin()]);
      finDuRound(b);
      jouer(b, { de });
      return effectiveMovement(lu(b, 'm'), cat(b));
    };
    expect(allure(97)).toBe(Math.floor(allure(3) / 2));
  });

  it.each([
    ['à la tête', 90, [-1, ['marque-a-la-tete']]],
    ['à la jambe', 99, [0, ['marque-ailleurs']]],
  ] as const)('la cicatrice d’un symptôme fini %s, son effet avec elle ; qui la refuse ne perd rien (LDB 19 l.127 ; LDB 20 l.157)', (_lieu, d100, gardee) => {
    const fin = (passive: object[]) => {
      const b = ouvrir('4e', [mutant(mutation('beau', passive)), pion('ami', 'groupe', 7)], false);
      b.setState({ lastUpkeepDay: dayIndex(b.getState().gameTime) });
      const sociabilite = () => testValue(lu(b, 'm'), { characteristic: 'sociabilite' }, undefined, cat(b));
      const avant = sociabilite();
      frappe(b, 'm', 'm', { op: 'grantSymptom', symptom: { id: 'croutes' }, durationMinutes: 10 });
      b.getState().avancerLeTemps(MINUTES_PER_DAY);
      avanceJusquAuGenre(b.getState, 'maladie-fin-de-symptome', () => 100);
      avanceEtapeCascade(b.getState, () => d100);
      return [sociabilite() - avant, (lu(b, 'm').traumas ?? []).map((t) => t.traumaId)];
    };
    expect([fin([]), fin([{ op: 'sequelleRefusee', traumas: MARQUES }])]).toEqual([gardee, [0, []]]);
  });
});

describe('Là où il se tient', () => {
  const latrines = { id: 'l', kind: 'prop', decor: { id: 'latrines' }, pos: { x: 9, y: 5 } } as SceneEntity;

  it('confronté à la saleté, la Nausée, une fois (EDOC 084 l.173)', () => {
    const b = ouvrir('4e', [avec('repugnance'), loin()], true, { entities: [latrines] });
    const nausees = () => activeSymptoms(lu(b, 'm')).filter((s) => s.inst.symptom === 'nausee').length;
    mener(b, 'm', 6, 50);
    expect(nausees(), 'au loin').toBe(0);
    mener(b, 'm', 8, 50);
    expect(nausees(), 'au contact').toBe(1);
    mener(b, 'm', 7, 50);
    mener(b, 'm', 8, 50);
    expect(nausees(), 'pas deux fois').toBe(1);
  });

  it('il respire sous l’eau, pas ailleurs (EDOC 084 l.49)', () => {
    const b = ouvrir('4e', [mutant(mutation('branchies', [{ op: 'tantQue', when: { kind: 'terrain', who: 'target', est: ['eau'] }, passive: [{ op: 'noBreath' }] }])), loin()]);
    const respire = () => porteLOp(lu(b, 'm'), 'noBreath', cat(b));
    expect(respire()).toBe(false);
    b.setState((s) => ({ scene: { ...s.scene!, layers: s.scene!.layers.map((l, i) => (i ? l : { ...l, tiles: l.tiles.map(() => 'eau') })) } }));
    expect(respire()).toBe(true);
  });

  it('sa peau éclaire, en combat comme en marche (LDB 19 l.126)', () => {
    const LUEUR = mutation('peau', [{ op: 'light', radiusM: 10, tone: { id: 'chandelle' } }], 'physique');
    for (const enCombat of [true, false]) {
      const b = ouvrir('4e', [mutant(LUEUR), loin()], enCombat);
      expect(sceneLightSources(b.getState()).filter((s) => s.carried && s.srcId === 'm').map((s) => [s.radiusTiles, s.tone]), String(enCombat)).toEqual([[10, 'chandelle']]);
    }
    expect(combatantLights(mutant(mutation('nue')), 1)).toEqual([]);
  });

  it('son œil voit par-delà l’obstacle, à deux mètres autour de lui (EDOC 084 l.39)', () => {
    const mur = Array.from({ length: 3 }, (_, i) => ({ x: 5, y: 4 + i, side: 'E' }));
    const vue = (passive: object[], enCombat: boolean) => {
      const b = ouvrir('4e', [mutant(mutation('oeil', passive, 'physique')), loin()], enCombat, { walls: mur } as never);
      return perceivedTiles(b.getState(), lu(b, 'm')).has('8,5,0');
    };
    for (const enCombat of [true, false]) expect([vue([], enCombat), vue([{ op: 'regardDepuis', corps: 'alentour', metres: 2 }], enCombat)], String(enCombat)).toEqual([false, true]);
  });
});
