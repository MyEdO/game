/**
 * LE TERRAIN ET LES ACTIVITÉS HORS DES ROUTES, sur la donnée livrée (MyEdO/game#8014) : ce que chaque milieu, la ruine et les Talents
 * donnent au poste, et ce qu'une Pierre des Hardes donne au lanceur du Chaos. DSLF 114 l.27, l.57 ; DSLF 117 l.20-30 ; DSLF 118 l.17
 */
import { evalCondition } from '../engine/conditionsDuFlux';
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { garanti } from '../lib/garanti';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';
import type { GameOp } from './schemas/grammaire/mecanique/typesDesOps';

const cat = catalogueDuProcessus();
const lue = <D extends 'milieux' | 'talents' | 'effectTables'>(dataset: D, id: string) => garanti(entreeDe(dataset, id, cat), id, dataset);
/** Ce qu'une condition lit de l'Activité jouée dans les `milieux`. */
const vaut = (when: unknown, activite: string, milieux: readonly string[]) =>
  evalCondition(when as never, { flags: {}, gameTime: 0, party: [], activiteDuTest: { id: activite, milieux: [...milieux] } } as never, cat);
const dr = (ops: readonly GameOp[] | undefined, activite: string, milieu: string) =>
  (ops ?? []).reduce((n, o) => (o.op === 'testMod' && vaut(o.when, activite, [milieu]) ? n + Number(o.amount) : n), 0);
const enPleineNature = (activite: string) => `${activite}-en-pleine-nature`;

const TERRAINS = ['clairiere', 'colline', 'foret', 'prairie', 'marais', 'montagne'] as const;

describe('le terrain aide ou gêne chaque Activité, DSLF 117 l.20-30', () => {
  it.each([
    ['camper', [2, 0, 1, -1, -1, -1]],
    ['veiller', [0, 1, -1, 1, 1, 0]],
  ] as const)('%s', (activite, attendus) => {
    expect(TERRAINS.map((m) => dr(lue('milieux', m).passive as GameOp[], enPleineNature(activite), m))).toEqual(attendus);
  });

  it('cueillir et chasser valent ce que valent l’approvisionnement et la chasse des autres routes', () => {
    for (const [ici, ailleurs] of [['cueillir', 'approvisionnement'], ['chasser', 'chasser-et-pecher']] as const) {
      const de = (id: string) => TERRAINS.map((m) => dr(lue('milieux', m).passive as GameOp[], id, m));
      expect(de(enPleineNature(ici)), ici).toEqual(de(ailleurs));
      expect(de(ailleurs).some((n) => n !== 0), ailleurs).toBe(true);
    }
  });

  it('une ruine debout abrite le camp : +5 DR, à lui seul, DSLF 114 l.27', () => {
    const { consequence } = garanti(lue('effectTables', 'ruines-en-pleine-nature').entries.find((e) => e.id === 'ruine-debout'), 'ruine-debout', 'rangée');
    const ops = (consequence as { effet: { ops: GameOp[] } }).effet.ops;
    expect(['camper', 'veiller', 'cuisiner'].map((a) => dr(ops, a === 'cuisiner' ? a : enPleineNature(a), 'foret'))).toEqual([5, 0, 0]);
  });
});

it('Œil du chasseur et Pêcheur servent la chasse sur les terrains du livre, DSLF 118 l.17', () => {
  const sert = (talent: string, activite: string, milieu: string) => {
    const { test } = lue('talents', talent) as { test?: { matches: { when?: unknown }[] } };
    return garanti(test, talent, 'Test du Talent').matches.some((m) => vaut(m.when, activite, [milieu]));
  };
  for (const talent of ['oeil-du-chasseur', 'pecheur']) {
    expect(TERRAINS.map((m) => sert(talent, enPleineNature('chasser'), m)), talent).toEqual([true, true, true, true, true, false]);
  }
  expect([sert('oeil-du-chasseur', enPleineNature('pieger'), 'montagne'), sert('pecheur', enPleineNature('pieger'), 'foret')]).toEqual([true, false]);
});

it('la Pierre des Hardes porte les Sorts du Chaos, et eux seuls, DSLF 114 l.57', () => {
  const { consequence } = garanti(lue('effectTables', 'monolithes').entries.find((e) => e.id === 'monolithe-herde'), 'monolithe-herde', 'rangée');
  const ops = (consequence as { etapes: { effet: { ops: GameOp[] } }[] }).etapes[0].effet.ops;
  const mage = combattantDeTest({ id: 'mage', label: 'Mage' });
  applyOps(mage, ops, { idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: cat } as never);
  const bonus = (skill: { id: string; spec?: string }, chaosMagic?: true) => skillDRBonus(mage, skill as never, chaosMagic ? { chaosMagic } : {}, cat);
  expect([bonus({ id: 'langue', spec: 'magick' }, true), bonus({ id: 'focalisation', spec: 'aqshy' }, true), bonus({ id: 'langue', spec: 'magick' })]).toEqual([1, 1, 0]);
});
