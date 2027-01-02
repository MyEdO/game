/** Les runes naines jouées par les gestes du port, de la séance, de l'interlude, du regard et de l'exposition, sous chacun
 *  des deux cœurs. DPG 34 l.49-53, l.179-183, l.203-207, l.239-243, l.303-307 ; MDG 29 l.130 ; MyEdO/game#7464 */
import type { Id } from '../data/schemas/grammaire/ref';
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { qualityRefLabel } from '../data/schemas/catalogue/libelles';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { hasCondition } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { ciblePsy } from '../engine/psych/ciblage';
import type { Combatant, ItemInstance, QualityInstance } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineCascade, poseSansEffet } from './cascade.testkit';
import { etapesDExpositionHydrique } from './effets/exposition';
import { attackEnv, modificateursDeVisibiliteDuTir } from './combat/environnement';
import type { BattleState } from './etatDeBataille';
import type { BattleZone } from './monde/zones';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { perceivedTiles } from './visionState';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

const objet = (uid: string, qualities: QualityInstance[], id = 'amulette', equipped = true): ItemInstance =>
  ({ ...itemFromTrappingById(id, idsDeTest)!, uid, equipped, qualities });
const fois = (n: number, q: QualityInstance): QualityInstance[] => Array.from({ length: n }, () => ({ ...q }));

