/**
 * DOCTRINES TACTIQUES de l'IA : leurs poids vivent en DONNÉE (`doctrines.json`, def `src/data/schemas/defs/combat/doctrines.ts`).
 * L'utilité d'un candidat est une SOMME pondérée de grandeurs dérivées du moteur (Blessures espérées, États, géométrie) ;
 * plus le score est HAUT, meilleur le candidat (argmax). L'unité commune est la Blessure espérée ; les primes de position et
 * de contrôle sont calibrées sur cette échelle. Une doctrine porte le jeu de poids COMPLET et, au besoin, un seuil de repli
 * (`retreatBelow`). Elle est SÉLECTIONNÉE par des signaux de la fiche (`pickDoctrine`), jamais par un nom de créature. Elle ne
 * module QUE le scoring discrétionnaire : les gardes forcées (fuite Bestial, Frénésie, Brisé, Territorial, filtre
 * Animosité/Haine) restent EN AMONT, dans `ai.ts`. Les valeurs sont de la latitude d'IA, pas des règles.
 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Combatant } from '../../engine/types';
import { effectiveChar } from '../../engine/characteristics';
import { finite } from './chanceDeToucher';
import type { DoctrineData } from '../../data';
import type { DoctrineDeLaSelection } from '../../data/schemas/defs/combat/doctrines';
import type { Id } from '../../data/schemas/grammaire/ref';
import { hasCondition } from '../../engine/conditions';
import { groupMatch, groupesDe } from '../../engine/groups';
import { traitCapability, isMindless, isStupid } from '../../engine/traits/dispatch';
import { COND } from '../../engine/etatsNommes';

/** La doctrine d'id `id` dans `cat` ; un id hors du catalogue LÈVE (l'élagage du chargement les a retirés, `elaguerLePersiste`). */
export function doctrineDe(id: Id<'doctrine'>, cat: Catalogue): DoctrineData {
  const d = entreeDe('doctrines', id, cat);
  if (!d) throw new Error(`Doctrine « ${id} » absente du catalogue des doctrines.`);
  return d;
}

/**
 * Choisit la DOCTRINE d'un ennemi à partir de signaux de sa fiche (PURE, déterministe — aucun dé, aucun store).
 * Priorité : (1) la doctrine POSÉE sur le combattant (`enemy.aiDoctrine`, la consigne qu'un hôte donne à un
 * héros) ; (2) le SIGNAL D'EMBUSCADE (État Surpris du camp adverse, cf. ci-dessous) ; (3) la classification par
 * traits/Intelligence/groups/équipement. DÉFAUT NEUTRE `standard` dès qu'aucun signal n'est franc. AUCUN nom de
 * créature/carrière en dur : on lit des capacités (`traitCapability`), une Caractéristique (`Int`), des `groups` et un
 * État (`Surpris`).
 *
 * @param enemy l'ennemi qui agit (traits/characteristics/groups/spells/weapons/conditions).
 * @param squad ses alliés (réservé à de futurs signaux d'escouade — non requis par les règles actuelles).
 * @param heroes les héros de la rencontre (non filtrés par perception — `chooseEnemyAction` passe
 *  `input.heroes`) : sert UNIQUEMENT au signal d'embuscade ci-dessous. ABSENT ⇒ aucun signal.
 */
export function pickDoctrine(enemy: Combatant, _squad: Combatant[] = [], heroes: Combatant[] = [], cat: Catalogue = catalogueDuProcessus()): Id<'doctrine'> {
  // (1) La doctrine posée sur le combattant prime.
  return enemy.aiDoctrine ?? classerLaDoctrine(enemy, heroes, cat);
}

