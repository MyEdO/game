/**
 * Matière de l'Armure du Trait (#1463) : les règles qui contournent une matière la lisent sur le Trait comme sur
 * une pièce portée. LDB 62 l.268 (Perforante) ; LDB 48 l.106 (Cieux) ; LDB 46 l.153-155 (Repousser les Vents) ;
 * LDB 85 l.39. Profils de fixture : MCLB 39 l.18 (Armure (Peau) 2), EDO 19 l.78 (Armure (Chemise de mailles) 2).
 */
import { describe, it, expect } from 'vitest';
import type { Combatant, Weapon } from './types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, REGLES_DE_MAGIE, TABLES_DE_SURINCANTATION, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { mutationById } from '../data/schemas/catalogue/mutations';
import type { CreatureData } from '../data/schemas/creatures.types';
import type { TraitInstance } from './statEntry';
import { creatureToCombatant, spawnEnemy } from '../noyau/monde/spawn';
import { bypassedAP, sourcesDArmureA } from './armourBypass';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { endOfRound } from './conditions';
import { spellOps } from './flowCore';
import { attacherLaMutation, damageArmour, deviatableArmourAt } from './items/usure';
import { itemFromTrappingById } from './items/gabarit';
import { recomputeLoadout } from './items/armesDuPorteur';
import { applyOps } from './ops';
import { woundsFromHit } from './woundsCalc';
import { domainMissileMods } from './domainAttributes';
import { effectiveArmourAt, bonus } from './characteristics';
import { armourCastDRPenalty } from './canauxDeMagie';
import { sourceDeLaGraine } from '../noyau/rollSeam';
import { poserLInventaire } from './items/pose';

const source = { book: 'livre-de-base', page: 338 } as const;
const reglesDIncantation = [
  {
    id: 'magie-vdm-incantation', type: 'reglesOptionnelles', label: 'Incantation révisée', group: 'Magie',
    citation: 'VDM 10 l.5-7', kind: 'flag', default: false,
  },
] as const;
const livreDIncantation = { 'reglesOptionnelles.json': reglesDIncantation, 'regles.json': REGLES_DE_MAGIE, 'surincantation.json': TABLES_DE_SURINCANTATION } satisfies LivreDeTest;
const cat = catalogueDeTest({
  'traits.json': [
    {
      id: 'armure', type: 'traits', label: 'Armure', desc: 'Trait de la fixture.', source,
      parLocalisation: true, indice: { label: 'Indice' }, specsOpen: true, standard: true,
    },
  ],
  'domains.json': [
    { id: 'cieux', type: 'domains', label: 'Cieux', source: { ...source, page: 48 }, missile: { bypass: 'metal' } },
    { id: 'metal', type: 'domains', label: 'Métal', source: { ...source, page: 48 }, armureIgnoree: ['metal'] },
  ],
  'talents.json': [
    {
      id: 'magie-des-arcanes', type: 'talents', label: 'Magie des Arcanes', desc: 'Talent de la fixture.',
      max: 1, test: null, source: { ...source, page: 140 }, combat: { castingKind: 'arcane' }, specsSource: 'arcaneDomains',
    },
  ],
  ...livreDIncantation,
  'mutations.json': [
    {
      id: 'ecailles-epineuses', type: 'mutations', label: 'Écailles épineuses', desc: 'Mutation de la fixture.',
      kind: 'physique', source: { ...source, page: 184 }, passive: [{ op: 'ap', amount: 1, noDeviation: true }],
    },
  ],
  'trappings.json': [
    {
      id: 'mains-nues', type: 'trappings', label: 'Mains nues de la fixture', accord: 'femininPluriel', categorie: 'melee',
      subType: null, availability: null, qualities: [], price: null, unarmed: true,
      damage: { plusBF: true, flat: 0 }, source: { ...source, page: 294 },
    },
    {
      id: 'chemise-de-mailles', type: 'trappings', label: 'Chemise de mailles', accord: 'feminin', categorie: 'armor',
      subType: { id: 'mailles' }, localisation: 'Corps', pa: 2, qualities: [{ id: 'flexible' }],
      availability: null, price: null,
      source: { ...source, page: 300 },
    },
  ],
  'spells.json': [
    {
      id: 'putrefaction', type: 'spells', label: 'Putréfaction', desc: 'Sort de la fixture.',
      famille: 'mineure', ecole: 'Magie mineure', subType: null, cn: 0, source: { ...source, page: 241 },
      range: { kind: 'distance', value: 1, unite: 'm' }, target: { kind: 'special', texte: 'Spécial' }, duration: { kind: 'instant' },
      effects: { kind: 'sequence', etapes: [
        { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'damageArmour', matiere: 'cuir' }] } },
      ] },
    },
  ],
});
const trapping = (id: string) => entreeDe('trappings', id, cat);

