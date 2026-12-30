import { groupeDeScenario } from './_heros';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { applyOps } from '../../engine/ops';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « Bataille de masse » (ADE II 26-29, Le théâtre de la guerre) : vitrine du sous-système de Puissance de
 * Bataille. Deux armées (Puissance 50 vs 55) s'affrontent sur 3 Rounds de bataille.
 *
 * Avant la bataille : jusqu'à 3 Activités pré-combat (Discours, Planification, Repérage, Sabotage…).
 * Chaque Round présente une SITUATION — un SOUS-ENSEMBLE de Scènes du moment (pas tout le catalogue),
 * dont des Scènes ENNEMIES qui s'imposent (Intrus = menace −20 aux autres Scènes ; enchaînements). Scènes
 * MULTI-PJ (ADE II 29 l.7-9) : plusieurs PJ peuvent s'engager dans une Scène de Test/Tenue, résolue
 * en Soutien (LDB 12) ; les combats engagent tout le groupe. Les deltas se cumulent, puis le Test
 * spectaculaire de Puissance résout l'affrontement, et le Rassemblement soigne entre les Rounds.
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-bataille-de-masse',
  label: 'Bataille de masse — le théâtre de la guerre',
  desc: 'Champ de bataille : la plaine devant les remparts.',
  size: [22, 16],
  heroStart: [3, 8],
  startMessage:
    { texte: 'Deux armées se font face. Un interlude est ouvert : préparez la bataille DEPUIS le menu d\'Activités de ' +
    'l\'interlude (Discours, Planification, Repérage, Sabotage… figurent parmi les Activités par-héros) — chaque ' +
    'préparation puise dans vos Activités « Entre deux aventures » (max 3, budget PARTAGÉ). « Engager la bataille » ' +
    'clôt l\'interlude et lance les Rounds : choisissez vos Scènes de la situation du moment (plusieurs PJ par Scène, ' +
    'en soutien), résolvez le Test spectaculaire de Puissance et rassemblez vos forces. Les Scènes « Pluie de ' +
    'flèches », « Charge », « Tuez la bête ! », « Duel » et « Intrus » vous jettent dans une vraie mêlée.' },
  encounters: [
    { id: 'enc-charge', enemies: [
      { creature: { id: 'mutant' }, pos: { x: 12, y: 6 } },
      { creature: { id: 'mutant' }, pos: { x: 13, y: 8 } },
      { creature: { id: 'mutant' }, pos: { x: 12, y: 10 } },
      { creature: { id: 'mutant' }, pos: { x: 14, y: 8 } },
    ] },
    { id: 'enc-pluie', enemies: [
      { creature: { id: 'mutant' }, pos: { x: 15, y: 7 } },
      { creature: { id: 'mutant' }, pos: { x: 16, y: 9 } },
      { creature: { id: 'mutant' }, pos: { x: 17, y: 8 } },
    ] },
    { id: 'enc-bete', enemies: [
      { creature: { id: 'troll' }, pos: { x: 14, y: 8 } },
    ] },
    { id: 'enc-duel', enemies: [
      { creature: { id: 'mutant' }, pos: { x: 13, y: 8 } },
    ] },
    { id: 'enc-intrus', enemies: [
      { creature: { id: 'mutant' }, pos: { x: 6, y: 7 } },
      { creature: { id: 'mutant' }, pos: { x: 7, y: 9 } },
    ] },
    { id: 'enc-protection', enemies: [
      { creature: { id: 'mutant' }, pos: { x: 12, y: 7 } },
      { creature: { id: 'mutant' }, pos: { x: 13, y: 9 } },
    ] },
    { id: 'enc-percee', enemies: [
      { creature: { id: 'mutant' }, pos: { x: 12, y: 7 } },
      { creature: { id: 'mutant' }, pos: { x: 13, y: 9 } },
      { creature: { id: 'mutant' }, pos: { x: 14, y: 7 } },
    ] },
  ],
  // Ancres AUTHORÉES des Scènes cinématiques sur le plan (S2) : une par entrée de `massBattle.scenes`.
  // Combats posés sur leurs grappes d'ennemis ; `intrus` (menace) sur la percée alliée ~x6-7 ; Scènes de
  // soutien/tenue (motivation, tenez-votre-position, protection…) côté héros ~x4-8. Toutes hors de [3,8].
  stations: [
    { sceneId: 'motivation', pos: { x: 4, y: 12 } },
    { sceneId: 'pluie-de-fleches', pos: { x: 16, y: 8 } },
    { sceneId: 'protection', pos: { x: 12, y: 8 } },
    { sceneId: 'tenez-votre-position', pos: { x: 5, y: 4 } },
    { sceneId: 'compte-a-rebours', pos: { x: 8, y: 3 } },
    { sceneId: 'percee', pos: { x: 13, y: 8 } },
    { sceneId: 'ligne-de-mire', pos: { x: 18, y: 5 } },
    { sceneId: 'tuez-la-bete', pos: { x: 14, y: 8 } },
    { sceneId: 'survol', pos: { x: 17, y: 12 } },
    { sceneId: 'charge', pos: { x: 13, y: 6 } },
    { sceneId: 'duel', pos: { x: 15, y: 11 } },
    { sceneId: 'intrus', pos: { x: 6, y: 8 } },
  ],
}, cat);

