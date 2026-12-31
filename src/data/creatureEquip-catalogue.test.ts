import { tirerLaFourchette } from '../engine/statEntry.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ajusterTraitsDuProfil, weaponFromTrait, renderWeaponsFromTraits } from '../engine/creatureEquip';
import { emptyArmour } from '../engine/items/charge';
import { hydratePoste, mannedPosteWeapon } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { formeResolue } from '../engine/items/apparence';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { armourPhysiqueAt } from '../engine/armourBypass';
import { LOCALISATIONS_DE_COUP } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { effectiveWeaponRange } from '../engine/weaponDamage';
import { rangeBandId } from '../engine/modificateursDAttaque';
import { traitsDuPorteur, type TraitInstance } from '../engine/statEntry';
import { porteurDuProfil, spawnEnemy } from '../noyau/monde/spawn';
import { entreeDe } from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { attackDRAdjust, dangerousNine, qualityDamageStep, resolveQualities } from '../engine/qualities/dispatch';
import { resetRule, setRule } from '../engine/policy';
import { sourceDeLaGraine } from '../noyau/rollSeam';

const t = (o: TraitInstance): TraitInstance => o;

describe('creatureEquip — dérivation traits → armes (source unique de l’armement ennemi/PNJ)', () => {

  it('trait « À distance » d\'arg CATALOGUE (id migré `arbalete`, specsSource weaponsRanged) → hérite forme/qualités/Recharge du trapping', () => {
    const w = weaponFromTrait(t({ id: 'a-distance', arg: 'arbalete', value: 9, range: 60 }), undefined, undefined, catalogueDuProcessus());
    expect(w?.label).toBe('Arbalète'); // libellé du catalogue, jamais l'id brut
    expect(w?.type).toBe('distance');
    expect(w?.trappingId).toBe('arbalete');
    expect(formeResolue(w!, catalogueDuProcessus())).toBe('arbalete'); // #2967
    expect(w?.reload).toBe(1); // Recharge 1 dérivée de la Qualité du trapping (LDB 62 l.331)
  });
});

describe('PA du Trait Armure identifié par id stable', () => {
  const paDuProfil = (traits: TraitInstance[]) =>
    tableTotale(LOCALISATIONS_DE_COUP, (loc) => armourPhysiqueAt({ armour: emptyArmour(), traits }, loc, catalogueDuProcessus()));

  it('Moritz (MCLB 13 l.132) : le Heaume à la Tête, le groupe PLATE ailleurs (LDB 63 l.51-56)', () => {
    const moritz = entreeDe('creatures', 'moritz-valgeir', catalogueDuProcessus())!;
    expect(paDuProfil(traitsDuPorteur(moritz.traits, porteurDuProfil(moritz.id, moritz.char), tirerLaFourchette))).toEqual({ tete: 2, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 });
  });
});

/**
 * PROJECTION UNIQUE `weaponFromItem` (engine/items) : dériver une arme d'une Possession de catalogue se
 * fait par UN seul chemin, quel que soit le canal d'armement — possession de héros (`recomputeLoadout`),
 * dont l'inventaire d'auteur d'un PNJ (#3684), trait de statbloc (`weaponFromTrait`), poste d'artillerie servi
 * (`mannedPosteWeapon`). Une projection qui redeviendrait PARTIELLE (un champ de
 * profil porté par un canal et pas par l'autre) échoue ICI.
 */
