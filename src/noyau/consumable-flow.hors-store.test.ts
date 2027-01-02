/**
 * RUNNER DE CONSOMMABLE (#50) — le Flow d'un objet consommé s'exécute cadence-aware sur son BUVEUR :
 *  - hors combat, un nœud `test` ouvre la modale de Test RESTREINTE AU BUVEUR (pas le meilleur du
 *    groupe) ; branche + continuation reprises par `jetValider('test')` avec la DURÉE bakée sur les feuilles ;
 *  - les ops `delayed` sont PROGRAMMÉES (file `scheduledEffects`) et tirées au franchissement d'horloge ;
 *  - les effets durables expirent à l'échéance (`purgeClockEffects`), États d'horloge compris.
 * Sur la DONNÉE RÉELLE (belladone / mystracine — LDB 71/72).
 */
import { alcoholFailures } from '../engine/passifsDIvresse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nomDe } from '../engine/nom';
import { describe, it, expect, beforeEach } from 'vitest';
import { candidatsDuTest, ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { unitesDeLObjet } from '../engine/items/inventaire';
import { seedBattleRng } from './battleRng';
import { echoirLesEffets, echuAHorloge, hasCondition } from '../engine/conditions';
import { dessouler, porteurDIvresse } from '../engine/drunkenness';
import { testValue } from '../engine/skills';
import { hasTrait } from '../engine/traits/dispatch';
import { applierDe } from './cascade';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import { enregistrerEntree } from '../data/atelierDuCodex';
import { entreesDeLaCategorie } from '../data/schemas/catalogue/atelier';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { resetData } from '../data/overrides';
import { findTrappingById } from '../data';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { idDuTest, testAvec, testOuvert } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function hero(name: string, over: Partial<Combatant> = {}): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: name, seed: 1 });
  return { ...h, id: name, ...over } as Combatant;
}

function giveItem(h: Combatant, trappingId: string, uid: string): void {
  const it = itemFromTrappingById(trappingId, idsDeTest)!;
  it.uid = uid;
  poserLInventaire(h, [...(h.items ?? []), it]);
}

beforeEach(() => {
  seedBattleRng(42);
  banc.setState({ gameTime: 8 * 60, lastUpkeepDay: 0 });
});

describe('belladone (LDB 72 l.18) — Test au boire RESTREINT au buveur, sommeil différé, État d’horloge', () => {
  it('bout en bout : modale du BUVEUR → échec → sommeil programmé à +150 min → Inconscient 1d10+4 h → dissipé', () => {
    // h1 a une meilleure Résistance que h2 — le Test doit pourtant viser h2 (c'est LUI qui boit).
    const h1 = hero('h1', { characteristics: { ...hero('x').characteristics, endurance: 60 } });
    const h2 = hero('h2');
    giveItem(h2, 'belladone', 'bel1');
    banc.setState({ party: [h1, h2] });

    banc.getState().utiliserLObjet('bel1');
    const pt = testOuvert(banc.getState())!;
    expect(pt).toBeTruthy();
    expect(pt.actorId).toBe('h2'); // restreint au buveur (pas le groupe)
    expect(candidatsDuTest(banc.getState())).toEqual([]); // pas de sélecteur : personne d'autre ne peut boire à sa place
    expect(banc.getState().party.find((c) => c.id === 'h2')!.items!.some((i) => i.uid === 'bel1')).toBe(false); // consommé

    // Échec forcé → la branche `fail` programme le sommeil « au bout de 2-3 heures » (150 min).
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 99, success: verdictFixe(false), sl: drFixe(-2) }) });
    banc.getState().jetValider('cascade');
    const sched = banc.getState().scheduledEffects;
    expect(sched).toHaveLength(1);
    expect(sched[0].executeAt).toBe(8 * 60 + 150);

    // Franchissement de l'échéance → Inconscient (durée d'horloge 1d10+4 h → untilTime posé).
    banc.getState().avancerLeTemps(150);
    expect(draineCascade(banc.getState, 200, () => 6)).toEqual(['operationsDe']);
    const sleeper = banc.getState().party.find((c) => c.id === 'h2')!;
    expect(hasCondition(sleeper, 'inconscient')).toBe(true);
    const cond = sleeper.conditions.find((x) => x.id === 'inconscient')!;
    expect(cond.untilTime).toBe(8 * 60 + 150 + (6 + 4) * 60);

    // Après l'échéance : l'État se dissipe (purgeClockEffects).
    banc.getState().avancerLeTemps(14 * 60 + 1);
    expect(hasCondition(banc.getState().party.find((c) => c.id === 'h2')!, 'inconscient')).toBe(false);
  });

  it('réussite du Test : aucun sommeil programmé', () => {
    const h2 = hero('h2');
    giveItem(h2, 'belladone', 'bel1');
    banc.setState({ party: [h2] });
    banc.getState().utiliserLObjet('bel1');
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 1, success: verdictFixe(true), sl: drFixe(3) }) });
    banc.getState().jetValider('cascade');
    expect(banc.getState().scheduledEffects).toHaveLength(0);
  });
});

