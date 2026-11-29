/**
 * Allowlist des actions du noyau qu'un siège peut demander (intents) : LE COMBAT, la COMPOSITION DU GROUPE (chaque joueur
 * remplit les emplacements que l'hôte lui a attribués) et le CARNET D'ENQUÊTE (#670), les ACTIVITÉS D'INTERLUDE de SES
 * héros (audit POC→produit M7), TOUT FLUX DE JET MONO à porteur (#1017) — c'est la POSSESSION qui tranche
 * (`netOwnership.intentAllowedFor`), jamais la liste — et les décisions de groupe de la classe `monde`, que joue le siège
 * du monde (#4813). La classe de chaque action vit à `classesDesActions.ts`.
 *
 * Chez l'invité, `transmettreLesIntentions` n'enrobe que l'allowlist. Par une `Partie` (`Partie.envoyer`), une intention
 * se juge d'abord au siège qui l'envoie (`refusDeLIntention`) : un verbe `monde` hors du siège du monde, et chez l'invité un
 * verbe `hôte` ou une intention à siège, se refusent ; l'action de l'état appelée sans elle se joue dans sa copie. Chez
 * l'hôte, toute intention d'un siège passe par `appliquerLIntentionDUnSiege`.
 */
import { coopFlowIntents, type FLOW_VERBS } from './flowVerbs';
import type { Get } from './flowTypes';
import type { Jeu } from './etat';
import { intentAllowedFor, refusDeDecisionDeGroupe, withActingSeat } from './netOwnership';
import { ACTIONS_DU_MONDE, ACTIONS_INVITEES, CLASSE_DES_ACTIONS_DU_NOYAU, type ActionDeClasse, type ClasseCoop } from './classesDesActions';
import { t } from '../i18n';
import { ligneDeTexte } from '../engine/journal';

type Table = typeof FLOW_VERBS;

export type Majuscule = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N' | 'O' | 'P' | 'Q'
  | 'R' | 'S' | 'T' | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z';
type Minuscule = Lowercase<Majuscule>;
/** Site qui pose un flux sans action de store : `<module>.<fonction>`. */
export type SiteInterne = `${string}${Minuscule}.${Minuscule}${string}`;

/** Le refus de l'intention au siège qui l'envoie, avant tout effet ou envoi ; `null` : elle se joue ou part.
 *  - un verbe `monde` sans siège : le refus du siège qui ne tient pas la décision de groupe (`refusDeDecisionDeGroupe`) ;
 *    porté d'un siège, la route du monde le juge chez l'hôte (`appliquerLIntentionDUnSiege`) ;
 *  - chez un invité, une intention qui porte un siège (#3009), ou dont le verbe est de classe `hôte` (#2895). */
export function refusDeLIntention(s: Jeu, intention: { type: string; siege?: number }): string | null {
  const classe: ClasseCoop | undefined = (CLASSE_DES_ACTIONS_DU_NOYAU as Readonly<Record<string, ClasseCoop>>)[intention.type];
  if (classe === 'monde' && intention.siege === undefined) return refusDeDecisionDeGroupe(s);
  if (s.net.mode !== 'invite') return null;
  if (intention.siege !== undefined) return t('coop.siegeHoteSeul');
  if (classe !== 'hôte') return null;
  return t('coop.hoteSeul');
}

/** Groupe : composition, carnet d'enquête, et le geste d'un héros du groupe hors combat (Activité de marche, mise à la
 *  table de jeu). */
export const PARTY_INTENTS: ReadonlySet<string> = new Set<ActionDeClasse<'invité'>>([
  'recruterLeHeros', 'renvoyerLeHeros', 'remplacerLeHeros', 'epinglerLIndice', 'marquerLesIndices', 'affecterAuRoleDeMarche',
  'jouerALaTaverne', 'engagerLeHeros', 'mettreEnReserve',
]);

/** Activités d'interlude. La clôture se valide au siège du monde (`fenetreValider('interlude')`). */
export const INTERLUDE_INTENTS: ReadonlySet<string> = new Set<ActionDeClasse<'invité'>>([
  'commanderLObjet', 'deposerALaBanque', 'retirerDeLaBanque', 'solderLaFaveur', 'menerLActionDeBataille',
]);

