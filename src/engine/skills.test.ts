import { describe, it, expect } from 'vitest';
import {
  testValue,
  testValueParts,
  testValueSplit,
  rawCombatTestBase,
  skillCharKeyById,
  type OptionsDuGroupe,
  skillBaseValue,
  possesses,
  actorHasSkill,
  hasSkillAdvance,
} from './skills';
import { candidatsDuGroupe } from './testDeGroupe';
import { Combatant, SkillInstance } from './types';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from './competencesDeTest.testkit';

const cat = catalogueDeTest(LIVRE_DES_COMPETENCES);

/** Le proposé de la porte du Test de groupe parmi `membres`. */
const propose = (membres: Combatant[], test: SujetDuJet, opts: OptionsDuGroupe = {}) => candidatsDuGroupe(membres, test, opts, cat)?.propose;

const mk = (chars: Partial<Record<string, number>>, skills: { id: string; advances: number; spec?: string }[] = []): Combatant =>
  (blessuresSurLeProfil({
    camp: 'groupe', wounds: blessuresDeBase(10), conditions: [],
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, ...chars },
    skills: skills.map((s) => ({ ...s, characteristic: 'dexterite' }) as SkillInstance),
  })) as unknown as Combatant;

describe('skills — testValue / candidatsDuGroupe / skillCharKeyById', () => {
  it('caractéristique fournie → valeur de la caractéristique', () => {
    expect(testValue(mk({ sociabilite: 55 }), { characteristic: 'sociabilite' }, undefined, cat)).toBe(55);
  });
  it('compétence (inconnue de la base) → repli sur Dextérité + avances de la compétence portée', () => {
    const c = mk({ dexterite: 40 }, [{ id: 'bidouille', advances: 7 }]);
    expect(testValue(c, { skill: { id: 'bidouille' } }, undefined, cat)).toBe(47);
  });
  it('compétence sans avances → caractéristique de repli seule', () => {
    expect(testValue(mk({ dexterite: 33 }), { skill: { id: 'inexistante' } }, undefined, cat)).toBe(33);
  });
  it('le sujet du Test se DÉSIGNE (`SujetDuJet`) : aucun argument positionnel Compétence/Spécialisation (#3012)', () => {
    const c = mk({ dexterite: 40 }, [{ id: 'bidouille', advances: 7, spec: 'fine' }]);
    expect(testValue(c, { skill: { id: 'bidouille', spec: 'fine' } }, undefined, cat)).toBe(47);
    // @ts-expect-error — une Compétence se désigne `{ skill: { id, spec } }`.
    expect(testValue(c, 'bidouille', undefined, 'fine')).toBe(0);
    // @ts-expect-error — idem pour ses composantes.
    expect(testValueParts(c, 'bidouille', undefined, cat)).toEqual([]);
    // @ts-expect-error — idem pour la valeur brute de combat.
    expect(rawCombatTestBase(c, 'bidouille', undefined, cat)).toBe(0);
    // @ts-expect-error — la décomposition reçoit le sujet sous `sujet`.
    expect(testValueSplit(c, 47, { skill: 'bidouille' }, cat).exact).toBe(true);
  });
  it('le proposé du groupe a la plus forte valeur seule', () => {
    const a = mk({ sociabilite: 40 });
    const b = mk({ sociabilite: 60 });
    const c = mk({ sociabilite: 50 });
    const p = propose([a, b, c], { characteristic: 'sociabilite' }, { sansSoutien: true })!;
    expect([p.actor, p.valeur]).toEqual([b, 60]);
  });
  it('un groupe vide n’a aucun candidat', () => {
    expect(candidatsDuGroupe([], { characteristic: 'sociabilite' }, {}, cat)).toBeNull();
  });
  it('la valeur d’un candidat lit la spécialisation du Test (bonne instance de Métier)', () => {
    const h = mk({}, [
      { id: 'metier', advances: 10, spec: 'forgeron' },
      { id: 'metier', advances: 40, spec: 'serrurier' },
    ]);
    const forgeron = propose([h], { skill: { id: 'metier', spec: 'forgeron' } })!;
    const serrurier = propose([h], { skill: { id: 'metier', spec: 'serrurier' } })!;
    expect(serrurier.valeur - forgeron.valeur).toBe(30); // 40 − 10 d'avances, même caractéristique de base
  });
  it('Soutien — carac pure : tous soutiennent ; meneur + n×10 plafonné au Bonus de Carac', () => {
    const a = { ...mk({ sociabilite: 40 }), id: 'a' }, b = { ...mk({ sociabilite: 60 }), id: 'b' }, c = { ...mk({ sociabilite: 50 }), id: 'c' };
    const r = propose([a, b, c], { characteristic: 'sociabilite' })!;
    expect(r.actor.id).toBe('b');
    // Le détail nomme QUI soutient (`ids`, provenance de la chip « +20 Soutien ») — pas seulement combien.
    expect(r.support).toEqual({ count: 2, bonus: 20, ids: ['a', 'c'] }); // 2 soutiens × 10 (plafond BSoc 6)
    expect(r.soutenue).toBe(80); // 60 + 20
  });
  it('Soutien — un aidant dont la valeur seule dépasse celle du testeur ne le soutient pas (LDB 12 l.189)', () => {
    const fort = { ...mk({ sociabilite: 60 }), id: 'fort' }, faible = { ...mk({ sociabilite: 40 }), id: 'faible' };
    const g = candidatsDuGroupe([fort, faible], { characteristic: 'sociabilite' }, {}, cat)!;
    expect(g.candidats.find((c) => c.actor.id === 'faible')!.support).toEqual({ count: 0, bonus: 0, ids: [] });
    expect(g.candidats.find((c) => c.actor.id === 'fort')!.support?.ids).toEqual(['faible']);
  });
  // (escamotage : compétence avancée Dex SANS gate d'outil — le −10 « sans outils de crochetage »
  //  de Crochetage (SkillData.tool, LDB 09 l.168) est testé à part dans item-skill-bonus.test.)
  it('testValue transmet `sense` à skillModSum — Surdité restreinte aux Tests auditifs (LDB 18)', () => {
    const deaf = (): Combatant => ({
      ...mk({ initiative: 40 }),
      traumas: [{ label: 'Surdité', traumaId: 'surdite', location: 'tete', ops: [{ op: 'skillMod', skill: { id: 'perception' }, mod: -20, sense: 'ouie' }] }],
    } as Combatant);
    expect(testValue(deaf(), { skill: { id: 'perception' } }, undefined, cat)).toBe(20); // sens inconnu : pénalité appliquée par défaut
    expect(testValue(deaf(), { skill: { id: 'perception' } }, 'ouie', cat)).toBe(20); // Test auditif : pénalisé
    expect(testValue(deaf(), { skill: { id: 'perception' } }, 'vue', cat)).toBe(40); // Test visuel : exempté
  });
  it('Soutien — compétence : seuls les membres QUI LA POSSÈDENT soutiennent', () => {
    const a = { ...mk({ dexterite: 50 }, [{ id: 'escamotage', advances: 20 }]), id: 'a' }; // 70, possède
    const b = { ...mk({ dexterite: 30 }), id: 'b' }; // ne possède pas → ne soutient pas
    const c = { ...mk({ dexterite: 40 }, [{ id: 'escamotage', advances: 5 }]), id: 'c' }; // 45, possède
    const r = propose([a, b, c], { skill: { id: 'escamotage' } })!;
    expect(r.actor.id).toBe('a');
    expect(r.support?.count).toBe(1); // seul c soutient
    expect(r.soutenue).toBe(80); // 70 + 10
  });
  it('Soutien — plafonne au Bonus de Caractéristique du meneur', () => {
    const lead = { ...mk({ dexterite: 20 }, [{ id: 'escamotage', advances: 30 }]), id: 'L' }; // 50, BDex 2
    const helpers = [1, 2, 3, 4].map((n) => ({ ...mk({ dexterite: 10 }, [{ id: 'escamotage', advances: 1 }]), id: 'h' + n }));
    const r = propose([lead, ...helpers], { skill: { id: 'escamotage' } })!;
    expect(r.support?.count).toBe(2); // 4 aptes, plafond BDex 2
    // Le plafond RETIENT les premiers éligibles : la provenance affichée compte autant de noms que de crans.
    expect(r.support?.ids).toEqual(['h1', 'h2']);
    expect(r.soutenue).toBe(70); // 50 + 20
  });
  it('Soutien — un membre à 0 Augmentation ne soutient PAS (LDB 12 l.195)', () => {
    const lead = { ...mk({ dexterite: 50 }, [{ id: 'escamotage', advances: 20 }]), id: 'L' }; // 70
    const novice = { ...mk({ dexterite: 40 }, [{ id: 'escamotage', advances: 0 }]), id: 'n' }; // 0 Augmentation
    const r = propose([lead, novice], { skill: { id: 'escamotage' } })!;
    expect(r.actor.id).toBe('L');
    expect(r.support).toEqual({ count: 0, bonus: 0, ids: [] });
    expect(r.soutenue).toBe(70); // aucun +10
  });
  it('Soutien — spec ciblée : l’Augmentation compte DANS cette spécialisation (l.195)', () => {
    const lead = { ...mk({ dexterite: 40 }, [{ id: 'metier', advances: 30, spec: 'serrurier' }]), id: 'L' }; // 70
    const autre = { ...mk({ dexterite: 40 }, [{ id: 'metier', advances: 20, spec: 'forgeron' }, { id: 'metier', advances: 0, spec: 'serrurier' }]), id: 'a' };
    const r = propose([lead, autre], { skill: { id: 'metier', spec: 'serrurier' } })!;
    expect(r.support).toEqual({ count: 0, bonus: 0, ids: [] });
  });
  it('Soutien — le filtre `eligible` (adjacence, LDB 12 l.196) exclut un membre capable écarté', () => {
    const a = { ...mk({ dexterite: 50 }, [{ id: 'escamotage', advances: 20 }]), id: 'a' }; // 70, possède
    const b = { ...mk({ dexterite: 40 }, [{ id: 'escamotage', advances: 10 }]), id: 'b' }; // possède, mais écarté (non adjacent)
    const c = { ...mk({ dexterite: 40 }, [{ id: 'escamotage', advances: 5 }]), id: 'c' }; // possède, éligible
    const r = propose([a, b, c], { skill: { id: 'escamotage' } }, { eligible: (x) => x.id !== 'b' })!;
    expect(r.actor.id).toBe('a');
    expect(r.support?.count).toBe(1); // seul c compte (b écarté par `eligible`)
    expect(r.soutenue).toBe(80); // 70 + 10
  });
  it('Soutien — sans `eligible`, tous les capables comptent', () => {
    const a = { ...mk({ dexterite: 50 }, [{ id: 'escamotage', advances: 20 }]), id: 'a' };
    const b = { ...mk({ dexterite: 40 }, [{ id: 'escamotage', advances: 10 }]), id: 'b' };
    expect(propose([a, b], { skill: { id: 'escamotage' } })!.support?.count).toBe(1);
  });
  it('Soutien — un aidant dressé compte avant les autres, sous le même plafond, sans Augmentation (DSLF 126 l.61)', () => {
    const lead = { ...mk({ dexterite: 20 }, [{ id: 'escamotage', advances: 30 }]), id: 'L' }; // 50, BDex 2
    const helpers = [1, 2].map((n) => ({ ...mk({ dexterite: 10 }, [{ id: 'escamotage', advances: 1 }]), id: 'h' + n }));
    const avec = (dresses: string[], sansSoutien = false) => propose([lead, ...helpers], { skill: { id: 'escamotage' } }, { dresses, sansSoutien })!;
    expect([avec(['chien']).support?.ids, avec(['chien']).soutenue]).toEqual([['chien', 'h1'], 70]);
    expect(avec(['a', 'b', 'c']).support?.ids).toEqual(['a', 'b']);
    expect(avec(['chien'], true).support).toBeUndefined();
  });
  it('skillCharKeyById : compétence inconnue → undefined', () => {
    expect(skillCharKeyById('competence-totalement-imaginaire', cat)).toBeUndefined();
  });
});

