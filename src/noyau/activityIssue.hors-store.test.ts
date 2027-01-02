import { expect, it } from 'vitest';
import { resolution, si } from '../engine/resolution.testkit';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { travelActivitySpec, type ActivityDef } from '../engine/equipageDEtape';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { issue } from '../engine/tests.testkit';
import { brancherLeCatalogue } from '../engine/policy';
import { ouvrirLeBanc } from './banc.testkit';
import { appliquerIssueActivite } from './activityIssue';

// LDB 12 l.77, l.92, l.127 ; CRB 024 l.43-63.
it('le pré-jet, la bande et les pions de l’Activité lisent le catalogue de sa partie', () => {
  const source = { book: 'livre-de-base', page: 149 };
  const id = idDeFixtureSousCatalogue('etat', 'veille-privee-d-activite', undefined, catalogueDeTest({}));
  const etat = { id, type: 'etats', label: 'Veille privée', marqueCouleur: '#779966', source } as const;
  const quatrieme = catalogueDeTest({
    'reglesOptionnelles.json': REGLES_DES_FLUX,
    'etats.json': [{ ...etat, nonCumulable: true }],
  });
  const cinquieme = composer({ ...bibliothequeDe(quatrieme), 'etats.json': [{ ...etat, nonCumulable: false }] }, {
    ...quatrieme.composition, coeur: '5e',
  });
  const activite: ActivityDef = {
    id: 'guet-du-catalogue', type: 'activities', label: 'Guet du catalogue', icon: 'navigation/activite', contexts: ['voyage'], source,
    resolution: resolution({ characteristic: 'initiative', difficulty: 'accessible' }, [
      si({ kind: 'slThreshold', op: '>=', value: 'stupefiant' }, [{ op: 'condition', id: { id }, value: 3 }],
        si({ kind: 'slThreshold', op: '>=', value: 'impressionnant' }, [{ op: 'condition', id: { id }, value: 1 }])),
    ]),
  };
  const banc = ouvrirLeBanc({ catalogue: quatrieme });
  const jouer = (catalogue: Catalogue) => {
    banc.recomposer(catalogue);
    const hero = combattantDeTest({ camp: 'groupe', characteristics: { initiative: 110 } });
    const spec = travelActivitySpec(hero, activite, {}, banc.getState().catalogue);
    if (!spec || spec.target === null) throw new Error('Le pré-jet du Guet doit poser sa cible.');
    const { result } = appliquerIssueActivite(banc.getState, banc.setState, hero, activite, spec, {
      roll: 22, target: spec.target, ...issue(5, true),
    });
    expect(result.ops).toHaveLength(1);
    const [op] = result.ops;
    return [spec.target, spec.clamped ?? 0, spec.drComptes ?? 0, op.op === 'condition' ? op.value : undefined, stacks(hero, id, catalogue)];
  };
  brancherLeCatalogue(() => quatrieme);
  try {
    expect([quatrieme, cinquieme, quatrieme].map(jouer)).toEqual([[99, -31, 0, 1, 1], [110, 0, 2, 3, 3], [99, -31, 0, 1, 1]]);
  } finally {
    brancherLeCatalogue(() => banc.getState().catalogue);
  }
});

it.each(['4e', '5e'] as const)('au cœur %s, le `si` de Maladresse d’une Activité de voyage joue sur un double raté, son `sinon` sur tout autre échec, et son op lit le DR du jet (LDB 12 l.127 ; CRB 024 l.43-46)', (coeur) => {
  const source = { book: 'livre-de-base', page: 149 };
  const [rate, maladroit] = ['rate', 'maladroit'].map((nom) => idDeFixtureSousCatalogue('etat', `${nom}-du-guet`, undefined, catalogueDeTest({})));
  const catalogue = catalogueDeTest({
    coeur, 'reglesOptionnelles.json': REGLES_DES_FLUX,
    'etats.json': [rate, maladroit].map((id) => ({ id, type: 'etats', label: id, marqueCouleur: '#779966', source })),
  });
  const parDR = (id: typeof rate) => [{ op: 'condition' as const, id: { id }, value: 0, valueParDR: { every: 1, amount: 1, enCasDEchec: true as const } }];
  const activite: ActivityDef = {
    id: 'guet-maladroit', type: 'activities', label: 'Guet maladroit', icon: 'navigation/activite', contexts: ['voyage'], source,
    resolution: resolution({ characteristic: 'initiative', difficulty: 'intermediaire' }, [], [si({ kind: 'maladresse' }, parDR(maladroit), parDR(rate))]),
  };
  const jouer = (roll: number) => {
    const banc = ouvrirLeBanc({ catalogue });
    const hero = combattantDeTest({ camp: 'groupe', characteristics: { initiative: 40 } });
    appliquerIssueActivite(banc.getState, banc.setState, hero, activite, travelActivitySpec(hero, activite, {}, catalogue)!, { roll, target: 40, ...issue(-3, false) });
    return [stacks(hero, rate, catalogue), stacks(hero, maladroit, catalogue)];
  };
  expect([jouer(66), jouer(67)]).toEqual([[0, 3], [3, 0]]);
});
