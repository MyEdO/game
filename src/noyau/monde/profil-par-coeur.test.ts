/**
 * Un profil republié par le cœur 5e (#7378) : la fiche jouée, sa copie en statbloc et ce qu'un figé relit de son profil
 * suivent le cœur de la partie. CRB 102 l.13 ; LDB 76 l.45
 */
import { describe, expect, it } from 'vitest';
import { creatureToCombatant, spawnEnemy, statblockDeLaCreature, statblockToCombatant } from './spawn';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Coeur } from '../../engine/modeleDeProgression';
import { effectiveChar } from '../../engine/characteristics';
import { combatBaseValue } from '../../engine/modeDeCombat';
import { damageScore } from '../../engine/items/arme';
import { facultatifsOfferts } from '../../engine/statEntry';
import { profilDuPorteur } from '../../engine/statblock';
import { sortsImprimes } from '../../engine/sortsDuPnj';
import type { Combatant } from '../../engine/types';
import { sourceDeLaGraine } from '../rollSeam';

const ID = 'profil-republie-de-test';
const CHAR = {
  M: 4, 'capacite-de-combat': 30, 'capacite-de-tir': 25, force: 35, endurance: 30, initiative: 30, agilite: 30,
  dexterite: 20, intelligence: 30, 'force-mentale': 30, sociabilite: 20, B: 11,
};
const PROFIL = {
  id: ID, type: 'creatures', label: 'Profil republié', titre: null, folder: null, source: { book: 'livre-de-base', page: 1 },
  char: CHAR, traits: [{ id: 'arme', value: 7 }, { id: 'vision-nocturne' }], optionals: [{ id: 'furtif' }],
  skills: [], talents: [], trappings: [], spells: ['choc'], appearance: { species: 'humain' },
  variants: [{
    when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 2 },
    char: { ...CHAR, M: 6, 'capacite-de-combat': 40, dexterite: null, B: 14 },
    traits: [{ id: 'arme', value: 8 }, { id: 'furtif' }], optionals: [{ id: 'vision-nocturne' }],
    skills: [{ id: 'corps-a-corps', spec: 'base', value: 55 }], talents: [{ id: 'ambidextre' }], spells: ['alerte'],
  }],
};
const catalogue = (coeur: Coeur) => catalogueAvec({ 'creatures.json': [PROFIL] as never }, { regles: {}, coeur });

const ATTENDU = {
  '4e': { page: 1, cc: 30, m: 4, b: 11, attaque: 30, degats: 7, traits: ['arme', 'vision-nocturne'], facultatifs: ['furtif'], talents: [], sorts: ['choc'] },
  '5e': { page: 2, cc: 40, m: 6, b: 14, attaque: 55, degats: 8, traits: ['arme', 'furtif'], facultatifs: ['vision-nocturne'], talents: ['ambidextre'], sorts: ['alerte'] },
} as const;

describe.each(['4e', '5e'] as const)('un profil republié par le cœur 5e, joué au cœur %s', (coeur) => {
  const cat = catalogue(coeur);
  const attendu = ATTENDU[coeur];
  const fiche = entreeDe('creatures', ID, cat)!;
  const joue = (c: Combatant) => ({
    cc: effectiveChar(c, 'capacite-de-combat', cat), m: c.movement, b: c.wounds.max,
    attaque: combatBaseValue(c, 'melee', c.weapons[0], { cat }), degats: damageScore(c.weapons[0].damage),
    traits: c.traits?.map((t) => t.id), talents: c.talents.map((t) => t.talentId),
  });
  const { page, facultatifs, sorts, ...profil } = attendu;

  it('la créature et sa copie en statbloc jouent la fiche de ce cœur', () => {
    expect(joue(creatureToCombatant(fiche, 'e1', sourceDeLaGraine, undefined, undefined, cat))).toEqual(profil);
    expect(joue(statblockToCombatant(statblockDeLaCreature(fiche, 'e1', sourceDeLaGraine, cat), 'e1', sourceDeLaGraine, undefined, undefined, undefined, cat))).toEqual(profil);
  });

  it('la fiche cite le livre de ce cœur et offre ses Facultatifs', () => {
    expect(fiche.source.page).toBe(page);
    expect(facultatifsOfferts(fiche.optionals, fiche.traits).map((t) => t.id)).toEqual(facultatifs);
  });

  it('un figé qui ne garde que son porteur relit le profil et les sorts de ce cœur', () => {
    const { porteurDeFiche } = JSON.parse(JSON.stringify(spawnEnemy({ ref: ID }, 'e1', undefined, sourceDeLaGraine, undefined, cat))) as Combatant;
    expect(profilDuPorteur(porteurDeFiche, cat)).toMatchObject({ char: { 'capacite-de-combat': attendu.cc }, source: { page } });
    expect(sortsImprimes(porteurDeFiche, cat)).toEqual(sorts);
  });
});
