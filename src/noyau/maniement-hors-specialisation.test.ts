/**
 * Une arme maniée hors de la Spécialisation de son Groupe : par une autre Spécialisation (`manieAussi`, ses
 * Augmentations comptent) ou sans Augmentation dans son Groupe (`GroupeDArme.sansAugmentation`, Caractéristique
 * seule), avec la conséquence que porte la donnée, sous chaque cœur. LDB 62 l.137 ; LDB 62 l.145 ; LDB 62 l.178-190 ;
 * CRB 086 l.19 ; CRB 086 l.27 ; CRB 086 l.31 ; CRB 086 l.104-118 ; LDB 85 l.9 ; LDB 85 l.33 ; CRB 103 l.19
 */
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { combatBaseValue } from '../engine/modeDeCombat';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { CORPS_A_CORPS, QUALITES_D_ARME, REGLE_AA_ARMEMENT, REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { resolveQualities } from '../engine/qualities/dispatch';
import type { Combatant, SkillInstance, Weapon } from '../engine/types';
import { effectiveWeapon } from '../engine/weaponDamage';
import { firedAttackBlock } from './combat/environnement';
import { weaponContextOf } from './combat/arme';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { parryWeaponOf } from './combat/oppositionDuCoup';
import type { BattleState } from './etatDeBataille';
import type { JeuDuNoyau } from './machinerieDuNoyau';

type Groupe = Extract<NonNullable<LivreDeTest['weaponGroups.json']>[number], { kind: 'weapon' }>;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
type Creature = NonNullable<LivreDeTest['creatures.json']>[number];
const SOURCE = { book: 'livre-de-base', page: 296 } as const;
const C5 = { coeur: '5e' } as const;
const PERD_SES_ATOUTS = { removeType: 'atout' } as const;

const groupe = (id: string, combat: 'melee' | 'distance', champs: Partial<Groupe> = {}): Groupe =>
  ({ id, type: 'weaponGroups', label: `Groupe ${id}`, kind: 'weapon', combat, source: SOURCE, ...champs });
const arme = (id: string, subType: string, categorie: 'melee' | 'distance', qualities: Objet['qualities'], champs: Partial<Objet> = {}): Objet =>
  ({ id, type: 'trappings', label: id, accord: 'masculin', categorie, subType: { id: subType }, damage: { plusBF: true, flat: 4 },
    ...(categorie === 'melee' ? { reach: 'Moyenne' } : { range: 50 }), qualities, availability: null, price: null, source: SOURCE, ...champs }) as Objet;

const PROJECTILES: NonNullable<LivreDeTest['skills.json']>[number] = {
  id: 'projectiles', type: 'skills', label: 'Projectiles', characteristic: 'capacite-de-tir', acces: 'base',
  specsSource: 'weaponGroupsRanged', source: { book: 'livre-de-base', page: 125 },
};

const creature = (id: string, skills: Creature['skills']): Creature =>
  ({ id, type: 'creatures', label: id, source: SOURCE, titre: null, folder: null, char: { B: 10 }, traits: [], optionals: [], skills, talents: [], trappings: [], spells: [], appearance: { species: 'humain' } });
const SANS_COMPETENCES = 'creature-sans-competences';
const A_COMPETENCES = 'creature-a-competences';

const LIVRE: LivreDeTest = {
  'creatures.json': [creature(SANS_COMPETENCES, []), creature(A_COMPETENCES, [{ id: 'corps-a-corps', spec: 'base', value: 40 }])],
  'qualities.json': QUALITES_D_ARME,
  'skills.json': [CORPS_A_CORPS, PROJECTILES],
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT, REGLE_AA_ARMEMENT],
  'weaponGroups.json': [
    groupe('base', 'melee', { sansAugmentation: PERD_SES_ATOUTS }),
    groupe('escrime', 'melee', {
      sansAugmentation: PERD_SES_ATOUTS,
      variants: [
        { when: { rule: 'combat-aa-armement', coeur: '4e' }, source: SOURCE, manieAussi: { base: {} } },
        { when: C5, source: SOURCE, manieAussi: { base: PERD_SES_ATOUTS } },
      ],
    }),
    groupe('fleau', 'melee', { sansAugmentation: { qualities: [{ id: 'dangereuse' }], removeType: 'atout' } }),
    groupe('arc', 'distance'),
    groupe('arbalete', 'distance', { sansAugmentation: PERD_SES_ATOUTS, variants: [{ when: C5, source: SOURCE, sansAugmentation: { dr: -1 } }] }),
    groupe('poudre-noire', 'distance', { manieAussi: { ingenierie: {} } }),
    groupe('ingenierie', 'distance', {
      manieAussi: { 'poudre-noire': PERD_SES_ATOUTS },
      variants: [{ when: C5, source: SOURCE, manieAussi: { 'poudre-noire': { dr: -2 } } }],
    }),
  ],
  'trappings.json': [
    arme('rapiere', 'escrime', 'melee', [{ id: 'rapide' }, { id: 'empaleuse' }]),
    arme('fleau-a-grain', 'fleau', 'melee', [{ id: 'imprecise' }, { id: 'perturbante' }, { id: 'a-enroulement' }]),
    arme('lance-a-une-main', 'deux-mains', 'melee', [{ id: 'empaleuse' }, { id: 'rapide' }], { manieAussi: { base: { damageBonus: -1, removeQualities: ['rapide'] } } }),
    arme('arc-court', 'arc', 'distance', [{ id: 'empaleuse' }]),
    arme('arbalete', 'arbalete', 'distance', [{ id: 'empaleuse' }, { id: 'imprecise' }]),
    arme('pistolet', 'poudre-noire', 'distance', [{ id: 'empaleuse' }, { id: 'imprecise' }]),
    arme('lance-grappin', 'ingenierie', 'distance', [{ id: 'empaleuse' }, { id: 'imprecise' }]),
  ],
};

