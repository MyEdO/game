import { nommerChamps } from '../grammaire/meta';
/**
 * Schéma de `species.json` — dérivé du contenu RÉEL (script d'inventaire) et de
 * `SpeciesData` (`src/data/index.ts`). `skills`/`talents` = emplacements d'avancement
 * (`grammaire/avancement.ts`), `baseChar` = une valeur par `CharKey`. Mêmes petites formes
 * partagées que `careerLevels.ts`, PROMUES dans `grammaire/avancement.ts`, `grammaire/reference.ts`
 * (Ref/TraitPose) et `grammaire/valeurs.ts` (CharKey).
 */
import { z } from 'zod';
import { estObjet } from '../../../lib/objet.mjs';
import { document } from '../grammaire/document';
import { charKeySchema, seuilsDesDomainesSchema } from '../grammaire/valeurs';
import { traitInstanceSchema } from '../grammaire/reference';
import { affinerAvecCatalogues, idDe, ref, refs } from '../grammaire/ref';
import { DECLARABLE_PAR_UN_PORTEUR } from '../grammaire/sousListes';
import { avancement, talentDEspece } from '../grammaire/avancement';
import {
  caracteristiqueDeCompetenceSchema,
  interditsDEspeceSchema,
  naissanceDEspeceSchema,
  variationDeCaracteristiqueSchema,
} from '../grammaire/caracteristiquesDEspece';

export const file = 'species.json';
export const famille = 'entite';

