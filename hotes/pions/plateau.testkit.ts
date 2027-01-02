/**
 * Un terrain d'épreuve pour le plateau des pions (`TerrainEnVue`) : ses cases au sol (couche 0) sans pied de flanc posé
 * par une coque quand le test ne les dit pas, la hauteur de chaque case de chaque couche tirée de ses cases, aucune
 * coque, aucun navire posé par ses ponts, aucune pente, aucun toit, aucun appareil, aucune crête ni aucun montant quand le test n'en pose pas ;
 * et le pas d'un état (`pasDe`), son plateau et son terrain en vue.
 */
import type { Pas } from '../../src/hote/combat';
import { hauteursDesCouches, plateauEnVue } from '../../src/hote/figurinesEnVue';
import { terrainEnVue } from '../../src/hote/projection';
import { type CaseEnVue, type TerrainEnVue } from '../../src/hote/formesDeLaProjection';

type Facultatifs = 'z' | 'priorite' | 'piedM' | 'appareil' | 'pente' | 'sous';

/** Le terrain `t` complété : chaque case à sa couche (0 par défaut), au pied de ses flancs (0 par défaut), à son
 *  appareil (aucun par défaut), de même rang que ses voisines, plate et sans case dessous quand le test n'en dit pas, la hauteur de chaque case de chaque couche de ses cases (0 ailleurs), ses coques, ce
 *  que le plateau montre sans pion, ses toits, ses appareils, ses crêtes, ses montants, ses maisons, ses buts et ses nappes au sol (aucun par défaut). */
export function terrainDeTest(t: Omit<TerrainEnVue, 'cases' | 'hauteursParCouche' | 'coques' | 'parLeMonde' | 'toits' | 'appareils' | 'cretes' | 'montants' | 'buts' | 'nappes' | 'batis'> & {
  cases: ((Omit<CaseEnVue, Facultatifs> & Partial<Pick<CaseEnVue, Facultatifs>>) | null)[];
  coques?: TerrainEnVue['coques'];
  parLeMonde?: string[];
  toits?: TerrainEnVue['toits'];
  appareils?: TerrainEnVue['appareils'];
  cretes?: TerrainEnVue['cretes'];
  montants?: TerrainEnVue['montants'];
  buts?: TerrainEnVue['buts'];
  nappes?: TerrainEnVue['nappes'];
  batis?: TerrainEnVue['batis'];
}): TerrainEnVue {
  const cases = t.cases.map((c) => c && { z: 0, priorite: 0, piedM: 0, appareil: null, pente: null, sous: null, ...c });
  const couches = [...new Set([0, ...cases.flatMap((c) => (c ? [c.z] : []))])];
  return { ...t, cases, coques: t.coques ?? [], parLeMonde: t.parLeMonde ?? [], toits: t.toits ?? [], appareils: t.appareils ?? {}, cretes: t.cretes ?? [], montants: t.montants ?? [], buts: t.buts ?? [], nappes: t.nappes ?? [], batis: t.batis ?? [], hauteursParCouche: hauteursDesCouches(new Map(couches.map((z) => [z, cases.map((c) => ({ hauteurM: c?.z === z ? c.hauteurM : 0 }))]))) };
}

/** Le pas de l'état `etat` : son plateau et son terrain en vue, rien d'autre. */
export const pasDe = (etat: Parameters<typeof terrainEnVue>[0]): Pas => ({ plateau: plateauEnVue(etat), marques: {}, terrain: terrainEnVue(etat), round: 1, coups: [], etats: [], effets: [], actif: null, ordre: [], 'combat.tour': [], 'combat.ordre': [], 'journal.titre': [], 'journal.lignes': [] });
