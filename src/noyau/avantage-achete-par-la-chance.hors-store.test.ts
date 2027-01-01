/**
 * L'Advantage acheté par la Chance avant le jet (#6166 L5c), joué par le flux réel sur une réserve de fixture : au cœur
 * 5e seul, une fois par Test, pour chaque jet de son porteur dans ce Test, relance comprise, jamais pour l'adversaire
 * du Test opposé ni pour le Test suivant ; il s'ajoute au Momentum de l'attaque. CRB 025 l.9-10 ; CRB 024 l.52-54 ;
 * CRB 037 l.13
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { depense, remplacerLesEntrees, reserve } from '../data/catalogueAvec.testkit';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { applyEffects, runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { imposerLesD100 } from './battleRng.testkit';
import { faitsDe } from '../engine/faits';
import { fermeturesDuFlux } from './verbesOuverts';
import { MELEE, reluDans } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { combatDeLElan, herosDeLElan, DUEL_5E } from './elanDuDuel.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { setEngaged } from '../engine/engagement';
import { poserLElan } from '../engine/elan';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import { RULE_REF } from '../engine/ruleRefs';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { projeter } from '../hote/projection';
import { fenetreADessiner } from '../hote/gestes';
import { t } from '../i18n';
import { jetsEnVue } from './jetsEnVue';
import { chancesDeLaLigne } from './ligneDeJet';
import { catalogueDu } from '../engine/catalogueDu';
import type { Jeu } from './index';
import { corruptionDue } from './corruptionDue.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';

/** Les puces de la Chance que l'écran de jet de la fenêtre de `etat` montre, chacune par la valeur qu'elle affiche. */
const pucesDeLaChance = (etat: Jeu): unknown[] =>
  zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps']
    .flatMap((e) => (e.type === 'jet' ? e.modificateurs ?? [] : []))
    .filter((m) => m.id.endsWith(`/${RULE_REF.chance.category}/${RULE_REF.chance.id}`))
    .map((m) => m.valeur);

/** La Chance de la fixture : la relance aux deux cœurs, l'Advantage au seul cœur 5e. */
const CHANCE = reserve('chance', [depense('relancer', '4e', { surEchecSeulement: true })],
  [depense('relancer', '5e', { surEchecSeulement: false }), depense('gagnerUnAvantage', '5e')]);

/** `cat` dont la Chance est celle de la fixture, sa composition gardée. */
const avecLaChance = (cat: Catalogue): Catalogue => {
  const bibliotheque = bibliothequeDe(cat);
  return composer({ ...bibliotheque, ...remplacerLesEntrees(bibliotheque, 'characteristics', [CHANCE]) }, cat.composition);
};

afterEach(() => { vi.restoreAllMocks(); });

