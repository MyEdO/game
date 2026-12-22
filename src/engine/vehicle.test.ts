import { idsDeTest } from './idsDeTest.testkit';
import { JET_DE_TEST } from './tests.testkit';
import { describe, it, expect } from 'vitest';
import { makeRNG, type RNG } from './dice';
import {
  vehicleCombatant,
  applyVehicleProblem,
  repairVehicleAttempt,
  forcedPaceCheck,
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

/** Les règles des Tests, deux coques déclarées, la table des Problèmes de véhicule (EDOC 07 l.259-286) et la fiche du pas de course (EDOC 07 l.229). */
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'vehicles.json': [vehicule('voiture-temoin', 45, 50), vehicule('charrette-temoin', 25, 10)],
  'problemes-vehicule.json': {
    id: 'problemes-vehicule', type: 'problemes-vehicule', label: 'Problèmes du témoin', die: { n: 1, sides: 100 }, source,
    entries: [
      { id: 'incontrolable', label: 'Incontrôlable du témoin', desc: 'témoin', min: 1, max: 50 },
      { id: 'embourbe', label: 'Embourbé du témoin', desc: 'témoin', min: 51, max: 79 },
      { id: 'casse', label: 'Cassé du témoin', desc: 'témoin', min: 80, max: 95, vehicleWounds: { dice: { n: 1, sides: 10 } } },
      { id: 'accident', label: 'Accident du témoin', desc: 'témoin', min: 96, max: 100, vehicleWounds: { dice: { n: 2, sides: 10 } } },
    ],
  },
  'regles.json': [{
    id: 'allure-forcee-attelage', type: 'regles', label: 'Pas de course du témoin', source, descRef: adresseDeTest(source.book),
    rangees: [{ id: 'par-km', label: 'Km du témoin', valeur: -10, famille: 'jet' }],
  }],
});
const voiture = entreeDe('vehicles', 'voiture-temoin', cat)!;
const charrette = entreeDe('vehicles', 'charrette-temoin', cat)!;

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

  it('Problème « Accident » (96-100) inflige 2d10 − Bonus d\'Endurance à la coque (min 1)', () => {
    const c = vehicleCombatant(voiture, undefined, undefined, cat)!; // BE = 4
    // makeRNG seedé : l'`applyOps`/`wounds` consomme le même flux que le test — on vérifie le RÉSULTAT.
    const r = applyVehicleProblem(c, 96, makeRNG(7), idsDeTest, cat);
    expect(r.entry.id).toBe('accident');
    const dealt = 50 - c.wounds.current;
    expect(dealt).toBeGreaterThanOrEqual(1); // 2d10 (2..20) − 4, plancher 1
    expect(dealt).toBeLessThanOrEqual(16);
  });

  it('Problème « Incontrôlable » (1-50) n\'endommage PAS la coque', () => {
    const c = vehicleCombatant(voiture, undefined, undefined, cat)!;
    const r = applyVehicleProblem(c, 10, makeRNG(1), idsDeTest, cat);
    expect(r.entry.id).toBe('incontrolable');
    expect(c.wounds.current).toBe(50); // aucun vehicleWounds
  });

  it('Problème « Cassé » (80-95) applique 1d10 − BE (min 1) et journalise', () => {
    const c = vehicleCombatant(charrette, undefined, undefined, cat)!; // E25/B10, BE = 2
    const r = applyVehicleProblem(c, 85, makeRNG(3), idsDeTest, cat);
    expect(r.entry.id).toBe('casse');
    expect(c.wounds.current).toBeLessThan(10);
    expect(c.wounds.current).toBeGreaterThanOrEqual(0);
    expect(r.lines.length).toBeGreaterThan(0);
  });
});

describe('réparation terrestre d’un véhicule (EDOC 07 l.349-353)', () => {
  it('matériaux/outils/installations réunis + Test réussi → (1d10 + DR) points rendus en 1 heure', () => {
    // Métier 50, jet 31 → réussite à +2 DR ; puis 1d10 = 6 → 8 points.
    const r = repairVehicleAttempt({ jet: JET_DE_TEST, valeurMetier: 50, degatsSubis: 20, materiaux: true, outils: true, installations: true, rng: script(31, 6) });
    expect(r.possible).toBe(true);
    expect(r.test?.sl).toBe(2);
    expect(r.restaure).toBe(8);
    expect(r.heures).toBe(1);
    expect(r.degatsRestants).toBe(12);
  });

  it('la restauration est bornée par les Dégâts réellement subis', () => {
    const r = repairVehicleAttempt({ jet: JET_DE_TEST, valeurMetier: 50, degatsSubis: 3, materiaux: true, outils: true, installations: true, rng: script(31, 6) });
    expect(r.restaure).toBe(3);
    expect(r.degatsRestants).toBe(0);
  });

  it('Test raté : l’heure est consommée (MAISON — l.353 attache l’heure à « chaque réparation »), aucun point rendu', () => {
    const r = repairVehicleAttempt({ jet: JET_DE_TEST, valeurMetier: 50, degatsSubis: 20, materiaux: true, outils: true, installations: true, rng: script(71) });
    expect(r.test?.success).toBe(false);
    expect(r.restaure).toBe(0);
    expect(r.heures).toBe(1);
    expect(r.degatsRestants).toBe(20);
  });

  it('une seule des trois conditions matérielles manquante → aucun jet, aucune heure', () => {
    for (const manque of ['materiaux', 'outils', 'installations'] as const) {
      const p = { jet: JET_DE_TEST, valeurMetier: 50, degatsSubis: 20, materiaux: true, outils: true, installations: true, rng: script() };
      const r = repairVehicleAttempt({ ...p, [manque]: false });
      expect(r.possible, manque).toBe(false);
      expect(r.test, manque).toBeUndefined();
      expect(r.heures, manque).toBe(0);
      expect(r.degatsRestants, manque).toBe(20);
    }
  });
});

