import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { acquerirTalent, interditALEspece, talentMaxById, type PorteurDeTalents } from './acquisitionTalents';
import { profilDeTest } from './combattantDeTest.testkit';

describe('acquisition de Talent sous le catalogue passé', () => {
  it('borne les acquisitions au Bonus de Force, augmenté par le passif du Talent de test', () => {
    const limite = 'talent-plafonne-du-livre-de-test';
    const renfort = 'talent-de-force-du-livre-de-test';
    const source = { book: 'livre-de-base', page: 1 } as const;
    const cat = catalogueDeTest({
      'talents.json': [
        { id: limite, type: 'talents', label: 'Talent plafonné', source, max: { bonusOf: 'force' }, test: null },
        {
          id: renfort, type: 'talents', label: 'Renfort', source, max: 1, test: null,
          passive: [{ op: 'charMod', characteristic: 'force', mod: 1 }],
        },
      ],
    });
    const porteur: PorteurDeTalents = { characteristics: profilDeTest({ force: 19 }), talents: [{ talentId: renfort, times: 1 }] };

    expect(talentMaxById(porteur, limite, undefined, cat)).toBe(2);
    expect(acquerirTalent(porteur, { id: limite }, cat)).toBe(true);
    expect(acquerirTalent(porteur, { id: limite }, cat)).toBe(true);
    expect(acquerirTalent(porteur, { id: limite }, cat)).toBe(false);
    expect(porteur.talents).toContainEqual({ talentId: limite, times: 2 });
  });
});

it.each([
  ['psychometrie', 'humains-reiklander', 'nains'],
  ['forgeage-de-runes', 'nains', 'humains-reiklander'],
])('%s s’ouvre à %s, jamais à %s (VDM 03 l.611 ; DPG 21 l.19)', (id, ouverte, fermee) => {
  expect([ouverte, fermee].map((species) => interditALEspece({ species }, 'skill', { id }))).toEqual([false, true]);
});
