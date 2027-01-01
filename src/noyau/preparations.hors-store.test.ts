/**
 * LES PRÉPARATIONS D'UN OBJET : la même herbe se prend crue, infusée, en cataplasme, en potion ou en onguent, chacune à
 * son effet, sa Dose et sa Compétence ; le cataplasme de l'Exposition ne rend que les Blessures du froid. Objets de
 * fixture. MSRC 09 l.7-23, MSRC 10 l.115, l.123-127 ; LDB 18 l.328 ; ZI 47 l.85, l.113-115
 */
import { describe, expect, it } from 'vitest';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { idDObjet } from '../data/schemas/catalogue/objets';
import { MINUTES_PER_DAY } from '../engine/clock';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { estUnPoison } from '../engine/consumables';
import { drDExposition } from '../engine/exposure';
import { applyHealWounds } from '../engine/healing';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, itemFromTrappingRef } from '../engine/items/gabarit';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { blessuresDExposition } from '../engine/passifsDePrivation';
import type { Combatant, ItemInstance } from '../engine/types';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { offresDeLActif } from './verbesDeLaBarre';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { touchActors } from './combatOrParty';
import { testScene } from '../scenes/scene.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { idDuTest } from './testDeScene.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';

const source = { book: 'core-rulebook-5e', page: 183 } as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const objet = (id: string, reste: object): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, ...reste,
} as Objet);
const VIDE: Flow = { kind: 'sequence', etapes: [] };
const feuille = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', ops } });
const siHerboriste = (alors: Flow): Flow => ({ kind: 'si', condition: { kind: 'skill', id: 'metier', spec: 'herboriste', who: 'any' }, alors });
const agilite = (mod: number): GameOp => ({ op: 'charMod', characteristic: 'agilite', mod });
const resistePuis = (echec: Flow): Flow => ({ kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', menace: 'poison' }, reussite: VIDE, echec });

const HERBE = 'herbe-de-test';
const RACINE = 'racine-de-test';
const SOLVANT = 'solvant-de-test';
const HERBORISTE = { id: 'metier', spec: 'herboriste' } as const;

/** Le catalogue du cœur `coeur` : une herbe à deux préparations dont la 5e change l'usage par défaut, et une racine dont l'usage cru est
 *  un poison et le cataplasme un remède. */
const catalogueDe = (coeur: '4e' | '5e'): Catalogue => {
  const livre = livreDe(catalogueDuBanc());
  return composer({
    ...livre,
    'trappings.json': [...(livre['trappings.json'] ?? []),
      objet(HERBE, {
        preparation: 'cru', consumable: feuille(agilite(1)), consumableDuration: { heures: 1 },
        preparations: [{ id: 'cataplasme', consumable: siHerboriste(feuille({ op: 'heal', amount: { dice: { n: 1, sides: 10 } }, perdues: 'froid' })), dose: 'jour' }],
        variants: [{ when: { coeur: '5e' }, source, consumable: feuille(agilite(2)) }],
      }),
      objet(RACINE, {
        preparation: 'cru', consumable: resistePuis(feuille(agilite(-10))), consumableDuration: { heures: 4 },
        preparations: [
          { id: 'cataplasme', consumable: siHerboriste(feuille(agilite(20))), consumableDuration: { jours: 1 } },
          { id: 'potion', consumable: resistePuis(feuille(agilite(-5))), consumableDuration: { heures: 4 } },
        ],
      }),
      objet(SOLVANT, { specsSource: 'poisons', consumable: feuille({ op: 'leverLEffetDurable', origine: { id: '$arg' } } as GameOp) }),
    ],
  }, { regles: {}, coeur });
};
const CAT = catalogueDe('4e');

const porte = (id: string, uid: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid });
/** Le porteur, à `pb` Blessures sur 20, dont `froid` perdues par Exposition au froid. */
const heros = (items: ItemInstance[], { pb = 20, froid, ...reste }: SurchargeDeCombattant & { pb?: number; froid?: number } = {}): Combatant => combattantDeTest({
  id: 'h', label: 'H', camp: 'groupe', items, wounds: blessuresDeBase(20, pb), ...(froid === undefined ? {} : { blessuresDExposition: { froid } }),
  skills: [{ ...HERBORISTE, characteristic: 'dexterite', advances: 10 }] as Combatant['skills'], ...reste,
});
const bancDe = (h: Combatant, catalogue = CAT): Banc => ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true, etat: { party: [h] } });
const h = (banc: Banc) => banc.getState().party[0];
const reste = (banc: Banc) => h(banc).items!.map((i) => i.uid);
const bonus = (c: Combatant) => (c.activeEffects ?? []).map((e) => e.bonus);
/** Trois défaillances au froid : les deux premières ôtent 10 au profil, donc 4 Blessures au maximum ; la troisième tire `d10`. */
const geler = (banc: Banc, d10: number): string[] => {
  applyEffects(banc.getState, banc.setState, [{ type: 'exposureNight', kind: 'froid', count: 3, target: 'groupe' }]);
  return draineEtapes(banc.getState, 60, (e) => (e.kind === 'expositionDe' ? d10 : 99)).map((e) => e.kind);
};

