/**
 * PARSE DE MESURE (`reperesDuParse`, `grammaire/ref.ts`) — le côté DÉCLARÉ du volet SLOTS
 * (`docs/structures-donnees.md` §6) est ce que `idDe` valide au parse. Ce banc tient :
 *  - le PATH de donnée de chaque repère, à travers la récursion (`z.lazy`), l'union (première branche
 *    propre), la clé de record, et le report d'une issue de payload d'op (`gameOpSchema`) ;
 *  - la BORNE du mode : aucun parse hors `reperesDuParse` n'émet de repère, même quand il lève ;
 *  - la GARDE DU MASQUAGE : sur les documents des deux racines, aucun nœud ne fait perdre au parse de
 *    mesure une référence que le parse normal valide.
 */
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { familleDuRepere, idDe, mesureDuParse, recordDIds, reperesDuParse, declarationDeFeuilleDId, type FeuilleDId } from './ref';
import { idsDe } from '../catalogue/ids';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { INSTANCIABLE_PAR_ID } from './sousListes';
import { famillesConstruites } from './mecanique/familles';
import { gameOpSchema } from './mecanique/declarationsRecursives';
import { refDEtatSchema } from './mecanique/valeursDOp';
import { OBJETS_DU_PROJET } from './valeurs/objets';
import { ouReserve } from './valeurs/plages';
import { declarationDEnfants, descendre } from './descente';
import { IDS_PAR_ESPACE } from '../../_ids.generated';
import { DEFS_DE_DOCUMENT } from '../validate';
import { collectionDuCatalogue } from '../catalogue/catalogue';
import { lireDocuments } from '../../../../scripts/docs/lib/documents-de-donnee.mjs';
import { jugerSousCatalogue, parserSousCatalogue } from '../catalogue/references';

const COMPETENCE = IDS_PAR_ESPACE['skills.json'][0];
const TALENT = IDS_PAR_ESPACE['talents.json'][0];
const TRAIT = IDS_PAR_ESPACE['traits.json'][0];
const POSTE = IDS_PAR_ESPACE['stations.json'][0];

type Flux = { skill?: string; steps?: Flux[] };
const flux: z.ZodType<Flux> = z.lazy(() => z.strictObject({ skill: idDe('skill').optional(), steps: z.array(flux).optional() }));

