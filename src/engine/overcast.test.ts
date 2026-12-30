/**
 * Surincantation — math PURE source-aware (RAW verbatim) :
 *  - Arcane  (LDB 47 l.13-17) : par +2 DR au-dessus du NI → +VALEUR INITIALE sur Portée/ZdE/Durée/Cible (×initial).
 *  - Miracle (LDB 42 l.7-13)  : par +2 DR (DR entier, pas de NI) → +initial Portée/Durée/Cible. Pas de ZdE.
 *  - Bénédiction (LDB 41 l.21-27) : par +2 DR → +6 m Portée / +1 Cible / +6 Rounds Durée (FIXE). Pas de ZdE.
 * Les exemples du livre sont encodés tels quels comme cas de test.
 */
import { describe, it, expect } from 'vitest';
import {
  overcastSourceOf, overcastAxesFor, extraTargetCapacity,
  effectiveRangeMetres, overcastDurationParts, overcastStepCost,
  multiplicateurDeZone, missileOvercastDamageBonus,
} from './overcast';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';

const LDB = catalogueDeTest(LIVRE_D_INCANTATION);
const VDM = catalogueDeTest({
  ...LIVRE_D_INCANTATION,
  regles: { 'magie-vdm-incantation': true },
  'surincantation.json': [{
    id: 'surincantation', type: 'surincantation', label: 'Paliers témoins',
    source: { book: 'vents-de-la-magie', page: 23 },
    entries: [
      { id: 'palier-temoin-3', label: 'Palier 3 d’essai', seuil: 3, targets: 2, damage: 4, range: 3, zone: 2, duration: 4 },
      { id: 'palier-temoin-6', label: 'Palier 6 d’essai', seuil: 6, targets: 6, damage: 8, range: 4, zone: 3, duration: 5 },
    ],
  }],
});

describe('overcastSourceOf — dérivé de la famille du sort (aucun champ ajouté)', () => {
  it('beni → bénédiction ; invocation → miracle ; arcane/domaine/chaos → arcane', () => {
    expect(overcastSourceOf({ famille: 'beni' })).toBe('blessing');
    expect(overcastSourceOf({ famille: 'invocation' })).toBe('miracle');
    expect(overcastSourceOf({ famille: 'arcane' })).toBe('arcane');
    expect(overcastSourceOf({ famille: 'mineure' })).toBe('arcane');
    expect(overcastSourceOf({ famille: 'feu' })).toBe('arcane');
    expect(overcastSourceOf({ famille: 'chaos' })).toBe('arcane');
  });
});

/** Sort d'épreuve ouvert sur les quatre axes : Portée chiffrée, ZdE, Durée en Rounds. */
const ouvert = (famille: string) => ({
  famille, range: { kind: 'distance', value: 6, unite: 'm' }, target: { kind: 'area', span: 'diameter', metres: 4 },
  duration: { kind: 'rounds', value: 3 },
} as const);

