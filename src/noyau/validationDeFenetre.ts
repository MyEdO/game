/**
 * LA VALIDATION D'UNE FENÊTRE (#3369) : un seul verbe, `fenetreValider(fenetre)`, la fenêtre en argument. Chaque fenêtre
 * qui se valide le déclare dans son registre (`validation`, `modalArbiter.ts`) : le siège du monde, le quorum (chaque siège
 * requis se dit prêt, le dernier la valide) ou le monde au quorum. Ce qui ferme sa validation vit dans
 * `FERMETURES_DE_LA_VALIDATION`, son corps dans la table totale `ValidationsDeFenetre`, assemblée par
 * `fabriquesDuNoyau.ts`.
 */
import { catalogueDu } from '../engine/catalogueDu';
import { refusDeDecisionDeGroupe, siegeDuGesteDeFenetre } from './netOwnership';
import { garanti } from '../lib/garanti';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Get, Set } from './flowTypes';
import {
  estFenetreAValider,
  modalHolds,
  validationDeLaFenetre,
  type FenetreAValider,
} from './modalArbiter';
import { refuserGesteDuSiege } from './refusVisible';
import type { FermetureDuJet, RaisonDuRefus } from '../engine/raisonsDuRefus';
import { fermetureDuQuorum, jouerOuMarquer } from './sortieDeFenetre';
import { acteDeLInfirmerie } from './acteDeSoin';
import { noteDAubergeCouverte } from './ouvertureDuRepos';
import { semaineAReprendre } from './choixDeFenetre';
import { activitesDuNavireEnResolution } from './seaActivities';
import { interludeDrawPending } from './verdictsDInterlude/etat';
import { obligationDeRevenus } from './verdictsDInterlude/revenus';
import { fermetureDuRoundSuivant } from './chocDeBataille';
import type { GestesDe } from './classesDesActions';

/** Le verbe qui valide une fenêtre (`ActionsDuNoyau.fenetreValider`). */
export const VERBE_DE_VALIDATION = 'fenetreValider' as const satisfies keyof Pick<ActionsDuNoyau, 'fenetreValider'>;

/** Le corps de la validation de chaque fenêtre qui se valide, que seul `fenetreValider` appelle : une fenêtre qui
 *  déclare sa `validation` sans corps ne compile pas. */
export type ValidationsDeFenetre = { readonly [F in FenetreAValider]: () => void };

type JeuAValider = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qui ferme maintenant la validation d'une fenêtre ouverte, au-delà de son quorum : la note de la halte que les
 *  bourses du groupe ne couvrent pas (LDB 66), les Événements de la période encore à tirer (LDB 22 l.5), les Revenus qu'un
 *  héros doit et peut encore prendre (`obligationDeRevenus`, ADE3 09 l.31, l.55), l'échoppe ou la modale ouverte par-dessus
 *  l'interlude (`modalHolds`), une échoppe sans achat à répartir, la semaine en mer dont
 *  un choix n'est plus ouvert (`semaineAReprendre`), une infirmerie où aucun acte ne s'offre (`acteDeLInfirmerie`), le Tir rapide qui attend sa cible, le Round de bataille dont le Test spectaculaire reste à jouer (`fermetureDuRoundSuivant`). */
export const FERMETURES_DE_LA_VALIDATION: { readonly [F in FenetreAValider]?: (s: JeuAValider) => FermetureDuJet | null } = {
  repos: (s) => (noteDAubergeCouverte(s, catalogueDu(s)) ? null : 'noteNonCouverte'),
  interlude: (s) => {
    if (interludeDrawPending(s)) return 'evenementsATirer';
    if (Object.keys(s.interlude?.perHero ?? {}).some((id) => obligationDeRevenus(s, id) !== undefined)) return 'revenusObliges';
    return s.merchant || modalHolds(s) ? 'actionEngagee' : null;
  },
  marchand: (s) => (s.merchant?.pendingDistribution?.length ? null : 'rienARepartir'),
  activitesEnMer: (s) => {
    if (activitesDuNavireEnResolution(s.pendingSeaActivities)) return 'actionEngagee';
    return semaineAReprendre(s) ? 'choixAReprendre' : null;
  },
  infirmerie: (s) => (acteDeLInfirmerie(s) ? null : 'nonOffert'),
  debutDuRound: (s) => (s.preemptAiming ? 'actionEngagee' : null), // LDB 11 l.103
  batailleDeMasse: fermetureDuRoundSuivant,
};

