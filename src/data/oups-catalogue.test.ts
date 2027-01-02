import { describe, it, expect } from 'vitest';
import {
  incidentDeTir,
  armeAPoudre,
  desDOups,
  desDeBrisDeLame,
  type OupsResolved,
} from '../engine/oups';
import type { Combatant, Weapon } from '../engine/types';
import { armeDePosteDeTest, armeDeTest } from '../engine/objetsDeTest.testkit';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

const sword: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };

describe('incidentDeTir (LDB 14 l.19, l.34)', () => {
  it('mangonneau (À Explosion, sans poudre) : jamais d’Incident, même sur un jet pair (#4345)', () => {
    for (const jet of [100, 22, 44, 66, 88]) expect(incidentDeTir(armeDePosteDeTest('mangonneau-ade2'), jet, catalogueDuProcessus())).toBeNull();
  });
});

/** LDB 14 l.34 ; LDB 62 l.176 ; AA 78 l.17, l.21, l.29 ; ADE II 29 l.161 ; #4345 */
describe('armeAPoudre (LDB 14 l.34 ; #4345)', () => {
  it.each(['pistolet', 'arquebuse', 'arquebus-a-repetition', 'bombe'])('%s : arme à poudre', (id) => {
    expect(armeAPoudre(armeDeTest(id), catalogueDuProcessus())).toBe(true);
  });
  it.each(['canon-petit', 'canon-moyen', 'canon-grand', 'mortier', 'pierrier', 'canon-a-repetition', 'canon-a-repetition-feu-d-enfer', 'canon-ade2', 'mortier-ade2', 'batterie-tonnerre-de-feu-ade2'])('%s : engin à poudre', (id) => {
    expect(armeAPoudre(armeDePosteDeTest(id), catalogueDuProcessus())).toBe(true);
  });
  it.each(['arc-long', 'arbalete', 'fronde', 'javelot'])('%s : arme sans poudre', (id) => {
    expect(armeAPoudre(armeDeTest(id), catalogueDuProcessus())).toBe(false);
  });
  it.each(['baliste', 'mangonneau-ade2', 'onagre-ade2', 'trebuchet-ade2', 'canon-a-flammes-nain-ade2'])('%s : engin sans poudre', (id) => {
    expect(armeAPoudre(armeDePosteDeTest(id), catalogueDuProcessus())).toBe(false);
  });
});

/** LDB 60 l.30 ; LDB 62 l.260 ; AA 79 l.38 */
const bacle = (over: Partial<Weapon> = {}): Weapon =>
  ({ ...sword, qualities: [{ id: 'bacle' }], ...over }) as Weapon;
const solide = (n: number, ...autres: { id: string; value?: number }[]): Weapon =>
  ({ ...sword, qualities: [{ id: 'solide', value: n }, ...autres] }) as Weapon;
const canon = (...q: { id: string; value?: number }[]): Weapon =>
  ({ label: 'Pièce', type: 'distance', damage: { plusBF: false, flat: 12 }, qualities: q }) as Weapon;
const porteur = (over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id: 'p', label: 'p', camp: 'groupe', items: [], weapons: [], ...over });

const MISFIRE: OupsResolved = { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } };
const SONNE: OupsResolved = { id: 'vous-vous-blessez-en-attaquant-perdez-1-blessure-ignore-be-pa', roll: 33, kind: 'selfWound', label: 'Vous vous blessez' };
const cles = (d: { cle: string }[]): string[] => d.map((x) => x.cle);

