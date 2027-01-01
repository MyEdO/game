import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { poserLApparence, transmettreLObjet, equiperLObjet, rangerLObjet, garnirLaPanoplie, poserLeRangement } from './progressionDuHeros';
import { itemFromTrappingById, weaponItem } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { totalEncumbrance } from '../engine/items/charge';
import { avecObjet } from '../engine/combattantDeTest.testkit';
import { activeLoadout } from '../engine/items/lots';
import { formeResolue, choisirApparenceDObjet } from '../engine/items/apparence';
import type { Combatant, ItemInstance } from '../engine/types';
import { effectiveArmourAt } from '../engine/characteristics';
import { emptyNarratif } from './monde/campaignNarratif';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import type { Possession } from '../engine/possession';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Get, Set } from './flowTypes';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { etatInitialDuJeu } from './etatInitial';

const { compagnies, compagnieDuGroupe, detenus } = etatInitialDuJeu();

const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest(LIVRE);
const objetParId = (id: string) => entreeDe('trappings', id, CAT);

/** Harnais MINIMAL (get/set) sur un état réduit à `party`+`possessions` — `resolveCarrier` (#620) lit
 *  les deux ; `poserLApparence` (loadout, héros seul) ne lit/écrit que `party` (via mutLoadout). Le `set`
 *  fonctionnel de Zustand est miroité (merge du partiel renvoyé). */
function makeHarness(party: Combatant[], possessions: Possession[] = [], catalogue = CAT) {
  const entrees: EntreeDuJournal[] = [];
  const ecrireAuJournal: JeuDuNoyau['ecrireAuJournal'] = (entree) => { const rang = entrees.length; entrees.push(...[entree].flat()); return rang; };
  let state = { party, compagnies, compagnieDuGroupe, detenus, pnjsHeberges: [], possessions, catalogue, campaignNarratif: emptyNarratif(), ecrireAuJournal } as unknown as JeuDuNoyau;
  const get: Get = () => state;
  const set: Set = (p) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; };
  const recomposer = (nouveau: Catalogue) => { state = { ...state, catalogue: nouveau }; };
  return { get, set, recomposer, entrees };
}

/** Possession minimale porteuse d'items (`nature: 'bete'`, mule de bât) — #620 Lot 1a. */
function makeMulePossession(items: ItemInstance[]): Possession {
  return {
    uid: 'pos-1', ownerId: 'h1', label: 'Grisette', nature: 'bete', ref: { id: 'mule' },
    location: { kind: 'avec-son-proprietaire' }, items,
  } as unknown as Possession;
}

/** Héros porteur d'une « Arme simple » ÉQUIPÉE (shape par défaut `epee`), loadout dérivé par recompute. */
function heroWithArmeSimple(cat = CAT): Combatant {
  const it = itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, cat)!;
  it.equipped = true;
  const hero = blessuresSurLeProfil({
    id: 'h1', name: 'Test', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as Combatant['characteristics'],
    items: [it], talents: [], skills: [], conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(10),
  }) as unknown as Combatant;
  recomputeLoadout(hero, cat);
  return hero;
}

const activeWeapon = (h: Combatant, uid: string) => (h.weapons ?? []).find((w) => w.uid === uid);

