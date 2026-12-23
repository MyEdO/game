/**
 * La porte du brouillon écrit (`brouillonALaForme`, #7426) : un brouillon complet y passe à l'identique, un brouillon
 * malformé rend son écart sans lever.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { especesOffertes, newDraft, withCareer, withSpecies, withVariante, type CreatorDraft } from '../noyau/creation/brouillon';
import { brouillonAuxJets } from '../noyau/creation/remplir.testkit';
import { cleDuTrait } from '../engine/statEntry';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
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
    expect(brouillonALaForme({ ...d, variante: { facultatif: 'inconnu' } }, cat)).toEqual({ ecart: expect.any(String), refus: 'Tirez la mutation de votre variante.' });
  });

  const [{ id: ESPECE_OFFERTE }] = especesOffertes(newDraft(7, CAT), CAT);
  const d = complet(ESPECE_OFFERTE);
  it.each<[string, unknown, string | null]>([
    ['null', null, null],
    ['un tableau', [d], null],
    ['une clé que le brouillon ne déclare pas', { ...d, inconnue: 1 }, null],
    ['une Motivation qui n’est pas un texte', { ...d, motivation: 3 }, null],
    ['une Motivation d’id inconnu', { ...d, motivation: 'inconnu' }, null],
    ['une variante d’id inconnu', { ...d, variante: { facultatif: 'inconnu' } }, null],
    ['un ascendant d’id inconnu', { ...d, ascendant: 'inconnu' }, null],
    ['une Compétence d’espèce d’id inconnu', { ...d, speciesPlus5: [{ id: 'inconnu' }, ...d.speciesPlus5.slice(1)] }, null],
    ['un Talent d’id inconnu', { ...d, careerTalent: { id: 'inconnu' } }, '« inconnu » ne figure pas parmi les Talents de votre premier niveau de carrière : choisissez-en un autre.'],
  ])('%s : un écart et sa phrase de jeu, sans lever', (_, brut, refus) => {
    expect(brouillonALaForme(brut, CAT)).toEqual({ ecart: expect.any(String), refus });
  });

  const [signe] = collectionDuCatalogue('stars', CAT);
  const [demeure] = collectionDuCatalogue('celestialHouses', CAT);
  const astres = { star: signe.id, starRoll: signe.id, ascendant: signe.id, dwellings: [{ house: demeure.id, sign: signe.id }] };
  it.each<[string, string, Partial<CreatorDraft>]>([
    ['un signe', 'star', { star: 'inconnu' }],
    ['un signe tiré', 'starRoll', { starRoll: 'inconnu' }],
    ['un ascendant', 'ascendant', { ascendant: 'inconnu' }],
    ['une demeure', 'dwellings.0.house', { dwellings: [{ house: 'inconnu', sign: signe.id }] }],
    ['le signe d’une demeure', 'dwellings.0.sign', { dwellings: [{ house: demeure.id, sign: 'inconnu' }] }],
    ['une Compétence augmentée', `clesDesAugmentations.${Object.keys(d.skillAdvances).length}.id`, { skillAdvances: { ...d.skillAdvances, inconnu: 5 } }],
    ['une Classe ouverte', 'classeOuverte', { classeOuverte: 'inconnu' }],
    ['un jet de carrière', 'careerRolls.0.id', { careerRolls: [{ roll: 1, id: 'inconnu' }] }],
    ['un second lancer', 'careerRolls.0.second.id', { careerRolls: [{ roll: 1, id: d.careerId, second: { roll: 1, id: 'inconnu' } }] }],
  ])('%s d’id absent du catalogue : un écart à son champ ; au catalogue, admis', (_, champ, faute) => {
    const sain = { ...d, ...astres };
    expect(brouillonALaForme(ecrit(sain), CAT)).toEqual({ brouillon: ecrit(sain) });
    expect(brouillonALaForme(ecrit({ ...sain, ...faute }), CAT)).toEqual({ ecart: expect.stringContaining(`brouillon.${champ} : `), refus: null });
  });
});
