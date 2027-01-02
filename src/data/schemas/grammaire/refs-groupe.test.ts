/**
 * Champs de Groupe typés au parse (#1463, #3045 A0-a) : toute feuille `idDe('groupe')` des schémas refuse un
 * id fantôme ; un champ de PORTEUR (`DECLARABLE_PAR_UN_PORTEUR`) refuse un Groupe-Cible joker, composite ou relatif, un
 * champ de Cible d'APPARTENANCE (`CIBLE_D_APPARTENANCE`) refuse un relatif, un champ de Cible psy admet les deux ; la Condition `has` résout `ref.id` dans le registre de son `what`, et la `spec` d'un Talent
 * dans les spécialisations de ce Talent.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { declarationDeFeuilleDId, type FeuilleDId, type TypeEntite } from './ref';
import { catalogueSpecs, estSpecialisable, idsDe, idsDeLaSousListe, poolDeSpecs } from '../catalogue/ids';
import { entreeOuverte } from '../catalogue/marqueurs';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { CIBLE_D_APPARTENANCE, DECLARABLE_PAR_UN_PORTEUR } from './sousListes';
import { conditionSchema, hasConditionSchema, hasWhatSchema } from './mecanique/conditions';
import { famillesConstruites } from './mecanique/familles';
import { gameOpSchema } from './mecanique/declarationsRecursives';
import { tablesDeCiblesSchema } from './valeurs/enums';
import { descendre, ouverts, pasDeDonnee } from './descente';
import { valeursDe } from './meta';
import { DEFS_DE_DOCUMENT } from '../validate';
import { tableTotale } from '../../../lib/tableTotale';
import { groups, talents } from '../../index';
import { parserSousCatalogue } from '../catalogue/references';

/** Chaque feuille `idDe('groupe')` atteinte depuis les documents et les payloads d'op, avec son path de schéma. */
const FEUILLES: readonly { path: string; noeud: z.ZodType; decl: FeuilleDId }[] = (() => {
  const racines = [...DEFS_DE_DOCUMENT.map((d) => d.schema), ...famillesConstruites().flatMap((f) => Object.values(f.opDefs))];
  const vues: { path: string; noeud: z.ZodType; decl: FeuilleDId }[] = [];
  descendre(racines, ({ noeud, path }) => {
    const decl = declarationDeFeuilleDId(noeud);
    if (decl?.type === 'groupe') vues.push({ path, noeud: noeud as z.ZodType, decl });
  });
  return vues;
})();

const PORTEUSES = FEUILLES.filter((f) => f.decl.sousListe === DECLARABLE_PAR_UN_PORTEUR);
const APPARTENANCE = FEUILLES.filter((f) => f.decl.sousListe === CIBLE_D_APPARTENANCE);
const CIBLES = FEUILLES.filter((f) => f.decl.sousListe === undefined);
const DECLARABLES = new Set(idsDeLaSousListe('groupe', DECLARABLE_PAR_UN_PORTEUR, catalogueDuProcessus()));
/** Par la FORME de la donnée, jamais par la sous-liste qu'on éprouve. */
const RELATIFS = groups.filter((g) => g.relatif).map((g) => g.id);
const JOKERS = groups.filter((g) => g.matchesAll).map((g) => g.id);
const COMPOSITES = groups.filter((g) => g.inclut).map((g) => g.id);
const FANTOME = 'groupe-fantome-qu-aucun-registre-ne-porte';

/** Le dernier champ nommé d'un path de schéma (`.groups[]` → `groups`). */
const champDuPath = (path: string): string | undefined => /\.([A-Za-z]+)[^.]*$/.exec(path)?.[1];