describe('overcastAxesFor — ZdE réservée à l’arcane (`LDB 41 l.21-27`, `LDB 42 l.9-11`)', () => {
  it('arcane = Portée/ZdE/Durée ; divin = Portée/Durée', () => {
    expect(overcastAxesFor(ouvert('arcane'), false, LDB)).toEqual(['range', 'zone', 'duration']);
    expect(overcastAxesFor(ouvert('invocation'), false, LDB)).toEqual(['range', 'duration']);
    expect(overcastAxesFor(ouvert('beni'), false, LDB)).toEqual(['range', 'duration']);
  });
  it('l’axe Dégâts n’existe qu’au Projectile magique, sous VDM (`VDM 02 l.198`)', () => {
    const projectile = { ...ouvert('arcane'), target: { kind: 'count', n: 1 } } as const;
    expect(overcastAxesFor(projectile, true, LDB)).toEqual(['range', 'duration', 'targets']); // option OFF
    expect(overcastAxesFor(projectile, true, VDM)).toEqual(['range', 'duration', 'targets', 'damage']);
    expect(overcastAxesFor(projectile, false, VDM)).toEqual(['range', 'duration', 'targets']);
    expect(overcastAxesFor({ ...projectile, famille: 'invocation' }, true, VDM)).toEqual(['range', 'duration', 'targets']); // Miracle jamais VDM
  });
  it('une Cible « maximum » n’en ajoute aucune (`CRB 071 l.63`, `l.85`)', () => {
    const cible = (over: object) => overcastAxesFor({ ...ouvert('arcane'), target: { kind: 'count', n: 1, ...over } } as never, false, LDB).includes('targets');
    expect([cible({}), cible({ maximum: true })]).toEqual([true, false]);
  });
  it('une Portée et une Zone d’Effet « maximum » ne s’étendent pas (`CRB 070 l.555` ; `CRB 072 l.154`)', () => {
    const axes = (over: { maximum?: true }) => overcastAxesFor({ ...ouvert('arcane'), range: { kind: 'distance', value: 10, unite: 'm', ...over }, target: { kind: 'area', span: 'diameter', metres: 4, ...over } }, false, LDB);
    expect([axes({}), axes({ maximum: true })]).toEqual([['range', 'zone', 'duration'], ['duration']]);
  });
  it('« Vous » ferme Portée et Cibles, pas la ZdE centrée sur le lanceur (`LDB 47 l.15`)', () => {
    expect(overcastAxesFor({ ...ouvert('arcane'), range: { kind: 'self' } }, false, LDB)).toEqual(['zone', 'duration']);
  });
  it('Durée chiffrée (Rounds, horloge) seule prolongeable (`LDB 47 l.15`, `CRB 070 l.78`)', () => {
    const avec = (duration: object) => overcastAxesFor({ ...ouvert('arcane'), duration } as never, false, LDB).includes('duration');
    expect(avec({ kind: 'clock', value: 1, unite: 'hours' })).toBe(true);
    expect(avec({ kind: 'instant' })).toBe(false);
    expect(avec({ kind: 'special', texte: 'Spécial' })).toBe(false);
  });
  it('Cible « Spécial » : aucune Cible ajoutée (`LDB 47 l.28`)', () => {
    expect(overcastAxesFor({ ...ouvert('arcane'), target: { kind: 'special', texte: 'Spécial' } }, false, LDB)).toEqual(['range', 'duration']);
  });
});

describe('overcastStepCost — coût en DR d’un pas, sous la table en vigueur (VDM 02 l.196-201)', () => {
  it('LDB (option OFF) : 2 DR par pas ; VDM (option ON) : 1 DR par pas', () => {
    expect(overcastStepCost('arcane', LDB)).toBe(2);
    expect(overcastStepCost('arcane', VDM)).toBe(1);
    expect(overcastStepCost('arcane', LDB)).toBe(2);
  });
  it('Bénédiction/Miracle ne sont jamais VDM : toujours 2 DR par pas', () => {
    expect(overcastStepCost('blessing', VDM)).toBe(2);
    expect(overcastStepCost('miracle', VDM)).toBe(2);
  });
});

describe('extraTargetCapacity — cibles SUPPLÉMENTAIRES par pas', () => {
  it('arcane/miracle = pas × valeur initiale (×initial)', () => {
    // LDB 47 l.17 : +4 DR (2 pas) sur un Sort de Cible 1 → « cibler 3 individus » = 1 + 2 supplémentaires.
    expect(extraTargetCapacity('arcane', 2, 1, LDB)).toBe(2);
    // Sort arcane multi-cibles (initial 2) : 1 pas → +2 supplémentaires (×initial), PAS +1.
    expect(extraTargetCapacity('arcane', 1, 2, LDB)).toBe(2);
    expect(extraTargetCapacity('miracle', 2, 1, LDB)).toBe(2);
  });
  it('bénédiction = +1 par pas (FIXE), quelle que soit la cible initiale', () => {
    // LDB 41 l.27 : +4 DR (2 pas) sur Guérison → « guérir trois cibles » = 1 + 2.
    expect(extraTargetCapacity('blessing', 2, 1, LDB)).toBe(2);
    expect(extraTargetCapacity('blessing', 1, 3, LDB)).toBe(1); // +1 même si l'initiale vaut 3
  });
});

