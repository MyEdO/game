/** AA 41 l.5 ; CRB 116 l.7 ; #6164 */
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
const LIBELLES = { ldb: 'Cœur du témoin', aa: 'Supplément du témoin' };
const reglesDuTemoin: typeof REGLES_DES_FLUX = REGLES_DES_FLUX.map((r) => (r.id !== BLESSURES ? r : { ...r, citation: 'Référence 4e', hint: 'Aide 4e', variants: [
  { when: { coeur: '5e', blessures: 'coeur' }, label: 'Blessures du témoin', citation: 'Référence 5e', hint: 'Aide 5e', libelles: LIBELLES },
  { when: { coeur: '5e', blessures: 'aa' }, label: 'Blessures du témoin', citation: 'Référence du supplément', hint: 'Aide du supplément', libelles: LIBELLES },
] }));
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
  });
});

it('au cœur 5e, le choix enregistré ldb désigne le CRB', () => {
  const { lire, jouer } = reglages(composer(complet, { coeur: '5e', regles: { [BLESSURES]: 'ldb' } }));
  expect(lire(BLESSURES)).toMatchObject({
    nom: 'Blessures du témoin',
    elements: expect.arrayContaining([
      expect.objectContaining({ id: 'ref', texte: 'Référence 5e' }),
      expect.objectContaining({ id: 'aide', texte: 'Aide 5e' }),
      expect.objectContaining({ id: `regle/${BLESSURES}`, valeurs: expect.arrayContaining([
        expect.objectContaining({ libelle: 'Cœur du témoin', presse: true, jeu: { type: 'regle', args: [BLESSURES, 'ldb'] } }),
      ]) }),
    ]),
  });
  jouer('regle', BLESSURES, 'aa');
  expect(lire(BLESSURES)).toMatchObject({ ton: 'alerte' });
  expect(jouer('retablir', BLESSURES)).toEqual({});
});

it.each([
  { coeur: '4e', choix: 'ldb', texte: '4e' },
  { coeur: '4e', choix: 'aa', texte: '4e' },
  { coeur: '5e', choix: 'ldb', texte: '5e' },
  { coeur: '5e', choix: 'aa', texte: 'du supplément' },
] as const)('le Codex et les réglages citent la même variante ($coeur, $choix, $texte)', ({ coeur, choix, texte }) => {
  const cat = composer(complet, { coeur, regles: { [BLESSURES]: choix } });
  const fiche = codexLookupById('reglesOptionnelles', BLESSURES, bibliothequeDe(cat), cat);
  expect(fiche?.meta).toContainEqual(expect.objectContaining({ value: `Référence ${texte}` }));
  expect(fiche?.desc).toBe(`Aide ${texte}`);
  expect(reglages(cat).lire(BLESSURES)?.elements.slice(0, 3)).toMatchObject([
    { id: 'ref', texte: `Référence ${texte}` }, { id: 'aide', texte: fiche?.desc }, { id: `regle/${BLESSURES}` },
  ]);
});

it('sans le livre Aux Armes, le Codex cite la variante du cœur, quel que soit le choix enregistré', () => {
  const cat = composer(avecOption, { coeur: '5e', regles: { [BLESSURES]: 'aa' } });
  expect(codexLookupById('reglesOptionnelles', BLESSURES, bibliothequeDe(cat), cat)?.desc).toBe('Aide 5e');
});

it('sans partie, les réglages d’un jeu au cœur 4e acceptent Aux Armes', () => {
  const s = stockageEnMemoire(), jeu = { id: 'essai', composition: { regles: {} } };
  const zones = zonesDesReglages(s, jeu, null);
  const ids = elementsDesZones(zones).map((e) => e.id);
  expect(ids).toContain(`regle/${BLESSURES}`);
  jouerUnReglage(s, jeu, { type: 'regle', args: [BLESSURES, 'aa'] }, null);
  expect(reglesDuStockage(s, jeu)).toEqual({ [BLESSURES]: 'aa' });
});

it('un combat en cours ferme les règles maison et en dit la raison en avis ; hors combat, aucun avis', () => {
  const etat = partieDuBanc(ouvrirLeBanc()).etat();
  const avis = (battle: unknown) => zonesDesReglages(null, null, { ...etat, battle } as typeof etat)['reglages.avis'].map((l) => [l.id, l.texte]);
  expect(avis(null)).toEqual([]);
  expect(avis({})).toEqual([['verrou', expect.stringContaining('Un combat est en cours')]]);
});
