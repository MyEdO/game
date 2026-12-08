/**
 * Un terrain d'épreuve pour le plateau des pions (`TerrainEnVue`) : ses cases au sol (couche 0) sans pied de flanc posé
 * par une coque quand le test ne les dit pas, la hauteur de chaque case de chaque couche tirée de ses cases, aucune
 * coque, aucun navire posé par ses ponts ni aucun toit quand le test n'en pose pas.
 */
import { hauteursDesCouches, type TerrainEnVue } from '../../src/hote/projection';

type CaseEnVue = NonNullable<TerrainEnVue['cases'][number]>;

/** Le terrain `t` complété : chaque case à sa couche (0 par défaut) et au pied de ses flancs (0 par défaut), la hauteur
 *  de chaque case de chaque couche de ses cases (0 ailleurs), ses coques, ses navires posés par leurs ponts et ses toits
 *  (aucun par défaut). */
export function terrainDeTest(t: Omit<TerrainEnVue, 'cases' | 'hauteursParCouche' | 'coques' | 'parLeursPonts' | 'toits'> & {
  cases: ((Omit<CaseEnVue, 'z' | 'piedM'> & Partial<Pick<CaseEnVue, 'z' | 'piedM'>>) | null)[];
  coques?: TerrainEnVue['coques'];
  parLeursPonts?: string[];
  toits?: TerrainEnVue['toits'];
}): TerrainEnVue {
  const cases = t.cases.map((c) => c && { z: 0, piedM: 0, ...c });
  const couches = [...new Set([0, ...cases.flatMap((c) => (c ? [c.z] : []))])];
  return { ...t, cases, coques: t.coques ?? [], parLeursPonts: t.parLeursPonts ?? [], toits: t.toits ?? [], hauteursParCouche: hauteursDesCouches(new Map(couches.map((z) => [z, cases.map((c) => ({ hauteurM: c?.z === z ? c.hauteurM : 0 }))]))) };
}
