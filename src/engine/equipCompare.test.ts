import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { compareEquip } from './equipCompare';
import type { Combatant, ItemInstance, Weapon } from './types';
import { REACH_LABELS } from './types';
import { type GabaritDObjet } from './items/gabarit';
import { unarmedWeapon } from './items/mainsNues';
import { combattantDeTest } from './combattantDeTest.testkit';

// « Actuellement équipé » = l'arme tenue dans le set actif (Weapon dérivés `c.weapons`) ; l'armure reste pilotée
// par `items.equipped`. On modélise donc l'équipement courant via `weapons` (armes) et `items` (armure).
const hero = (p: { weapons?: Partial<Weapon>[]; items?: Partial<ItemInstance>[] }): Combatant =>
  (combattantDeTest({ id: 'h', label: 'H', weapons: (p.weapons ?? []) as Weapon[], items: (p.items ?? []) as ItemInstance[] }));
const it_ = (p: Partial<ItemInstance>): ItemInstance =>
  ({ uid: p.uid ?? 'n', label: 'X', kind: 'melee', qualities: [], enc: 0, equipped: false, ...p } as ItemInstance);

const SOURCE = { book: 'livre-de-base', page: 294 } as const;
const MAINS_NUES = {
  id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null,
  availability: null, price: null, qualities: [], source: SOURCE, unarmed: true,
  damage: { plusBF: true, flat: 0 }, reach: REACH_LABELS.personnelle,
} satisfies NonNullable<LivreDeTest['trappings.json']>[number];
const CAT = catalogueDeTest({
  'trappings.json': [MAINS_NUES],
  'qualities.json': [{ id: 'precise', type: 'qualities', label: 'Précise', polarite: 'atout', subType: 'arme', source: SOURCE }],
});
const compareDuBanc = (item: GabaritDObjet, porteur: Combatant) => compareEquip(item, porteur, CAT);

