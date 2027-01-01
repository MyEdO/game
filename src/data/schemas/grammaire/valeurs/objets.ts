import { nommerChamps, nommerNoeud } from '../meta';
import { z } from 'zod';
import { messageDApparenceDObjet } from '../../catalogue/apparences';
import { estObjet } from '../../../../lib/objet.mjs';
import type { TrappingData, TrappingResolver } from '../../trappings.types';
import { ARCADES_MARQUEES, JOUES_CREUSES, NEZ_FORT, VISAGE_INVERSE, VISAGE_LONG } from '../../../../lib/formesDeTete';
import type { FormeDeTete } from '../../../../lib/formesDeTete';
import { idDe, type PorteeLocale, recordDIds, ref, refOuSpec } from '../ref';
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { affinerAvecCatalogues } from '../raffinement';
import { entreeDe } from '../../catalogue/catalogue';
import type { Catalogue } from '../../catalogue/catalogue';
import { controlerSousPortee } from '../collection-cle';
import { marquerProduit } from '../interne/produits';
import { INSTANCIABLE_PAR_ID } from '../sousListes';
import { enumNomme } from './enums';
import type { couleursSchema } from './apparence';

/** Un palier d'entraînement à une prothèse (`prosthesisTraining`), son coût en XP et ce qu'il réduit ou accorde. LDB 73 l.19/23 ; CRB 098 l.22-26 */
export const entrainementDeProtheseSchema = nommerChamps(z.strictObject({ px: z.number(), label: z.string(), reduces: z.number().optional(), reduitDR: z.number().int().min(1).optional(), grants: z.enum(['movement', 'all']).optional() }), {
  px: { label: 'Points d’Expérience' },
  label: { label: 'Libellé' },
  reduces: { label: 'Réductions' },
  reduitDR: { label: 'Réduction en DR' },
  grants: { label: 'Accorde' },
});

/** Des exemplaires d'un objet : `objet` le désigne, `count` les compte. */
export const lotDObjetSchema = <O extends z.ZodType, N extends z.ZodType>(objet: O, count: N) =>
  marquerProduit(nommerChamps(z.strictObject({ objet, count }), { objet: { label: 'objet' }, count: { label: 'nombre' } }), 'lotDObjetSchema', 'lot', { objet, count });

/** Un contenant (`container`) : ce qu'il range, où il se porte, les mains qu'il prend garni et plein.
 *  LDB 64 ; CRB 088 l.23-41 */
export const contenantSchema = nommerChamps(z.strictObject({
  capacity: z.number(),
  porte: enumNomme({ dos: 'Au dos', bandouliere: 'En bandoulière' }).optional(),
  mains: z.literal(1).optional(),
  mainsPlein: z.literal(2).optional(),
}), {
  capacity: { label: 'Capacité' },
  porte: { label: 'Se porte', hint: 'Où il se porte ; porté, il pèse comme un vêtement' },
  mains: { label: 'Mains prises', hint: 'Mains que prend le contenant garni' },
  mainsPlein: { label: 'Mains prises, plein' },
});

/** La main d'un objet tenu ou d'une arme, UNE déclaration : `defs/personnages/presets-de-personnage.ts` (`prises`) et
 *  `grammaire/mecanique/` (`weaponHand`). */
export const mainSchema = enumNomme({ main: 'Main directrice', secondaire: 'Main secondaire' });

/** Les objets de la campagne (`narratif.objets`), que désignent hors du catalogue l'objet donné (Effet et GameOp
 *  `giveTrapping`) et la clé d'une apparence par objet (`apparencesDObjetsSchema`) ; le projet l'ouvre (`projetSchema`).
 *  Déclarée ici et non dans `defs-scenes/communs.ts`, qui importe ce module. */
export const OBJETS_DU_PROJET = {
  collection: 'narratif.objets',
  catalogue: 'objets de la campagne',
  retient: [INSTANCIABLE_PAR_ID],
} as const satisfies PorteeLocale;

const idDObjetDonne = idDe('trapping', INSTANCIABLE_PAR_ID, { portee: OBJETS_DU_PROJET, nue: true });
export const objetDonneSchema = ref(idDObjetDonne);
/** L'objet que donne un `giveTrapping`, et la spécialisation qu'il reçoit (`ItemInstance.spec`), désignée dans le pool
 *  que son trapping déclare (`specsSource`), ou celle de l'objet porteur (`ARG_TEMPLATE`). VDM 75 l.255 ; CRB 031 l.50-54 */
