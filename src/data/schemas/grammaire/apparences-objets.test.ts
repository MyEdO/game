import { describe, expect, it } from 'vitest';
import { giveTrappingSchema } from '../defs-scenes/variantesDEffet';
import { gameOpSchema } from './mecanique/declarationsRecursives';
import { apparencesAdmissiblesDObjet } from '../catalogue/apparences';
import { entityAppearanceSchema } from './valeurs/apparence';
import { sceneSchema } from '../defs-scenes/scene';
import { validateDataset } from '../validate';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { findTrappingById } from '../../index';
import { parserSousCatalogue } from '../catalogue/references';
import { emptyScene } from '../../../noyau/monde/sceneNeuve';
import { SOURCE_DE_TEST } from '../catalogue/catalogueDeTest.testkit';
import { sortDeTest } from '../../../noyau/sortDeTest.testkit';
import type { SpellData } from '../../index';

const scene = (apparences: Record<string, string>) => ({
  ...emptyScene('scene-test', 2, 2),
  entities: [{ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, appearance: { apparencesObjets: Object.fromEntries(Object.entries(apparences).map(([objet, id]) => [objet, { id }])) } }],
});

describe('apparences d’objets d’auteur : références validées au parse de scène', () => {
  it('ne matérialise aucune table sans choix', () => {
    expect(entityAppearanceSchema.parse({})).not.toHaveProperty('apparencesObjets');
  });

  it('préserve les ids de trapping et d’apparence dans un aller-retour JSON de scène', () => {
    const document = scene({ 'arme-simple': 'hache_naine' });
    const resultat = parserSousCatalogue(sceneSchema, JSON.parse(JSON.stringify(document)), catalogueDuProcessus());
    expect(resultat.success, JSON.stringify(resultat.error?.issues)).toBe(true);
    if (resultat.success) expect(resultat.data).toMatchObject({ entities: document.entities });
  });

  it('refuse une apparence inconnue à la porte de scène', () => {
    const resultat = parserSousCatalogue(sceneSchema, scene({ 'arme-simple': 'apparence-inconnue' }), catalogueDuProcessus());
    expect(resultat.success).toBe(false);
    expect(JSON.stringify(resultat.error?.issues)).toContain('apparence-inconnue');
  });

  it('refuse les apparences connues étrangères à leur objet dans les trois formes d’auteur', () => {
    const refus = [
      parserSousCatalogue(giveTrappingSchema, { type: 'giveTrapping', objet: { id: 'arme-simple' }, appearance: { id: 'cape' } }, catalogueDuProcessus()),
      parserSousCatalogue(gameOpSchema, { op: 'giveTrapping', objet: { id: 'arme-simple' }, appearance: { id: 'cape' } }, catalogueDuProcessus()),
      parserSousCatalogue(sceneSchema, scene({ 'arme-simple': 'cape' }), catalogueDuProcessus()),
    ];
    for (const r of refus) {
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.error.message).toContain('arme-simple');
        expect(r.error.message).toContain('cape');
      }
    }
  });

  it('les trois portes acceptent exactement la liste canonique pour un objet', () => {
    for (const apparence of apparencesAdmissiblesDObjet({ trappingId: 'arme-simple' }, findTrappingById, catalogueDuProcessus())) {
      expect(parserSousCatalogue(giveTrappingSchema, { type: 'giveTrapping', objet: { id: 'arme-simple' }, appearance: { id: apparence.id } }, catalogueDuProcessus()).success).toBe(true);
      expect(parserSousCatalogue(gameOpSchema, { op: 'giveTrapping', objet: { id: 'arme-simple' }, appearance: { id: apparence.id } }, catalogueDuProcessus()).success).toBe(true);
      expect(parserSousCatalogue(entityAppearanceSchema, { apparencesObjets: { 'arme-simple': { id: apparence.id } } }, catalogueDuProcessus()).success).toBe(true);
    }
  });

  it('un custom sans identité de catalogue n’admet aucune apparence', () => {
    for (const [schema, discriminant] of [[giveTrappingSchema, { type: 'giveTrapping' }], [gameOpSchema, { op: 'giveTrapping' }]] as const) {
      expect(parserSousCatalogue(schema, { ...discriminant, custom: 'Souvenir' }, catalogueDuProcessus()).success).toBe(true);
      const refus = parserSousCatalogue(schema, { ...discriminant, custom: 'Souvenir', appearance: { id: 'cape' } }, catalogueDuProcessus());
      expect(refus.success).toBe(false);
      if (!refus.success) expect(refus.error.message).toContain('custom');
    }
  });

  it('refuse une clé inconnue sur EntityAppearance', () => {
    expect(entityAppearanceSchema.safeParse({ champInconnu: {} }).success).toBe(false);
  });
});

describe('un catalogue désigne la portée des objets de la campagne sans l’ouvrir : l’objet vaut le catalogue seul', () => {
  const FANTOME = 'objet-fantome';
  const REFUS = `« ${FANTOME} » est absent du catalogue des objets (trappings.json).`;

  it('spells.json : une GameOp `giveTrapping` vers un objet absent du catalogue est refusée', () => {
    const effects = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'giveTrapping', objet: { id: FANTOME } }] } } as SpellData['effects'];
    expect(validateDataset('spells.json', [sortDeTest('sort-qui-donne', { effects })], catalogueDuProcessus())).toContain(REFUS);
  });

  it('presets-de-personnage.json : une clé `apparencesObjets` absente du catalogue est refusée', () => {
    const preset = { id: 'preset-de-test', type: 'presets-de-personnage', label: 'Préréglage de test', source: SOURCE_DE_TEST, race: { id: 'humain' }, sex: 'M', apparencesObjets: { [FANTOME]: { id: 'epee' } } };
    expect(validateDataset('presets-de-personnage.json', [preset], catalogueDuProcessus())).toContain(REFUS);
  });

  it('creatures.json : une clé `appearance.apparencesObjets` absente du catalogue est refusée', () => {
    const creature = {
      id: 'creature-de-test', type: 'creatures', label: 'Créature de test', titre: null, folder: 'Essais', char: {}, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
      source: SOURCE_DE_TEST, appearance: { apparencesObjets: { [FANTOME]: { id: 'epee' } } },
    };
    expect(validateDataset('creatures.json', [creature], catalogueDuProcessus())).toContain(REFUS);
  });
});
