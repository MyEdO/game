/**
 * Un profil imprimé compte déjà ses Talents : engagé, il joue l'imprimé, créature et copie en statbloc, aux deux cœurs
 * (MyEdO/game#1701). EDO 79 l.11 ; Middenheim 57 l.15
 */
import { describe, expect, it } from 'vitest';
import { creatureToCombatant, statblockDeLaCreature, statblockToCombatant } from './spawn';
import { type SpawnExtras } from './variantesDuProfil';
import { catalogueAvec, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { CreatureData } from '../../data/schemas/creatures.types';
import { effectiveChar } from '../../engine/characteristics';
import { attackTestOf } from '../../engine/modeDeCombat';
import { effectiveMovement } from '../../engine/encumbrance';
import { apportsDesTalents } from '../../engine/talentsPossedes';
import { testValue } from '../../engine/skills';
import { randomizeChars } from '../../engine/statblock';
import { CHAR_KEYS, type Characteristics, type Combatant } from '../../engine/types';
import { tableTotale } from '../../lib/tableTotale';
import { sourceDeLaGraine } from '../rollSeam';

const FORCE = 'force-de-test';
const GUERRIER = 'guerrier-de-test';
const PRESAGE = 'presage-de-test';
const COEURS = ['4e', '5e'] as const;

const catalogue = (coeur: (typeof COEURS)[number]): Catalogue => {
  const source = sourceDuCoeur(coeur);
  const talent = (id: string, max: number, passive: object[]) => ({ id, type: 'talents', label: id, source, max, test: null, passive });
  return catalogueAvec({
    'talents.json': [
      talent(FORCE, 3, [{ op: 'charMod', characteristic: 'force', mod: 5 }]),
      talent(GUERRIER, 1, [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: 5 }]),
      talent('tireur-de-test', 1, [{ op: 'charMod', characteristic: 'capacite-de-tir', mod: 5 }]),
      talent('pied-de-test', 1, [{ op: 'moveMod', mod: 1 }]),
      { ...talent(PRESAGE, 1, []), destinee: { table: { id: 'tableau-des-destinees' }, succession: 'px' } },
    ] as never,
    'traits.json': [{ id: 'indice-de-test', type: 'traits', label: 'Indice de test', source }] as never,
    'creatureTemplates.json': [{ id: 'gabarit-de-test', type: 'creatureTemplates', label: 'Gabarit de test', source, characteristics: { force: 10 }, talents: [{ id: GUERRIER }], ajouteTraits: [] }] as never,
  }, { regles: {}, coeur });
};

/** Le profil imprimé, sa Capacité de Tir en « – ». */
const IMPRIME = {
  'capacite-de-combat': 46, 'capacite-de-tir': null, force: 52, endurance: 41, initiative: 30, agilite: 32,
  dexterite: 30, intelligence: 30, 'force-mentale': 33, sociabilite: 30,
} as const;
const CORPS_A_CORPS = { id: 'corps-a-corps', spec: 'base' };
const TALENTS = [{ id: FORCE, times: 2 }, { id: 'pied-de-test' }];
/** `BF + 4`, le BF lu sur la Force imprimée : 9. */
const INDICE = { id: 'indice-de-test', value: { sum: [{ bonusOf: 'force' }, 4] } };

/** Un profil aux Talents `talents`, à la Taille Moyenne : 16 Blessures imprimées, sa formule sur l'imprimé (LDB 06 l.49). */
const profil = (reste: object = {}): CreatureData => ({
  id: 'profil-de-test', type: 'creatures', label: 'Profil de test', source: { book: 'livre-de-base', page: 1 },
  char: { M: 5, B: 16, ...IMPRIME }, traits: [{ id: 'arme', value: 9 }], optionals: [],
  skills: [{ ...CORPS_A_CORPS, value: 56 }], talents: TALENTS, trappings: [], spells: [], ...reste,
}) as never;

/** Ce qu'un combattant joue : son profil effectif, ses Blessures, sa Compétence et son attaque. */
const joue = (c: Combatant, cat: Catalogue) => ({
  profil: tableTotale(CHAR_KEYS, (k) => effectiveChar(c, k, cat)),
  mouvement: effectiveMovement(c, cat),
  blessures: c.wounds.max,
  competence: testValue(c, { skill: CORPS_A_CORPS }, undefined, cat),
  attaque: testValue(c, attackTestOf(c, c.weapons[0], 'melee', { cat }), undefined, cat),
});
const LU = tableTotale(CHAR_KEYS, (k) => IMPRIME[k] ?? 0);