describe('compareEquip (accordéon « équiper » du marchand)', () => {
  it('mêlée : améliore les Dégâts et l’Allonge vs l’arme actuelle', () => {
    const h = hero({ weapons: [{ uid: 'cur', label: 'Dague', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, reach: 'Très courte', qualities: [] }] });
    const epee = it_({ uid: 'new', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [{ id: 'precise' }] });
    const c = compareDuBanc(epee, h);
    expect(c.slot).toBe('melee');
    expect(c.currentName).toBe('Dague');
    const dmg = c.rows.find((r) => r.label === 'Dégâts')!;
    expect(dmg.next).toBe('+BF+4');
    expect(dmg.trend).toBe('up');
    expect(c.rows.find((r) => r.label === 'Allonge')!.trend).toBe('up');
  });

  it('mêlée sans arme tenue : base de comparaison = mains nues +BF+0 (LDB 62 l.28), pas de currentName', () => {
    const h = hero({ weapons: [{ ...unarmedWeapon(undefined, CAT), uid: 'mn' }] });
    const c = compareDuBanc(it_({ label: 'Dague', damage: { plusBF: true, flat: 0, bare: true }, reach: 'Très courte' }), h);
    expect(c.currentName).toBeNull(); // les Mains nues ne comptent pas comme arme « actuelle »
    const dmg = c.rows.find((r) => r.label === 'Dégâts')!;
    expect(dmg.current).toBe('+BF+0 (mains nues)'); // base = mains nues +BF+0 (pas +BF-2)
    expect(dmg.trend).toBe('same'); // une arme à +BF+0 ne surclasse pas les mains nues
  });

  it('mêlée : downgrade signalé (Dégâts inférieurs)', () => {
    const h = hero({ weapons: [{ uid: 'cur', label: 'Zweihänder', type: 'melee', damage: { plusBF: true, flat: 6 }, reach: 'Longue', qualities: [] }] });
    const c = compareDuBanc(it_({ label: 'Couteau', damage: { plusBF: true, flat: -1 }, reach: 'Très courte' }), h);
    expect(c.rows.find((r) => r.label === 'Dégâts')!.trend).toBe('down');
    expect(c.rows.find((r) => r.label === 'Allonge')!.trend).toBe('down');
  });

  it('mêlée : une Pique (Considérable) allonge le bras face à une Moyenne (LDB 62 l.154-162)', () => {
    const h = hero({ weapons: [{ uid: 'cur', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [] }] });
    const c = compareDuBanc(it_({ label: 'Pique', damage: { plusBF: true, flat: 4 }, reach: 'Considérable' }), h);
    const allonge = c.rows.find((r) => r.label === 'Allonge')!;
    expect(allonge.next).toBe('Considérable');
    expect(allonge.trend).toBe('up');
  });

  it('mêlée sans arme tenue : l’Allonge se compare aux mains nues (Personnelle, LDB 62 l.156)', () => {
    const h = hero({ weapons: [{ ...unarmedWeapon(undefined, CAT), uid: 'mn' }] });
    const c = compareDuBanc(it_({ label: 'Pique', damage: { plusBF: true, flat: 4 }, reach: 'Considérable' }), h);
    const allonge = c.rows.find((r) => r.label === 'Allonge')!;
    expect(allonge.current).toBe('Personnelle (mains nues)');
    expect(allonge.trend).toBe('up');
  });

  it('mêlée : Personnelle est le bas de l’axe — une Très courte l’améliore, l’inverse la dégrade', () => {
    const poings = { uid: 'cur', label: 'Cestus', type: 'melee' as const, damage: { plusBF: true, flat: 0 }, reach: REACH_LABELS.personnelle, qualities: [] };
    const up = compareDuBanc(it_({ label: 'Dague', damage: { plusBF: true, flat: 0 }, reach: 'Très courte' }), hero({ weapons: [poings] }));
    expect(up.rows.find((r) => r.label === 'Allonge')!.trend).toBe('up');
    const dague = { uid: 'cur', label: 'Dague', type: 'melee' as const, damage: { plusBF: true, flat: 0 }, reach: REACH_LABELS['tres-courte'], qualities: [] };
    const down = compareDuBanc(it_({ label: 'Cestus', damage: { plusBF: true, flat: 0 }, reach: 'Personnelle' }), hero({ weapons: [dague] }));
    expect(down.rows.find((r) => r.label === 'Allonge')!.trend).toBe('down');
  });

  it('mêlée : l’Allonge « Variable » (Arme improvisée, LDB 62 l.31) n’affirme ni hausse ni baisse', () => {
    const h = hero({ weapons: [{ uid: 'cur', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [] }] });
    const c = compareDuBanc(it_({ label: 'Arme improvisée', damage: { plusBF: true, flat: 1 }, reach: 'Variable' }), h);
    const allonge = c.rows.find((r) => r.label === 'Allonge')!;
    expect(allonge.next).toBe('Variable');
    expect(allonge.trend).toBe('same');
    const inverse = compareDuBanc(it_({ label: 'Épée', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne' }), hero({ weapons: [{ uid: 'cur', label: 'Arme improvisée', type: 'melee', damage: { plusBF: true, flat: 1 }, reach: 'Variable', qualities: [] }] }));
    expect(inverse.rows.find((r) => r.label === 'Allonge')!.trend).toBe('same');
  });

  it('distance : compare la Portée, n’exige pas d’arme de mêlée tenue', () => {
    const h = hero({ weapons: [{ uid: 'm', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] });
    const arc = it_({ label: 'Arc', kind: 'distance', damage: { plusBF: false, flat: 9 }, range: 90, qualities: [] });
    const c = compareDuBanc(arc, h);
    expect(c.slot).toBe('distance');
    expect(c.currentName).toBeNull(); // pas d'arme à distance tenue
    expect(c.rows.find((r) => r.label === 'Portée')!.trend).toBe('up');
  });

  it('armure : PA par zone, gain sur le Corps quand la neuve fait mieux', () => {
    const h = hero({ items: [{ uid: 'cur', label: 'Veste de cuir', kind: 'armor', pa: 1, locs: ['corps'], qualities: [], equipped: true }] });
    const maille = it_({ label: 'Chemise de mailles', kind: 'armor', pa: 3, locs: ['corps'], qualities: [] });
    const c = compareDuBanc(maille, h);
    expect(c.slot).toBe('armor');
    const corps = c.rows.find((r) => r.label === 'PA Corps')!;
    expect(corps.current).toBe('1');
    expect(corps.next).toBe('3');
    expect(corps.trend).toBe('up');
  });

  it('affiche la qualité de même id sous le catalogue reçu', () => {
    const id = 'qualite-de-comparaison-du-banc';
    const catalogue = (label: string) => catalogueDeTest({
      'trappings.json': [MAINS_NUES],
      'qualities.json': [{ id, type: 'qualities', label, polarite: 'atout', subType: 'arme', source: SOURCE }],
    });
    const a = catalogue('Qualité du premier banc');
    const b = catalogue('Qualité du second banc');
    const porteur = hero({});
    const objet = it_({ qualities: [{ id }] });
    const lire = (cat: typeof a) => compareEquip(objet, porteur, cat).rows.find((r) => r.label === 'Qualités');

    expect(lire(a)).toMatchObject({ next: 'Qualité du premier banc' });
    expect(lire(b)).toMatchObject({ next: 'Qualité du second banc' });
    expect(lire(a)).toMatchObject({ next: 'Qualité du premier banc' });
  });
});