describe.each(['4e', '5e'] as const)('au cœur %s', (coeur) => {
  const cat = catalogueAvec({}, { regles: {}, coeur });
  const nain = (items: ItemInstance[], reste: Partial<Combatant> = {}): Combatant => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe', groups: ['nain'], characteristics: { endurance: 40, 'capacite-de-tir': 60 }, wounds: blessuresDeBase(20), items, ...reste });
    recomputeLoadout(c, cat);
    return c;
  };
  const enJeu = (party: Combatant[], etat: Parameters<typeof ouvrirLeBanc>[0] = {}): Banc => {
    const banc = ouvrirLeBanc({ catalogue: cat, graine: 7, ...etat });
    banc.setState({ battle: null, scene: emptyScene('forge', 20, 4), party });
    return banc;
  };

  describe('Chance (l.207)', () => {
    const CHANCE = { id: 'rune-de-chance' };
    const banc = (n: number, fortune = 2) => enJeu([nain([objet('t', fois(n, CHANCE), 'amulette', false)], { fate: 2, fortune })]);
    const chance = (b: Banc, i = 0) => b.getState().party[i].fortune;
    const porter = (b: Banc, porte: boolean) => { b.getState().equiperLObjet('t' as never, porte); return chance(b); };
    it.each([[1], [2], [3]])('%i rune(s) : mis, il donne ses points au-delà du maximum ; ôté, il les reprend ; remis, il n’en crée pas', (n) => {
      const b = banc(n);
      expect([chance(b), porter(b, true), porter(b, false), porter(b, true), porter(b, false)]).toEqual([2, 2 + n, 2, 2, 2]);
    });
    it('dépensés, les points ôtés creusent la réserve jusqu’à 0', () => {
      const b = banc(3, 0);
      porter(b, true);
      b.setState({ party: b.getState().party.map((h) => ({ ...h, fortune: 1 })) });
      expect(porter(b, false)).toBe(0);
    });
    it('la séance suivante les rend au talisman porté, et rouvre le don de celui qui ne l’est pas', () => {
      const porte = banc(2);
      porter(porte, true);
      porter(porte, false);
      porter(porte, true);
      porte.getState().restaurerLaFortune();
      const maximum = chance(porte)!;
      expect([maximum - porter(porte, false)!, porter(porte, true)]).toEqual([2, maximum - 2]);
      const range = banc(2);
      porter(range, true);
      porter(range, false);
      range.getState().restaurerLaFortune();
      const nu = chance(range)!;
      expect(porter(range, true)).toBe(nu + 2);
    });
    it('passé à un autre, le talisman reprend ses points au premier et n’en donne pas au second', () => {
      const b = banc(1);
      porter(b, true);
      const [h] = b.getState().party;
      const second = nain([], { id: 'h2', fate: 2, fortune: 2 });
      b.setState({ party: [{ ...h, items: [] }, { ...second, items: h.items }] });
      expect([chance(b, 0), chance(b, 1)]).toEqual([2, 2]);
    });
    it('la sauvegarde garde ce que le talisman a donné', () => {
      const b = banc(1);
      porter(b, true);
      chargerSurLeBanc(b, sauverLeBanc(b));
      expect([chance(b), porter(b, false), porter(b, true)]).toEqual([3, 2, 2]);
    });
  });

  /** L'interlude de `semaines` ouvert pour `h` et joué, chaque choix répondu par `choix`. */
  const interlude = (h: Combatant, semaines = 1, choix: (s: { kind: string; options?: readonly { key: string }[] }) => string | undefined = () => undefined) => {
    const banc = enJeu([h]);
    banc.actions.ouvrirLInterlude(semaines);
    const activites = banc.getState().interlude!.perHero[h.id].granted;
    const etapes = draineCascade(banc.getState, 200, poseSansEffet, choix);
    return { banc, activites, etapes };
  };

  it('Industrie : une Activité de plus par interlude, au-delà de trois ; rien talisman rangé (l.243)', () => {
    const INDUSTRIE = [{ id: 'rune-maitresse-d-industrie' }];
    const cas = (porte: boolean, semaines: number) => interlude(nain([objet('t', INDUSTRIE, 'amulette', porte)]), semaines).activites;
    expect([cas(false, 1), cas(true, 1), cas(false, 5), cas(true, 5)]).toEqual([1, 2, 3, 4]);
  });

  describe('Rancune : la cible se renomme en fin d’aventure (l.53)', () => {
    const contre = (arg: string): QualityInstance => ({ id: 'rune-de-rancune', arg });
    const args = (banc: Banc) => banc.getState().party[0].items![0].qualities!.map((q) => q.arg);
    /** Le nain à la hache gravée, qui tient une Rancune de sang contre chacune des `rancunes`. */
    const armer = (rancunes: readonly string[], ...qualites: QualityInstance[]) =>
      ({ ...nain([objet('hache', qualites, 'epee')]), psychTraits: rancunes.map((g) => ({ type: 'haine', cible: ciblePsy.groupe(g) })) as Combatant['psychTraits'] });
    /** Les choix offerts à chaque étape, `reponse` prise à toutes. */
    const offertes = (h: Combatant, reponse?: string) => {
      const vues: string[][] = [];
      const joue = interlude(h, 1, (s) => {
        if (s.kind !== 'cibleRenommee') return undefined;
        vues.push(s.options!.map((o) => o.key));
        return reponse;
      });
      return { ...joue, vues };
    };
    it('tous les exemplaires suivent le choix, le libellé, l’arme en main et la sauvegarde avec eux', () => {
      const { banc, vues } = offertes(armer(['skaven'], contre('peau-verte'), contre('peau-verte')), 'skaven');
      expect(vues).toEqual([['peau-verte', 'skaven']]);
      expect(args(banc)).toEqual(['skaven', 'skaven']);
      const [h] = banc.getState().party;
      expect(qualityRefLabel(h.items![0].qualities![0], cat)).toBe(qualityRefLabel(contre('skaven'), cat));
      expect(h.weapons[0].qualities).toEqual(h.items![0].qualities);
      chargerSurLeBanc(banc, sauverLeBanc(banc));
      expect(args(banc)).toEqual(['skaven', 'skaven']);
    });
    it('sans décision, la cible reste ; deux cibles se renomment chacune ; sans rune, aucune étape', () => {
      expect(args(offertes(armer(['elfe'], contre('peau-verte'))).banc)).toEqual(['peau-verte']);
      const deux = offertes(armer(['elfe'], contre('peau-verte'), contre('skaven')), 'elfe');
      expect([deux.vues, args(deux.banc)]).toEqual([[['peau-verte', 'elfe'], ['skaven', 'elfe']], ['elfe', 'elfe']]);
      expect(offertes(armer(['elfe'])).vues).toEqual([]);
    });
    it('la Rancune de sang qui court encore contre la cible la garde ; sans aucune, rien ne se renomme', () => {
      expect(offertes(armer(['peau-verte', 'skaven'], contre('peau-verte'))).vues).toEqual([]);
      expect(offertes(armer([], contre('peau-verte'))).vues).toEqual([]);
    });
    it('le Talent Rancune ancestrale en est une', () => {
      const h = { ...armer([], contre('peau-verte')), talents: [{ talentId: 'rancune-ancestrale', times: 1, spec: 'skaven' }] } as Combatant;
      expect(offertes(h).vues).toEqual([['peau-verte', 'skaven']]);
    });
  });

  it('Purification : +20 par rune à l’exposition à l’eau, aux nains de l’aura et à eux seuls (l.307)', () => {
    const FAIBLE = { characteristics: { endurance: 10 } } as Partial<Combatant>;
    const cibles = (n: number) => {
      const relique = objet('r', fois(n, { id: 'rune-de-purification' }), 'relique');
      const banc = enJeu([nain([relique], FAIBLE), nain([], { id: 'n', ...FAIBLE }), nain([], { id: 'humain', groups: ['humain'], ...FAIBLE })]);
      return etapesDExpositionHydrique(banc.getState, banc.getState().party, { mode: 'ingestion' }, 'expositionHydrique')[0].participants!.map((r) => r.target!);
    };
    const nus = cibles(0);
    expect([1, 2, 3].map((n) => cibles(n).map((v, i) => v - nus[i]))).toEqual([[20, 20, 0], [40, 40, 0], [60, 60, 0]]);
  });

  describe('Clairvoyance (DPG 34 l.183 ; MDG 29 l.130)', () => {
    const CLAIR = { id: 'rune-de-clairvoyance' };
    const VAPEUR: BattleZone = { label: 'Vapeur' as never, tiles: [{ x: 3, y: 0 }], duration: { scale: 'rounds', left: 9 }, blocksLoS: true, vapeur: true };
    const MAGIQUE: BattleZone = { ...VAPEUR, source: { kind: 'sort', id: 'voile-de-tenebres' } };
    const MUR: BattleZone = { ...MAGIQUE, vapeur: undefined, source: { kind: 'sort', id: 'edifice-erige' } };
    const auCombat = (n: number, zone: BattleZone, visibilite?: Id<'visibilite'>) => {
      const h = nain([objet('arc', [], 'arc'), objet('t', fois(n, CLAIR))], { pos: { x: 0, y: 0 }, loadouts: [{ id: 'main', main: 'arc' }] as Combatant['loadouts'], activeLoadoutId: 'main' });
      const e = nain([], { id: 'e', camp: 'ennemis', groups: ['humain'], pos: { x: 6, y: 0 } });
      const banc = enJeu([h]);
      const order = ['h', 'e'];
      banc.setState({
        mode: 'battle', scene: { ...emptyScene('forge', 20, 4), ...(visibilite ? { meteo: { visibilite: { id: visibilite } } } : {}) },
        battle: { combatants: [h, e], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [zone, { ...VAPEUR, tiles: [{ x: 3, y: 3 }] }] } as unknown as BattleState,
      });
      poserBattleRng(deDeLaPartie(deFixe(50)));
      return { banc, h, e };
    };
    it('le tir et le regard passent la fumée à une rune, la vapeur magique à deux, le mur à aucune', () => {
      const passe = (n: number, zone: BattleZone) => {
        const { banc, h, e } = auCombat(n, zone);
        const tire = attackEnv(banc.getState, h, e, h.weapons[0]).blocked === null;
        expect(perceivedTiles(banc.getState(), h).has('6,0,0')).toBe(tire);
        return tire;
      };
      expect([0, 1, 2, 3].map((n) => [passe(n, VAPEUR), passe(n, MAGIQUE), passe(n, MUR)])).toEqual([[false, false, false], [true, false, false], [true, true, false], [true, true, false]]);
    });
    it('une rune ôte au tir le malus du brouillard', () => {
      const malus = (n: number) => { const { banc, h } = auCombat(n, MUR, 'brouillard'); return modificateursDeVisibiliteDuTir(banc.getState, h, 100).length; };
      expect([malus(0), malus(1)]).toEqual([1, 0]);
    });
    it('l’État Aveuglé d’une vapeur magique ne prend pas à deux runes, un autre Aveuglé si', () => {
      const op = (vapeur?: true): GameOp => ({ op: 'condition', id: { id: COND.aveugle }, ...(vapeur ? { vapeur } : {}) } as GameOp);
      const aveugle = (n: number, vapeur?: true) => {
        const h = nain([objet('t', fois(n, CLAIR))]);
        applyOps(h, [op(vapeur)], { cat, rng: deFixe(50) } as never);
        return hasCondition(h, COND.aveugle, cat);
      };
      expect([aveugle(0, true), aveugle(1, true), aveugle(2, true), aveugle(2)]).toEqual([true, true, false, true]);
    });
  });
});
