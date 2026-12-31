/** Le texte d'un document dont la donnée a pu partir dans un autre fichier : vide une fois parti, la migration n'y a plus de geste. */
import { existsSync, readFileSync } from 'node:fs';
import { serializeDataset } from '../../../src/data/schemas/serialize.ts';

export const documentOuVide = (chemin) => (existsSync(chemin) ? readFileSync(chemin, 'utf8') : serializeDataset({}));
