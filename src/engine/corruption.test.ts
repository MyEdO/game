/**
 * Corruption & mutations — moteur pur (LDB 19) : gains par exposition, seuil,
 * d100 corps/esprit par espèce, limites, lecture des effets de mutation.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import { makeRNG } from './dice';
import {
  corruptionGain, corruptionThresholdExceeded, mutationKindFor, mutationLimitExceeded,
  detachMutation, mutationArmourBonus, recoitLaCorruption,
} from './corruption';
import { catalogueDeTest, MAINS_NUES_DE_TEST, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { mutationById, natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { skillModSum, passiveTestMod } from './trauma';
import { effectiveChar } from './characteristics';
import { testValue } from './skills';
import { effectiveMovement } from './encumbrance';
import { groupesDe } from './groups';
import { blessuresSurLeProfil, blessuresDeBase, profilDeTest } from './combattantDeTest.testkit';
import { attacherLaMutation } from './items/usure';
import { faitsDe, type Applique } from './faits';
import { ciblesAuxDes, mutationAuxDes } from './mutationsDeTest.testkit';

type TableDeNature = NonNullable<LivreDeTest['mutation-nature.json']>[number];
type Race = TableDeNature['race']['id'];
const source = { book: 'livre-de-base', page: 1 } as const;
const die = { n: 1, sides: 100 };

function tableDeNature(race: Race, dernierePhysique: number): TableDeNature {
  return {
    id: `mutation-nature-${race}`, type: 'mutation-nature', label: race, race: { id: race }, die,
    entries: [
      ...(dernierePhysique > 0 ? [{ id: 'physique' as const, min: 1, max: dernierePhysique }] : []),
      { id: 'mentale', min: dernierePhysique + 1, max: 100 },
    ],
  };
}

function espece(id: string, refChar: Race): NonNullable<LivreDeTest['species.json']>[number] {
  return {
    id, type: 'species', label: id, refChar: { id: refChar }, refCareer: { id: 'humain' }, movement: 4,
    fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: profilDeTest(), skills: [], talents: [], grantGroups: [], source,
  };
}

const mutations: NonNullable<LivreDeTest['mutations.json']> = [
  { id: 'crete-du-test', type: 'mutations', label: 'Crête', desc: '', kind: 'physique',
    passive: [{ op: 'grantTalent', talent: { id: 'attirant', spec: 'mutants-et-hommes-betes' } }] },
  { id: 'bicephale-du-test', type: 'mutations', label: 'Bicéphale', desc: '', kind: 'physique',
    passive: [{ op: 'grantTalent', talent: { id: 'ambidextre' } }] },
  { id: 'haine-du-test', type: 'mutations', label: 'Haine sporadique', desc: '', kind: 'mentale',
    passive: [{ op: 'grantTrait', trait: { id: 'haine' }, target: { pick: 1, table: { id: 'obsessions' } } }] },
  { id: 'colere-du-test', type: 'mutations', label: 'Colère impie', desc: '', kind: 'mentale',
    passive: [{ op: 'grantPsychTrait', psychType: { id: 'frenesie' } }] },
  { id: 'tentacule-du-test', type: 'mutations', label: 'Tentacule épais', desc: '', kind: 'physique',
    passive: [{ op: 'grantTrait', trait: { id: 'tentacules' } }] },
  { id: 'cretin-du-test', type: 'mutations', label: 'Crétin', desc: '', kind: 'physique',
    passive: [{ op: 'charMod', characteristic: 'intelligence', mod: -40, min: 10 }] },
  { id: 'corpulent', type: 'mutations', label: 'Corpulent', desc: '', kind: 'physique' },
  { id: 'terrible-inquietude', type: 'mutations', label: 'Terrible inquiétude', desc: '', kind: 'mentale' },
];

const cat = catalogueDeTest({
  'traits.json': [
    { id: 'tentacules', type: 'traits', label: 'Tentacules', source, attaque: true, capabilities: { naturalWeapon: {} },
      passive: [{ op: 'grantNaturalWeapon', label: 'Tentacule', attackKind: 'tentacules', subType: { id: 'base' }, damage: 0, plusBF: true, bare: true }] },
  ],
  'trappings.json': [MAINS_NUES_DE_TEST],
  'species.json': [
    espece('humains-reiklander', 'humain'), espece('humains-middenheim', 'humain'),
    espece('nains', 'nain'), espece('nains-norse', 'nain'),
    espece('halflings', 'halfling'), espece('halflings-havrebas', 'halfling'),
    espece('hauts-elfes', 'haut-elfe'), espece('elfes-sylvains', 'elfe-sylvain'),
    espece('ogres', 'ogre'), espece('gnomes', 'gnome'), espece('espece-du-test', 'nain'),
  ],
  'mutation-nature.json': [
    tableDeNature('humain', 50), tableDeNature('nain', 5), tableDeNature('halfling', 10),
    tableDeNature('haut-elfe', 0), tableDeNature('elfe-sylvain', 0),
    tableDeNature('ogre', 10), tableDeNature('gnome', 50),
  ],
  'mutationTables.json': [
    { id: 'physique-du-test', type: 'mutationTables', label: 'Physique', die, entries: [{ id: 'corpulent', min: 1, max: 100 }] },
    { id: 'mentale-du-test', type: 'mutationTables', label: 'Mentale', die, entries: [{ id: 'terrible-inquietude', min: 1, max: 100 }] },
  ],
  'mutations.json': mutations,
  'skills.json': [{ id: 'charme', type: 'skills', label: 'Charme', characteristic: 'sociabilite', acces: 'base', source }],
  'talents.json': [
    { id: 'attirant', type: 'talents', label: 'Attirant', max: { bonusOf: 'sociabilite' }, test: null, source },
    { id: 'ambidextre', type: 'talents', label: 'Ambidextre', max: 2, test: null, source },
  ],
  'obsessions.json': {
    id: 'obsessions', type: 'obsessions', label: 'Cibles du test', die: { n: 2, sides: 6 },
    entries: [{ id: 'nain', min: 2, max: 12 }],
  },
});

const catalogueExcluantLeCultiste = catalogueDeTest({
  'regles.json': [{
    id: 'corrompu', type: 'regles', label: 'Corrompu', desc: '', source,
    exclusDeCorruption: ['cultiste'], motifExclusionDeCorruption: 'Exclusion du témoin',
  }],
});

function hero(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Cobaye', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 42, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [],
    ...p,
  }) as Combatant;
}

describe('corruptionGain : la table de la règle, aux deux cœurs (LDB 19 l.35, l.48, l.58 ; CRB 043 l.26, l.33, l.40)', () => {
  const gains = (minime: number) => ({
    mineure: { echec: 1, reussite: [] },
    moderee: { echec: 2, reussite: [{ drMax: minime, points: 1 }] },
    majeure: { echec: 3, reussite: [{ drMax: minime, points: 2 }, { drMax: 3, points: 1 }] },
  });
  const auCoeur = (coeur: '4e' | '5e') => catalogueDeTest({ coeur, 'regles.json': [{
    id: 'influences-corruptrices', type: 'regles', label: 'Exposition', desc: '', source, gains: gains(1),
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 187 }, gains: gains(0) }],
  }] });
  it.each([
    ['4e', 'mineure', [1, 0, 0, 0, 0]], ['4e', 'moderee', [2, 1, 1, 0, 0]], ['4e', 'majeure', [3, 2, 2, 1, 0]],
    ['5e', 'mineure', [1, 0, 0, 0, 0]], ['5e', 'moderee', [2, 1, 0, 0, 0]], ['5e', 'majeure', [3, 2, 1, 1, 0]],
  ] as const)('%s, exposition %s : échec, +0, +1, +3, +4 → %j', (coeur, niveau, attendu) => {
    const sous = auCoeur(coeur);
    expect([corruptionGain(niveau, false, 0, sous), ...[0, 1, 3, 4].map((dr) => corruptionGain(niveau, true, dr, sous))]).toEqual(attendu);
  });
  it('un échec ignore son DR', () => {
    expect(corruptionGain('majeure', false, 4, auCoeur('5e'))).toBe(3);
  });
  it('les Points que la source ajoute ne se prennent qu’à l’échec (Salzenmund 24 l.28)', () => {
    expect([false, true].map((reussi) => corruptionGain('moderee', reussi, 0, auCoeur('4e'), 1))).toEqual([3, 1]);
  });
});

describe('seuil & limites (l.80/95)', () => {
  it('le même personnage reçoit ou non la Corruption selon le catalogue', () => {
    const c = hero({ creatureId: 'cultiste' });
    expect(recoitLaCorruption(c, cat)).toBe(true);
    expect(recoitLaCorruption(c, catalogueExcluantLeCultiste)).toBe(false);
  });

  it('seuil : corruption > BFM + BE (35→3 + 42→4 = 7)', () => {
    expect(corruptionThresholdExceeded(hero({ corruption: 7 }), cat)).toBe(false);
    expect(corruptionThresholdExceeded(hero({ corruption: 8 }), cat)).toBe(true);
  });
  it('limites : physiques > BE ou mentales > BFM → damné', () => {
    const phys = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `m${i}`, type: 'mutations' as const, label: `m${i}`, desc: '', kind: 'physique' as const, roll: 1 }));
    expect(mutationLimitExceeded(hero({ mutations: phys(4) }), cat)).toBe(false); // BE 4
    expect(mutationLimitExceeded(hero({ mutations: phys(5) }), cat)).toBe(true);
    const ment = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `m${i}`, type: 'mutations' as const, label: `m${i}`, desc: '', kind: 'mentale' as const, roll: 1 }));
    expect(mutationLimitExceeded(hero({ mutations: ment(3) }), cat)).toBe(false); // BFM 3
    expect(mutationLimitExceeded(hero({ mutations: ment(4) }), cat)).toBe(true);
  });
});

describe('mutationKindFor — le tableau corps ou esprit de la race de l’espèce (`mutation-nature.json`, ids STABLES)', () => {
  it('Humain : corps 01-50, esprit 51-100 (LDB 19 l.78-81)', () => {
    expect(mutationKindFor('humains-reiklander', 50, cat)).toBe('physique');
    expect(mutationKindFor('humains-middenheim', 51, cat)).toBe('mentale');
  });
  it('Nain 01-05, Halfling 01-10, Elfe jamais physique (LDB 19 l.78-81)', () => {
    expect(mutationKindFor('nains', 5, cat)).toBe('physique');
    expect(mutationKindFor('nains-norse', 6, cat)).toBe('mentale');
    expect(mutationKindFor('halflings', 10, cat)).toBe('physique');
    expect(mutationKindFor('halflings-havrebas', 11, cat)).toBe('mentale');
    expect(mutationKindFor('hauts-elfes', 1, cat)).toBe('mentale');
    expect(mutationKindFor('elfes-sylvains', 100, cat)).toBe('mentale');
  });
  it('Ogre : corps 01-10, esprit 11-00 (ADE II 02 l.172-177)', () => {
    expect(mutationKindFor('ogres', 10, cat)).toBe('physique');
    expect(mutationKindFor('ogres', 11, cat)).toBe('mentale');
  });
  it('Gnome : comme les humains (NADJ 15 l.174)', () => {
    expect(mutationKindFor('gnomes', 50, cat)).toBe('physique');
    expect(mutationKindFor('gnomes', 51, cat)).toBe('mentale');
  });
  it('PNJ dont l’espèce est une clé de race d’apparence : le document de cette race', () => {
    expect(natureDeMutationDe('nain', cat).id).toBe('mutation-nature-nain');
    expect(mutationKindFor('nain', 6, cat)).toBe('mentale');
    expect(mutationKindFor('espece-du-test', 5, cat)).toBe('physique');
  });
  it.each([[undefined, 'sansEspece'], ['race-sans-tableau', 'race-sans-tableau']])('nomme la race non couverte : %s', (race, nommee) => {
    expect(() => natureDeMutationDe(race, cat)).toThrow(
      `[document de la nature de la mutation pour la race] « ${nommee} »`,
    );
  });
});

describe('effets de mutation lus à la volée', () => {
  it('charMods permanents → effectiveChar (base, cumulable avec un buff magique)', () => {
    const c = hero();
    attacherLaMutation(c, { type: 'mutations', id: 'corpulent', label: 'Corpulent', desc: '', kind: 'physique', roll: 8, passive: [{ op: 'charMod', characteristic: 'force', mod: 5 }, { op: 'charMod', characteristic: 'endurance', mod: 5 }, { op: 'moveMod', mod: -1 }] }, [], [], cat);
    expect(effectiveChar(c, 'force', cat)).toBe(35);
    c.activeEffects = [{ label: 'Puissance', characteristic: 'force', bonus: 10, duration: { scale: 'rounds', left: 3 } }];
    expect(effectiveChar(c, 'force', cat)).toBe(45); // base mutée 35 + buff 10 (pas d'écrasement)
    expect(effectiveChar(c, 'endurance', cat)).toBe(c.characteristics.endurance + 5); // Corpulent E+5 via le collecteur (base + delta)
  });
  it('movement → effectiveMovement', () => {
    const c = hero();
    attacherLaMutation(c, { type: 'mutations', id: 'court-sur-pattes', label: 'Court sur pattes', desc: '', kind: 'physique', roll: 73, passive: [{ op: 'moveMod', mod: -1 }] }, [], [], cat);
    expect(effectiveMovement(c)).toBe(3);
  });
  it('PA naturels apAll + apLocations', () => {
    const c = hero();
    attacherLaMutation(c, { type: 'mutations', id: 'ecailles-epineuses', label: 'Écailles épineuses', desc: '', kind: 'physique', roll: 78, passive: [{ op: 'ap', amount: 1 }] }, [], [], cat);
    attacherLaMutation(c, { type: 'mutations', id: 'cornes-asymetriques', label: 'Cornes asymétriques', desc: '', kind: 'physique', roll: 83, passive: [{ op: 'ap', localisation: 'tete', amount: 1 }] }, [], [], cat);
    expect(mutationArmourBonus(c, 'tete')).toBe(2);
    expect(mutationArmourBonus(c, 'corps')).toBe(1);
  });
  it('mods de Tests : compétence nommée + Tests d\'une caractéristique (testValue)', () => {
    const c = hero({ skills: [{ id: 'pistage', advances: 5 } as never, { id: 'charme', advances: 0 } as never] });
    attacherLaMutation(c, { type: 'mutations', id: 'groin-poilu', label: 'Groin poilu', desc: '', kind: 'physique', roll: 93, passive: [{ op: 'skillMod', skill: { id: 'pistage' }, mod: 10 }] }, [], [], cat);
    attacherLaMutation(c, { type: 'mutations', id: 'visage-inverse', label: 'Visage inversé', desc: '', kind: 'physique', roll: 53, passive: [{ op: 'testMod', amount: -20, characteristic: 'sociabilite' }] }, [], [], cat);
    expect(skillModSum(c, { id: 'pistage' })).toBe(10); // compétence nommée → collecteur passif (Σ, intrinsèque)
    expect(passiveTestMod(c, 'sociabilite')).toBe(-20); // Tests char-qualifiés (Visage inversé) → collecteur passif
    expect(testValue(c, { skill: { id: 'charme' } }, undefined, cat)).toBe(30 - 20); // Soc 30, Tests de Sociabilité −20 (bout en bout)
  });
  it('attacherLaMutation pousse les Traits dérivés (créature + psychologie)', () => {
    const c = hero();
    attacherLaMutation(c, { type: 'mutations', id: 'tentacule-epais', label: 'Tentacule épais', desc: '', kind: 'physique', roll: 38, passive: [{ op: 'grantTrait', trait: { id: 'tentacules' } }] }, [], [], cat);
    attacherLaMutation(c, mutationById('colere-du-test', cat)!, [], [], cat);
    // L'instance accordée porte SA provenance (`TraitInstance.src`) : c'est ce registre que le
    // `removeTrait` d'une mutation interroge pour ne retirer que le sien.
    expect(c.traits?.filter((t) => t.id === 'tentacules')).toEqual([
      expect.objectContaining({ uid: expect.any(String), src: { kind: 'mutation', id: 'tentacule-epais' } }),
    ]);
    expect(c.psychTraits?.some((t) => t.type === 'frenesie')).toBe(true);
  });
});

describe('rollMutation — tables du catalogue de test', () => {
  it('déterministe au seed, borné aux tables', () => {
    const a = mutationAuxDes('physique-du-test', makeRNG(5), cat);
    const b = mutationAuxDes('physique-du-test', makeRNG(5), cat);
    expect(a).toEqual(b);
    expect(a.roll).toBeGreaterThanOrEqual(1);
    expect(a.roll).toBeLessThanOrEqual(100);
    expect(a.kind).toBe('physique');
    expect(a.label.length).toBeGreaterThan(0);
  });
  it('chaque jet d100 trouve une entrée dans les deux tables', () => {
    for (let seed = 1; seed <= 40; seed++) {
      expect(mutationAuxDes('physique-du-test', makeRNG(seed), cat).label).toBeTruthy();
      expect(mutationAuxDes('mentale-du-test', makeRNG(seed), cat).label).toBeTruthy();
    }
  });
});

describe('Talent octroyé par une mutation — acquisition bornée par le Maxi (LDB 10 l.18)', () => {
  it('Crête sur la tête attachée deux fois sous un Maxi de 1 ne dépasse pas le Maxi', () => {
    const crete = mutationById('crete-du-test', cat)!;
    const c = hero({ characteristics: { ...hero().characteristics, sociabilite: 15 } });
    attacherLaMutation(c, crete, [], [], cat);
    attacherLaMutation(c, crete, [], [], cat);
    expect(c.talents).toEqual([{ talentId: 'attirant', spec: 'mutants-et-hommes-betes', times: 1 }]);
  });
  it('le détachement rend l’instance acquise par l’attache', () => {
    const crete = mutationById('crete-du-test', cat)!;
    const c = hero();
    attacherLaMutation(c, crete, [], [], cat);
    detachMutation(c, crete);
    expect(c.talents).toEqual([]);
  });
  it('au Maxi, l’attache n’acquiert rien et le détachement ne retire rien', () => {
    const bicephale = mutationById('bicephale-du-test', cat)!;
    const c = hero({ talents: [{ talentId: 'ambidextre', times: 2 }] });
    attacherLaMutation(c, bicephale, [], [], cat);
    expect(c.talents).toEqual([{ talentId: 'ambidextre', times: 2 }]);
    detachMutation(c, bicephale);
    expect(c.talents).toEqual([{ talentId: 'ambidextre', times: 2 }]);
  });
});

describe('Groupe des Mutants lu en direct sur les mutations portées (EDOC 12 l.56, l.181)', () => {
  it('l’attache fait un Mutant, le détachement le défait', () => {
    const crete = mutationById('crete-du-test', cat)!;
    const c = hero({ groups: ['humain'] });
    attacherLaMutation(c, crete, [], [], cat);
    expect(groupesDe(c, cat)).toContain('mutants');
    detachMutation(c, crete);
    expect(groupesDe(c, cat)).not.toContain('mutants');
  });
});

describe('détachement PAR PROVENANCE (#1853)', () => {
  it('Haine sporadique : la Haine à Cible TIRÉE part avec la mutation (EDOC 12 l.217)', () => {
    const haine = mutationById('haine-du-test', cat)!;
    const c = hero({ traits: [] });
    attacherLaMutation(c, haine, ciblesAuxDes(haine, makeRNG(7), cat), [], cat);
    expect(c.traits?.filter((t) => t.id === 'haine' && t.src?.id === 'haine-du-test')).toHaveLength(1);
    detachMutation(c, haine);
    expect(c.traits?.some((t) => t.id === 'haine')).toBe(false);
  });
  it('Colère impie : le Trait psy porte sa provenance, la Frénésie NATIVE survit au détachement', () => {
    const colere = mutationById('colere-du-test', cat)!;
    const c = hero({ psychTraits: [{ type: 'frenesie' }] });
    attacherLaMutation(c, colere, [], [], cat);
    expect(c.psychTraits).toEqual([{ type: 'frenesie' }, { type: 'frenesie', src: { kind: 'mutation', id: 'colere-du-test' } }]);
    detachMutation(c, colere);
    expect(c.psychTraits).toEqual([{ type: 'frenesie' }]);
  });
  it('deux instances de la même mutation : en détacher une laisse le trait de l’autre', () => {
    const tentacule = mutationById('tentacule-du-test', cat)!;
    const c = hero({ traits: [] });
    attacherLaMutation(c, { ...tentacule, roll: 1 }, [], [], cat);
    const uid = c.traits?.find((t) => t.id === 'tentacules')?.uid;
    expect(uid).toEqual(expect.any(String));
    attacherLaMutation(c, { ...tentacule, roll: 2 }, [], [], cat);
    detachMutation(c, { ...tentacule, roll: 2 });
    expect(c.traits?.filter((t) => t.id === 'tentacules')).toEqual([
      expect.objectContaining({ uid, src: { kind: 'mutation', id: tentacule.id } }),
    ]);
  });
});

describe('plancher d’un charMod, figé à l’attache (EDO 11 l.190 ; #1853)', () => {
  const cretin = () => mutationById('cretin-du-test', cat)!;
  const charModsInt = (c: Combatant) => (c.mutations ?? []).flatMap((m) => m.passive ?? []).filter((o) => o.op === 'charMod' && o.characteristic === 'intelligence');

  it('Int 30 : l’instance porte le delta résolu, sans plancher ; le catalogue reste intact', () => {
    const c = hero();
    attacherLaMutation(c, cretin(), [], [], cat);
    expect(effectiveChar(c, 'intelligence', cat)).toBe(10);
    expect(charModsInt(c)).toEqual([{ op: 'charMod', characteristic: 'intelligence', mod: -20 }]);
    expect(cretin().passive).toContainEqual({ op: 'charMod', characteristic: 'intelligence', mod: -40, min: 10 });
  });

  it('une Augmentation POSTÉRIEURE s’ajoute au delta figé : 10 + 5 = 15', () => {
    const c = hero();
    attacherLaMutation(c, cretin(), [], [], cat);
    c.characteristics.intelligence += 5;
    expect(effectiveChar(c, 'intelligence', cat)).toBe(15);
  });

  it('sous le plancher, ou dessus, le delta est nul — jamais positif', () => {
    for (const v of [6, 10]) {
      const c = hero({ characteristics: { ...hero().characteristics, intelligence: v } });
      attacherLaMutation(c, cretin(), [], [], cat);
      expect(effectiveChar(c, 'intelligence', cat), `Int ${v}`).toBe(v);
      expect(charModsInt(c), `Int ${v}`).toEqual([{ op: 'charMod', characteristic: 'intelligence', mod: 0 }]);
    }
  });

  it('au-dessus de plancher + perte, la perte entière : Int 60 → 20', () => {
    const c = hero({ characteristics: { ...hero().characteristics, intelligence: 60 } });
    attacherLaMutation(c, cretin(), [], [], cat);
    expect(effectiveChar(c, 'intelligence', cat)).toBe(20);
  });

  it('la référence est la base PERMANENTE : un charMod permanent compte, un sort temporaire non', () => {
    const c = hero();
    attacherLaMutation(c, { type: 'mutations', id: 'esprit-vif', label: 'Esprit vif', desc: '', kind: 'mentale', roll: 1, passive: [{ op: 'charMod', characteristic: 'intelligence', mod: 5 }] }, [], [], cat);
    c.activeEffects = [{ label: 'Sagesse', characteristic: 'intelligence', bonus: 20, duration: { scale: 'rounds', left: 3 } }];
    attacherLaMutation(c, cretin(), [], [], cat);
    expect(effectiveChar(c, 'intelligence', cat)).toBe(10 + 20);
    c.activeEffects = [];
    expect(effectiveChar(c, 'intelligence', cat)).toBe(10);
  });

  it('attacher, détacher, ré-attacher : retour exact à la base', () => {
    const c = hero();
    attacherLaMutation(c, cretin(), [], [], cat);
    detachMutation(c, cretin());
    expect(effectiveChar(c, 'intelligence', cat)).toBe(30);
    expect(c.mutations).toEqual([]);
    attacherLaMutation(c, cretin(), [], [], cat);
    expect(effectiveChar(c, 'intelligence', cat)).toBe(10);
  });
});

// LDB 19 l.76 ; LDB 85 l.245
describe('`attacherLaMutation` dit la mutation acquise, puis ce que son rapprochement fait aux Blessures', () => {
  it('le fait `mutation`, puis la perte de Blessures qu’impose l’Endurance retirée', () => {
    const c = hero();
    const a: Applique = [];
    attacherLaMutation(c, { type: 'mutations', id: 'chair-flasque', label: 'Chair flasque', desc: '', kind: 'physique', roll: 8, passive: [{ op: 'charMod', characteristic: 'endurance', mod: -20 }] }, [], a, cat);
    expect(faitsDe(a).map((f) => f.genre)).toEqual(['mutation', 'blessures']);
    expect(faitsDe(a)[0]).toEqual({ genre: 'mutation', cible: 'h', camp: 'groupe', id: 'chair-flasque', valeur: 1 });
  });
});