describe('reperesDuParse — le path de DONNÉE de chaque référence validée par `idDe`', () => {
  it('RÉCURSION : un flux imbriqué sur deux niveaux rend chaque `skill` à son path', () => {
    const donnee = { skill: COMPETENCE, steps: [{ steps: [{ skill: COMPETENCE }] }] };
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(flux, donnee))).toEqual([
      { path: ['skill'], type: 'skill', parCle: false },
      { path: ['steps', 0, 'steps', 0, 'skill'], type: 'skill', parCle: false },
    ]);
  });

  it('PAYLOAD D’OP : le repère traverse le re-parse de `gameOpSchema`, à son path dans l’op', () => {
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(z.array(gameOpSchema), [{ op: 'domeWard', trait: { id: TRAIT, value: 1 } }]))).toEqual([
      { path: [0, 'trait', 'id'], type: 'trait', parCle: false },
    ]);
  });

  it('REPORT D’UNE ISSUE DE PAYLOAD : `gameOpSchema` garde son `code`, son `path` et ses `params`', () => {
    const r = gameOpSchema.safeParse({ op: 'domeWard', trait: { id: 3, value: 1 } });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => ({ code: i.code, path: i.path }))).toEqual([{ code: 'invalid_type', path: ['trait', 'id'] }]);
    // Les `params` sont ceux du repère : sans eux, le type du slot se perdrait au report.
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(gameOpSchema, { op: 'domeWard', trait: { id: TRAIT, value: 1 } })).map((r) => r.type)).toEqual(['trait']);
  });

  it('UNION : seule la PREMIÈRE branche propre compte — celle que le parse normal choisit', () => {
    // Les deux branches sont propres, et la seconde rend un repère de plus : le parse normal prend la
    // branche 0 (objet ouvert), où `b` n'est validé contre aucun registre.
    const u = z.union([z.looseObject({ a: idDe('skill') }), z.strictObject({ a: idDe('skill'), b: idDe('talent') })]);
    expect(parserSousCatalogue(u, { a: COMPETENCE, b: 'zzz-inconnu' }, catalogueDuProcessus()).success).toBe(true);
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(u, { a: COMPETENCE, b: TALENT }))).toEqual([{ path: ['a'], type: 'skill', parCle: false }]);
    // Une branche en FAUTE qui précède n'est pas propre : la première branche PROPRE est la seconde.
    const v = z.union([z.strictObject({ k: z.number() }), z.strictObject({ k: idDe('skill') })]);
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(z.array(v), [{ k: 1 }, { k: COMPETENCE }]))).toEqual([{ path: [1, 'k'], type: 'skill', parCle: false }]);
  });

  it('VALEUR RÉSERVÉE : la branche réservée d’`ouReserve`, littéral comme `enumNomme`, ne pose aucun repère', () => {
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(refDEtatSchema, { id: 'sonne' }))).toEqual([{ path: ['id'], type: 'etat', parCle: false }]);
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(refDEtatSchema, { id: 'petrifie' }))).toEqual([]);
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(ouReserve(idDe('skill'), '*'), '*'))).toEqual([]);
  });

  it('CLÉ DE RECORD : la référence portée par une clé est rendue `parCle`', () => {
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(z.record(idDe('station'), z.number()), { [POSTE]: 3 }))).toEqual([{ path: [POSTE], type: 'station', parCle: true }]);
  });

  it('`recordDIds` : la clé est rendue `parCle`, la référence de sa valeur à son path', () => {
    const s = recordDIds('station', z.strictObject({ s: idDe('skill') }));
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(s, { [POSTE]: { s: COMPETENCE } }))).toEqual([
      { path: [POSTE, 's'], type: 'skill', parCle: false },
      { path: [POSTE], type: 'station', parCle: true },
    ]);
    expect(parserSousCatalogue(s, { [POSTE]: { s: COMPETENCE } }, catalogueDuProcessus()).success, 'hors mesure, le record valide sans issue').toBe(true);
  });

  it('une donnée INVALIDE au parse normal LÈVE en nommant le path — jamais un slot en moins en silence', () => {
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(flux, { steps: [{ skill: 'zzz-inconnue' }] }))).toThrow(/« custom » à « steps\.0\.skill »/);
  });

  it('un RAFFINEMENT posé en SORTIE de la feuille est jugé au parse normal : hors borne LÈVE, dans la borne rend son slot', () => {
    const borne = z.strictObject({
      id: idDe('skill').transform((v, ctx) => {
        if (v === COMPETENCE) return v;
        ctx.addIssue({ code: 'custom', input: v, message: `borne : « ${v} » hors de la paire` });
        return z.NEVER;
      }),
    });
    const autre = IDS_PAR_ESPACE['skills.json'].find((x) => x !== COMPETENCE)!;
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(borne, { id: autre }))).toThrow(new RegExp(`« custom » à « id » \\(borne : « ${autre} »`));
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(borne, { id: COMPETENCE }))).toEqual([{ path: ['id'], type: 'skill', parCle: false }]);
  });
});

describe('le mode de mesure est BORNÉ à l’appel de `reperesDuParse`', () => {
  it('aucun parse ordinaire n’émet de repère, avant comme après une mesure — y compris une mesure qui lève', () => {
    const feuille = idDe('skill');
    expect(parserSousCatalogue(feuille, COMPETENCE, catalogueDuProcessus()).success).toBe(true);
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(feuille, COMPETENCE))).toHaveLength(1);
    expect(parserSousCatalogue(feuille, COMPETENCE, catalogueDuProcessus()).success).toBe(true);
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(feuille, 'zzz-inconnue'))).toThrow(/« custom » à « \(racine\) » \(« zzz-inconnue » est absent/);
    expect(parserSousCatalogue(feuille, COMPETENCE, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'domeWard', trait: { id: TRAIT, value: 1 } }, catalogueDuProcessus()).success).toBe(true);
  });
});

