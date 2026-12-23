/**
 * La BASE LIVRÉE sous le catalogue du processus (#5070) : `parserSousCatalogue(schema, v, catalogueDuProcessus())`
 * accepte chaque document en sa forme disque, et refuse une référence morte à chaque forme de repère de chaque document.
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { jugerSousCatalogue, parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { idDe, reperesDuParse, type RepereDeMesure } from './schemas/grammaire/ref';
import { idsDe } from './schemas/catalogue/ids';
import { especeDApparenceSchema } from './schemas/grammaire/valeurs';
import { SCHEMA_DEFS } from './schemas/_registry.generated';
import { projetSchema } from './schemas/defs-scenes/projet';
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import { versDisque } from './schemas/grammaire/prose';
import { auChemin } from '../lib/objet.mjs';

const ID_MORT = 'id-mort-de-l-equivalence';

const disqueDu = (fichier: string): unknown => versDisque(BIBLIOTHEQUE[fichier]);

describe('parserSousCatalogue — chaque document de la bibliothèque, en sa forme disque', () => {
  it('chaque document livré est accepté', () => {
    const cat = catalogueDuProcessus();
    const refus = SCHEMA_DEFS.flatMap(({ file, schema }) => (parserSousCatalogue(schema as z.ZodType, disqueDu(file), cat).success ? [] : [file]));
    expect(refus, `${refus.length} refus sur ${SCHEMA_DEFS.length} documents`).toEqual([]);
  });
});

/** `document` dont chaque repère de `reperes` vaut `id`, sur une copie : la valeur au `path`, ou la clé d'un record. */
function avecLId(document: unknown, reperes: readonly RepereDeMesure[], id: string): unknown {
  const copie = structuredClone(document);
  for (const r of reperes) {
    const parent = auChemin(copie, r.path.slice(0, -1)) as Record<PropertyKey, unknown>;
    const cle = r.path[r.path.length - 1];
    if (r.parCle) {
      parent[id] = parent[cle];
      delete parent[cle];
    } else parent[cle] = id;
  }
  return copie;
}

/** La forme d'un repère, indices de liste effacés : un id mort par forme suffit à juger sa feuille. */
const formeDu = (r: RepereDeMesure): string => `${String(r.type)}|${r.parCle}|${r.path.map((s) => (typeof s === 'number' ? '*' : String(s))).join('.')}`;

describe('une référence morte — chaque forme de repère de chaque document', () => {
  it('est refusée', { timeout: 60_000 }, () => {
    const cat = catalogueDuProcessus();
    const documents = [
      ...SCHEMA_DEFS.map(({ file, schema }) => ({ file, schema: schema as z.ZodType, document: disqueDu(file) })),
      { file: 'paquet-de-test.json', schema: projetSchema as z.ZodType, document: versDisque(paquetDeTest) },
    ];
    let cas = 0;
    const ecarts = documents.flatMap(({ file, schema, document }) => {
      const parForme = new Map<string, RepereDeMesure>();
      for (const r of jugerSousCatalogue(cat, () => reperesDuParse(schema, document))) if (!parForme.has(formeDu(r))) parForme.set(formeDu(r), r);
      cas += parForme.size;
      // Une lecture refuse d'un coup chaque valeur morte, nommée à son propre chemin ; celle qu'elle n'y nomme pas (clé de record,
      // branche d'union) se juge seule.
      const ensemble = parserSousCatalogue(schema, avecLId(document, [...parForme.values()].filter((r) => !r.parCle), ID_MORT), cat);
      const refusees = new Set((ensemble.success ? [] : ensemble.error.issues).filter((i) => i.message.includes(ID_MORT)).map((i) => i.path.join('.')));
      return [...parForme].flatMap(([forme, r]) => ((!r.parCle && refusees.has(r.path.join('.')))
        || !parserSousCatalogue(schema, avecLId(document, [r], ID_MORT), cat).success ? [] : [`${file} ${forme}`]));
    });
    expect(ecarts, `${ecarts.length} forme(s) admise(s) sur ${cas}`).toEqual([]);
  });
});

describe('UNION d’ids sous le catalogue du processus', () => {
  it('`especeDApparenceSchema` admet `humain`', () => {
    expect(parserSousCatalogue(especeDApparenceSchema, 'humain', catalogueDuProcessus()).success).toBe(true);
  });

  it('une union de deux espaces admet l’id du second, et refuse l’id mort', () => {
    const union = z.union([z.strictObject({ x: idDe('trait') }), z.strictObject({ x: idDe('skill') })]);
    const competence = [...idsDe('skill', catalogueDuProcessus())][0];
    expect(parserSousCatalogue(union, { x: competence }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(union, { x: ID_MORT }, catalogueDuProcessus()).success).toBe(false);
  });
});
