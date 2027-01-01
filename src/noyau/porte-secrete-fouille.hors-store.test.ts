import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { porteEnJeu, porteMasquee, type Scene, type WallSeg } from './monde/scene';
import { porteTentee } from './monde/gestesDePorte';
import { buildScene, type WallSpec } from './mapSpec';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { brancherLeCatalogue } from '../engine/policy';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { t } from '../i18n';
import { poserLeGroupe } from './marcheDuGroupe';
import { texteRedige } from '../hote/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { testAvec, testOuvert } from './testDeScene.testkit';

/**
 * FOUILLER LA PIÈCE (#700) — second déclencheur de la découverte d'une porte secrète : `EDO 58 l.239`,
 * `LDB 12 l.189`, `LDB 12 l.200` ; une tentative par porte, quel que soit le déclencheur, hors combat.
 */

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** 10×5 de plain-pied ; pièce intérieure `cave` = colonnes 0..5 ; cloison E de x=5.
 *   A = porte E de (5,2), face porteuse (dans la pièce), Complexe
 *   B = porte E de (5,0), face porteuse (dans la pièce), Difficile
 *   C = porte E de (5,4), face VOISINE (6,4 : hors de la pièce), Facile */
const PLAN = [
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
].join('\n');
type Porte = WallSpec & { secret: { difficulty: string; face: 'porteuse' | 'voisine' | 'les-deux' } };
const A: Porte = { x: 5, y: 2, side: 'E', door: true, secret: { difficulty: 'complexe', face: 'porteuse' } };
const B: Porte = { x: 5, y: 0, side: 'E', door: true, secret: { difficulty: 'difficile', face: 'porteuse' } };
const C: Porte = { x: 5, y: 4, side: 'E', door: true, secret: { difficulty: 'facile', face: 'voisine' } };

function plan(portes: Porte[]): Scene {
  const pleines: WallSpec[] = [0, 1, 2, 3, 4].filter((y) => !portes.some((p) => p.y === y)).map((y) => ({ x: 5, y, side: 'E' }));
  const s = buildScene({
    id: 'cave', label: 'Cave', size: [10, 5], terrain: 'pierre', ambiance: 'interieur', levels: { z0: PLAN },
    walls: [...pleines, ...portes] as WallSpec[],
  });
  s.effectZones = [{ id: 'cave', label: 'Cave', presentation: 'interior', area: { kind: 'rect', x: 0, y: 0, w: 6, h: 5 }, z: 0 }];
  return s;
}

const seg = (p: Porte): WallSeg => banc.getState().scene!.walls!.find((w) => w.x === p.x && w.y === p.y && w.side === p.side)!;
/** LDB 12 l.195 */
const heros = () => ['A', 'B'].map((label) => combattantDeTest({
  id: label.toLowerCase(), label, camp: 'groupe',
  skills: [{ id: 'perception', characteristic: 'initiative', advances: 5 }],
}));

function explorer(scene: Scene, pos: { x: number; y: number }) {
  banc.setState({ party: heros() });
  banc.getState().lancerLaScene(scene);
  banc.setState({ partyPos: pos, lightLevel: 1, dialogue: null });
}
const fouiller = () => banc.getState().fouillerLaPiece();
/** Le geste du groupe qui fouille la pièce, qu'un Test suive ou non. */
const FOUILLE = { sorte: 'geste', acteur: null, geste: { verbe: 'fouiller' } };
/** Durée de la fouille : la maison `fouille-piece-minutes` (LDB 12 l.200). */
const DUREE = 10;
const resoudre = (success: boolean) => {
  banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: success ? 1 : 99, success: verdictFixe(success), sl: drFixe(success ? 3 : -3) }) });
  banc.getState().jetValider('cascade');
};