describe('overcastDurationParts — décomposition mult/bonus, SOURCE UNIQUE de la règle de Durée', () => {
  it('arcane/miracle : mult = 1+pas, bonus = 0 ; bénédiction : mult = 1, bonus = 6×pas', () => {
    expect(overcastDurationParts('arcane', 0, LDB)).toEqual({ mult: 1, bonusRounds: 0 });
    expect(overcastDurationParts('arcane', 2, LDB)).toEqual({ mult: 3, bonusRounds: 0 });
    expect(overcastDurationParts('miracle', 1, LDB)).toEqual({ mult: 2, bonusRounds: 0 });
    // Bénédiction : +6 Rounds FIXE par pas — diverge de ×initial dès que la base ≠ 6 (4 + 12 = 16, pas 12).
    expect(overcastDurationParts('blessing', 1, LDB)).toEqual({ mult: 1, bonusRounds: 6 });
    expect(overcastDurationParts('blessing', 2, LDB)).toEqual({ mult: 1, bonusRounds: 12 });
  });
});

describe('effectiveRangeMetres — ×initial (arcane/miracle) vs +6 m FIXE (bénédiction)', () => {
  it('arcane/miracle : base × (1 + pas)', () => {
    expect(effectiveRangeMetres('arcane', 50, 1, LDB)).toBe(100); // LDB 42 l.9 (miracle) : 50 m → +50 par +2 DR
    expect(effectiveRangeMetres('miracle', 50, 1, LDB)).toBe(100);
  });
  it('bénédiction : base + 6 m × pas (FIXE) — étend même une portée Contact (0 m)', () => {
    // LDB 41 l.27 : Guérison (Contact, 0 m) → « 1 cible jusqu’à 12 mètres » avec 2 pas de Portée.
    expect(effectiveRangeMetres('blessing', 0, 2, LDB)).toBe(12);
    expect(effectiveRangeMetres('blessing', 6, 1, LDB)).toBe(12);
  });
});

describe('Les colonnes du Tableau sont lues dans le catalogue passé', () => {
  it('le plus haut palier atteint fournit les cinq valeurs, avec ou sans DR excédentaire', () => {
    expect(extraTargetCapacity('arcane', 5, 1, VDM)).toBe(2);
    expect(missileOvercastDamageBonus('arcane', 5, VDM)).toBe(4);
    expect(effectiveRangeMetres('arcane', 10, 5, VDM)).toBe(30);
    expect(multiplicateurDeZone('arcane', 5, VDM)).toBe(2);
    expect(overcastDurationParts('arcane', 5, VDM)).toEqual({ mult: 4, bonusRounds: 0 });
    expect(extraTargetCapacity('arcane', 99, 1, VDM)).toBe(6);
    expect(multiplicateurDeZone('arcane', 99, VDM)).toBe(3);
  });

  it('sous le premier palier, aucune colonne ne donne rien', () => {
    expect(extraTargetCapacity('arcane', 2, 1, VDM)).toBe(0);
    expect(missileOvercastDamageBonus('arcane', 2, VDM)).toBe(0);
    expect(effectiveRangeMetres('arcane', 10, 2, VDM)).toBe(10);
    expect(multiplicateurDeZone('arcane', 2, VDM)).toBe(1);
    expect(overcastDurationParts('arcane', 2, VDM)).toEqual({ mult: 1, bonusRounds: 0 });
  });
});
