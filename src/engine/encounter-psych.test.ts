import { describe, it, expect } from 'vitest';
import { encounterPsych } from './encounterPsych';
import { sourceCombattant } from './psychology';
import type { Combatant } from './types';
import { ciblePsy } from './psych/ciblage';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { brancherLeCatalogue, catalogueBranche } from './policy';
import { LIVRE_DE_LA_PSYCHOLOGIE } from './psychologieDeTest.testkit';

/** Un état psy de fixture qui accorde l'Immunité à la Psychologie (`psychImmune`), comme la Frénésie (LDB 21 l.33). */
const cat = catalogueDeTest({
  'psychology.json': [{ id: 'fureur-de-test', type: 'psychology', label: 'Fureur de test', marqueCouleur: '#c0301e', rendu: null,
    psychImmune: true, source: { book: 'livre-de-base', page: 190 } }],
});

const hero = (opts: Partial<Combatant>): Combatant =>
  ({ conditions: [], skills: [], id: 'h', name: 'H', camp: 'groupe', size: 'moyenne', psychState: [], psychTraits: [], groups: [], ...opts } as unknown as Combatant);
const npc = (id: string, opts: Partial<Combatant>): Combatant =>
  ({ conditions: [], skills: [], id, name: id, camp: 'neutre', size: 'moyenne', groups: [], ...opts } as unknown as Combatant);

describe('psychologieDeRencontre — Psychologie à la rencontre, HORS COMBAT (Peur/Terreur = combat seulement)', () => {
  it('rencontrer un PNJ ÉNORME (Terreur de Taille) → AUCUN Test hors combat', () => {
    expect(encounterPsych(hero({}), [sourceCombattant(npc('geant', { size: 'enorme' }))], cat)).toBeNull();
  });

  it('rencontrer un PNJ « Peur 3 » au statbloc → AUCUN Test hors combat', () => {
    expect(encounterPsych(hero({}), [sourceCombattant(npc('spectre', { causesPeur: 3 }))], cat)).toBeNull();
  });

  it('héros avec Animosité (elfe) face à un Elfe présent → trait ciblé SOCIAL (taverne, LDB 21 l.11)', () => {
    const t = encounterPsych(hero({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] }), [sourceCombattant(npc('elfe', { groups: ['elfe'] }))], cat);
    expect(t).toEqual({ kind: 'animosite', sourceId: 'elfe', indice: 0, cible: ciblePsy.groupe('elfe') });
  });

  it('PNJ de même Taille, aucun trait → aucun Test', () => {
    expect(encounterPsych(hero({}), [sourceCombattant(npc('paysan', { groups: ['humain'] }))], cat)).toBeNull();
  });

  it('Immunité (Psychologie) bloque même un Trait social ; un état psy `psychImmune` aussi', () => {
    const immune = hero({ psychImmune: true, psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] });
    expect(encounterPsych(immune, [sourceCombattant(npc('elfe', { groups: ['elfe'] }))], cat)).toBeNull();
    const frenzied = hero({ psychState: [{ type: 'fureur-de-test' }], psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] });
    expect(encounterPsych(frenzied, [sourceCombattant(npc('elfe', { groups: ['elfe'] }))], cat)).toBeNull();
  });
});

it('résout la Phobie et l’Animosité sous le catalogue de chaque appel', () => {
  const groupe = 'cible-de-rencontre';
  const cible = ciblePsy.groupe(groupe);
  const livre = (membre: 'elfe' | 'nain', indice: number) => catalogueDeTest({
    ...LIVRE_DE_LA_PSYCHOLOGIE,
    'groups.json': [
      ...LIVRE_DE_LA_PSYCHOLOGIE['groups.json'],
      { id: groupe, type: 'groups', label: 'Cible de rencontre', inclut: [membre] },
    ],
    'psychology.json': LIVRE_DE_LA_PSYCHOLOGIE['psychology.json'].map((p) =>
      p.id === 'phobie' ? { ...p, targetCauses: { kind: 'peur', indice } } : p),
  });
  const a = livre('elfe', 1);
  const b = livre('nain', 3);
  const sources = [
    sourceCombattant(npc('source-a', { groups: ['elfe'] })),
    sourceCombattant(npc('source-b', { groups: ['nain'] })),
  ];
  const phobique = hero({ psychTraits: [{ type: 'phobie', cible }] });
  const hostile = hero({ psychTraits: [{ type: 'animosite', cible }] });
  const ambiant = catalogueBranche();

  brancherLeCatalogue(() => a);
  try {
    expect([a, b, a].map((cat) => [
      encounterPsych(phobique, sources, cat),
      encounterPsych(hostile, sources, cat),
    ])).toEqual([
      [{ kind: 'peur', cible, sourceId: 'source-a', indice: 1 }, { kind: 'animosite', cible, sourceId: 'source-a', indice: 0 }],
      [{ kind: 'peur', cible, sourceId: 'source-b', indice: 3 }, { kind: 'animosite', cible, sourceId: 'source-b', indice: 0 }],
      [{ kind: 'peur', cible, sourceId: 'source-a', indice: 1 }, { kind: 'animosite', cible, sourceId: 'source-a', indice: 0 }],
    ]);
    expect(catalogueBranche()).toBe(a);
  } finally {
    brancherLeCatalogue(ambiant === null ? null : () => ambiant);
  }
});
