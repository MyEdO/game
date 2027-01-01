import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { aretesA } from '../noyau/monde/wallIndex';
import { climbAt } from '../noyau/monde/escalade';
import { doorAt, setDoorRevealed } from '../noyau/monde/gestesDePorte';
import { porteEnJeu, structureAt, type Scene, type WallSeg, type WallSide } from '../noyau/monde/scene';
import { campagneDeTest } from '../scenes/fixtures/contenuDuCommun';
import { paquetDuJeu } from '../noyau/campagneLivree';
import { testScenarios } from '../scenes/test-scenarios';
import { scenario as fenetreEcuries } from '../scenes/test-scenarios/23-fenetre-ecuries';
import { relaisCouvert } from '../scenes/fixtures/volumes.testkit';

const CAT = catalogueDuProcessus();
const carte = relaisCouvert(CAT);
const murs = (): readonly WallSeg[] => carte.walls ?? [];

/** Le balayage NAÏF que l'index remplace — l'étalon du contrat, écrit ici une fois. */
const naif = (scene: Scene, x: number, y: number, side: WallSide, z: number): WallSeg[] =>
  (scene.walls ?? []).filter((w) => w.x === x && w.y === y && w.side === side && (w.z ?? 0) === z);

/** TOUTES les scènes LIVRÉES : un scénario du registre généré porte sa scène, une campagne les siennes. */
const scenesLivrees = (): { nom: string; scene: Scene }[] => {
  const out: { nom: string; scene: Scene }[] = [];
  for (const s of testScenarios) out.push({ nom: `scenario:${s.id}`, scene: s.construire(idsDeTest, CAT).scene });
  for (const sc of paquetDuJeu(campagneDeTest).scenes) out.push({ nom: `campagne:${campagneDeTest.id}/${sc.id}`, scene: sc });
  return out;
};
/** Plancher DÉRIVÉ du nombre de scènes attendues — un scan vide (registre non chargé, campagne sans
 *  scène) ne peut pas rester vert. */
const plancherScenes = (): number =>
  testScenarios.length + paquetDuJeu(campagneDeTest).scenes.length;

describe('wallIndex — TOUTES les scènes livrées', () => {
  it('aucune arête ne porte plus d’un segment (PREMIER = DERNIER, ce dont `roofs` dépend)', () => {
    const fautes: string[] = [];
    let scannees = 0, mursScannes = 0;
    for (const { nom, scene } of scenesLivrees()) {
      scannees++;
      const parArete = new Map<string, WallSeg[]>();
      for (const w of scene.walls ?? []) {
        mursScannes++;
        const k = `${w.x},${w.y},${w.side},${w.z ?? 0}`;
        const l = parArete.get(k);
        if (l) l.push(w); else parArete.set(k, [w]);
      }
      for (const [k, l] of parArete) if (l.length > 1) fautes.push(`${nom} arête ${k} × ${l.length}`);
    }
    expect(fautes).toEqual([]);
    expect(scannees).toBe(plancherScenes());
    expect(scannees).toBeGreaterThan(testScenarios.length); // les campagnes ont bien été balayées
    expect(mursScannes).toBeGreaterThan(murs().length); // les scènes livrées portent plus de murs que la fixture seule
  });

  it('`aretesA` ≡ balayage naïf sur CHAQUE arête portée de CHAQUE scène livrée', () => {
    const ecarts: string[] = [];
    let portees = 0, scannees = 0;
    for (const { nom, scene } of scenesLivrees()) {
      scannees++;
      for (const w of scene.walls ?? []) {
        const z = w.z ?? 0;
        portees++;
        const a = aretesA(scene, w.x, w.y, w.side, z);
        const n = naif(scene, w.x, w.y, w.side, z);
        if (JSON.stringify(a) !== JSON.stringify(n)) ecarts.push(`${nom} ${w.x},${w.y},${w.side},${z}`);
        if (structureAt(scene, w.x, w.y, w.side, z) !== n.find((s) => !!s.structure)) ecarts.push(`${nom} structureAt ${w.x},${w.y},${w.side},${z}`);
        if (doorAt(scene, w.x, w.y, w.side, z) !== n.find((s) => porteEnJeu(scene, s))) ecarts.push(`${nom} doorAt ${w.x},${w.y},${w.side},${z}`);
        if (climbAt(scene, w.x, w.y, w.side, z) !== n.find((s) => !!s.climb)) ecarts.push(`${nom} climbAt ${w.x},${w.y},${w.side},${z}`);
      }
    }
    expect(ecarts).toEqual([]);
    expect(scannees).toBe(plancherScenes());
    expect(portees).toBeGreaterThan(murs().length);
  });

  it('`doorAt` suit `porteEnJeu` : la porte secrète du bureau (EDO 58 l.241) masquée n\'est pas une porte, révélée l\'est', () => {
    const scene = fenetreEcuries.construire(idsDeTest, CAT).scene;
    const porte = scene.walls!.find((w) => w.x === 3 && w.y === 2 && w.side === 'E' && w.z === 1)!;
    expect(porte.door).toBeTruthy();
    expect(doorAt(scene, 3, 2, 'E', 1)).toBeUndefined();
    expect(doorAt(setDoorRevealed(scene, 3, 2, 'E', 1, true), 3, 2, 'E', 1)).toBe(porte);
  });
});
