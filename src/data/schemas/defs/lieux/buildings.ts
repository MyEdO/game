import { nommerNoeud } from '../../grammaire/meta';
/**
 * Schéma de `buildings.json`, le catalogue des types de bâtiment (#1715).
 *
 * Un bâtiment n'est PAS un volume : le monde le bâtit en murs d'arête (`WallSeg`) sur un sol de
 * terrain, et sa nappe de toit vient du pivot (`noyau/monde/volume/toits.ts`). L'entrée porte la
 * couverture de référence du type et les ornements d'identité que le rendu pose en billboard.
 *
 * PROVENANCE — `buildings` est déclaré `SANS_LIVRE_DEFINITIF` (aucun folio n'imprime de catalogue de
 * bâtiments) ET chaque entrée EXIGE son `maison` (`exiges`), comme chaque sol de `terrains.json` :
 * l'exemption couvre le DOCUMENT, elle ne dispense pas chaque bâtiment de dire ce qu'il arbitre.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { ref, refs } from '../../grammaire/ref';
import { etagesDEmpriseSchema, penteDEmpriseSchema } from '../../grammaire/bati';

export const file = 'buildings.json';
export const famille = 'entite';

/** Où un ornement d'identité s'accroche sur le bâtiment — vocabulaire lu par `ornementsDIdentite` (`src/noyau/monde/volume/ornements.ts`). */
export const buildingAnchorSchema = enumNomme({
  ridge: 'Faîte',
  facade: 'Façade',
  front: 'Devant la porte',
});

const doc = document(
  'buildings',
  famille,
  {
    roofMaterial: ref('material', undefined, 'roof').optional(),
    features: z.array(ref('prop', { anchor: nommerNoeud(buildingAnchorSchema, { nom: 'ancrage' }) })).optional(),
    hauteurLibreM: z.number().positive().optional(),
    etages: etagesDEmpriseSchema.optional(),
    hauteurDEtageM: z.number().positive().optional(),
    apparenceDuRez: ref('structureAppearance').optional(),
    apparencesDesEtages: refs('structureAppearance', { min: 1 }).optional(),
    pitchDeg: penteDEmpriseSchema.optional(),
  },
  {
    roofMaterial: {
      label: 'Couverture de référence',
      hint: 'Couverture de référence du type de bâtiment (`materials.json`, domaine toiture) ; absente, le type est à ciel ouvert : aucune toiture ne se dérive sur ses corps',
    },
    features: {
      label: 'Ornements d’identité',
      hint: 'Décors qui font reconnaître le type au premier coup d’œil (clocheton, cheminée, enseigne, étal) : une entrée du catalogue de décor et son ancrage sur le bâtiment',
    },
    hauteurLibreM: {
      label: 'Hauteur libre sous voûte',
      hint: 'En mètres : la hauteur du passage qu’une voûte d’un corps de ce type couvre ; absente, un étage',
    },
    etages: {
      label: 'Étages d’une emprise',
      hint: 'La plage du nombre de niveaux, rez compris, qu’une emprise de ce type tire de sa graine',
    },
    hauteurDEtageM: {
      label: 'Hauteur d’étage',
      hint: 'En mètres : la hauteur d’un niveau d’une emprise de ce type ; absente, celle de l’apparence de son mur, sinon un niveau du monde',
    },
    apparenceDuRez: {
      label: 'Apparence du rez',
      hint: 'L’apparence de mur du rez d’une emprise de ce type',
    },
    apparencesDesEtages: {
      label: 'Apparences des étages',
      hint: 'Les apparences de mur des étages d’une emprise de ce type, dont la graine de l’emprise tire une',
    },
    pitchDeg: {
      label: 'Pente du toit',
      hint: 'En degrés : la plage de la pente du toit qu’une emprise de ce type tire de sa graine',
    },
  },
  {
    codex: { keys: ['buildings'] },
    edit: { dataset: 'buildings' },
  },
  {
    exiges: ['maison'],
    provenanceExclusive: true,
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