describe('poserLeRangement — où se range une arme hors des mains (#3441)', () => {
  const arme = (id: string, hands: 1 | 2, rangement: string) => ({ ...objetParId('arme-simple')!, id, hands, rangement: { id: rangement } }) as EntreeDuDataset<'trappings'>;
  const cat = catalogueDeTest({ ...LIVRE, 'trappings.json': [...collectionDuCatalogue('trappings', CAT).filter((t) => !t.rangement),
    arme('courte', 1, 'ceinture_g'), arme('longue', 1, 'dos'), arme('grande', 2, 'dos')] });
  const partie = (id: string) => {
    const it = itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;
    const hero = { ...heroWithArmeSimple(), items: [it] };
    recomputeLoadout(hero, cat);
    return { ...makeHarness([hero], [], cat), uid: it.uid };
  };
  const range = ({ get }: { get: Get }) => get().party[0].items![0].rangement;

  it('l’emplacement d’une arme d’autant de mains s’écrit sur l’objet, celui du catalogue retire la clé', () => {
    const p = partie('courte');
    poserLeRangement(p.get, p.set, p.uid, 'dos');
    expect(range(p)).toBe('dos');
    poserLeRangement(p.get, p.set, p.uid, 'ceinture_g');
    expect(p.get().party[0].items![0]).not.toHaveProperty('rangement');
  });

  it.each([['grande', 'ceinture_g'], ['courte', 'ceinture_d'], ['courte', 'inconnu']])('%s à « %s » : refusé, rien ne s’écrit', (id, emplacement) => {
    const p = partie(id);
    poserLeRangement(p.get, p.set, p.uid, emplacement);
    expect(range(p)).toBeUndefined();
    expect(p.get().refus?.raison).toMatchObject({ motif: 'rangementNonAdmis' });
  });
});

