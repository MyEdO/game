/**
 * AUTHORING de `SpellTarget.affects` (`src/engine/spellRange.ts`) sur les Zones d'Effet dont le
 * VERBATIM de source réserve le ciblage — le champ est lu par `castCommitZone`
 * (`src/noyau/combat/lancement.ts`, contrats `src/noyau/castCommitZone-affects.hors-store.test.ts`).
 *
 * Ce test câble la DONNÉE au moteur : chaque `affects` authoré est réellement évalué par
 * `evalCondition` (`src/engine/conditionsDuFlux.ts`) sur des candidats de camps opposés, et retient
 * exactement ce que la source réserve. Une ZdE dont la source ne réserve rien (`LDB 47 l.28`) ne
 * porte AUCUN `affects` — la retenue est vérifiée aussi.
 */
import { tableTotale } from '../lib/tableTotale';
import { describe, it, expect } from 'vitest';
import { spells } from './index';
import { evalCondition, type ActorView, type ConditionCtx } from '../engine/conditionsDuFlux';
import { type Condition } from '../engine/flowCore';
import { CHAR_KEYS } from '../engine/types';
import type { Camp } from '../engine/relations';
import type { SpellTarget } from '../engine/spellRange';

type Area = Extract<SpellTarget, { kind: 'area' }>;

const areaOf = (id: string): Area => {
  const s = spells.find((x) => x.id === id);
  expect(s, id).toBeDefined();
  expect(s!.target?.kind, id).toBe('area');
  return s!.target as Area;
};

const actor = (o: { id: string; camp: Camp; talents?: { id: string; spec?: string }[] }): ActorView => ({
  id: o.id, woundsCurrent: 10, woundsMax: 10, size: 3, cranDeTaille: 3, advantage: 0, camp: o.camp,
  groups: [], talents: o.talents ?? [], traits: [], conditions: {},
  chars: tableTotale(CHAR_KEYS, () => 35),
});

/** Le lanceur : héros, donc camp `party` (`campOf`, `src/engine/relations.ts`). */
const CASTER = actor({ id: 'lanceur', camp: 'groupe' });
const ALLY = actor({ id: 'allie', camp: 'groupe' });
const FOE = actor({ id: 'ennemi', camp: 'ennemis' });
const NEUTRAL = actor({ id: 'neutre', camp: 'neutre' });

/** Le candidat entre-t-il en zone ? — MÊME appel que `castCommitZone` : `target` = le candidat. */
const retient = (affects: Condition | undefined, candidate: ActorView): boolean => {
  const ctx: ConditionCtx = { flags: {}, gameTime: 0, target: candidate, caster: CASTER };
  return affects == null || evalCondition(affects, ctx);
};

/** Verdict de rétention d'un `affects` sur les quatre candidats canoniques. */
const verdict = (affects: Condition | undefined) => ({
  lanceur: retient(affects, CASTER), allie: retient(affects, ALLY),
  ennemi: retient(affects, FOE), neutre: retient(affects, NEUTRAL),
});

/** ZdE dont la source réserve le ciblage aux ALLIÉS du lanceur, lanceur EXCLU (`soi` ≠ `allie`). */
const ALLIES_SEULS = [
  'prouesses-martiales', // AA 40 l.79
  'obstination-du-boeuf', // VDM 69 l.148
  'regiment-monstrueux-de-merciw', // VDM 69 l.180
  'coeurs-ardents', // LDB 48 l.227
  'en-bon-ordre', // AA 40 l.39-45
  'en-terrain-dangereux', // AA 40 l.51-57
  'distorsion-temporelle', // VDM 27 l.98
  'courage-du-loup', // PDTC 35 l.19
];

/** ZdE dont la source réserve le ciblage aux ENNEMIS du lanceur. */
const ADVERSAIRES_SEULS = [
  'rafale-hurlante', // LRCC 23 l.277
  'cacophonie-scabreuse', // PDTC 27 l.85
];

/** ZdE dont la source réserve le ciblage au lanceur ET à ses alliés. */
const SOI_ET_ALLIES = [
  'les-lunes-du-chasseur', // VDM 69 l.113
  'fantasmagorie', // PDTC 27 l.220
  'festin-des-damnes', // ADE II 13 l.52
];

