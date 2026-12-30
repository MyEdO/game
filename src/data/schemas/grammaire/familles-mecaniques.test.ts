/**
 * FAMILLES MÉCANIQUES (`mecaniqueDe`, `grammaire/mecanique/declarationsRecursives.ts`) — le régime d'un champ à choix est un
 * paramètre de la grammaire, et sa PORTÉE est la racine du porteur (train 2a ; #1897, verdict
 * 2e-f1 : « `choix` s'ouvre sur opt-in, en une ligne, aux seuls porteurs d'EMPLACEMENT »).
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { CHAMPS_A_CHOIX, CHAMPS_RESERVES, gameOpSchema, mecaniqueDe } from './mecanique/declarationsRecursives';
import { conditionSchema } from './mecanique/conditions';
import { OPS_NON_TYPEES } from './mecanique/regimes';
import { versDisque } from './prose';
import { noeudDuChamp, schemaForFile } from '../validate';
import traitsJson from '../../traits.json';
import talentsJson from '../../talents.json';
import { rangee as signeAstrologique } from '../defs/personnages/stars';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

/** Le tableau d'ops du champ `passive` de `talents.json`, tel que son def le déclare. */
const passiveDeTalent = (): z.ZodType => {
  const noeud = noeudDuChamp('talents.json', 'passive') as z.ZodType | undefined;
  if (!noeud) throw new Error('talents.json › passive introuvable');
  return noeud;
};

const carriereAChoix = { op: 'grantCareerSkill', skill: { id: 'art', choix: true } };

describe('familles mécaniques — régime des champs à choix, portée à la racine du porteur', () => {
  it('les champs à choix sont DÉRIVÉS des déclarations d’op', () => {
    expect([...CHAMPS_A_CHOIX].sort()).toEqual(['competenceDeBase.skill', 'grantCareerSkill.skill', 'grantCareerTalent.talent', 'grantTalent.talent']);
  });

  it('`grantCareerSkill` à `choix` : REFUSÉ par la famille fermée, ADMIS à la racine de `talents.passive`', () => {
    expect(parserSousCatalogue(gameOpSchema, carriereAChoix, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(passiveDeTalent(), [carriereAChoix], catalogueDuProcessus()).success).toBe(true);
  });

  it('le même `grantCareerSkill` à `choix` IMBRIQUÉ sous `perRound` dans `talents.passive` est REFUSÉ', () => {
    expect(parserSousCatalogue(passiveDeTalent(), [{ op: 'perRound', ops: [carriereAChoix] }], catalogueDuProcessus()).success).toBe(false);
  });

  it('mémoïsée par la forme canonique : `specSeule` explicite rend la famille fermée', () => {
    expect(mecaniqueDe({ 'grantTalent.talent': 'specSeule' }).gameOp).toBe(gameOpSchema);
    expect(mecaniqueDe({ 'grantTalent.talent': 'specOuChoixFacultatifs' })).toBe(mecaniqueDe({ 'grantTalent.talent': 'specOuChoixFacultatifs' }));
  });
});

/** Le nœud de schéma du champ `champ` de `file`, tel que son def le déclare. */
const noeud = (file: string, champ: string): z.ZodType => {
  const n = noeudDuChamp(file, champ) as z.ZodType | undefined;
  if (!n) throw new Error(`${file} › ${champ} introuvable`);
  return n;
};

const plancher = { op: 'charMod', characteristic: 'intelligence', mod: -40, min: 10 };
const sansPlancher = { op: 'charMod', characteristic: 'intelligence', mod: -40 };
const effetPortant = (op: unknown) => [{ trigger: 'onHorloge', tousLes: { jours: 1 }, on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } } }];