describe('l’Advantage acheté par la Chance sur un Test (CRB 025 l.9)', () => {
  /** Un héros de Force 30 et 2 Points de Chance, seul au groupe, hors combat, sous la Chance de la fixture au cœur `coeur` ;
   *  `desFixes` : l'option de confort des dés fixés. */
  function banc(coeur: Coeur, desFixes = false): { banc: Banc; heros: () => Combatant; reserves: () => unknown[] } {
    const b = ouvrirLeBanc({ catalogue: avecLaChance(coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc()), desFixes });
    const h = combattantDeTest({ id: 'H', camp: 'groupe', fortune: 2 });
    h.characteristics.force = 30;
    b.setState({ party: [h], battle: null, mode: 'exploration', journal: [], pendingCascade: null });
    const j0 = b.getState().journal.length;
    return {
      banc: b,
      heros: () => b.getState().party[0],
      reserves: () => faitsDe(b.getState().journal.slice(j0)).filter((f) => f.genre === 'reserve'),
    };
  }
  /** Ouvre le Test de Force du héros. */
  const ouvrir = (b: Banc): void => {
    runFlow(b.getState, b.setState, testFlow({ characteristic: 'force', difficulty: 'intermediaire', noSupport: true }, EMPTY_FLOW, EMPTY_FLOW));
    const p = testOuvert(b.getState());
    expect(p?.target, 'témoin : 27 réussit, 72 et 91 échouent').toBeGreaterThanOrEqual(27);
    expect(p!.target).toBeLessThan(72);
  };

  it('acheté avant le jet : 72 se lit 27, réussi, un Point de Chance dépensé et dit', () => {
    const { banc: b, heros, reserves } = banc('5e');
    ouvrir(b);
    b.getState().jetGagnerUnAvantage('cascade', idDuTest(b.getState()));
    expect([heros().fortune, reserves()]).toEqual([1, [{ genre: 'reserve', cible: 'H', camp: 'groupe', champ: 'fortune', valeur: -1, total: 1 }]]);
    imposerLesD100(72);
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    expect([testOuvert(b.getState())?.roll, testOuvert(b.getState())?.success]).toEqual([27, true]);
  });

  it('acheté, les chances du Test à jeter le comptent (CRB 021 l.652)', () => {
    const { banc: b } = banc('5e');
    ouvrir(b);
    const chances = () => jetsEnVue(b.getState())[0].lignes.map((l) => (l.genre === 'test' ? chancesDeLaLigne(l, catalogueDu(b.getState())) : null))[0]!;
    const sans = chances();
    b.getState().jetGagnerUnAvantage('cascade', idDuTest(b.getState()));
    expect(chances()).toBeGreaterThan(sans);
  });

  it('au résultat, l’écran du Test montre la Chance en source d’Avantage ; sans achat, aucune', () => {
    const sans = banc('5e').banc;
    ouvrir(sans);
    imposerLesD100(72);
    sans.getState().jetLancer('cascade', idDuTest(sans.getState()));
    expect(pucesDeLaChance(sans.getState()), 'témoin : sans achat').toEqual([]);
    const { banc: b } = banc('5e');
    ouvrir(b);
    b.getState().jetGagnerUnAvantage('cascade', idDuTest(b.getState()));
    imposerLesD100(72);
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    expect(pucesDeLaChance(b.getState())).toEqual([t('ecran.jet.avantage')]);
  });

  it('au résultat, l’écran du Test d’Exposition à la Corruption montre la Chance ; sans achat, aucune', () => {
    const puces = (achete: boolean): unknown[] => {
      const { banc: b } = banc('5e');
      applyEffects(b.getState, b.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: 'H' }]);
      expect(corruptionDue(b.getState())?.heroId, 'prémisse : l’Exposition de H').toBe('H');
      if (achete) b.getState().jetGagnerUnAvantage('cascadeEnBande', corruptionDue(b.getState())!.heroId);
      b.getState().jetLancer('cascadeEnBande', corruptionDue(b.getState())!.heroId);
      return pucesDeLaChance(b.getState());
    };
    expect(puces(false), 'témoin : sans achat').toEqual([]);
    expect(puces(true)).toEqual([t('ecran.jet.avantage')]);
  });

  it('un second achat sur le même Test est refusé, sans dépense', () => {
    const { banc: b, heros } = banc('5e');
    ouvrir(b);
    b.getState().jetGagnerUnAvantage('cascade', idDuTest(b.getState()));
    expect(fermeturesDuFlux(b.getState(), 'cascade', idDuTest(b.getState())).gagnerUnAvantage).toBe('dejaPris');
    b.getState().jetGagnerUnAvantage('cascade', idDuTest(b.getState()));
    expect(heros().fortune).toBe(1);
  });

  it('la relance du même Test garde l’Advantage ; le Test suivant ne l’a plus', () => {
    const { banc: b, heros } = banc('5e');
    ouvrir(b);
    b.getState().jetGagnerUnAvantage('cascade', idDuTest(b.getState()));
    imposerLesD100(72, 91);
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    b.getState().jetRelancer('cascade', idDuTest(b.getState()));
    expect([testOuvert(b.getState())?.roll, heros().fortune], 'relancé : 91 se lit 19').toEqual([19, 0]);
    b.getState().jetValider('cascade');
    expect(testOuvert(b.getState()), 'prémisse : le Test clos').toBeNull();
    ouvrir(b);
    imposerLesD100(72);
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    expect(testOuvert(b.getState())?.roll).toBe(72);
  });

  it('le dé fixé à la main est un jet du porteur : 72 saisi se lit 27', () => {
    const { banc: b } = banc('5e', true);
    ouvrir(b);
    b.getState().jetGagnerUnAvantage('cascade', idDuTest(b.getState()));
    imposerLesD100(95);
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    b.getState().jetImposerLeResultat('cascade', 72, idDuTest(b.getState()));
    expect([testOuvert(b.getState())?.roll, testOuvert(b.getState())?.success]).toEqual([27, true]);
  });

  it('au cœur 4e, l’achat n’est pas offert', () => {
    const { banc: b, heros } = banc('4e');
    ouvrir(b);
    expect(fermeturesDuFlux(b.getState(), 'cascade', idDuTest(b.getState())).gagnerUnAvantage).toBe('nonOffert');
    b.getState().jetGagnerUnAvantage('cascade', idDuTest(b.getState()));
    expect(heros().fortune).toBe(2);
  });
});

