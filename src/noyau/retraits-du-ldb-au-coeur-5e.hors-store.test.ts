/**
 * Les dépenses de réserve que chaque cœur offre se lisent sur leur donnée (`characteristics.options`, variante
 * `{ when: { coeur: '5e' } }`) et les règles de cadre sur leur entrée offerte (`entreeOfferteDe`), posées ici en fixture :
 * le +1 DR et la relance de la Chance, « Je ne faillirai pas ! » et sa réserve, agir en premier, la Détermination sans
 * État, « Je te renie ! », la fenêtre du retrait d'un État porté. Chaque contrat a son témoin au cœur 4e, et une dépense
 * ajoutée à la liste 5e de la fixture y redevient offerte. #6166 ; #1816 ; LDB 12 l.40 ; LDB 17 l.23-25, l.59-61, l.67-68 ;
 * LDB 20 l.164, l.182 ; CRB 025 l.7-11, l.30-32 ; CRB 042 l.137
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, JEU_DE_TEST_5E } from './banc.testkit';
import { runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { imposerLesD100 } from './battleRng.testkit';
import { fermeturesDuFlux } from './verbesOuverts';
import { canActFirst } from './turnEconomy';
import { gainCorruption } from './corruptionFlow';
import { actorInfluenceView, fermetureDeLaRelance, fermetureDeLaResilience, fermetureDuBonus, fermetureDuPacte } from './fluxDeJet/fermetures';
import { offresDeLActif } from './verbesDeLaBarre';
import { raisonRefusDetermination, fenetreDetermination, syncDerivedConditions, derivedStacks } from '../engine/conditions';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { depense, remplacerLesEntrees, reserve, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { BattleState } from './etatDeBataille';
import type { Combatant } from '../engine/types';
import type { Coeur } from '../engine/modeleDeProgression';
import { corruptionDue, poserLeDeDeCorruption, reniementDu } from './corruptionDue.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { DESTIN_GARDE } from './destin.testkit';
import { emptyScene } from './monde/sceneNeuve';

const CHANCE_5E = [depense('relancer', '5e', { surEchecSeulement: false })];
const RESERVES = [
  reserve('chance', [depense('relancer', '4e', { surEchecSeulement: true }), depense('ajouterUnDR', '4e'), depense('promouvoir', '4e')], CHANCE_5E),
  reserve('resilience', [depense('je-ne-faillirai-pas', '4e', { reserve: 'perteDeResilience', apresLeJet: true }), depense('je-te-renie', '4e')],
    [depense('je-ne-faillirai-pas', '5e', { reserve: 'fate', apresLeJet: false })]),
  reserve('determination', [depense('immuniserALaPsychologie', '4e'), depense('ignorerLesCritiques', '4e'), depense('retirerUnEtat', '4e')],
    [depense('retirerUnEtat', '5e', { resolveWindow: { echelle: 'rounds', left: 1 } })]),
] as const;

/** Les règles de cadre de la fixture, sourcées au LDB : offertes au seul cœur 4e. */
const CADRE = ['relance', 'sombre-pacte'].map((id) => ({ id, type: 'regles', label: id, desc: 'Règle de fixture.', source: sourceDuCoeur('4e') }));

