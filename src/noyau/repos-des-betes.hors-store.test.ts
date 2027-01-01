/**
 * Le repos atteint les bêtes possédées avec le groupe comme les héros (#4804, arbitrage C2 du 2026-11-24, « Comme un
 * héros »), et leur état de corps vit hors combat comme le leur (#6143). LDB 18 l.294
 */
import { buildNightCascade } from './restFlow.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { betesHorsRencontre } from './monde/combatants';
import { lesDesA } from './battleRng.testkit';
import { sleepParty } from './restFlow';
import { runCascadeImmediate } from './piloteDeCascade';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { beteDeTest, catalogueDeLaBete } from './monde/beteDeTest.testkit';
import { projeterLaBete } from './monde/spawn';
import { bonus, effectiveChar } from '../engine/characteristics';
import type { Possession } from '../engine/possession';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { avecLaPosition } from './compagnies';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { draineEtapes } from './cascade.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;
const LIEU = lieuDeTest('lieu-de-la-fixture');
const ESPECE = {
  id: 'espece-de-la-fixture', type: 'planDeBestiaire', label: 'Espèce de la fixture', omis: 'Fixture sans rendu.', localisations: 'quadrupede', maison: 'fixture',
} satisfies NonNullable<LivreDeTest['planDeBestiaire.json']>[number];
const VEHICULE = {
  id: 'coche-de-la-fixture', type: 'vehicles', label: 'Coche de la fixture', source, voies: [{ voie: { id: 'terrestre' } }],
} satisfies NonNullable<LivreDeTest['vehicles.json']>[number];

const cat = catalogueDeTest({ ...livreDe(catalogueDeLaBete()), 'planDeBestiaire.json': [ESPECE], 'vehicles.json': [VEHICULE] });

const heros = () => combattantDeTest({ id: 'heros-de-la-fixture', camp: 'groupe', label: 'A' });
const bete = (ownerId: string, extra: Partial<Possession & { nature: 'bete' }> = {}): Possession & { nature: 'bete' } => ({
  ...beteDeTest(ownerId), label: 'Marguerite', blessures: 1, ...extra,
});
const profil = (p: Possession & { nature: 'bete' }) => {
  const c = projeterLaBete(p, undefined, cat);
  return { max: c.wounds.max, be: bonus(effectiveChar(c, 'endurance', cat)) };
};
const blessuresDe = (ps: readonly Possession[], max: number) => {
  const p = ps.find((x) => x.uid === 'pos-fixture');
  return p?.nature === 'bete' ? (p.blessures ?? max) : -1;
};
/** Joue les `nuits` nuits du groupe de `banc`, nourri ; rend le nombre des Tests de récupération de la bête. */
const recuperationsDeLaBete = (banc: Banc, nuits: number): number => {
  sleepParty(banc.getState, banc.setState, nuits, { fedDaily: 'offert' });
  return draineEtapes(banc.getState).filter((e) => e.kind === 'recuperation' && e.participants?.some((r) => r.id === 'pos-fixture')).length;
};
const pendingDe = (heroId: string) => ({ places: { auberge: true }, quality: 'normale', jours: 1, phase: 'setup', perHero: { [heroId]: { lodging: 'chambre-1', food: 'repas' } } }) as never;

describe('repos des bêtes possédées (#4804, LDB 18 l.294)', () => {
  it('sleepParty : un Test de récupération par jour pour la bête blessée, et ses Blessures gardées', () => {
    const h = heros();
    const blessee = bete(h.id);
    const { max, be } = profil(blessee);
    expect(1 + 2 * be, 'prémisse : deux jours de repos ne la remettent pas au maximum par le seul BE').toBeLessThan(max);
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], possessions: [blessee] } });
    expect(recuperationsDeLaBete(banc, 2)).toBe(2);
    expect(blessuresDe(banc.getState().possessions, max)).toBeGreaterThanOrEqual(1 + 2 * be);
  });

  it('nuit en cascade : la bête est une rangée de la bande de récupération, et la bande la soigne', () => {
    const h = heros();
    const blessee = bete(h.id);
    const { max, be } = profil(blessee);
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], possessions: [blessee] } });
    const { steps } = buildNightCascade(banc.getState, banc.setState as never, pendingDe(h.id), { fedDaily: 'offert' });
    const bande = steps.find((s) => s.kind === 'recuperation');
    expect(bande?.participants?.map((r) => r.id)).toContain('pos-fixture');
    expect(blessuresDe(banc.getState().possessions, max), 'aucun soin avant le jet').toBe(1);
    lesDesA(5, 1, () => { runCascadeImmediate(banc.getState, banc.setState, steps); });
    expect(blessuresDe(banc.getState().possessions, max)).toBeGreaterThanOrEqual(Math.min(max, 1 + be));
  });

  it.each([
    ['laissée au lieu, dort là-bas à l’aube, pas avec le groupe (LDB 18 l.294)', { location: { kind: 'au-lieu', ref: { lieu: LIEU } }, convalescente: 'rangee-de-test' }, 2],
    ['détruite, ne se repose nulle part', { destroyed: true }, 0],
  ] as const)('une bête %s', (_cas, extra, nuits) => {
    const h = heros();
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], possessions: [bete(h.id, extra as Partial<Possession & { nature: 'bete' }>)] } });
    lesDesA(5, 1, () => { expect(recuperationsDeLaBete(banc, 2)).toBe(nuits); });
    expect(blessuresDe(banc.getState().possessions, 99) > 1).toBe(nuits > 0);
  });
});

