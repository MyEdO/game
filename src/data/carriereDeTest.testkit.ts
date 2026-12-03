/**
 * LA CARRIÈRE D'UNE FIXTURE (#5205) : une carrière à un niveau, qui offre en avancement la Sociabilité, une Compétence
 * et un Talent eux-mêmes des fixtures, chaque id frappé par `idDeFixture` ; le test la pose au seam du registre
 * (`poserLeDataset`) pour chacun de ses tests.
 */
import { poserLeDataset } from './datasetDeTest.testkit';
import { idDeFixture } from './idDeFixture.testkit';

/** Pose pour chaque test du fichier la carrière de fixture `nom`, à son seul niveau, sa Compétence et son Talent ;
 *  rend l'id de la carrière et celui du Talent. */
export function poserLaCarriereDeTest(nom: string): { carriere: string; talent: string } {
  const carriere = idDeFixture('career', nom);
  const competence = idDeFixture('skill', `${nom}-competence`);
  const talent = idDeFixture('talent', `${nom}-talent`);
  const source = { book: 'livre-de-base', page: 1 };
  poserLeDataset('skills', (livre) => [...livre, { id: competence, type: 'skills', label: `${nom} compétence`, characteristic: 'sociabilite', acces: 'base', specs: [], source }]);
  poserLeDataset('talents', (livre) => [...livre, { id: talent, type: 'talents', label: `${nom} talent`, max: 1, test: null, specs: [], source }]);
  poserLeDataset('careers', (livre) => [...livre, { id: carriere, type: 'careers', label: nom, class: { id: livre[0].class.id }, source }]);
  poserLeDataset('careerLevels', (livre) => [...livre, {
    id: `${carriere}-1`, type: 'careerLevels', label: nom, career: { id: carriere }, level: 1, skills: [{ id: competence }], talents: [{ id: talent }],
    trappings: [], characteristics: ['sociabilite'], status: { tier: 'bronze', standing: 1 }, source,
  }]);
  return { carriere, talent };
}