/** Profil de créature de fixture : seules ses Caractéristiques, ses Traits et ses Talents comptent ici. */
const creature = (armure?: TraitInstance, talents: CreatureData['talents'] = []): CreatureData => ({
    id: 'ours', type: 'creatures', label: 'Fixture', titre: null, folder: null,
    char: { M: 4, 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 40, sociabilite: 30, B: 15 },
    traits: armure ? [armure] : [], optionals: [], skills: [], talents, trappings: [], spells: [],
    source: { book: 'livre-de-base', page: 0 }, appearance: { species: 'humains-reiklander' },
});

const profil = (armure?: TraitInstance, talents: CreatureData['talents'] = []): Combatant =>
  creatureToCombatant(creature(armure, talents), 'fixture', sourceDeLaGraine, { x: 0, y: 0 });

const arme = (perforante: boolean): Weapon =>
  ({ label: 'W', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: perforante ? [{ id: 'perforante' }] : [] } as unknown as Weapon);

const PEAU: TraitInstance = { id: 'armure', arg: 'Peau', value: 2, matiere: 'peau' };
const MAILLES: TraitInstance = { id: 'armure', parLocalisation: { tete: 0, brasG: 0, brasD: 0, corps: 2, jambeG: 0, jambeD: 0 }, matiere: 'metal' };
const SANS_MATIERE: TraitInstance = { id: 'armure', value: 2 };

/** Blessures d'un coup de 100 Dégâts au Corps, BE et PA restants déduits. */
const blessures = (c: Combatant, perforante: boolean): number => woundsFromHit(arme(perforante), c, 'corps', 100, 0, 1, undefined);
const be = (c: Combatant): number => bonus(c.characteristics.endurance);

describe('Perforante contre l’Armure du Trait (LDB 62 l.268)', () => {
  it('la peau n’est pas du métal : tous ses PA sont ignorés', () => {
    const enfant = profil(PEAU);
    expect(effectiveArmourAt(enfant, 'corps')).toBe(2);
    expect(blessures(enfant, true)).toBe(100 - be(enfant));
    expect(blessures(enfant, false)).toBe(100 - be(enfant) - 2);
  });
  it('le métal du Trait : seul le premier point est ignoré', () => {
    const sergent = profil(MAILLES);
    expect(blessures(sergent, true)).toBe(100 - be(sergent) - 1);
    expect(blessures(sergent, false)).toBe(100 - be(sergent) - 2);
  });
  it('matière inconnue : aucun PA ignoré par la matière, seul le premier point', () => {
    const inconnu = profil(SANS_MATIERE);
    expect(blessures(inconnu, true)).toBe(100 - be(inconnu) - 1);
  });
});

describe('Projectile du Domaine des Cieux contre l’Armure du Trait (LDB 48 l.106)', () => {
  it('les PA de métal du Trait sont ignorés', () => {
    const sergent = profil(MAILLES);
    expect(domainMissileMods(sergent, { domain: { id: 'cieux' } }, 'corps', effectiveArmourAt(sergent, 'corps'), cat)).toEqual({ apIgnored: 2, bonusDamage: 0 });
  });
  it('la peau et la matière inconnue ne sont pas ignorées', () => {
    for (const armure of [PEAU, SANS_MATIERE]) {
      const c = profil(armure);
      expect(domainMissileMods(c, { domain: { id: 'cieux' } }, 'corps', effectiveArmourAt(c, 'corps'), cat).apIgnored).toBe(0);
    }
  });
});

describe('Repousser les Vents : le Trait Armure d’une matière d’armure est une armure portée (LDB 46 l.153-155)', () => {
  const sorcier = (spec: string): CreatureData['talents'] => [{ id: 'magie-des-arcanes', spec } as never];
  it('un PNJ à Trait Armure de métal subit −1 DR par PA', () => {
    expect(armourCastDRPenalty(profil(MAILLES, sorcier('feu')), 'feu', undefined, cat)).toBe(2);
  });
  it('Magie des Arcanes (Métal) ignore le métal du Trait', () => {
    expect(armourCastDRPenalty(profil(MAILLES, sorcier('metal')), 'metal', undefined, cat)).toBe(0);
  });
  it('la peau et la matière inconnue ne sont pas une armure portée', () => {
    expect(armourCastDRPenalty(profil(PEAU, sorcier('feu')), 'feu', undefined, cat)).toBe(0);
    expect(armourCastDRPenalty(profil(SANS_MATIERE, sorcier('feu')), 'feu', undefined, cat)).toBe(0);
  });
});