describe('feuilles `idDe(\'groupe\')` — un id de Groupe résout au parse', () => {
  it('la descente en trouve, porteuses, d’appartenance et cibles', () => {
    expect(PORTEUSES.length).toBeGreaterThan(0);
    expect(APPARTENANCE.length).toBeGreaterThan(0);
    expect(CIBLES.length).toBeGreaterThan(0);
    expect(FEUILLES.filter((f) => !PORTEUSES.includes(f) && !APPARTENANCE.includes(f) && !CIBLES.includes(f)).map((f) => f.path)).toEqual([]);
  });

  it('un champ qui RETIENT ou RETRANCHE des membres sans porteur de Trait (`onlyGroups`, `exceptGroups`) est d’appartenance', () => {
    const filtres = FEUILLES.filter((f) => ['onlyGroups', 'exceptGroups'].includes(champDuPath(f.path) ?? ''));
    expect(filtres.length).toBeGreaterThan(0);
    expect(filtres.filter((f) => !APPARTENANCE.includes(f)).map((f) => f.path)).toEqual([]);
  });

  it('chaque feuille refuse un id fantôme', () => {
    expect(FEUILLES.filter((f) => parserSousCatalogue(f.noeud, FANTOME, catalogueDuProcessus()).success).map((f) => f.path)).toEqual([]);
  });

  it('un champ qui DÉCLARE des Groupes (`grantGroups`, `groups`, `vsGroups`) est une feuille porteuse', () => {
    const declarants = FEUILLES.filter((f) => ['grantGroups', 'groups', 'vsGroups'].includes(champDuPath(f.path) ?? ''));
    expect(declarants.length).toBeGreaterThan(0);
    expect(declarants.filter((f) => !PORTEUSES.includes(f)).map((f) => f.path)).toEqual([]);
  });

  it('un joker ou un composite est refusé par chaque feuille porteuse, admis par chaque feuille d’appartenance ou cible', () => {
    expect(JOKERS.length).toBeGreaterThan(0);
    expect(COMPOSITES.length).toBeGreaterThan(0);
    const [declarable] = DECLARABLES;
    for (const joker of [...JOKERS, ...COMPOSITES]) {
      expect(PORTEUSES.filter((f) => parserSousCatalogue(f.noeud, joker, catalogueDuProcessus()).success).map((f) => `${f.path} ← ${joker}`)).toEqual([]);
      expect([...APPARTENANCE, ...CIBLES].filter((f) => !parserSousCatalogue(f.noeud, joker, catalogueDuProcessus()).success).map((f) => `${f.path} ← ${joker}`)).toEqual([]);
    }
    expect([...PORTEUSES, ...APPARTENANCE].filter((f) => !parserSousCatalogue(f.noeud, declarable, catalogueDuProcessus()).success).map((f) => f.path)).toEqual([]);
  });

  it('un Groupe relatif est refusé par chaque feuille porteuse ou d’appartenance, admis par chaque feuille cible', () => {
    expect(RELATIFS.length).toBeGreaterThan(0);
    for (const relatif of RELATIFS) {
      expect([...PORTEUSES, ...APPARTENANCE].filter((f) => parserSousCatalogue(f.noeud, relatif, catalogueDuProcessus()).success).map((f) => `${f.path} ← ${relatif}`)).toEqual([]);
      expect(CIBLES.filter((f) => !parserSousCatalogue(f.noeud, relatif, catalogueDuProcessus()).success).map((f) => `${f.path} ← ${relatif}`)).toEqual([]);
    }
  });
});

describe('Sans Peur (Ennemi) — sa source est la sous-liste d’appartenance (LDB 10 l.1047 ; Q13 A, #3045)', () => {
  it('le pool de la source du Talent qui vise un ennemi est exactement `CIBLE_D_APPARTENANCE`, dans l’ordre du registre', () => {
    const sansPeur = talents.find((t) => t.combat?.fearImmune && t.specsSource);
    expect(sansPeur).toBeDefined();
    expect(poolDeSpecs({ specsSource: sansPeur!.specsSource }, catalogueDuProcessus())).toEqual([...idsDeLaSousListe('groupe', CIBLE_D_APPARTENANCE, catalogueDuProcessus())]);
  });
});

