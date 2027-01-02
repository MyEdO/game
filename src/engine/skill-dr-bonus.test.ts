import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { applyOps } from './ops';
import { skillDRBonusLines, incomingAttackLines } from './ops/passifs';
import { attackHasKeyword, incomingDamageNullified } from './mitigation';
import { settleHealedCriticals } from './evolutionDesTraumas';
import { idsDeTest } from './idsDeTest.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { garanti } from '../lib/garanti';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { bonus, effectiveChar } from './characteristics';
import type { Combatant } from './types';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CONIFERES, FORET, LIVRE_DES_MILIEUX, PRAIRIE } from './milieuxDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { skillDRBonus } from './drDuPorteur.testkit';

const source = { book: 'livre-de-base', page: 339 } as const;
const enForet = (bonus: number | { bonusOf: 'agilite' }) => ({ op: 'skillDRBonus' as const, skill: { id: 'discretion' }, milieux: [FORET], bonus });
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  ...LIVRE_DES_MILIEUX,
  'traits.json': [
    { id: 'des-bois', type: 'traits', label: 'Des bois', source, passive: [enForet({ bonusOf: 'agilite' })] },
    { id: 'furtif', type: 'traits', label: 'Furtif', source, passive: [{ op: 'skillDRBonus', skill: { id: 'discretion' }, bonus: { bonusOf: 'agilite' } }] },
    { id: 'pisteur', type: 'traits', label: 'Pisteur', source, passive: [{ op: 'skillDRBonus', skill: { id: 'pistage' }, bonus: { bonusOf: 'initiative' } }] },
    { id: 'parasite', type: 'traits', label: 'Parasité', source, passive: [{ op: 'incomingAttackMod', mode: 'melee', amount: -10 }] },
    { id: 'nuee', type: 'traits', label: 'Nuée', source, passive: [{ op: 'incomingAttackMod', mode: 'distance', amount: 40 }] },
    { id: 'magique', type: 'traits', label: 'Magique', source, passive: [{ op: 'attackKeyword', keyword: 'magic' }] },
    { id: 'demoniaque', type: 'traits', label: 'Démoniaque', source, indice: { label: 'Indice' }, passive: [{ op: 'attackKeyword', keyword: 'magic' }] },
    { id: 'fabrique', type: 'traits', label: 'Fabriqué', source, passive: [{ op: 'attackKeyword', keyword: 'magic' }] },
    { id: 'ethere', type: 'traits', label: 'Éthéré', source, passive: [{ op: 'mitigateIncoming', mode: 'nullify', contre: { magique: false } }] },
  ],
});

/** Combattant minimal (Ag 45 → Bonus d'Agilité 4). */
const mk = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'h', label: 'T', camp: 'groupe',
  characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 45, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  skills: [], talents: [], movement: 4, items: [], traits: [],
  ...over,
}) as Combatant);

describe('skillDRBonus — Furtif (LDB 85) : +Bonus d’Agilité au DR de Discrétion', () => {
  it('un combattant Furtif a +BAg au DR de Discrétion', () => {
    const c = mk({ traits: [{ id: 'furtif' }] });
    expect(skillDRBonus(c, { id: 'discretion' }, undefined, cat)).toBe(bonus(effectiveChar(c, 'agilite', cat))); // Ag 45 → 4
  });
  it('sans Furtif : aucun bonus', () => {
    expect(skillDRBonus(mk(), { id: 'discretion' }, undefined, cat)).toBe(0);
  });
  it("n’affecte pas une autre compétence", () => {
    expect(skillDRBonus(mk({ traits: [{ id: 'furtif' }] }), { id: 'perception' }, undefined, cat)).toBe(0);
  });
});

// #1011 — Pisteur (LDB 85 folio 341) : « Ajoutez un DR égal au bonus d'Initiative de la créature, à
// tous les Tests de Pistage. » MÊME canal que Furtif : `passive: skillDRBonus` en donnée, lu par le
// collecteur `skillDRBonus` que la couche de Test générique applique (`rollFlowSpecs`, spec `test`).
describe('skillDRBonus — Pisteur (LDB 85) : +Bonus d’Initiative au DR de Pistage', () => {
  it('un combattant Pisteur a +BI au DR de Pistage (I 40 → 4 ; I 25 → 2)', () => {
    const c = mk({ traits: [{ id: 'pisteur' }] });
    expect(skillDRBonus(c, { id: 'pistage' }, undefined, cat)).toBe(bonus(effectiveChar(c, 'initiative', cat)));
    expect(skillDRBonus(c, { id: 'pistage' }, undefined, cat)).toBe(4);
    const lent = mk({ traits: [{ id: 'pisteur' }], characteristics: { ...mk().characteristics, initiative: 25 } });
    expect(skillDRBonus(lent, { id: 'pistage' }, undefined, cat)).toBe(2); // par-créature, pas une constante
  });
  it('sans Pisteur : aucun bonus', () => {
    expect(skillDRBonus(mk(), { id: 'pistage' }, undefined, cat)).toBe(0);
  });
  it('n’affecte aucune autre compétence (ni celles de Furtif/Amphibie)', () => {
    const c = mk({ traits: [{ id: 'pisteur' }] });
    expect(skillDRBonus(c, { id: 'perception' }, undefined, cat)).toBe(0);
    expect(skillDRBonus(c, { id: 'discretion' }, undefined, cat)).toBe(0);
    expect(skillDRBonus(c, { id: 'natation' }, undefined, cat)).toBe(0);
  });
});

