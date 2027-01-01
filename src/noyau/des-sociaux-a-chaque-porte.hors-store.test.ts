/**
 * Les dés sociaux à chaque porte d'un Test de scène : l'humeur capricieuse et la Réaction au Statut tombent avant le jet,
 * que le Test soit simple, secret, opposé ou fait par chacun ; et l'interlocuteur se lit dans la scène d'où il parle.
 * MSRC 52 l.19-29 ; LDB 08 l.38-46
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { ligneDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ciblePsy } from '../engine/psych/ciblage';
import type { PsychTraitInstance } from '../engine/types';
import { testFlow } from './monde/flow';
import { emptyScene } from './monde/scene';
import { registerScene } from './monde/registreDesScenes';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { battleRng } from './battleRng';
import { CAPRICIEUX_DE_TEST, interlocuteurDeTest, poserLeTraitCapricieux } from './capricieux.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { DE_DU_TEST_SOCIAL } from './effets/testDuFlux';
import type { CascadeStep } from './pendings/cascade';

poserLeTraitCapricieux();

const DOCUMENTS = livreDe(catalogueDuBanc());
const REGLES = { 'social-reaction-au-statut': true } as const;
type Test = Partial<Parameters<typeof testFlow>[0]>;
const CHARME = { skill: { id: 'charme' }, difficulty: 'intermediaire', noSupport: true } as const satisfies Test;
const OR = { tier: 'or', standing: 1 } as const;
const CONTRE = { opposed: { attacker: 'force', attackerLabel: 'Rival', value: 40, adversaire: { id: 'humain' } } } as Test;
const drapeau = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
const heros = (id: string, catalogue: Catalogue, psychTraits: PsychTraitInstance[] = []) => {
  const h = createHero({ id, idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'bourgeois', label: id, seed: 1 }, catalogue);
  return { ...h, careerLevel: 2, talents: [], skills: [], psychTraits, characteristics: { ...h.characteristics, sociabilite: 50 } };
};

afterEach(() => { vi.restoreAllMocks(); });

type Options = { traits?: Parameters<typeof interlocuteurDeTest>[0]; absent?: true; psychTraits?: PsychTraitInstance[]; fixes?: true };
/** Le Test `test` joué face à l'interlocuteur de fixture, chaque d10 du monde pris dans `d10` : le banc et les dés tirés. */
function ouvrir(test: Test, d10: readonly number[], { traits = [{ id: CAPRICIEUX_DE_TEST }], absent, psychTraits, fixes }: Options = {}) {
  const catalogue = catalogueDeTest({ ...DOCUMENTS, regles: REGLES });
  const banc = ouvrirLeBanc({ catalogue, desFixes: !!fixes });
  const { scene, dialogue } = interlocuteurDeTest(traits, ['elfe']);
  if (absent) registerScene(scene!, catalogue);
  banc.setState({
    battle: null, pendingCascade: null, party: [heros('anna', catalogue, psychTraits), heros('bert', catalogue)],
    ...(absent ? { scene: emptyScene('scene-du-groupe', 4, 4), dialogue: { ...dialogue!, absent: scene!.id } } : { scene, dialogue }),
  });
  const file = [...d10];
  const faces: number[] = [];
  vi.spyOn(battleRng(), 'int').mockImplementation((_min, max) => { faces.push(max); return max === 100 ? 30 : file.shift() ?? max; });
  runFlow(banc.getState, banc.setState, {
    kind: 'sequence', etapes: [testFlow({ ...CHARME, ...test }, drapeau('reussi'), drapeau('echoue')), drapeau('apres')],
  }, 'La fixture');
  const etape = (): CascadeStep | undefined => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]; };
  const flags = () => ['reussi', 'echoue', 'apres'].filter((f) => banc.getState().flags?.[f] ?? banc.getState().scene?.flags?.[f]);
  return { banc, faces, etape, flags };
}
const d10s = (faces: readonly number[]) => faces.filter((f) => f === 10).length;
const drs = (x: Pick<CascadeStep, 'modsDR'> | undefined) => x?.modsDR?.map((l) => l.dr) ?? [];

