import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { jugerLesInterieurs } from './interieurs.testkit';

jugerLesInterieurs(listerDossier(import.meta.dirname), import.meta.url);