describe('usure de l’Armure de Trait (LDB 63 l.19, LDB 85 l.39)', () => {
  const ctx = () => ({ idNeuf: idsDeTest, auteurId: null, catalogue: cat });

  it('l’ours conserve son PA de peau à l’octroi d’une arme, puis perd durablement le PA de la localisation usée', () => {
    const ours = spawnEnemy({ presetId: 'ours-fixture', presetCreature: creature({ ...PEAU, value: 1 }) }, 'ours', undefined, sourceDeLaGraine);
    expect(effectiveArmourAt(ours, 'corps', cat)).toBe(1);
    applyOps(ours, [{ op: 'grantNaturalWeapon', label: 'Morsure', damage: 2 }], ctx());
    expect(ours.weapons).toEqual(expect.arrayContaining([
      expect.objectContaining({ builtinId: 'mains-nues', label: 'Mains nues de la fixture' }),
      expect.objectContaining({ label: 'Morsure', natural: true }),
    ]));
    expect(effectiveArmourAt(ours, 'corps', cat)).toBe(1);
    expect(damageArmour(ours, 'corps', cat)).toMatchObject({ genre: 'objet', valeur: -1, issue: 'usee' });
    recomputeLoadout(ours, cat);
    expect(effectiveArmourAt(ours, 'corps', cat)).toBe(0);
    expect(effectiveArmourAt(ours, 'tete', cat)).toBe(1);
    expect(ours.traits?.find((trait) => trait.id === 'armure')?.value).toBe(1);
  });

  it('la Déviation sacrifie le PA du Trait avant les Écailles épineuses hors Déviation', () => {
    const c = profil();
    attacherLaMutation(c, mutationById('ecailles-epineuses', cat)!, [], [], cat);
    recomputeLoadout(c);
    applyOps(c, [{ op: 'grantTrait', trait: { id: 'armure', value: 1, matiere: 'peau' } }], ctx());
    expect(effectiveArmourAt(c, 'corps')).toBe(2);
    expect(deviatableArmourAt(c, 'corps')).toBe(true);

    expect(damageArmour(c, 'corps')).toMatchObject({ genre: 'objet', valeur: -1, issue: 'usee' });
    recomputeLoadout(c);
    expect(effectiveArmourAt(c, 'corps')).toBe(1);
    expect(deviatableArmourAt(c, 'corps')).toBe(false);
    expect(c.mutations?.[0]?.usure).toBeUndefined();
    expect(c.traits?.find((trait) => trait.id === 'armure')?.usure).toEqual({ corps: 1 });
    expect(c.liveTraits?.find((trait) => trait.id === 'armure')?.usure).toBeUndefined();
  });

  it('Perforante ignore la peau octroyée et un seul PA de maille, puis l’octroi expire', () => {
    const c = profil();
    poserLInventaire(c, [{ ...itemFromTrappingById('chemise-de-mailles', idsDeTest, trapping)!, equipped: true }]);
    recomputeLoadout(c);
    applyOps(c, [{ op: 'grantTrait', trait: PEAU, durationRounds: 1 }], ctx());
    expect(effectiveArmourAt(c, 'corps')).toBe(4);
    expect(blessures(c, false)).toBe(100 - be(c) - 4);
    expect(blessures(c, true)).toBe(100 - be(c) - 1);
    recomputeLoadout(c);
    endOfRound(c, idsDeTest);
    expect(effectiveArmourAt(c, 'corps')).toBe(2);
    expect(blessures(c, true)).toBe(100 - be(c) - 1);
  });

  it('la Putréfaction use le cuir à une Localisation et réduit durablement la pénalité d’incantation', () => {
    const c = profil({ ...MAILLES, matiere: 'leather' });
    const sort = entreeDe('spells', 'putrefaction', cat)!;
    const ops = spellOps(sort.effects, 'target');
    expect(armourCastDRPenalty(c, undefined, undefined, cat)).toBe(2);

    applyOps(c, ops, ctx());
    expect(effectiveArmourAt(c, 'corps')).toBe(1);
    expect(effectiveArmourAt(c, 'tete')).toBe(0);
    expect(armourCastDRPenalty(c, undefined, undefined, cat)).toBe(1);
    recomputeLoadout(c);
    expect(armourCastDRPenalty(c, undefined, undefined, cat)).toBe(1);
    expect(effectiveArmourAt(c, 'corps')).toBe(1);
  });
});


