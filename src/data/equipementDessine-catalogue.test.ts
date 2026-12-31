/**
 * LES ARMES DESSINÉES, lues sur l'état (#2948) : les candidats d'apparence d'une arme tenue ou rangée, la main que
 * lui donne la seule attribution des mains, et les armes qu'une entité de scène déclare.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { armeDeDessin, armesDEntite, armesDuCombattant } from '../noyau/equipementDessine';
import { apparencesCandidates, deciderApparencesDesArmes } from '../engine/items/apparence';
import { emptyArmour } from '../engine/items/charge';
import { hydratePoste } from '../engine/items/postes';
import { itemFromGive } from '../engine/items/don';
import { loadoutSetActive, loadoutSetSlot, weaponFromItem } from '../engine/items/lots';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { spawnEnemy } from '../noyau/monde/spawn';
import { creatures, findCreatureById, findTrappingById } from './index';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { setDataset } from './overrides';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import type { TraitList } from '../engine/statEntry';
import { renderWeaponsFromTraits } from '../engine/creatureEquip';
import { porteurDObjetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { objetDuNarratif } from '../noyau/monde/resolveursDuNarratif';
import { sourceDeLaGraine } from '../noyau/rollSeam';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

const porteur = (over: Partial<Combatant>): Combatant => combattantDeTest({ weapons: [], items: [], armour: emptyArmour(0), ...over });
const porte = (trappingId: string, apparence?: string): ItemInstance => ({ ...itemFromGive({ trappingId, ...(apparence ? { appearance: { id: apparence } } : {}) }, idsDeTest, undefined, undefined, undefined, catalogueDuProcessus()), equipped: true });
/** Les candidats de la première arme tenue de `c`. */
const candidatsTenus = (c: Combatant) => apparencesCandidates(armesDuCombattant(c, catalogueDuProcessus()).tenues[0].arme, catalogueDuProcessus());
const candidatsDe = (armes: readonly Weapon[]) => armes.map((w) => apparencesCandidates(w, catalogueDuProcessus()));

