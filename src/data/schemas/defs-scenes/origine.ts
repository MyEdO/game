/**
 * L'ORIGINE d'un personnage telle que le récit d'une campagne la porte (`origineDe`) : hors de toute scène, son `flow` en
 * ouvre les portées VIDES. MyEdO/game#7827
 */
import { ouvrirPortees } from '../grammaire/collection-cle';
import { origineDe } from '../grammaire/origine';
import { PORTEES_DE_LA_SCENE } from './communs';
import { sceneFlowSchema } from './effets';

export const origineSchema = origineDe(ouvrirPortees(sceneFlowSchema, PORTEES_DE_LA_SCENE, 'vide'));
