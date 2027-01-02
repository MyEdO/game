/**
 * Phase 0 — fondation inventaire RAW : généralisation de l'état « porté » aux accessoires
 * (LDB 61 l.21 : objet porté → Enc −1) + modèle de CONTENANTS (LDB 64 l.5 : le contenu rangé
 * est absorbé par le contenant et ne compte plus au total ; seul l'Enc du contenant compte).
 */
import { describe, it, expect } from 'vitest';
import { totalEncumbrance } from './items/charge';
import { defaultContainerFor } from './items/rangement';
import { canStow, containerFillEnc, mainsDesContenants } from './items/contenants';
import { sePorteAReception } from './items/port';
import { equipConflicts } from './items/armesDuPorteur';
import { casesDeMain } from './items/lots';
import { cannotWieldTwoHanded } from './trauma';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Combatant, ItemInstance } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';

const mk = (items: ItemInstance[]): Combatant => (combattantDeTest({ items }));
const item = (o: Partial<ItemInstance>): ItemInstance =>
  ({ uid: o.uid ?? 'x', name: o.label ?? 'Objet', kind: 'misc', qualities: [], enc: 0, equipped: false, ...o } as unknown as ItemInstance);

describe('Encombrement — objet PORTÉ (accessoire) : LDB 61 l.21', () => {
  it('un accessoire misc porté (equipped) voit son Enc réduit de 1', () => {
    // Cape Enc1 portée → 0 ; en vrac → 1.
    const cape = item({ uid: 'cape', label: 'Cape', enc: 1, subType: 'vetements-et-accessoires' });
    expect(totalEncumbrance(mk([{ ...cape, equipped: true }]))).toBe(0);
    expect(totalEncumbrance(mk([{ ...cape, equipped: false }]))).toBe(1);
  });

  it('des bésicles Enc0 portées restent à 0 (max(0, 0−1) = 0)', () => {
    const besicles = item({ uid: 'b', label: 'Bésicles', enc: 0, equipped: true, subType: 'vetements-et-accessoires' });
    expect(totalEncumbrance(mk([besicles]))).toBe(0);
  });

  it('un objet en vrac (ni porté ni rangé) compte son Enc plein', () => {
    const corde = item({ uid: 'c', label: 'Corde', enc: 1 });
    expect(totalEncumbrance(mk([corde]))).toBe(1);
  });
});

