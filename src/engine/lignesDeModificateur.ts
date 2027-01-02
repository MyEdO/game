/** Une ligne de modificateur, de DR ou de source, et son montant. */
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import type { CodexTarget } from './ruleRefs';
import type { PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import type { LigneDeDR, LigneDeSource, ModLine } from './difficultes';

/** Pénalité/blocage d'incantation temporisé (contrecoups des tables d'Imparfaites /
 *  Colère des dieux — LDB 46 l.34-83, LDB 40 l.52-86). Une seule des deux durées :
 *  `roundsLeft` (échelle tactique) ou `untilTime` (minutes d'horloge `gameTime`). */
export interface CastPenalty {
  label: string;
  /** Entité SOURCE de la pénalité (`OpsCtx.source`) : sa fiche Codex (`effectRef`). */
  source?: EffectSource;
  /** Compétence visée (id stable skills.json), ou `ALL_MAGIC`. */
  skill: string;
  /** Modificateur (négatif) à la valeur de Test (« Langue maladroite −10 »). */
  mod?: number;
  /** Tests interdits (« Vous abusez de ma patience », « Propos ésotériques »…). */
  blocked?: boolean;
  /** Avec `blocked` : ni Contre-sort ni dissipation. ADE3 56 l.137 */
  dissipation?: boolean;
  /** « Pensez à vos actes » : tout Test de Prière réussi est plafonné à 0 DR. */
  maxZeroDR?: boolean;
  /** `ouvert` : ne vaut qu'au Test de lancement d'un sort qu'un effet `sortOuvert` ouvre au porteur. Lustria 87 l.143 ;
   *  `id` : ne vaut qu'à ce sort, que l'auteur vient de dissiper. DPG 34 l.225 */
  sort?: 'ouvert' | { id: string };
  /** Ne vaut qu'au Test de lancement de ces sorts. DPG 34 l.301 */
  sorts?: string[];
  /** L'Imparfaite que tire tout double de ses Tests de magie, et ses Tests qu'un double fait échouer. HEPG 42 l.123-125 */
  doublesImparfaits?: 'mineure' | 'majeure';
  doublesRates?: 'dissipation' | 'horsMagie';
  /** Domaine dont se sert le Test que `mod` vise. LDB 48 l.195 */
  domaine?: string;
  /** Vaut pour la prochaine aventure, purgée à l'ouverture de l'intermède suivant (`purgeAdventureEffects`). */
  aventure?: true;
  roundsLeft?: number;
  untilTime?: number;
}

/** Nature de l'ENTITÉ qui a produit un effet — vocabulaire fermé, chaque valeur adossée à une
 *  catégorie du Codex (table `CATEGORY_BY_SOURCE_KIND` ci-dessous). */
export type EffectSourceKind =
  | 'sort' | 'priere' | 'talent' | 'trait' | 'objet' | 'qualite' | 'maladie' | 'symptome'
  | 'mutation' | 'etat' | 'psychologie' | 'manoeuvre' | 'creature' | 'activite' | 'regle' | 'regleOptionnelle'
  | 'jeuDeTaverne' | 'action' | 'domaine' | 'station' | 'dieu' | 'motivation' | 'ambition' | 'jauge' | 'optionDeCreation' | 'voieDeDeplacement' | 'phenomene'
  // Un facteur environnemental d'une bataille de masse. ADE II 29 l.202-213
  | 'aleaDeBataille' | 'chansonDeMarin'
  // Ce qu'un plan de carrière donne à l'engagement (`aLEngagement`). MyEdO/game#5215 ; un secret de prétiré (`secrets`). EDOC 145 l.508
  | 'planDeCarriere' | 'pretire' | 'petitProdige' | 'competence'
  // Une rangée à `id` d'une table d'effets, gardée par son porteur (`rollTable.memoriser`, `sourceDeRangee`). VDM 10 l.239 ; MyEdO/game#6851
  | 'rangee'
  // Une RANGÉE tirée d'une table d'Incantation Imparfaite ou de Colère des dieux (`miscastRowSource`). LDB 46 ; LDB 40
  | 'imparfaite';

/** Catégorie Codex de CHAQUE nature de source — table TOTALE, SOURCE UNIQUE des deux consommateurs :
 *  le routage d'affichage d'une pastille (`chipCodex`) ET la descente de l'ENJEU d'un jet à l'entité qui
 *  l'exige (#1117). Elle vit ICI, à côté du vocabulaire qu'elle indexe : une copie chez l'un des deux
 *  aurait fait DEUX vérités pour une seule question. */
export const CATEGORY_BY_SOURCE_KIND = {
  sort: 'spells', priere: 'spells', talent: 'talents', trait: 'traits', objet: 'trappings',
  qualite: 'qualities', maladie: 'maladies', symptome: 'symptoms', mutation: 'mutations',
  etat: 'etats', psychologie: 'psychologies', manoeuvre: 'maneuvers', creature: 'creatures',
  activite: 'activities', regle: 'regles', regleOptionnelle: 'reglesOptionnelles', jeuDeTaverne: 'tavernGames', action: 'actions', domaine: 'domains', station: 'stations', dieu: 'gods', motivation: 'motivations', ambition: 'sortesDAmbition', jauge: 'jauges', optionDeCreation: 'optionsDeCreation', voieDeDeplacement: 'voiesDeDeplacement', phenomene: 'arcanePhenomena',
  imparfaite: 'imparfaiteRows', aleaDeBataille: 'massBattleHazards', planDeCarriere: 'plansDeCarriere', pretire: 'pregens', chansonDeMarin: 'seaShanties', rangee: 'effectTableRows', petitProdige: 'petitsProdiges', competence: 'skills',
} as const satisfies Record<EffectSourceKind, string>;

/** L'ouvrage entamé sur un Critique de navire : les DR réunis, l'avarie trouvée, le jour du dernier repérage manqué.
 *  MDG 70 l.41, l.57, l.74 ; LDB 12 l.170-174 */
export interface OuvrageDeCoque { dr?: number; repere?: true; essaiLe?: number }

/** Un modificateur de Test, de valeur, de DR ou de source selon la rangée qui l'émet. */
export type LigneDeModificateur = ModLine | LigneDeDR | LigneDeSource;

/** La ligne porte-t-elle un modificateur de DR plutôt que de cible ? */
export const estLigneDeDR = (l: LigneDeModificateur): l is LigneDeDR => 'dr' in l;

/** Le nombre que porte une ligne, dans sa colonne ; une source n'en porte aucun, et LÈVE. */
export function montantDe(l: LigneDeModificateur): number {
  if ('sens' in l) throw new Error(`Ligne « ${l.label} » : une source (${l.sens}) ne porte aucun montant.`);
  if ('dr' in l) return l.dr;
  if ('value' in l) return l.value;
  const jamais: never = l;
  return jamais;
}

/** Le montant d'une ligne tel qu'il s'affiche : signé, suivi de « DR » dans la colonne du DR, le sens d'une source. */
export function montantAffiche(l: Pick<LigneDeDR, 'dr'> | Pick<ModLine, 'value'> | Pick<LigneDeSource, 'sens' | 'apport'>): string {
  if ('sens' in l) return l.sens === 'apport' ? t('difficulty.montantDR', { mod: avecSigne(l.apport ?? 0) }) : t(`ecran.jet.${l.sens}`);
  if ('dr' in l) return t('difficulty.montantDR', { mod: avecSigne(l.dr) });
  if ('value' in l) return avecSigne(l.value);
  const jamais: never = l;
  return jamais;
}

/** Les modificateurs d'un Test rangés par colonne : la valeur (`mods`), le DR (`modsDR`) et les sources (`sources`). */
export interface ModificateursDuTest {
  mods: ModLine[];
  modsDR: LigneDeDR[];
  sources: LigneDeSource[];
}

/** `m` augmenté des lignes de DR `dr`. */
export const avecDR = (m: ModificateursDuTest, dr: readonly LigneDeDR[]): ModificateursDuTest => ({ mods: m.mods, modsDR: [...m.modsDR, ...dr], sources: m.sources });

/** La somme des modificateurs de DR `mods`. CRB 024 l.58-63 */
export function sommeDesModificateursDR(mods: readonly LigneDeDR[] | undefined): number {
  return mods?.reduce((somme, mod) => somme + mod.dr, 0) ?? 0;
}

/** Range chaque ligne présente de `lignes` dans sa colonne de `m`. */
export function verser(m: ModificateursDuTest, ...lignes: (LigneDeModificateur | null | undefined)[]): void {
  for (const l of lignes) {
    if (!l) continue;
    if ('sens' in l) m.sources.push(l);
    else if ('dr' in l) m.modsDR.push(l);
    else if ('value' in l) m.mods.push(l);
    else { const jamais: never = l; return jamais; }
  }
}

/** La source d'effet que désigne la fiche `cible` du Codex, inverse de `CATEGORY_BY_SOURCE_KIND` ; un Sort pour ses deux natures. */
export function sourceDuCodex({ category, id, tue }: CodexTarget): EffectSource | undefined {
  const kind = (Object.keys(CATEGORY_BY_SOURCE_KIND) as EffectSourceKind[]).find((k) => CATEGORY_BY_SOURCE_KIND[k] === category);
  return kind && { kind, id, ...(tue ? { tue } : {}) };
}

/** IDENTITÉ de ce qui a produit un effet (#492).
 *  Portée par l'`OpsCtx` du déclencheur et stampée par `applyOps` sur tout
 *  `ActiveEffect` posé : c'est ELLE qui relie une pastille à sa règle, par id STABLE (jamais le label). */
export interface EffectSource {
  kind: EffectSourceKind;
  /** id STABLE de l'entité source, tel qu'il vit dans son catalogue (`src/data/*.json`). */
  id: string;
  /** La préparation de l'objet qui l'a produit, absente pour son usage par défaut (`UsageDeConsommable`). MSRC 09 l.7-23 */
  preparation?: PreparationId;
  /** Le lancer du sort qu'elle est : l'id de son lanceur, le DR de son Test d'Incantation et ceux alloués à son option. EDOC 104 l.52 ; VDM 63 l.267 */
  lancer?: { parId: string; dr: number; drDOption?: number };
  /** Le groupe ignore que c'est elle qui joue (`CodexTarget.tue`). */
  tue?: true;
  /** L'uid de l'exemplaire porteur de l'effet déclenché (`sourceDeFiche`, `noyau/triggeredEffects.ts`). */
  exemplaire?: string;
}

/** La source d'un lot que tire la rangée `id` d'une table d'effets. MyEdO/game#6851 */
export const sourceDeRangee = (id: string): EffectSource => ({ kind: 'rangee', id });