describe('une pile de consommables', () => {
  it('perd une unité par usage, et quitte son porteur à la dernière', () => {
    const h = hero('h1');
    giveItem(h, 'belladone', 'bel1');
    h.items!.find((i) => i.uid === 'bel1')!.qty = 2;
    banc.setState({ party: [h] });
    const restent = () => banc.getState().party[0]!.items!.find((i) => i.uid === 'bel1');
    const boire = () => {
      banc.getState().utiliserLObjet('bel1');
      banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 1, success: verdictFixe(true), sl: drFixe(3) }) });
      banc.getState().jetValider('cascade');
    };

    boire();
    expect(restent() && unitesDeLObjet(restent()!)).toBe(1);
    boire();
    expect(restent()).toBeUndefined();
  });
});

describe('mystracine (LDB 71 l.33) — durée « 1d10 × 10 minutes » bakée, purge à l’échéance', () => {
  it('pose les testMod char-qualifiés à la durée que dit son d10, dissipés à cette échéance', () => {
    const h = hero('h1');
    giveItem(h, 'mystracine', 'mys1');
    banc.setState({ party: [h] });
    banc.getState().utiliserLObjet('mys1');
    const pris = banc.getState().gameTime;
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(3)), 'le d10 de la durée passe par la porte (#7587)').toBe('valeurLieeDe');
    const p = banc.getState().party.find((c) => c.id === 'h1')!;
    const fx = (p.activeEffects ?? []).filter((e) => e.testModChar);
    expect(fx).toHaveLength(5); // +10 E/FM, −10 Ag/I/Int (LDB 71 l.33)
    for (const e of fx) {
      expect(e.label).toBe('Mystracine');
      expect(e.duration).toEqual({ scale: 'clock', until: pris + 30 });
    }
    banc.getState().avancerLeTemps(31);
    expect((banc.getState().party.find((c) => c.id === 'h1')!.activeEffects ?? []).filter((e) => e.testModChar)).toHaveLength(0);
  });
});

