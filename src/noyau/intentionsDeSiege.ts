/**
 * Allowlist des actions du noyau qu'un siège peut demander (intents) : la classe `invité` (le geste sur ce que possède un
 * combattant, un héros, un objet ou une possession, que la route du verbe donne au siège de son propriétaire,
 * `netOwnership.intentAllowedFor`, #5287), les verbes de jet (`coopFlowIntents`, au siège du porteur du jet) et la classe
 * `monde`, que joue le siège du monde (#4813). La classe de chaque action vit à `classesDesActions.ts`.
 *
 * Chez l'invité, `transmettreLesIntentions` n'enrobe que l'allowlist. Par une `Partie` (`Partie.envoyer`), une intention
 * se juge d'abord au siège qui l'envoie (`refusDeLIntention`) : un verbe `monde` hors du siège du monde, chez l'hôte un
 * verbe `invité` ou de jet que sa route refuse au siège local, et chez l'invité un verbe `hôte` ou une intention à siège,
 * se refusent avant tout effet ou envoi. Chez l'hôte, toute intention d'un siège passe par `appliquerLIntentionDUnSiege`.
 */
import { coopFlowIntents, type FLOW_VERBS } from './flowVerbs';
import type { Get } from './flowTypes';
import type { Jeu } from './etat';
import { compagnieTenueDeLIntention, intentAllowedFor, refusDeDecisionDeGroupe, withActingSeat } from './netOwnership';
import { ACTIONS_DU_MONDE, ACTIONS_INVITEES, CLASSE_DES_ACTIONS_DU_NOYAU, type ActionDeClasse, type ClasseCoop } from './classesDesActions';
import { worldSeat } from './sieges';
import { refusDeLaTenue } from './compagnies';
import { t } from '../i18n';
import { ligneDeTexte } from '../engine/journal';

type Table = typeof FLOW_VERBS;

export type Majuscule = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N' | 'O' | 'P' | 'Q'
  | 'R' | 'S' | 'T' | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z';
type Minuscule = Lowercase<Majuscule>;
/** Site qui pose un flux sans action de store : `<module>.<fonction>`. */
export type SiteInterne = `${string}${Minuscule}.${Minuscule}${string}`;

/** Les verbes de jet (`coopFlowIntents`). */
const VERBES_DE_JET_COOP: ReadonlySet<string> = new Set(coopFlowIntents());
/** La classe coop d'une action : sa ligne de `CLASSE_DES_ACTIONS_DU_NOYAU`, `invité` pour un verbe de jet
 *  (`coopFlowIntents`). */
function classeDe(action: string): ClasseCoop | undefined {
  return (CLASSE_DES_ACTIONS_DU_NOYAU as Readonly<Record<string, ClasseCoop>>)[action] ?? (VERBES_DE_JET_COOP.has(action) ? 'invité' : undefined);
}

/** Le refus du siège LOCAL (`net.mySeat`) pour l'appel `appel`, par la route de son verbe (`intentAllowedFor`), celle qui
 *  juge son intention chez l'hôte : afficher et agir ne répondent pas différemment (#5298). Un geste dont un sujet est tenu
 *  par l'IA (`compagnieTenueDeLIntention`) se refuse à tout siège, solo compris (#5214). Sinon `null` en solo, pour un verbe
 *  que la table ne route pas au siège (ni `invité`, ni de jet, ni `monde`), ou que la route donne à ce siège ; le geste
 *  qu'elle donne au siège du monde dit le refus de la décision de groupe (`refusDeDecisionDeGroupe`), tout autre
 *  `coop.intentRefused`. */
export function refusDuSiege(s: Jeu, appel: { type: string; args?: readonly unknown[] }): string | null {
  const args = [...(appel.args ?? [])];
  const tenue = refusDeLaTenue(compagnieTenueDeLIntention(s, appel.type, args));
  if (tenue) return tenue;
  if (s.net.mode === 'local') return null;
  const classe = classeDe(appel.type);
  if (classe !== 'invité' && classe !== 'monde') return null;
  if (intentAllowedFor(s, s.net.mySeat, appel.type, args)) return null;
  return (intentAllowedFor(s, worldSeat(s), appel.type, args) ? refusDeDecisionDeGroupe(s) : null) ?? t('coop.intentRefused');
}

