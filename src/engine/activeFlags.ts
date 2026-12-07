/**
 * Drapeaux booléens portés par un ActiveEffect (Jalon 2.6 L9) — sorts à effet
 * « par identité » qui n'altèrent pas une caractéristique mais ouvrent un droit :
 *  - `freeReroll` : « peut relancer le prochain Test auquel elle échoue » (Bénédiction
 *    de Chance, LDB 41), ou un Test des seules `competencesDeRelance` (CRB 048 l.76, l.96) — consommé À
 *    L'USAGE au point de relance des flux de jet (`consommerLaRelance`) ;
 *  - `critRollTwice` : « effectuez deux lancers et choisissez le meilleur résultat »
 *    quand le porteur INFLIGE une Blessure Critique (Bénédiction de Sauvagerie, LDB 41) ;
 *  - `ignoreStatePenalties` : « ne subit aucune pénalité causée par les États »
 *    (Endurance de l'anachorète, LDB 42) ;
 *  - `mortSuspendue` : op `deathWard`, lu par les sources des morts sans nouveaux Dégâts (`inDeathCondition`,
 *    `bleedDeathRoll`, `fateSaveOrDie`). ISS 14 l.31
 * La durée de vie (rounds/horloge) est celle de l'ActiveEffect porteur (entretien existant).
 */
import type { ActiveEffect, Combatant } from './types';

export type ActiveFlag = 'freeReroll' | 'critRollTwice' | 'ignoreStatePenalties' | 'suffocates' | 'noBreath' | 'attackWardFM' | 'noHunger' | 'drunkIgnore' | 'maladresseIgnoree' | 'mortSuspendue';

/** Le combattant porte-t-il un effet actif avec ce drapeau ? */
export function hasActiveFlag(c: Combatant, flag: ActiveFlag): boolean {
  return (c.activeEffects ?? []).some((e) => e[flag]);
}

/** Consomme UNE instance du drapeau (retire l'effet porteur) ; retourne son label, ou null. */
export function consumeActiveFlag(c: Combatant, flag: ActiveFlag): string | null {
  const idx = (c.activeEffects ?? []).findIndex((e) => e[flag]);
  if (idx < 0) return null;
  const [removed] = c.activeEffects!.splice(idx, 1);
  return removed.label;
}

/** L'effet de relance gratuite de `c` qui vaut pour un Test de la Compétence `competence` (id) : un effet sans
 *  `competencesDeRelance` vaut pour tout Test, un effet « pour la prochaine aventure » (`duration.scale` `adventure`) ne
 *  vaut pas entre deux aventures (`horsAventure`) ; le plus étroit d'abord, qu'une relance de Compétence ne brûle pas
 *  celle de tout Test. LDB 41 ; CRB 048 l.76, l.96 */
export function relanceGratuite(c: Combatant, competence: string | undefined, horsAventure: boolean): ActiveEffect | undefined {
  const valent = (c.activeEffects ?? []).filter((e) => e.freeReroll
    && !(horsAventure && e.relanceEnAventure)
    && (!e.competencesDeRelance || (competence !== undefined && e.competencesDeRelance.includes(competence))));
  return valent.find((e) => e.competencesDeRelance) ?? valent[0];
}

/** Relance gratuite disponible pour un Test de la Compétence `competence` (`relanceGratuite`) ? — null-safe, pour les
 *  modales. */
export function freeRerollOf(c: Combatant | null | undefined, competence: string | undefined, horsAventure: boolean): boolean {
  return !!c && relanceGratuite(c, competence, horsAventure) !== undefined;
}

/** Consomme la relance gratuite de `c` pour un Test de la Compétence `competence` (`relanceGratuite`) ; rend son
 *  libellé, ou `null`. */
export function consommerLaRelance(c: Combatant, competence: string | undefined, horsAventure: boolean): string | null {
  const e = relanceGratuite(c, competence, horsAventure);
  if (!e) return null;
  c.activeEffects = (c.activeEffects ?? []).filter((x) => x !== e);
  return e.label;
}