const C4: Catalogue = catalogueDeTest(LIVRE);
const C4AA: Catalogue = catalogueDeTest({ ...LIVRE, regles: { 'combat-aa-armement': true } });
const C5C: Catalogue = composer(bibliothequeDe(C4), { regles: {}, coeur: '5e' });

const cac = (spec: string): SkillInstance => ({ id: 'corps-a-corps', characteristic: 'capacite-de-combat', spec, advances: 20 });
const tir = (spec: string): SkillInstance => ({ id: 'projectiles', characteristic: 'capacite-de-tir', spec, advances: 20 });
const tenue = (id: string, cat: Catalogue): Weapon => weaponFromItem(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, 'main', undefined, undefined, cat);
const porteur = (skills: SkillInstance[], w?: Weapon): Combatant => combattantDeTest({ skills, ...(w ? { weapons: [w] } : {}) });

/** Ce que l'attaque de `c` à `w` joue : l'arme effective de la couture d'attaque (`weaponContextOf`), sa valeur, son DR de maniement. */
function attaque(c: Combatant, w: Weapon, cat: Catalogue) {
  const kind = w.type === 'distance' ? 'distance' : 'melee';
  const effective = effectiveWeapon(w, weaponContextOf(c, w, undefined, undefined, cat), cat);
  return {
    qualites: resolveQualities(effective, cat).map((q) => q.id).sort(),
    degats: effective.damage,
    valeur: combatBaseValue(c, kind, w, { cat }),
    dr: attackModifiers(c, null, effective, { kind }, cat).modsDR.filter((l) => l.ref?.category === 'weaponGroups').map((l) => l.dr),
  };
}

describe('corps à corps sans Augmentation dans le Groupe : Caractéristique seule, Défauts gardés, Atouts perdus (LDB 62 l.137 ; CRB 086 l.19)', () => {
  it.each([['4e', C4], ['5e', C5C]] as const)('Fléau sans sa Spé, sous %s : Dangereuse ajoutée, Imprécise gardée, Perturbante et À enroulement perdues, Base ne compte pas (LDB 62 l.145 ; CRB 086 l.31)', (_coeur, cat) => {
    const c = porteur([cac('base')]);
    expect(attaque(c, tenue('fleau-a-grain', cat), cat)).toMatchObject({ qualites: ['dangereuse', 'imprecise'], valeur: 30, dr: [] });
  });

  it('Fléau avec sa Spé : l’arme entière, Augmentations comptées', () => {
    const c = porteur([cac('fleau')]);
    expect(attaque(c, tenue('fleau-a-grain', C4), C4)).toMatchObject({ qualites: ['a-enroulement', 'imprecise', 'perturbante'], valeur: 50 });
  });
});

