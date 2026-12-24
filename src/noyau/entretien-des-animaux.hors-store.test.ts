/**
 * L'entretien quotidien des bêtes possédées qui suivent le groupe (#6146) : un soigneur à Soin aux animaux en garde six,
 * chaque bête négligée fait un Test de Résistance par jour, et son Échec la laisse Exténuée. LDB 09 l.523 ;
 * AA 09 l.13, l.15 ; LDB 18 l.338
 */
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lesDesA } from './battleRng.testkit';
import { sleepParty, buildNightCascade } from './restFlow';
import { runCascadeImmediate } from './cascade';
import { tableTotale } from '../lib/tableTotale';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Composition } from '../data/schemas/catalogue/catalogue';
import { draineEtapes } from './cascade.testkit';
import { bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { joursParSemaine } from '../engine/clock';
import { creditBourse } from './bourseFlow';

type Bete = Possession & { nature: 'bete' };

const SOIN_AUX_ANIMAUX = { id: 'soin-aux-animaux', characteristic: 'intelligence', advances: 10 } as const;

const heros = (id: string, soigneur = false): Combatant =>
  combattantDeTest({ id, kind: 'heros', label: id, ...(soigneur ? { skills: [{ ...SOIN_AUX_ANIMAUX }] } : {}) });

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

const pendingDe = (ids: string[]) => ({
  places: { auberge: true }, quality: 'normale', days: 1, phase: 'setup',
  perHero: tableTotale(ids, () => ({ lodging: 'chambre-1', food: 'repas' })),
}) as never;

/** Les porteurs appelés par les bandes `kind` de la nuit réglée. */
const appeles = (steps: ReturnType<typeof buildNightCascade>['steps'], kind: string): string[] =>
  steps.filter((s) => s.kind === kind).flatMap((s) => s.participants?.map((r) => r.id) ?? []);

const ECHEC = 96;
const REUSSITE = 5;

describe('bête négligée (AA 09 l.15)', () => {
  it.each([1, 3])('sleepParty sur %i nuit(s), groupe sans soigneur : un Échec par jour, un Exténué par Échec sur la possession', (nuits) => {
    const b = banc([heros('h1')], [bete('mule', 'h1')]);
    lesDesA(5, ECHEC, () => { sleepParty(b.getState, b.setState as never, nuits, { fedDaily: 'offert' }); draineEtapes(b.getState); });
    expect(extenue(b, 'mule')).toBe(nuits);
    expect(possession(b, 'mule').corps?.hunger?.days).toBe(nuits);
  });

  it('une bête dressée que porte `sansSubsistance` ne se garde ni ne se néglige : ni faim, ni Test (VDM 13 l.554)', () => {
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

describe('répartition des bêtes entre les soigneurs (AA 09 l.15 ; LDB 09 l.523)', () => {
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

describe('entretien laborieux des animaux (règle maison, AA 09 l.13)', () => {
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

describe('la pitance du demigriffon (AA 09 l.167)', () => {
  const SEMAINE = 2 * 240;
  const demigriffon = (uid: string, ownerId: string, id = 'demigriffon-adulte'): Bete => ({ ...bete(uid, ownerId), ref: { id } });
  function auBanc(sous: number, betes: Bete[], ids: string[] = ['h1']): Banc {
    const b = banc(ids.map((id) => heros(id, true)), betes);
    if (sous) creditBourse(b.getState, b.setState as never, 'h1', fromBrass(sous));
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
    creditBourse(b.getState, b.setState as never, 'h1', fromBrass(1));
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
