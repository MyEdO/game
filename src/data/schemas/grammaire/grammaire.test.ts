/**
 * Contrats de la GRAMMAIRE de document (#1466 L1a) — ce que les fabriques `document()` et `ref()`
 * garantissent PAR CONSTRUCTION, verrouillé au TYPE et au RUNTIME.
 *
 * Les cas POSITIFS sont bâtis sur des entrées RÉELLES de `src/data/*.json` (jamais un id inventé) :
 * ils prouvent du même coup que le registre généré `_ids.generated.ts` et la donnée s'accordent.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { listerArbre } from '../../../../scripts/guards/lib/lister.mjs';
import { estModule } from '../../../../scripts/guards/lib/importGraph.mjs';
import { z } from 'zod';
import {
  adressesDesEntreesEmbarquees,
  document,
  documentDeLEntreePartielle,
  exclusiviteAdapteDe,
  CLES_ENVELOPPE,
  CLES_EXIGIBLES,
  META_CHARGE,
  type Exposition,
  type DocumentHandle,
} from './document';
import { sourceRefSchema } from './valeurs/source';
import { SANS_LIVRE_DEFINITIF } from './sans-livre';
import { SCHEMA_DEFS } from '../_registry.generated';
import { entreePartielle as creaturePartielle } from '../defs/creatures/creatures';
import { defDe, enfantsDe } from './descente';
import { estObjet } from '../../../lib/objet.mjs';
import { parserSousCatalogue, jugerSousCatalogue } from '../catalogue/references';
import { ADRESSE, CATALOGUE, EXPOSITION, SOURCE_EXTRAITE, SOURCE_SANS_EXTRACTION } from '../../../livresDeFixture.testkit';

describe('document() — enveloppe posée par la fabrique', () => {
  const fiche = document(
    'talent',
    'entite',
    { max: z.number(), tests: z.string().optional() },
    { max: { label: 'Maximum' }, tests: { label: 'Tests', hint: 'Compétences concernées' } },
    EXPOSITION,
  );
  const DOC_COMPLET = { id: 'ambidextre', type: 'talent', label: 'Ambidextre', source: SOURCE_EXTRAITE, max: 2 };

  it('rend un handle FERMÉ (type, famille, méta, exposition) dont le schéma parse un document complet', () => {
    expect(fiche.type).toBe('talent');
    expect(fiche.famille).toBe('entite');
    expect(fiche.meta.max.label).toBe('Maximum');
    expect(fiche.exposition).toEqual(EXPOSITION);
    expect(fiche.variantes).toEqual([]);
    expect(parserSousCatalogue(fiche.entree, DOC_COMPLET, CATALOGUE).success).toBe(true);
  });

  it('refuse un champ inconnu (strictObject) et un document sans `source`', () => {
    expect(parserSousCatalogue(fiche.entree, { id: 'a', type: 'talent', label: 'A', source: SOURCE_EXTRAITE, inconnu: 1 }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(fiche.entree, { id: 'a', type: 'talent', label: 'A', max: 2 }, CATALOGUE).success).toBe(false);
  });

  it('rend `source` optionnelle pour un type de la liste SANS LIVRE, et pour lui seul', () => {
    const [typeSansLivre] = Object.keys(SANS_LIVRE_DEFINITIF);
    const rendu = document(typeSansLivre, 'config', { valeur: z.number() }, { valeur: { label: 'Valeur' } }, EXPOSITION);
    expect(parserSousCatalogue(rendu.schema, { id: 'x', type: typeSansLivre, label: 'X', valeur: 1 }, CATALOGUE).success).toBe(true);
    const typeHorsListe = 'type-jouet-hors-liste';
    expect(SANS_LIVRE_DEFINITIF[typeHorsListe]).toBeUndefined();
    const exige = document(typeHorsListe, 'config', { valeur: z.number() }, { valeur: { label: 'Valeur' } }, EXPOSITION);
    expect(parserSousCatalogue(exige.schema, { id: 'x', type: typeHorsListe, label: 'X', valeur: 1 }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(exige.schema, { id: 'x', type: typeHorsListe, label: 'X', valeur: 1, source: SOURCE_EXTRAITE }, CATALOGUE).success).toBe(true);
  });

  it('exige une SOURCE au type, que `maison` accompagne et ne remplace pas ; sous `maisonSeule`, l’une des deux (#1467 L1b, #6140)', () => {
    const nu = { id: 'a', type: 'talent', label: 'A', max: 2 };
    const maison = 'le canon ne chiffre pas ce point';
    const messages = (noeud: z.ZodType<unknown>, valeur: object) =>
      parserSousCatalogue(noeud, valeur, CATALOGUE).error?.issues.map((i) => `${i.path.join('.')} : ${i.message}`) ?? [];
    for (const v of [nu, { ...nu, maison }])
      expect(parserSousCatalogue(fiche.entree, v, CATALOGUE).error?.issues.map((i) => `${i.code}@${i.path.join('.')}`)).toEqual(['invalid_type@source']);
    // Un type sans livre n'exige rien d'office ; sa raison `maison` dit l'écart à une source, qu'elle exige.
    const [sansLivre] = Object.keys(SANS_LIVRE_DEFINITIF);
    const decor = document(sansLivre, 'entite', { max: z.number() }, { max: { label: 'Maximum' } }, EXPOSITION).entree;
    expect(messages(decor, { ...nu, type: sansLivre })).toEqual([]);
    expect(messages(decor, { ...nu, type: sansLivre, maison })).toEqual(['source : raison maison sans source : cite le livre et la page dont l’entrée s’écarte.']);
    // Une provenance exclusive dont `maison` est exigée ne porte aucun champ `source`.
    const arbitree = document('jouet', 'entite', { max: z.number() }, { max: { label: 'Maximum' } }, EXPOSITION, { exiges: ['maison'], provenanceExclusive: true });
    expect(arbitree.cles).not.toContain('source');
    expect(messages(arbitree.entree, { ...nu, type: 'jouet', maison })).toEqual([]);
    const inventee = document('jouet', 'entite', { max: z.number() }, { max: { label: 'Maximum' } }, EXPOSITION, { maisonSeule: true }).entree;
    const jouet = { ...nu, type: 'jouet' };
    expect(messages(inventee, jouet)).toEqual(['source : provenance manquante : cite le livre et la page, ou dis la raison maison de l’entrée.']);
    expect([{ ...jouet, maison }, { ...jouet, source: SOURCE_EXTRAITE }, { ...jouet, source: SOURCE_EXTRAITE, maison }].map((v) => messages(inventee, v))).toEqual([[], [], []]);
    expect(parserSousCatalogue(fiche.entree, { ...nu, source: SOURCE_EXTRAITE }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(fiche.entree, { ...nu, source: SOURCE_EXTRAITE, maison: 'précision maison' }, CATALOGUE).success).toBe(true);
    // `maison` VIDE ne prouve rien : `.min(1)` STRUCTUREL, jamais une garde dans le refine.
    expect(parserSousCatalogue(fiche.entree, { ...nu, maison: '' }, CATALOGUE).success).toBe(false);
  });

  it('REFUSE `maison` BOOLÉEN — un DRAPEAU ne dit aucune raison, l’enveloppe en exige une', () => {
    const nu = { id: 'a', type: 'talent', label: 'A', max: 2 };
    // Le TYPE porte le contrat : `maison` est la raison en clair, jamais un vrai/faux.
    expect(fiche.entree.safeParse({ ...nu, maison: true }).success).toBe(false);
    expect(parserSousCatalogue(fiche.entree, { ...nu, source: SOURCE_EXTRAITE, maison: true }, CATALOGUE).success).toBe(false);
    // ... et le drapeau ne satisfait donc PAS le refine de provenance : l'entrée reste sans source.
    const ko = fiche.entree.safeParse({ ...nu, maison: true });
    expect(JSON.stringify(ko.error)).toMatch(/maison/);
  });

  it('`affinerEntree` reçoit un nœud PRÉ-sceau dont le `.shape` porte `maison` (composable)', () => {
    let vues: string[] = [];
    const doc = document(
      'talent',
      'entite',
      { max: z.number() },
      { max: { label: 'Maximum' } },
      EXPOSITION,
      {
        affinerEntree: (e) => {
          vues = Object.keys(e.shape);
          return e;
        },
      },
    );
    // Le refine de provenance est posé AVANT `affinerEntree` : il ne doit pas avoir scellé le nœud,
    // sans quoi tout def qui compose un raffinement perdrait `.shape` (et `variants-integrity` avec).
    expect(vues).toContain('maison');
    expect(vues).toContain('source');
    expect(doc.cles).toContain('maison');
  });

  it('REFUSE une clé d’enveloppe redéclarée dans `champs`, en la nommant', () => {
    expect(() =>
      // @ts-expect-error — `label` est une clé d'ENVELOPPE : le mapped type l'annule en `never`.
      document('jouet', 'entite', { label: z.string() }, { label: { label: 'Libellé' } }, EXPOSITION),
    ).toThrow(/« label » est une clé d'ENVELOPPE/);
    expect(CLES_ENVELOPPE).toContain('label');
  });

  it('REFUSE un champ sans méta d’édition, et une méta sans champ', () => {
    expect(() =>
      // @ts-expect-error — la méta de `max` manque : `MetaDesChamps` l'exige.
      document('jouet', 'entite', { max: z.number() }, {}, EXPOSITION),
    ).toThrow(/le champ « max » n'a pas de méta/);
    expect(() =>
      // @ts-expect-error — méta orpheline : aucune clé `autre` dans `champs`.
      document('jouet', 'entite', { max: z.number() }, { max: { label: 'Max' }, autre: { label: 'Autre' } }, EXPOSITION),
    ).toThrow(/méta d'édition « autre » sans champ/);
  });

  it('EXIGE une exposition Codex/éditeur déclarée (clés, ou exemption motivée)', () => {
    expect(() =>
      // @ts-expect-error — `codex` vide : ni `keys` ni `exempt`.
      document('jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, { codex: {}, edit: { object: 'unique' } }),
    ).toThrow(/`codex` exige/);
    expect(() =>
      // @ts-expect-error — `edit` vide : ni `dataset`, ni `object`, ni `niche`, ni `none`.
      document('jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, { codex: { keys: ['x'] }, edit: {} }),
    ).toThrow(/`edit` exige/);
    expect(() =>
      document('jouet', 'config', { max: z.number() }, { max: { label: 'Max' } }, { edit: { niche: { categories: {} } } }),
    ).toThrow(/`edit.niche.categories` exige/);
    const nichee = document(
      'jouet',
      'config',
      { max: z.number() },
      { max: { label: 'Max' } },
      { edit: { niche: { categories: { y: 'y.entries', x: 'x' } } } },
    );
    expect(nichee.exposition).toEqual({ codex: { keys: ['y', 'x'] }, edit: { niche: { categories: { y: 'y.entries', x: 'x' } } } });
    const exempte = document(
      'jouet',
      'config',
      { max: z.number() },
      { max: { label: 'Max' } },
      { codex: { exempt: { kind: 'vocabulaire-app-interne', raison: 'vocabulaire du moteur, jamais lu par le joueur' } }, edit: { none: 'dérivé' } },
    );
    expect(exempte.exposition.edit).toEqual({ none: 'dérivé' });
  });

  it('REFUSE une exemption à raison SQUELETTIQUE — un mot n’est pas un motif (≥ 10 caractères)', () => {
    expect(() =>
      document(
        'jouet',
        'config',
        { max: z.number() },
        { max: { label: 'Max' } },
        { codex: { exempt: { kind: 'vocabulaire-app-interne', raison: 'interne' } }, edit: { none: 'dérivé' } },
      ),
    ).toThrow(/`exempt` motivé \(raison ≥ 10 caractères\)/);
    // Le blanc ne compte pas : la raison se mesure ébrechée.
    expect(() =>
      document(
        'jouet',
        'config',
        { max: z.number() },
        { max: { label: 'Max' } },
        { codex: { exempt: { kind: 'vocabulaire-app-interne', raison: '   interne   ' } }, edit: { none: 'dérivé' } },
      ),
    ).toThrow(/`exempt` motivé \(raison ≥ 10 caractères\)/);
  });

  it('n’expose AUCUN nœud extensible en aval : `.extend` et `.shape` absents AU RUNTIME', () => {
    const nu = fiche.entree as unknown as Record<string, unknown>;
    expect(nu.extend).toBeUndefined();
    expect(nu.shape).toBeUndefined();
    // « AUCUN nœud » vaut pour TOUT ce que le handle rend, l'entrée PARTIELLE comprise.
    const patch = fiche.entreePartielle as unknown as Record<string, unknown>;
    expect(patch.extend).toBeUndefined();
    expect(patch.shape).toBeUndefined();
    expect(() =>
      // @ts-expect-error — le schéma sort en `z.ZodType` : pas d'`.extend` sur le handle.
      fiche.entree.extend({ ajout: z.string() }),
    ).toThrow();
    const parse: z.infer<typeof fiche.entree> = jugerSousCatalogue(CATALOGUE, () => fiche.entree.parse(DOC_COMPLET));
    expect((parse as { max: number }).max).toBe(2);
    expect(parserSousCatalogue(fiche.entree, { ...DOC_COMPLET, max: 'deux' }, CATALOGUE).success).toBe(false);
  });

  it('`adressesDesEntreesEmbarquees` : les adresses où un schéma embarque une entrée partielle, et elles seules (#2206)', () => {
    const avec = z.strictObject({ a: z.array(z.strictObject({ fiche: (creaturePartielle as z.ZodType).optional() })), b: z.strictObject({ autre: creaturePartielle as z.ZodType }) });
    const sans = z.strictObject({ a: z.array(z.strictObject({ fiche: z.unknown().optional() })) });
    expect(adressesDesEntreesEmbarquees([avec])).toEqual(['a[].fiche', 'b.autre']);
    expect(adressesDesEntreesEmbarquees([sans])).toEqual([]);
  });

  it('`exclusiviteAdapteDe` : `adapteDe` refusé quand une entrée embarquée ADRESSE sa prose, la clé fautive nommée (#2206)', () => {
    const objet = z.strictObject({ fiche: (creaturePartielle as z.ZodType).optional(), adapteDe: sourceRefSchema.optional() });
    const schema = objet.superRefine(exclusiviteAdapteDe(objet));
    expect(parserSousCatalogue(schema, { fiche: { descRef: ADRESSE } }, CATALOGUE).success).toBe(true);
    const ko = parserSousCatalogue(schema, { fiche: { descRef: ADRESSE }, adapteDe: SOURCE_EXTRAITE }, CATALOGUE);
    expect(ko.error?.issues.map((i) => ({ path: i.path, message: i.message }))).toEqual([
      { path: ['adapteDe'], message: 'texte adapté, alors que la description de « fiche » est la copie adressée du livre.' },
    ]);
    expect(parserSousCatalogue(schema, { fiche: { desc: 'Un texte adapté.' }, adapteDe: SOURCE_EXTRAITE }, CATALOGUE).success).toBe(true);
  });

  it('marque l’entrée PARTIELLE de son document — et elle seule', () => {
    expect(documentDeLEntreePartielle(fiche.entreePartielle)).toBe(fiche.schema);
    expect(documentDeLEntreePartielle(fiche.entree)).toBeUndefined();
    expect(documentDeLEntreePartielle(fiche.schema)).toBeUndefined();
    expect(documentDeLEntreePartielle(z.object({}))).toBeUndefined();
    expect(documentDeLEntreePartielle(undefined)).toBeUndefined();
  });
});

describe('document() — variantes réglées composées par la fabrique', () => {
  const jouet = document(
    'talent',
    'entite',
    { max: z.number(), tests: z.string().optional() },
    { max: { label: 'Maximum' }, tests: { label: 'Tests' } },
    EXPOSITION,
    { variantes: ['desc', 'source', 'max'] },
  );
  const BASE = { id: 'ambidextre', type: 'talent', label: 'Ambidextre', source: SOURCE_EXTRAITE, max: 2 };

  it('accepte un patch PARTIEL des champs déclarés, sous sa garde `when`', () => {
    expect(jouet.variantes).toEqual(['desc', 'source', 'max']);
    expect(parserSousCatalogue(jouet.entree, { ...BASE, variants: [{ when: { rule: 'combat-aa-avantage-groupe' }, max: 4 }] }, CATALOGUE).success).toBe(true);
  });

  it('REFUSE un champ hors liste, et une variante sans `when`', () => {
    expect(parserSousCatalogue(jouet.entree, { ...BASE, variants: [{ when: { rule: 'combat-aa-avantage-groupe' }, tests: 'Ténacité' }] }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(jouet.entree, { ...BASE, variants: [{ max: 4 }] }, CATALOGUE).success).toBe(false);
  });

  it('REFUSE tout `variants` à un document qui n’en déclare aucun, et un champ republiable inconnu', () => {
    const sansVariante = document('talent', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION);
    expect(parserSousCatalogue(sansVariante.entree, { ...BASE, variants: [{ when: { rule: 'combat-aa-avantage-groupe' }, max: 4 }] }, CATALOGUE).success).toBe(false);
    expect(() =>
      document('talent', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, { variantes: ['inexistant'] }),
    ).toThrow(/« inexistant » est déclaré republiable/);
  });
});

describe('document() — emballage du DATASET par famille (#1467 L1b)', () => {
  const REPLIQUES = {
    // Réplique de forme d'un def `entite` (talents.json) — jamais le vrai def : c'est la FABRIQUE qu'on mesure.
    entite: document('talent', 'entite', { max: z.number() }, { max: { label: 'Maximum' } }, EXPOSITION),
    // Réplique d'un def `config` (objet unique dans son fichier).
    config: document('config-jouet', 'config', { valeur: z.number() }, { valeur: { label: 'Valeur' } }, EXPOSITION),
    // Réplique d'un def `record` (decorPalette : record de chaînes hex).
    record: document('palette-jouet', 'record', {}, {}, EXPOSITION, { valeurRecord: z.string().regex(/^#[0-9a-f]{6}$/) }),
    // Réplique d'un def à RANGÉES : `entries` ET `die?` sont POSÉS par la fabrique depuis
    // `options.rangee` — comme `entries` l'est en famille `record`. La charge est orthogonale à
    // l'emballage : la même option sert ici une famille `entite` (le fichier porte une LISTE de
    // documents-tables) et, plus bas, une famille `config` (le fichier EST le document).
    rangees: document('table-jouet', 'entite', {}, {}, EXPOSITION, {
      rangee: z.strictObject({ id: z.string(), min: z.number(), max: z.number(), label: z.string() }),
      deDeTirage: true,
    }),
    rangeesConfig: document('config-table-jouet', 'config', {}, {}, EXPOSITION, {
      rangee: z.strictObject({ id: z.string(), min: z.number(), max: z.number(), label: z.string() }),
    }),
    // Réplique d'une table à rangées SANS `id` (`tables.json`) : la rangée se désigne par sa fourchette.
    rangeesSansId: document('table-sans-id-jouet', 'entite', {}, {}, EXPOSITION, {
      rangee: z.strictObject({ min: z.number(), max: z.number(), label: z.string() }),
      deDeTirage: true,
    }),
  };
  const ENV = (type: string) => ({ id: 'x', type, label: 'X', source: SOURCE_EXTRAITE });

  it('famille `entite` : le dataset est un TABLEAU d’entrées', () => {
    const { schema } = REPLIQUES.entite;
    expect(parserSousCatalogue(schema, [{ ...ENV('talent'), max: 2 }], CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(schema, { ...ENV('talent'), max: 2 }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, [{ ...ENV('talent'), max: 2, inconnu: 1 }], CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, [{ ...ENV('talent'), max: 'deux' }], CATALOGUE).success).toBe(false);
  });

  it('famille `config` : le dataset est l’ENTRÉE seule', () => {
    const { schema } = REPLIQUES.config;
    expect(parserSousCatalogue(schema, { ...ENV('config-jouet'), valeur: 3 }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(schema, [{ ...ENV('config-jouet'), valeur: 3 }], CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, { ...ENV('config-jouet'), valeur: 3, inconnu: 1 }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, { ...ENV('config-jouet'), valeur: 'trois' }, CATALOGUE).success).toBe(false);
  });

  it('famille `record` : ENVELOPPE + `entries`, chaque valeur validée', () => {
    const { schema } = REPLIQUES.record;
    const base = { ...ENV('palette-jouet'), entries: { bois: '#8b5a2b', pierre: '#7a7a7a' } };
    expect(parserSousCatalogue(schema, base, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(schema, { ...base, inconnu: 1 }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, { ...base, entries: { bois: 'marron' } }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, { ...base, entries: { '': '#8b5a2b' } }, CATALOGUE).success).toBe(false);
  });

  it('document à `rangee` : `entries` POSÉE par la fabrique, et `die` REQUIS dès `deDeTirage`', () => {
    const { schema } = REPLIQUES.rangees;
    const t = { ...ENV('table-jouet'), die: { n: 1, sides: 100 }, entries: [{ id: 'rien', min: 1, max: 10, label: 'Rien' }] };
    expect(parserSousCatalogue(schema, [t], CATALOGUE).success).toBe(true);
    // `deDeTirage` déclaré : le dé est REQUIS, et une expression textuelle ne le satisfait pas.
    expect(parserSousCatalogue(schema, [{ ...t, die: undefined }], CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, [{ ...t, die: '1d100' }], CATALOGUE).success).toBe(false);
    // Le fichier porte une LISTE de documents : le document nu n'est pas le dataset.
    expect(parserSousCatalogue(schema, t, CATALOGUE).success).toBe(false);
    // `entries` est une LISTE ordonnée (là où la famille `record` en fait une map).
    expect(parserSousCatalogue(schema, [{ ...t, entries: {} }], CATALOGUE).success).toBe(false);
    // Chaque rangée est validée par `rangee`, et le sceau refuse la clé en trop.
    expect(parserSousCatalogue(schema, [{ ...t, entries: [{ min: 1, max: 10 }] }], CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, [{ ...t, entries: [{ id: 'rien', min: 1, max: 10, label: 'Rien', inconnu: 1 }] }], CATALOGUE).success).toBe(false);
    // Les rangées sont une collection à clé `id` : un id en double est refusé, l'id NOMMÉ.
    const double = parserSousCatalogue(schema, [{ ...t, entries: [...t.entries, { ...t.entries[0], min: 11, max: 20 }] }], CATALOGUE);
    expect(double.success).toBe(false);
    expect(double.error?.issues.map((i) => i.message)).toContain('« rien » dupliqué : « id » identifie l’élément dans sa liste, il y est unique.');
    // Le dé est un `DiceSpec` NdM (`deDeTirageSchema`) : 2d10 passe.
    expect(parserSousCatalogue(schema, [{ ...t, die: { n: 2, sides: 10 } }], CATALOGUE).success).toBe(true);
  });

  it('document à `rangee` SANS `id` : `entries` est une liste ordonnée, chaque rangée validée', () => {
    const { schema } = REPLIQUES.rangeesSansId;
    const rangee = { min: 1, max: 10, label: 'Rien' };
    expect(parserSousCatalogue(schema, [{ ...ENV('table-sans-id-jouet'), die: { n: 1, sides: 10 }, entries: [rangee, { ...rangee, min: 11, max: 20 }] }], CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(schema, [{ ...ENV('table-sans-id-jouet'), die: { n: 1, sides: 10 }, entries: [{ ...rangee, id: 'rien' }] }], CATALOGUE).success).toBe(false);
  });

  it('`rangee` en famille `config` : le document EST son fichier, et porte sa charge', () => {
    const { schema } = REPLIQUES.rangeesConfig;
    const t = { ...ENV('config-table-jouet'), entries: [{ id: 'rien', min: 1, max: 10, label: 'Rien' }] };
    expect(parserSousCatalogue(schema, t, CATALOGUE).success).toBe(true);
    // SANS `deDeTirage`, `die` n'existe pas sur le document : le sceau le refuse comme clé en trop.
    expect(parserSousCatalogue(schema, { ...t, die: { n: 1, sides: 10 } }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, [t], CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(schema, { ...t, entries: [{ min: 1, max: 10 }] }, CATALOGUE).success).toBe(false);
  });

  it('`deDeTirage` SANS `rangee` est REFUSÉ à la déclaration, en nommant le document', () => {
    expect(() => document('de-sans-rangees', 'config', {}, {}, EXPOSITION, { deDeTirage: true })).toThrow(
      /document\('de-sans-rangees'\) : `deDeTirage` exige `rangee`/,
    );
  });

  it('`rangee` en famille `record` est REFUSÉ : les deux charges sont EXCLUSIVES (jamais un silence)', () => {
    // Sans ce refus, la branche `record` gagnait et `rangee` était IGNORÉE — un document déclaré à
    // rangées parsait en map, sans un mot. Le `deDeTirage` du même appel est couvert par le refus
    // ci-dessus : il exige une `rangee`, que `record` n'admet pas.
    expect(() =>
      document('record-a-rangees', 'record', {}, {}, EXPOSITION, { valeurRecord: z.string(), rangee: z.strictObject({ id: z.string() }) }),
    ).toThrow(/document\('record-a-rangees'\) : `rangee` et la famille « record » sont EXCLUSIVES/);
    expect(() =>
      document('record-a-de', 'record', {}, {}, EXPOSITION, { valeurRecord: z.string(), deDeTirage: true }),
    ).toThrow(/document\('record-a-de'\) : `deDeTirage` exige `rangee`/);
  });

  it('un def à `rangee` qui redéclare `entries` ou `die` dans ses `champs` est REFUSÉ (la fabrique les pose)', () => {
    expect(() =>
      document('table-doublon', 'entite', { entries: z.array(z.number()) }, { entries: { label: 'Rangées' } }, EXPOSITION, {
        rangee: z.strictObject({ id: z.string() }),
      }),
    ).toThrow(/document\('table-doublon'\) : la fabrique pose « entries » \(charge du document\)/);
    expect(() =>
      document('table-de-doublon', 'config', { die: z.string() }, { die: { label: 'Dé' } }, EXPOSITION, {
        rangee: z.strictObject({ id: z.string() }),
      }),
    ).toThrow(/document\('table-de-doublon'\) : la fabrique pose « die » \(charge du document\)/);
    // SANS `rangee`, `die` n'est pas une clé de charge : un def qui n'a pas de rangées peut le déclarer.
    expect(() => document('sans-rangees', 'config', { die: z.string() }, { die: { label: 'Dé' } }, EXPOSITION)).not.toThrow();
  });

  it('la MÉTA FR de la charge est celle de la FABRIQUE (`META_CHARGE`), publiée par le handle', () => {
    expect(REPLIQUES.rangees.meta.entries).toEqual(META_CHARGE.entries);
    expect(REPLIQUES.rangees.meta.die).toEqual(META_CHARGE.die);
    expect(REPLIQUES.record.meta.entries).toEqual(META_CHARGE.entries);
    // Un document SANS charge ne publie aucune méta de charge ; sans `deDeTirage`, aucune méta de dé.
    expect(REPLIQUES.config.meta.entries).toBeUndefined();
    expect(REPLIQUES.record.meta.die).toBeUndefined();
    expect(REPLIQUES.rangeesConfig.meta.die).toBeUndefined();
  });

  it('le SCEAU tient sur TOUT nœud rendu (dataset de chaque famille, entrée, entrée partielle)', () => {
    const scelle = (n: unknown) => {
      const nu = n as Record<string, unknown>;
      expect(nu.extend).toBeUndefined();
      expect(nu.shape).toBeUndefined();
      expect(typeof (nu as { partial?: unknown }).partial).toBe('undefined');
      expect(() => (nu as { partial: () => unknown }).partial()).toThrow();
    };
    scelle((REPLIQUES.entite.schema as unknown as { element: unknown }).element);
    scelle((REPLIQUES.rangees.schema as unknown as { element: unknown }).element);
    scelle(REPLIQUES.config.schema);
    scelle(REPLIQUES.record.schema);
    scelle(REPLIQUES.entite.entree);
    scelle(REPLIQUES.record.entree);
    // Le nœud PARTIEL est scellé lui aussi : un `.partial()` nu rouvrirait `.extend` par le voisin.
    scelle(REPLIQUES.entite.entreePartielle);
    scelle(REPLIQUES.record.entreePartielle);
  });

  it('`entreePartielle` accepte le PATCH que le nœud scellé rend impossible, et `cles` liste les clés top-level', () => {
    const { entreePartielle, cles } = REPLIQUES.entite;
    expect(parserSousCatalogue(entreePartielle, { max: 2 }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(entreePartielle, {}, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(entreePartielle, { inconnu: 1 }, CATALOGUE).success).toBe(false);
    // Une surcharge n'a pas d'identité : l'`id` de l'entrée n'est pas un champ du patch.
    expect(parserSousCatalogue(entreePartielle, { id: 'autre' }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(REPLIQUES.record.entreePartielle, { id: 'autre' }, CATALOGUE).success).toBe(false);
    // Consommateur : `presetPnjObjet.profil` (`defs-scenes/narratif.ts`), `entreePartielle.optional()` — le sceau le sert.
    expect(parserSousCatalogue(entreePartielle.optional(), undefined, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(entreePartielle.optional(), { max: 2 }, CATALOGUE).success).toBe(true);
    expect(cles).toEqual(['id', 'type', 'label', 'labelF', 'desc', 'descRef', 'source', 'alsoIn', 'maison', 'icon', 'accord', 'max']);
    // Sur un document à `rangee` comme en famille `record`, la charge EST un champ de l'entrée.
    expect(REPLIQUES.rangees.cles).toContain('die');
    expect(REPLIQUES.rangees.cles).toContain('entries');
    // En famille `record`, `entries` EST un champ de l'entrée : `cles` ne ment pas sur la forme.
    expect(REPLIQUES.record.cles).toContain('entries');
  });

  it('`affinerEntree` MORD sur l’entrée, sans rouvrir le sceau', () => {
    const borne = document(
      'talent',
      'entite',
      { max: z.number() },
      { max: { label: 'Maximum' } },
      EXPOSITION,
      { affinerEntree: (e) => e.superRefine((v, ctx) => { if ((v as { max: number }).max > 3) ctx.addIssue({ code: 'custom', message: 'max plafonné à 3' }); }) },
    );
    expect(parserSousCatalogue(borne.schema, [{ ...ENV('talent'), max: 2 }], CATALOGUE).success).toBe(true);
    const ko = parserSousCatalogue(borne.schema, [{ ...ENV('talent'), max: 9 }], CATALOGUE);
    expect(ko.success).toBe(false);
    expect(JSON.stringify(ko.error)).toContain('max plafonné à 3');
    expect((borne.entree as unknown as Record<string, unknown>).extend).toBeUndefined();
    expect((borne.schema as unknown as { element: Record<string, unknown> }).element.extend).toBeUndefined();
  });

  it('`affinerDataset` MORD sur le dataset (unicité d’ids), sans rouvrir le sceau', () => {
    const unique = document(
      'talent',
      'entite',
      { max: z.number() },
      { max: { label: 'Maximum' } },
      EXPOSITION,
      {
        affinerDataset: (d) =>
          d.superRefine((v, ctx) => {
            const ids = (v as { id: string }[]).map((e) => e.id);
            if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: 'id dupliqué' });
          }),
      },
    );
    expect(parserSousCatalogue(unique.schema, [{ ...ENV('talent'), max: 1 }, { ...ENV('talent'), id: 'y', max: 2 }], CATALOGUE).success).toBe(true);
    const ko = parserSousCatalogue(unique.schema, [{ ...ENV('talent'), max: 1 }, { ...ENV('talent'), max: 2 }], CATALOGUE);
    expect(ko.success).toBe(false);
    expect(JSON.stringify(ko.error)).toContain('id dupliqué');
    expect((unique.entree as unknown as Record<string, unknown>).extend).toBeUndefined();
  });

  it('`affinerEntree` MORD AUSSI en famille `record` : l’entrée y est le DOCUMENT (enveloppe + `entries`)', () => {
    const palette = document(
      'palette-jouet',
      'record',
      {},
      {},
      EXPOSITION,
      {
        valeurRecord: z.string(),
        affinerEntree: (e) =>
          e.superRefine((v, ctx) => {
            if (!Object.keys((v as { entries: Record<string, string> }).entries).length) {
              ctx.addIssue({ code: 'custom', message: 'AFFINER-A-MORDU' });
            }
          }),
      },
    );
    expect(parserSousCatalogue(palette.schema, { ...ENV('palette-jouet'), entries: { bois: '#000000' } }, CATALOGUE).success).toBe(true);
    const ko = parserSousCatalogue(palette.schema, { ...ENV('palette-jouet'), entries: {} }, CATALOGUE);
    expect(ko.success).toBe(false);
    expect(JSON.stringify(ko.error)).toContain('AFFINER-A-MORDU');
  });

  it('REFUSE un champ `entries` déclaré par un def `record` : la fabrique le pose, en le nommant', () => {
    expect(() =>
      document('palette-jouet', 'record', { entries: z.string() }, { entries: { label: 'Entrées' } }, EXPOSITION, {
        valeurRecord: z.string(),
      }),
    ).toThrow(/la fabrique pose « entries »/);
  });

  it('`valeurRecord` : EXIGÉ par la famille `record`, REFUSÉ partout ailleurs, en nommant le document', () => {
    expect(() => document('palette-jouet', 'record', {}, {}, EXPOSITION)).toThrow(/« record » exige `valeurRecord`/);
    expect(() =>
      document('talent', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, { valeurRecord: z.string() }),
    ).toThrow(/`valeurRecord` n'a de sens que pour la famille « record » \(ici « entite »\)/);
  });
});

describe('defs/ — forme de FICHIER et EXPOSITION déclarée (#1472 sous-lot A)', () => {
  it('tout script de `defs/` se termine par une newline', () => {
    const dossier = new URL('../defs/', import.meta.url);
    const fautifs = listerArbre(fileURLToPath(dossier))
      .filter(estModule)
      .filter((f) => !readFileSync(new URL(f, dossier), 'utf8').endsWith('\n'));
    expect(fautifs).toEqual([]);
  });

  it('chaque def du registre porte une `exposition` conforme (codex, edit)', () => {
    const fautifs: string[] = [];
    for (const def of SCHEMA_DEFS) {
      const exposition = (def as { file: string; exposition?: Exposition }).exposition;
      if (!exposition) {
        fautifs.push(`${def.file} : aucune \`exposition\``);
        continue;
      }
      const c = exposition.codex as { keys?: readonly string[]; exempt?: { raison?: string } };
      const e = exposition.edit as { dataset?: string; object?: string; niche?: { categories?: Readonly<Record<string, unknown>> }; none?: string };
      const keys = Array.isArray(c.keys) && c.keys.length ? c.keys : undefined;
      if (!keys && !c.exempt?.raison) fautifs.push(`${def.file} : \`codex\` sans \`keys\` ni \`exempt\` motivé`);
      if (!e.dataset && !e.object && !e.none && !e.niche) fautifs.push(`${def.file} : \`edit\` sans route déclarée`);
      if (e.niche) {
        const carte = e.niche.categories;
        const cats = estObjet(carte) ? Object.keys(carte) : [];
        if (!(cats.length && cats.every((k) => k.length && typeof carte![k] === 'string' && (carte![k] as string).length))) {
          fautifs.push(`${def.file} : \`edit.niche.categories\` vide ou mal formée`);
        }
      }
    }
    expect(fautifs).toEqual([]);
  });
});

describe('tout def `entite` tient son enveloppe de `document()`', () => {
  // Un def adopté par `document()` rend un nœud SCELLÉ, sans `.shape` : son enveloppe est celle de la fabrique, et
  // ses exigences se lisent au verrou ci-dessous. Un def qui expose encore une `.shape` écrit son enveloppe à la main.
  const noeudInterne = (n: unknown): unknown => {
    const type = defDe(n)?.type;
    if (type === undefined || type === 'pipe' || type === 'lazy') return undefined;
    return enfantsDe(n).find((e) => e.segment === (type === 'array' ? '[]' : ''))?.noeud;
  };
  const shapeDe = (schema: unknown): Record<string, z.ZodType> | undefined => {
    let n: unknown = schema;
    for (let i = 0; i < 12 && n; i++) {
      const shape = (n as { shape?: Record<string, z.ZodType> }).shape;
      if (shape) return shape;
      n = noeudInterne(n);
    }
    return undefined;
  };

  it('le DÉTECTEUR mord encore — sur un schéma NON adopté, il VOIT les trois clés requises', () => {
    const shape = shapeDe(z.array(z.strictObject({ desc: z.string(), source: z.string(), icon: z.string() })));
    expect(shape, '`shapeDe` ne descend plus jusqu’à la forme d’un def non adopté').toBeDefined();
    const requises = (['desc', 'source', 'icon'] as const).filter((k) => shape![k] && !shape![k].safeParse(undefined).success);
    expect(requises).toEqual(['desc', 'source', 'icon']);
  });

  it('aucun def `entite` n’écrit son enveloppe à la main', () => {
    const aLaMain = SCHEMA_DEFS.filter((d) => d.famille === 'entite' && shapeDe(d.schema)).map((d) => d.file);
    expect(aLaMain).toEqual([]);
  });
});

/**
 * CONTREPARTIE du mesureur (#1467 L1b V-FLIP-ENTITE-a) — un def ADOPTÉ sort de la population mesurée
 * (nœud scellé) : son `exiges` n'y est plus visible, et le vider ne ferait ROUGIR AUCUN compte tant
 * que la donnée réelle porte la clé. C'est mesuré, pas supposé. Le verrou qui reste est celui-ci :
 * l'entrée SANS la clé exigée doit être REFUSÉE, def par def.
 *
 * POPULATION DÉRIVÉE, jamais nommée à la main : tous les defs `entite` ADOPTÉS du registre (schéma
 * SCELLÉ, donc sans `.shape`) × les clés exigibles que porte leur 1ʳᵉ entrée RÉELLE. Un def adopté à
 * une vague ultérieure entre SEUL dans la population ; s'il exige, la table gelée ci-dessous devient
 * ROUGE et le nomme — la divergence est bruyante, jamais silencieuse.
 *
 * `source` n'entre pas au tableau : la fabrique la doit à tout document à livre, sans déclaration (le premier
 * `describe` de ce fichier). Le témoin `AVEC` (entrée complète acceptée) accompagne chaque paire.
 */
