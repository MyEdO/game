/**
 * Drapeaux booléens portés par un ActiveEffect (Jalon 2.6 L9) — sorts à effet
 * « par identité » qui n'altèrent pas une caractéristique mais ouvrent un droit :
 *  - `freeReroll` : une relance gratuite, d'un Test des seules `competencesDeRelance` s'il y en a, après un échec
 *    seulement si `relanceSurEchecSeulement` (LDB 41 l.64 ; CRB 048 l.76, l.96 ; CRB 066 l.101), consommée au point de
 *    relance des flux de jet (`rollFlowFactory`) sauf `relanceAVolonte` (HEPG 09 l.158) ;
 *  - `ignoreStatePenalties` : « ne subit aucune pénalité causée par les États »
 *    (Endurance de l'anachorète, LDB 42) ;
 *  - `mortSuspendue` : op `deathWard`, lu par les sources des morts sans nouveaux Dégâts (`inDeathCondition`,
 *    `lireLeDeDAgonie`, `fateSaveOrDie`). ISS 14 l.31
 *  - `deuxJetsUneFois` : la sévérité doublée de la prochaine Blessure critique infligée, dont le tirage le consomme. CRB 066 l.175
 *  - `critiqueFatal` : la prochaine Blessure critique subie est celle du « 00 » (`critSeverityDecl`), qui le consomme. VDM 07 l.368
 * La durée de vie (rounds/horloge) est celle de l'ActiveEffect porteur (entretien existant).
 */
import type { RelanceOfferte } from './tests';
import type { ActiveEffect, Combatant } from './types';
import { effetsAgissants } from './suspension';

export type ActiveFlag = 'freeReroll' | 'ignoreStatePenalties' | 'sansEffetDEtat' | 'suffocates' | 'noBreath' | 'noHunger' | 'maladresseIgnoree' | 'premierCoupAmorti' | 'mortSuspendue' | 'vivresAssures' | 'eauAssuree' | 'penalitesDeStatutIgnorees' | 'critiqueFatal' | 'deuxJetsUneFois';

/** Le combattant porte-t-il un effet actif avec ce drapeau ? */
export function hasActiveFlag(c: { readonly activeEffects?: readonly ActiveEffect[]; readonly pos?: ActiveEffect['surPlace'] }, flag: ActiveFlag): boolean {
  return effetsAgissants(c).some((e) => e[flag]);
}

/** Les États de `c` qui agissent : aucun quand un effet les lui fait tous ignorer. Ce qu'un État donne, chiffre, blocage ou
 *  effet, se lit ici. TT 11 l.310 */
export const etatsQuiAgissent = (c: Combatant): NonNullable<Combatant['conditions']> => (hasActiveFlag(c, 'sansEffetDEtat') ? [] : c.conditions ?? []);

/** Consomme UNE instance du drapeau (retire l'effet porteur) ; retourne son label, ou null. */
export function consumeActiveFlag(c: Combatant, flag: ActiveFlag): string | null {
  const porteur = effetsAgissants(c).find((e) => e[flag]);
  if (!porteur) return null;
  c.activeEffects = c.activeEffects!.filter((e) => e !== porteur);
  return porteur.label;
}

/** L'effet de relance gratuite de `c` qui vaut pour un Test de la Compétence `competence` (id), raté si `echec`, qui résiste au
 *  Trait Psychologique `psych` ou sert le lancer d'un Sort de `domaine` (ids) : un effet sans restriction vaut pour tout Test, un
 *  effet sans `relanceSurEchecSeulement` pour un Test réussi comme raté ; celui qui ne se consomme pas d'abord, puis le plus
 *  étroit, restreint au Domaine, à l'échec puis à des Compétences, qu'une relance étroite ne brûle pas une plus large.
 *  LDB 41 l.64 ; CRB 048 l.76, l.96 ; CRB 066 l.101 ; HEPG 09 l.158 ; HEPG 40 */
export function relanceGratuite(c: Combatant, competence: string | undefined, echec: boolean, { domaine, psych }: { domaine?: string; psych?: string } = {}): ActiveEffect | undefined {
  const valent = effetsAgissants(c).filter((e) => e.freeReroll && !e.relanceContreLui && (echec || !e.relanceSurEchecSeulement)
    && (!e.domainesDeRelance || (domaine !== undefined && e.domainesDeRelance.includes(domaine)))
    && (!e.competencesDeRelance || (competence !== undefined && e.competencesDeRelance.includes(competence)))
    && (!e.psychologiesDeRelance || (psych !== undefined && e.psychologiesDeRelance.includes(psych))));
  return valent.find((e) => e.relanceAVolonte) ?? valent.find((e) => e.domainesDeRelance)
    ?? valent.find((e) => e.relanceSurEchecSeulement && e.competencesDeRelance) ?? valent.find((e) => e.relanceSurEchecSeulement)
    ?? valent.find((e) => e.competencesDeRelance) ?? valent[0];
}

/** La relance `r` vaut-elle pour un jet raté si `echec`, réussi sinon ? */
export const relanceVautApres = (r: RelanceOfferte | undefined, echec: boolean): boolean => !!r && (!r.apres || (r.apres === 'echec') === echec);

/** La relance de l'attaque de portée `portee` qui manque `cible`, offerte par un effet qu'elle porte. HEPG 42 l.65 */
export const relanceContre = (cible: Combatant, portee: 'melee' | 'distance'): boolean =>
  effetsAgissants(cible).some((e) => e.relanceContreLui === portee);

/** Relance gratuite disponible pour un Test de la Compétence `competence`, raté si `echec` (`relanceGratuite`) ? —
 *  null-safe, pour les modales. */
export function freeRerollOf(c: Combatant | null | undefined, competence: string | undefined, echec: boolean, jet?: Parameters<typeof relanceGratuite>[3]): boolean {
  return !!c && relanceGratuite(c, competence, echec, jet) !== undefined;
}

/** Consomme la relance gratuite de `c` pour un Test de la Compétence `competence`, raté si `echec` (`relanceGratuite`)
 *  sauf `relanceAVolonte` ; rend cet effet, ou `null`. HEPG 09 l.158 */
export function consommerLaRelance(c: Combatant, competence: string | undefined, echec: boolean, jet?: Parameters<typeof relanceGratuite>[3]): ActiveEffect | null {
  const e = relanceGratuite(c, competence, echec, jet);
  if (!e) return null;
  if (e.relanceAVolonte) return e;
  c.activeEffects = (c.activeEffects ?? []).filter((x) => x !== e);
  return e;
}
