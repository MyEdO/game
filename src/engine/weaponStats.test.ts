import { describe, it, expect } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { TriggeredEffect } from './flowCore';
import type { ItemInstance, Weapon } from './types';
import { weaponStatParts, profilDArme, degatsConditionnels, rangeSpecLabel, ammoRangeModLabel, conditionalDamageNote } from './weaponStats';

const catVide = catalogueDeTest({});
const idQualiteStructures = idDeFixtureSousCatalogue('quality', 'test-structures', undefined, catVide);
const item = (o: Partial<ItemInstance>): ItemInstance =>
  ({ uid: 'u', label: 'x', kind: 'melee', qualities: [], enc: 0, equipped: false, ...o }) as ItemInstance;

/** Le texte du profil de `it` pour un porteur de BF `bf`. */
const texte = (it: ItemInstance | Weapon, bf: number): string[] => weaponStatParts(profilDArme(it, { bf, passif: 0 }, catVide));

describe('profilDArme (le profil mécanique d’une arme pour son porteur, en données)', () => {
  it('mêlée : formule et total au BF, Allonge, sans Portée', () => {
    expect(profilDArme(item({ damage: { plusBF: true, flat: 4 }, reach: 'Longue' }), { bf: 3, passif: 0 }, catVide))
      .toEqual({ degats: { formule: { plusBF: true, flat: 4 }, total: 7 }, portee: null, allonge: 'Longue', conditionnels: [] });
  });

  it('distance : la Portée en mètres, l’Allonge nulle (LDB 62)', () => {
    expect(profilDArme(item({ kind: 'distance', damage: { plusBF: true, flat: 3 }, range: 50, reach: 'Moyenne' }), { bf: 4, passif: 0 }, catVide))
      .toEqual({ degats: { formule: { plusBF: true, flat: 3 }, total: 7 }, portee: 50, allonge: null, conditionnels: [] });
  });

  it('arme de jet : Portée résolue au BF (spec {bf} → BF×N)', () => {
    expect(profilDArme(item({ kind: 'distance', damage: { plusBF: true, flat: 0, bare: true }, range: { bf: 3 } }), { bf: 4, passif: 0 }, catVide).portee).toBe(12);
    expect(profilDArme(item({ kind: 'distance', damage: { literal: 'Spécial' }, range: { bf: 3 } }), { bf: 2, passif: 0 }, catVide).portee).toBe(6);
  });

  it('Dégâts littéraux : total 0 ; sans Dégâts : `degats` nul', () => {
    expect(profilDArme(item({ damage: { literal: 'Spécial' } }), { bf: 3, passif: 0 }, catVide).degats).toEqual({ formule: { literal: 'Spécial' }, total: 0 });
    expect(profilDArme(item({ damage: undefined, reach: 'Courte' }), { bf: 3, passif: 0 }, catVide).degats).toBeNull();
  });
});

describe('weaponStatParts (le profil d’une arme en texte)', () => {
  it('mêlée : « Dégâts +BF+4 (7) · Allonge Longue »', () => {
    expect(texte(item({ damage: { plusBF: true, flat: 4 }, reach: 'Longue' }), 3)).toEqual(['Dégâts +BF+4 (7)', 'Allonge Longue']);
  });

  it('distance : Portée en mètres, pas d’Allonge (range prime)', () => {
    expect(texte(item({ kind: 'distance', damage: { plusBF: true, flat: 3 }, range: 50 }), 4)).toEqual(['Dégâts +BF+3 (7)', 'Portée 50 m']);
  });

  it('Dégâts plats sans BF (« +9 ») : total = la valeur fixe', () => {
    expect(texte(item({ damage: { plusBF: false, flat: 9 } }), 5)).toEqual(['Dégâts +9']);
  });

  it('Dégâts littéraux (« Spécial ») : total 0', () => {
    expect(texte(item({ damage: { literal: 'Spécial' }, reach: 'Moyenne' }), 3)).toEqual(['Dégâts Spécial (0)', 'Allonge Moyenne']);
  });

  it('sans Dégâts : seule l’Allonge sort', () => {
    expect(texte(item({ damage: undefined, reach: 'Courte' }), 3)).toEqual(['Allonge Courte']);
  });

  it('accepte un Weapon dérivé (armes EN MAIN)', () => {
    const w: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [] };
    expect(texte(w, 3)).toEqual(['Dégâts +BF+4 (7)', 'Allonge Moyenne']);
  });

  it('arme de JET : Portée RÉSOLUE en mètres avec le BF', () => {
    expect(texte(item({ kind: 'distance', damage: { plusBF: true, flat: 0, bare: true }, range: { bf: 3 } }), 4)).toEqual(['Dégâts +BF (4)', 'Portée 12 m']);
    expect(texte(item({ kind: 'distance', damage: { literal: 'Spécial' }, range: { bf: 3 } }), 2)).toEqual(['Dégâts Spécial (0)', 'Portée 6 m']);
  });
});