/** Ce qui ferme la validation de `fenetre` maintenant : son verdict (`FERMETURES_DE_LA_VALIDATION`), puis son quorum
 *  (`fermetureDuQuorum`). */
export function fermetureDeLaValidation(s: JeuAValider, fenetre: FenetreAValider): FermetureDuJet | null {
  const validation = validationDeLaFenetre(fenetre);
  return validation ? FERMETURES_DE_LA_VALIDATION[fenetre]?.(s) ?? fermetureDuQuorum(s, validation) : null;
}

/** Ce qui refuse la validation de `fenetre` venue d'une frontière (JSON d'un hôte, intention d'un siège) : une fenêtre
 *  qui ne se valide pas, une fenêtre fermée, la validation du monde au siège qui ne la tient pas (`refusDeDecisionDeGroupe`), ce qui ferme sa validation
 *  maintenant (`fermetureDeLaValidation`) ; `null` : elle se joue. */
export function refusDeLaValidation(s: JeuAValider, fenetre: unknown): RaisonDuRefus | null {
  return estFenetreAValider(fenetre) ? refusDeLaValidationNommee(s, fenetre) : { motif: 'fenetreSansValidation' };
}

/** Ce qui refuse la validation de `fenetre` maintenant (`refusDeLaValidation`) ; `null` : elle se joue. */
export function refusDeLaValidationNommee(s: JeuAValider, fenetre: FenetreAValider): RaisonDuRefus | null {
  const validation = garanti(validationDeLaFenetre(fenetre), fenetre, 'validation déclarée');
  if (!validation.ouverte(s)) return { motif: 'fenetreFermee' };
  const duMonde = validation.qui === 'monde' ? refusDeDecisionDeGroupe(s) : null;
  if (duMonde) return duMonde;
  const fermee = fermetureDeLaValidation(s, fenetre);
  return fermee && { motif: 'jetFerme', fermeture: fermee };
}

/** Les actions que `creerValidationDeFenetre` joue. */
export interface ValidationDeFenetre {
  /** Valide la fenêtre `fenetre`, que son registre déclare se valider (`validation`, `modalArbiter.ts`) : à quorum,
   *  marque prêt le siège qui décide (`decidingSeat`) et la valide au quorum ; refusé, et dit, hors de ce que sa
   *  déclaration ouvre (`refusDeLaValidation`). */
  fenetreValider: (fenetre: FenetreAValider) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  fenetreValider: {
    classe: 'invité', qui: (s, siege, [fenetre]) => siegeDuGesteDeFenetre(validationDeLaFenetre(fenetre), s, siege),
  },
} as const satisfies GestesDe<ValidationDeFenetre>;

/** Le verbe de validation du noyau sur `get`/`set` : il refuse, et le dit, la validation que `refusDeLaValidation`
 *  refuse, sinon joue le corps de la fenêtre (`validations`), au quorum pour une fenêtre à quorum (`jouerOuMarquer`). */
export function creerValidationDeFenetre(get: Get, set: Set, validations: ValidationsDeFenetre): Pick<ActionsDuNoyau, 'fenetreValider'> {
  return {
    fenetreValider: (fenetre) => {
      const refus = refusDeLaValidation(get(), fenetre);
      if (refus) { refuserGesteDuSiege(get, set, refus); return; }
      jouerOuMarquer(get, set, validationDeLaFenetre(fenetre)!, validations[fenetre]);
    },
  };
}