describe('racine-de-mandragore (LDB 71 l.35) — gate d’action par Round (testDAgir)', () => {
  function battleWith(h: Combatant): BattleState {
    return {
      combatants: [h], order: [h.id], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState;
  }

  const META = { echec: { ops: [{ op: 'loseTurn' }], source: { kind: 'objet', id: 'racine-de-mandragore' } }, unSeulDesDeux: true };

  it('applier testDAgir : réussite du Test → étape de CHOIX ; « garder le Mouvement » consomme l’Action de la battle', () => {
    const h = hero('h1');
    h.activeEffects = [{ label: 'Racine de mandragore', source: { kind: 'objet', id: 'racine-de-mandragore' }, bonus: 0, duration: { scale: 'clock', until: 99999 }, testDAgir: { test: { characteristic: 'force-mentale', difficulty: 'intermediaire' } } }];
    banc.setState({ party: [h], battle: battleWith(h), mode: 'battle' });
    const get = banc.getState;
    const set = banc.setState;

    const out = applierDe('testDAgir')!(get, set, { id: 's1', kind: 'testDAgir', actorId: 'h1', meta: META, result: { roll: 2, target: 30, sl: 2, success: true } } as never, h, { steps: [], index: 0 });
    expect(out?.insert?.[0]?.kind).toBe('choixDAgir');
    expect(out?.insert?.[0]?.options?.map((o: { key: string }) => o.key)).toEqual(['action', 'mouvement']);

    // Choix « garder le Mouvement » → l'Action du tour est consommée sur la battle COURANTE.
    const choisi = applierDe('choixDAgir')!(get, set, { ...out!.insert![0], chosen: 'mouvement' } as never, h, { steps: [], index: 0 });
    expect(banc.getState().battle!.acted).toBe(true);
    expect(choisi?.applique).toEqual([{ sorte: 'fait', fait: { genre: 'effet', cible: h.id, camp: 'groupe', op: { op: 'loseTurn', what: 'action' }, valeur: 1 }, nom: nomDe(h) }]);
  });

  it('applier testDAgir : échec → ni Action ni Mouvement', () => {
    const h = hero('h1');
    banc.setState({ party: [h], battle: battleWith(h), mode: 'battle' });
    const out = applierDe('testDAgir')!(banc.getState, banc.setState, { id: 's1', kind: 'testDAgir', actorId: 'h1', meta: META, result: { roll: 99, target: 30, sl: -6, success: false } } as never, h, { steps: [], index: 0 });
    expect(out?.insert).toBeUndefined();
    expect([banc.getState().battle!.acted, banc.getState().battle!.movementUsed > 0]).toEqual([true, true]);
  });
});

function buveur(id: string, endurance = 55): Combatant {
  const h = hero(id, { skills: [] });
  h.characteristics.endurance = endurance;
  return h;
}

describe('difficulté de consommation (TAV 16 l.17, l.53, l.61, l.71, l.77 ; MDG 93 l.37)', () => {
  it.each([
    ['petite-biere-pinte', 'facile', 95],
    ['biere-pinte', 'accessible', 75],
    ['vin-spiritueux-verre', 'accessible', 75],
    ['biere-forte-pinte', 'intermediaire', 55],
    ['rhum-tord-boyaux', 'intermediaire', 55],
  ])('%s joue sa difficulté', (id, difficulty, target) => {
    const fiche = findTrappingById(id);
    expect(fiche?.consumable).toMatchObject({ kind: 'test', test: { difficulty } });

    const h = buveur('h1');
    giveItem(h, id, 'boisson');
    banc.setState({ party: [h] });
    banc.getState().utiliserLObjet('boisson');

    expect(testOuvert(banc.getState())).toMatchObject({
      actorId: h.id,
      sujet: { skill: { id: 'resistance-a-l-alcool' } },
      base: 55,
      difficulty,
      target,
    });
  });

  it('joue la difficulté éditée au Compendium sur un verre déjà dans le sac', () => {
    const id = 'vin-spiritueux-verre';
    const fiche = findTrappingById(id);
    const flow = fiche?.consumable;
    if (!flow || !('kind' in flow) || flow.kind !== 'test') throw new Error(`Test de consommation absent pour ${id}`);

    const h = buveur('h1');
    const autre = buveur('h2');
    giveItem(h, id, 'verre');
    giveItem(autre, id, 'verre-edite');
    banc.setState({ party: [h, autre] });

    banc.getState().utiliserLObjet('verre');
    seedBattleRng(14);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())).toMatchObject({ difficulty: 'accessible', target: 75, roll: 45, success: true });
    banc.getState().jetValider('cascade');
    expect(alcoholFailures(banc.getState().party[0])).toBe(0);

    const entrees = entreesDeLaCategorie('trappings', bibliothequeDe(catalogueDuProcessus()));
    const index = entrees.findIndex((entree) => entree.id === id);
    const resultat = enregistrerEntree('trappings', {
      ...entrees[index],
      consumable: { ...flow, test: { ...flow.test, difficulty: 'difficile' } },
    }, index, [], catalogueDuProcessus());
    if (!resultat.ok) throw new Error(resultat.erreurs.join('\n'));
    resultat.poserALaBaseVivante();
    banc.recomposer(composer(resultat.bibliotheque, banc.getState().catalogue.composition));
    try {
      banc.getState().utiliserLObjet('verre-edite');
      seedBattleRng(14);
      banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
      expect(testOuvert(banc.getState())).toMatchObject({ difficulty: 'difficile', target: 35, roll: 45, success: false });
      banc.getState().jetValider('cascade');
      expect(alcoholFailures(banc.getState().party[1])).toBe(1);
    } finally {
      resetData();
    }
  });
});

