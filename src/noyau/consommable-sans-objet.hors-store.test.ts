/**
 * UN CONSOMMABLE SANS OBJET N'EST PAS PERDU, sans store (#3059 S5) : boire un produit dont l'effet réussi
 * n'aurait rien à changer au buveur (Potion de vitalité sans Exténué, Gesundheit sans la maladie qu'il soigne)
 * est refusé, ET le dit, avant toute consommation ; avec son objet, le produit se boit. La raison est celle du
 * prédicat unique `opSansObjet`, que l'application des ops tait ; un produit dont la condition, jugée sur le buveur,
 * ne pose rien est refusé sans effet. Le verdict est celui que rend le geste `utiliser` de `gestesDeLObjet`.
 * LDB 16, LDB 72 l.20, LDB 72 l.24, MSRC 04 l.184-186
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { addCondition } from '../engine/conditions';
import { itemFromTrappingById } from '../engine/items';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import { gestesDeLObjet } from './gestesDeLObjet';
import { bonusDe } from '../engine/characteristics';
import { texteDe } from '../engine/journal.testkit';

/** Un banc dont le Vétéran porte le produit `trappingId` (uid `produit`), sa fiche ajustée par `fiche`. */
function avecLeProduit(trappingId: string, fiche: (h: Combatant) => void = () => {}): { banc: Banc } {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Vétéran', seed: 1601 });
  h.items = [...(h.items ?? []), { ...itemFromTrappingById(trappingId, idsDeTest)!, uid: 'produit' }];
  fiche(h);
  return { banc: ouvrirLeBanc({ graine: 7, etat: { party: [h] } }) };
}

const produit = (banc: Banc) => banc.getState().party[0].items?.find((i) => i.uid === 'produit');

/** Joue `geste` : les lignes qu'il ajoute au journal. */
function journalDe(banc: Banc, geste: () => void): string[] {
  const avant = banc.getState().journal.length;
  geste();
  return banc.getState().journal.slice(avant).map((e) => texteDe(e));
}

describe('Consommable — refusé sans objet, avant de le boire', () => {
  it('Potion de vitalité sans Exténué : refusée et dite, l’objet est gardé', () => {
    const { banc } = avecLeProduit('potion-de-vitalite');
    expect(journalDe(banc, () => banc.actions.utiliserLObjet('produit')))
      .toEqual(['Vétéran n’a aucun pion Exténué qui puisse être retiré. Potion de vitalité ne lui apporterait rien : l’objet est gardé.']);
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('Potion de vitalité, Exténué : bue, l’État part', () => {
    const { banc } = avecLeProduit('potion-de-vitalite', (h) => addCondition(h, 'extenue', 2));
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommée').toBeUndefined();
    expect(banc.getState().party[0].conditions.some((c) => c.id === 'extenue')).toBe(false);
  });

  it('Gesundheit sans Blessure purulente : refusé et dit avant le Test au boire, l’objet est gardé', () => {
    const { banc } = avecLeProduit('gesundheit');
    expect(journalDe(banc, () => banc.actions.utiliserLObjet('produit')))
      .toEqual(['Vétéran : aucune maladie active à soulager (ciblée). Gesundheit ne lui apporterait rien : l’objet est gardé.']);
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('Gesundheit, Blessure purulente : bu même si son effet dépend du DR du Test à venir', () => {
    const { banc } = avecLeProduit('gesundheit', (h) => {
      h.diseases = [{ id: 'blessure-purulente', symptoms: [], phase: 'active', minutesLeft: 5 * MINUTES_PER_DAY, durationMinutes: 10 * MINUTES_PER_DAY }];
    });
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommé').toBeUndefined();
  });

  it('Potion de guérison, indemne : refusée et dite, comme le geste de la fiche la ferme', () => {
    const { banc } = avecLeProduit('potion-de-guerison');
    const refus = 'Vétéran n’a aucune Blessure à regagner ni aucune Aide Médicale à recevoir. Potion de guérison ne lui apporterait rien : l’objet est gardé.';
    expect(gestesDeLObjet(banc.getState(), banc.getState().party[0].id, 'produit')?.utiliser?.refus).toBe(refus);
    expect(journalDe(banc, () => banc.actions.utiliserLObjet('produit'))).toEqual([refus]);
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('Potion de guérison à 0 Blessure : sa condition ne pose rien, refusée sans effet', () => {
    const { banc } = avecLeProduit('potion-de-guerison', (h) => { h.wounds = { ...h.wounds, current: 0 }; });
    expect(journalDe(banc, () => banc.actions.utiliserLObjet('produit')))
      .toEqual(['Potion de guérison n’aurait aucun effet sur Vétéran : l’objet est gardé.']);
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('Potion de guérison, blessé : bue, le Bonus d’Endurance revient', () => {
    let max = 0;
    const { banc } = avecLeProduit('potion-de-guerison', (h) => {
      max = h.wounds.max;
      h.wounds = { ...h.wounds, current: max - bonusDe(h, 'endurance') - 1 };
    });
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommée').toBeUndefined();
    expect(banc.getState().party[0].wounds.current).toBe(max - 1);
  });

  it('Cataplasme de guérison sans Blessure Critique de la rencontre : refusé et dit', () => {
    const { banc } = avecLeProduit('cataplasme-de-guerison');
    expect(journalDe(banc, () => banc.actions.utiliserLObjet('produit')))
      .toEqual(['Vétéran n’a aucune Blessure critique de la rencontre à panser. Cataplasme de guérison ne lui apporterait rien : l’objet est gardé.']);
  });

  it('Cataplasme de guérison sur une Blessure Critique de la rencontre : appliqué, la plaie est pansée', () => {
    const { banc } = avecLeProduit('cataplasme-de-guerison', (h) => { h.tookCriticalThisFight = true; });
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommé').toBeUndefined();
    expect(banc.getState().party[0].woundDressed).toBe(true);
  });
});