// ============================================================================
// GARDE DU MASQUAGE. Au parse de mesure, une validation réussie d'`idDe` rend une issue (le repère) :
// tout nœud dont le parse dépend de la présence d'une issue chez un enfant peut perdre ce repère. Chaque
// document est parsé deux fois (normal, mesure) sous des schémas instrumentés LE TEMPS DU TEST, rien
// n'étant posé dans le code de production. Trois fautes, nommées par le path de schéma du nœud :
//  - AVALEMENT : un nœud rend un résultat sans issue alors qu'un enfant lui a rendu des repères seuls ;
//  - SAUT : une feuille validée au parse normal n'est plus exécutée au parse de mesure (un id ABSENT
//    de l'espace d'une feuille OUVERTE n'est pas une référence : il n'émet aucun repère, et ne compte pas) ;
//  - COUVERTURE : un repère rendu vient d'une feuille que la marche instrumentée n'a pas atteinte.
// Les deux familles de repère y passent : la référence (feuille `idDe`, objet qui ouvre une portée locale) et le
// répartiteur d'op (`declarationDEnfants`, `marquerOpAtteinte`), chacune reconnue par `familleDuRepere`.
// ============================================================================

type Issue = { readonly code: string; readonly params?: object; readonly errors?: readonly (readonly Issue[])[]; readonly issues?: readonly Issue[] };
type Charge = { value: unknown; issues: Issue[] };
type Run = (charge: Charge, ctx: unknown) => Charge;
type AvecRun = { _zod: { run: Run } };

/** Chaque nœud atteint depuis les racines, une fois, avec le premier path de schéma qui l'atteint. */
function noeudsAtteints(racines: readonly (readonly [string, unknown])[]): Map<object, string> {
  const vus = new Map<object, string>();
  descendre(
    racines.map(([, s]) => s),
    ({ noeud, path, racine }) => void vus.set(noeud, racines[racine][0] + path),
  );
  return vus;
}

interface Sonde {
  mesure: boolean;
  pile: boolean[][];
  validees: { normal: Map<string, number>; mesure: Map<string, number> };
  emis: WeakSet<object>;
  nbEmis: number;
  nbOpsEmis: number;
  avalements: string[];
}

/** La valeur validée par la feuille est-elle une RÉFÉRENCE du type ? Non pour un id absent de l'espace d'une feuille à portée. */
const estUneReference = (feuille: FeuilleDId, valeur: unknown): boolean => !feuille.portee || idsDe(feuille.type, catalogueDuProcessus()).has(String(valeur));

/** Instrumente les nœuds atteints depuis les racines ; rend la sonde et la remise à l'identique. */
function instrumenter(racines: readonly (readonly [string, unknown])[]): { sonde: Sonde; restaurer: () => void } {
  const sonde: Sonde = { mesure: false, pile: [], validees: { normal: new Map(), mesure: new Map() }, emis: new WeakSet(), nbEmis: 0, nbOpsEmis: 0, avalements: [] };
  const estPropre = (i: Issue): boolean =>
    (i.params !== undefined && sonde.emis.has(i.params)) ||
    (i.code === 'invalid_union' && (i.errors ?? []).some((b) => b.length > 0 && b.every(estPropre))) ||
    ((i.code === 'invalid_key' || i.code === 'invalid_element') && (i.issues ?? []).length > 0 && i.issues!.every(estPropre));
  const originaux: [AvecRun['_zod'], Run][] = [];
  for (const [noeud, nom] of noeudsAtteints(racines)) {
    const zod = (noeud as AvecRun)._zod;
    const run = zod.run;
    originaux.push([zod, run]);
    const feuille = declarationDeFeuilleDId(noeud);
    const emetteurDOp = declarationDEnfants(noeud)?.nature === 'payloads-op';
    zod.run = (charge, ctx) => {
      const avant = charge.issues.length;
      const valeur = charge.value;
      sonde.pile.push([]);
      let r: Charge;
      let enfants: boolean[];
      try {
        r = run(charge, ctx);
      } finally {
        enfants = sonde.pile.pop()!;
      }
      if (r instanceof Promise) throw new Error(`${nom} : parse ASYNC, hors du parse de mesure`);
      const nouvelles = r.issues.slice(avant);
      if (feuille && estUneReference(feuille, valeur)) {
        const emet = sonde.mesure && !feuille.repereDuPorteur;
        const validee = emet ? nouvelles.length > 0 && nouvelles.every((i) => i.params !== undefined) : nouvelles.length === 0;
        if (validee) {
          const cle = `${nom} « ${String(valeur)} »`;
          const compte = sonde.mesure ? sonde.validees.mesure : sonde.validees.normal;
          compte.set(cle, (compte.get(cle) ?? 0) + 1);
          if (emet) {
            sonde.nbEmis += 1;
            for (const i of nouvelles) sonde.emis.add(i.params!);
          }
        }
      }
      // Repère qu'un PORTEUR émet, qu'aucune feuille n'a déjà émis : pour sa clé (`recordDIds`, feuille
      // `repereDuPorteur`), une `invalid_key` faite d'un repère de référence ; pour une référence de la portée
      // locale qu'il ouvre (`ouvrirPortees`), le repère lui-même.
      if (sonde.mesure) {
        for (const i of nouvelles) {
          for (const j of i.code === 'invalid_key' ? (i.issues ?? []) : [i]) {
            if (familleDuRepere(j.params) !== 'reference' || sonde.emis.has(j.params!)) continue;
            sonde.emis.add(j.params!);
            sonde.nbEmis += 1;
          }
        }
      }
      if (emetteurDOp && sonde.mesure) {
        for (const i of nouvelles) {
          if (familleDuRepere(i.params) !== 'op' || sonde.emis.has(i.params!)) continue;
          sonde.emis.add(i.params!);
          sonde.nbOpsEmis += 1;
        }
      }
      if (sonde.mesure && nouvelles.length === 0 && enfants.some(Boolean)) sonde.avalements.push(nom);
      sonde.pile[sonde.pile.length - 1]?.push(sonde.mesure && nouvelles.length > 0 && nouvelles.every(estPropre));
      return r;
    };
  }
  return { sonde, restaurer: () => originaux.forEach(([zod, run]) => (zod.run = run)) };
}

