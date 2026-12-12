/** AA 06 l.556 ; AA 07 l.65-67 ; CRB 038 l.96-98 ; CRB 116 l.7 ; #6164 */
import { describe, expect, it } from 'vitest';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { t } from '../i18n';
import { ouvrirLeBanc, partieDuBanc } from '../noyau/banc.testkit';
import { elementsDesZones } from './ecran.testkit';
import type { Entite } from './elements';
import { jouerUnReglage, zonesDesReglages } from './reglages';

const BLESSURES = 'combat-aa-blessures';
const DECES = 'combat-mort-subite-deces';
const MORT = 'combat-mort-subite';
const avecOption = { 'reglesOptionnelles.json': REGLES_DES_FLUX };
const complet = { ...AUX_ARMES_DE_TEST, ...avecOption };

function reglages(catalogue: Catalogue) {
  const partie = partieDuBanc(ouvrirLeBanc({ catalogue }));
  let regles: Catalogue['composition']['regles'] = {};
  const lire = (id: string) => elementsDesZones(zonesDesReglages(null, regles, partie.etat()))
    .find((e): e is Entite => e.type === 'entite' && e.elements.some((c) => c.id === `regle/${id}`));
  const jouer = (type: string, ...args: unknown[]) => {
    regles = jouerUnReglage(null, regles, { type, args }, partie).regles;
    return regles;
  };
  return { lire, jouer };
}

describe.each(['4e', '5e'] as const)('les réglages de Blessures au cœur %s', (coeur) => {
  it.each([avecOption, AUX_ARMES_DE_TEST])('un choix antérieur sans le livre ou sans son option ne donne accès à aucun geste Aux Armes (%#)', (livre) => {
    const { lire, jouer } = reglages(composer(livre, { coeur, regles: { [BLESSURES]: 'aa' } }));
    expect(lire(BLESSURES)).toBeUndefined();
    expect(() => jouer('regle', BLESSURES, 'aa')).toThrow(t('houseRules.refus.sansAuxArmes'));
    expect(() => jouer('retablir', BLESSURES)).toThrow(t('houseRules.refus.sansAuxArmes'));
    expect(!!lire(DECES)).toBe(coeur === '5e');
  });

  it('un choix Aux Armes explicite laisse régler les Blessures et exclut le choix du décès du CRB', () => {
    const { lire, jouer } = reglages(composer(complet, { coeur, regles: { [BLESSURES]: 'aa' } }));
    expect(lire(BLESSURES)).toBeDefined();
    expect(lire(DECES)).toBeUndefined();
    const refus = coeur === '5e' ? t('houseRules.refus.sansBlessuresCrb') : t('houseRules.refus.horsCoeur', { id: DECES, coeur });
    expect(() => jouer('regle', DECES, true)).toThrow(refus);
    expect(() => jouer('retablir', DECES)).toThrow(refus);
    if (coeur === '5e') expect(lire(MORT)?.elements).toMatchObject([
      { id: 'ref', texte: 'AA 07 l.65-67' }, { id: 'aide', texte: t('ecran.reglages.mortSubite.aa') }, { id: `regle/${MORT}` },
    ]);
  });
});

it('au cœur 5e, le choix enregistré ldb désigne le CRB et le décès est réglable', () => {
  const { lire, jouer } = reglages(composer(complet, { coeur: '5e', regles: { [BLESSURES]: 'ldb' } }));
  expect(lire(BLESSURES)).toMatchObject({
    nom: t('ecran.reglages.blessures5e'),
    elements: expect.arrayContaining([
      expect.objectContaining({ id: 'ref', texte: 'CRB 038 / AA 06 l.556 / AA 07' }),
      expect.objectContaining({ id: 'aide', texte: t('ecran.reglages.blessures5e.aide') }),
      expect.objectContaining({ id: `regle/${BLESSURES}`, valeurs: expect.arrayContaining([
        expect.objectContaining({ libelle: t('ecran.reglages.blessures5e.crb'), presse: true, jeu: { type: 'regle', args: [BLESSURES, 'ldb'] } }),
      ]) }),
    ]),
  });
  expect(lire(MORT)?.elements).toMatchObject([
    { id: 'ref', texte: 'CRB 038 l.96-98' }, { id: 'aide', texte: t('ecran.reglages.mortSubite.crb') }, { id: `regle/${MORT}` },
  ]);
  expect(lire(DECES)).toBeDefined();
  expect(jouer('regle', DECES, true)).toEqual({ [DECES]: true });
  jouer('regle', BLESSURES, 'aa');
  expect(lire(DECES)).toBeUndefined();
  expect(jouer('retablir', BLESSURES)).toEqual({ [DECES]: true });
  expect(lire(DECES)).toMatchObject({ ton: 'alerte' });
});

it('sans partie, le réglage de l’hôte accepte Aux Armes et conserve le cœur 4e', () => {
  const zones = zonesDesReglages(null, {}, null);
  const ids = elementsDesZones(zones).map((e) => e.id);
  expect(ids).toContain(`regle/${BLESSURES}`);
  expect(ids).not.toContain(`regle/${DECES}`);
  expect(jouerUnReglage(null, {}, { type: 'regle', args: [BLESSURES, 'aa'] }, null).regles).toEqual({ [BLESSURES]: 'aa' });
});
