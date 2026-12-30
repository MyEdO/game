/**
 * UN CONSOMMABLE SANS OBJET N'EST PAS PERDU, sans store (#3059 S5) : boire un produit dont l'effet réussi
 * n'aurait rien à changer au buveur (Potion de vitalité sans Exténué, Gesundheit sans la maladie qu'il soigne)
 * est refusé, ET le dit, avant toute consommation ; avec son objet, le produit se boit. La raison est celle du
 * prédicat unique `opSansObjet`, que l'application des ops tait ; un produit dont la condition, jugée sur le buveur,
 * ne pose rien est refusé sans effet. Le verdict est celui que rend le geste `utiliser` de `gestesDeLObjet`.
 * LDB 16, LDB 72 l.20, LDB 72 l.24, MSRC 10 l.89-91
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { createHero } from '../engine/character';
import { aideOperante } from '../engine/healing';
import { poserLEtat } from '../engine/poseDesEtats';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import { gestesDeLObjet } from './gestesDeLObjet';
import { bonusDe, poserLesBlessures } from '../engine/characteristics';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { TAILLES_DOSEES } from '../engine/tailles.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { ItemInstance } from '../engine/types';
import type { SizeCategory } from '../engine/size';
import { refusDeConsommer } from './verdictDeConsommation';
import { poserLInventaire } from '../engine/items/pose';

/** Verse le Vétéran en Métier (Herboriste). MSRC 09 l.11 */
const herboriste = (h: Combatant): void => { h.skills = [...h.skills, { id: 'metier', spec: 'herboriste', characteristic: 'dexterite', advances: 1 }]; };

/** Un banc dont le Vétéran porte le produit `trappingId` (uid `produit`), sa fiche ajustée par `fiche`. */
function avecLeProduit(trappingId: string, fiche: (h: Combatant) => void = () => {}): { banc: Banc } {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Vétéran', seed: 1601 });
  poserLInventaire(h, [...(h.items ?? []), { ...itemFromTrappingById(trappingId, idsDeTest)!, uid: 'produit' }]);
  fiche(h);
  return { banc: ouvrirLeBanc({ graine: 7, etat: { party: [h] } }) };
}

const produit = (banc: Banc) => banc.getState().party[0].items?.find((i) => i.uid === 'produit');

