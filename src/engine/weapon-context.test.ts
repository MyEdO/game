import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { effectiveWeapon, effectiveWeaponDamage } from './weaponDamage';
import { resolveMelee } from './toucheResolue';
import { hasWeaponGroupSkill, combatValue, attackTestOf } from './modeDeCombat';
import { weaponHands, setADeuxMains } from './items/maniement';
import { recomputeLoadout } from './items/armesDuPorteur';
import { itemFromTrappingById } from './items/gabarit';
import { weaponFromItem, loadoutSetSlot, activeLoadout } from './items/lots';
import { maniementRetenu } from './weaponGroup';
import { resolveQualities } from './qualities/dispatch';
import { hasQuality } from './qualities/dispatch';
import { makeRNG } from './dice';
import type { Weapon, Combatant, SkillInstance } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import {
  ARME_IMPROVISEE, CORPS_A_CORPS, ETATS_DU_COMBAT, LOCALISATION_DU_COMBAT, QUALITES_D_ARME, REGLE_AA_ARMEMENT, REGLES_DU_COMBAT,
} from './armesDeTest.testkit';
import { desDe } from './dice.testkit';

// Règles d'arme CONTEXTUELLES de Groupe (Issue #43.1, LDB 62) :
//  - 43.1c Lance de cavalerie hors Charge → Arme improvisée (l.58)
//  - 43.1a Cavalerie (2M) à pied → vraie arme à Deux Mains (l.143)

type Groupe = Extract<NonNullable<LivreDeTest['weaponGroups.json']>[number], { kind: 'weapon' }>;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const SOURCE = { book: 'livre-de-base', page: 294 } as const;
const AA = { rule: 'combat-aa-armement' } as const;
const groupe = (id: string, champs: Partial<Groupe> = {}): Groupe =>
  ({ id, type: 'weaponGroups', label: id, kind: 'weapon', combat: 'melee', source: SOURCE, ...champs });
const melee = { type: 'trappings', accord: 'masculin', categorie: 'melee', availability: null, price: null, source: SOURCE } as const;

/** Le catalogue de la suite, sous les règles `regles`. */
const sous = (regles: LivreDeTest['regles'] = {}): Catalogue => catalogueDeTest({
  'qualities.json': QUALITES_D_ARME,
  'skills.json': [CORPS_A_CORPS],
  'localisation.json': LOCALISATION_DU_COMBAT,
  'etats.json': ETATS_DU_COMBAT,
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT, REGLE_AA_ARMEMENT],
  'weaponGroups.json': [
    groupe('base'), groupe('cavalerie', { uneMainMonte: true }), groupe('deux-mains'), groupe('armes-d-hast'),
    groupe('escrime', { variants: [{ when: AA, source: SOURCE, manieAussi: { base: {} } }] }),
    groupe('fleau'),
    groupe('parade', { manieLesDefensives: true, opposeSansMainSecondaire: true }),
    groupe('arbalete', { combat: 'distance' }),
  ],
  'trappings.json': [
    ARME_IMPROVISEE,
    ...['lance-de-cavalerie', 'demi-lance-de-cavalerie'].map((id): Objet => ({
      ...melee, id, label: id, subType: { id: 'cavalerie' }, reach: 'Très longue', damage: { plusBF: true, flat: 6 },
      qualities: [{ id: 'empaleuse' }, { id: 'percutante' }], capabilities: { improvisedWithoutCharge: true },
    })),
    {
      ...melee, id: 'marteau-a-bec-de-corbin', label: 'Marteau à bec-de-corbin', subType: { id: 'cavalerie' }, hands: 2,
      reach: 'Longue', damage: { plusBF: true, flat: 5 }, qualities: [{ id: 'assommante' }], manieAussi: { 'deux-mains': { aPied: true } },
    },
    {
      ...melee, id: 'sabre', label: 'Sabre', subType: { id: 'cavalerie' }, reach: 'Moyenne', damage: { plusBF: true, flat: 4 },
      qualities: [{ id: 'taillade', value: 1 }], manieAussi: { base: { qualities: [{ id: 'taillade', value: 2 }], aPied: true }, escrime: { aPied: true } },
    },
    {
      ...melee, id: 'epee-batarde', label: 'Épée bâtarde', subType: { id: 'deux-mains' }, hands: 2, reach: 'Longue',
      damage: { plusBF: true, flat: 5 }, qualities: [{ id: 'devastatrice' }, { id: 'defensive' }],
      variants: [{ when: AA, source: SOURCE, manieAussi: { base: { qualities: [{ id: 'epuisante' }, { id: 'lente' }], mains: 1 } } }],
    },
    {
      ...melee, id: 'bouclier', label: 'Bouclier', subType: { id: 'base' }, shield: true, reach: 'Très courte',
      damage: { plusBF: true, flat: 2 }, qualities: [{ id: 'protectrice', value: 2 }, { id: 'defensive' }, { id: 'inoffensive' }],
    },
    { ...melee, accord: 'feminin', id: 'rapiere', label: 'Rapière', subType: { id: 'escrime' }, reach: 'Longue', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'rapide' }, { id: 'empaleuse' }] },
    { ...melee, id: 'fleuret', label: 'Fleuret', subType: { id: 'escrime' }, reach: 'Moyenne', damage: { plusBF: true, flat: 3 }, qualities: [{ id: 'pointue' }, { id: 'inoffensive' }, { id: 'rapide' }, { id: 'empaleuse' }] },
    {
      ...melee, id: 'main-gauche', label: 'Main gauche', subType: { id: 'parade' }, reach: 'Très courte', damage: { plusBF: true, flat: 2 },
      qualities: [{ id: 'defensive' }], variants: [{ when: AA, source: SOURCE, manieAussi: { base: { removeQualities: ['defensive'] } } }],
    },
  ],
  regles,
});
const cat = sous();
const objet = (id: string, catalogue: Catalogue = cat) => itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogue)!;
const arme = (id: string, catalogue: Catalogue = cat): Weapon => weaponFromItem(objet(id, catalogue), undefined, undefined, undefined, catalogue);