describe('candidatsDuGroupe — Tests AU CHOIX : chaque candidat prend sa voie', () => {
  const DISCRETION = { test: { skill: { id: 'discretion' } } }, PERCEPTION = { test: { skill: { id: 'perception' } } };
  it('chaque candidat prend le Test où sa chance est la plus forte, et le proposé la plus forte de toutes', () => {
    const a = { ...mk({ dexterite: 30 }, [{ id: 'discretion', advances: 50 }]), id: 'a' }; // discr 80, perc 30
    const b = { ...mk({ dexterite: 25 }, [{ id: 'perception', advances: 20 }]), id: 'b' }; // perc 45 (sur la Dextérité de `mk`), discr 25
    const g = candidatsDuGroupe([a, b], [DISCRETION, PERCEPTION], { sansSoutien: true }, cat)!;
    expect(g.candidats.map((c) => [c.actor.id, c.voie, c.valeur])).toEqual([['a', DISCRETION, 80], ['b', PERCEPTION, 45]]);
    expect(g.propose.actor.id).toBe('a');
  });
  it('les modificateurs qu’une voie pose sur la cible entrent dans la chance du choix, pas dans la valeur', () => {
    const a = { ...mk({ dexterite: 30 }, [{ id: 'discretion', advances: 20 }, { id: 'perception', advances: 30 }]), id: 'a' }; // discr 50, perc 60
    const malus = { ...PERCEPTION, surLaCible: [{ label: 'malus', value: -20 }] };
    const p = candidatsDuGroupe([a], [DISCRETION, malus], { sansSoutien: true }, cat)!.propose;
    expect([p.voie, p.valeur]).toEqual([DISCRETION, 50]);
  });
  it('le Soutien se lit sur la voie du testeur : un aidant soutient s’il a des Augmentations dans CE Test', () => {
    const lead = { ...mk({ dexterite: 30 }, [{ id: 'discretion', advances: 30 }]), id: 'L' }; // 60, BDex 3
    const h1 = { ...mk({ dexterite: 30 }, [{ id: 'discretion', advances: 5 }]), id: 'h1' };
    const h2 = { ...mk({ dexterite: 30 }, [{ id: 'perception', advances: 5 }]), id: 'h2' };
    const p = candidatsDuGroupe([lead, h1, h2], [DISCRETION, PERCEPTION], {}, cat)!.propose;
    expect([p.actor.id, p.voie, p.support, p.soutenue]).toEqual(['L', DISCRETION, { count: 1, bonus: 10, ids: ['h1'] }, 70]);
  });
  it('personne ne tente aucune voie → null', () => {
    expect(candidatsDuGroupe([], [PERCEPTION], {}, cat)).toBeNull();
  });
});