export const objetDonneSpecialisableSchema = refOuSpec('trapping', undefined, 'specSeule', idDObjetDonne, ARG_TEMPLATE);

export const familleDuSortTireSchema = enumNomme({ mineure: 'Magie Mineure', arcane: 'Arcane', chaos: 'Chaos' });
const tableDuSortTire = ref('table', undefined, 'tiree');
/** Le Sort qu'un objet donné porte par tirage (`tirerLeSort`, `engine/lecture.ts`) : de `famille` et de `domain`, un Sort
 *  d'Arcane commun sans `domain` ; `ni`, le Niveau d'Incantation au plus que sa rangée donne au second jet, tiré sur `table`.
 *  La `table` seule tire aussi le premier jet, sa rangée. ADE II 21 l.400-414, l.463 */
export const sortTireSchema = z.union([nommerNoeud(nommerChamps(z.strictObject({ table: tableDuSortTire }), { table: { label: 'table tirée' } }), { label: 'Aux deux jets' }), nommerNoeud(nommerChamps(z.strictObject({
  famille: familleDuSortTireSchema,
  domain: ref('domain').optional(),
  ni: z.number().int().min(0),
  table: tableDuSortTire,
}), { famille: { label: 'famille' }, domain: { label: 'Domaine' }, ni: { label: 'Niveau d’Incantation au plus' }, table: { label: 'table tirée' } }), { label: 'Au second jet' })]);
export type SortTire = z.output<typeof sortTireSchema>;
/** Le Sort tiré que nomme sa rangée. */
export type SortTireDeRangee = Extract<SortTire, { ni: number }>;

type FauteDApparence = { readonly path: readonly (string | number)[]; readonly message: string };

/** #2948 — l'apparence `apparence` de l'objet (absent : objet `custom`), résolu par `resoudre`, sous `cat`, au `path`. */
function fautesDApparence(trappingId: string | undefined, apparence: string, resoudre: TrappingResolver, cat: Catalogue, path: readonly (string | number)[]): FauteDApparence[] {
  const message = messageDApparenceDObjet(trappingId, apparence, resoudre, cat);
  return message ? [{ path, message }] : [];
}

/** L'objet `entree(id)` (de la campagne ou du catalogue), en résolveur d'objet. */
const resolveurDObjet = (entree: (id: string) => unknown): TrappingResolver => (id) => entree(id) as TrappingData | undefined;

const signaler = (ctx: z.RefinementCtx, fautes: readonly FauteDApparence[]): void => {
  for (const f of fautes) ctx.addIssue({ code: 'custom', path: [...f.path], message: f.message });
};

/** OBJET DONNÉ (Effet et GameOp `giveTrapping`) : l'apparence d'un objet du catalogue ou `custom` se juge au catalogue ;
 *  celle d'un objet de la campagne, sous `OBJETS_DU_PROJET` (`controlerSousPortee`). */
export function avecApparenceDObjetDonne<N extends z.ZodType<{ appearance?: { id: string } }>>(
  noeud: N,
  refObjet: (valeur: Record<string, unknown>) => unknown = (valeur) => valeur.objet,
): N {
  let cat!: () => Catalogue;
  const jugee = affinerAvecCatalogues(noeud, (lire) => {
    cat = lire.catalogueLu('trapping', 'apparence');
    const objet: TrappingResolver = (id) => entreeDe('trappings', id, cat());
    return (v, ctx) => {
      const id = estObjet(v) ? idDeLaReference(refObjet(v)) : undefined;
      if (v.appearance && (id === undefined || objet(id))) signaler(ctx, fautesDApparence(id, v.appearance.id, objet, cat(), ['appearance', 'id']));
    };
  });
  return controlerSousPortee(jugee, OBJETS_DU_PROJET, (valeur, entree) => {
    const id = idDeLaReference(refObjet(valeur));
    const apparence = idDeLaReference(valeur.appearance);
    return id === undefined || apparence === undefined || entree(id) === undefined ? [] : fautesDApparence(id, apparence, resolveurDObjet(entree), cat(), ['appearance', 'id']);
  });
}

/** L'id d'une référence `{ id }` lisible. */
const idDeLaReference = (reference: unknown): string | undefined => (estObjet(reference) && typeof reference.id === 'string' ? reference.id : undefined);

/** Apparence par objet porté, clé = id de trapping du catalogue ou objet de la campagne (`OBJETS_DU_PROJET`) :
 *  `EntityAppearance.apparencesObjets`, presets de personnage (#3086). Ses clés sont celles d'un `recordDIds`, qui laisse
 *  la référence d'apparence jugée au parse de mesure. */