/** Quatre pré-tirés que l'armée nourrit. */
function groupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const party = groupeDeScenario(idNeuf, 'soldat', 'chasseur', 'sorcier', 'tueur');
  applyOps(party[0], [{ op: 'vivresAssures' }], { auteurId: null, idNeuf, catalogue: cat, label: 'Ordinaire de l’armée', source: { kind: 'activite', id: 'rationnement' } });
  return party;
}

export const scenario: TestScenario = {
  id: 'bataille-de-masse',
  order: 40,
  category: 'scenarios',
  icon: 'action/attaquer',
  title: 'Bataille de masse',
  tests:
    // ADE II 26-29
    'Puissance de Bataille : Activités pré-combat, SITUATION par Round (sous-ensemble + menace ' +
    'Intrus qui s\'impose + enchaînements), Scènes MULTI-PJ en Soutien (Test OU combat qui nourrit la Puissance en ' +
    'touches + kills), facteur environnemental tiré ou choisi que lève sa Scène, Rassemblement, Test spectaculaire de ' +
    'Puissance (10 + DR, min 5), issue.',
  partyNote: '4 pré-tirés (soldat, chasseur, sorcier, tueur)',
  // Interlude de 3 semaines AVANT la bataille : ses Activités (max 3 par héros, LDB 23) sont le budget
  // UNIQUE dans lequel puise la préparation de bataille (ADE II 28 l.9). Sans lui : Round 1 direct.
  interludeWeeks: 3,
  construire: (idNeuf, cat) => ({
    party: groupe(idNeuf, cat),
    scene: construireScene(cat),
    massBattle: {
      nomDesEnnemis: 'Horde ennemie',
      puissanceAlliee: 50,
      puissanceEnnemie: 55,
      plannedRounds: 3,
      terrain: 'La plaine boueuse s\'étend devant les remparts ; la horde dévale la pente en hurlant.',
      scenes: [
        'motivation', 'pluie-de-fleches', 'protection', 'tenez-votre-position', 'compte-a-rebours',
        'percee', 'ligne-de-mire', 'tuez-la-bete', 'survol', 'charge', 'duel', 'intrus',
      ],
      situations: [
        ['pluie-de-fleches', 'tenez-votre-position', 'motivation'],
        ['percee', 'compte-a-rebours', 'intrus'],
        ['duel', 'tuez-la-bete', 'survol'],
      ],
      sceneEncounters: {
        'pluie-de-fleches': { id: 'enc-pluie' },
        charge: { id: 'enc-charge' },
        'tuez-la-bete': { id: 'enc-bete' },
        duel: { id: 'enc-duel' },
        intrus: { id: 'enc-intrus' },
        protection: { id: 'enc-protection' },
        percee: { id: 'enc-percee' },
      },
    },
  }),
};
