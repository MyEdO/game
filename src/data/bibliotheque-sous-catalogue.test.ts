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
import { especeDApparenceSchema } from './schemas/grammaire/valeurs/objets';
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
    const refus = SCHEMA_DEFS.flatMap(({ file, schema }) => {
      const r = parserSousCatalogue(schema as z.ZodType, disqueDu(file), cat);
      return r.success ? [] : [`${file} : ${r.error.issues[0].path.join('.')} : ${r.error.issues[0].message}`];
    });
    expect(refus, `${refus.length} refus sur ${SCHEMA_DEFS.length} documents`).toEqual([]);
  });
});

/** Pose `id` au repère `r` de `document` : la valeur au `path`, ou la clé d'un record. */
function poserLId(document: unknown, r: RepereDeMesure, id: string): void {
  const parent = auChemin(document, r.path.slice(0, -1)) as Record<PropertyKey, unknown>;
  const cle = r.path[r.path.length - 1];
  if (r.parCle) {
    parent[id] = parent[cle];
    delete parent[cle];
  } else parent[cle] = id;
}

/** Ceux de `reperes` que `document` admet morts. Un parse les porte tous, chacun son id, les clés après les valeurs et de la
 *  plus profonde à la moins profonde ; ceux dont aucune faute ne nomme la place repassent ensemble, tant qu'un parse en
 *  nomme, puis chacun seul, dans son entrée d'abord quand elle se parse sans le reste du document. */
function admisMorts(schema: z.ZodType, document: unknown, reperes: readonly RepereDeMesure[], cat: ReturnType<typeof catalogueDuProcessus>): RepereDeMesure[] {
  const parse = (morts: readonly { r: RepereDeMesure; id: string }[], porteur: unknown = document) => {
    const pose = structuredClone(porteur);
    for (const { r, id } of morts) poserLId(pose, r, id);
    return parserSousCatalogue(schema, pose, cat);
  };
  let restants = reperes.map((r, i) => ({ r, id: `${ID_MORT}-${i}` }))
    .sort((a, b) => Number(a.r.parCle) - Number(b.r.parCle) || b.r.path.length - a.r.path.length);
  for (let avant = Infinity; restants.length && restants.length < avant;) {
    avant = restants.length;
    const fautes = new Set(parse(restants).error?.issues.map(({ path }) => JSON.stringify(path)));
    restants = restants.filter(({ r, id }) => !fautes.has(JSON.stringify(r.parCle ? [...r.path.slice(0, -1), id] : r.path)));
  }
  const refuseDansSonEntree = ({ r, id }: { r: RepereDeMesure; id: string }): boolean => {
    const [rang, ...reste] = r.path;
    if (!Array.isArray(document) || typeof rang !== 'number') return false;
    const entree = [document[rang]];
    return parse([], entree).success && !parse([{ r: { ...r, path: [0, ...reste] }, id }], entree).success;
  };
  return restants.filter((mort) => !refuseDansSonEntree(mort) && parse([mort]).success).map(({ r }) => r);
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
      const formes = new Map<string, RepereDeMesure>();
      for (const r of jugerSousCatalogue(cat, () => reperesDuParse(schema, document))) if (!formes.has(formeDu(r))) formes.set(formeDu(r), r);
      cas += formes.size;
      return admisMorts(schema, document, [...formes.values()], cat).map((r) => `${file} ${formeDu(r)}`);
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
