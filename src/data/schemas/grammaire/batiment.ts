/**
 * LE BÂTIMENT HABITÉ (MyEdO/game#7260) : ce qui réunit des emprises tracées et dit leur dedans. Ses pièces, en mètres du
 * relevé, pavent les niveaux ; leurs bords communs sont les cloisons, que rien n'écrit. Un passage est un point sur un mur,
 * ou le trajet d'une volée ; ce qu'il relie se déduit. Dérivation : `src/noyau/monde/batiment/plan.ts`.
 *
 * Le type d'un bâtiment est celui de sa première emprise (`style`), et son nom celui de son emprise quand elle est seule.
 * Locaux, pièces et passages d'un bâtiment ne partagent aucun identifiant.
 * L'état en partie (porte ouverte ou fermée) n'est pas ici : la ville dit le départ.
 */
import { z } from 'zod';
import { aireOrientee, contourSeCroise } from '../../../geometry/contour';
import { listeCle, ouvrirPortees } from './collection-cle';
import { pointDuReleveSchema } from './bati';
import { nommerChamps, variante } from './meta';
import { ref, refs, type PorteeLocale } from './ref';
import { enumNomme } from './valeurs/enums';

const EMPRISES = { collection: 'emprises', catalogue: 'emprises voisines du bâtiment' } as const satisfies PorteeLocale;
const LOCAUX = { collection: 'locaux', catalogue: 'locaux du bâtiment' } as const satisfies PorteeLocale;
const PIECES = { collection: 'pieces', catalogue: 'pièces du bâtiment' } as const satisfies PorteeLocale;
/** Les portées qu'ouvre un objet qui porte `emprises` et `batiments`. */
export const PORTEES_DES_BATIMENTS: readonly PorteeLocale[] = [EMPRISES];

const identifiant = z.string().min(1);
const contourDuReleveSchema = z.array(pointDuReleveSchema).min(3).superRefine((contour, ctx) => {
  const plan = contour.map(({ x, z }) => ({ x, y: z }));
  if (contourSeCroise(plan)) ctx.addIssue({ code: 'custom', message: 'Le contour se croise.' });
  else if (Math.abs(aireOrientee(plan)) < 0.01) ctx.addIssue({ code: 'custom', message: 'Le contour ne délimite aucune surface.' });
});

const cloison = { matiere: enumNomme({ mortar: 'Plâtre et colombage', worn: 'Planches', planchesClaires: 'Planches claires', stone: 'Pierre', ashlar: 'Pierre de taille', pierreNaine: 'Pierre des Nains', platre: 'Plâtre lisse', lambris: 'Plâtre lisse sur lambris de chêne' }), epaisseurM: z.number().min(0.06).max(1) };
const libellesDeCloison = { matiere: { label: 'matière' }, epaisseurM: { label: 'épaisseur en mètres', neuve: 0.14 } };

const localSchema = nommerChamps(z.strictObject({
  id: identifiant,
  label: z.string().min(1),
  occupant: z.string().min(1).optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
  occupant: { label: 'occupant', texte: { regime: 'designation' } },
});

const pieceSchema = nommerChamps(z.strictObject({
  id: identifiant,
  label: z.string().min(1),
  niveau: z.number().int().min(-1),
  contour: contourDuReleveSchema,
  local: ref(LOCAUX).optional(),
  commune: z.literal(true).optional(),
  vides: z.array(contourDuReleveSchema).optional(),
  dehors: z.literal(true).optional(),
  voute: z.literal(true).optional(),
  releveM: z.number().min(-1.5).max(1.5).optional(),
}).refine((p) => !(p.local && p.commune), { path: ['commune'], message: 'Une pièce commune n’appartient à aucun local.' })
  .refine((p) => !p.voute || (p.niveau < 0 && !p.dehors), { path: ['voute'], message: 'Seule une pièce de cave est voûtée.' })
  .refine((p) => !p.releveM || (!p.dehors && p.niveau >= (p.releveM < 0 ? 1 : 0)), { path: ['releveM'], message: 'Le plancher d’une cave ou d’une pièce du dehors reste à son niveau ; celui du rez-de-chaussée ne s’abaisse pas.' }), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
  niveau: { label: 'niveau, 0 au rez-de-chaussée, -1 à la cave' },
  contour: { label: 'contour en mètres du relevé' },
  local: { label: 'local' },
  commune: { label: 'partie commune' },
  vides: { label: 'vides du plancher' },
  dehors: { label: 'à l’extérieur' },
  voute: { label: 'voûtée de pierre' },
  releveM: { label: 'plancher relevé de son étage, en mètres, ou abaissé s’il est négatif', neuve: 0.4 },
});

/** Deux pièces voisines, ou une seule : son bord vers ce qui n'est à aucune. */
const entre = refs(PIECES).min(1).max(2);
const limiteSchema = z.discriminatedUnion('forme', [
  variante('Ouverte', nommerChamps(z.strictObject({ forme: z.literal('ouverte'), entre }), { forme: { label: 'forme' }, entre: { label: 'entre ces deux pièces, ou autour d’une seule' } })),
  variante('Garde-corps', nommerChamps(z.strictObject({ forme: z.literal('gardeCorps'), entre }), { forme: { label: 'forme' }, entre: { label: 'entre ces deux pièces, ou autour d’une seule' } })),
  variante('Arcade', nommerChamps(z.strictObject({ forme: z.literal('arcade'), entre, traveeM: z.number().min(1.2).max(8), ...cloison }), { forme: { label: 'forme' }, entre: { label: 'entre ces deux pièces, ou autour d’une seule' }, traveeM: { label: 'écart des piliers en mètres', neuve: 3 }, ...libellesDeCloison })),
  variante('Mur', nommerChamps(z.strictObject({ forme: z.literal('cloison'), entre, ...cloison }), { forme: { label: 'forme' }, entre: { label: 'entre ces deux pièces, ou autour d’une seule' }, ...libellesDeCloison })),
]);

