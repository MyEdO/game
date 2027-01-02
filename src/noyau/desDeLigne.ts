/** Les dés que le d100 d'un Test fait lancer par une de ses lignes de DR (`LigneDeDR.auDe`) : ils se jouent en une étape à eux,
 *  le Test en charge. EDO 21 l.25 */
import { dataLabel } from '../data/schemas/dataLabel';
import { drAuDe, estJete, ligneQuiDoitSesDes } from '../engine/tests';
import { garanti } from '../lib/garanti';
import type { CascadeStep } from './pendings/cascade';
import type { PendingTestRetenu } from './pendings/incident';
import { jetAvecDR, stepOpposedFreeze } from './jetDeLEtape';
import { DES_DE_LIGNE } from './etapesATable';
import { dieStep } from './etapesSansTest';
import { stepDetail } from './libellesDeJet';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** La ligne de DR d'une étape ou d'une rangée `p` dont le dé fait lancer les dés (`ligneQuiDoitSesDes`) : son rang et le d100 ;
 *  `null` sans elle, sans jet, ou d'une issue décidée. EDO 21 l.25 */
function desDusA(p: Pick<CascadeStep, 'modsDR' | 'decidee'> & { result?: CascadeStep['result'] }): number | null {
  const rang = !p.decidee && estJete(p.result) ? ligneQuiDoitSesDes(p.modsDR, p.result.roll) : -1;
  return rang < 0 ? null : rang;
}

/** Les étapes `steps` où l'étape de rang `i`, un Test jeté dont une ligne de DR doit des dés (`LigneDeDR.auDe`), leur laisse sa
 *  place, le Test en charge (`testRetenu`) ; `null` : rien n'est dû. Chaque pilote le demande avant de valider. EDO 21 l.25 */
export function devancerDesDes(steps: readonly CascadeStep[], i: number, seq: number): { steps: CascadeStep[]; seq: number } | null {
  const etape = steps[i];
  if (etape.committed || etape.evaluation === 'seuil') return null;
  const jeteurs = etape.participants ?? [etape];
  const jeteur = jeteurs.find((p) => desDusA(p) !== null);
  if (!jeteur) return null;
  const ligne = garanti(desDusA(jeteur), etape.id, 'dés dus');
  const mod = garanti(jeteur.modsDR?.[ligne], etape.id, 'ligne de DR');
  const de = dieStep({
    id: `${etape.id}-des-${seq}`, kind: DES_DE_LIGNE, label: etape.label ? stepDetail(etape.label, dataLabel(mod.label)) : dataLabel(mod.label), ...(etape.icon ? { icon: etape.icon } : {}),
    actorId: etape.participants ? jeteur.id : etape.actorId, spec: garanti(mod.auDe, etape.id, 'dés de la ligne').dr,
    testRetenu: { etape, ligne, ...(etape.participants ? { rangee: jeteur.id } : {}) },
  });
  return de ? { steps: steps.map((st, k) => (k === i ? de : st)), seq: seq + 1 } : null;
}

/** Le Test retenu par l'étape de dés, sa ligne au total `dr` et son jet relu. EDO 21 l.25 */
export function testAuxDesTombes({ etape, ligne, rangee }: PendingTestRetenu, dr: number, cat: Catalogue = catalogueDuProcessus()): CascadeStep {
  const opposed = stepOpposedFreeze(etape);
  const relu = <P extends Pick<CascadeStep, 'modsDR' | 'result' | 'drSiRate' | 'requireSL' | 'base' | 'target'>>(p: P): P => {
    const t = garanti(estJete(p.result) ? p.result : undefined, etape.id, 'Test jeté');
    const modsDR = garanti(p.modsDR, etape.id, 'lignes de DR').map((l, k) => (k === ligne && l.auDe ? { ...l, auDe: { ...l.auDe, tombe: { roll: t.roll, dr } } } : l));
    return { ...p, modsDR, result: jetAvecDR({ ...p, target: garanti(p.target, etape.id, 'cible') }, t, opposed, drAuDe(t, modsDR) - drAuDe(t, p.modsDR), cat) };
  };
  return rangee === undefined ? relu(etape) : { ...etape, participants: etape.participants?.map((r) => (r.id === rangee ? relu(r) : r)) };
}

/** Le Test `st` revient-il de ses dés (`testAuxDesTombes`), son jet déjà tombé ? */
export const revientDeSesDes = (st: CascadeStep): boolean =>
  !st.committed && (st.participants ?? [st]).some(({ result, modsDR }) => estJete(result) && !!modsDR?.some(({ auDe }) => auDe?.tombe?.roll === result.roll));