describe('Escrime maniée en Base (AA 54 l.5 ; CRB 086 l.27)', () => {
  it('4e sous Aux Armes : Base la manie, Augmentations et Atouts gardés', () => {
    expect(attaque(porteur([cac('base')]), tenue('rapiere', C4AA), C4AA)).toMatchObject({ qualites: ['empaleuse', 'rapide'], valeur: 50 });
  });

  it('5e : Base la manie avec ses Augmentations, sans ses Atouts', () => {
    expect(attaque(porteur([cac('base')]), tenue('rapiere', C5C), C5C)).toMatchObject({ qualites: [], valeur: 50 });
  });
});

describe('Arbalète sans sa Spé : Capacité de Tir seule (LDB 62 l.182 ; CRB 086 l.114)', () => {
  it('4e : Atouts perdus, Défauts gardés, les Augmentations d’une autre Spé ne comptent pas', () => {
    expect(attaque(porteur([tir('arc')]), tenue('arbalete', C4), C4)).toMatchObject({ qualites: ['imprecise'], valeur: 30, dr: [] });
  });

  it('5e : qualités gardées, –1 DR', () => {
    expect(attaque(porteur([tir('arc')]), tenue('arbalete', C5C), C5C)).toMatchObject({ qualites: ['empaleuse', 'imprecise'], valeur: 30, dr: [-1] });
  });
});

describe('Ingénierie maniée en Poudre noire (LDB 62 l.186 ; CRB 086 l.118), Poudre noire en Ingénierie (LDB 62 l.190 ; CRB 086 l.110)', () => {
  it('4e : Augmentations de Poudre noire, Atouts perdus', () => {
    expect(attaque(porteur([tir('poudre-noire')]), tenue('lance-grappin', C4), C4)).toMatchObject({ qualites: ['imprecise'], valeur: 50, dr: [] });
  });

  it('5e : Augmentations de Poudre noire, qualités gardées, –2 DR', () => {
    expect(attaque(porteur([tir('poudre-noire')]), tenue('lance-grappin', C5C), C5C)).toMatchObject({ qualites: ['empaleuse', 'imprecise'], valeur: 50, dr: [-2] });
  });

  it.each([['4e', C4], ['5e', C5C]] as const)('Poudre noire en Ingénierie sous %s : sans pénalité', (_coeur, cat) => {
    expect(attaque(porteur([tir('ingenierie')]), tenue('pistolet', cat), cat)).toMatchObject({ qualites: ['empaleuse', 'imprecise'], valeur: 50, dr: [] });
  });
});

describe('un maniement décale les Dégâts de l’arme de son `damageBonus` signé (CRB 086 l.98)', () => {
  it('maniée en Base : –1 Dégât et Rapide perdue', () => {
    expect(attaque(porteur([cac('base')]), tenue('lance-a-une-main', C4), C4)).toMatchObject({ degats: { plusBF: true, flat: 3 }, qualites: ['empaleuse'] });
  });
});

