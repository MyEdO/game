/**
 * Un terrain d'épreuve pour le plateau des pions (`TerrainEnVue`) : ses cases au sol (couche 0) sans pied de flanc posé
 * par une coque quand le test ne les dit pas, la hauteur de chaque case de chaque couche tirée de ses cases, aucune
 * coque, aucun navire posé par ses ponts, aucune pente, aucun toit, aucun appareil ni aucune crête quand le test n'en pose pas.
 */
import { hauteursDesCouches, type CaseEnVue, type TerrainEnVue } from '../../src/hote/projection';

type Facultatifs = 'z' | 'piedM' | 'appareil' | 'pente' | 'sous';

/** Le terrain `t` complété : chaque case à sa couche (0 par défaut), au pied de ses flancs (0 par défaut), à son
 *  appareil (aucun par défaut), plate et sans case dessous quand le test n'en dit pas, la hauteur de chaque case de chaque couche de ses cases (0 ailleurs), ses coques, ce
 *  que le plateau montre sans pion, ses toits, ses appareils et ses crêtes (aucun par défaut). */
export function terrainDeTest(t: Omit<TerrainEnVue, 'cases' | 'hauteursParCouche' | 'coques' | 'parLeMonde' | 'toits' | 'appareils' | 'cretes'> & {
  cases: ((Omit<CaseEnVue, Facultatifs> & Partial<Pick<CaseEnVue, Facultatifs>>) | null)[];
  coques?: TerrainEnVue['coques'];
  parLeMonde?: string[];
  toits?: TerrainEnVue['toits'];
  appareils?: TerrainEnVue['appareils'];
  cretes?: TerrainEnVue['cretes'];
}): TerrainEnVue {
  const cases = t.cases.map((c) => c && { z: 0, piedM: 0, appareil: null, pente: null, sous: null, ...c });
  const couches = [...new Set([0, ...cases.flatMap((c) => (c ? [c.z] : []))])];
  return { ...t, cases, coques: t.coques ?? [], parLeMonde: t.parLeMonde ?? [], toits: t.toits ?? [], appareils: t.appareils ?? {}, cretes: t.cretes ?? [], hauteursParCouche: hauteursDesCouches(new Map(couches.map((z) => [z, cases.map((c) => ({ hauteurM: c?.z === z ? c.hauteurM : 0 }))]))) };
}
