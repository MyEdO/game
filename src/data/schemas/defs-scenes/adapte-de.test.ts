/**
 * `adapteDe` (#2001, `champAdapteDe` + `refineAdapteDe`, `grammaire/prose.ts`) — sur chaque SITE, le
 * verbatim seul et l'adapté seul parsent ; les deux ensemble sont refusés par UNE faute, au chemin
 * `adapteDe`, dite en français (le site se lit au chemin). Le document du narratif reste verbatim : `adapteDe` y est une clé inconnue.
 */
import { describe, it, expect } from 'vitest';
import type { z } from 'zod';
import { documentNarratifSchema, indiceStadeSchema, presetPnjSchema } from './narratif';
import { ouvertureSchema } from '../grammaire/campagne';
import { dialogueNodeSchema } from './scene';
import { journalSchema } from './variantesDEffet';
import { projetSchema } from './projet';
import { coDescendre, type PointDeDonnee } from '../grammaire/descente';
import { sourceHeritee } from '../grammaire/prose';
import { emptyNarratif } from '../../../noyau/monde/campaignNarratif';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { emptyScene } from '../../../noyau/monde/sceneNeuve';

const ADAPTE = { book: 'ennemi-dans-l-ombre', page: 14 };
const SOURCE = { book: 'ennemi-dans-l-ombre', page: 12 };
const DESC_REF = {
  book: 'ennemi-dans-l-ombre',
  ch: '01',
  parts: [{ kind: 'blocs', sec: 'le-proprietaire', secOcc: 2, b0: 0, b1: 0, sum: '38e48aee36c04e9f' }],
};

/** Un projet VALIDE minimal. */
const projetValide = () => ({
  type: 'projet', id: 'proj', label: 'Projet', versionContenu: 1,
  maison: 'fixture de test', narratif: emptyNarratif(), scenes: [{ ...emptyScene('s1', 4, 4), label: 'Salle' }],
});

interface Site {
  readonly nom: string;
  readonly schema: z.ZodType;
  /** Le nœud minimal du site, sans provenance. */
  readonly nu: Record<string, unknown>;
  /** Le porteur du verbatim sur ce site. */
  readonly verbatim: 'source' | 'descRef';
  readonly valeurVerbatim: unknown;
}

const SITES: readonly Site[] = [
  { nom: 'narratif.indices[].stades[]', schema: indiceStadeSchema, nu: { id: 's1', prose: 'Une trace.' }, verbatim: 'source', valeurVerbatim: SOURCE },
  { nom: 'narratif.presetsPnj[]', schema: presetPnjSchema, nu: { id: 'pnj', base: { id: 'humain' } }, verbatim: 'source', valeurVerbatim: SOURCE },
  { nom: 'narratif.ouverture', schema: ouvertureSchema, nu: { titre: 'Titre', pitch: 'Un pitch.' }, verbatim: 'source', valeurVerbatim: SOURCE },
  { nom: 'dialogues[].nodes[]', schema: dialogueNodeSchema, nu: { id: 'n1', choix: [] }, verbatim: 'descRef', valeurVerbatim: DESC_REF },
  { nom: 'journal', schema: journalSchema, nu: { type: 'journal' }, verbatim: 'descRef', valeurVerbatim: DESC_REF },
];

/** La prose inline d'un site qui l'exige (nœud, journal) ; rien ailleurs (le nœud nu la porte déjà). */
const prose = (s: Site): Record<string, unknown> => (s.verbatim === 'descRef' ? { desc: 'Une réplique maison.' } : {});

describe.each(SITES)('adapteDe — site $nom', (site) => {
  it('le verbatim SEUL parse', () => {
    expect(parserSousCatalogue(site.schema, { ...site.nu, [site.verbatim]: site.valeurVerbatim }, catalogueDuProcessus()).error).toBeUndefined();
  });

  it('l’adapté SEUL parse', () => {
    expect(parserSousCatalogue(site.schema, { ...site.nu, ...prose(site), adapteDe: ADAPTE }, catalogueDuProcessus()).error).toBeUndefined();
  });

  it('ni l’un ni l’autre parse : la provenance ne s’exige pas au parse', () => {
    expect(parserSousCatalogue(site.schema, { ...site.nu, ...prose(site) }, catalogueDuProcessus()).error).toBeUndefined();
  });

  it('les DEUX ensemble sont refusés : UNE faute, au chemin `adapteDe`', () => {
    const r = parserSousCatalogue(site.schema, { ...site.nu, [site.verbatim]: site.valeurVerbatim, adapteDe: ADAPTE }, catalogueDuProcessus());
    expect(r.error?.issues.map((i) => ({ path: i.path, message: i.message }))).toEqual([
      { path: ['adapteDe'], message: 'texte à la fois copié et adapté d’un passage : garde l’un ou l’autre.' },
    ]);
  });
});

