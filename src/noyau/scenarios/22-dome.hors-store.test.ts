import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { donnerUnTourNeuf } from '../combatDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { scenario } from '../../scenes/test-scenarios/22-dome';
import { applyAttackResult } from '../combat/toucheDuCoup';
import { runEnemyAI } from '../combat/tourDeLIA';
import { applyCast } from '../combat/resolutionDuSort';
import { findSpellById } from '../../data';
import type { CastResult } from '../../engine/magic';
import { seedBattleRng } from '../../noyau/battleRng';
import { draineEtLit } from '../../noyau/cascade.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import type { AttackResult } from '../../engine/modeDeCombat';
import { texteRedige } from '../../hote/journal.testkit';
import { MAIN_RENDUE } from '../effets/marche';
import { TOUCHE_DE_TEST } from '../../engine/journal.testkit';
import { drFixe } from '../../engine/tests.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { naitreLaTouche } from '../../engine/modeDeCombat';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const scenarioConstruit = scenario.construire(idsDeTest, CAT);

/**
 * DÔME (`LDB 47 l.408`) : preuve LIVE sur la scène RÉELLE du scénario — le sort du CATALOGUE (ses ops,
 * son Indice en donnée) pose l'aura, et c'est le vrai chemin de touche (`applyAttackResult`) qui décide.
 * Un TIR venu du dehors ouvre la sauvegarde ; le MÊME coup en MÊLÉE n'en ouvre aucune.
 */

const tir = (): AttackResult => (naitreLaTouche({
  attackerRoll: 30, netSL: 3, location: 'corps', damage: 6, woundsLost: 4,
  critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee'));

const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 30, qualities: [] } as unknown as Weapon;
const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] } as unknown as Weapon;

/** Ouvre le combat du scénario et POSE le Dôme par les ops du sort CURÉ (jamais une aura à la main). */
function startDome(): { sorciere: Combatant; protegee: Combatant; archer: Combatant; orc: Combatant } {
  banc.setState({ battle: null, party: scenario.construire(idsDeTest, banc.getState().catalogue).party });
  banc.getState().lancerLaScene(scenarioConstruit.scene);
  banc.getState().lancerLeCombat('enc-dome');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const sorciere = b.combatants.find((c) => c.id === 'sorciere')!;
  const protegee = b.combatants.find((c) => c.id === 'protegee')!;
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  // Le Dôme est lancé par le VRAI chemin (`applyCast`) : c'est lui qui résout la ZdE de la ligne
  // « Cible » et la confie aux ops. Rien n'est recopié ici, ni zone ni Indice.
  const dome = findSpellById('dome')!;
  const ok: CastResult = { cast: true, roll: 30, target: 70, sl: drFixe(0), isCritical: false, isFumble: false };
  applyCast(banc.getState, banc.setState, PASSE, sorciere, [sorciere], dome as never, ok, false);
  return { sorciere, protegee, archer: enemies[0], orc: enemies[1] };
}

describe('Dôme — la sauvegarde qu’une zone OCTROIE (LDB 47 l.408)', () => {
  beforeEach(() => { seedBattleRng(1); });

  it('le sort pose une aura dont l’Indice vient de la DONNÉE, et sa ZdE est un DIAMÈTRE (LDB 47 l.28)', () => {
    const { sorciere } = startDome();
    const aura = (sorciere.activeEffects ?? []).find((e) => e.domeWard)!.domeWard!;
    expect(aura.ward, 'le Trait octroyé voyage avec l’aura').toEqual({ id: 'protection', value: 6 });
    // La ligne « Cible » du sort donne un DIAMÈTRE de (Bonus de FM) mètres : le rayon en vaut la moitié.
    const bfm = Math.floor(sorciere.characteristics['force-mentale'] / 10);
    expect(aura.radiusM, 'rayon = diamètre / 2').toBe(bfm / 2);
  });

  it('le TIREUR agit d’abord en TIRANT (sinon la condition « de l’extérieur » ne se produit jamais)', () => {
    const { archer } = startDome();
    expect(archer.weapons?.some((w) => w.type === 'distance'), 'l’arc vient de la DONNÉE du scénario').toBe(true);
    const b = banc.getState().battle!;
    const avant = b.log.length;
    donnerUnTourNeuf(banc, archer.id);
    runEnemyAI(banc.getState, banc.setState, archer.id);
    banc.reprendreLesEnAttente();
    const lignes = banc.getState().battle!.log.slice(avant);
    expect(lignes.some((l) => l.kind === 'tir'), `premier acte du tireur : ${lignes.map((l) => texteRedige(l.entree)).join(' | ')}`).toBe(true);
  });

  it('TIR de l’extérieur sur la protégée : la sauvegarde s’ouvre À LA PORTE et nomme le Trait', () => {
    const { protegee, archer } = startDome();
    const avant = protegee.wounds.current;
    let sauve = false;
    // Le dé peut rater : on rejoue jusqu'à voir la sauvegarde tomber — c'est SA ligne qu'on vient lire.
    for (let i = 0; i < 40 && !sauve; i++) {
      poserLesBlessures(protegee, { ...protegee.wounds, current: avant });
      // Depuis #1508 le coup est SUSPENDU sur l'étape de dé : c'est la fenêtre qui jette le 1d10.
      const suspendu = applyAttackResult(banc.getState, banc.setState, archer, protegee, arc, tir(), { suite: { passe: PASSE } });
      expect(suspendu, 'le coup doit être suspendu sur sa sauvegarde, jamais résolu en silence').toBe(MAIN_RENDUE);
      sauve = draineEtLit(banc.getState, texteRedige).some((x) => /^\d+ ≥ Protection \(6\+\) du Dôme$/.test(x));
    }
    expect(sauve, 'aucune sauvegarde du Dôme en 40 tirs : elle ne s’ouvre pas').toBe(true);
  });

  it('CHAQUE coup reçu sous le dôme écrit SA sauvegarde — réussie OU ratée, jamais rien', () => {
    // Le défaut vécu : la ratée ne s'écrivait pas, et le joueur voyait ses Blessures tomber sous sa
    // propre protection sans une ligne pour l'expliquer.
    const { protegee, archer } = startDome();
    for (let i = 0; i < 20; i++) {
      poserLesBlessures(protegee, { ...protegee.wounds, current: 30 });
      applyAttackResult(banc.getState, banc.setState, archer, protegee, arc, tir(), { suite: { passe: PASSE } });
      const lignes = draineEtLit(banc.getState, texteRedige);
      expect(
        lignes.filter((x) => /^\d+ [≥<] Protection \(6\+\) du Dôme$/.test(x)),
        `tir ${i + 1} — une ligne de sauvegarde et une seule : ${lignes.join(' | ')}`,
      ).toHaveLength(1);
    }
  });

  it('MÊLÉE sous la voûte : « magiques ou à distance » — aucune sauvegarde ne répond', () => {
    const { protegee, orc } = startDome();
    const lues: string[] = [];
    for (let i = 0; i < 40; i++) {
      poserLesBlessures(protegee, { ...protegee.wounds, current: 20 });
      const suspendu = applyAttackResult(banc.getState, banc.setState, orc, protegee, epee, tir(), { suite: { passe: PASSE } });
      expect(suspendu, 'aucune étape de sauvegarde ne s’ouvre en mêlée sous la voûte').toBeUndefined();
      lues.push(...draineEtLit(banc.getState, texteRedige));
    }
    expect(
      [...banc.getState().battle!.log.map((l) => texteRedige(l.entree)), ...lues].some((x) => x.includes('du Dôme')),
      'le dôme ne couvre pas le corps à corps',
    ).toBe(false);
  });
});
