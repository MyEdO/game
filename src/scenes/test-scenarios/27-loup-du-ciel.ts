/**
 * « Le Loup du Ciel » : un dirigeable nain mène le groupe de Karak Skygg à Middenheim. EER p.37-38 ; DPG p.107-110
 * La distance, les Compétences ajoutées, les marchés et l'or sont des valeurs d'ADAPTATION du scénario.
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { Scene } from '../../noyau/monde/scene';
import { carteEcrite } from '../../noyau/worldMap';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupeDeScenario } from './_heros';
import { renforcerCompetence, type TestScenario } from './_shared';

/** Deux pilotes qui se relaient jour et nuit, un guetteur et un homme d'équipage. */
function equipage(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const [nain, second, guetteur, soldat] = groupeDeScenario(idNeuf, 'tueur', 'apothicaire', 'chasseur', 'soldat');
  nain.label = 'Nabbi';
  for (const pilote of [nain, second]) {
    renforcerCompetence(pilote, 'voile', 40, 'aeronef', cat);
    renforcerCompetence(pilote, 'savoir', 20, 'ingenierie', cat);
  }
  renforcerCompetence(guetteur, 'perception', 40, undefined, cat);
  return [nain, second, guetteur, soldat];
}

const depart = (cat: Catalogue): Scene => buildScene({
  id: 'loup-du-ciel-karak-skygg',
  label: 'Karak Skygg, le débarcadère du dirigeable',
  desc: 'Arène de test.',
  size: [14, 9],
  terrain: 'pierre',
  heroStart: [3, 4],
  startMessage: { texte:
    'Le Loup du Ciel tire sur ses amarres. Nabbi vérifie la chaudière. « Quatre-vingt-dix charges de charbon, de quoi voler ' +
    'plus de deux jours. Ouvrez la carte du monde et choisissez Middenheim. Guettez le vent : s’il forcit de côté ou de face, ' +
    'il faudra se poser, tenir l’air ou fuir devant lui. »' },
}, cat);

const arrivee = (cat: Catalogue): Scene => buildScene({
  id: 'loup-du-ciel-middenheim',
  label: 'Middenheim, la terrasse des remparts',
  desc: 'Arène de test.',
  size: [14, 9],
  terrain: 'pave',
  heroStart: [3, 4],
  startMessage: { texte: 'Le Loup du Ciel est posé à Middenheim. Vous pouvez y acheter du charbon, puis repartir par la carte du monde.' },
}, cat);

export const scenario: TestScenario = {
  id: 'loup-du-ciel',
  order: 27,
  category: 'survie',
  icon: 'scenario/voyage',
  title: 'Le Loup du Ciel (voyage en ballon)',
  tests:
    'Voyage en dirigeable nain : décollage, vent revu quatre fois par jour, choix entre la turbine et les ailettes, charbon brûlé ' +
    'dans la cale, louvoyage, tempête (se poser, tenir l’air ou fuir), vol de nuit à deux pilotes, atterrissage et achat de charbon.',
  partyNote: 'Nabbi (pilote nain) · Apothicaire (second pilote) · Chasseur (guetteur) · Soldat',
  construire: (idNeuf, cat) => ({
    party: equipage(idNeuf, cat),
    scene: depart(cat),
    extraScenes: [arrivee(cat)],
    worldMap: carteEcrite({
      id: 'loup-du-ciel-carte',
      label: 'Les Montagnes du Milieu',
      params: { perilDie: 0 },
      places: [
        { id: 'karak-skygg', label: 'Karak Skygg', pos: { x: 25, y: 25 }, scene: { id: 'loup-du-ciel-karak-skygg' }, taille: 3, richesse: 3, market: { produits: ['charbon'] } },
        { id: 'middenheim', label: 'Middenheim', pos: { x: 75, y: 70 }, scene: { id: 'loup-du-ciel-middenheim' }, motif: 'lieu/grande-ville', taille: 4, richesse: 4, market: { produits: ['commerce-terre'] } },
      ],
      routes: [{
        id: 'karak-skygg-middenheim', a: { id: 'karak-skygg' }, b: { id: 'middenheim' }, km: 130,
        voie: { id: 'aerien' }, modes: ['dirigeable-moyen'], perilDie: 0,
        provenances: { perilDie: { maison: 'les rencontres de la route ne montent pas à bord d’un ballon' } },
      }],
    }),
    vessel: {
      vehicleId: 'dirigeable-moyen', label: 'Le Loup du Ciel',
      morale: { score: 75, lastMoraleWeek: 0, factors: [] },
      // EER p.38
      cargo: [{ uid: idNeuf('it'), cargoId: 'charbon', enc: 90, basePriceGold: 0.4 }],
    },
  }),
  money: { gold: 200, silver: 0, brass: 0 },
};
