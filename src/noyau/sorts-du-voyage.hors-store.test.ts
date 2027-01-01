/**
 * DES SORTS QUE LE LIEU OU LE VOYAGE BORNE, joués : leur fin et leur réserve valent pour toute la compagnie et passent la sauvegarde.
 * VDM 39 l.265-275 ; ISS 11 l.49-61 ; DSLF 079 l.63-69 ; et les notes des livres jouées avec eux : DSLF 019 l.43 ; LDB 43 l.281 ; VDM 27 l.19 ;
 * MDG 50 l.65 ; PDTC 27 l.267
 */
import { describe, expect, it } from 'vitest';
import { PASSE } from './laissezPasser.testkit';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { startCascade } from './cascade';
import { applyCast } from './combat/resolutionDuSort';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { avecLaPosition } from './compagnies';
import { poserLeGroupe } from './marcheDuGroupe';
import { type Scene } from './monde/scene';
import { TABLES } from './rencontresDeVoyage';
import { bandStep } from './bandes';
import { quitterLeTrajet } from './finDuTrajet';
import { finishRecap } from './travelFlow';
import { arriverAuTerme } from './arriveeDuVoyage';
import { fireTriggers } from './declenchement';
import { carteEcrite } from './worldMap';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { effetAgit } from '../engine/suspension';
import { drFixe } from '../engine/tests.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { groupesDe, groupesPercus } from '../engine/groups';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { type CastResult } from '../engine/magic';
import type { Combatant } from '../engine/types';
import type { CascadeRoll } from './pendings/cascade';
import { auCombat } from './optionsDeSurincantation.testkit';
import { E, lancer as lancerSur, passerLeRound, perdues, RATE, REUSSIT, zones } from './sortJoue.testkit';
import { emptyScene } from './monde/sceneNeuve';

const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, fortune: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': 40, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
const mage = () => pion('mage', 'groupe', 5, { talents: [{ talentId: 'invocation', times: 1 }] as never });
const ami = () => pion('ami', 'groupe', 6);
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const provenanceDesMilieux = { maison: 'fixture' };
const lieu = (id: string, x: number) => ({ id, label: id, pos: { x, y: 0 }, scene: { id }, region: { id } });
const CARTE = carteEcrite({ id: 'carte', label: 'Carte', regions: [
  { id: 'bois', label: 'Bois', milieux: ['foret'], provenanceDesMilieux }, { id: 'bourg', label: 'Bourg', milieux: ['ville'], provenanceDesMilieux },
], places: [lieu('bois', 0), lieu('bourg', 10)], routes: [{ id: 'chemin', a: { id: 'bois' }, b: { id: 'bourg' }, km: 30, modes: ['pied'], voie: undefined }] } as never);

