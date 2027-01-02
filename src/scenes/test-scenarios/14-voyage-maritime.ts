/**
 * « Voyage maritime » — la traversée en mer JOUABLE (MDG 59-70/78-81), pendant naval du « Voyage & temps long »
 * TERRESTRE. Une route MARITIME (`MapRoute.sea`, distance en MILLES) relie deux ports ; le groupe appareille
 * sur le NAVIRE DE CAMPAGNE (`state.vessel` = une cogue), et chaque jour de mer enchaîne : météo/vent →
 * Test d'équipage de Progression → phare à l'atterrage → Test d'équipage d'Orientation → entretien de la
 * coque (elle démarre endommagée) → halte de nuit, jusqu'à l'ACCOSTAGE au port d'arrivée (écran Port :
 * réparer/caréner/commerce). L'équipage = les PJ (MDG 72 l.34), chacun tenant son RÔLE.
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import { carteEcrite, type CarteEcrite } from '../../noyau/worldMap';
import { renforcerCompetence, type TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import { especeDApparence } from '../../engine/authoringAppearance';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { poserLInventaire } from '../../engine/items/pose';

const FICHES = {
  capitaine: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { soldat: 1 } },
    id: 'mar-cap',
    label: 'Capitaine Brenner',
    initiales: { 'capacite-de-combat': 31, 'capacite-de-tir': 30, force: 28, endurance: 29, initiative: 32, agilite: 29, dexterite: 38, intelligence: 37, 'force-mentale': 38, sociabilite: 36 },
    charAdvances: { 'capacite-de-combat': 2, endurance: 2, 'force-mentale': 1 },
    skills: [{ id: 'athletisme', advances: 5 }, { id: 'calme', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 8 }, { id: 'escalade', advances: 5 }, { id: 'esquive', advances: 5 }, { id: 'langue', spec: 'bataille', advances: 5 }, { id: 'musicien', spec: 'fifre', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'soin-aux-animaux', advances: 5 }, { id: 'langue', spec: 'bretonnien', advances: 5 }, { id: 'projectiles', spec: 'arc', advances: 5 }, { id: 'langue', spec: 'wastelander', advances: 3 }, { id: 'savoir', spec: 'reikland', advances: 3 }],
    talents: [{ id: 'perspicace', times: 1 }, { id: 'destinee', times: 1 }, { id: 'imperturbable', times: 1 }, { id: 'bonnes-jambes', times: 1 }, { id: 'tireur-de-precision', times: 1 }],
    trappings: [{ id: 'vetements', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'plastron-de-cuir', qte: 1 }, { id: 'uniforme', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  timoniere: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { chasseur: 1 } },
    id: 'mar-timo',
    label: 'Timonière Hilda',
    initiales: { 'capacite-de-combat': 37, 'capacite-de-tir': 33, force: 33, endurance: 31, initiative: 28, agilite: 40, dexterite: 29, intelligence: 28, 'force-mentale': 42, sociabilite: 37 },
    charAdvances: { force: 2, endurance: 2, dexterite: 1 },
    skills: [{ id: 'emprise-sur-les-animaux', advances: 5 }, { id: 'escalade', advances: 5 }, { id: 'perception', advances: 5 }, { id: 'piegeage', advances: 5 }, { id: 'projectiles', spec: 'fronde', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'savoir', spec: 'betes-sauvages', advances: 5 }, { id: 'survie-en-exterieur', advances: 5 }, { id: 'metier', spec: 'chandelier', advances: 0 }, { id: 'savoir', spec: 'reikland', advances: 5 }, { id: 'projectiles', spec: 'arc', advances: 5 }, { id: 'langue', spec: 'bretonnien', advances: 5 }, { id: 'marchandage', advances: 3 }, { id: 'calme', advances: 3 }, { id: 'soin-aux-animaux', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'imperturbable', times: 1 }, { id: 'maitre-artisan', spec: 'chandelier', times: 1 }, { id: 'costaud', times: 1 }, { id: 'bon-marcheur', spec: 'deserts', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'ration', qte: 1 }, { id: 'piege-a-animaux', spec: 'assortiment de différents', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'bottes', qte: 1 }, { id: 'cape', spec: 'épaisse', qte: 1 }, { id: 'fronde', qte: 1 }, { id: 'projectile-de-pierre', qte: 10 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  navigateur: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { erudit: 1 } },
    id: 'mar-navi',
    label: 'Navigateur Ansmann',
    initiales: { 'capacite-de-combat': 27, 'capacite-de-tir': 33, force: 36, endurance: 28, initiative: 29, agilite: 29, dexterite: 37, intelligence: 35, 'force-mentale': 37, sociabilite: 28 },
    charAdvances: { endurance: 2, intelligence: 2, 'force-mentale': 1 },
    skills: [{ id: 'divertissement', spec: 'narration', advances: 5 }, { id: 'langue', spec: 'classique', advances: 5 }, { id: 'marchandage', advances: 5 }, { id: 'pari', advances: 5 }, { id: 'ragot', advances: 8 }, { id: 'recherche', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'savoir', spec: 'magie', advances: 5 }, { id: 'evaluation', advances: 5 }, { id: 'projectiles', spec: 'arc', advances: 5 }, { id: 'soin-aux-animaux', advances: 5 }, { id: 'langue', spec: 'bretonnien', advances: 3 }, { id: 'corps-a-corps', spec: 'base', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'lire-ecrire', times: 1 }, { id: 'resistance', spec: 'poisons-ingeres', times: 1 }, { id: 'bonnes-jambes', times: 1 }, { id: 'noctambule', times: 1 }],
    trappings: [{ id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'necessaire-d-ecriture', qte: 1 }, { id: 'parchemin', qte: 3 }, { id: 'alcool', qte: 1 }, { id: 'livre', qte: 1 }, { id: 'lettre-de-recommandation', qte: 1 }, { id: 'necessaire-d-ecriture', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  vigie: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { eclaireur: 1 } },
    id: 'mar-vigie',
    label: 'Vigie Perla',
    initiales: { 'capacite-de-combat': 30, 'capacite-de-tir': 33, force: 29, endurance: 35, initiative: 43, agilite: 37, dexterite: 33, intelligence: 36, 'force-mentale': 28, sociabilite: 34 },
    charAdvances: { endurance: 2, initiative: 2, agilite: 1 },
    skills: [{ id: 'corps-a-corps', spec: 'base', advances: 5 }, { id: 'emprise-sur-les-animaux', advances: 5 }, { id: 'escalade', advances: 5 }, { id: 'perception', advances: 5 }, { id: 'ragot', advances: 8 }, { id: 'resistance', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 10 }, { id: 'survie-en-exterieur', advances: 5 }, { id: 'projectiles', spec: 'arc', advances: 5 }, { id: 'calme', advances: 5 }, { id: 'langue', spec: 'bretonnien', advances: 3 }, { id: 'commandement', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'attirant', times: 1 }, { id: 'reflexes-foudroyants', times: 1 }, { id: 'bonnes-jambes', times: 1 }, { id: 'vivacite', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'ration', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'veste-de-cuir', qte: 1 }, { id: 'bottes', spec: 'robustes', qte: 1 }, { id: 'cape', qte: 1 }, { id: 'corde', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
} satisfies Record<string, FicheDeHeros>;

/** Quatre marins couvrant les RÔLES d'équipage essentiels des Tests de voyage (MDG 71-77) : Capitaine
 *  (Progression), Timonier/Mousse (Manœuvre/Affaler/Entretien), Navigateur (Orientation), Vigie
 *  (Perception au phare). `shipRole` ÉPINGLE le rôle de chacun pour un défaut d'équipage lisible. */