describe('poserLApparence — apparence d’un objet', () => {
  const catalogueAvecArmeSimple = (patch: Pick<EntreeDuDataset<'trappings'>, 'shape' | 'formChoices'>): Catalogue =>
    catalogueDeTest({
      ...LIVRE,
      'trappings.json': collectionDuCatalogue('trappings', CAT).map((t) => t.id === 'arme-simple' ? { ...t, ...patch } : t),
    });

  it('une « Arme simple » créée via itemFromTrappingById ne porte aucun choix : sa forme résolue est celle du catalogue', () => {
    const it = itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!;
    expect(it.apparence).toBeUndefined();
    expect(formeResolue(it, CAT)).toBe('epee');
  });

  it.each([
    [undefined, 'epee'],
    ['hache', 'hache'],
    ['hache_naine', 'hache'],
    ['zweihander', 'epee'],
    ['apparence-inconnue', 'epee'],
  ])('cas canonique : apparence %s → forme %s', (apparence, forme) => {
    const objet = itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!;
    if (apparence) choisirApparenceDObjet(objet, apparence, objetParId, CAT);
    expect(formeResolue(objet, CAT)).toBe(forme);
  });

  it('admet la variante de l’objet de campagne puis retire son défaut local', () => {
    const hero = heroWithArmeSimple();
    const objet = objetDeCampagne({ id: 'hache-de-campagne', shape: { id: 'hache' }, formChoices: ['hache'] }, CAT);
    const narratif = { ...emptyNarratif(), objets: [objet] };
    poserLInventaire(hero, [{ ...itemFromTrappingById(objet.id, idsDeTest, objetDuNarratif(narratif, CAT), undefined, CAT)!, uid: hero.items![0].uid, equipped: true }]);
    recomputeLoadout(hero, CAT);
    const { get, set } = makeHarness([hero]);
    set({ campaignNarratif: narratif });
    const uid = hero.items![0].uid;
    poserLApparence(get, set, uid, 'hache_naine');
    expect(get().party[0].items![0].apparence).toBe('hache_naine');
    poserLApparence(get, set, uid, 'hache');
    expect(get().party[0].items![0]).not.toHaveProperty('appearance');
  });

  it('admet une variante et la propage à l’arme active', () => {
    const hero = heroWithArmeSimple();
    const uid = hero.items![0].uid;
    const { get, set } = makeHarness([hero]);
    poserLApparence(get, set, uid, 'hache_naine');
    expect(get().party[0].items![0].apparence).toBe('hache_naine');
    expect(activeWeapon(get().party[0], uid)?.apparence).toBe('hache_naine');
    expect(get().party[0].items![0]).toHaveProperty('shape', { id: 'hache' });
    expect(activeWeapon(get().party[0], uid)).toHaveProperty('shape', { id: 'hache' });
    expect(formeResolue(activeWeapon(get().party[0], uid)!, CAT)).toBe('hache');
  });

  it.each([{ formChoices: ['epee', 'hache'] }, { formChoices: ['hache'] }] as const)('le défaut retire la clé, avec %j', ({ formChoices }) => {
    const cat = catalogueAvecArmeSimple({ shape: { id: 'epee' }, formChoices: [...formChoices] });
    const hero = heroWithArmeSimple(cat);
    const uid = hero.items![0].uid;
    const { get, set } = makeHarness([hero], [], cat);
    poserLApparence(get, set, uid, 'hache_naine');
    poserLApparence(get, set, uid, 'epee');
    expect(get().party[0].items![0]).not.toHaveProperty('appearance');
    expect(activeWeapon(get().party[0], uid)).not.toHaveProperty('appearance');
    expect(formeResolue(activeWeapon(get().party[0], uid)!, cat)).toBe('epee');
  });

  it('une variante de la shape est admise sans formChoices et reste une décision', () => {
    const cat = catalogueAvecArmeSimple({ formChoices: undefined });
    const hero = heroWithArmeSimple(cat);
    const { get, set } = makeHarness([hero], [], cat);
    poserLApparence(get, set, hero.items![0].uid, 'epee_sertie');
    expect(get().party[0].items![0].apparence).toBe('epee_sertie');
    expect(formeResolue(activeWeapon(get().party[0], hero.items![0].uid)!, cat)).toBe('epee');
  });

  it('l’arme invoquée garde priorité sur l’apparence', () => {
    const arme = weaponItem({ label: 'Arme invoquée', damage: { plusBF: true, flat: 4 }, trappingId: 'arme-simple', apparence: 'hache_naine', shape: objetParId('baton-de-combat')!.shape, uid: 'conjure-1' });
    expect(formeResolue(arme, CAT)).toBe('baton');
  });

  it('pose item.apparence sur une racine admise', () => {
    const hero = heroWithArmeSimple();
    const uid = hero.items![0].uid;
    const { get, set } = makeHarness([hero]);
    poserLApparence(get, set, uid, 'hache');
    const after = get().party[0];
    expect((after.items ?? []).find((i: ItemInstance) => i.uid === uid)?.apparence).toBe('hache');
  });

  it.each(['zweihander', 'apparence-inconnue'])('refuse une apparence non admise, l’objet garde la sienne : %s', (apparence) => {
    const hero = heroWithArmeSimple();
    const uid = hero.items![0].uid;
    const { get, set } = makeHarness([hero]);
    poserLApparence(get, set, uid, 'hache_naine');
    poserLApparence(get, set, uid, apparence);
    const after = get().party[0];
    expect((after.items ?? []).find((i: ItemInstance) => i.uid === uid)?.apparence).toBe('hache_naine');
  });

  it('l’arme ACTIVE (tenue) porte le choix après recompute, et sa forme résolue le suit (silhouette en jeu)', () => {
    const hero = heroWithArmeSimple();
    const uid = hero.items![0].uid;
    expect(formeResolue(activeWeapon(hero, uid)!, CAT)).toBe('epee'); // état initial : épée
    const { get, set } = makeHarness([hero]);
    poserLApparence(get, set, uid, 'masse');
    const after = get().party[0];
    expect(activeWeapon(after, uid)?.apparence).toBe('masse');
    expect(formeResolue(activeWeapon(after, uid)!, CAT)).toBe('masse');
  });

  it('#2113 — une édition du catalogue ne l’écrase pas : le choix prime sur la forme du catalogue', () => {
    const hero = heroWithArmeSimple();
    const uid = hero.items![0].uid;
    const { get, set, recomposer } = makeHarness([hero]);
    poserLApparence(get, set, uid, 'masse');
    const cat = catalogueAvecArmeSimple({ shape: { id: 'hache' } });
    recomposer(cat);
    const arme = activeWeapon(get().party[0], uid)!;
    expect(formeResolue(itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, cat)!, cat), 'la sonde mord : une nouvelle naissance prend la nouvelle forme').toBe('hache');
    expect(formeResolue(arme, cat)).toBe('masse');
  });

  it('le retrait d’une forme proposée ne change pas la forme déjà décidée sur l’objet', () => {
    const hero = heroWithArmeSimple();
    const uid = hero.items![0].uid;
    const { get, set, recomposer } = makeHarness([hero]);
    poserLApparence(get, set, uid, 'masse');
    const cat = catalogueAvecArmeSimple({ formChoices: ['epee', 'hache'] });
    recomposer(cat);
    expect(formeResolue(activeWeapon(get().party[0], uid)!, cat)).toBe('masse');
  });
});