/** Les fautes de masquage d'un document, sous des schémas instrumentés par `instrumenter`. */
function masquagesDe(sonde: Sonde, nom: string, schema: z.ZodType, donnee: unknown): string[] {
  Object.assign(sonde, { mesure: false, pile: [], validees: { normal: new Map(), mesure: new Map() }, nbEmis: 0, nbOpsEmis: 0, avalements: [] });
  if (!parserSousCatalogue(schema, donnee, catalogueDuProcessus()).success) return [`${nom} : invalide au parse normal`];
  sonde.mesure = true;
  let rendus: ReturnType<typeof mesureDuParse>;
  try {
    rendus = jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(schema, donnee));
  } catch (e) {
    return [`${nom} : ${(e as Error).message}`];
  } finally {
    sonde.mesure = false;
  }
  const fautes = sonde.avalements.map((n) => `${nom} AVALEMENT : ${n}`);
  for (const [cle, n] of sonde.validees.normal) {
    const m = sonde.validees.mesure.get(cle) ?? 0;
    if (m < n) fautes.push(`${nom} SAUT : ${cle} validée ${n}× au parse normal, ${m}× au parse de mesure`);
  }
  if (rendus.reperes.length > sonde.nbEmis) fautes.push(`${nom} COUVERTURE : ${rendus.reperes.length} repères rendus, ${sonde.nbEmis} émis par les feuilles instrumentées`);
  if (rendus.ops.length > sonde.nbOpsEmis) fautes.push(`${nom} COUVERTURE : ${rendus.ops.length} nœuds d’op rendus, ${sonde.nbOpsEmis} émis par le nœud d’op instrumenté`);
  return fautes;
}

/** Les fautes de masquage d'un témoin : son schéma seul est instrumenté. */
function masquagesDuTemoin(schema: z.ZodType, donnee: unknown): string[] {
  const { sonde, restaurer } = instrumenter([['témoin', schema]]);
  try {
    return masquagesDe(sonde, 'témoin', schema, donnee);
  } finally {
    restaurer();
  }
}