describe('adapteDe — la prose d’un nœud de dialogue et d’un journal reste exigée', () => {
  it.each([
    ['dialogues[].nodes[]', dialogueNodeSchema, { id: 'n1', choix: [], adapteDe: ADAPTE }],
    ['journal', journalSchema, { type: 'journal', adapteDe: ADAPTE }],
  ] as const)('%s : `adapteDe` sans texte est refusé (prose obligatoire)', (_site, schema, valeur) => {
    const r = parserSousCatalogue(schema, valeur, catalogueDuProcessus());
    expect(r.error?.issues.map((i) => i.path)).toEqual([['desc']]);
  });
});

describe('preset : `adapteDe` et profil ADRESSÉ s’excluent', () => {
  it('profil adressé + `adapteDe` : refusé au chemin `adapteDe` ; sans adresse, l’adapté parse', () => {
    const r = parserSousCatalogue(presetPnjSchema, { id: 'pnj', base: { id: 'humain' }, adapteDe: ADAPTE, profil: { descRef: DESC_REF } }, catalogueDuProcessus());
    expect(r.error?.issues.map((i) => ({ path: i.path, message: i.message }))).toEqual([
      { path: ['adapteDe'], message: 'texte adapté, alors que la description de « profil » est la copie adressée du livre.' },
    ]);
    expect(parserSousCatalogue(presetPnjSchema, { id: 'pnj', base: { id: 'humain' }, adapteDe: ADAPTE, profil: { desc: 'Un cocher bourru.' } }, catalogueDuProcessus()).error).toBeUndefined();
    expect(parserSousCatalogue(presetPnjSchema, { id: 'pnj', base: { id: 'humain' }, source: SOURCE, profil: { descRef: DESC_REF } }, catalogueDuProcessus()).error).toBeUndefined();
  });
});

describe('`sourceHeritee` — frontière locale de provenance', () => {
  it('le profil hérite du preset sourcé ; Maison et adapté coupent la source de la racine', () => {
    const { maison: _maison, ...base } = projetValide();
    const projet = {
      ...base,
      source: SOURCE,
      narratif: { ...base.narratif, presetsPnj: [
        { id: 'nu', base: { id: 'humain' }, profil: { label: 'A' } },
        { id: 'adapte', base: { id: 'humain' }, adapteDe: ADAPTE, profil: { label: 'B' } },
        { id: 'copie', base: { id: 'humain' }, source: { ...SOURCE, page: 15 }, profil: { label: 'C' } },
      ] },
    };
    const v = parserSousCatalogue(projetSchema, projet, catalogueDuProcessus());
    expect(v.error?.issues).toBeUndefined();
    const [nu, adapte, copie] = projet.narratif.presetsPnj.map((p) => p.profil);
    const heritees = new Map<unknown, unknown>();
    coDescendre(projetSchema, projet, (p: PointDeDonnee) => {
      if (p.valeur === nu || p.valeur === adapte || p.valeur === copie) heritees.set(p.valeur, sourceHeritee(p));
      return undefined;
    });
    expect(heritees.has(nu)).toBe(true);
    expect(heritees.get(nu)).toBeUndefined();
    expect(heritees.has(adapte)).toBe(true);
    expect(heritees.get(adapte)).toBeUndefined();
    expect(heritees.get(copie)).toEqual({ ...SOURCE, page: 15 });
  });
});

describe('document du narratif — verbatim seul', () => {
  it('`adapteDe` y est une clé inconnue', () => {
    const r = documentNarratifSchema.safeParse({ id: 'doc', titre: 'Affiche', prose: 'VOYAGEURS', adapteDe: ADAPTE });
    expect(r.error?.issues.map((i) => ({ code: i.code, keys: (i as { keys?: string[] }).keys }))).toEqual([{ code: 'unrecognized_keys', keys: ['adapteDe'] }]);
  });
});
