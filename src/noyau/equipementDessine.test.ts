import { describe, expect, it } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import type { TraitPose } from '../data/schemas/grammaire/reference';
import { RACINE_D_APPARENCE } from '../data/schemas/grammaire/sousListes';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { renderWeaponsFromTraits } from '../engine/creatureEquip';
import { buildWeapon } from '../engine/items/arme';
import type { TraitList } from '../engine/statEntry';
import { armeDeDessin, armesDEntite, armesDuCombattant } from './equipementDessine';

const source = { book: 'livre-de-base', page: 338 };
const racines: NonNullable<LivreDeTest['apparences.json']> = [
  { id: 'lame-privee', type: 'apparences', label: 'Lame privée' },
  { id: 'hampe-privee', type: 'apparences', label: 'Hampe privée' },
];
const catalogueDesRacines = catalogueDeTest({ 'apparences.json': racines });
const [lame, hampe] = jugerSousCatalogue(catalogueDesRacines, () => {
  const idDeRacine = idDe('apparence', RACINE_D_APPARENCE);
  return [idDeRacine.parse('lame-privee'), idDeRacine.parse('hampe-privee')] as const;
});
const VARIANTE = 'forme-privee';
const OBJET = 'objet-prive';
const instrument: NonNullable<LivreDeTest['trappings.json']>[number] = {
  id: OBJET, type: 'trappings', label: 'Objet privé', accord: 'masculin', source, categorie: 'melee',
  subType: null, availability: null, price: null, qualities: [],
  damage: { plusBF: true, flat: 4 }, shape: { id: lame }, formChoices: [lame],
};
const livre = (racine: typeof lame) => catalogueDeTest({
  'trappings.json': [instrument, { ...instrument, id: 'autre-objet-prive' }],
  'traits.json': [{ id: 'arme', type: 'traits', label: 'Arme', specsSource: 'weaponsMelee', bfInclus: true, source }],
  'apparences.json': [...racines, { id: VARIANTE, type: 'apparences', label: 'Forme privée', shape: { id: racine } }],
});
const a = livre(lame);
const b = livre(hampe);
const objetsDe = (cat: Catalogue) => (id: string) => entreeDe('trappings', id, cat);

describe('armesDEntite — Indice formulé lu sur le profil du statbloc (Middenheim 39 l.18)', () => {
  const traits: TraitPose[] = [{ id: 'arme', value: { sum: [{ bonusOf: 'force' }, 4] }, arg: 'Épée' }];

  it('le statbloc d’éditeur porte la Force qui résout « BF +4 »', () => {
    expect(armesDEntite(objetsDe(a), undefined, { traits, char: { force: 40 } }, a)[0].damage).toEqual({ plusBF: false, flat: 8, bfInclus: true }); // LDB 85 l.35
  });

  it('sans profil, le statbloc d’éditeur lit une Force nulle', () => {
    expect(armesDEntite(objetsDe(a), undefined, { traits }, a)[0].damage).toEqual({ plusBF: false, flat: 4, bfInclus: true });
  });
});

describe('armes dessinées — mains et candidats (#2948)', () => {
  it('publie la main explicite et la prise graphique des armes sans loadout', () => {
    const arme = { uid: 'arme', label: 'Arme', damage: { plusBF: false as const, flat: 4 } };
    expect(armeDeDessin(buildWeapon({ ...arme, hand: 'secondaire' }), {}, a).hand).toBe('secondaire');
    expect(armeDeDessin(buildWeapon(arme), {}, a).hand).toBe('main');
    expect(armeDeDessin(buildWeapon({ ...arme, shield: true }), {}, a).hand).toBe('secondaire');
    const deuxMains = armeDeDessin(buildWeapon({ ...arme, hands: 2 }), {}, a);
    expect([deuxMains.hand, deuxMains.hands]).toEqual(['main', 2]);
  });

  it('répartit deux armes de statbloc sans main entre les mains libres, sans écrire leurs mains', () => {
    const traits: TraitList = [{ id: 'arme', arg: OBJET, value: 7 }, { id: 'arme', arg: 'autre-objet-prive', value: 4 }];
    const armes = renderWeaponsFromTraits(traits, undefined, a);
    const avant = structuredClone(armes);
    expect(armesDuCombattant(combattantDeTest({ weapons: armes }), a).tenues.map((t) => t.hand)).toEqual(['main', 'secondaire']);
    expect(armes).toEqual(avant);
  });

  it('dessine la variante privée du catalogue qui l’attache à la racine de l’arme', () => {
    const candidats = (cat: Catalogue) => {
      const [arme] = armesDEntite(objetsDe(cat), undefined, {
        inventaire: { [OBJET]: false },
        apparencesObjets: { [OBJET]: { id: VARIANTE } },
      }, cat);
      expect(arme?.trappingId).toBe(OBJET);
      return armeDeDessin(arme, {}, cat).candidats;
    };

    expect(candidats(a)).toEqual([VARIANTE, lame]);
    expect(candidats(b)).toEqual([lame]);
    expect(candidats(a)).toEqual([VARIANTE, lame]);
  });
});