const percement = {
  id: identifiant, niveau: z.number().int().min(-1), x: z.number(), z: z.number(),
  largeurM: z.number().min(0.75), hauteurM: z.number().min(1.8),
};
const libellesDuPercement = {
  type: { label: 'type' }, id: { label: 'identifiant', texte: { regime: 'technique' as const } }, niveau: { label: 'niveau' },
  x: { label: 'abscisse du relevé en mètres' }, z: { label: 'ordonnée du relevé en mètres' },
  largeurM: { label: 'largeur en mètres', neuve: 0.95 }, hauteurM: { label: 'hauteur en mètres', neuve: 2.05 },
};
const passageSchema = z.discriminatedUnion('type', [
  variante('Porte ou ouverture', nommerChamps(z.strictObject({
    type: z.literal('baie'), ...percement, battant: enumNomme({ ferme: 'Fermé au départ', ouvert: 'Ouvert au départ' }).optional(),
    ascenseur: z.literal(true).optional(), derobee: ref(PIECES).optional(),
  }).refine((p) => !p.ascenseur || p.niveau > 0, { path: ['ascenseur'], message: 'Un ascenseur monte de la rue à un étage.' })
    .refine((p) => !p.derobee || !!p.battant, { path: ['derobee'], message: 'Une porte dérobée a un battant.' }), {
    ...libellesDuPercement, battant: { label: 'battant' }, ascenseur: { label: 'desservi de la rue par un ascenseur' },
    derobee: { label: 'dérobée derrière une bibliothèque, pour qui est dans cette pièce' },
  })),
  variante('Volée d’escalier', nommerChamps(z.strictObject({
    type: z.literal('volee'), id: identifiant, niveau: z.number().int().min(-1),
    trajet: z.array(pointDuReleveSchema).min(2), largeurM: z.number().min(0.75), trappe: z.literal(true).optional(), pierre: z.literal(true).optional(),
  }), {
    type: { label: 'type' }, id: { label: 'identifiant', texte: { regime: 'technique' } }, niveau: { label: 'niveau du pied' },
    trajet: { label: 'trajet de l’axe, du pied à l’arrivée, un palier à chaque coude' }, largeurM: { label: 'largeur en mètres', neuve: 0.9 },
    trappe: { label: 'fermée d’une trappe' }, pierre: { label: 'en pierre' },
  })),
]);

const formeDeBatiment = z.strictObject({
  id: identifiant,
  label: z.string().min(1).optional(),
  emprises: refs(EMPRISES).min(1),
  chantier: z.literal(true).optional(),
  caveM: z.number().min(2).max(6).optional(),
  cloison: nommerChamps(z.strictObject(cloison), libellesDeCloison).optional(),
  dallage: z.literal(true).optional(),
  locaux: listeCle(localSchema, 'id').optional(),
  pieces: listeCle(pieceSchema, 'id').optional(),
  limites: z.array(limiteSchema).optional(),
  passages: listeCle(passageSchema, 'id').optional(),
});
export const batimentSchema = nommerChamps(ouvrirPortees(formeDeBatiment.superRefine((b, ctx) => {
  if (b.label !== undefined && b.emprises.length === 1) ctx.addIssue({ code: 'custom', path: ['label'], message: 'Un bâtiment d’une seule emprise porte le nom de celle-ci.' });
  const pris = new Set<string>();
  for (const cle of ['locaux', 'pieces', 'passages'] as const) (b[cle] ?? []).forEach(({ id }, rang) => {
    if (pris.has(id)) ctx.addIssue({ code: 'custom', path: [cle, rang, 'id'], message: `L’identifiant « ${id} » est déjà pris dans ce bâtiment.` });
    pris.add(id);
  });
}), [LOCAUX, PIECES]), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
  emprises: { label: 'emprises, la première principale' },
  chantier: { label: 'en chantier' },
  caveM: { label: 'profondeur de la cave en mètres', neuve: 2.4 },
  cloison: { label: 'cloisons par défaut' },
  dallage: { label: 'rez-de-chaussée dallé de pierre' },
  locaux: { label: 'locaux' },
  pieces: { label: 'pièces' },
  limites: { label: 'limites entre pièces' },
  passages: { label: 'passages' },
});
export type Batiment = z.output<typeof batimentSchema>;

/** Les bâtiments qui réclament une emprise déjà prise par un autre. */
export function empriseEnDeuxBatiments(batiments: readonly Pick<Batiment, 'id' | 'emprises'>[]): { rang: number; message: string }[] {
  const tenues = new Map<string, string>();
  return batiments.flatMap(({ id, emprises }, rang) => emprises.flatMap((e) => {
    const deja = tenues.get(e);
    tenues.set(e, id);
    return deja === undefined ? [] : [{ rang, message: `L’emprise « ${e} » est déjà au bâtiment « ${deja} ».` }];
  }));
}
