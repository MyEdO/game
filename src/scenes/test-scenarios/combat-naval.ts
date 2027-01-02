import type { FabriqueDId } from '../../engine/fabriqueDId';
import { groupeVitrineDeScenario } from './_heros';
import { loadWeapon } from '../../engine/items/munitions';
import type { AuthoredShipPoste, Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import { emplacementsDuGroupe, personnagesDeScene } from '../../noyau/monde/acteurDeScene';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Les rangs des 2 canonniers du groupe d'arène, le Soldat et le Chasseur, qui SERVENT les pierriers. */
const GUNNERS = [1, 4];

/**
 * Un poste de PIERRIER (canon léger de pont, MDG 57) monté à tribord de la barge, servi par le héros au rang `chef`,
 * avec son STOCK DE MUNITIONS (l.410-424) : balles & poudre (Empaleuse/Perforante, Tir de zone 3) ET
 * petites munitions (Tir de zone 6) — le coffre appartient à la PIÈCE (sélecteur sur la fiche du navire),
 * plus à la besace du servant. La pièce appartient à la COQUE (source de vérité) ; au début du combat
 * `applyShipPostes` la sert au chef (`mannedPoste`) → l'attaque dédiée « Servir le pierrier ».
 */
function pierrierPoste(chef: number): AuthoredShipPoste {
  return { engin: { id: 'pierrier' }, side: 'tribord', servants: emplacementsDuGroupe(chef), munitions: { 'balles-et-poudre-pierrier': 10, 'petites-munitions-et-poudre-pierrier': 6 }, selectedAmmo: { id: 'balles-et-poudre-pierrier' } };
}

/**
 * Groupe d'arène ; les 2 chefs de pièce (Soldat + Chasseur, cf. GUNNERS) démarrent CHARGÉS — les munitions
 * vivent dans le COFFRE du poste (cf. `pierrierPoste`), le canon reste un poste de la barge (servi au
 * combat par `applyShipPostes`). Les 2 autres (Tueur + Sorcier) gardent leur arme de mêlée pour l'abordage.
 */
function makeNavalParty(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const party = groupeVitrineDeScenario(idNeuf, cat);
  for (const rang of GUNNERS) {
    const g = party[rang - 1];
    // Valeur d'adaptation (#6968) : la Spé du servant, sans Augmentation. MDG 58 l.7
    if (!g.skills.some((k) => k.id === 'projectiles' && k.spec === 'poudre-noire'))
      g.skills = [...g.skills, { id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 0 }];
    // Chargé d'emblée → tir dès le 1er Round. L'état de charge vit sur CHAQUE arme (arbitrage 2026-08-16).
    for (const w of g.weapons.filter((x) => x.type === 'distance')) loadWeapon((id) => entreeDe('trappings', id, cat), g, w, undefined, cat);
  }
  return party;
}

/** Le pont principal des deux navires. */
const PONT = 1;

const COGUE = 'cogue-pirate';
const EQUIPAGE = ['pirate-1', 'pirate-2', 'jaego-roth'] as const;

// Bataille navale (MDG 59-77) — vitrine jouable de la chaîne navale :
//  - chaque canon est un POSTE de la coque, SERVI par un chef de pièce (MDG 54-58) : les 2 canonniers du
//    groupe servent les pierriers de LEUR barge (attaque « Servir le pierrier », arc de bordée) au lieu de
//    porter le canon en inventaire ;
//  - le NAVIRE ennemi (cogue, coque E45/B50) est un Combattant à PV : on le bombarde comme un ennemi ; un
//    Coup Critique se résout sur les tables de NAVIRE (localisation par gréement → États Voie d'eau / En
//    flammes) et son ÉQUIPAGE exposé (pirates) encaisse les Éclats / un Critique « Équipage ».
// Valeurs d'adaptation (#6523) : la cogue à six cases d'eau de la barge, dans l'arc de sa bordée tribord (cap N) et à
// portée de pierrier, hors de portée de mêlée ; l'équipage sur son pont principal.
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-bataille-navale',
  label: 'Bataille navale',
  size: [20, 15],
  terrain: 'eau',
  heroStart: { x: 4, y: 6, z: PONT },
  startMessage:
    { texte: 'Le capitaine rugit par-dessus le vent : « Cogue pirate à l’horizon, coque blindée de fer — ça va cogner dur ! ' +
    'Canonniers, à vos pièces, servez les pierriers et arrosez-la de boulets ! Un coup bien placé peut l’ouvrir à ' +
    'la voie d’eau ou y mettre le feu. Le reste, apprêtez les grappins, on aborde ! » Sur le pont adverse, les ' +
    'pirates restent exposés au feu et à l’abordage.' },
  entities: [
    // Amélioration d'INSTANCE « Blindage (fer) » (MDG 56 l.43) → +2 PA de coque.
    { id: COGUE, kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 13, y: 6 }, label: 'Cogue pirate', upgrades: [{ id: 'blindage-fer' }], equipage: personnagesDeScene(...EQUIPAGE) },
    // Cap NORD : la cogue, plein EST, tombe dans l'arc de la bordée TRIBORD ; virer le cap l'en sort.
    { id: 'barge-du-groupe', kind: 'personnage', vehicule: { id: 'bateau-de-patrouille' }, pos: { x: 3, y: 6 }, facing: 'N', label: 'Barge des aventuriers',
      equipage: emplacementsDuGroupe(...GUNNERS), postes: GUNNERS.map(pierrierPoste) },
    { id: 'pirate-1', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 13, y: 4 }, z: PONT, label: 'Pirate' },
    { id: 'pirate-2', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 13, y: 8 }, z: PONT, label: 'Pirate' },
    { id: 'jaego-roth', kind: 'personnage', creature: { id: 'jaego-roth' }, pos: { x: 15, y: 6 }, z: PONT },
  ],
  encounters: [
    {
      id: 'enc-naval',
      members: [
        { entityId: { id: COGUE } },
        { entityId: { id: 'barge-du-groupe' }, camp: 'groupe' },
        ...EQUIPAGE.map((id) => ({ entityId: { id } })),
      ],
    },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'combat-naval',
  order: 11,
  category: 'naval',
  icon: 'scenario/naval',
  title: 'Combat naval',
  tests:
    // MDG 54-58 ; MDG 13
    'Postes d’artillerie SERVIS : 2 héros servent les pierriers de leur barge (« Servir un ' +
    'poste », arc de bordée) au lieu de les porter en inventaire ; navire-Combattant à PV avec Amélioration ' +
    'd’instance « Blindage (fer) » (+2 PA de coque) ; Coup Critique → tables de NAVIRE (Voie d’eau / En flammes) ; ' +
    'équipage lié → Éclats / critique « Équipage » sur de vrais marins ; le Tueur + le Sorcier abordent.',
  partyNote: 'Groupe d’arène ; le Soldat + le Chasseur servent les pierriers, le Tueur + le Sorcier abordent',
  construire: (idNeuf, cat) => ({ party: makeNavalParty(idNeuf, cat), scene: construireScene(cat) }),
  autoCombat: 'enc-naval',
};
