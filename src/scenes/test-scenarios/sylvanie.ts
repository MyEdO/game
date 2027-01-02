/**
 * « Voyage en Sylvanie » : le profil de voyage de la Sylvanie et ses quatre tables du jour, un trajet par lieu (route,
 * fleuve, forêt, marais), les Masques enchantés et les pièges de gobelins. SYL 09 l.49-143 ; SYL 10 l.25-40 ;
 * SYL 11 l.29-45 ; Salzenmund 24 l.23-29 ; Salzenmund 67 l.63-91
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Combatant } from '../../engine/types';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { flowFromEffects } from '../../noyau/monde/flow';
import { buildScene, type MapSpec } from '../../noyau/mapSpec';
import type { Scene } from '../../noyau/monde/scene';
import { carteEcrite, type CarteEcrite } from '../../noyau/worldMap';
import { groupeDeScenario, herosDeScenario } from './_heros';
import { renforcerCompetence, type TestScenario } from './_shared';

/** L'apothicaire du groupe, à la barre du chaland. MSRC 27 l.5-11 */
function timoniere(idNeuf: FabriqueDId, cat: Catalogue): Combatant {
  const apothicaire = herosDeScenario(idNeuf, 'apothicaire', cat);
  renforcerCompetence(apothicaire, 'ramer', 40, undefined, cat);
  renforcerCompetence(apothicaire, 'voile', 40, 'chaland', cat);
  return apothicaire;
}

/** Les pièges posés devant le quai, au rang de leur valeur. Salzenmund 67 l.87-91 */
const PIEGES = [
  { label: 'Un fil tendu', decor: { id: 'detritus' } }, { label: 'Un filet dans les branches', decor: { id: 'filet' } },
  { label: 'Un tapis de feuilles', decor: { id: 'terrier' } }, { label: 'Une corde au sol', decor: { id: 'rouleau-de-cordage' } },
] as const;

const construireQuai = (cat: Catalogue): Scene => buildScene({
  id: 'test-sylvanie-quai',
  label: 'Waldenhof, les quais',
  desc: 'Arène de test.',
  size: [14, 9],
  terrain: 'herbe',
  heroStart: [3, 4],
  startMessage: {
    texte: 'Le coffre du colporteur donne un Masque enchanté au hasard à chaque fouille. Les quatre marques au sol sont des pièges de gobelins : '
      + 'touchez-les pour les déclencher. Ouvrez ensuite la carte : la route de Templehof, le fleuve de Schwartzhafen, la forêt et le marais ont '
      + 'chacun leur table de rencontres, tirée chaque jour.',
  },
  entities: [
    {
      id: 'coffre-aux-masques', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 5, y: 3 }, label: 'Coffre aux masques',
      usable: { actions: [{ id: 'fouiller', flow: flowFromEffects([{ type: 'ops', on: 'heros', ops: [{ op: 'rollTable', table: { id: 'masque-enchante' } }] }]) }] },
    },
    ...PIEGES.map((piege, i) => ({
      id: `piege-${i + 1}`, kind: 'prop' as const, pos: { x: 7 + i, y: 6 }, ...piege,
      usable: { actions: [{ id: 'declencher', label: 'Déclencher le piège', flow: flowFromEffects([{ type: 'ops', on: 'heros', ops: [{ op: 'rangeeDeTable', table: { id: 'pieges-gobelins' }, value: i + 1 }] }]) }] },
    })),
  ],
}, cat);

const construireHalte = (id: string, label: string, cat: Catalogue): Scene => buildScene({
  id: `test-sylvanie-${id}`, label, desc: 'Arène de test.', size: [12, 8], terrain: 'herbe', heroStart: [3, 4],
  startMessage: { texte: `${label}. (Reprenez la carte pour repartir.)` },
}, cat);

/** Le plateau `id` où une bande de la table attaque le groupe : elle y entre par l'est, devant la berge si le trajet suit le fleuve. */
const construireEmbuscade = (id: string, label: string, cat: Catalogue, berge?: Pick<MapSpec, 'terrainRects'>): Scene => buildScene({
  id: `test-sylvanie-${id}`, label, desc: 'Arène de test.', size: [14, 12], terrain: 'herbe', ...berge, heroStart: [3, 8], entryPoints: { bande: [10, 8] },
  encounters: [{ id: 'bande', enemies: [], adversaire: { id: 'bande' }, deroute: { premierTest: 1, difficulty: 'accessible' } }],
}, cat);
const embuscade = (id: string) => ({ ambush: { scene: { id: `test-sylvanie-${id}` }, encounter: 'bande' } });

// SYL 09 l.49-53 ; SYL 10 l.25 ; SYL 11 l.29
const PROFIL = { profilDeVoyage: { id: 'sylvanie' as const }, provenanceDuProfilDeVoyage: { source: { book: 'sylvania', page: 20 } } };
const milieux = <M extends 'foret' | 'marais'>(milieu: M, page: number) => ({ milieux: [milieu], provenanceDesMilieux: { source: { book: 'sylvania', page } } });