describe('Encombrement — CONTENANTS : LDB 64 l.5', () => {
  it('un objet rangé DANS un contenant ne compte pas ; seul l’Enc du contenant compte', () => {
    const sac = item({ uid: 'sac', label: 'Sac', enc: 2, container: { capacity: 4 } });
    const corde = item({ uid: 'corde', label: 'Corde', enc: 1, inside: 'sac' });
    const torches = item({ uid: 'torches', label: 'Torches', enc: 2, inside: 'sac' });
    // Sac 2 (compte) + corde 1 (absorbée) + torches 2 (absorbées) → 2.
    expect(totalEncumbrance(mk([sac, corde, torches]))).toBe(2);
  });

  it('containerFillEnc somme l’Enc des objets rangés dedans', () => {
    const sac = item({ uid: 'sac', enc: 2, container: { capacity: 4 } });
    const corde = item({ uid: 'corde', enc: 1, inside: 'sac' });
    const torches = item({ uid: 'torches', enc: 2, inside: 'sac' });
    expect(containerFillEnc(mk([sac, corde, torches]), 'sac')).toBe(3);
  });

  it('canStow accepte tant que le Contenu restant suffit, refuse au-delà de la capacité', () => {
    const sac = item({ uid: 'sac', enc: 2, container: { capacity: 4 } });
    const dejaDedans = item({ uid: 'd', enc: 3, inside: 'sac' }); // remplissage 3 / capacité 4
    const c = mk([sac, dejaDedans]);
    const petit = item({ uid: 'petit', enc: 1 }); // 3 + 1 = 4 ≤ 4 → ok
    const gros = item({ uid: 'gros', enc: 2 }); //  3 + 2 = 5 > 4 → refus
    expect(canStow(c, petit, 'sac')).toBe(true);
    expect(canStow(c, gros, 'sac')).toBe(false);
  });

  it('canStow refuse de ranger un contenant dans un autre (pas d’imbrication) et de s’auto-ranger', () => {
    const sac = item({ uid: 'sac', enc: 2, container: { capacity: 4 } });
    const besace = item({ uid: 'besace', enc: 1, container: { capacity: 2 } });
    const c = mk([sac, besace]);
    expect(canStow(c, besace, 'sac')).toBe(false); // un sac dans un sac
    expect(canStow(c, sac, 'sac')).toBe(false); // s'auto-ranger
  });

  it.each([
    ['une arme à deux mains', { hands: 2 }, false], ['une arme d’Allonge Longue', { reach: 'Longue' }, false],
    ['une arme d’Allonge Moyenne', { hands: 1, reach: 'Moyenne' }, true],
  ] as const)('%s au sac (LDB 64 l.5)', (_cas, arme, tient) => {
    const sac = item({ uid: 'sac', container: { capacity: 8 } });
    const objet = item({ uid: 'arme', kind: 'melee', enc: 1, ...arme });
    expect(canStow(mk([sac, objet]), objet, 'sac')).toBe(tient);
  });

  it('canStow refuse un contenant cible inexistant ou sans capacité', () => {
    const sac = item({ uid: 'sac', enc: 2, container: { capacity: 4 } });
    const objet = item({ uid: 'o', enc: 1 });
    expect(canStow(mk([sac, objet]), objet, 'inconnu')).toBe(false);
    const nonSac = item({ uid: 'nonSac', enc: 1 }); // pas de container
    expect(canStow(mk([nonSac, objet]), objet, 'nonSac')).toBe(false);
  });
});

describe('Contenants portés, ou tenus à la main : LDB 64 l.25-36 ; CRB 088 l.23-41', () => {
  const cat = catalogueDuProcessus();
  const lest = (enc: number, uid = 'lest') => item({ uid, enc, inside: 'sac' });
  const sacAMain = item({ uid: 'sac', enc: 3, container: { capacity: 6, mains: 1, mainsPlein: 2 } });

  it('au dos, un sac pèse 1 de moins et prend la place du sac déjà porté là, non celle de la bandoulière', () => {
    const auDos = item({ uid: 'dos', enc: 2, equipped: true, container: { capacity: 4, porte: 'dos' } });
    const enBandouliere = item({ uid: 'bandouliere', enc: 1, equipped: true, container: { capacity: 2, porte: 'bandouliere' } });
    const neuf = item({ uid: 'neuf', enc: 2, container: { capacity: 4, porte: 'dos' } });
    expect(sePorteAReception(neuf)).toBe(true);
    expect(sePorteAReception(sacAMain)).toBe(false);
    expect(totalEncumbrance(mk([auDos, enBandouliere]))).toBe(1);
    expect(equipConflicts(mk([auDos, enBandouliere, neuf]), neuf, cat).map((i) => i.uid)).toEqual(['dos']);
  });

  it('un sac à la main ne prend de main que garni, deux une fois plein', () => {
    const mains = (...dedans: ItemInstance[]) => mainsDesContenants(mk([sacAMain, ...dedans]), cat);
    expect([mains(), mains(lest(1)), mains(lest(5)), mains(lest(6))]).toEqual([0, 1, 1, 2]);
  });

  it('garni, il ôte la main secondaire et l’arme à deux mains ; plein, les deux mains', () => {
    const cases = (...dedans: ItemInstance[]) => { const c = mk([sacAMain, ...dedans]); return [casesDeMain(c, cat).main, casesDeMain(c, cat).secondaire, cannotWieldTwoHanded(c, cat)]; };
    expect([cases(), cases(lest(1)), cases(lest(6))]).toEqual([[true, true, false], [true, false, true], [false, false, true]]);
  });

  it('un objet reçu ne s’y range jamais seul', () => {
    expect(defaultContainerFor(mk([sacAMain]), item({ uid: 'n', enc: 1 }), cat)).toBeNull();
  });
});

