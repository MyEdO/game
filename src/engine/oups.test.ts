import { describe, it, expect } from 'vitest';
import { estATirer, isFumble, incidentDeTir, lireLesOups, oupsTire, desDOups, CLE_TIRAGE, type DemandeDeCasse, type OupsResolved } from './oups';
import { EXPLOSION_DE_TEST, OUPS_DE_TEST, RATE_DE_TEST } from './oups.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { oupsTable, oupsMisfire } from '../data/schemas/catalogue/oups';
import type { Weapon } from './types';
import { t } from '../i18n';
import { combattantDeTest } from './combattantDeTest.testkit';

const sword: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const pistol: Weapon = { label: 'Pistolet', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [{ id: 'pistolet' }], subType: 'poudre-noire', range: 20 };
const source = { book: 'livre-de-base', page: 1 } as const;
const catalogueAuCoeur = (coeur: '4e' | '5e') => catalogueDeTest({
  coeur,
  'weaponGroups.json': [{
    id: 'poudre-noire', type: 'weaponGroups', label: 'Poudre noire', source,
    kind: 'weapon', combat: 'distance', poudre: true,
  }],
  'oups.json': OUPS_DE_TEST,
});
const CAT = catalogueAuCoeur('4e');
const CAT5 = catalogueAuCoeur('5e');
const resolu = (jet: number, arme: Weapon = pistol): OupsResolved | null => {
  const r = incidentDeTir(arme, jet, CAT);
  if (estATirer(r)) throw new Error('incident sans table attendu');
  return r;
};

describe('isFumble (LDB 14 l.19)', () => {
  it('échec + double = Maladresse', () => {
    expect(isFumble(33, false)).toBe(true);
    expect(isFumble(100, false)).toBe(true);
    expect(isFumble(33, true)).toBe(false);
    expect(isFumble(34, false)).toBe(false);
    expect(isFumble(11, false)).toBe(true);
  });
});

describe('isFumble — escalade Doigts amputés (LDB 18 l.249, #144)', () => {
  it('N doigts perdus + échec + chiffre des unités ∈ [1..N] (non-double) → Maladresse', () => {
    expect(isFumble(42, false, 2)).toBe(true);
    expect(isFumble(21, false, 2)).toBe(true);
  });
  it('chiffre des unités > N → PAS de Maladresse par escalade', () => {
    expect(isFumble(43, false, 2)).toBe(false);
  });
  it('0 doigt perdu (fingersLost omis/0) → comportement inchangé (pas de Maladresse hors double)', () => {
    expect(isFumble(41, false)).toBe(false);
    expect(isFumble(41, false, 0)).toBe(false);
  });
  it('réussite → jamais de Maladresse même dans la fenêtre de doigts perdus', () => {
    expect(isFumble(42, true, 2)).toBe(false);
  });
});

const DU_D8 = Array.from({ length: 8 }, (_, i) => i + 1);
describe('lireLesOups (Tableau des Oups !, LDB 14 l.21-30)', () => {
  it('chaque face du dé rend sa bande', () => {
    expect(DU_D8.map((die) => lireLesOups(die, { tableau: 'oups', jetDuTest: 33 }, CAT))).toEqual(DU_D8.map((die) => {
      const { id, kind, label, mod } = oupsTable(CAT).find((e) => die >= e.min && die <= e.max)!;
      return { id, roll: die, kind, label, ...(mod !== undefined ? { mod } : {}) };
    }));
  });
  it('l’Incident de Tir reste hors des bandes tirées', () => {
    expect(oupsMisfire(CAT).kind).toBe('misfire');
    expect(oupsTable(CAT).map((e) => e.kind)).not.toContain('misfire');
  });
});

