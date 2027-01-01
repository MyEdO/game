import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Id } from '../../data/schemas/grammaire/ref';
import { minutesParSemaine, MINUTES_PER_DAY } from '../../engine/clock';
import type { EquipeDeRepaire } from '../equipes';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type {
  ReglageDuTour,
  OrdreDeCampagne,
  TourDeCampagne,
  PolitiqueDeFaction,
} from './etat';

/** Les levées du réglage `r`, faction par faction, dans leur ordre de déclaration. */
export const leveesDu = (r: ReglageDuTour) => Object.entries(r.levees ?? {}) as [Id<'faction'>, NonNullable<NonNullable<ReglageDuTour['levees']>[Id<'faction'>]>][];
/** Les réponses du réglage `r`, activité de poursuite par activité, dans leur ordre de déclaration. */
export const reponsesDu = (r: ReglageDuTour) => Object.entries(r.reponses ?? {}) as [Id<'activity'>, NonNullable<NonNullable<ReglageDuTour['reponses']>[Id<'activity'>]>][];

/** Les politiques du réglage `r`, faction par faction, dans leur ordre de déclaration. */
export const politiquesDu = (r: ReglageDuTour) => Object.entries(r.politiques ?? {}) as [Id<'faction'>, PolitiqueDeFaction][];

/** Les équipes du réglage `r`, sorte de repaire par sorte, dans leur ordre de déclaration. */
export const equipesDu = (r: ReglageDuTour) => Object.entries(r.equipes ?? {}) as [Id<'serviceDeLieu'>, EquipeDeRepaire][];

/** La durée du réglage `r` en minutes, la semaine à celle du catalogue `cat` (`minutesParSemaine`). */
export const dureeDuTour = (r: ReglageDuTour, cat: Catalogue): number =>
  typeof r.duree === 'number' ? r.duree : r.duree.semaines * minutesParSemaine(cat);

/** Les jours d'un tour de campagne ; 0 sans réglage du tour. PUR. */
export const joursDuTour = (s: Pick<Jeu, 'reglageDuTour'> & CatalogueDeLaPartie): number => (s.reglageDuTour ? dureeDuTour(s.reglageDuTour, s.catalogue) / MINUTES_PER_DAY : 0);

export const TENIR: OrdreDeCampagne = { verbe: 'tenir' };
export const TRAVAILLER: OrdreDeCampagne = { verbe: 'travailler' };
export const REJOINDRE: OrdreDeCampagne = { verbe: 'rejoindre' };
export const ASSAILLIR: OrdreDeCampagne = { verbe: 'assaillir' };
/** L'ordre d'une compagnie dont une offre prend le tour (`offreDEtablissementSchema.prendLeTour`) : elle tient, et n'en
 *  reçoit plus d'autre ce tour. MyEdO/game#7467 */
export const OCCUPER_LE_TOUR: OrdreDeCampagne = { verbe: 'tenir', occupee: true };

/** Le tour `numero` (1 par défaut) d'une partie neuve ouverte à la minute `debut` aux dés de la graine `graineDeLaPartie` : sa graine est la
 *  graine de reprise du tirage à l'ouverture (`RNGAGraine.graine`). */
export const premierTour = (debut: number, graineDeLaPartie: number, numero = 1): TourDeCampagne =>
  ({ numero, debut, graine: graineDeLaPartie >>> 0, ordres: {}, trajets: {}, rencontres: [] });
