/**
 * Une Caractéristique que le profil d'origine note « – » (MyEdO/game#5912) : ni parcours, ni passif, ni effet ne la font
 * exister, son Test échoue d'office sous la règle maison, et sa copie en statbloc la garde. LDB 77 l.109 ; LDB 85 l.142 ;
 * CRB 115 l.70
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { CreatureData } from '../data/schemas/creatures.types';
import { sourceDeLaGraine } from '../noyau/rollSeam';
import { spawnEnemy, statblockDeLaCreature } from '../noyau/monde/spawn';
import { apportsDeLaFiche } from './apportsDeLaFiche';
import { applyOps } from './ops';
import { effectiveChar } from './characteristics';
import { porterAuParcours } from './pnjDeCarriere';
import { getTestPolicy } from './testPolicy';
import { charStatsSchema } from '../data/schemas/defs-scenes/communs';
import { cibleDuTest } from './tests';
import type { Combatant } from './types';

const FM = 'force-mentale';
const source = sourceDuCoeur('4e');
const PROFIL = {
  id: 'bete-de-test', type: 'creatures', label: 'Bête de test', source,
  char: {
    M: 4, B: 12, 'capacite-de-combat': 30, 'capacite-de-tir': null, force: 30, endurance: 30, initiative: 30, agilite: 30,
    dexterite: null, intelligence: 30, [FM]: null, sociabilite: null,
  },
  traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
} as never as CreatureData;

const catalogue = (regles: Record<string, boolean> = {}) => catalogueAvec({
  'creatures.json': [PROFIL] as never,
  'talents.json': [{ id: 'volonte-de-test', type: 'talents', label: 'Volonté de test', source, max: 1, test: null, passive: [{ op: 'charMod', characteristic: FM, mod: 5 }] }] as never,
}, { regles, coeur: '4e' });
const cat = catalogue();
const naitre = (porteur: object, extras: object = {}): Combatant => spawnEnemy(porteur as never, 'bete', undefined, sourceDeLaGraine, { sansBourse: true, ...extras }, cat);

const COPIE = statblockDeLaCreature(PROFIL, 'bete', sourceDeLaGraine, cat);
const PORTEURS = [['la créature', { ref: PROFIL.id }], ['sa copie en statbloc', { statblock: COPIE }]] as const;

describe.each(PORTEURS)('%s', (_nom, porteur) => {
  it('garde 0 après un parcours de carrière qui la marque', () => {
    const c = naitre(porteur);
    const avant = c.characteristics.intelligence;
    porterAuParcours(c, { carrieres: { medecin: 2 } }, sourceDeLaGraine, cat);
    expect([c.characteristics[FM], c.characteristics.dexterite, effectiveChar(c, FM, cat), c.charAdvances?.[FM]]).toEqual([0, 0, 0, undefined]);
    expect(c.characteristics.intelligence).toBeGreaterThan(avant);
  });

  it('garde 0 sous le passif d’un Talent et sous un effet qui l’augmentent', () => {
    const c = naitre(porteur, { talents: [{ id: 'volonte-de-test' }] });
    applyOps(c, [{ op: 'charMod', characteristic: FM, mod: 20, durationRounds: 5 }] as never, { catalogue: cat } as never);
    expect(effectiveChar(c, FM, cat)).toBe(0);
  });

  it('rate d’office un Test sur elle ; pas sur une Caractéristique qu’il a', () => {
    const c = naitre(porteur);
    const office = (characteristic: string, sous = cat) => apportsDeLaFiche(c, { teste: { characteristic } } as never, cibleDuTest(0, undefined, 0, getTestPolicy(sous)), sous).echec;
    expect([office(FM), office('force')]).toEqual([true, false]);
    expect(office(FM, catalogue({ 'test-caracteristique-inexistante': false }))).toBe(false);
  });

  it('joue la Compétence que son profil lui donne sur elle', () => {
    const c = naitre(porteur);
    c.skills = [{ id: 'calme', characteristic: FM, advances: 45 } as never];
    expect(apportsDeLaFiche(c, { teste: { skill: { id: 'calme' } } } as never, cibleDuTest(45, undefined, 0, getTestPolicy(cat)), cat).echec).toBe(false);
  });
});

it('sa copie en statbloc porte le « – » de l’imprimé, que le schéma admet', () => {
  expect([COPIE.char[FM], COPIE.char.dexterite, COPIE.char.force]).toEqual([null, null, 30]);
  expect(charStatsSchema.safeParse(COPIE.char).success).toBe(true);
});
