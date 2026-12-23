import type { FabriqueDId } from '../../engine/fabriqueDId';
import { withBourseMoney } from '../../engine/bourse';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { contexteDeNaissanceDObjet, itemFromTrappingById } from '../../engine/items';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { Scene } from '../../noyau/monde/scene';
import { especeDApparence } from '../../engine/authoringAppearance';
import { renforcerCompetence, type TestScenario } from './_shared';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

const FICHES = {
  forgeron: {
    speciesId: 'nains',
    parcours: { carrieres: { artisan: 1 } },
    id: 'durin',
    label: 'Durin (forgeron)',
    initiales: { 'capacite-de-combat': 49, 'capacite-de-tir': 27, force: 25, endurance: 41, initiative: 37, agilite: 21, dexterite: 42, intelligence: 32, 'force-mentale': 45, sociabilite: 18 },
    charAdvances: { force: 2, endurance: 2, dexterite: 1 },
    skills: [{ id: 'athletisme', advances: 5 }, { id: 'calme', advances: 8 }, { id: 'discretion', spec: 'urbaine', advances: 5 }, { id: 'esquive', advances: 5 }, { id: 'evaluation', advances: 5 }, { id: 'metier', spec: 'empoisonneur', advances: 5 }, { id: 'resistance', advances: 10 }, { id: 'resistance-a-l-alcool', advances: 10 }, { id: 'art', spec: 'ecriture', advances: 0 }, { id: 'metier', spec: 'brasseur', advances: 5 }, { id: 'savoir', spec: 'metallurgie', advances: 3 }, { id: 'savoir', spec: 'geologie', advances: 3 }],
    talents: [{ id: 'costaud', times: 1 }, { id: 'obstine', times: 1 }, { id: 'impitoyable', times: 1 }, { id: 'resistance-a-la-magie', times: 1 }, { id: 'vision-nocturne', times: 1 }, { id: 'artiste', spec: 'ecriture', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'chapeau', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'dejeuner', qte: 1 }, { id: 'craie', qte: 1 }, { id: 'justaucorps-de-cuir', qte: 1 }, { id: 'chiffons', qte: 9 }],
    spells: [],
    fate: 1,
    resilience: 3,
    motivation: 'Test',
  },
  marchande: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { marchand: 1 } },
    id: 'hilde',
    label: 'Hilde (marchande)',
    initiales: { 'capacite-de-combat': 38, 'capacite-de-tir': 28, force: 34, endurance: 29, initiative: 35, agilite: 39, dexterite: 33, intelligence: 31, 'force-mentale': 38, sociabilite: 34 },
    charAdvances: { 'force-mentale': 2, agilite: 2, sociabilite: 1 },
    skills: [{ id: 'charme', advances: 5 }, { id: 'conduite-d-attelage', advances: 5 }, { id: 'marchandage', advances: 5 }, { id: 'pari', advances: 5 }, { id: 'ragot', advances: 8 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'soin-aux-animaux', advances: 10 }, { id: 'subornation', advances: 5 }, { id: 'langue', spec: 'wastelander', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 3 }, { id: 'langue', spec: 'bretonnien', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'tireur-de-precision', times: 1 }, { id: 'affinite-avec-les-animaux', times: 1 }, { id: 'imperturbable', times: 1 }, { id: 'negociateur', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'chapeau', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'dejeuner', qte: 1 }, { id: 'boulier', qte: 1 }, { id: 'bache-de-toile', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
    motivation: 'Test',
  },
} satisfies Record<string, FicheDeHeros>;

/**
 * « Entre deux aventures » (LDB 23) : un interlude ouvert au lancement, sans bataille. Le forgeron, Métier et outils en main et
 * bourse pleine, peut engager un ouvrage d'Artisanat (ses Atouts et Défauts visés) et déposer en banque ; la
 * marchande, de Statut Argent, peut investir.
 */
function groupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const forgeron = heroDeFiche(FICHES.forgeron, idNeuf);
  renforcerCompetence(forgeron, 'metier', 10, 'forgeron', cat);
  forgeron.items = [...(forgeron.items ?? []), itemFromTrappingById('outils-professionnels-forgeron', idNeuf, undefined, contexteDeNaissanceDObjet(forgeron, cat), cat)!];
  forgeron.appearance = { species: especeDApparence('nains'), sex: 'M' };
  const marchande = withBourseMoney(heroDeFiche(FICHES.marchande, idNeuf), { gold: 0, silver: 8, brass: 0 }, idNeuf, cat);
  marchande.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };
  return [forgeron, marchande];
}

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-entre-deux-aventures',
  label: 'Entre deux aventures — l’atelier',
  desc: 'Arène de test.',
  size: [12, 8],
  heroStart: [3, 4],
}, cat);

export const scenario: TestScenario = {
  id: 'entre-deux-aventures',
  order: 63,
  category: 'marche',
  icon: 'scenario/marche',
  title: 'Entre deux aventures',
  tests: 'Interlude ouvert au lancement : Activités par héros, ouvrage d’Artisanat à engager (Atouts et Défauts), dépôt en banque (investir, planquer).',
  partyNote: 'Durin (forgeron, Métier, outils) · Hilde (marchande, Statut Argent)',
  money: { gold: 20, silver: 0, brass: 0 },
  interludeWeeks: 2,
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf, cat), scene: construireScene(cat) }),
};