describe('armement — la projection catalogue → arme est UNE, quel que soit le canal', () => {
  const chars = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
  const porteur = (items: ItemInstance[], traits: TraitInstance[] = []): Combatant =>
    ({ items, traits, weapons: [], armour: emptyArmour(), characteristics: chars }) as unknown as Combatant;
  /** Canal POSSESSION DE HÉROS : l'objet du catalogue équipé, projeté par `recomputeLoadout`. */
  const parPossession = (trappingId: string): Weapon | undefined => {
    const c = porteur([{ ...itemFromTrappingById(trappingId, idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true }]);
    recomputeLoadout(c, catalogueDuProcessus());
    return c.weapons.find((w) => w.trappingId === trappingId);
  };
  const chef = { characteristics: chars, weapons: [] } as unknown as Combatant;

  it('une Possession de tir : arme COMPLÈTE du catalogue (Dégâts, Portée, Groupe, identité, mains), la cible atteignable', () => {
    const w = parPossession('arc')!;
    expect([w.label, w.type, formeResolue(w, catalogueDuProcessus()), w.damage, w.range, w.subType, w.trappingId, w.hands]).toEqual(['Arc', 'distance', 'arc', { plusBF: true, flat: 3 }, 50, 'arc', 'arc', 2]);
    expect(rangeBandId(10, effectiveWeaponRange(w, undefined, 3)!, 2, {}, {})).not.toBeNull(); // 10 cases = 20 m ≤ 50 m
  });

  it('une Possession de mêlée : type, Dégâts, Allonge du catalogue, `range` null (profil projeté, aucune Portée) ; la Recharge d’une arbalète (LDB 62 l.331)', () => {
    const w = parPossession('hache-d-armes')!;
    expect([w.type, w.damage, w.reach, w.range]).toEqual(['melee', { plusBF: true, flat: 4 }, 'Longue', null]);
    expect(parPossession('arbalete')!.reload).toBe(1);
  });

  it('le profil de mêlée conserve les Atouts de la variante et des possessions, retire ceux du groupe et fixe l’Allonge', () => {
    setRule('combat-aa-armement', true);
    try {
      const objet = itemFromTrappingById('fleuret', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
      objet.equipped = true;
      objet.qualities.push({ id: 'solide', value: 2 });
      const c = porteur([objet], [{ id: 'arme', arg: 'fleuret', value: 9, profilDArme: {
        reach: 'Courte', removeQualities: ['empaleuse'], qualities: [{ id: 'defensive' }],
      } }]);

      ajusterTraitsDuProfil(c, [objet], [], { armureDecriteParLeTrait: false, traitsImprimes: c.traits ?? [] }, catalogueDuProcessus());
      recomputeLoadout(c, catalogueDuProcessus());

      const arme = c.weapons.find((w) => w.uid === objet.uid)!;
      expect(arme).toMatchObject({ reach: 'Courte', damage: { plusBF: false, flat: 9, bfInclus: true } });
      expect(resolveQualities(arme, catalogueDuProcessus()).map((q) => q.instance)).toEqual([
        { id: 'precise' }, { id: 'inoffensive' }, { id: 'rapide' }, { id: 'solide', value: 2 }, { id: 'defensive' },
      ]);
      expect(objet.qualities).toContainEqual({ id: 'solide', value: 2 });
      expect(objet.reach).toBe('Moyenne');
    } finally {
      resetRule('combat-aa-armement');
    }
  });

  it('la Recharge suit l’Indice posé sur l’attaque, sans changer l’entrée du catalogue', () => {
    const arme = weaponFromTrait(t({ id: 'a-distance', arg: 'arbalete', value: 9, profilDArme: {
      qualities: [{ id: 'recharge', value: 2 }],
    } }), undefined, undefined, catalogueDuProcessus())!;
    expect(arme.qualities.filter((q) => q.id === 'recharge')).toEqual([{ id: 'recharge', value: 2 }]);
    expect(arme.reload).toBe(2);
    expect(parPossession('arbalete')!.reload).toBe(1);
  });

  it('une arme de prothèse reçoit le profil du Trait qui désigne la possession', () => {
    const crochet = { ...itemFromTrappingById('crochet', idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true };
    const c = porteur([crochet], [{ id: 'arme', arg: 'crochet', value: 8, profilDArme: {
      qualities: [{ id: 'defensive' }],
    } }]);
    ajusterTraitsDuProfil(c, [crochet], [], { armureDecriteParLeTrait: false, traitsImprimes: c.traits ?? [] }, catalogueDuProcessus());
    recomputeLoadout(c, catalogueDuProcessus());
    const arme = c.weapons.find((w) => w.derivedFromItem === crochet.uid)!;
    expect(arme).toMatchObject({ reach: 'Très courte', damage: { plusBF: false, flat: 8, bfInclus: true } });
    expect(resolveQualities(arme, catalogueDuProcessus()).map((q) => q.id)).toEqual(['defensive']);
    expect(crochet.derivedWeapon?.qualities).toEqual([]);
  });

  it('arme de catalogue à `onHitEffects` (Arc d’empathie sanglante) : la possession (héros ou inventaire de PNJ) et le trait de statbloc la portent', () => {
    const canaux = [
      parPossession('arc-d-empathie-sanglante')!,
      weaponFromTrait(t({ id: 'a-distance', arg: 'arc-d-empathie-sanglante', value: 9 }), undefined, undefined, catalogueDuProcessus())!,
    ];
    for (const w of canaux) {
      expect(w.onHitEffects).toHaveLength(1);
      expect(w.trappingId).toBe('arc-d-empathie-sanglante'); // identité STABLE (weaponIdentity) → source des onHitEffects
      expect(w.subType).toBe('arc');
      expect(w.hands).toBe(2);
    }
  });

  it('la fiche du Canon à flammes nain fournit le profil du poste servi (ADE II 29 l.124-144, l.161)', () => {
    const trappingId = 'canon-a-flammes-nain-ade2';
    const arme = mannedPosteWeapon(chef, hydratePoste({ engin: { id: trappingId }, side: 'tribord' }, 'poste-de-test', catalogueDuProcessus()), catalogueDuProcessus());
    expect(arme).toMatchObject({ trappingId, minRangeBand: 'courte', weaponGroup: 'machine-de-guerre', reload: 3 });
    expect(arme?.onHitEffects).toHaveLength(1);
    expect(weaponFromTrait(t({ id: 'a-distance', arg: trappingId, value: 12 }), undefined, undefined, catalogueDuProcessus())?.trappingId).toBeUndefined();
    expect(parPossession(trappingId)).toBeUndefined();
  });

  it('arme de JET (`range: {bf}`, LDB 62) : la SPEC traverse le constructeur d’arme, sans être reposée après coup', () => {
    const canaux = [
      parPossession('javelot')!,
      weaponFromTrait(t({ id: 'a-distance', arg: 'javelot', value: 5 }), undefined, undefined, catalogueDuProcessus())!,
    ];
    for (const w of canaux) {
      expect(w.range).toEqual({ bf: 3 });
      expect(effectiveWeaponRange(w, undefined, 4)).toBe(12); // résolue au BF du porteur → arme réellement jouable en tir
    }
  });

  it('Lasso : Dégâts « – » (LDB 62 l.76) — portés par la projection UNIQUE, jamais redéclarés par un canal', () => {
    expect(parPossession('lasso')!.damage).toEqual({ aucun: true });
    // Canal TRAIT : l'Indice IMPRIMÉ du statbloc prime (LDB 85 l.9) — il n'y a rien à replier.
    expect(weaponFromTrait(t({ id: 'a-distance', arg: 'lasso', value: 4 }), undefined, undefined, catalogueDuProcessus())!.damage).toEqual({ plusBF: false, flat: 4 });
  });

  it('Taille PRÉVUE d’une arme ogre (`sizeFor`, ADE II 12 l.104-108) : héritée par le canal TRAIT — un statbloc à massue ogre porte la même arme que la possession', () => {
    expect(weaponFromTrait(t({ id: 'arme', arg: 'massue-ogre', value: 7 }), undefined, undefined, catalogueDuProcessus())!.sizeFor).toBe('grande');
    expect(parPossession('massue-ogre')!.sizeFor).toBe('grande');
  });
});

describe('statblocs armés au catalogue : Atouts/Allonge du catalogue, Dégâts et Portée du statbloc (LDB 85 l.9)', () => {
  const armesDe = (id: string): Weapon[] => {
    const c = entreeDe('creatures', id, catalogueDuProcessus())!;
    return renderWeaponsFromTraits(traitsDuPorteur(c.traits, porteurDuProfil(c.id, c.char), tirerLaFourchette), undefined, catalogueDuProcessus());
  };

  it('Vrisk Gratte-le-fer « Arme (Épée) +12 » : une Arme simple (LDB 62 l.125 ; MDG 95 l.29)', () => {
    const w = armesDe('vrisk-gratte-le-fer').find((a) => a.trappingId === 'arme-simple')!;
    expect([w.type, w.reach, w.qualities, w.damage]).toEqual(['melee', 'Moyenne', [], { plusBF: false, flat: 12, bfInclus: true }]);
  });

  it('le technomage tire au pistolet +9 (20) sans Dangereuse (ZI 44 l.67, l.83, l.85)', () => {
    const c = spawnEnemy({ ref: 'technomage-du-clan-skryre' }, 'technomage', undefined, sourceDeLaGraine);
    const distance = c.weapons.filter((a) => a.type === 'distance');
    expect(distance).toHaveLength(2);
    const pistolet = distance.find((a) => a.trappingId === 'pistolet-a-malepierre')!;
    expect(pistolet).toMatchObject({ damage: { plusBF: false, flat: 9 }, range: 20, reload: 1, onHitEffects: [expect.any(Object)] });
    expect(resolveQualities(pistolet, catalogueDuProcessus()).map((q) => q.id)).toEqual([
      'pistolet', 'a-poudre-noire', 'devastatrice', 'empaleuse', 'perforante', 'recharge',
    ]);
    expect(dangerousNine(pistolet, 91, false, catalogueDuProcessus())).toBe(false);
    expect(dangerousNine(weaponFromTrait(t({ id: 'a-distance', arg: 'pistolet-a-malepierre', value: 9 }), undefined, undefined, catalogueDuProcessus())!, 91, false, catalogueDuProcessus())).toBe(true);
  });

  it('le prototype ne subit pas Imprécise au canon et joue les deux Atouts de son poing (ZI 44 l.59, l.99-103)', () => {
    const c = spawnEnemy({ ref: 'prototype-du-clan-skryre' }, 'prototype', undefined, sourceDeLaGraine);
    const canon = c.weapons.find((a) => a.trappingId === 'canon-ratling')!;
    expect(canon).toMatchObject({ damage: { plusBF: false, flat: 11 }, range: 40, onHitEffects: [expect.any(Object)] });
    expect(resolveQualities(canon, catalogueDuProcessus()).map((q) => q.id)).toEqual([
      'a-poudre-noire', 'empaleuse', 'a-explosion', 'perforante', 'dangereuse', 'arme-d-equipe', 'devastatrice',
    ]);
    expect(attackDRAdjust(canon, true, catalogueDuProcessus())).toBe(0);
    expect(attackDRAdjust(weaponFromTrait(t({ id: 'a-distance', arg: 'canon-ratling', value: 11 }), undefined, undefined, catalogueDuProcessus())!, true, catalogueDuProcessus())).toBe(-1);

    const poing = c.weapons.find((w) => w.type === 'melee')!;
    expect(poing).toMatchObject({ label: 'Poing à pistons', sizeless: true, damage: { plusBF: false, flat: 12, bfInclus: true } });
    expect(poing.trappingId).toBeUndefined();
    const qualites = resolveQualities(poing, catalogueDuProcessus());
    expect(qualites.map((q) => q.id)).toEqual(['assommante', 'percutante']);
    expect(qualites[0].data?.effects).toContainEqual(expect.objectContaining({ trigger: 'onHit' }));
    expect(qualityDamageStep(poing, { effDR: 2, units: 4 }, undefined, catalogueDuProcessus())).toEqual({ dmgDR: 2, bonus: 4 });
  });
});
