/**
 * LE MONUMENT (MyEdO/game#7264) : le bâtisseur d'une emprise composée de volumes posés à son repère (forteresse, tour de
 * guet, palais, temple). Un volume se pose à (`x`, `z`), en mètres du centre du repère, pied à `y`, tourné de `a` degrés ; son
 * devant regarde vers les `z` croissants. MyEdO/game#7252
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { couleurHexSchema, enumNomme } from './valeurs';
import { variante } from './mecanique';

const champsDePose = { x: z.number(), z: z.number(), y: z.number().min(0), a: z.number().optional() };
const libellesDePose = {
  x: { label: 'abscisse (m)' }, z: { label: 'profondeur (m)' }, y: { label: 'hauteur du pied (m)' }, a: { label: 'cap (degrés)' },
};
const longueur = z.number().positive();
const teintes = {
  pierre: { label: 'teinte de la pierre', texte: { regime: 'technique' } },
  toit: { label: 'couleur du toit', texte: { regime: 'technique' } },
} as const;

/** Une rangée de fenêtres en ogive : le bas des baies depuis le pied du volume, et une baie éclairée sur `eclairees`. */
const champsDeRangee = { y: z.number().min(0), w: longueur, h: longueur, eclairees: z.number().int().min(1).optional() };
const libellesDeRangee = {
  y: { label: 'bas des fenêtres (m)', neuve: 2 }, w: { label: 'largeur (m)', neuve: 1 }, h: { label: 'hauteur (m)', neuve: 3 },
  eclairees: { label: 'une éclairée sur' },
};