describe('skillDRBonusLines — une ligne par porteur, à son nom, que somme skillDRBonus', () => {
  /** Les lignes de `c` à `skill`, au catalogue livré ; leur somme est le nombre que lit le moteur. */
  const lignes = (c: Combatant, skill: string) => {
    const l = skillDRBonusLines(c, { id: skill });
    expect(skillDRBonus(c, { id: skill })).toBe(l.reduce((s, x) => s + x.dr, 0));
    return l.map((x) => [x.label, x.dr, x.famille, x.ref]);
  };
  const ctx = { auteurId: null, idNeuf: idsDeTest };

  it('Trait', () => {
    expect(lignes(mk({ traits: [{ id: 'furtif' }] }), 'discretion')).toEqual([['Furtif', 4, 'jet', { category: 'traits', id: 'furtif' }]]);
  });
  it('séquelle', () => {
    const c = mk({ criticalWounds: 1, conditions: [], traumas: [{ uid: 't', label: 'x', location: 'tete', onHealGrant: { scar: 'cicatrice-nez-casse', whenClear: ['hemorragique'] } }] });
    settleHealedCriticals(c);
    const { label } = garanti(c.traumas?.[0], 'cicatrice', 'séquelle octroyée');
    expect(lignes(c, 'charme')).toEqual([[label, -1, 'jet', undefined]]);
  });
  it('objet, rangé comme porté', () => {
    const it = garanti(itemFromTrappingById('boussole', idsDeTest), 'boussole', 'objet du catalogue');
    expect(lignes(mk({ items: [it] }), 'orientation')).toEqual([[it.label, 1, 'jet', { category: 'trappings', id: 'boussole' }]]);
  });
  it('effet actif', () => {
    const c = mk();
    applyOps(c, [{ op: 'skillDRBonus', skill: { id: 'pistage' }, bonus: 2 }], { ...ctx, label: 'Passe de la piste', source: { kind: 'sort', id: 'passe-de-la-piste' } });
    expect(lignes(c, 'pistage')).toEqual([['Passe de la piste', 2, 'jet', { category: 'spells', id: 'passe-de-la-piste' }]]);
  });
  it('aura : au nom de son émetteur, ou de sa famille quand l’effet qui la projette n’a pas de source', () => {
    const op = { op: 'skillDRBonus', skill: { id: 'calme' }, bonus: 1 } as const;
    expect(lignes(mk({ passifsProjetes: [{ op, src: { category: 'traits', id: 'perturbant' } }, { op }] }), 'calme')).toEqual([
      ['Perturbant', 1, 'jet', { category: 'traits', id: 'perturbant' }],
      ['Aura', 1, 'jet', undefined],
    ]);
  });
  it('un bonus et un malus qui s’annulent restent deux lignes', () => {
    const c = mk({ traits: [{ id: 'mauvais-oeil' }] });
    applyOps(c, [{ op: 'skillDRBonus', skill: { id: 'perception' }, bonus: -2 }], { ...ctx, label: 'Yeux de Volans', source: { kind: 'sort', id: 'yeux-de-volans' } });
    expect(lignes(c, 'perception').map(([label, dr]) => [label, dr])).toEqual([[refLabel('traits', { id: 'mauvais-oeil' }, undefined, catalogueDuProcessus()), 2], ['Yeux de Volans', -2]]);
  });
});

describe('incomingAttackLines — le modificateur imposé à l’attaquant, à la fiche du trait (LDB 85)', () => {
  it('Parasité : −10 en mêlée (l.257), une ligne liée au trait', () => {
    expect(incomingAttackLines(mk({ traits: [{ id: 'parasite' }] }), 'melee', {}, cat))
      .toEqual([{ label: refLabel('traits', { id: 'parasite' }, undefined, cat), value: -10, famille: 'circonstance', ref: { category: 'traits', id: 'parasite' } }]);
  });
  it('Nuée : +40 au tir (l.253), rien en mêlée', () => {
    expect(incomingAttackLines(mk({ traits: [{ id: 'nuee' }] }), 'distance', {}, cat))
      .toEqual([{ label: refLabel('traits', { id: 'nuee' }, undefined, cat), value: 40, famille: 'circonstance', ref: { category: 'traits', id: 'nuee' } }]);
    expect(incomingAttackLines(mk({ traits: [{ id: 'nuee' }] }), 'melee', {}, cat)).toEqual([]);
  });
  it('aucun effet à distance pour Parasité, ni sans trait', () => {
    expect(incomingAttackLines(mk({ traits: [{ id: 'parasite' }] }), 'distance', {}, cat)).toEqual([]);
    expect(incomingAttackLines(mk(), 'melee', {}, cat)).toEqual([]);
  });
});

