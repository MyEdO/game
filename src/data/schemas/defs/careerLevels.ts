/** LDB 7. */
import { z } from 'zod';
import { charKeySchema, statutSchema } from '../grammaire/valeurs';
import { trappingRefSchema } from '../grammaire/reference';
import { avancement, rangDeLEmplacement } from '../grammaire/avancement';
import { document } from '../grammaire/document';
import { champsDAcces, refuserLAccesMuet } from '../grammaire/acces';
import { raffinementDeCatalogue, ref, refOuSpec, type RefASpecialisation } from '../grammaire/ref';

export const file = 'careerLevels.json';
export const famille = 'entite';

/** LDB 07 l.41-43. */
const MARQUES_PAR_NIVEAU: Readonly<Record<number, number>> = { 1: 3, 2: 1, 3: 1, 4: 1 };

const verifierLesNiveaux = raffinementDeCatalogue((lire) => {
  const { ids } = lire.catalogue('career');
  return (v, ctx) => {
    const parCarriere = new Map<string, { id: string; level: number; characteristics: readonly string[] }[]>();
    for (const n of v as { id: string; career: { id: string }; level: number; characteristics: readonly string[] }[])
      parCarriere.set(n.career.id, [...(parCarriere.get(n.career.id) ?? []), n]);
    for (const carriere of ids())
      if (!parCarriere.has(carriere)) parCarriere.set(carriere, []);
    for (const [carriere, niveaux] of parCarriere) {
      const presents = niveaux.map((n) => n.level).sort((a, b) => a - b);
      if (presents.join(',') !== '1,2,3,4')
        ctx.addIssue({ code: 'custom', path: [], message: `careerLevels.json : la carrière « ${carriere} » doit porter les niveaux 1, 2, 3 et 4 une fois chacun — niveaux présents [${presents.join(', ')}] (${niveaux.map((n) => n.id).join(', ')}).` });
      const marques = niveaux.flatMap((n) => n.characteristics);
      const doublons = [...new Set(marques.filter((c, i) => marques.indexOf(c) !== i))];
      if (doublons.length)
        ctx.addIssue({ code: 'custom', path: [], message: `careerLevels.json : la carrière « ${carriere} » ouvre deux fois [${doublons.join(', ')}] — chaque caractéristique du Schéma de Progression porte une seule marque.` });
    }
  };
});

const doc = document(
  'careerLevels',
  famille,
  {
    /** Carrière (`CareerData.id`). */
    career: ref('career'),
    level: z.number(),
    skills: z.array(avancement('skill')),
    /** Compétence de gain, l'une des `skills` du Niveau 1. LDB 07 l.82 ; CRB 018 l.65 */
    gain: refOuSpec('skill', undefined, 'specOuChoixFacultatifs').optional(),
    talents: z.array(avancement('talent')),
    trappings: z.array(trappingRefSchema),
    characteristics: z.array(charKeySchema),
    /** Statut du Niveau. LDB 08 l.26 */
    status: statutSchema,
    /** L'accès réservé du Niveau, jugé sur le héros seul en partie (`refusDuNiveauReserve`). DSLF 099 l.43 ; DSLF 100 l.9 */
    ...champsDAcces,
  },
  {
    career: { label: 'Carrière', hint: 'Carrière à laquelle appartient ce Niveau' },
    level: { label: 'Niveau', hint: 'Rang du Niveau au sein de la Carrière' },
    skills: {
      label: 'Compétences du Niveau',
      inverseCodex: true,
      hint: 'Compétences ouvertes à l’Augmentation par ce Niveau (cumul des Niveaux ≤ courant)',
    },
    gain: { label: 'Compétence de gain', hint: 'Au Niveau 1 seulement : la Compétence de ce Niveau qui sert à Gagner de l’argent' },
    talents: {
      label: 'Talents du Niveau',
      inverseCodex: true,
      hint: 'Talents disponibles à l’achat au Niveau COURANT seul (100 PX + 100 par prise) — pas ceux des Niveaux précédents',
    },
    trappings: {
      label: 'Possessions du Niveau',
      inverseCodex: { type: 'trapping', portee: 'directe' },
      hint: 'Possessions listées à ce Niveau (celles du Niveau 1 dotent le personnage à la création)',
    },
    characteristics: {
      label: 'Caractéristiques du Niveau',
      inverseCodex: { cle: 'characteristic' },
      hint: 'Caractéristiques de Carrière ouvertes par ce Niveau (Augmentations au coût standard, ×2 hors carrière) ; les Niveaux ≤ courant se cumulent',
    },
    status: { label: 'Statut social', hint: 'Échelon Bronze/Argent/Or de ce Niveau' },
    when: { label: 'Condition', hint: 'Ce qui ouvre ce Niveau au héros qui y monte en partie' },
    refus: { label: 'Refus', hint: 'Ce que lit le joueur quand la condition le lui ferme' },
  },
  {
    codex: { keys: ['careerLevels'] },
    edit: { dataset: 'careerLevels' },
  },
  // LDB 07 l.26 ; LDB 07 l.41-43 ; LDB 07 l.82.
  {
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        refuserLAccesMuet(v as Parameters<typeof refuserLAccesMuet>[0], ctx, 'un Niveau');
        const n = v as { id: string; career: { id: string }; level: number; characteristics: readonly string[]; skills: readonly object[]; gain?: RefASpecialisation };
        const attendu = `${n.career.id}-${n.level}`;
        if (n.id !== attendu)
          ctx.addIssue({ code: 'custom', path: ['id'], message: `careerLevels.json : l’id « ${n.id} » est désaccordé de la paire carrière+niveau qui le compose — attendu « ${attendu} ».` });
        const marques = MARQUES_PAR_NIVEAU[n.level];
        if (marques !== undefined && n.characteristics.length !== marques)
          ctx.addIssue({ code: 'custom', path: ['characteristics'], message: `careerLevels.json : « ${n.id} » ouvre ${n.characteristics.length} caractéristique(s) — le Schéma de Progression en ouvre ${marques} au niveau ${n.level}.` });
        if (n.gain && n.level !== 1)
          ctx.addIssue({ code: 'custom', path: ['gain'], message: `careerLevels.json : « ${n.id} » porte une compétence de gain — seul le Niveau 1 en porte une.` });
        else if (n.gain && rangDeLEmplacement(n.skills, n.gain) < 0)
          ctx.addIssue({ code: 'custom', path: ['gain'], message: `careerLevels.json : la compétence de gain de « ${n.id} » (${JSON.stringify(n.gain)}) n’est pas une compétence de ce Niveau.` });
      }),
    affinerDataset: (dataset) => dataset.check(verifierLesNiveaux),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