function crew(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const cap = heroDeFiche(FICHES.capitaine, idNeuf, cat);
  cap.shipRole = 'capitaine';
  renforcerCompetence(cap, 'commandement', 50, undefined, cat);
  renforcerCompetence(cap, 'voile', 40, 'cogue', cat);
  poserLInventaire(cap, [...(cap.items ?? []), itemFromTrappingById('ration', idNeuf, undefined, contexteDeNaissanceDObjet(cap, cat), cat)!, itemFromTrappingById('ration', idNeuf, undefined, contexteDeNaissanceDObjet(cap, cat), cat)!]);
  cap.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  const timo = heroDeFiche(FICHES.timoniere, idNeuf, cat);
  timo.shipRole = 'timonier';
  renforcerCompetence(timo, 'voile', 55, 'cogue', cat);
  renforcerCompetence(timo, 'ramer', 45, undefined, cat);
  renforcerCompetence(timo, 'metier', 40, 'charpentier', cat); // entretien de la coque au soir
  timo.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };

  const navi = heroDeFiche(FICHES.navigateur, idNeuf, cat);
  navi.shipRole = 'navigateur';
  renforcerCompetence(navi, 'orientation', 55, undefined, cat);
  renforcerCompetence(navi, 'savoir', 40, 'oceans', cat); // bonus d'Orientation au phare (MDG 64 l.31)
  // Astromancien de bord (Magie des mers, MDG 11 l.5) : lance Bienfait de Bel Shanaar (Domaine des
  // Cieux, MDG 11 l.62) en mer — +2 DR aux Tests d'Orientation qui l'impliquent (Test d'équipage compris).
  renforcerCompetence(navi, 'langue', 40, 'magick', cat);
  renforcerCompetence(navi, 'focalisation', 40, 'cieux', cat);
  navi.spells = ['bienfait-de-bel-shanaar'];
  navi.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  const vigie = heroDeFiche(FICHES.vigie, idNeuf, cat);
  vigie.shipRole = 'vigie';
  renforcerCompetence(vigie, 'perception', 55, undefined, cat);
  renforcerCompetence(vigie, 'voile', 35, 'cogue', cat);
  vigie.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };

  return [cap, timo, navi, vigie];
}