describe('attackKeyword / mitigateIncoming — Magique & Éthéré (LDB 85)', () => {
  it('attackHasKeyword(magic) : Magique / Démoniaque / Fabriqué', () => {
    expect(attackHasKeyword(mk({ traits: [{ id: 'magique' }] }), 'magic', cat)).toBe(true);
    expect(attackHasKeyword(mk({ traits: [{ id: 'demoniaque', value: 8 }] }), 'magic', cat)).toBe(true);
    expect(attackHasKeyword(mk({ traits: [{ id: 'fabrique' }] }), 'magic', cat)).toBe(true);
    expect(attackHasKeyword(mk(), 'magic', cat)).toBe(false);
  });
  it('Éthéré : nullifie les Dégâts non magiques, laisse passer les attaques magiques', () => {
    const ethere = mk({ traits: [{ id: 'ethere' }] });
    const griffe = (attaquant: Combatant, magique = false) => ({ types: [], magique, provenance: 'melee' as const, attaquant });
    expect(incomingDamageNullified(ethere, griffe(mk()), cat)).toBe(true);
    expect(incomingDamageNullified(ethere, griffe(mk({ traits: [{ id: 'magique' }] })), cat)).toBe(false);
    expect(incomingDamageNullified(ethere, griffe(mk(), true), cat)).toBe(false);
    expect(incomingDamageNullified(mk(), griffe(mk()), cat)).toBe(false);
  });
});

describe('skillDRBonus — bonus borné à un terrain (LDB 85 l.29 ; DSLF 125 l.16)', () => {
  const dr = (c: Combatant, milieux?: readonly string[]) => skillDRBonus(c, { id: 'discretion' }, milieux ? { milieux: () => milieux } : {}, cat);
  const objet = (trappingId: string, over: object = {}) => ({ uid: `${trappingId}-${JSON.stringify(over)}`, trappingId, label: trappingId, kind: 'misc', passive: [enForet(2)], ...over });
  const avec = (...items: object[]) => mk({ items: items as never });

  it('vaut dans un milieu demandé ou dans un milieu qu’il contient, jamais ailleurs ni sans milieu connu', () => {
    const c = mk({ traits: [{ id: 'des-bois' }] });
    expect([[FORET], [CONIFERES], [PRAIRIE, CONIFERES], [PRAIRIE], [], undefined].map((m) => dr(c, m))).toEqual([4, 4, 4, 0, 0, 0]);
  });

  it('ne lit les milieux du Test que pour un bonus qui en nomme (#5982)', () => {
    const lectures = (c: Combatant): number => {
      let n = 0;
      skillDRBonus(c, { id: 'discretion' }, { milieux: () => { n++; return [FORET]; } }, cat);
      return n;
    };
    expect([lectures(mk()), lectures(mk({ traits: [{ id: 'des-bois' }] })) > 0]).toEqual([0, true]);
  });

  it('se lit de même sur un objet, une aura et un effet actif', () => {
    const effet = mk();
    applyOps(effet, [enForet(3)], { auteurId: null, idNeuf: idsDeTest, catalogue: cat });
    const porteurs = [avec(objet('outil')), mk({ passifsProjetes: [{ op: enForet(1) }] as never }), effet];
    expect(porteurs.map((c) => [dr(c, [CONIFERES]), dr(c, [PRAIRIE])])).toEqual([[2, 0], [1, 0], [3, 0]]);
  });

  it('deux exemplaires d’un objet comptent une fois, deux objets différents s’ajoutent', () => {
    expect([avec(objet('outil'), objet('outil', { inside: 'sac' })), avec(objet('outil'), objet('autre'))].map((c) => dr(c, [FORET]))).toEqual([2, 4]);
  });

  it('un vêtement ne vaut que porté, même doublé d’un exemplaire au sac', () => {
    const tenue = (over: object = {}) => objet('tenue', { subType: 'vetements-et-accessoires', ...over });
    expect([avec(tenue()), avec(tenue({ equipped: true })), avec(tenue(), tenue({ equipped: true }))].map((c) => dr(c, [FORET]))).toEqual([0, 2, 2]);
  });
});
