/** LDB 7. */
import { z } from 'zod';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import { statutSchema } from '../../grammaire/valeurs/recolte';
import { listeDeDotations, trappingRefSchema } from '../../grammaire/reference';
import { avancement, rangDeLEmplacement } from '../../grammaire/avancement';
import { document } from '../../grammaire/document';
import { champsDAcces, refuserLAccesMuet } from '../../grammaire/acces';
import { remplacerLesChamps } from '../../../../engine/variantes';
import { raffinementDeCatalogue, ref, refOuSpec, refs, type RefASpecialisation } from '../../grammaire/ref';
import { pluriel } from '../../../../i18n';

export const file = 'careerLevels.json';
export const famille = 'entite';

/** Ce que lisent les raffinements : un niveau propre porte `carriere`, `niveau` et `characteristics` ; un alternatif, `alternatifA`. */
interface NiveauLu {
  readonly id: string;
  readonly carriere?: { readonly id: string };
  readonly niveau?: number;
  readonly characteristics?: readonly string[];
  readonly gain?: RefASpecialisation;
  readonly alternatifA?: readonly string[];
  readonly variants?: readonly ({ readonly when: object } & Partial<Record<keyof NiveauLu, unknown>>)[];
}

/** Le niveau `n` sous la garde `garde` (sa forme JSON), tel que `composer` le rend : sa variante de cette garde, ou lui-même. */
function sousLaGarde(n: NiveauLu, garde: string | undefined): NiveauLu {
  const variante = n.variants?.find(({ when }) => JSON.stringify(when) === garde);
  return variante ? (Object.fromEntries(Object.entries(remplacerLesChamps<object>(n, variante)).filter(([, v]) => v !== null)) as unknown as NiveauLu) : n;
}

/** Juge les niveaux `v` des carrières `carrieres`, sous la garde de variante `garde`. */
function verifierSousUneGarde(carrieres: Iterable<string>, v: readonly NiveauLu[], garde: string | undefined, ctx: z.RefinementCtx): void {
  const refuser = (message: string, path: (string | number)[] = []) => ctx.addIssue({ code: 'custom', path, message: `careerLevels.json${garde ? ` (variante ${garde})` : ''} : ${message}` });
  const parId = new Map(v.map((n) => [n.id, n]));
  const parCarriere = new Map<string, { id: string; rang: number; niveau: number; characteristics?: readonly string[]; gain?: RefASpecialisation }[]>(
    [...carrieres].map((carriere) => [carriere, []]),
  );
  for (const [rang, { id, carriere: career, niveau, characteristics, gain }] of v.entries())
    if (career && niveau !== undefined) parCarriere.set(career.id, [...(parCarriere.get(career.id) ?? []), { id, rang, niveau, characteristics, gain }]);
  const premiers = new Set<string>();
  for (const [carriere, desordre] of parCarriere) {
    const niveaux = desordre.sort((a, b) => a.niveau - b.niveau);
    if (!niveaux.length) {
      refuser(`la carrière « ${carriere} » n’a aucun niveau — ajoute-lui au moins son premier niveau.`);
      continue;
    }
    const premier = niveaux[0].niveau;
    premiers.add(niveaux[0].id);
    if (niveaux.some((n, i) => n.niveau !== premier + i))
      refuser(`les niveaux de la carrière « ${carriere} » se suivent sans trou ni doublon — niveaux présents [${niveaux.map((n) => n.niveau).join(', ')}] (${niveaux.map((n) => n.id).join(', ')}).`);
    for (const { id, rang, niveau, characteristics, gain } of niveaux) {
      const attendues = niveau === premier ? niveau + 2 : 1;
      if (characteristics && characteristics.length !== attendues)
        refuser(`« ${id} » ouvre ${characteristics.length} caractéristique${pluriel(characteristics.length)} — le Schéma de Progression en ouvre ${attendues} au niveau ${niveau}.`, [rang, 'characteristics']);
      if (gain && niveau !== premier)
        refuser(`« ${id} » porte une compétence de gain — seul le premier niveau de la carrière (${premier}) en porte une.`, [rang, 'gain']);
    }
    const marques = niveaux.flatMap((n) => n.characteristics ?? []);
    const doublons = [...new Set(marques.filter((c, i) => marques.indexOf(c) !== i))];
    if (doublons.length)
      refuser(`la carrière « ${carriere} » ouvre deux fois [${doublons.join(', ')}] — chaque caractéristique du Schéma de Progression porte une seule marque.`);
  }
  for (const [rang, { id, alternatifA = [], characteristics }] of v.entries()) {
    const parCarriereRemplacee = new Map<string, string>();
    for (const remplace of alternatifA) {
      const cible = parId.get(remplace);
      if (cible?.alternatifA)
        refuser(`« ${id} » remplace « ${remplace} », lui-même alternatif — désigne le niveau propre d’une carrière.`, [rang, 'alternatifA']);
      else if (premiers.has(remplace))
        refuser(`« ${id} » remplace « ${remplace} », premier niveau de sa carrière — un alternatif remplace un niveau suivant.`, [rang, 'alternatifA']);
      else if (cible?.characteristics && characteristics && characteristics.length !== cible.characteristics.length)
        refuser(`« ${id} » ouvre ${characteristics.length} caractéristique${pluriel(characteristics.length)} — le niveau remplacé « ${remplace} » en ouvre ${cible.characteristics.length}.`, [rang, 'characteristics']);
      if (!cible?.carriere) continue;
      const premier = parCarriereRemplacee.get(cible.carriere.id);
      if (premier)
        refuser(`« ${id} » remplace « ${premier} » et « ${remplace} », deux niveaux de la carrière « ${cible.carriere.id} » — un alternatif en remplace un seul par carrière.`, [rang, 'alternatifA']);
      parCarriereRemplacee.set(cible.carriere.id, remplace);
    }
  }
}

