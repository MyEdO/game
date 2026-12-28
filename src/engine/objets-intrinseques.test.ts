/** #2967 ; LDB 10 l.972 */
import { idsDeTest } from './idsDeTest.testkit';
import { afterEach, describe, expect, it } from 'vitest';
import { findTrappingById, trappings } from '../data';
import { setDataset } from '../data/overrides';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { porteurDObjetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { CLES_INTRINSEQUES_D_OBJET, buildWeapon, porteUneLame } from './items/arme';
import { apparencesCandidates, choisirApparenceDObjet } from './items/apparence';
import { itemFromGive } from './items/don';
import { itemFromTrappingById, weaponItem } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import { shieldAdvantageLevel } from './combatFeatures/dispatch';
import { applyOps } from './ops';
import { estMagique } from './qualities/dispatch';
import { itemCapability } from './capabilities';
import { effectiveWeapon } from './weaponDamage';
import { combatantLights } from '../noyau/monde/vision';
import { objetDuNarratif } from '../noyau/monde/resolveursDuNarratif';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { skillDRBonus } from './drDuPorteur.testkit';

const CAT = catalogueDuBanc();

const catalogue = trappings.slice();
afterEach(() => setDataset('trappings', catalogue));

describe('propriétés intrinsèques de l’objet (#2967)', () => {
  /** LDB 62 l.58 ; AA 08 l.212 */
  it('le profil hors Charge suit la capacité née sur un objet de campagne atypique', () => {
    const { item, objet } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', { capabilities: { improvisedWithoutCharge: true } }, CAT);
    const arme = weaponFromItem(item);
    expect(arme.capabilities).toEqual({ improvisedWithoutCharge: true });
    expect(arme.capabilities).not.toBe(item.capabilities);
    expect(arme.capabilities).not.toBe(objet.capabilities);
    expect(effectiveWeapon(arme, { charged: false }).damage).toEqual({ plusBF: true, flat: 1 });
    expect(effectiveWeapon(arme, { charged: true })).toBe(arme);
    const ordinaire = porteurDObjetDeCampagne(idsDeTest, 'lance_cavalerie', { shape: { id: 'lance_cavalerie' }, formChoices: [] }, CAT).item;
    const sansCapacite = weaponFromItem(ordinaire);
    expect(effectiveWeapon(sansCapacite, { charged: false })).toBe(sansCapacite);
  });
  /** #2967 */
  it('la racine de campagne traverse la naissance puis les deux projections sans relire la fiche', () => {
    const { item, objet, resolveTrapping } = porteurDObjetDeCampagne(idsDeTest, 'epee_ebrechee', {}, CAT);
    expect(itemFromTrappingById(objet.id, idsDeTest, resolveTrapping)).toHaveProperty('shape', { id: 'epee' });
    expect(item).toHaveProperty('shape', { id: 'epee' });
    setDataset('trappings', [...catalogue, { ...objet, shape: { id: 'hache' }, formChoices: ['hache'] }]);
    const arme = weaponFromItem(item);
    expect(arme).toHaveProperty('shape', { id: 'epee' });
    expect(apparencesCandidates(arme)).toEqual(['epee_ebrechee', 'epee']);
    expect(CLES_INTRINSEQUES_D_OBJET).toHaveProperty('shape', true);
  });

  /** #2967 */
  it('la racine fournie à l’invocation reste fixée après édition de sa fiche', () => {
    const item = weaponItem({
      label: 'Arme invoquée', damage: { plusBF: true, flat: 4 },
      shape: findTrappingById('baton-de-combat')!.shape, apparence: 'hache_naine', uid: 'conjure-1',
    });
    expect(item).toHaveProperty('shape', { id: 'baton' });
    setDataset('trappings', catalogue.map((t) => t.id === 'baton-de-combat' ? { ...t, shape: { id: 'hache' } } : t));
    const arme = weaponFromItem(item);
    expect(arme).toHaveProperty('shape', { id: 'baton' });
    expect(apparencesCandidates(arme)).toEqual(['baton']);
  });

  /** LDB 43 l.281 */
  it.each([
    ['epee_ebrechee', true],
    ['hache_naine', false],
  ] as const)('l’apparence née %s décide de l’admission de l’augmentation d’épée : %s', (apparence, admise) => {
    const { hero, item, objet } = porteurDObjetDeCampagne(idsDeTest, apparence, {}, CAT);
    setDataset('trappings', [...catalogue, { ...objet, shape: { id: admise ? 'hache' : 'epee' }, formChoices: [] }]);
    applyOps(hero, [{ op: 'augmentWeapon', requiresWeapon: ['epee'], addQualities: ['magique'] }], { auteurId: null, idNeuf: idsDeTest,
      label: 'Épée de justice', defaultDurationRounds: 4,
    });
    expect(estMagique(hero.weapons[0])).toBe(admise);
    expect(item.enchants?.length ?? 0).toBe(admise ? 1 : 0);
  });

  it('la marque improvisée de campagne naît sur l’objet', () => {
    const { objet, item, narratif } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', { improvised: true }, CAT);
    expect(findTrappingById(objet.id)).toBeUndefined();
    expect(item).toHaveProperty('improvised', true);
    const apresEdition = objetDuNarratif({ ...narratif, objets: [{ ...objet, improvised: undefined }] });
    expect(itemFromGive({ trappingId: objet.id }, idsDeTest, undefined, apresEdition)).not.toHaveProperty('improvised');
    expect(item).toHaveProperty('improvised', true);
  });
  it('le bouclier de campagne donne le même Porte-bouclier que sa fiche au catalogue', () => {
    const { hero, objet } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', { shield: true }, CAT);
    hero.talents = [{ talentId: 'porte-bouclier', times: 2 }];
    expect(findTrappingById(objet.id)).toBeUndefined();
    const deCampagne = shieldAdvantageLevel(hero, hero.weapons[0]);
    setDataset('trappings', [...catalogue, objet]);
    const it = itemFromTrappingById(objet.id, idsDeTest)!;
    const duCatalogue = shieldAdvantageLevel(hero, weaponFromItem(it));
    expect(deCampagne).toBe(2);
    expect(deCampagne).toBe(duCatalogue);
  });

  it('les passifs de campagne restent ceux de la naissance après édition de la fiche', () => {
    const { hero, objet, item } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', { passive: [
      { op: 'skillDRBonus', skill: { id: 'orientation' }, bonus: 3 },
      { op: 'light', radiusM: 8, tone: { id: 'lanterne' } },
    ] }, CAT);
    hero.pos = { x: 2, y: 3 };
    expect(skillDRBonus(hero, { id: 'orientation' })).toBe(3);
    expect(combatantLights(hero, 2)[0]?.radiusTiles).toBe(4);
    setDataset('trappings', [...catalogue, { ...objet, passive: [] }]);
    expect(skillDRBonus(hero, { id: 'orientation' })).toBe(3);
    expect(combatantLights(hero, 2)[0]?.radiusTiles).toBe(4);
    expect(item).toHaveProperty('passive', objet.passive);
  });

  it('une clé intrinsèque déclarée traverse la naissance et les deux projections d’arme', () => {
    const { item } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', { organicProjectile: true, shield: true }, CAT);
    const arme = weaponFromItem(item);
    expect(arme).toHaveProperty('organicProjectile', true);
    expect(arme).toHaveProperty('shield', true);
    const directe = buildWeapon({ label: 'Sonde', damage: { plusBF: true, flat: 1 }, uid: 'sonde', ...{ organicProjectile: true, shield: true } });
    expect(directe).toHaveProperty('shield', true);
    expect(directe).toHaveProperty('organicProjectile', true);
    expect(CLES_INTRINSEQUES_D_OBJET).toHaveProperty('organicProjectile', true);
    expect(CLES_INTRINSEQUES_D_OBJET).toHaveProperty('shield', true);
  });

  /** LDB 48 l.134 ; LRCC 23 l.245 */
  it('la matière d’une arme du catalogue traverse la naissance jusqu’à l’arme', () => {
    const { item } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', { matiere: 'metal' }, CAT);
    expect(weaponFromItem(item).matiere).toBe('metal');
  });

  it('les capacités et profils imbriqués sont détachés de la fiche de naissance', () => {
    const { objet, item } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', { capabilities: { isRations: true }, niPerGram: 20, niConsumedPerDR: 2 }, CAT);
    expect(itemCapability(item, 'isRations')).toBe(true);
    expect(item).toHaveProperty('niPerGram', 20);
    expect(item).toHaveProperty('niConsumedPerDR', 2);
    expect(item.capabilities).not.toBe(objet.capabilities);
    setDataset('trappings', [...catalogue, { ...objet, capabilities: {} }]);
    expect(itemCapability(item, 'isRations')).toBe(true);
  });
});

describe('l’arme simple porte une lame selon sa forme (LDB 62 l.127, l.278)', () => {
  it.each([['epee', true], ['hache', true], ['masse', false], ['marteau_guerre', false], ['demi_lance', false]] as const)('%s : %s', (forme, lame) => {
    const objet = itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!;
    expect(choisirApparenceDObjet(objet, forme, (id) => entreeDe('trappings', id, CAT), CAT)).toBe(true);
    expect([porteUneLame(objet), porteUneLame(weaponFromItem(objet))]).toEqual([lame, lame]);
  });

  it('l’Épée du CRB porte une lame', () => {
    expect(porteUneLame(itemFromTrappingById('epee', idsDeTest, undefined, undefined, CAT)!)).toBe(true);
  });
});
