/**
 * Soin aux animaux (#4804, lot C3) : le Test qui soigne un animal (Groupe `animaux-a-soigner`, #6147). LDB 09 l.519-526 ;
 * LDB 09 l.533
 */
import { lancerLeSoin, poserLIssue, soinTenu, validerLeSoin } from './soin.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { createHero } from '../engine/character';
import { projeterLaBete, spawnEnemy } from './monde/spawn';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { draineEtapes } from './cascade.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { garanti } from '../lib/garanti';
import { estUnAnimal, refusDuTestDeSoin, soinDOuverture, pionsRetiresParSoins, retraitParSoins, voiesDuRemede } from '../engine/healing';
import type { Combatant } from '../engine/types';
import type { Flow } from '../engine/flowCore';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { poserLesBlessures } from '../engine/characteristics';

const soigneur = (skills: string[]): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'S', seed: 2 });
  h.skills = [...h.skills.filter((s) => s.id !== 'guerison' && s.id !== 'soin-aux-animaux'), ...skills.map((id) => ({ id, characteristic: 'intelligence' as const, advances: 10 }))];
  return h;
};
/** Une bête dressée (Trait Dressé), donc un animal. */
const animal = () => projeterLaBete({
  uid: 'pos-chien', nature: 'bete', ownerId: 'h', location: { kind: 'avec-son-proprietaire' }, items: [],
  ref: { custom: { type: 'statblock', label: 'Chien', char: { M: 6, 'capacite-de-combat': 35, force: 25, endurance: 25, initiative: 30, agilite: 35, intelligence: 15, 'force-mentale': 20, B: 10 }, traits: [{ id: 'dresse-dompte' }] } },
}, undefined);
const homme = () => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'P', seed: 4 });

describe('Soin aux animaux (LDB 09 l.519-526)', () => {
  it('une créature sans raison (Trait Bestial) en est un ; une créature douée de raison n’en est pas un, sauf dressée (#6147)', () => {
    const porteur = (...traits: string[]) => estUnAnimal(combattantDeTest({ groups: ['bete'], traits: traits.map((id) => ({ id })) }));
    expect([porteur('bestial'), porteur(), porteur('dresse-monture'), estUnAnimal(combattantDeTest())]).toEqual([true, false, true, false]);
  });

  it('toute créature que nomme une Spécialisation de Dressage en est un (LDB 09 l.202, l.211)', () => {
    const cat = catalogueDuProcessus();
    const horsDuSoin = collectionDuCatalogue('creatures', cat)
      .filter((c) => c.specialisationDeDressage && !estUnAnimal(spawnEnemy({ ref: c.id }, `x-${c.id}`, undefined, sourceDeLaGraine, undefined, cat)))
      .map((c) => c.id);
    expect(horsDuSoin).toEqual([]);
  });

  it('un démon ou un mort-vivant n’en est pas un, Bestial ou dressé (#6147)', () => {
    const porteur = (...traits: string[]) => estUnAnimal(combattantDeTest({ traits: traits.map((id) => ({ id })) }));
    expect([porteur('bestial', 'demoniaque'), porteur('dresse-monture', 'mort-vivant')]).toEqual([false, false]);
  });

  it('un soigneur à Soin aux animaux sans Guérison ouvre le soin d’un animal par Soin aux animaux, Blessures comme Hémorragie', () => {
    const s = soigneur(['soin-aux-animaux']);
    expect(soinDOuverture(s, 'blessures', animal())?.test).toBe('soin-aux-animaux');
    expect(soinDOuverture(s, 'hemorragique', animal())?.test).toBe('soin-aux-animaux');
  });

  it('Soin aux animaux est refusé sur un humain, hors des deux actes, et sans la Compétence', () => {
    const chien = animal();
    expect([
      refusDuTestDeSoin(soigneur(['soin-aux-animaux']), 'blessures', { test: 'soin-aux-animaux', bandages: false }, homme()),
      refusDuTestDeSoin(soigneur(['soin-aux-animaux']), 'munition-logee', { test: 'soin-aux-animaux', bandages: false }, chien),
      refusDuTestDeSoin(soigneur([]), 'blessures', { test: 'soin-aux-animaux', bandages: false }, chien),
      refusDuTestDeSoin(null, 'blessures', { test: 'soin-aux-animaux', bandages: false }, chien),
    ]).toEqual([{ motif: 'pasUnAnimal' }, { motif: 'soinAuxAnimauxHorsActe' }, { motif: 'sansSoinAuxAnimaux' }, { motif: 'sansSoinAuxAnimaux' }]);
  });

  it('le remède d’un animal se donne par Soin aux animaux au cœur 5e seul (CRB 038 l.27)', () => {
    const rien: Flow = { kind: 'sequence', etapes: [] };
    const remede: Flow = { kind: 'test', test: { skill: { id: 'guerison' }, label: 'Remède' }, reussite: rien, echec: rien };
    const voie = (patient: Combatant, cat: Catalogue) => voiesDuRemede(remede, patient, cat).map((v) => v.test);
    expect([voie(animal(), catalogueDuJeu5e()), voie(homme(), catalogueDuJeu5e()), voie(animal(), catalogueDuProcessus())])
      .toEqual([['soin-aux-animaux'], ['guerison'], ['guerison']]);
  });

  it('il stoppe UN État Hémorragique, quel que soit le DR (l.528) ; la Guérison en retire un par DR (l.261)', () => {
    const saignement = retraitParSoins('hemorragique', catalogueDuProcessus())!;
    expect(pionsRetiresParSoins(saignement, 3, 4, true, { test: 'soin-aux-animaux', bandages: false })).toBe(1);
    expect(pionsRetiresParSoins(saignement, 3, 4, true, { test: 'guerison', bandages: false })).toBe(4);
  });
});

