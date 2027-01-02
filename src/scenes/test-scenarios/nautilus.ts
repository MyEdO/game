import type { SkillRef } from '../../data';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { AuthoredShipPoste } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { EncounterMember, Scene, SceneEntity } from '../../noyau/monde/scene';
import { personnagesDeScene } from '../../noyau/monde/acteurDeScene';
import { groupeVitrineDeScenario } from './_heros';
import type { TestScenario } from './_shared';

// DPG 30 l.89-167 ; DPG 27 l.100-111 ; MDG 59-77
type Camp = NonNullable<EncounterMember['camp']>;

const BARRE: SkillRef[] = [{ id: 'voile', spec: 'nautilus', value: 60 }, { id: 'voile', value: 60 }, { id: 'perception', value: 50 }];
const PIECE: SkillRef[] = [{ id: 'projectiles', spec: 'ingenierie', value: 60 }, { id: 'projectiles', spec: 'poudre-noire', value: 60 }, { id: 'metier', spec: 'ingenieur', value: 60 }];

function marin(id: string, label: string, pos: { x: number; y: number }, skills: SkillRef[]): SceneEntity {
  return {
    id, kind: 'personnage', pos, label, appearance: { species: 'nains' },
    statblock: { type: 'statblock' as const, label, char: { M: 3, 'capacite-de-combat': 40, 'capacite-de-tir': 45, force: 35, endurance: 45, agilite: 30, dexterite: 45, intelligence: 40, 'force-mentale': 45, sociabilite: 25, B: 16 }, skills },
  } as SceneEntity;
}

const servie = (id: string, side: AuthoredShipPoste['side'], ammo: AuthoredShipPoste['munitions'], ...servants: string[]): AuthoredShipPoste => ({ engin: { id }, side, munitions: ammo, servants: personnagesDeScene(...servants) });
const ammo = { 'boulet-et-poudre': 10 }, torpilles = { 'torpille-du-nautilus': 2 };

/** Un *Nautilus* et une cogue à 150 mètres l'un de l'autre, le Nautilus dans `camp`. */
export const chasseAuNautilus = (id: string, label: string, desc: string, startMessage: string, camp: Camp) => (cat: Catalogue): Scene => {
  const nautilus = { x: 4, y: 8 }, cogue = { x: 19, y: 8 }, autre: Camp = camp === 'groupe' ? 'ennemis' : 'groupe';
  const canon = (side: AuthoredShipPoste['side']) => servie('canon-moyen', side, { 'boulet-et-poudre': 12 }, 'cogue-canonnier', 'cogue-servant');
  const gens = (navire: string, pos: { x: number; y: number }, ...marins: [string, string, SkillRef[]][]) => marins.map(([m, nom, skills]) => marin(`${navire}-${m}`, nom, pos, skills));
  const equipages = [
    ...gens('nautilus', nautilus, ['barre', 'Timonier du Nautilus', BARRE], ['tube-1', 'Torpilleur', PIECE], ['aide-1', 'Aide-torpilleur', PIECE], ['tube-2', 'Second torpilleur', PIECE], ['aide-2', 'Second aide-torpilleur', PIECE], ['tourelle', 'Canonnier de tourelle', PIECE]),
    ...gens('cogue', cogue, ['barre', 'Barreur de la cogue', BARRE], ['canonnier', 'Maître canonnier', PIECE], ['servant', 'Servant de pièce', PIECE]),
  ];
  const cote = (e: string): Camp => (e.startsWith('nautilus') ? camp : autre);
  const bord = (navire: string) => personnagesDeScene(...equipages.flatMap((e) => (e.id.startsWith(navire) ? [e.id] : [])));
  return buildScene({
    id, label, desc, size: [26, 16], terrain: 'eau', metresPerTile: 10, // MDG 65 l.11
    heroStart: camp === 'groupe' ? [4, 8] : [19, 8], startMessage: { texte: startMessage },
    entities: [
      { id: 'nautilus', kind: 'personnage', vehicule: { id: 'nautilus' }, pos: nautilus, facing: 'E', label: 'Le Nautilus', equipage: bord('nautilus'), postes: [
        servie('tube-lance-torpilles', 'proue', torpilles, 'nautilus-tube-1', 'nautilus-aide-1'), servie('tube-lance-torpilles', 'proue', torpilles, 'nautilus-tube-2', 'nautilus-aide-2'),
        servie('canon-briseur', 'proue', ammo, 'nautilus-tourelle'),
      ] } as SceneEntity,
      { id: 'cogue', kind: 'personnage', vehicule: { id: 'cogue' }, pos: cogue, facing: 'O', label: 'La cogue pirate', equipage: bord('cogue'), postes: [canon('proue'), canon('tribord'), canon('babord')] } as SceneEntity,
      ...equipages,
    ],
    encounters: [{
      id: 'chasse', victoryCondition: { type: 'woundsThreshold', targetId: { id: camp === 'groupe' ? 'cogue' : 'nautilus' }, atOrBelowPercent: 60 },
      members: ['nautilus', 'cogue', ...equipages.map((e) => e.id)].map((e) => ({ entityId: { id: e }, camp: cote(e) })),
    }],
  }, cat);
};

export const scenario: TestScenario = {
  id: 'nautilus',
  order: 33,
  category: 'naval',
  icon: 'scenario/naval',
  title: 'Le Nautilus et sa torpille',
  tests:
    'Plonger, puis torpiller depuis le fond : la torpille porte à 1000 mètres et frappe la Coque, les Briseurs se taisent sous l’eau, '
    + 'un double raté cale la torpille, la perd ou la coince dans son tube, que l’équipage désamorce.',
  partyNote: 'Groupe d’arène à bord ; l’équipage nain sert les tubes et la tourelle',
  construire: (idNeuf, cat) => ({
    party: groupeVitrineDeScenario(idNeuf, cat),
    scene: chasseAuNautilus('test-nautilus', 'Le Nautilus et sa torpille', 'Un Nautilus et une cogue en eau profonde (échelle MER 10 m/case).',
      'La cogue pirate est à 150 mètres, droit devant. Plonge : au prochain Round, ses canons ne t’atteignent plus et tes tubes lance-torpilles tirent encore. Vise-la, ordonne la bordée.', 'groupe')(cat),
  }),
  autoCombat: 'chasse',
};
