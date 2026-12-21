/**
 * LE REFUS SE DIT AU SIÈGE QUI A AGI (`refusVisible.ts`, `refuserGesteDuSiege`) : l'hôte qui applique l'intention
 * d'un invité rend la raison à la couture coop. Le gate (`actionGate`) décrit la même règle.
 * Deux sièges, l'intention passant par la couture coop (`appliquerLIntentionDUnSiege`). Sur la même fixture, la raison typée
 * que rend le verdict de l'incantation (`refusDuLancer`).
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, beforeEach, expect, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { actionGate } from './actionRegistry';
import { seedBattleRng } from './battleRng';
import { initialNet } from './etat';
import { testScene } from '../scenes/test-fixture';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { findSpellById } from '../data';
import type { Combatant } from '../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import { refusDuLancer } from './combatFlow';
import { humanizeRefus } from './codex/humanize';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idDeFixture } from '../data/idDeFixture.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const NET0 = initialNet();

function cb(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Doc', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4, engagedWith: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [], fortune: 0, resilience: 0,
    pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

/** `doc`, au tour, Action dépensée, appartient au siège 1 (l'invité) ; ce client est l'hôte (siège 0) ou une partie locale. */
function poser(netMode: 'hote' | 'local'): void {
  seedBattleRng(1);
  const doc = cb({ id: 'doc', pos: { x: 5, y: 5 } });
  const al = cb({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 3), pos: { x: 6, y: 5 } });
  const order = ['doc', 'al'];
  banc.setState({
    mode: 'battle', scene: testScene(), party: [doc, al],
    battle: { combatants: [doc, al], order, baseOrder: order, turn: 0, round: 1, action: 'soins', selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: true, log: [], over: null } as never,
    pendingHeal: null, refus: null,
    net: netMode === 'hote'
      ? { ...NET0, mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: { doc: 1, al: 0 }, slots: [1, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } }
      : NET0,
  } as never);
}

/** Le geste est le CLIC du combattant ; `ouvrirLaGuerison` est sa machinerie (#3370). La Course, Action dépensée, n'a pas de
 *  geste : le clic de case ne l'offre pas (`resolveMovement`). */
const gestes: [string, string, unknown[], 'pendingHeal'][] = [
  ['soins', 'cliquerLaCase', [{ x: 6, y: 5 }, 'al'], 'pendingHeal'],
];

describe('Refus d’un geste en coop : dit au siège qui a agi, jamais chez l’hôte', () => {
  for (const [entree, verbe, args, pending] of gestes) {
    it(`${entree} (${verbe}) d’un invité, Action dépensée : le verdict est rendu au siège qui a agi`, () => {
      poser('hote');
      const refus = vi.fn();
      appliquerLIntentionDUnSiege(banc.getState, 1, verbe, args, refus);
      const s = banc.getState();
      expect(s[pending], 'le geste refusé est parti').toBeFalsy();
      expect(s.refus, 'le refus de l’invité s’affiche chez l’hôte').toBeNull();
      expect(refus.mock.calls).toEqual([[t('agate.actionSpent')]]);
      const doc = s.battle!.combatants.find((c) => c.id === 'doc')!;
      expect(actionGate(entree, { scene: banc.getState().scene, active: doc, battle: s.battle!, netMode: 'invite', gameTime: s.gameTime })).toEqual({ ok: false, reason: t('agate.actionSpent') });
    });

    it(`${entree} (${verbe}) en partie locale, Action dépensée : refusé, et le bandeau le dit`, () => {
      poser('local');
      (banc.getState() as unknown as Record<string, (...a: unknown[]) => void>)[verbe](...args);
      const s = banc.getState();
      expect(s[pending]).toBeFalsy();
      expect(s.refus?.texte).toBe(t('agate.actionSpent'));
    });
  }

  it('l’invité reçoit les refus d’incantation et de focalisation hors combat', () => {
    poser('hote');
    const [doc] = banc.getState().party;
    doc.skills = [...doc.skills, { id: 'focalisation', advances: 10, characteristic: 'force-mentale' }];
    const vue = { label: 'Vue assombrie', skill: 'focalisation', blocked: true, roundsLeft: 3 };
    doc.castPenalties = [
      vue,
      { label: 'Propos ésotériques', skill: 'langue', blocked: true, roundsLeft: 3 },
    ];
    banc.setState({ mode: 'exploration', battle: null, journal: [] });
    const refus = vi.fn();
    appliquerLIntentionDUnSiege(banc.getState, 1, 'incanterLeSort', [doc.id, 'flechette'], refus);
    appliquerLIntentionDUnSiege(banc.getState, 1, 'focaliserLeSort', [doc.id, 'flechette'], refus);
    appliquerLIntentionDUnSiege(banc.getState, 1, 'focaliserLeSort', [doc.id, 'arme-aethyrique'], refus);
    appliquerLIntentionDUnSiege(banc.getState, 1, 'incanterLeSort', [doc.id, 'arme-aethyrique'], refus);
    expect(refus.mock.calls).toEqual([
      [t('cs.magicMissileNeedsTarget', { spell: findSpellById('flechette')!.label })],
      [humanizeRefus({ motif: 'spellNotFocusable' })],
      [humanizeRefus({ motif: 'focusBlocked', par: dataLabel(vue.label) })],
      [t('cf.incantationImpossible', { name: nomDe(doc), reason: 'Propos ésotériques' })],
    ]);
    expect(banc.getState().journal).toEqual([]);
    expect(banc.getState().pendingCast).toBeNull();
    expect(banc.getState().pendingCascade).toBeNull();
  });
});