describe('Soin aux animaux au noyau : le chien compagnon soigné en combat', () => {
  let banc: Banc;
  beforeEach(() => { banc = ouvrirLeBanc(); });
  const doc = (): Combatant => ({ ...soigneur(['soin-aux-animaux']), id: 'doc', pos: { x: 1, y: 1 } });
  const chien = (blessures: number): Combatant => {
    const c = projeterLaBete({ uid: 'pos-chien', nature: 'bete', ownerId: 'doc', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'chien' } }, { x: 2, y: 1 });
    poserLesBlessures(c, { ...c.wounds, current: blessures });
    return c;
  };
  function combat(allies: Combatant[]) {
    const gob = { ...homme(), id: 'gob', camp: 'ennemis', pos: { x: 9, y: 9 } } as Combatant;
    const combatants = [...allies, gob];
    const order = combatants.map((c) => c.id);
    banc.setState({ mode: 'battle', battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: 'soins', selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never });
  }
  const enCombat = (id: string) => garanti(banc.getState().battle?.combatants.find((c) => c.id === id), id, 'combattant');
  function soigne(patientId: string, success: boolean, sl: number) {
    banc.getState().ouvrirLaGuerison(patientId);
    lancerLeSoin(banc);
    const ph = garanti(soinTenu(banc.getState()), patientId, 'soin');
    poserLIssue(banc, { roll: success ? 10 : 99, success: verdictFixe(success), sl: drFixe(sl) });
    const intBonus = garanti(soinTenu(banc.getState()), patientId, 'soin').intBonus;
    validerLeSoin(banc);
    return { test: ph.test, intBonus };
  }

  it('CRB 038 l.27 — la bête exige Soin aux animaux malgré la Guérison et la maladresse la laisse à 1 PB', () => {
    banc.recomposer(catalogueDuJeu5e());
    const veterinaire = { ...doc(), skills: soigneur(['guerison', 'soin-aux-animaux']).skills,
      items: [itemFromTrappingById('outils-professionnels-medecin', idsDeTest)!] };
    combat([veterinaire, chien(2)]);
    const { test } = soigne('pos-chien', false, -6);
    expect(test).toBe('soin-aux-animaux');
    expect(enCombat('pos-chien').wounds.current).toBe(2);
    expect(draineEtapes(banc.getState).filter((e) => e.kind === 'maladresseDeSoin')).toHaveLength(1);
    expect(enCombat('pos-chien').wounds.current).toBe(1);
    expect(enCombat('doc').items).toHaveLength(1);
  });

  it('l’ouverture choisit Soin aux animaux, le succès rend BI+DR et consomme le soin de la rencontre (l.527)', () => {
    combat([doc(), chien(1)]);
    const { test, intBonus } = soigne('pos-chien', true, 1);
    expect(test).toBe('soin-aux-animaux');
    const c = enCombat('pos-chien');
    expect(c.wounds.current).toBe(Math.min(c.wounds.max, 1 + intBonus + 1));
    expect(c.soinRencontreUtilise).toBe(true);
  });

  it('un Échec Stupéfiant ne blesse pas l’animal et ne l’infecte pas : ces effets sont ceux de la Guérison (l.262)', () => {
    combat([doc(), chien(1)]);
    soigne('pos-chien', false, -7);
    const c = enCombat('pos-chien');
    expect([c.wounds.current, (c.diseases ?? []).length]).toEqual([1, 0]);
  });

  it('un soigneur qui n’a que Soin aux animaux n’ouvre aucun soin sur un humain', () => {
    const al = { ...homme(), id: 'al', pos: { x: 2, y: 1 } } as Combatant;
    poserLesBlessures(al, { ...al.wounds, current: 2 });
    combat([doc(), al]);
    banc.getState().ouvrirLaGuerison('al');
    expect(soinTenu(banc.getState())).toBeNull();
  });
});