describe('une préparation se choisit, se dose et s’exige pour elle-même (MSRC 09 l.7-23)', () => {
  it('la fiche offre chaque préparation, chacune son geste ; un objet à usage unique garde son seul geste', () => {
    const banc = bancDe(heros([porte(HERBE, 'a'), porte(SOLVANT, 's')], { pb: 10, froid: 3 }));
    expect(gestesDeLObjet(banc.getState(), 'h', 'a')!.utiliser).toMatchObject({ refus: null, choix: [
      { cible: 'cru', geste: { verbe: 'utiliserLObjet', args: ['a', 'cru'] }, refus: null },
      { cible: 'cataplasme', geste: { verbe: 'utiliserLObjet', args: ['a', 'cataplasme'] }, refus: null },
    ] });
    expect(gestesDeLObjet(banc.getState(), 'h', 's')!.utiliser).toMatchObject({ geste: { verbe: 'utiliserLObjet', args: ['s'] } });
  });

  it('crue puis en cataplasme le même jour ; un second cataplasme attend le lendemain ; crue, à volonté', () => {
    const banc = bancDe(heros(['a', 'b', 'c', 'd', 'e'].map((uid) => porte(HERBE, uid)), { pb: 1, froid: 15 }));
    const prendre = (uid: string, preparation?: 'cru' | 'cataplasme') => {
      const { refus } = ditParLeGeste(banc, () => banc.actions.utiliserLObjet(uid, preparation));
      draineEtapes(banc.getState, 10, () => 2);
      return refus;
    };
    expect(prendre('a')).toBeNull();
    expect(prendre('b', 'cataplasme')).toBeNull();
    expect(h(banc).marquesDeDose, 'la Dose est celle de la préparation').toEqual({ [`${HERBE}#cataplasme`]: expect.any(Number) });
    const refus = { motif: 'doseDejaPrise', qui: 'H', objet: HERBE, periode: 'jour' };
    expect(prendre('c', 'cataplasme')).toEqual(refus);
    expect(gestesDeLObjet(banc.getState(), 'h', 'c')!.utiliser).toMatchObject({ choix: [{ refus: null }, { refus }] });
    expect(prendre('d', 'cru')).toBeNull();
    expect(prendre('e')).toBeNull();
    expect(reste(banc)).toEqual(['c']);
    banc.setState({ gameTime: banc.getState().gameTime + MINUTES_PER_DAY });
    expect(prendre('c', 'cataplasme')).toBeNull();
    expect([reste(banc), h(banc).wounds.current]).toEqual([[], 5]);
  });

  it('une préparation que la fiche n’offre pas est refusée, l’objet gardé', () => {
    const banc = bancDe(heros([porte(HERBE, 'a')]));
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('a', 'onguent')).refus).not.toBeNull();
    expect(reste(banc)).toEqual(['a']);
  });

  it('sans la Compétence dans le groupe, le cataplasme est offert refusé et le verbe dit laquelle manque', () => {
    const banc = bancDe(heros([porte(HERBE, 'a')], { skills: [], pb: 10, froid: 3 }));
    const refus = { motif: 'preparationSansCompetence', objet: HERBE, competence: HERBORISTE };
    expect(gestesDeLObjet(banc.getState(), 'h', 'a')!.utiliser).toMatchObject({ choix: [{ cible: 'cru', refus: null }, { cible: 'cataplasme', refus }] });
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('a', 'cataplasme'))).toEqual({ journal: [], refus });
    expect(reste(banc)).toEqual(['a']);
  });

  it('en combat, la barre offre chaque préparation au verdict du verbe', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    poserLInventaire(H, [...H.items!, porte(HERBE, 'a')]);
    poserLesBlessures(H, { ...H.wounds, current: H.wounds.current - 2 });
    H.blessuresDExposition = { froid: 2 };
    banc.setState(touchActors(banc.getState()));
    const offres = () => {
      const { battle, scene, gameTime } = banc.getState();
      const active = battle!.combatants.find((c) => c.id === H.id)!;
      return offresDeLActif({ active, battle: battle!, scene, gameTime, state: banc.getState() })
        .filter((o) => o.actionId === 'usage-objet' && o.args.itemUid === 'a').map((o) => [o.geste, o.gate.ok ? null : o.gate.reason]);
    };
    const [cru, cataplasme] = [undefined, 'cataplasme'].map((p) => ({ verbe: 'utiliserLObjet', args: ['a', p ?? 'cru'] }));
    expect(offres()).toEqual([[cru, null], [cataplasme, { motif: 'preparationSansCompetence', objet: HERBE, competence: HERBORISTE }]]);
    banc.setState({ party: banc.getState().party.map((c) => ({ ...c, skills: heros([]).skills })) });
    expect(offres()).toEqual([[cru, null], [cataplasme, null]]);
  });

  it('la Compétence d’un compagnon suffit', () => {
    const blesse = heros([porte(HERBE, 'a')], { skills: [], pb: 10, froid: 3 });
    const banc = bancDe(blesse);
    banc.setState({ party: [h(banc), heros([], { id: 'g', label: 'G' })] });
    banc.actions.utiliserLObjet('a', 'cataplasme');
    draineEtapes(banc.getState, 10, () => 2);
    expect(h(banc).wounds.current).toBe(12);
  });

  it('au cœur 5e la variante change l’usage par défaut et hérite du cataplasme', () => {
    const banc = bancDe(heros([porte(HERBE, 'a'), porte(HERBE, 'b')], { pb: 10, froid: 3 }), catalogueDe('5e'));
    banc.actions.utiliserLObjet('a');
    expect(bonus(h(banc))).toEqual([2]);
    banc.actions.utiliserLObjet('b', 'cataplasme');
    draineEtapes(banc.getState, 10, () => 9);
    expect(h(banc).wounds.current).toBe(13);
  });
});

