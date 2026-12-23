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

/** `document` dont le repère `r` vaut `id`, sur une copie : la valeur au `path`, ou la clé d'un record. */
function avecLId(document: unknown, r: RepereDeMesure, id: string): unknown {
  const copie = structuredClone(document);
  const parent = auChemin(copie, r.path.slice(0, -1)) as Record<PropertyKey, unknown>;
  const cle = r.path[r.path.length - 1];
  if (r.parCle) {
    parent[id] = parent[cle];
    delete parent[cle];
  } else parent[cle] = id;
  return copie;
}

/** Le document réduit à l'entrée qui porte le repère `r`, et `r` dans ce document ; un document sans liste d'entrées reste entier. */
function porteurDe(document: unknown, r: RepereDeMesure): { document: unknown; repere: RepereDeMesure } {
  const [entree, ...reste] = r.path;
  if (!Array.isArray(document) || typeof entree !== 'number') return { document, repere: r };
  return { document: [document[entree]], repere: { ...r, path: [0, ...reste] } };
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
      const vues = new Set<string>();
      return jugerSousCatalogue(cat, () => reperesDuParse(schema, document)).flatMap((r) => {
        const forme = formeDu(r);
        if (vues.has(forme)) return [];
        vues.add(forme);
        cas++;
        const porteur = porteurDe(document, r);
        const juge = (d: unknown) => parserSousCatalogue(schema, d, cat).success;
        const seul = porteur.document !== document && juge(porteur.document);
        const mort = seul ? avecLId(porteur.document, porteur.repere, ID_MORT) : avecLId(document, r, ID_MORT);
        return juge(mort) ? [`${file} ${forme}`] : [];
      });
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
