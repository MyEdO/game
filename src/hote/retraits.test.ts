import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import type { RetraitsDElagage } from '../noyau/index';
import { nommerLesRetraits } from './retraits';

const RIEN: RetraitsDElagage = { regles: [], etats: [], groupes: [], entrees: {}, profils: [] };

describe('nommerLesRetraits', () => {
  it('nomme chaque sorte de retrait sous son intitulé, les ids joints', () => {
    expect(nommerLesRetraits({ ...RIEN, regles: ['a', 'b'], etats: ['x'], groupes: ['g'], profils: ['pillards'] })).toBe([
      t('elagage.regles', { ids: 'a, b' }), t('elagage.etats', { ids: 'x' }), t('elagage.groupes', { ids: 'g' }), t('elagage.profils', { ids: 'pillards' }),
    ].join(' ; '));
  });

  it('nomme une entrée inconnue sous le nom français de son catalogue', () => {
    expect(nommerLesRetraits({ ...RIEN, entrees: { doctrines: ['d'], plansDeCarriere: ['p'] } })).toBe([
      t('elagage.entrees', { catalogues: 'plans de carrière', ids: 'p' }),
      t('elagage.entrees', { catalogues: 'doctrines de combat', ids: 'd' }),
    ].join(' ; '));
  });

  it('ne dit rien d’un document intact', () => expect(nommerLesRetraits(RIEN)).toBe(''));
});
