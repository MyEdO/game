import type { Jeu, NetState } from './etat';
import { t } from '../i18n';

/** CRB 021 l.203 */
export type IdParticipantDeCampagne = number;

export interface ParticipantDeCampagne {
  id: IdParticipantDeCampagne;
  nom: string;
}

export const PARTICIPANT_LOCAL: IdParticipantDeCampagne = 0;

type CampagneAssise = Pick<Jeu, 'net' | 'participantsDeCampagne'>;

export function participantsConnus(s: Pick<Jeu, 'participantsDeCampagne'>): ParticipantDeCampagne[] {
  return [{ id: PARTICIPANT_LOCAL, nom: t('coop.participant.local') }, ...s.participantsDeCampagne];
}

export function participantDuSiege(s: Pick<Jeu, 'net'>, siege: number): IdParticipantDeCampagne | undefined {
  if (siege === 0) return PARTICIPANT_LOCAL;
  if (s.net.mode === 'local' || s.net.presence[siege] === 'absent') return undefined;
  const participant = s.net.participantParSiege[siege];
  return participant === PARTICIPANT_LOCAL ? undefined : participant;
}

/** Le siège qui porte le participant `id`, présent ou en reconnexion ; `undefined` : il n'est pas à la table. */
export function siegeDuParticipant(net: Pick<NetState, 'participantParSiege'>, id: IdParticipantDeCampagne): number | undefined {
  if (id === PARTICIPANT_LOCAL) return 0;
  const place = Object.entries(net.participantParSiege).find(([, participant]) => participant === id);
  return place && Number(place[0]);
}

export function sansParticipantDuSiege(net: NetState, siege: number): NetState {
  if (net.participantParSiege[siege] === undefined) return net;
  const participantParSiege = { ...net.participantParSiege };
  delete participantParSiege[siege];
  return { ...net, participantParSiege };
}

export function inscrireLeNouveauParticipant(
  s: CampagneAssise,
  siege: number,
): { participantId: IdParticipantDeCampagne; patch: CampagneAssise & Pick<Jeu, 'joueurLocal'> } | undefined {
  const { net } = s;
  if (net.mode !== 'hote' || siege === 0 || net.presence[siege] === 'absent' || participantDuSiege(s, siege) !== undefined) return undefined;
  const nom = net.seatNames[siege];
  if (!nom?.trim()) return undefined;
  const id = s.participantsDeCampagne.length + 1;
  return {
    participantId: id,
    patch: {
      participantsDeCampagne: [...s.participantsDeCampagne, { id, nom }],
      joueurLocal: net.seatNames[0] ?? null,
      net: { ...net, participantParSiege: { ...net.participantParSiege, [siege]: id } },
    },
  };
}