describe('champ RÉSERVÉ au porteur — `charMod.min`, plancher de mutation (EDO 82 l.21 ; #1853)', () => {
  it('les champs réservés sont DÉRIVÉS des déclarations d’op ; `charMod` est typé', () => {
    expect([...CHAMPS_RESERVES].sort()).toEqual(['aura.rayonRunique', 'avancerLaCoque.reste', 'avancerLaCoque.vers', 'charMod.max', 'charMod.min', 'ecouler.objet', 'endPsych.cause', 'endPsych.instance', 'endPsych.sourceId', 'grantFreeAttack.aLaRonde', 'grantFreeAttack.bonusDegats', 'grantFreeAttack.contre', 'grantFreeAttack.enCharge', 'grantFreeAttack.frappeurs', 'grantFreeAttack.nue', 'grantFreeAttack.qualities', 'grantFreeAttack.sansAction', 'grantFreeAttack.surLeJetDeLAuteur', 'grantPsychTrait.auChoix', 'grantPsychTrait.durationHours', 'grantPsychTrait.durationRounds', 'grantPsychTrait.durationWeeks', 'grantPsychTrait.envers', 'grantPsychTrait.groupeAdverse', 'grantPsychTrait.remplacant', 'grantPsychTrait.resistanceSiAmis', 'grantTalent.envers', 'grantTalent.sAjoute', 'grantTrait.choix', 'grantTrait.sAjoute', 'identiteDEmprunt.region', 'identiteDEmprunt.statut', 'money.groupe', 'testMod.groupesAdverses', 'testMod.terrain']);
    expect(OPS_NON_TYPEES).not.toContain('charMod');
    expect(gameOpSchema.safeParse({ ...sansPlancher, champInvente: 1 }).success).toBe(false);
  });

  it('contrat positif : `min` ADMIS à la racine de `mutations.passive`', () => {
    expect(noeud('mutations.json', 'passive').safeParse([plancher]).success).toBe(true);
  });

  it('test opposé : `min` REFUSÉ par la famille fermée, les talents, les traits, les signes, et les `effects` de mutation', () => {
    expect(gameOpSchema.safeParse(plancher).success).toBe(false);
    expect(gameOpSchema.safeParse(sansPlancher).success).toBe(true);
    expect(noeud('talents.json', 'passive').safeParse([plancher]).success).toBe(false);
    expect(noeud('traits.json', 'passive').safeParse([plancher]).success).toBe(false);
    expect(signeAstrologique.shape.ops.safeParse([plancher]).success).toBe(false);
    expect(parserSousCatalogue(noeud('mutations.json', 'effects'), effetPortant(sansPlancher), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(noeud('mutations.json', 'effects'), effetPortant(plancher), catalogueDuProcessus()).success).toBe(false);
  });

  it('un régime inconnu est nommé', () => {
    expect(() => mecaniqueDe({ 'charMod.inconnu': 'admis' } as never)).toThrow(/charMod\.inconnu/);
  });
});

const haine = { op: 'grantPsychTrait', psychType: { id: 'haine' } };
const envers = { ...haine, envers: 'personneChoisie' };
const duree = { ...haine, durationHours: 2 };
const resistance = { skill: { id: 'calme' }, difficulty: 'accessible' };
const effetDeSort = (op: unknown) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } });

