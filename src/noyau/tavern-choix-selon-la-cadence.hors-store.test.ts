/**
 * LES CHOIX DE TAVERNE SELON LA CADENCE (#7854) : en Rapide, chaque choix d'un héros tenu par un siège attend le joueur, ses
 * jets se jouent d'office ; en Auto, la partie va au bout sans l'ouvrir. NADJ 55 l.7, NADJ 56 l.7, NADJ 60 l.7, NADJ 61 l.7, NADJ 62 l.7, NADJ 65 l.7
 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Cadence } from '../engine/cadence';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { verserEnBourse } from './bourse.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { willAutoResolve } from './combatAuto';
import type { CascadeStep } from './pendings/cascade';

interface Cas { nom: string; jeu: string; kind: string; forme: 'options' | 'quantity'; mise?: number }
const CAS: readonly Cas[] = [
  { nom: 'l’option de la manche', jeu: 'alvatafl', kind: 'taverneOption', forme: 'options' },
  { nom: 'l’option du tour d’équipe', jeu: 'middenball', kind: 'taverneOption', forme: 'options' },
  { nom: 'le camp mené', jeu: 'alvatafl', kind: 'taverneCamp', forme: 'options' },
  { nom: 'le nombre annoncé', jeu: 'al-zahr', kind: 'tavernePotCible', forme: 'options', mise: 10 },
  { nom: 'remettre ou se coucher', jeu: 'al-zahr', kind: 'tavernePotCoucher', forme: 'options', mise: 10 },
  { nom: 'la cible du lancer', jeu: 'arene', kind: 'taverneLancerVisee', forme: 'options' },
  { nom: 'le gain au choix', jeu: 'flechettes', kind: 'taverneLancerGain', forme: 'options' },
  { nom: 'le gain libre', jeu: 'flechettes', kind: 'taverneLancerGain', forme: 'quantity' },
  { nom: 'l’effacement', jeu: 'cerevis', kind: 'taverneEffacement', forme: 'options' },
];

const courante = (banc: Banc): CascadeStep | undefined => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };

/** Ouvre la partie du `cas` à la `graine`, sous la `cadence`. */
function attabler(cas: Cas, cadence: Cadence, graine: number): Banc {
  const banc = ouvrirLeBanc({ cadence });
  const [heros] = tousLesHerosDeScenario(idsDeTest);
  banc.setState({ battle: null, party: [heros], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  verserEnBourse(banc.getState, banc.setState, heros.id, { gold: 100, silver: 0, brass: 0 });
  seedBattleRng(graine);
  banc.getState().jouerALaTaverne(heros.id, {
    gameId: cas.jeu, opponent: { nature: 'profil', id: 'humain' }, stakeBrass: cas.mise ?? 0, ...(cas.jeu === 'middenball' ? { allyProfil: 'humain' } : {}),
  });
  return banc;
}

/** Joue la partie de `banc`, le pilote de cadence d'abord, tout autre choix à son défaut, jusqu'à l'étape du `cas` qui attend
 *  le joueur ; `undefined` : la partie est finie sans elle. */
function jusquAuChoix(banc: Banc, cas: Cas): CascadeStep | undefined {
  for (let i = 0; i < 600 && (banc.getState().sequence || banc.getState().pendingCascade); i++) {
    banc.jusquA((s) => !s.pendingCascade || !willAutoResolve(s));
    const etape = courante(banc);
    if (etape?.kind === cas.kind && etape[cas.forme]) return etape;
    if (etape) avanceEtapeCascade(banc.getState);
    else if (banc.getState().pendingCascade) banc.getState().fenetreFermer('cascade');
  }
  return undefined;
}

describe('un choix de taverne selon la cadence (#7854)', () => {
  /** MUTATION : `cadenceAuto()` à la place de `cadenceAutoCombat()` au site du choix (`noyau/tavernFlow.ts`) — rouge. */
  it.each(CAS)('Rapide : $nom ($jeu) attend le joueur', (cas) => {
    for (let graine = 1; graine <= 40; graine++) {
      const banc = attabler(cas, 'rapide', graine);
      const etape = jusquAuChoix(banc, cas);
      if (!etape) continue;
      expect([etape.chosen, willAutoResolve(banc.getState())]).toEqual([undefined, false]);
      banc.jusquA(() => false);
      expect(courante(banc)?.id, 'le pilote ne l’a pas tranché').toBe(etape.id);
      avanceEtapeCascade(banc.getState);
      expect(courante(banc)?.id, 'la partie reprend').not.toBe(etape.id);
      return;
    }
    expect.fail(`${cas.nom} : jamais offert`);
  });

  it.each(CAS)('Auto : la partie va au bout sans ouvrir $nom ($jeu)', (cas) => {
    for (const graine of [1, 2, 3]) {
      const banc = attabler(cas, 'auto', graine);
      expect(jusquAuChoix(banc, cas)).toBeUndefined();
      expect([banc.getState().sequence, !!banc.getState().tavernGames?.result]).toEqual([null, true]);
    }
  });
});