describe('apparences d’objets des porteurs sans instance (#2948)', () => {
  it('la naissance et le dessin partagent les candidats de l’objet de campagne à plusieurs formes', () => {
    const { objet, item, hero, candidats, resolveTrapping } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', {}, catalogueDuProcessus());
    expect(findTrappingById(objet.id)).toBeUndefined();
    expect(objet.formChoices).toEqual(['epee', 'hache']);
    expect(item.apparence).toBe('hache_naine');
    expect(candidats).toEqual(['hache_naine', 'hache']);
    expect(candidatsTenus(hero)).toEqual(candidats);
    expect(apparencesCandidates(armesDEntite(resolveTrapping, undefined, { inventaire: { [objet.id]: false }, apparencesObjets: { [objet.id]: { id: item.apparence! } } }, catalogueDuProcessus())[0], catalogueDuProcessus())).toEqual(candidats);
  });

  it('le dessin conserve le bouclier né dans la campagne après édition de sa fiche', () => {
    const { objet, hero, narratif } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', { shield: true }, catalogueDuProcessus());
    expect(findTrappingById(objet.id)).toBeUndefined();
    expect(armeDeDessin(armesDuCombattant(hero, catalogueDuProcessus()).tenues[0].arme, undefined, catalogueDuProcessus()).bouclier).toBe(true);
    const apresEdition = objetDuNarratif({ ...narratif, objets: [{ ...objet, shield: undefined }] }, catalogueDuProcessus());
    expect(itemFromGive({ trappingId: objet.id }, idsDeTest, undefined, apresEdition, undefined, catalogueDuProcessus()).shield).toBeUndefined();
    expect(armeDeDessin(armesDuCombattant(hero, catalogueDuProcessus()).tenues[0].arme, undefined, catalogueDuProcessus()).bouclier).toBe(true);
  });

  it('le dessin conserve la forme racine née malgré une édition de shape et des formes proposées', () => {
    const { objet, hero, narratif } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', {}, catalogueDuProcessus());
    const apresEdition = objetDuNarratif({ ...narratif, objets: [{ ...objet, shape: { id: 'epee' }, formChoices: ['epee'] }] }, catalogueDuProcessus());
    expect(itemFromGive({ trappingId: objet.id }, idsDeTest, undefined, apresEdition, undefined, catalogueDuProcessus()).shape).toEqual({ id: 'epee' });
    expect(candidatsTenus(hero)).toEqual(['hache_naine', 'hache']);
  });

  const traits: TraitList = [{ id: 'arme', arg: 'arme-simple', value: 7 }];

  it('sans choix d’auteur, les armes du trait sans clé apparence', () => {
    const armes = armesDEntite(findTrappingById, undefined, { traits }, catalogueDuProcessus());
    expect(armes.map((w) => armeDeDessin(w, undefined, catalogueDuProcessus()))).toEqual(renderWeaponsFromTraits(traits, undefined, catalogueDuProcessus()).map((w) => armeDeDessin(w, undefined, catalogueDuProcessus())));
    for (const arme of armes) expect(arme).not.toHaveProperty('appearance');
  });

  it('projette la variante admise du trait par son id de trapping', () => {
    expect(candidatsDe(armesDEntite(findTrappingById, undefined, { traits, apparencesObjets: { 'arme-simple': { id: 'hache_naine' } } }, catalogueDuProcessus()))).toEqual([['hache_naine', 'hache']]);
  });

  it('ignore une racine non admise par le trapping', () => {
    expect(candidatsDe(armesDEntite(findTrappingById, undefined, { traits, apparencesObjets: { 'arme-simple': { id: 'zweihander' } } }, catalogueDuProcessus()))).toEqual([['epee']]);
  });

  it('projette aussi l’arme de l’inventaire, sans trait', () => {
    expect(candidatsDe(armesDEntite(findTrappingById, undefined, { inventaire: { 'arme-simple': false }, apparencesObjets: { 'arme-simple': { id: 'epee_ebrechee' } } }, catalogueDuProcessus()))).toEqual([['epee_ebrechee', 'epee']]);
  });

  it('le bouclier déclaré porte la variante choisie, puis sa racine', () => {
    const [bouclier] = armesDEntite(findTrappingById, undefined, { inventaire: { bouclier: false }, apparencesObjets: { bouclier: { id: 'bouclier_pointes' } } }, catalogueDuProcessus());
    expect(armeDeDessin(bouclier, undefined, catalogueDuProcessus())).toMatchObject({ candidats: ['bouclier_pointes', 'rond'], bouclier: true });
  });

  it('le record porte son choix et la surcharge gagne par trapping', () => {
    const originales = creatures.slice();
    try {
      setDataset('creatures', originales.map(c => c.id === 'humain' ? { ...c, traits, appearance: { ...c.appearance, apparencesObjets: { 'arme-simple': { id: 'hache_naine' } } } } : c));
      expect(candidatsDe(armesDEntite(findTrappingById, 'humain', { enrolled: true }, catalogueDuProcessus()))).toEqual([['hache_naine', 'hache']]);
      const ne = spawnEnemy({ ref: 'humain' }, 'humain-fige', { x: 0, y: 0 }, sourceDeLaGraine);
      expect(ne.weapons[0]).toMatchObject({ shape: { id: 'hache' }, apparence: 'hache_naine' });
      expect(candidatsDe(armesDEntite(findTrappingById, 'humain', { enrolled: true, apparencesObjets: { 'arme-simple': { id: 'epee_ebrechee' } } }, catalogueDuProcessus()))).toEqual([['epee_ebrechee', 'epee']]);
      setDataset('creatures', originales);
      expect(candidatsTenus(ne)).toEqual(['hache_naine', 'hache']);
      expect(ne.weapons[0].shape).toEqual({ id: 'hache' });
    } finally {
      setDataset('creatures', originales);
    }
  });

  it('le spawn décide la racine mécanique et les candidats de l’arme d’auteur avant le dessin', () => {
    const c = spawnEnemy({ statblock: { type: 'statblock', label: 'Porteur de hache', char: { B: 10 } } }, 'hache-auteur', { x: 0, y: 0 }, sourceDeLaGraine, {
      inventaire: { 'arme-simple': false }, appearance: { apparencesObjets: { 'arme-simple': { id: 'hache_naine' } } },
    });
    expect(c.weapons[0]).toMatchObject({ shape: { id: 'hache' }, apparence: 'hache_naine' });
    const avant = structuredClone(c.weapons);
    expect(candidatsTenus(c)).toEqual(['hache_naine', 'hache']);
    c.appearanceOverride = { apparencesObjets: { 'arme-simple': { id: 'epee_ebrechee' } } };
    expect(candidatsTenus(c)).toEqual(['hache_naine', 'hache']);
    expect(c.weapons).toEqual(avant);
    const armes = armesDEntite(findTrappingById, undefined, { inventaire: { 'arme-simple': false }, apparencesObjets: { 'arme-simple': { id: 'hache_naine' } } }, catalogueDuProcessus());
    expect(armes[0]).toMatchObject({ shape: { id: 'hache' }, apparence: 'hache_naine' });
  });

  it('une instance conserve son propre choix, même devant une apparence d’auteur', () => {
    const instance = porte('arme-simple', 'epee_sertie');
    const c = porteur({ items: [instance], weapons: [weaponFromItem(instance, undefined, undefined, undefined, catalogueDuProcessus())], appearanceOverride: { apparencesObjets: { 'arme-simple': { id: 'hache_naine' } } } });
    deciderApparencesDesArmes(findTrappingById, c.weapons, c.appearanceOverride, c.creatureId, c.items, catalogueDuProcessus());
    expect(c.weapons[0]).toMatchObject({ shape: { id: 'epee' }, apparence: 'epee_sertie' });
    expect(candidatsTenus(c)).toEqual(['epee_sertie', 'epee']);
  });
});