describe('champs RÉSERVÉS aux Sorts — `grantPsychTrait` envers, résistance, durée (VDM 63 l.75-78 ; #1463)', () => {
  it('contrat positif : ADMIS dans les `effects` d’un Sort', () => {
    expect(parserSousCatalogue(noeud('spells.json', 'effects'), effetDeSort({ ...envers, resistanceSiAmis: resistance, durationHours: 2 }), catalogueDuProcessus()).success).toBe(true);
  });

  it('test opposé : REFUSÉS par la famille fermée, les Mutations et les Symptômes', () => {
    for (const op of [envers, duree]) {
      expect(parserSousCatalogue(gameOpSchema, op, catalogueDuProcessus()).success).toBe(false);
      expect(parserSousCatalogue(noeud('mutations.json', 'passive'), [op], catalogueDuProcessus()).success).toBe(false);
      expect(parserSousCatalogue(noeud('symptoms.json', 'passive'), [op], catalogueDuProcessus()).success).toBe(false);
    }
    expect(parserSousCatalogue(noeud('mutations.json', 'passive'), [haine], catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(noeud('symptoms.json', 'passive'), [haine], catalogueDuProcessus()).success).toBe(true);
  });

  it('`envers` exclut une `cible`, exige une variante individuelle ; la résistance exige `envers`', () => {
    const sort = noeud('spells.json', 'effects');
    expect(parserSousCatalogue(sort, effetDeSort({ ...envers, cible: { id: 'skaven' } }), catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(sort, effetDeSort({ ...envers, psychType: { id: 'frenesie' } }), catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(sort, effetDeSort({ ...haine, resistanceSiAmis: resistance }), catalogueDuProcessus()).success).toBe(false);
  });
});

describe('fin d’une affliction ciblée — `endPsych.instance` et Condition `cibleEnVue` réservées à `psychology.effects` (LDB 21 l.19, l.39, l.48)', () => {
  const finDInstance = { op: 'endPsych', instance: 'courante' };
  const siPlusEnVue = (cond: unknown, op: unknown = { op: 'endPsych', psychType: { id: 'haine' } }) =>
    [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'si', condition: { kind: 'not', of: cond }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } } } }];

  it('contrat positif : ADMISES dans les `effects` d’un Trait psychologique', () => {
    const effets = noeud('psychology.json', 'effects');
    expect(parserSousCatalogue(effets, siPlusEnVue({ kind: 'cibleEnVue' }, finDInstance), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(effets, siPlusEnVue({ kind: 'cibleEnVue', hostiles: true }), catalogueDuProcessus()).success).toBe(true);
  });

  it('test opposé : REFUSÉES par la famille fermée et les `effects` de talent et de trait — elles y seraient fausses en silence', () => {
    expect(gameOpSchema.safeParse(finDInstance).success).toBe(false);
    expect(conditionSchema.safeParse({ kind: 'cibleEnVue' }).success).toBe(false);
    for (const file of ['talents.json', 'traits.json']) {
      expect(parserSousCatalogue(noeud(file, 'effects'), siPlusEnVue({ kind: 'cibleEnVue' }), catalogueDuProcessus()).success).toBe(false);
      expect(noeud(file, 'effects').safeParse(siPlusEnVue({ kind: 'foeInLoS' }, finDInstance)).success).toBe(false);
      expect(parserSousCatalogue(noeud(file, 'effects'), siPlusEnVue({ kind: 'foeInLoS' }), catalogueDuProcessus()).success).toBe(true);
    }
  });

  it('`endPsych` porte EXACTEMENT l’un de `psychType` et `instance`', () => {
    const effets = noeud('psychology.json', 'effects');
    expect(parserSousCatalogue(effets, siPlusEnVue({ kind: 'cibleEnVue' }, { ...finDInstance, type: { id: 'haine' } }), catalogueDuProcessus()).success).toBe(false);
    expect(effets.safeParse(siPlusEnVue({ kind: 'cibleEnVue' }, { op: 'endPsych' })).success).toBe(false);
  });
});

describe('Condition `allieAuContact` réservée aux `effects` de Trait, au début du Round (LDB 85 l.335)', () => {
  const guide = { kind: 'allieAuContact', tel: { kind: 'not', of: { kind: 'has', who: 'target', what: 'trait', ref: { id: 'stupide' } } } };
  const effet = (trigger: string) =>
    [{ trigger, on: 'soi', flow: { kind: 'si', condition: { kind: 'not', of: guide }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'loseTurn' }] } } } }];
  const stupide = versDisque((traitsJson as { id: string }[]).find((t) => t.id === 'stupide')!);
  const parse = (trigger: string) => parserSousCatalogue(schemaForFile('traits.json')!, [{ ...stupide, effects: effet(trigger) }], catalogueDuProcessus());

  it('contrat positif : ADMISE dans les `effects` d’un Trait sur `onRoundStart`', () => {
    expect(parse('onRoundStart').success).toBe(true);
  });

  for (const trigger of ['onRoundEnd', 'onHit']) {
    it(`test opposé : REFUSÉE sur \`${trigger}\`, par un refus qui la nomme`, () => {
      const refus = parse(trigger);
      expect(refus.success).toBe(false);
      expect(refus.error?.issues.some((i) => i.message.includes('allieAuContact') && i.message.includes(trigger))).toBe(true);
    });
  }

  it('test opposé : REFUSÉE par la famille fermée et hors des Traits', () => {
    expect(parserSousCatalogue(conditionSchema, guide, catalogueDuProcessus()).success).toBe(false);
    for (const file of ['talents.json', 'psychology.json']) expect(parserSousCatalogue(noeud(file, 'effects'), effet('onRoundStart'), catalogueDuProcessus()).success).toBe(false);
  });
});

