/**
 * Effet d'auteur `castSpell` (#98) : lancer scripté depuis un dialogue/trigger. EN COMBAT, route par
 * le flux d'incantation STANDARD (`castSpell`, combat/incantation) — même chemin que l'IA. HORS COMBAT, un
 * héros du groupe route par `incanterLeSort` (couture D, jet réel) ; un personnage de la scène à fiche
 * incante hébergé, sans bataille ouverte (`pnj-de-scene-prie.hors-store.test.ts`, #5166) ; un id qui ne
 * désigne ni l'un ni l'autre est refusé. `mode:'forcerLaReussite'` (arbitrage d'auteur) joue le Flow du
 * sort à DR = NI, sans jet, en combat comme hors combat.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { entreeDeRefus } from '../engine/journal';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('Effet castSpell (#98)', () => {
  describe('EN COMBAT', () => {
    function setup() {
      const wiz = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
      const ally = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 13 });
      banc.setState({ party: [wiz, ally] });
      banc.getState().lancerLaScene(testScene());
      banc.getState().lancerLeCombat('enc-mutants');
      banc.getState().fenetreValider('debutDuRound');
      const b = banc.getState().battle!;
      const W = b.combatants.find((c) => c.camp === 'groupe' && c.label === 'W')!;
      const A = b.combatants.find((c) => c.camp === 'groupe' && c.label === 'A')!;
      const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
      enemies.slice(1).forEach((e) => (e.dead = true));
      const E = enemies[0];
      W.pos = { x: 10, y: 10 }; A.pos = { x: 11, y: 10 }; E.pos = { x: 12, y: 10 };
      banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
      return { W, A, E };
    }

    it('route par le MÊME flux standard que `castSpell` direct (héros manuel → son étape s’ouvre, jet non résolu)', () => {
      const { W, A } = setup();
      applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: W.id } }, spell: { id: 'chute' }, target: { kind: 'entite', entityId: { id: A.id } } }]);
      const pc = incantationEnCours(banc.getState());
      expect(pc).not.toBeNull();
      expect(pc!.casterId).toBe(W.id);
      expect(pc!.targetId).toBe(A.id);
      expect(pc!.spellId).toBe('chute');
      expect(pc!.result).toBeNull(); // jet DIFFÉRÉ (modale influençable) — jamais un jet silencieux
    });

    it('lanceur introuvable → refus journalisé, aucune incantation', () => {
      const { A } = setup();
      const avant = banc.getState().journal.length;
      applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'inconnu' } }, spell: { id: 'chute' }, target: { kind: 'entite', entityId: { id: A.id } } }]);
      expect(incantationEnCours(banc.getState())).toBeNull();
      expect(banc.getState().journal.slice(avant)).toEqual([entreeDeRefus({ motif: 'lanceurAbsent', id: 'inconnu' })]);
    });

    it('lanceur ENNEMI (IA) : le jet est auto-roulé (son étape porte son résultat), comme un cast d’IA normal', () => {
      const { E, A } = setup();
      applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: E.id } }, spell: { id: 'chute' }, target: { kind: 'entite', entityId: { id: A.id } } }]);
      const pc = incantationEnCours(banc.getState());
      expect(pc).not.toBeNull();
      expect(pc!.casterId).toBe(E.id);
      expect(pc!.result).not.toBeNull(); // IA : `jetLancer('incantation')` auto-roulé (même branche que `castSpell` direct, combat/incantation)
    });

    it('mode "forcerLaReussite" EN COMBAT : applique les effets du sort SANS jet, aucune étape ouverte', () => {
      const { W, A } = setup();
      const before = A.wounds.current;
      poserLesBlessures(A, { ...A.wounds, current: Math.max(0, before - 3) });
      const wounded = banc.getState().battle!.combatants.find((c) => c.id === A.id)!.wounds.current;
      applyEffects(banc.getState, banc.setState, [
        { type: 'castSpell', caster: { kind: 'entite', entityId: { id: W.id } }, spell: { id: 'benediction-de-guerison' }, target: { kind: 'entite', entityId: { id: A.id } }, mode: 'forcerLaReussite' },
      ]);
      expect(incantationEnCours(banc.getState())).toBeNull();
      const after = banc.getState().battle!.combatants.find((c) => c.id === A.id)!;
      expect(after.wounds.current).toBe(wounded + 1); // « Bénédiction de Guérison » : +1 PB — appliqué directement (op `heal`)
    });
  });

  describe('HORS COMBAT (couture D)', () => {
    it('un héros du groupe route par `incanterLeSort` (jet réel, étape ouverte)', () => {
      const wiz = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
      banc.setState({ party: [wiz], battle: null, pendingCascade: null });
      applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: wiz.id } }, spell: { id: 'chute' } }]);
      const pc = incantationEnCours(banc.getState());
      expect(pc).not.toBeNull();
      expect(pc!.casterId).toBe(wiz.id);
      expect(pc!.targetId).toBe(wiz.id); // pas de cible fournie → le lanceur (soi)
    });

    it('un id qui ne désigne ni un acteur ni un personnage de la scène est refusé, sans bataille ouverte', () => {
      const wiz = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
      banc.setState({ party: [wiz], battle: null, pendingCascade: null, journal: [] });
      applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'pnj-rituel' } }, spell: { id: 'chute' } }]);
      expect(incantationEnCours(banc.getState())).toBeNull();
      expect(banc.getState().battle).toBeNull();
      expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'lanceurAbsent', id: 'pnj-rituel' })]);
    });

    it('mode "forcerLaReussite" HORS COMBAT : applique les effets du sort directement (aucune étape)', () => {
      const wiz = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
      const ally = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 13 });
      poserLesBlessures(ally, { ...ally.wounds, current: Math.max(0, ally.wounds.current - 3) });
      const before = ally.wounds.current;
      banc.setState({ party: [wiz, ally], battle: null, pendingCascade: null, journal: [] });
      applyEffects(banc.getState, banc.setState, [
        { type: 'castSpell', caster: { kind: 'entite', entityId: { id: wiz.id } }, spell: { id: 'benediction-de-guerison' }, target: { kind: 'entite', entityId: { id: ally.id } }, mode: 'forcerLaReussite' },
      ]);
      expect(incantationEnCours(banc.getState())).toBeNull();
      const after = banc.getState().party.find((h) => h.id === ally.id)!;
      expect(after.wounds.current).toBe(before + 1);
    });
  });

  it('sort introuvable → refus journalisé', () => {
    const wiz = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
    banc.setState({ party: [wiz], battle: null, pendingCascade: null, journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: wiz.id } }, spell: { id: 'inexistant' } }]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'sortAbsent', id: 'inexistant' })]);
  });
});
