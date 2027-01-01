/**
 * LE REGISTRE DES ACTIONS, côté noyau (spec HUD « Zone 12 », sondes du juge promues) : sa COHÉRENCE INTERNE (tout mode
 * de ciblage a son action porteuse, chaque gate rend un verdict motivé) et les sorties d'interlude, chacune par SON
 * dispatcher. Qu'un id de code nommé par `actions.json` se résolve est tenu par la compilation (`defs/combat/actions.ts`).
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { bibliothequeDe, collectionDuCatalogue, entreeDe, fichierDuDataset, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { actionGate } from './actionRegistry';
import { GATE_ETAT_PORTE } from './gestesOfferts';
import { creerVerbesDeLaBarre, offresDeLActif } from './verbesDeLaBarre';
import { gestesDuCombat } from './combat/gestes';
import { TARGETING_MODES, CAST_MODE } from './targetingModes';
import type { BattleState } from './etatDeBataille';
import { createHero } from '../engine/character';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

const CAT = catalogueDuBanc();
const ACTIONS = collectionDuCatalogue('actions', CAT);

describe('registre des actions — cohérence interne', () => {
  // Un gate de remède LIT l'État que son entrée déclare : sans cette déclaration il lève (fail-fast).
  // La donnée ne peut donc pas naître dans la forme que le code refuse.
  it('toute entrée de remède déclare un État (l’id résout au parse dans `etats.json`)', () => {
    const remedes = ACTIONS.filter((a) => [a.gate].flat().includes(GATE_ETAT_PORTE));
    expect(remedes.length, 'aucun remède au registre : la garde ne mesure rien').toBeGreaterThan(0);
    const bad = remedes.filter((a) => a.rule?.type !== 'etat');
    expect(bad.map((a) => `${a.id} → ${a.rule ? `${a.rule.type}:${a.rule.id}` : '(aucun foyer)'}`), 'État non déclaré').toEqual([]);
  });
  it('tout mode de ciblage a une action PORTEUSE au registre (aucun mode sans surface)', () => {
    // Un mode que le joueur peut atteindre sans action porteuse est un ciblage SANS SORTIE.
    const orphelins = TARGETING_MODES.filter((m) => !ACTIONS.some((a) => a.mode === m.id)).map((m) => m.id);
    expect(
      orphelins,
      `mode(s) de ciblage qu'aucune action ne porte (armer/sortir ce mode n'a aucune surface) :\n  ${orphelins.join('\n  ')}`,
    ).toEqual([]);
  });
  /**
   * ARMEMENT — « quel geste arme le mode X ? » se résout par le champ `mode` d'une entrée `armed`, l'id de l'entrée
   * porteuse étant libre (`incantation` arme `incantation`, `poussee` arme `poussee`).
   */
  it('les entrées qui arment le mode incantation n’offrent jamais les mêmes candidats', () => {
    const armantes = ACTIONS.filter((a) => a.armed && a.mode === CAST_MODE.id);
    expect(armantes.map((a) => a.id), `le mode ${CAST_MODE.id} n’est pas armé par sa propre entrée`).toContain('incantation');
    const candidats = armantes.map((a) => a.candidates);
    expect(new Set(candidats).size, `deux entrées arment ${CAST_MODE.id} sur les mêmes candidats : ${candidats.join(', ')}`).toBe(candidats.length);
  });

  it('un mode d’INTERLUDE porte son nom de phase, et sa sortie dit si Échap peut la prendre', () => {
    const interludes = ACTIONS.filter((a) => a.surface === 'interlude');
    expect(interludes.length, 'aucune action d’interlude : le bandeau n’aurait rien à rendre').toBeGreaterThan(0);
    const muets = interludes.filter((a) => !TARGETING_MODES.find((m) => m.id === a.mode)?.phase).map((a) => a.id);
    expect(muets, `interlude(s) dont le mode n'a pas de libellé de phase :\n  ${muets.join('\n  ')}`).toEqual([]);
    const sansVerdict = interludes.filter((a) => typeof a.exitSafe !== 'boolean').map((a) => a.id);
    expect(sansVerdict, `interlude(s) sans verdict exitSafe :\n  ${sansVerdict.join('\n  ')}`).toEqual([]);
  });
  it('chaque action rend un VERDICT sur un état réel (aucun gate ne jette, aucune raison muette)', () => {
    const active = blessuresSurLeProfil({
      id: 'H', camp: 'groupe', advantage: elanFixe(0), conditions: [], wounds: blessuresDeBase(10),
      weapons: [], items: [], skills: [], talents: [], movement: 4, pos: { x: 0, y: 0 },
      characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    }) as unknown as Parameters<typeof actionGate>[1]['active'];
    const battle = {
      combatants: [active], order: ['H'], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as Parameters<typeof actionGate>[1]['battle'];
    const muets = ACTIONS.filter((a) => {
      const v = actionGate(a.id, { scene: banc.getState().scene, active, battle, gameTime: 0, catalogue: CAT, state: banc.getState() });
      return typeof v.ok !== 'boolean' || (!v.ok && !v.reason);
    }).map((a) => a.id);
    expect(muets, `Action(s) dont le gate ne rend pas un verdict motivé :\n  ${muets.join('\n  ')}`).toEqual([]);
    // Fail-closed : un id inconnu ne « passe » jamais.
    expect(actionGate('id-inexistant', { scene: banc.getState().scene, active, battle, gameTime: 0, catalogue: CAT, state: banc.getState() }).ok).toBe(false);
  });
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * POURQUOI CHAQUE INTERLUDE PORTE SON PROPRE DISPATCHER (#1411 P0-B) — les sorties ne sont pas
 * interchangeables : `armerLeMode` (sortie de la bordée) est AVALÉ sous un flux différé
 * (`combatBusy`, `combat/fenetres.ts`), là où `fenetreFermer('frappeMortelle')`/`fenetreFermer('secondeFrappe')` sont justement les verbes
 * DE ces flux. Un dispatcher mutualisé rendrait la sortie muette dès qu'un flux se superpose. Le
 * témoin POSITIF (sans flux, la sortie mord) borne la mesure.
 */
describe('sorties d’interlude — le dispatcher mutualisé est inexprimable (témoin mesuré)', () => {
  /** Combat minimal réel : un héros ACTIF, une scène, le mode de bordée armé. */
  function combatArme(over: Partial<BattleState> = {}) {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Gunnar', seed: 7 }, CAT);
    h.id = 'h1';
    h.pos = { x: 5, y: 5 };
    banc.setState({
      party: [h], scene: emptyScene('scene-test', undefined, undefined, CAT), pendingCleave: null, pendingDualStrike: null, pendingCascade: null,
      battle: {
        combatants: [h], order: [h.id], baseOrder: [h.id], turn: 0, round: 1, action: 'bordee',
        selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false,
        log: [], over: null, ...over,
      } as unknown as BattleState,
    });
    return h;
  }

  it('joue une offre présente seulement dans le catalogue de la partie', () => {
    const active = combatArme({ action: null });
    const id = 'mouvement-temoin-catalogue-prive';
    const mouvement = entreeDe('actions', 'mouvement', CAT)!;
    const action = { ...mouvement, id, label: 'Mouvement du témoin', gate: 'toujours' as const };
    const prive = catalogueDeTest({
      ...bibliothequeDe(CAT),
      [fichierDuDataset('actions')]: [...ACTIONS.filter((a) => a.id !== mouvement.id), action],
    });
    const etatSous = (catalogue: Catalogue) => ({ ...banc.getState(), catalogue });
    const cherche = (catalogue: Catalogue) => {
      const state = etatSous(catalogue);
      return offresDeLActif({ state, active, battle: state.battle!, scene: state.scene, gameTime: state.gameTime })
        .find((o) => o.actionId === id);
    };

    expect(entreeDe('actions', id, catalogueDu({}))).toBeUndefined();
    expect([cherche(prive)?.label, cherche(CAT)?.label, cherche(prive)?.label])
      .toEqual(['Mouvement du témoin', undefined, 'Mouvement du témoin']);
    expect(cherche(prive)?.geste).toEqual({ verbe: 'armerLIntention', args: [id] });
    expect(banc.getState().localIntent).toBeNull();
    const get = () => etatSous(prive);
    const actions = creerVerbesDeLaBarre(get, banc.setState, gestesDuCombat(get, banc.setState));
    actions.armerLIntention(id);
    expect(banc.getState().localIntent?.actionId).toBe(id);
    expect(entreeDe('actions', id, catalogueDu({}))).toBeUndefined();
  });

  it('TÉMOIN — sans flux différé, la sortie de bordée désarme bien le mode', () => {
    combatArme();
    banc.jouerLaCase('annulation-bordee');
    expect(banc.getState().battle!.action).toBeNull();
  });

  it('MESURE — sous un flux différé, la MÊME sortie est avalée (donc jamais partagée avec cleave/dual)', () => {
    const h = combatArme();
    banc.setState({ pendingCleave: { attackerId: h.id, hitIds: [], count: 0 } as never });
    banc.jouerLaCase('annulation-bordee');
    expect(
      banc.getState().battle!.action,
      'la sortie de bordée est avalée sous `combatBusy` — c’est pourquoi cleave/dual portent leurs propres verbes',
    ).toBe('bordee');
    // … et le verbe DE ce flux, lui, passe : chaque interlude sort par SON dispatcher.
    banc.jouerLaCase('fin-balayage');
    expect(banc.getState().pendingCleave).toBeNull();
  });
});
