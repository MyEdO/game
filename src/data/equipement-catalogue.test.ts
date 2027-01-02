import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armeDePosteDeTest } from '../engine/objetsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { apparencesCandidates } from '../engine/items/apparence';
import { recomputeLoadout, ensureDefaultLoadout, equipConflicts, tientUneArme } from '../engine/items/armesDuPorteur';
import { totalEncumbrance, maxEncumbrance, emptyArmour, itemsEncumbrance } from '../engine/items/charge';
import { itemFromTrappingById, gabaritDObjet } from '../engine/items/gabarit';
import {
  weaponWithAmmo,
  compatibleAmmo,
  selectedAmmo,
  porteeDeTir,
  loadWeapon,
  loadedAmmo,
  chargeLArme,
  ammoFamily,
  libelleMunitionRequise,
} from '../engine/items/munitions';
import { endommagerLEquipementPorte } from '../engine/items/usure';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { loadoutSetSlot, weaponFromItem, profilDArmeDuGabarit } from '../engine/items/lots';
import { setADeuxMains, isOffHandEligible } from '../engine/items/maniement';
import { armourLayer, isCapeItem } from '../engine/items/port';
import { emplacementDArmure, emplacementDeCape, wornArmourPoints } from '../engine/items/armure';
import { damageString, reachIdOf, reachRankOf, isUnarmed } from '../engine/items/arme';
import { hydratePoste, mannedPosteWeapon } from '../engine/items/postes';
import { itemLabel } from '../engine/items/don';
import { inventaireTire } from '../engine/inventaire.testkit';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { apparencesAdmissiblesDObjet } from './apparencesObjets';
import { effectiveWeaponRange } from '../engine/weaponDamage';
import { createHero } from '../engine/character';
import { rangeBandName } from '../engine/combat';
import { findTrappingById, findSiegeEngineById, trappings } from '.';
import { makeRNG } from '../engine/dice';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

describe('itemLabel — id STABLE → libellé FR (jamais l’id brut)', () => {
  it('un objet CATALOGUÉ rangé affiche le libellé FR, jamais son id kebab-case (même si name a dérivé)', () => {
    const it = itemFromTrappingById('epee-batarde', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    it.label = 'epee-large'; // name FAUTIF (save ancienne / donnée corrompue) : ne doit PAS fuir à l'affichage
    it.inside = 'sac-1'; // objet RANGÉ dans un contenant
    expect(itemLabel(it, catalogueDuProcessus())).toBe('Épée bâtarde');
    expect(itemLabel(it, catalogueDuProcessus())).not.toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)+$/); // aucun id kebab-case rendu
  });
});

describe('weaponHands (latéralité)', () => {
  it('itemFromTrappingById pose `hands` depuis le champ typé — mêlée ET distance', () => {
    expect(itemFromTrappingById('arc', idsDeTest, undefined, undefined, catalogueDuProcessus())?.hands).toBe(2);
    expect(itemFromTrappingById('arbalete-de-poing', idsDeTest, undefined, undefined, catalogueDuProcessus())?.hands).toBe(1);
    expect(itemFromTrappingById('pistolet', idsDeTest, undefined, undefined, catalogueDuProcessus())?.hands).toBe(1);
    expect(itemFromTrappingById('hallebarde', idsDeTest, undefined, undefined, catalogueDuProcessus())?.hands).toBe(2);
  });
  it('Poudre noire/Ingénierie classées par le champ typé `hands` (LDB 62) : arquebuses 2 mains, pistolets 1 main', () => {
    expect(itemFromTrappingById('arquebuse', idsDeTest, undefined, undefined, catalogueDuProcessus())?.hands).toBe(2);
    expect(itemFromTrappingById('tromblon', idsDeTest, undefined, undefined, catalogueDuProcessus())?.hands).toBe(2);
    expect(itemFromTrappingById('long-fusil-d-hochland', idsDeTest, undefined, undefined, catalogueDuProcessus())?.hands).toBe(2);
    expect(itemFromTrappingById('pistolet-a-repetition', idsDeTest, undefined, undefined, catalogueDuProcessus())?.hands).toBe(1);
  });
});