describe('exigences d’enveloppe des defs ADOPTÉS — le verrou que le mesureur ne voit plus', () => {
  const RACINE = resolve(__dirname, '../..');
  const CLES = ['labelF', 'desc', 'alsoIn', 'maison', 'icon', 'accord'] as const;
  type Cle = (typeof CLES)[number];

  /**
   * Un def `entite` est ADOPTÉ quand l'élément de sa liste est un `ZodPipe` — la forme EXACTE que
   * `document()` rend (`affine.pipe(...)`). Le critère « pas de `.shape` » ne suffirait pas : il est
   * négatif, donc satisfait par tout nœud opaque (une union, un `ZodLazy`) qu'aucune fabrique n'a
   * scellé — il ferait entrer dans la population des defs dont l'enveloppe est écrite à la main, et
   * le verrou d'exigence y serait mesuré sur un contrat que `document()` ne porte pas.
   */
  const adopte = (schema: unknown): boolean => defDe(enfantsDe(schema).find((e) => e.segment === '[]')?.noeud)?.type === 'pipe';

  /** Dataset RÉEL complet (jamais une entrée isolée : `affinerDataset` peut exiger la liste entière —
   *  `mutation-nature.json` refuse un dataset où une race du catalogue n'a pas son document). */
  const dataset = (fichier: string): Record<string, unknown>[] | undefined => {
    const brut = JSON.parse(readFileSync(join(RACINE, fichier), 'utf8')) as unknown;
    return Array.isArray(brut) && brut.length ? (brut as Record<string, unknown>[]) : undefined;
  };

  /**
   * `source` RÉELLE empruntée à `creatures.json` — jamais un folio inventé : elle ne sert qu'à
   * satisfaire le refine de provenance quand la sonde ampute `maison` d'une entrée sans livre.
   * Son livre est sans extraction : la `desc` de l'entrée n'y est pas une prose recopiée (V3, `./prose.ts`).
   */
  const SOURCE_TEMOIN = dataset('creatures.json')!.find((e) => (e.source as { book?: string } | undefined)?.book === 'guide-frenchy')!.source;

  /**
   * Entrée privée de `cle`. `maison` se compense d'une `source` : sans elle, le refine de provenance refuserait
   * l'entrée amputée QUOI QUE déclare `exiges`, et la sonde serait muette. Compensée, seule `exiges` peut encore refuser.
   */
  const ampute = (entree: Record<string, unknown>, cle: Cle): Record<string, unknown> => {
    const { [cle]: _retire, ...reste } = entree;
    if (cle === 'maison') return { ...reste, source: reste.source ?? SOURCE_TEMOIN };
    if (cle === 'desc') {
      const { descRef: _adresse, ...sansProse } = reste;
      return sansProse;
    }
    return reste;
  };

  /**
   * La clé est-elle PORTÉE par l'entrée ? `desc` désigne la PROSE, pas l'un de ses deux porteurs
   * (`OptionsDocument.exiges`, `document.ts` : « `desc` EXIGÉE = PROSE exigée, quel qu'en soit le PORTEUR ») : une entrée
   * qui ADRESSE son texte (`descRef`, #1389) porte bien la prose, et son amputation retire les deux
   * porteurs. Sans cela, une famille migrée vers l'adresse sortirait de la population MESURÉE sans
   * qu'aucun compte ne bouge — le verrou se tairait au lieu de mordre.
   */
  const portee = (entree: Record<string, unknown>, cle: Cle): boolean =>
    cle === 'desc'
      ? entree.desc !== undefined || entree.descRef !== undefined
      : entree[cle] !== undefined;

  /** Paires (fichier, clé) mesurées REFUSÉES à l'amputation, sur la population dérivée du registre. */
  const mesurees = (): { paires: string[]; temoins: string[] } => {
    const paires: string[] = [];
    const temoins: string[] = [];
    for (const def of SCHEMA_DEFS.filter((d) => d.famille === 'entite' && adopte(d.schema))) {
      const liste = dataset(def.file);
      const entree = liste?.[0];
      if (!liste || !entree) continue;
      /** La liste RÉELLE dont la 1ʳᵉ entrée est remplacée — tout le reste intact. */
      const avec = (remplacante: Record<string, unknown>) => [remplacante, ...liste.slice(1)];
      if (!parserSousCatalogue(def.schema, avec(entree), CATALOGUE).success) temoins.push(`${def.file} : la 1ʳᵉ entrée RÉELLE est refusée par son propre schéma`);
      for (const cle of CLES) {
        if (!portee(entree, cle)) continue;
        if (!parserSousCatalogue(def.schema, avec(ampute(entree, cle)), CATALOGUE).success) paires.push(`${def.file} · ${cle}`);
      }
    }
    return { paires, temoins };
  };

  /** Ce que les defs déclarent en `options.exiges` ou exigent à leur affinage, `source` exceptée, mesuré au schéma. */
  const EXIGENCES_GELEES = [
    'actions.json · icon',
    'activities.json · icon',
    'artefacts.json · accord',
    'astrology.json · desc',
    'axes.json · maison',
    'buildings.json · maison',
    'calendarPhases.json · icon',
    'careers.json · desc',
    'characteristics.json · desc',
    'classes.json · desc',
    'crew-roles.json · desc',
    'doctrines.json · maison',
    'etats.json · desc',
    'maladies.json · desc',
    'mutations.json · desc',
    'naval-traits.json · desc',
    'plans-de-carriere.json · maison',
    'pregens.json · desc',
    'psychology.json · desc',
    'qualities.json · desc',
    'regles.json · desc',
    'sea-shanties.json · desc',
    'skills.json · desc',
    'spells.json · desc',
    'stations.json · desc',
    'structures.json · maison',
    'symptoms.json · desc',
    'tavernGames.json · desc',
    'traits.json · desc',
    'trappings.json · accord',
    'traumas.json · desc',
  ];

  it('la 1ʳᵉ entrée réelle de chaque def adopté est ACCEPTÉE — témoin positif de chaque paire', () => {
    const { temoins } = mesurees();
    expect(temoins, `Témoin(s) positif(s) en échec :\n${temoins.join('\n')}`).toEqual([]);
  });

  it('l’entrée AMPUTÉE d’une clé exigée est REFUSÉE — et le stock des paires est EXACTEMENT celui gelé', () => {
    const { paires } = mesurees();
    const manquantes = EXIGENCES_GELEES.filter((p) => !paires.includes(p));
    const neuves = paires.filter((p) => !EXIGENCES_GELEES.includes(p));
    expect(manquantes, `Exigence(s) DÉCLARÉE(s) mais non verrouillée(s) — l’amputation passe :\n${manquantes.join('\n')}`).toEqual([]);
    expect(neuves, `Exigence(s) NEUVE(s) non gelée(s) — une vague a adopté un def qui exige, déclare-la :\n${neuves.join('\n')}`).toEqual([]);
  });
});

