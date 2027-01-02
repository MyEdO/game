/** Port du bouclier par les gestes de la fiche. CRB 087 l.38 ; #6163 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { paDuBouclier } from '../engine/armourBypass';
import { HAST_FX, QUALITE_SANGLE_FX, SHIELD_FX } from '../engine/bouclierDuCrb.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { mainLibrePour } from '../engine/items/reception';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { runEnemyAI } from './combat/tourDeLIA';
import { ouvrirLeBanc } from './banc.testkit';
import { gesteDeLaPanoplie, gestesDeLObjet } from './gestesDeLObjet';
import { emptyScene } from './monde/sceneNeuve';

const SOURCE = { book: 'livre-de-base', page: 1 };
const objet = (id: string, profil: object) => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'melee', subType: { id: 'base' }, damage: { plusBF: true, flat: 2 },
  reach: 'Moyenne', enc: 1, qualities: [], availability: null, price: null, source: SOURCE, ...profil,
});
const ajouts = {
  'weaponGroups.json': [HAST_FX],
  'qualities.json': [QUALITE_SANGLE_FX],
  'trappings.json': [
    objet('bouclier-de-test', { shield: true, qualities: [{ id: SHIELD_FX, value: 2 }] }),
    objet('tir-de-test', { categorie: 'distance', subType: { id: 'lancer' }, hands: 2, range: { bf: 3 } }),
    objet('hast-de-test', { hands: 2, subType: { id: HAST_FX.id } }),
    objet('lame-longue-de-test', { hands: 2 }),
    objet('lame-courte-de-test', { hands: 1 }),
  ],
} as never;
const CAT_5E = catalogueAvec(ajouts, { coeur: '5e', regles: {} });
const CAT_4E = catalogueAvec(ajouts, { regles: {} });

function fiche(catalogue = CAT_5E) {
  const { getState, setState } = ouvrirLeBanc({ catalogue });
  const exemplaire = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogue)!;
  const bouclier = exemplaire('bouclier-de-test');
  const hast = exemplaire('hast-de-test');
  const longue = exemplaire('lame-longue-de-test');
  const courte = exemplaire('lame-courte-de-test');
  const h = combattantDeTest({
    camp: 'groupe', id: 'h', items: [bouclier, hast, longue, courte], activeLoadoutId: 'libre',
    loadouts: [{ id: 'libre', secondaire: bouclier.uid }, { id: 'longue', main: longue.uid }, { id: 'hast', main: hast.uid }],
  });
  recomputeLoadout(h, catalogue);
  setState({ party: [h] });
  const lu = () => getState().party[0];
  const gestes = () => gestesDeLObjet(getState(), h.id, bouclier.uid)!;
  return { getState, lu, gestes, bouclier, hast, longue, courte };
}

describe('Bouclier sanglé et panoplies (CRB 087 l.38)', () => {
  it('au 4e le bouclier tenu ne se sangle pas', () => {
    const { gestes } = fiche(CAT_4E);
    expect(gestes().porter).toBeNull();
    expect(gestes().mains?.secondaire.tenue).toBe(true);
  });

  it('sangler libère la main et interdit le passage à un set incompatible, même en supprimant le set actif', () => {
    const { getState, lu, gestes, bouclier } = fiche();
    expect(gestes().porter?.refus).toBeNull();
    getState().equiperLObjet(bouclier.uid, true);
    expect([gestes().porter?.porte, gestes().mains?.secondaire.tenue, paDuBouclier(lu(), CAT_5E)]).toEqual([true, false, 2]);
    expect(gesteDeLaPanoplie(getState(), 'h', 'longue')?.refus).toEqual({ motif: 'sangleIncompatible' });
    getState().prendreLaPanoplie('h', 'longue');
    getState().supprimerLaPanoplie('h', 'libre');
    expect(lu().activeLoadoutId).toBe('libre');
    expect(gesteDeLaPanoplie(getState(), 'h', 'hast')?.refus).toBeNull();
    getState().prendreLaPanoplie('h', 'hast');
    expect([lu().activeLoadoutId, paDuBouclier(lu(), CAT_5E)]).toEqual(['hast', 2]);
    getState().equiperLObjet(bouclier.uid, false);
    getState().prendreLaPanoplie('h', 'longue');
    expect(lu().activeLoadoutId).toBe('longue');
    expect(gestes().porter?.refus).toEqual({ motif: 'sangleIncompatible' });
    getState().equiperLObjet(bouclier.uid, true);
    expect(gestes().porter?.porte).toBe(false);
  });

  it('la saisie et la fiche jugent le même maniement, même si la lame était rangée', () => {
    const { getState, lu, bouclier, longue, hast } = fiche();
    getState().equiperLObjet(bouclier.uid, true);
    expect([mainLibrePour(lu(), longue, CAT_5E), mainLibrePour(lu(), hast, CAT_5E)]).toEqual([undefined, 'main']);
    const lame = lu().items!.find((i) => i.uid === longue.uid)!;
    lame.inside = 'sac';
    expect(gestesDeLObjet(getState(), 'h', longue.uid)?.mains?.main.refus).toEqual({ motif: 'sangleIncompatible' });
    getState().garnirLaPanoplie('h', 'libre', 'main', longue.uid);
    expect(lu().items!.find((i) => i.uid === longue.uid)?.inside).toBe('sac');
  });

  it.each([true, false])('hors contact, l’IA vérifie la compatibilité du set de tir avec le port sanglé (%s)', (porte) => {
    const banc = ouvrirLeBanc({ catalogue: CAT_5E });
    const bouclier = itemFromTrappingById('bouclier-de-test', idsDeTest, undefined, undefined, CAT_5E)!;
    const courte = itemFromTrappingById('lame-courte-de-test', idsDeTest, undefined, undefined, CAT_5E)!;
    const tir = itemFromTrappingById('tir-de-test', idsDeTest, undefined, undefined, CAT_5E)!;
    const h = combattantDeTest({ id: 'h', camp: 'groupe', pos: { x: 8, y: 8 } });
    const e = combattantDeTest({
      id: 'e', camp: 'ennemis', pos: { x: 2, y: 2 }, items: [{ ...bouclier, equipped: porte }, courte, tir],
      activeLoadoutId: 'contact', loadouts: [{ id: 'contact', main: courte.uid }, { id: 'tir', main: tir.uid }],
    });
    recomputeLoadout(e, CAT_5E);
    const order = ['e', 'h'];
    banc.setState({ mode: 'battle', party: [h], scene: emptyScene('duel'), battle: {
      combatants: [e, h], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null,
    } as never });
    runEnemyAI(banc.getState, banc.setState, e.id);
    banc.abandonner();
    expect(e.activeLoadoutId).toBe(porte ? 'contact' : 'tir');
  });

  it('l’amorce automatique ne met pas une deuxième arme dans la main de la sangle', () => {
    const { bouclier, longue, courte } = fiche();
    const h = combattantDeTest({ items: [{ ...bouclier, equipped: true }, longue, courte, { ...courte, uid: 'autre' }] });
    recomputeLoadout(h, CAT_5E);
    expect(h.weapons.map((w) => w.uid)).toEqual([courte.uid]);
    expect(paDuBouclier(h, CAT_5E)).toBe(2);
  });
});
