import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { fenetreADessiner } from '../hote/gestes';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { TOUT_RESOUDRE } from './combatAuto';
import { cleDuGeste, modalOwnerOf } from './modalArbiter';
import type { RaisonDuRefus } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { frapperLaPorte, porteFrappee } from './porteAEnfoncer.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Enfoncer une porte à PLUSIEURS (EDO Appendice 2, « Portes ») — métier = DÉGÂTS sur
 *  objet (BE / B). Chaque héros frappe indépendamment (Bagarre → DR + BF − BE) avec son
 *  propre cycle d'influence ; la somme ronge les Blessures jusqu'à céder. Objets : PAS de minimum 1. */
describe('Enfoncer une porte à plusieurs (objet BE/B, jets indépendants)', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], flags: {} } as never); });

  function heroes() {
    const mk = (name: string, seed: number) => {
      const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: name, seed });
      h.fortune = 2; h.resilience = 2; h.characteristics.force = 45; // Bonus de Force 4
      return h;
    };
    const a = mk('A', 1), b = mk('B', 2);
    banc.setState({ party: [a, b] });
    return [a, b];
  }

  it('chacun frappe indépendamment ; les dégâts cumulés font céder la porte (flag posé)', () => {
    banc.getState().ensemencerLeTirage(7);
    const [a, b] = heroes();
    banc.getState().enfoncerLaPorte({ label: 'Porte de la cave', doorBE: 0, doorB: 24, heroIds: [a.id, b.id], flag: 'cave_ouverte' });
    let guard = 0;
    while (porteFrappee(banc.getState()) && guard++ < 40) frapperLaPorte(banc); // chacun SON jet, puis la somme du Round
    expect(porteFrappee(banc.getState())).toBeNull(); // la porte a cédé
    expect(banc.getState().flags.cave_ouverte).toBe(true); // ouverture en jeu (flag de scène)
    expect(guard).toBeGreaterThan(1);
    const comptes = banc.getState().journal.flatMap((e) => (e.sorte === 'compte' && e.compte.flux === 'enfoncement' ? [e.compte] : []));
    expect(comptes).toHaveLength(guard);
    const [derniere, avant] = [...comptes].reverse();
    expect(derniere).toMatchObject({ porte: 'Porte de la cave', reste: 0 });
    expect(garanti(avant, 'porte', 'compte du Round d’avant').reste, 'chaque compte reprend du reste précédent, sans passer sous zéro').toBeLessThanOrEqual(derniere.degats);
  });

  it('chaque héros a sa rangée, la fenêtre est à tous les sièges, et la suite du Flow attend que la porte cède (#2689)', () => {
    const [a, b] = heroes();
    banc.getState().enfoncerLaPorte({ label: 'Porte', doorBE: 0, doorB: 8, heroIds: [a.id, b.id] });
    const { etape, rangees } = porteFrappee(banc.getState())!;
    expect(rangees.map((r) => [r.id, r.interactive, r.result])).toEqual([[a.id, true, null], [b.id, true, null]]);
    expect(etape).toMatchObject({ groupOwner: true, label: 'Porte', meta: { differeLaSuite: true } });
    expect(modalOwnerOf(banc.getState()), 'fenêtre ouverte à tous les sièges').toBe('*');
  });

  it('chaque siège joue son héros, et la porte cède à la validation du Round', () => {
    const [a, b] = heroes();
    const { getState: get } = banc;
    banc.setState({ net: { ...get().net, mode: 'hote', ownership: { [a.id]: 0, [b.id]: 1 }, slots: [0, 1, 0, 0] } });
    get().enfoncerLaPorte({ label: 'Porte de la cave', doorBE: 0, doorB: 1, heroIds: [a.id, b.id], flag: 'cave_ouverte' });
    get().jetForcerLaReussite('cascadeEnBande', a.id);
    const refus: RaisonDuRefus[] = [];
    expect(appliquerLIntentionDUnSiege(get, 1, 'jetLancer', ['cascadeEnBande', a.id], (texte) => refus.push(texte)), 'la rangée d’un autre siège').toBe('refusee');
    get().jetValider('cascade');
    expect(get().flags.cave_ouverte, 'le Round attend tous les héros').toBeUndefined();
    appliquerLIntentionDUnSiege(get, 1, 'jetForcerLaReussite', ['cascadeEnBande', b.id]);
    expect(porteFrappee(get())?.rangees.every((r) => r.result)).toBe(true);
    get().jetValider('cascade');
    expect(get().flags.cave_ouverte, 'l’autre siège peut encore payer (#1055)').toBeUndefined();
    expect(appliquerLIntentionDUnSiege(get, 1, 'jetValider', ['cascade'])).toBe('appliquee');
    expect(get().flags.cave_ouverte).toBe(true);
    expect(get().pendingCascade).toBeNull();
  });

  it('sur une incantation attribuée, le refus de siège précède l’attente de l’étape', () => {
    const a = { ...herosDeScenario(idsDeTest, 'sorcier'), spells: ['armure-aethyrique'] };
    const { getState: get } = banc;
    banc.setState({ party: [a], net: { ...get().net, mode: 'hote', ownership: { [a.id]: 1 }, slots: [1, 0, 0, 0] } });
    get().incanterLeSort(a.id, 'armure-aethyrique', a.id);
    const avant = get();
    const cle = cleDuGeste(TOUT_RESOUDRE);
    const motifDeSiege = { motif: 'jetFerme', fermeture: 'horsSiege' };
    const motifDAttente = { motif: 'jetFerme', fermeture: 'etapeHoteEnAttente' };
    const invite = { ...avant, net: { ...avant.net, mySeat: 1 } };
    expect([avant, invite].map((etat) => fenetreADessiner(etat)?.gestes.find((geste) => geste.cle === cle)?.ouvert), 'une seule étape : non offert aux deux sièges').toEqual([false, false]);
    get().jetLancer('cascade');
    expect(get().refus?.raison, 'refus de l’appel local direct').toEqual({ motif: 'jetFerme', fermeture: 'horsSiege' });
    const refusLocal: RaisonDuRefus[] = [];
    expect(appliquerLIntentionDUnSiege(get, 0, 'jetLancer', ['cascade'], (texte) => refusLocal.push(texte))).toBe('refusee');
    expect(refusLocal, 'refus rendu au siège local').toEqual([motifDeSiege]);
    const refus: RaisonDuRefus[] = [];
    appliquerLIntentionDUnSiege(get, 1, 'jetLancer', ['cascade'], (texte) => refus.push(texte));
    expect(refus).toEqual([motifDAttente]);
    expect(get().pendingCascade).toBe(avant.pendingCascade);
  });

  it('EDO : DR + BF < BE → 0 dégât (la porte ne bouge pas) — objets sans minimum 1', () => {
    const [a, b] = heroes();
    banc.getState().enfoncerLaPorte({ label: 'Porte blindée', doorBE: 8, doorB: 5, heroIds: [a.id, b.id] });
    // Coups faibles (comme Gerhardt : DR −2 + BF 4 = 2 < BE 8 → 0).
    frapperLaPorte(banc, -2);
    expect(porteFrappee(banc.getState())).toMatchObject({ doorB: 5, rangees: [{ result: null }, { result: null }] }); // 0 dégât → Blessures inchangées, nouveau Round
  });

  it('un objet à tant de Rounds n’est plus frappé au-delà, et garde son drapeau baissé s’il tient (NDS 06 l.133)', () => {
    const [a, b] = heroes();
    const frapperEnUnRound = (dr: number) => {
      banc.setState({ flags: {} });
      banc.getState().enfoncerLaPorte({ label: 'Statue', doorBE: 5, doorB: 5, rounds: 1, heroIds: [a.id, b.id], flag: 'brisee' });
      frapperLaPorte(banc, dr);
      return [porteFrappee(banc.getState()), !!banc.getState().flags.brisee];
    };
    expect([frapperEnUnRound(1), frapperEnUnRound(6)]).toEqual([[null, false], [null, true]]);
  });

  it('Résilience garantit un coup ; chaque héros dépense SES propres ressources', () => {
    const [a] = heroes();
    banc.getState().enfoncerLaPorte({ label: 'Porte', doorBE: 0, doorB: 50, heroIds: [a.id] });
    banc.getState().jetForcerLaReussite('cascadeEnBande', a.id); // « Je ne faillirai pas ! » → DR max → dégâts
    expect(porteFrappee(banc.getState())!.rangees[0].result?.sl).toBeGreaterThan(0);
    expect(banc.getState().party[0].resilience).toBe(1); // 1 Point de Résilience dépensé (le SIEN)
  });

  // Non-régression : le dé PAR DÉFAUT de la Résilience doit être policy-aware (`bestForcedRoll`). En Fast DR
  // (LDB 12 l.102, DR = dizaines du JET), l'ancien `1` codé en dur donnait le DR MINIMAL (planché à 1) au lieu
  // du MAXIMAL. RAW LDB 17 l.68 « vous choisissez le résultat » = LE MEILLEUR → dizaines de la cible.
  it('Fast DR : le dé forcé vise le DR MAXIMAL (dizaines de la cible), PAS 1', () => {
    banc.recomposer(catalogueDuBanc({ 'test-dr-rapide': true })); // LDB 12 l.102
    const [a] = heroes();
    a.characteristics['capacite-de-combat'] = 65; // Bagarre (Corps à corps) → cible ~65 (dizaines 6)
    banc.setState({ party: [a] });
    banc.getState().enfoncerLaPorte({ label: 'Porte', doorBE: 0, doorB: 80, heroIds: [a.id] });
    banc.getState().jetForcerLaReussite('cascadeEnBande', a.id); // « Je ne faillirai pas ! »
    const r = garanti(porteFrappee(banc.getState())?.rangees[0].result, a.id, 'jet du héros');
    const maxDR = Math.floor(Math.min(garanti(r.target, a.id, 'cible du jet'), 95) / 10); // dizaines de la cible = DR forcé MAXIMAL
    expect(maxDR).toBeGreaterThan(1);   // cible élevée → DR max clairement > 1
    expect(r.sl).toBe(maxDR);           // DR forcé = MAXIMAL (dizaines de la cible)...
    expect(r.sl).not.toBe(1);           // ...et PAS le DR minimal (bug du dé 01 codé en dur en Fast DR)
    expect(r.roll).not.toBe(1);         // le dé forcé n'est pas 01 : c'est le plus haut valide
  });
});