describe('document() — verrous d’ENVELOPPE paramétrés (#1467 L1b V-P0c)', () => {
  const ENV = (type: string) => ({ id: 'x', type, label: 'X', source: SOURCE_EXTRAITE });

  it('`idDocument` FERME le catalogue d’ids quand le def le déclare (patron `characteristics`)', () => {
    const ferme = document('carac-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
      idDocument: z.enum(['ca', 'cc']),
    });
    const ok = { ...ENV('carac-jouet'), id: 'cc', max: 2 };
    expect(parserSousCatalogue(ferme.entree, ok, CATALOGUE).success).toBe(true);
    const ko = parserSousCatalogue(ferme.entree, { ...ok, id: 'id-etranger' }, CATALOGUE);
    expect(ko.success).toBe(false);
    expect(ko.error!.issues.map((i) => i.path.join('.'))).toContain('id');
    // Sans `idDocument`, le comportement de l'enveloppe est INCHANGÉ : tout id non vide passe.
    const libre = document('carac-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION);
    expect(parserSousCatalogue(libre.entree, { ...ok, id: 'id-etranger' }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(libre.entree, { ...ok, id: '' }, CATALOGUE).success).toBe(false);
  });

  it('`exiges` rend REQUISE une clé d’enveloppe, en NOMMANT celle qui manque', () => {
    const strict = document('fiche-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
      exiges: ['desc', 'source'],
    });
    // La prose INLINE se cite d'un livre SANS extraction : sur un livre extrait, le verrou V3 de
    // `grammaire/prose.ts` exigerait l'adresse (`descRef`) et masquerait ce que ce test mesure.
    const complet = { ...ENV('fiche-jouet'), source: SOURCE_SANS_EXTRACTION, desc: 'Une prose.', max: 2 };
    expect(parserSousCatalogue(strict.entree, complet, CATALOGUE).success).toBe(true);
    const sansDesc = parserSousCatalogue(strict.entree, { ...ENV('fiche-jouet'), max: 2 }, CATALOGUE);
    expect(sansDesc.success).toBe(false);
    expect(sansDesc.error!.issues.map((i) => i.path.join('.'))).toContain('desc');
    // Sans `exiges`, la même entrée passe : c'est bien l'option qui verrouille.
    const relache = document('fiche-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION);
    expect(parserSousCatalogue(relache.entree, { ...ENV('fiche-jouet'), max: 2 }, CATALOGUE).success).toBe(true);
  });

  it('`exiges: [source]` : l’entrée est refusée AU TYPE de `source`, jusque sous `maisonSeule`', () => {
    const strict = document('fiche-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
      exiges: ['source'], maisonSeule: true,
    });
    const avecMaison = { id: 'x', type: 'fiche-jouet', label: 'X', maison: 'arbitrage maison', max: 2 };
    const ko = parserSousCatalogue(strict.entree, avecMaison, CATALOGUE);
    expect(ko.success).toBe(false);
    // `source` exigée est REQUISE au schéma : le refus vient du type manquant, pas du refine de
    // provenance — lequel ne s'exécute que sur un objet dont `source` est déjà validée (inatteignable).
    expect(ko.error!.issues.map((i) => `${i.code}@${i.path.join('.')}`)).toContain('invalid_type@source');
    // Le MÊME document sans `exiges` accepte `maison` seule (contrat du refine, plus faible).
    const refine = document('fiche-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, { maisonSeule: true });
    expect(parserSousCatalogue(refine.entree, avecMaison, CATALOGUE).success).toBe(true);
  });

  it('`source` exigée rend le refine de provenance INATTEIGNABLE : son message n’apparaît sur AUCUNE entrée', () => {
    const CORPUS: Record<string, unknown>[] = [
      {},
      { id: 'x' },
      { id: 'x', label: 'X' },
      { id: 'x', label: 'X', max: 2 },
      { id: 'x', label: 'X', max: 2, maison: 'r' },
      { id: 'x', label: 'X', max: 2, source: undefined },
      { id: 'x', label: 'X', max: 2, source: undefined, maison: 'r' },
      { id: 'x', label: 'X', max: 2, source: null },
      { id: 'x', label: 'X', max: 2, source: {} },
      { id: 'x', label: 'X', max: 2, source: SOURCE_EXTRAITE, maison: 'r' },
    ];
    const messages = (doc: DocumentHandle<string>) =>
      CORPUS.flatMap((v) => {
        const r = parserSousCatalogue(doc.entree, { ...v, type: sansLivre }, CATALOGUE);
        return r.success ? [] : r.error.issues.map((i) => i.message);
      });
    const REFINE = /maison sans source/;
    const [sansLivre] = Object.keys(SANS_LIVRE_DEFINITIF);
    const exigeant = document(sansLivre, 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
      exiges: ['source'],
    });
    expect(messages(exigeant).some((m) => REFINE.test(m))).toBe(false);
    // Le TÉMOIN : le même document sans `exiges` fait bien parler le refine sur ce corpus.
    const refine = document(sansLivre, 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION);
    expect(messages(refine).some((m) => REFINE.test(m))).toBe(true);
  });

  it('EXIGER, c’est requis ET NON VIDE : `icon` exigée refuse `’’`, `alsoIn` exigée refuse `[]`', () => {
    const strict = document('fiche-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
      exiges: ['icon', 'alsoIn'],
    });
    const sansIcone = { ...ENV('fiche-jouet'), max: 2, alsoIn: [{ book: 'aux-armes', page: 12 }] };
    const base = { ...sansIcone, icon: 'melee/au-contact' };
    expect(parserSousCatalogue(strict.entree, base, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(strict.entree, { ...base, icon: '' }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(strict.entree, { ...base, alsoIn: [] }, CATALOGUE).success).toBe(false);
    // Non exigées, ces mêmes clés restent optionnelles et `alsoIn` admet `[]` (l'option n'est pas un durcissement global).
    const libre = document('fiche-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION);
    expect(parserSousCatalogue(libre.entree, { ...sansIcone, alsoIn: [] }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(strict.entree, sansIcone, CATALOGUE).success).toBe(false);
  });

  it('`idDocument` qui admettrait la CHAÎNE VIDE est REFUSÉ à la déclaration', () => {
    expect(() =>
      document('carac-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
        idDocument: z.string(),
      }),
    ).toThrow(/`idDocument` admet la CHAÎNE VIDE/);
    // Une union/énumération fermée, elle, passe la garde.
    expect(() =>
      document('carac-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
        idDocument: z.enum(['ca', 'cc']),
      }),
    ).not.toThrow();
  });

  it('`exiges` REFUSE une clé inconnue, une clé non exigible et un DOUBLON, en les nommant', () => {
    expect(() =>
      document('fiche-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
        exiges: ['inconnue' as never],
      }),
    ).toThrow(/`exiges` nomme « inconnue »/);
    expect(() =>
      document('fiche-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
        exiges: ['id' as never],
      }),
    ).toThrow(/« id » n'est pas exigible/);
    expect(() =>
      document('fiche-jouet', 'entite', { max: z.number() }, { max: { label: 'Max' } }, EXPOSITION, {
        exiges: ['desc', 'desc'],
      }),
    ).toThrow(/`exiges` répète « desc »/);
  });

  it('les clés EXIGIBLES sont DÉRIVÉES de l’enveloppe : aucune liste parallèle à maintenir', () => {
    expect([...CLES_EXIGIBLES].sort()).toEqual(
      CLES_ENVELOPPE.filter((k) => !['id', 'type', 'label', 'variants', 'descRef'].includes(k)).sort(),
    );
  });
});
