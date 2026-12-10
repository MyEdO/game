/**
 * LOT 6 — point A : PARITÉ Contre-sort sur une ZdE ENNEMIE (LDB 46 l.154-162).
 *
 * Une ZdE d'un lanceur IA (`case 'castArea'`) cède la main au Contre-sort comme le missile, au « Valider » de son
 * hôte (`contreSortAttendu`). La RÉSOLUTION passe par l'hôte qui reprend, commun à l'IA et à la zone (`jetValider('incantation')`) :
 *  - les candidats passent → `jetValider('incantation')` POSE la zone sur le centre auto-choisi (`zone.autoCenter`, l'équivalent
 *    du curseur souris d'un héros) parce que le lanceur est `aiDriven` — exactement comme le héros manuel
 *    pose au clic ;
 *  - DISSIPATION → `jetValider('incantation')` ne pose RIEN (zone non posée), pending fermé proprement (pas de soft-lock).
 *
 * On vérifie aussi l'invariant de SYMÉTRIE : un héros MANUEL passé par `jetValider('incantation')` sur une ZdE non posée
 * RESTE en pose (attend le clic réel) — `jetValider('incantation')` n'auto-pose QUE pour un lanceur `aiDriven`.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { spawnEnemy } from './monde/spawn';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import type { Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { openCastCascade } from './combatFlow';
import { texteDe } from '../engine/journal.testkit';
import { PROJECTILE_DE_ZONE, poserLesSorts } from './sortDeTest.testkit';

poserLesSorts(PROJECTILE_DE_ZONE);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('ZdE ennemie — fenêtre de Contre-sort (parité missile, chemin PARTAGÉ jetValider@incantation)', () => {
  beforeEach(() => {
    banc.getState().ensemencerLeTirage(17);
  });

  /** Un héros LANCEUR (Langue (Magick)) capable de Dissiper, posé en (x,y). */
  function dispeller(x: number, y: number, id: string): Combatant {
    const h = herosDeScenario(idsDeTest, 'sorcier');
    h.id = id; h.label = id; h.pos = { x, y };
    h.wounds = blessuresDeBase(99, 99, h);
    const sk = h.skills.find((s) => s.id === 'langue');
    if (sk) sk.advances = Math.max(sk.advances, 30);
    else h.skills.push({ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 } as never);
    h.spells = ['flechette', ...(h.spells ?? [])];
    return h;
  }

  /** Un sort de ZdE FIGÉ dans pendingCast (zone NON posée + autoCenter) — état EXACT que `case 'castArea'`
   *  produit juste avant la fenêtre de Contre-sort (jet réussi, centre auto-choisi mémorisé). */
  const okCast = () => ({ cast: true, roll: 11, target: 80, sl: 4, isCritical: false, isFumble: false });

  function setupZoneAwaitingCounter() {
    const e = spawnEnemy({ ref: 'humain' }, 'caster', { x: 5, y: 5 });
    e.kind = 'ennemi';
    e.characteristics.intelligence = 60; e.characteristics['force-mentale'] = 60;
    e.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 } as never];
    const spell = PROJECTILE_DE_ZONE; // Projectile magique à ZdE
    e.spells = [spell.id];
    const h1 = dispeller(8, 8, 'h1');
    const h2 = dispeller(9, 8, 'h2'); // collés → un centre couvre les deux
    const battle = {
      combatants: [e, h1, h2], order: ['caster', 'h1', 'h2'], baseOrder: ['caster', 'h1', 'h2'],
      turn: 0, round: 1, action: 'incantation', selectedSpellId: spell.id, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never;
    const scene = { id: 's', dimensions: { w: 20, h: 20 }, layers: [{ z: 0, tiles: [] }], entities: [], dialogues: [], triggers: [], encounters: [] } as never;
    banc.setState({ battle, scene, party: [] });
    // Pose l'état figé : zone non posée + centre auto-choisi sur le paquet (8,8).
    banc.setState({
      pendingCast: {
        casterId: 'caster', targetId: 'caster', spellId: spell.id, missile: true,
        result: okCast() as never,
        zone: { center: null, autoCenter: { x: 8, y: 8 } },
      } as never,
    });
    return { e, h1, h2 };
  }

  it('les candidats passent → l’hôte qui reprend POSE la zone sur autoCenter (caster aiDriven, pas de soft-lock, pas de mono-cible)', () => {
    const { e } = setupZoneAwaitingCounter();
    openCastCascade(banc.getState, banc.setState, e);
    banc.getState().jetValider('incantation'); // cède la main : h1 et h2 déclarent
    for (let k = 0; k < 2; k++) {
      const p = banc.getState().pendingCascade!;
      expect(p.participants[p.cursor].kind).toBe('declaration-de-contre-sort');
      banc.getState().jetRegler('cascade', 'choix', 'passer', p.participants[p.cursor].id);
      banc.getState().jetValider('cascade');
    }
    banc.getState().jetValider('incantation'); // l'hôte qui reprend pose la zone sur (8,8)
    expect(banc.getState().pendingCast).toBeNull(); // pending fermé (zone posée → pas de soft-lock)
    const hp = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!.wounds;
    expect(hp('h1').current).toBeLessThan(hp('h1').max); // dans le rayon → touché par la zone
    expect(hp('h2').current).toBeLessThan(hp('h2').max);
  });

  it('le refus de la pose automatique de l’ennemi reste au journal après la déclaration d’un invité', () => {
    const { e, h1, h2 } = setupZoneAwaitingCounter();
    e.characteristics['force-mentale'] = 2;
    h2.dispelledThisRound = true;
    banc.setState({ journal: [], net: { ...initialNet(), mode: 'hote', ownership: { [h1.id]: 1 }, slots: [1, 0, 0, 0] } });
    openCastCascade(banc.getState, banc.setState, e);
    banc.getState().jetValider('incantation');
    const refus = vi.fn();
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'jetAnnuler', ['cascade'], refus), 'l’invité passe').toBe('appliquee');
    banc.getState().jetValider('incantation');
    expect(banc.getState().journal.map((e) => texteDe(e))).toContainEqual(expect.stringMatching(new RegExp(`^${PROJECTILE_DE_ZONE.label} : zone hors de portée`)));
    expect(refus).not.toHaveBeenCalled();
  });

  it('DISSIPATION (Contre-sort gagnant) → jetValider@incantation NE POSE RIEN, pending fermé proprement (pas de soft-lock)', () => {
    const { e, h1, h2 } = setupZoneAwaitingCounter();
    h1.resilience = 1;
    openCastCascade(banc.getState, banc.setState, e);
    banc.getState().jetValider('incantation'); // cède la main : h1 contre seul, h2 passe
    for (const choix of ['solo', 'passer']) {
      const p = banc.getState().pendingCascade!;
      banc.getState().jetRegler('cascade', 'choix', choix, p.participants[p.cursor].id);
      banc.getState().jetValider('cascade');
    }
    banc.getState().jetForcerLaReussite('cascadeEnBande', h1.id);
    const hpBefore = banc.getState().battle!.combatants.find((c) => c.id === h2.id)!.wounds.current;
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCast!.result, 'prémisse : le Contre-sort dissipe').toMatchObject({ dispelled: true });
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCast).toBeNull(); // fermé proprement même dissipé (pas de soft-lock)
    // Sort dissipé → aucune zone appliquée : les cibles du paquet sont INTACTES.
    expect(banc.getState().battle!.combatants.find((c) => c.id === h1.id)!.wounds.current).toBe(99);
    expect(banc.getState().battle!.combatants.find((c) => c.id === h2.id)!.wounds.current).toBe(hpBefore);
  });

  it('ZdE IA SANS candidat (jetValider@incantation direct) → la zone se pose toute seule sur autoCenter (le paquet est touché)', () => {
    const { h1, h2 } = setupZoneAwaitingCounter();
    h1.dispelledThisRound = true; h2.dispelledThisRound = true; // essais du Round consommés : aucun Contre-sort dû
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCast).toBeNull(); // posé → pending fermé
    const hp = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!.wounds;
    expect(hp('h1').current).toBeLessThan(hp('h1').max);
    expect(hp('h2').current).toBeLessThan(hp('h2').max);
  });

  it('SYMÉTRIE — héros MANUEL : jetValider@incantation sur une ZdE non posée RESTE en pose (attend le clic, PAS d\'auto-pose)', () => {
    const spell = PROJECTILE_DE_ZONE;
    const w = dispeller(2, 2, 'wiz'); // héros lanceur (kind hero → non aiDriven en cadence manuelle)
    w.spells = [spell.id, ...(w.spells ?? [])];
    const t1 = spawnEnemy({ ref: 'humain' }, 't1', { x: 8, y: 8 });
    const battle = {
      combatants: [w, t1], order: [w.id, 't1'], baseOrder: [w.id, 't1'],
      turn: 0, round: 1, action: 'incantation', selectedSpellId: spell.id, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never;
    const scene = { id: 's', dimensions: { w: 20, h: 20 }, layers: [{ z: 0, tiles: [] }], entities: [], dialogues: [], triggers: [], encounters: [] } as never;
    banc.setState({ battle, scene, party: [] });
    banc.setState({
      pendingCast: {
        casterId: w.id, targetId: w.id, spellId: spell.id, missile: true,
        result: okCast() as never,
        zone: { center: null }, // PAS d'autoCenter (pose joueur)
      } as never,
    });
    banc.getState().jetValider('incantation'); // héros manuel → passe EN POSE, n'applique rien
    const pc = banc.getState().pendingCast;
    expect(pc).not.toBeNull(); // pending vivant (attend le clic réel)
    expect(pc!.zone!.placing).toBe(true); // gabarit qui suit le curseur
    expect(pc!.zone!.center).toBeNull(); // zone non posée à ce stade
    // La cible n'a RIEN reçu (aucune application avant la pose).
    expect(banc.getState().battle!.combatants.find((c) => c.id === 't1')!.wounds.current)
      .toBe(banc.getState().battle!.combatants.find((c) => c.id === 't1')!.wounds.max);
  });
});
