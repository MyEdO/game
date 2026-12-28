/**
 * L'offre des objets suit l'édition de la partie : un objet propre à son édition (`editionExclusive`) ne s'offre qu'à
 * elle, un objet partagé s'offre aux deux, et la variante de cœur d'un objet republie ses champs sur l'instance qui
 * naît sous ce cœur. CRB 116 l.3-35 ; #6981
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../../catalogueAvec.testkit';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import type { LivreDeTest } from './catalogueDeTest.testkit';
import type { Coeur } from '../../../engine/modeleDeProgression';
import { idsDeTest } from '../../../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../../engine/items/gabarit';
import { armesChoisissables, trappingsEnVente } from './objets';
import { collectionDuCatalogue } from './catalogue';

type Fiche = NonNullable<LivreDeTest['trappings.json']>[number];
const fiche = (id: string, coeur: Coeur, extra: Partial<Fiche> = {}): Fiche => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: 'commune',
  qualities: [], price: { gold: 1, silver: 0, brass: 0 }, source: sourceDuCoeur(coeur), ...extra,
}) as Fiche;
const arme = (id: string, coeur: Coeur, extra: Partial<Fiche> = {}): Fiche =>
  fiche(id, coeur, { categorie: 'melee', damage: { plusBF: true, flat: 3 }, reach: 'Moyenne', ...extra });

const [ARTEFACT] = collectionDuCatalogue('artefacts', catalogueDuProcessus());

const FIXTURES: Fiche[] = [
  fiche('objet-partage-du-ldb-de-fixture', '4e'),
  fiche('objet-propre-au-ldb-de-fixture', '4e', { editionExclusive: true }),
  fiche('objet-propre-au-crb-de-fixture', '5e', { editionExclusive: true }),
  arme('arme-propre-au-ldb-de-fixture', '4e', { editionExclusive: true }),
  arme('arme-propre-au-crb-de-fixture', '5e', { editionExclusive: true }),
  fiche('lunettes-de-fixture', '4e', {
    passive: [{ op: 'skillMod', skill: { id: 'perception' }, mod: 20 }],
    variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), passive: [{ op: 'skillDRBonus', skill: { id: 'perception' }, bonus: 2 }] }],
  } as Partial<Fiche>),
];
const sous = (coeur: Coeur) => catalogueAvec({ 'trappings.json': FIXTURES }, { ...catalogueDuProcessus().composition, coeur });
const enVente = (coeur: Coeur) => trappingsEnVente(sous(coeur)).map((t) => t.id).filter((id) => id.endsWith('-de-fixture'));

describe('la boutique offre les objets de l’édition de la partie', () => {
  it('sous 4e : le partagé et les propres au LDB', () => {
    expect(enVente('4e').sort()).toEqual(['arme-propre-au-ldb-de-fixture', 'lunettes-de-fixture', 'objet-partage-du-ldb-de-fixture', 'objet-propre-au-ldb-de-fixture']);
  });
  it('sous 5e : le partagé et les propres au CRB', () => {
    expect(enVente('5e').sort()).toEqual(['arme-propre-au-crb-de-fixture', 'lunettes-de-fixture', 'objet-partage-du-ldb-de-fixture', 'objet-propre-au-crb-de-fixture']);
  });
  it('les armes choisissables d’une dotation suivent la même offre', () => {
    const armes = (coeur: Coeur) => armesChoisissables(sous(coeur)).map((a) => a.id).filter((id) => id.endsWith('-de-fixture'));
    expect(armes('4e')).toEqual(['arme-propre-au-ldb-de-fixture']);
    expect(armes('5e')).toEqual(['arme-propre-au-crb-de-fixture']);
  });
});

it('une arme au choix n’est jamais un artefact, même sans qualité magique (ADE II 04 l.490)', () => {
  const cat = catalogueAvec({ 'trappings.json': [arme('arme-commune-de-fixture', '4e'), arme('artefact-de-fixture', '4e', { artefact: { id: ARTEFACT.id } })] });
  expect(armesChoisissables(cat).map((a) => a.id).filter((id) => id.endsWith('-de-fixture'))).toEqual(['arme-commune-de-fixture']);
});

it('l’objet qui naît sous 5e porte le passif de sa variante de cœur (CRB 091 l.21)', () => {
  const passif = (coeur: Coeur) => itemFromTrappingById('lunettes-de-fixture', idsDeTest, undefined, undefined, sous(coeur))?.passive;
  expect(passif('4e')).toEqual([{ op: 'skillMod', skill: { id: 'perception' }, mod: 20 }]);
  expect(passif('5e')).toEqual([{ op: 'skillDRBonus', skill: { id: 'perception' }, bonus: 2 }]);
});