/** Deux héros minimaux pour transmettreLObjet : `from` porteur des items donnés, `to` sans rien. */
function twoHeroes(fromItems: ItemInstance[]): { from: Combatant; to: Combatant } {
  const from = blessuresSurLeProfil({
    id: 'h1', label: 'Aldric', name: 'Aldric', camp: 'groupe',
    characteristics: { force: 30, endurance: 30 } as Combatant['characteristics'],
    items: fromItems, talents: [], skills: [], conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(10),
  }) as unknown as Combatant;
  const to = blessuresSurLeProfil({
    id: 'h2', label: 'Brenna', name: 'Brenna', camp: 'groupe',
    characteristics: { force: 30, endurance: 30 } as Combatant['characteristics'],
    items: [], talents: [], skills: [], conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(10),
  }) as unknown as Combatant;
  recomputeLoadout(from, CAT);
  recomputeLoadout(to, CAT);
  return { from, to };
}

describe('transmettreLObjet — contenants et objets rangés (#612)', () => {
  it('le don à une bête sans nom affiche le libellé du catalogue de la partie', () => {
    const fiche = entreeDe('creatures', 'mule', CAT)!;
    const cat = catalogueDeTest({ ...LIVRE, 'creatures.json': [{ ...fiche, label: 'Mule des collines' }] });
    const { from } = twoHeroes([itemFromTrappingById('sac', idsDeTest, undefined, undefined, cat)!]);
    const mule = { ...makeMulePossession([]), label: undefined };
    const { get, set, entrees } = makeHarness([from], [mule], cat);

    transmettreLObjet(get, set, from.items![0].uid, mule.uid);

    expect(entrees.map((e) => e.sorte === 'geste' && e.geste.verbe === 'transmettre' && e.geste.a)).toEqual([{ id: mule.uid, nom: 'Mule des collines' }]);
  });

  it('transférer un sac (contenant) déplace aussi son contenu, sans orphelin ni PA fantôme', () => {
    const sac: ItemInstance = { uid: 'sac', label: 'Sac à dos', kind: 'misc', qualities: [], enc: 1, equipped: false, container: { capacity: 10 } } as unknown as ItemInstance;
    const rations: ItemInstance = { uid: 'rations', label: 'Rations', kind: 'misc', qualities: [], enc: 2, equipped: false, inside: 'sac' } as unknown as ItemInstance;
    const corde: ItemInstance = { uid: 'corde', label: 'Corde', kind: 'misc', qualities: [], enc: 1, equipped: false, inside: 'sac' } as unknown as ItemInstance;
    const { from, to } = twoHeroes([sac, rations, corde]);
    const { get, set } = makeHarness([from, to]);

    transmettreLObjet(get, set, 'sac', 'h2');

    const after = get().party;
    const afterFrom = after.find((h) => h.id === 'h1')!;
    const afterTo = after.find((h) => h.id === 'h2')!;

    expect(afterFrom.items ?? []).toHaveLength(0); // le sac ET son contenu ont quitté le donneur
    const toItems = afterTo.items ?? [];
    expect(toItems.map((i) => i.uid).sort()).toEqual(['corde', 'rations', 'sac']);
    expect(toItems.find((i) => i.uid === 'rations')?.inside).toBe('sac'); // lien préservé chez le receveur
    expect(toItems.find((i) => i.uid === 'corde')?.inside).toBe('sac');

    expect(totalEncumbrance(afterFrom, CAT)).toBe(0);
    expect(totalEncumbrance(afterTo, CAT)).toBe(1); // seul le sac compte (contenu absorbé, LDB 64)
  });

  it('transférer un objet RANGÉ dans un sac du donneur : il arrive LIBRE chez le receveur', () => {
    const sac: ItemInstance = { uid: 'sac', label: 'Sac à dos', kind: 'misc', qualities: [], enc: 1, equipped: false, container: { capacity: 10 } } as unknown as ItemInstance;
    const rations: ItemInstance = { uid: 'rations', label: 'Rations', kind: 'misc', qualities: [], enc: 2, equipped: false, inside: 'sac' } as unknown as ItemInstance;
    const { from, to } = twoHeroes([sac, rations]);
    const { get, set } = makeHarness([from, to]);

    transmettreLObjet(get, set, 'rations', 'h2');

    const after = get().party;
    const afterFrom = after.find((h) => h.id === 'h1')!;
    const afterTo = after.find((h) => h.id === 'h2')!;

    expect((afterFrom.items ?? []).map((i) => i.uid)).toEqual(['sac']); // le sac reste, plus vide
    const received = (afterTo.items ?? []).find((i) => i.uid === 'rations');
    expect(received).toBeDefined();
    expect(received!.inside).toBeUndefined(); // aucun `inside` fantôme (le sac du donneur n'existe pas chez le receveur)
    expect(totalEncumbrance(afterTo, CAT)).toBe(2); // compté (libre), pas absorbé par un contenant absent
  });
});

