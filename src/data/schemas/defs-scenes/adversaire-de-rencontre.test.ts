/**
 * #5252 (D3 de #5199) — l'adversaire d'une rencontre désigne le point d'entrée de son déploiement par `ref(POINTS_D_ENTREE_DE_LA_SCENE)` : `{ id }`
 * jugé au parse contre les clés de `entryPoints` de la MÊME scène. Une rencontre à `adversaire` ne s'ouvre jamais par un
 * effet `startCombat`, refusé au parse. Fixtures : ancre connue, pendante, et `startCombat` vers une rencontre à
 * `adversaire` ou sans.
 */
import { describe, expect, it } from 'vitest';
import { sceneSchema } from './scene';
import paquetDeTest from '../../../scenes/fixtures/paquet-de-test.json';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { parserSousCatalogue } from '../catalogue/references';

const RENCONTRE = paquetDeTest.scenes[0].encounters[0].id;

/** La première scène du paquet de test, un point d'entrée `adverse`, sa rencontre ancrée à `ancre`, et un déclencheur
 *  qui lance par `startCombat` la rencontre `lancee`, s'il est donné. */
const scene = (ancre: string, lancee?: string): unknown => {
  const copie = structuredClone(paquetDeTest.scenes[0]);
  return {
    ...copie,
    entryPoints: { adverse: { x: 3, y: 0 } },
    encounters: copie.encounters.map((e) => ({ ...e, adversaire: { id: ancre } })),
    ...(lancee === undefined
      ? {}
      : { triggers: [{ id: 'lance', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'effet', effet: { type: 'startCombat', encounter: { id: lancee } } } }] }),
  };
};

const messages = (s: unknown): string[] => {
  const r = parserSousCatalogue(sceneSchema, s, catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};

describe('#5252 — l’ancre de l’adversaire d’une rencontre', () => {
  it('une ancre parmi les points d’entrée de la scène parse', () => {
    expect(messages(scene('adverse'))).toEqual([]);
  });

  it('une ancre pendante est refusée à son path, son id nommé', () => {
    expect(messages(scene('ailleurs'))).toEqual(['encounters.0.adversaire.id « ailleurs » est absent du catalogue des points d’entrée de la scène (collection « entryPoints » du document).']);
  });
});

describe('#5252 — `startCombat` ne lance jamais une rencontre à `adversaire`', () => {
  it('refusé au parse, la rencontre nommée', () => {
    expect(messages(scene('adverse', RENCONTRE))).toEqual([
      `triggers.0.flow.effet.encounter.id la rencontre « ${RENCONTRE} » oppose une compagnie de héros (adversaire) : elle s’ouvre à l’entrée en scène, qui nomme la compagnie, jamais par un effet « startCombat ».`,
    ]);
  });

  it('une rencontre sans `adversaire` se lance par `startCombat`', () => {
    const s = scene('adverse', RENCONTRE) as { encounters: Record<string, unknown>[] };
    expect(messages({ ...s, encounters: s.encounters.map(({ adversaire: _, ...e }) => e) })).toEqual([]);
  });
});
