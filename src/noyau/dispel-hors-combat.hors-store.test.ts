import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { avanceEtapeCascade, draineEtapes, soutienDe } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import { garanti } from '../lib/garanti';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const membre = (id: string): Combatant => garanti(banc.getState().party.find((c) => c.id === id), id, 'membre du groupe');
const etape = () => garanti(etapeDuGenre(banc.getState, 'dissipation'), 'dissipation', 'étape');
/** Jette l'étape courante à un DR de `dr` (le d100 posé `dr` dizaines sous la cible), puis la valide. */
const jeterAuDR = (dr: number) => avanceEtapeCascade(banc.getState, (e) => garanti(e.target, e.id, 'cible') - 10 * dr);

/** Dissipation HORS COMBAT (#461, LDB 46 l.163-165) : l'étape de groupe de la cascade, sans géométrie ni Round. */
describe('Dissipation permanente — hors combat (#461)', () => {
  const langue = { id: 'langue', spec: 'magick', characteristic: 'intelligence' as const, advances: 20 };
  const mk = (id: string, extra: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
    id, name: id, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [langue], talents: [{ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }],
    ...extra,
  }) as unknown as Combatant);
  const malediction = (ni: number, casterId: string) => [{ label: 'Malédiction', characteristic: 'agilite', bonus: -10, duration: { scale: 'rounds', left: 9 },
    spell: { spellId: 'malefice', ni, casterId, label: 'Maléfice' } }] as unknown as Combatant['activeEffects'];

  /** Deux lanceurs du même Domaine, sans `pos`, et un membre du groupe porteur d'un Sort durable. */
  function setup() {
    banc.setState({ party: [mk('mage'), mk('allie'), mk('cible', { talents: [], activeEffects: malediction(1, 'ennemi') })] });
  }

  it('l’allié du même Domaine, retenu, soutient sans géométrie (LDB 46 l.165)', () => {
    setup();
    banc.getState().dissiperLeSort('mage', 'malefice', 'ennemi');
    expect(etape().candidats?.map((c) => c.id)).toEqual(['mage', 'allie']);
    banc.getState().jetRegler('cascade', 'participants', ['mage', 'allie'], etape().id);
    expect(soutienDe(etape())).toBe(10);
    expect(etape().target).toBe(60 + 10); // Int 40 + 20 avances de Langue, + Soutien
  });

  it('le DR atteint le NI : le Sort permanent quitte le membre du groupe', () => {
    setup();
    banc.getState().dissiperLeSort('mage', 'malefice', 'ennemi');
    jeterAuDR(1);
    expect((membre('cible').activeEffects ?? []).some((e) => e.spell?.spellId === 'malefice')).toBe(false);
    expect(membre('mage').dispel).toBeUndefined();
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('à Altdorf, un DR de plus ; au 9 du dé, 1d10 à la place et une Imparfaite Majeure (EDO 21 l.25)', () => {
    const jouer = (de: number, phenomena: { id: string }[]) => {
      banc = ouvrirLeBanc();
      banc.setState({ battle: null, enSceneDepuis: 0, party: [mk('mage'), mk('cible', { talents: [], activeEffects: malediction(30, 'ennemi') })], scene: { ...emptyScene('s'), magie: { phenomena } } as never });
      banc.getState().dissiperLeSort('mage', 'malefice', 'ennemi');
      avanceEtapeCascade(banc.getState, () => de);
      if (de === 19 && phenomena.length) {
        lesDesA(7, 50, () => avanceEtapeCascade(banc.getState));
        avanceEtapeCascade(banc.getState); // le Test, revenu de son dé
      }
      return { total: membre('mage').dispel?.total ?? 0, imparfaite: (banc.getState().pendingCascade?.participants ?? []).some((e) => e.table?.tableId.includes('majeure')) };
    };
    const ALTDORF = [{ id: 'influence-d-altdorf' }];
    expect(jouer(18, ALTDORF)).toEqual({ total: jouer(18, []).total + 1, imparfaite: false });
    const [nu, neuf] = [jouer(19, []), jouer(19, ALTDORF)];
    expect([nu.imparfaite, neuf.imparfaite]).toEqual([false, true]);
    expect(neuf.total).toBe(nu.total + 7);
  });

  // Dissiper son PROPRE Sort (`VDM 10 l.186`), hors combat, mesuré OFF puis ON sur un jet de même DR.
  it('dissipe son propre Sort hors combat : +1 DR cumulé seulement sous `magie-vdm-incantation`', () => {
    const roundDR = (rule: boolean) => {
      banc.setState({ party: [mk('mage', { activeEffects: malediction(3, 'mage') })] });
      if (rule) reglerLaPartie('magie-vdm-incantation', true);
      try {
        banc.getState().dissiperLeSort('mage', 'malefice', 'mage');
        jeterAuDR(1);
        return membre('mage').dispel?.total;
      } finally {
        if (rule) retablirLaPartie('magie-vdm-incantation');
      }
    };
    expect(roundDR(false)).toBe(1); // LDB 46 l.157-165
    expect(roundDR(true)).toBe(2); // VDM 10 l.186
  });

  /** MUTATION : `[DISSIPATION_KIND]` rendu à son applier nu (`combat/registre.ts`), ou `subi` ôté de `etapeDeDissipation` : rouge. */
  it.each([['cible', 5, ['calme', 'langue'], false], ['cible', 97, ['calme', 'langue'], true], ['mage', 97, ['langue'], false]] as const)(
    'aux Vapeurs, le Sort que porte %s, Calme au dé %i : Tests %j, encore actif %s (VDM 75 l.211)', (porteur, calme, tests, actif) => {
      const vapeurs = { label: 'Vapeurs', characteristic: 'agilite', bonus: 0, duration: { scale: 'rounds', left: 9 },
        testDAgir: { test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } } as unknown as NonNullable<Combatant['activeEffects']>[number];
      const effets = (id: string) => (id === porteur ? malediction(1, 'ennemi') ?? [] : []);
      banc.setState({ party: [mk('mage', { activeEffects: [vapeurs, ...effets('mage')] }), mk('cible', { talents: [], activeEffects: effets('cible') })] });
      banc.getState().dissiperLeSort('mage', 'malefice', 'ennemi');
      const jouees = draineEtapes(banc.getState, 6, (e) => (e.teste?.skill?.id === 'calme' ? calme : garanti(e.target, e.id, 'cible') - 10));
      expect([jouees.map((e) => e.teste?.skill?.id).sort(), membre(porteur).activeEffects?.some((e) => e.spell?.spellId === 'malefice') ?? false]).toEqual([tests, actif]);
    });

  it('sans la compétence Langue (Magick) : aucune étape', () => {
    banc.setState({ party: [mk('mage', { skills: [] }), mk('cible', { talents: [], activeEffects: malediction(1, 'ennemi') })] });
    banc.getState().dissiperLeSort('mage', 'malefice', 'ennemi');
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('aucun sort dissipable ne matche : aucune étape', () => {
    setup();
    banc.getState().dissiperLeSort('mage', 'introuvable', 'ennemi');
    expect(banc.getState().pendingCascade).toBeNull();
  });
});
