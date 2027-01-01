/**
 * L'op `phenomene` : ce qu'elle pose ou neutralise dans les Tests de magie, pour son porteur ou pour tout le lieu, le
 * temps de l'effet. HEPG 42 l.51-53, l.81 ; TOS 27 l.44
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpellData } from '../data';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import type { Combatant } from '../engine/types';
import type { Scene } from './monde/scene';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lignesDuTestDeMagie } from '../engine/testDeMagie';
import { refusDuLancer } from './combat/incantation';
import { magieDuLieu } from './magieDuLieu';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

const EFFET = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'force', mod: 10 }] } } as SpellData['effects'];
const SORT = (id: string, domaine: string) => sortDeTest(id, { cn: 2, domain: { id: domaine }, duration: { kind: 'rounds', value: 3 }, effects: EFFET } as Partial<SpellData>);
const BETE = SORT('sort-de-bete-du-phenomene', 'bete');
const CIEUX = SORT('sort-des-cieux-du-phenomene', 'cieux');
const PRIERE = sortDeTest('priere-du-phenomene', { famille: 'beni', cn: undefined, effects: EFFET } as Partial<SpellData>);
poserLesSorts(BETE, CIEUX, PRIERE);

/** Le catalogue vivant, plus un appui, une pierre et un Vent unique de fixture. */
function catalogue(): Catalogue {
  const source = { book: 'vents-de-la-magie', page: 198 };
  const document = BIBLIOTHEQUE['arcane-phenomena.json'] as { phenomena: readonly unknown[] };
  const gatedByRule = { id: 'magie-vdm-environnementale' };
  const phenomene = (id: string, champs: object) => ({ id, label: id, kind: 'site', source, testMods: [], ...champs });
  return composer({ ...BIBLIOTHEQUE, 'arcane-phenomena.json': { ...document, phenomena: [...document.phenomena,
    phenomene('appui', { gatedByRule, testMods: [{ tests: ['incantation'], dr: 1, drMax: 5, windRestricted: true, source }] }),
    phenomene('pierre', { testMods: [{ tests: ['incantation', 'focalisation'], dr: 2, source }] }),
    phenomene('malaise', { testMods: [{ tests: ['incantation'], dr: -2, source }] }),
    phenomene('vent-unique', { seulsSesVents: true }),
  ] } }, { regles: {}, coeur: '4e' });
}

let banc: Banc;
const g = () => banc.getState();
const mage = (id: string): Combatant => combattantDeTest({
  id, camp: 'groupe', characteristics: { intelligence: 60, 'force-mentale': 60 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }],
  talents: [{ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }, { talentId: 'beni', spec: 'sigmar', times: 1 }],
  spells: [BETE.id, CIEUX.id, PRIERE.id], pos: { x: 5, y: 5 },
});
const poser = (c: Combatant, op: Omit<Extract<GameOp, { op: 'phenomene' }>, 'op'>, des: readonly number[] = []): void => {
  opsAuxDes(c, [{ op: 'phenomene', ...op }], { idNeuf: () => 'neuf', auteurId: null, label: 'Sort', source: { kind: 'sort', id: BETE.id }, now: 0, defaultDurationRounds: 2, catalogue: g().catalogue }, desEnSuite([...des]));
};
const dr = (c: Combatant, sort: typeof BETE, test: 'incantation' | 'focalisation' = 'incantation') =>
  lignesDuTestDeMagie(c, test, 'toujours', { env: magieDuLieu(g(), c), spell: sort }, g().catalogue).filter((l) => l.ref?.category === 'arcanePhenomena').map((l) => l.dr);

let a: Combatant; let b: Combatant;
beforeEach(() => {
  a = mage('a'); b = mage('b');
  banc = ouvrirLeBanc({ desFixes: true, catalogue: catalogue(), etat: { party: [a, b] } });
  [a, b] = g().party;
});
afterEach(() => { vi.restoreAllMocks(); });

/** Le groupe entre dans une scène où se tient la pierre, et le malaise. */
const aLaPierre = () => {
  g().chargerLeProjet({ scenes: [{ ...emptyScene('lieu', 20, 20), magie: { phenomena: [{ id: 'pierre' }, { id: 'malaise' }] } } as Scene], entryId: 'lieu', projet: null });
  [a, b] = g().party;
};

describe('un phénomène posé', () => {
  it('donne son DR tiré à son seul porteur, sans la règle optionnelle de son entrée', () => {
    poser(a, { pose: { id: 'appui' as never, dr: { times: { of: { sum: [{ dice: { n: 1, sides: 10 } }, 1] }, facteur: 0.5 } } } }, [7]);
    expect(dr(a, BETE)).toEqual([4]);
    expect(dr(b, BETE)).toEqual([]);
  });

  it('ne sert que ses Vents quand son modificateur s’y restreint', () => {
    poser(a, { pose: { id: 'appui' as never, dr: 3, ventsDeMagie: ['cieux'] } });
    expect([dr(a, CIEUX), dr(a, BETE)]).toEqual([[3], []]);
  });

  it('remplace celui de même id et de même portée, et vaut pour tous quand il est du lieu', () => {
    poser(a, { pose: { id: 'appui' as never, dr: 2 } });
    poser(a, { pose: { id: 'appui' as never, dr: 5 } });
    expect(dr(a, BETE)).toEqual([5]);
    poser(b, { pose: { id: 'appui' as never, dr: 1 }, auLieu: true });
    expect([dr(a, BETE), dr(b, BETE)]).toEqual([[5, 1], [1]]);
  });

  it('échoit au terme de ses Rounds', () => {
    poser(a, { pose: { id: 'appui' as never, dr: 2 }, durationRounds: 1 });
    expect(a.activeEffects?.find((e) => e.phenomene)?.duration).toEqual({ scale: 'rounds', left: 1 });
  });
});

describe('un phénomène neutralisé', () => {
  it('perd son bonus d’Incantation et de Focalisation, pas le malus d’un autre', () => {
    aLaPierre();
    expect([dr(a, BETE), dr(a, BETE, 'focalisation')]).toEqual([[2, -2], [2]]);
    poser(b, { neutralise: ['pierre' as never, 'malaise' as never], auLieu: true });
    expect([dr(a, BETE), dr(a, BETE, 'focalisation')]).toEqual([[-2], []]);
  });

  it('ne l’est que pour son porteur, sauf au lieu', () => {
    aLaPierre();
    poser(b, { neutralise: ['pierre' as never] });
    expect([dr(a, BETE), dr(b, BETE)]).toEqual([[2, -2], [-2]]);
  });
});

describe('un seul Vent', () => {
  const refus = (sort: typeof BETE) => refusDuLancer(g(), a, a, sort as SpellData);

  it('refuse le Sort d’un autre Domaine, avant le jet, et laisse la Prière', () => {
    poser(b, { pose: { id: 'vent-unique' as never, ventsDeMagie: ['cieux'] }, auLieu: true });
    expect(refus(BETE)).toEqual({ motif: 'ventAbsent', qui: expect.anything(), sort: { id: BETE.id }, domaine: { id: 'cieux' } });
    expect(refus(CIEUX)).toBeNull();
    expect(refus(PRIERE)).toBeNull();
  });
});