// ── Deux ports : Salzenmund (départ) et Marienburg (arrivée, phare + grand port de commerce) ──
const construireDepart = (cat: Catalogue): Scene => buildScene({
  id: 'test-mer-depart',
  label: 'Salzenmund — les quais',
  desc: 'Arène de test.',
  size: [14, 9],
  terrain: 'planches',
  heroStart: [3, 4],
  meteo: { visibilite: { id: 'brouillard' } },
  startMessage:
    { texte: 'Le capitaine Brenner arpente le pont de la cogue. « Cap sur Marienburg, plusieurs jours de mer nous attendent. ' +
    'Chacun tient son poste : au vent et à la Progression, à l’Orientation, à l’entretien de la coque — elle a pris ' +
    'l’eau à Salzenmund, alors on la choie chaque soir. Vigie, ouvre l’œil dès qu’on approche : le phare de Marienburg ' +
    'annoncera la côte. Une fois à quai, on répare et on commerce au Grand Port. » Le Navigateur, qui sert aussi ' +
    'd’astromancien de bord, sait invoquer le Bienfait de Bel Shanaar pour affiner sa route en mer. (Ouvrez la carte ' +
    'du monde pour appareiller vers Marienburg.)' },
}, cat);

const construireArrivee = (cat: Catalogue): Scene => buildScene({
  id: 'test-mer-arrivee',
  label: 'Marienburg — le Grand Port',
  desc: 'Arène de test.',
  size: [14, 9],
  terrain: 'planches',
  heroStart: [3, 4],
  startMessage:
    { texte: 'Marienburg, au bout de la traversée. Un maître de port vous hèle depuis le quai : « Charpentiers et calfats sont ' +
    'là pour la coque (1 CO la Blessure), le carénage débarrasse la coque de ses Salissures, et le grand marché ' +
    'cosmopolite achète comme il vend. » (Ouvrez l’écran Port depuis la scène ; reprenez la carte du monde pour repartir.)' },
}, cat);

