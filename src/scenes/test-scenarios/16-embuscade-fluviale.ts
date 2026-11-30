import type { FabriqueDId } from '../../engine/fabriqueDId';
import { groupeVitrineDeScenario, idDuHerosDeScenario } from './_heros';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

// Équipage de la barge amie = 2 héros du groupe (comme la vitrine navale). Les Critiques de coque MSRC 7
// visent une PRÉSENCE NOMMÉE, pas « tout le monde » : Gréement (l.78) frappe `{stations:['pont']}`,
// Superstructure (l.94) frappe `{stations:['cale']}` et n'existe que si la coque porte le Trait naval
// `cale` — la barge fluviale l'a. Les deux héros sont donc ÉPINGLÉS au pont ci-dessous ; sans épinglage
// aucune rangée ne les désignerait (`Combatant.shipStation` n'a AUCUN défaut).
const CREW = [idDuHerosDeScenario('soldat'), idDuHerosDeScenario('chasseur')] as const;

/** Le groupe de la vitrine, ses deux membres d'équipage postés SUR LE PONT (MSRC 07 l.78). */
const groupe = (idNeuf: FabriqueDId): Combatant[] =>
  groupeVitrineDeScenario(idNeuf).map((h) => (CREW.includes(h.id as (typeof CREW)[number]) ? { ...h, shipStation: 'pont' } : h));

/**
 * Embuscade fluviale (Mort sur le Reik – Compagnon, ch.5 + ch.12-13) — vitrine JOUABLE de la chaîne de
 * combat de BATEAU FLUVIAL, distincte de la mer (MDG) par ses DONNÉES :
 *  - chaque bateau est une COQUE à PV (`barge-fluviale`/`barque-fluviale`, `hull.propulsion:'fluvial'` +
 *    `locationTable:'navire-fluvial'` + `criticalTable:'river-criticals'`) → un Coup Critique se résout sur
 *    les tables MSRC 7 (Localisation Gréement/Rames/Gouvernail/Coque/Superstructure ; effets États
 *    **Dérive** / **Gouvernail brisé** / **Voie d'eau**), et NON sur les tables navales MDG — MSRC n'emploie
 *    JAMAIS le mot-clé « Éclats », le jeu fluvial n'en porte aucun (#1657 B3-2b-a) ;
 *  - des PIRATES fluviaux (ch.12) sont l'ÉQUIPAGE EXPOSÉ de leur barque (`crewIds`) : un Critique « Équipage »
 *    ou les Éclats leur reviennent, comme en mer ;
 *  - une **Anguille du Reik** (bestiaire ch.13 : F65, Morsure +8, Constricteur, Taille Grande) surgit de
 *    l'eau — elle peut mordre l'ÉQUIPAGE ou s'en prendre à une COQUE.
 * Tout est SÉLECTIONNÉ EN DONNÉE (les refs de coque portent leurs tables) : zéro branche « fluvial » codée.
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-embuscade-fluviale',
  label: 'Embuscade fluviale',
  size: [18, 12],
  terrain: 'planches',
  heroStart: { x: 4, y: 6, z: 1 },
  startMessage:
    { texte: 'Le batelier hurle et pointe l’aval : « Pirates à bâbord — et quelque chose de gros remue sous l’eau ! » Une ' +
    'barque hérissée de rames fond sur la barge, son équipage prêt à l’abordage. Entre les deux coques, l’onde se ' +
    'creuse : une anguille du Reik, énorme, s’enroule déjà autour d’un espar. Un Coup Critique sur le bois de la ' +
    'barge peut briser le gréement, les rames ou le gouvernail, envoyer des éclats voler ou ouvrir une voie d’eau — ' +
    'gare à quiconque reste sur le pont. Repoussez l’abordage et abattez l’anguille !' },
  encounters: [
    {
      id: 'enc-fluvial',
      enemies: [
        // index 0 = la BARQUE pirate (coque MSRC) ; équipage exposé = les pirates (index 1-3).
        { vehicule: { id: 'barque-fluviale' }, pos: { x: 14, y: 6 }, label: 'Barque des pirates',
          crewIds: ['enemy-enc-fluvial-1', 'enemy-enc-fluvial-2', 'enemy-enc-fluvial-3'] },
        { creature: { id: 'humain' }, pos: { x: 12, y: 5 }, label: 'Pirate' },
        { creature: { id: 'humain' }, pos: { x: 12, y: 7 }, label: 'Pirate' },
        { creature: { id: 'jaego-roth' }, pos: { x: 15, y: 6 } },
        // index 4 = l'ANGUILLE DU REIK, dans l'eau entre les deux bateaux.
        { creature: { id: 'anguille-du-reik' }, pos: { x: 8, y: 6 }, label: 'Anguille du Reik' },
        // index 5 = la BARGE des aventuriers (coque MSRC), côté allié ; équipage exposé = 2 héros du pont.
        { vehicule: { id: 'barge-fluviale' }, pos: { x: 3, y: 6 }, facing: 'E', side: 'allie', label: 'Barge des aventuriers',
          crewIds: [...CREW] },
      ],
    },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'embuscade-fluviale',
  order: 16,
  category: 'naval',
  icon: 'scenario/naval',
  title: 'Embuscade fluviale',
  tests:
    // MSRC 7
    'Combat de bateau FLUVIAL distinct de la mer par ses DONNÉES : coques `barge-fluviale`/' +
    '`barque-fluviale` portant `locationTable:navire-fluvial` + `criticalTable:river-criticals` → un Coup ' +
    'Critique tire la Localisation MSRC (Gréement/Rames/Gouvernail/Coque/Superstructure) et ses effets ' +
    '(États Dérive / Gouvernail brisé / Voie d’eau, Éclats +5, Test d’Initiative « sur le pont ») via le MÊME ' +
    'moteur naval MDG ; équipage exposé lié (crewIds) → Éclats/critique « Équipage » sur de vrais pirates ; ' +
    'bestiaire ch.13 : Anguille du Reik (Constricteur, Morsure +8, Taille Grande).',
  partyNote: 'Groupe d’arène ; 2 héros sont l’équipage exposé de la barge (Éclats / Test d’Initiative de pont)',
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf), scene: construireScene(cat) }),
  autoCombat: 'enc-fluvial',
};
