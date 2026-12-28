/**
 * L'ÉTAPE D'INCANTATION, celle qui joue le lancement d'un Sort ou d'une Prière (`kind: 'incantation'`), lue et réécrite : le
 * lancement dû vit sous `CascadeStepMeta.incantation`, ce que ses influences y ont fait sur l'étape elle-même (`chargeDEtape.ts`).
 * Elle garde le curseur du jet à la pose de la zone ; ce qui doit se jouer avant qu'elle ne se close (Contre-sort, Test d'une option,
 * dé du Sort) passe devant elle, son jet figé.
 */
import { avecLaCharge, chargeDeLEtape } from './chargeDEtape';
import type { Jeu } from './etat';
import type { Set as SetFn } from './flowTypes';
import { garanti } from '../lib/garanti';
import { acteursEnJeu } from './monde/combatants';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { IncantationEnCours } from './pendings/incantation';

export type Sequences = Partial<Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>>;

/** Les étapes que les séquences de `s` ont encore à jouer ou jouent, la séquence ouverte d'abord. */
const etapesAJouer = ({ pendingCascade, suspendedCascades = [] }: Sequences): CascadeStep[] =>
  [...(pendingCascade ? [pendingCascade] : []), ...suspendedCascades].flatMap((pc) => pc.participants.slice(pc.cursor));

/** L'incantation que joue l'étape `step`, avec ses influences ; `null` : elle n'en joue pas. PUR. */
export const incantationDeLEtape = (step: CascadeStep | null | undefined): IncantationEnCours | null => chargeDeLEtape(step, 'incantation');

/** L'étape d'incantation au curseur de la séquence, que rien n'a validée ; `undefined` hors d'elle. PUR. */
export function etapeDIncantationCourante({ pendingCascade: pc }: Sequences): CascadeStep | undefined {
  const etape = pc?.participants[pc.cursor];
  return etape?.meta?.incantation && !etape.committed ? etape : undefined;
}

/** L'incantation que joue l'étape courante ; `null` hors d'elle. PUR. */
export const incantationCourante = (s: Sequences): IncantationEnCours | null => incantationDeLEtape(etapeDIncantationCourante(s));

/** L'étape qui attend de jouer une incantation, dans la séquence ouverte ou une séquence parquée. */
const etapeDeLIncantation = (s: Sequences): CascadeStep | undefined => etapesAJouer(s).find((st) => st.meta?.incantation && !st.committed);

/** L'incantation en cours, lue de son étape ; `null` : aucune. PUR. */
export const incantationEnCours = (s: Sequences): IncantationEnCours | null => incantationDeLEtape(etapeDeLIncantation(s));

/** L'incantation `pc` a-t-elle rendu la main à la carte : ses cibles s'y désignent, ou sa zone s'y pose ? PUR. */
export const ciblageALaCarte = (pc: Pick<IncantationEnCours, 'pickingTargets' | 'zone'> | null): boolean => !!pc?.pickingTargets || !!pc?.zone?.placing;

/** Les cibles des lancements que les séquences jouent, retenus compris (`incantationRetenue`, `lancerRetenu`). PUR. */
export const ciblesDesLancements = (s: Sequences): string[] =>
  etapesAJouer(s).flatMap(({ meta }) => [meta?.incantation, meta?.incantationRetenue, meta?.lancerRetenu]).flatMap((pc) => (pc ? [pc.targetId] : []));

/** L'incantation de l'étape `step`, à jouer, a-t-elle perdu son lanceur ? PUR. */
export function incantationOrpheline(s: Partial<Jeu>, step: CascadeStep | undefined): boolean {
  const due = step?.committed ? undefined : step?.meta?.incantation;
  return !!due && !acteursEnJeu(s).some((c) => c.id === due.casterId);
}

/** L'étape `step` jouant l'incantation `pc`. PUR. */
export const avecLIncantation = (step: CascadeStep, pc: IncantationEnCours): CascadeStep => avecLaCharge(step, 'incantation', pc);

/** L'incantation en cours se règle, où que vive son étape : `patch` en porte, ou en calcule, ce qui change. */
export function reglerLIncantation(set: SetFn, patch: Partial<IncantationEnCours> | ((pc: IncantationEnCours) => Partial<IncantationEnCours>)): void {
  set((s) => {
    const etape = garanti(etapeDeLIncantation(s), 'incantation', 'étape de l’incantation réglée');
    const avant = garanti(incantationDeLEtape(etape), etape.id, 'incantation réglée');
    const reglee = avecLIncantation(etape, { ...avant, ...(typeof patch === 'function' ? patch(avant) : patch) });
    const dans = (pc: PendingCascade): PendingCascade => (pc.participants.includes(etape) ? { ...pc, participants: pc.participants.map((st) => (st === etape ? reglee : st)) } : pc);
    return { pendingCascade: s.pendingCascade && dans(s.pendingCascade), suspendedCascades: s.suspendedCascades.map(dans) };
  });
}
