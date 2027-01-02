/**
 * Deux tanks à vapeur face à face : le groupe tient les quatre postes du sien, des mécaniciens ceux de l'autre, et des
 * soldats à pied les séparent. EW 16 l.11-31 ; EW 18 ; EW 19
 * Les distances, les effectifs, les Compétences et l'Augmentation ajoutées sont des valeurs d'ADAPTATION du scénario.
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { Scene, SceneEntity } from '../../noyau/monde/scene';
import { emplacementsDuGroupe, personnagesDeScene } from '../../noyau/monde/acteurDeScene';
import { groupeDeScenario, type RoleDeScenario } from './_heros';
import { renforcerCompetence, type TestScenario } from './_shared';

type Station = NonNullable<Combatant['station']>;
const ENC = 'enc-tanks';
const NOTRE_TANK = { x: 4, y: 9 };
const LEUR_TANK = { x: 21, y: 9 };

/** Chaque héros à son poste, et la Compétence qui le sert. EW 16 l.21-27 ; EW 18 l.19 ; EW 19 l.5 */
const POSTES: readonly { role: RoleDeScenario; station: Station; competence: [id: string, spec?: string] }[] = [
  { role: 'soldat', station: 'locomotion', competence: ['conduite-d-attelage'] },
  { role: 'apothicaire', station: 'chaudiere', competence: ['metier', 'ingenieur'] },
  { role: 'repurgateur', station: 'tir', competence: ['projectiles', 'ingenierie'] },
  { role: 'chasseur', station: 'tir', competence: ['projectiles', 'ingenierie'] },
];

function equipage(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  return groupeDeScenario(idNeuf, POSTES.map((p) => p.role), cat).map((h, i) => {
    const { station, competence: [id, spec] } = POSTES[i];
    renforcerCompetence(h, id, 30, spec, cat);
    renforcerCompetence(h, 'calme', 30, undefined, cat);
    return { ...h, station };
  });
}

/** L'équipage adverse : le canon à vapeur se sert à deux. EW 19 l.28, l.77-81 */
const MECANICIENS = (['locomotion', 'chaudiere', 'tir', 'tir', 'tir'] as const).map((station, i): SceneEntity => ({
  id: `mecanicien-${i + 1}`, kind: 'personnage', creature: { id: 'mecanicien-de-tank-a-vapeur' }, pos: LEUR_TANK, station: { id: station },
}));
const FANTASSINS = [[14, 6], [14, 13]].map(([x, y], i): SceneEntity => ({
  id: `fantassin-${i + 1}`, kind: 'personnage', creature: { id: 'soldat' }, label: 'Fantassin', pos: { x, y },
}));

const champ = (cat: Catalogue): Scene => buildScene({
  id: 'tanks-a-vapeur',
  label: 'Un champ entre deux tanks',
  desc: 'Arène de test.',
  size: [28, 20],
  metresPerTile: 2,
  terrain: 'herbe',
  ambientLight: 'jour',
  heroStart: NOTRE_TANK,
  startMessage: { texte: 'Un tank volé barre le champ, des soldats devant lui. Faites monter la pression, avancez, puis tirez au triple canon droit devant et au lance-vapeur de tous côtés. Chaque geste dépense des Points de Vapeur.' },
  entities: [
    { id: 'notre-tank', kind: 'personnage', vehicule: { id: 'tank-a-vapeur-au-triple-canon' }, pos: NOTRE_TANK, facing: 'E', label: 'Notre tank', equipage: emplacementsDuGroupe(...POSTES.map((_, i) => i + 1)) },
    { id: 'tank-adverse', kind: 'personnage', vehicule: { id: 'tank-a-vapeur-au-canon-a-vapeur' }, pos: LEUR_TANK, facing: 'O', label: 'Tank volé', equipage: personnagesDeScene(...MECANICIENS.map((m) => m.id)) },
    ...MECANICIENS,
    ...FANTASSINS,
  ],
  encounters: [{
    id: ENC,
    members: [
      { entityId: { id: 'notre-tank' }, camp: 'groupe' },
      { entityId: { id: 'tank-adverse' } },
      ...[...MECANICIENS, ...FANTASSINS].map(({ id }) => ({ entityId: { id } })),
    ],
  }],
}, cat);

export const scenario: TestScenario = {
  id: 'tanks-a-vapeur',
  order: 32,
  category: 'combat',
  icon: 'scenario/siege',
  title: 'Tanks à vapeur',
  tests:
    'Quatre héros aux quatre postes d’un tank contre un second tank et des soldats à pied : pression montée à la chaudière, ' +
    'marche payée en Points de Vapeur, triple canon droit devant et lance-vapeur de tous côtés, incidents à 20 Blessures.',
  partyNote: 'Soldat (conduite) · Apothicaire (chaudière) · Répurgateur et Chasseur (pièces)',
  construire: (idNeuf, cat) => ({ party: equipage(idNeuf, cat), scene: champ(cat) }),
  autoCombat: ENC,
};
