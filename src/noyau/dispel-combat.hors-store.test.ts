import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { faitsDe } from '../engine/faits';
import type { BattleState } from './etat';
import type { Combatant } from '../engine/types';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { avanceEtapeCascade, soutienDe, retenirLesParticipants } from './cascade.testkit';
import { participantsDuJet } from './rollSeam';
import { ACTION_CANDIDATES } from './actionRegistry';
import type { DispellableSpell } from '../engine/dispel';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { jetsEnVue } from './jetsEnVue';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const vivant = (id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const etape = () => garanti(etapeDuGenre(banc.getState, 'dissipation'), 'dissipation', 'étape');
const retenir = (...ids: string[]) => retenirLesParticipants(banc.getState, ids);
/** Jette l'étape courante à un DR de `dr` (le d100 posé `dr` dizaines sous la cible), puis la valide. */
const jeterAuDR = (dr: number) => avanceEtapeCascade(banc.getState, (e) => garanti(e.target, e.id, 'cible') - 10 * dr);

/** La dissipation d'un Sort durable, Test de groupe de la cascade (C6 de #6586) : le lanceur et les lanceurs du même
 *  Domaine qui ont encore leur Action en sont les candidats, le plus fort jette (LDB 12 l.189), le DR de l'équipe
 *  s'ajoute au plus haut cumul des participants et s'écrit sur chacun (maison, LDB 46 l.162 ; VDM 02 l.184), et chaque
 *  participant dépense son Action (arbitrage du 2026-12-09 au ticket #6561). */
describe('C6 — Dissipation permanente, un Test de groupe (LDB 46 l.158-162)', () => {
  const langue = { id: 'langue', spec: 'magick', characteristic: 'intelligence' as const, advances: 20 };
  const mk = (id: string, int: number, extra: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
    id, name: id, kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: int, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [langue], talents: [{ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }], pos: { x: 1, y: 1 },
    ...extra,
  }) as unknown as Combatant);
  const maudit = (ni: number, casterId = 'ennemi') => mk('cible', 30, {
    kind: 'ennemi', talents: [], pos: { x: 5, y: 5 },
    activeEffects: [{ label: 'Malédiction', characteristic: 'agilite', bonus: -10, duration: { scale: 'rounds', left: 9 },
      spell: { spellId: 'malefice', ni, casterId, label: 'Maléfice' } }],
  } as unknown as Partial<Combatant>);

  /** A (Langue 40 + 20) au tour, B du même Domaine (`b` d'Intelligence) adjacent sauf `posB`, la cible au Sort de NI `ni`. */
  function setup({ b = 40, ni = 2, posB = { x: 2, y: 1 } }: { b?: number; ni?: number; posB?: { x: number; y: number } } = {}) {
    const battle = { combatants: [mk('A', 40), mk('B', b, { pos: posB }), maudit(ni)], order: ['A', 'B', 'cible'], turn: 0, round: 1, acted: false, over: false, log: [] } as unknown as BattleState;
    banc.setState({ battle });
  }
  const dissiper = (qui = 'A') => banc.getState().dissiperLeSort(qui, 'malefice', 'ennemi');
  const encore = () => (vivant('cible').activeEffects ?? []).some((e) => e.spell?.spellId === 'malefice');

  it('les deux lanceurs sont candidats ; retenus ensemble, le plus fort jette, soutenu par l’autre', () => {
    setup({ b: 60 });
    dissiper();
    expect(etape().candidats?.map((c) => c.id)).toEqual(['A', 'B']);
    retenir('A', 'B');
    expect(etape().actorId).toBe('B');
    expect(participantsDuJet(etape())).toEqual(['B', 'A']);
    expect(soutienDe(etape())).toBe(10);
    expect(etape().target).toBe(80 + 10); // Int 60 + 20 avances de Langue, + Soutien
  });

  it('aucun aidant n’est retenu d’office : le jet proposé est le lanceur seul, et l’autre garde son Action (LDB 46 l.160)', () => {
    setup();
    dissiper();
    expect(participantsDuJet(etape())).toEqual(['A']);
    jeterAuDR(1);
    expect(vivant('B').loseNextAction).toBeUndefined();
  });

  it('« Annuler » avant le dé referme l’étape : ni Action dépensée, ni cumul', () => {
    setup();
    dissiper();
    retenir('A', 'B');
    banc.getState().jetAnnuler('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().battle!.acted).toBe(false);
    expect([vivant('A').dispel, vivant('B').loseNextAction]).toEqual([undefined, undefined]);
  });

  it('chaque participant dépense son Action : l’actif son tour, l’aidant celle de son tour à venir', () => {
    setup();
    dissiper();
    retenir('A', 'B');
    jeterAuDR(1);
    expect(banc.getState().battle!.acted).toBe(true);
    expect(vivant('B').loseNextAction).toEqual({ kind: 'action', id: 'dissipation-sort', cause: 'prise' });
  });

  it('cumul maison : A seul à 3, B rejoint et l’équipe fait DR +1 → A et B à 4 ; B continue seul depuis 4', () => {
    setup({ ni: 9, b: 60 });
    vivant('A').dispel = { spellId: 'malefice', spellCasterId: 'ennemi', total: 3 };
    dissiper();
    retenir('A', 'B');
    expect(etape().actorId).toBe('B'); // le cumul de l'équipe n'est pas celui du jeteur
    jeterAuDR(1);
    expect(vivant('A').dispel?.total).toBe(4);
    expect(vivant('B').dispel?.total).toBe(4);
    // Round 2, au tour de B : A a agi, B joue seul l'Action que la dissipation ne lui a pas prise ce Round-ci.
    vivant('B').loseNextAction = undefined;
    banc.setState({ battle: { ...banc.getState().battle!, round: 2, turn: 1, acted: false } });
    dissiper('B');
    expect([etape().actorId, etape().candidats]).toEqual(['B', undefined]); // A a eu son tour : B seul peut tenter
    jeterAuDR(1);
    expect(vivant('B').dispel?.total).toBe(5);
    expect(vivant('A').dispel?.total).toBe(4);
    expect(encore()).toBe(true);
  });

  it('l’étape de l’équipe se projette en Test étendu vers le NI, avant et après le dé (LDB 12 l.174)', () => {
    setup({ ni: 7, b: 60 });
    dissiper();
    retenir('A', 'B');
    expect([etape().extendedDrTarget, jetsEnVue(banc.getState())]).toMatchObject([7, [{ flux: 'cascade', sorte: 'etendu' }]]);
    banc.getState().jetLancer('cascade', etape().id);
    expect(jetsEnVue(banc.getState())).toMatchObject([{ flux: 'cascade', sorte: 'etendu', lignes: [{ qui: 'B', etat: 'revele' }] }]);
    avanceEtapeCascade(banc.getState);
    expect(vivant('B').dispel?.spellId).toBe('malefice');
  });

  it('le cumul atteint le NI : le Sort est dissipé, et l’accumulateur de chacun effacé', () => {
    setup();
    dissiper();
    retenir('A', 'B');
    jeterAuDR(1);
    expect(encore()).toBe(true);
    banc.setState({ battle: { ...banc.getState().battle!, acted: false } });
    dissiper();
    expect([etape().actorId, etape().candidats]).toEqual(['A', undefined]); // l'Action de B est déjà prise
    jeterAuDR(1);
    expect(encore()).toBe(false);
    expect(vivant('A').dispel).toBeUndefined();
    expect(vivant('B').dispel).toBeUndefined();
  });

  it('un octroi de Chance dissipé : le journal porte le fait du retrait réel (LDB 46 l.160 ; LDB 48 l.165)', () => {
    const cible = mk('cible', 30, { talents: [], pos: { x: 5, y: 5 }, fortune: 2,
      activeEffects: [{ label: 'Premier Signe d’Amul', bonus: 0, duration: { scale: 'rounds', left: 5 }, grantedFortune: 1,
        spell: { spellId: 'premier-signe', ni: 2, casterId: 'ennemi', label: 'Premier Signe d’Amul' } }] } as unknown as Partial<Combatant>);
    banc.setState({ battle: { combatants: [mk('A', 40), cible], order: ['A', 'cible'], turn: 0, round: 1, acted: false, over: false, log: [] } as unknown as BattleState });
    banc.getState().dissiperLeSort('A', 'premier-signe', 'ennemi');
    jeterAuDR(2);
    expect((vivant('cible').activeEffects ?? []).some((e) => e.spell?.spellId === 'premier-signe')).toBe(false);
    expect(faitsDe(banc.getState().battle!.log.map((l) => l.entree)).filter((f) => f.genre === 'reserve')).toEqual([{ genre: 'reserve', cible: 'cible', camp: 'groupe', champ: 'fortune', valeur: -1, total: 1 }]);
  });

  it('un lanceur du même Domaine éloigné n’aide pas (LDB 12 l.196)', () => {
    setup({ posB: { x: 20, y: 20 } });
    dissiper();
    expect(etape().support).toBeUndefined();
    retenir('A', 'B');
    expect(banc.getState().refus?.raison).toBe(t('jet.refus.participants.pasAidant', { name: nomDe(vivant('B')), jeteur: nomDe(vivant('A')) }));
  });

  it('le porteur du seul Trait Lanceur de Sorts dissipe, sur sa seule Intelligence (LDB 46 l.160 ; LDB 85 l.205-207)', () => {
    // https://github.com/MyEdO/game/issues/6586#issuecomment-7600244717
    banc = ouvrirLeBanc({ catalogue: catalogueAvec({ 'traits.json': [{
      id: 'lanceur-de-sorts-de-test', type: 'traits', label: 'Lanceur de Sorts de test', source: { book: 'livre-de-base', page: 340 }, capabilities: { spellcaster: true },
    }] }) });
    const battle = { combatants: [mk('A', 40, { skills: [], traits: [{ id: 'lanceur-de-sorts-de-test' }] }), maudit(2)], order: ['A', 'cible'], turn: 0, round: 1, acted: false, over: false, log: [] } as unknown as BattleState;
    banc.setState({ battle });
    const offres = ACTION_CANDIDATES['sorts-dissipables']({ active: vivant('A'), battle: banc.getState().battle!, state: banc.getState() } as never) as DispellableSpell[];
    expect(offres.map((d) => d.spellId)).toEqual(['malefice']);
    dissiper();
    expect([etape().actorId, etape().target]).toEqual(['A', 40]);
  });

  // Dissiper son PROPRE Sort (`VDM 02 l.186`) : mesuré OFF puis ON sur un jet de même DR.
  it('dissipe son propre Sort : +1 DR cumulé seulement sous `magie-vdm-incantation`', () => {
    const roundDR = (rule: boolean) => {
      const battle = { combatants: [mk('A', 40, { activeEffects: maudit(3, 'A').activeEffects })], order: ['A'], turn: 0, round: 1, acted: false, over: false, log: [] } as unknown as BattleState;
      banc.setState({ battle, pendingVictory: null });
      if (rule) reglerLaPartie('magie-vdm-incantation', true);
      try {
        banc.getState().dissiperLeSort('A', 'malefice', 'A');
        jeterAuDR(1);
        return vivant('A').dispel?.total;
      } finally {
        if (rule) retablirLaPartie('magie-vdm-incantation');
      }
    };
    expect(roundDR(false)).toBe(1); // LDB 46 l.154-162
    expect(roundDR(true)).toBe(2); // VDM 02 l.186
  });
});