/** Marin à Agilité 40 dont les Voiles se testent sur l'Agilité. */
const marin = (skills: { id: string; advances: number; spec?: string }[]): Combatant => {
  const c = mk({ agilite: 40 });
  return { ...c, skills: skills.map((s) => ({ ...s, characteristic: 'agilite' }) as SkillInstance) } as Combatant;
};

describe('Spécialisation de Voile du navire (LDB 09 l.30, l.571 ; MDG 13 l.18)', () => {
  const caravelle = marin([{ id: 'voile', spec: 'caravelle', advances: 20 }]);
  const chaland = marin([{ id: 'voile', spec: 'chaland', advances: 15 }]);
  const sansVoile = marin([]);
  const sansAugmentation = marin([{ id: 'voile', spec: 'caravelle', advances: 0 }]);

  it('la Spécialisation sœur se teste sur la Caractéristique nue ; la sienne, avec ses Augmentations', () => {
    expect(skillBaseValue(caravelle, { skill: { id: 'voile', spec: 'chaland' } }, cat)).toBe(40);
    expect(testValue(caravelle, { skill: { id: 'voile', spec: 'chaland' } }, undefined, cat)).toBe(40);
    expect(skillBaseValue(caravelle, { skill: { id: 'voile', spec: 'caravelle' } }, cat)).toBe(60);
  });

  it('une Augmentation de Voile, quelle que soit sa Spécialisation, ouvre le Test ; sans elle, il ne se tente pas', () => {
    expect(possesses(caravelle, { id: 'voile', spec: 'chaland' }, cat)).toBe(true);
    expect(possesses(sansVoile, { id: 'voile', spec: 'chaland' }, cat)).toBe(false);
    expect(possesses(sansAugmentation, { id: 'voile', spec: 'chaland' }, cat)).toBe(false);
  });

  it('une Spécialisation isolée n’ouvre pas ses sœurs, qui ne l’ouvrent pas (DPG 21 l.31-33)', () => {
    const AERONEF = { id: 'voile', spec: 'aeronef' };
    const CHALAND = { id: 'voile', spec: 'chaland' };
    const aeronaute = marin([{ ...AERONEF, advances: 20 }]);
    const tenues = (c: Combatant) => [AERONEF, CHALAND, { id: 'voile' }].map((ref) => possesses(c, ref, cat));
    expect(tenues(aeronaute)).toEqual([true, false, false]);
    expect(tenues(caravelle)).toEqual([false, true, true]);
    expect(tenues(marin([{ ...AERONEF, advances: 20 }, { id: 'voile', spec: 'caravelle', advances: 5 }]))).toEqual([true, true, true]);
    const deBase = { ...marin([]), activeEffects: [{ label: 'effet', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'competenceDeBase', skill: { id: 'voile' } }] }] } as unknown as Combatant;
    expect(tenues(deBase)).toEqual([false, true, true]);
  });

  it('une référence sans Spécialisation ne lit ni les Augmentations ni la présence d’une isolée (DPG 21 l.31-33)', () => {
    const aeronaute = marin([{ id: 'voile', spec: 'aeronef', advances: 20 }]);
    const VOILE = { id: 'voile' };
    expect([skillBaseValue(aeronaute, { skill: VOILE }, cat), testValue(aeronaute, { skill: VOILE }, undefined, cat)]).toEqual([40, 40]);
    expect([actorHasSkill(aeronaute, VOILE, cat), hasSkillAdvance(aeronaute, VOILE, cat)]).toEqual([false, false]);
    expect([actorHasSkill(caravelle, VOILE, cat), hasSkillAdvance(caravelle, VOILE, cat)]).toEqual([true, true]);
  });

  it('le barreur se choisit sur la Spécialisation du navire, sans Soutien de la sœur (LDB 12 l.195)', () => {
    const surChaland = propose([caravelle, chaland], { skill: { id: 'voile', spec: 'chaland' } })!;
    expect([surChaland.actor, surChaland.soutenue, surChaland.support?.count]).toEqual([chaland, 55, 0]);
    const surCaravelle = propose([caravelle, chaland], { skill: { id: 'voile', spec: 'caravelle' } })!;
    expect([surCaravelle.actor, surCaravelle.soutenue]).toEqual([caravelle, 60]);
    expect(propose([sansVoile], { skill: { id: 'voile', spec: 'chaland' } })).toBeUndefined();
  });
});