describe('Fouiller la pièce — le second déclencheur de la découverte', () => {
  it('une porte à découvrir → Test de Perception à SA difficulté, Soutien ; réussite → porte en jeu', () => {
    explorer(plan([A]), { x: 1, y: 2 });
    fouiller();
    const pt = testOuvert(banc.getState())!;
    expect(pt.sujet?.skill?.id).toBe('perception');
    expect(pt.difficulty).toBe('complexe');
    expect(pt.label).toBe(t('eff.porteSecreteTest'));
    expect(pt.support?.bonus).toBeGreaterThan(0); // LDB 12 l.189
    expect(porteTentee(banc.getState().scene!, seg(A))).toBe(true);
    resoudre(true);
    expect(porteEnJeu(banc.getState().scene!, seg(A))).toBe(true);
    expect(banc.getState().journal.map((e) => texteRedige(e))).toContain(t('eff.porteSecreteTrouvee'));
  });

  it('échec → re-Fouiller ne relance rien, et l’horloge avance quand même', () => {
    explorer(plan([A]), { x: 1, y: 2 });
    fouiller();
    resoudre(false);
    expect(porteMasquee(banc.getState().scene!, seg(A))).toBe(true);
    const avant = banc.getState().gameTime;
    const entrees = capterLesEntrees(banc);
    fouiller();
    expect(testOuvert(banc.getState())).toBeNull();
    expect(banc.getState().gameTime).toBe(avant + DUREE);
    expect(entrees, 'le geste du groupe, seul').toEqual([FOUILLE]);
  });

  it('deux portes → deux Tests en séquence, chacun sa difficulté ; l’horloge avance UNE fois', () => {
    explorer(plan([A, B]), { x: 1, y: 2 });
    const avant = banc.getState().gameTime;
    fouiller();
    expect(banc.getState().gameTime, 'l’horloge ne court pas sous les Tests (#2689)').toBe(avant);
    const difficultes = [testOuvert(banc.getState())!.difficulty];
    resoudre(false);
    difficultes.push(testOuvert(banc.getState())!.difficulty);
    resoudre(false);
    expect(difficultes.sort()).toEqual(['complexe', 'difficile']);
    expect(testOuvert(banc.getState())).toBeNull();
    expect(banc.getState().gameTime).toBe(avant + DUREE);
  });

  it('porte déjà tentée à l’approche → Fouiller ne la reprend pas', () => {
    explorer(plan([A]), { x: 3, y: 2 });
    poserLeGroupe(banc.getState, banc.setState, { x: 4, y: 2 }); // zone d'approche de A
    expect(testOuvert(banc.getState())?.difficulty).toBe('complexe');
    resoudre(false);
    fouiller();
    expect(testOuvert(banc.getState())).toBeNull();
  });

  it('face découvrable hors de la pièce → aucun Test ; le même geste du groupe, seul, même temps (C13)', () => {
    explorer(plan([C]), { x: 1, y: 2 });
    const avant = banc.getState().gameTime;
    const entrees = capterLesEntrees(banc);
    fouiller();
    expect(testOuvert(banc.getState())).toBeNull();
    expect(porteTentee(banc.getState().scene!, seg(C))).toBe(false);
    expect(entrees).toEqual([FOUILLE]);
    expect(banc.getState().gameTime).toBe(avant + DUREE);
  });

  it('la fouille avance l’horloge de la durée choisie dans le catalogue de la partie', () => {
    explorer(plan([C]), { x: 1, y: 2 });
    const avant = banc.getState().gameTime;
    fouiller();
    expect(banc.getState().gameTime).toBe(avant + DUREE);
    const repli = banc.getState().catalogue;
    banc.recomposer(catalogueDeTest({ ...livreDe(repli), regles: { ...repli.composition.regles, 'fouille-piece-minutes': 45 } }));
    brancherLeCatalogue(() => repli);
    try {
      fouiller();
      expect(banc.getState().gameTime).toBe(avant + DUREE + 45);
    } finally {
      brancherLeCatalogue(() => banc.getState().catalogue);
    }
  });

  it('hors de toute pièce → refus nommé, ni Test ni temps', () => {
    explorer(plan([A]), { x: 8, y: 2 });
    const avant = banc.getState().gameTime;
    fouiller();
    expect(testOuvert(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'horsPiece' });
    expect(banc.getState().gameTime).toBe(avant);
  });

  it('en dialogue → refus nommé', () => {
    explorer(plan([A]), { x: 1, y: 2 });
    banc.setState({ dialogue: { entityId: 'x', nodeId: 'n' } as never });
    fouiller();
    expect(testOuvert(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'dialogueEnCours' });
  });
});

describe('Fouiller la pièce — combat : refus nommé', () => {
  it('en combat, le geste est refusé À L’ÉCRAN et ne lance rien', () => {
    banc.setState({ party: [heros()[0]] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.abandonner();
    banc.setState({ scene: plan([A]), partyPos: { x: 1, y: 2 }, refus: null });
    fouiller();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'fouilleHorsExploration' });
    expect(testOuvert(banc.getState())).toBeNull();
    expect(porteTentee(banc.getState().scene!, seg(A))).toBe(false);
  });
});