const lance = (): Weapon => arme('lance-de-cavalerie');
const fleau = (): Weapon => ({
  label: 'Fléau', type: 'melee', subType: 'fleau', reach: 'Moyenne',
  damage: { plusBF: true, flat: 5 }, qualities: [{ id: 'perturbante' }, { id: 'a-enroulement' }],
});

const CHARS = { 'capacite-de-combat': 55, 'capacite-de-tir': 35, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const combatant = (p: Partial<Combatant>): Combatant => (blessuresSurLeProfil({
  id: 'c', name: 'X', camp: 'groupe', characteristics: CHARS,
  wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
  engagedWith: [], pos: { x: 0, y: 0 }, size: 'moyenne', weapons: [], items: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  ...p,
}) as unknown as Combatant);

describe('43.1c — Lance de cavalerie hors Charge → Arme improvisée (LDB 62 l.58)', () => {
  /** #2967 ; LDB 62 l.58 ; AA 53 l.23 */
  it.each(['lance-de-cavalerie', 'demi-lance-de-cavalerie'])('la %s née conserve ses profils de Charge quand son libellé change', (id) => {
    const item = objet(id);
    item.label = 'Présent du duc';
    const w = weaponFromItem(item, undefined, undefined, undefined, cat);
    w.label = 'Présent du duc';
    expect(effectiveWeapon(w, { charged: true }, cat).damage).toEqual(item.damage);
    expect(effectiveWeapon(w, { charged: false }, cat).damage).toEqual({ plusBF: true, flat: 1 });
    expect(effectiveWeapon(w, { charged: false }, cat).qualities).toEqual([{ id: 'inoffensive' }]);
  });

  it('NON chargé → +BF+1, Inoffensive, Atouts perdus (Empaleuse/Percutante)', () => {
    const w = effectiveWeapon(lance(), { charged: false }, cat);
    expect(w.damage).toEqual({ plusBF: true, flat: 1 });
    expect(w.qualities).toEqual([{ id: 'inoffensive' }]);
    expect(effectiveWeaponDamage(w, { bf: 4, passif: 0 }, cat)).toBe(5); // BF4 + 1
    expect(hasQuality(w, 'empaleuse', cat)).toBe(false);
    expect(hasQuality(w, 'percutante', cat)).toBe(false);
  });
  it('CHARGÉ → profil normal inchangé (même référence)', () => {
    const w = lance();
    expect(effectiveWeapon(w, { charged: true }, cat)).toBe(w);
    expect(effectiveWeaponDamage(w, { bf: 4, passif: 0 }, cat)).toBe(10); // BF4 + 6
  });
  it("la règle ne vise QUE les lances : Marteau à bec-de-corbin (cavalerie, non-lance) inchangé hors charge", () => {
    const marteau: Weapon = { label: 'Marteau à bec-de-corbin', type: 'melee', subType: 'cavalerie', damage: { plusBF: true, flat: 5 }, qualities: [{ id: 'assommante' }] };
    expect(effectiveWeapon(marteau, { charged: false }, cat)).toBe(marteau);
  });
  it('résolution seedée (DR 0) : lance NON chargée = BF+1 (5) ; chargée = BF+6 + Percutante (13)', () => {
    const atk = combatant({ id: 'a', pos: { x: 0, y: 0 } });
    const def = combatant({ id: 'd', camp: 'ennemis', pos: { x: 1, y: 0 }, characteristics: { ...CHARS, 'capacite-de-combat': 5 } });
    // funnel pré-appliqué (ce que `firedWeapon` produit selon `chargedThisTurn`).
    const impro = resolveMelee(atk, def, effectiveWeapon(lance(), { charged: false }, cat), desDe(makeRNG(6)), { defense: 'aucune' }, cat);
    const full = resolveMelee({ ...atk, chargedThisTurn: true } as Combatant, def, effectiveWeapon(lance(), { charged: true }, cat), desDe(makeRNG(6)), { defense: 'aucune' }, cat);
    expect([impro.hit, full.hit]).toEqual([true, true]);
    expect([impro.netSL, full.netSL]).toEqual([0, 0]); // même jet (seed) → DR 0 des deux côtés
    expect(impro.damage).toBe(5);  // BF4 + 1, Inoffensive annule Percutante/Empaleuse
    expect(full.damage).toBe(13);  // BF4 + 6 (=10) + Percutante (3 unités)
  });
});

describe('Fléau sans la Spécialisation : le Test se fait sur la Caractéristique (LDB 62 l.137)', () => {
  it('hasWeaponGroupSkill : la Spé « Corps à corps (Fléau) » est détectée (réutilise acceptableSpecs)', () => {
    const sans = combatant({ skills: [] });
    const avec = combatant({ skills: [{ id: 'corps-a-corps', spec: 'fleau', advances: 10 } as any] });
    expect(hasWeaponGroupSkill(sans, fleau(), 'melee', cat)).toBe(false);
    expect(hasWeaponGroupSkill(avec, fleau(), 'melee', cat)).toBe(true);
  });
  it("NON-RÉGRESSION (juge adversarial) : une AUTRE Spé possédée (Épées) ne doit PAS se substituer — combatValue = Caractéristique BRUTE, pas base+avances d'Épées (LDB 62 l.137)", () => {
    // Perso avec Corps à corps (Épées)+20, AUCUNE Spé Fléau : maniant un Fléau sans sa Spé, le Test
    // se fait sur la Caractéristique SEULE — jamais gonflé par les avances d'un AUTRE Groupe.
    const c = combatant({ skills: [{ id: 'corps-a-corps', spec: 'epees', advances: 20 } as any] });
    expect(combatValue(c, 'melee', fleau(), cat)).toBe(c.characteristics['capacite-de-combat']); // 55, PAS 55+20=75
  });
});

describe('43.1a — une arme à deux mains d’un Groupe `uneMainMonte` se tient à une main monté (LDB 62 l.141 ; CRB 086 l.23)', () => {
  const sous5e = (): Catalogue => composer(bibliothequeDe(cat), { regles: {}, coeur: '5e' });
  it.each([['4e', () => cat], ['5e', sous5e]] as const)('sous %s : deux mains à pied, une monté, que l’arme dise son Groupe par `subType` ou par `weaponGroup`', (_coeur, catalogue) => {
    const c = catalogue();
    for (const it of [{ subType: 'cavalerie', hands: 2 as const }, { weaponGroup: 'cavalerie', hands: 2 as const }]) {
      expect(weaponHands(it, undefined, c)).toBe(2);
      expect(weaponHands(it, { mounted: false }, c)).toBe(2);
      expect(weaponHands(it, { mounted: true }, c)).toBe(1);
    }
  });
  it('un Groupe sans le marqueur garde ses deux mains monté ; une arme de Cavalerie à une main reste à une main', () => {
    expect(weaponHands({ subType: 'deux-mains', hands: 2 }, { mounted: true }, cat)).toBe(2);
    expect(weaponHands({ subType: 'cavalerie', hands: 1 }, { mounted: false }, cat)).toBe(1);
  });
  it('recomputeLoadout : Marteau à bec-de-corbin dérive 2 mains à pied, 1 main monté', () => {
    const marteau = objet('marteau-a-bec-de-corbin');
    const onFoot = combatant({ items: [{ ...marteau, equipped: true }] });
    recomputeLoadout(onFoot, cat);
    expect(onFoot.weapons.find((w) => w.label.includes('bec-de-corbin'))?.hands).toBe(2);
    const mounted = combatant({ mountId: 'horse', items: [{ ...marteau, equipped: true }] });
    recomputeLoadout(mounted, cat);
    expect(mounted.weapons.find((w) => w.label.includes('bec-de-corbin'))?.hands).toBe(1);
  });
});

/** AA 53 l.9 ; AA 53 l.11 */
const cac = (spec: string, advances: number): SkillInstance => ({ id: 'corps-a-corps', characteristic: 'capacite-de-combat', spec, advances });
/** Qualités de `w` maniée par `c` (`maniementRetenu` aux mains qui la tiennent), Groupe compris. */
const qualitesManiees = (c: Combatant, w: Weapon, catalogue: Catalogue) =>
  resolveQualities(effectiveWeapon(w, { maniement: maniementRetenu(c, w, w.hands, catalogue) }, catalogue), catalogue).map((q) => q.id).sort();

describe('Arme de Cavalerie maniée à pied : Groupe de Corps à corps et Atouts du maniement', () => {
  const sabre = (): Weapon => arme('sabre');
  const marteau = (): Weapon => arme('marteau-a-bec-de-corbin');
  const taillade = (c: Combatant, w: Weapon) =>
    effectiveWeapon(w, { maniement: maniementRetenu(c, w, w.hands, cat) }, cat).qualities.find((q) => q.id === 'taillade')?.value;

  it('sabre à pied avec Corps à Corps (Base) : Test de Base, Taillade (2A)', () => {
    const c = combatant({ skills: [cac('base', 10)] });
    expect(attackTestOf(c, sabre(), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'base' } });
    expect(combatValue(c, 'melee', sabre(), cat)).toBe(65);
    expect(taillade(c, sabre())).toBe(2);
  });

  it('sabre à pied avec Corps à Corps (Escrime) : Test d’Escrime, Taillade (1A)', () => {
    const c = combatant({ skills: [cac('escrime', 10)] });
    expect(attackTestOf(c, sabre(), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'escrime' } });
    expect(combatValue(c, 'melee', sabre(), cat)).toBe(65);
    expect(taillade(c, sabre())).toBe(1);
  });

  it('sabre monté : Test de Cavalerie, Taillade (1A), aucun maniement à pied', () => {
    const c = combatant({ mountId: 'cheval', skills: [cac('cavalerie', 10), cac('base', 20)] });
    expect(maniementRetenu(c, sabre(), undefined, cat)).toBeUndefined();
    expect(attackTestOf(c, sabre(), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'cavalerie' } });
    expect(combatValue(c, 'melee', sabre(), cat)).toBe(65);
    expect(taillade(c, sabre())).toBe(1);
  });

  it('à pied avec la seule Spé de Cavalerie : Test de Cavalerie, Taillade (1A)', () => {
    const c = combatant({ skills: [cac('cavalerie', 10)] });
    expect(maniementRetenu(c, sabre(), undefined, cat)).toBeUndefined();
    expect(attackTestOf(c, sabre(), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'cavalerie' } });
    expect(combatValue(c, 'melee', sabre(), cat)).toBe(65);
    expect(taillade(c, sabre())).toBe(1);
  });

  it('à pied sans aucune de ces Spés : Caractéristique brute', () => {
    const c = combatant({ skills: [cac('armes-d-hast', 10)] });
    expect(combatValue(c, 'melee', sabre(), cat)).toBe(55);
    expect(hasWeaponGroupSkill(c, sabre(), 'melee', cat)).toBe(false);
  });

  it.each([
    ['Base plus haute', [cac('base', 20), cac('escrime', 10), cac('cavalerie', 5)], 'base', 2],
    ['Escrime plus haute', [cac('base', 10), cac('escrime', 20)], 'escrime', 1],
    ['Cavalerie plus haute', [cac('base', 10), cac('cavalerie', 20)], undefined, 1],
    ['Base et Escrime à égalité : le maniement qui garde Taillade (1A)', [cac('base', 10), cac('escrime', 10)], 'escrime', 1],
    ['Base et Cavalerie à égalité : le Groupe de l’arme', [cac('base', 10), cac('cavalerie', 10)], undefined, 1],
  ])('plusieurs Spés à pied, %s', (_cas, skills, groupe, indice) => {
    const c = combatant({ skills });
    expect(maniementRetenu(c, sabre(), undefined, cat)?.groupe).toBe(groupe);
    expect(taillade(c, sabre())).toBe(indice);
  });

  it('marteau à bec-de-corbin : Corps à Corps (Deux mains) à pied, Cavalerie monté', () => {
    const skills = [cac('deux-mains', 10), cac('cavalerie', 5)];
    const aPied = combatant({ skills });
    expect(attackTestOf(aPied, marteau(), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'deux-mains' } });
    expect(combatValue(aPied, 'melee', marteau(), cat)).toBe(65);
    const monte = combatant({ mountId: 'cheval', skills });
    expect(attackTestOf(monte, marteau(), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'cavalerie' } });
    expect(combatValue(monte, 'melee', marteau(), cat)).toBe(60);
  });
});

