/**
 * LA VALIDATION D'UNE FENÊTRE (#3369) : un seul verbe, `fenetreValider(fenetre)`, la fenêtre en argument. Chaque fenêtre
 * qui se valide le déclare dans son registre (`validation`, `modalArbiter.ts`) : le siège du monde, le quorum (chaque siège
 * requis se dit prêt, le dernier la valide) ou le monde au quorum. Ce qui ferme sa validation vit dans
 * `FERMETURES_DE_LA_VALIDATION`, son corps dans la table totale `ValidationsDeFenetre`, assemblée par
 * `fabriquesDuNoyau.ts`.
 */
import { t } from '../i18n';
import { catalogueDu } from '../engine/catalogueDu';
import { refusDeDecisionDeGroupe } from './netOwnership';
import { garanti } from '../lib/garanti';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Get, Set } from './flowTypes';
import { libelleDeLaFermeture } from './libelles';
import { estFenetreAValider, seanceDuChapitre, validationDeLaFenetre, type FenetreAValider } from './modalArbiter';
import { refuserGesteDuSiege } from './refusVisible';
import type { FermetureDuJet } from '../engine/journal';
import { fermetureDuQuorum, jouerOuMarquer } from './sortieDeFenetre';
import { noteDAubergeCouverte } from './restFlow';
import { semaineAReprendre } from './choixDeFenetre';
import { activitesDuNavireEnResolution } from './seaActivities';
import { interludeDrawPending, obligationDeRevenus } from './verdictsDInterlude';
import { fermetureDuRoundSuivant } from './massBattleFlow';
import { humanizeRefus } from './codex/humanize';

/** Le verbe qui valide une fenêtre (`ActionsDuNoyau.fenetreValider`). */
export const VERBE_DE_VALIDATION = 'fenetreValider' as const satisfies keyof Pick<ActionsDuNoyau, 'fenetreValider'>;

/** Le corps de la validation de chaque fenêtre qui se valide, que seul `fenetreValider` appelle : une fenêtre qui
 *  déclare sa `validation` sans corps ne compile pas. */
export type ValidationsDeFenetre = { readonly [F in FenetreAValider]: () => void };

type JeuAValider = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qui ferme maintenant la validation d'une fenêtre ouverte, au-delà de son quorum : la note de la halte que les
 *  bourses du groupe ne couvrent pas (LDB 66), les Événements de la période encore à tirer (LDB 22 l.5), une échoppe sans
 *  achat à répartir, les Revenus qu'un héros doit et peut encore prendre (`obligationDeRevenus`, ADE3 09 l.31, l.55), la
 *  fin de séance que le récap de chapitre termine, la semaine en mer dont un choix n'est plus ouvert
 *  (`semaineAReprendre`), le Round de bataille dont le Test spectaculaire reste à jouer (`fermetureDuRoundSuivant`). */
export const FERMETURES_DE_LA_VALIDATION: { readonly [F in FenetreAValider]?: (s: JeuAValider) => FermetureDuJet | null } = {
  repos: (s) => (noteDAubergeCouverte(s, catalogueDu(s)) ? null : 'noteNonCouverte'),
  interlude: (s) => {
    if (interludeDrawPending(s)) return 'evenementsATirer';
    if (Object.keys(s.interlude?.perHero ?? {}).some((id) => obligationDeRevenus(s, id) !== undefined)) return 'revenusObliges';
    const cascade = s.pendingCascade?.purpose;
    return s.merchant || cascade === 'interlude' || (s.interlude?.phase === 'achats' && cascade === 'test')
      ? 'actionEngagee' : null;
  },
  marchand: (s) => (s.merchant?.pendingDistribution?.length ? null : 'rienARepartir'),
  finDeSeance: seanceDuChapitre,
  activitesEnMer: (s) => {
    if (activitesDuNavireEnResolution(s.pendingSeaActivities)) return 'actionEngagee';
    return semaineAReprendre(s) ? 'choixAReprendre' : null;
  },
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
export function refusDeLaValidation(s: JeuAValider, fenetre: unknown): string | null {
  return estFenetreAValider(fenetre) ? refusDeLaValidationNommee(s, fenetre) : t('validation.refus.inconnue');
}

/** Ce qui refuse la validation de `fenetre` maintenant (`refusDeLaValidation`) ; `null` : elle se joue. */
export function refusDeLaValidationNommee(s: JeuAValider, fenetre: FenetreAValider): string | null {
  const validation = garanti(validationDeLaFenetre(fenetre), fenetre, 'validation déclarée');
  if (!validation.ouverte(s)) return t('validation.refus.fermee');
  const duMonde = validation.qui === 'monde' ? refusDeDecisionDeGroupe(s) : null;
  if (duMonde) return humanizeRefus(duMonde, catalogueDu(s));
  const fermee = fermetureDeLaValidation(s, fenetre);
  return fermee && libelleDeLaFermeture(fermee);
}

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
