import type { FabriqueDId } from '../../engine/fabriqueDId';
import { groupeVitrineDeScenario } from './_heros';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { TestScenario } from './_shared';
import type { Scene, SceneEntity } from '../../noyau/monde/scene';
import { emplacementsDuGroupe, personnagesDeScene } from '../../noyau/monde/acteurDeScene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

// MSRC 29 l.35
const RANGS_DE_L_EQUIPAGE = [1, 4];

/** Le groupe de la vitrine, son Soldat et son Chasseur, l'équipage, postés sur le pont. MSRC 29 l.35 */
const groupe = (idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant[] =>
  groupeVitrineDeScenario(idNeuf, cat).map((h, i) => (RANGS_DE_L_EQUIPAGE.includes(i + 1) ? { ...h, station: 'pont' } : h));

/** Le pont principal des barges. */
const PONT = 1;

const LANCEURS = ['vieth', 'pirate-1', 'pirate-2'] as const;
const TIREURS = ['pirate-3', 'pirate-4', 'pirate-5'] as const;

const pirate = (id: string, x: number, y: number, corps: Partial<SceneEntity>): SceneEntity =>
  ({ id, kind: 'personnage', pos: { x, y }, z: PONT, facing: 'S', ...corps });

// MSRC 43 l.64, l.68-74 ; EDO 80 l.13. Valeurs d'adaptation (#6523) : 4 rangées d'eau entre les ponts ; « axé sur le
// combat » lu comme la classe Guerriers (soldat, tueur) ; aucun grappin coincé ; Vieth lanceur ; deux arcs et une
// arbalète aux tireurs ; les pirates sur le pont à ciel ouvert de leur barge, les tireurs à la proue et à la poupe ; le groupe
// sur le pont supérieur de la sienne, le pont principal libre pour les cordes.
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-embuscade-fluviale',
  label: 'Embuscade fluviale',
  size: [12, 14],
  terrain: 'eau',
  terrainRects: [{ rect: [0, 0, 12, 1], terrain: 'herbe' }, { rect: [0, 13, 12, 1], terrain: 'herbe' }],
  heroStart: { x: 4, y: 10, z: PONT + 1 },
  startMessage: {
    texte: 'La barge à la dérive n’était pas abandonnée : son équipage se dresse d’un bond sur le pont, des grappins tournoient au-dessus des têtes et des arcs se bandent. '
      + 'Les cordes mordent votre bordage et les pirates halent leur barge vers la vôtre. Coupez les lignes avant qu’ils ne vous abordent !',
  },
  entities: [
    { id: 'barge-pirate', kind: 'personnage', vehicule: { id: 'barge-fluviale' }, pos: { x: 4, y: 2 }, facing: 'E', label: 'Barge des pirates', equipage: personnagesDeScene(...LANCEURS, ...TIREURS) },
    { id: 'barge-du-groupe', kind: 'personnage', vehicule: { id: 'barge-fluviale' }, pos: { x: 4, y: 9 }, facing: 'E', label: 'Barge des aventuriers', equipage: emplacementsDuGroupe(...RANGS_DE_L_EQUIPAGE) },
    pirate('vieth', 2, 3, { creature: { id: 'reginhard-vieth' } }),
    pirate('pirate-1', 2, 2, { creature: { id: 'boris-landsmaan' }, label: 'Pirate' }),
    pirate('pirate-2', 6, 3, { creature: { id: 'boris-landsmaan' }, label: 'Pirate' }),
    pirate('pirate-3', 7, 3, { creature: { id: 'boris-landsmaan' }, label: 'Pirate', inventaire: { arc: false, fleche: false }, combat: { skills: [{ id: 'projectiles', spec: 'arc', value: 30 }] } }),
    pirate('pirate-4', 1, 3, { creature: { id: 'boris-landsmaan' }, label: 'Pirate', inventaire: { arc: false, fleche: false }, combat: { skills: [{ id: 'projectiles', spec: 'arc', value: 30 }] } }),
    pirate('pirate-5', 8, 3, { creature: { id: 'boris-landsmaan' }, label: 'Pirate', inventaire: { arbalete: false, carreau: false } }),
  ],
  encounters: [
    {
      id: 'enc-fluvial',
      members: [
        { entityId: { id: 'barge-pirate' } },
        { entityId: { id: 'barge-du-groupe' }, camp: 'groupe' },
        ...[...LANCEURS, ...TIREURS].map((id) => ({ entityId: { id } })),
      ],
      grappins: [{ coque: { id: 'barge-pirate' }, target: { id: 'barge-du-groupe' }, lanceurs: LANCEURS.map((id) => ({ id })), BE: 3, B: 8 }],
      deroute: { premierTest: 0, difficulty: 'accessible', abordage: { difficulty: 'intermediaire', fuiteDesAbordeurs: 50 } },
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
    'Une attaque pirate sur le fleuve : deux barges posées par leurs ponts sur la rivière, six pirates sur la leur ; trois lignes '
    + 'de grappin sur la barge du groupe, qui se coupent (BE 3, 8 Blessures) ; la barge pirate halée au contact en 4 Rounds ; '
    + 'toutes les lignes coupées avant, le groupe s’échappe ; au contact, l’abordage à pied et la déroute des pirates.',
  partyNote: 'Groupe d’arène sur le pont supérieur de sa barge ; 2 héros sont l’équipage exposé de la barge.',
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf, cat), scene: construireScene(cat) }),
  autoCombat: 'enc-fluvial',
};
