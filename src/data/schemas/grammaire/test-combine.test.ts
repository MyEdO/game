/** Le Test combiné au parse : sa seconde Compétence, ses branches partielles, et ce qu'il exclut. LDB 12 l.202-208 */
import { describe, expect, it } from 'vitest';
import { flowTestAJeteurSchema, testDeSceneSchema } from './mecanique/tests';
import { sceneFlowSchema } from '../defs-scenes/effets';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { EMPTY_FLOW } from '../../../engine/flowCore';

const VIDE = EMPTY_FLOW;
const COMBINE = { skill: { id: 'perception' }, combined: { skill: { id: 'discretion', spec: 'urbaine' } }, stake: { authored: 'Suivre.' } };
const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues.map((i) => i.message).join('\n') ?? '';
const noeud = (test: object, branches: object = {}) => parserSousCatalogue(sceneFlowSchema, { kind: 'test', test, reussite: VIDE, echec: VIDE, ...branches }, catalogueDuProcessus());

it('un Test combiné, opposé ou non, et ses branches partielles se lisent', () => {
  expect(messages(noeud(COMBINE, { premiereSeule: VIDE, secondeSeule: VIDE }))).toBe('');
  expect(messages(noeud({ ...COMBINE, opposed: { attacker: 'agilite', adversaire: { id: 'voleur' } } }))).toBe('');
});

describe('ce que `combined` exclut', () => {
  it.each([
    ['chacun', { chacun: 'tous' }], ['crewTestType', { crewTestType: 'manoeuvre' }], ['ou', { ou: [{ skill: { id: 'calme' } }] }],
    ['secret', { secret: true }], ['interlocuteur', { interlocuteur: true }], ['aComposer', { aComposer: 'savoirs' }],
  ])('%s', (champ, champs) => {
    expect(messages(parserSousCatalogue(testDeSceneSchema, { ...COMBINE, ...champs }, catalogueDuProcessus()))).toContain(`Test combiné : \`combined\` exclut \`${champ}\`.`);
  });
});

it.each([
  ['interlocuteur', { interlocuteur: true }], ['chacun', { chacun: 'tous' }], ['opposed', { opposed: { attacker: 'agilite', adversaire: { id: 'voleur' } } }], ['secret', { secret: true }],
])('le Test d’une créature (`tiers`) exclut %s (DSLF 041 l.91)', (champ, champs) => {
  const juge = (plus: object) => messages(parserSousCatalogue(testDeSceneSchema, { skill: { id: 'perception' }, stake: { authored: 'Passer.' }, tiers: { id: 'voleur' }, ...plus }, catalogueDuProcessus()));
  expect(juge({})).toBe('');
  expect(juge(champs)).toContain(`Test d’une créature : \`tiers\` exclut \`${champ}\`.`);
});

it('le Test que son auteur peut jeter (`jeteur`) n’a pas de `combined`', () => {
  const juge = (champs: object) => messages(parserSousCatalogue(flowTestAJeteurSchema, { skill: { id: 'perception' }, jeteur: 'auteur', ...champs }, catalogueDuProcessus()));
  expect(juge({})).not.toContain('combined');
  expect(juge({ combined: COMBINE.combined })).toContain('combined');
});

it('une branche partielle sans `combined` se refuse', () => {
  const { combined: _, ...simple } = COMBINE;
  expect(messages(noeud(simple, { premiereSeule: VIDE }))).toContain('branche « premiereSeule » hors d’un Test combiné');
});