const verifierLesNiveaux = raffinementDeCatalogue((lire) => {
  const { ids } = lire.catalogue('career');
  return (dataset, ctx) => {
    const v = dataset as readonly NiveauLu[];
    const gardes = new Set(v.flatMap((n) => (n.variants ?? []).map(({ when }) => JSON.stringify(when))));
    for (const garde of [undefined, ...gardes]) verifierSousUneGarde(ids(), v.map((n) => sousLaGarde(n, garde)), garde, ctx);
  };
});

const doc = document(
  'careerLevels',
  famille,
  {
    /** Carrière (`CareerData.id`). */
    carriere: ref('career').optional(),
    niveau: z.number().int().min(1).optional(),
    /** #7492 */
    alternatifA: refs('careerLevel', { min: 1 }).optional(),
    /** #7492 */
    races: refs('race').optional(),
    skills: z.array(avancement('skill')),
    /** Compétence de gain, l'une des `skills` du premier Niveau de la Carrière. LDB 07 l.82 ; CRB 018 l.65 */
    gain: refOuSpec('skill', undefined, 'specOuChoixFacultatifs').optional(),
    talents: z.array(avancement('talent')),
    /** Traits de créature ouverts à l'achat. ADE3 71 l.5 ; ADE3 72 l.23-47 */
    traits: refs('trait').optional(),
    trappings: listeDeDotations(trappingRefSchema),
    /** DPG 20 l.25 */
    possessionsRequises: z.array(refs('trapping', { min: 1 })).min(1).optional(),
    characteristics: z.array(charKeySchema).optional(),
    /** #7492 */
    augmentationsDeCaracteristique: z.number().int().min(1).optional(),
    /** Statut du Niveau. LDB 08 l.26 */
    statut: statutSchema,
    /** L'accès réservé du Niveau, jugé sur le héros seul qui y monte ou y entre en partie (`refusDuNiveauReserve`). DSLF 099 l.43 ; DSLF 100 l.9 ; #7492 */
    ...champsDAcces,
  },
  {
    carriere: { label: 'Carrière', hint: 'Carrière à laquelle appartient ce Niveau ; vide pour un alternatif' },
    niveau: { label: 'Niveau', hint: 'Rang du Niveau au sein de la Carrière ; vide pour un alternatif' },
    alternatifA: { label: 'Alternatif à', hint: 'Présent : ce Niveau se prend au choix à la place de chacun de ces Niveaux, ou en plus ; sa Carrière et son rang sont les leurs' },
    races: { label: 'Races', hint: 'Présentes : seules ces races se voient offrir ce Niveau alternatif' },
    skills: {
      label: 'Compétences du Niveau',
      inverseCodex: true,
      hint: 'Compétences ouvertes à l’Augmentation par ce Niveau (cumul des Niveaux ≤ courant)',
    },
    gain: { label: 'Compétence de gain', hint: 'Au premier Niveau de la Carrière seulement : la Compétence de ce Niveau qui sert à Gagner de l’argent' },
    talents: {
      label: 'Talents du Niveau',
      inverseCodex: true,
      hint: 'Talents disponibles à l’achat au Niveau COURANT seul (100 PX + 100 par prise) — pas ceux des Niveaux précédents',
    },
    traits: {
      label: 'Traits du Niveau',
      hint: 'Traits de créature qu’un familier peut acheter à partir de ce Niveau',
    },
    trappings: {
      label: 'Possessions du Niveau',
      inverseCodex: { type: 'trapping', portee: 'directe' },
      hint: 'Possessions listées à ce Niveau (celles du Niveau 1 dotent le personnage à la création)',
    },
    possessionsRequises: {
      label: 'Possessions requises',
      hint: 'Sous la règle optionnelle « Possessions requises par la carrière » : sans l’une de chaque rangée, en état, le héros ne prend pas les Revenus de ce Niveau',
    },
    characteristics: {
      label: 'Caractéristiques du Niveau',
      inverseCodex: { cle: 'characteristic' },
      hint: 'Caractéristiques de Carrière ouvertes par ce Niveau (Augmentations au coût standard, ×2 hors carrière) ; les Niveaux ≤ courant se cumulent ; vide pour un alternatif : celles du Niveau remplacé',
    },
    augmentationsDeCaracteristique: { label: 'Augmentations de Caractéristique', hint: 'Augmentations que chaque Caractéristique de Carrière exige pour achever ce Niveau ; vide : 5 par rang' },
    statut: { label: 'Statut social', hint: 'Échelon Bronze/Argent/Or de ce Niveau' },
    when: { label: 'Condition', hint: 'Ce qui ouvre ce Niveau, alternatif compris, au héros qui y monte, ou qui y entre pour la première fois depuis une autre Carrière, en partie' },
    refus: { label: 'Refus', hint: 'Ce que lit le joueur quand la condition le lui ferme' },
  },
  {
    codex: { keys: ['careerLevels'] },
    edit: { dataset: 'careerLevels' },
  },
  // LDB 07 l.26 ; LDB 07 l.41-43 ; LDB 07 l.82.
  {
    variantes: ['skills', 'gain', 'talents', 'trappings', 'possessionsRequises', 'characteristics', 'statut', 'source'],
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        refuserLAccesMuet(v as Parameters<typeof refuserLAccesMuet>[0], ctx, 'un Niveau');
        const n = v as unknown as NiveauLu & { skills: readonly object[]; races?: unknown };
        const refuser = (champ: string, message: string) => ctx.addIssue({ code: 'custom', path: [champ], message: `careerLevels.json : ${message}` });
        if (n.alternatifA) {
          for (const champ of ['carriere', 'niveau', 'gain'] as const)
            if (n[champ] !== undefined) refuser(champ, `« ${n.id} » est un niveau alternatif et porte \`${champ}\` — retire ce champ : la carrière et le rang se lisent du niveau remplacé, le gain du premier niveau.`);
        } else {
          for (const champ of ['carriere', 'niveau', 'characteristics'] as const)
            if (n[champ] === undefined) refuser(champ, `« ${n.id} » n’a pas de \`${champ}\` — renseigne-le, ou nomme les niveaux remplacés (« Alternatif à »).`);
          if (n.races) refuser('races', `« ${n.id} » porte \`races\` sans \`alternatifA\` — ce champ borne un niveau alternatif : nomme les niveaux remplacés (« Alternatif à »).`);
          if (n.carriere && n.niveau !== undefined && n.id !== `${n.carriere.id}-${n.niveau}`)
            refuser('id', `l’id « ${n.id} » est désaccordé de la paire carrière+niveau qui le compose — attendu « ${n.carriere.id}-${n.niveau} ».`);
        }
        if (n.gain && rangDeLEmplacement(n.skills, n.gain) < 0)
          refuser('gain', `la compétence de gain de « ${n.id} » (${JSON.stringify(n.gain)}) n’est pas une compétence de ce Niveau.`);
      }),
    affinerDataset: (dataset) => dataset.check(verifierLesNiveaux),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