describe('bière naine et mauvaise bière (TAV 16 l.25 ; TAV 17 l.11)', () => {
  /** Boit l'objet `id`, chaque Test d'alcool jeté sur la graine 14 ; rend le nombre de Tests joués. */
  function boire(id: string): number {
    const h = buveur('h1');
    giveItem(h, id, 'chope');
    banc.setState({ party: [h] });
    banc.getState().utiliserLObjet('chope');
    let tests = 0;
    for (; testOuvert(banc.getState())?.sujet?.skill?.id === 'resistance-a-l-alcool'; tests++) {
      seedBattleRng(14);
      banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
      banc.getState().jetValider('cascade');
    }
    return tests;
  }

  it('une pinte de bière naine demande trois Tests', () => {
    expect(boire('biere-naine-pinte')).toBe(3);
  });

  it.each([[1, true], [2, false]])('mauvaise bière, son d10 à %i : exposé à la Courante galopante %s', (face, expose) => {
    expect(boire('biere-mauvaise')).toBe(1);
    avanceEtapeCascade(banc.getState, () => face);
    expect(banc.getState().pendingCascade?.participants.some((p) => p.id === 'infection-h1-contagion-courante-galopante') ?? false).toBe(expose);
  });
});

describe('rhum tord-boyaux (MDG 93 l.37) — un Test, l’échec vaut deux verres (arbitrage 2026-11-16, #4202)', () => {
  function boire(graine: number, roll: number, success: boolean): Combatant {
    const h = buveur('h1', 25);
    giveItem(h, 'rhum-tord-boyaux', 'rhum1');
    banc.setState({ party: [h] });
    banc.getState().utiliserLObjet('rhum1');
    expect(banc.getState().pendingCascade?.participants).toEqual([
      expect.objectContaining({ kind: 'testDeScene', actorId: h.id }),
    ]);
    expect(testOuvert(banc.getState())).toMatchObject({ actorId: h.id, roll: null });

    seedBattleRng(graine);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())).toMatchObject({ roll, success });
    banc.getState().jetValider('cascade');
    expect(testOuvert(banc.getState())).toBeNull();
    // Le second verre atteint le Bonus d'Endurance : la porte annonce le dé du Tableau d'Ivresse (LDB 09 l.473).
    if (!success) avanceEtapeCascade(banc.getState, () => 3);
    expect(banc.getState().pendingCascade).toBeNull();
    return banc.getState().party.find((c) => c.id === h.id)!;
  }

  const charme = (c: Combatant): number => testValue(c, { skill: { id: 'charme' } });

  it('Test raté : deux crans, résultat Ivre, −20 en Charme et Trait Perturbant jusqu’à l’échéance du dessoûlage', () => {
    const sobre = charme(buveur('h1'));
    const h = boire(4, 93, false);
    expect(alcoholFailures(h)).toBe(2);
    expect(porteurDIvresse(h)?.ivre).toEqual({ echecs: 2, rangee: 'meilleur-ami' });
    expect(h.activeEffects?.some((effet) => effet.ignoreAnimosity)).toBe(true);
    expect(charme(h)).toBe(sobre - 20);
    expect(hasTrait(h, 'perturbant')).toBe(true);

    dessouler(h, 0, 10);
    echoirLesEffets(h, echuAHorloge(0), []);
    expect(porteurDIvresse(h)).toBeUndefined();
    expect(h.activeEffects?.some((effet) => effet.ignoreAnimosity)).toBe(false);
    expect(charme(h)).toBe(sobre);
    expect(hasTrait(h, 'perturbant')).toBe(false);
  });

  it('Test réussi : ni ivresse, ni Charme, ni Trait', () => {
    const sobre = charme(buveur('h1'));
    const h = boire(7, 2, true);
    expect(alcoholFailures(h)).toBe(0);
    expect(charme(h)).toBe(sobre);
    expect(hasTrait(h, 'perturbant')).toBe(false);
  });
});