describe('généralisation porteur (#620 SOCLE POSSESSIONS T1-e) — héros OU possession', () => {
  it('equiperLObjet sur l’objet d’un héros : son porteur lu dans l’état (arme équipée + recomputeLoadout)', () => {
    // Héros SANS loadout encore posé (`ensureDefaultLoadout` ne dérive qu'AU 1er recompute, LDB) : l'item
    // part non-équipé, aucun `weapons` actif tant qu'equiperLObjet n'a pas tourné.
    const it = itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!;
    it.equipped = false;
    const hero = blessuresSurLeProfil({
      id: 'h1', name: 'Test', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as Combatant['characteristics'],
      items: [it], talents: [], skills: [], conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(10),
    }) as unknown as Combatant;
    const uid = it.uid;
    const { get, set } = makeHarness([hero]);

    equiperLObjet(get, set, uid, true);

    const after = get().party[0];
    expect((after.items ?? []).find((i) => i.uid === uid)?.equipped).toBe(true);
    expect(activeWeapon(after, uid)).toBeDefined(); // recomputeLoadout a bien tourné (héros)
  });

  it('equiperLObjet sur l’objet d’une possession : bascule equipped sur la possession, SANS recomputeLoadout', () => {
    const it: ItemInstance = { uid: 'selle', label: 'Selle', kind: 'misc', qualities: [], enc: 2, equipped: false } as unknown as ItemInstance;
    const mule = makeMulePossession([it]);
    const { get, set } = makeHarness([], [mule]);

    equiperLObjet(get, set, 'selle', true);

    const after = get().possessions[0];
    expect(after.items.find((i) => i.uid === 'selle')?.equipped).toBe(true);
    expect((after as unknown as Combatant).weapons).toBeUndefined(); // aucun loadout dérivé sur une possession
  });

  it('equiperLObjet rejoué ne change rien : une armure née portée le reste, ses PA comprises ; ôtée, elle tombe', () => {
    const it = itemFromTrappingById('justaucorps-de-cuir', idsDeTest, undefined, undefined, CAT)!;
    it.equipped = true;
    const hero = blessuresSurLeProfil({
      id: 'h1', name: 'Test', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as Combatant['characteristics'],
      items: [it], talents: [], skills: [], conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(10),
    }) as unknown as Combatant;
    recomputeLoadout(hero, CAT);
    const { get, set } = makeHarness([hero]);
    const pa = () => effectiveArmourAt(get().party[0], 'corps', CAT);
    const porte = () => get().party[0].items!.find((i) => i.uid === it.uid)!.equipped;
    const paPortee = pa();
    expect(paPortee, 'témoin : le justaucorps protège le corps').toBeGreaterThan(0);

    equiperLObjet(get, set, it.uid, true);
    equiperLObjet(get, set, it.uid, true);
    expect([porte(), pa()]).toEqual([true, paPortee]);

    equiperLObjet(get, set, it.uid, false);
    equiperLObjet(get, set, it.uid, false);
    expect([porte(), pa()]).toEqual([false, 0]);
  });

  it('transmettreLObjet héros→possession : déplace l’item, met à jour les deux porteurs (recompute héros seulement)', () => {
    const it: ItemInstance = { uid: 'lanterne', label: 'Lanterne', kind: 'misc', qualities: [], enc: 1, equipped: false } as unknown as ItemInstance;
    const hero = { ...twoHeroes([it]).from };
    const mule = makeMulePossession([]);
    const { get, set } = makeHarness([hero], [mule]);

    transmettreLObjet(get, set, 'lanterne', mule.uid);

    const afterHero = get().party.find((h) => h.id === hero.id)!;
    const afterMule = get().possessions.find((p) => p.uid === mule.uid)!;
    expect(afterHero.items ?? []).toHaveLength(0);
    expect(afterMule.items.map((i) => i.uid)).toEqual(['lanterne']);
  });

  it('rangerLObjet sur une possession : range dans un contenant DE LA POSSESSION', () => {
    const sac: ItemInstance = { uid: 'bat', label: 'Bât', kind: 'misc', qualities: [], enc: 1, equipped: false, container: { capacity: 10 } } as unknown as ItemInstance;
    const rations: ItemInstance = { uid: 'rations', label: 'Rations', kind: 'misc', qualities: [], enc: 2, equipped: false } as unknown as ItemInstance;
    const mule = makeMulePossession([sac, rations]);
    const { get, set } = makeHarness([], [mule]);

    rangerLObjet(get, set, 'rations', 'bat');

    const after = get().possessions[0];
    expect(after.items.find((i) => i.uid === 'rations')?.inside).toBe('bat');
  });
});

