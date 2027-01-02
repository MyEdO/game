/** #7465, #7492 — un Domaine sans Vent à lui se focalise par *Dhar*, et en court le contrecoup. LDB 50 l.21, l.43, l.81 ;
 *  EDOC 098 l.9, EDOC 100 l.3-7 */
import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { contrecoupsDuSort } from './canauxDeMagie';
import { coutDuPasDeSurincantation, lignesDuTestDeMagie } from './testDeMagie';
import { focusSkillFor } from './magic';
import type { Combatant } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';

const cat = catalogueDuProcessus();
const avec = (spec: string, talents: Combatant['talents'] = []) =>
  combattantDeTest({ skills: [{ id: 'focalisation', spec, characteristic: 'force-mentale', advances: 10 }], talents });
const DOMAINES = collectionDuCatalogue('domains', cat).filter((d) => d.dark || d.composant?.prixAuNi);
const sort = (domaine: string) => collectionDuCatalogue('spells', cat).find((s) => s.famille === 'arcane' && s.domain?.id === domaine && !s.isRitual);

it.each(DOMAINES.filter((d) => sort(d.id)).map((d) => d.id))('un Sort de %s se focalise par Dhar, pas par un autre Vent', (domaine) => {
  expect(focusSkillFor(avec('dhar'), sort(domaine)!, cat)?.spec).toBe('dhar');
  expect(focusSkillFor(avec('feu'), sort(domaine)!, cat)).toBeUndefined();
});

it('un Sort du Feu ne se focalise pas par Dhar', () => {
  expect(focusSkillFor(avec('dhar'), sort('feu')!, cat)).toBeUndefined();
});

const CONTRECOUPS = (c: Combatant, s: Parameters<typeof contrecoupsDuSort>[1]) =>
  (['incantation', 'focalisation'] as const).map((test) => contrecoupsDuSort(c, s, test, cat).map((x) => x.source.id).filter((id) => id === 'dhar'));
const LANCEUR = (talents: Combatant['talents'] = []) => avec('dhar', talents);

it('tout Domaine que Dhar canalise en court le contrecoup, au lancer comme en Focalisation, et surincante à 1 DR', () => {
  const canalises = collectionDuCatalogue('domains', cat).filter((d) => d.focalisation?.includes('dhar') && sort(d.id));
  expect(canalises.map((d) => d.id)).toEqual(expect.arrayContaining(['necromancie', 'demonologie', 'ruine', 'peste', 'ruse']));
  for (const { id } of canalises) {
    expect(CONTRECOUPS(LANCEUR(), sort(id)!), id).toEqual([['dhar'], ['dhar']]);
    expect(coutDuPasDeSurincantation(LANCEUR(), sort(id)!, cat), id).toBe(1);
  }
  expect(CONTRECOUPS(LANCEUR(), sort('feu')!)).toEqual([[], []]);
});

it('un Sort du Chaos sans Domaine le court par la famille de son Talent', () => {
  const sansDomaine = collectionDuCatalogue('spells', cat).find((s) => s.famille === 'chaos' && !s.domain && !s.isRitual)!;
  expect(CONTRECOUPS(LANCEUR([{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }]), sansDomaine)).toEqual([['dhar'], ['dhar']]);
});

it('un Sort d’Arcane commun le court chez un nécromancien, pas chez un sorcier du Feu', () => {
  const commun = collectionDuCatalogue('spells', cat).find((s) => s.famille === 'arcane' && s.commun)!;
  const mage = (spec: string, canal: string) => avec(canal, [{ talentId: 'magie-des-arcanes', spec, times: 1 }]);
  expect(CONTRECOUPS(mage('necromancie', 'dhar'), commun)).toEqual([['dhar'], ['dhar']]);
  expect(CONTRECOUPS(mage('feu', 'feu'), commun)).toEqual([[], []]);
});

it('une source de Dhar aide la seule Focalisation (Dhar), du DR que la scène écrit, borné de 1 à 3 (EDOC 098 l.46)', () => {
  const dr = (test: 'incantation' | 'focalisation', canal: string, domaine: string, ecrit?: number) =>
    lignesDuTestDeMagie(avec(canal), test, 'toujours', { spell: sort(domaine)!, env: { phenomena: [{ id: 'source-de-dhar', ...(ecrit === undefined ? {} : { dr: ecrit }) }] } }, cat)
      .filter((l) => l.ref?.category === 'arcanePhenomena').map((l) => l.dr);
  expect([dr('focalisation', 'dhar', 'necromancie'), dr('focalisation', 'dhar', 'necromancie', 3), dr('focalisation', 'dhar', 'necromancie', 9)]).toEqual([[1], [3], [3]]);
  expect(dr('focalisation', 'feu', 'feu')).toEqual([]);
  expect(dr('incantation', 'dhar', 'necromancie')).toEqual([]);
});