function ouvrir(tous: Combatant[], enCombat = false, scene: Partial<Scene> = {}): Banc {
  const b = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const order = tous.map((c) => c.id);
  b.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('bois', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'), worldMap: CARTE, ...avecLaPosition(b.getState(), { lieu: lieuDeTest('bois') }),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return b;
}
function lancer(b: Banc, id: string, sur: string[], dr = 0): void {
  const auteur = lu(b, 'mage');
  applyCast(b.getState, b.setState, PASSE, auteur, sur.map((x) => lu(b, x)), effectiveSpellOf({ spellId: id } as never, auteur, b.getState().catalogue)!, jet(dr), false, undefined, {});
  draineCascade(b.getState, 200);
}
const sous = (b: Banc, sort: string) => ['mage', 'ami'].filter((id) => (lu(b, id)?.activeEffects ?? []).some((e) => e.sourceSpellId === sort));
/** La scène, un chemin tracé de la colonne 8 au bord. */
const avecUnChemin = (): Partial<Scene> => ({ layers: emptyScene('bois', 30, 11).layers.map((l, i) => (i ? l : { ...l, tiles: l.tiles.map((t, k) => (k % 30 >= 8 ? 'route' : t)) })) });
const marcher = (b: Banc, x: number) => { poserLeGroupe(b.getState, b.setState, { x, y: 5 }); draineCascade(b.getState, 20); };

describe('La Voie de Paranoth', () => {
  const P = 'la-voie-de-paranoth';
  it('tient dans les bois, et finit pour tous au chemin traversé', () => {
    const b = ouvrir([mage(), ami()], false, avecUnChemin());
    lancer(b, P, ['mage', 'ami']);
    marcher(b, 6);
    expect(sous(b, P)).toEqual(['mage', 'ami']);
    marcher(b, 8);
    expect(sous(b, P)).toEqual([]);
  });
  it.each([[['vegetal'], 3, []], [['vegetal'], 0, ['mage', 'ami']], [[], 3, ['mage', 'ami']]])('un coup de l’un sur %j à %i Blessures laisse %j', (groups, woundsDealt, reste) => {
    const b = ouvrir([mage(), ami(), pion('arbre', 'ennemis', 7, { groups: groups as never })], true);
    lancer(b, P, ['mage', 'ami']);
    fireTriggers(b.getState, lu(b, 'ami'), 'onHit', { victim: lu(b, 'arbre'), woundsDealt, set: b.setState });
    expect(sous(b, P)).toEqual(reste);
  });
  it('l’option à +4 DR efface la trace de toute la compagnie', () => {
    const traces = (prises: string[]) => { const nu = auCombat(E('a', 3, {}, 'groupe'), E('loin', 25)); nu.qui('l').characteristics['force-mentale'] = 90; const c = lancerSur(nu, P, { sl: 4, prises }); return ['l', 'a'].map((id) => effetAgit(c.qui(id), 'sans-trace')); };
    expect([traces([]), traces(['sans-trace'])]).toEqual([[false, false], [true, true]]);
  });
});

describe('Passé de la piste', () => {
  const P = 'passe-de-la-piste';
  it('finit à la route artificielle, non dans les bois', () => {
    const b = ouvrir([mage()], false, avecUnChemin());
    lancer(b, P, ['mage']);
    marcher(b, 6);
    expect(sous(b, P)).toEqual(['mage']);
    marcher(b, 8);
    expect(sous(b, P)).toEqual([]);
  });
  it('finit au départ par la route de la carte', () => {
    const b = ouvrir([mage()]);
    lancer(b, P, ['mage']);
    b.getState().partirEnVoyage('chemin', 'pied', { cadence: 'jourParJour' });
    expect(b.getState().travelPlan).not.toBeNull();
    expect(sous(b, P)).toEqual([]);
  });
});

describe('Voie des terres sauvages', () => {
  const V = 'voie-des-terres-sauvages';
  const reserve = (b: Banc) => lu(b, 'mage').activeEffects?.find((e) => e.freeReroll)?.regimeDeRelance?.restantes;
  /** `id` rate un Test d'Activité `activite` et tente de le relancer. */
  function relancer(b: Banc, id: string, activite: string): boolean {
    b.setState({ pendingCascade: null });
    startCascade(b.getState, b.setState, { title: fixtureText('X'), purpose: 'test', steps: [bandStep({ id: 'postes', kind: 'etapePosteEnBande', meta: {} } as never, [{
      id, label: 'Pistage', difficulty: 'intermediaire', teste: { skill: { id: 'pistage' } }, interactive: true, target: 40, base: 40, result: { roll: 100, target: 40, sl: -6, success: false } as CascadeRoll, cadreDuTest: { activite: { id: activite, milieux: [] } },
    }] as never)!] });
    const lue = () => b.getState().pendingCascade!.participants[0].participants![0].rerolled;
    b.getState().jetRelancer('cascadeEnBande', id);
    return lue() === true;
  }
  it('trois DR font trois relances, prises par quiconque de la compagnie à ses Activités de voyage', () => {
    const b = ouvrir([mage(), ami()]);
    lancer(b, V, ['mage'], 3);
    expect(reserve(b)).toBe(3);
    expect([relancer(b, 'ami', 'revenus'), reserve(b)]).toEqual([false, 3]);
    expect([relancer(b, 'ami', 'eclairer'), reserve(b)]).toEqual([true, 2]);
    b.setState({ party: JSON.parse(JSON.stringify(b.getState().party)) });
    expect([relancer(b, 'mage', 'planification-du-voyage'), reserve(b)]).toEqual([true, 1]);
    expect([relancer(b, 'ami', 'monter-camp'), reserve(b)]).toEqual([true, undefined]);
    expect(relancer(b, 'ami', 'monter-camp')).toBe(false);
  });
  it('sans DR, aucune relance', () => {
    const b = ouvrir([mage(), ami()]);
    lancer(b, V, ['mage'], 0);
    expect(reserve(b)).toBeUndefined();
  });
  it('se perd à la rencontre et au bout du voyage, non à sa halte', () => {
    const fin = (evenement: (b: Banc) => void) => { const b = ouvrir([mage(), ami()]); lancer(b, V, ['mage'], 3); evenement(b); return [reserve(b), sous(b, V)]; };
    const halte = (b: Banc) => finishRecap(b.getState, b.setState, { depart: 'bois', arrivee: 'bourg', route: 'chemin', mode: 'pied', status: 'interrupted', km: 30, kmDone: 30, days: [] } as never, 'interrupted');
    expect(fin(halte)).toEqual([3, ['mage']]);
    expect(fin((b) => arriverAuTerme(b.getState, b.setState, CARTE.places[1], 'chemin'))).toEqual([undefined, []]);
    expect(fin((b) => { b.setState({ travelPlan: { routeId: 'chemin' } as never }); quitterLeTrajet(b.getState, b.setState, 'groupe'); })).toEqual([undefined, []]);
    expect(fin((b) => {
      const table = collectionDuCatalogue('effectTables', b.getState().catalogue).find((x) => (x as { categorie?: string }).categorie)!, rangee = table.entries.find((e) => e.id && !e.consequence)!.id!;
      TABLES.appliers.rencontreRetenue(b.getState, b.setState, { id: 'x', chosen: rangee, meta: { table: table.id, rangees: [rangee], jets: [{ naturel: 1, effectif: 1 }] } } as never);
    })).toEqual([undefined, []]);
  });
});

describe('Le Maître du jeu', () => {
  it.each([['dominos', true], ['boules', false], ['bras-de-fer', false]])('+4 DR à « %s » : %s', (gameId, aide) => {
    const dr = (sort: boolean) => {
      const b = ouvrir([{ ...mage(), items: [] } as Combatant]);
      if (sort) lancer(b, 'le-maitre-du-jeu', ['mage']);
      b.getState().jouerALaTaverne('mage', { gameId, opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 0 });
      while (!b.getState().pendingCascade!.participants.some((e) => e.participants)) avanceEtapeCascade(b.getState);
      const rangee = b.getState().pendingCascade!.participants.flatMap((e) => e.participants ?? []).find((r) => r.id === 'mage')!;
      return (rangee.modsDR ?? []).reduce((n, l) => n + (l.dr ?? 0), 0);
    };
    expect(dr(true) - dr(false)).toBe(aide ? 4 : 0);
  });
});

describe('Le Groupe Criminel', () => {
  it.each([[undefined, false], [{ gravite: 'modere' }, true], [{ condamnations: 1 }, true], [{ horsLaLoi: [] }, false]] as const)('casier %j : criminel %s, sans que nul le voie', (casier, criminel) => {
    const h = pion('h', 'groupe', 5, { casier } as Partial<Combatant>);
    expect([groupesDe(h).includes('criminel'), groupesPercus(h).includes('criminel')]).toEqual([criminel, false]);
  });
});

describe('Les notes des sorts', () => {
  it('Assaut de pierre épargne qui se tient au-dessus du sol', () => {
    const c = auCombat(E('sol', 8), E('vol', 9), E('loin', 25));
    c.qui('vol').activeEffects = [{ label: fixtureText('Envol'), bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'altitude', m: 6 }] }];
    const apres = lancerSur(c, 'assaut-de-pierre', { en: { x: 8, y: 4 }, de: RATE });
    expect([perdues(apres, 'sol') > 0, perdues(apres, 'vol')]).toEqual([true, 0]);
  });
  it('Repousser une créature marine lui ôte aussi l’incantation', () => {
    const b = ouvrir([mage(), pion('k', 'ennemis', 8, { traits: [{ id: 'aquatique' }] as never })], true);
    const ferme = () => castBlockedBy(lu(b, 'k'), 'langue-magick' as never, b.getState().catalogue) !== null;
    const avant = ferme();
    lancer(b, 'repousser-une-creature-marine', ['k']);
    expect([avant, ferme()]).toEqual([false, true]);
  });
  it.each([[RATE, true], [REUSSIT, false]])('Illusion irrésistible : au dé %i, l’ennemi qui la voit s’en approche : %s', (de, vient) => {
    const c = lancerSur(auCombat(E('e', 12), E('loin', 29)), 'illusion-irresistible', { en: { x: 7, y: 4 } });
    const { x } = c.qui('e').pos!;
    expect(zones(c)).toHaveLength(1);
    passerLeRound(c, de);
    ouvrirLeTourSuivant(c.banc, 'l', 'e');
    expect(c.qui('e').pos!.x < x).toBe(vient);
  });
});
