import { describe, expect, it } from 'vitest';
import { renderWeaponsFromTraits, weaponFromTrait, weaponsFromTraits } from './creatureEquip';
import { armourPhysiqueAt } from './armourBypass';
import { apparencesCandidates, formeResolue } from './items/apparence';
import { emptyArmour } from './items/charge';
import type { TraitInstance } from './statEntry';
import { LOCALISATIONS_DE_COUP } from './types';
import { tableTotale } from '../lib/tableTotale';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue, parserSousCatalogue } from '../data/schemas/catalogue/references';
import { traitInstanceSchema } from '../data/schemas/grammaire/reference';

const source = { book: 'livre-de-base', page: 338 };
const t = (o: TraitInstance): TraitInstance => o;
const forme = 'arbalete';
const cat = catalogueDeTest({
  'apparences.json': [{ id: forme, type: 'apparences', label: 'Forme de la fixture' }],
  'traits.json': [
    { id: 'arme', type: 'traits', label: 'Arme', specsSource: 'weaponsMelee', bfInclus: true, source },
    { id: 'a-distance', type: 'traits', label: 'À distance', specsSource: 'weaponsRanged', source },
    { id: 'armure', type: 'traits', label: 'Armure', parLocalisation: true, source },
    { id: 'morsure', type: 'traits', label: 'Morsure', source },
    { id: 'vol', type: 'traits', label: 'Vol', source },
  ],
  'maneuvers.json': [{
    id: 'arme', type: 'maneuvers', rendu: null, label: 'Arme / griffes de la fixture', kind: 'arme', activation: 'action', coutEnAvantage: 0,
    stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', effects: [], stake: 'Enjeu de la fixture.', source,
  }],
  'qualities.json': ['defensive', 'percutante', 'imprecise'].map<NonNullable<LivreDeTest['qualities.json']>[number]>((id) => ({
    id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de la fixture.', source,
  })),
  'trappings.json': [
    {
      id: 'arc-de-campagne', type: 'trappings', label: 'Arc de campagne', accord: 'masculin', categorie: 'distance',
      subType: null, availability: null, qualities: [], price: null, source,
      damage: { plusBF: true, flat: 3 },
    },
    {
      id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee',
      subType: null, availability: null, qualities: [], price: null, source,
      unarmed: true, damage: { plusBF: true, flat: 0 },
    },
  ],
});