export const apparencesDObjetsSchema: z.ZodType<Partial<Record<string, { id: string }>>, Partial<Record<string, { id: string }>>> = (() => {
  let cat!: () => Catalogue;
  const jugee = affinerAvecCatalogues(recordDIds('trapping', ref('apparence'), undefined, { portee: OBJETS_DU_PROJET }), (lire) => {
    cat = lire.catalogueLu('trapping', 'apparence');
    const objet: TrappingResolver = (id) => entreeDe('trappings', id, cat());
    return (v, ctx) => {
      for (const [trappingId, apparence] of Object.entries(v)) if (apparence && objet(trappingId)) signaler(ctx, fautesDApparence(trappingId, apparence.id, objet, cat(), [trappingId, 'id']));
    };
  });
  return controlerSousPortee(jugee, OBJETS_DU_PROJET, (valeur, entree) =>
    Object.entries(valeur).flatMap(([trappingId, apparence]) => {
      const id = idDeLaReference(apparence);
      return id !== undefined && entree(trappingId) !== undefined ? fautesDApparence(trappingId, id, resolveurDObjet(entree), cat(), [trappingId, 'id']) : [];
    }));
})();

/** Refus d'une espèce d'apparence hors de `especeDApparenceSchema`. */
export function messageDEspeceInconnue(id: string): string {
  return `espèce « ${id} » inconnue : ni espèce jouable, ni espèce du plan de bestiaire (planDeBestiaire.json).`;
}

/** Espèce d'APPARENCE (`EntityAppearance.species`) : espèce jouable ou espèce du plan de bestiaire (#2993). */
export const especeDApparenceSchema = z.union(
  [idDe('species'), idDe('planDeBestiaire')],
  { error: (iss) => messageDEspeceInconnue(String(iss.input)) },
);

/** Tenue d’apparence qui se FERME sur la donnée : carrière ou `nu`. #3116, #3456 */
export const tenueFermeeSchema: z.ZodType<string, string> = z.union([idDe('career'), z.literal('nu')], {
  error: (iss) => messageDeTenueInconnue(String(iss.input)),
});

/** Refus d'une tenue hors de `tenueFermeeSchema`. */
export function messageDeTenueInconnue(id: string): string {
  return `tenue « ${id} » inconnue : ni carrière, ni « nu ».`;
}

export const emblemeSchema = ref('gardeRobe', undefined, 'embleme');
export type Couleurs = z.input<typeof couleursSchema>;

/** Le libellé de chaque forme de la tête (`NOMS_DES_FORMES_DE_TETE`, `src/lib/formesDeTete.ts`). */
const LIBELLES_DES_FORMES_DE_TETE = {
  [VISAGE_INVERSE]: 'Visage inversé',
  [NEZ_FORT]: 'Nez fort',
  [ARCADES_MARQUEES]: 'Arcades marquées',
  [JOUES_CREUSES]: 'Joues creuses',
  [VISAGE_LONG]: 'Visage long',
} as const satisfies Readonly<Record<FormeDeTete, string>>;

/** Une forme de la tête, shape key propre à un élément de tête (#4413). */
export const formeDeTeteSchema = enumNomme(LIBELLES_DES_FORMES_DE_TETE);

/** Les formes de la tête d'un personnage ou d'une mutation : par forme, son poids dans [0, 1] ; absente, 0. UNE
 *  déclaration pour `defs/personnages/presets-de-personnage.ts` et `defs/sante/mutations.ts`. */
export const formesDeTeteSchema = z.partialRecord(formeDeTeteSchema, z.number().min(0).max(1));
export type FormesDeTete = z.infer<typeof formesDeTeteSchema>;

/** Un nombre d'unités d'un objet, que chaque champ borne à son sens. */
export const nombreDUnitesSchema = z.number().int();
/** Au moins une unité d'un objet. */
export const unitesSchema = nombreDUnitesSchema.min(1);

/** Ce que ses obturateurs font d'une lampe à `faisceau` : ouverts, elle éclaire à la ronde. LDB 74 l.56 ; CRB 100 l.60 */
export const reglageDeLampeSchema = enumNomme({ ouverte: 'Éclairer à la ronde', dirigee: 'Diriger sa lumière', obscurcie: 'L’obscurcir' });
export type ReglageDeLampe = z.infer<typeof reglageDeLampeSchema>;
