/** Un Sort actif, lu une fois : son refus et sa dissipation. LDB 46 l.122, l.163 ; LDB 40 l.17 */
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { CastResult } from '../engine/magic';
import type { Combatant } from '../engine/types';
import { bibliothequeDe, composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { ACTION_CANDIDATES } from './actionRegistry';
import { applyCast } from './combat/resolutionDuSort';
import { buildAiInput } from './combat/vueIA';
import { refusDuLancer } from './combat/incantation';
import { gesteDIncantation } from './combat/gestes/magie';
import type { BattleState } from './etatDeBataille';
import { decayZones } from './monde/zones';
import { type Scene } from './monde/scene';
import { dispellableOnCarrier } from './targetingModes';
import { PASSE } from './laissezPasser.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const TORNADE = 'tornade-de-thorsen';
const MUR = 'mur-de-feu';
const ARMURE = 'armure-aethyrique';
const EDIFICE = 'edifice-erige';
const BENEDICTION = 'benediction-de-bataille';
const FANTOMES = 'sort-qui-invoque-de-test';
const ECLAIR = 'sort-instantane-de-test';
const SORTS = [TORNADE, MUR, ARMURE, EDIFICE, BENEDICTION, FANTOMES, ECLAIR];

poserLeDataset('spells', (livre) => [
  ...livre.map((s) => (SORTS.includes(s.id) && s.famille !== 'beni' ? { ...s, cn: 2 } : s)),
  ...([[FANTOMES, { kind: 'rounds', value: 5 }, 'caster', { op: 'summon', creature: { id: 'loup' }, count: 1 }],
    [ECLAIR, { kind: 'instant' }, 'target', { op: 'charMod', characteristic: 'force', mod: -10 }]] as const).map(([id, duration, on, op]) => ({
    ...livre.find((s) => s.id === ARMURE)!, id, label: id, cn: 2, duration, target: { kind: 'self' }, range: { kind: 'self' },
    effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on, ops: [op] } }] },
  }) as unknown as (typeof livre)[number]),
]);

const mage = (id: string, camp: Combatant['camp'], x: number): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 10 }, characteristics: { intelligence: 60, 'force-mentale': 40, endurance: 30 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }],
  talents: [{ talentId: 'beni', spec: 'sigmar', times: 1 }], spells: SORTS,
});

