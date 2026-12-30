import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { createHero } from '../engine/character';
import type { Combatant } from '../engine/types';
import { monoStep } from './rollSeam';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { TESTE_DE_TEST } from './cascade.testkit';
import { effetDIvresseDeTest } from '../engine/ivresseDeTest.testkit';
import { aDessouler } from '../engine/drunkenness';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #253 — un combat franchissant minuit : les Tests d'entretien du jour se METTENT EN FILE (`deferredUpkeepQueue`) et sont
 * CONSOMMÉS par `openCombatEndCascade` — jamais un jet silencieux (avancerLeTemps par Round).
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

describe('#253.2 — combat franchissant minuit : les Tests d\'entretien se mettent EN FILE, jamais silencieux', () => {
  const deadEnemy = (): Combatant =>
    combattantDeTest({ id: 'e', camp: 'ennemis', label: 'Bandit', characteristics: { endurance: 30 } as never,
      wounds: blessuresDeBase(10, 0), dead: true, conditions: [], skills: [], items: [], weapons: [], movement: 4, advantage: elanFixe(0)});

  it('un franchissement de jour PENDANT un combat FILE un Test de dessoûlage (deferredUpkeepQueue), sans le rouler', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 2 });
    hero.activeEffects = [effetDIvresseDeTest(2, 'joyeux')];
    const heroClone = { ...hero, camp: 'groupe' as const };
    banc.setState({
      party: [hero], lastUpkeepDay: 0, lastNightDay: 0, gameTime: 23 * 60 + 59,
      battle: { combatants: [heroClone, deadEnemy()], order: [hero.id, 'e'], turn: 0, round: 1, log: [], over: null } as never,
      deferredUpkeepQueue: [], pendingCascade: null,
    });
    // 2 minutes → franchit minuit (jour 0 → 1) EN COMBAT.
    get().avancerLeTemps(2);
    const q = get().deferredUpkeepQueue;
    // La file porte des BANDES (#1117 L3) : le porteur est une RANGÉE, pas l'`actorId` de l'étape.
    expect(q.some((s) => s.kind === 'dessoulage' && (s.participants ?? []).some((p) => p.id === hero.id))).toBe(true);
    expect(aDessouler(get().party[0])).toBe(true); // PAS dessoûlé en silence — le Test attend la fin de combat
  });

  it('openCombatEndCascade CONSOMME la file : un héros piloté-humain → l\'étape rejoint la cascade de FIN', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 });
    const heroClone = { ...hero, camp: 'groupe' as const };
    const { catalogue } = get();
    // La file accepte seulement une étape MINTÉE (#1262 V2) ; sa ligne est posée telle quelle.
    const queued = monoStep({ id: 'faim-H-0', kind: 'faim', actor: hero, label: fixtureText('Faim'), rollLabel: 'Résistance',
      difficulty: 'intermediaire', teste: TESTE_DE_TEST, montee: { base: 40, target: 40 },
      stake: stakeRef('nuit', 'faim', {}, catalogue) }, catalogue)!;
    banc.setState({
      party: [hero],
      battle: { combatants: [heroClone, deadEnemy()], order: [hero.id, 'e'], turn: 0, round: 1, log: [], over: null } as never,
      deferredUpkeepQueue: [queued], pendingCascade: null, pendingVictory: null,
    });

    expect(checkBattleOver(get, set)).toBe(true); // victoire remplie (ennemi mort)
    expect(get().deferredUpkeepQueue).toHaveLength(0); // file VIDÉE (consommée)
    const casc = get().pendingCascade;
    expect(casc?.combatEndBoundary?.groupe).toBe('victoire');
    expect(casc?.participants.some((s) => s.kind === 'faim')).toBe(true); // l'étape filée a rejoint la cascade de fin
  });
});
