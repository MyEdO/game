import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { runCombatHooks, type CombatHookCtx } from '../combatHooks';
import { reglerLaPartie } from '../reglesDeLaPartie.testkit';
import { battleRng, seedBattleRng } from '../battleRng';
import { hasCondition, COND, pendingPlusExtensions } from '../../engine/conditions';
import { engage } from '../../engine/engagement';
import type { ActiveEffect, Combatant } from '../../engine/types';
import type { EntreeDuJournal } from '../../engine/journal';
import { texteRedige } from '../../hote/journal.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';

const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 1, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

const combatant = (over: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', name: 'X', kind: 'ennemi',
    skills: [], talents: [], conditions: [], activeEffects: [], liveTraits: [],
    wounds: blessuresDeBase(10), advantage: elanFixe(0),
    ...over,
    characteristics: { ...CHARS, ...over.characteristics }, // profil complet : le retrait d'un effet (`removeActiveEffects`) réconcilie les Blessures
  })) as unknown as Combatant;

const ctx = (combatants: Combatant[], catalogue = banc.getState().catalogue): CombatHookCtx => {
  // runCombatHooks('onRoundEnd') exécute TOUTE la séquence : `get` doit renvoyer un état valide
  // (broken-recovery/fireTriggers lisent get().battle/scene). Combattants nus → les autres hooks no-op
  // sans tirer le RNG (pas de condition/Brisé/zone) → se-fatiguer obtient bien le 1ᵉʳ tirage seedé.
  const battle = { combatants, zones: [], round: 1 } as never;
  const net = { mode: 'local', mySeat: 0 }; // `humanControlled` (se-fatiguer) lit `pilotedByHuman` (mode local → contrôlé)
  return { get: (() => ({ battle, catalogue, scene: undefined, net, pendingLogQueue: [], party: [], compagnies: [], possessions: [] })) as never, set: (() => {}) as never, battle, sink: () => {} };
};

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

it('joue les options du catalogue du round, indépendamment de la partie branchée', () => {
  const livre = livreDe(banc.getState().catalogue);
  const optionsActives = catalogueDeTest({
    ...livre,
    regles: { ...livre.regles, 'combat-se-fatiguer': true, 'vents-tourbillonnants': 'round' },
    'vents-tourbillonnants.json': {
      id: 'force-des-vents', type: 'vents-tourbillonnants', label: 'Vents privés',
      die: { n: 1, sides: 6 },
      entries: [{ id: 'vent-du-catalogue-prive', min: 1, max: 6, mod: 47, label: 'Vent privé' }],
    },
  });
  const optionsInactives = catalogueDeTest(livre);
  const jouer = (catalogue: Catalogue) => {
    seedBattleRng(4);
    const c = combatant({ characteristics: { endurance: 35 } as never, effortRounds: 0 });
    const cadre = ctx([c], catalogue);
    runCombatHooks('onRoundEnd', cadre);
    return [c.effortRounds, cadre.battle.windsOfMagic?.mod];
  };
  expect([jouer(optionsActives), jouer(optionsInactives), jouer(optionsActives)]).toEqual([
    [1, 47], [0, undefined], [1, 47],
  ]);
});

describe('roundHooks — se-fatiguer (combat-se-fatiguer, LDB 16 l.97)', () => {
  it('règle OFF (défaut) : aucun effet, le compteur ne bouge pas', () => {
    const c = combatant({ effortRounds: 5 });
    runCombatHooks('onRoundEnd', ctx([c]));
    expect(c.effortRounds).toBe(5);
    expect(hasCondition(c, COND.extenue)).toBe(false);
  });

  it('sous le seuil (Bonus d’Endurance Rounds) : accumule sans Test ni État', () => {
    reglerLaPartie('combat-se-fatiguer', true);
    const c = combatant({ characteristics: { endurance: 35 } as never, effortRounds: 0 }); // BE=3 → seuil 3
    runCombatHooks('onRoundEnd', ctx([c]));
    expect(c.effortRounds).toBe(1);
    expect(hasCondition(c, COND.extenue)).toBe(false);
  });

  it('au seuil, Test de Résistance raté → État Exténué, compteur remis à zéro', () => {
    reglerLaPartie('combat-se-fatiguer', true);
    seedBattleRng(4); // 1ᵉʳ d100 = 93 → Test de Résistance raté (cible ≈ Endurance basse)
    const c = combatant({ effortRounds: 0 }); // E=1 → seuil 1
    runCombatHooks('onRoundEnd', ctx([c]));
    expect(hasCondition(c, COND.extenue)).toBe(true);
    expect(c.effortRounds).toBe(0);
  });

  it('au seuil, Test de Résistance réussi (DR obtenu) → délai repoussé de DR Rounds, pas 1+DR (LDB 16 l.97)', () => {
    reglerLaPartie('combat-se-fatiguer', true);
    seedBattleRng(9); // 1ᵉʳ d100 = 20 → cible 40 (E) : réussite, DR = 2
    const c = combatant({ characteristics: { endurance: 40 } as never, effortRounds: 3 }); // BE=4 → seuil 4 (atteint après incrément)
    runCombatHooks('onRoundEnd', ctx([c]));
    expect(hasCondition(c, COND.extenue)).toBe(false);
    expect(c.effortRounds).toBe(2); // 4 (seuil atteint) − DR(2) — PAS 4 − (1+2) = 1
  });
});