/** Le refus de l'intention au siège qui l'envoie, avant tout effet ou envoi ; `null` : elle se joue ou part.
 *  - sans siège, un verbe `monde`, et hors d'un invité un verbe `invité` ou de jet : le refus du siège local
 *    (`refusDuSiege`), la même route qui juge l'intention d'un siège chez l'hôte (#5287). Chez un invité, l'intention
 *    d'un verbe `invité` part : l'hôte la juge ; portée d'un siège, la route la juge chez l'hôte
 *    (`appliquerLIntentionDUnSiege`) ;
 *  - chez un invité, une intention qui porte un siège (#3009), ou dont le verbe est de classe `hôte` (#2895). */
export function refusDeLIntention(s: Jeu, intention: { type: string; args?: readonly unknown[]; siege?: number }): string | null {
  const classe = classeDe(intention.type);
  if (intention.siege === undefined && (classe === 'monde' || s.net.mode !== 'invite')) {
    const refus = refusDuSiege(s, intention);
    if (refus) return refus;
  }
  if (s.net.mode !== 'invite') return null;
  if (intention.siege !== undefined) return t('coop.siegeHoteSeul');
  if (classe !== 'hôte') return null;
  return t('coop.hoteSeul');
}

/** Allowlist côté hôte / interception côté invité : la classe `invité`, les verbes de jet, et la classe `monde`, que le
 *  siège du monde invité envoie. */
export const GUEST_INTENTS: ReadonlySet<string> = new Set([...ACTIONS_INVITEES, ...VERBES_DE_JET_COOP, ...ACTIONS_DU_MONDE]);

type FluxMono = { [K in keyof Table]: Table[K] extends { kind: 'mono' } ? K : never }[keyof Table];
type Ouvreurs<C extends ClasseCoop> = readonly [ActionDeClasse<C>, ...ActionDeClasse<C>[]];
/**
 * OUVERTURE de chaque flux mono — total sur `FluxMono` : sans ouvreur atteignable, ses verbes exposés
 * sont une surface MORTE. Au moins un des trois champs, cumulables :
 *  - `parInvite` : ouvreurs qu'un invité doit pouvoir demander (classe `invité`) ;
 *  - `parMonde` : ouvreurs d'une décision de groupe, au siège du monde (classe `monde`) ;
 *  - `interne` : aucune action de store n'ouvre ce flux — la valeur NOMME le site qui le pose.
 * Le jet, une fois ouvert, est joué ENTIER par le siège de son porteur (verbes de jet, clôture comprise, routes de
 * `netOwnership`). Ses ouvreurs `parMonde` fixent leur classe dans `TableDesClasses` : la table n'est donc
 * vérifiée qu'après sa déclaration (`_ouvertureTotale`).
 */
export type Ouverture = { parInvite?: Ouvreurs<'invité'>; parMonde?: Ouvreurs<'monde'>; interne?: SiteInterne }
  & ({ parInvite: unknown } | { parMonde: unknown } | { interne: unknown });
