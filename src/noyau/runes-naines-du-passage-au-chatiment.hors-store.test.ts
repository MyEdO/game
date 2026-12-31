/** Les runes naines du passage, de la serrure, du faux, de l'assaut, de la pièce cachée, du regard et des morts, sous chacun
 *  des deux cœurs. DPG 34 l.185-195, l.251-255, l.297-313, l.321-325, l.421-425 ; VDM 27 l.183 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { SpellData } from '../data';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { type CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { peutTenter } from '../engine/skills';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { apercoit, vapeursPercees } from '../engine/perception';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { livrerLeButin } from './effets/butin';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { attackPlan } from './combat/resolution';
import { ouvrirLesReperages } from './combat/turnHooks';
import { budgetDeCharge, castTargetSightBlocked, computeMoveReach, computeRunReach } from './combat/deplacement';
import { firedAttackBlock } from './combat/environnement';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import { type Scene } from './monde/scene';
import { combatantLights } from './monde/vision';
import { applyShipPostes } from './monde/shipPostes';
import { depotsDeLaPeriode } from './verdictsDInterlude/periode';
import { revenusDeLaPeriode } from './verdictsDInterlude/revenus';
import { combattantEnVue } from './visionDuGroupe';
import { spectateurDe } from './visionState';
import { PASSE } from './laissezPasser.testkit';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

const JOUR = 12 * 60;
const [PASSAGE, VERROU, VERITE, LENTEUR, CACHE, LOIN, CHATIMENT] = ['rune-maitresse-de-passage', 'rune-de-verrouillage', 'rune-de-verite', 'rune-de-lenteur', 'rune-maitresse-de-dissimulation', 'rune-de-vision-lointaine', 'rune-de-chatiment'];

describe.each(['4e', '5e'] as const)('au cœur %s', (coeur) => {
  const cat = catalogueAvec({}, { regles: {}, coeur });
  /** La relique tenue (6 m) gravée de `n` exemplaires de `rune`. */
  const grave = (rune: string, n = 1, equipped = true): ItemInstance =>
    ({ ...itemFromTrappingById('relique', idsDeTest)!, uid: `relique-${rune}`, equipped, qualities: Array.from({ length: n }, () => ({ id: rune })) });
  const corps = (id: string, x: number, reste: Partial<Combatant> = {}): Combatant => {
    const c = combattantDeTest({ id, camp: 'groupe', pos: { x, y: 1 }, groups: ['nain'], movement: 4, wounds: blessuresDeBase(30),
      characteristics: { 'capacite-de-tir': 60, 'capacite-de-combat': 40, dexterite: 40, 'force-mentale': 40, intelligence: 40, endurance: 30 },
      skills: [{ id: 'crochetage', characteristic: 'dexterite', advances: 10 }, { id: 'evaluation', characteristic: 'intelligence', advances: 10 }] as Combatant['skills'], ...reste });
    recomputeLoadout(c, cat);
    return c;
  };
  const banc = (combatants: Combatant[], scene: Partial<Scene> = {}): Banc => {
    const b = ouvrirLeBanc({ catalogue: cat, graine: 7 });
    const order = combatants.map((c) => c.id);
    b.setState({ mode: 'battle', gameTime: JOUR, scene: { ...emptyScene('forge', 40, 3), ambiance: 'jour', ...scene } as Scene, party: combatants.filter((c) => c.camp === 'groupe'), journal: [], pendingCascade: null, suspendedCascades: [],
      battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState });
    poserBattleRng(deDeLaPartie(deFixe(5)));
    return b;
  };
  const REUSSIE: CastResult = { cast: true, roll: 10, target: 60, sl: drFixe(1), isCritical: false, isFumble: false };
  const lu = (b: Banc, id: string): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;

  describe('Passage (l.255)', () => {
    /** Les abscisses de la rangée du porteur qu'il atteint, un obstacle barrant toute la colonne 2 ou son arête ouest. */
    const atteintes = (terrain: string | null, porte: boolean, allure: typeof computeMoveReach = computeMoveReach) => {
      const vide = emptyScene('forge', 40, 3);
      const scene = terrain
        ? { layers: vide.layers.map((l) => ({ ...l, tiles: l.tiles.map((t, i) => (i % 40 === 2 ? terrain : t)) })) }
        : { walls: [0, 1, 2].map((y) => ({ x: 1, y, side: 'E' })) };
      const b = banc([corps('h', 0, { items: [grave(PASSAGE, 1, porte)] })], scene as Partial<Scene>);
      return [...allure(b.getState).keys()].filter((k) => k.split(',')[1] === '1').map((k) => +k.split(',')[0]).filter((x) => x > 0).sort((a, z) => a - z);
    };
    it('à la Marche, la roche et la futaie se traversent sans s’y arrêter ; l’eau non', () => {
      expect([atteintes('mur', false), atteintes('mur', true), atteintes('bois', true), atteintes('eau', true)].map((xs) => [xs.includes(2), xs.includes(3)])).toEqual([[false, false], [false, true], [false, true], [false, false]]);
    });
    it('un mur d’arête se traverse aussi, et la case d’après accueille', () => {
      expect([atteintes(null, false).includes(2), atteintes(null, true).includes(2)]).toEqual([false, true]);
    });
    it('à la Course, le mur arrête', () => {
      expect(atteintes('mur', true, computeRunReach).some((x) => x > 2)).toBe(false);
    });
  });

  it('Verrouillage : dans l’aura nul ne crochette ; à deux runes, les sorts d’ouverture échouent aussi, les autres non (l.301)', () => {
    const cas = (n: number, x: number) => {
      const c = lu(banc([corps('porteur', 0, { items: n ? [grave(VERROU, n)] : [] }), corps('voleur', x, { camp: 'ennemis' })]), 'voleur');
      return [peutTenter(c, { skill: { id: 'crochetage' } }, cat), peutTenter(c, { skill: { id: 'evaluation' } }, cat), ...['serrure-ouverte', 'invitation', 'choc'].map((s) => castBlockedBy(c, 'langue', cat, s) !== null)];
    };
    expect([cas(0, 2), cas(1, 2), cas(2, 2), cas(2, 9)]).toEqual([[true, true, false, false, false], [false, true, false, false, false], [false, true, true, true, false], [true, true, false, false, false]]);
  });

  describe('Vérité (l.189)', () => {
    it('le vin altéré se juge sans Test, à son vrai rang', () => {
      const juge = (...items: ItemInstance[]) => {
        const b = banc([corps('h', 0, { items })]);
        b.setState({ battle: null, mode: 'exploration' as Jeu['mode'], landMarket: { placeId: 'x', label: 'Halle', offers: [{ id: 'vin', cargoId: 'vin', label: 'Vin', enc: 10, basePrice: 1, wine: true, qualiteSecreteDuVin: { rang: 1, libelles: ['Infâme', 'Passable', 'Bon'] } }] } as never });
        b.getState().evaluerLeVin('vin');
        return [b.getState().landMarket!.offers[0].vinEvalue, b.getState().pendingCascade !== null];
      };
      expect([juge(grave(VERITE)), juge()]).toEqual([[{ rang: 1, fiable: true }, false], [undefined, true]]);
    });
    /** Les ops de la rangée `id` des Événements d'intermède. */
    const rangee = (id: string): GameOp[] => {
      const chercher = (x: unknown): GameOp[] | undefined => {
        if (!x || typeof x !== 'object') return undefined;
        if ((x as { id?: string }).id === id) return (x as { ops: GameOp[] }).ops;
        for (const y of Object.values(x)) { const r = chercher(y); if (r) return r; }
        return undefined;
      };
      return chercher(cat['tables.json'])!;
    };
    it.each([['fausse-monnaie'], ['false-silver']])('%s : ni les Revenus ni les dépôts du porteur n’y perdent (LDB 22 l.40)', (id) => {
      const b = banc([corps('nu', 0), corps('sage', 1, { items: [grave(VERITE)] })]);
      b.setState({ battle: null });
      b.actions.ouvrirLInterlude(1);
      b.setState({ interlude: { ...b.getState().interlude!, modificateurs: structuredClone(rangee(id)) as never } });
      const pertes = b.getState().party.map((h) => [revenusDeLaPeriode(b.getState(), h).pct, depotsDeLaPeriode(b.getState(), h.id).pct]);
      expect([pertes[0].every((p) => p < 0), pertes[1]]).toEqual([true, [0, 0]]);
    });
    /** Le porteur de `n` runes ouvre deux fois son tour face au Jumeau maléfique d'un ennemi à la case `x`, un mur entre eux si `mur` : le voit-il pour un
     *  adversaire, et les Sorts que le journal lui dit. */
    const devantLIllusion = (n: number, { mur = false, camp = 'groupe' as Combatant['camp'] } = {}) => {
      const b = banc([corps('h', 0, { camp, items: n ? [grave(VERITE, n)] : [] }), corps('faux', 4, { camp: camp === 'groupe' ? 'ennemis' : 'groupe' })], mur ? { walls: [0, 1, 2].map((y) => ({ x: 2, y, side: 'E' })) } : {});
      applyCast(b.getState, b.setState, PASSE, lu(b, 'faux'), [lu(b, 'faux')], entreeDe('spells', 'jumeau-malefique', cat) as unknown as SpellData, { ...REUSSIE, niRequired: 10 }, false);
      const vu = apercoit(lu(b, 'h'), lu(b, 'faux'), cat, 'adversaire');
      for (let i = 0; i < 2; i++) ouvrirLesReperages(b.getState, b.setState, lu(b, 'h'));
      return [vu, b.getState().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'revelation' && e.revele.quoi === 'sorts' ? [[e.auSiegeDe, e.revele.nom, e.revele.ids]] : []))];
    };
    it('à deux runes, l’illusion magique ne trompe plus le porteur ; à une, si', () => {
      expect([0, 1, 2, 3].map((n) => devantLIllusion(n)[0])).toEqual([false, false, true, true]);
    });
    it('à trois runes, il apprend une fois, à son seul siège, le Sort de l’illusion qu’il a sous les yeux ; derrière un mur ou dans l’autre camp, rien', () => {
      const dit = [['h', 'Combattant de test', ['jumeau-malefique']]];
      expect([devantLIllusion(2)[1], devantLIllusion(3)[1], devantLIllusion(3, { mur: true })[1], devantLIllusion(3, { camp: 'ennemis' })[1]]).toEqual([[], dit, [], []]);
    });
  });

  it('Lenteur : qui Charge un allié de l’aura perd 4 m de Course par rune, jamais sous sa Marche (l.325)', () => {
    const cas = (n: number) => {
      const b = banc([corps('e', 0, { camp: 'ennemis' }), corps('h', 9, { items: n ? [grave(LENTEUR, n)] : [] }), corps('voisin', 10)]);
      const { battle } = b.getState();
      const portee = (id: string) => budgetDeCharge(battle!, lu(b, 'e'), lu(b, id), 2, cat);
      return [portee('h'), portee('voisin'), budgetDeCharge(battle!, lu(b, 'e'), null, 2, cat), attackPlan(b.getState, lu(b, 'e'), lu(b, 'h')).kind];
    };
    expect([0, 1, 2, 3].map(cas)).toEqual([[8, 8, 8, 'charge'], [6, 6, 8, 'bloque'], [4, 4, 8, 'bloque'], [4, 4, 8, 'bloque']]);
  });

  it('Dissimulation : la pièce ne se vise ni ne se voit avant son tir, ses servants si (l.425)', () => {
    const cas = (...runes: string[]) => {
      const poste = { ...hydratePoste({ engin: { id: 'baliste' } }, idsDeTest('it')), crewIds: ['servant'] };
      poste.item.qualities = [...(poste.item.qualities ?? []), ...runes.map((id) => ({ id }))];
      const piece = corps('piece', 8, { camp: 'ennemis', inert: true, postes: [poste] });
      const epee = { ...itemFromTrappingById('epee', idsDeTest)!, equipped: true };
      const combatants = [corps('h', 0, { items: [epee] }), piece, corps('servant', 9, { camp: 'ennemis' })];
      applyShipPostes(combatants);
      const b = banc(combatants);
      const vu = (id: string) => [castTargetSightBlocked(b.getState, lu(b, 'h'), lu(b, id)), combattantEnVue(b.getState(), lu(b, id)), firedAttackBlock(b.getState, lu(b, 'h'), lu(b, id))?.motif === 'ligneDeVueMasquee'];
      const avant = [vu('piece'), vu('servant')];
      const servant = lu(b, 'servant');
      const arme = servant.weapons.find((w) => w.uid === poste.item.uid)!;
      applyAttackResult(b.getState, b.setState, servant, lu(b, 'h'), arme, { hit: false, attackerRoll: 88, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST }, { suite: { passe: PASSE } });
      return [...avant, vu('piece')];
    };
    const [CLAIR, MASQUE] = [[false, true, false], [true, false, true]];
    expect([cas(), cas(CACHE)]).toEqual([[CLAIR, CLAIR, CLAIR], [MASQUE, CLAIR, CLAIR]]);
  });

  it('Vision lointaine : 1,5, 2 puis 4 milles au jour, rien de plus la nuit (MDG 29 l.134 ; l.66)', () => {
    const rayon = (n: number, heure: number) => spectateurDe({ ...emptyScene('lande', 40, 3), metresPerTile: 2 }, heure, [corps('h', 0, { items: n ? [grave(LOIN, n)] : [] })], { x: 0, y: 0 }, cat).radiusTiles;
    expect([1, 2, 3].map((n) => rayon(n, JOUR))).toEqual([1200, 1600, 3200]);
    expect([rayon(3, 0), rayon(0, JOUR)]).toEqual([rayon(0, 0), 40]);
  });

  describe('Châtiment (l.313)', () => {
    const flammes = (c: Combatant) => stacks(c, COND.enFlammes, cat);
    const lance = (n: number, sort: string, res = REUSSIE, x = 2) => {
      const b = banc([corps('porteur', 0, { items: n ? [grave(CHATIMENT, n)] : [] }), corps('mage', x, { camp: 'ennemis' })]);
      applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [lu(b, 'mage')], entreeDe('spells', sort, cat) as unknown as SpellData, { ...res, niRequired: 6 }, false);
      return flammes(lu(b, 'mage'));
    };
    it('le Sort de Nécromancie lancé dans l’aura enflamme son lanceur, une fois par rune', () => {
      const NECRO = 'forme-spectrale';
      expect([lance(0, NECRO), lance(1, NECRO), lance(3, NECRO), lance(2, 'lever-le-voile'), lance(2, NECRO, { ...REUSSIE, cast: false }), lance(2, NECRO, REUSSIE, 9)]).toEqual([0, 1, 3, 0, 0, 0]);
    });
    it('qui prend les biens d’un mort s’enflamme, une fois par rune, et les garde', () => {
      const depouille = (n: number) => {
        const b = banc([corps('h', 0, { items: n ? [grave(CHATIMENT, n)] : [] })]);
        b.setState({ battle: null, partyPos: { x: 0, y: 1 } });
        const lot = [{ ...itemFromTrappingById('epee', idsDeTest)!, uid: 'epee-du-mort' }];
        livrerLeButin(b.getState, b.setState, [{ uid: 'l', label: 'Épée', transfert: { porteur: 'mort', lot } }] as never, { l: 'h' });
        const [h] = b.getState().party;
        return [flammes(h), h.items!.some((i) => i.uid === 'epee-du-mort')];
      };
      expect([depouille(0), depouille(2)]).toEqual([[0, true], [2, true]]);
    });
  });

  it('le cristal gravé de la Rune de Lumière éclaire comme une lanterne (ADE I 30 l.59)', () => {
    const eclaire = (id: string) => combatantLights(corps('h', 0, { items: [{ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, equipped: true }] }), 2).map((l) => [l.radiusTiles, l.tone]);
    expect([eclaire('cristal-de-lumiere'), eclaire('relique')]).toEqual([[[coeur === '5e' ? 5 : 10, expect.anything()]], []]);
    expect(eclaire('cristal-de-lumiere')).toEqual(eclaire('lanterne'));
  });

  it('Lever le voile : le lanceur voit à travers la brume le temps du Sort (VDM 27 l.183)', () => {
    const c = corps('mage', 0);
    const flow = entreeDe('spells', 'lever-le-voile', cat)!.effects as unknown as { effet: { ops: GameOp[] } };
    applyOps(c, flow.effet.ops, { catalogue: cat, auteurId: 'mage', idNeuf: idsDeTest, rng: deDeLaPartie(deFixe(5)), label: 'Lever le voile', durationRounds: 4 } as never);
    expect([vapeursPercees(corps('nu', 0), cat), vapeursPercees(c, cat)]).toEqual([null, 'naturelles']);
  });
});
