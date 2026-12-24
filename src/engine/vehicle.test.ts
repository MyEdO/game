import { describe, it, expect } from 'vitest';
import type { RNG } from './dice';
import {
  vehicleCombatant,
  forcedPaceBeastCheck,
  ligneAllureForcee,
} from './vehicle';
import { ligneDeRegle, refDeRegle } from './reglesChiffrees';
import { montantDe } from './types';
import { desEnSuite } from './dice.testkit';
import { adresseDeTest, catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe, composer, entreeDe } from '../data/schemas/catalogue/catalogue';

const source = { book: 'livre-de-vehicules-du-temoin', page: 1 };
const vehicule = (id: string, endurance: number, B: number): NonNullable<LivreDeTest['vehicles.json']>[number] =>
  ({ id, type: 'vehicles', label: `Véhicule ${id}`, source, hull: { char: { endurance, B }, bodyShape: 'vehicule' }, voies: [{ voie: { id: 'terrestre' } }] });

/** Les règles des Tests, une coque déclarée et la fiche du pas de course (EDOC 07 l.229). */
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'vehicles.json': [vehicule('voiture-temoin', 45, 50)],
  'regles.json': [{
    id: 'allure-forcee-attelage', type: 'regles', label: 'Pas de course du témoin', source, descRef: adresseDeTest(source.book),
    rangees: [{ id: 'par-km', label: 'Km du témoin', valeur: -10, famille: 'jet' }],
  }],
});
const voiture = entreeDe('vehicles', 'voiture-temoin', cat)!;

/** RNG SCRIPTÉ : rend les jets dans l'ordre exact de consommation (aucun clamp — un jet de trop ou de
 *  moins rend `undefined` et fait échouer le test, ce qui EST le contrat mesuré). */
const script = (...vals: number[]): RNG => desEnSuite(vals);

describe('véhicule-à-coque (Combatant à PV)', () => {
  it('bâtit une coque depuis la facette hull (E45/B50)', () => {
    const c = vehicleCombatant(voiture, undefined, undefined, cat)!;
    expect(c.id).toBe('vehicle-voiture-temoin');
    expect(c.label).toBe(voiture.label);
    expect(c.bodyShape).toBe('vehicule');
    expect(c.characteristics.endurance).toBe(45);
    expect(c.wounds).toMatchObject({ current: 50, max: 50 });
    expect(c.psychImmune).toBe(true);
  });

  it('sans facette hull → pas de coque (transport sans entité à PV)', () => {
    const transport = { ...voiture, hull: undefined }; // entrée éditable sans `hull` (LDB 306)
    expect(vehicleCombatant(transport, undefined, undefined, cat)).toBeUndefined();
  });
});

describe('course forcée d’un attelage (EDOC 07 l.229, l.253)', () => {
  it('Résistance réussie : ni État ni Blessure (l.229)', () => {
    expect(forcedPaceBeastCheck({ valeurResistance: 40 }, script(20), cat)).toMatchObject({ etats: [], blessures: 0 });
  });

  it('Résistance ratée : un État Exténué (l.229)', () => {
    expect(forcedPaceBeastCheck({ valeurResistance: 40 }, script(45), cat)).toMatchObject({ etats: ['extenue'], blessures: 0 });
  });

  it('Échec Impressionnant au Test de Résistance → un État Exténué SUPPLÉMENTAIRE (l.253)', () => {
    const r = forcedPaceBeastCheck({ valeurResistance: 40 }, script(85), cat);
    expect(r).toMatchObject({ resistance: { sl: -4 }, etats: ['extenue', 'extenue'], blessures: 0 });
  });

  it('le modificateur de l.229 est une SOURCE UNIQUE (le 1ᵉʳ km ne nomme aucune ligne)', () => {
    expect(ligneAllureForcee(0, cat)).toBeNull();
    expect(ligneAllureForcee(3, cat)).toMatchObject({ ref: refDeRegle('allure-forcee-attelage'), value: 3 * montantDe(ligneDeRegle('allure-forcee-attelage', 'par-km', undefined, cat)!) });
  });

  it('sous le cœur 5e, la pénalité convertie compte au DR du Test, jamais à sa cible (CRB 116 l.17-19 ; CRB 024 l.58-63)', () => {
    const cat5e = composer(bibliothequeDe(cat), { regles: cat.composition.regles, coeur: '5e' });
    expect(ligneAllureForcee(2, cat5e)).toMatchObject({ ref: refDeRegle('allure-forcee-attelage'), dr: -2 });
  });

  it('Échec Stupéfiant → 1d10 Blessures réduites du Bonus d’Endurance, minimum 1 (l.253)', () => {
    const bete = (be: number, blessures: number) => forcedPaceBeastCheck({ valeurResistance: 40, be }, script(100, blessures), cat);
    expect(bete(3, 8)).toMatchObject({ resistance: { sl: -6 }, blessures: 5 });
    expect(bete(9, 2).blessures).toBe(1);
  });
});
