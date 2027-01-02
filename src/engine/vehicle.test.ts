import {
  drFixe,
  verdictFixe,
} from './tests.testkit';
import { describe, it, expect } from 'vitest';
import {
  vehicleCombatant,
  ligneAllureForcee,
  blessuresDeLaBete,
  epreuveDeLaBete,
} from './vehicle';
import { isPsychImmune } from './psychology';
import { ligneDeRegle, refDeRegle } from './reglesChiffrees';
import { montantDe } from './types';
import { adresseDeTest, catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe, composer, entreeDe } from '../data/schemas/catalogue/catalogue';

const source = { book: 'livre-de-vehicules-du-temoin', page: 1 };
const vehicule = (id: string, endurance: number, B: number): NonNullable<LivreDeTest['vehicles.json']>[number] =>
  ({ id, type: 'vehicles', label: `Véhicule ${id}`, source, hull: { char: { endurance, B }, bodyShape: 'vehicule' }, voies: [{ voie: { id: 'terrestre' } }] });

/** Les règles des Tests, une coque déclarée et la fiche du pas de course (EDOC 044 l.48). */
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'vehicles.json': [vehicule('voiture-temoin', 45, 50)],
  'regles.json': [{
    id: 'allure-forcee-attelage', type: 'regles', label: 'Pas de course du témoin', source, descRef: adresseDeTest(source.book),
    rangees: [{ id: 'par-km', label: 'Km du témoin', value: -10, famille: 'jet' }],
  }],
});
const voiture = entreeDe('vehicles', 'voiture-temoin', cat)!;

describe('véhicule-à-coque (Combatant à PV)', () => {
  it('bâtit une coque depuis la facette hull (E45/B50)', () => {
    const c = vehicleCombatant(voiture, undefined, undefined, cat)!;
    expect(c.id).toBe('vehicle-voiture-temoin');
    expect(c.label).toBe(voiture.label);
    expect(c.bodyShape).toBe('vehicule');
    expect(c.characteristics.endurance).toBe(45);
    expect(c.wounds).toMatchObject({ current: 50, max: 50 });
    expect(isPsychImmune(c)).toBe(true);
  });

  it('sans facette hull → pas de coque (transport sans entité à PV)', () => {
    const transport = { ...voiture, hull: undefined }; // entrée éditable sans `hull` (LDB 306)
    expect(vehicleCombatant(transport, undefined, undefined, cat)).toBeUndefined();
  });
});

describe('course forcée d’un attelage (EDOC 044 l.48, l.72)', () => {
  it.each([
    ['réussite', true, 1, 0, false], ['échec', false, -1, 1, false], ['Échec Impressionnant', false, -4, 2, false], ['Échec Stupéfiant', false, -6, 2, true],
  ] as const)('%s d’une bête : ses États Exténué, et si elle est blessée (EDOC 044 l.48, l.72)', (_nom, success, sl, etats, blesse) => {
    expect(epreuveDeLaBete({ success: verdictFixe(success), sl: drFixe(sl) }, cat)).toEqual({ etats, blesse });
  });

  it('le modificateur de EDOC 044 l.48 est une SOURCE UNIQUE (le 1ᵉʳ km ne nomme aucune ligne)', () => {
    expect(ligneAllureForcee(0, cat)).toBeNull();
    expect(ligneAllureForcee(3, cat)).toMatchObject({ ref: refDeRegle('allure-forcee-attelage'), value: 3 * montantDe(ligneDeRegle('allure-forcee-attelage', 'par-km', undefined, cat)!) });
  });

  it('sous le cœur 5e, la pénalité convertie compte au DR du Test, jamais à sa cible (CRB 116 l.17-19 ; CRB 024 l.58-63)', () => {
    const cat5e = composer(bibliothequeDe(cat), { regles: cat.composition.regles, coeur: '5e' });
    expect(ligneAllureForcee(2, cat5e)).toMatchObject({ ref: refDeRegle('allure-forcee-attelage'), dr: -2 });
  });

  it('les Blessures d’une bête : son dé moins son Bonus d’Endurance, minimum 1 (l.253)', () => {
    expect([blessuresDeLaBete(8, 35), blessuresDeLaBete(2, 95)]).toEqual([5, 1]);
  });
});
