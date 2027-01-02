/**
 * #2968 L18 — le Type de Souffle d'un Domaine des Arcanes (`domains.json › arcane`) se désigne par
 * `ref('breathType')`, comme celui du Sort Souffle (`spells.json › breathType`), la règle optionnelle qu'exige une espèce ou une Caractéristique alternative
 * (`species.json › gatedByRule`, `skills.json › altChar.gatedByRule`) par `ref('regleOptionnelle')` : `{ id }`
 * refiné au parse contre l'index des ids. Une action armée (`actions.json › armed`) le dit par `true`, son `mode` étant ce
 * qu'elle arme. Fixtures : référence connue, inconnue, d'un autre catalogue, écrite en id nu, et les
 * références d'un document entier.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { schema as schemaDomaines } from './magie/domains';
import { schema as schemaEspeces } from './personnages/species';
import { schema as schemaCompetences } from './personnages/skills';
import { schema as schemaActions } from './combat/actions';
import { schema as schemaSorts } from './magie/spells';
import { mesureDuParse } from '../grammaire/ref';
import domainsVivants from '../../domains.json';
import speciesVivantes from '../../species.json';
import skillsVivants from '../../skills.json';
import actionsJson from '../../actions.json';
import spellsVivants from '../../spells.json';
import { parserSousCatalogue, jugerSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { versDisque } from '../grammaire/prose';

type Entree = Record<string, unknown>;

/** `domains.json`, `spells.json`, `skills.json` et `species.json` sous leur forme disque : la prose adressée (`descRef`) se matérialise dans
 *  la racine vivante au chargement. */
const domainsJson = versDisque(domainsVivants);
const spellsJson = versDisque(spellsVivants);
const skillsJson = versDisque(skillsVivants);
const speciesJson = versDisque(speciesVivantes);

const messages = (schema: z.ZodType, doc: unknown): string => {
  const r = parserSousCatalogue(schema, doc, catalogueDuProcessus());
  expect(r.success, 'le document a parsé alors qu’il devait être REFUSÉ').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('\n');
};

/** Le document `doc`, son entrée de rang `rang` retouchée par `retouche` sur une copie. */
const retouche = (doc: readonly Entree[], rang: number, avec: (e: Entree) => Entree): Entree[] =>
  doc.map((e, i) => (i === rang ? avec(structuredClone(e)) : e));

const RANG_DOMAINE = domainsJson.findIndex((d) => 'arcane' in d);
const RANG_ESPECE = speciesJson.findIndex((s) => 'gatedByRule' in s);
const RANG_COMPETENCE = skillsJson.findIndex((s) => 'altChar' in s);
const RANG_SORT = spellsJson.findIndex((s) => 'breathType' in s);

const PORTEURS = [
  {
    porteur: 'domains.json › arcane', schema: schemaDomaines, chemin: `${RANG_DOMAINE}.arcane`,
    connue: 'froid', etrangere: 'cieux', catalogue: 'types de Souffle',
    avec: (v: unknown) => retouche(domainsJson, RANG_DOMAINE, (e) => ({ ...e, arcane: v })),
  },
  {
    porteur: 'spells.json › breathType', schema: schemaSorts, chemin: `${RANG_SORT}.breathType`,
    connue: 'froid', etrangere: 'cieux', catalogue: 'types de Souffle',
    avec: (v: unknown) => retouche(spellsJson, RANG_SORT, (e) => ({ ...e, breathType: v })),
  },
  {
    porteur: 'species.json › gatedByRule', schema: schemaEspeces, chemin: `${RANG_ESPECE}.gatedByRule`,
    connue: 'test-bandes-auto', etrangere: 'poursuite', catalogue: 'règles optionnelles',
    avec: (v: unknown) => retouche(speciesJson, RANG_ESPECE, (e) => ({ ...e, gatedByRule: v })),
  },
  {
    porteur: 'skills.json › altChar.gatedByRule', schema: schemaCompetences, chemin: `${RANG_COMPETENCE}.altChar.gatedByRule`,
    connue: 'test-metier-int', etrangere: 'poursuite', catalogue: 'règles optionnelles',
    avec: (v: unknown) => retouche(skillsJson, RANG_COMPETENCE, (e) => ({ ...e, altChar: { ...(e.altChar as Entree), gatedByRule: v } })),
  },
];

describe('#2968 L18 — Type de Souffle et règle optionnelle requise désignés par `ref(type)`', () => {
  it('les documents réels parsent, et leurs références sont des repères au parse de mesure', () => {
    const compte = (schema: z.ZodType, doc: unknown, type: string) => {
      expect(parserSousCatalogue(schema, doc, catalogueDuProcessus()).success).toBe(true);
      return jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(schema, doc)).reperes.filter((r) => r.type === type).length;
    };
    expect(compte(schemaDomaines, domainsJson, 'breathType')).toBe(domainsJson.filter((d) => 'arcane' in d).length);
    expect(compte(schemaSorts, spellsJson, 'breathType')).toBe(spellsJson.reduce((n, s) => n + Number('breathType' in s) + [s, ...(s.variants ?? [])].reduce((t, e) => t + ((e as { breathAttack?: { types?: readonly unknown[] } }).breathAttack?.types?.length ?? 0), 0), 0));
    expect(compte(schemaEspeces, speciesJson, 'regleOptionnelle')).toBe(speciesJson.flatMap((s) => ['gatedByRule' in s, ...('variants' in s ? (s.variants ?? []).map((v) => 'rule' in v.when) : [])]).filter(Boolean).length);
    expect(compte(schemaCompetences, skillsJson, 'regleOptionnelle')).toBe(skillsJson.flatMap((s) => [s.altChar?.gatedByRule, s.ouverteAux?.gatedByRule]).filter(Boolean).length);
  });

  it.each(PORTEURS)('$porteur : une référence connue parse', ({ schema, avec, connue }) => {
    expect(parserSousCatalogue(schema, avec({ id: connue }), catalogueDuProcessus()).success).toBe(true);
  });

  it.each(PORTEURS)('$porteur : une référence inconnue est refusée à son path, son catalogue nommé', ({ schema, avec, chemin, catalogue }) => {
    expect(messages(schema, avec({ id: 'cible-inexistante' }))).toContain(`${chemin}.id « cible-inexistante » est absent du catalogue des ${catalogue}`);
  });

  it.each(PORTEURS)('$porteur : l’id d’un autre catalogue est refusé', ({ schema, avec, etrangere, catalogue }) => {
    expect(messages(schema, avec({ id: etrangere }))).toContain(`« ${etrangere} » est absent du catalogue des ${catalogue}`);
  });

  it.each(PORTEURS)('$porteur : une référence écrite en id nu est refusée', ({ schema, avec, connue }) => {
    expect(parserSousCatalogue(schema, avec(connue), catalogueDuProcessus()).success).toBe(false);
  });
});

describe('#2968 L18 — action armée', () => {
  const RANG_SOIN = actionsJson.findIndex((a) => a.id === 'soins');

  it('`actions.json › armed` : `true` sur une action à mode parse, une chaîne ou une action sans mode est refusée', () => {
    expect(parserSousCatalogue(schemaActions, actionsJson, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schemaActions, retouche(actionsJson, RANG_SOIN, (e) => ({ ...e, armed: 'heal' })), catalogueDuProcessus()).success).toBe(false);
    expect(messages(schemaActions, retouche(actionsJson, RANG_SOIN, ({ mode: _mode, ...e }) => e))).toContain('action armée sans mode de ciblage');
  });
});
