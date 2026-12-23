import { initialNet, type Jeu, type NetState } from './etat';
import { t } from '../i18n';

/** CRB 021 l.203 */
export type IdParticipantDeCampagne = number;

export interface ParticipantDeCampagne {
  id: IdParticipantDeCampagne;
  nom: string;
}

export const PARTICIPANT_LOCAL: IdParticipantDeCampagne = 0;

/** Le réseau d'une partie relue : la table au même écran quand elle en est une (`EtatDeJeu.participantLocal`), chaque joueur (`participantsDeLaTable`) à son siège, la main au siège de la compagnie du groupe ; sinon une
 *  partie solo. MyEdO/game#6355 */
export function tableRouverte(s: Pick<Jeu, 'participantsDeCampagne' | 'participantLocal' | 'participantsDeLaTable' | 'compagnies' | 'compagnieDuGroupe'>): NetState {
  const solo = initialNet();
  if (s.participantLocal === null) return solo;
  const table = [PARTICIPANT_LOCAL, ...s.participantsDeLaTable];
  const main = s.compagnies.find((c) => c.id === s.compagnieDuGroupe)?.participant;
  const noms = new Map(s.participantsDeCampagne.map((p) => [p.id, p.nom]));
  return {
    ...solo, mode: 'hote',
    mySeat: main === undefined ? 0 : table.indexOf(main),
    seatNames: Object.fromEntries(table.map((id, siege) => [siege, noms.get(id) ?? s.participantLocal!])),
    participantParSiege: Object.fromEntries(s.participantsDeLaTable.map((id, i) => [i + 1, id])),
  };
}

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
): { participantId: IdParticipantDeCampagne; patch: CampagneAssise } | undefined {
  const { net } = s;
  if (net.mode !== 'hote' || siege === 0 || net.presence[siege] === 'absent' || participantDuSiege(s, siege) !== undefined) return undefined;
  const nom = net.seatNames[siege];
  if (!nom?.trim()) return undefined;
  const id = s.participantsDeCampagne.length + 1;
  return {
    participantId: id,
    patch: {
      participantsDeCampagne: [...s.participantsDeCampagne, { id, nom }],
      net: { ...net, participantParSiege: { ...net.participantParSiege, [siege]: id } },
    },
  };
}