describe('les Blessures du froid et leur cataplasme (LDB 18 l.328 ; MSRC 10 l.115)', () => {
  it('la troisième défaillance tire son dé à la porte ; le relevé vaut les Blessures perdues, et le cataplasme ne rend qu’elles', () => {
    const banc = bancDe(heros([porte(HERBE, 'a')]));
    expect(drDExposition(h(banc), 'froid', CAT)).toEqual([]);
    expect(geler(banc, 6)).toContain('expositionDe');
    expect([h(banc).wounds.current, h(banc).blessuresDExposition]).toEqual([12, { froid: 4 }]);
    applyOps(h(banc), [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }], { idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: CAT });
    expect(h(banc).wounds.current).toBe(7);
    banc.actions.utiliserLObjet('a', 'cataplasme');
    expect(h(banc).wounds.current, 'le dé attend à la porte').toBe(7);
    draineEtapes(banc.getState, 10, () => 8);
    expect([h(banc).wounds.current, h(banc).blessuresDExposition]).toEqual([11, { froid: 0 }]);
  });

  it('les Blessures au-delà de zéro ne se relèvent pas : la perte est réelle', () => {
    const banc = bancDe(heros([], { pb: 8 }));
    geler(banc, 9);
    expect([h(banc).wounds.current, h(banc).blessuresDExposition]).toEqual([0, { froid: 4 }]);
  });

  it('un autre soin ramène le relevé lu aux Blessures qui manquent encore', () => {
    const c = heros([], { pb: 14, froid: 6 });
    applyHealWounds(c, 4, [], {}, CAT);
    expect(blessuresDExposition(c, 'froid')).toBe(2);
  });

  it('guéri, le relevé tombe : une perte d’une autre cause ne compte pas au froid', () => {
    const c = heros([], { pb: 14, froid: 6 });
    applyHealWounds(c, 4, [], {}, CAT);
    applyOps(c, [{ op: 'wounds', amount: 10, ignoreTB: true, ignoreAP: true }], { idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: CAT });
    expect([c.wounds.current, blessuresDExposition(c, 'froid')]).toEqual([8, 2]);
    applyHealWounds(c, 12, [], {}, CAT);
    applyOps(c, [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }], { idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: CAT });
    expect(blessuresDExposition(c, 'froid')).toBe(0);
  });

  it('sans Blessure du froid, le cataplasme est refusé et gardé', () => {
    const banc = bancDe(heros([porte(HERBE, 'a')], { pb: 5 }));
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('a', 'cataplasme')).refus).toEqual({ motif: 'consommableSansObjet', qui: 'H', objet: HERBE, sansObjet: { op: 'heal', perdues: 'froid' } });
    expect(reste(banc)).toEqual(['a']);
  });
});