/** Intents manuscrits du COMBAT : la classe `invité` hors groupe et interlude. */
export const MANUAL_COMBAT_INTENTS: readonly string[] = ACTIONS_INVITEES.filter((a) => !PARTY_INTENTS.has(a) && !INTERLUDE_INTENTS.has(a));

export const COMBAT_INTENTS: ReadonlySet<string> = new Set([...MANUAL_COMBAT_INTENTS, ...coopFlowIntents()]);

/** Allowlist complète côté hôte / interception côté invité : la classe `invité`, les verbes de jet, et la classe `monde`,
 *  que le siège du monde invité envoie. */
export const GUEST_INTENTS: ReadonlySet<string> = new Set([...COMBAT_INTENTS, ...PARTY_INTENTS, ...INTERLUDE_INTENTS, ...ACTIONS_DU_MONDE]);

type FluxMono = { [K in keyof Table]: Table[K] extends { kind: 'mono' } ? K : never }[keyof Table];
type Ouvreurs<C extends ClasseCoop> = readonly [ActionDeClasse<C>, ...ActionDeClasse<C>[]];
/**
 * OUVERTURE de chaque flux mono — total sur `FluxMono` : sans ouvreur atteignable, ses verbes exposés
 * sont une surface MORTE. Au moins un des quatre champs, cumulables :
 *  - `parInvite` : ouvreurs qu'un invité doit pouvoir demander (classe `invité`) ;
 *  - `parMonde` : ouvreurs d'une décision de groupe, au siège du monde (classe `monde`) ;
 *  - `parHote` : ouvreurs d'un ÉCRAN piloté par l'hôte (classe `hôte`) ;
 *  - `interne` : aucune action de store n'ouvre ce flux — la valeur NOMME le site qui le pose.
 * Le jet, une fois ouvert, est joué ENTIER par le siège de son porteur (verbes de jet, clôture comprise, routes de
 * `netOwnership`). Ses ouvreurs `parMonde` et `parHote` fixent leur classe dans `TableDesClasses` : la table n'est donc
 * vérifiée qu'après sa déclaration (`_ouvertureTotale`).
 */
export type Ouverture = { parInvite?: Ouvreurs<'invité'>; parMonde?: Ouvreurs<'monde'>; parHote?: Ouvreurs<'hôte'>; interne?: SiteInterne }
  & ({ parInvite: unknown } | { parMonde: unknown } | { parHote: unknown } | { interne: unknown });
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
  chirurgie: { interne: 'acteDeSoin.lancerLActeDeSoin (jetLancer d’un acte d’opération) et medicFlow.appliquerLaPasse (passe suivante)' },
  corruption: { interne: 'exposition/seuil : combatEffects (Effect) et corruptionFlow.gainCorruption' },
  test: { parMonde: ['tenterLeTest'], interne: 'combatEffects.openSkillTest (Effet de scène, dialogue, consommable)' },
  fuiteDeVapeur: { interne: 'panne de vapeur : seaVoyageFlow.openSteamSave' },
  // Interlude : le choix `interlude.pratiquer`, au siège du héros (`CHOIX_DES_FENETRES`).
  activite: { parInvite: ['fenetreChoisir'] },
  // Échoppe : le choix `marchand.marchander`, au siège du monde (`CHOIX_DES_FENETRES`).
  marchandage: { parInvite: ['fenetreChoisir'] },
  evaluation: { parHote: ['evaluerLObjet'] },
  chansonDeMarin: { parInvite: ['chanterLaChanson'] },
} as const;
type FluxOuverts = keyof typeof OUVERTURE_DES_FLUX;
const _ouvertureTotale: Record<FluxMono, Ouverture> & Record<Exclude<FluxOuverts, FluxMono>, never> = OUVERTURE_DES_FLUX;
void _ouvertureTotale;
/** Les ouvreurs que leur flux déclare au champ `C` de son ouverture. */
type OuvreurPar<C extends 'parHote' | 'parMonde'> =
  { [K in FluxOuverts]: (typeof OUVERTURE_DES_FLUX)[K] extends { [_ in C]: readonly (infer A)[] } ? A : never }[FluxOuverts];
export type OuvreurParHote = OuvreurPar<'parHote'>;
export type OuvreurParMonde = OuvreurPar<'parMonde'>;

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