const OUVERTURE_DES_FLUX = {
  attaque: { parInvite: ['cliquerLaCase'] },
  defense: { interne: 'réaction : combatFlow.maybeOpenDefense / openSurfacedDefense' },
  incantation: { parInvite: ['cliquerLaCase', 'incanterLeSort'] },
  desengagement: { parInvite: ['rompreLEngagement'] },
  auContact: { parInvite: ['cliquerLaCase'] }, // ciblage (targetingModes.attackClickCommit)
  empoignade: { parInvite: ['cliquerLaCase'] }, // ciblage (targetingModes.attackClickCommit)
  battement: { parInvite: ['faireUnBattement'] },
  distraire: { parInvite: ['tenterDeDistraire'] },
  manoeuvre: { parInvite: ['cliquerLaCase'] }, // manœuvre de créature : ciblage (targetingModes.attackClickCommit)
  course: { parInvite: ['cliquerLaCase'] }, // course armée (combatSlice.cliquerLaCaseDuCombat)
  rechargement: { parInvite: ['rechargerLArme'] },
  // Main ensanglantée (AA 07 l.117) : posé par l'ouverture d'attaque (interne) ET par la 2ᵉ frappe à
  // deux armes, que joue le clic du combattant.
  mainEnsanglantee: { parInvite: ['cliquerLaCase'], interne: 'combatFlow.openAttackCascade (Test par Action)' },
  recuperation: { parInvite: ['seRemettreDeLEtat'] },
  focalisation: { parInvite: ['focaliserLeSort'] },
  dissipation: { parInvite: ['dissiperLeSort'] },
  frenesie: { parInvite: ['entrerEnFrenesie'] },
  approche: { parInvite: ['cliquerLaCase'] }, // gate de Peur (combatSlice.fearGateBlocks)
  protection: { parInvite: ['cliquerLaCase'] }, // ciblage (targetingModes.attackClickCommit)
  // Combat : ciblage (targetingModes). Infirmerie : le brouillon de l'ouverture et du patient choisi (`brouillonTenu`).
  soins: { parInvite: ['cliquerLaCase', 'fenetreChoisir'], parMonde: ['ouvrirLeMedecin'] },
  chirurgie: { interne: 'medicFlow.lancerLActeDeSoin (jetLancer d’un acte d’opération ou de sa reprise)' },
  corruption: { interne: 'exposition/seuil : combatEffects (Effect) et corruptionFlow.gainCorruption' },
  test: { parMonde: ['tenterLeTest'], interne: 'combatEffects.openSkillTest (Effet de scène, dialogue, consommable)' },
  fuiteDeVapeur: { interne: 'panne de vapeur : seaVoyageFlow.openSteamSave' },
  // Interlude : le choix `interlude.pratiquer`, au siège du héros (`CHOIX_DES_FENETRES`).
  activite: { parInvite: ['fenetreChoisir'] },
  // Échoppe : le choix `marchand.marchander`, au siège du monde (`CHOIX_DES_FENETRES`).
  marchandage: { parInvite: ['fenetreChoisir'] },
  evaluation: { parInvite: ['evaluerLObjet'] },
  chansonDeMarin: { parInvite: ['chanterLaChanson'] },
} as const;
type FluxOuverts = keyof typeof OUVERTURE_DES_FLUX;
const _ouvertureTotale: Record<FluxMono, Ouverture> & Record<Exclude<FluxOuverts, FluxMono>, never> = OUVERTURE_DES_FLUX;
void _ouvertureTotale;
/** Les ouvreurs que leur flux déclare au champ `parMonde` de son ouverture. */
export type OuvreurParMonde =
  { [K in FluxOuverts]: (typeof OUVERTURE_DES_FLUX)[K] extends { parMonde: readonly (infer A)[] } ? A : never }[FluxOuverts];

/** Issue du routage d'une intention de siège : ignorée hors allowlist, refusée hors possession, ou jouée par son action. */
export type IssueDIntention = 'hors-allowlist' | 'refusee' | 'appliquee';

/**
 * Intention d'un SIÈGE appliquée dans l'état du propriétaire (spec coop §4bis, #1017). Ordre :
 *  1. allowlist `GUEST_INTENTS` : hors liste, rien, ni effet ni journal ;
 *  2. possession `intentAllowedFor` : refus rendu au siège distant, ou au journal du siège local ;
 *  3. l'action AU NOM du siège (`withActingSeat`), seul canal du siège (`decidingSeat`) : les gardes « ce siège possède-t-il ce combattant ? »
 *     (`controlsCombatant`) jugent l'émetteur, et l'intention armée du propriétaire ne s'y lit pas
 *     (`localIntent.intentionDuProprietaire`) : seule compte l'intention jointe aux args, jugée chez le propriétaire ;
 *     le premier refus dit pendant cet appel est rendu au siège distant.
 */
export function appliquerLIntentionDUnSiege(
  get: Get, siege: number, action: string, args: readonly unknown[], rendreLeRefus?: (texte: string) => void,
): IssueDIntention {
  if (!GUEST_INTENTS.has(action)) return 'hors-allowlist';
  const etat = get();
  if (!intentAllowedFor(etat, siege, action, [...args])) {
    const texte = t('coop.intentRefused');
    if (siege === etat.net.mySeat) etat.ecrireAuJournal(ligneDeTexte(texte));
    else rendreLeRefus?.(texte);
    return 'refusee';
  }
  const fn = (etat as unknown as Record<string, unknown>)[action];
  if (typeof fn === 'function') {
    let refus: string | undefined;
    withActingSeat(siege, () => (fn as (...a: readonly unknown[]) => void)(...args), {
      get,
      refuser: (texte) => { refus ??= texte; },
    });
    if (refus !== undefined) rendreLeRefus?.(refus);
  }
  return 'appliquee';
}