it('projette une même possession séparément sous chaque catalogue de la partie', () => {
  const id = 'bete-de-la-fixture';
  const sous = (mouvement: number) => catalogueDeTest({ ...livreDe(cat), 'creatures.json': [{
    id, type: 'creatures', label: 'Bête de la fixture', titre: null, folder: null, source,
    appearance: { species: idDeFixtureSousCatalogue('planDeBestiaire', ESPECE.id, undefined, catalogueDeTest({})) },
    char: { M: mouvement, force: 30, endurance: 30, 'force-mentale': 20 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
  }] });
  const a = sous(3);
  const b = sous(5);
  const h = heros();
  const banc = ouvrirLeBanc({ catalogue: a, etat: { party: [h], possessions: [bete(h.id, { ref: { id } })] } });
  const lire = () => betesHorsRencontre(banc.getState())[0];

  const auNord = lire();
  banc.recomposer(b);
  const auSud = lire();
  banc.recomposer(a);

  expect([auNord.movement, auSud.movement, lire().movement]).toEqual([3, 5, 3]);
  expect(auNord.label).toBe('Marguerite');
  expect(lire()).toBe(auNord);
});

describe('la bête qui passe la nuit là où est le groupe (#6144, LDB 18 l.294)', () => {
  const barge = (ownerId: string, location: Possession['location']): Possession =>
    ({ uid: 'pos-barge', ownerId, nature: 'vehicule', vehicleId: VEHICULE.id, location, items: [] }) as Possession;
  const recupere = (hote: Possession['location'], ici: RefDeLieu | null = null) => {
    const h = heros();
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], possessions: [barge(h.id, hote), bete(h.id, { location: { kind: 'embarquee', hostUid: 'pos-barge' } })] } });
    banc.setState((s) => ({ ...avecLaPosition(s, ici), derniereAubeDeLaReserve: s.lastUpkeepDay }));
    return recuperationsDeLaBete(banc, 1);
  };

  it('à bord d’un hôte qui suit le groupe, la bête se repose', () => {
    expect(recupere({ kind: 'avec-son-proprietaire' })).toBe(1);
  });

  it('à bord d’un hôte amarré au lieu où se tient le groupe, elle se repose', () => {
    expect(recupere({ kind: 'au-lieu', ref: { lieu: LIEU } }, { lieu: LIEU })).toBe(1);
  });

  it('à bord d’un hôte laissé ailleurs, elle dort là-bas à l’aube, une seule fois (#7726)', () => {
    expect(recupere({ kind: 'au-lieu', ref: { lieu: LIEU } })).toBe(1);
  });
});

describe('état de corps d’une bête hors combat (#6143)', () => {
  const corpsDe = (ps: readonly Possession[]) => {
    const p = ps.find((x) => x.uid === 'pos-fixture');
    return p?.nature === 'bete' ? p : undefined;
  };

  it('une Hémorragie portée coule hors combat comme celle d’un héros (LDB 16 l.105)', () => {
    const h = combattantDeTest({ id: 'soigneur-de-la-fixture', camp: 'groupe', label: 'A', skills: [{ id: 'guerison', characteristic: 'intelligence', advances: 10 }] });
    const blessee = bete(h.id, { blessures: 5, corps: { conditions: [{ id: 'hemorragique', value: 1 }] } });
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], possessions: [blessee] } });
    jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 2, banc.getState().gameTime + 2);
    expect(draineEtapes(banc.getState).map((e) => [e.kind, e.actorId]), 'son maître peut la soigner à chaque Round').toEqual([['soinDuRound', 'pos-fixture'], ['soinDuRound', 'pos-fixture']]);
    expect(corpsDe(banc.getState().possessions)?.blessures).toBe(3);
  });

  it('la nuit qui retire son Exténué le retire de sa possession', () => {
    const h = heros();
    const blessee = bete(h.id, { blessures: undefined, corps: { conditions: [{ id: 'extenue', value: 1 }] } });
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], possessions: [blessee] } });
    expect(hasCondition(betesHorsRencontre(banc.getState())[0], 'extenue'), 'prémisse').toBe(true);
    sleepParty(banc.getState, banc.setState, 1, { fedDaily: 'offert' });
    expect(corpsDe(banc.getState().possessions)).not.toHaveProperty('corps');
  });

  it('la bête mise hors de combat hors combat est constatée une fois, comme un héros (#5347)', () => {
    const h = heros();
    const blessee = bete(h.id, { blessures: 0, corps: { conditions: [{ id: 'inconscient', value: 1 }] } });
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], possessions: [blessee] } });
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(corpsDe(banc.getState().possessions)?.corps?.slainNotified).toBe(true);
    const journal = banc.getState().journal.length;
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(banc.getState().journal.length, 'aucune seconde bascule').toBe(journal);
  });
});
