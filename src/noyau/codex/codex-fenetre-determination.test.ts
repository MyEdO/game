import { describe, it, expect } from 'vitest';
import { humanizeOp } from './humanize';
import { humanizeResolveWindow } from './mots/portees';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

const REGLE = 'maladie-conscience-determination-minutes';
const SOURCE = { book: 'livre-de-la-fenetre', page: 1 };
const CAT = catalogueDeTest({
  'etats.json': [
    { id: 'sonne', type: 'etats', label: 'Sonné', source: SOURCE, marqueCouleur: '#335577' },
    { id: 'extenue', type: 'etats', label: 'Exténué', source: SOURCE, marqueCouleur: '#773355' },
  ],
  'reglesOptionnelles.json': [{
    id: REGLE, type: 'reglesOptionnelles', label: 'Durée de la fenêtre de test', citation: 'LDB 20 l.164',
    source: SOURCE, group: 'Test', kind: 'param', default: 5, min: 1, max: 60,
  }],
  regles: { [REGLE]: 8 },
});

describe('humanizeResolveWindow — une phrase joueur par forme', () => {
  it('`none` (LDB 20 l.182) : la Détermination ne lève rien tant que la cause dure', () => {
    expect(humanizeResolveWindow('none', CAT)).toBe('la Détermination ne le lève pas tant que sa cause dure');
  });

  it('Rounds : un Round se dit « jusqu’à la fin du Round », N se chiffre', () => {
    expect(humanizeResolveWindow({ echelle: 'rounds', left: 1 }, CAT)).toBe('la Détermination le suspend jusqu’à la fin du Round');
    expect(humanizeResolveWindow({ echelle: 'rounds', left: 3 }, CAT)).toContain('3 Rounds');
  });

  it('horloge à `{rule}` : les MINUTES effectives, la règle NOMMÉE (jamais « la règle X minute(s) »)', () => {
    const dit = humanizeResolveWindow({ echelle: 'clock', minutes: { rule: REGLE } }, CAT)!;
    expect(dit).toContain('8 minutes');
    expect(dit).toContain('règle « Durée de la fenêtre de test »');
    expect(dit, 'un id brut a fui à l’écran').not.toContain(REGLE);
  });

  it('aucune fenêtre authorée : rien à dire (la phrase ne se charge pas du défaut)', () => {
    expect(humanizeResolveWindow(undefined, CAT)).toBeUndefined();
    expect(humanizeOp({ op: 'condition', id: { id: 'sonne' } }, CAT), 'le défaut pollue toutes les chips d’État').toBe("gagne l'État *Sonné*");
  });
});

describe('humanizeOp — la chip d’État PORTE sa fenêtre', () => {
  it('la phrase de l’op enchaîne l’État puis ce que la Détermination y fait', () => {
    const dit = humanizeOp({ op: 'condition', id: { id: 'extenue' }, resolveWindow: 'none' }, CAT);
    expect(dit).toContain("gagne l'État *Exténué*");
    expect(dit).toContain('la Détermination ne le lève pas tant que sa cause dure');
  });
});