describe('itemFromTrappingById — Allonge (mêlée) ⊥ Portée (distance), LDB 62', () => {
  it('arme à distance : reach nul, Portée dérivée en mètres (pas de doublon « Allonge 50 · Portée 50 »)', () => {
    const arc = itemFromTrappingById('arc', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    expect(arc.kind).toBe('distance');
    expect(arc.reach).toBeNull(); // un projectile n'a pas d'Allonge
    expect(arc.range).toBe(50);
  });
  it('arme de mêlée : Allonge renseignée, pas de Portée', () => {
    const hall = itemFromTrappingById('hallebarde', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    expect(hall.kind).toBe('melee');
    expect(hall.reach).toBe('Longue');
    expect(hall.range).toBeNull();
  });
});

it('l’aperçu d’une arme ignore l’UID de l’objet du catalogue fourni', () => {
  const objet = itemFromTrappingById('epee-batarde', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
  expect(profilDArmeDuGabarit(objet, catalogueDuProcessus())).not.toHaveProperty('uid');
  expect(weaponFromItem(objet, undefined, undefined, undefined, catalogueDuProcessus()).uid).toBe(objet.uid);
});

describe('isOffHandEligible (LDB 14 l.136 — main secondaire)', () => {
  it('arme à distance NON-pistolet (Arc) → exclue', () => {
    expect(isOffHandEligible(itemFromTrappingById('arc', idsDeTest, undefined, undefined, catalogueDuProcessus())!, catalogueDuProcessus())).toBe(false);
  });
  it('pistolet (Atout Pistolet) → éligible ; Arbalète de poing (même Atout) aussi', () => {
    expect(isOffHandEligible(itemFromTrappingById('pistolet', idsDeTest, undefined, undefined, catalogueDuProcessus())!, catalogueDuProcessus())).toBe(true);
    expect(isOffHandEligible(itemFromTrappingById('arbalete-de-poing', idsDeTest, undefined, undefined, catalogueDuProcessus())!, catalogueDuProcessus())).toBe(true);
  });
});

describe('unarmedWeapon (Mains nues canoniques, LDB 62 l.28)', () => {
  it('dérivées du trapping : +BF+0, Personnelle, Inoffensive (pas +BF-2)', () => {
    const u = unarmedWeapon(undefined, catalogueDuProcessus());
    expect(damageString(u.damage)).toBe('+BF+0');
    expect(u.reach).toBe('Personnelle');
    expect(u.qualities.some((q) => q.id === 'inoffensive')).toBe(true); // runtime = id de qualité (pas le libellé)
    expect(u.hand).toBe('main');
  });
});

describe('machine de guerre (Qualité `equipe` — ADE II 29 l.124) : jamais en loadout SOLO', () => {
  const heroWith = (items: ItemInstance[], lo?: { loadouts: any[]; activeLoadoutId: string }): Combatant =>
    (blessuresSurLeProfil({ id: 'h', label: 'H', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as any, items,
       talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: elanFixe(0), ...lo }) as unknown as Combatant);

  it('le catalogue expose les deux balistes du catalogue des engins de siège', () => {
    const engins = collectionDuCatalogue('siegeEngines', catalogueDuProcessus());
    expect(engins.length).toBeGreaterThan(0);
    expect(engins.every((t) => t.subType?.id === 'armes-de-siege')).toBe(true);
    expect(engins.filter((t) => t.id === 'baliste' || t.id === 'baliste-ade2').map((t) => [t.id, t.source.book]))
      .toEqual([['baliste', 'aux-armes'], ['baliste-ade2', 'archives-de-l-empire-2']]);
  });

  it('un engin ne s’instancie pas comme objet de sac', () => {
    expect(itemFromTrappingById('belier-ade2', idsDeTest, undefined, undefined, catalogueDuProcessus())).toBeNull();
    expect(itemFromTrappingById('baliste', idsDeTest, undefined, undefined, catalogueDuProcessus())).toBeNull();
  });

  it('belier-ade2 : sous-type armes-de-siege et empreinte 2 (#210, ADE II 29 l.130/149)', () => {
    const t = findSiegeEngineById('belier-ade2')!;
    expect(t.subType?.id).toBe('armes-de-siege');
    expect(t.siegeFootprint).toBe(2);
  });

  it('set par défaut : une baliste équipée n’amorce aucun set, l’arme ordinaire seule y entre', () => {
    const epee = { ...itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'e', equipped: true };
    const baliste = { ...hydratePoste({ engin: { id: 'baliste' } }, 'b', catalogueDuProcessus()).item, equipped: true };
    const c = heroWith([epee, baliste]);
    recomputeLoadout(c, catalogueDuProcessus());
    expect(c.loadouts!.map((lo) => [lo.main, lo.secondaire])).toEqual([['e', undefined], [undefined, undefined]]);
  });

  it('élagage : un set qui désigne une baliste (sauvegarde existante) se vide au premier recalcul', () => {
    const baliste = { ...hydratePoste({ engin: { id: 'baliste' } }, 'b', catalogueDuProcessus()).item, equipped: true };
    const c = heroWith([baliste], { loadouts: [{ id: 'l', main: 'b', secondaire: 'b' }], activeLoadoutId: 'l' });
    recomputeLoadout(c, catalogueDuProcessus());
    expect(c.loadouts).toEqual([{ id: 'l' }]);
    expect(c.weapons.map((w) => w.builtinId)).toEqual(['mains-nues']);
  });
});

describe('ensureDefaultLoadout', () => {
  const w = (uid: string, name: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, damage: { plusBF: true, flat: 4 }, ...p } as ItemInstance);
  const hero = (items: ItemInstance[]): Combatant =>
    ({ id: 'h', label: 'H', camp: 'groupe', items } as unknown as Combatant);

  it('le 2nd set tient une 2e arme à distance éligible en secondaire sous une principale éligible à 1 main, au porteur du Maniement de deux armes (LDB 14 l.136)', () => {
    const pistolet = (uid: string) => ({ ...itemFromTrappingById('pistolet', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid, equipped: true });
    const arc = w('arc', 'Arc', { kind: 'distance', subType: 'Arc', hands: 2, equipped: true, damage: { plusBF: false, flat: 9 } });
    const deuxArmes = (items: ItemInstance[]) => ({ ...hero(items), talents: [{ talentId: 'maniement-de-deux-armes', times: 1 }] }) as Combatant;
    const deux = deuxArmes([pistolet('p1'), pistolet('p2')]);
    ensureDefaultLoadout(deux, catalogueDuProcessus());
    expect(deux.loadouts![1]).toMatchObject({ main: 'p1', secondaire: 'p2' });
    const sousLArc = deuxArmes([arc, pistolet('p2')]);
    ensureDefaultLoadout(sousLArc, catalogueDuProcessus());
    expect([sousLArc.loadouts![1].main, sousLArc.loadouts![1].secondaire], 'l’arc tient les deux mains').toEqual(['arc', undefined]);
    const sousLaFronde = deuxArmes([{ ...itemFromTrappingById('fronde', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'f1', equipped: true }, pistolet('p2')]);
    ensureDefaultLoadout(sousLaFronde, catalogueDuProcessus());
    expect(sousLaFronde.loadouts![1].secondaire, 'la fronde n’est pas de la paire').toBeUndefined();
  });

  // Héros CRÉÉ (`createHero`) : le Set I se compose depuis `objetDeSlot` seul, sans lire `equipped`.
  const set1DeCarriere = (careerId: string) => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: 'x', seed: 1 });
    const tid = (uid?: string) => (uid ? h.items?.find((i) => i.uid === uid)?.trappingId : undefined);
    return { main: tid(h.loadouts?.[0].main), secondaire: tid(h.loadouts?.[0].secondaire) };
  };

  it('Garde (arme à 1 main + targe) : la targe en secondaire', () => {
    expect(set1DeCarriere('garde')).toEqual({ main: 'arme-simple', secondaire: 'bouclier-targe' });
  });

  it('Sorcier (bâton de combat à 2 mains + dague) : aucun secondaire', () => {
    expect(set1DeCarriere('sorcier')).toEqual({ main: 'baton-de-combat', secondaire: undefined });
  });

  it('Soldat (arme à 1 main + dague, ni bouclier ni Maniement de deux armes) : aucun secondaire (LDB 10 l.763-769)', () => {
    expect(set1DeCarriere('soldat')).toEqual({ main: 'arme-simple', secondaire: undefined });
  });
});

describe('couches d’armure (LDB 63) — armourLayer / equipConflicts', () => {
  const hero = (items: ItemInstance[]): Combatant => ({ id: 'h', items } as unknown as Combatant);

  it('armourLayer lit la donnée réelle : Cuir souple / Flexible (Mailles) / rigide (Cuir bouilli, Plate)', () => {
    expect(armourLayer(itemFromTrappingById('justaucorps-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!, catalogueDuProcessus())).toBe('souple'); // subType Cuir souple (LDB 63 l.39)
    expect(armourLayer(itemFromTrappingById('chemise-de-mailles', idsDeTest, undefined, undefined, catalogueDuProcessus())!, catalogueDuProcessus())).toBe('flexible'); // qualité Flexible (LDB 63 l.47)
    expect(armourLayer(itemFromTrappingById('plastron-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!, catalogueDuProcessus())).toBe('rigide'); // Cuir bouilli
    expect(armourLayer(itemFromTrappingById('plastron', idsDeTest, undefined, undefined, catalogueDuProcessus())!, catalogueDuProcessus())).toBe('rigide'); // Plate
  });

  it('2 cuirs souples sur le Corps = conflit ; souple + maille + plate se superposent sans conflit', () => {
    const justau = { ...itemFromTrappingById('justaucorps-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true };
    const veste = itemFromTrappingById('veste-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!; // souple, Bras+Corps
    const maille = { ...itemFromTrappingById('chemise-de-mailles', idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true };
    const plastron = { ...itemFromTrappingById('plastron', idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true };
    const c = hero([justau, veste, maille, plastron]);
    expect(equipConflicts(c, veste, catalogueDuProcessus()).map((i) => i.trappingId)).toEqual(['justaucorps-de-cuir']); // même couche, loc commune
    expect(equipConflicts(c, justau, catalogueDuProcessus())).toEqual([]); // déjà porté : maille/plate = autres couches
    expect(equipConflicts(c, maille, catalogueDuProcessus())).toEqual([]);
    expect(equipConflicts(c, plastron, catalogueDuProcessus())).toEqual([]);
  });

  it('pas de conflit sans localisation commune (calotte vs justaucorps, tous deux souples)', () => {
    const calotte = { ...itemFromTrappingById('calotte-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true };
    const justau = itemFromTrappingById('justaucorps-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    expect(equipConflicts(hero([calotte, justau]), justau, catalogueDuProcessus())).toEqual([]);
  });

  it('la cape du catalogue publie sa racine sans recopier le défaut sur l’instance', () => {
    const cape = itemFromTrappingById('cape', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    expect(apparencesCandidates(cape, catalogueDuProcessus())).toEqual(['cape']);
    expect(apparencesAdmissiblesDObjet(cape).map((a) => a.id)).toContain('cape');
    expect(Object.prototype.hasOwnProperty.call(cape, 'apparence')).toBe(false);
  });

  it('isCapeItem reconnaît Cape/Manteau (trappings sans stats) ; une seule cape portée', () => {
    const cape = { ...itemFromTrappingById('cape', idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true };
    const manteau = itemFromTrappingById('manteau', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    expect(isCapeItem(cape)).toBe(true);
    expect(isCapeItem(manteau)).toBe(true);
    expect(isCapeItem(itemFromTrappingById('justaucorps-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!)).toBe(false);
    expect(equipConflicts(hero([cape, manteau]), manteau, catalogueDuProcessus()).map((i) => i.trappingId)).toEqual(['cape']);
  });

  it('emplacement couche × zone : la pièce portée de la couche, et les candidates qui couvrent la zone dans cette couche', () => {
    const justau = { ...itemFromTrappingById('justaucorps-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'justau', equipped: true }; // souple, Corps
    const veste = { ...itemFromTrappingById('veste-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'veste' }; // souple, Bras+Corps
    const calotte = { ...itemFromTrappingById('calotte-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'calotte' }; // souple, Tête
    const maille = { ...itemFromTrappingById('chemise-de-mailles', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'maille' }; // flexible, Corps
    const items = [justau, veste, calotte, maille];
    const corpsSouple = emplacementDArmure(items, ['corps'], 'souple', catalogueDuProcessus());
    expect(corpsSouple.porte?.uid).toBe('justau');
    expect(corpsSouple.candidats.map((i) => i.uid)).toEqual(['veste']);
    const brasSouple = emplacementDArmure(items, ['brasG', 'brasD'], 'souple', catalogueDuProcessus());
    expect(brasSouple.porte).toBeUndefined();
    expect(brasSouple.candidats.map((i) => i.uid)).toEqual(['veste']);
    expect(emplacementDArmure(items, ['corps'], 'flexible', catalogueDuProcessus()).candidats.map((i) => i.uid)).toEqual(['maille']);
    expect(emplacementDArmure(items, ['corps'], 'rigide', catalogueDuProcessus())).toEqual({ porte: undefined, candidats: [] });
  });

  it('emplacement Cape : la cape portée, et les autres capes ; jamais une armure', () => {
    const cape = { ...itemFromTrappingById('cape', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'cape', equipped: true };
    const manteau = { ...itemFromTrappingById('manteau', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'manteau' };
    const justau = { ...itemFromTrappingById('justaucorps-de-cuir', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'justau' };
    const e = emplacementDeCape([cape, manteau, justau]);
    expect(e.porte?.uid).toBe('cape');
    expect(e.candidats.map((i) => i.uid)).toEqual(['manteau']);
  });

  it('inventaireDesDotations n’équipe qu’UNE pièce par couche × localisation (meilleure PA)', () => {
    const items = inventaireTire((['justaucorps-de-cuir', 'veste-de-cuir', 'chemise-de-mailles', 'plastron'] as const).map((id) => ({ id })), makeRNG(1), idsDeTest, catalogueDuProcessus());
    const worn = items.filter((i) => i.equipped).map((i) => i.trappingId);
    // Justaucorps et Veste sont tous deux Cuir souple sur le Corps → une seule des deux portée.
    expect(worn).toContain('chemise-de-mailles');
    expect(worn).toContain('plastron');
    expect(worn.filter((id) => id === 'justaucorps-de-cuir' || id === 'veste-de-cuir')).toHaveLength(1);
  });

  it('inventaireDesDotations garde au sac, sans l’équiper, l’armure de monture d’une dotation (#4135)', () => {
    const items = inventaireTire([{ id: 'justaucorps-de-cuir' }, { id: 'barde' }], makeRNG(1), idsDeTest, catalogueDuProcessus());
    expect(items.map((i) => [i.trappingId, i.equipped])).toEqual([['justaucorps-de-cuir', true], ['barde', false]]);
    expect(wornArmourPoints(items, undefined, catalogueDuProcessus())).toEqual(wornArmourPoints(inventaireTire([{ id: 'justaucorps-de-cuir' }], makeRNG(1), idsDeTest, catalogueDuProcessus()), undefined, catalogueDuProcessus()));
  });

  it('inventaireDesDotations fusionne les Atouts ATTACHÉS de la ref (`qualities`) aux qualités de base du catalogue (#657 Lot 1)', () => {
    const [item] = inventaireTire([{ id: 'epee-batarde', qualities: [{ id: 'solide' }] }], makeRNG(1), idsDeTest, catalogueDuProcessus());
    const ids = item.qualities.map((q) => q.id);
    expect(ids).toContain('solide'); // Atout ATTACHÉ (joker de qualité résolu)
    expect(ids).toContain('devastatrice'); // qualité de BASE du catalogue, conservée
    expect(ids).toContain('defensive');
  });

  it('inventaireDesDotations préserve la `value` (Indice) d\'un Atout ATTACHÉ — « Solide 3 » (correctif juge Lot 1)', () => {
    const [item] = inventaireTire([{ id: 'epee-batarde', qualities: [{ id: 'solide', value: 3 }] }], makeRNG(1), idsDeTest, catalogueDuProcessus());
    expect(item.qualities.find((q) => q.id === 'solide')).toEqual({ id: 'solide', value: 3 });
  });
});

describe('inventaireDesDotations — vêtements et accessoires portés par défaut (LDB 61 l.21)', () => {
  it('vêtements, première cape et bottes portés, seconde cape au sac ; Encombrement réduit de 1 par objet porté', () => {
    const items = inventaireTire((['vetements', 'cape', 'cape', 'bottes'] as const).map((id) => ({ id })), makeRNG(1), idsDeTest, catalogueDuProcessus());
    expect(items.map((i) => [i.trappingId, !!i.equipped])).toEqual([['vetements', true], ['cape', true], ['cape', false], ['bottes', true]]);
    const attendu = items.reduce((s, i) => s + Math.max(0, (i.enc ?? 0) - (i.equipped ? 1 : 0)), 0);
    expect(itemsEncumbrance(items, catalogueDuProcessus())).toBe(attendu);
  });
});

describe('inventaireDesDotations — quantité d’une dotation (LDB 74 l.41 ; `merchantFlow`)', () => {
  it('« 1d10 Bandages » : autant d’objets que le dé tiré sur le RNG injecté (makeRNG(5) → 7), sans `qty`', () => {
    const items = inventaireTire([{ id: 'bandages', count: { roll: { n: 1, sides: 10 } } }], makeRNG(5), idsDeTest, catalogueDuProcessus());
    expect(items.map((i) => [i.trappingId, i.qty])).toEqual(Array.from({ length: 7 }, () => ['bandages', undefined]));
    expect(new Set(items.map((i) => i.uid)).size).toBe(7);
  });
  it('une munition garde sa quantité en un seul paquet', () => {
    const items = inventaireTire([{ id: 'fleche', count: { fixed: 12 } }], makeRNG(5), idsDeTest, catalogueDuProcessus());
    expect(items.map((i) => i.qty)).toEqual([12]);
  });
  it('Petites munitions et poudre : un lot de 12 à l’achat (AA 62 l.67)', () => {
    expect(itemFromTrappingById('petites-munitions-et-poudre', idsDeTest, undefined, undefined, catalogueDuProcessus())!.qty).toBe(12);
  });
});

describe('items — recomputeLoadout / encombrement', () => {
  it('Crochet porté (prothèse) fournit une arme « Dague » (+BF+2, LDB 73)', () => {
    const c = { conditions: [], skills: [], characteristics: { force: 30, endurance: 30 }, items: [{ ...itemFromTrappingById('crochet', idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true }] } as unknown as Combatant;
    recomputeLoadout(c, catalogueDuProcessus());
    const cr = c.weapons.find((w) => w.label === 'Crochet');
    expect(damageString(cr!.damage)).toBe('+BF+2');
  });

  it('maxEncumbrance : +2 par niveau de Costaud (LDB talents)', () => {
    const c = { conditions: [], skills: [], characteristics: { force: 30, endurance: 30 }, talents: [{ talentId: 'costaud', times: 1 }] } as unknown as Combatant;
    expect(maxEncumbrance(c)).toBe(3 + 3 + 2); // BF+BE + Costaud×2
  });

  it("catalogue ogre réel (`massue-ogre`) : Enc au total = son Enc de catalogue tel quel (2), jamais doublé", () => {
    const massue = itemFromTrappingById('massue-ogre', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    expect(massue.sizeFor).toBe('grande');
    const c = { items: [{ ...massue, equipped: false }] } as unknown as Combatant;
    expect(totalEncumbrance(c, catalogueDuProcessus())).toBe(2);
  });

  it('itemFromTrappingById : objet du catalogue = identifié (qualités connues) (#2)', () => {
    const it = itemFromTrappingById('hallebarde', idsDeTest, undefined, undefined, catalogueDuProcessus());
    expect(it).toBeTruthy();
    expect(it!.identified).not.toBe(false); // connu (undefined = identifié par défaut)
  });
});

describe('isWearable — objet PORTABLE sur le corps (#640, LDB 61 l.21 / LDB 73)', () => {
  it('contrat anti-exploit : un misc TRANSPORTÉ équipé ne réduit PAS son Enc, un vêtement équipé le réduit de 1 (LDB 61 l.21)', () => {
    const corde = itemFromTrappingById('corde', idsDeTest, undefined, undefined, catalogueDuProcessus())!; // possessions-diverses, enc 1
    expect(corde.subType).toBe('possessions-diverses');
    const equippedCorde = { items: [{ ...corde, equipped: true }] } as unknown as Combatant;
    expect(totalEncumbrance(equippedCorde, catalogueDuProcessus())).toBe(corde.enc); // pas de réduction : la corde se TRANSPORTE

    const vetements = itemFromTrappingById('vetements', idsDeTest, undefined, undefined, catalogueDuProcessus())!; // vetements-et-accessoires, enc 1
    expect(vetements.subType).toBe('vetements-et-accessoires');
    const equippedVetements = { items: [{ ...vetements, equipped: true }] } as unknown as Combatant;
    expect(totalEncumbrance(equippedVetements, catalogueDuProcessus())).toBe(Math.max(0, vetements.enc - 1));
  });
});

/** LDB 85 l.325, l.447 ; LDB 63 l.19 ; LDB 62 l.133 */
describe('endommagerLEquipementPorte — toutes les Armures et Armes portées subissent 1 Dégât', () => {
  const porteur = (items: ItemInstance[], main?: string, off?: string): Combatant => {
    const c = (blessuresSurLeProfil({ id: 'h', label: 'H', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as any, items, armour: emptyArmour(),
      talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: elanFixe(0),
      loadouts: [{ id: 'l1', name: 'set', main, secondaire: off }], activeLoadoutId: 'l1' }) as unknown as Combatant);
    recomputeLoadout(c, catalogueDuProcessus());
    return c;
  };

  it('Arme improvisée du catalogue : inutile dès son premier Dégât (LDB 62 l.133)', () => {
    const it0 = { ...itemFromTrappingById('arme-improvisee', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'chaise', equipped: true };
    const c = porteur([it0], 'chaise');
    expect(endommagerLEquipementPorte(c, catalogueDuProcessus()).faits).toMatchObject([{ objet: { id: 'arme-improvisee' }, issue: 'brisee' }]);
    expect(c.items![0].destroyed).toBe(true);
    expect(tientUneArme(c.weapons)).toBe(false);
  });
});

describe('Munitions & rechargement', () => {
  it('itemFromTrappingById lit subType + qty (préfixe) pour une munition', () => {
    const fleche = itemFromTrappingById('fleche', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    expect(fleche.kind).toBe('ammo');
    expect(fleche.subType).toBe('arc'); // id de Groupe
    expect(fleche.qty).toBe(12);
    expect(fleche.qualities.some((q) => q.id === 'empaleuse')).toBe(true); // runtime = id
  });
  it('weaponWithAmmo combine Dégâts (concaténés) et fusionne les Atouts', () => {
    const arc: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [], subType: 'arc', reload: 0 };
    const fleche = itemFromTrappingById('fleche', idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    const w = weaponWithAmmo(arc, fleche, catalogueDuProcessus());
    expect(w.qualities.some((q) => q.id === 'empaleuse')).toBe(true); // runtime = id
    // LDB 62 l.113
    expect(damageString(w.damage)).toBe('+9');
  });
  describe('weaponWithAmmo : qualité de la munition majorée (+N) ou à Indice (#4346, #4361)', () => {
    const arme = (id: string) => weaponFromItem(itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogueDuProcessus())!, undefined, undefined, undefined, catalogueDuProcessus());
    const tir = (armeId: string, munitionId: string) => weaponWithAmmo(
      findSiegeEngineById(armeId) ? armeDePosteDeTest(armeId) : arme(armeId),
      itemFromTrappingById(munitionId, idsDeTest, undefined, undefined, catalogueDuProcessus())!,
      catalogueDuProcessus(),
    );
    const indice = (w: Weapon, id: string) => w.qualities.find((q) => q.id === id)?.value;
    it.each([
      ['tromblon', 'petites-munitions-et-poudre', 'a-explosion', 4], // Explosion 3 + 1 : LDB 62 l.121, arbitrage #4346 « +1 (Recommandé) »
      ['tromblon-a-meche', 'petites-munitions-et-poudre', 'a-explosion', 1], // arme sans Explosion : arbitrage #4346 « La qualité à N (Recommandé) »
      ['tromblon-a-meche', 'ferraille-et-poudre', 'tir-de-zone', 6], // Tir de zone 3 + 3 : AA 62 l.64
      ['mortier-a-main', 'grappin-munition', 'recharge', 4], // Recharge 2 + 2 : AA 62 l.65
      ['mortier-ade2', 'bombe-incendiaire-mortier', 'a-explosion', 4], // la munition remplace : arbitrage #4361 « Celle de la munition (Recommandé) »
      ['canon-ade2', 'boulet-et-poudre', 'a-explosion', 2],
    ])('%s + %s : %s %d, et l’arme tirée ne porte aucune majoration', (armeId, munitionId, qualite, attendu) => {
      const w = tir(armeId, munitionId);
      expect(indice(w, qualite)).toBe(attendu);
      expect(w.qualities.filter((q) => q.majoration != null)).toEqual([]);
    });
    it('`reload` de l’arme tirée suit la Recharge fusionnée : mortier à main + grappin → 4 (AA 62 l.65 ; #4417)', () => {
      expect(tir('mortier-a-main', 'grappin-munition').reload).toBe(4);
    });
    it('une qualité de munition sans Indice laisse celle de l’arme inchangée (Empaleuse de la Flèche)', () => {
      const arc: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [{ id: 'empaleuse' }], subType: 'arc', reload: 0 };
      expect(weaponWithAmmo(arc, itemFromTrappingById('fleche', idsDeTest, undefined, undefined, catalogueDuProcessus())!, catalogueDuProcessus()).qualities).toEqual([{ id: 'empaleuse' }]);
    });
  });
  it('compatibleAmmo filtre par subType et qty>0', () => {
    const c = { items: [itemFromTrappingById('fleche', idsDeTest, undefined, undefined, catalogueDuProcessus()), itemFromTrappingById('carreau', idsDeTest, undefined, undefined, catalogueDuProcessus())] } as unknown as Combatant;
    const arc: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], subType: 'arc', reload: 0 };
    const list = compatibleAmmo(findTrappingById, c, arc, catalogueDuProcessus());
    expect(list.length).toBe(1);
    expect(list[0].label).toBe('Flèche');
  });
  it('compatibleAmmo : Poudre noire ET Ingénierie acceptent les munitions « Poudre noire et ingénierie » (LDB 62 l.118)', () => {
    const c = { items: [itemFromTrappingById('balle-et-poudre', idsDeTest, undefined, undefined, catalogueDuProcessus())] } as unknown as Combatant;
    const pistolet: Weapon = { label: 'Pistolet', type: 'distance', damage: { plusBF: false, flat: 8 }, qualities: [{ id: 'pistolet' }], subType: 'poudre-noire', reload: 1 };
    const arqRep: Weapon = { label: 'Arquebus à répétition', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], subType: 'ingenierie', reload: 5 };
    expect(compatibleAmmo(findTrappingById, c, pistolet, catalogueDuProcessus()).map((a) => a.label)).toContain('Balle et Poudre');
    expect(compatibleAmmo(findTrappingById, c, arqRep, catalogueDuProcessus()).map((a) => a.label)).toContain('Balle et Poudre');
  });
  it('compatibleAmmo : une arme de siège ne charge que les munitions de sa fiche (AA 78 l.17 ; MDG 57 l.45-59)', () => {
    const c = { items: ['carreau-de-baliste', 'mitraille-et-poudre', 'bombe-de-mortier'].map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogueDuProcessus())) } as unknown as Combatant;
    const canon = armeDePosteDeTest('canon-moyen');
    expect(compatibleAmmo(findTrappingById, c, canon, catalogueDuProcessus()).map((a) => a.trappingId)).toEqual(['mitraille-et-poudre']);
  });
  describe('munitions d’Aux Armes : chacune se charge dans sa famille d’arme (AA 59 l.29-44, AA 62 l.54-68 ; #4356)', () => {
    const MUNITIONS_AA = ['baton-pointu', 'fleche-barbelee', 'fleche-bodkin', 'bille-de-plomb', 'caillou', 'balle-de-gros-calibre-et-poudre', 'bombe-explosive', 'cartouche-en-papier', 'cartouche-et-poudre-de-precision', 'ferraille-et-poudre', 'grappin-munition', 'poudre-impregnee-d-aqshy'];
    const porteur = () => ({ items: MUNITIONS_AA.map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogueDuProcessus())!) }) as unknown as Combatant;
    const arme = (id: string) => weaponFromItem(itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogueDuProcessus())!, undefined, undefined, undefined, catalogueDuProcessus());
    const chargees = (id: string) => compatibleAmmo(findTrappingById, porteur(), arme(id), catalogueDuProcessus()).map((a) => a.trappingId);
    it('Arc : bâton pointu, flèches barbelée et bodkin, rien d’autre (AA 59 l.35-39)', () => {
      expect(chargees('arc').sort()).toEqual(['baton-pointu', 'fleche-barbelee', 'fleche-bodkin']);
    });
    it('Fronde : bille de plomb et caillou, rien d’autre (AA 59 l.41-43)', () => {
      expect(chargees('fronde').sort()).toEqual(['bille-de-plomb', 'caillou']);
    });
    it.each([
      ['tromblon', ['ferraille-et-poudre']], // AA 62 l.50
      ['arquebuse', ['cartouche-en-papier', 'cartouche-et-poudre-de-precision', 'poudre-impregnee-d-aqshy']], // AA 64 l.15-17, l.29
      ['haquebute', ['balle-de-gros-calibre-et-poudre']], // AA 64 l.5
      ['mortier-a-main', ['balle-de-gros-calibre-et-poudre', 'bombe-explosive', 'grappin-munition']], // AA 64 l.5, l.9, l.21
    ])('%s charge %j (AA 62 l.56)', (id, attendues) => {
      expect(chargees(id)).toEqual(expect.arrayContaining(attendues));
    });
    it('Porte : la Ferraille chargée dans un tromblon part au tir avec ses Dégâts, Infecté et sa Portée moitié (AA 62 l.64, AA 64 l.19)', () => {
      const c = porteur();
      const tromblon = { ...arme('tromblon'), ammoUid: c.items!.find((a) => a.trappingId === 'ferraille-et-poudre')!.uid };
      loadWeapon(findTrappingById, c, tromblon, undefined, catalogueDuProcessus());
      const munition = loadedAmmo(findTrappingById, c, tromblon, catalogueDuProcessus())!;
      expect(munition.trappingId).toBe('ferraille-et-poudre');
      const tir = weaponWithAmmo(tromblon, munition, catalogueDuProcessus());
      expect(damageString(tir.damage)).toBe('+7');
      expect(tir.qualities.some((q) => q.id === 'infecte')).toBe(true);
      expect(porteeDeTir(findTrappingById, c, tromblon, catalogueDuProcessus())).toBe(10);
    });
  });
  describe('chargeLArme : une arme qui nomme ses munitions ne charge qu’elles ; les autres, leur famille moins les munitions nommées (#4360)', () => {
    const objet = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogueDuProcessus())!;
    const distances = trappings.filter((t) => t.categorie === 'distance');
    const munitions = trappings.filter((t) => t.categorie === 'ammunition');
    const charge = (armeId: string, munitionId: string) => chargeLArme(findTrappingById, objet(munitionId), objet(armeId), catalogueDuProcessus());
    const armesQuiChargent = (munitionId: string) => distances.filter((a) => charge(a.id, munitionId)).map((a) => a.id).sort();
    it('Pistolet : balle et poudre seule parmi les munitions à poudre que le livre réserve (LDB 62 l.129 ; AA 64 l.5, l.9, l.21 ; ADE II 12 l.67)', () => {
      expect(charge('pistolet', 'balle-et-poudre')).toBe(true);
      for (const m of ['petites-munitions-et-poudre', 'munitions-improvisees-et-poudre', 'ferraille-et-poudre', 'balle-crache-plomb', 'boulet-crache-plomb', 'grappin-munition', 'bombe-explosive'])
        expect(charge('pistolet', m), m).toBe(false);
    });
    it.each(['tromblon', 'tromblon-a-meche'])('%s : petites munitions, ferraille, munitions improvisées (LDB 62 l.129 ; AA 62 l.50)', (id) => {
      for (const m of ['petites-munitions-et-poudre', 'ferraille-et-poudre', 'munitions-improvisees-et-poudre']) expect(charge(id, m), m).toBe(true);
    });
    it.each([
      ['grappin-munition', ['mortier-a-main']], // AA 64 l.21
      ['bombe-explosive', ['mortier-a-main']], // AA 64 l.9-11
      ['balle-de-gros-calibre-et-poudre', ['haquebute', 'mortier-a-main']], // AA 64 l.5
      ['balle-crache-plomb', ['canon-crache-plomb']], // ADE II 12 l.67
      ['boulet-crache-plomb', ['canon-crache-plomb']], // ADE II 12 l.67
    ])('les armes à distance qui chargent %s : exactement %j', (munitionId, attendues) => {
      expect(armesQuiChargent(munitionId)).toEqual(attendues);
    });
    it.each([
      ['tromblon', 'petites-munitions-et-poudre'], // AA 62 l.50
      ['mortier-a-main', 'bombe-explosive'], // AA 63 l.9
      ['canon-crache-plomb', 'balle-crache-plomb'], // ADE II 12 l.67
    ])('%s : sa munition représentative est %s', (armeId, munitionId) => {
      expect(objet(armeId).defaultAmmo).toBe(munitionId);
    });
    /** Les munitions de la famille de l’arme qui se chargent hors des armes qui les nomment. ADE I 41 l.99 */
    const horsDeLeursArmes = (a: (typeof distances)[number]) => munitions.filter((m) => m.qualitesHorsArme && ammoFamily(m.subType?.id, catalogueDuProcessus()) === ammoFamily(a.subType?.id, catalogueDuProcessus())).map((m) => m.id);
    it('une arme qui nomme ses munitions charge sa liste, siège compris, et celles qui se chargent hors de leurs armes (AA 78 l.17 ; MDG 57 l.45-59 ; ADE I 41 l.99)', () => {
      for (const a of distances.filter((t) => t.munitions?.length))
        expect(munitions.filter((m) => charge(a.id, m.id)).map((m) => m.id).sort(), a.id).toEqual([...new Set([...a.munitions!, ...horsDeLeursArmes(a)])].sort());
    });
    it('aucune arme, siège compris, ne réclame une munition que nulle entrée ne lui fournit', () => {
      const cat = catalogueDuProcessus();
      const armes = [...distances, ...collectionDuCatalogue('siegeEngines', cat).filter((a) => a.categorie === 'distance')]
        .map((a) => ({ trappingId: a.id, subType: a.subType?.id }));
      const affamees = armes.filter((a) => libelleMunitionRequise(findTrappingById, a, cat)
        && !munitions.some((m) => chargeLArme(findTrappingById, { trappingId: m.id, subType: m.subType?.id }, a, cat)));
      expect(affamees.map((a) => a.trappingId)).toEqual([]);
    });
    it('une arme sans liste charge sa famille moins les munitions qu’une arme nomme, hors celles qui se chargent hors de leurs armes (ADE I 41 l.99)', () => {
      const nommees = new Set(trappings.flatMap((t) => t.munitions ?? []).filter((id) => !findTrappingById(id)?.qualitesHorsArme));
      for (const a of distances.filter((t) => !t.munitions)) {
        const famille = ammoFamily(a.subType?.id, catalogueDuProcessus());
        const attendues = munitions.filter((m) => famille !== '' && ammoFamily(m.subType?.id, catalogueDuProcessus()) === famille && !nommees.has(m.id)).map((m) => m.id);
        expect(munitions.filter((m) => charge(a.id, m.id)).map((m) => m.id), a.id).toEqual(attendues);
      }
    });
  });
  it('recomputeLoadout dérive reload depuis « Recharge N » + subType', () => {
    const c = {
      items: [{ ...itemFromTrappingById('tromblon', idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true }],
      conditions: [], skills: [], weapons: [],
      armour: emptyArmour(),
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    } as unknown as Combatant;
    recomputeLoadout(c, catalogueDuProcessus());
    const tromblon = c.weapons.find((w) => w.label === 'Tromblon')!;
    expect(tromblon.reload).toBe(2);
    expect(tromblon.subType).toBe('poudre-noire'); // id de Groupe
  });
  it('munition à modificateur de Portée sélectionnée → la Portée (et la bande) de l’arme est modifiée (LDB 62)', () => {
    const bow: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [], subType: 'arc', reload: 0 };
    const heavy = { ...itemFromTrappingById('fleche', idsDeTest, undefined, undefined, catalogueDuProcessus())!, ammoRangeMod: { facteur: 0.5 as number }, qty: 10 };
    const c = { items: [heavy], ammoUid: heavy.uid } as unknown as Combatant;
    // selectedAmmo récupère la munition équipée et porte son modificateur.
    expect(selectedAmmo(findTrappingById, c, bow, catalogueDuProcessus())?.ammoRangeMod).toEqual({ facteur: 0.5 });
    // Portée pleine 60 m → 30 m avec la munition (expression EXACTE des sites combat).
    const full = effectiveWeaponRange(bow, null, 3);
    const withAmmo = effectiveWeaponRange(bow, selectedAmmo(findTrappingById, c, bow, catalogueDuProcessus())?.ammoRangeMod, 3);
    expect(full).toBe(60);
    expect(withAmmo).toBe(30);
    // À 6 m (distanceTiles 3) la fourchette se décale : « Bout portant » (pleine) → « Courte portée » (½).
    expect(rangeBandName(3, full!, 2, {}, {})).toBe('Bout portant');
    expect(rangeBandName(3, withAmmo!, 2, {}, {})).toBe('Courte portée');
  });
  it('recomputeLoadout : Arc (sans « Recharge ») → reload 0', () => {
    const c = {
      items: [{ ...itemFromTrappingById('arc', idsDeTest, undefined, undefined, catalogueDuProcessus())!, equipped: true }],
      conditions: [], skills: [], weapons: [],
      armour: emptyArmour(),
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    } as unknown as Combatant;
    recomputeLoadout(c, catalogueDuProcessus());
    const arc = c.weapons.find((w) => w.label === 'Arc')!;
    expect(arc.reload).toBe(0);
    expect(arc.subType).toBe('arc'); // id de Groupe
  });
});

// #222 — hydratation d'un poste d'artillerie : la base est RÉSOLUE du catalogue au spawn, l'état d'instance
// préservé ; une réf inconnue échoue franchement (fail-fast).
describe('hydratePoste (#222) — réf catalogue → arme hydratée, fail-fast', () => {
  const chef = { conditions: [], skills: [], characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, weapons: [] } as unknown as Combatant;

  it('forme NEUVE : `{ trappingId }` → item complet du catalogue, arme dérivée FONCTIONNELLE', () => {
    const p = { ...hydratePoste({ engin: { id: 'canon-moyen' }, side: 'tribord' }, 'poste-de-test', catalogueDuProcessus()), crewIds: ['g1'] };
    expect(p.item.trappingId).toBe('canon-moyen');
    const cat = findSiegeEngineById('canon-moyen')!;
    expect(p.item.damage).toEqual(cat.damage); // base RÉSOLUE (jamais copiée en donnée)
    expect(p.item.qualities.map((q) => q.id)).toEqual(cat.qualities.map((q) => q.id));
    expect(p.side).toBe('tribord');
    expect(p.crewIds).toEqual(['g1']);
    const w = mannedPosteWeapon(chef, p, catalogueDuProcessus())!; // tir/recharge : l'arme dérivée porte le canon complet
    expect(w.type).toBe('distance');
    expect(w.mountSide).toBe('tribord');
    expect(w.reload).toBeGreaterThan(0); // Recharge N (canon moyen)
  });

  it('uid : celui de sa place (#2907)', () => {
    expect(hydratePoste({ engin: { id: 'pierrier' } }, 'poste-de-test', catalogueDuProcessus()).item.uid).toBe('poste-de-test');
  });

  it.each(['engin-inexistant-222', 'dague'])('un poste refuse une référence hors catalogue des engins : %s', (trappingId) => {
    expect(() => hydratePoste({ engin: { id: trappingId } }, 'poste-de-test', catalogueDuProcessus())).toThrow(/Engin de siège inconnu/);
  });

  it('coffre : chaque munition est le gabarit du catalogue à sa quantité, sous l’uid de sa place ; la choisie la désigne (MDG 57 l.45-59)', () => {
    const p = hydratePoste({ engin: { id: 'canon-moyen' }, munitions: { 'boulet-et-poudre': 12, 'mitraille-et-poudre': 4 }, selectedAmmo: { id: 'mitraille-et-poudre' } }, 'poste-de-test', catalogueDuProcessus());
    expect(p.ammo).toEqual([
      { ...gabaritDObjet('boulet-et-poudre', undefined, undefined, catalogueDuProcessus()), uid: 'poste-de-test-boulet-et-poudre', qty: 12 },
      { ...gabaritDObjet('mitraille-et-poudre', undefined, undefined, catalogueDuProcessus()), uid: 'poste-de-test-mitraille-et-poudre', qty: 4 },
    ]);
    expect(p.ammoUid).toBe('poste-de-test-mitraille-et-poudre');
  });
});

describe('axe d’ALLONGE — ids STABLES (LDB 62 l.154-162)', () => {
  it('les libellés d’Allonge du catalogue tombent sur l’axe, dans l’ordre RAW', () => {
    const catalogue = [...new Set(trappings.map((t) => t.reach).filter((r): r is NonNullable<typeof r> => !!r))];
    // Toute Allonge du CATALOGUE tombe sur l'axe, SAUF « Variable » — la valeur que le livre imprime
    // pour l'Arme improvisée (LDB 62 l.31), hors axe par nature (elle dépend de l'objet saisi).
    expect(catalogue.filter((r) => reachIdOf(r) == null)).toEqual(['Variable']);
    expect(reachIdOf('Très courte')).toBe('tres-courte');
    expect(reachIdOf('Considérable')).toBe('considerable');
    const rangs = ['Personnelle', 'Très courte', 'Courte', 'Moyenne', 'Longue', 'Très longue', 'Considérable'].map(reachRankOf);
    expect(rangs).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

/**
 * Test de CÂBLAGE — les Mains nues sont LUES dans l'entrée `mains-nues` de `trappings.json`
 * (LDB 62 l.28), pas recopiées en dur : un résolveur injecté portant d'autres valeurs déplace l'arme
 * rendue. Et l'entrée absente est bruyante : aucun repli deviné ne la couvre.
 */
describe('unarmedWeapon — arme LUE dans la donnée (`mains-nues`)', () => {
  it('donnée réelle (LDB 62 l.28) : +BF+0, Personnelle, Inoffensive', () => {
    const w = unarmedWeapon(undefined, catalogueDuProcessus());
    expect(w.damage).toEqual({ plusBF: true, flat: 0 });
    expect(w.reach).toBe('Personnelle');
    expect(w.qualities.some((q) => q.id === 'inoffensive')).toBe(true);
  });
});

/** LDB 62 l.28 ; #2967 */
describe('isUnarmed — la marque intrinsèque naît avec l’arme', () => {
  it('l’arme canonique naît mains nues', () => {
    expect(isUnarmed(unarmedWeapon(undefined, catalogueDuProcessus()))).toBe(true);
  });

  it('l’arme dérivée d’une instance garde sa marque', () => {
    expect(isUnarmed(weaponFromItem(itemFromTrappingById('mains-nues', idsDeTest, undefined, undefined, catalogueDuProcessus())!, undefined, undefined, undefined, catalogueDuProcessus()))).toBe(true);
  });
});

// Arme DÉRIVÉE d'un objet porté (`derivedWeapon`) : son objet source est l'objet porté ; détruit, il ne dérive plus rien.
describe('arme dérivée (Crochet) — objet source et destruction', () => {
  it('l’arme porte `derivedFromItem`, et un Crochet détruit n’est plus dérivé', () => {
    const crochet = { ...itemFromTrappingById('crochet', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'crochet-1', equipped: true };
    const c = { id: 'h', camp: 'groupe', items: [crochet], conditions: [], skills: [], weapons: [], traits: [], activeEffects: [] } as unknown as Combatant;
    recomputeLoadout(c, catalogueDuProcessus());
    expect(c.weapons.find((w) => w.label === 'Crochet')?.derivedFromItem).toBe('crochet-1');
    crochet.destroyed = true;
    recomputeLoadout(c, catalogueDuProcessus());
    expect(c.weapons.some((w) => w.label === 'Crochet')).toBe(false);
  });
});

// LDB 62 l.141
describe('Cavalerie (2M) tenue par un cavalier MONTÉ', () => {
  const cavalier = (monte: boolean): Combatant => {
    const c = { id: 'h', camp: 'groupe', label: 'Cavalier', skills: [], characteristics: {}, conditions: [], traits: [], activeEffects: [], weapons: [], items: [{ ...itemFromTrappingById('marteau-a-bec-de-corbin', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'm1', equipped: true }, { ...itemFromTrappingById('bouclier', idsDeTest, undefined, undefined, catalogueDuProcessus())!, uid: 'b1', equipped: true }], loadouts: [{ id: 'lo', secondaire: 'b1' }], activeLoadoutId: 'lo' } as unknown as Combatant;
    if (monte) c.mountId = 'cheval';
    return c;
  };

  it('monté : le Marteau à bec-de-corbin choisi en main principale laisse le Bouclier en secondaire', () => {
    const c = cavalier(true);
    loadoutSetSlot(c, 'lo', 'main', 'm1', catalogueDuProcessus());
    recomputeLoadout(c, catalogueDuProcessus());
    expect(c.loadouts![0]).toMatchObject({ main: 'm1', secondaire: 'b1' });
    expect(c.weapons.map((x) => x.uid).sort()).toEqual(['b1', 'm1']);
    expect(setADeuxMains(c, c.loadouts![0], catalogueDuProcessus())).toBe(false);
  });

  it('à pied : la même arme est à deux mains, la main secondaire se vide', () => {
    const c = cavalier(false);
    loadoutSetSlot(c, 'lo', 'main', 'm1', catalogueDuProcessus());
    expect(c.loadouts![0].secondaire).toBeUndefined();
    expect(setADeuxMains(c, c.loadouts![0], catalogueDuProcessus())).toBe(true);
  });
});

/** LDB 62 l.84-89, l.113-114, l.120 */
describe('porteeDeTir — la Portée de l’arme aux mains de SON tireur', () => {
  const tireur = (items: Combatant['items']): Combatant => blessuresSurLeProfil({
    id: 'h', label: 'T', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: emptyArmour(), skills: [], talents: [], movement: 4, items,
  }) as Combatant;
  const arme = (range: Weapon['range']): Weapon => ({ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], range, subType: 'arc', reload: 0 });
  it('arc 60 m, flèche lourde {facteur: 0.5} sélectionnée → 30 m', () => {
    const fleche = { ...itemFromTrappingById('fleche', idsDeTest, undefined, undefined, catalogueDuProcessus())!, ammoRangeMod: { facteur: 0.5 as number }, qty: 10 };
    expect(porteeDeTir(findTrappingById, { ...tireur([fleche]), ammoUid: fleche.uid } as Combatant, arme(60), catalogueDuProcessus())).toBe(30);
  });
});