describe('transmettreLObjet — invariant de CO-LOCALISATION (#723, garde store, source de vérité)', () => {
  it('héros→possession « avec-son-proprietaire » : co-localisés, l’objet arrive', () => {
    const it: ItemInstance = { uid: 'lanterne', label: 'Lanterne', kind: 'misc', qualities: [], enc: 1, equipped: false } as unknown as ItemInstance;
    const hero = { ...twoHeroes([it]).from };
    const mule = makeMulePossession([]); // location par défaut : avec-son-proprietaire
    const { get, set } = makeHarness([hero], [mule]);

    transmettreLObjet(get, set, 'lanterne', mule.uid);

    expect(get().party.find((h) => h.id === hero.id)!.items ?? []).toHaveLength(0);
    expect(get().possessions.find((p) => p.uid === mule.uid)!.items.map((i) => i.uid)).toEqual(['lanterne']);
  });

  it('héros→possession « au-lieu » (à l’écurie ailleurs) : NON co-localisés, NO-OP', () => {
    const it: ItemInstance = { uid: 'lanterne', label: 'Lanterne', kind: 'misc', qualities: [], enc: 1, equipped: false } as unknown as ItemInstance;
    const hero = { ...twoHeroes([it]).from };
    const mule = { ...makeMulePossession([]), location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('altdorf') } } } as Possession;
    const { get, set } = makeHarness([hero], [mule]);

    transmettreLObjet(get, set, 'lanterne', mule.uid);

    expect(get().party.find((h) => h.id === hero.id)!.items ?? []).toHaveLength(1); // reste chez le héros
    expect(get().possessions.find((p) => p.uid === mule.uid)!.items).toHaveLength(0);
  });

  it('héros→possession « embarquée » (sur un navire) : NON co-localisés, NO-OP', () => {
    const it: ItemInstance = { uid: 'lanterne', label: 'Lanterne', kind: 'misc', qualities: [], enc: 1, equipped: false } as unknown as ItemInstance;
    const hero = { ...twoHeroes([it]).from };
    const mule = { ...makeMulePossession([]), location: { kind: 'embarquee', hostUid: 'pos-navire' } } as Possession;
    const { get, set } = makeHarness([hero], [mule]);

    transmettreLObjet(get, set, 'lanterne', mule.uid);

    expect(get().party.find((h) => h.id === hero.id)!.items ?? []).toHaveLength(1);
    expect(get().possessions.find((p) => p.uid === mule.uid)!.items).toHaveLength(0);
  });
});

