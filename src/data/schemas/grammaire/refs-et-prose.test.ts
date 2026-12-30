/** La réf d’un id, sa spécialisation, l’avancement et la prose adressée. */
import { describe, it, expect, expectTypeOf } from 'vitest';
import { readFileSync } from 'node:fs';
import { paquetsDuCommun } from '../../../../scripts/guards/lib/paquetsDuCommun.mjs';
import { z } from 'zod';
import merchantsJson from '../../merchants.json';
import talentsJson from '../../talents.json';
import { document, optionsEnum, type CleExigible } from './document';
import { libelleDeValeur, metaDesChamps, valeursDe, nommerNoeud } from './meta';
import { descRefSchema } from './valeurs/prose';
import { enumNomme } from './valeurs/enums';
import { sourceRefSchema } from './valeurs/source';
import { proseAdressable, versDisque } from './prose';
import { PROSE_INLINE_TOLEREE } from './prose-inline';
import type { DescRef as DescRefParseur } from '../source/decoupe/bloc';
import { ref, refs, specRef, refOuSpec, idDe, type Id } from './ref';
import { pick, tirageSurTable } from './formes';
import { estSpecialisable, refusDeSpec } from '../catalogue/ids';
import { entreeOuverte } from '../catalogue/marqueurs';
import { flowTestSchema } from './mecanique/tests';
import { byId, skills, talents, traits, type SkillData, type TypeResolu } from '../../index';
import { avancement, talentDEspece } from './avancement';
import { SCHEMA_DEFS } from '../_registry.generated';
import { entreePartielle as creaturePartielle } from '../defs/creatures/creatures';
import type { IdsParEspace } from '../_ids.generated';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import { idDeFixture } from '../../idDeFixture.testkit';
import { enfantsDe } from './descente';
import { noeudObjet, validateDataset } from '../validate';
import { parserSousCatalogue, jugerSousCatalogue } from '../catalogue/references';
import { ADRESSE, CATALOGUE, EXPOSITION, FRAGMENT, LIVRE_EXTRAIT, SOURCE_EXTRAITE, SOURCE_SANS_EXTRACTION } from '../../../livresDeFixture.testkit';

type EntreeASpecs = { id: string; specs?: { id: string }[]; specsSource?: string };
const UNE_COMPETENCE = skills[0];
const UNE_COMPETENCE_GROUPEE = skills.find((s) => s.specs?.length)!;
const UN_TALENT_A_SPECS = talents.find((t) => t.specs?.length)!;
const declareDesSpecs = (e: EntreeASpecs) => !!(e.specs?.length || e.specsSource);