describe('GARDE DU MASQUAGE — aucun nœud ne perd au parse de mesure une référence que le parse normal valide', () => {
  it('A — union dont une branche postérieure NON permissive accepte la donnée', () => {
    const s = z.union([z.strictObject({ k: idDe('skill') }), z.strictObject({ k: z.string() })]);
    expect(masquagesDuTemoin(s, { k: COMPETENCE })).toEqual(['témoin AVALEMENT : témoin']);
  });

  it('B — union dont la branche postérieure est une chaîne CONTRAINTE', () => {
    expect(masquagesDuTemoin(z.union([idDe('skill'), z.string().min(1)]), COMPETENCE)).toEqual(['témoin AVALEMENT : témoin']);
  });

  it('C — union dont la branche postérieure est une chaîne FACULTATIVE', () => {
    const s = z.strictObject({ k: z.union([idDe('skill'), z.string().optional()]) });
    expect(masquagesDuTemoin(s, { k: COMPETENCE })).toEqual(['témoin AVALEMENT : témoin.k']);
  });

  it('D — record dont la clé ET la valeur portent une référence : la valeur n’est plus parsée', () => {
    const s = z.record(idDe('station'), z.strictObject({ s: idDe('skill') }));
    expect(masquagesDuTemoin(s, { [POSTE]: { s: COMPETENCE } })).toEqual([
      `témoin SAUT : témoin{}.s « ${COMPETENCE} » validée 1× au parse normal, 0× au parse de mesure`,
    ]);
  });

  it('D′ — `recordDIds` : la clé ET la valeur sont mesurées', () => {
    const s = recordDIds('station', z.strictObject({ s: idDe('skill') }));
    expect(masquagesDuTemoin(s, { [POSTE]: { s: COMPETENCE } })).toEqual([]);
  });

  it('E — `.catch` au-dessus d’une feuille `idDe`', () => {
    const s = z.strictObject({ k: idDe('skill').catch(COMPETENCE as never) });
    expect(masquagesDuTemoin(s, { k: COMPETENCE })).toEqual(['témoin AVALEMENT : témoin.k']);
  });

  it('F — pipe dont le côté `in` et le côté `out` portent une référence : le côté `out` avorte', () => {
    const s = z.strictObject({ a: idDe('skill'), b: z.string() }).pipe(z.strictObject({ a: z.string(), b: idDe('skill') }) as never);
    expect(masquagesDuTemoin(s, { a: COMPETENCE, b: COMPETENCE })).toEqual([
      `témoin SAUT : témoin.b « ${COMPETENCE} » validée 1× au parse normal, 0× au parse de mesure`,
    ]);
  });

  describe('feuille À PORTÉE hors de tout ouvreur (`idDe(type, sousListe, { portee })`)', () => {
    const ouverte = z.strictObject({ k: idDe('trapping', INSTANCIABLE_PAR_ID, { portee: OBJETS_DU_PROJET }) });
    const OBJET = IDS_PAR_ESPACE['trappings.json'].find((id) => !IDS_PAR_ESPACE['trappings.json?service'].includes(id))!;

    it('un id PRÉSENT rend 1 repère, sans faute', () => {
      expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(ouverte, { k: OBJET }))).toEqual([{ path: ['k'], type: 'trapping', parCle: false }]);
      expect(masquagesDuTemoin(ouverte, { k: OBJET })).toEqual([]);
    });

    it('un id ABSENT de l’espace rend 0 repère et 0 faute', () => {
      expect(jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(ouverte, { k: 'objet-de-campagne' }))).toEqual([]);
      expect(masquagesDuTemoin(ouverte, { k: 'objet-de-campagne' })).toEqual([]);
    });

    it('un id PRÉSENT hors de la sous-liste est refusé', () => {
      expect(parserSousCatalogue(ouverte, { k: IDS_PAR_ESPACE['trappings.json?service'][0] }, catalogueDuProcessus()).success).toBe(false);
    });
  });

  it('G — union dont une branche postérieure OPAQUE avale un nœud d’op atteint', () => {
    const s = z.union([z.array(gameOpSchema), z.array(z.unknown())]);
    expect(masquagesDuTemoin(s, [{ op: 'condition', id: { id: collectionDuCatalogue('etats', catalogueDuProcessus()).map((e) => e.id)[0] } }])).toEqual(['témoin AVALEMENT : témoin']);
  });

  it('les documents des DEUX racines n’en portent aucun (payloads de CHAQUE famille mécanique compris, re-parsés par son `gameOp`)', () => {
    const { brutParNom } = lireDocuments(fileURLToPath(new URL('../../../../', import.meta.url)));
    const documents = DEFS_DE_DOCUMENT.filter((d) => brutParNom.has(d.file));
    expect(documents.length).toBeGreaterThan(100);
    const { sonde, restaurer } = instrumenter([
      ...DEFS_DE_DOCUMENT.map((d) => [d.file, d.schema] as const),
      ...famillesConstruites().flatMap((f) => Object.entries(f.opDefs).map(([op, s]) => [`${JSON.stringify(f.regimes)}.${op}`, s] as const)),
    ]);
    try {
      expect(documents.flatMap((d) => masquagesDe(sonde, d.file, d.schema, brutParNom.get(d.file)))).toEqual([]);
    } finally {
      restaurer();
    }
  });
});