describe('Consommable — refusé sans objet, avant de le boire', () => {
  it('Potion de vitalité sans Exténué : refusée et dite, l’objet est gardé', () => {
    const { banc } = avecLeProduit('potion-de-vitalite');
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('produit')))
      .toEqual({ journal: [], refus: { motif: 'consommableSansObjet', qui: 'Vétéran', objet: 'Potion de vitalité', sansObjet: { op: 'removeCondition', etat: 'extenue' } } });
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('Potion de vitalité, Exténué : bue, l’État part', () => {
    const { banc } = avecLeProduit('potion-de-vitalite', (h) => poserLEtat(h, 'extenue', 2, catalogueDuProcessus()));
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommée').toBeUndefined();
    expect(banc.getState().party[0].conditions.some((c) => c.id === 'extenue')).toBe(false);
  });

  it('Gesundheit sans Blessure purulente : refusé et dit avant le Test au boire, l’objet est gardé', () => {
    const { banc } = avecLeProduit('gesundheit', herboriste);
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('produit')))
      .toEqual({ journal: [], refus: { motif: 'consommableSansObjet', qui: 'Vétéran', objet: 'Gesundheit', sansObjet: { op: 'reduceDiseaseDays', ciblee: true } } });
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('Gesundheit, Blessure purulente : bu même si son effet dépend du DR du Test à venir', () => {
    const { banc } = avecLeProduit('gesundheit', (h) => {
      herboriste(h);
      h.diseases = [{ id: 'blessure-purulente', symptoms: [], phase: 'active', minutesLeft: 5 * MINUTES_PER_DAY, durationMinutes: 10 * MINUTES_PER_DAY }];
    });
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommé').toBeUndefined();
  });

  it('Potion de guérison, indemne : refusée et dite, comme le geste de la fiche la ferme', () => {
    const { banc } = avecLeProduit('potion-de-guerison');
    const refus = { motif: 'consommableSansObjet', qui: 'Vétéran', objet: 'Potion de guérison', sansObjet: { op: 'heal' } };
    expect(gestesDeLObjet(banc.getState(), banc.getState().party[0].id, 'produit')?.utiliser?.refus).toEqual(refus);
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('produit'))).toEqual({ journal: [], refus: refus });
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('Potion de guérison à 0 Blessure : sa condition ne pose rien, refusée sans effet', () => {
    const { banc } = avecLeProduit('potion-de-guerison', (h) => { poserLesBlessures(h, { ...h.wounds, current: 0 }); });
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('produit')))
      .toEqual({ journal: [], refus: { motif: 'consommableSansEffet', qui: 'Vétéran', objet: 'Potion de guérison' } });
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('Potion de guérison, blessé : bue, le Bonus d’Endurance revient', () => {
    let max = 0;
    const { banc } = avecLeProduit('potion-de-guerison', (h) => {
      max = h.wounds.max;
      poserLesBlessures(h, { ...h.wounds, current: max - bonusDe(h, 'endurance') - 1 });
    });
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommée').toBeUndefined();
    expect(banc.getState().party[0].wounds.current).toBe(max - 1);
  });

  it('Cataplasme de guérison sans Blessure Critique de la rencontre : refusé et dit', () => {
    const { banc } = avecLeProduit('cataplasme-de-guerison');
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('produit')))
      .toEqual({ journal: [], refus: { motif: 'consommableSansObjet', qui: 'Vétéran', objet: 'Cataplasme de guérison', sansObjet: { op: 'preventInfection' } } });
  });

  it('Cataplasme de guérison sur une Blessure Critique de la rencontre : appliqué, la plaie est pansée', () => {
    const { banc } = avecLeProduit('cataplasme-de-guerison', (h) => { h.tookCriticalThisFight = true; });
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommé').toBeUndefined();
    expect(banc.getState().party[0].woundDressed).toBe(true);
  });

  it('Cataplasme de guérison sur une Épaule luxée reçue hors de toute rencontre : appliqué, l’Aide Médicale est donnée (LDB 18 l.304-309)', () => {
    const { banc } = avecLeProduit('cataplasme-de-guerison');
    const h = () => banc.getState().party[0];
    poserLesBlessures(h(), { ...h().wounds, current: 0 });
    imposerLesD100(98);
    crochetsDeBlessure(banc.getState, banc.setState).onPerteHorsCoup(h(), { blessures: 1, lieu: 'brasG', auteur: null, mitigation: 'sans' }, []);
    draineCascade(banc.getState);
    expect(h().critEntriesSuffered).toEqual(['epaule-luxee']);
    expect([h().criticalWounds, h().tookCriticalThisFight, aideOperante(h(), 'medicalAid')]).toEqual([1, undefined, true]);
    banc.actions.utiliserLObjet('produit');
    expect([produit(banc), aideOperante(h(), 'medicalAid')]).toEqual([undefined, false]);
  });
});

describe('Consommable — un Test que son buveur ne joue pas', () => {
  it('une dose qui ne compte pour rien à la Taille du buveur est refusée sans effet (CRB 040 l.15-21)', () => {
    const catalogue = catalogueDeTest({ coeur: '5e', 'sizes.json': TAILLES_DOSEES });
    const poison: Flow = {
      kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', menace: 'poison' },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'agilite', mod: -10 }] } },
    };
    const refus = (size: SizeCategory) => {
      const buveur = combattantDeTest({ id: 'h', camp: 'groupe', size });
      const etat = { ...ouvrirLeBanc({ etat: { party: [buveur] } }).getState(), catalogue };
      return refusDeConsommer(etat, buveur, { uid: 'p', label: 'Fiole', qualities: [], kind: 'misc', enc: 0, equipped: false } satisfies ItemInstance, poison);
    };
    expect(refus('moyenne')).toBeNull();
    expect(refus('grande')).toMatchObject({ motif: 'consommableSansEffet', objet: 'Fiole' });
  });
});