describe('ref() — id validé AU PARSE contre le registre généré', () => {
  it('accepte un id RÉEL de son dataset et le type à l’union fermée de son espace', () => {
    const noeud = ref('skill');
    expect(parserSousCatalogue(noeud, { id: UNE_COMPETENCE.id }, CATALOGUE).success).toBe(true);
    const idParse = jugerSousCatalogue(CATALOGUE, () => idDe('skill').parse(UNE_COMPETENCE.id));
    const attendu: Id<'skill'> = idParse;
    expect(attendu).toBe(UNE_COMPETENCE.id);
  });

  it('REFUSE un id inventé en nommant l’id, le catalogue et le dataset', () => {
    const res = parserSousCatalogue(ref('skill'), { id: 'competence-qui-n-existe-pas' }, CATALOGUE);
    expect(res.success).toBe(false);
    expect(res.error?.issues.map((i) => i.message)).toEqual([
      '« competence-qui-n-existe-pas » est absent du catalogue des compétences (skills.json).',
    ]);
  });

  it('compose FERMÉ avec les champs du porteur (`extra`) et refuse le reste', () => {
    const possede = ref('skill', { advances: nommerNoeud(z.number(), { nom: 'avancées' }) });
    expect(parserSousCatalogue(possede, { id: UNE_COMPETENCE.id, advances: 3 }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(possede, { id: UNE_COMPETENCE.id, advances: 3, value: 40 }, CATALOGUE).success).toBe(false);
  });

  it('`refs()` valide chaque id de la liste', () => {
    expect(parserSousCatalogue(refs('skill'), [UNE_COMPETENCE.id], CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(refs('skill'), [UNE_COMPETENCE.id, 'inconnu'], CATALOGUE).success).toBe(false);
  });

  it('les choix et tirages composent leurs propres références', () => {
    const p = pick('skill');
    expect(parserSousCatalogue(p, { pick: 1, of: [{ id: UNE_COMPETENCE.id }] }, CATALOGUE).success).toBe(true);
    expect(tirageSurTable(z.enum(['rencontre'])).safeParse({ pick: 1, table: 'rencontre' }).success).toBe(true);
    expect(parserSousCatalogue(p, { pick: 1, of: [{ id: UNE_COMPETENCE.id }], table: 'rencontre' }, CATALOGUE).success).toBe(false);
    expect(p.safeParse({ pick: 1 }).success).toBe(false);
    expect(p.safeParse({ pick: 1, of: [] }).success).toBe(false);
  });

  it('une entrée de `of` est une réf NUE, une réf à SPÉCIALISATION, ou un `pick` IMBRIQUÉ', () => {
    const p = pick('skill');
    expect(parserSousCatalogue(p, { pick: 1, of: [{ id: UNE_COMPETENCE.id }, { id: UNE_COMPETENCE_GROUPEE.id }] }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(p, { pick: 1, of: [{ id: UNE_COMPETENCE_GROUPEE.id, spec: UNE_COMPETENCE_GROUPEE.specs![0].id }] }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(p, { pick: 1, of: [{ id: UNE_COMPETENCE_GROUPEE.id, choix: true }] }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(p, { pick: 2, of: [{ id: UNE_COMPETENCE.id }, { id: UNE_COMPETENCE_GROUPEE.id, choix: UNE_COMPETENCE_GROUPEE.specs!.slice(0, 2).map((e) => e.id) }] }, CATALOGUE).success).toBe(true);
    expect(
      parserSousCatalogue(p, {
        pick: 1,
        of: [{ pick: 1, of: [{ id: UNE_COMPETENCE_GROUPEE.id, spec: UNE_COMPETENCE_GROUPEE.specs![0].id }, { pick: 1, of: [{ id: UNE_COMPETENCE.id }] }] }],
      }, CATALOGUE).success,
    ).toBe(true);
  });

  it('`of` REFUSE une graphie inconnue et fait TRAVERSER la validation de spécialisation', () => {
    const p = pick('skill');
    expect(p.safeParse({ pick: 1, of: [{ ref: { id: UNE_COMPETENCE.id } }] }).success).toBe(false);
    expect(p.safeParse({ pick: 1, of: [{ wildcard: { id: UNE_COMPETENCE.id } }] }).success).toBe(false);
    expect(parserSousCatalogue(p, { pick: 1, of: [{ id: 'competence-qui-n-existe-pas' }] }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(p, { pick: 1, of: [{ id: UNE_COMPETENCE_GROUPEE.id, spec: 'a', choix: true }] }, CATALOGUE).success).toBe(false);

    const pt = pick('talent');
    const specReelle = UN_TALENT_A_SPECS.specs![0].id;
    expect(parserSousCatalogue(pt, { pick: 1, of: [{ id: UN_TALENT_A_SPECS.id, spec: specReelle }] }, CATALOGUE).success).toBe(true);
    const res = parserSousCatalogue(pt, { pick: 1, of: [{ id: UN_TALENT_A_SPECS.id, spec: 'spec-hors-pool' }] }, CATALOGUE);
    expect(res.success).toBe(false);
    expect(JSON.stringify(res.error?.issues)).toMatch(/spec-hors-pool.*talents\.json/);
    expect(parserSousCatalogue(pt, { pick: 1, of: [{ pick: 1, of: [{ id: UN_TALENT_A_SPECS.id, spec: 'spec-hors-pool' }] }] }, CATALOGUE).success).toBe(false);
  });

  /**
   * UN SCHÉMA, DES CATALOGUES (#5070) : un schéma se construit une fois au chargement du module, la donnée se valide
   * après, sous le catalogue qu'on lui passe (`parserSousCatalogue`) ; la liste admise doit donc se lire à la
   * VALIDATION. Sans quoi une entité créée au Compendium rendrait rouge toute donnée qui la référence.
   * Le catalogue qui porte l'état neuf est une fixture (`catalogueAvec`) : aucun registre partagé n'est muté.
   */
  it('un schéma construit AVANT une mise à jour du catalogue voit la NOUVELLE liste', () => {
    const ETAT = 'etat-cree-au-compendium';
    const noeud = idDe('etat'); // construit AVANT la mise à jour
    expect(parserSousCatalogue(noeud, ETAT, CATALOGUE).success).toBe(false);
    const misAJour = catalogueAvec({ 'etats.json': [{ ...CATALOGUE['etats.json'][0], id: ETAT, label: 'État créé au Compendium' }] });
    expect(parserSousCatalogue(noeud, ETAT, misAJour).success).toBe(true);
    expect(parserSousCatalogue(idDe('etat'), ETAT, misAJour).success).toBe(true);
    expect(parserSousCatalogue(noeud, ETAT, CATALOGUE).success).toBe(false);
  });

  it('`merchants.json` adopte `refs(\'trapping\')` : le dataset RÉEL parse, et un id de trapping inventé casse au parse', () => {
    const def = SCHEMA_DEFS.find((d) => d.file === 'merchants.json')!;
    const merchants = jugerSousCatalogue(CATALOGUE, () => def.schema.parse(JSON.parse(JSON.stringify(merchantsJson))));
    expect(Array.isArray(merchants)).toBe(true);
    const faux = structuredClone(merchantsJson);
    const porteur = faux.find((m) => m.curated?.length)!;
    porteur.curated![0] = 'objet-qui-n-existe-pas';
    const res = parserSousCatalogue(def.schema, faux, CATALOGUE);
    expect(res.success).toBe(false);
    expect(JSON.stringify(res.error?.issues)).toMatch(/objet-qui-n-existe-pas.*trappings\.json/);
  });
});

describe('specRef() — l’ENTRÉE visée dit si sa spécialisation est ouverte', () => {
  type EntreeOuvrable = EntreeASpecs & { specsOpen?: boolean };
  const aSpecsInline = (e: EntreeOuvrable) => !!e.specs?.length && !e.specsSource;
  const cas = [
    ['skill', skills],
    ['talent', talents],
  ] as const;

  for (const [type, entrees] of cas) {
    const ouverte = entrees.find((e) => aSpecsInline(e) && e.specsOpen === true)!;
    const fermee = entrees.find((e) => aSpecsInline(e) && !e.specsOpen)!;

    it(`${type} : une entrée OUVERTE (\`specsOpen\`) admet un texte libre`, () => {
      expect(entreeOuverte(type, ouverte.id, CATALOGUE)).toBe(true);
      expect(refusDeSpec(type, ouverte.id, 'une-specialisation-creee', CATALOGUE)).toBeNull();
      expect(parserSousCatalogue(specRef(type), { id: ouverte.id, spec: 'une-specialisation-creee' }, CATALOGUE).success).toBe(true);
    });

    it(`${type} : une entrée FERMÉE admet ses specs déclarées, refuse et NOMME un texte libre`, () => {
      expect(entreeOuverte(type, fermee.id, CATALOGUE)).toBe(false);
      const r = specRef(type);
      expect(parserSousCatalogue(r, { id: fermee.id, spec: fermee.specs![0].id }, CATALOGUE).success).toBe(true);
      expect(refusDeSpec(type, fermee.id, 'spec-hors-pool', CATALOGUE)).toBe('horsCatalogue');
      const res = parserSousCatalogue(r, { id: fermee.id, spec: 'spec-hors-pool' }, CATALOGUE);
      expect(res.success).toBe(false);
      expect(JSON.stringify(res.error?.issues)).toMatch(new RegExp(`spec-hors-pool.*${type}s\\.json`));
    });
  }

  it('trait : `entreeOuverte` suit le `specsOpen` de CHAQUE entrée de traits.json', () => {
    const entrees = traits;
    const ouvertes = entrees.filter((e) => e.specsOpen === true).map((e) => e.id);
    expect(ouvertes.length).toBeGreaterThan(0);
    expect(entrees.filter((e) => entreeOuverte('trait', e.id, CATALOGUE)).map((e) => e.id)).toEqual(ouvertes);
  });

  it('« spec » XOR « choix » : jamais les deux, jamais aucun', () => {
    const r = specRef('skill');
    expect(parserSousCatalogue(r, { id: UNE_COMPETENCE_GROUPEE.id, choix: true }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(r, { id: UNE_COMPETENCE_GROUPEE.id, spec: 'a', choix: true }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(r, { id: UNE_COMPETENCE_GROUPEE.id }, CATALOGUE).success).toBe(false);
  });

  it('REFUSE « spec » sur une Compétence qui n’est pas Groupée (`LDB 09 l.36-40`)', () => {
    const athletisme = skills.find((s) => s.id === 'athletisme')!;
    expect(declareDesSpecs(athletisme)).toBe(false);
    expect(estSpecialisable('skill', 'athletisme', CATALOGUE)).toBe(false);
    const res = parserSousCatalogue(specRef('skill'), { id: 'athletisme', spec: 'bidon' }, CATALOGUE);
    expect(res.success).toBe(false);
    expect(JSON.stringify(res.error?.issues)).toMatch(/ne déclare aucune spécialisation/);

    const savoir = skills.find((s) => s.id === 'savoir')!;
    expect(declareDesSpecs(savoir)).toBe(true);
    expect(parserSousCatalogue(specRef('skill'), { id: 'savoir', spec: 'loi' }, CATALOGUE).success).toBe(true);
  });

  it('REFUSE « choix » quand l’univers de specs de l’entité est VIDE', () => {
    const aleatoire = talents.find((t) => t.id === 'talent-aleatoire')!;
    expect(declareDesSpecs(aleatoire)).toBe(false);
    expect(parserSousCatalogue(specRef('talent'), { id: 'talent-aleatoire', choix: true }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(specRef('talent'), { id: 'talent-aleatoire', choix: [] }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(specRef('talent'), { id: 'talent-aleatoire', choix: ['x'] }, CATALOGUE).success).toBe(false);
  });

  it('un Talent à pool DÉRIVÉ (`specsSource`) est spécialisable et résout ses specs réelles', () => {
    const magie = talents.find((t) => t.id === 'magie-des-arcanes')!;
    expect(magie.specsSource).toBeTruthy();
    expect(magie.specs).toBeUndefined();
    expect(estSpecialisable('talent', 'magie-des-arcanes', CATALOGUE)).toBe(true);
    expect(parserSousCatalogue(specRef('talent'), { id: 'magie-des-arcanes', spec: 'gueule' }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(specRef('talent'), { id: 'magie-des-arcanes', spec: 'domaine-inexistant' }, CATALOGUE).success).toBe(false);
  });
});

/**
 * Les deux règles GÉNÉRALES de `refusDeSpec` (#1463), sur une FIXTURE : un catalogue de test (`catalogueAvec`, #5070)
 * porte trois Traits et une Compétence fictifs. Un Trait déclare son Indice et sa Portée par marqueur
 * (`LDB 85 l.94`, `l.209`) ; un Aspect libre (`specsOpen`) n'a pas de catalogue (`LDB 85 l.81-83`).
 */
describe('refusDeSpec — libellé de catalogue et forme de marqueur (fixture)', () => {
  const OUVERTE = 'fixture-ouverte-a-catalogue';
  const LIBRE = 'fixture-ouverte-sans-catalogue';
  const FERMEE = 'fixture-fermee';
  const SOURCE = { book: idDeFixture('book', 'livre-de-la-fixture-1463'), page: 1 };
  const CAT = catalogueAvec({
    'traits.json': [
      { id: OUVERTE, type: 'traits', label: OUVERTE, specsOpen: true, indice: { label: 'Indice' }, range: true, source: SOURCE },
      { id: LIBRE, type: 'traits', label: LIBRE, specsOpen: true, source: SOURCE },
      { id: FERMEE, type: 'traits', label: FERMEE, indice: { label: 'Indice' }, specsSource: 'weaponsRanged', source: SOURCE },
    ],
    'skills.json': [
      { id: OUVERTE, type: 'skills', label: OUVERTE, characteristic: 'dexterite', acces: 'base', specsOpen: true, specs: [{ id: 'feu', label: 'Feu' }, { id: 'froid', label: 'Froid' }], source: SOURCE },
    ],
  });
  const refus = (type: 'trait' | 'skill', id: string, spec: string) => refusDeSpec(type, id, spec, CAT);

  it('une entrée OUVERTE sans catalogue est spécialisable : tout texte libre y est admis', () => {
    expect(estSpecialisable('trait', LIBRE, CAT)).toBe(true);
    expect(refus('trait', LIBRE, 'Gueule béante')).toBeNull();
  });

  it('(a) sur une entrée OUVERTE, une spec qui reproduit le LIBELLÉ d’un id du catalogue est refusée ; l’id et le texte libre passent', () => {
    expect(refus('skill', OUVERTE, 'Feu')).toBe('libelle');
    expect(refus('skill', OUVERTE, 'feu')).toBeNull();
    expect(refus('skill', OUVERTE, 'Vapeur')).toBeNull();
  });

  it('(a) le libellé se reconnaît aux marques, à la casse et aux blancs de bord près (`norm`) — seul l’id exact passe', () => {
    expect(refus('skill', OUVERTE, 'FEU')).toBe('libelle');
    expect(refus('skill', OUVERTE, 'fROID')).toBe('libelle');
    expect(refus('skill', OUVERTE, ' feu ')).toBe('libelle');
  });

  it('(a) sur une source à VOCABULAIRE (Venin, `difficulties`, LDB 85 l.423), le nom de Difficulté (LDB 12 l.143-151) est refusé quelle que soit sa casse', () => {
    expect(refus('trait', 'venin', 'Très Difficile')).toBe('libelle');
    expect(refus('trait', 'venin', 'très difficile')).toBe('libelle');
    expect(refus('trait', 'venin', 'DIFFICILE')).toBe('libelle');
    expect(refus('trait', 'venin', 'difficile')).toBeNull();
    expect(refus('trait', 'venin', 'tresDifficile')).toBeNull();
  });

  it('(b) une spec à la FORME d’un marqueur que l’entrée déclare (Indice, Portée) est refusée, ouverte ou fermée', () => {
    expect(refus('trait', OUVERTE, '8')).toBe('marqueur');
    expect(refus('trait', OUVERTE, '+3')).toBe('marqueur');
    expect(refus('trait', OUVERTE, '12 m')).toBe('marqueur');
    expect(refus('trait', FERMEE, '4')).toBe('marqueur');
    expect(refus('trait', FERMEE, '12 m'), 'Portée non déclarée : hors catalogue, pas marqueur').toBe('horsCatalogue');
    expect(refus('trait', LIBRE, '8'), 'aucun marqueur déclaré : texte libre').toBeNull();
  });

  it('(b) une spec en forme d’Indice sur un type dont le def ne déclare pas `indice` n’est pas un marqueur : hors catalogue, sans lever', () => {
    expect(refus('skill', OUVERTE, '8')).toBeNull();
    expect(refusDeSpec('skill', 'art', '8', CAT)).toBe('horsCatalogue');
  });

  it('une entrée d’un type sans dataset (`actions.json`) n’est pas spécialisable', () => {
    expect(estSpecialisable('action', 'action-de-fixture', CAT)).toBe(false);
  });
});

describe('régime d’une réf à spécialisation — un porteur qui DÉSIGNE refuse « choix » (#1897)', () => {
  const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) => (r.error?.issues ?? []).map((i) => i.message).join(' | ');

  it('un Test de Compétence désigne : `{ savoir, choix: true }` est refusé par `flowTestSchema`, en le nommant', () => {
    const res = parserSousCatalogue(flowTestSchema, { skill: { id: 'savoir', choix: true } }, CATALOGUE);
    expect(res.success).toBe(false);
    expect(messages(res)).toMatch(/savoir.*« choix ».*n'y est pas admis/);
    expect(parserSousCatalogue(flowTestSchema, { skill: { id: 'savoir', spec: 'loi' } }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(flowTestSchema, { skill: { id: 'savoir' } }, CATALOGUE).success).toBe(true);
  });

  it('un porteur d’EMPLACEMENT l’ouvre (`specOuChoixFacultatifs`) : l’avancement admet `choix`', () => {
    expect(parserSousCatalogue(avancement('talent'), { id: 'beni', choix: true }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(refOuSpec('talent', undefined, 'specOuChoixFacultatifs'), { id: 'beni', choix: true }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(refOuSpec('talent'), { id: 'beni', choix: true }, CATALOGUE).success).toBe(false);
  });

  it('une entrée spécialisable nue : une Condition l’interroge, un porteur d’EMPLACEMENT l’exige spécialisée, sauf celle qui se tient sans (LDB 09 l.36-40, l.250)', () => {
    const source = { book: LIVRE_EXTRAIT.id, page: 118 };
    const talent = (id: string, champs: object = {}) => ({ id, type: 'talents', label: id, max: 1, test: null, specs: [{ id: 'une-spe', label: 'Une spé' }], source, ...champs });
    const cat = catalogueAvec({ 'books.json': [LIVRE_EXTRAIT] as never, 'talents.json': [talent('groupe'), talent('admis-nu', { sansSpecialisation: true })] as never });
    const admet = (regime: 'question' | 'specOuChoixFacultatifs', valeur: object) => parserSousCatalogue(refOuSpec('talent', undefined, regime), valeur, cat).success;
    for (const regime of ['question', 'specOuChoixFacultatifs'] as const)
      expect([{ id: 'groupe', spec: 'une-spe' }, { id: 'groupe', choix: true }, { id: 'admis-nu' }].map((v) => admet(regime, v)), regime).toEqual([true, true, true]);
    expect([admet('question', { id: 'groupe' }), admet('specOuChoixFacultatifs', { id: 'groupe' })]).toEqual([true, false]);
  });

  it('un porteur qui DÉSIGNE ne DÉCLARE pas `choix` : son nœud n’a pour champs que `id` et `spec`', () => {
    const designe = refOuSpec('skill');
    const cles = (n: unknown) => enfantsDe(n).flatMap((e) => (e.cle === undefined ? [] : [e.cle]));
    expect(cles(designe)).toEqual(['id', 'spec']);
    expect(Object.keys(metaDesChamps(designe) ?? {})).toEqual(['id', 'spec']);
    expect(cles(refOuSpec('skill', undefined, 'specOuChoixFacultatifs'))).toEqual(['id', 'spec', 'choix']);
    const res = parserSousCatalogue(designe, { id: 'savoir', choix: true }, CATALOGUE);
    expect(res.success).toBe(false);
    expect(messages(res)).toMatch(/savoir.*« choix ».*n'y est pas admis/);
  });

  it('le refus de la sentinelle sur un Talent ne porte AUCUNE référence de livre', () => {
    const res = parserSousCatalogue(refOuSpec('talent'), { id: 'beni', spec: 'Au choix' }, CATALOGUE);
    expect(res.success).toBe(false);
    expect(messages(res)).toMatch(/Au choix.*EMPLACEMENT non désigné de « beni »/);
    expect(messages(res)).not.toMatch(/09 l\.40|LDB/);
  });
});

describe('byId — la PORTE de résolution d’une entité par son id STABLE', () => {
  it('rend l’entrée RÉELLE du dataset, et `undefined` sur un id absent', () => {
    expect(byId('skill', UNE_COMPETENCE.id)?.id).toBe(UNE_COMPETENCE.id);
    expect(byId('skill', `${UNE_COMPETENCE.id}-fantome`)).toBeUndefined();
  });

  it('le type d’entité paramètre le TYPE RENDU, et un type hors registre ne compile pas', () => {
    expectTypeOf(byId('skill', UNE_COMPETENCE.id)).toEqualTypeOf<SkillData | undefined>();
    // Le registre de la porte est CLOS au type près : un type de `TYPES` y entre avec le lot qui
    // migre son concept, et rien d'autre n'est appelable (« talent » ne compile pas aujourd'hui).
    expectTypeOf<TypeResolu>().toEqualTypeOf<'skill'>();
  });

  it("la porte zod FRAPPE la marque de type — `Id<'skill'>` en sortie, jamais un `string` nu", () => {
    expectTypeOf(jugerSousCatalogue(CATALOGUE, () => idDe('skill').parse(UNE_COMPETENCE.id))).toEqualTypeOf<Id<'skill'>>();
    expectTypeOf(jugerSousCatalogue(CATALOGUE, () => idDe('talent').parse(UN_TALENT_A_SPECS.id))).not.toEqualTypeOf<Id<'skill'>>();
    expectTypeOf<string>().not.toEqualTypeOf<Id<'skill'>>();
    const idCompetence = jugerSousCatalogue(CATALOGUE, () => idDe('skill').parse(UNE_COMPETENCE.id));
    // @ts-expect-error — la marque de type ferme l'affectation croisée entre deux types d'entité.
    const idTalent: Id<'talent'> = idCompetence;
    expect(idTalent).toBe(UNE_COMPETENCE.id);
  });

  it('une réf inventée est refusée AU CHARGEMENT par sa feuille, qui nomme le catalogue — `nue` ne change que le type de sortie (#1473)', () => {
    const copie = structuredClone(talentsJson);
    copie[0].source.book = 'livre-invente';
    expect(validateDataset('talents.json', copie, CATALOGUE)).toContain('« livre-invente » est absent du catalogue des livres (books.json).');
    expectTypeOf(jugerSousCatalogue(CATALOGUE, () => idDe('book', undefined, { nue: true }).parse(talentsJson[0].source.book))).toEqualTypeOf<string>();
  });

  it('une réf inventée sous une UNION DE FORMES (`pick` dans un emplacement d’avancement) garde le message de sa feuille (#1473)', () => {
    const r = parserSousCatalogue(avancement('talent'), { pick: 1, of: [{ id: 'talent-invente' }, { id: 'resistance' }] }, CATALOGUE);
    expect(r.success ? [] : r.error.issues.map((i) => i.message)).toEqual(['« talent-invente » est absent du catalogue des talents (talents.json).']);
  });

  it("`ref(type)` sans `extra` sort `{ id: Id<type> }`, ni index ouvert ni `id` perdu", () => {
    const competence = ref('skill');
    expectTypeOf<z.output<typeof competence>>().toEqualTypeOf<{ id: Id<'skill'> }>();
    expectTypeOf(jugerSousCatalogue(CATALOGUE, () => competence.parse({ id: UNE_COMPETENCE.id }))).toEqualTypeOf<{ id: Id<'skill'> }>();
  });

  it("`ref(type, undefined, sousListe)` sort `{ id: Id<type, sousListe> }`, l'union de sa seule sous-liste", () => {
    const parSousListe = ref('material', undefined, 'objet');
    expectTypeOf<z.output<typeof parSousListe>>().toEqualTypeOf<{ id: Id<'material', 'objet'> }>();
    expectTypeOf<Id<'material', 'objet'>>().toEqualTypeOf<IdsParEspace['materials.json?domain=objet']>();
  });
});

/**
 * `avancement(type)` (`avancement.ts`) — la PORTE des champs `skills`/`talents` d'un Niveau de
 * Carrière et d'une espèce, composée de `refOuSpec(type)` et `pick(type)`, avec tirage pour les Talents d'espèce. Ce
 * qu'elle ferme se mesure sur les DEUX régimes de spécialisation (`spec` arrêtée, `choix` libre ou
 * borné), sur l'imbrication (`pick`/`of`), sur les trois graphies MORTES de l'avancement d'avant
 * L2 #1548 (`{ref}`, `{wildcard}`, `{choice}` — la donnée ne peut plus régresser vers elles), et sur
 * la séparation des TYPES (un id de Talent n'entre pas dans un emplacement de Compétence).
 */
describe('avancement() — l’emplacement d’avancement, vocabulaire CLOS', () => {
  const t = talentDEspece;
  const c = avancement('talent');
  const s = avancement('skill');
  const CAS: [string, unknown, ReturnType<typeof avancement>, boolean][] = [
    ['spéc arrêtée en ID', { id: 'sens-aiguise', spec: 'ouie' }, t, true],
    ['spéc arrêtée en LIBELLÉ', { id: 'sens-aiguise', spec: 'Ouïe' }, t, false],
    ['spéc inconnue du pool', { id: 'sens-aiguise', spec: 'plombiers' }, t, false],
    ['choix BORNÉ en ids', { id: 'sens-aiguise', choix: ['ouie', 'vue'] }, t, true],
    ['choix BORNÉ en libellés', { id: 'sens-aiguise', choix: ['Ouïe', 'Vue'] }, t, false],
    ['choix LIBRE', { id: 'sens-aiguise', choix: true }, t, true],
    ['id fantôme', { id: 'sens-aiguise-fantome' }, t, false],
    ['`spec` ET `choix` ensemble', { id: 'sens-aiguise', spec: 'ouie', choix: true }, t, false],
    ['« n parmi », branche de tirage comprise', { pick: 1, of: [{ id: 'sens-aiguise', spec: 'ouie' }, { pick: 1, table: { id: 'talents-aleatoires' } }] }, t, true],
    ['tirage « n aléatoires »', { pick: 2, table: { id: 'talents-aleatoires' } }, t, true],
    ['tirage de ZÉRO', { pick: 0, table: { id: 'talents-aleatoires' } }, t, false],
    ['tirage sur une table inconnue', { pick: 1, table: { id: 'table-fantome' } }, t, false],
    ['tirage dans les Talents de carrière', { pick: 1, table: { id: 'talents-aleatoires' } }, c, false],
    ['tirage en option des Talents de carrière', { pick: 1, of: [{ pick: 1, table: { id: 'talents-aleatoires' } }] }, c, false],
    ['tirage de Talents dans les Compétences', { pick: 1, table: { id: 'talents-aleatoires' } }, s, false],
    ['graphie MORTE `{random}`', { random: 2 }, t, false],
    ['graphie MORTE `{ref}`', { ref: { id: 'sens-aiguise' } }, t, false],
    ['graphie MORTE `{wildcard}`', { wildcard: { id: 'sens-aiguise' } }, t, false],
    ['graphie MORTE `{choice}`', { choice: [{ ref: { id: 'sens-aiguise' } }] }, t, false],
    ['Talent OUVERT : spéc hors catalogue', { id: 'savoir-vivre', spec: 'plombiers' }, t, true],
    ['Compétence : spéc de catalogue', { id: 'signes-secrets', spec: 'guilde-des-bateliers' }, s, true],
    ['groupe de spécialisations du catalogue', { id: 'signes-secrets', choix: { groupe: 'guilde' } }, s, true],
    ['groupe que la Compétence ne porte pas', { id: 'signes-secrets', choix: { groupe: 'region' } }, s, false],
    ['id de groupe en guise de spécialisation, l’entrée fût-elle ouverte', { id: 'signes-secrets', spec: 'guilde' }, s, false],
    ['groupe sur un Talent, qui n’en porte aucun', { id: 'savoir-vivre', choix: { groupe: 'guildes' } }, t, false],
    // `signes-secrets` est une entrée OUVERTE (`entreeOuverte`) : une spéc hors catalogue passe au
    // schéma, y compris l'ancienne graphie `guilde-au-choix`. C'est la DONNÉE
    // qui est gardée contre sa survivance (`src/data/refs-migrated.test.ts`), pas la porte.
    ['Compétence OUVERTE : spéc HORS catalogue', { id: 'signes-secrets', spec: 'guilde-au-choix' }, s, true],
    ['Compétence FERMÉE : spéc HORS catalogue', { id: 'art', spec: 'plombiers' }, s, false],
    ['un id de TALENT dans un emplacement de Compétence', { id: 'savoir-vivre' }, s, false],
  ];

  it.each(CAS)('%s → %s', (_nom, valeur, porte, attendu) => {
    expect(parserSousCatalogue(porte, valeur, CATALOGUE).success).toBe(attendu);
  });
});

describe('prose adressée — forme et verrous (#1389 Lot A, épique #1388)', () => {
  const ENV = (type: string) => ({ id: 'x', type, label: 'X' });
  /** Un type de document ABSENT du stock de prose inline : V3 y mord. */
  const HORS_STOCK = 'fiche-jouet';
  /** Un type PRÉSENT au stock : sa prose inline reste admise le temps de sa migration. */
  const [AU_STOCK] = Object.keys(PROSE_INLINE_TOLEREE);
  const jouet = (type: string, exiges?: readonly CleExigible[]) =>
    document(type, 'entite', { max: z.number().optional() }, { max: { label: 'Max' } }, EXPOSITION, exiges ? { exiges } : undefined);

  /** Adresse dans un livre sans extraction : irrésoluble. */
  const ADRESSE_IRRESOLUBLE = { ...ADRESSE, book: SOURCE_SANS_EXTRACTION.book };

  it('la FORME de l’adresse est la MÊME que celle du parseur de découpe (aucune 2ᵉ définition)', () => {
    expectTypeOf<z.infer<typeof descRefSchema>>().toEqualTypeOf<DescRefParseur>();
  });

  it('un INTERVALLE porte sa section de fin, entière et distincte du départ (forme canonique unique)', () => {
    const avec = (fin: Record<string, unknown>) => parserSousCatalogue(descRefSchema, { ...ADRESSE, parts: [{ ...FRAGMENT, ...fin }] }, CATALOGUE);
    const chemins = (r: ReturnType<typeof avec>) => r.error?.issues.map((i) => i.path.join('.')) ?? [];
    expect(avec({ finSec: 'la-suite', finSecOcc: 1, b1: 0 }).success, 'un intervalle dont la fin précède b0 en rang').toBe(true);
    const egale = avec({ finSec: FRAGMENT.sec, finSecOcc: FRAGMENT.secOcc });
    expect(egale.success).toBe(false);
    expect(chemins(egale)).toEqual(['parts.0.finSec']);
    expect(chemins(avec({ finSec: 'la-suite' }))).toEqual(['parts.0.finSecOcc']);
    expect(chemins(avec({ finSecOcc: 2 }))).toEqual(['parts.0.finSec']);
    expect(chemins(avec({ b0: 2, b1: 0 })), 'bornes inversées sans section de fin').toEqual(['parts.0.b1']);
  });

  it('une adresse VALIDE est acceptée, et son livre doit être un livre EXTRAIT (V2)', () => {
    const doc = jouet(HORS_STOCK);
    expect(parserSousCatalogue(doc.entree, { ...ENV(HORS_STOCK), source: SOURCE_EXTRAITE, descRef: ADRESSE }, CATALOGUE).success).toBe(true);
    const ko = parserSousCatalogue(doc.entree, { ...ENV(HORS_STOCK), source: SOURCE_SANS_EXTRACTION, descRef: ADRESSE_IRRESOLUBLE }, CATALOGUE);
    expect(ko.success).toBe(false);
    expect(ko.error!.issues.map((i) => i.path.join('.'))).toContain('descRef.book');
    expect(ko.error!.issues.map((i) => i.message).join(' ')).toMatch(/passage introuvable : le livre « .+ » n’est pas extrait\./);
  });

  it('V1 — `desc` ET `descRef` ensemble : texte en double', () => {
    const ko = parserSousCatalogue(jouet(AU_STOCK).entree, {
      ...ENV(AU_STOCK),
      source: SOURCE_EXTRAITE,
      desc: 'Une prose.',
      descRef: ADRESSE,
    }, CATALOGUE);
    expect(ko.success).toBe(false);
    expect(ko.error!.issues.map((i) => i.path.join('.'))).toContain('descRef');
    expect(ko.error!.issues.map((i) => i.message)).toContain('texte en double : saisi ici et adressé au livre — garde l’un ou l’autre.');
  });

  it('l’entrée PARTIELLE porte les verrous de prose, sans obligation (#2206)', () => {
    const partielle = jouet(HORS_STOCK).entreePartielle;
    const doubleKo = parserSousCatalogue(partielle, { desc: 'Une prose.', descRef: ADRESSE }, CATALOGUE);
    expect(doubleKo.success, 'V1 : desc et descRef ensemble').toBe(false);
    expect(doubleKo.error!.issues.map((i) => i.path.join('.'))).toContain('descRef');
    const livreKo = parserSousCatalogue(partielle, { descRef: ADRESSE_IRRESOLUBLE }, CATALOGUE);
    expect(livreKo.success, 'V2 : livre non extrait').toBe(false);
    expect(livreKo.error!.issues.map((i) => i.path.join('.'))).toContain('descRef.book');
    expect(parserSousCatalogue(partielle, { label: 'X' }, CATALOGUE).success, 'sans prose : rien n’est exigé').toBe(true);
  });

  it('les profils de preset du contenu du commun passent les verrous de la partielle de créature (#2206)', () => {
    const profils = paquetsDuCommun()
      .flatMap((rel) => (JSON.parse(readFileSync(rel, 'utf8')) as { narratif?: { presetsPnj?: { id: string; profil?: unknown }[] } }).narratif?.presetsPnj ?? [])
      .filter((p) => p.profil !== undefined);
    expect(profils.length).toBeGreaterThan(0);
    expect(profils.filter((p) => !parserSousCatalogue(creaturePartielle, p.profil, CATALOGUE).success).map((p) => p.id)).toEqual([]);
    expect(parserSousCatalogue(creaturePartielle, { desc: 'Une prose.', descRef: ADRESSE }, CATALOGUE).success, 'V1 sur la partielle de créature').toBe(false);
  });

  it('V2b — la `source` et l’adresse doivent citer le MÊME livre', () => {
    const ko = parserSousCatalogue(jouet(HORS_STOCK).entree, {
      ...ENV(HORS_STOCK),
      source: { book: 'aux-armes', page: 42 },
      descRef: ADRESSE,
    }, CATALOGUE);
    expect(ko.success).toBe(false);
    expect(ko.error!.issues.map((i) => i.message).join(' ')).toMatch(/la source cite « aux-armes », le passage adressé « .+ » : une autre localisation va aux emplacements secondaires\./);
  });

  it('V3 — une prose recopiée d’un livre EXTRAIT est refusée hors stock, admise au stock, `maison` ou pas', () => {
    const inline = (type: string, extra: Record<string, unknown> = {}) =>
      parserSousCatalogue(jouet(type).entree, { ...ENV(type), source: SOURCE_EXTRAITE, desc: 'Une prose du livre.', ...extra }, CATALOGUE);
    const ko = inline(HORS_STOCK);
    expect(ko.success).toBe(false);
    expect(ko.error!.issues.map((i) => i.path.join('.'))).toContain('desc');
    expect(ko.error!.issues.map((i) => i.message)).toContain('texte recopié d’un livre extrait : adresse le passage au lieu de le recopier.');
    expect(inline(AU_STOCK).success).toBe(true);
    // `maison` ne DISPENSE pas : le champ dit ce que le canon ne tranche pas, il ne dit pas d’où
    // vient le texte — 32 nœuds portent les deux (mesure du 2026-09-05).
    expect(inline(HORS_STOCK, { maison: 'une raison' }).success).toBe(false);
    // Un livre SANS extraction n’est pas adressable : sa prose reste inline, hors stock comprise.
    expect(
      parserSousCatalogue(jouet(HORS_STOCK).entree, { ...ENV(HORS_STOCK), source: SOURCE_SANS_EXTRACTION, desc: 'Une prose.' }, CATALOGUE).success,
    ).toBe(true);
  });

  it('V4 — `exiges: [desc]` exige la PROSE, satisfaite par l’un OU l’autre porteur', () => {
    const strict = jouet(HORS_STOCK, ['desc']);
    const nue = parserSousCatalogue(strict.entree, { ...ENV(HORS_STOCK), source: SOURCE_EXTRAITE }, CATALOGUE);
    expect(nue.success).toBe(false);
    expect(nue.error!.issues.map((i) => i.path.join('.'))).toContain('desc');
    expect(nue.error!.issues.map((i) => i.message)).toContain('texte obligatoire.');
    expect(parserSousCatalogue(strict.entree, { ...ENV(HORS_STOCK), source: SOURCE_EXTRAITE, descRef: ADRESSE }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(strict.entree, { ...ENV(HORS_STOCK), source: SOURCE_SANS_EXTRACTION, desc: 'Une prose.' }, CATALOGUE).success).toBe(true);
  });

  it('les verrous STRUCTURELS de l’adresse : ≤ 3 fragments, empreinte de 16 hex, bornes ordonnées', () => {
    const quatre = { ...ADRESSE, parts: [FRAGMENT, FRAGMENT, FRAGMENT, FRAGMENT] };
    expect(parserSousCatalogue(descRefSchema, quatre, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(descRefSchema, { ...ADRESSE, parts: [] }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(descRefSchema, { ...ADRESSE, parts: [{ ...FRAGMENT, sum: '0123456789ab' }] }, CATALOGUE).success).toBe(false);
    // Le `ch` est la GRAPHIE du numéro de chapitre : des chiffres, DEUX au minimum, sans plafond de
    // largeur — un livre découpé à la section passe la centaine (#1739). La largeur JUSTE pour le
    // livre se juge contre le disque (`src/data/prose-resolution.test.ts`, volet F).
    expect(parserSousCatalogue(descRefSchema, { ...ADRESSE, ch: '7' }, CATALOGUE).success).toBe(false);
    expect(parserSousCatalogue(descRefSchema, { ...ADRESSE, ch: '105' }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(descRefSchema, { ...ADRESSE, ch: 'ch7' }, CATALOGUE).success).toBe(false);
    // `00` nomme l'index d'extraction, qui n'est pas un chapitre : aucune adresse ne l'atteint.
    expect(parserSousCatalogue(descRefSchema, { ...ADRESSE, ch: '00' }, CATALOGUE).success).toBe(false);
    const inversees = parserSousCatalogue(descRefSchema, { ...ADRESSE, parts: [{ ...FRAGMENT, b0: 5, b1: 2 }] }, CATALOGUE);
    expect(inversees.success).toBe(false);
    expect(inversees.error!.issues.map((i) => i.path.join('.'))).toContain('parts.0.b1');
    // Le fragment de CELLULE adresse par clé de LIGNE × en-tête de COLONNE, en chaînes.
    const cellule = { ...ADRESSE, parts: [{ kind: 'cellule', sec: 'table', secOcc: 1, row: '01-10', col: 'Effet', sum: '0123456789abcdef' }] };
    expect(parserSousCatalogue(descRefSchema, cellule, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(descRefSchema, { ...cellule, parts: [{ ...cellule.parts[0], row: '' }] }, CATALOGUE).success).toBe(false);
  });

  it('`proseAdressable` porte la MÊME forme et les MÊMES verrous sur un schéma de RANGÉE', () => {
    const rangee = proseAdressable(z.strictObject({ roll: z.number(), source: sourceRefSchema.optional() }), {
      type: HORS_STOCK,
      exigeProse: true,
    });
    expect(parserSousCatalogue(rangee, { roll: 1, descRef: ADRESSE }, CATALOGUE).success).toBe(true);
    expect(parserSousCatalogue(rangee, { roll: 1 }, CATALOGUE).success).toBe(false);
    const ko = parserSousCatalogue(rangee, { roll: 1, source: SOURCE_EXTRAITE, desc: 'Une prose du livre.' }, CATALOGUE);
    expect(ko.success).toBe(false);
    expect(ko.error!.issues.map((i) => ({ path: i.path, message: i.message }))).toEqual([
      { path: ['desc'], message: 'texte recopié d’un livre extrait : adresse le passage au lieu de le recopier.' },
    ]);
  });

  it('`versDisque` retire le `desc` MATÉRIALISÉ d’un nœud adressé, à toute profondeur, et lui seul', () => {
    const racine = {
      id: 'a',
      desc: 'prose inline conservée',
      entries: [
        { id: 'b', descRef: ADRESSE, desc: 'prose matérialisée' },
        { id: 'c', desc: 'prose inline conservée' },
        { niche: { descRef: ADRESSE, desc: 'prose matérialisée' } },
      ],
    };
    const disque = versDisque(racine) as typeof racine;
    expect(disque.desc).toBe('prose inline conservée');
    expect(disque.entries[0]).toEqual({ id: 'b', descRef: ADRESSE });
    expect(disque.entries[1]).toEqual({ id: 'c', desc: 'prose inline conservée' });
    expect((disque.entries[2] as unknown as { niche: unknown }).niche).toEqual({ descRef: ADRESSE });
    // PURE : l’entrée n’est jamais mutée.
    expect(racine.entries[0].desc).toBe('prose matérialisée');
    // Sans aucune adresse, la forme disque est celle de l’entrée, à l’octet.
    const sansAdresse = { id: 'a', entries: [{ id: 'b', desc: 'prose' }] };
    expect(JSON.stringify(versDisque(sansAdresse))).toBe(JSON.stringify(sansAdresse));
  });
});

/**
 * ENUM NOMMÉ (#1694) — le libellé FR d'une VALEUR vit SUR LE NŒUD, à sa déclaration (`enumNomme`,
 * `grammaire/valeurs/enums.ts`), et se lit par `valeursDe`/`libelleDeValeur` (`grammaire/meta.ts`). Couverture
 * et ORDRE sont vrais PAR CONSTRUCTION : les options SONT les clés de la table de libellés — il n'y a
 * plus rien à vérifier au montage d'un document. Ce qui se vérifie ici : la lecture À TRAVERS les
 * enveloppes, et le REFUS explicite des deux opérations qui perdraient les libellés en silence.
 */
describe('enumNomme — le libellé d’une valeur vit sur le NŒUD', () => {
  const voie = enumNomme({ a: 'Aile', b: 'Boue' });

  it('les options SONT les clés de la table, dans son ordre — et le nœud rend ses libellés', () => {
    expect(optionsEnum(voie)).toEqual(['a', 'b']);
    expect(valeursDe(voie)).toEqual({ a: 'Aile', b: 'Boue' });
    expect(libelleDeValeur(voie, 'b')).toBe('Boue');
  });

  it('se lit À TRAVERS `optional`, `array`, `default`, et sous un champ de document scellé', () => {
    expect(valeursDe(voie.optional())).toEqual({ a: 'Aile', b: 'Boue' });
    expect(valeursDe(z.array(voie))).toEqual({ a: 'Aile', b: 'Boue' });
    expect(valeursDe(voie.default('a'))).toEqual({ a: 'Aile', b: 'Boue' });
    const fiche = document('talent', 'entite', { voie }, { voie: { label: 'Voie' } } as never, EXPOSITION);
    expect(valeursDe(enfantsDe(noeudObjet(fiche.entree)).find((e) => e.cle === 'voie')?.noeud)).toEqual({ a: 'Aile', b: 'Boue' });
  });

  it('un nœud NON nommé n’a pas de libellés, et sa valeur se rend BRUTE', () => {
    expect(valeursDe(z.enum(['a', 'b']))).toBeUndefined();
    expect(valeursDe(z.string())).toBeUndefined();
    expect(libelleDeValeur(z.enum(['a', 'b']), 'a')).toBe('a');
  });

  it('REFUSE `.extract`/`.exclude` — un sous-enum perdrait ses libellés en silence', () => {
    expect(() => (voie as unknown as { extract: (o: string[]) => unknown }).extract(['a'])).toThrow(/\.extract\(\).*enum NOMMÉ/s);
    expect(() => (voie as unknown as { exclude: (o: string[]) => unknown }).exclude(['b'])).toThrow(/\.exclude\(\).*enum NOMMÉ/s);
  });

  it('voit l’enum À TRAVERS `optional` et `array` (le champ reste un univers fermé)', () => {
    expect(optionsEnum(z.enum(['a', 'b']).optional())).toEqual(['a', 'b']);
    expect(optionsEnum(z.array(z.enum(['a', 'b'])))).toEqual(['a', 'b']);
    expect(optionsEnum(z.string())).toBeUndefined();
  });
});
