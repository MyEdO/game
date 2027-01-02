import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { specLabel } from '../data/schemas/catalogue/libelles';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { specPoolOf } from '../data';
import { specAuCatalogue, specCatalogOf } from '../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { wildcardSpecs } from './careerSlots';
import { createHero } from './character';
import { adresseDeCreation } from './adresseDeCreation';
import { testValue } from './skills';
import type { Combatant, SkillInstance } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';

/**
 * #1342 L3 — CATALOGUE ⊇ POOL sur les `specs[]` inline. Une entrée `pool: false` est au catalogue
 * (résolution d'un id, `testValue` par spec, round-trip libellé→id, écran de référence) et n'est PAS
 * proposée d'office par le créateur/l'avancement (`LDB 09 l.40`).
 *
 * Étalon nominatif : `savoir/ostermark`, employée par des statblocs, par aucune ligne de carrière ni d'espèce.
 */
const HORS_POOL = { skillId: 'savoir', specId: 'ostermark', label: 'Ostermark' };

const hero = (skills: { id: string; advances: number; spec?: string }[]): Combatant =>
  combattantDeTest({
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    conditions: [], skills: skills.map((s) => ({ ...s, characteristic: 'intelligence' }) as SkillInstance),
  });

describe('#1342 L3 — spécialisation hors pool : valide partout, jamais proposée', () => {
  const savoir = entreeDe('skills', HORS_POOL.skillId, catalogueDuProcessus())!;

  it('la donnée porte le marqueur et sa source', () => {
    const entry = savoir.specs!.find((e) => e.id === HORS_POOL.specId)!;
    expect(entry.pool).toBe(false);
    expect(entry.source?.book).toBeTruthy();
    expect(specLabel('skills', savoir.id, HORS_POOL.specId, catalogueDuProcessus())).toBe(HORS_POOL.label);
  });

  it('CATALOGUE : l\'id y est désigné, et le catalogue de référence (Codex/éditeur) l\'imprime', () => {
    expect(specAuCatalogue('skill', savoir.id, HORS_POOL.specId, catalogueDuProcessus())).toBe(true);
    expect(specCatalogOf(savoir, catalogueDuProcessus())).toContain(HORS_POOL.specId);
  });

  it('POOL : ni `specPoolOf`, ni le joker « (Au choix) » du créateur/avancement ne la proposent', () => {
    expect(specPoolOf(savoir)).not.toContain(HORS_POOL.specId);
    expect(wildcardSpecs({ optionId: savoir.id }, 'skill')).not.toContain(HORS_POOL.specId);
    expect(wildcardSpecs({ optionId: savoir.id }, 'skill').length).toBeGreaterThan(0); // le pool existe, il est juste amputé de l'entrée
  });

  it('`testValue` calcule la spécialisation hors pool comme n\'importe quelle autre', () => {
    const c = hero([{ id: HORS_POOL.skillId, spec: HORS_POOL.specId, advances: 12 }]);
    expect(testValue(c, { skill: { id: HORS_POOL.skillId, spec: HORS_POOL.specId } })).toBe(52);
  });

  it('un héros créé sur « Savoir (Ostermark) » stocke l\'id de la spécialisation', () => {
    const h = createHero({ idNeuf: idsDeTest,
      speciesId: 'humains-reiklander', careerId: 'erudit', label: 'É', seed: 7,
      specChoices: { [adresseDeCreation.carriereCompetence(7)]: HORS_POOL.specId }, // erudit : « Savoir (Au choix) »
    });
    const inst = h.skills.filter((s) => s.id === HORS_POOL.skillId);
    expect(inst.map((s) => s.spec)).toContain(HORS_POOL.specId);
    expect(inst.map((s) => s.spec)).not.toContain(HORS_POOL.label);
  });
});