// ── Carte du monde : une seule route, MARITIME (milles), avec phare à l'arrivée ──
const construireCarte = (): CarteEcrite => ({
  id: 'test-mer-carte',
  label: 'Mer des Griffes (test)',
  places: [
    {
      id: 'p-salzenmund', label: 'Salzenmund', pos: { x: 20, y: 30 }, scene: { id: 'test-mer-depart' }, motif: 'lieu/port',
      // port de production côtière (sel/poisson) — permet aussi réparer/caréner au départ
      port: { taille: 3, richesse: 3, production: ['sel', 'poisson-sale'], surplus: { sel: 1 } },
    },
    {
      id: 'p-marienburg', label: 'Marienburg', pos: { x: 75, y: 55 }, scene: { id: 'test-mer-arrivee' }, motif: 'lieu/port',
      // grand port cosmopolite (MDG 81 l.37) + phare à l'atterrage (MDG 64 l.33)
      port: { taille: 4, richesse: 5, production: ['commerce-mer', 'produits-de-luxe-mer'], surplus: { 'produits-de-luxe-mer': 1 }, cosmopolite: true, signal: 'phare', taxeDesVentesPct: 2 },
      octroi: { id: 'pilote-de-marienburg' }, // MDG 10 l.21
    },
  ],
  routes: [
    {
      id: 'route-marienburg',
      a: { id: 'p-salzenmund' }, b: { id: 'p-marienburg' },
      km: 480, // MILLES (route sea) : plusieurs jours de mer à M5 (18×5 = 90 milles/jour, ± vent)
      modes: ['mer'],
      voie: { id: 'maritime' },
      // Cap EST : vent de dos sur les vents dominants d'OUEST (MDG 63 l.92) — même convention que
      // tous les autres fixtures/scénarios maritimes (`seaHeading: 'est'`, cf. src/noyau/carteDeMer.testkit.ts
      // et al.). `seaHeading: 'ouest'` mettait ce cap DIRECTEMENT contre les vents dominants (`windAspect`
      // renvoie 'face' quand cap==vent), un vent de face quasi permanent (#408) : la traversée pouvait
      // s'étirer sur plusieurs DIZAINES de jours (Affaler quasi systématique dès Vent violent), très loin
      // des « plusieurs jours de mer » attendus par la narration/le commentaire ci-dessous.
      seaHeading: 'est',
    },
  ],
});

export const scenario: TestScenario = {
  id: 'voyage-maritime',
  order: 12,
  category: 'naval',
  icon: 'scenario/port',
  title: 'Voyage maritime',
  tests:
    // MDG 59-70 ; MDG 15
    'Traversée en mer JOUABLE : route MARITIME (milles) entre 2 ports, appareillage sur le navire ' +
    'de campagne (cogue), journée = météo/vent + Tests d’équipage de Progression & d’Orientation (modales), phare ' +
    'à l’atterrage (Perception), entretien de coque le soir (part endommagée), haltes de nuit, puis ACCOSTAGE au ' +
    'Grand Port (écran Port : réparer/caréner/commerce). Équipage = les PJ, chacun à son rôle (Capitaine/Timonier/' +
    'Navigateur/Vigie).',
  partyNote: 'Équipage : Capitaine Brenner (Commandement) · Timonière Hilda (Voile/Charpentier) · Navigateur Ansmann (Orientation + Astromancien : Bienfait de Bel Shanaar) · Vigie Perla (Perception)',
  money: { gold: 40, silver: 0, brass: 0 }, // de quoi réparer la coque au port
  construire: (idNeuf, cat) => ({
    party: crew(idNeuf, cat),
    scene: construireDepart(cat),
    extraScenes: [construireArrivee(cat)],
    worldMap: carteEcrite(construireCarte()),
    // Cogue de campagne : coque ENDOMMAGÉE (déclenche l'entretien du soir), tonneaux d'eau suivis, Moral neuf.
    vessel: {
      vehicleId: 'cogue',
      wounds: { current: 15, max: 50 }, // coque mal en point : entretien chaque nuit, encore à réparer à l'arrivée
      waterLitres: 2900, // 20 tonneaux de 145 L (MDG 76 l.9) — 19 hommes à 3 L/jour, soit ~50 jours d'eau
      // Valeur d'adaptation (#2853) : quinze inscrits et leurs rôles. MDG 77 l.5, l.11-20
      crew: [{ role: 'timonier', count: 2 }, { role: 'vigie', count: 2 }, { role: 'cuisinier', count: 1 }, { role: 'mousse', count: 10 }],
      // Valeur d'adaptation (#1652) : une journée de frais pour les 15 PNJ, puis ~50 jours de biscuits de mer ;
      // la traversée passe aux biscuits dès le deuxième jour, avant le premier recalcul hebdomadaire du Moral.
      // Lots embarqués au lancement (`demarrerLeLancement` les date). MDG 74 l.13, l.36, MDG 76 l.16
      provisions: [
        { vivre: 'nourriture-courses-journee', entre: 0, rations: 15 },
        { vivre: 'ration-biscuits-de-mer', entre: 0, rations: 735 },
      ],
    },
  }),
};