// Distances et positions : valeurs d'adaptation du scénario, le livre n'en chiffre aucune.
const construireCarte = (): CarteEcrite => ({
  id: 'test-sylvanie-carte',
  label: 'Sylvanie (test)',
  regions: [
    { id: 'sylvanie', label: 'Sylvanie', ...PROFIL },
    { id: 'foret-de-sylvanie', label: 'Forêt de Sylvanie', parent: { id: 'sylvanie' }, ...milieux('foret', 25) },
    { id: 'marais-de-sylvanie', label: 'Marais de Sylvanie', parent: { id: 'sylvanie' }, ...milieux('marais', 27) },
  ],
  places: [
    { id: 'waldenhof', label: 'Waldenhof', pos: { x: 20, y: 50 }, scene: { id: 'test-sylvanie-quai' }, region: { id: 'sylvanie' }, amarrage: 'simple' },
    { id: 'templehof', label: 'Templehof', pos: { x: 50, y: 22 }, scene: { id: 'test-sylvanie-templehof' }, region: { id: 'sylvanie' } },
    { id: 'schwartzhafen', label: 'Schwartzhafen', pos: { x: 80, y: 50 }, scene: { id: 'test-sylvanie-schwartzhafen' }, region: { id: 'sylvanie' }, amarrage: 'simple' },
    { id: 'clairiere', label: 'La clairière', pos: { x: 42, y: 74 }, scene: { id: 'test-sylvanie-clairiere' }, region: { id: 'foret-de-sylvanie' } },
    { id: 'ilot', label: 'L’îlot du marais', pos: { x: 66, y: 78 }, scene: { id: 'test-sylvanie-ilot' }, region: { id: 'marais-de-sylvanie' } },
  ],
  routes: [
    { id: 'r-route', a: { id: 'waldenhof' }, b: { id: 'templehof' }, points: [{ x: 29, y: 44 }, { x: 36, y: 31 }, { x: 44, y: 27 }], km: 40, modes: ['pied', 'diligence'], region: { id: 'sylvanie' }, ...embuscade('embuscade') },
    { id: 'r-fleuve', a: { id: 'waldenhof' }, b: { id: 'schwartzhafen' }, points: [{ x: 32, y: 54 }, { x: 48, y: 49 }, { x: 65, y: 54 }], km: 90, modes: ['barge-fluviale'], voie: { id: 'fluvial' }, aval: { id: 'schwartzhafen' },
      provenances: { courant: { maison: 'Le Stir naît au confluent de Waldenhof et en descend (SYL 27 l.7, l.170).' } }, region: { id: 'sylvanie' }, ...embuscade('embuscade-sur-la-berge') },
    { id: 'r-foret', a: { id: 'waldenhof' }, b: { id: 'clairiere' }, km: 20, modes: ['pied'], horsPiste: true, region: { id: 'foret-de-sylvanie' }, ...embuscade('embuscade') },
    { id: 'r-marais', a: { id: 'waldenhof' }, b: { id: 'ilot' }, km: 20, modes: ['pied'], horsPiste: true, region: { id: 'marais-de-sylvanie' }, ...embuscade('embuscade') },
  ],
});

export const scenario: TestScenario = {
  id: 'sylvanie',
  order: 7,
  category: 'survie',
  icon: 'scenario/voyage',
  title: 'Voyage en Sylvanie',
  tests:
    'Le profil de voyage de la Sylvanie : une table de rencontres par lieu, tirée chaque jour, une fois sur la route (deux en voiture ou en '
    + 'selle) et sur le fleuve, deux fois dans la forêt et le marais ; une rencontre qui tourne mal ouvre un combat. Sur le fleuve, la lueur sous l’eau entraîne qui s’y penche dans une '
    + 'noyade, et la coque encrassée se nettoie au quai de Schwartzhafen. Au quai, les cinq Masques enchantés et les quatre pièges de gobelins.',
  partyNote: 'Apothicaire (à la barre) · Soldat · Chasseur · Prêtre',
  construire: (idNeuf, cat) => {
    const barge = entreeDe('vehicles', 'barge-fluviale', cat)!;
    const max = barge.hull!.char.B;
    return {
      party: [timoniere(idNeuf, cat), ...groupeDeScenario(idNeuf, ['soldat', 'chasseur', 'pretre'], cat)],
      scene: construireQuai(cat),
      extraScenes: [
        construireHalte('templehof', 'Templehof', cat), construireHalte('schwartzhafen', 'Schwartzhafen', cat),
        construireHalte('clairiere', 'La clairière', cat), construireHalte('ilot', 'L’îlot du marais', cat),
        construireEmbuscade('embuscade', 'Au bord du chemin', cat), construireEmbuscade('embuscade-sur-la-berge', 'Au bord du fleuve', cat, { terrainRects: [{ rect: [0, 0, 14, 5], terrain: 'eau' }] }),
      ],
      worldMap: carteEcrite(construireCarte()),
      vessel: { vehicleId: barge.id, wounds: { current: max, max } },
    };
  },
  rules: { 'voyage-etapes': true },
  money: { gold: 20, silver: 0, brass: 0 },
};