function ouvrir(camp: Combatant['camp'] = 'groupe', enCombat = true, coeur: '4e' | '5e' = '4e') {
  const participants = [mage('a', camp, 5), mage('b', camp, 3), combattantDeTest({ id: 'cible', label: 'cible', camp: camp === 'groupe' ? 'ennemis' : 'groupe', pos: { x: 12, y: 21 } })];
  const order = participants.map((c) => c.id);
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  const { catalogue } = banc.getState();
  if (coeur === '5e') banc.recomposer(composer(bibliothequeDe(catalogue), { ...catalogue.composition, coeur }));
  const battle = {
    combatants: participants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as BattleState;
  banc.setState({
    ...(enCombat ? { mode: 'battle' as const, battle } : { battle: null }),
    scene: { ...emptyScene('sort-actif', 24, 24), metresPerTile: 2 } as Scene, party: participants.filter((c) => c.camp === 'groupe'), net: { ...banc.getState().net, gmSeat: 0 },
  });
  return banc;
}
const presents = (banc: Banc): Combatant[] => banc.getState().battle?.combatants ?? banc.getState().party;
const lu = (banc: Banc, id: string): Combatant => presents(banc).find((c) => c.id === id)!;
const sort = (banc: Banc, id: string) => entreeDe('spells', id, banc.getState().catalogue)!;
const REUSSI = { cast: true, roll: 12, target: 80, sl: 5, niRequired: 2 } as CastResult;
/** `id` lance `sortId`, réussi, sur lui-même ; une zone se pose en (9,10), un vortex part de 10 m vers l'est. */
function lancer(banc: Banc, sortId: string, id = 'a'): void {
  const zone = JSON.stringify(sort(banc, sortId).effects).includes('"op":"zone"') && sortId !== TORNADE;
  applyCast(banc.getState, banc.setState, PASSE, lu(banc, id), [lu(banc, id)], sort(banc, sortId), REUSSI, false, undefined, zone ? { pose: { centre: { x: 9, y: 10 }, cases: [{ x: 9, y: 10 }], forme: { kind: 'disque', rayon: 0 } } } : {});
  draineEtapes(banc.getState, 60, (e) => (e.kind === 'vortexTrajectoire' ? 5 : e.kind === 'vortexDistance' ? 10 : undefined), (e) => (e.kind === 'vortexCap' ? 'E' : undefined));
  if (banc.getState().battle) banc.setState({ battle: { ...banc.getState().battle!, turn: 0, acted: false, action: null } });
}
const refus = (banc: Banc, sortId: string, id = 'a') => refusDuLancer(banc.getState(), lu(banc, id), lu(banc, id), sort(banc, sortId));
const DEJA = (id: string) => expect.objectContaining({ motif: 'sortDejaActif', sort: { id } });

/** Joue la dissipation de `sortId` lancé par `a`, du lanceur `b`, jusqu'au NI. */
function dissiper(banc: Banc, sortId: string): void {
  banc.setState({ battle: { ...banc.getState().battle!, turn: banc.getState().battle!.order.indexOf('b'), acted: false } });
  banc.getState().dissiperLeSort('b', sortId, 'a');
  expect(etapeDuGenre(banc.getState, 'dissipation'), 'le Test étendu s’ouvre').toBeDefined();
  avanceEtapeCascade(banc.getState, () => 11);
}

describe('un Sort actif ne se relance pas (LDB 46 l.122)', () => {
  it.each([['zone', MUR], ['vortex', TORNADE], ['effet porté', ARMURE], ['invocation', FANTOMES]])('%s : refusé à son lanceur, au joueur comme à son offre, ouvert à l’autre', (_, id) => {
    const banc = ouvrir();
    expect(refus(banc, id)).toBeNull();
    lancer(banc, id);
    expect(refus(banc, id)).toEqual(DEJA(id));
    expect(gesteDIncantation(banc.getState(), 'a', id)?.refus).toEqual(DEJA(id));
    banc.getState().incanterLeSort('a', id);
    expect([banc.getState().refus?.raison, incantationEnCours(banc.getState())]).toEqual([DEJA(id), null]);
    expect(refus(banc, id, 'b')).toBeNull();
  });

  it.each([MUR, TORNADE, ARMURE, FANTOMES])('l’IA ne se le voit pas offrir, l’autre lanceur si : %s', (id) => {
    const banc = ouvrir('ennemis');
    const offerts = (qui: string) => buildAiInput(lu(banc, qui), banc.getState).spells.map((s) => s.id);
    expect(offerts('a')).toContain(id);
    lancer(banc, id);
    expect(offerts('a')).not.toContain(id);
    expect(offerts('b')).toContain(id);
  });

  it('hors combat, l’effet porté par un allié refuse aussi', () => {
    const banc = ouvrir('groupe', false);
    lancer(banc, ARMURE);
    expect(refus(banc, ARMURE)).toEqual(DEJA(ARMURE));
    banc.getState().incanterLeSort('a', ARMURE);
    expect([banc.getState().refus?.raison, incantationEnCours(banc.getState())]).toEqual([DEJA(ARMURE), null]);
    expect(refus(banc, ARMURE, 'b')).toBeNull();
  });

  it('la zone éteinte, il se relance', () => {
    const banc = ouvrir();
    lancer(banc, MUR);
    let { zones } = banc.getState().battle!;
    while (zones?.length) ({ zones } = decayZones(zones, 0));
    banc.setState({ battle: { ...banc.getState().battle!, zones } });
    expect(refus(banc, MUR)).toBeNull();
  });

  it('un Sort Instantané a pris fin, ce qu’il laisse ne le refuse pas (LDB 46 l.122)', () => {
    const banc = ouvrir();
    lancer(banc, ECLAIR);
    expect(lu(banc, 'a').activeEffects).toHaveLength(1);
    expect(refus(banc, ECLAIR)).toBeNull();
  });

  it('le Sort dont le texte permet plusieurs exemplaires se relance (VDM 22-27)', () => {
    const banc = ouvrir();
    lancer(banc, EDIFICE);
    expect(banc.getState().battle?.zones).toHaveLength(1);
    expect(refus(banc, EDIFICE)).toBeNull();
  });

  it('la Prière suit la même règle (LDB 40 l.17), aux deux cœurs (CRB 065 l.17) ; le Sort, au seul cœur 4e', () => {
    for (const coeur of ['4e', '5e'] as const) {
      const banc = ouvrir('groupe', true, coeur);
      lancer(banc, BENEDICTION);
      expect(refus(banc, BENEDICTION), coeur).toEqual(DEJA(BENEDICTION));
      expect(refus(banc, BENEDICTION, 'b'), coeur).toBeNull();
      lancer(banc, MUR);
      expect(refus(banc, MUR), coeur).toEqual(coeur === '4e' ? DEJA(MUR) : null);
    }
  });
});

describe('un Sort durable se dissipe, quoi qu’il tienne (LDB 46 l.163)', () => {
  const offres = (banc: Banc) => ACTION_CANDIDATES['sorts-dissipables']({ active: lu(banc, 'b'), battle: banc.getState().battle!, state: banc.getState() } as never);

  it.each([[MUR, 'a'], [TORNADE, 'a']])('une zone : offerte sur son lanceur, puis plus une case (%s)', (id, support) => {
    const banc = ouvrir();
    lancer(banc, id);
    expect(offres(banc)).toMatchObject([{ spellId: id, casterId: 'a', ni: 2, carriers: [support] }]);
    expect(dispellableOnCarrier(banc.getState, support).map((d) => d.spellId)).toEqual([id]);
    dissiper(banc, id);
    expect(banc.getState().battle?.zones).toEqual([]);
    expect(banc.getState().battle?.log.map((l) => l.entree)).toContainEqual(expect.objectContaining({ sorte: 'zone', issue: 'dissipee' }));
    expect([offres(banc), refus(banc, id)]).toEqual([[], null]);
  });

  it('la zone d’un autre lanceur reste', () => {
    const banc = ouvrir();
    lancer(banc, MUR);
    lancer(banc, MUR, 'b');
    dissiper(banc, MUR);
    expect(banc.getState().battle?.zones?.map((z) => z.casterId)).toEqual(['b']);
  });

  it('une invocation : offerte sur la créature, qui quitte la rencontre', () => {
    const banc = ouvrir();
    lancer(banc, FANTOMES);
    const loup = presents(banc).find((c) => c.summon)!;
    expect(offres(banc)).toMatchObject([{ spellId: FANTOMES, casterId: 'a', ni: 2, carriers: [loup.id] }]);
    dissiper(banc, FANTOMES);
    expect(presents(banc).some((c) => c.summon)).toBe(false);
    expect(banc.getState().battle?.order).not.toContain(loup.id);
    expect(refus(banc, FANTOMES)).toBeNull();
  });

  it('une Prière ne se dissipe pas', () => {
    const banc = ouvrir();
    lancer(banc, BENEDICTION);
    expect(offres(banc)).toEqual([]);
  });
});
