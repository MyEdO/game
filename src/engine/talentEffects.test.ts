import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { CHAR_KEYS, Combatant } from './types';
import {
  talentCharBonusById,
  applyTalentAcquisition,
  fortuneMax,
  resolveMax,
  careerSkillAdditions,
  careerTalentAdditions,
  baseWithTalents,
} from './talentEffects';
import { blessuresPosees } from './characteristics';
import { passiveMods } from './trauma';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
const source = { book: 'livre-de-base', page: 132 } as const;
const talent = (id: string, passive?: Talent['passive']): Talent => ({ id, type: 'talents', label: `Talent ${id}`, source, max: { bonusOf: 'endurance' }, test: null, passive });
/** Le Talent de fixture qui donne +5 à la Caractéristique `k`. */
const plusCinq = (k: string) => `plus-cinq-${k}`;
const cat = catalogueDeTest({
  'talents.json': [
    ...CHAR_KEYS.map((k) => talent(plusCinq(k), [{ op: 'charMod', characteristic: k, mod: 5 }])),
    talent('sans-passif'),
    talent('mouvement', [{ op: 'moveMod', mod: 1 }]),
    talent('blessures-par-be', [{ op: 'attrMod', attr: 'wounds', mod: { bonusOf: 'endurance' } }]),
    talent('chance', [{ op: 'attrMod', attr: 'fortune', mod: 1 }]),
    talent('determination', [{ op: 'attrMod', attr: 'resolve', mod: 1 }]),
    talent('artisan', [{ op: 'grantCareerSkill', skill: { id: 'metier', choix: true } }]),
    talent('langue-magick', [{ op: 'grantCareerSkill', skill: { id: 'langue', spec: 'magick' } }]),
    talent('chant', [{ op: 'grantCareerSkill', skill: { id: 'divertissement', spec: 'chant' } }]),
    talent('frenesie-en-carriere', [{ op: 'grantCareerTalent', talent: { id: 'frenesie' } }]),
  ],
});

const hero = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h',
    name: 'H',
    kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(13),
    advantage: elanFixe(0),
    conditions: [],
    weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [],
    talents: [],
    movement: 4,
    fate: 2,
    resilience: 1,
    charAdvances: {},
    ...over,
  })) as unknown as Combatant;

describe('« +5 à votre Caractéristique de départ » (LDB 10 — ne compte pas comme Augmentation)', () => {
  it('la Caractéristique du premier `charMod` du Talent ; sans `charMod`, null', () => {
    for (const k of CHAR_KEYS) expect(talentCharBonusById(plusCinq(k), cat)).toBe(k);
    expect(talentCharBonusById('sans-passif', cat)).toBe(null);
    // attrMod (Blessures, Chance) n'est pas une Caractéristique → pas de +5.
    expect(talentCharBonusById('blessures-par-be', cat)).toBe(null);
    expect(talentCharBonusById('chance', cat)).toBe(null);
  });
  it('applyTalentAcquisition : +5 passif, valeur effective = 35, AUCUNE Augmentation comptée', () => {
    const h = hero({ talents: [{ talentId: plusCinq('force'), times: 1 }] });
    applyTalentAcquisition(h, plusCinq('force'), undefined, cat); // le talent est déjà dans la liste
    // La valeur brute reste 30 (non cuite) ; le passif charMod la porte — baseWithTalents = 35.
    expect(h.characteristics.force).toBe(30);
    expect(baseWithTalents(h, 'force', cat)).toBe(35);
    expect(h.charAdvances?.force ?? 0).toBe(0);
  });
  it('+1 Mouvement : passif moveMod, le Mouvement brut reste inchangé (LDB 10)', () => {
    const h = hero({ talents: [{ talentId: 'mouvement', times: 1 }] });
    applyTalentAcquisition(h, 'mouvement', undefined, cat);
    expect(h.movement).toBe(4);
    expect(passiveMods(h, cat).map((m) => m.op)).toEqual([{ op: 'moveMod', mod: 1 }]);
  });
});

describe('attributs dérivés des talents', () => {
  it('+BE Points de Blessure par acquisition, qui suivent le BE (LDB 10 l.384)', () => {
    const h = hero({ talents: [{ talentId: 'blessures-par-be', times: 1 }] });
    expect(blessuresPosees(h, undefined, undefined, cat).max).toBe(3 + 2 * 3 + 3 + 3); // BF+2BE+BFM + talent
    h.talents[0].times = 2;
    expect(blessuresPosees(h, undefined, undefined, cat).max).toBe(3 + 2 * 3 + 3 + 6);
    h.characteristics.endurance = 40;
    expect(blessuresPosees(h, undefined, undefined, cat).max).toBe(3 + 2 * 4 + 3 + 8);
  });
  it('Chance max = Destin + niveaux (LDB 10)', () => {
    expect(fortuneMax(hero(), cat)).toBe(2);
    expect(fortuneMax(hero({ talents: [{ talentId: 'chance', times: 2 }] }), cat)).toBe(4);
  });
  it('Détermination max = Résilience + niveaux (LDB 10)', () => {
    expect(resolveMax(hero(), cat)).toBe(1);
    expect(resolveMax(hero({ talents: [{ talentId: 'determination', times: 1 }] }), cat)).toBe(2);
  });
});

describe('« Ajoutez la Compétence X à n\'importe quelle Carrière que vous entamez » (LDB 10)', () => {
  it('la spec du talent comble l’emplacement « Au choix » ; une spec fixe passe telle quelle ; sans op, rien', () => {
    const h = hero({
      talents: [
        { talentId: 'artisan', spec: 'forgeron', times: 1 },
        { talentId: 'langue-magick', times: 1 },
        { talentId: 'chant', times: 1 },
        { talentId: 'sans-passif', times: 1 },
      ],
    });
    // Refs STRUCTURÉES (id, spec) — l'affichage (refLabel/specLabel) se fait au point d'usage, pas ici.
    expect(careerSkillAdditions(h, cat)).toEqual([
      { id: 'metier', spec: 'forgeron' },
      { id: 'langue', spec: 'magick' },
      { id: 'divertissement', spec: 'chant' },
    ]);
  });
});

describe('« Le Talent X est ajouté à la liste des Talents de vos Carrières » (LDB 10, op grantCareerTalent)', () => {
  it('l’op grantCareerTalent ajoute son Talent aux carrières ; un talent sans op → rien', () => {
    expect(careerTalentAdditions(hero({ talents: [{ talentId: 'frenesie-en-carriere', times: 1 }] }), cat)).toEqual([{ id: 'frenesie' }]);
    expect(careerTalentAdditions(hero({ talents: [{ talentId: 'sans-passif', times: 1 }] }), cat)).toEqual([]);
  });
});