it('résout la matière de la pièce et le Trait Armure dans le catalogue reçu', () => {
  const groupe = { id: 'groupe-armure-prive', type: 'weaponGroups', label: 'Groupe privé', kind: 'armour', couche: 1, source } as const;
  const trait = {
    id: 'trait-armure-prive', type: 'traits', label: 'Trait privé', desc: 'Trait de la fixture.',
    source, indice: { label: 'Indice' },
  } as const;
  const a = catalogueDeTest({
    ...livreDIncantation,
    'weaponGroups.json': [{ ...groupe, matiere: 'metal' }],
    'traits.json': [{ ...trait, parLocalisation: true }],
  });
  const b = catalogueDeTest({
    ...livreDIncantation,
    'weaponGroups.json': [{ ...groupe, matiere: 'leather' }],
    'traits.json': [trait],
  });
  const porteur = combattantDeTest({
    items: [{
      uid: 'piece-de-test', label: 'Pièce de test', kind: 'armor', subType: groupe.id, pa: 2, locs: ['corps'],
      enc: 0, equipped: true, qualities: [],
    }],
    traits: [{ id: trait.id, value: 3, matiere: 'peau' }],
  });

  function lire(catalogue: Catalogue) {
    return {
      sources: sourcesDArmureA(porteur, 'corps', catalogue),
      metal: bypassedAP(porteur, 'corps', 'metal', 5, catalogue),
      nonMetal: bypassedAP(porteur, 'corps', 'nonMetal', 5, catalogue),
    };
  }

  const premier = {
    sources: [{ pa: 2, matiere: 'metal', portee: true }, { pa: 3, matiere: 'peau', portee: false }],
    metal: 2,
    nonMetal: 3,
  };
  expect(lire(a)).toEqual(premier);
  expect(lire(b)).toEqual({ sources: [{ pa: 2, matiere: 'leather', portee: true }], metal: 0, nonMetal: 2 });
  expect(lire(a)).toEqual(premier);

  const incantateur = combattantDeTest({ traits: [{ id: trait.id, value: 3, matiere: 'leather' }] });
  expect([a, b, a].map((catalogue) => armourCastDRPenalty(incantateur, undefined, undefined, catalogue))).toEqual([3, 0, 3]);
});

it('calcule la pénalité d’Incantation selon les couches du catalogue reçu', () => {
  const coucheInterieure = {
    id: 'groupe-armure-interieure-prive', type: 'weaponGroups', label: 'Groupe intérieur',
    kind: 'armour', matiere: 'metal', couche: 1, source,
  } as const;
  const coucheExterieure = {
    id: 'groupe-armure-exterieure-prive', type: 'weaponGroups', label: 'Groupe extérieur',
    kind: 'armour', matiere: 'metal', couche: 2, source,
  } as const;
  const catalogueAvecCouche = (interieure: NonNullable<LivreDeTest['weaponGroups.json']>[number]) => catalogueDeTest({
    ...livreDIncantation,
    'qualities.json': [{
      id: 'flexible', type: 'qualities', label: 'Flexible', desc: 'Atout de la fixture.',
      polarite: 'atout', subType: 'armure', source: { ...source, page: 300 }, capabilities: { layerable: true },
    }],
    'weaponGroups.json': [interieure, coucheExterieure],
  });
  const a = catalogueAvecCouche({ ...coucheInterieure, qualities: [{ id: 'flexible' }] });
  const b = catalogueAvecCouche(coucheInterieure);
  const incantateur = combattantDeTest({
    items: [
      {
        uid: 'piece-interieure', label: 'Pièce intérieure', kind: 'armor', subType: coucheInterieure.id,
        pa: 2, locs: ['corps'], enc: 0, equipped: true, qualities: [],
      },
      {
        uid: 'piece-exterieure', label: 'Pièce extérieure', kind: 'armor', subType: coucheExterieure.id,
        pa: 3, locs: ['corps'], enc: 0, equipped: true, qualities: [],
      },
    ],
  });

  expect([a, b, a].map((catalogue) => armourCastDRPenalty(incantateur, undefined, undefined, catalogue))).toEqual([5, 3, 5]);
});
