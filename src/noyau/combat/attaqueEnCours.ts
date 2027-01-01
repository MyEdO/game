/**
 * L'ATTAQUE EN COURS, celle qu'une étape de la séquence joue (`meta.coup`, `etapeDAttaque.ts`), lue et réglée où que vive son étape,
 * et l'offre de frappe suivante, sur laquelle une frappe se déclare (#5636).
 */
import { garanti } from '../../lib/garanti';
import { etapeEnAttente } from '../sequenceOuverte';
import { attaqueDeLEtape, avecLAttaque, chargeDuCoup, offreDeFrappe } from '../etapeDAttaque';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { AttaqueDue, AttaqueEnCours } from '../pendings/attaque';
import type { CascadeStep, PendingCascade } from '../pendings/cascade';

type Sequences = Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>;

/** L'étape qui attend de jouer une attaque déclarée (`etapeEnAttente`). */
const etapeDeLAttaque = (s: Sequences): CascadeStep | null => etapeEnAttente(s, (st) => !!st.meta?.coup);

/** L'attaque en cours, lue de son étape ; `null` : aucune. PUR. */
export const attaqueEnCours = (s: Sequences): AttaqueEnCours | null => attaqueDeLEtape(etapeDeLAttaque(s) ?? undefined);

/** L'offre de frappe suivante de `acteurId`, de quiconque sans lui, dans la séquence ouverte ; `null` : aucune. PUR. */
export const offreEnAttente = ({ pendingCascade }: Pick<Jeu, 'pendingCascade'>, acteurId?: string): CascadeStep | null =>
  etapeEnAttente({ pendingCascade, suspendedCascades: [] }, (st) => offreDeFrappe(st) && (acteurId === undefined || st.actorId === acteurId));

/** La frappe suivante de la séquence ouverte : son offre, à défaut le maillon de Frappe Mortelle déclaré sur elle. PUR. */
export const frappeSuivante = (s: Pick<Jeu, 'pendingCascade'>): CascadeStep | null =>
  offreEnAttente(s) ?? etapeEnAttente({ ...s, suspendedCascades: [] }, (st) => !!attaqueDeLEtape(st)?.cleave);

/** L'étape `etape` joue l'attaque `attaque`, à son enjeu (`chargeDuCoup`), où que vive sa séquence. */
function poserSurLEtape(get: Get, set: SetFn, etape: CascadeStep, attaque: AttaqueEnCours): void {
  const { stake } = chargeDuCoup(attaque, get().catalogue);
  const dans = (pc: PendingCascade): PendingCascade =>
    (pc.participants.includes(etape) ? { ...pc, participants: pc.participants.map((st) => (st === etape ? { ...avecLAttaque(st, attaque), stake } : st)) } : pc);
  set((s) => ({ pendingCascade: s.pendingCascade && dans(s.pendingCascade), suspendedCascades: s.suspendedCascades.map(dans) }));
}

/** L'attaque en cours se règle : `regler` rend ce qui en change. */
export function reglerLAttaque(get: Get, set: SetFn, patch: Partial<AttaqueEnCours>): void {
  const etape = garanti(etapeDeLAttaque(get()), 'attaque', 'étape de l’attaque réglée');
  poserSurLEtape(get, set, etape, { ...garanti(attaqueDeLEtape(etape), etape.id, 'attaque réglée'), ...patch } as AttaqueEnCours);
}

/** La frappe `attaque` se déclare sur l'offre que le coup précédent a poussée (`reconcilierLOffre`). */
export function declarerSurLOffre(get: Get, set: SetFn, attaque: AttaqueDue): void {
  poserSurLEtape(get, set, garanti(offreEnAttente(get(), attaque.attackerId), attaque.attackerId, 'offre de frappe suivante'), attaque);
}
