/**
 * La ligne « Tests » d'un Talent reconnaît à son contexte le Test qu'ouvre le jeu : +1 DR par Niveau à sa réussite, rien à
 * un Test sans ce contexte. LDB 10 l.19, l.409, l.457, l.536, l.595, l.747 ; LDB 11 l.23, l.124, l.204
 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { EMPTY_FLOW, type Flow } from '../engine/flowCore';
import type { ContexteDeTest } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { etapeCourante } from './cargaison.testkit';
import { runFlow } from './effets/effets';
import { applyTriggeredEffects } from './triggeredEffects';
import type { CascadeRoll } from './pendings/cascade';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
const NIVEAUX = 2;
const talentDe = (contexte: ContexteDeTest): string => `talent-${contexte.toLowerCase()}`;
const talent = (contexte: ContexteDeTest): Talent => ({
  id: talentDe(contexte), type: 'talents', label: contexte, source: sourceDuCoeur('4e'), max: NIVEAUX, test: { raw: contexte, matches: [{ skill: { id: 'calme' }, contexte }] },
});
/** Le contexte qu'ouvre le Test, celui que vise la ligne du Talent. */
const PAIRES: [ouvert: ContexteDeTest, vise: ContexteDeTest][] = [
  ['piege', 'piege'], ['piegeDExpedition', 'piege'], ['piegeDExpedition', 'rencontreDExpedition'], ['poudreNoire', 'poudreNoire'], ['poudreNoire', 'etatBrise'],
  ['voyageurs', 'voyageurs'], ['questionFluviale', 'questionFluviale'], ['particularitesLocales', 'particularitesLocales'], ['plaidoirie', 'plaidoirie'], ['plaidoirieEnPublic', 'plaidoirie'], ['plaidoirieEnPublic', 'foule'], ['deguisement', 'deguisement'],
];
const CAT = catalogueAvec({ 'talents.json': [...new Set(PAIRES.map(([, vise]) => vise))].map(talent) } as never);
const noeud = (contexte?: ContexteDeTest) =>
  ({ kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire', ...(contexte ? { contexte } : {}) }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }) as unknown as Flow;

afterEach(() => setDesFixes(false));

/** Le DR du Calme que `ouvrir` demande au porteur du Talent visant `vise`, au dé `de`, moins celui de son jumeau sans Talent. */
function drDuTalent(vise: ContexteDeTest, de: number, ouvrir: (banc: ReturnType<typeof ouvrirLeBanc>) => void): number {
  const dr = (talents: { talentId: string; times: number }[]) => {
    const h = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', characteristics: { 'force-mentale': 50 }, talents } as never);
    const banc = ouvrirLeBanc({ catalogue: CAT, desFixes: true, etat: { party: [h] } });
    ouvrir(banc);
    const { id } = etapeCourante(banc.getState);
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', de, id);
    return (etapeCourante(banc.getState).result as CascadeRoll).sl;
  };
  return dr([{ talentId: talentDe(vise), times: NIVEAUX }]) - dr([]);
}
const parLeFlux = (contexte?: ContexteDeTest) => (banc: ReturnType<typeof ouvrirLeBanc>) => runFlow(banc.getState, banc.setState, noeud(contexte), 'Test', { heroId: 'h' });

describe('le Test qu’ouvre un Flow', () => {
  it.each(PAIRES)('contexte « %s », Talent visant « %s »', (ouvert, vise) => {
    expect([drDuTalent(vise, 21, parLeFlux(ouvert)), drDuTalent(vise, 91, parLeFlux(ouvert)), drDuTalent(vise, 21, parLeFlux())]).toEqual([NIVEAUX, 0, 0]);
  });
});

describe('le Test qu’un Atout d’arme impose à sa cible (LDB 62 l.225)', () => {
  const parLAtout = (contexte?: ContexteDeTest) => ({ getState, setState }: ReturnType<typeof ouvrirLeBanc>) => {
    const tireur = combattantDeTest({ id: 'tireur', label: 'T', camp: 'ennemis' });
    applyTriggeredEffects(getState, tireur, [{ trigger: 'onAttackResolved', on: 'victime', flow: noeud(contexte) }] as never, 'onAttackResolved', { victim: getState().party[0], set: setState });
  };
  it('la panique de la Poudre noire garde son contexte jusqu’au jet', () => {
    expect([drDuTalent('poudreNoire', 21, parLAtout('poudreNoire')), drDuTalent('poudreNoire', 21, parLAtout())]).toEqual([NIVEAUX, 0]);
  });
});