describe('l’antidote d’un objet à préparations (ZI 47 l.85, l.113-115)', () => {
  const antidote = (): ItemInstance => ({ ...itemFromTrappingRef({ id: idDObjet(SOLVANT, CAT)!, spec: RACINE }, idsDeTest, undefined, undefined, CAT)!, uid: 'antidote' });
  const empoisonner = (banc: Banc, uid: string, preparation?: 'potion'): void => {
    banc.actions.utiliserLObjet(uid, preparation);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', 98, idDuTest(banc.getState()));
    banc.getState().jetValider('cascade');
  };

  it('lève les préparations qui empoisonnent, par défaut ou non, et laisse le bienfait du cataplasme', () => {
    expect(estUnPoison(entreeDe('trappings', RACINE, CAT), trappingDuCatalogue(CAT))).toBe(true);
    const banc = bancDe(heros([porte(RACINE, 'a'), porte(RACINE, 'b'), porte(RACINE, 'c'), antidote()]));
    banc.actions.utiliserLObjet('a', 'cataplasme');
    empoisonner(banc, 'b');
    empoisonner(banc, 'c', 'potion');
    expect(h(banc).activeEffects!.map((e) => [e.bonus, e.source?.preparation])).toEqual([[20, 'cataplasme'], [-10, undefined], [-5, 'potion']]);
    banc.actions.utiliserLObjet('antidote');
    expect(bonus(h(banc))).toEqual([20]);
  });

  it('sous le seul cataplasme, l’antidote n’a rien à lever', () => {
    const banc = bancDe(heros([porte(RACINE, 'a'), antidote()]));
    banc.actions.utiliserLObjet('a', 'cataplasme');
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('antidote')).refus).toMatchObject({ motif: 'consommableSansObjet', qui: 'H', sansObjet: { op: 'leverLEffetDurable' } });
    expect(reste(banc)).toEqual(['antidote']);
  });
});
