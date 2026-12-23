import { estUnHeros } from '../engine/relations';
import type { Combatant, Destinee } from '../engine/types';
import { siegeDuHeros } from './sieges';
import type { Jeu } from './etat';
import { idDeRosterDuMembre } from './persistance/roster';
import {
  inscrireLeNouveauParticipant,
  participantDuSiege,
  type IdParticipantDeCampagne,
} from './participantsDeCampagne';

/** CRB 021 l.203 */
export interface EtatDeSuccessionDeDestinee {
  titulaireParHeros: Record<string, IdParticipantDeCampagne>;
  droits: { defuntId: string; participantId: IdParticipantDeCampagne; successeurId?: string }[];
  retires?: Record<string, HerosRetire>;
}

type HerosRetire =
  | { decede: true; damne?: never }
  /** LDB 19 l.89 */
  | { damne: true; decede?: never }
  | { decede?: never; damne?: never; destinee?: Destinee; fate?: number };

export function etatDuHerosRetire(s: EtatDeSuccessionDeDestinee, id: string): HerosRetire | undefined {
  return s.retires && Object.prototype.hasOwnProperty.call(s.retires, id) ? s.retires[id] : undefined;
}

function aRecuLeDestinDeLaSuccession(s: EtatDeSuccessionDeDestinee, id: string): boolean {
  return s.droits.some((droit) => droit.successeurId === id);
}

/** La succession `s` où l'entrée de roster du héros `heros` (`idDeRosterDuMembre`), sous laquelle il revient, a son
 *  titulaire et le droit qu'il a reçu. */
function sousSonEntreeDeRoster(s: EtatDeSuccessionDeDestinee, heros: Combatant): EtatDeSuccessionDeDestinee {
  const id = idDeRosterDuMembre(heros);
  const { titulaireParHeros, droits } = s;
  if (id === heros.id || !Object.prototype.hasOwnProperty.call(titulaireParHeros, heros.id)) return s;
  return {
    ...s,
    titulaireParHeros: { ...titulaireParHeros, [id]: titulaireParHeros[heros.id] },
    droits: droits.map((droit) => (droit.successeurId === heros.id ? { ...droit, successeurId: id } : droit)),
  };
}

/** La succession `avant` au départ du héros `heros` : ce qu'il reprendra (`reprendrePourLaDestinee`) sous l'id de son
 *  entrée de roster (`idDeRosterDuMembre`) ; décédé ou damné, il l'est aussi sous son `id`. CRB 021 l.203 */
export function retirerPourLaDestinee(avant: EtatDeSuccessionDeDestinee, heros: Combatant): EtatDeSuccessionDeDestinee {
  const s = sousSonEntreeDeRoster(avant, heros);
  const id = idDeRosterDuMembre(heros);
  const gardeSonDestin = aRecuLeDestinDeLaSuccession(s, id);
  if (!heros.deces && !heros.damned && !heros.destinee && !gardeSonDestin) return s;
  const retire = heros.deces ? { decede: true as const } : heros.damned ? { damne: true as const } : {
    ...(heros.destinee ? { destinee: heros.destinee } : {}),
    ...(gardeSonDestin ? { fate: heros.fate ?? 0 } : {}),
  };
  return { ...s, retires: { ...s.retires, ...(heros.deces || heros.damned ? { [heros.id]: retire } : {}), [id]: retire } };
}

export function reprendrePourLaDestinee(
  s: EtatDeSuccessionDeDestinee, heros: Combatant,
): { heros: Combatant; successionDeDestinee: EtatDeSuccessionDeDestinee } {
  const retire = etatDuHerosRetire(s, heros.id);
  if (!retire || retire.decede || retire.damne) return { heros, successionDeDestinee: s };
  const retires = { ...s.retires };
  delete retires[heros.id];
  return { heros: { ...heros, ...retire }, successionDeDestinee: { ...s, retires } };
}

type CampagneDeLaDestinee = Pick<Jeu, 'net' | 'participantsDeCampagne' | 'successionDeDestinee'>;

/** CRB 021 l.203 */
export function premierJeuPourLaDestinee(
  s: CampagneDeLaDestinee,
  heros: Combatant,
  siege: number,
): { heros: Combatant; etat: CampagneDeLaDestinee } {
  const { net, participantsDeCampagne, successionDeDestinee } = s;
  const etat = { net, participantsDeCampagne, successionDeDestinee };
  const { titulaireParHeros, droits } = successionDeDestinee;
  if (heros.dead || heros.kind !== 'heros' || heros.aiControlled || heros.patron !== undefined
    || !estUnHeros(heros) || Object.prototype.hasOwnProperty.call(titulaireParHeros, heros.id)) {
    return { heros, etat };
  }

  const connu = participantDuSiege(s, siege);
  const inscription = connu === undefined ? inscrireLeNouveauParticipant(s, siege) : undefined;
  const participant = connu ?? inscription?.participantId;
  if (participant === undefined) return { heros, etat };

  let supplement = 0;
  const droitsApres = droits.map((droit) => {
    if (droit.participantId !== participant || droit.successeurId !== undefined) return droit;
    supplement++;
    return { ...droit, successeurId: heros.id };
  });
  return {
    heros: supplement ? { ...heros, fate: (heros.fate ?? 0) + supplement } : heros,
    etat: {
      ...etat,
      ...inscription?.patch,
      successionDeDestinee: {
        ...successionDeDestinee,
        titulaireParHeros: { ...titulaireParHeros, [heros.id]: participant },
        droits: supplement ? droitsApres : droits,
      },
    },
  };
}

export function premierJeuDuGroupePourLaDestinee(
  s: CampagneDeLaDestinee, groupe: Combatant[],
): CampagneDeLaDestinee & { party: Combatant[] } {
  const { net, participantsDeCampagne, successionDeDestinee } = s;
  let etat = { net, participantsDeCampagne, successionDeDestinee };
  const party = groupe.map((heros) => {
    const premierJeu = premierJeuPourLaDestinee(etat, heros, siegeDuHeros(net, heros));
    etat = premierJeu.etat;
    return premierJeu.heros;
  });
  return { ...etat, party };
}
