/**
 * Main ensanglantée (Aux Armes bras 46-50, l.2569) — marqueur PAR-MAIN (op `handGate`), gate
 * `attackHandGate` (Test de Dextérité +20 par Action) et sa LEVÉE quand l'Hémorragique tombe à 0.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant, Main } from './types';
import { applyOps } from './ops';
import { attackHandGate } from './combat';
import { poserLEtat, retirerLEtat } from './poseDesEtats';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

function hero(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Cobaye', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 45, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 38, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [],
    loadouts: [{ id: 'lo', main: 'w1', secondaire: 'w2' }], activeLoadoutId: 'lo',
    ...p,
  }) as Combatant;
}

describe("op:'handGate' — marqueur PAR-MAIN keyé par la Localisation du coup (convention DROITIER)", () => {
  it('brasD → main, brasG → off (comme `disarm`)', () => {
    const cd = hero();
    applyOps(cd, [{ op: 'handGate', tantQue: { id: 'hemorragique' } }], { auteurId: null, idNeuf: idsDeTest, location: 'brasD' });
    expect(cd.handGates).toEqual([{ main: 'main', tantQue: 'hemorragique' }]);
    const cg = hero();
    applyOps(cg, [{ op: 'handGate', tantQue: { id: 'hemorragique' } }], { auteurId: null, idNeuf: idsDeTest, location: 'brasG' });
    expect(cg.handGates).toEqual([{ main: 'secondaire', tantQue: 'hemorragique' }]);
  });

  it('idempotent : un 2ᵉ Critique sur la MÊME main ne duplique pas le marqueur', () => {
    const c = hero();
    applyOps(c, [{ op: 'handGate', tantQue: { id: 'hemorragique' } }], { auteurId: null, idNeuf: idsDeTest, location: 'brasD' });
    applyOps(c, [{ op: 'handGate', tantQue: { id: 'hemorragique' } }], { auteurId: null, idNeuf: idsDeTest, location: 'brasD' });
    expect(c.handGates).toEqual([{ main: 'main', tantQue: 'hemorragique' }]);
  });

  it('les deux mains peuvent être gatées (deux Critiques distincts)', () => {
    const c = hero();
    applyOps(c, [{ op: 'handGate', tantQue: { id: 'hemorragique' } }], { auteurId: null, idNeuf: idsDeTest, location: 'brasD' });
    applyOps(c, [{ op: 'handGate', tantQue: { id: 'hemorragique' } }], { auteurId: null, idNeuf: idsDeTest, location: 'brasG' });
    expect(new Set(c.handGates?.map((g) => g.main))).toEqual(new Set(['main', 'secondaire']));
  });
});

describe('attackHandGate — gate actif = marqueur présent (durée purgée par retirerLEtat), main depuis l\'arme', () => {
  const gated = (hands: Main[] = ['main']) => hero({ handGates: hands.map((main) => ({ main, tantQue: 'hemorragique' })), conditions: [{ id: 'hemorragique', value: 2 }] });

  it('arme de la main gatée → cette main ; arme de l\'autre main → null', () => {
    const c = gated(['main']);
    expect(attackHandGate(c, 'w1')).toBe('main'); // w1 = loadout.main
    expect(attackHandGate(c, 'w2')).toBeNull(); // w2 = off, non gatée
  });

  it('uid absent (auto-choix / IA) → main directrice par défaut', () => {
    expect(attackHandGate(gated(['main']))).toBe('main');
    expect(attackHandGate(gated(['secondaire']))).toBeNull(); // le défaut ne teste que la main directrice
  });

  it('arme NATURELLE hors loadout (morsure) → null (jamais « tenue en main »)', () => {
    expect(attackHandGate(gated(['main']), 'bite-uid')).toBeNull();
  });

  it('aucun marqueur → jamais gaté', () => {
    const c = hero({ conditions: [{ id: 'hemorragique', value: 3 }] });
    expect(attackHandGate(c, 'w1')).toBeNull();
  });
});

describe('retirerLEtat — l\'Hémorragique tombé à 0 PURGE les marqueurs de main (le gate suit l\'État)', () => {
  it('tant qu\'il reste des pions Hémorragique, le marqueur tient ; à 0, il est purgé', () => {
    const c = hero({ handGates: [{ main: 'main', tantQue: 'hemorragique' }, { main: 'secondaire', tantQue: 'hemorragique' }] });
    poserLEtat(c, 'hemorragique', 2, catalogueDuProcessus(), { auteur: null });
    retirerLEtat(c, 'hemorragique', 1, catalogueDuProcessus()); // reste 1 pion
    expect(c.handGates).toEqual([{ main: 'main', tantQue: 'hemorragique' }, { main: 'secondaire', tantQue: 'hemorragique' }]);
    retirerLEtat(c, 'hemorragique', 1, catalogueDuProcessus()); // 0 → purge
    expect(c.handGates).toBeUndefined();
  });

  it('le gate suit l’État que son op déclare : une main tenue par un autre État survit à la fin de l’Hémorragique (MyEdO/game#5055)', () => {
    const c = hero();
    poserLEtat(c, 'hemorragique', 1, catalogueDuProcessus(), { auteur: null });
    poserLEtat(c, 'sonne', 1, catalogueDuProcessus());
    for (const [etat, location] of [['hemorragique', 'brasD'], ['sonne', 'brasG']] as const)
      applyOps(c, [{ op: 'handGate', tantQue: { id: etat } }], { auteurId: null, idNeuf: idsDeTest, location });
    retirerLEtat(c, 'hemorragique', 1, catalogueDuProcessus());
    expect(c.handGates).toEqual([{ main: 'secondaire', tantQue: 'sonne' }]);
    retirerLEtat(c, 'sonne', 1, catalogueDuProcessus());
    expect(c.handGates).toBeUndefined();
  });
});
