import type { IconId } from '../data/schemas/icons';
import type { PlayerText } from '../i18n/playerText';
import type { FaitApplique } from './faits';
import type { CodexTarget } from './ruleRefs';
import type { CauseDuDeces } from './types';

/** Le TON d'une ligne (#349) : le trio de `NightEntry.tone` (noyau/restFlow.ts) et des tons d'un hôte (`Ton`,
 *  src/hote/elements.ts), jamais un second vocabulaire. */
export type RecapTone = 'reussite' | 'echec' | 'neutre';

/** L'habit commun à toute entrée : `deFixe`, écrite pendant qu'un jet saisi par le joueur s'applique (#939) ;
 *  `rattache`, l'entrée détaille celle qui la précède (#4574). */
type HabitCommun = { deFixe?: true; rattache?: true };

type DetailDeDonnee =
  | { nature: 'evenementRegional'; jet: number; libelle: PlayerText }
  | { nature: 'recolteSansRegion' | 'prixDesAlimentsSansRegion' }
  | { nature: 'destinee'; nom: PlayerText }
  | { nature: 'prophetieDeDestinee'; prediction: string }
  | { nature: 'causeDeDestinee'; genre: CauseDuDeces['genre']; auteur?: PlayerText; source?: CodexTarget }
  | { nature: 'disciplineApprise'; animal: PlayerText }
  | { nature: 'betePerdue'; animal: PlayerText; issue: 'perdue' | 'morte' }
  | { nature: 'diviniteTiree'; devots: readonly PlayerText[] };

/** Une entrée du journal du noyau : une donnée que chaque hôte rédige (#4574). `ligne` : texte déjà rédigé par le
 *  noyau, stock à résorber (#4574), avec le ton et l'icône AUTHORÉS de sa ligne. `fait` : ce qu'une op a fait, sans
 *  phrase ; `nom`, le nom de sa cible tel que le groupe le connaît à sa naissance (`nomDe`) ; `source`, le libellé du lot
 *  qui l'applique. `donnee` : une entrée de donnée désignée par son id, que l'hôte rédige depuis la donnée. */
export type EntreeDuJournal = HabitCommun & (
  | { sorte: 'ligne'; texte: string; ton?: RecapTone; icone?: IconId }
  | { sorte: 'fait'; fait: FaitApplique; nom: PlayerText; source?: string }
  | { sorte: 'donnee'; cible: CodexTarget; detail?: DetailDeDonnee }
);

/** Une entrée `ligne` : un texte que le noyau a rédigé. */
export type EntreeLigne = Extract<EntreeDuJournal, { sorte: 'ligne' }>;

/** L'habit qu'une entrée reçoit à sa naissance : ton, icône, rattachement à l'entrée précédente. */
type HabitDeLEntree = { ton?: RecapTone; icone?: IconId; rattache?: true };

/** L'entrée `ligne` de `texte`, habillée de `habit`. */
export const ligneDeTexte = (texte: string, habit: HabitDeLEntree = {}): EntreeLigne => ({
  sorte: 'ligne',
  texte,
  ...(habit.ton ? { ton: habit.ton } : {}),
  ...(habit.icone ? { icone: habit.icone } : {}),
  ...(habit.rattache ? { rattache: true } : {}),
});

/** L'entrée qui désigne la donnée `cible`. */
export const entreeDeDonnee = (cible: CodexTarget, detail?: DetailDeDonnee): EntreeDuJournal =>
  ({ sorte: 'donnee', cible, ...(detail ? { detail } : {}) });