describe('creatureEquip — dérivation traits → armes (source unique de l’armement ennemi/PNJ)', () => {
  it('admet une arme locale dans l’univers déclaré de son trait, et refuse l’autre univers', () => {
    const objet = entreeDe('trappings', 'arc-de-campagne', cat)!;
    const resolveTrapping = (id: string) => entreeDe('trappings', id, cat);
    expect(weaponFromTrait(t({ id: 'a-distance', arg: objet.id, value: 9 }), undefined, resolveTrapping, cat)?.trappingId).toBe(objet.id);
    expect(weaponFromTrait(t({ id: 'arme', arg: objet.id, value: 7 }), undefined, resolveTrapping, cat)?.trappingId).toBeUndefined();
  });

  it('dérive l’arc privé uniquement quand le catalogue déclare le Trait comme arme à distance', () => {
    const arc = entreeDe('trappings', 'arc-de-campagne', cat)!;
    const definition = { id: 'trait-attaque-prive', type: 'traits', label: 'Attaque de la fixture', source } as const;
    const instance = t({ id: definition.id, arg: arc.id, value: 9 });
    const commun = { 'trappings.json': [arc] } satisfies LivreDeTest;
    const a = catalogueDeTest({ ...commun, 'traits.json': [{ ...definition, specsSource: 'weaponsRanged' }] });
    const b = catalogueDeTest({ ...commun, 'traits.json': [definition] });

    expect([a, b, a].map((catalogue) => weaponFromTrait(instance, undefined, undefined, catalogue)?.trappingId))
      .toEqual([arc.id, undefined, arc.id]);
  });

  it('trait « Arme (Épée) +7 » → arme de mêlée nommée', () => {
    const w = weaponFromTrait(t({ id: 'arme', arg: 'Épée', value: 7 }), undefined, undefined, cat);
    expect(w).not.toBeNull();
    expect(w!.label).toBe('Épée');
    expect(w!.type).toBe('melee');
  });

  it('l’arme d’un Trait d’attaque porte les Traits qu’il confère (ZI 31 l.31)', () => {
    expect(weaponFromTrait(t({ id: 'arme', arg: 'Serres', value: 7, confere: [{ id: 'venin', arg: 'difficile' }] }), undefined, undefined, cat)!.traitsConferes).toEqual([{ id: 'venin', arg: 'difficile' }]);
    expect(weaponFromTrait(t({ id: 'arme', arg: 'Serres', value: 7 }), undefined, undefined, cat)!.traitsConferes).toBeUndefined();
  });

  it('trait « Arme » sans type ni Indice → arme de mêlée générique', () => {
    const w = weaponFromTrait(t({ id: 'arme' }), undefined, undefined, cat);
    expect(w?.label).toBe('Arme / griffes de la fixture');
    expect(weaponFromTrait(t({ id: 'arme', value: 7, natural: true }), undefined, undefined, cat)?.label).toBe('Arme / griffes de la fixture');
    expect(w?.type).toBe('melee');
  });

  it('trait « À distance (Arbalète) +9 (60) » → arme à distance nommée', () => {
    const w = weaponFromTrait(t({ id: 'a-distance', arg: 'Arbalète', value: 9, range: 60 }), undefined, undefined, cat);
    expect(w?.label).toBe('Arbalète');
    expect(w?.type).toBe('distance');
  });

  it('trait « À distance » SANS Indice de Dégâts → pas une arme jouable (RAW) → null', () => {
    expect(weaponFromTrait(t({ id: 'a-distance' }), undefined, undefined, cat)).toBeNull();
  });

  it('trait « Arme » d\'arg NATUREL hors catalogue (« Griffes ») → aucun crash, aucune forme de catalogue posée', () => {
    const w = weaponFromTrait(t({ id: 'arme', arg: 'Griffes', value: 5, natural: true }), undefined, undefined, cat);
    expect(w).not.toBeNull();
    expect(w?.label).toBe('Griffes');
    expect(formeResolue(w!, cat)).toBeUndefined();
  });

  it('l’arme générique d’un Trait d’arme porte la forme du Trait, sauf l’attaque naturelle (#5409)', () => {
    const shape = { id: forme } as const;
    expect(formeResolue(weaponFromTrait(t({ id: 'arme', value: 7, shape }), undefined, undefined, cat)!, cat)).toBe(forme);
    expect(formeResolue(weaponFromTrait(t({ id: 'arme', arg: 'Arme de sonde', value: 7, shape }), undefined, undefined, cat)!, cat)).toBe(forme);
    expect(formeResolue(weaponFromTrait(t({ id: 'a-distance', value: 8, range: 50, shape }), undefined, undefined, cat)!, cat)).toBe(forme);
    expect(apparencesCandidates(weaponFromTrait(t({ id: 'arme', arg: 'Griffes de sonde', value: 5, natural: true, shape }), undefined, undefined, cat)!, cat)).toEqual([]);
  });

  it('trait non-armement (ex. Vol) → null', () => {
    expect(weaponFromTrait(t({ id: 'vol' }), undefined, undefined, cat)).toBeNull();
  });

  it('renderWeaponsFromTraits : AUCUNE arme de repli (un PNJ sans trait d’arme reste mains libres)', () => {
    expect(renderWeaponsFromTraits([], undefined, cat)).toHaveLength(0);
    expect(renderWeaponsFromTraits([t({ id: 'arme', arg: 'Hache', value: 6 })], undefined, cat)).toHaveLength(1);
  });

  it('weaponsFromTraits : sans trait d’arme, les Mains nues (LDB 85 l.31, LDB 62 l.28)', () => {
    const fallback = weaponsFromTraits([], undefined, cat);
    expect(fallback).toHaveLength(1);
    expect(fallback[0]).toMatchObject({ builtinId: 'mains-nues', damage: { plusBF: true, flat: 0 } });
    expect(weaponsFromTraits([t({ id: 'arme', arg: 'Hache', value: 6 })], undefined, cat)).toHaveLength(1);
  });
});

