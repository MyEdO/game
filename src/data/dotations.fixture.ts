/**
 * Dotations de TEST (fixture partagée des tests d'emplacements de dotation) : remplace, le temps de
 * `fn`, les dotations de Classe et de Niveau 1 d'une carrière (`setDataset`), puis rend la donnée.
 */
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe, type EntreeDuDataset } from './schemas/catalogue/catalogue';
import { careerLevels, classes } from './index';
import { setDataset } from './overrides';

export function avecDotations<T>(careerId: string, dotations: { classe?: EntreeDuDataset<'classes'>['trappings']; niveau?: EntreeDuDataset<'careerLevels'>['trappings'] }, fn: () => T): T {
  const niveaux = [...careerLevels];
  const classesAvant = [...classes];
  const classeId = entreeDe('careers', careerId, catalogueDuProcessus())?.class.id;
  const { classe, niveau } = dotations;
  if (niveau) setDataset('careerLevels', niveaux.map((l) => (l.carriere?.id === careerId && l.niveau === 1 ? { ...l, trappings: niveau } : l)));
  if (classe) setDataset('classes', classesAvant.map((c) => (c.id === classeId ? { ...c, trappings: classe } : c)));
  try {
    return fn();
  } finally {
    setDataset('careerLevels', niveaux);
    setDataset('classes', classesAvant);
  }
}

export { CARRIERE_FIXTURE, DOTATIONS_FIXTURE } from './schemas/catalogue/dotationsDeTest.testkit';