describe('roundHooks — Durée « + » PNJ (LDB 47 l.311, #543) : arbitrage — l’IA prolonge SYSTÉMATIQUEMENT, résolu INLINE', () => {
  const plusEffect = (): ActiveEffect => ({ label: 'Arme aethyrique', bonus: 0, duration: { scale: 'rounds', left: 1 }, sourceSpellId: 'arme-aethyrique' });

  it('Test de Force Mentale réussi (FM haute) → +1 Round, aucune offre laissée en attente', () => {
    seedBattleRng(5); // graine donnant un jet bas
    const c = combatant({ activeEffects: [plusEffect()], characteristics: { endurance: 1, 'force-mentale': 95 } as never });
    runCombatHooks('onRoundEnd', ctx([c]));
    expect(pendingPlusExtensions(c)).toHaveLength(0); // résolu, plus d'offre en attente
    expect(c.activeEffects).toHaveLength(1);
    expect(c.activeEffects![0].duration).toEqual({ scale: 'rounds', left: 1 });
  });

  it('Test de Force Mentale raté (FM basse) → expiration NORMALE (retrait effectif)', () => {
    seedBattleRng(1); // graine donnant un jet élevé
    const c = combatant({ activeEffects: [plusEffect()], characteristics: { endurance: 1, 'force-mentale': 5 } as never });
    runCombatHooks('onRoundEnd', ctx([c]));
    expect(c.activeEffects ?? []).toHaveLength(0);
  });

  it('un sort à DEUX effets gelés : UN seul Test de Force Mentale, qui vaut pour les deux', () => {
    const tirageApres = (effets: ActiveEffect[]) => {
      seedBattleRng(5);
      const c = combatant({ activeEffects: effets, characteristics: { endurance: 1, 'force-mentale': 95 } as never });
      runCombatHooks('onRoundEnd', ctx([c]));
      return { c, suivant: battleRng().int(1, 100) };
    };
    const seul = tirageApres([plusEffect()]);
    const deux = tirageApres([plusEffect(), plusEffect()]);
    expect(deux.suivant, 'deux effets du même sort consomment le tirage d’UN Test').toBe(seul.suivant);
    expect(pendingPlusExtensions(deux.c)).toEqual([]);
    expect(deux.c.activeEffects!.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: 1 }, { scale: 'rounds', left: 1 }]);
  });
});

describe('roundHooks — Surnombre (LDB 14 l.110, LDB 10 l.765)', () => {
  it('le Surnombre retire 1 Avantage : un fait à la source de sa règle, rédigé avec son reste', () => {
    const cible = combatant({ id: 'c', label: 'Cible', kind: 'heros', advantage: elanFixe(2)});
    const adversaires = [combatant({ id: 'e0' }), combatant({ id: 'e1' })];
    for (const e of adversaires) engage(cible, e);
    const recu: EntreeDuJournal[] = [];
    runCombatHooks('onRoundEnd', { ...ctx([cible, ...adversaires]), sink: (e) => { recu.push(e); } });
    const pertes = recu.filter((e) => e.sorte === 'fait' && e.fait.genre === 'avantage');
    expect(pertes).toEqual([{
      sorte: 'fait', fait: { genre: 'avantage', cible: 'c', camp: 'groupe', valeur: -1, total: 1 }, nom: 'Cible',
      source: { entite: { kind: 'regle', id: 'superiorite-numerique' } },
    }]);
    expect(pertes.map(texteRedige)).toEqual(['Cible perd 1 Avantage (reste 1).']);
  });

  it('compte le défenseur pour deux si son Talent privé le déclare', () => {
    const id = 'maitrise-du-temoin-de-round';
    const livre = livreDe(banc.getState().catalogue);
    const sansMaitrise = catalogueDeTest(livre);
    const avecMaitrise = catalogueDeTest({
      ...livre,
      'talents.json': [...(livre['talents.json'] ?? []), {
        id, type: 'talents', label: 'Maîtrise du témoin', max: 1, test: null,
        source: { book: 'livre-de-base', page: 141 }, combat: { outnumberCount: true },
      }],
    });
    const avantageRestant = (catalogue: Catalogue, nombre: number) => {
      const cible = combatant({ id: 'c', kind: 'heros', advantage: elanFixe(2), talents: [{ talentId: id, times: 1 }] });
      const adversaires = Array.from({ length: nombre }, (_, index) => combatant({ id: `e${index}` }));
      for (const e of adversaires) engage(cible, e);
      runCombatHooks('onRoundEnd', ctx([cible, ...adversaires], catalogue));
      return cible.advantage;
    };
    expect([avantageRestant(avecMaitrise, 3), avantageRestant(sansMaitrise, 3),
      avantageRestant(avecMaitrise, 3), avantageRestant(avecMaitrise, 4)]).toEqual([2, 1, 2, 1]);
  });
});
