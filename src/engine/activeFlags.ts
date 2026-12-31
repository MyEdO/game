/**
 * Drapeaux booléens portés par un ActiveEffect (Jalon 2.6 L9) — sorts à effet
 * « par identité » qui n'altèrent pas une caractéristique mais ouvrent un droit :
 *  - `freeReroll` : une relance gratuite, d'un Test des seules `competencesDeRelance` s'il y en a, après un échec
 *    seulement si `relanceSurEchecSeulement` (LDB 41 l.64 ; CRB 048 l.76, l.96 ; CRB 066 l.101), consommée au point de
 *    relance des flux de jet (`noyau/fluxDeJet`) sauf `regimeDeRelance.cadence` (HEPG 09 l.158) ;
 *  - `ignoreStatePenalties` : « ne subit aucune pénalité causée par les États »
 *    (Endurance de l'anachorète, LDB 42) ;
 *  - `mortSuspendue` : op `deathWard`, lu par les sources des morts sans nouveaux Dégâts (`inDeathCondition`,
 *    `lireLeDeDAgonie`, `fateSaveOrDie`). ISS 14 l.31
 *  - `deuxJetsUneFois` : la sévérité doublée de la prochaine Blessure critique infligée, dont le tirage le consomme. CRB 066 l.175
 *  - `critiqueFatal` : la prochaine Blessure critique subie est celle du « 00 » (`critSeverityDecl`), qui le consomme. VDM 45 l.133
 * La durée de vie (rounds/horloge) est celle de l'ActiveEffect porteur (entretien existant).
 */
import type { RelanceOfferte } from './tests';
import type { ActiveEffect, Combatant, ContexteDeTest } from './types';
import { effetsAgissants } from './suspension';
import { passiveMods } from './trauma';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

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

/** L'effet qui laisse `c` refaire un tirage sur la table `tableId`, que joue `consommerLaRelance` ; `undefined` sans lui. DSLF 022 l.11 ; DSLF 115 l.34 */
export const relanceDeTable = (c: Combatant, tableId: string): ActiveEffect | undefined =>
  effetsAgissants(c).find((e) => e.regimeDeRelance?.tables?.some((id) => id === tableId));

/** Ce qu'une relance gratuite lit du jet, hors de sa Compétence : l'attaque qu'il porte, manquée ou non, s'il est déjà
 *  relancé, le Trait Psychologique (id) auquel il résiste, le Domaine (id) du Sort dont il sert le lancer, et son contexte. PDTC 35 l.13 ; EDOC 104 l.90 ;
 *  LDB 12 l.40 ; HEPG 09 l.158 ; HEPG 40 */
export interface JetARelancer { readonly attaque?: { readonly manquee: boolean }; readonly relance?: boolean; readonly psych?: string; readonly domaine?: string; readonly enVoyage?: boolean; readonly dAutrui?: boolean; readonly contexte?: ContexteDeTest }

/** Ce que l'op `o` met à l'effet qui porte sa relance, hors de sa durée et de ce qu'elle compte. PDTC 35 l.13 ; EDOC 104 l.90 ; HEPG 09 l.158 ; HEPG 40 */
export const effetDeLaRelance = (o: Extract<GameOp, { op: 'freeReroll' }>, restantes?: number): Partial<ActiveEffect> => ({
  ...(o.tables && !o.enVoyage ? {} : { freeReroll: true }), ...(o.effet ? { effectId: o.effet } : {}),
  ...(o.skills ? { competencesDeRelance: [...o.skills] } : {}),
  ...(o.surEchecSeulement ? { relanceSurEchecSeulement: true } : {}),
  ...(o.psychTypes ? { psychologiesDeRelance: [...o.psychTypes] } : {}),
  ...(o.trompeuse ? { relanceTrompeuse: true } : {}),
  ...(o.attaque || o.cadence || o.cout || o.enVoyage || o.tables || restantes !== undefined ? { regimeDeRelance: { attaque: o.attaque, cadence: o.cadence, cout: o.cout, enVoyage: o.enVoyage, restantes, ...(o.tables ? { tables: o.tables } : {}) } } : {}),
  ...(o.contreLui ? { relanceContreLui: o.contreLui } : {}),
  ...(o.domains ? { domainesDeRelance: [...o.domains] } : {}),
});