describe('l’Advantage acheté sur une attaque (CRB 025 l.9 ; CRB 024 l.54 ; CRB 037 l.13)', () => {
  /** H, au Momentum `elan` et à 1 Point de Chance, attaque au contact E, qui se défend dans le même jet ; `achete` :
   *  H achète l'Advantage avant le jet. Le d100 de H vaut 72, celui de E 50 : chacun réussirait inversé. */
  function attaque(elan: number, achete: boolean) {
    const b = ouvrirLeBanc({ catalogue: avecLaChance(DUEL_5E) });
    b.getState().ensemencerLeTirage(3);
    const { H: [H], E: [E] } = combatDeLElan(b, testScene(), [herosDeLElan()], 1);
    const vif = (c: Combatant) => reluDans(b.getState, c);
    const order = [H.id, E.id];
    b.setState({ battle: { ...b.getState().battle!, order, baseOrder: order, turn: 0 } });
    vif(H).fortune = 1;
    vif(H).weapons = [MELEE];
    poserLElan(vif(H), elan);
    setEngaged(vif(H), vif(E));
    cliquerSurLeCombattant(b.getState, E.id, { confirm: true });
    expect(attaqueEnCours(b.getState())?.targetId, 'prémisse : l’attaque de E').toBe(E.id);
    if (achete) b.getState().jetGagnerUnAvantage('cascade', idDeLAttaque(b.getState()));
    imposerLesD100(72, 50);
    lancerLAttaque(b.getState());
    const r = attaqueEnCours(b.getState())!.result!;
    expect(r.defenderDetail, 'prémisse : E se défend dans le jet de H').toBeDefined();
    return { attaquant: r.attackerDetail!, des: [r.attackerRoll, r.defenderRoll], fortune: vif(H).fortune, puces: pucesDeLaChance(b.getState()) };
  }

  it('au résultat, l’écran de l’attaque montre la Chance en source d’Avantage ; sans achat, aucune', () => {
    expect(attaque(0, false).puces, 'témoin : sans achat').toEqual([]);
    expect(attaque(0, true).puces).toEqual([t('ecran.jet.avantage')]);
  });

  it('l’Advantage joue sur le jet de l’attaquant, jamais sur la défense de l’adversaire', () => {
    expect(attaque(0, false).des, 'témoin : sans achat, aucun dé inversé').toEqual([72, 50]);
    const { des, fortune } = attaque(0, true);
    expect([des, fortune]).toEqual([[27, 50], 0]);
  });

  it('avec le Momentum, l’Advantage acheté vaut +1 DR', () => {
    const sans = attaque(1, false).attaquant;
    const avec = attaque(1, true).attaquant;
    expect(avec.sl - sans.sl).toBe(1);
  });
});
