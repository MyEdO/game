/**
 * La porte du brouillon écrit (`brouillonALaForme`, #7426) : un brouillon complet y passe à l'identique, un brouillon
 * malformé rend son écart sans lever.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { especesOffertes, newDraft, withCareer, withSpecies, withVariante, type CreatorDraft } from '../noyau/creation/brouillon';
import { brouillonAuxJets } from '../noyau/creation/remplir.testkit';
import { cleDuTrait } from '../engine/statEntry';
import { brouillonALaForme } from './brouillonEcrit';
import { CARRIERE_DE_LA_RECRUE } from './catalogue.testkit';
import { catalogueAVariantes, ESPECE, ORDINAIRE } from './varianteDEspece.testkit';

const CAT = catalogueDuBanc();
const ecrit = (d: CreatorDraft): unknown => JSON.parse(JSON.stringify(d));
const complet = (espece: string, cat = CAT): CreatorDraft => brouillonAuxJets(withSpecies(newDraft(7, cat), espece), 'presentation', cat);

describe('la porte du brouillon écrit (#7426)', () => {
  it.each(especesOffertes(newDraft(7, CAT), CAT).map((e) => [e.id]))('un brouillon complet de %s, écrit puis lu, passe à l’identique', (espece) => {
    const d = complet(espece);
    expect(d.speciesId, 'témoin : l’espèce tenue').toBe(espece);
    expect(brouillonALaForme(ecrit(d), CAT)).toEqual({ brouillon: ecrit(d) });
  });

  it('une variante de son espèce passe ; d’id inconnu, un écart', () => {
    const cat = catalogueAVariantes(true);
    const d = withVariante(withCareer(withSpecies(newDraft(1, cat), ESPECE), CARRIERE_DE_LA_RECRUE), cleDuTrait({ id: ORDINAIRE })!, cat);
    expect(brouillonALaForme(ecrit(d), cat)).toEqual({ brouillon: ecrit(d) });
    expect(brouillonALaForme({ ...d, variante: { facultatif: 'inconnu' } }, cat)).toEqual({ ecart: expect.any(String) });
  });

  const [{ id: ESPECE_OFFERTE }] = especesOffertes(newDraft(7, CAT), CAT);
  const d = complet(ESPECE_OFFERTE);
  it.each<[string, unknown]>([
    ['null', null],
    ['un tableau', [d]],
    ['une clé que le brouillon ne déclare pas', { ...d, inconnue: 1 }],
    ['une Motivation qui n’est pas un texte', { ...d, motivation: 3 }],
    ['une variante d’id inconnu', { ...d, variante: { facultatif: 'inconnu' } }],
    ['un ascendant d’id inconnu', { ...d, ascendant: 'inconnu' }],
    ['une Compétence d’espèce d’id inconnu', { ...d, speciesPlus5: [{ id: 'inconnu' }, ...d.speciesPlus5.slice(1)] }],
    ['un Talent d’id inconnu', { ...d, careerTalent: { id: 'inconnu' } }],
  ])('%s : un écart, sans lever', (_, brut) => {
    expect(brouillonALaForme(brut, CAT)).toEqual({ ecart: expect.any(String) });
  });
});
