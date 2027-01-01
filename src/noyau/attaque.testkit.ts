import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { cascadeDeTest } from './cascade.testkit';
import { etapeEnAttente } from './sequenceOuverte';
import { avecLAttaque } from './etapeDAttaque';
import type { Jeu } from './etat';
import type { AttaqueEnCours } from './pendings/attaque';
import type { CascadeStep, PendingCascade } from './pendings/cascade';

/** L'étape qui joue l'attaque en cours de `s` : le `pid` de ses gestes. */
export const idDeLAttaque = (s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>): string =>
  garanti(etapeEnAttente(s, (st) => !!st.meta?.coup) ?? undefined, 'jetDAttaque', 'étape de l’attaque').id;

/** L'étape de l'attaque `attaque`, son jet tombé quand elle porte un résultat. */
export const etapeDAttaque = (attaque: AttaqueEnCours, id = 'attack-jet'): CascadeStep =>
  avecLAttaque({ id, kind: 'jetDAttaque', actorId: attaque.attackerId, annulable: {} }, attaque);

const sequenceDe = (etape: CascadeStep): { pendingCascade: PendingCascade } =>
  ({ pendingCascade: cascadeDeTest([etape], { title: t('jet.attaque'), icon: 'action/attaquer', purpose: 'combat' }) });

/** La séquence de l'attaque `attaque` au curseur (`etapeDAttaque`). */
export const attaquePosee = (attaque: AttaqueEnCours): { pendingCascade: PendingCascade } => sequenceDe(etapeDAttaque(attaque));

/** L'offre de frappe suivante de `acteurId` au curseur (`etapeDAttaque.offreDeFrappe`). */
export const offrePosee = (acteurId: string): { pendingCascade: PendingCascade } =>
  sequenceDe({ id: 'attack-jet', kind: 'jetDAttaque', actorId: acteurId, annulable: {} });

/** Jette l'attaque qui tient la main dans `s`. */
export const lancerLAttaque = (s: Jeu): void => s.jetLancer('cascade', idDeLAttaque(s));
