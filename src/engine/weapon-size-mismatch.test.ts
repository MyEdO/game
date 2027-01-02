/**
 * Possession pas prévue pour la Taille du porteur (ADE II 12 l.108 : « Un ogre subit une pénalité de
 * −20 à tous les Tests lorsqu'il tente d'utiliser des possessions qui ne sont pas prévues pour sa Taille »).
 * Portée couverte ICI : le maniement d'armes (`attackModifiers`, Corps à corps/Projectiles). Le lot données
 * pose `sizeFor` sur le catalogue ogre ; les Tests hors combat (compétences/UI) restent hors périmètre.
 */
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { attackModifiers } from './modificateursDAttaque';
import { freeAttackWeapon } from './combat';
import { itemFromTrappingById } from './items/gabarit';
import { weaponsFromTraits } from './creatureEquip';
import { attaqueNaturelle } from './creatureAttacks';
import { ligneDe } from './modLine.testkit';
import { refDeRegle } from './reglesChiffrees';
import type { Combatant, Weapon } from './types';
import { REGLES_DU_COMBAT } from './armesDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';

const source = { book: 'archives-de-l-empire-2', page: 31 } as const;
const vide = catalogueDeTest({});
/** Les attaques gratuites de créature : [Trait qui l'octroie, manœuvre]. LDB 85 l.387 ; LDB 85 l.237 ; LDB 85 l.47 ; LDB 85 l.405 */
const gratuites = [['morsure', 'morsure'], ['attaque-caudale', 'caudale'], ['cornes', 'cornes'], ['tentacules', 'tentacules']] as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
type Trait = NonNullable<LivreDeTest['traits.json']>[number];
type Manoeuvre = NonNullable<LivreDeTest['maneuvers.json']>[number];
const arme = (id: string, label: string, champs: Partial<Objet>): Objet => ({
  type: 'trappings', accord: 'masculin', categorie: 'melee', subType: { id: 'base' }, reach: 'Moyenne', qualities: [], availability: null, price: null, source,
  id, label, damage: { plusBF: true, flat: 4 }, ...champs,
});
const cat = catalogueDeTest({
  'regles.json': [{
    id: 'possession-pas-a-sa-taille', type: 'regles', label: 'Possession pas prévue pour sa taille', source,
    rangees: [{ id: 'possession-pas-a-sa-taille', label: 'Possession pas à sa taille', value: -20, famille: 'jet' }],
  }],
  'reglesOptionnelles.json': REGLES_DU_COMBAT,
  'trappings.json': [
    arme('massue-de-grande-taille', 'Massue de grande taille', { sizeFor: 'grande' }),
    arme('epee-ordinaire', 'Épée ordinaire', {}),
  ],
  'traits.json': [
    { id: 'arme', type: 'traits', label: 'Arme', specsSource: 'weaponsMelee', bfInclus: true, source },
    ...gratuites.map(([id, manoeuvre]): Trait => ({
      id, type: 'traits', label: id, attaque: true, source,
      grantsManeuvers: [{ id: idDeFixtureSousCatalogue('maneuver', manoeuvre, undefined, vide) }],
    })),
  ],
  'maneuvers.json': [
    ...gratuites.map(([, id]): Manoeuvre => ({
      id, type: 'maneuvers', rendu: null, label: id, kind: id, activation: 'free', coutEnAvantage: 1,
      stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', effects: [], stake: 'Enjeu de la fixture.', source,
    })),
    {
      id: 'arme', type: 'maneuvers', rendu: null, label: 'Arme innée', kind: 'arme', activation: 'action', coutEnAvantage: 0,
      stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', effects: [], stake: 'Enjeu de la fixture.', source,
    },
    {
      id: 'pietinement', type: 'maneuvers', rendu: null, label: 'Piétinement', kind: 'pietinement', activation: 'free', coutEnAvantage: 1,
      stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', ecartDeTailleMin: 1, damage: { plusBF: true, flat: 0 },
      effects: [], stake: 'Enjeu de la fixture.', source,
    },
  ],
});

const PAS_A_SA_TAILLE = refDeRegle('possession-pas-a-sa-taille');
const attacker = (size?: Combatant['size']): Combatant => (combattantDeTest({ advantage: elanFixe(0), conditions: [], skills: [], size }));
const weapon = (sizeFor?: Weapon['sizeFor']): Weapon => ({ name: 'Massue', type: 'melee', hands: 1, qualities: [], sizeFor }) as unknown as Weapon;
const objet = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)! as unknown as Weapon;
const lignesDAttaque = (porteur: Combatant, w: Weapon) => attackModifiers(porteur, null, w, { kind: 'melee' }, cat).mods;

