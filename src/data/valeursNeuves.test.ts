import { describe, it, expect } from 'vitest';
import { resolution } from '../engine/resolution.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX } from './schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE, terrainDeTest } from '../noyau/monde/sceneCatalogue.testkit';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { CONDITIONS_RESERVEES } from './schemas/grammaire/mecanique/regimes';
import { conditionSchema, type Condition } from './schemas/grammaire/mecanique/conditions';
import { customStatblockSchema } from './schemas/defs-scenes/communs';
import { blocNeuf, noeudTestNeuf, recastSousCatalogue as recastHistoriqueSousCatalogue } from './valeursNeuves';
import { CONDITION_TOUJOURS, emptyStatblock, recastSousCatalogue } from './schemas/catalogue/valeursNeuves';
import { CLASSE_DE_L_ATELIER, CROISSANCE_DE_L_ATELIER, OBJET_DE_L_ATELIER, refusHorsSentinelle } from './schemas/catalogue/valeursNeuves.testkit';
import { sceneFlowSchema } from './schemas/defs-scenes/effets';

const VIDE = catalogueDeTest({});
const source = { book: 'livre-de-l-atelier-de-test', page: 1 };
const CAT = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'semences-de-scene.json': LIVRE_DE_SCENE['semences-de-scene.json'],
  'trappings.json': [OBJET_DE_L_ATELIER],
  'damage-types.json': [{ id: 'type-de-l-atelier', type: 'damage-types', label: 'Type de l’atelier', source }],
  'classes.json': [CLASSE_DE_L_ATELIER],
  'groups.json': [{ id: 'groupe-de-l-atelier', type: 'groups', label: 'Groupe de l’atelier' }],
  'actions.json': [{
    id: 'desarmer', type: 'actions', label: 'Action du banc', icon: 'melee/au-contact', surface: 'situation', gate: ['desarmer-connu', 'action-libre-hors-frenesie', 'adversaire-a-desarmer'],
    run: 'tenterDeDesarmer', coutAction: 'action', source, rendu: null,
  }],
  'activities.json': [{
    id: 'garde-de-l-atelier', type: 'activities', label: 'Garde de l’atelier', icon: 'navigation/activite', contexts: [],
    resolution: resolution({ skill: { id: 'athletisme' }, difficulty: 'intermediaire' }), source,
  }],
  'contacts.json': [{
    id: 'contact-de-l-atelier', type: 'contacts', label: 'Contact de l’atelier', statut: { tier: 'bronze', standing: 1 },
    profil: { id: 'profil-de-l-atelier' }, evenementDInterlude: { table: { id: 'table-de-l-atelier' } }, source,
  }] as never,
  'factions.json': [{
    id: idDeFixtureSousCatalogue('faction', 'faction-du-banc-de-l-atelier', undefined, VIDE),
    type: 'factions', label: 'Faction du banc', source,
  }],
  'lieux-services.json': [{ id: 'atelier-de-test', type: 'lieux-services', label: 'Atelier du banc' }],
  'croissances.json': [CROISSANCE_DE_L_ATELIER],
  'jauges.json': [{
    id: 'jauge-de-l-atelier', type: 'jauges', label: 'Jauge de l’atelier', porteur: 'campagne', base: 0, facteurs: [], source,
    paliers: [{ id: 'palier-de-l-atelier', label: 'Palier de l’atelier', min: null, max: null }],
  }],
  'terrains.json': [terrainDeTest('sol-de-l-atelier')],
  'milieux.json': [{ id: 'milieu-de-l-atelier', type: 'milieux', label: 'Milieu de l’atelier', source }],
  'astres.json': [{ id: 'astre-de-l-atelier', type: 'astres', label: 'Astre de l’atelier', source, deNuit: true }],
  'arcane-phenomena.json': {
    id: 'arcane-phenomena', label: 'Lieu de l’atelier', type: 'arcane-phenomena', windSaturationEffects: [], tables: [], saturationLevels: [],
    phenomena: [{ id: 'phenomene-de-l-atelier', label: 'Phénomène de l’atelier', kind: 'nexus', source, testMods: [] }],
  },
  'qualities.json': [{ id: 'qualite-de-l-atelier', type: 'qualities', label: 'Qualité de l’atelier', polarite: 'atout', subType: 'arme', source }],
  'traits.json': [{ id: 'trait-de-l-atelier', type: 'traits', label: 'Trait de l’atelier', desc: 'Trait du banc.', source }],
  'spells.json': [{
    id: 'sort-de-l-atelier', type: 'spells', label: 'Sort de l’atelier', famille: 'mineure', ecole: 'Magie mineure', subType: null, cn: null,
    range: null, target: null, duration: null, desc: 'Sort du banc.', source,
  }],
});

/** Les `kind` de Condition, lus au schéma (un `kind` refusé y est nommé dans son message). */
function kindsDeCondition(): Condition['kind'][] {
  const r = conditionSchema.safeParse({ kind: '__aucun__' });
  if (r.success) throw new Error('conditionSchema accepte un kind inconnu');
  const valeurs = r.error.issues.flatMap((i) => ('options' in i && Array.isArray(i.options) ? i.options : []));
  if (valeurs.length) return valeurs as Condition['kind'][];
  throw new Error(`kinds de Condition illisibles au refus : ${JSON.stringify(r.error.issues)}`);
}

describe('valeurs neuves de l’atelier en donnée (#3059)', () => {
  it('la façade historique réexporte la même conversion sous catalogue', () => {
    expect(recastHistoriqueSousCatalogue).toBe(recastSousCatalogue);
  });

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

  it('une condition « Possède un objet » neuve désigne l’objet instanciable de son catalogue', () => {
    const c = recastSousCatalogue(CONDITION_TOUJOURS, 'hasItem', CAT);
    expect(c).toEqual({ kind: 'hasItem', objet: { id: OBJET_DE_L_ATELIER.id } });
    expect(parserSousCatalogue(conditionSchema, c, CAT).success).toBe(true);
    expect(recastSousCatalogue(CONDITION_TOUJOURS, 'hasItem', VIDE)).toEqual({ kind: 'hasItem', objet: { id: '' } });
  });

  it('emptyStatblock : conforme à `customStatblockSchema`, libellé de la semence sans nom', () => {
    const s = emptyStatblock(undefined, CAT);
    expect(customStatblockSchema.safeParse(s).success).toBe(true);
    expect(s.label).toBe(CAT['semences-de-scene.json'].profil);
    expect(emptyStatblock('Gaspard', CAT).label).toBe('Gaspard');
    expect(emptyStatblock('', CAT).label).toBe('');
    expect(emptyStatblock(undefined, VIDE).label).toBe('');
    expect(emptyStatblock('Gaspard', VIDE).label).toBe('Gaspard');
  });
  it('noeudTestNeuf et blocNeuf : chaque bloc neuf d’un Flow authoré est conforme à `sceneFlowSchema`', () => {
    expect(refusHorsSentinelle(sceneFlowSchema, noeudTestNeuf(), CAT)).toEqual([]);
    for (const k of ['si', 'test', 'choix'] as const) expect(refusHorsSentinelle(sceneFlowSchema, blocNeuf(k), CAT), k).toEqual([]);
  });
});
