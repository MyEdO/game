/** AA 41 l.5 ; AA 45 l.43-45 ; CRB 038 l.96-98 ; CRB 116 l.7 ; #6164 */
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { t } from '../i18n';
import { codexLookupById } from '../noyau/index';
import { ouvrirLeBanc, partieDuBanc } from '../noyau/banc.testkit';
import { elementsDesZones } from './ecran.testkit';
import type { Entite } from './elements';
import { jouerUnReglage, zonesDesReglages } from './reglages';
import { reglesDuStockage } from './reglesMaison';
import { stockageEnMemoire } from '../lib/stockage.testkit';

const BLESSURES = 'combat-aa-blessures';
const DECES = 'combat-mort-subite-deces';
const MORT = 'combat-mort-subite';
const reglesDuTemoin: typeof REGLES_DES_FLUX = REGLES_DES_FLUX.map((r) => {
  if (r.id === BLESSURES) return { ...r, variants: [{
    when: { coeur: '5e' }, label: 'Blessures du témoin', citation: 'Référence des blessures', hint: 'Choix du livre',
    libelles: { ldb: 'Cœur du témoin', aa: 'Supplément du témoin' },
  }] };
  if (r.id === MORT) return { ...r, citation: 'Référence 4e', hint: 'Aide 4e', variants: [
    { when: { coeur: '5e', blessures: 'coeur' }, citation: 'Référence 5e', hint: 'Aide 5e' },
    { when: { coeur: '5e', blessures: 'aa' }, citation: 'Référence du supplément', hint: 'Aide du supplément' },
  ] };
  return r;
});
const avecOption = { 'reglesOptionnelles.json': reglesDuTemoin };
const complet = { ...AUX_ARMES_DE_TEST, ...avecOption };

function reglages(catalogue: Catalogue) {
  const partie = partieDuBanc(ouvrirLeBanc({ catalogue }));
  const lire = (id: string) => elementsDesZones(zonesDesReglages(null, null, partie.etat()))
    .find((e): e is Entite => e.type === 'entite' && e.elements.some((c) => c.id === `regle/${id}`));
  const jouer = (type: string, ...args: unknown[]) => {
    jouerUnReglage(null, null, { type, args }, partie);
    return partie.etat().catalogue.composition.regles;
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
      { id: 'ref', texte: 'Référence du supplément' }, { id: 'aide', texte: 'Aide du supplément' }, { id: `regle/${MORT}` },
    ]);
  });
});

it('au cœur 5e, le choix enregistré ldb désigne le CRB et le décès est réglable', () => {
  const { lire, jouer } = reglages(composer(complet, { coeur: '5e', regles: { [BLESSURES]: 'ldb' } }));
  expect(lire(BLESSURES)).toMatchObject({
    nom: 'Blessures du témoin',
    elements: expect.arrayContaining([
      expect.objectContaining({ id: 'ref', texte: 'Référence des blessures' }),
      expect.objectContaining({ id: 'aide', texte: 'Choix du livre' }),
      expect.objectContaining({ id: `regle/${BLESSURES}`, valeurs: expect.arrayContaining([
        expect.objectContaining({ libelle: 'Cœur du témoin', presse: true, jeu: { type: 'regle', args: [BLESSURES, 'ldb'] } }),
      ]) }),
    ]),
  });
  expect(lire(MORT)?.elements).toMatchObject([
    { id: 'ref', texte: 'Référence 5e' }, { id: 'aide', texte: 'Aide 5e' }, { id: `regle/${MORT}` },
  ]);
  expect(lire(DECES)).toBeDefined();
  expect(jouer('regle', DECES, true)).toEqual({ [BLESSURES]: 'ldb', [DECES]: true });
  jouer('regle', BLESSURES, 'aa');
  expect(lire(DECES)).toBeUndefined();
  expect(jouer('retablir', BLESSURES)).toEqual({ [DECES]: true });
  expect(lire(DECES)).toMatchObject({ ton: 'alerte' });
});

it.each([
  { coeur: '4e', choix: 'ldb', livre: complet, texte: '4e' },
  { coeur: '4e', choix: 'aa', livre: complet, texte: '4e' },
  { coeur: '5e', choix: 'ldb', livre: complet, texte: '5e' },
  { coeur: '5e', choix: 'aa', livre: complet, texte: 'du supplément' },
  { coeur: '5e', choix: 'aa', livre: avecOption, texte: '5e' },
] as const)('le Codex et les réglages citent la même variante ($coeur, $choix, $texte)', ({ coeur, choix, livre, texte }) => {
  const cat = composer(livre, { coeur, regles: { [BLESSURES]: choix } });
  const fiche = codexLookupById('reglesOptionnelles', MORT, bibliothequeDe(cat), cat);
  expect(fiche?.meta).toContainEqual(expect.objectContaining({ value: `Référence ${texte}` }));
  expect(fiche?.desc).toBe(`Aide ${texte}`);
  expect(reglages(cat).lire(MORT)?.elements).toMatchObject([
    { id: 'ref', texte: `Référence ${texte}` }, { id: 'aide', texte: fiche?.desc }, { id: `regle/${MORT}` },
  ]);
});

it('sans partie, les réglages d’un jeu au cœur 4e acceptent Aux Armes', () => {
  const s = stockageEnMemoire(), jeu = { id: 'essai', composition: { regles: {} } };
  const zones = zonesDesReglages(s, jeu, null);
  const ids = elementsDesZones(zones).map((e) => e.id);
  expect(ids).toContain(`regle/${BLESSURES}`);
  expect(ids).not.toContain(`regle/${DECES}`);
  jouerUnReglage(s, jeu, { type: 'regle', args: [BLESSURES, 'aa'] }, null);
  expect(reglesDuStockage(s, jeu)).toEqual({ [BLESSURES]: 'aa' });
});

it('un combat en cours ferme les règles maison et en dit la raison en avis ; hors combat, aucun avis', () => {
  const etat = partieDuBanc(ouvrirLeBanc()).etat();
  const avis = (battle: unknown) => zonesDesReglages(null, null, { ...etat, battle } as typeof etat)['reglages.avis'].map((l) => [l.id, l.texte]);
  expect(avis(null)).toEqual([]);
  expect(avis({})).toEqual([['verrou', expect.stringContaining('Un combat est en cours')]]);
});