describe('armes dessinées — mains et candidats (#2948)', () => {
  it('réserve les mains explicites sans changer l’ordre publié des armes sources', () => {
    const armes = [weaponFromItem(porte('main-gauche'), undefined, undefined, undefined, catalogueDuProcessus()), weaponFromItem(porte('arme-simple'), 'main', undefined, undefined, catalogueDuProcessus())];
    expect(armesDuCombattant(porteur({ weapons: armes }), catalogueDuProcessus()).tenues.map((t) => [apparencesCandidates(t.arme, catalogueDuProcessus()), t.hand])).toEqual([[['main_gauche'], 'secondaire'], [['epee'], 'main']]);
  });

  it('range le surplus graphique, y compris derrière une arme à deux mains', () => {
    const deuxMains = weaponFromItem(porte('zweihander'), undefined, undefined, undefined, catalogueDuProcessus());
    const autre = weaponFromItem(porte('dague'), undefined, undefined, undefined, catalogueDuProcessus());
    const dessin = armesDuCombattant(porteur({ weapons: [deuxMains, autre] }), catalogueDuProcessus());
    expect(dessin.tenues.map((t) => [armeDeDessin(t.arme, undefined, catalogueDuProcessus()).candidats, t.hand, armeDeDessin(t.arme, undefined, catalogueDuProcessus()).hands])).toEqual([[['zweihander'], 'main', 2]]);
    expect(candidatsDe(dessin.rangees)).toEqual([['dague']]);
    const trois = armesDuCombattant(porteur({ weapons: [weaponFromItem(porte('arme-simple'), undefined, undefined, undefined, catalogueDuProcessus()), autre, weaponFromItem(porte('hache-de-lancer'), undefined, undefined, undefined, catalogueDuProcessus())] }), catalogueDuProcessus());
    expect(trois.tenues.map((t) => t.hand)).toEqual(['main']);
    expect(candidatsDe(trois.rangees)).toEqual([['dague'], ['hache_lancer']]);
  });

  it('les candidats des armes tenues, bouclier compris, et rangées', () => {
    const tenue = { ...porte('arme-simple', 'epee_ebrechee'), uid: 'tenue' };
    const rangee = { ...porte('arme-simple', 'hache_naine'), uid: 'rangee' };
    const bouclier = { ...porte('bouclier', 'bouclier_pointes'), uid: 'bouclier' };
    const c = porteur({
      items: [tenue, rangee, bouclier],
      weapons: [weaponFromItem(tenue, 'main', undefined, undefined, catalogueDuProcessus()), weaponFromItem(bouclier, 'secondaire', undefined, undefined, catalogueDuProcessus())],
      loadouts: [{ id: 'a', main: tenue.uid, secondaire: bouclier.uid }, { id: 'b', main: rangee.uid }],
      activeLoadoutId: 'a',
    });
    const { tenues, rangees } = armesDuCombattant(c, catalogueDuProcessus());
    expect(candidatsDe(tenues.map((t) => t.arme))).toEqual([['epee_ebrechee', 'epee'], ['bouclier_pointes', 'rond']]);
    expect(candidatsDe(rangees)).toEqual([['hache_naine', 'hache']]);
  });

  it('ignore une apparence non admise sur l’arme projetée', () => {
    expect(armeDeDessin({ ...weaponFromItem(porte('arme-simple'), undefined, undefined, undefined, catalogueDuProcessus()), apparence: 'zweihander' }, undefined, catalogueDuProcessus()).candidats).toEqual(['epee']);
  });
});

