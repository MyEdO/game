import { expect, it } from 'vitest';
import { artilleryMisfireDie } from '../../data/schemas/catalogue/artilleryMisfire';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { critiqueDie, type CritDoc } from '../../data/schemas/catalogue/criticals';
import { sujetDeContraction } from '../../engine/disease';
import { composeRollLabel } from '../libellesDeJet';

const source = { book: 'livre-des-temoins', page: 1 };

function critique(id: string, label: string, jeu: CritDoc['jeu'], localisation: CritDoc['localisation'], sides: number): CritDoc {
  return {
    id, label, type: 'criticals', jeu, localisation, source, die: { n: 1, sides },
    entries: Array.from({ length: sides }, (_, index) => ({
      id: `bande-${index + 1}`, label: `Bande ${index + 1}`, desc: 'Bande témoin.', source,
      min: index + 1, max: jeu === 'aa' && index + 1 === sides ? null : index + 1,
    })),
  };
}

it('lit le dé du couple jeu et localisation dans le catalogue de chaque appel', () => {
  const a = catalogueDeTest({ 'criticals.json': [
    critique('critique-temoin-ocre', 'Ocre A', 'aa', 'tete', 4),
    critique('critique-temoin-bleu', 'Bleu A', 'ldb', 'tete', 10),
    critique('critique-temoin-vert', 'Vert A', 'ldb', 'bras', 8),
  ] });
  const b = catalogueDeTest({ 'criticals.json': [
    critique('critique-temoin-ocre', 'Ocre B', 'aa', 'tete', 8),
    critique('critique-temoin-bleu', 'Bleu B', 'ldb', 'bras', 4),
    critique('critique-temoin-vert', 'Vert B', 'ldb', 'tete', 6),
  ] });

  expect(critiqueDie('ldb', 'tete', a)).toEqual({ n: 1, sides: 10 });
  expect(critiqueDie('ldb', 'tete', b)).toEqual({ n: 1, sides: 6 });
  expect(critiqueDie('ldb', 'tete', a)).toEqual({ n: 1, sides: 10 });
});

it('lit le dé de salve dans chaque catalogue et refuse deux dés', () => {
  const salve = (n: number, sides: number) => catalogueDeTest({ 'artillery-misfire.json': {
    id: 'salve-temoin', type: 'artillery-misfire', label: 'Salve témoin', source, die: { n, sides },
    entries: [{ id: 'incident-temoin', label: 'Incident témoin', min: n, max: n * sides,
      localisation: 'random', perSalveIndex: false, destroyed: false, note: 'Incident témoin.' }],
  } });
  const a = salve(1, 10);
  const b = salve(1, 6);

  expect(artilleryMisfireDie(a)).toEqual({ n: 1, sides: 10 });
  expect(artilleryMisfireDie(b)).toEqual({ n: 1, sides: 6 });
  expect(artilleryMisfireDie(a)).toEqual({ n: 1, sides: 10 });
  expect(() => artilleryMisfireDie(salve(2, 10))).toThrow(/dé unique.*2d10/);
});

it('associe la maladie au sujet de contraction déclaré ou au sujet de repli', () => {
  const id = 'maladie-temoin';
  const delai = { dice: { n: 1, sides: 6 }, unite: 'days' } as const;
  const maladie = {
    id, type: 'maladies', label: 'Maladie témoin', desc: 'Maladie témoin.', source,
    contractDifficulty: 'intermediaire', incubation: delai, duration: delai,
  } as const;
  const a = catalogueDeTest({ 'maladies.json': [{ ...maladie, symptoms: [], testDeContraction: { characteristic: 'endurance' } }] });
  const b = catalogueDeTest({ 'maladies.json': [{ ...maladie, symptoms: [] }] });

  expect(sujetDeContraction(id, a)).toEqual({ characteristic: 'endurance', disease: id, contexte: 'contraction' });
  expect(sujetDeContraction(id, b)).toEqual({ skill: { id: 'resistance' }, characteristic: 'endurance', disease: id, contexte: 'contraction' });
  expect(sujetDeContraction(id, a)).toEqual({ characteristic: 'endurance', disease: id, contexte: 'contraction' });
});

it('compose le libellé avec le nom de compétence propre au catalogue de chaque appel', () => {
  const id = 'competence-temoin';
  const competence = (label: string) => catalogueDeTest({ 'skills.json': [{
    id, type: 'skills', label, source, desc: 'Compétence témoin.', characteristic: 'dexterite', acces: 'base',
  }] });
  const a = competence('Filage');
  const b = competence('Tissage');
  const test = { skill: { id } };

  expect(composeRollLabel(undefined, 'Épreuve', test, a)).toBe('Épreuve (Filage)');
  expect(composeRollLabel(undefined, 'Épreuve', test, b)).toBe('Épreuve (Tissage)');
  expect(composeRollLabel(undefined, 'Épreuve', test, a)).toBe('Épreuve (Filage)');
  expect(composeRollLabel(undefined, 'Épreuve', {}, b)).toBe('Épreuve');
});