describe('Condition `has` — `ref.id` résout dans le registre de son `what`', () => {
  const REGISTRE: Record<string, TypeEntite> = { group: 'groupe', talent: 'talent', trait: 'trait', psych: 'psychology', immunity: 'damageType', arme: 'trapping', skill: 'skill', possession: 'trapping', objet: 'trapping', sequelle: 'trauma', maladie: 'maladie', sort: 'spell' };
  /** `effet` nomme un effet durable de la grammaire, sans registre. */
  const WHATS = Object.keys(valeursDe(hasWhatSchema) ?? {}).filter((w) => w !== 'effet');
  const branche = (what: string) => {
    const formes = ouverts([hasConditionSchema], { what });
    const references = ouverts(pasDeDonnee(formes, 'ref'));
    return pasDeDonnee(references, 'id').map(declarationDeFeuilleDId).find((d) => d !== undefined);
  };

  it('chaque `what` nommé a sa branche, et sa `ref.id` est une feuille de son registre', () => {
    expect(WHATS.length).toBeGreaterThan(0);
    expect(tableTotale(WHATS, (w) => branche(w)?.type)).toEqual(REGISTRE);
  });

  it('un id d’un autre registre, absent du sien, est refusé ; un id du sien est admis', () => {
    for (const what of WHATS) {
      const siens = idsDe(REGISTRE[what], catalogueDuProcessus());
      const [sien] = siens;
      const etranger = WHATS.filter((w) => w !== what).flatMap((w) => [...idsDe(REGISTRE[w], catalogueDuProcessus())]).find((id) => !siens.has(id));
      expect(etranger, what).toBeDefined();
      expect(parserSousCatalogue(conditionSchema, { kind: 'has', who: 'target', what, ref: { id: sien } }, catalogueDuProcessus()).success, `${what} ← ${sien}`).toBe(true);
      expect(parserSousCatalogue(conditionSchema, { kind: 'has', who: 'target', what, ref: { id: etranger } }, catalogueDuProcessus()).success, `${what} ← ${etranger}`).toBe(false);
    }
  });

  it('la spécialisation n’appartient qu’au Talent', () => {
    for (const what of WHATS.filter((w) => w !== 'talent')) {
      const [sien] = idsDe(REGISTRE[what], catalogueDuProcessus());
      expect(parserSousCatalogue(conditionSchema, { kind: 'has', who: 'target', what, ref: { id: sien, spec: 'x' } }, catalogueDuProcessus()).success, what).toBe(false);
    }
  });

  it('la spécialisation d’un Talent est une des siennes ; un Talent sans spécialisation n’en admet aucune', () => {
    const talents = [...idsDe('talent', catalogueDuProcessus())];
    const specialise = talents.find((id) => !entreeOuverte('talent', id, catalogueDuProcessus()) && catalogueSpecs('talent', id, catalogueDuProcessus()).length > 0);
    const nu = talents.find((id) => !estSpecialisable('talent', id, catalogueDuProcessus()));
    expect(specialise).toBeDefined();
    expect(nu).toBeDefined();
    const has = (id: string, spec?: string) => parserSousCatalogue(conditionSchema, { kind: 'has', who: 'target', what: 'talent', ref: { id, ...(spec === undefined ? {} : { spec }) } }, catalogueDuProcessus()).success;
    const [sienne] = catalogueSpecs('talent', specialise!, catalogueDuProcessus());
    expect(has(specialise!), specialise).toBe(true);
    expect(has(specialise!, sienne), `${specialise} (${sienne})`).toBe(true);
    expect(has(specialise!, FANTOME), `${specialise} (${FANTOME})`).toBe(false);
    expect(has(nu!), nu).toBe(true);
    expect(has(nu!, sienne), `${nu} (${sienne})`).toBe(false);
  });
});

describe('Condition `skill` — la spécialisation est une de celles de la Compétence', () => {
  it('Compétence fermée à catalogue : la sienne admise, une fantôme refusée ; sans catalogue : aucune', () => {
    const competences = [...idsDe('skill', catalogueDuProcessus())];
    const specialisee = competences.find((id) => !entreeOuverte('skill', id, catalogueDuProcessus()) && catalogueSpecs('skill', id, catalogueDuProcessus()).length > 0);
    const nue = competences.find((id) => !estSpecialisable('skill', id, catalogueDuProcessus()));
    expect(specialisee).toBeDefined();
    expect(nue).toBeDefined();
    const skill = (id: string, spec?: string) => parserSousCatalogue(conditionSchema, { kind: 'skill', id, ...(spec === undefined ? {} : { spec }) }, catalogueDuProcessus()).success;
    const [sienne] = catalogueSpecs('skill', specialisee!, catalogueDuProcessus());
    expect(skill(specialisee!, sienne), `${specialisee} (${sienne})`).toBe(true);
    expect(skill(specialisee!, FANTOME), `${specialisee} (${FANTOME})`).toBe(false);
    expect(skill(nue!), nue).toBe(true);
    expect(skill(nue!, sienne), `${nue} (${sienne})`).toBe(false);
  });
});

describe('Catalogue de spécialisations d’un id qui n’est aucune entrée (#4020)', () => {
  it('un id vide a le catalogue d’un id inconnu, sans lever ; le parse d’un Trait conféré d’id vide se juge', () => {
    for (const type of ['trait', 'talent', 'skill'] as const) expect(catalogueSpecs(type, '', catalogueDuProcessus()), type).toEqual(catalogueSpecs(type, FANTOME, catalogueDuProcessus()));
    const [table] = tablesDeCiblesSchema.options;
    expect(parserSousCatalogue(gameOpSchema, { op: 'grantTrait', trait: { id: '' }, target: { table: { id: table } } }, catalogueDuProcessus()).success).toBe(false);
  });
});
