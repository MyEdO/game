import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { poserLesReglesDuRoguelite } from '../noyau';
import { charger, nouvellePartie, sauver } from './index';
import { couronnes, poserLaBourse } from './bourse.testkit';

beforeAll(() => poserLesReglesDuRoguelite());
afterEach(() => { vi.unstubAllGlobals(); });

/** Le stockage du navigateur, tenant la sauvegarde `brut` s'il y en a une. */
function stockage(brut?: unknown) {
  const m = new Map(brut === undefined ? [] : [['grisefosse-v1', JSON.stringify(brut)]]);
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } });
}

describe('la sauvegarde du navigateur (#5219)', () => {
  it('une partie de la version 6 se sauve et se recharge, la bourse de chaque héros comprise', () => {
    const e = nouvellePartie(7);
    poserLaBourse(e, 30, [e.roster[0]]);
    stockage();
    sauver(e);
    const relue = charger()!;
    expect(relue.version).toBe(6);
    expect(relue.roster.map((h) => [h.c.id, couronnes([h])])).toEqual(e.roster.map((h) => [h.c.id, couronnes([h])]));
    expect(relue).toEqual(e);
  });

  it('une sauvegarde d’une autre version est refusée, jamais migrée', () => {
    const { version: _v, ...reste } = nouvellePartie(7);
    stockage({ ...reste, version: 5, or: 100 });
    expect(charger()).toBeNull();
  });
});