describe('PA du Trait Armure identifié par id stable', () => {
  const paDuProfil = (traits: TraitInstance[]) =>
    tableTotale(LOCALISATIONS_DE_COUP, (loc) => armourPhysiqueAt({ armour: emptyArmour(), traits }, loc, cat));

  it('trait « armure » (id stable) value 2 → PA 2 sur toutes les localisations', () => {
    const ap = paDuProfil([t({ id: 'armure', value: 2 })]);
    expect(ap).toEqual({ tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 });
  });

  it('Indice par Localisation → chaque Localisation porte le sien', () => {
    const parLocalisation = { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 1, jambeD: 1 };
    expect(paDuProfil([t({ id: 'armure', parLocalisation })])).toEqual(parLocalisation);
  });

  it('un Aspect n’est pas un Indice : « Armure (Peau) » sans Indice → PA 0', () => {
    expect(paDuProfil([t({ id: 'armure', arg: 'Peau' })])).toEqual({ tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 });
  });

  it('aucun trait armure → PA 0 partout', () => {
    const ap = paDuProfil([t({ id: 'vol', value: 6 })]);
    expect(ap).toEqual({ tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 });
  });
});

describe('matière de l’arme d’un Trait d’arme (LDB 48 l.134 ; LRCC 23 l.245)', () => {
  it('la matière posée sur le Trait passe à l’arme générique ; l’attaque naturelle n’en porte aucune', () => {
    expect(weaponFromTrait(t({ id: 'arme', value: 7, matiere: 'metal' }), undefined, undefined, cat)?.matiere).toBe('metal');
    const naturelle = weaponFromTrait(t({ id: 'arme', value: 6, natural: true }), undefined, undefined, cat);
    expect(naturelle?.natural).toBe(true);
    expect(naturelle?.matiere).toBeUndefined();
  });

  it('la matière s’admet sur un Trait d’arme ou d’armure, et se refuse sur une attaque naturelle ou un Trait sans arme', () => {
    const admis = (x: object) => parserSousCatalogue(traitInstanceSchema, x, cat).success;
    expect(admis({ id: 'arme', value: 7, matiere: 'metal' })).toBe(true);
    expect(admis({ id: 'armure', value: 2, matiere: 'leather' })).toBe(true);
    expect(admis({ id: 'arme', value: 6, natural: true, matiere: 'metal' })).toBe(false);
    expect(admis({ id: 'morsure', value: 6, matiere: 'metal' })).toBe(false);
  });
});

describe('profil d’arme dans le Trait posé', () => {
  it('admet références de qualités et Allonge canoniques sur les Traits d’arme', () => {
    const melee = { id: 'arme', profilDArme: { qualities: [{ id: 'defensive' }], removeQualities: ['percutante'], reach: 'Moyenne' } };
    expect(jugerSousCatalogue(cat, () => traitInstanceSchema.parse(melee))).toEqual(melee);
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'a-distance', profilDArme: { removeQualities: ['imprecise'] } }, cat).success).toBe(true);
    expect(parserSousCatalogue(traitInstanceSchema, { ...melee, id: 'a-distance' }, cat).success).toBe(false);
    expect(parserSousCatalogue(traitInstanceSchema, { ...melee, id: 'morsure' }, cat).success).toBe(false);
    expect(parserSousCatalogue(traitInstanceSchema, { ...melee, profilDArme: { removeQualities: ['Inconnue'] } }, cat).success).toBe(false);
  });
});
