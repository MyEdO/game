/** Le scan des structures sur des corpus forgés : références, enveloppe, clés portées, collections. MyEdO/game#1463 */
import { afterAll, describe, expect, it } from 'vitest';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clesPortees, entreesPartiellesEmbarquees } from '../../scripts/docs/lib/poses-et-mecaniques.mjs';
import { mesurerEnveloppe } from '../../scripts/docs/lib/enveloppe-mesuree.mjs';
import { scannerDonnees } from '../../scripts/docs/lib/structures-scan.mjs';
import { document, type DeclarationExposition } from './schemas/grammaire/document';
import { SANS_LIVRE_DEFINITIF, SOURCE_EN_PROFONDEUR } from './schemas/grammaire/sans-livre';
import { marquerCollection, marqueDeRecord } from './schemas/grammaire/collection-cle';
import type { SchemaDef } from './schemas/types';
import { idDe, ref, reperesDuParse } from './schemas/grammaire/ref';
import { gameOpSchema } from './schemas/grammaire/mecanique/declarationsRecursives';
import { jugerSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { lignes, ROOT } from './structures.testkit';

function scannerFixtureDeReferences(nom: string, documents: Readonly<Record<string, unknown>>, defs: readonly SchemaDef[]) {
  const dossier = mkdtempSync(join(tmpdir(), nom));
  try {
    mkdirSync(join(dossier, 'src/data'), { recursive: true });
    cpSync(join(ROOT, 'src/data/schemas/grammaire'), join(dossier, 'src/data/schemas/grammaire'), { recursive: true });
    for (const [file, contenu] of Object.entries(documents)) writeFileSync(join(dossier, 'src/data', file), JSON.stringify(contenu));
    return scannerDonnees(dossier, defs, undefined, undefined, []);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

describe('références et opérations d’un corpus forgé', () => {
  it('fixture Référence scalaire et référence emboîtée : seul l’objet de référence porte la forme cible', () => {
    const defs: SchemaDef[] = [
      { file: 'skills.json', root: 'src/data', famille: 'entite', schema: z.array(z.strictObject({ id: z.string(), label: z.string() })) },
      { file: 'porteur.json', root: 'src/data', famille: 'entite', schema: z.array(z.strictObject({ id: z.string(), label: z.string(), scalaire: idDe('skill'), skillRef: ref('skill') })) },
    ];
    const mesure = scannerFixtureDeReferences('structures-reference-scalaire-', {
      'skills.json': [{ id: 'athletisme', label: 'Compétence témoin' }],
      'porteur.json': [
        { id: 'porteur-a', label: 'Porteur A', scalaire: 'athletisme', skillRef: { id: 'athletisme' } },
        { id: 'porteur-b', label: 'Porteur B', scalaire: 'athletisme', skillRef: { id: 'athletisme' } },
      ],
    }, defs);
    const formes = mesure.formes.filter((f) => f.concept === 'reference' && f.dataset === 'porteur.json');
    expect(formes.find((f) => f.champ === 'scalaire')).toMatchObject({ signature: 'id-nu', statut: 'historique', occurrences: 2, cibles: ['skills.json'] });
    expect(formes.find((f) => f.champ === 'skillRef')).toMatchObject({ signature: 'id', statut: 'cible', occurrences: 2, cibles: ['skills.json'] });
  });
  it('écarte le discriminant d’une GameOp validée au site et conserve les vraies références', () => {
    const expose = { op: 'exposeDisease', disease: { id: 'peste-noire' } };
    const catalogue = z.array(z.strictObject({ id: z.string(), label: z.string() }));
    const ops = z.array(gameOpSchema);
    const porteur = z.array(z.strictObject({
      id: z.string(),
      label: z.string(),
      ops,
      refusees: ops,
      copies: z.array(z.strictObject({ op: z.string(), amount: z.number() })),
    }));
    const defs: SchemaDef[] = [
      { file: 'characteristics.json', root: 'src/data', famille: 'entite', schema: catalogue },
      { file: 'maladies.json', root: 'src/data', famille: 'entite', schema: catalogue },
      { file: 'porteur.json', root: 'src/data', famille: 'entite', schema: porteur },
    ];
    const mesure = scannerFixtureDeReferences('structures-discriminant-op-', {
      'characteristics.json': [{ id: 'corruption', label: 'Homonyme témoin' }],
      'maladies.json': [{ id: 'peste-noire', label: 'Maladie témoin' }],
      'porteur.json': [{
        id: 'porteur',
        label: 'Porteur',
        ops: [{ op: 'corruption', amount: 1 }, expose],
        refusees: [{ op: 'corruption', amount: false }],
        copies: [{ op: 'corruption', amount: 1 }],
      }],
    }, defs);

    expect(mesure.totalOps).toBe(2);
    expect(mesure.autresPorteursDOp.filter(({ dataset }) => dataset === 'porteur.json')).toMatchObject([
      { champ: 'refusees', op: 'corruption', motif: 'charge refusée' },
      { champ: 'copies', op: 'corruption', motif: 'hors site GameOp' },
    ]);
    const references = [...mesure.referencesParPorteur.values()].flatMap((cases) =>
      [...cases].filter(([, occurrence]) => occurrence.dataset === 'porteur.json')
        .map(([cle, occurrence]) => `${occurrence.champ}.${cle}`),
    );
    expect(lignes(references)).toEqual(['copies.op', 'refusees.op']);
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(gameOpSchema, expose))).toContainEqual(
      expect.objectContaining({ path: ['disease', 'id'], type: 'maladie' }),
    );
  });
});

describe('l’enveloppe : ce qu’un document doit porter (contrats positifs)', () => {
  const cle = (c: string, classe: string, n: number) => ({ cle: c, n, parClasse: [{ classe, n }] });

  it('une ENTRÉE DE RACINE sans `id`/`type`/`label`/`source` sort en divergences ; conforme, elle sort vide', () => {
    const neuf = mesurerEnveloppe([
      { document: 'neuf.json', chemin: '(entrées)', portee: 'racine', famille: 'entité', nbEntrees: 3, cles: [cle('code', 'string', 3), cle('nom', 'string', 3)] },
    ]);
    expect(neuf.map((e) => `${e.role} | ${e.cle} | ${e.motif}`).sort()).toEqual([
      'identité | id | clé absente',
      'identité | nom | clé divergente',
      'libellé | label | clé absente',
      'libellé | nom | clé divergente',
      'source | source | clé absente',
      'type de document | type | clé absente',
    ]);
    const conforme = mesurerEnveloppe([
      {
        document: 'ok.json',
        chemin: '(entrées)',
        portee: 'racine',
        famille: 'entité',
        nbEntrees: 3,
        cles: [cle('id', 'string', 3), cle('type', 'string', 3), cle('label', 'string', 3), cle('desc', 'string', 3), cle('source', 'object', 3)],
      },
    ]);
    expect(conforme).toEqual([]);
  });

  /**
   * La PROVENANCE est une ALTERNATIVE dans la grammaire — `source` OU `maison`, jamais ni l'un ni
   * l'autre (`refuserSansProvenance`, `src/data/schemas/grammaire/document.ts`). Le lexique la mesure comme telle :
   * un document maison est CONFORME, un document qui ne dit RIEN reste au dénominateur.
   */
  it('le rôle `source` est satisfait par son ALTERNATIVE `maison` — mais rien ne remplace les deux', () => {
    const groupe = (doc: string, provenance: ReturnType<typeof cle>[]) => ({
      document: doc, chemin: '(entrées)', portee: 'racine' as const, famille: 'entité', nbEntrees: 2,
      cles: [cle('id', 'string', 2), cle('type', 'string', 2), cle('label', 'string', 2), ...provenance],
    });
    const provenance = (doc: string, cles: ReturnType<typeof cle>[]) =>
      mesurerEnveloppe([groupe(doc, cles)]).map((e) => `${e.role} | ${e.cle} | ${e.motif}`);

    expect(provenance('folio.json', [cle('source', 'object', 2)]), 'la CIBLE satisfait le rôle.').toEqual([]);
    expect(provenance('maison.json', [cle('maison', 'string', 2)]), 'l’ALTERNATIVE le satisfait aussi.').toEqual([]);
    expect(provenance('muet.json', []), 'ni folio ni arbitrage : le document reste au dénominateur.').toEqual([
      'source | source | clé absente',
    ]);
  });

  /**
   * Le rôle `source` se mesure selon `exigeSource` (`src/data/schemas/grammaire/sans-livre.ts`) :
   * un type cité EN PROFONDEUR ou SANS LIVRE n'est pas compté.
   */
  it('le rôle `source` compte l’absence selon le régime mesuré du type', () => {
    const muet = (type: string | undefined) =>
      mesurerEnveloppe([
        {
          document: `${type ?? 'anonyme'}.json`, chemin: '(entrées)', portee: 'racine', famille: 'entité', nbEntrees: 2, type,
          cles: [cle('id', 'string', 2), cle('type', 'string', 2), cle('label', 'string', 2)],
        },
      ]).map((e) => `${e.role} | ${e.cle} | ${e.motif}`);
    const absente = ['source | source | clé absente'];
    const [enProfondeur] = Object.keys(SOURCE_EN_PROFONDEUR);
    const [sansLivre] = Object.keys(SANS_LIVRE_DEFINITIF);
    expect(muet(enProfondeur), 'EN PROFONDEUR : la racine ne porte jamais de source.').toEqual([]);
    expect(muet(sansLivre), 'SANS LIVRE : rien d’exigible.').toEqual([]);
    expect(muet('hors-regime'), 'hors régime : l’absence reste au dénominateur.').toEqual(absente);
    expect(muet(undefined), 'sans type : aucun régime ne s’applique.').toEqual(absente);
  });

  /**
   * Le rôle `type de document` est `entiere` : c'est ce qui le rend mesurable SOUS l'entrée de
   * racine. Un document embarqué qui s'annonce (`type: 'scene'`, `type: 'statblock'`) l'annonce sur
   * TOUTES ses entrées — une seule qui ne le porte pas est nommée, portée embarquée comprise.
   */
  it('le `type` d’un document se porte ENTIER : une portée qui l’annonce à moitié est nommée', () => {
    const scenes = (porteuses: number, n: number) => [
      { document: 'projet.json', chemin: 'scenes', portee: 'embarqué' as const, famille: 'entité', nbEntrees: n, cles: [cle('id', 'string', n), cle('label', 'string', n), cle('type', 'string', porteuses)] },
    ];
    expect(
      mesurerEnveloppe(scenes(18, 18)).map((e) => `${e.role} | ${e.cle} | ${e.motif}`),
      'les 18 scènes s’annoncent : rien à mesurer.',
    ).toEqual([]);
    expect(
      mesurerEnveloppe(scenes(17, 18)).map((e) => `${e.role} | ${e.cle} | ${e.motif}:${e.detail} | ${e.entrees}`),
      'une scène qui ne s’annonce plus est NOMMÉE, avec le compte des portées manquantes.',
    ).toEqual(['type de document | type | cible partielle:17/18 | 1']);
    expect(
      mesurerEnveloppe([{ document: 'flow.json', chemin: 'steps', portee: 'embarqué', famille: 'entité', nbEntrees: 4, cles: [cle('id', 'string', 4)] }]),
      'un document embarqué qui n’annonce AUCUN type n’est sommé de rien : `entiere` mesure ce qui est là.',
    ).toEqual([]);
  });

  it('un document EMBARQUÉ n’est sommé de rien : seules ses clés DIVERGENTES comptent', () => {
    const embarque = mesurerEnveloppe([
      { document: 'flow.json', chemin: 'etapes[].effet', portee: 'embarqué', famille: 'entité', nbEntrees: 5, cles: [cle('texte', 'string', 5), cle('nom', 'string', 5), cle('titre', 'string', 5), cle('type', 'string', 5)] },
    ]);
    // `titre` est la forme CIBLE de son rôle (sous-titre) : seules les graphies divergentes `texte` et `nom` sont relevées.
    expect(embarque.map((e) => `${e.role} | ${e.cle} | ${e.motif}`).sort()).toEqual([
      'identité | nom | clé divergente',
      'libellé | nom | clé divergente',
      'prose | texte | clé divergente',
    ]);
  });

  it('le rôle PROSE ne voit que ses divergentes DÉCLARÉES — une graphie hors lexique lui échappe', () => {
    const groupe = (doc: string, c: string) => ({
      document: doc, chemin: '(entrées)', portee: 'racine' as const, famille: 'entité' as const, nbEntrees: 2,
      cles: [cle('id', 'string', 2), cle('label', 'string', 2), cle('source', 'object', 2), cle(c, 'string', 2)],
    });
    const prose = (doc: string, c: string) =>
      mesurerEnveloppe([groupe(doc, c)]).filter((e) => e.role === 'prose').map((e) => `${e.cle} | ${e.motif}`);

    expect(prose('divergente.json', 'texte'), 'une divergente DÉCLARÉE est mesurée.').toEqual(['texte | clé divergente']);
    expect(prose('cible.json', 'desc'), 'la CIBLE du rôle n’est pas une divergence.').toEqual([]);
    // La mesure ne voit que ses divergentes déclarées — une graphie hors lexique lui échappe.
    // La clé sonde est FORGÉE pour n'entrer JAMAIS au lexique : une graphie plausible (`paragraphe`) ferait
    // rougir cette assertion le jour où elle y entrerait, et l'angle mort disparaîtrait de la mesure.
    expect(prose('inconnue.json', 'proseInconnueSonde')).toEqual([]);
  });
});

describe('`{texte}` : la forme DÉCLARÉE ne couvre que l’irréductible narratif (#1463 L0, #624)', () => {
  const forme = (source: Pick<ReturnType<typeof scannerDonnees>, 'formes'>, signature: string) =>
    source.formes.find(
      (f) => f.concept === 'reference' && f.dataset === 'careerLevels.json' && f.champ === 'trappings' && f.signature === signature,
    );

  it('fixture Dotation et homonymes : un texte résout seulement vers le libellé d’une possession de sa cible majoritaire', () => {
    const catalogue = z.array(z.strictObject({ id: z.string(), label: z.string() }));
    const defs: SchemaDef[] = [
      { file: 'trappings.json', root: 'src/data', famille: 'entite', schema: catalogue },
      { file: 'careers.json', root: 'src/data', famille: 'entite', schema: catalogue },
      { file: 'careerLevels.json', root: 'src/data', famille: 'entite', schema: z.array(z.strictObject({ id: z.string(), label: z.string(), trappings: z.array(z.union([ref('trapping'), z.strictObject({ texte: z.string() })])) })) },
    ];
    const mesure = scannerFixtureDeReferences('structures-dotation-homonymes-', {
      'trappings.json': [{ id: 'dague', label: 'Dague' }, { id: 'arme-simple', label: 'Arme simple' }, { id: 'bouclier', label: 'Bouclier' }],
      'careers.json': [{ id: 'intrus', label: 'Métier étranger' }, { id: 'Dague', label: 'Rôle étranger' }],
      'careerLevels.json': [{ id: 'niveau-temoin', label: 'Niveau témoin', trappings: [{ id: 'dague' }, { id: 'arme-simple' }, { id: 'bouclier' }, { texte: 'Dague' }, { texte: 'intrus' }, { texte: 'Sa Honte' }] }],
    }, defs);
    expect(forme(mesure, 'texte (résolvable)')).toMatchObject({ statut: 'divergente', occurrences: 1, cibles: ['trappings.json'] });
    expect(forme(mesure, 'texte')).toMatchObject({ statut: 'declaree', occurrences: 2 });
  });
});

describe('marcheur du scan : le champ porteur d’un objet (`parcourir`)', () => {
  it('fixture : les options d’un choix `{pick, of}` comptent sous le champ du choix ; un `of` sans `pick` reste son propre champ', () => {
    const mesure = scannerFixtureDeReferences('structures-feuilles-de-choix-', {
      'trappings.json': [{ id: 'dague', label: 'Dague' }, { id: 'corde', label: 'Corde' }],
      'talents.json': [{ id: 'haine', label: 'Haine' }],
      'niveaux.json': [{
        id: 'n1',
        label: 'N1',
        trappings: [{ id: 'dague' }, { pick: 1, of: [{ id: 'dague' }, { id: 'corde' }] }],
        talents: [{ id: 'haine' }, { pick: 1, of: [{ id: 'haine' }] }],
        bonus: { tirage: 2, of: [{ id: 'dague' }, { id: 'corde' }] },
      }],
    }, []);
    const occurrences = (champ: string) => mesure.occurrencesDeReference.filter((o) => o.dataset === 'niveaux.json' && o.champ === champ).length;
    expect({ trappings: occurrences('trappings'), talents: occurrences('talents'), of: occurrences('of') }).toEqual({ trappings: 3, talents: 2, of: 2 });
    expect(mesure.ambigues.filter((a) => a.dataset === 'niveaux.json'), 'une option de choix comptée sous un couple qui mêle les référents du porteur et d’autres').toEqual([]);
  });
});

/**
 * COLLECTION À CLÉ DÉCLARÉE (#1897) : une carte de record que le schéma MARQUE (`marquerCollection`)
 * n'est jamais hors strate — ni invisible, ni orpheline — et le classement valeur/référence la lit
 * comme tout objet (`TERMES_COLLECTION_A_CLE`, `scripts/docs/lib/structures-lexique.mts`).
 */
describe('collection à clé déclarée : la carte d’un record MARQUÉ n’est jamais hors strate', () => {
  const expositionDeSonde: DeclarationExposition = { codex: { keys: ['sondes'] }, edit: { dataset: 'sonde.json' } };
  const carte = <S extends z.ZodType>(s: S) => marquerCollection(s, marqueDeRecord());
  const cotes = z.strictObject({ a: z.number(), b: z.number() });
  const renvois = z.strictObject({ a: z.string(), b: z.string() });
  const x = document(
    'x',
    'config',
    { t: carte(cotes), tNue: cotes, r: carte(renvois), u: carte(z.strictObject({ fooId: z.string() })) },
    { t: { label: 'T' }, tNue: { label: 'T nue' }, r: { label: 'R' }, u: { label: 'U' } },
    expositionDeSonde,
  );
  const alpha = document('alpha', 'entite', {}, {}, expositionDeSonde);
  const DEFS_FIXTURE: SchemaDef[] = [
    { file: 'x.json', root: 'src/data', famille: 'config', schema: x.schema },
    { file: 'alpha.json', root: 'src/data', famille: 'entite', schema: alpha.schema },
  ];
  const dossier = mkdtempSync(join(tmpdir(), 'structures-collection-'));
  afterAll(() => rmSync(dossier, { recursive: true, force: true }));
  mkdirSync(join(dossier, 'src/data'), { recursive: true });
  cpSync(join(ROOT, 'src/data/schemas/grammaire'), join(dossier, 'src/data/schemas/grammaire'), { recursive: true });
  writeFileSync(join(dossier, 'src/data/alpha.json'), JSON.stringify([{ id: 'renvoi-un', type: 'alpha', label: 'Renvoi un', maison: 'sonde' }, { id: 'renvoi-deux', type: 'alpha', label: 'Renvoi deux', maison: 'sonde' }]));
  writeFileSync(
    join(dossier, 'src/data/x.json'),
    JSON.stringify({
      id: 'x',
      type: 'x',
      label: 'X',
      maison: 'sonde',
      t: { a: 1, b: 2 },
      tNue: { a: 3, b: 4 },
      r: { a: 'renvoi-un', b: 'renvoi-deux' },
      u: { fooId: 'renvoi-absent' },
    }),
  );
  const fixture = scannerDonnees(dossier, DEFS_FIXTURE, undefined, undefined, []);
  const brut = fixture.brutParNom.get('x.json') as Record<string, object>;
  it('la carte marquée est une collection relevée et n’est pas invisible ; sa jumelle NON marquée l’est', () => {
    expect(fixture.collections.filter((c) => c.dataset === 'x.json').map((c) => c.cle)).toEqual(['x.json#t', 'x.json#r', 'x.json#u']);
    expect(fixture.objets.collectionsACle).toBe(3);
    expect(fixture.objets.invisibles, 'seule la jumelle NON marquée `tNue` reste hors strate : une carte marquée y est comptée.').toBe(1);
  });

  it('une carte marquée dont les valeurs RÉSOLVENT reste PORTEUR de références, case par case', () => {
    expect([...(fixture.referencesParPorteur.get(brut.r)?.keys() ?? [])].sort(), 'le classement a sauté la carte marquée.').toEqual(['a', 'b']);
  });

  it('une carte marquée dont une clé `…Id` ne résout pas n’est pas orpheline', () => {
    expect(fixture.orphelines.filter((o) => o.dataset === 'x.json').map((o) => `${o.champ} | ${o.signature}`)).toEqual([]);
  });
});

/**
 * CLÉS PORTÉES (`clesPortees`) : une clé déclarée d'un document A que seule porte une ENTRÉE PARTIELLE
 * de A embarquée dans un document B est PORTÉE par la donnée — c'est le schéma de A qui la valide
 * (volet « formes DÉCLARÉES jamais observées » ci-dessus).
 */
describe('clés portées : l’entrée PARTIELLE embarquée d’un document porte ses clés', () => {
  const expositionDeSonde: DeclarationExposition = { codex: { keys: ['sondes'] }, edit: { dataset: 'sonde.json' } };
  const a = document(
    'a',
    'entite',
    { cible: z.number().optional(), autre: z.string().optional(), sous: z.strictObject({ cible: z.number() }).optional() },
    { cible: { label: 'Cible' }, autre: { label: 'Autre' }, sous: { label: 'Sous' } },
    expositionDeSonde,
  );
  const b = z.strictObject({
    pnjs: z.array(z.strictObject({ id: z.string(), profil: a.entreePartielle.optional() })).optional(),
    leurre: z.strictObject({ cible: z.number() }).optional(),
    union: z.union([a.entreePartielle, z.strictObject({ cible: z.number(), etranger: z.string() })]).optional(),
  });
  const defs = [
    { file: 'a.json', schema: a.schema },
    { file: 'b.json', schema: b },
  ];
  const documents = [
    { nom: 'a.json', clesNiveau1: [{ cle: 'id' }] },
    { nom: 'b.json', clesNiveau1: [{ cle: 'pnjs' }] },
  ];
  const portees = (brutB: unknown) =>
    clesPortees(documents, entreesPartiellesEmbarquees(new Map<string, unknown>([['a.json', [{ id: 'x' }]], ['b.json', brutB]]), defs));

  it('une clé de A portée SEULEMENT par l’entrée partielle de A embarquée dans B est portée pour A', () => {
    const p = portees({ pnjs: [{ id: 'p', profil: { cible: 3 } }] });
    expect([...p.get('a.json')!].sort()).toEqual(['cible', 'id']);
    expect([...p.get('b.json')!]).toEqual(['pnjs']);
  });

  it('opposé : la même clé ABSENTE de l’entrée partielle n’est pas portée', () => {
    expect([...portees({ pnjs: [{ id: 'p', profil: { autre: 'z' } }] }).get('a.json')!].sort()).toEqual(['autre', 'id']);
  });

  it('opposé : une clé de même nom portée par un objet de B qui n’est PAS l’entrée partielle de A n’est pas portée pour A', () => {
    expect([...portees({ leurre: { cible: 1 }, pnjs: [{ id: 'p' }] }).get('a.json')!]).toEqual(['id']);
  });

  it('opposé : une clé portée par un DESCENDANT de l’entrée partielle n’est pas une clé de niveau 1 de A', () => {
    expect([...portees({ pnjs: [{ id: 'p', profil: { sous: { cible: 1 } } }] }).get('a.json')!].sort()).toEqual(['id', 'sous']);
  });

  it('union simple : la valeur qui prend l’AUTRE branche ne porte rien pour A ; celle qui est une entrée partielle de A, si', () => {
    expect([...portees({ union: { cible: 1, etranger: 'x' } }).get('a.json')!]).toEqual(['id']);
    expect([...portees({ union: { cible: 1 } }).get('a.json')!].sort()).toEqual(['cible', 'id']);
  });
});

/**
 * FORMES d'une entrée PARTIELLE embarquée (`entreesPartiellesEmbarquees`) : l'objet repéré est une
 * ENTRÉE du document D qu'il complète — ses enfants sont mesurés sur les sites de D, jamais sur ceux de
 * l'hôte, et il n'entre pas dans la mesure d'enveloppe de D (un patch n'est sommé de rien).
 */
describe('formes : l’entrée PARTIELLE embarquée est mesurée comme une entrée de son document', () => {
  const expositionDeSonde: DeclarationExposition = { codex: { keys: ['sondes'] }, edit: { dataset: 'sonde.json' } };
  const lien = z.strictObject({ cibleId: z.string() });
  const alpha = document('alpha', 'entite', {}, {}, expositionDeSonde);
  const a = document('a', 'entite', { liens: z.array(lien).optional() }, { liens: { label: 'Liens' } }, expositionDeSonde);
  const b = z.strictObject({
    pnjs: z.array(z.strictObject({ id: z.string(), profil: a.entreePartielle.optional() })),
    leurre: z.strictObject({ liens: z.array(lien) }),
  });
  const DEFS_FIXTURE: SchemaDef[] = [
    { file: 'alpha.json', root: 'src/data', famille: 'entite', schema: alpha.schema },
    { file: 'a.json', root: 'src/data', famille: 'entite', schema: a.schema },
    { file: 'b.json', root: 'src/data', famille: 'config', schema: b },
  ];
  const dossier = mkdtempSync(join(tmpdir(), 'structures-partielle-'));
  afterAll(() => rmSync(dossier, { recursive: true, force: true }));
  mkdirSync(join(dossier, 'src/data'), { recursive: true });
  cpSync(join(ROOT, 'src/data/schemas/grammaire'), join(dossier, 'src/data/schemas/grammaire'), { recursive: true });
  writeFileSync(join(dossier, 'src/data/alpha.json'), JSON.stringify([{ id: 'renvoi-un', type: 'alpha', label: 'Renvoi un', maison: 'sonde' }]));
  writeFileSync(join(dossier, 'src/data/a.json'), JSON.stringify([{ id: 'a1', type: 'a', label: 'A1', maison: 'sonde' }]));
  writeFileSync(
    join(dossier, 'src/data/b.json'),
    JSON.stringify({ pnjs: [{ id: 'p', profil: { liens: [{ cibleId: 'renvoi-un' }] } }], leurre: { liens: [{ cibleId: 'renvoi-un' }] } }),
  );
  const fixture = scannerDonnees(dossier, DEFS_FIXTURE, undefined, undefined, []);
  const formesDesLiens = () =>
    fixture.formes.filter((f) => f.champ === 'liens').map((f) => `${f.concept} | ${f.dataset} | ${f.signature} | ${f.occurrences}`);

  it('l’enfant de l’entrée partielle est compté sous son document ; le même enfant hors entrée partielle reste à l’hôte', () => {
    expect(formesDesLiens()).toEqual(['reference | a.json | cibleId | 1', 'reference | b.json | cibleId | 1']);
  });

  it('l’entrée partielle n’est ni orpheline, ni invisible, ni document embarqué de l’hôte', () => {
    expect(fixture.orphelines.filter((o) => o.champ === 'profil')).toEqual([]);
    expect(fixture.objets.invisibles, 'seul le `leurre` reste hors strate, jamais l’entrée partielle.').toBe(1);
    expect(fixture.groupesEnveloppe.filter((g) => g.chemin.includes('profil'))).toEqual([]);
  });

  it('l’entrée partielle n’entre pas dans la mesure d’enveloppe de son document (un patch n’est sommé de rien)', () => {
    expect(fixture.enveloppe.filter((e) => e.document === 'a.json')).toEqual([]);
    expect(fixture.groupesEnveloppe.find((g) => g.document === 'a.json' && g.portee === 'racine')?.nbEntrees).toBe(1);
  });
});

/**
 * SIGNATURE PROJETÉE d'un objet de référence (`signatureProjetee`) : une clé dont la valeur est une
 * réf canonique `{ id }` qui résout compte comme une clé qui résout. Migrer UNE clé scalaire d'un
 * objet vers `ref(…)` ne change donc pas l'identité de son site ; un objet dont toutes les réfs sont
 * canoniques n'est pas un site de forme (#2972).
 */
describe('signature projetée : une réf `{ id }` imbriquée qui résout reste une clé de la signature', () => {
  const expositionDeSonde: DeclarationExposition = { codex: { keys: ['sondes'] }, edit: { dataset: 'sonde.json' } };
  const alpha = document('alpha', 'entite', {}, {}, expositionDeSonde);
  const x = document(
    'x',
    'config',
    { a: z.array(z.unknown()), b: z.array(z.unknown()), c: z.array(z.unknown()) },
    { a: { label: 'A' }, b: { label: 'B' }, c: { label: 'C' } },
    expositionDeSonde,
  );
  const DEFS_FIXTURE: SchemaDef[] = [
    { file: 'alpha.json', root: 'src/data', famille: 'entite', schema: alpha.schema },
    { file: 'x.json', root: 'src/data', famille: 'config', schema: x.schema },
  ];
  const dossier = mkdtempSync(join(tmpdir(), 'structures-signature-'));
  afterAll(() => rmSync(dossier, { recursive: true, force: true }));
  mkdirSync(join(dossier, 'src/data'), { recursive: true });
  cpSync(join(ROOT, 'src/data/schemas/grammaire'), join(dossier, 'src/data/schemas/grammaire'), { recursive: true });
  writeFileSync(join(dossier, 'src/data/alpha.json'), JSON.stringify([{ id: 'espece-un', maison: 'sonde' }, { id: 'tenue-un', maison: 'sonde' }]));
  const deuxScalaires = { species: 'espece-un', tenue: 'tenue-un' };
  writeFileSync(
    join(dossier, 'src/data/x.json'),
    JSON.stringify({
      id: 'x',
      maison: 'sonde',
      a: [deuxScalaires],
      b: [deuxScalaires, { species: 'espece-un', tenue: { id: 'tenue-un' } }],
      c: [{ species: { id: 'espece-un' }, tenue: { id: 'tenue-un' } }],
    }),
  );
  const fixture = scannerDonnees(dossier, DEFS_FIXTURE, undefined, undefined, []);
  const sitesDe = (champ: string) =>
    fixture.formes.filter((f) => f.dataset === 'x.json' && f.champ === champ).map((f) => `${f.signature} | ${f.occurrences}`);

  it('deux scalaires qui résolvent : signature `species,tenue`', () => {
    expect(sitesDe('a')).toEqual(['species,tenue | 1']);
  });

  it('une des deux clés migrée en `{ id }` : même signature, donc même site que le tout-scalaire', () => {
    expect(sitesDe('b'), 'la clé `tenue: { id }` est repliée en `+…` : la migration d’une clé change l’identité du site.').toEqual([
      'species,tenue | 2',
    ]);
  });

  it('toutes les réfs canoniques : le porteur n’est plus une référence, il se classe comme tout objet (ici hors strate)', () => {
    expect(sitesDe('c')).toEqual([]);
    expect(fixture.orphelines.filter((o) => o.dataset === 'x.json' && o.champ === 'c')).toEqual([]);
    expect(
      fixture.objets.invisibles,
      'un porteur de réfs canoniques garde sa structure propre : le scan ne s’aveugle pas sur lui.',
    ).toBe(1);
  });
});