describe('desDOups — la grappe d’une Maladresse, dans l’ordre', () => {
  it('Bâclé SANS Solide : aucun dé (l’arme casse, il n’y a rien à sauver)', () => {
    expect(desDOups(porteur(), bacle(), SONNE, new Map(), catalogueDuProcessus())).toEqual([]);
  });

  it('Bâclé + Solide(1) : la seule demande est `solide`, lue en SEUIL 9+ sur 1d10', () => {
    const d = desDOups(porteur(), { ...solide(1), qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }] } as Weapon, SONNE, new Map(), catalogueDuProcessus());
    expect(cles(d)).toEqual(['solide']);
    expect(d[0]).toMatchObject({ spec: { n: 1, sides: 10 } });
    expect(d[0].lecture).toEqual({ kind: 'seuil', indice: 9, source: { kind: 'qualite', id: 'solide' } });
  });

  it('Solide(3) : le seuil est amélioré de 1 par Indice — 7+ (LDB 60 l.32)', () => {
    const d = desDOups(porteur(), { ...sword, qualities: [{ id: 'bacle' }, { id: 'solide', value: 3 }] } as Weapon, SONNE, new Map(), catalogueDuProcessus());
    expect(d[0].lecture).toEqual({ kind: 'seuil', indice: 7, source: { kind: 'qualite', id: 'solide' } });
  });

  it('Incassable (LDB 62 l.260) : aucun dé, même Solide — rien ne peut casser', () => {
    const arme = { ...sword, qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }, { id: 'incassable' }] } as Weapon;
    expect(desDOups(porteur(), arme, MISFIRE, new Map(), catalogueDuProcessus())).toEqual([]);
  });

  // AA 79 l.38, l.48-50 ; LDB 14 l.34 ; LDB 60 l.30
  it('Incident de tir + Solide + Salve : la sauvegarde PUIS la table — et aucune 2ᵉ sauvegarde, même sur une ligne qui détruit', () => {
    const piece = canon({ id: 'salve', value: 9 }, { id: 'solide', value: 1 });
    expect(cles(desDOups(porteur(), piece, MISFIRE, new Map(), catalogueDuProcessus())), 'les deux demandes sont connaissables d’emblée').toEqual(['solide', 'salve-table']);
  });

  it('Bâclé + Poudre noire + Solide(1), Incident de tir : UNE sauvegarde pour l’événement, lue par les deux causes', () => {
    const arme = { ...sword, subType: 'poudre-noire', qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }] } as Weapon;
    const d = desDOups(porteur(), arme, MISFIRE, new Map(), catalogueDuProcessus());
    expect(cles(d), 'un seul dé Solide, quelle que soit la cause').toEqual(['solide']);
    expect(d[0].lecture).toEqual({ kind: 'seuil', indice: 9, source: { kind: 'qualite', id: 'solide' } });
  });

  it('Solide(9) : le seuil « amélioré de 1 » atteint 1+ — aucun 1d10 ne le rate, donc aucun dé ne s’ouvre', () => {
    const arme = { ...sword, qualities: [{ id: 'bacle' }, { id: 'solide', value: 9 }] } as Weapon;
    expect(desDOups(porteur(), arme, SONNE, new Map(), catalogueDuProcessus()), 'un dé qui ne décide rien ne se demande pas').toEqual([]);
  });

  it('Solide(8) : 2+ — le dé décide encore (un 1 le rate), il s’ouvre', () => {
    const arme = { ...sword, qualities: [{ id: 'bacle' }, { id: 'solide', value: 8 }] } as Weapon;
    const d = desDOups(porteur(), arme, SONNE, new Map(), catalogueDuProcessus());
    expect(cles(d)).toEqual(['solide']);
    expect(d[0].lecture).toEqual({ kind: 'seuil', indice: 2, source: { kind: 'qualite', id: 'solide' } });
  });

  it('Salve SANS Solide : la table seule (rien à sauver quand la pièce casse)', () => {
    const d = desDOups(porteur(), canon({ id: 'salve', value: 9 }), MISFIRE, new Map(), catalogueDuProcessus());
    expect(cles(d)).toEqual(['salve-table']);
    expect(d[0].lecture).toEqual({ kind: 'table', tableId: 'artillerie-salve-incident' });
  });

  it('objet SOURCE DÉJÀ détruit (Bâclé + Solide(1)) : aucun dé — la cassure a eu lieu, rien à sauver (`LDB 60 l.30`)', () => {
    const arme = { ...sword, uid: 'w1', qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }] } as Weapon;
    const p = porteur({ items: [{ uid: 'w1', destroyed: true, qualities: [] }] as never });
    expect(desDOups(p, arme, SONNE, new Map(), catalogueDuProcessus()), 'l’ItemInstance SOURCE fait foi').toEqual([]);
  });

  it('une Maladresse SANS casse (ni Bâclé ni Incident) ne demande rien, même sur une arme Solide', () => {
    expect(desDOups(porteur(), solide(2), SONNE, new Map(), catalogueDuProcessus())).toEqual([]);
  });

  it('Incassable porté par l’ItemInstance SOURCE (et non par le Weapon dérivé) : toujours aucun dé', () => {
    const arme = { ...sword, uid: 'w1', qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }] } as Weapon;
    const p = porteur({ items: [{ uid: 'w1', qualities: [{ id: 'incassable' }] }] as never });
    expect(desDOups(p, arme, SONNE, new Map(), catalogueDuProcessus())).toEqual([]);
  });
});

describe('desDeBrisDeLame — la MÊME sauvegarde pour le Piège-lame (LDB 62 l.278)', () => {
  it('lame Solide(1) : un 1d10 lu en seuil 9+, sous la clé `piege-a-lame-solide`', () => {
    const d = desDeBrisDeLame(porteur(), solide(1), catalogueDuProcessus());
    expect(cles(d)).toEqual(['piege-a-lame-solide']);
    expect(d[0].lecture).toEqual({ kind: 'seuil', indice: 9, source: { kind: 'qualite', id: 'solide' } });
  });

  it('lame ordinaire : aucun dé — elle se brise sans sauvegarde', () => {
    expect(desDeBrisDeLame(porteur(), sword, catalogueDuProcessus())).toEqual([]);
  });
});
