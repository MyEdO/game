import { jouerLesFenetresDuPiloteIA } from './cascade';
import { deAuDR } from './cascade.testkit';
import { setEngaged } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { mouvementDeMarche } from './mount';
import { sceneMetresPerTile } from '../geometry/grid';
import type { Combatant } from '../engine/types';
import { nomDe } from '../engine/nom';
import type { CascadeStep } from './pendings/cascade';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** L'étape du Test de Course (`ouvrirLaCourse`), son jet, ses influences et son applier. LDB 15 l.41 */
describe('Course (Courir) : étape du Test de Course', () => {
  function setup(prep?: (hero: Combatant) => void) {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    prep?.(hero);
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    H.pos = { x: 10, y: 10 };
    H.engagedWith = [];
    const turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b, turn, acted: false, movementUsed: 0 }, pendingCascade: null });
    return { H };
  }
  const course = (): CascadeStep | undefined => banc.getState().pendingCascade?.participants.find((e) => e.kind === 'course');
  const metresEnCases = (m: number) => Math.floor(m / sceneMetresPerTile(banc.getState().scene));

  it('le pilote IA ne joue pas la Course laissée à un héros en cadence manuelle', () => {
    banc = ouvrirLeBanc({ cadence: 'manuel' });
    const { H } = setup();
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    const avant = course();
    expect(avant).toMatchObject({ actorId: H.id, result: null });
    jouerLesFenetresDuPiloteIA(banc.getState);
    banc.reprendreTout();
    expect(course()).toBe(avant);
    expect(banc.getState().battle!.acted).toBe(false);
  });

  it('en Rapide, le joueur choisit la destination et la cadence résout le jet de Course', () => {
    banc = ouvrirLeBanc({ cadence: 'rapide' });
    const { H } = setup();
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    banc.reprendreTout();
    expect(course()).toBeUndefined();
    const b = banc.getState().battle!;
    expect(b.acted).toBe(true);
    expect(b.combatants.find(c => c.id === H.id)!.pos!.x).toBeGreaterThan(10);
  });

  it('valider avant le jet : l’étape reste ouverte, personne ne court', () => {
    const { H } = setup();
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    banc.getState().jetValider('cascade');
    const st = banc.getState();
    expect(course(), 'l’étape reste ouverte').toMatchObject({ actorId: H.id, result: null });
    expect(st.battle!.acted).toBe(false);
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual({ x: 10, y: 10 });
  });

  it('ouvrirLaCourse(dest) ouvre l’étape ; le jet validé court vers la destination et prend l’Action', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H } = setup();
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    const st0 = course()!;
    expect(st0).toMatchObject({ actorId: H.id, result: null });
    expect((st0.meta!.chemin as string[]).slice(-1)[0], 'le chemin mène à la destination').toBe('16,10');
    banc.getState().jetLancer('cascade', st0.id);
    expect(course()!.result, 'le jet est lancé').toBeTruthy();
    banc.getState().jetValider('cascade');
    const st = banc.getState();
    expect(st.pendingCascade).toBeNull();
    expect(st.battle!.acted).toBe(true);
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.pos).not.toEqual({ x: 10, y: 10 });
    expect(st.battle!.movementUsed).toBeGreaterThan(0);
  });

  // LDB 15 l.41
  it('M4, DR −2 : 14 m de Course en plus des 8 m de la Marche', () => {
    const { H } = setup();
    expect(mouvementDeMarche(banc.getState().battle!, H), 'précondition : Mouvement 4').toBe(4);
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    const st0 = course()!;
    banc.getState().jetLancer('cascade', st0.id);
    banc.getState().jetImposerLeResultat('cascade', deAuDR(st0, -2), st0.id);
    expect(course()!.result!.sl, 'précondition : DR −2').toBe(-2);
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.runBudget).toBe(metresEnCases(8 + 14));
  });

  it('sur une couche d’étage, la Course court à son étage', () => {
    const { H } = setup();
    const sc = banc.getState().scene!;
    banc.setState({ scene: { ...sc, layers: [...sc.layers, { z: 1, tiles: sc.layers[0].tiles }] } });
    H.pos = { x: 10, y: 10, z: 1 };
    banc.getState().ouvrirLaCourse({ x: 16, y: 10, z: 1 });
    const st0 = course()!;
    banc.getState().jetLancer('cascade', st0.id);
    banc.getState().jetImposerLeResultat('cascade', deAuDR(st0, -2), st0.id);
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos).toMatchObject({ x: 16, y: 10, z: 1 });
    expect(banc.getState().battle!.movementUsed).toBe(6);
  });

  // LDB 17 l.24
  it('la Chance « +1 DR » allonge la Course d’un mètre', () => {
    const { H } = setup((hero) => { hero.fortune = 1; });
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    const st0 = course()!;
    banc.getState().jetLancer('cascade', st0.id);
    banc.getState().jetImposerLeResultat('cascade', deAuDR(st0, -3), st0.id);
    expect(course()!.result!.sl, 'précondition : DR −3').toBe(-3);
    banc.getState().jetAjouterUnDR('cascade', st0.id);
    expect(course()!.result!.sl).toBe(-2);
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.runBudget).toBe(metresEnCases(2 * 4 + 4 * 4 - 2));
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.fortune).toBe(0);
  });

  it('le journal porte la seule conséquence : les cases parcourues', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H } = setup();
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    banc.getState().jetLancer('cascade', course()!.id);
    const avant = banc.getState().battle!.log.length;
    banc.getState().jetValider('cascade');
    const b = banc.getState().battle!;
    const arrivee = b.combatants.find((c) => c.id === H.id)!.pos!;
    const court = arrivee.x !== 16 || arrivee.y !== 10;
    expect(b.log.slice(avant).map((e) => e.entree)).toEqual([
      { sorte: 'geste', acteur: { id: H.id, nom: nomDe(H) }, geste: { verbe: 'courir', cases: b.movementUsed, ...(court ? { court: true } : {}) } },
    ]);
  });

  it('Engagé → ouvrirLaCourse n’ouvre rien', () => {
    const { H } = setup();
    setEngaged(H, banc.getState().battle!.combatants.find((c) => c.kind === 'ennemi')!);
    banc.setState({ battle: { ...banc.getState().battle! } });
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    expect(course()).toBeUndefined();
  });

  it('Action déjà dépensée → ouvrirLaCourse n’ouvre rien', () => {
    setup();
    banc.setState({ battle: { ...banc.getState().battle!, acted: true } });
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    expect(course()).toBeUndefined();
  });

  // LDB 17 l.68 ; LDB 10 (`11 - Sens de l'orientation.md:47`), Sprinter
  for (const sprinter of [false, true]) it(`Course forcée avant le jet : distance sur M${sprinter ? ' + 1 (Sprinter)' : ''}`, () => {
    const { H } = setup((hero) => {
      if (sprinter) hero.talents = [...(hero.talents ?? []), { talentId: 'sprinter', times: 1 }];
      hero.resilience = 2;
    });
    banc.getState().ouvrirLaCourse({ x: 16, y: 10 });
    banc.getState().jetForcerLaReussite('cascade', course()!.id);
    const r = course()!.result!;
    expect(r.success).toBe(true);
    const M = mouvementDeMarche(banc.getState().battle!, H);
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.runBudget).toBe(metresEnCases(2 * M + 4 * (M + (sprinter ? 1 : 0)) + r.sl));
  });
});