/** LDB 14 l.34 */
describe('incidentDeTir (LDB 14 l.19, l.34)', () => {
  it('la même arme ne fait un incident que sous le catalogue qui déclare sa qualité à poudre', () => {
    const qualite = {
      id: 'poudre-du-banc', type: 'qualities', label: 'Poudre du banc', source,
      polarite: 'atout', subType: 'arme', desc: '',
    } as const;
    const arme = { ...pistol, subType: undefined, qualities: [{ id: qualite.id }] };
    const a = catalogueDeTest({
      'oups.json': CAT['oups.json'],
      'qualities.json': [{ ...qualite, capabilities: { firearm: true } }],
    });
    const b = catalogueDeTest({
      'oups.json': CAT['oups.json'],
      'qualities.json': [qualite],
    });
    const incident = { id: 'incident-de-test', roll: 44, kind: 'misfire', label: 'Incident de test', explosion: { dr: 4 } };
    expect([a, b, a].map((cat) => incidentDeTir(arme, 44, cat))).toEqual([incident, null, incident]);
  });

  it('arme à poudre, Maladresse paire (00, 22, 44, 66, 88) → raté d’allumage, porté par CE jet', () => {
    for (const jet of [100, 22, 44, 66, 88]) {
      expect(incidentDeTir(pistol, jet, CAT), `jet ${jet}`).toEqual({ id: 'incident-de-test', roll: jet, kind: 'misfire', label: 'Incident de test', explosion: { dr: jet % 10 } });
    }
  });
  it('arme à poudre, Maladresse impaire (11, 33, 55, 77, 99) → jamais d’Incident : le Tableau des Oups !', () => {
    for (const jet of [11, 33, 55, 77, 99]) expect(incidentDeTir(pistol, jet, CAT), `jet ${jet}`).toBeNull();
  });
  it('arme Dangereuse, Maladresse sur un 9 (98, LDB 62 l.313) : pair → raté', () => {
    expect(resolu(98, { ...pistol, qualities: [{ id: 'dangereuse' }] })?.kind).toBe('misfire');
  });
  it('Doigts amputés (LDB 18 l.249) : Maladresse sur 32 (deux doigts perdus) → pair, raté', () => {
    expect(isFumble(32, false, 2)).toBe(true);
    expect(resolu(32)?.roll).toBe(32);
  });
  it('arme hors Poudre noire, mécanique ou explosive : jamais d’Incident, même sur un jet pair', () => {
    for (const jet of [100, 22, 44, 66, 88]) expect(incidentDeTir(sword, jet, CAT)).toBeNull();
  });
});

describe('incidentDeTir au cœur 5e (CRB 036 l.102-113)', () => {
  it('99 ou 00 se tire sur la table de l’Incident ; tout autre jet va au Tableau des Oups !', () => {
    for (const jet of [99, 100]) expect(incidentDeTir(pistol, jet, CAT5), `jet ${jet}`).toEqual({ tableau: 'incidentDeTir', jetDuTest: jet });
    for (const jet of [11, 22, 44, 66, 88, 98]) expect(incidentDeTir(pistol, jet, CAT5), `jet ${jet}`).toBeNull();
    expect(incidentDeTir(sword, 100, CAT5)).toBeNull();
  });
  it('la table rend le raté (1-8) sans explosion, l’explosion (9-10) à son DR', () => {
    for (let die = 1; die <= 10; die++) {
      expect(lireLesOups(die, { tableau: 'incidentDeTir', jetDuTest: 33 }, CAT5)).toEqual(die >= 9
        ? { id: 'explosion-de-test', roll: die, kind: 'misfire', label: EXPLOSION_DE_TEST, explosion: { dr: 0 } }
        : { id: 'rate-de-test', roll: die, kind: 'misfire', label: RATE_DE_TEST });
    }
  });
});

describe('desDOups — la grappe d’une Maladresse, dans l’ordre', () => {
  const porteur = combattantDeTest({ id: 'p', label: 'p', camp: 'groupe', items: [], weapons: [] });

  it('la table se tire d’abord, seule ; tirée, la Maladresse est sa rangée', () => {
    const d = desDOups(porteur, sword, { tableau: 'oups', jetDuTest: 33 }, new Map(), CAT);
    expect(d.map(({ cle, lecture }) => ({ cle, lecture }))).toEqual([{ cle: CLE_TIRAGE, lecture: { kind: 'table', tableId: 'oups' } }]);
    expect(oupsTire({ tableau: 'oups', jetDuTest: 33 }, new Map(), CAT)).toBeNull();
    const des = new Map([[CLE_TIRAGE, 5]]);
    expect(oupsTire({ tableau: 'oups', jetDuTest: 33 }, des, CAT)).toEqual({ ...lireLesOups(5, { tableau: 'oups', jetDuTest: 33 }, CAT), jetDuTest: 33 });
    expect(desDOups(porteur, sword, { tableau: 'oups', jetDuTest: 33 }, des, CAT), 'arme ni Bâclée ni Solide : plus aucun dé').toEqual([]);
  });

  it('une demande lue en TABLE ne porte aucun dé : sa table est le seul porteur du sien (#1667)', () => {
    // @ts-expect-error -- `spec` refusé sur le membre table de `DemandeDeCasse`
    const fautive: DemandeDeCasse = { cle: 'salve-table', spec: { n: 1, sides: 10 }, libelle: t('step.salveMisfire', { weapon: 'x' }), lecture: { kind: 'table', tableId: 'artillerie-salve-incident' } };
    expect(fautive.lecture.kind).toBe('table');
  });
});