describe('defaultContainerFor — rangement par défaut d’un objet acquis (#204)', () => {
  it('rend le contenant avec le PLUS de place LIBRE parmi ceux compatibles', () => {
    const petitSac = item({ uid: 'petit', enc: 1, container: { capacity: 3 } }); // libre 3
    const grandSac = item({ uid: 'grand', enc: 1, container: { capacity: 6 } }); // libre 6
    const dedans = item({ uid: 'd', enc: 2, inside: 'grand' }); // grand : libre 4
    const c = mk([petitSac, grandSac, dedans]);
    const trouve = item({ uid: 'nouveau', enc: 1 });
    expect(defaultContainerFor(c, trouve)).toBe('grand'); // 3 libre vs 4 libre
  });

  it('null si aucun contenant ne peut l’accueillir (aucun sac, ou tous pleins)', () => {
    const sansSac = mk([item({ uid: 'o', enc: 1 })]);
    expect(defaultContainerFor(sansSac, item({ uid: 'n', enc: 1 }))).toBeNull();

    const pleinSac = item({ uid: 'sac', enc: 1, container: { capacity: 2 } });
    const dedans = item({ uid: 'd', enc: 2, inside: 'sac' }); // 0 libre
    const c = mk([pleinSac, dedans]);
    expect(defaultContainerFor(c, item({ uid: 'trop-gros', enc: 1 }))).toBeNull();
  });

  it('ne range jamais un contenant DANS un autre contenant (canStow refuse l’imbrication)', () => {
    const sac = item({ uid: 'sac', enc: 1, container: { capacity: 6 } });
    const besace = item({ uid: 'besace', enc: 1, container: { capacity: 2 } }); // objet lui-même un contenant
    const c = mk([sac, besace]);
    expect(defaultContainerFor(c, besace)).toBeNull();
  });

  it('un objet d’Encombrement nul, ou à place libre égale, va au plus grand contenant : les bandages au sac, pas dans la bourse', () => {
    const bourse = item({ uid: 'bourse', enc: 0, container: { capacity: 1 } });
    const besace = item({ uid: 'besace', enc: 1, container: { capacity: 2 } });
    const dedans = item({ uid: 'd', enc: 1, inside: 'besace' });
    const c = mk([bourse, besace, dedans]);
    expect([0, 1].map((enc) => defaultContainerFor(c, item({ uid: 'n', enc })))).toEqual(['besace', 'besace']);
  });

  it('départage déterministe à égalité : le PREMIER contenant rencontré (ordre de c.items)', () => {
    const sacA = item({ uid: 'a', enc: 1, container: { capacity: 4 } }); // libre 4
    const sacB = item({ uid: 'b', enc: 1, container: { capacity: 4 } }); // libre 4 (égalité)
    const c = mk([sacA, sacB]);
    expect(defaultContainerFor(c, item({ uid: 'n', enc: 1 }))).toBe('a');
  });
});

describe('Encombrement — régressions préservées', () => {
  it('une prothèse PORTÉE compte Enc 0 (LDB 73)', () => {
    const jambe = item({ uid: 'j', label: 'Fausse jambe', enc: 1, subType: 'protheses', equipped: true });
    expect(totalEncumbrance(mk([jambe]))).toBe(0);
  });

  it('une armure portée voit aussi son Enc réduit de 1', () => {
    const cuir = item({ uid: 'a', label: 'Veste de cuir', kind: 'armor', enc: 1, equipped: true });
    expect(totalEncumbrance(mk([cuir]))).toBe(0);
  });
});