describe("`affects` — ZdE réservées aux ALLIÉS du lanceur", () => {
  it.each(ALLIES_SEULS)('%s : retient les alliés seuls (lanceur, ennemi et neutre écartés)', (id) => {
    const area = areaOf(id);
    expect(area.affects).toEqual({ kind: 'relation', who: 'target', is: 'allie' });
    expect(verdict(area.affects)).toEqual({ lanceur: false, allie: true, ennemi: false, neutre: false });
  });
});

describe("`affects` — ZdE réservées aux ENNEMIS du lanceur", () => {
  it.each(ADVERSAIRES_SEULS)('%s : retient tout candidat d’un autre camp (lanceur et allié écartés)', (id) => {
    const area = areaOf(id);
    expect(area.affects).toEqual({ kind: 'relation', who: 'target', is: 'adversaire' });
    expect(verdict(area.affects)).toEqual({ lanceur: false, allie: false, ennemi: true, neutre: true });
  });
});

describe("`affects` — les formes que le verbatim rend PARTICULIÈRES", () => {
  it.each(SOI_ET_ALLIES)("%s : le lanceur est RETENU avec ses alliés", (id) => {
    const area = areaOf(id);
    expect(area.affects).toEqual({
      kind: 'any',
      of: [{ kind: 'relation', who: 'target', is: 'soi' }, { kind: 'relation', who: 'target', is: 'allie' }],
    });
    expect(verdict(area.affects)).toEqual({ lanceur: true, allie: true, ennemi: false, neutre: false });
  });

  it("ironie-du-destin : « hormis ceux qui possèdent le Talent Magie des Arcanes (Cieux) » (LDB 48 l.157)", () => {
    const area = areaOf('ironie-du-destin');
    expect(area.affects).toEqual({
      kind: 'all',
      of: [
        { kind: 'relation', who: 'target', is: 'allie' },
        { kind: 'not', of: { kind: 'has', who: 'target', what: 'talent', ref: { id: 'magie-des-arcanes', spec: 'cieux' } } },
      ],
    });
    expect(verdict(area.affects)).toEqual({ lanceur: false, allie: true, ennemi: false, neutre: false });
    // La spec est comparée à l'identique (`refCouvre`, lu par `evalCondition`) : l'id de Domaine de `domains.json`.
    const celeste = actor({ id: 'celeste', camp: 'groupe', talents: [{ id: 'magie-des-arcanes', spec: 'cieux' }] });
    const pyromancien = actor({ id: 'pyro', camp: 'groupe', talents: [{ id: 'magie-des-arcanes', spec: 'feu' }] });
    expect(retient(area.affects, celeste)).toBe(false);
    expect(retient(area.affects, pyromancien)).toBe(true);
  });

  it("waaagh : « all Orcs, Goblins, and Related Creatures within range — not just allies » (TT 11 l.438)", () => {
    const area = areaOf('waaagh');
    const orc = (camp: Camp): ActorView => ({ ...actor({ id: 'orc', camp }), groups: ['orcs'] });
    expect([retient(area.affects, orc('groupe')), retient(area.affects, orc('ennemis')), retient(area.affects, ALLY)]).toEqual([true, true, false]);
  });

  it("regiment-monstrueux-de-merciw : « Ce Sort ne vous affecte pas » garde son `excludesCaster`", () => {
    expect(areaOf('regiment-monstrueux-de-merciw').excludesCaster).toBe(true);
  });
});

describe('`affects` — le corpus des ZdE filtrées', () => {
  const sortsAvecAffects = spells.filter((s) => s.target?.kind === 'area' && s.target.affects != null);

  it('le corpus mesuré contient toutes les ZdE filtrées nommées ci-dessus (sinon la propriété ne mesure rien)', () => {
    const corpus = new Set<string>(sortsAvecAffects.map((s) => s.id));
    expect([...ALLIES_SEULS, ...ADVERSAIRES_SEULS, ...SOI_ET_ALLIES, 'ironie-du-destin'].filter((id) => !corpus.has(id))).toEqual([]);
  });
});