const qualite = {
  type: 'qualities', polarite: 'atout', subType: 'arme', desc: 'Qualité de test.',
  source: { book: 'livre-de-base', page: 294 },
} as const;
const belier = { qualities: [{ id: 'test-portes' }, { id: idQualiteStructures }], damage: { plusBF: true, flat: 10 } };
const armeDeSiege = { qualities: [{ id: idQualiteStructures }], damage: { plusBF: false, flat: 20 } };
const catalogueDArmement = (flat: number, siege: boolean) => catalogueDeTest({
  'qualities.json': [
    { ...qualite, id: 'solide', label: 'Solide', subType: 'objet', indice: { label: 'Indice' }, capabilities: { encaisse: true } },
    { ...qualite, id: 'test-portes', label: 'Portes', capabilities: { ram: true } },
    { ...qualite, id: idQualiteStructures, label: 'Structures', capabilities: siege ? { siege: true } : {} },
  ],
  'weaponGroups.json': [{
    id: 'test-engins', type: 'weaponGroups', label: 'Engins', kind: 'weapon', combat: 'melee',
    source: qualite.source, qualities: siege ? [{ id: 'solide', value: 2 }, { id: idQualiteStructures }] : [],
  }],
  'trappings.json': [{
    id: 'arme-improvisee', type: 'trappings', categorie: 'melee', label: 'Repli', accord: 'masculin', subType: { id: 'base' },
    damage: { plusBF: true, flat }, qualities: [], improvised: true, reach: 'Variable', enc: 'Variable',
    source: qualite.source, availability: null, price: null,
  }],
});
const catA = catalogueDArmement(3, true);
const catB = catalogueDArmement(7, false);

const effetALaTouche: TriggeredEffect = {
  trigger: 'onHit', on: 'victime',
  flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } }] },
};

describe('degatsConditionnels — dégâts conditionnels des qualités', () => {
  it('résout les capacités et le repli du même bélier dans chaque catalogue', () => {
    const conditionsA = [{ genre: 'belier', repli: { plusBF: true, flat: 3 } }, { genre: 'siege', mult: 2 }];
    expect(degatsConditionnels(belier, catA)).toEqual(conditionsA);
    expect(degatsConditionnels(belier, catB)).toEqual([{ genre: 'belier', repli: { plusBF: true, flat: 7 } }]);
    expect(degatsConditionnels(belier, catA)).toEqual(conditionsA);
  });

  it('sans dégâts imprimés mais effet À LA TOUCHE : `aLaTouche` ; sans l’un ni l’autre : aucune', () => {
    expect(degatsConditionnels({ qualities: [], damage: null, onHitEffects: [effetALaTouche] }, catVide)).toEqual([{ genre: 'aLaTouche' }]);
    expect(degatsConditionnels({ qualities: [], damage: null }, catVide)).toEqual([]);
  });
  it('une condition de qualité exclut `aLaTouche`', () => {
    expect(degatsConditionnels({ ...armeDeSiege, damage: null, onHitEffects: [effetALaTouche] }, catA)).toEqual([{ genre: 'siege', mult: 2 }]);
  });
});

