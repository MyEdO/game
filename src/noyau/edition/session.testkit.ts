/** Les sessions d'édition des essais. */
import type { SourceDeLEdition } from './adresseDeProse';
import { emptyNarratif } from '../monde/campaignNarratif';
import { type Scene } from '../monde/scene';
import { ouvrirLEdition, type SessionDEdition } from './session';
import { type CadreDuPorteur, type ProjetDEdition } from '../sceneEditLecture';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import { emptyScene } from '../monde/sceneNeuve';

export const CAT = catalogueDuBanc();

/** Un narratif vide : aucun preset de PNJ, aucune entrée à référencer. */
export const NARRATIF_VIDE = emptyNarratif();

/** Aucun `Source/` servi : aucun chapitre. */
export const SANS_SOURCE: SourceDeLEdition = { manifeste: null, chapitres: {} };

/** Le cadre d'un porteur d'une scène vide, au narratif `narratif`. */
export const cadre = (narratif = NARRATIF_VIDE): CadreDuPorteur => ({ scene: emptyScene('c', 4, 4), projet: { scenes: [], narratif }, source: SANS_SOURCE, catalogue: catalogueDuProcessus() });

export const ouverteSur = (scene: Scene, duDepot = false, narratif = NARRATIF_VIDE): SessionDEdition => ouvrirLEdition({ scenes: [scene], narratif } as ProjetDEdition, { duDepot });
export const ouverte = (duDepot = false): SessionDEdition => ouverteSur(emptyScene('session', 4, 4), duDepot);
export const point = (x: number, y: number) => ({ case: { x, y }, f: { x, y } });

export const eauDuBassin = {
  id: 'eau', type: 'terrains', label: 'Eau du bassin', maison: 'Bassin du banc',
  ascii: '~', swatch: '#224466', stops: {}, walkable: false, priority: 0,
} satisfies NonNullable<LivreDeTest['terrains.json']>[number];
