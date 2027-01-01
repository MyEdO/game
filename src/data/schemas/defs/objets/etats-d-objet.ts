/**
 * Schéma de `etats-d-objet.json` — l'ÉTAT d'un vivre ou d'un objet (`ItemInstance.etat`), que pose l'op `poserLEtatDeLObjet` : ce qu'il
 * ajoute au repas, ce dont il garde l'objet, et s'il passe avec sa cause. LDB 47 l.97 ; ISS 14 l.19 ; RM 48 l.119, l.179 ; VDM 63 l.214 ; ADE3 64 l.11 ; DPG 25 l.83
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { flowDeConsommableSchema } from '../../grammaire/mecanique/usages';
import { ref, refs } from '../../grammaire/ref';

export const file = 'etats-d-objet.json';
export const famille = 'entite';

const doc = document(
  'etats-d-objet',
  famille,
  {
    repas: flowDeConsommableSchema.optional(),
    sansMaladie: z.literal(true).optional(),
    /** LRCC 23 l.375 */
    neNourritPas: z.literal(true).optional(),
    passager: z.literal(true).optional(),
    aLAbri: z.literal(true).optional(),
    sansFlamme: z.literal(true).optional(),
    /** DPG 25 l.83 */
    minutesPourRallumer: z.number().int().nonnegative().optional(),
    empeche: refs('etatDObjet', { min: 1 }).optional(),
    /** VDM 75 l.318 */
    tourne: z.literal(true).optional(),
    /** VDM 75 l.320-325 */
    reparation: z.number().int().min(1).max(100).optional(),
    /** VDM 75 l.284 */
    defautARabais: ref('quality').optional(),
  },
  {
    repas: { label: 'Au repas', hint: 'Ce que le vivre fait de plus à qui le mange ; une ration ainsi altérée quitte la réserve' },
    sansMaladie: { label: 'Sans maladie', hint: 'Le vivre ne rend plus malade' },
    neNourritPas: { label: 'Ne nourrit plus', hint: 'Qui mange ce vivre a encore faim' },
    passager: { label: 'Passe avec sa cause', hint: 'Vide : il reste' },
    aLAbri: { label: 'À l’abri du temps', hint: 'Ni la pluie, ni la grêle, ni le vent ne l’endommagent' },
    sansFlamme: { label: 'Flamme éteinte', hint: 'L’objet porté n’éclaire plus ni ne brûle' },
    minutesPourRallumer: { label: 'Minutes pour rallumer', hint: 'Le temps que l’objet reste éteint avant que son porteur le rallume' },
    empeche: { label: 'Refuse les états', hint: 'Ceux que l’objet ne peut plus prendre' },
    tourne: { label: 'Potion gâtée', hint: 'Bue, la potion se détériore à coup sûr' },
    reparation: { label: 'Réparation (%)', hint: 'Présente : l’objet est hors d’usage jusqu’à ce qu’un artisan le répare, à cette part de son prix' },
    defautARabais: { label: 'Défaut d’une réparation à moitié prix', hint: 'Absent : l’objet ne se répare pas à moitié prix' },
  },
  {
    codex: { keys: ['etatsDObjet'] },
    edit: { dataset: 'etatsDObjet' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
