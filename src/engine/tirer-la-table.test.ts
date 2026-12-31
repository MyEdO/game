import { describe, it, expect } from 'vitest';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { cleDeDe, demandesDeDes, tablesDepliees } from './faitsDOp';
import { exposerALaMaladie } from './expositionDeMaladie';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { issueDeMarge } from './issueDeTest';

const catalogue = catalogueDuProcessus();

type OpTable = Extract<GameOp, { op: 'rollTable' }>;
type TableEnLigne = Extract<OpTable, { entries: unknown }>;

const enLigne = (extra: Partial<TableEnLigne> = {}): TableEnLigne => ({
  op: 'rollTable', die: { n: 1, sides: 10 },
  entries: [
    { min: 1, max: 2, ops: [{ op: 'charDamage', characteristic: 'initiative', amount: { dice: { n: 1, sides: 10 } } }] },
    { min: 3, max: 8, ops: [{ op: 'condition', id: { id: 'sonne' } }] },
    { min: 9, max: 9, ops: [{ op: 'grantTrait', trait: { id: 'nerveux' } }] },
    { min: 10, max: 99, ops: [{ op: 'charDamage', characteristic: 'agilite', amount: { dice: { n: 1, sides: 10 } } }] },
  ],
  ...extra,
} as TableEnLigne);

describe('rollTable à la porte — chaque dé se demande quand le précédent est tombé, et rien ne se tire', () => {
  /** Pose les `faces` une à une aux dés demandés par `ops`, puis les applique ; rend les clés demandées et ce que la cible a perdu. */
  const aLaPorte = (ops: GameOp[], faces: number[], ctx: Partial<OpsCtx> = {}) => {
    const c = combattantDeTest();
    const des = new Map<string, number>();
    const commun = { catalogue, auteurId: null, idNeuf: idsDeTest, ...ctx, des };
    for (const face of faces) des.set(demandesDeDes(ops, c, commun as OpsCtx).find((d) => !des.has(d.cle))!.cle, face);
    expect(demandesDeDes(ops, c, commun as OpsCtx).every((d) => des.has(d.cle))).toBe(true);
    applyOps(c, ops, commun);
    const temoin = combattantDeTest();
    return { cles: [...des.keys()], perte: (k: 'initiative' | 'agilite') => temoin.characteristics[k] - c.characteristics[k] };
  };

  it('la rangée tirée d’une table en ligne demande le dé de son op', () => {
    const { cles, perte } = aLaPorte([{ op: 'condition', id: { id: 'a-terre' } }, enLigne()], [1, 7]);
    expect(cles).toEqual(['#1.tirage0', '#1.tirage0#0.amount']);
    expect(perte('initiative')).toBe(7);
  });

  it('un tirage de plus par pas choisi, chacun suivi des dés de sa rangée', () => {
    const { cles, perte } = aLaPorte([enLigne({ extraRollsPerStep: 1 })], [2, 4, 10, 3], { overcastDurationSteps: 1 });
    expect(cles).toEqual(['#0.tirage0', '#0.tirage0#0.amount', '#0.tirage1', '#0.tirage1#0.amount']);
    expect([perte('initiative'), perte('agilite')]).toEqual([4, 3]);
  });
});

describe('rollTable — la rangée que donnent les dés tombés', () => {
  const rangees = (o: OpTable, faces: number[], ctx: Partial<OpsCtx> = {}) => {
    const des = new Map(faces.map((face, i) => [cleDeDe(0, `tirage${i}`), face]));
    return tablesDepliees([o], { catalogue, ...ctx } as OpsCtx, des);
  };

  it('le dé se lit modificateurs compris', () => {
    const o = enLigne({ mod: 1, drAjoute: 'negatif' });
    expect(rangees(o, [5], { issue: issueDeMarge(-3) })).toEqual({ ops: o.entries[2].ops, rangees: [o.entries[2]] });
  });

  it('la référence `table` désigne la rangée dans tables.json', () => {
    expect(rangees({ op: 'rollTable', table: { id: 'allure-demoniaque-nurgle' } }, [3])).toMatchObject({ ops: [{ op: 'grantTrait', trait: { id: 'demoniaque', value: 7 } }] });
  });

  it('`extraRollsPerStep` : un jet de plus par pas choisi, borné aux pas alloués', () => {
    const o = enLigne({ extraRollsPerStep: 1 });
    const [un, trois, neuf] = o.entries.map((e) => e.ops);
    expect(rangees(o, [1, 5, 9], { overcastDurationSteps: 2, chosenTableRolls: 5 })).toMatchObject({ ops: [...un, ...trois, ...neuf] });
    expect(rangees(o, [4], { overcastDurationSteps: 2, chosenTableRolls: 0 })).toMatchObject({ ops: trois });
  });
});

describe('exposerALaMaladie — fusion d’une exposition', () => {
  it('maladie neuve : entrée ajoutée, crans et incubation de l’op', () => {
    expect(exposerALaMaladie([{ disease: 'toux' }], { op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' }, difficultyShift: -2, incubation: 'instant' }))
      .toEqual([{ disease: 'toux' }, { disease: 'fievre-du-rongeur', difficultyShift: -2, instant: true }]);
  });

  it('même maladie : garde la plus dure (cran le plus bas, `instant` si l’une l’impose)', () => {
    const avant = [{ disease: 'toux' }, { disease: 'fievre-du-rongeur', instant: true }];
    expect(exposerALaMaladie(avant, { op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' }, difficultyShift: -2 }))
      .toEqual([{ disease: 'toux' }, { disease: 'fievre-du-rongeur', difficultyShift: -2, instant: true }]);
    expect(exposerALaMaladie([{ disease: 'fievre-du-rongeur', difficultyShift: -2 }], { op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' }, difficultyShift: -1 }))
      .toEqual([{ disease: 'fievre-du-rongeur', difficultyShift: -2 }]);
  });

  it('`applyOps` pose sur `diseaseExposure` la fusion de la primitive', () => {
    const c = combattantDeTest({ diseaseExposure: [{ disease: 'fievre-du-rongeur', difficultyShift: -1 }] });
    const op = { op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' }, difficultyShift: -2, incubation: 'instant' } as const;
    const attendu = exposerALaMaladie(c.diseaseExposure, op);
    applyOps(c, [op], { catalogue, auteurId: null, idNeuf: idsDeTest });
    expect(c.diseaseExposure).toEqual(attendu);
  });

  it('une maladie laissée au choix de l’auteur n’expose à rien', () => {
    const c = combattantDeTest({});
    applyOps(c, [{ op: 'exposeDisease', disease: { id: 'au choix' } }], { catalogue, auteurId: null, idNeuf: idsDeTest });
    expect(c.diseaseExposure).toBeUndefined();
  });
});
