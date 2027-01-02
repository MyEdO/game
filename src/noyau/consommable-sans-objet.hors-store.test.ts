/** Boire un produit sans effet possible est refusé et dit avant toute consommation (`refusDeConsommer`, `opSansObjet`). #3059
 *  LDB 16 ; LDB 72 l.20, l.24 ; MSRC 10 l.89-91 */
import { poserLEtat } from '../engine/poseDesEtats';
import { COND } from '../engine/etatsNommes';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { aideOperante } from '../engine/healing';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import { gestesDeLObjet } from './gestesDeLObjet';
import { bonusDe, poserLesBlessures } from '../engine/characteristics';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { TAILLES_DOSEES } from '../engine/tailles.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { ItemInstance } from '../engine/types';
import type { SizeCategory } from '../engine/size';
import { refusDeConsommer } from './verdictDeConsommation';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const effet = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', ops } });
const VIDE: Flow = { kind: 'sequence', etapes: [] };
/** Le produit de fixture `id`, dit « Produit de test », que `consumable` fait boire. */
const produitDeTest = (id: string, consumable: Flow): Objet => ({
  id, type: 'trappings', label: `Produit de test ${id}`, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null,
  source: { book: 'livre-de-base', page: 1 }, consumable,
} as Objet);

const RELEVE = 'releve-de-test';
const SOIGNE = 'soigne-de-test';
const GUERIT = 'guerit-de-test';
const PANSE = 'panse-de-test';
const MALADIE = idDeFixtureSousCatalogue('maladie', 'maladie-de-test', undefined, catalogueDeTest({}));
const METIER = { id: 'metier', spec: 'herboriste' } as const;
const CAT = catalogueAvec({
  'trappings.json': [
    produitDeTest(RELEVE, effet({ op: 'removeCondition', id: { id: COND.extenue }, all: true } as GameOp)),
    produitDeTest(SOIGNE, {
      kind: 'si', condition: { kind: 'skill', ...METIER, who: 'any' },
      alors: {
        kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible', label: SOIGNE },
        reussite: effet({ op: 'reduceDiseaseDays', jours: 0, joursParDR: { every: 1, amount: 1 }, disease: { id: MALADIE } } as GameOp), echec: VIDE,
      },
    } as Flow),
    produitDeTest(GUERIT, {
      kind: 'si', condition: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1 },
      alors: effet({ op: 'heal', amount: { bonusOf: 'endurance' } }),
    } as Flow),
    produitDeTest(PANSE, effet({ op: 'preventInfection' }, { op: 'aideMedicale' })),
  ],
});

/** Verse le buveur dans le Métier que lit la condition de `SOIGNE`. */
const herboriste = (h: Combatant): void => { h.skills = [...h.skills, { ...METIER, characteristic: 'dexterite', advances: 1 }]; };

/** Un banc dont le buveur porte le produit `trappingId` (uid `produit`), sa fiche ajustée par `fiche`. */
function avecLeProduit(trappingId: string, fiche: (h: Combatant) => void = () => {}): { banc: Banc } {
  const h = combattantDeTest({ id: 'h', label: 'Buveur', camp: 'groupe', wounds: blessuresDeBase(12), items: [{ ...itemFromTrappingById(trappingId, idsDeTest, undefined, undefined, CAT)!, uid: 'produit' }] });
  fiche(h);
  return { banc: ouvrirLeBanc({ graine: 7, catalogue: CAT, etat: { party: [h] } }) };
}

const buveur = (banc: Banc) => banc.getState().party[0];
const produit = (banc: Banc) => buveur(banc).items?.find((i) => i.uid === 'produit');
const refusDe = (id: string, sansObjet: object) => ({ motif: 'consommableSansObjet', qui: 'Buveur', objet: `Produit de test ${id}`, sansObjet });

describe('Consommable — refusé sans objet, avant de le boire', () => {
  it.each([
    [RELEVE, { op: 'removeCondition', etat: COND.extenue }],
    [SOIGNE, { op: 'reduceDiseaseDays', ciblee: true }],
    [GUERIT, { op: 'heal' }],
    [PANSE, { op: 'preventInfection' }],
  ])('%s, sans rien à changer au buveur : refusé et dit avant tout Test, comme au geste de la fiche, l’objet est gardé', (id, sansObjet) => {
    const { banc } = avecLeProduit(id, herboriste);
    expect(gestesDeLObjet(banc.getState(), 'h', 'produit')?.utiliser?.refus).toEqual(refusDe(id, sansObjet));
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('produit'))).toEqual({ journal: [], refus: refusDe(id, sansObjet) });
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('l’État que le produit lève, porté : bu, l’État part', () => {
    const { banc } = avecLeProduit(RELEVE, (h) => poserLEtat(h, COND.extenue, 2, CAT));
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommé').toBeUndefined();
    expect(buveur(banc).conditions.some((c) => c.id === COND.extenue)).toBe(false);
  });

  it('la maladie que le produit soigne, portée : bu même si son effet dépend du DR du Test à venir', () => {
    const { banc } = avecLeProduit(SOIGNE, (h) => {
      herboriste(h);
      h.diseases = [{ id: MALADIE, symptoms: [], phase: 'active', minutesLeft: 5 * MINUTES_PER_DAY, durationMinutes: 10 * MINUTES_PER_DAY }];
    });
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommé').toBeUndefined();
  });

  it('le produit qui guérit, à 0 Blessure : sa condition ne pose rien, refusé sans effet', () => {
    const { banc } = avecLeProduit(GUERIT, (h) => { poserLesBlessures(h, { ...h.wounds, current: 0 }); });
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('produit')))
      .toEqual({ journal: [], refus: { motif: 'consommableSansEffet', qui: 'Buveur', objet: `Produit de test ${GUERIT}` } });
    expect(produit(banc), 'l’objet est gardé').toBeTruthy();
  });

  it('le produit qui guérit, blessé : bu, le Bonus d’Endurance revient', () => {
    const { banc } = avecLeProduit(GUERIT, (h) => { poserLesBlessures(h, { ...h.wounds, current: h.wounds.max - bonusDe(h, 'endurance') - 1 }); });
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommé').toBeUndefined();
    expect(buveur(banc).wounds.current).toBe(buveur(banc).wounds.max - 1);
  });

  it('le produit qui panse, sur une Blessure Critique de la rencontre : appliqué, la plaie est pansée', () => {
    const { banc } = avecLeProduit(PANSE, (h) => { h.tookCriticalThisFight = true; });
    banc.actions.utiliserLObjet('produit');
    expect(produit(banc), 'consommé').toBeUndefined();
    expect(buveur(banc).woundDressed).toBe(true);
  });

  it('le produit qui panse, hors de toute rencontre, sur un État que l’Aide Médicale déverrouille : appliqué, l’Aide est donnée (LDB 18 l.304-309)', () => {
    const { banc } = avecLeProduit(PANSE, (h) => { h.criticalWounds = 1; poserLEtat(h, COND.sonne, 1, CAT, { pose: { unlockBy: 'medicalAid' } }); });
    expect([buveur(banc).tookCriticalThisFight, aideOperante(buveur(banc), 'medicalAid')]).toEqual([undefined, true]);
    banc.actions.utiliserLObjet('produit');
    expect([produit(banc), aideOperante(buveur(banc), 'medicalAid')]).toEqual([undefined, false]);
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
