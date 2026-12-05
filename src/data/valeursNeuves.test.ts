import { describe, it, expect } from 'vitest';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { parserSousCatalogue } from './schemas/catalogue/references';
import type { Condition } from '../engine/flowCore';
import { CONDITIONS_RESERVEES, conditionSchema } from './schemas/grammaire/mecanique';
import { customStatblockSchema } from './schemas/defs-scenes/communs';
import { blocNeuf, CONDITION_TOUJOURS, emptyStatblock, noeudTestNeuf, recastSousCatalogue } from './valeursNeuves';
import { refusHorsSentinelle } from './schemas/catalogue/valeursNeuves.testkit';
import { sceneFlowSchema } from './schemas/defs-scenes/effets';

const CAT = catalogueDeTest(livreDe(catalogueDuBanc()));

/** Les `kind` de Condition, lus au schéma (un `kind` refusé y est nommé dans son message). */
function kindsDeCondition(): Condition['kind'][] {
  const r = conditionSchema.safeParse({ kind: '__aucun__' });
  if (r.success) throw new Error('conditionSchema accepte un kind inconnu');
  const valeurs = r.error.issues.flatMap((i) => ('options' in i && Array.isArray(i.options) ? i.options : []));
  if (valeurs.length) return valeurs as Condition['kind'][];
  throw new Error(`kinds de Condition illisibles au refus : ${JSON.stringify(r.error.issues)}`);
}

describe('valeurs neuves de l’atelier en donnée (#3059)', () => {
  it('recast : chaque type de Condition hors famille réservée, depuis « Toujours », parse `conditionSchema` hors sentinelle vide', () => {
    const reservees: readonly string[] = CONDITIONS_RESERVEES;
    const kinds = kindsDeCondition().filter((k) => !reservees.includes(k));
    expect(kinds).toContain('flag');
    for (const k of kinds) {
      const c = recastSousCatalogue(CONDITION_TOUJOURS, k, CAT);
      expect(c?.kind, k).toBe(k);
      expect(refusHorsSentinelle(conditionSchema, c, CAT), k).toEqual([]);
    }
  });

  it('une condition « Possède un objet » neuve désigne un objet instanciable du catalogue livré', () => {
    expect(parserSousCatalogue(conditionSchema, recastSousCatalogue(CONDITION_TOUJOURS, 'hasItem', CAT), CAT).success).toBe(true);
  });

  it('emptyStatblock : conforme à `customStatblockSchema`, libellé de la semence sans nom', () => {
    const s = emptyStatblock(undefined, CAT);
    expect(customStatblockSchema.safeParse(s).success).toBe(true);
    expect(s.label).toBe(CAT['semences-de-scene.json'].profil);
    expect(emptyStatblock('Gaspard', CAT).label).toBe('Gaspard');
  });
  it('noeudTestNeuf et blocNeuf : chaque bloc neuf d’un Flow authoré est conforme à `sceneFlowSchema`', () => {
    expect(refusHorsSentinelle(sceneFlowSchema, noeudTestNeuf(), CAT)).toEqual([]);
    for (const k of ['si', 'test', 'choix'] as const) expect(refusHorsSentinelle(sceneFlowSchema, blocNeuf(k), CAT), k).toEqual([]);
  });
});
