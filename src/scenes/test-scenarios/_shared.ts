import { Combatant, type SkillInstance } from '../../engine/types';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { SkillRef } from '../../data';
import { estSpecialisable, refusDeSpec } from '../../data/schemas/catalogue/ids';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { ContenuDeScenario, LancementDeScenario } from '../../noyau/lancementDeScenario';
import { choixParDefautDuGabarit } from '../../engine/gabaritsDeCreature';
import { porteurDuProfil } from '../../engine/trappingChoices';
import type { GabaritApplique } from '../../data/schemas/grammaire/gabaritDeCreature';
import type { Scene } from '../../noyau/monde/scene';
import { garanti } from '../../lib/garanti';
import type { IconIdGenerated } from '../../data/schemas/icones.generated';

/** Ajoute ou renforce une Compétence d'un héros de scénario, à la Caractéristique de la donnée. Une
 *  Compétence groupée se possède par spécialisation, désignée par son id — LDB 09 l.40, LDB 09 l.44. */
export function renforcerCompetence(c: Combatant, skillId: string, advances: number, spec: string | undefined, cat: Catalogue): void {
  const def = entreeDe('skills', skillId, cat);
  if (!def) throw new Error(`[scénario] Compétence inconnue : ${skillId}`);
  if (spec == null && estSpecialisable('skill', skillId, cat)) throw new Error(`[scénario] ${skillId} est groupée : sa spécialisation manque`);
  const refus = spec == null ? null : refusDeSpec('skill', skillId, spec, cat);
  if (refus) throw new Error(`[scénario] ${skillId} : spécialisation ${spec} refusée (${refus})`);
  const ex = c.skills.find((k) => k.id === skillId && k.spec === spec);
  if (ex) ex.advances = Math.max(ex.advances, advances);
  else c.skills.push({ id: skillId, ...(spec != null ? { spec } : {}), characteristic: def.characteristic, advances } as SkillInstance);
}

/** Projectiles du Groupe de l'engin servi, que possède un servant compté dans l'équipe — AA 79 l.5, AA 79 l.28.
 *  Spé = id du `weaponGroup` de l’engin. */
export const projForPiece = (trappingId: string, cat: Catalogue): SkillRef[] => {
  const g = entreeDe('siegeEngines', trappingId, cat)?.weaponGroup?.id;
  return g ? [{ id: 'projectiles', spec: g, value: 40 }] : [];
};

/** Les scènes d'un scénario qui s'ouvre sur `depart` : la sienne, et les autres que ses transitions atteignent. */
export const scenesDepuis = (scenes: readonly Scene[], depart: string): Pick<ContenuDeScenario, 'scene' | 'extraScenes'> => {
  const [siennes, autres] = [scenes.filter((s) => s.id === depart), scenes.filter((s) => s.id !== depart)];
  return { scene: garanti(siennes[0], depart, 'scène de départ'), extraScenes: autres };
};

/** Le gabarit `id` appliqué au profil `creature`, chaque choix à sa première option (`choixParDefautDuGabarit`), ses options `options` prises. */
export function gabaritDeScenario(id: string, creature: string, cat: Catalogue, options: readonly string[] = []): GabaritApplique {
  const profil = entreeDe('creatures', creature, cat);
  if (!profil) throw new Error(`[scénario] Créature inconnue : ${creature}`);
  return { id, choix: { ...choixParDefautDuGabarit(id, porteurDuProfil(profil, cat), cat), ...(options.length ? { options: [...options] } : {}) } } as GabaritApplique;
}

/** Sections du menu des scénarios de test : clé (portée par la donnée) → libellé + icône
 *  (id du registre src/data/schemas/icons), dans l'ordre d'affichage. */
export const SCENARIO_SECTIONS = [
  { key: 'combat', label: 'Combat', icon: 'action/attaquer' },
  { key: 'magie', label: 'Magie', icon: 'action/incanter' },
  { key: 'creatures', label: 'Créatures', icon: 'scenario/bestiaire' },
  { key: 'survie', label: 'Survie', icon: 'scenario/voyage' },
  { key: 'marche', label: 'Marché', icon: 'scenario/marche' },
  { key: 'scenarios', label: 'Scénarios complets', icon: 'navigation/campagne' },
  { key: 'naval', label: 'Naval', icon: 'scenario/naval' },
  { key: 'rendu', label: 'Rendu', icon: 'scenario/galerie' },
] as const satisfies readonly { key: string; label: string; icon: IconIdGenerated }[];

export type ScenarioCategory = (typeof SCENARIO_SECTIONS)[number]['key'];

/** Un scénario de test = sa FICHE (valeurs qui ne lisent aucun dataset : menu, doc générée, lancement)
 *  + UNE fabrique, `construire`, qui rend tout son contenu construit. Lancé par son lancement
 *  (`lancementDuScenario`), que joue la séquence du noyau (`noyau/lancementDeScenario.ts`). */
export interface TestScenario {
  id: string;
  order: number; // tri d'affichage dans la section
  category: ScenarioCategory; // section du menu
  icon: IconIdGenerated; // icône de carte (registre src/data/schemas/icons, famille scenario/*)
  title: string;
  tests: string; // une ligne : « ce que ça vérifie »
  partyNote: string; // ex. « Arbalétrier solo »
  /** Rien de ce qui lit un dataset ne se calcule au niveau module d'un fichier de scénario (#1692). `idNeuf` : la fabrique
   *  d'ids de la partie qui le lance (#2907) ; `cat` : son catalogue, seul lu (#5081). */
  construire: (idNeuf: FabriqueDId, cat: Catalogue) => ContenuDeScenario;
  autoCombat?: string; // id d'encounter → démarre le combat directement
  /** Bourse de départ (le lancement écrase la richesse par défaut) — ex. payer la diligence. */
  money?: { gold: number; silver: number; brass: number };
  /** Règles optionnelles sous lesquelles la partie du scénario s'ouvre, que son hôte compose dans le catalogue de la
   *  partie (`ouvrirLaPartie`, `hote/partieDeTest.ts`) — ex. `{ 'voyage-etapes': true }` pour le Voyage par Étapes EDOC. */
  rules?: import('../../engine/policy').JeuDeRegles;
  /** Ouvre un interlude (« Entre deux aventures », LDB 23) au lancement, AVANT la bataille de masse quand il y en
   *  a une — le budget d'Activités (max 3) qu'il alloue est CELUI dans lequel puise la préparation (ADE II 28 l.9).
   *  Sans lui, une `massBattle` démarre au Round 1 sans préparation. Valeur = nombre de semaines. */
  interludeWeeks?: number;
  /** Minute du jour où la partie du scénario s'ouvre ; absente = l'heure du début de campagne. */
  heure?: number;
}

/** LE lancement d'un scénario (#2898), constructeur UNIQUE que partagent tous les
 *  hôtes du noyau : le contenu construit à neuf aux ids de la partie (`idNeuf`) sous son catalogue (`cat`), et les réglages de la fiche. */
export function lancementDuScenario(sc: TestScenario, idNeuf: FabriqueDId, cat: Catalogue): LancementDeScenario {
  return { ...sc.construire(idNeuf, cat), projet: null, bourse: sc.money, combatDirect: sc.autoCombat, semainesDInterlude: sc.interludeWeeks, heure: sc.heure };
}
