import { entreeDePiste } from '../engine/journal';
import { estUnHeros } from '../engine/relations';
import type { Combatant, Destinee } from '../engine/types';
import type { PlayerText } from '../i18n/playerText';
import { refusDeRattacherUnParticipant, siegeDuHeros } from './sieges';
import type { Jeu, NetState } from './etat';
import type { Get, Set } from './flowTypes';
import { idDeRosterDuMembre } from './persistance/roster';
import {
  inscrireLeNouveauParticipant,
  participantDuSiege,
  siegeDuParticipant,
  type IdParticipantDeCampagne,
} from './participantsDeCampagne';

/** Ce qu'un joueur tient d'un héros sorti pour son prochain : un Point de Destin (CRB 021 l.203), des PX (LDB 06 l.482,
 *  LDB 06 l.524 ; LDB 10 l.313 ; DPG 22 l.73), ou les Ambitions que reprend un parent (`ambitions`), offertes au successeur une fois (`offerte`,
 *  `proposerLesReprises`, DPG 22 l.73). */
type DonDeSuccession = { don: 'destin' } | { don: 'px'; px: number } | { don: 'ambitions'; nom: PlayerText; ambitions: string[]; offerte?: true };

/** Un don, reçu au premier jeu du successeur (`premierJeuDuHeros`). */
export type DroitDeSuccession = {
  sortantId: string; participantId: IdParticipantDeCampagne; successeurId?: string;
} & DonDeSuccession;

/** CRB 021 l.203 ; MyEdO/game#7318 */
export interface EtatDeSuccession {
  titulaireParHeros: Record<string, IdParticipantDeCampagne>;
  droits: DroitDeSuccession[];
  retires?: Record<string, HerosRetire>;
}

/** Ajoute à `s` le droit que `droit` ouvre au joueur de son sortant, une fois par sortant et par don ; `s` inchangé sans
 *  joueur connu (`titulaireParHeros`). */
export function ouvrirLeDroit(s: EtatDeSuccession, sortantId: string, don: DonDeSuccession): EtatDeSuccession {
  const participantId = joueurDe(s, sortantId);
  if (participantId === undefined || s.droits.some((d) => d.sortantId === sortantId && d.don === don.don)) return s;
  return { ...s, droits: [...s.droits, { sortantId, participantId, ...don }] };
}

/** La part des PX gagnés par `h` qui revient au prochain héros de son joueur. LDB 06 l.482, l.524 ; LDB 10 l.313 ; DPG 22 l.73 */
export const partDuSuccesseur = (h: Combatant): number => Math.floor((h.xpGagnes ?? 0) / 2);

/** Ouvre au joueur de `heros`, sorti par `sortie`, son droit à `px` PX pour son prochain héros, et le dit au journal. */
export function transmettre(get: Get, set: Set, heros: { id: string; nom: PlayerText }, sortie: 'retraite' | 'mort', px: number): void {
  set((s) => ({ succession: ouvrirLeDroit(s.succession, heros.id, { don: 'px', px }) }));
  get().ecrireAuJournal(entreeDePiste({ genre: 'succession', sortie, heros, px }));
}

/** Le joueur qui a joué le héros `id` le premier. CRB 021 l.203 */
export const joueurDe = ({ titulaireParHeros }: EtatDeSuccession, id: string): IdParticipantDeCampagne | undefined =>
  (Object.prototype.hasOwnProperty.call(titulaireParHeros, id) ? titulaireParHeros[id] : undefined);

type HerosRetire =
  | { sortie: SortieDefinitive }
  | { sortie?: never; destinee?: Destinee; fate?: number };

/** Ce qui sort un héros du jeu sans retour. LDB 19 l.89 ; LDB 06 l.482-484 */
export const SORTIES_DEFINITIVES = ['decede', 'damne', 'retraite'] as const;
type SortieDefinitive = (typeof SORTIES_DEFINITIVES)[number];

export const sortieDe = (h: Combatant): SortieDefinitive | undefined => (h.deces ? 'decede' : h.damned ? 'damne' : h.retraite ? 'retraite' : undefined);

export function etatDuHerosRetire(s: Pick<EtatDeSuccession, 'retires'>, id: string): HerosRetire | undefined {
  return s.retires && Object.prototype.hasOwnProperty.call(s.retires, id) ? s.retires[id] : undefined;
}

function aRecuLeDestinDeLaSuccession(s: EtatDeSuccession, id: string): boolean {
  return s.droits.some((droit) => droit.don === 'destin' && droit.successeurId === id);
}

/** La succession `s` où l'entrée de roster du héros `heros` (`idDeRosterDuMembre`), sous laquelle il revient, a son
 *  titulaire et les droits qu'il a reçus. */
function sousSonEntreeDeRoster(s: EtatDeSuccession, heros: Combatant): EtatDeSuccession {
  const id = idDeRosterDuMembre(heros);
  const joueur = joueurDe(s, heros.id);
  if (id === heros.id || joueur === undefined) return s;
  return {
    ...s,
    titulaireParHeros: { ...s.titulaireParHeros, [id]: joueur },
    droits: s.droits.map((droit) => (droit.successeurId === heros.id ? { ...droit, successeurId: id } : droit)),
  };
}