describe('course forcée d’un attelage (EDOC 07 l.229, l.253)', () => {
  it('pénalité cumulative par kilomètre DÉJÀ couru, lue à sa fiche ; réussite → aucune bête éprouvée', () => {
    const parKm = montantDe(ligneDeRegle('allure-forcee-attelage', 'par-km', undefined, cat)!);
    const r = forcedPaceCheck({ jetConduite: JET_DE_TEST, valeurConduite: 45, kmDejaCourus: 2, animaux: [{ valeurResistance: 40 }], rng: script(20) }, cat);
    expect(r.ligne && montantDe(r.ligne)).toBe(2 * parKm);
    expect(r.conduite.target).toBe(45 + 2 * parKm);
    expect(r.retourAuPas).toBe(false);
    expect(r.animaux).toEqual([]);
  });

  it('échec du conducteur : retour au pas + un Test de Résistance PAR animal', () => {
    // Conduite 45 (jet 60 → échec), puis Résistance 40 : jet 20 (réussi) et jet 45 (raté).
    const r = forcedPaceCheck({
      jetConduite: JET_DE_TEST,
      valeurConduite: 45,
      animaux: [{ valeurResistance: 40 }, { valeurResistance: 40 }],
      rng: script(60, 20, 45),
    }, cat);
    expect(r.ligne).toBeNull();
    expect(r.retourAuPas).toBe(true);
    expect(r.animaux).toHaveLength(2);
    expect(r.animaux[0].etats).toEqual([]);
    expect(r.animaux[1].etats).toEqual(['extenue']);
    expect(r.animaux[1].blessures).toBe(0);
  });

  it('Échec Impressionnant au Test de Résistance → un État Exténué SUPPLÉMENTAIRE', () => {
    // Résistance 40, jet 85 → −4 DR.
    const r = forcedPaceCheck({ jetConduite: JET_DE_TEST, valeurConduite: 45, animaux: [{ valeurResistance: 40 }], rng: script(60, 85) }, cat);
    expect(r.animaux[0].resistance.sl).toBe(-4);
    expect(r.animaux[0].etats).toEqual(['extenue', 'extenue']);
    expect(r.animaux[0].blessures).toBe(0);
  });

  it('le modificateur de l.229 est une SOURCE UNIQUE (le 1ᵉʳ km ne nomme aucune ligne)', () => {
    expect(ligneAllureForcee(0, cat)).toBeNull();
    expect(ligneAllureForcee(3, cat)).toMatchObject({ ref: refDeRegle('allure-forcee-attelage'), value: 3 * montantDe(ligneDeRegle('allure-forcee-attelage', 'par-km', undefined, cat)!) });
    // Le composeur ne recalcule rien : il délègue au même résolveur.
    expect(forcedPaceCheck({ jetConduite: JET_DE_TEST, valeurConduite: 45, kmDejaCourus: 3, animaux: [], rng: script(20) }, cat).ligne).toEqual(ligneAllureForcee(3, cat));
  });

  it('sous le cœur 5e, la pénalité convertie compte au DR du Test, jamais à sa cible (CRB 116 l.17-19 ; CRB 024 l.58-63)', () => {
    const cat5e = composer(bibliothequeDe(cat), { regles: cat.composition.regles, coeur: '5e' });
    const auKm = (km: number) => forcedPaceCheck({ jetConduite: JET_DE_TEST, valeurConduite: 45, kmDejaCourus: km, animaux: [], rng: script(20) }, cat5e);
    const [premier, troisieme] = [auKm(0), auKm(2)];
    expect(troisieme.ligne).toMatchObject({ ref: refDeRegle('allure-forcee-attelage'), dr: -2 });
    expect([troisieme.conduite.target, troisieme.conduite.sl]).toEqual([premier.conduite.target, premier.conduite.sl - 2]);
  });

  it('le jet de bête est EXTRACTIBLE (forcedPaceBeastCheck) et rend le MÊME résultat que le composeur', () => {
    // Résistance 40, jet 85 (−4 DR) : Échec Impressionnant → Exténué + Exténué supplémentaire (l.253).
    const seul = forcedPaceBeastCheck({ valeurResistance: 40 }, script(85));
    const parLeComposeur = forcedPaceCheck({ jetConduite: JET_DE_TEST, valeurConduite: 45, animaux: [{ valeurResistance: 40 }], rng: script(60, 85) }, cat);
    expect(seul.etats).toEqual(['extenue', 'extenue']);
    expect(parLeComposeur.animaux[0].etats).toEqual(seul.etats);
    expect(parLeComposeur.animaux[0].resistance.roll).toBe(seul.resistance.roll);
  });

  it('Échec Stupéfiant → 1d10 Blessures réduites du Bonus d’Endurance, minimum 1', () => {
    // Résistance 40, jet 100 → −6 DR ; 1d10 = 8, BE 3 → 5 Blessures.
    const r = forcedPaceCheck({ jetConduite: JET_DE_TEST, valeurConduite: 45, animaux: [{ valeurResistance: 40, be: 3 }], rng: script(60, 100, 8) }, cat);
    expect(r.animaux[0].resistance.sl).toBe(-6);
    expect(r.animaux[0].blessures).toBe(5);
    // 1d10 = 2, BE 9 → plancher à 1.
    const plancher = forcedPaceCheck({ jetConduite: JET_DE_TEST, valeurConduite: 45, animaux: [{ valeurResistance: 40, be: 9 }], rng: script(60, 100, 2) }, cat);
    expect(plancher.animaux[0].blessures).toBe(1);
  });
});