/** AA 59 l.7 */
describe('Épée bâtarde à une main avec Corps à Corps (Base) : Épuisante et Lente', () => {
  const cat = sous({ 'combat-aa-armement': true });

  const porteur = (skills: SkillInstance[], ids = ['epee-batarde', 'bouclier']): Combatant => {
    const c = combatant({ skills, items: ids.map((id) => ({ ...objet(id, cat), equipped: true })) });
    recomputeLoadout(c, cat);
    return c;
  };
  const batarde = (c: Combatant) => c.weapons.find((w) => w.trappingId === 'epee-batarde')!;
  const tenirLeBouclier = (c: Combatant) => {
    const lo = activeLoadout(c)!;
    loadoutSetSlot(c, lo.id, 'secondaire', c.items!.find((i) => i.trappingId === 'bouclier')!.uid, cat);
    recomputeLoadout(c, cat);
  };

  it('bouclier en main secondaire : Test de Base, une main, Épuisante et Lente acquises', () => {
    const c = porteur([cac('base', 10), cac('deux-mains', 20)]);
    expect(batarde(c).hands).toBe(2);
    expect(setADeuxMains(c, activeLoadout(c)!, cat)).toBe(false);
    tenirLeBouclier(c);
    expect(batarde(c).hands).toBe(1);
    expect(c.weapons.some((w) => w.hand === 'secondaire' && w.trappingId === 'bouclier')).toBe(true);
    expect(attackTestOf(c, batarde(c), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'base' } });
    expect(combatValue(c, 'melee', batarde(c), cat)).toBe(65);
    expect(qualitesManiees(c, batarde(c), cat)).toEqual(['defensive', 'devastatrice', 'epuisante', 'lente']);
  });

  it('main secondaire libre, Deux mains plus haute : Test de Deux mains, sans ces Défauts', () => {
    const c = porteur([cac('base', 10), cac('deux-mains', 20)], ['epee-batarde']);
    expect(batarde(c).hands).toBe(2);
    expect(attackTestOf(c, batarde(c), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'deux-mains' } });
    expect(combatValue(c, 'melee', batarde(c), cat)).toBe(75);
    expect(qualitesManiees(c, batarde(c), cat)).toEqual(['defensive', 'devastatrice']);
  });

  it('Base et Deux mains à égalité, main secondaire libre : le maniement qui garde les qualités', () => {
    const c = porteur([cac('base', 10), cac('deux-mains', 10)], ['epee-batarde']);
    expect(batarde(c).hands).toBe(2);
    expect(attackTestOf(c, batarde(c), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'deux-mains' } });
  });

  it('la seule Spé de Base : à une main, et le set par défaut lui donne le bouclier', () => {
    const c = porteur([cac('base', 10)]);
    expect(batarde(c).hands).toBe(1);
    expect(c.weapons.some((w) => w.hand === 'secondaire' && w.trappingId === 'bouclier')).toBe(true);
    expect(attackTestOf(c, batarde(c), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'base' } });
  });

  it('sans Corps à Corps (Base) : deux mains, la main secondaire est refusée', () => {
    const c = porteur([cac('deux-mains', 10)]);
    expect(setADeuxMains(c, activeLoadout(c)!, cat)).toBe(true);
    activeLoadout(c)!.secondaire = c.items!.find((i) => i.trappingId === 'bouclier')!.uid;
    recomputeLoadout(c, cat);
    expect(batarde(c).hands).toBe(2);
    expect(c.weapons.some((w) => w.hand === 'secondaire')).toBe(false);
    expect(qualitesManiees(c, batarde(c), cat)).toEqual(['defensive', 'devastatrice']);
  });

  it('hors de tout porteur, l’arme de catalogue reste à deux mains et dans son Groupe', () => {
    const w = arme('epee-batarde', cat);
    expect(w.hands).toBe(2);
    expect(maniementRetenu(combatant({ skills: [cac('base', 10)] }), w, w.hands, cat)).toBeUndefined();
  });
});