describe('armes dessinées — armes rangées (#2948)', () => {
  const baliste = () => ({ ...hydratePoste({ engin: { id: 'baliste' } }, 'baliste', catalogueDuProcessus()).item, equipped: true });
  const heros = (...ids: string[]): Combatant => {
    const c = porteur({ camp: 'groupe', items: ids.map((id) => ({ ...porte(id), uid: id })) });
    recomputeLoadout(c, catalogueDuProcessus());
    return c;
  };
  const tenues = (c: Combatant) => armesDuCombattant(c, catalogueDuProcessus()).tenues.map(({ arme }) => [arme.subType ?? arme.type, armeDeDessin(arme, undefined, catalogueDuProcessus()).bouclier]);
  const rangees = (c: Combatant) => armesDuCombattant(c, catalogueDuProcessus()).rangees.map((w) => [w.subType ?? w.type, armeDeDessin(w, undefined, catalogueDuProcessus()).bouclier]);

  it('deux sets : l’épée et le bouclier tenus, l’arc rangé ; le set change, les rôles s’inversent', () => {
    const c = heros('arme-simple', 'bouclier', 'arc');
    expect(tenues(c)).toEqual([['base', false], ['base', true]]);
    expect(rangees(c)).toEqual([['arc', false]]);
    loadoutSetActive(c, c.loadouts![1].id);
    recomputeLoadout(c, catalogueDuProcessus());
    expect(tenues(c)).toEqual([['arc', false]]);
    expect(rangees(c)).toEqual([['base', false], ['base', true]]);
  });

  it('arme à deux mains au set actif : l’objet `secondaire` de ce set n’est pas tenu, il est rangé', () => {
    const c = heros('grande-hache', 'dague');
    const lo = c.loadouts![0];
    loadoutSetSlot(c, lo.id, 'main', 'grande-hache', catalogueDuProcessus());
    loadoutSetSlot(c, lo.id, 'secondaire', 'dague', catalogueDuProcessus());
    recomputeLoadout(c, catalogueDuProcessus());
    const { tenues: tenus, rangees: ranges } = armesDuCombattant(c, catalogueDuProcessus());
    expect(tenus.map(({ arme }) => [arme.subType, armeDeDessin(arme, undefined, catalogueDuProcessus()).hands])).toEqual([['deux-mains', 2]]);
    expect(ranges.map((w) => [w.subType, armeDeDessin(w, undefined, catalogueDuProcessus()).hands])).toEqual([['base', 1]]);
  });

  it('une baliste équipée (AA 78 l.43) n’entre dans aucun set : ni tenue, ni rangée', () => {
    const c = porteur({ camp: 'groupe', items: [{ ...porte('arme-simple'), uid: 'arme-simple' }, baliste()] });
    recomputeLoadout(c, catalogueDuProcessus());
    expect(c.loadouts!.map((lo) => lo.main)).toEqual(['arme-simple', undefined]);
    expect(tenues(c)).toEqual([['base', false]]);
    expect(rangees(c)).toEqual([]);
  });

  it('un set inactif qui désigne une baliste (état de sauvegarde, sans recalcul) : la pièce n’est pas rangée', () => {
    const c = porteur({
      camp: 'groupe', items: [{ ...porte('arme-simple'), uid: 'arme-simple' }, baliste()],
      loadouts: [{ id: 'a', main: 'arme-simple' }, { id: 'b', main: 'baliste' }], activeLoadoutId: 'a',
    });
    expect(rangees(c)).toEqual([['base', false]]);
  });

  it('un statbloc sans set n’a aucune arme rangée', () => {
    expect(armesDuCombattant(spawnEnemy({ presetCreature: findCreatureById('orc')!, presetId: 'orc' }, 'orc-3', { x: 0, y: 0 }, sourceDeLaGraine), catalogueDuProcessus()).rangees).toEqual([]);
  });
});