/** Les relances gratuites que `c` tient de ses passifs (`passiveMods`), en effets sans échéance. MyEdO/game#5215 */
const relancesPassives = (c: Combatant, cat: Catalogue): ActiveEffect[] => passiveMods(c, cat).flatMap(({ op, label }) =>
  (op.op === 'freeReroll' ? [{ label: label ?? '', bonus: 0, duration: { scale: 'permanent' as const }, ...effetDeLaRelance(op) }] : []));

/** L'effet de relance gratuite de `c`, posé ou passif (`relancesPassives`), qui vaut pour un Test de la Compétence `competence` (id), raté si `echec`, le jet
 *  `jet` : un effet sans restriction vaut pour tout Test, un effet sans
 *  `relanceSurEchecSeulement` pour un Test réussi comme raté ; borné aux attaques, il lit celle qui manque comme un échec ;
 *  à cadence, il ne relance pas un Test déjà relancé ni deux fois au même Round ; à `cout`, il ne relance pas le Test qui le paie. D'abord celui qui se rouvre à chaque Test
 *  sans rien coûter, puis le plus étroit, restreint au Domaine, à l'échec puis à des Compétences, qu'une relance étroite ne brûle pas une
 *  plus large. LDB 41 l.64 ; CRB 048 l.76, l.96 ; CRB 066 l.101 ; PDTC 35 l.13 ; LDB 12 l.40 ; HEPG 09 l.158 ; HEPG 40 ; EDOC 104 l.90 */
export function relanceGratuite(c: Combatant, competence: string | undefined, echec: boolean, jet: JetARelancer = {}, cat: Catalogue = catalogueDuProcessus()): ActiveEffect | undefined {
  const valent = [...effetsAgissants(c), ...relancesPassives(c, cat)].filter((e) => {
    const regime = e.regimeDeRelance;
    if (!e.freeReroll || e.relanceContreLui || regime?.jouee || (regime?.cadence && jet.relance) || (regime?.cout && jet.contexte === 'coutDeRelance') || (regime?.attaque && !jet.attaque) || (regime?.enVoyage ? !jet.enVoyage : jet.dAutrui)) return false;
    return (echec || !e.relanceSurEchecSeulement || (!!regime?.attaque && !!jet.attaque?.manquee))
      && (!e.domainesDeRelance || (jet.domaine !== undefined && e.domainesDeRelance.includes(jet.domaine)))
      && (!e.competencesDeRelance || (competence !== undefined && e.competencesDeRelance.includes(competence)))
      && (!e.psychologiesDeRelance || (jet.psych !== undefined && e.psychologiesDeRelance.includes(jet.psych)));
  });
  return valent.find((e) => e.regimeDeRelance?.cadence === 'illimitee' && !e.regimeDeRelance.cout) ?? valent.find((e) => e.domainesDeRelance)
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
export function freeRerollOf(c: Combatant | null | undefined, competence: string | undefined, echec: boolean, jet?: JetARelancer): boolean {
  return !!c && relanceGratuite(c, competence, echec, jet) !== undefined;
}

/** Joue la relance gratuite `e` de `c` : éteinte, ou à cadence, jouée pour ce Round (`round`) ou laissée ouverte ; celle d'une table, sans réserve, laissée ouverte ; d'une réserve, retirée des `restantes`. Rend si
 *  elle s'est éteinte. PDTC 35 l.13 ; EDOC 104 l.90 */
export function consommerLaRelance(c: Combatant, e: ActiveEffect): boolean {
  if (e.regimeDeRelance?.cadence) {
    if (e.regimeDeRelance.cadence === 'round') e.regimeDeRelance = { ...e.regimeDeRelance, jouee: true };
    return false;
  }
  if (e.regimeDeRelance?.tables && e.regimeDeRelance.restantes === undefined) return false;
  if ((e.regimeDeRelance?.restantes ?? 0) > 1) {
    e.regimeDeRelance = { ...e.regimeDeRelance, restantes: e.regimeDeRelance!.restantes! - 1 };
    return false;
  }
  c.activeEffects = (c.activeEffects ?? []).filter((x) => x !== e);
  return true;
}