/** AA 54 l.5 ; AA 57 l.46 */
describe('Arme d’escrime ou main gauche maniée en Corps à Corps (Base)', () => {
  const cat = sous({ 'combat-aa-armement': true });
  
  it.each([
    ['la seule Base : Test de Base, qualités de la rapière', [cac('base', 10)], 'base'],
    ['Escrime : Test d’Escrime', [cac('escrime', 10)], 'escrime'],
    ['Base et Escrime à égalité : Escrime', [cac('base', 10), cac('escrime', 10)], 'escrime'],
  ])('rapière, %s', (_cas, skills, spec) => {
    const c = combatant({ skills });
    expect(attackTestOf(c, arme('rapiere', cat), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec } });
    expect(combatValue(c, 'melee', arme('rapiere', cat), cat)).toBe(65);
    expect(qualitesManiees(c, arme('rapiere', cat), cat)).toEqual(['empaleuse', 'rapide']);
  });

  it('toute arme du Groupe Escrime, sans ligne par arme : le fleuret en Base', () => {
    const c = combatant({ skills: [cac('base', 10)] });
    expect(objet('fleuret', cat).manieAussi).toBeUndefined();
    expect(attackTestOf(c, arme('fleuret', cat), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'base' } });
  });

  it('main gauche sans Parade : Test de Base, Défensive perdue', () => {
    const c = combatant({ skills: [cac('base', 10)] });
    expect(attackTestOf(c, arme('main-gauche', cat), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'base' } });
    expect(qualitesManiees(c, arme('main-gauche', cat), cat)).toEqual([]);
  });

  it('main gauche avec Parade : Test de Parade, Défensive gardée', () => {
    const c = combatant({ skills: [cac('base', 10), cac('parade', 10)] });
    expect(attackTestOf(c, arme('main-gauche', cat), 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec: 'parade' } });
    expect(qualitesManiees(c, arme('main-gauche', cat), cat)).toEqual(['defensive']);
  });
});

/** LDB 62 l.42, l.48, l.55, l.149 ; AA 54 l.5, AA 57 l.46, AA 59 l.7 */
it('sans l’option Aux Armes, Base ne remplace pas Escrime, Parade ou Deux mains', () => {
  const porteur = combatant({ skills: [cac('base', 20)] });
  for (const [id, spec, mains] of [
    ['fleuret', 'escrime', 1],
    ['main-gauche', 'parade', 1],
    ['epee-batarde', 'deux-mains', 2],
  ] as const) {
    const w = weaponFromItem(objet(id), 'main', undefined, undefined, cat);
    expect(w.hands).toBe(mains);
    expect(attackTestOf(porteur, w, 'melee', { cat })).toEqual({ skill: { id: 'corps-a-corps', spec } });
    expect(combatValue(porteur, 'melee', w, cat)).toBe(55);
  }
});
