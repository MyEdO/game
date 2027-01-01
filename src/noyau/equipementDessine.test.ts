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
import type { Combatant, Weapon } from '../engine/types';
import { apparencesCandidates } from '../engine/items/apparence';
import { armesDEntite, armesDuCombattant } from './equipementDessine';
import { mainsDesArmes } from '../engine/items/armesDuPorteur';

const source = { book: 'livre-de-base', page: 338 };
const racines: NonNullable<LivreDeTest['apparences.json']> = [
  { id: 'lame-privee', type: 'apparences', label: 'Lame privée' },
  { id: 'hampe-privee', type: 'apparences', label: 'Hampe privée' },
  { id: 'masse-privee', type: 'apparences', label: 'Masse privée', maniement: 'lourde2m' },
];
const catalogueDesRacines = catalogueDeTest({ 'apparences.json': racines });
const [lame, hampe, masse] = jugerSousCatalogue(catalogueDesRacines, () => {
  const idDeRacine = idDe('apparence', RACINE_D_APPARENCE);
  return [idDeRacine.parse('lame-privee'), idDeRacine.parse('hampe-privee'), idDeRacine.parse('masse-privee')] as const;
});
const VARIANTE = 'forme-privee';
const OBJET = 'objet-prive';
const DEUX_ARMES = 'deux-armes-prive';
const instrument: NonNullable<LivreDeTest['trappings.json']>[number] = {
  id: OBJET, type: 'trappings', label: 'Objet privé', accord: 'masculin', source, categorie: 'melee',
  subType: null, availability: null, price: null, qualities: [],
  damage: { plusBF: true, flat: 4 }, shape: { id: lame }, formChoices: [lame],
};
const livre = (racine: typeof lame) => catalogueDeTest({
  'trappings.json': [instrument, { ...instrument, id: 'autre-objet-prive' }],
  'talents.json': [{ id: DEUX_ARMES, type: 'talents', label: 'Deux armes', max: 1, combat: { attackModes: ['dual-wield'] }, source }],
  'traits.json': [{ id: 'arme', type: 'traits', label: 'Arme', specsSource: 'weaponsMelee', bfInclus: true, source }],
  'apparences.json': [...racines, { id: VARIANTE, type: 'apparences', label: 'Forme privée', shape: { id: racine } }],
});
const a = livre(lame);
const b = livre(hampe);
const objetsDe = (cat: Catalogue) => (id: string) => entreeDe('trappings', id, cat);

describe('armesDEntite — Indice formulé lu sur le profil du statbloc (MCLB 39 l.18)', () => {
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
    expect(mainsDesArmes([buildWeapon({ ...arme, hand: 'secondaire' })], {}, a).tenues[0].hand).toBe('secondaire');
    expect(mainsDesArmes([buildWeapon(arme)], {}, a).tenues[0].hand).toBe('main');
    expect(mainsDesArmes([buildWeapon({ ...arme, shield: true })], {}, a).tenues[0].hand).toBe('secondaire');
    const [deuxMains] = mainsDesArmes([buildWeapon({ ...arme, hands: 2 })], {}, a).tenues;
    expect([deuxMains.hand, deuxMains.mains]).toEqual(['main', 2]);
  });

  it('une seconde arme de statbloc sans main ne se tient qu’avec l’usage de ses deux armes, et sa main ne s’écrit pas', () => {
    const traits: TraitList = [{ id: 'arme', arg: OBJET, value: 7 }, { id: 'arme', arg: 'autre-objet-prive', value: 4 }];
    const armes = renderWeaponsFromTraits(traits, undefined, a);
    const avant = structuredClone(armes);
    const mains = (talents: Combatant['talents']) => {
      const { tenues, rangees } = armesDuCombattant(combattantDeTest({ weapons: armes, talents }), a);
      return [tenues.map((t) => t.hand), rangees.length];
    };
    expect(mains([])).toEqual([['main'], 1]);
    expect(mains([{ talentId: DEUX_ARMES, times: 1 }])).toEqual([['main', 'secondaire'], 0]);
    expect(armes).toEqual(avant);
  });

  it('un bouclier seul de son set cède la main principale à une arme sans main', () => {
    const bouclier = buildWeapon({ label: 'Bouclier', uid: 'bouclier', damage: { aucun: true }, shield: true, hand: 'main' });
    const mains = (...weapons: Weapon[]) => armesDuCombattant(combattantDeTest({ weapons }), a).tenues.map((t) => [t.arme.uid, t.hand]);
    expect(mains(bouclier, buildWeapon({ label: 'Arme', uid: 'lame', damage: { aucun: true }, shape: { id: lame } }))).toEqual([['bouclier', 'secondaire'], ['lame', 'main']]);
    expect(mains(bouclier)).toEqual([['bouclier', 'main']]);
  });

  it('l’arme de statbloc qui frappe et se lance n’est dessinée qu’une fois', () => {
    const generique = (uid: string, type: 'melee' | 'distance') => buildWeapon({ label: 'Arme', uid, type, damage: { aucun: true }, shape: { id: lame } });
    const armes = (...weapons: Weapon[]) => {
      const { tenues, rangees } = armesDuCombattant(combattantDeTest({ weapons }), a);
      return [tenues.map((t) => t.arme.uid), rangees.map((w) => w.uid)];
    };
    expect(armes(generique('lancee', 'distance'), generique('frappee', 'melee'))).toEqual([['lancee'], []]);
    expect(armes(generique('une', 'melee'), generique('autre', 'melee'))).toEqual([['une'], ['autre']]);
  });

  it('une arme de statbloc à la forme lourde se tient à deux mains, un objet s’en tient aux siennes', () => {
    const mains = (objet?: typeof OBJET) => armesDuCombattant(combattantDeTest({
      weapons: [{ ...buildWeapon({ label: 'Arme', uid: 'lourde', damage: { aucun: true }, shape: { id: masse } }), ...(objet && { trappingId: objet }) }],
    }), a).tenues.map((t) => t.mains);
    expect(mains()).toEqual([2]);
    expect(mains(OBJET)).toEqual([1]);
  });

  it('dessine la variante privée du catalogue qui l’attache à la racine de l’arme', () => {
    const candidats = (cat: Catalogue) => {
      const [arme] = armesDEntite(objetsDe(cat), undefined, {
        inventaire: { [OBJET]: false },
        apparencesObjets: { [OBJET]: { id: VARIANTE } },
      }, cat);
      expect(arme?.trappingId).toBe(OBJET);
      return apparencesCandidates(arme, cat);
    };

    expect(candidats(a)).toEqual([VARIANTE, lame]);
    expect(candidats(b)).toEqual([lame]);
    expect(candidats(a)).toEqual([VARIANTE, lame]);
  });
});
