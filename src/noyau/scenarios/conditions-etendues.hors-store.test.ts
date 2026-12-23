/** Scénario « Conditions étendues » : devant la dame du poste, le Test de Charme lit l'Échelon de la maison, l'âge du
 *  testeur et, les armoiries empruntées, un Statut qui ne vaut que devant les nobles. DPG 19 l.101 ; LDB 08 l.57-83 */
import { beforeEach, expect, it } from 'vitest';
import { actorStatus } from '../../engine/social';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { testValueParts } from '../../engine/skills';
import type { FlowTest } from '../../engine/flowCore';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/98-conditions-etendues';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { condCtx } from '../bourseFlow';
import { draineCascade } from '../cascade.testkit';
import { ouvrirDialogue } from '../dialogue';
import { lancerLeScenario } from '../lancementDeScenario';

let banc: Banc;
const get = () => banc.getState();
const parlerAuGarde = () => banc.setState({ dialogue: ouvrirDialogue(get(), get().scene!.dialogues[0], 'garde') });

beforeEach(() => {
  banc = ouvrirLeBanc();
  lancerLeScenario(get, banc.setState, lancementDuScenario(scenario, idsDeTest, get().catalogue));
  draineCascade(get);
  parlerAuGarde();
});

/** Les influences du Test de Charme de la scène sur le premier héros, vieux de `age` ans. */
const influences = (age: number): (string | undefined)[] => {
  const { flow } = get().scene!.dialogues[0].nodes[0].choices!.find((c) => c.id === 'charme-la-noble')!;
  if (flow?.kind !== 'test') throw new Error('le choix ouvre un Test');
  const heros = { ...get().party[0], details: { ...get().party[0].details, age } };
  return testValueParts(heros, { ...(flow.test as FlowTest), monde: condCtx(get).monde } as FlowTest).map((p) => p.label);
};

it('la maison de l’Échelon Or et l’âge pèsent sur le Test', () => {
  expect(actorStatus(get().party[0]).tier).not.toBe('or');
  expect(influences(30)).toContain('Trop mal mis pour cette maison');
  expect(influences(30)).not.toContain('Le respect dû à un siècle');
  expect(influences(120)).toContain('Le respect dû à un siècle');
});

it('des armoiries empruntées ne trompent que les nobles', () => {
  const avant = actorStatus(get().party[0]);
  get().fenetreChoisir('dialogue', 'reponse', 'emprunter-des-armoiries');
  expect(actorStatus(get().party[0], get().catalogue, ['noble'])).toEqual({ tier: 'or', standing: 1 });
  expect(actorStatus(get().party[0])).toEqual(avant);
});
