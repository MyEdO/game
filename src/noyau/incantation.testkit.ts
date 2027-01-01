import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { cascadeDeTest } from './cascade.testkit';
import { etapeEnAttente } from './sequenceOuverte';
import { avecLIncantation } from './etapeDIncantation';
import type { Jeu } from './etat';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { IncantationEnCours } from './pendings/incantation';

/** L'étape qui joue l'incantation en cours de `s` : le `pid` de ses gestes. */
export const idDeLIncantation = (s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>): string =>
  garanti(etapeEnAttente(s, (st) => !!st.meta?.incantation) ?? undefined, 'incantation', 'étape de l’incantation').id;

/** L'étape de l'incantation `pc`, son jet tombé quand elle porte un résultat. */
export const etapeDIncantation = (pc: IncantationEnCours, id = 'incantation-etape'): CascadeStep =>
  avecLIncantation({ id, kind: 'incantation', actorId: pc.casterId }, pc);

/** La séquence de l'incantation `pc` au curseur (`etapeDIncantation`). */
export const incantationPosee = (pc: IncantationEnCours): { pendingCascade: PendingCascade } =>
  ({ pendingCascade: cascadeDeTest([etapeDIncantation(pc)], { title: t('step.incantation'), icon: 'action/incanter', purpose: 'combat' }) });

/** Jette l'incantation qui tient la main dans `s`. */
export const jeterLIncantation = (s: Jeu): void => s.jetLancer('cascade', idDeLIncantation(s));
