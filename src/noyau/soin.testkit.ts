/** Le soin aux essais : l'étape qui le joue (`etapeDuSoin.ts`), ouverte par « Soigner » quand l'infirmerie la tient encore. */
import type { Banc } from './banc.testkit';
import { soinDeLEtape, soinDeLInfirmerie } from './acteDeSoin';
import type { Jeu } from './etat';
import type { ReglagesDuJet } from './reglagesDuJet';
import { garanti } from '../lib/garanti';
import { estJete, ISSUE_AVANT_LE_JET, type JetPose } from '../engine/tests';

type LeBanc = Pick<Banc, 'getState' | 'setState'>;

/** Le soin à l'étape, sa cible, ce qu'il paie et son jet, sinon celui que l'infirmerie ouvrirait ; `null` : aucun. */
export function soinTenu(s: Jeu) {
  const tenu = soinDeLEtape(s);
  if (tenu) {
    const { etape, soin } = tenu;
    return { ...soin, etape, target: etape.target, ...(estJete(etape.result) ? etape.result : { roll: null, ...ISSUE_AVANT_LE_JET }) };
  }
  const soin = s.pendingCascade ? null : soinDeLInfirmerie(s);
  return soin && { ...soin, etape: undefined, target: soin.ligne.target, roll: null, ...ISSUE_AVANT_LE_JET };
}

/** L'étape du soin, « Soigner » pressé si l'infirmerie la tient encore. */
export function etapeDuSoinDe({ getState }: LeBanc) {
  if (!soinDeLEtape(getState()) && getState().medic) getState().fenetreValider('infirmerie');
  return garanti(soinDeLEtape(getState()) ?? undefined, 'cascade', 'soin à l’étape').etape;
}

/** Règle le soin : l'acte se choisit à l'infirmerie, son étape annulée s'il le faut ; le reste, sur l'étape. */
export function reglerLeSoin<A extends 'acte' | 'test' | 'fourniture' | 'soigneur'>(banc: LeBanc, axe: A, valeur: ReglagesDuJet['cascade'][A]): void {
  if (axe === 'acte' && banc.getState().medic) {
    if (soinDeLEtape(banc.getState())) banc.getState().jetAnnuler('cascade');
    return banc.getState().fenetreChoisir('infirmerie', 'acte', valeur as ReglagesDuJet['cascade']['acte']);
  }
  const { id } = etapeDuSoinDe(banc);
  banc.getState().jetRegler('cascade', axe as 'acte', valeur as ReglagesDuJet['cascade']['acte'], id);
}

export const lancerLeSoin = (banc: LeBanc): void => { const { id } = etapeDuSoinDe(banc); banc.getState().jetLancer('cascade', id); };
/** Le dé du soin posé sur `de`, lancé d'abord s'il ne l'est pas. */
export const imposerAuSoin = (banc: LeBanc, de: number): void => { const { id, result } = etapeDuSoinDe(banc); if (!result) lancerLeSoin(banc); banc.getState().jetImposerLeResultat('cascade', de, id); };
export const forcerLeSoin = (banc: LeBanc): void => { const { id } = etapeDuSoinDe(banc); banc.getState().jetForcerLaReussite('cascade', id); };
export const validerLeSoin = (banc: LeBanc): void => { etapeDuSoinDe(banc); banc.getState().jetValider('cascade'); };

/** Le jet du soin rendu à l'issue `jet`, sur la cible de son étape. */
export function poserLIssue(banc: LeBanc, jet: Partial<JetPose>): void {
  const etape = etapeDuSoinDe(banc);
  const pc = garanti(banc.getState().pendingCascade ?? undefined, 'cascade', 'séquence du soin');
  const result = { target: etape.target ?? 0, ...ISSUE_AVANT_LE_JET, roll: 1, ...etape.result, ...jet } as NonNullable<typeof etape.result>;
  banc.setState({ pendingCascade: { ...pc, participants: pc.participants.map((p, i) => (i === pc.cursor ? { ...p, result } : p)) } });
}
