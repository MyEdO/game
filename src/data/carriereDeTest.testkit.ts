/**
 * LA CARRIÈRE D'UNE FIXTURE (#5205) : une carrière à un ou plusieurs niveaux, chacun à son Statut, qui offre en avancement
 * la Sociabilité, une Compétence, Compétence de gain de son premier niveau, et un Talent eux-mêmes des fixtures, chaque id
 * frappé par `idDeFixture` ; le test la pose au seam du registre (`poserLeDataset`) pour chacun de ses tests.
 */
import { poserLeDataset } from './datasetDeTest.testkit';
import { idDeFixture } from './idDeFixture.testkit';
import type { Status } from '../engine/money';

/** Pose pour chaque test du fichier la carrière de fixture `nom`, un niveau par Statut de `statuts` (par défaut, un seul
 *  niveau, Bronze 1), sa Compétence, de gain, et son Talent ; rend l'id de la carrière et celui du Talent. */
export function poserLaCarriereDeTest(nom: string, statuts: readonly Status[] = [{ tier: 'bronze', standing: 1 }]): { carriere: string; talent: string } {
  const carriere = idDeFixture('career', nom);
  const competence = idDeFixture('skill', `${nom}-competence`);
  const talent = idDeFixture('talent', `${nom}-talent`);
  const source = { book: 'livre-de-base', page: 1 };
  poserLeDataset('skills', (livre) => [...livre, { id: competence, type: 'skills', label: `${nom} compétence`, characteristic: 'sociabilite', acces: 'base', specs: [], source }]);
  poserLeDataset('talents', (livre) => [...livre, { id: talent, type: 'talents', label: `${nom} talent`, max: 1, test: null, specs: [], source }]);
  poserLeDataset('careers', (livre) => [...livre, { id: carriere, type: 'careers', label: nom, class: { id: livre[0].class.id }, source }]);
  poserLeDataset('careerLevels', (livre) => [...livre, ...statuts.map((status, i) => ({
    id: `${carriere}-${i + 1}`, type: 'careerLevels' as const, label: nom, career: { id: carriere }, level: i + 1, skills: [{ id: competence }], talents: [{ id: talent }],
    trappings: [], characteristics: ['sociabilite' as const], status, source, ...(i === 0 ? { gain: { id: competence } } : {}),
  }))]);
  return { carriere, talent };
}