/** La doctrine que les signaux de `enemy` classent, face à `heroes` : une doctrine de la sélection du moteur. */
function classerLaDoctrine(enemy: Combatant, heroes: Combatant[], cat: Catalogue): DoctrineDeLaSelection {
  // (2) SIGNAL RÉEL DE CHARGE D'EMBUSCADE (#127) : `applySurprise` (LDB 13 l.52-81) pose l'État Surpris
  // (LDB 16 l.131-139) SEULEMENT sur le camp PRIS en embuscade, JAMAIS sur l'embusqueur, et l'État est
  // retiré en fin de Round (etats.json `surpris.effects[0]` onRoundEnd) — le signal est donc borné au(x)
  // Round(s) où l'embuscade est encore active. Un héros Surpris ET cet ennemi lui-même NON Surpris (il subit
  // sinon, il ne mène pas l'embuscade) ⇒ CET ennemi a l'initiative de la frappe d'ouverture.
  if (heroes.some((h) => hasCondition(h, COND.surpris, cat)) && !hasCondition(enemy, COND.surpris, cat)) return 'embuscade';

  const traits = enemy.traits;
  const bestial = traitCapability(traits, 'bestial', cat);
  const mindless = isMindless(traits, cat);
  const stupid = isStupid(traits, cat);
  // Intelligence effective (garde NaN : caractéristiques absentes sur un combattant de test → on traite
  // comme « non chiffrable », donc aucun signal Int — la classification tombe sur les autres signaux/standard).
  const int = finite(effectiveChar(enemy, 'intelligence', cat), NaN);
  const hasInt = Number.isFinite(int);
  const hasSpells = (enemy.spells?.length ?? 0) > 0;
  const hasRangedWeapon = enemy.weapons.some((w) => w.type === 'distance');
  const ag = finite(effectiveChar(enemy, 'agilite', cat), NaN);
  // SIGNAL « groupe » data-driven (≠ folder.includes fragile, ≠ nom en dur) : on matche les `groups`
  // (ids auto-dérivés en donnée : racial, carrière, catégorie bestiaire) contre des CATÉGORIES d'id, via
  // `groupMatch` (appartenance STRICTE par id). Un combattant martial appartient à un groupe militaire ;
  // un humanoïde « racaille » à un groupe racial/criminel. ABSENCE de groupe ⇒ pas de signal (fixtures
  // génériques → standard).
  const groups = groupesDe(enemy, cat);
  const inGroup = (ids: string[]) => ids.some((id) => groupMatch(id, groups, cat));
  // Signaux MILITAIRE et RACAILLE — UNIQUEMENT des ids qui matchent VRAIMENT un Groupe émis par
  // `groupesDe` (`engine/groups.ts`), pour une classification HONNÊTE (relecture L6). Deux familles de
  // signaux réels :
  //  • Catégories de Groupe DÉCLARÉES par l'entrée du bestiaire (`CreatureData.grantGroups`) : `cultiste`, `peau-verte`, `skaven`.
  //  • Carrières PRÉCISES poussées par `groupesDe` (CAREER_RULES) : `soldat`, `garde`, `chevalier` sont de
  //    vraies carrières (`careers.json`) — PAS la classe `guerriers` entière (trop large : Cavalier,
  //    Gladiateur, Archer, Tueur… n'en font pas partie). `criminel` est auto-dérivé de la CLASSE
  //    `roublards` (Hors-la-loi, Voleur, Receleur, Pilleur de tombes…) → couvre toute la racaille criminelle.
  const MILITARY = ['soldat', 'garde', 'chevalier'];
  const RABBLE = ['criminel', 'cultiste', 'peau-verte', 'skaven'];
  const isMilitary = inGroup(MILITARY);
  const isRabble = inGroup(RABBLE);

  // (2) Classification par signaux, du plus DISCRIMINANT au plus général (ordre = priorité). Tous les
  // prédicats reposent sur des SIGNAUX FRANCS (trait/sort/Agilité/groupe) qu'une fixture GÉNÉRIQUE (sans
  // groups, sans trait spécial, Ag moyenne, sans sort) NE possède PAS → elle tombe en `standard` (parité).
  // HORDE : un esprit absent/Stupide (mort-vivant Fabriqué, créature Stupide) avance droit sans se préserver.
  if (mindless || stupid) return 'horde';
  // ARTILLERIE : un LANCEUR (possède des sorts) à l'esprit vif (Int haute) reste loin et arrose les paquets.
  if (hasSpells && hasInt && int >= 30) return 'artillerie';
  // MEUTE : prédateur Bestial à l'esprit animal (Int basse/non chiffrable), SANS sorts ni arme à distance.
  if (bestial && (!hasInt || int < 25) && !hasSpells && !hasRangedWeapon) return 'meute';
  // TIRAILLEURS : tireur AGILE (Ag franche) qui n'est pas un pur mêlée → kiting (garde la distance, vise les casters).
  if (hasRangedWeapon && Number.isFinite(ag) && ag >= 40) return 'tirailleurs';
  // SOLDATS : appartient à un groupe MILITAIRE (entraîné/organisé), ni Bestial ni Stupide → tient la ligne, feu concentré.
  if (isMilitary && !bestial) return 'soldats';
  // RACAILLE : humanoïde d'un groupe racaille/criminel (sans signal militaire/magique) → opportuniste, tape le faible.
  if (isRabble && !bestial) return 'racaille';
  // DÉFAUT NEUTRE : aucun signal franc (fixtures génériques, caractéristiques absentes…).
  return 'standard';
}