describe('conditionalDamageNote — la note des dégâts conditionnels', () => {
  it('affiche le repli et le multiplicateur du catalogue reçu', () => {
    const noteA = 'contre une porte uniquement — sinon Arme improvisée (+BF+3) · ×2 contre une structure';
    expect(conditionalDamageNote(belier, catA)).toBe(noteA);
    expect(conditionalDamageNote(belier, catB)).toBe('contre une porte uniquement — sinon Arme improvisée (+BF+7)');
    expect(conditionalDamageNote(belier, catA)).toBe(noteA);
  });

  it('Atout Siège seul : uniquement la note ×2', () => {
    expect(conditionalDamageNote(armeDeSiege, catA)).toBe('×2 contre une structure');
  });

  it('aucune note sans capacité conditionnelle ni profil de repli au catalogue', () => {
    expect(conditionalDamageNote(belier, catVide)).toBeNull();
  });

  it('sans dégâts imprimés mais effet À LA TOUCHE : badge générique', () => {
    expect(conditionalDamageNote({ qualities: [], damage: null, onHitEffects: [effetALaTouche] }, catVide)).toBe('Dégâts conditionnels — voir Effets');
  });

  it('sans dégâts ET sans effet à la touche (ex. armure/munition) : aucune note', () => {
    expect(conditionalDamageNote({ qualities: [], damage: null }, catVide)).toBeNull();
  });
});

describe('weaponStatParts — reporte la note conditionnelle EN PARTIE SUPPLÉMENTAIRE (#135)', () => {
  it('résout le total, l’allonge et les dégâts conditionnels du même bélier dans chaque catalogue', () => {
    const arme: Weapon = {
      label: 'Bélier', type: 'melee', damage: { plusBF: true, flat: 10 }, reach: 'Moyenne',
      qualities: [{ id: 'test-portes' }], weaponGroup: 'test-engins', damageTaken: 3,
    };
    const force = { bf: 4, passif: 0 };
    const profilA = [
      'Dégâts +BF+10 (13)', 'Allonge Moyenne',
      'contre une porte uniquement — sinon Arme improvisée (+BF+3) · ×2 contre une structure',
    ];
    expect(weaponStatParts(profilDArme(arme, force, catA))).toEqual(profilA);
    expect(weaponStatParts(profilDArme(arme, force, catB))).toEqual([
      'Dégâts +BF+10 (11)', 'Allonge Moyenne', 'contre une porte uniquement — sinon Arme improvisée (+BF+7)',
    ]);
    expect(weaponStatParts(profilDArme(arme, force, catA))).toEqual(profilA);
    expect(profilDArme({ ...arme, removedTypes: ['atout'] }, force, catA).conditionnels).toEqual([]);
    expect(profilDArme({ ...arme, removedQualities: [idQualiteStructures] }, force, catA).conditionnels)
      .toEqual([{ genre: 'belier', repli: { plusBF: true, flat: 3 } }]);
  });
});

describe('rangeSpecLabel (catalogue : formule sans BF de porteur)', () => {
  it('number → « N m » ; {bf} → « BF×k m » ; null → null', () => {
    expect(rangeSpecLabel(50)).toBe('50 m');
    expect(rangeSpecLabel({ bf: 3 })).toBe('BF×3 m');
    expect(rangeSpecLabel(null)).toBeNull();
    expect(rangeSpecLabel(undefined)).toBeNull();
  });
});

describe('ammoRangeModLabel (modificateur de Portée d’une munition)', () => {
  it('{mult} → « ×½ »/« ×¼ » ; {add} → « +50 m »/« −10 m » ; null → null', () => {
    expect(ammoRangeModLabel({ facteur: 0.5 })).toBe('×½');
    expect(ammoRangeModLabel({ facteur: 0.25 })).toBe('×¼');
    expect(ammoRangeModLabel({ add: 50 })).toBe('+50 m');
    expect(ammoRangeModLabel({ add: -10 })).toBe('−10 m');
    expect(ammoRangeModLabel(null)).toBeNull();
  });
});