/** La succession `avant` au départ du héros `heros` : ce qu'il reprendra (`reprendreLeHeros`) sous l'id de son entrée de
 *  roster (`idDeRosterDuMembre`) ; sorti sans retour (`sortieDe`), il l'est aussi sous son `id`. CRB 021 l.203 */
export function inscrireLeRetrait(avant: EtatDeSuccession, heros: Combatant): EtatDeSuccession {
  const s = sousSonEntreeDeRoster(avant, heros);
  const id = idDeRosterDuMembre(heros);
  const gardeSonDestin = aRecuLeDestinDeLaSuccession(s, id);
  const sortie = sortieDe(heros);
  if (!sortie && !heros.destinee && !gardeSonDestin) return s;
  const retire = sortie ? { sortie } : {
    ...(heros.destinee ? { destinee: heros.destinee } : {}),
    ...(gardeSonDestin ? { fate: heros.fate ?? 0 } : {}),
  };
  return { ...s, retires: { ...s.retires, ...(sortie ? { [heros.id]: retire } : {}), [id]: retire } };
}

export function reprendreLeHeros(
  s: EtatDeSuccession, heros: Combatant,
): { heros: Combatant; succession: EtatDeSuccession } {
  const retire = etatDuHerosRetire(s, heros.id);
  if (!retire || retire.sortie) return { heros, succession: s };
  const { retires = {}, ...sans } = s;
  const { [heros.id]: _revenu, ...autres } = retires;
  return { heros: { ...heros, ...retire }, succession: { ...sans, ...(Object.keys(autres).length ? { retires: autres } : {}) } };
}

type CampagneDesSuccessions = Pick<Jeu, 'net' | 'participantsDeCampagne' | 'joueurLocal' | 'succession'>;

/** Au premier jeu de `heros` par le siège `siege`, son joueur s'inscrit (`titulaireParHeros`) et `heros` reçoit chaque droit
 *  que ce joueur tient encore (`DroitDeSuccession`). CRB 021 l.203 ; LDB 06 l.482 ; DPG 22 l.73 */
export function premierJeuDuHeros(
  s: CampagneDesSuccessions,
  heros: Combatant,
  siege: number,
): { heros: Combatant; etat: CampagneDesSuccessions } {
  const { net, participantsDeCampagne, joueurLocal, succession } = s;
  const etat = { net, participantsDeCampagne, joueurLocal, succession };
  const { titulaireParHeros, droits } = succession;
  if (heros.dead || heros.camp !== 'groupe' || heros.aiControlled || heros.patron !== undefined
    || !estUnHeros(heros) || Object.prototype.hasOwnProperty.call(titulaireParHeros, heros.id)) {
    return { heros, etat };
  }

  const connu = participantDuSiege(s, siege);
  const inscription = connu === undefined ? inscrireLeNouveauParticipant(s, siege) : undefined;
  const participant = connu ?? inscription?.participantId;
  if (participant === undefined) return { heros, etat };

  let destin = 0;
  let px = 0;
  const droitsApres = droits.map((droit) => {
    if (droit.participantId !== participant || droit.successeurId !== undefined) return droit;
    if (droit.don === 'destin') destin++;
    else if (droit.don === 'px') px += droit.px;
    return { ...droit, successeurId: heros.id };
  });
  return {
    heros: destin || px ? { ...heros, ...(destin ? { fate: (heros.fate ?? 0) + destin } : {}), ...(px ? { xp: (heros.xp ?? 0) + px } : {}) } : heros,
    etat: {
      ...etat,
      ...inscription?.patch,
      succession: {
        ...succession,
        titulaireParHeros: { ...titulaireParHeros, [heros.id]: participant },
        droits: droitsApres,
      },
    },
  };
}

export function premierJeuDuGroupe(
  s: CampagneDesSuccessions, groupe: Combatant[],
): CampagneDesSuccessions & { party: Combatant[] } {
  const { net, participantsDeCampagne, joueurLocal, succession } = s;
  let etat = { net, participantsDeCampagne, joueurLocal, succession };
  const party = groupe.map((heros) => {
    const premierJeu = premierJeuDuHeros(etat, heros, siegeDuHeros(net, heros));
    etat = premierJeu.etat;
    return premierJeu.heros;
  });
  return { ...etat, party };
}

/** Le réseau où le participant `id` s'assied au siège `siege` : il y retrouve les héros du groupe qu'il a joués (`joueurDe`),
 *  hors de ceux que l'hôte a remis à un autre joueur. CRB 021 l.203 ; MyEdO/game#6355 */
export function rattacherLeParticipant(
  s: Pick<Jeu, 'net' | 'participantsDeCampagne' | 'party' | 'succession'>, id: IdParticipantDeCampagne, siege: number,
): NetState {
  const { net } = s;
  if (net.mode !== 'hote' || refusDeRattacherUnParticipant(s, id, siege) || participantDuSiege(s, siege) === id) return net;
  const participantParSiege = Object.fromEntries(Object.entries(net.participantParSiege).filter(([, participant]) => participant !== id));
  const quittes = [0, siegeDuParticipant(net, id)];
  const siens = s.party.filter((h) => joueurDe(s.succession, h.id) === id && quittes.includes(siegeDuHeros(net, h)));
  return {
    ...net, participantParSiege: { ...participantParSiege, [siege]: id },
    ownership: { ...net.ownership, ...Object.fromEntries(siens.map((h) => [h.id, siege])) },
  };
}
