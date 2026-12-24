/** CRB 038 l.260+272+280 ; CRB 021 l.25 ; CRB 036 l.170 ; #6164 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { penaliteDeMainSecondaire } from '../engine/combat';
import type { Trauma } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { entrainementDeLaMain } from './depenseDePx';
import { nomDe } from '../engine/nom';
import { buildAdvancementView } from './monde/advancement';
import { simulerAchatsDeProgression, type GesteDAchatDeProgression } from './partyFlow';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { TAILLES_DU_BANC } from '../engine/tailles.testkit';

const source = { book: 'livre-de-base', page: 1 };
const ambidextre = 'habile-des-deux-mains-de-test';
function catalogue(coeur: '4e' | '5e', aa = false) {
  const livre = {
    'sizes.json': TAILLES_DU_BANC,
    'reglesOptionnelles.json': [
      ...REGLES_DES_FLUX,
      { type: 'reglesOptionnelles', id: 'progression-mentor', label: 'Mentor', ref: 'LDB 07 l.89', group: 'Progression', kind: 'flag', default: false },
      { type: 'reglesOptionnelles', id: 'progression-saut-de-niveau', label: 'Saut de niveau', ref: 'LDB 07 l.140', group: 'Progression', kind: 'flag', default: false },
    ],
    'regles.json': [{
      id: 'main-secondaire', type: 'regles', label: 'Malus de test', desc: '', source,
      rangees: ['main-secondaire', 'parade-main-secondaire'].map((id) => ({
        id, label: id, famille: 'circonstance' as const, ...(coeur === '4e' ? { valeur: -20 } : { dr: -2 }),
      })),
    }],
    'talents.json': [{
      id: ambidextre, type: 'talents', label: 'Talent de test', max: 1, test: null, source,
      combat: { offHandPenalty: { perLevel: 0, zeroAt: 1 } },
    }],
  } satisfies LivreDeTest;
  return composer(aa ? { ...livre, ...AUX_ARMES_DE_TEST } : livre, {
    coeur, regles: aa ? { 'combat-aa-blessures': 'aa' } : {},
  });
}

const perte: Trauma = { uid: 'p', label: 'Perte', location: 'brasD', crb: true, atteinte: 'main', partieDuBras: 'main' };
const heros = (trauma: Trauma = perte, xp = 300) => combattantDeTest({ id: 'h', kind: 'heros', traumas: [trauma], xp });
const geste: GesteDAchatDeProgression = { verbe: 'entrainerLaMainSecondaire', args: ['h'] };
const cat = catalogue('5e');

describe('Rééducation après perte de la main principale', () => {
  it('simule puis joue deux achats de 100 PX, conserve le rang en sauvegarde et laisse le tir intact', () => {
    const h = heros();
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], battle: null } });
    const porteur = () => banc.getState().party[0]!;
    const acheter = () => banc.getState().entrainerLaMainSecondaire('h');
    const offre = () => buildAdvancementView(banc.getState(), porteur()).mainSecondaire;
    expect(offre()).toEqual({ geste, cout: 100, rang: 1, refus: null });
    const simulation = simulerAchatsDeProgression(banc.getState(), h, [geste, geste, geste]);
    expect(simulation.couts).toEqual([100, 100]);
    expect(simulation.refus).toBeTruthy();
    expect(porteur().xp).toBe(300);
    expect(penaliteDeMainSecondaire(porteur(), cat)).toMatchObject({ dr: -2 });
    acheter();
    expect(porteur().xp).toBe(200);
    const json = exporterLaSauvegarde(snapshotSave(banc.getState(), '2512-01-01'));
    const lue = lireSave(json, null, cat);
    if (typeof lue === 'string') throw new Error(lue);
    banc.setState(chargerLaSave(lue, cat).etat);
    expect(penaliteDeMainSecondaire(porteur(), cat)).toMatchObject({ dr: -1 });
    expect(penaliteDeMainSecondaire(porteur(), cat, 'parade')).toMatchObject({ dr: -1 });
    acheter();
    acheter();
    expect(porteur().xp).toBe(100);
    expect(offre()).toBeNull();
    expect(porteur().traumas).toEqual(simulation.heros.traumas);
    expect(penaliteDeMainSecondaire(porteur(), cat)).toBeNull();
    expect(penaliteDeMainSecondaire(porteur(), cat, 'parade')).toBeNull();
    expect(penaliteDeMainSecondaire(porteur(), cat, 'distance')).toMatchObject({ dr: -2 });
  });

  it('admet la perte du bras, refuse les PX insuffisants et le rachat devenu inutile', () => {
    const h = heros({ ...perte, partieDuBras: 'bras' }, 99);
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], battle: null } });
    expect(entrainementDeLaMain(h, cat)?.refus).toEqual({ motif: 'pxInsuffisantsDuHeros', qui: nomDe(h), cout: 100 });
    banc.getState().entrainerLaMainSecondaire('h');
    expect(banc.getState().party[0]?.xp).toBe(99);
    expect(banc.getState().refus?.raison, 'le geste dit le refus de l’offre').toEqual({ motif: 'pxInsuffisantsDuHeros', qui: nomDe(h), cout: 100 });
    expect(entrainementDeLaMain({ ...h, xp: 100 }, cat)?.refus).toBeNull();
    expect(entrainementDeLaMain({ ...h, xp: 100, talents: [{ talentId: ambidextre, times: 1 }] }, cat)).toBeNull();
  });

  it('exclut la main secondaire et la seule incapacité fonctionnelle', () => {
    expect(entrainementDeLaMain(heros({ ...perte, location: 'brasG' }), cat)).toBeNull();
    const doigts: Trauma = { uid: 'd', label: 'Doigts', crb: true, location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }] };
    expect(entrainementDeLaMain(heros(doigts), cat)).toBeNull();
  });

  it.each([['4e', false], ['4e', true], ['5e', true]] as const)('ne propose ni ne compte le rachat en %s avec AA=%s', (coeur, aa) => {
    const autre = catalogue(coeur, aa);
    const h = heros({ ...perte, reeducationMainSecondaire: 1 });
    expect(entrainementDeLaMain(h, autre)).toBeNull();
    expect(penaliteDeMainSecondaire(h, autre)).toMatchObject(coeur === '4e' ? { value: -20 } : { dr: -2 });
  });
});