/** La base vivante sous le cœur `coeur`, ses réserves et ses règles de cadre remplacées par celles de la fixture. */
const catalogueDesDepenses = (coeur: Coeur, reserves: readonly { id: string }[] = RESERVES): Catalogue => composer(
  { ...BIBLIOTHEQUE, ...remplacerLesEntrees(BIBLIOTHEQUE, 'characteristics', reserves), ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', CADRE) },
  coeur === '5e' ? JEU_DE_TEST_5E.composition : { regles: {} },
);

const COEURS: readonly Coeur[] = ['4e', '5e'];

/** Le héros de fixture, de modèle 4e : 2 Chance, 2 Résilience, 3 Destin, 2 Détermination. */
const heros = (p: Partial<Combatant> = {}) => combattantDeTest({ id: 'H', camp: 'groupe', fortune: 2, resilience: 2, fate: 3, resolve: 2, ...p });
const vue = (coeur: Coeur, h = heros()) => actorInfluenceView(h, undefined, undefined, catalogueDesDepenses(coeur));

describe('« +1 DR » de la Chance (LDB 17 l.24)', () => {
  it.each([['4e', null], ['5e', 'nonOffert']] as const)('au cœur %s : %s', (coeur, ferme) => {
    expect(fermetureDuBonus(vue(coeur), { rolled: true, failed: false })).toBe(ferme);
  });

  it('ajouté à la liste 5e de la fixture, il y redevient offert', () => {
    const chance = reserve('chance', [], [...CHANCE_5E, depense('ajouterUnDR', '5e')]);
    const cat = catalogueDesDepenses('5e', [chance, ...RESERVES.slice(1)]);
    expect(fermetureDuBonus(actorInfluenceView(heros(), undefined, undefined, cat), { rolled: true, failed: false })).toBeNull();
  });
});

describe('la relance de la Chance (LDB 17 l.23 ; LDB 12 l.40 ; CRB 025 l.10)', () => {
  it.each([
    ['4e', { rate: null, reussi: 'jetReussi', rateRelance: 'dejaRelance', reussiRelance: 'dejaRelance' }],
    ['5e', { rate: null, reussi: null, rateRelance: null, reussiRelance: null }],
  ] as const)('au cœur %s', (coeur, attendu) => {
    const a = vue(coeur);
    expect({
      rate: fermetureDeLaRelance(a, { rolled: true, failed: true }),
      reussi: fermetureDeLaRelance(a, { rolled: true, failed: false }),
      rateRelance: fermetureDeLaRelance(a, { rolled: true, failed: true, rerolled: true }),
      reussiRelance: fermetureDeLaRelance(a, { rolled: true, failed: false, rerolled: true }),
    }).toEqual(attendu);
  });
});

describe('« Je ne faillirai pas ! » (LDB 17 l.68 ; CRB 025 l.30-32)', () => {
  it.each([['4e', { avant: null, apresEchec: null, reserve: 2 }], ['5e', { avant: null, apresEchec: 'nonOffert', reserve: 3 }]] as const)(
    'au cœur %s, avant le jet, après un échec, et la réserve qui le paie', (coeur, attendu) => {
      const a = vue(coeur);
      expect({
        avant: fermetureDeLaResilience(a, { rolled: false, failed: false }),
        apresEchec: fermetureDeLaResilience(a, { rolled: true, failed: true }),
        reserve: a.resilience,
      }).toEqual(attendu);
    });
});

describe('la relance d’un résultat choisi par « Je ne faillirai pas ! » (CRB 025 l.32 ; CRB 076 l.97)', () => {
  it.each([['4e', 'jetReussi'], ['5e', 'jetImpose']] as const)('au cœur %s, la relance est fermée : %s', (coeur, ferme) => {
    expect(fermetureDeLaRelance(vue(coeur), { rolled: true, failed: false, forcee: true })).toBe(ferme);
  });

  it('au cœur 5e, le Test forcé ne se relance pas : la réussite et la Chance restent', () => {
    const b = ouvrirLeBanc({ catalogue: catalogueDesDepenses('5e') });
    b.setState({ party: [heros({ fortune: 3 })], battle: null, mode: 'exploration', journal: [], pendingCascade: null });
    runFlow(b.getState, b.setState, testFlow({ characteristic: 'force', difficulty: 'intermediaire', noSupport: true }, EMPTY_FLOW, EMPTY_FLOW));
    b.getState().jetForcerLaReussite('cascade', idDuTest(b.getState()));
    expect(fermeturesDuFlux(b.getState(), 'cascade', idDuTest(b.getState())).relancer).toBe('jetImpose');
    const { fortune } = b.getState().party[0];
    imposerLesD100(95);
    b.getState().jetRelancer('cascade', idDuTest(b.getState()));
    expect({ success: testOuvert(b.getState())?.success, rerolled: testOuvert(b.getState())?.rerolled, fortune: b.getState().party[0].fortune, fate: b.getState().party[0].fate })
      .toEqual({ success: true, rerolled: undefined, fortune, fate: 2 });
  });

  it.each([[1, 'destinGarde'], [2, null]] as const)('au cœur 5e, le Destin que le jeu garde à un gradé n’achète aucun jet : à %i Destin, %s', (fate, ferme) => {
    const b = ouvrirLeBanc({ catalogue: catalogueDesDepenses('5e') });
    b.setState({ party: [heros({ fate })], battle: null, mode: 'exploration', journal: [], pendingCascade: null, reglageDuTour: DESTIN_GARDE });
    runFlow(b.getState, b.setState, testFlow({ characteristic: 'force', difficulty: 'intermediaire', noSupport: true }, EMPTY_FLOW, EMPTY_FLOW));
    expect(fermeturesDuFlux(b.getState(), 'cascade', idDuTest(b.getState())).forcerLaReussite).toBe(ferme);
  });
});

describe('le Sombre Pacte (LDB 19 l.17)', () => {
  it.each([['4e', null], ['5e', 'reserveAuxHeros']] as const)('au cœur %s : %s', (coeur, ferme) => {
    expect(fermetureDuPacte(vue(coeur), { rolled: true, failed: true })).toBe(ferme);
  });
});

describe('agir en premier pour un Point de Chance (LDB 17 l.25)', () => {
  it.each([['4e', true], ['5e', false]] as const)('au cœur %s, la Chance seule l’offre : %s', (coeur, offert) => {
    const h = heros();
    const e = combattantDeTest({ id: 'E', camp: 'ennemis' });
    const duel = { combatants: [h, e], order: [e.id, h.id], round: 2 } as unknown as BattleState;
    expect(canActFirst(h, duel, catalogueDesDepenses(coeur))).toBe(offert);
  });
});

describe('la Détermination sans État : immunité de Psychologie, modificateurs de Critique (LDB 17 l.59-60)', () => {
  /** Les offres de la grille du héros `h` en combat, et son option utile, sous le cœur `coeur`. */
  const enCombat = (coeur: Coeur) => {
    const catalogue = catalogueDesDepenses(coeur);
    const banc = ouvrirLeBanc({ catalogue });
    const h = heros();
    banc.setState({
      party: [h], scene: emptyScene('scene-test', undefined, undefined, catalogue),
      battle: { combatants: [h], order: [h.id], baseOrder: [h.id], turn: 0, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 99, movedPreAction: true, acted: true, log: [], over: null } as unknown as BattleState,
    });
    const state = banc.getState();
    const offres = offresDeLActif({ state, active: h, battle: state.battle!, scene: state.scene, gameTime: state.gameTime }).map((o) => o.actionId);
    return {
      grille: ['determination-psychologie', 'determination-critique'].filter((id) => offres.includes(id)),
    };
  };

  it.each([
    ['4e', { grille: ['determination-psychologie', 'determination-critique'] }],
    ['5e', { grille: [] }],
  ] as const)('au cœur %s, leurs actions', (coeur, attendu) => {
    expect(enCombat(coeur)).toEqual(attendu);
  });
});

describe('« Je te renie ! » (LDB 17 l.67)', () => {
  it.each([['4e', true], ['5e', false]] as const)('au cœur %s, un seuil raté l’offre : %s', (coeur, offert) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDesDepenses(coeur) });
    const a = combattantDeTest({ id: 'a', camp: 'groupe', species: 'humains-reiklander', corruption: 5, resilience: 1 });
    a.characteristics.endurance = 1;
    a.characteristics['force-mentale'] = 1;
    banc.setState({ battle: null, party: [a], journal: [], pendingCascade: null, suspendedCascades: [] });
    banc.getState().ensemencerLeTirage(13);
    gainCorruption(banc.getState, banc.setState, a, 1);
    banc.getState().jetLancer('cascadeEnBande', corruptionDue(banc.getState())!.heroId);
    poserLeDeDeCorruption(banc, { roll: 99, target: 5, sl: drFixe(-9), success: verdictFixe(false) });
    banc.getState().jetValider('cascade');
    expect(!!reniementDu(banc.getState())).toBe(offert);
  });
});