describe('Condition `aBougeOuAgi` réservée aux `effects` de Trait, à la fin du tour (TT 10 l.181)', () => {
  const aBouge = { kind: 'aBougeOuAgi' };
  const effet = (trigger: string) =>
    [{ trigger, on: 'soi', flow: { kind: 'si', condition: aBouge, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'removeTrait', trait: { id: 'furtif' } }] } } } }];
  const stupide = versDisque((traitsJson as { id: string }[]).find((t) => t.id === 'stupide')!);
  const parse = (trigger: string) => parserSousCatalogue(schemaForFile('traits.json')!, [{ ...stupide, effects: effet(trigger) }], catalogueDuProcessus());

  it('contrat positif : ADMISE dans les `effects` d’un Trait sur `onTurnEnd`', () => {
    expect(parse('onTurnEnd').success).toBe(true);
  });

  for (const trigger of ['onTurnStart', 'onCombatStart']) {
    it(`test opposé : REFUSÉE sur \`${trigger}\`, par un refus qui la nomme`, () => {
      const refus = parse(trigger);
      expect(refus.success).toBe(false);
      expect(refus.error?.issues.some((i) => i.message.includes('aBougeOuAgi') && i.message.includes(trigger))).toBe(true);
    });
  }

  it('test opposé : REFUSÉE par la famille fermée et hors des Traits', () => {
    expect(parserSousCatalogue(conditionSchema, aBouge, catalogueDuProcessus()).success).toBe(false);
    for (const file of ['talents.json', 'psychology.json']) expect(parserSousCatalogue(noeud(file, 'effects'), effet('onTurnEnd'), catalogueDuProcessus()).success).toBe(false);
  });
});

describe('Condition `elanEnJeu` réservée aux `effects` de Talent, au gain d’un État (CRB 021 l.518)', () => {
  const avait = { kind: 'elanEnJeu' };
  const effet = (trigger: string) =>
    [{ trigger, on: 'soi', flow: { kind: 'si', condition: avait, alors: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'gainAdvantage', amount: 1 }] } } } }];
  type Talent = { id: string; variants?: object[] };
  const porteur = versDisque((talentsJson as Talent[]).find((t) => t.variants?.length)!);
  const parse = (talent: object) => parserSousCatalogue(schemaForFile('talents.json')!, [talent], catalogueDuProcessus());
  const enVariante = (trigger: string) => parse({ ...porteur, variants: [{ ...porteur.variants![0], effects: effet(trigger) }] });
  const refuseEnLaNommant = (r: ReturnType<typeof parse>, trigger: string) =>
    !r.success && !!r.error?.issues.some((i) => i.message.includes('elanEnJeu') && i.message.includes(trigger));

  it('contrat positif : ADMISE dans les `effects` d’une variante de Talent sur `onGainCondition`', () => {
    expect(enVariante('onGainCondition').success).toBe(true);
  });

  for (const trigger of ['onHit', 'onTurnEnd']) {
    it(`test opposé : REFUSÉE sur \`${trigger}\`, en variante comme à la racine, par un refus qui la nomme`, () => {
      expect(refuseEnLaNommant(enVariante(trigger), trigger), 'variante').toBe(true);
      expect(refuseEnLaNommant(parse({ ...porteur, effects: effet(trigger), rendu: null }), trigger), 'racine').toBe(true);
    });
  }

  it('test opposé : REFUSÉE par la famille fermée et hors des Talents', () => {
    expect(parserSousCatalogue(conditionSchema, avait, catalogueDuProcessus()).success).toBe(false);
    for (const file of ['traits.json', 'psychology.json']) expect(parserSousCatalogue(noeud(file, 'effects'), effet('onGainCondition'), catalogueDuProcessus()).success).toBe(false);
  });
});