describe('le refus de lancer un sort est une raison typée (`refusDuLancer`)', () => {
  const SOURCE = { book: 'livre-de-base', page: 1 } as const;
  const CULTE = 'culte-du-peche-de-test';
  const MIRACLE = 'miracle-de-test';
  const cat = catalogueDeTest({
    'talents.json': [{ id: 'invocation', type: 'talents', label: 'Invocation de test', source: SOURCE, max: null, test: null, combat: { castingKind: 'invocation' }, specsSource: 'cultMiracles' }],
    'gods.json': [{ id: CULTE, type: 'gods', label: 'Culte de test', blessings: [], miracles: [idDeFixture('spell', MIRACLE)], sinLocks: { invocation: 2 } }],
    'spells.json': [{ id: MIRACLE, type: 'spells', label: 'Miracle de test', family: 'invocation', ecole: 'Invocation', subType: null, cn: null, range: null, target: null, duration: null, desc: 'Sort de test.', source: SOURCE }],
  });
  /** Le refus du prêtre `p` qui prie le miracle du culte de test sur lui-même, hors combat. */
  const refusDuMiracle = (p: Combatant) => {
    banc.recomposer(cat);
    banc.setState({ mode: 'exploration', battle: null, party: [p] });
    return refusDuLancer(banc.getState(), p, p, entreeDe('spells', MIRACLE, cat)!, false);
  };
  const pretre = (p: Partial<Combatant> = {}) => cb({ id: 'pretre', talents: [{ talentId: 'invocation', spec: CULTE, times: 1 }], ...p });

  it('un contrecoup bloquant de Langue (Magick) : `incantationBloquee`, nommée par le libellé du contrecoup', () => {
    poser('hote');
    const [doc] = banc.getState().party;
    doc.castPenalties = [{ label: 'Propos ésotériques', skill: 'langue', blocked: true, roundsLeft: 3 }];
    banc.setState({ mode: 'exploration', battle: null });
    expect(refusDuLancer(banc.getState(), doc, doc, findSpellById('arme-aethyrique')!, false))
      .toEqual({ motif: 'incantationBloquee', qui: nomDe(doc), par: 'Propos ésotériques' });
  });

  it('un sort lu au grimoire que le lanceur ne peut pas y lire : `grimoireRefuse`', () => {
    poser('hote');
    const [doc] = banc.getState().party;
    banc.setState({ mode: 'exploration', battle: null });
    expect(refusDuLancer(banc.getState(), doc, doc, findSpellById('arme-aethyrique')!, true))
      .toEqual({ motif: 'grimoireRefuse', qui: nomDe(doc), sort: { id: 'arme-aethyrique' } });
  });

  it('l’Action due à une Prière refuse un sort : `priereImposee`, nommée par l’effet qui l’impose', () => {
    poser('hote');
    const [doc] = banc.getState().party;
    doc.activeEffects = [{ label: 'Colère de test', bonus: 0, duration: { scale: 'rounds', left: 3 }, prayerForAction: true }];
    banc.setState({ mode: 'exploration', battle: null });
    expect(refusDuLancer(banc.getState(), doc, doc, findSpellById('arme-aethyrique')!, false))
      .toEqual({ motif: 'priereImposee', qui: nomDe(doc), source: 'Colère de test' });
  });

  it('un contrecoup bloquant de Prière : `priereBloquee`', () => {
    const p = pretre({ castPenalties: [{ label: 'Vous abusez de ma patience', skill: 'priere', blocked: true, roundsLeft: 5 }] });
    expect(refusDuMiracle(p)).toEqual({ motif: 'priereBloquee', qui: nomDe(p), par: 'Vous abusez de ma patience' });
  });

  it('un miracle sans le Talent Invocation : `talentDePriereManquant`', () => {
    const p = cb({ id: 'pretre' });
    expect(refusDuMiracle(p)).toEqual({ motif: 'talentDePriereManquant', qui: nomDe(p), talent: 'invocation' });
  });

  it('un culte qui retire l’Invocation au Péché : `talentRetireParLePeche` désigne le culte par son id, et la phrase dit son libellé', () => {
    const p = pretre({ sinPoints: 2 });
    const raison = refusDuMiracle(p);
    expect(raison).toEqual({ motif: 'talentRetireParLePeche', qui: nomDe(p), talent: 'invocation', culte: { id: CULTE }, peche: 2, seuil: 2 });
    expect(humanizeRefus(raison!, cat)).toContain('Culte de test');
  });
});