describe('une arme à distance sans sa Spé ni conséquence de Groupe ne se tire pas (LDB 62 l.178 ; CRB 086 l.104)', () => {
  const cible: Combatant = combattantDeTest({ id: 'cible', pos: { x: 6, y: 0 } });
  const refus = (c: Combatant, cat: Catalogue) => {
    const battle = { combatants: [c, cible], order: [c.id, cible.id], turn: 0, movementUsed: 0, action: null, acted: false, over: null } as unknown as BattleState;
    const get = (() => ({ battle, catalogue: cat, facing: {}, gameTime: 0, ecrireAuJournal: () => {} })) as unknown as () => JeuDuNoyau;
    return firedAttackBlock(get, c, cible, c.weapons[0]!.uid);
  };
  const tireur = (id: string, skills: SkillInstance[], porteurDeFiche: Combatant['porteurDeFiche'] = FICHE_DE_TEST) => {
    const w = { ...tenue(id, C4), uid: 'arme' };
    // Une fiche qui ne note aucune munition n'en compte pas (`compteSesMunitions`).
    return combattantDeTest({ id: 'tireur', camp: 'ennemis', porteurDeFiche, pos: { x: 0, y: 0 }, skills, weapons: [w] });
  };
  const sansSpe = (c: Combatant) => ({ motif: 'sansSpecialisationDeTir', qui: nomDe(c), arme: dataLabel(c.weapons[0]!.label) });
  const personnage = (id: string, skills: SkillInstance[]) => combattantDeTest({ id: 'tireur', camp: 'groupe', pos: { x: 0, y: 0 }, skills, weapons: [{ ...tenue(id, C4), uid: 'arme' }] });

  it('Personnage à l’arc sans Projectiles (Arc) : refusé', () => {
    const c = personnage('arc-court', [tir('arbalete')]);
    expect(refus(c, C4)).toEqual(sansSpe(c));
  });

  it('arc avec Projectiles (Arc), arbalète sans sa Spé : tirés', () => {
    expect(refus(tireur('arc-court', [tir('arc')]), C4)).toBeNull();
    expect(refus(tireur('arbalete', []), C4)).toBeNull();
  });

  it('PNJ à ligne Compétences, sans Projectiles (Arc) : tire sur sa Capacité de Tir, Atouts gardés (LDB 85 l.9 ; MyEdO/game#7417)', () => {
    const c = tireur('arc-court', [tir('arbalete')], { ref: A_COMPETENCES });
    expect(refus(c, C4)).toBeNull();
    for (const cat of [C4, C5C]) expect(attaque(c, tenue('arbalete', cat), cat).qualites).toEqual(['empaleuse', 'imprecise']);
    expect(combatBaseValue(c, 'distance', c.weapons[0], { cat: C4 })).toBe(30);
  });

  it('créature du Bestiaire sans Compétences imprimées : tire (CRB 103 l.19)', () => {
    expect(refus(tireur('arc-court', [], { ref: SANS_COMPETENCES }), C4)).toBeNull();
  });
});

describe('créature du Bestiaire sans Compétences imprimées : toute arme portée maniée sans pénalité (LDB 85 l.9 ; LDB 85 l.33 ; CRB 103 l.19)', () => {
  const bete = (ref: string): Combatant => combattantDeTest({ camp: 'ennemis', porteurDeFiche: { ref }, skills: [] });

  it.each([['4e', C4], ['5e', C5C]] as const)('sous %s : Atouts gardés, à l’attaque et au tir', (_coeur, cat) => {
    const c = bete(SANS_COMPETENCES);
    expect(attaque(c, tenue('rapiere', cat), cat)).toMatchObject({ qualites: ['empaleuse', 'rapide'], valeur: 30, dr: [] });
    expect(attaque(c, tenue('arbalete', cat), cat)).toMatchObject({ qualites: ['empaleuse', 'imprecise'], valeur: 30, dr: [] });
  });

  it.each([['4e', C4], ['5e', C5C]] as const)('à ligne Compétences, sous %s : la règle générale, Atouts perdus', (_coeur, cat) => {
    expect(attaque(bete(A_COMPETENCES), tenue('rapiere', cat), cat)).toMatchObject({ qualites: [], valeur: 30 });
  });
});

describe('la parade suit la conséquence du maniement de son arme (LDB 62 l.137 ; CRB 086 l.19)', () => {
  const pare = (skills: SkillInstance[], cat: Catalogue) => {
    const w = { ...tenue('rapiere', cat), uid: 'rapiere' };
    const parade = parryWeaponOf(porteur(skills, w), { parryWeaponUid: 'rapiere' }, cat);
    return resolveQualities(parade!, cat).map((q) => q.id).sort();
  };

  it.each([['4e', C4], ['5e', C5C]] as const)('sans Augmentation dans son Groupe, sous %s : Atouts perdus', (_coeur, cat) => {
    expect(pare([cac('bagarre')], cat)).toEqual([]);
  });

  it('avec sa Spé : Atouts gardés', () => {
    expect(pare([cac('escrime')], C4)).toEqual(['empaleuse', 'rapide']);
  });
});
