/**
 * CE QU'UN MODULE DÉCLARE DE CHAQUE ACTION QU'IL JOUE (#2724) : sa classe coop, le siège qui la joue et ce qu'elle touche
 * (`gestes` du module, `GestesDe` de ses actions). `tablesDuJeu.ts` les rassemble ; `netOwnership.routeDe` et
 * `intentionsDeSiege.ts` les lisent aux tables posées.
 *
 * Classes : `invité` = le geste du siège qui possède ce qu'il vise (le héros, l'objet, la possession), que l'hôte route à ce
 * siège et que tout autre siège se voit refuser avant tout effet (`refusDeLIntention`, #5287) ; `monde` = la décision de
 * groupe qui n'appartient à aucun combattant, que joue le siège du monde (`worldSeat`), hôte ou invité (#4813) ; `hôte` =
 * l'administration de la partie (attribution des sièges, contenu du projet) ; `local` = état d'écran du client, jamais un
 * intent. Un verbe de jet tient la sienne de `FLOW_VERBS` (`coopFlowIntents`). La machinerie (`MachinerieDuNoyau`) n'est pas
 * un verbe et n'a pas de classe (#3370).
 */
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { LOCALES_AU_CLIENT } from './coop';
import type { Jeu } from './etat';
import type { NomDeVerbeDeJet } from './flowVerbs';
import type { GestesDuJeu } from './tablesDuJeu';

export type ClasseCoop = 'invité' | 'monde' | 'hôte' | 'local';

/** Actions d'un état de store `S` qui se déclarent (hors surface dérivée `coopFlowIntents` : les verbes de jet). */
export type ActionManuscrite<S = ActionsDuNoyau> = Exclude<
  { [K in keyof S]-?: NonNullable<S[K]> extends (...args: never[]) => unknown ? K : never }[keyof S],
  NomDeVerbeDeJet
>;

/** Ce siège joue-t-il ce geste ? `null` : la règle ne se prononce pas, et le repli universel tranche
 *  (`netOwnership.intentAllowedFor`). */
export type RegleDeSiege = (s: Jeu, siege: number, args: readonly unknown[]) => boolean | null;

/** Le siège d'un geste de la classe `invité` :
 *  - `main` : celui qui tient la main (`quiTientLaMain`) ;
 *  - `toujours` : tout siège, le corps du geste tranchant ou marquant le sien (`decidingSeat`) ;
 *  - `arg0` : celui du combattant, du héros ou de la possession du 1ᵉʳ argument ;
 *  - `herosArg1` : celui du héros du 2ᵉ argument ;
 *  - `compagnieArg0` : celui qui tient la compagnie du 1ᵉʳ argument (`siegeDeLaCompagnie`) ;
 *  - `porteurDeLObjet`, `utilisateurDeLObjet` : celui de qui porte, ou emploie, l'objet du 1ᵉʳ argument. */
export type SiegeDuGeste = 'main' | 'toujours' | 'arg0' | 'herosArg1' | 'compagnieArg0' | 'porteurDeLObjet' | 'utilisateurDeLObjet';

/** Les ids que le geste touche (héros, objet porté, possession, compagnie), que la tenue par l'IA refuse à tout siège
 *  (`compagnieTenueDeLIntention`) : les rangs des arguments qui les nomment, ou leur lecture dans l'état. MyEdO/game#5214 */
export type LectureDesSujets = (s: Jeu, args: readonly unknown[]) => readonly (string | undefined)[];
export type SujetsDuGeste = readonly number[] | LectureDesSujets;

/** Ce qu'un module déclare d'une action. Les sujets d'un geste `invité` sont ceux de son siège, sauf à les écrire. */
export type DeclarationDeGeste =
  | { readonly classe: 'invité'; readonly qui: SiegeDuGeste | RegleDeSiege; readonly sujets?: SujetsDuGeste }
  | { readonly classe: 'monde'; readonly qui?: RegleDeSiege; readonly sujets: SujetsDuGeste }
  | { readonly classe: 'hôte' | 'local' };

/**
 * Élections LOCALES d'écran (`targetingModes.TargetingMode.electionLocale`) : l'action n'écrit que le
 * champ nommé, hors instantané (`coop.instantaneDeLaCoop`) ; le COMMIT qui suit est exposé.
 */
type ElectionsLocales = { designerLeSupport: Extract<(typeof LOCALES_AU_CLIENT)[number], 'dispelCarrierId'> };

/** La déclaration de chaque action manuscrite de `A`, totale : une action sans déclaration ne compile pas. */
export type GestesDe<A> = { readonly [K in ActionManuscrite<A>]: K extends keyof ElectionsLocales ? { readonly classe: 'local' } : DeclarationDeGeste };

/** Actions manuscrites d'une classe donnée. */
export type ActionDeClasse<C extends ClasseCoop> = { [K in keyof GestesDuJeu]: GestesDuJeu[K] extends { readonly classe: C } ? K : never }[keyof GestesDuJeu];