describe('l’interlocuteur d’une autre scène que celle du groupe', () => {
  it('garde ses Traits sur le Test : son humeur tombe', () => {
    const { etape, faces } = ouvrir({}, [1], { absent: true });
    expect([d10s(faces), drs(etape())]).toEqual([1, [-2]]);
  });

  /** LDB 21 l.19 */
  it('garde ses Groupes : l’Animosité du testeur envers eux pèse sur le Test', () => {
    const psychTraits = [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] satisfies PsychTraitInstance[];
    const mods = (absent?: true) => {
      const { etape } = ouvrir({ testeur: 'anna' }, [], { traits: [], psychTraits, absent });
      return etape()?.mods?.map((m) => m.value);
    };
    expect(mods(true)).toContain(-20);
    expect(mods(true)).toEqual(mods());
  });
});

describe('le Test que chacun fait', () => {
  it('tire une humeur par testeur, chacun sur sa rangée', () => {
    const { etape, faces } = ouvrir({ chacun: 'tous' }, [1, 10]);
    expect(d10s(faces)).toBe(2);
    expect([etape()?.kind, etape()?.participants?.map((r) => [r.id, drs(r)])]).toEqual(['testDeChacun', [['anna', [-2]], ['bert', [2]]]]);
  });

  it('dés fixés allumés, chaque dé s’ouvre au monde sous le nom de son testeur, puis la bande et la suite', () => {
    const { banc, etape, flags } = ouvrir({ chacun: 'tous' }, [], { fixes: true });
    const dits = [2, 9].map((face) => {
      const ouverte = etape();
      avanceEtapeCascade(banc.getState, () => face);
      return [ouverte?.kind, /anna|bert/.exec(String(ouverte?.label))?.[0]];
    });
    expect(dits).toEqual([[DE_DU_TEST_SOCIAL, 'anna'], [DE_DU_TEST_SOCIAL, 'bert']]);
    expect([etape()?.participants?.map(drs), flags()]).toEqual([[[-1], [1]], []]);
    for (let i = 0; i < 6 && banc.getState().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => 30);
    expect(flags()).toEqual(['reussi', 'apres']);
  });

  it('une seule Réaction au Statut pour tous : elle inverse l’écart sur chaque rangée', () => {
    const statut = (face: number) => {
      const { etape, faces } = ouvrir({ chacun: 'tous', vsStatus: OR }, [face], { traits: [] });
      return [d10s(faces), etape()?.participants?.map((r) => ligneDe(r.mods, refDeRegle('statut'))?.value)];
    };
    expect([statut(1), statut(5), statut(10)]).toEqual([[1, [undefined, undefined]], [1, [-10, -10]], [1, [10, 10]]]);
  });

  it('sans Trait ou sur une autre Caractéristique, aucun dé ne tombe', () => {
    expect(d10s(ouvrir({ chacun: 'tous' }, [1], { traits: [] }).faces)).toBe(0);
    expect(d10s(ouvrir({ chacun: 'tous', skill: { id: 'calme' } }, [1]).faces)).toBe(0);
  });

  it('le Test que fait l’interlocuteur n’en tire aucun : c’est lui la créature', () => {
    expect(d10s(ouvrir({ interlocuteur: true }, [1]).faces)).toBe(0);
  });
});

describe('le Test opposé', () => {
  it('tire l’humeur avant le jet de l’adversaire, sur le DR du héros', () => {
    const { etape, faces } = ouvrir(CONTRE, [10]);
    expect([etape()?.kind, drs(etape())]).toEqual(['testOppose', [2]]);
    expect(faces.slice(-2), 'l’adversaire jette une fois, après l’humeur').toEqual([10, 100]);
  });

  it('fait par chacun, une humeur par testeur et un seul jet adverse', () => {
    const { etape, faces } = ouvrir({ ...CONTRE, chacun: 'tous' }, [1, 10]);
    expect(etape()?.participants?.map(drs)).toEqual([[-2], [2]]);
    expect(faces.slice(-3)).toEqual([10, 10, 100]);
  });

  it('se mesure au Statut sous sa Réaction', () => {
    const { etape } = ouvrir({ ...CONTRE, vsStatus: OR }, [10], { traits: [] });
    expect(ligneDe(etape()?.mods, refDeRegle('statut'))?.value).toBe(10);
  });
});

describe('le Test secret', () => {
  it('tire l’humeur en secret, et son DR décide du DR exigé', () => {
    const issue = (face: number) => {
      const { banc, faces, flags } = ouvrir({ secret: true, drRequis: 2 }, [face]);
      expect([banc.getState().pendingCascade, faces]).toEqual([null, [10, 100]]);
      return flags();
    };
    expect([issue(1), issue(5)]).toEqual([['echoue', 'apres'], ['reussi', 'apres']]);
  });
});