export const volumeSchema = z.discriminatedUnion('type', [
  variante('Corps de pierre', nommerChamps(z.strictObject({
    type: z.literal('corps'), ...champsDePose, w: longueur, d: longueur, h: longueur,
    corniches: z.array(z.number().min(0)).optional(),
    baies: z.array(nommerChamps(z.strictObject({
      ...champsDeRangee, nombre: z.number().int().min(1),
      faces: enumNomme({ toutes: 'Toutes', longues: 'Devant et derrière', flancs: 'Flancs', devant: 'Devant' }),
    }), { ...libellesDeRangee, nombre: { label: 'nombre par face', neuve: 3 }, faces: { label: 'faces' } })).optional(),
    contreforts: z.number().int().min(2).optional(),
    creneaux: z.boolean().optional(),
    pierre: couleurHexSchema.optional(),
  }), {
    type: { label: 'type' }, ...libellesDePose, w: { label: 'largeur (m)', neuve: 12 }, d: { label: 'profondeur (m)', neuve: 9 }, h: { label: 'hauteur (m)', neuve: 10 },
    corniches: { label: 'hauteurs des corniches (m)' }, baies: { label: 'rangées de fenêtres' }, contreforts: { label: 'contreforts par grande face' },
    creneaux: { label: 'couronné de créneaux' }, pierre: teintes.pierre,
  })),
  variante('Tour', nommerChamps(z.strictObject({
    type: z.literal('tour'), ...champsDePose, rayonM: longueur, h: longueur, pans: z.number().int().min(6).max(24),
    rayonHautM: longueur.optional(),
    tete: nommerChamps(z.strictObject({ h: longueur, saillieM: longueur }), { h: { label: 'hauteur (m)', neuve: 3 }, saillieM: { label: 'saillie (m)', neuve: 0.5 } }).optional(),
    baies: z.array(nommerChamps(z.strictObject({ ...champsDeRangee, unPanSur: z.number().int().min(1).optional() }),
      { ...libellesDeRangee, unPanSur: { label: 'un pan percé sur' } })).optional(),
    contreforts: z.boolean().optional(),
    coiffe: enumNomme({ poivriere: 'Poivrière', creneaux: 'Créneaux' }).optional(),
    flecheM: longueur.optional(),
    pierre: couleurHexSchema.optional(),
    couleurDuToit: couleurHexSchema.optional(),
  }).refine((t) => (t.coiffe === 'poivriere') === (t.flecheM !== undefined), { path: ['flecheM'], message: 'La hauteur de la flèche accompagne une poivrière.' }), {
    type: { label: 'type' }, ...libellesDePose, rayonM: { label: 'rayon (m)', neuve: 3 }, h: { label: 'hauteur (m)', neuve: 16 }, pans: { label: 'nombre de pans', neuve: 10 },
    rayonHautM: { label: 'rayon du sommet (m)' }, tete: { label: 'tête en encorbellement' }, baies: { label: 'rangées de fenêtres' }, contreforts: { label: 'contreforts aux angles' },
    coiffe: { label: 'coiffe' }, flecheM: { label: 'hauteur de la flèche (m)' }, pierre: teintes.pierre, couleurDuToit: teintes.toit,
  })),
  variante('Grand toit en croupe', nommerChamps(z.strictObject({
    type: z.literal('croupe'), ...champsDePose, w: longueur, d: longueur, h: longueur, faiteW: longueur, faiteD: longueur,
    lucarnes: z.number().int().min(1).optional(), couleurDuToit: couleurHexSchema.optional(),
  }).refine((c) => c.faiteW < c.w && c.faiteD < c.d, { message: 'Le sommet du toit doit être plus étroit que son égout.' }), {
    type: { label: 'type' }, ...libellesDePose, w: { label: 'largeur à l’égout (m)', neuve: 13 }, d: { label: 'profondeur à l’égout (m)', neuve: 10 }, h: { label: 'hauteur (m)', neuve: 8 },
    faiteW: { label: 'largeur au sommet (m)', neuve: 5 }, faiteD: { label: 'profondeur au sommet (m)', neuve: 0.4 }, lucarnes: { label: 'lucarnes par grande face' }, couleurDuToit: teintes.toit,
  })),
  variante('Toit à pignons à redents', nommerChamps(z.strictObject({
    type: z.literal('pignons'), ...champsDePose, w: longueur, d: longueur, h: longueur, pierre: couleurHexSchema.optional(), couleurDuToit: couleurHexSchema.optional(),
  }), {
    type: { label: 'type' }, ...libellesDePose, w: { label: 'largeur du pignon (m)', neuve: 10 }, d: { label: 'profondeur (m)', neuve: 9 }, h: { label: 'hauteur (m)', neuve: 10 },
    pierre: teintes.pierre, couleurDuToit: teintes.toit,
  })),
  variante('Grandes arcades', nommerChamps(z.strictObject({
    type: z.literal('arcades'), ...champsDePose, travees: z.number().int().min(1), traveeM: z.number().min(2), h: z.number().min(4), saillieM: longueur, eclairees: z.number().int().min(1).optional(),
  }), {
    type: { label: 'type' }, ...libellesDePose, travees: { label: 'nombre d’arcs', neuve: 2 }, traveeM: { label: 'largeur d’un arc (m)', neuve: 6 }, h: { label: 'hauteur (m)', neuve: 18 },
    saillieM: { label: 'saillie des piles (m)', neuve: 1.2 }, eclairees: { label: 'un arc éclairé sur' },
  })),
  variante('Grand portail', nommerChamps(z.strictObject({
    type: z.literal('portail'), ...champsDePose, w: z.number().min(1.5), h: z.number().min(2.4),
  }).refine((p) => p.h > 0.8 * p.w, { path: ['h'], message: 'Le portail doit être plus haut que son arc.' }), {
    type: { label: 'type' }, ...libellesDePose, w: { label: 'largeur du passage (m)', neuve: 4 }, h: { label: 'hauteur sous la clé (m)', neuve: 6.5 },
  })),
  variante('Étendard', nommerChamps(z.strictObject({
    type: z.literal('etendard'), ...champsDePose, w: longueur, h: longueur, gauche: couleurHexSchema, droite: couleurHexSchema,
  }), {
    type: { label: 'type' }, ...libellesDePose, y: { label: 'hauteur de la hampe (m)', neuve: 12 }, w: { label: 'largeur (m)', neuve: 2.4 }, h: { label: 'hauteur (m)', neuve: 8 },
    gauche: { label: 'teinte de gauche', neuve: '#a33035', texte: { regime: 'technique' } }, droite: { label: 'teinte de droite', neuve: '#395598', texte: { regime: 'technique' } },
  })),
  variante('Galerie de bois', nommerChamps(z.strictObject({
    type: z.literal('galerie'), ...champsDePose, w: longueur, d: longueur, h: z.number().min(2), ouverte: z.boolean(), consolesM: longueur.optional(),
  }), {
    type: { label: 'type' }, ...libellesDePose, w: { label: 'largeur (m)', neuve: 10 }, d: { label: 'profondeur (m)', neuve: 8 }, h: { label: 'hauteur (m)', neuve: 4 },
    ouverte: { label: 'ouverte sur garde-corps' }, consolesM: { label: 'portée des consoles qui la soutiennent (m)' },
  })),
  variante('Ascenseur', nommerChamps(z.strictObject({
    type: z.literal('ascenseur'), ...champsDePose, w: z.number().min(1.4), d: z.number().min(1.4), h: z.number().min(6), arretM: z.number().min(0).optional(),
  }).refine((l) => (l.arretM ?? 0) < l.h - 4, { path: ['arretM'], message: 'La cabine doit s’arrêter sous les poulies.' }), {
    type: { label: 'type' }, ...libellesDePose, w: { label: 'largeur (m)', neuve: 2.6 }, d: { label: 'profondeur (m)', neuve: 2.4 }, h: { label: 'hauteur (m)', neuve: 16 },
    arretM: { label: 'hauteur de la cabine (m)' },
  })),
  variante('Grande trompe', nommerChamps(z.strictObject({
    type: z.literal('trompe'), ...champsDePose, l: z.number().min(1),
  }), { type: { label: 'type' }, ...libellesDePose, l: { label: 'longueur (m)', neuve: 16 } })),
], { error: (faute) => `volume de monument inconnu « ${String((faute.input as { type?: unknown } | undefined)?.type)} »` });
export type VolumeDeMonument = z.infer<typeof volumeSchema>;

/** Les valeurs d'un monument : `h`, la hauteur (m) de sa masse au-dessus de son contour, qui arrête le regard et le pas. */
export const champsDesValeursDeMonument = {
  h: longueur,
  pierre: couleurHexSchema,
  parement: couleurHexSchema,
  couleurDuToit: couleurHexSchema,
  bois: couleurHexSchema,
  volumes: z.array(volumeSchema).min(1),
};
export const libellesDesValeursDeMonument = {
  h: { label: 'hauteur de la masse (m)', neuve: 10 },
  pierre: { ...teintes.pierre, neuve: '#9b9586' },
  parement: { label: 'teinte des corniches et des encadrements', neuve: '#c6b89f', texte: { regime: 'technique' } },
  couleurDuToit: { ...teintes.toit, neuve: '#4b5160' },
  bois: { label: 'teinte du bois', neuve: '#66412c', texte: { regime: 'technique' } },
  volumes: { label: 'volumes' },
} as const;
