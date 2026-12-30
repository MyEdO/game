/**
 * #337 — filage FINAL de la Magie des mers (MDG 11 l.7-15) : le moteur pur (`resolveCasting`,
 * `evaluateCasting`) sait déjà tout (`domainAttributes.test.ts`) ; ici on vérifie le CÂBLAGE côté state — `seaMagicContext` (`combatOrParty.ts`) fournit `{ atSea, wind }`
 * à l'Incantation (`jetLancer('incantation')`) et à l'étape de Focalisation de la cascade (`etapeDeFocalisation`), dont
 * le doublement de Ghyran et l'exception Harmonisation aethyrique de Vie.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { extendedTestStep } from '../engine/paliersDeTest';
import { getTestPolicy } from '../engine/testPolicy';
import { draineEtLit } from './cascade.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import type { Combatant } from '../engine/types';
import { entreeDeRefus } from '../engine/journal';
import { applyCounterspellOutcome } from './combat/contreSort';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function wizard(domainId: string): Combatant {
  const w = herosDeScenario(idsDeTest, 'sorcier');
  w.skills = (w.skills as Combatant['skills']).filter((s) => s.id !== 'langue' && s.id !== 'focalisation');
  w.skills.push({ id: 'langue', spec: 'magick', advances: 30 } as never);
  w.skills.push({ id: 'focalisation', spec: domainId, advances: 30 } as never);
  w.characteristics = { ...w.characteristics, intelligence: 80, 'force-mentale': 80 };
  w.talents = w.talents.filter((t) => t.talentId !== 'harmonisation-aethyrique');
  return w;
}

function freshCastState(w: Combatant, travelPlan: unknown = null): void {
  banc.setState({
    battle: null, party: [w], journal: [], pendingCascade: null,
    travelPlan: travelPlan as never, vessel: null,
  });
}

describe('#337 — Magie des mers, filage state (seaMagicContext)', () => {
  describe('Cieux (Azyr, MDG 11 l.13) — resolveCasting via jetLancer@cascade : le DR bouge selon le vent', () => {
    const spellId = 'arc-de-t-essla'; // Domaine Cieux

    function castSl(w: Combatant, travelPlan: unknown): number {
      freshCastState(w, travelPlan);
      banc.getState().ensemencerLeTirage(21);
      banc.setState({ ...incantationPosee({ casterId: w.id, targetId: w.id, spellId, missile: false, result: null }) });
      jeterLIncantation(banc.getState());
      return incantationEnCours(banc.getState())!.result!.sl;
    }

    it('hors mer (travelPlan=null) : comportement STRICTEMENT inchangé (pas de modificateur)', () => {
      const w = wizard('cieux');
      const baseline = castSl(w, null);
      const again = castSl(w, null);
      expect(again).toBe(baseline); // déterministe, aucune dérive
    });

    it('en mer, Violente tempête : +1 DR sur le Test d\'Incantation', () => {
      const w = wizard('cieux');
      const baseline = castSl(w, null);
      const storm = castSl(w, { mode: 'mer', sea: { weather: { vent: 'violente-tempete' } } });
      expect(storm).toBe(baseline + 1);
    });

    it('en mer, Calme plat : -1 DR sur le Test d\'Incantation', () => {
      const w = wizard('cieux');
      const baseline = castSl(w, null);
      const calm = castSl(w, { mode: 'mer', sea: { weather: { vent: 'calme-plat' } } });
      expect(calm).toBe(baseline - 1);
    });

    it('un navire de campagne possédé (vessel non-null) mais SANS voyage maritime ET SANS combat d\'abordage : pas atSea (régression)', () => {
      const w = wizard('cieux');
      freshCastState(w, null);
      banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() } as never });
      banc.getState().ensemencerLeTirage(21);
      banc.setState({ ...incantationPosee({ casterId: w.id, targetId: w.id, spellId, missile: false, result: null }) });
      jeterLIncantation(banc.getState());
      const withVesselOnly = incantationEnCours(banc.getState())!.result!.sl;
      const baseline = castSl(w, null);
      expect(withVesselOnly).toBe(baseline);
    });
  });

  describe('Cieux (Azyr, MDG 11 l.13) — resolveMagicMissile via jetLancer@cascade (#337, dernier reliquat) : le DR bouge selon le vent', () => {
    const spellId = 'arc-de-t-essla'; // Domaine Cieux, Projectile magique (LDB 46 l.104 : le Projectile EST le Test d'Incantation)

    function missileSl(w: Combatant, travelPlan: unknown): number {
      freshCastState(w, travelPlan);
      banc.getState().ensemencerLeTirage(21);
      banc.setState({ ...incantationPosee({ casterId: w.id, targetId: w.id, spellId, missile: true, result: null }) });
      jeterLIncantation(banc.getState());
      return incantationEnCours(banc.getState())!.result!.sl;
    }

    it('hors mer (travelPlan=null) : comportement STRICTEMENT inchangé (pas de modificateur)', () => {
      const w = wizard('cieux');
      const baseline = missileSl(w, null);
      const again = missileSl(w, null);
      expect(again).toBe(baseline);
    });

    it('en mer, Violente tempête : +1 DR sur le Test d\'Incantation du Projectile', () => {
      const w = wizard('cieux');
      const baseline = missileSl(w, null);
      const storm = missileSl(w, { mode: 'mer', sea: { weather: { vent: 'violente-tempete' } } });
      expect(storm).toBe(baseline + 1);
    });

    it('en mer, Calme plat : -1 DR sur le Test d\'Incantation du Projectile', () => {
      const w = wizard('cieux');
      const baseline = missileSl(w, null);
      const calm = missileSl(w, { mode: 'mer', sea: { weather: { vent: 'calme-plat' } } });
      expect(calm).toBe(baseline - 1);
    });
  });

  describe('Cieux (Azyr, MDG 11 l.13) — le jet re-dérivé garde le vent', () => {
    const spellId = 'arc-de-t-essla';
    const vent = (v: string) => ({ mode: 'mer', sea: { weather: { vent: v } } });

    it('un raté changé en réussite par la Résilience gagne le DR du vent de Violente tempête (LDB 17 l.68)', () => {
      const force = (travelPlan: unknown) => {
        const w = wizard('cieux');
        freshCastState(w, travelPlan);
        banc.setState({ ...incantationPosee({ casterId: w.id, targetId: w.id, spellId, missile: false, result: null }) });
        imposerLesD100(98);
        jeterLIncantation(banc.getState());
        vi.restoreAllMocks();
        const rate = incantationEnCours(banc.getState())!.result!;
        expect(rate.cast).toBe(false);
        banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
        const { cast, sl, roll } = incantationEnCours(banc.getState())!.result!;
        return { cast, sl, roll };
      };
      const [calme, tempete] = [force(null), force(vent('violente-tempete'))];
      expect([calme.cast, tempete.cast, tempete.roll]).toEqual([true, true, calme.roll]);
      expect(tempete.sl).toBe(calme.sl + 1);
    });

    it('un Contre-sort raté laisse au Sort le DR net du lanceur, le vent compté une fois (LDB 46 l.186)', () => {
      const apres = (travelPlan: unknown) => {
        const w = { ...wizard('cieux'), pos: { x: 1, y: 1 } };
        const contre = combattantDeTest({ id: 'contre', label: 'Contre', camp: 'ennemis', pos: { x: 3, y: 1 } });
        freshCastState(w, travelPlan);
        banc.setState({
          battle: { combatants: [w, contre], order: [w.id, contre.id], turn: 0, round: 1, acted: false, log: [] } as never,
          ...incantationPosee({ casterId: w.id, targetId: contre.id, spellId, missile: false, result: null }),
        });
        imposerLesD100(21);
        jeterLIncantation(banc.getState());
        vi.restoreAllMocks();
        const avant = incantationEnCours(banc.getState())!.result!;
        applyCounterspellOutcome(banc.getState, banc.setState, contre, { dispelled: false, drDuSort: avant.sl - 2, counter: {} as never, log: entreeDeRefus({ motif: 'horsDesPlaces' }) });
        return [avant.sl, incantationEnCours(banc.getState())!.result!.sl];
      };
      const [[a, b], [c, d]] = [apres(null), apres(vent('violente-tempete'))];
      expect([b, c, d]).toEqual([a - 2, a + 1, a - 1]);
    });
  });

  describe('Vie (Ghyran, MDG 11 l.15) — l’étape de Focalisation en mer', () => {
    /** Sort d'Arcane de Vie de la fixture, à NI 7. */
    const SORT_DE_VIE = 'sort-de-vie-de-la-fixture';
    const NI = 7;
    const catalogueDeVie = (regles: Parameters<typeof catalogueDuBanc>[0] = {}) => {
      const base = livreDe(catalogueDuBanc(regles));
      return catalogueDeTest({ ...base, 'spells.json': [...(base['spells.json'] ?? []), {
        id: SORT_DE_VIE, type: 'spells', label: 'Sort de Vie', ecole: 'Magie des Arcanes', subType: 'Vie', famille: 'arcane', domain: { id: 'vie' },
        cn: NI, range: { kind: 'self' }, target: { kind: 'self' }, duration: null, desc: 'Texte.', source: { book: 'livre-de-base', page: 1 },
      }] as never });
    };
    const CAT = catalogueDeVie();
    /** Réserve de malepierre comptée en NI (VDM 10 l.165). */
    const CAT_VDM = catalogueDeVie({ 'magie-vdm-incantation': true });
    /** Valeur de Focalisation du lanceur de la fixture : FM 40 + 10 Augmentations, Test Intermédiaire. */
    const VALEUR = 50;
    const lanceurDeVie = (talents: Combatant['talents'] = [], items: Combatant['items'] = []): Combatant => combattantDeTest({
      id: 'jade', label: 'Jade', camp: 'groupe', characteristics: { 'force-mentale': 40 }, spells: [SORT_DE_VIE], talents, items,
      skills: [{ id: 'focalisation', spec: 'vie', characteristic: 'force-mentale', advances: 10 }],
    });
    const etape = (b: Banc) => b.getState().pendingCascade?.participants.find((st) => st.kind === 'focalisation');
    const lanceurApres = (b: Banc) => b.getState().party.find((c) => c.id === 'jade')!;

    /** Un Round de Focalisation du lanceur, hors combat, en mer ou non : son dé `de` tombe au naturel (`naturel`) ou est
     *  saisi après le jet (`jetImposerLeResultat`). Rend le DR cumulé et la réserve de malepierre après la validation. */
    function roundAuDe(de: number, voie: 'naturel' | 'saisi', travelPlan: unknown, items: Combatant['items'] = [], catalogue = CAT): { dr: number | undefined; reserve: unknown } {
      const b = ouvrirLeBanc({ catalogue, desFixes: true });
      b.setState({ party: [lanceurDeVie([], structuredClone(items))], travelPlan: travelPlan as never, vessel: null });
      b.getState().focaliserLeSort('jade', SORT_DE_VIE);
      const id = etape(b)!.id;
      if (voie === 'naturel') imposerLesD100(de);
      b.getState().jetLancer('cascade', id);
      vi.restoreAllMocks();
      if (voie === 'saisi') b.getState().jetImposerLeResultat('cascade', de, id);
      b.getState().jetValider('cascade');
      const l = lanceurApres(b);
      return { dr: l.focus?.dr, reserve: l.items?.[0]?.niReserve };
    }

    it('en mer, les DR du Round sont doublés, au dé naturel comme au dé saisi (MDG 11 l.15 ; LDB 12 l.174)', () => {
      const cible = cibleDuTest(VALEUR, 'intermediaire');
      for (const de of [1, 10, 20]) {
        const { success, sl, isDouble } = evaluateTest(de, cible);
        const attendu = extendedTestStep(0, { success, sl: success ? 2 * sl : sl, isDouble }, NI, getTestPolicy(CAT)).total;
        expect([roundAuDe(de, 'naturel', { mode: 'mer' }).dr, roundAuDe(de, 'saisi', { mode: 'mer' }).dr], `dé ${de}`).toEqual([attendu, attendu]);
      }
    });

    it('en mer avec malepierre, le dé saisi rend le DR et la réserve du dé naturel (MDG 11 l.15 ; LDB 46 l.176 ; VDM 10 l.165)', () => {
      const pierre = [{ uid: 'pierre-de-la-fixture', label: 'Pierre de la fixture', qualities: [], niPerGram: 30 }] as never;
      for (const de of [1, 10, 20]) {
        const naturel = roundAuDe(de, 'naturel', { mode: 'mer' }, pierre, CAT_VDM);
        expect(naturel.reserve, `dé ${de} : la malepierre est entamée`).toBeLessThan(30);
        expect(roundAuDe(de, 'saisi', { mode: 'mer' }, pierre, CAT_VDM), `dé ${de}`).toEqual(naturel);
      }
    });

    /** Une Focalisation Critique (dé 33, un double réussi, LDB 46 l.139) du lanceur, puis la cascade jouée jusqu'au bout :
     *  ce que le joueur a lu. Les dés du contrecoup sont posés par la graine. */
    function focalisationCritique(talents: Combatant['talents'], travelPlan: unknown): string {
      const b = ouvrirLeBanc({ catalogue: CAT, desFixes: true });
      b.getState().ensemencerLeTirage(21);
      b.setState({ party: [lanceurDeVie(talents)], travelPlan: travelPlan as never, vessel: null, journal: [] });
      b.getState().focaliserLeSort('jade', SORT_DE_VIE);
      const id = etape(b)!.id;
      b.getState().jetLancer('cascade', id);
      b.getState().jetImposerLeResultat('cascade', 33, id);
      expect(etape(b)?.result).toMatchObject({ roll: 33, success: true });
      return draineEtLit(b.getState, texteRedige).join('\n');
    }
    const HARMONISATION = [{ talentId: 'harmonisation-aethyrique', times: 1 }];

    it('SANS Harmonisation, en mer : Focalisation Critique de Vie → Imparfaite MAJEURE (au lieu de Mineure)', () => {
      const j = focalisationCritique([], { mode: 'mer' });
      expect(j).toMatch(/Incantation Imparfaite Majeure/);
      expect(j).not.toMatch(/Incantation Imparfaite Mineure/);
    });

    it('SANS Harmonisation, HORS mer : Focalisation Critique de Vie → Imparfaite Mineure (LDB 46 l.139)', () => {
      const j = focalisationCritique([], null);
      expect(j).toMatch(/Incantation Imparfaite Mineure/);
      expect(j).not.toMatch(/Incantation Imparfaite Majeure/);
    });

    it('AVEC Harmonisation aethyrique, en mer : lance quand même sur le tableau des MINEURES (MDG 11 l.15)', () => {
      expect(focalisationCritique(HARMONISATION, { mode: 'mer' })).toMatch(/Incantation Imparfaite Mineure/);
    });
  });
});