// Un objet rangé (`inside`) n'est pas en main : `recomputeLoadout` vide son slot, et le repli `LDB 62 l.28` s'applique.
describe('rangerLObjet — ranger l’arme TENUE dans un sac', () => {
  it('l’épée rangée n’est plus en main, et les Mains nues la remplacent', () => {
    const hero = heroWithArmeSimple();
    const epee = hero.items![0];
    const sac = { ...itemFromTrappingById('sac', idsDeTest, undefined, undefined, CAT)!, uid: 'sac-1', equipped: true };
    poserLInventaire(hero, [...hero.items!, sac]);
    recomputeLoadout(hero, CAT);
    expect(activeWeapon(hero, epee.uid)).toBeDefined();
    const { get, set } = makeHarness([hero]);
    rangerLObjet(get, set, epee.uid, 'sac-1');
    const apres = get().party[0];
    expect(apres.items!.find((i) => i.uid === epee.uid)?.inside, 'l’épée est rangée').toBe('sac-1');
    expect(activeWeapon(apres, epee.uid), 'elle n’est plus en main').toBeUndefined();
    expect(apres.weapons.map((w) => w.label)).toEqual(['Mains nues']);
  });
});

// Un objet mis en main sort de son contenant : l'arme achetée (rangée d'office, `autoStowNewItem`) se choisit au set.
describe('garnirLaPanoplie — une arme ACHETÉE, rangée dans un sac, choisie au set', () => {
  it('elle est en main, et n’est plus dans le sac', () => {
    const base = blessuresSurLeProfil({ id: 'h1', label: 'Test', camp: 'groupe', characteristics: { force: 30, endurance: 30 }, items: [{ ...itemFromTrappingById('sac-a-dos', idsDeTest, undefined, undefined, CAT)!, uid: 'sac-1', equipped: true }], weapons: [], talents: [], skills: [], traits: [], activeEffects: [], conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(10) }) as unknown as Combatant;
    recomputeLoadout(base, CAT);
    const hero = avecObjet(base, itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!, CAT);
    const achat = hero.items!.find((i) => i.kind === 'melee')!;
    expect(achat.inside, 'rangée d’office à l’achat').toBe('sac-1');
    const { get, set } = makeHarness([hero]);
    garnirLaPanoplie(get, set, 'h1', activeLoadout(hero)!.id, 'main', achat.uid);
    const apres = get().party[0];
    expect(activeWeapon(apres, achat.uid), 'en main').toBeDefined();
    expect(apres.items!.find((i) => i.uid === achat.uid)?.inside, 'hors du sac').toBeUndefined();
  });
});
