/** Ce qu'une écriture d'auteur crédite, sur des programmes virtuels. MyEdO/game#841 */
import { describe, it, expect } from 'vitest';
import { ALLER_RETOUR, type EcritureJouee, auditerLEditabilite, orphanFields, RACINES } from '../scripts/guards/lib/editabiliteDesChamps.mjs';
import { virtualProgram, VIRTUAL_ROOT } from '../scripts/guards/lib/tsProgram.mjs';
import { ids, sessionQuiEdite } from './sceneFieldEditability.testkit';

describe('#841 — ce qu’une écriture crédite, sur des programmes virtuels', () => {
  it('un champ de position scalaire exige son entrée de liste, de tuple ou de record', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': 'export interface Scene { label: string; noms: string[]; poids: Record<string, number>; couple: [string, number] }',
    });
    const avant = { label: 'avant', noms: ['un', 'deux'], poids: { nord: 3 }, couple: ['ouest', 2] };
    const audit = (ecrituresJouees: EcritureJouee[]) => {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees });
      return rows.filter((r) => r.authors.includes(ALLER_RETOUR)).map((r) => r.id).sort();
    };
    try {
      const apres = { ...avant, label: 'après', noms: ['deux', 'un'], poids: { nord: 4 } };
      expect(audit([
        { avant, apres, chemin: ['label'], valeur: apres.label, saisie: 'saisieTexte' },
        { avant, apres, chemin: ['noms'], valeur: apres.noms, saisie: 'bouton', mouvement: { geste: 'monter', chemin: ['noms', 1] } },
      ])).toEqual(['Scene.label', 'Scene.noms']);
      expect(audit([
        { avant, apres: { ...avant, noms: ['neuf', ...avant.noms] }, chemin: ['noms', 0], valeur: 'neuf',
          saisie: 'saisieChoix', mouvement: { geste: 'inserer', chemin: ['noms', 0] } },
        { avant, apres: { ...avant, poids: { nord: 4 } }, chemin: ['poids', 'nord'], valeur: 4, saisie: 'saisieNombre' },
        { avant, apres: { ...avant, couple: ['est', 2] }, chemin: ['couple', 0], valeur: 'est', saisie: 'saisieTexte' },
      ])).toEqual(['Scene.couple[0]', 'Scene.noms[]', 'Scene.poids{}']);
      expect(audit([
        { avant, apres: { ...avant, poids: { ...avant.poids, sud: 1 } }, chemin: ['poids', 'sud'], valeur: 1, saisie: 'saisieNombre' },
      ])).toEqual(['Scene.poids{}']);
    } finally { program.dispose(); }
  });

  it('distingue les champs homonymes anonymes à travers une union imbriquée à présence et à littéraux numériques', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': 'export interface Scene { cadre: { note: "autre"; valeur: { n: number } } | { valeur: { phase: 1; n: number } | { phase: 2; n: number } | { phase: 3; n: number } } }',
    });
    const avant = { cadre: { valeur: { phase: 3, n: 0 } } };
    const apres = { cadre: { valeur: { phase: 3, n: 1 } } };
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant, apres, chemin: ['cadre', 'valeur', 'n'], valeur: 1, saisie: 'saisieNombre' },
      ] });
      expect(rows.filter((r) => r.field === 'n')).toHaveLength(4);
      const credites = rows.filter((r) => r.authors.includes(ALLER_RETOUR)).map((r) => r.id);
      expect(credites).toEqual(['Scene.cadre.valeur<note=absent><phase=3>.n']);
    } finally { program.dispose(); }
  });

  it('un scalaire direct dans la variante qui vient d’être remplacée attend son propre contrôle', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': 'export interface A { sorte: "a"; n: number } export interface B { sorte: "b"; n: number } export interface Scene { v: A | B }',
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant: { v: { sorte: 'a', n: 0 } }, apres: { v: { sorte: 'b', n: 1 } }, chemin: ['v', 'n'], valeur: 1, saisie: 'saisieNombre' },
      ] });
      expect(rows.filter((r) => r.authors.length)).toEqual([]);
    } finally { program.dispose(); }
  });

  it('une écriture statiquement atteinte ne crédite que la branche booléenne qu’elle produit', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': 'export interface Oui { actif: true; n: number } export interface Non { actif: false; n: number } export interface Scene { variante: Oui | Non }',
      'src/noyau/edition/gestes.ts': "import type { Scene } from '../monde/scene'; export function editer(n: number): Scene { return { variante: { actif: true, n } }; }",
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(rows.filter((r) => r.authors.length).map((r) => r.id).sort()).toEqual(['Oui.actif', 'Oui.n', 'Scene.variante']);
    } finally { program.dispose(); }
  });

  it('une union ambiguë prouve seulement les déclarations communes et les valeurs départagent les types compatibles', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': [
        'export interface Commun { partage: number }',
        'export interface A extends Commun { sorte?: "a"; n: number }',
        'export interface B extends Commun { sorte?: "b"; n: number }',
        'export interface C { sorte: "a" | "aa"; n: number }',
        'export interface D { sorte: "b" | "bb"; n: number }',
        'export interface E { n: number } export interface F { n: string }',
        'export interface G { sorte: "a"; n: number } export interface H { sorte: "b"; n: number }',
        'export interface Scene { option: A | B; finie: C | D; scalaire: E | F; mixte: G | H | string }',
      ].join('\n'),
    });
    const avant = { option: { partage: 0, n: 0 }, finie: { sorte: 'bb', n: 0 }, scalaire: { n: 'avant' }, mixte: { sorte: 'b', n: 0 } };
    const apres = { option: { partage: 1, n: 1 }, finie: { sorte: 'bb', n: 1 }, scalaire: { n: 'après' }, mixte: { sorte: 'b', n: 1 } };
    const jouer = (cle: keyof typeof avant, champ: string, valeur: unknown): EcritureJouee => ({
      avant, apres: { ...avant, [cle]: apres[cle] }, chemin: [cle, champ], valeur, saisie: 'saisieChoix',
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        jouer('option', 'n', 1), jouer('option', 'partage', 1), jouer('finie', 'n', 1), jouer('scalaire', 'n', 'après'), jouer('mixte', 'n', 1),
      ] });
      expect(rows.filter((r) => r.authors.includes(ALLER_RETOUR)).map((r) => r.id).sort()).toEqual(['A.partage', 'D.n', 'F.n', 'H.n']);
      expect(rows.find((r) => r.field === 'partage')?.at).toBe('src/noyau/monde/scene.ts:1');
    } finally { program.dispose(); }
  });

  it('une valeur statique apporte à chaque branche les seules propriétés qu’elle porte', () => {
    const programme = (valeur: string) => virtualProgram({
      'src/noyau/monde/scene.ts': [
        'export interface A { kind: "a"; p: number } export interface B { kind: "b"; p?: number; q: number }',
        'export interface Oui { sorte: "oui"; n: number } export interface Non { sorte: "non"; n: number }',
        'export interface Scene { v: A | B; mixte: Oui | Non | string }',
      ].join('\n'),
      'src/noyau/edition/gestes.ts': [
        "import type { Scene } from '../monde/scene';",
        'type Source = { kind: "a"; p: number } | { kind: "b"; q: number };',
        'export function editer(raw: Source, n: number): Scene { return { v: ' + valeur + ', mixte: { sorte: "non", n } }; }',
      ].join('\n'),
    });
    for (const valeur of ['raw', '{ ...raw }']) {
      const program = programme(valeur);
      try {
        const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
        expect(rows.filter((r) => r.authors.length && ['p', 'q', 'n'].includes(r.field)).map((r) => r.id).sort()).toEqual([
          'A.p', 'B.q', 'Non.n',
        ]);
      } finally { program.dispose(); }
    }
  });

  it('une propriété PRODUITE PAR UNE FABRIQUE est le champ de son TYPE produit : deux produits d’un même type sont un champ, deux de types distincts en sont deux', () => {
    // `objetDeRef` (`grammaire/ref.ts`) : UNE déclaration `id` pour chaque référence qu'il construit ; `ref(0)` et `ref(1)`
    // produisent le même type, `ref('')` un autre.
    const program = virtualProgram({
      'src/data/schemas/grammaire/ref.ts': `declare function forme<T>(shape: T): { readonly sortie: T };
export function ref<F>(feuille: F) { return forme({ id: feuille }); }\n`,
      'src/data/schemas/defs-scenes/scene.ts': `import { ref } from '../grammaire/ref';
declare function forme<T>(shape: T): { readonly sortie: T };
export const sceneSchema = forme({ id: '', arme: ref(0).sortie, bouclier: ref(1).sortie, embleme: ref('').sortie });\n`,
      'src/noyau/monde/scene.ts': `import type { sceneSchema } from '../../data/schemas/defs-scenes/scene';
export type Scene = (typeof sceneSchema)['sortie'];\n`,
    });
    const doc = (arme: number) => ({ id: 's', arme: { id: arme }, bouclier: { id: 0 }, embleme: { id: 'e' } });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant: doc(0), apres: doc(1), chemin: ['arme', 'id'], valeur: 1, saisie: 'saisieNombre' },
      ] });
      expect(rows.filter((r) => r.id.endsWith('.id') && r.id !== 'Scene.id').map((r) => [r.id, r.authors])).toEqual([
        ['Scene.arme.id', [ALLER_RETOUR]],
        ['Scene.embleme.id', []],
      ]);
    } finally { program.dispose(); }
  });

  it('une propriété HÉRITÉE est le champ de sa déclaration : l’écriture par le type dérivé crédite le champ du type de base', () => {
    // `RefASpecialisation extends RefDesignee` (`grammaire/ref.ts`) : `id` est déclaré une fois, par `RefDesignee`.
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Base { id: string }
export interface Derivee extends Base { n?: number }
export interface Scene { id: string; a: Base; b: Derivee }\n`,
    });
    const doc = (id: string) => ({ id: 's', a: { id: 'a' }, b: { id } });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant: doc('b'), apres: doc('c'), chemin: ['b', 'id'], valeur: 'c', saisie: 'saisieTexte' },
      ] });
      expect(rows.filter((r) => r.id.endsWith('.id') && r.id !== 'Scene.id').map((r) => [r.id, r.authors])).toEqual([['Base.id', [ALLER_RETOUR]]]);
    } finally { program.dispose(); }
  });

  it('NON VACANTE (c) : à travers `Array.map`, seule l’annotation de la COLLECTION crédite — pas un homonyme', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface SceneEffectZone { id: string; tiles: number[] }
export interface Scene { id: string; effectZones: SceneEffectZone[]; layers: SceneEffectZone[] }\n`,
      // (a) annotation de collection, (b) type de retour annoté, (c) `push` dans un tableau annoté,
      // (d) `map` imbriqué — les quatre formes réelles du dépôt.
      'src/noyau/edition/Zonage.ts': `import type { Scene, SceneEffectZone } from '../monde/scene';
declare const blocs: { key: string; cells: number[]; sous: { key: string; cells: number[] }[] }[];
declare function setScene(s: Scene): void;

export const zoner = (s: Scene): Scene => {
  const zones: SceneEffectZone[] = blocs.map((b) => ({ id: b.key, tiles: b.cells }));
  setScene({ ...s, effectZones: zones });
  return s;
};

function calques(): SceneEffectZone[][] {
  return blocs.map((b) => b.sous.map((c) => ({ id: c.key, tiles: c.cells })));
}

export const empiler = (s: Scene): Scene => {
  const layers: SceneEffectZone[] = [];
  for (const groupe of calques()) layers.push(...groupe);
  layers.push({ id: 'socle', tiles: [] });
  return { ...s, layers, id: s.id };
};\n`,
      // Même forme de littéral, même dossier, même `Array.map` — mais l'annotation désigne un type
      // ÉTRANGER qui partage `id` et `tiles`. Aucun crédit ne doit lui être attribué.
      'src/noyau/edition/Calque.ts': `interface RegionDeCalque { id: string; tiles: number[] }
declare const blocs: { key: string; cells: number[] }[];
declare function tracer(regions: RegionDeCalque[]): void;
export const tracerCalque = () => {
  const regions: RegionDeCalque[] = blocs.map((b) => ({ id: b.key, tiles: b.cells }));
  tracer(regions);
};\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/Zonage': ['zoner', 'empiler'], 'src/noyau/edition/Calque': ['tracerCalque'] }),
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(ids(orphanFields(rows)), 'assembler les cases ne prouve pas une écriture au rang').toEqual(['SceneEffectZone.tiles[]']);
      for (const id of ['SceneEffectZone.id', 'SceneEffectZone.tiles']) {
        expect(rows.find((r) => r.id === id)?.authors, id).toEqual(['src/noyau/edition/Zonage.ts']);
      }

    } finally { program.dispose(); }
  });
});