const doc = document(
  'species',
  famille,
  {
    /** Variante régionale/sous-espèce — absente pour l'espèce nominale. */
    variant: z.string().optional(),
    /** LDB 04 l.93 ; LDB 05 l.701-768. Espèce hors de la création : son espèce du plan de bestiaire. ADE3 68 */
    refChar: z.union([idDe('race'), idDe('planDeBestiaire')], {
      error: (iss) => `apparence « ${String(iss.input)} » inconnue : ni race (races.json), ni espèce du plan de bestiaire (planDeBestiaire.json).`,
    }),
    /** LDB 05 l.214 */
    refCareer: idDe('carrieresAleatoires', 'colonne').optional(),
    /** ADE3 68 l.5 */
    horsDeLaCreation: z.literal(true).optional(),
    /** ADE3 68 l.41 ; VDM 13 l.424 */
    naissance: naissanceDEspeceSchema.optional(),
    /** VDM 13 l.497 */
    armesDeNaissance: z.array(refs('weaponGroup', { sousListe: 'weapon', min: 1 })).min(1).optional(),
    /** VDM 13 l.440, l.532 ; VDM 02 l.788 */
    interdits: interditsDEspeceSchema.optional(),
    /** VDM 02 l.787-790 */
    activitesDuFamilier: refs('activity', { min: 1 }).optional(),
    /** VDM 13 l.284, l.290 */
    sortsDuMaitre: z.number().int().nonnegative().optional(),
    /** ADE3 70 l.47 ; LDB 19 l.76-81 */
    mutationsDeLaRace: ref('race').optional(),
    movement: z.number(),
    fate: nommerChamps(z.strictObject({ fate: z.number(), resilience: z.number(), extra: z.number() }), {
      fate: { label: 'Destin' },
      resilience: { label: 'Résilience' },
      extra: { label: 'Points supplémentaires' },
    }),
    /** `null` : Caractéristique inexistante, forme du profil de créature (`creatures.ts` `char`). LDB 77 l.108. Une
     *  variation (`VariationDeCaracteristique`) : les d10 et la part fixe que l'espèce imprime. ADE3 68 l.14-31 */
    baseChar: z.record(charKeySchema, z.union([z.number(), variationDeCaracteristiqueSchema]).nullable()),
    /** ADE3 68 l.91-94 */
    caracteristiquesDesCompetences: z.array(caracteristiqueDeCompetenceSchema).optional(),
    /** Compétences d'espèce (positionnel +5/+3 — lu via `advancementLabel`). */
    skills: z.array(avancement('skill')),
    /** LDB 05 l.484, l.499-512 */
    talents: z.array(talentDEspece),
    /** LDB 21 */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }),
    /** LDB 77 l.7 */
    profilStandard: ref('creature').optional(),
    /** LDB 77 l.110 ; #6003 */
    offreSesVariantes: z.boolean().optional(),
    /** Trait RACIAL de l'espèce (#572) — MÊME `TraitPose` que le bestiaire (Ogre `{id:'ogre'}`,
     *  encombrance/consommation ×2 ; la Taille est portée par le TALENT Massif/Petit, pas ici).
     *  Absent (26/27 observées) = aucun trait racial mécanique. */
    traits: z.array(traitInstanceSchema).optional(),
    /** VDM 02 l.190 ; LDB 46 l.177 */
    arcaneDomainsBonusOf: charKeySchema.optional(),
    /** LDB 46 l.177 */
    seuilsDesDomaines: seuilsDesDomainesSchema.optional(),
    /** NADJ 14 l.5 ; ADE II 02 l.110 */
    gatedByRule: ref('regleOptionnelle').optional(),
  },
  {
    variant: { label: 'Variante', hint: 'Variante régionale/sous-espèce' },
    refChar: {
      label: 'Colonne d’apparence',
      hint: 'Race de l’espèce : sa rangée du Tableau des Races aléatoires et sa colonne des tables Âge/Taille/Yeux/Cheveux',
    },
    refCareer: { label: 'Colonne du Tableau des Carrières' },
    horsDeLaCreation: { label: 'Hors de la création', hint: 'Jamais offerte à la création ni aux tirages d’espèce : un familier y naît en Personnage' },
    naissance: { label: 'Naissance', hint: 'Compétences à +5 et à +3 et Talents d’un familier à sa naissance en Personnage' },
    armesDeNaissance: { label: 'Armes de naissance', hint: 'Une entrée par arme qu’un familier peut choisir à sa naissance, à la place de celles de sa fiche : les Groupes où il la prend' },
    interdits: { label: 'Interdits', hint: 'Compétences et Talents que l’espèce n’apprend jamais' },
    activitesDuFamilier: { label: 'Activités du familier', hint: 'Activités entre lesquelles choisit un familier que son créateur a amélioré ; sans elles, l’espèce n’en entreprend aucune' },
    sortsDuMaitre: { label: 'Sorts tenus du maître', hint: 'L’espèce n’apprend que les sorts connus de son maître, un par Niveau de Carrière de celui-ci, et ce nombre au plus ; à zéro, aucun sort' },
    mutationsDeLaRace: { label: 'Mutations de la race', hint: 'Race dont une espèce sans race suit le tableau « corps ou esprit »' },
    movement: { label: 'Mouvement' },
    fate: { label: 'Destin / Résilience' },
    baseChar: { label: 'Caractéristiques de base' },
    caracteristiquesDesCompetences: { label: 'Caractéristiques de Compétence', hint: 'La Caractéristique dont une Compétence dépend chez cette espèce, à la place de la sienne' },
    skills: { label: 'Compétences d’espèce', inverseCodex: true },
    talents: { label: 'Talents d’espèce', inverseCodex: { type: 'talent' } },
    grantGroups: { label: 'Groupes accordés' },
    profilStandard: {
      label: 'Profil standard',
      hint: 'LDB 77 l.7 — fiche du bestiaire d’un PNJ ordinaire de l’espèce',
    },
    offreSesVariantes: {
      label: 'Offre ses variantes',
      hint: 'Un héros de l’espèce peut naître avec un Facultatif de son espèce sous le modèle de la création : `optionals` de son profil standard (LDB), ou de son entrée d’`especesCrb.json` (CRB) (règle `facultatifs-a-la-creation`)',
    },
    traits: { label: 'Traits raciaux' },
    arcaneDomainsBonusOf: { label: 'Bonus de Domaines arcaniques', hint: 'Relève le plafond de Domaines tenus' },
    seuilsDesDomaines: { label: 'Seuils d’un Domaine de plus', hint: 'Ce que le dernier Domaine tenu exige avant un autre, sauf ceux de la carrière suivie' },
    gatedByRule: {
      label: 'Règle optionnelle requise',
      hint: 'Règle optionnelle dont l’activation ouvre l’espèce au joueur',
    },
  },
  {
    codex: { keys: ['especes'] },
    edit: { dataset: 'species' },
  },
  {
    exiges: ['source'],
    variantes: ['refCareer'],
    espace: { discriminant: 'refChar' },
    /** LDB 05 l.214 ; ADE3 68 */
    affinerEntree: (entree) => affinerAvecCatalogues(entree, (lire) => {
      const races = lire.catalogue('race');
      return (e, ctx) => {
        const estUneRace = [...races.ids()].includes(String(e.refChar));
        if (estUneRace === (e.mutationsDeLaRace !== undefined)) ctx.addIssue({ code: 'custom', path: ['mutationsDeLaRace'], message: 'Une espèce mute selon sa race ; une espèce sans race, et elle seule, nomme celle dont elle suit le tableau.' });
        if ((e.horsDeLaCreation === true) !== (e.naissance !== undefined)) ctx.addIssue({ code: 'custom', path: ['naissance'], message: 'Une espèce hors de la création, et elle seule, fixe ses quotas de naissance.' });
        if (e.horsDeLaCreation) return;
        if (typeof e.refCareer !== 'string') ctx.addIssue({ code: 'custom', path: ['refCareer'], message: 'Une espèce offerte à la création nomme sa colonne du Tableau des Carrières.' });
        if (!estUneRace) ctx.addIssue({ code: 'custom', path: ['refChar'], message: 'Une espèce offerte à la création nomme sa race.' });
        if (estObjet(e.baseChar) && Object.values(e.baseChar).some(estObjet)) ctx.addIssue({ code: 'custom', path: ['baseChar'], message: 'Une espèce offerte à la création porte des bases en nombres.' });
      };
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