describe('sizeFor — pénalité de Taille (ADE II 12 l.108)', () => {
  it('0 excédent : `sizeFor` EGAL à la Taille du porteur → aucune ligne', () => {
    const lignes = lignesDAttaque(attacker('grande'), weapon('grande'));
    expect(ligneDe(lignes, PAS_A_SA_TAILLE)).toBeUndefined();
    // Le porteur SANS `size` explicite (Moyenne implicite, effectiveSize) avec une arme `sizeFor:'moyenne'`
    const modsDefault = lignesDAttaque(attacker(undefined), weapon('moyenne'));
    expect(ligneDe(modsDefault, PAS_A_SA_TAILLE)).toBeUndefined();
  });
  it("cas nominal : un ogre (Taille Grande) maniant une arme `sizeFor:'moyenne'` (pas taillée pour lui) subit −20", () => {
    const lignes = lignesDAttaque(attacker('grande'), weapon('moyenne'));
    expect(ligneDe(lignes, PAS_A_SA_TAILLE)?.value).toBe(-20);
  });
  it("symétrique : un combattant de Taille Moyenne maniant une arme `sizeFor:'grande'` (taille ogre) subit −20", () => {
    const lignes = lignesDAttaque(attacker('moyenne'), weapon('grande'));
    expect(ligneDe(lignes, PAS_A_SA_TAILLE)?.value).toBe(-20);
  });
  it("arme de catalogue taillée `sizeFor:'grande'` : un ogre la manie SANS −20, une créature Moyenne SUBIT −20 (ADE II 12 l.7 : « pratiquement inutilisables entre les mains des créatures de Taille Moyenne »)", () => {
    const massue = objet('massue-de-grande-taille');
    expect(ligneDe(lignesDAttaque(attacker('grande'), massue), PAS_A_SA_TAILLE)).toBeUndefined();
    expect(ligneDe(lignesDAttaque(attacker('moyenne'), massue), PAS_A_SA_TAILLE)?.value).toBe(-20);
  });
  it("arme SANS `sizeFor` (possession ORDINAIRE du catalogue, implicitement Moyenne) : un ogre (Taille Grande) subit −20 (ADE II 12 l.108, ex. « un pistolet à répétition humain »)", () => {
    const lignes = lignesDAttaque(attacker('grande'), weapon());
    expect(ligneDe(lignes, PAS_A_SA_TAILLE)?.value).toBe(-20);
  });
  it("arme SANS `sizeFor` maniée par un porteur PLUS PETIT que la Moyenne (halfling, Taille Petite) : aucune ligne — la LDB (Talent Petit, LDB 10 l.935-939) est muette sur une pénalité d'équipement ordinaire", () => {
    const lignes = lignesDAttaque(attacker('petite'), weapon());
    expect(ligneDe(lignes, PAS_A_SA_TAILLE)).toBeUndefined();
  });

  // LDB 85 l.387 ; LDB 85 l.237 ; LDB 85 l.47 ; LDB 85 l.405
  it.each([['pietinement', ''], ['morsure', 'morsure'], ['caudale', 'attaque-caudale'], ['cornes', 'cornes'], ['tentacules', 'tentacules']])('attaque gratuite de créature « %s » : arme NATURELLE, jamais de −20 pour un porteur Énorme', (kind, trait) => {
    const w = freeAttackWeapon(attaqueNaturelle(trait ? [{ id: trait, value: 7 }] : [], kind, cat)!);
    expect(w.natural).toBe(true);
    expect(ligneDe(lignesDAttaque(attacker('enorme'), w), PAS_A_SA_TAILLE)).toBeUndefined();
  });

  it("arme NATURELLE (`Weapon.natural`, LDB 85 l.33) : jamais de −20 même pour un porteur plus grand que la Moyenne — sa taille effective EST celle du porteur", () => {
    const w = { name: 'Griffes', type: 'melee', hands: 1, qualities: [], natural: true } as unknown as Weapon;
    const lignes = lignesDAttaque(attacker('grande'), w);
    expect(ligneDe(lignes, PAS_A_SA_TAILLE)).toBeUndefined();
  });

  it("régression #ogre : une créature au trait « Arme » générique (sans arg catalogue) attaque avec son arme innée SANS malus (repro recette — auparavant « 30 −20 »), tout en gardant sa silhouette d'arme au rendu (`sizeless` ≠ `natural`)", () => {
    const [w] = weaponsFromTraits([{ id: 'arme', value: 8 }], undefined, cat);
    expect(w.sizeless).toBe(true);
    expect(w.natural).toBeUndefined(); // ne vide PAS les mains au rendu (weaponFamily)
    const lignes = lignesDAttaque(attacker('grande'), w);
    expect(ligneDe(lignes, PAS_A_SA_TAILLE)).toBeUndefined();
  });

  it("l'ogre avec une épée du CATALOGUE (sans `sizeFor`) garde son −20 (objet manufacturé, pas une arme naturelle/sizeless)", () => {
    const epee = objet('epee-ordinaire');
    expect(epee.natural).toBeUndefined();
    expect(epee.sizeless).toBeUndefined();
    const lignes = lignesDAttaque(attacker('grande'), epee);
    expect(ligneDe(lignes, PAS_A_SA_TAILLE)?.value).toBe(-20);
  });
});