describe('le retrait payé d’un État porté (LDB 17 l.61 ; CRB 025 l.11 ; CRB 042 l.137)', () => {
  /** Un porteur d'un effet de fixture dont le passif pose un État sous la fenêtre `fenetre`, au cœur `coeur`. */
  const porteur = (coeur: Coeur, fenetre: 'none' | { scale: 'clock'; minutes: number }) => {
    const cat = catalogueDesDepenses(coeur);
    const c = combattantDeTest({ id: 'P', camp: 'groupe', resolve: 2, fortune: 2, activeEffects: [{
      label: 'Porteur', bonus: 0, duration: { scale: 'permanent' }, sourceSpellId: 'sort-de-fixture',
      passive: [{ op: 'condition', id: { id: 'extenue' }, resolveWindow: fenetre }],
    }] } as Partial<Combatant>);
    syncDerivedConditions(c, cat);
    expect(derivedStacks(c, 'extenue', cat), 'l’effet de fixture ne porte pas son État').toBe(1);
    return { c, cat };
  };

  it.each(COEURS)('au cœur %s, la fenêtre `none` refuse au 4e seul, et le 5e rend l’État en fin de Round', (coeur) => {
    const { c, cat } = porteur(coeur, 'none');
    expect({ refus: !!raisonRefusDetermination(c, 'extenue', cat), fenetre: fenetreDetermination(c, 'extenue', 0, cat) })
      .toEqual(coeur === '5e' ? { refus: false, fenetre: { scale: 'rounds', left: 1 } } : { refus: true, fenetre: undefined });
  });

  it.each(COEURS)('au cœur %s, la fenêtre authorée en minutes ne vaut qu’au 4e', (coeur) => {
    const { c, cat } = porteur(coeur, { scale: 'clock', minutes: 5 });
    expect(fenetreDetermination(c, 'extenue', 100, cat))
      .toEqual(coeur === '5e' ? { scale: 'rounds', left: 1 } : { scale: 'clock', until: 105 });
  });
});