describe.each(COEURS)('un profil imprimé compte déjà ses Talents, au cœur %s', (coeur) => {
  const cat = catalogue(coeur);
  const engage = (p: CreatureData, extras?: SpawnExtras, id = 'e1') => creatureToCombatant(p, id, sourceDeLaGraine, undefined, extras, cat);
  const copie = (p: CreatureData, extras?: SpawnExtras, id = 'e1') => statblockToCombatant(statblockDeLaCreature(p, id, sourceDeLaGraine, cat), id, sourceDeLaGraine, undefined, undefined, extras, cat);
  const PORTES = [
    ['la créature', engage, (p: CreatureData) => ({ presetCreature: p, presetId: 'preset-de-test' })],
    ['sa copie en statbloc', copie, (p: CreatureData) => ({ statblock: statblockDeLaCreature(p, 'e1', sourceDeLaGraine, cat) })],
  ] as const;

  describe.each(PORTES)('%s', (_porte, naitre, porteur) => {
    it('joue l’imprimé : Caractéristiques, Mouvement, Blessures, Compétence, attaque', () => {
      const attendu = { profil: LU, mouvement: 5, blessures: 16, competence: 56, attaque: 56 };
      expect(joue(naitre(profil({ talents: [...TALENTS, { id: GUERRIER }] })), cat)).toEqual(attendu);
    });

    it('sans Blessures imprimées, les tient de la formule sur l’imprimé', () => {
      expect(naitre(profil({ char: { M: 5, B: null, ...IMPRIME } })).wounds.max).toBe(16);
    });

    it('un « – » imprimé reste à 0 sous un Talent qui l’augmente', () => {
      const p = profil({ talents: [{ id: 'tireur-de-test' }] });
      const c = { ...naitre(p), porteurDeFiche: porteur(p) };
      expect([c.characteristics['capacite-de-tir'], effectiveChar(c, 'capacite-de-tir', cat)]).toEqual([0, 0]);
    });

    it('un niveau au-delà du Maxi imprimé ne compte ni ne se retire', () => {
      expect(joue(naitre(profil({ talents: [{ id: FORCE, times: 5 }] })), cat).profil).toEqual(LU);
    });

    it('un Talent de l’auteur s’ajoute : un niveau de plus du même, ou un autre', () => {
      expect(joue(naitre(profil(), { talents: [{ id: FORCE, times: 3 }] as never }), cat).profil).toEqual({ ...LU, force: 57 });
      expect(joue(naitre(profil(), { talents: [{ id: GUERRIER }] as never }), cat).profil).toEqual({ ...LU, 'capacite-de-combat': 51 });
    });

    it('le Talent et l’augmentation d’un gabarit s’ajoutent', () => {
      const c = naitre(profil(), { gabarits: [{ id: 'gabarit-de-test' }] as never });
      expect(joue(c, cat).profil).toEqual({ ...LU, 'capacite-de-combat': 51, force: 62 });
    });

    it('la mort que prédit un Talent imprimé est la Destinée du porteur, que l’auteur remplace (LDB 10 l.313)', () => {
      const promis = profil({ talents: [{ id: PRESAGE, prediction: 'Un pont brisé' }] });
      expect(naitre(promis).destinee).toEqual({ nature: 'convenue', texte: 'Un pont brisé' });
      expect(naitre(promis, { talents: [{ id: PRESAGE, prediction: 'Une cloche' }] }).destinee).toEqual({ nature: 'convenue', texte: 'Une cloche' });
      expect(naitre(profil()).destinee).toBeUndefined();
    });

    it('un Indice formulé se lit sur la Force imprimée (Middenheim 39 l.18)', () => {
      expect(naitre(profil({ traits: [INDICE] })).traits).toEqual([{ id: 'indice-de-test', value: 9 }]);
    });

    it('une Nuée imprimée joue l’imprimé ; celle de l’auteur construit sur lui (LDB 85 l.253)', () => {
      expect(joue(naitre(profil({ traits: [{ id: 'nuee' }] })), cat).profil).toEqual(LU);
      expect(joue(naitre(profil(), { optionals: [{ id: 'nuee' }] as never }), cat).profil).toEqual({ ...LU, 'capacite-de-combat': 56 });
    });

    it('un profil tiré joue son tirage, sans que ses Talents s’y ajoutent (LDB 77 l.107)', () => {
      for (const id of ['tire-0', 'tire-1', 'tire-2']) {
        expect(joue(naitre(profil(), { randomChars: true }, id), cat).profil).toEqual(randomizeChars(LU as Characteristics, id, sourceDeLaGraine, cat));
      }
    });

    it('un individu nommé joue l’imprimé même tiré au sort (LDB 77 l.83)', () => {
      expect(joue(naitre(profil({ named: true }), { randomChars: true }, 'tire-0'), cat)).toEqual(joue(naitre(profil()), cat));
    });

    it('le tirage se lit sur l’imprimé, sous le seuil de 5 au stocké', () => {
      const char = { M: 5, B: 16, ...IMPRIME, force: 12 };
      expect(joue(naitre(profil({ char }), { randomChars: true }, 'tire-0'), cat).profil).toEqual(randomizeChars({ ...LU, force: 12 } as Characteristics, 'tire-0', sourceDeLaGraine, cat));
    });
  });

  it('la copie en statbloc rend le combattant de la créature', () => {
    const p = profil({ traits: [{ id: 'arme', value: 9 }, INDICE] });
    expect(joue(copie(p), cat)).toEqual(joue(engage(p), cat));
    expect([copie(p).wounds, copie(p).traits]).toEqual([engage(p).wounds, engage(p).traits]);
  });

  it('sans Talent à apport, le profil stocké est l’imprimé', () => {
    const c = engage(profil({ talents: [] }));
    expect([c.characteristics, c.movement]).toEqual([LU, 5]);
  });

  it('les apports somment les `charMod` et les `moveMod` au niveau borné (LDB 10 l.18)', () => {
    const talents = [{ talentId: FORCE, times: 5 }, { talentId: GUERRIER, times: 1 }, { talentId: 'pied-de-test', times: 1 }];
    expect(apportsDesTalents(talents, cat)).toEqual({ caracteristiques: { force: 15, 'capacite-de-combat': 5 }, mouvement: 1 });
  });
});
