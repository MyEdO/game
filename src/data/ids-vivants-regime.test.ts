import { describe, it, expect, afterEach } from 'vitest';
import { props, skills, domains, traits, refEstVolumique, type PropData, type SkillData, type DomainData, type TraitData } from './index';
import { datasetObject, setDataset, setObjectDataset } from './overrides';
import { idDe, lecturesDesIds, refOuSpec } from './schemas/grammaire/ref';
import { catalogueDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import { idDeFixture } from './idDeFixture.testkit';
import { idsDeLEspaceSous, refusDeSpec, specAuCatalogue } from './schemas/catalogue/ids';
import { entreeOuverte } from './schemas/catalogue/marqueurs';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { lecturesDuProcessus, poserRegimeVivant } from './lecturesDuProcessus';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { sceneEntitySchema } from './schemas/defs-scenes/scene';

/**
 * RÉGIME VIVANT DES IDS (#1897, #1463) — tout espace de noms d'un fichier qui porte une clé de
 * dataset se lit sur la RACINE VIVANTE de ce fichier (`RACINES_VIVANTES`, `data/overrides.ts`), qu'il
 * ait une route d'édition au Codex ou non (`props.json` est `edit: none` : aucun écran ne l'écrit),
 * niché ou non. Chaque cas LIT d'abord (le mémo de `data/overrides.ts` se remplit), ÉCRIT au seam, puis
 * relit : un mémo qui ignorerait la version servirait l'ancien monde.
 */

const DECORS_LIVRES: PropData[] = [...props];
const COMPETENCES_LIVREES: SkillData[] = [...skills];
const DOMAINES_LIVRES: DomainData[] = [...domains];
const TRAITS_LIVRES: TraitData[] = [...traits];
const TAILLES_LIVREES = structuredClone(datasetObject('sizes'));
afterEach(() => {
  setDataset('props', DECORS_LIVRES);
  setDataset('skills', COMPETENCES_LIVREES);
  setDataset('domains', DOMAINES_LIVRES);
  setDataset('traits', TRAITS_LIVRES);
  setObjectDataset('sizes', structuredClone(TAILLES_LIVREES));
});

const entite = (ref: string, facing?: string) => ({ id: 'p-1', kind: 'prop', decor: { id: ref }, pos: { x: 1, y: 1 }, ...(facing ? { facing } : {}) });

describe('régime vivant — `props.json` sans route d’édition', () => {
  it('un décor posé par `setDataset` est accepté par `idDe(\'prop\')` et par le schéma d’entité', () => {
    const base = props.find((p) => p.id === 'tonneau')!;
    const noeud = idDe('prop');
    expect(parserSousCatalogue(noeud, 'decor-neuf', catalogueDuProcessus()).success).toBe(false);
    setDataset('props', [...DECORS_LIVRES, { ...base, id: 'decor-neuf', label: 'Décor neuf' }]);
    expect(parserSousCatalogue(noeud, 'decor-neuf', catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(sceneEntitySchema, entite('decor-neuf'), catalogueDuProcessus()).success).toBe(true);
  });

  it('un décor posé par `setDataset` porte aussitôt sa recette : son cap diagonal est refusé', () => {
    const base = props.find((p) => p.id === 'tonneau')!;
    expect(refEstVolumique('decor-neuf')).toBe(false);
    setDataset('props', [...DECORS_LIVRES, { ...base, id: 'decor-neuf', label: 'Décor neuf' }]);
    expect(refEstVolumique('decor-neuf')).toBe(true);
    expect(parserSousCatalogue(sceneEntitySchema, entite('decor-neuf', 'E'), catalogueDuProcessus()).success).toBe(true);
    const verdict = parserSousCatalogue(sceneEntitySchema, entite('decor-neuf', 'NE'), catalogueDuProcessus());
    expect(verdict.success).toBe(false);
    expect(verdict.error?.issues.map((i) => i.message).join('\n')).toMatch(/cap cardinal/);
  });
});

describe('régime vivant — l’admission d’une spécialisation suit l’ENTRÉE éditée au Codex, sans `npm run gen`', () => {
  const ouverte = skills.find((s) => s.specsOpen === true && !!s.specs?.length)!;
  const fermee = skills.find((s) => !s.specsOpen && !s.specsSource && !!s.specs?.length)!;

  it('décocher « Spécialisation ouverte » (la case générique écrit `specsOpen: false`) FERME l’entrée', () => {
    expect(entreeOuverte('skill', ouverte.id, catalogueDuProcessus())).toBe(true);
    expect(refusDeSpec('skill', ouverte.id, 'texte-libre', catalogueDuProcessus())).toBeNull();
    setDataset('skills', COMPETENCES_LIVREES.map((s) => (s.id === ouverte.id ? { ...s, specsOpen: false } : s)));
    expect(entreeOuverte('skill', ouverte.id, catalogueDuProcessus())).toBe(false);
    expect(refusDeSpec('skill', ouverte.id, 'texte-libre', catalogueDuProcessus())).toBe('horsCatalogue');
  });

  it('cocher « Spécialisation ouverte » OUVRE une entrée fermée', () => {
    expect(refusDeSpec('skill', fermee.id, 'texte-libre', catalogueDuProcessus())).toBe('horsCatalogue');
    setDataset('skills', COMPETENCES_LIVREES.map((s) => (s.id === fermee.id ? { ...s, specsOpen: true } : s)));
    expect(refusDeSpec('skill', fermee.id, 'texte-libre', catalogueDuProcessus())).toBeNull();
  });

  it('une spécialisation ajoutée à `specs[]` d’une entrée fermée est admise aussitôt', () => {
    expect(refusDeSpec('skill', fermee.id, 'spec-neuve', catalogueDuProcessus())).toBe('horsCatalogue');
    setDataset('skills', COMPETENCES_LIVREES.map((s) => (s.id === fermee.id ? { ...s, specs: [...s.specs!, { id: 'spec-neuve', label: 'Spec neuve' }] } : s)));
    expect(refusDeSpec('skill', fermee.id, 'spec-neuve', catalogueDuProcessus())).toBeNull();
  });

  it('un domaine créé est admis aussitôt dans l’univers d’une entrée à `specsSource` (Focalisation)', () => {
    expect(refusDeSpec('skill', 'focalisation', 'domaine-neuf', catalogueDuProcessus())).toBe('horsCatalogue');
    setDataset('domains', [...DOMAINES_LIVRES, { ...DOMAINES_LIVRES[0], id: 'domaine-neuf', label: 'Domaine neuf' }]);
    expect(refusDeSpec('skill', 'focalisation', 'domaine-neuf', catalogueDuProcessus())).toBeNull();
  });
});

describe('catalogue du processus — un Trait édité au seam se juge aussitôt sous `catalogueDuProcessus()` (#5070, G1)', () => {
  const ouvert = traits.find((t) => t.specsOpen === true && !!t.specsSource)!;

  it('décocher « Spécialisation ouverte » d’un Trait FERME l’entrée : `entreeOuverte`, le `refusDeSpec` de `lecturesDuProcessus()` et le parse sous `catalogueDuProcessus()` changent aussitôt', () => {
    const libre = { id: ouvert.id, spec: 'texte-libre' };
    expect(entreeOuverte('trait', ouvert.id, catalogueDuProcessus())).toBe(true);
    expect(lecturesDuProcessus().refusDeSpec('trait', ouvert.id, 'texte-libre')).toBeNull();
    expect(parserSousCatalogue(refOuSpec('trait'), libre, catalogueDuProcessus()).success).toBe(true);
    setDataset('traits', TRAITS_LIVRES.map((t) => (t.id === ouvert.id ? { ...t, specsOpen: false } : t)));
    expect(entreeOuverte('trait', ouvert.id, catalogueDuProcessus())).toBe(false);
    expect(lecturesDuProcessus().refusDeSpec('trait', ouvert.id, 'texte-libre'), 'lu sous le catalogue du processus recomposé').toBe('horsCatalogue');
    expect(parserSousCatalogue(refOuSpec('trait'), libre, catalogueDuProcessus()).success, 'sous le catalogue du processus recomposé').toBe(false);
  });

  it('les lectures liées à une même lecture d’ids suivent chacune leur catalogue : le mémo se clé par la lecture ET le catalogue', () => {
    const lire = () => undefined;
    const trait = (specsOpen: boolean) => catalogueDeTest({ 'traits.json': [{ id: 'trait-de-la-fixture-g1', type: 'traits', label: 'Trait de la fixture G1', ...(specsOpen ? { specsOpen } : {}), source: { book: idDeFixture('book', 'livre-de-la-fixture-g1'), page: 1 } }] });
    expect(lecturesDesIds(lire, trait(true)).estSpecialisable('trait', 'trait-de-la-fixture-g1')).toBe(true);
    expect(lecturesDesIds(lire, trait(false)).estSpecialisable('trait', 'trait-de-la-fixture-g1')).toBe(false);
  });
});

describe('régime vivant — un arbre posé à deux éléments de même clé se lit au premier, sans lever', () => {
  it('`[art].specs` d’une compétence en double : l’espace et l’admission lisent la première', () => {
    const art = skills.find((s) => s.id === 'art')!;
    const specs = [...idsDeLEspaceSous('skills.json#[art].specs', catalogueDuProcessus())!];
    setDataset('skills', [...COMPETENCES_LIVREES, { ...art, specs: [{ id: 'spec-du-double', label: 'Spec du double' }] }]);
    expect([...idsDeLEspaceSous('skills.json#[art].specs', catalogueDuProcessus())!]).toEqual(specs);
    expect(refusDeSpec('skill', 'art', specs[0], catalogueDuProcessus())).toBeNull();
    expect(refusDeSpec('skill', 'art', 'spec-du-double', catalogueDuProcessus())).toBe('horsCatalogue');
  });
});

describe('régime vivant — un espace NICHÉ se lit sur la racine vivante de son fichier (#1463)', () => {
  it('une clé posée dans `sizes.json#rangedMod` par `setObjectDataset` entre aussitôt dans l’espace et au catalogue d’une entrée à `specsSource: sizes`', () => {
    const porteur = traits.find((t) => t.specsSource === 'sizes')!.id;
    expect(idsDeLEspaceSous('sizes.json#rangedMod', catalogueDuProcessus())?.has('colossale')).toBe(false);
    expect(specAuCatalogue('trait', porteur, 'colossale', catalogueDuProcessus())).toBe(false);
    setObjectDataset('sizes', { ...structuredClone(TAILLES_LIVREES), rangedMod: Object.assign(structuredClone(TAILLES_LIVREES.rangedMod), { colossale: 80 }) });
    expect(idsDeLEspaceSous('sizes.json#rangedMod', catalogueDuProcessus())?.has('colossale')).toBe(true);
    expect(specAuCatalogue('trait', porteur, 'colossale', catalogueDuProcessus())).toBe(true);
  });
});

describe('régime vivant — reposé par un test', () => {
  it('un régime posé se lit aussitôt par `lecturesDuProcessus()`, et le régime reposé reprend la main', () => {
    const lu = () => lecturesDuProcessus().idsDe('etat').has('etat-synthetique');
    expect(lu()).toBe(false);
    const vrai = poserRegimeVivant(undefined)!;
    poserRegimeVivant((cle) => (cle === 'etats.json' ? new Set([...vrai(cle)!, 'etat-synthetique']) : vrai(cle)));
    try {
      expect(lu()).toBe(true);
    } finally {
      poserRegimeVivant(vrai);
    }
    expect(lu()).toBe(false);
  });
});
