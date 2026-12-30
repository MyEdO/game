/**
 * La fiche de l'hôte texte (`rendreLaFiche`) dit les Caractéristiques et le Mouvement joués, l'apport des Talents compris.
 * LDB 10 l.36 ; MyEdO/game#1701
 */
import { expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../../src/data/catalogueAvec.testkit';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { rendreLaFiche } from './vue';

const talent = (id: string, passive: object[]) => ({ id, type: 'talents', label: id, source: sourceDuCoeur('4e'), max: 1, test: null, passive });
const cat = catalogueAvec({ 'talents.json': [talent('vif-de-test', [{ op: 'charMod', characteristic: 'initiative', mod: 5 }]), talent('pied-de-test', [{ op: 'moveMod', mod: 1 }])] as never });

it('compte les Talents du porteur au profil et au Mouvement', () => {
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ battle: null, party: [combattantDeTest({ id: 'h1', camp: 'groupe', movement: 4, characteristics: { initiative: 25 }, talents: ['vif-de-test', 'pied-de-test'].map((talentId) => ({ talentId, times: 1 })) })] });
  const fiche = rendreLaFiche(banc.getState(), 'h1')!.join(' ');
  expect(fiche).toContain('initiative 30');
  expect(fiche).toContain('Mvt 5');
});
