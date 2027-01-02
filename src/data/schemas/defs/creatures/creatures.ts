import { nommerChamps, nommerNoeud } from '../../grammaire/meta';
/**
 * Schéma de `creatures.json` — le BESTIAIRE, d'où dérive `CreatureData` (`schemas/creatures.types.ts`). GROS
 * dataset : inventaire de clés fait par script node sur TOUTES les entrées du fichier (histogramme
 * complet, pas d'échantillonnage).
 */
import { z } from 'zod';
import { document, exigerLesProvenances } from '../../grammaire/document';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { availabilitySchema } from '../../grammaire/valeurs/enums';
import { harvestDangerSchema, harvestRaritySchema } from '../../grammaire/valeurs/recolte';
import { entityAppearanceSchema } from '../../grammaire/valeurs/apparence';
import { maisonSchema } from '../../grammaire/valeurs/source';
import { moneySchema, venteDeJeuneSchema, pitanceDeBeteSchema } from '../../grammaire/valeurs/monnaie';
import { profilChiffreSchema, valeurDeProfilSchema } from '../../grammaire/valeurs/profil';
import {
  embaucheSchema,
  lireLaCapaciteDuTrait,
  optionalSwapSchema,
  listeDeDotations,
  possessionDeCreatureSchema,
  specialisationDeDressageSchema,
  talentDeProfilSchema,
  traitInstanceSchema,
} from '../../grammaire/reference';
import { ref, refOuSpec, refs } from '../../grammaire/ref';
import { affinerAvecCatalogues, type LecturesDuRaffinement } from '../../grammaire/raffinement';
import { CIBLE_D_APPARTENANCE, DECLARABLE_PAR_UN_PORTEUR } from '../../grammaire/sousListes';
import { estObjet } from '../../../../lib/objet.mjs';
import { cleDuTrait } from '../../../../engine/statEntry';
import { provenanceDeValeurSchema } from '../../grammaire/route';
import { rareteDeLaCreature } from '../../catalogue/porteurs';
import { documentsDe, coeurDeLEntree, regleActive, type EntreeDuDataset } from '../../catalogue/catalogue';
import type { Coeur } from '../../../../engine/modeleDeProgression';
import { entreeEffective, sousLaVariante, type VarianteReglee } from '../../../../engine/variantes';

export const file = 'creatures.json';
export const famille = 'entite';

/** Un élément d'`optionals` (LDB 76, `OptionalEntry` en dérive, `src/engine/statEntry.ts`) : soit un
 *  `TraitPose` ordinaire, soit une NOTE composée irréductible à un trait (discriminée par `note`) :
 *  joker « tous les traits » (Mutant, LDB 83 l.91) ou variante « remplacer des Traits par un bonus »
 *  (Grand Loup ZI 08 l.33, Griffon ZI). La note porte son `label` source VERBATIM + les champs d'application. */
const optionalWildcardSchema = nommerNoeud(nommerChamps(z.strictObject({
  note: z.literal('all-traits'),
  label: z.string(),
}), { note: { label: "note" }, label: { label: "libellé" } }), { label: 'tous les Traits' });
/** L'élément d'`optionals` (`OptionalEntry`, `engine/statEntry.ts`, en dérive) — un Trait OPTIONNEL du statbloc (`LDB 76 l.45`) ou une note composée. Les
 *  entités de scène en composent le Trait et la note « swap » (`optionalSwapSchema`, `defs-scenes/scene.ts`,
 *  `combat.optionals`). */
export const optionalEntrySchema = z.union([traitInstanceSchema, optionalWildcardSchema, optionalSwapSchema]);

/** Une forme jouée du profil : celle de base, ou celle que republie une variante (`sousLaVariante`). `chemin` est son lieu
 *  dans l'entrée, `coeur` celui de sa garde. */
type FormeDuProfil = { readonly profil: Record<string, unknown>; readonly chemin: readonly PropertyKey[]; readonly coeur?: Coeur };

/** Les formes jouées de l'entrée `e`, la base d'abord. */
const formesDuProfil = (e: Record<string, unknown>): FormeDuProfil[] => [
  { profil: e, chemin: [] },
  ...((e.variants ?? []) as readonly VarianteReglee[]).map((v, i): FormeDuProfil => ({ profil: sousLaVariante(e, v), chemin: ['variants', i], coeur: v.when.coeur })),
];

/** Refuse un Trait (`cleDuTrait`) rangé à la fois dans `traits` et `optionals`. LDB 76 l.44-45 ; #5962 */
const sansTraitAussiFacultatif = ({ profil: e, chemin }: FormeDuProfil, ctx: z.RefinementCtx): void => {
  if (!Array.isArray(e.traits) || !Array.isArray(e.optionals)) return;
  const auProfil = new Set(e.traits.map(cleDuTrait));
  e.optionals.forEach((o, rang) => {
    const cle = cleDuTrait(o);
    if (cle !== undefined && auProfil.has(cle)) ctx.addIssue({
      code: 'custom',
      path: [...chemin, 'optionals', rang],
      message: `${String(e.id)} : le Trait ${cle} est rangé à la fois dans \`traits\` et dans \`optionals\` (LDB 76 l.44-45).`,
    });
  });
};

/** Refuse deux valeurs d'une même Compétence désignée ; deux emplacements au choix sont deux Compétences. #6798 */
const sansCompetenceEnDouble = ({ profil: e, chemin }: FormeDuProfil, ctx: z.RefinementCtx): void => {
  const vues = new Set<string>();
  ((e.skills ?? []) as readonly { id: string; spec?: string; choix?: unknown }[]).forEach(({ id, spec, choix }, rang) => {
    if (choix) return;
    const cle = JSON.stringify([id, spec]);
    if (vues.has(cle)) ctx.addIssue({ code: 'custom', path: [...chemin, 'skills', rang], message: `${String(e.id)} : la Compétence « ${[id, spec].filter(Boolean).join(' · ')} » est écrite deux fois.` });
    vues.add(cle);
  });
};

type ProfilJuge = { readonly id: string; readonly source: { readonly book: string } } & Readonly<Record<'traits' | 'talents' | 'skills', readonly { readonly id: string }[]>>;

/** Refuse une créature qui porte un Talent ou une Compétence qu'un de ses Traits ou de ses Talents exclut (`incompatible`) au
 *  cœur de sa forme, à défaut celui de son livre, sous les règles de la partie. CRB 115 l.174 ; CRB 021 l.394 */
const raffineLesIncompatibilites = (lire: LecturesDuRaffinement) => {
  const cat = lire.catalogueLu('trait', 'talent', 'book', 'regleOptionnelle');
  return ({ profil, chemin, coeur: coeurDeLaForme }: FormeDuProfil, ctx: z.RefinementCtx): void => {
    const e = profil as unknown as ProfilJuge;
    const coeur = coeurDeLaForme ?? coeurDeLEntree(e, cat());
    if (!coeur) return;
    for (const cle of ['traits', 'talents'] as const) for (const { id } of e[cle]) {
      const fiche = (documentsDe(cat())[`${cle}.json`] as readonly EntreeDuDataset<typeof cle>[]).find((x) => x.id === id);
      const exclu = entreeEffective(fiche, (regle) => regleActive(regle, cat()), coeur)?.incompatible?.find((x) => e[x.type === 'skill' ? 'skills' : 'talents'].some((r) => r.id === x.id));
      if (exclu) ctx.addIssue({ code: 'custom', path: [...chemin, cle], message: `${e.id} : « ${id} » exclut « ${exclu.id} », que la créature porte.` });
    }
  };
};

/** `SkillRef` (`src/data/index.ts`) — la réf de Compétence de la GRAMMAIRE (`refOuSpec`, régime
 *  `specOuChoixFacultatifs` : un statbloc porte des EMPLACEMENTS, désignés au spawn) composée avec la
 *  charge utile du statbloc : `value`, le nombre IMPRIMÉ (#1463, « `value` = le seul nom du NOMBRE
 *  IMPRIMÉ au statbloc »). MÊME nœud que l'octroi d'une note « swap » (`grammaire/reference.ts`), dont l'octroi DÉSIGNE (régime
 *  par défaut) — une seule graphie de Compétence dans ce document. */
const competenceChiffreeAEmplacementSchema = refOuSpec('skill', { value: nommerNoeud(z.number(), { nom: 'valeur' }) }, 'specOuChoixFacultatifs');




/** Champs PROPRES d'une entrée de `creatures.json` — l'enveloppe est posée par `document()`. */
const champs = {
  /** SOUS-TITRE de statbloc (« Bandit humain », « Prince démon de Slaanesh »). Mesuré 2026-08-31 :
     *  493/493 porteuses, dont 440 à `null` et 53 à valeur recopiée du livre. LECTEUR NOMINATIF :
     *  `src/noyau/codex/categories/monde.ts` (rubrique `creatures`, `sub: c.titre ?? undefined`) — c'est le
     *  sous-titre de la fiche Codex. Le `null` est un ÉTAT VOULU, pas un trou : le co-invariant des
     *  deux sens (posé → rendu à l'identique, nul → aucun sous-titre, jamais un repli) est verrouillé
     *  par `src/noyau/codex/registry-sous-titre-null.test.ts`. Ce champ n'infère JAMAIS la
     *  nommé-ité : `isNamed` lit `named`. */
    titre: z.string().nullable(),
    individu: z.string().optional(),
    named: z.boolean().optional(),
    folder: z.string().nullable(),
    /** Ids de `groups.json` de cette créature (`groupsFor`) : sa CATÉGORIE (« demon », « bete »…) et,
     *  le cas échéant, le Groupe du dieu du Chaos qu'elle sert. Absent = aucun Groupe. */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    /** Entrée du bestiaire dont cette créature est une espèce ou une variante (`groupsFor`). */
    genre: ref('creature').optional(),
    /** src/data/index.ts */
    char: profilChiffreSchema(valeurDeProfilSchema.nullable()),
    traits: listeSansCle(z.array(traitInstanceSchema)),
    optionals: listeSansCle(z.array(optionalEntrySchema)),
    skills: listeSansCle(z.array(competenceChiffreeAEmplacementSchema)),
    talents: listeSansCle(z.array(talentDeProfilSchema)),
    trappings: listeSansCle(listeDeDotations(possessionDeCreatureSchema)),
    spells: refs('spell'),
    /** Emplacements SECONDAIRES (#563) — le MÊME statbloc réimprimé par un autre livre (Bête des
     *  marais : LDB 79 l.21, republiée verbatim par VDM 81 folio 179). L'ANCRE `source` reste seule
     *  à porter la `desc` ; jamais une seconde entrée. */
    appearance: entityAppearanceSchema.optional(),
    /** La ligne imprimée du livre (`danger`, `uses`), ou une rareté `maison`. ZI 46 l.64-118 ; MyEdO/game#738 */
    harvest: nommerChamps(z.strictObject({
      rarity: harvestRaritySchema,
      danger: harvestDangerSchema.optional(),
      uses: z.string().optional(),
      maison: maisonSchema.optional(),
    }).superRefine((h, ctx) => {
      if (h.maison === undefined && (h.danger === undefined || h.uses === undefined)) ctx.addIssue({
        code: 'custom',
        path: ['maison'],
        message: 'Récolte sans la dangerosité et les usages que le livre imprime : dis la raison maison de la rareté.',
      });
    }), {
      rarity: { label: 'rareté' },
      danger: { label: 'dangerosité imprimée', hint: 'Vide quand le livre ne l’imprime pas : la valeur du profil la donne' },
      uses: { label: 'usages' },
      maison: { label: 'raison maison de la rareté', texte: { regime: 'technique' } },
    }).optional(),
    /** La raison pour laquelle la créature ne se récolte pas. MyEdO/game#738 */
    sansRecolte: maisonSchema.optional(),
    followsCharacterRules: z.boolean().optional(),
    /** EDO 12 l.147 ; LDB 19. */
    corruption: z.number().int().min(0).optional(),
    /** Facette ACHAT (montures, LDB 70 / EDOC 040-047). */
    purchase: nommerChamps(z.strictObject({
      price: moneySchema,
      availability: availabilitySchema.optional(),
      /** ADE3 69 l.13 */
      jeune: venteDeJeuneSchema.optional(),
      dresse: refs('trait').optional(),
    }), { price: { label: "prix" }, availability: { label: "disponibilité" }, jeune: { label: "vendue jeune" }, dresse: { label: "déjà dressée à la vente" } }).optional(),
    /** Facette EMBAUCHE (mercenaires, MDG 77 l.11-20 ; francs-tireurs, MyEdO/game#5215). */
    embauche: embaucheSchema.optional(),
    /** AA 70 l.29 */
    pitance: pitanceDeBeteSchema.optional(),
    /** Le niveau de carrière dont ce profil d'homme en armes tient son Statut (`soldeDuJour`). ADE II 27 l.42 ; MyEdO/game#7672 */
    carriere: ref('career', { niveau: nommerNoeud(z.number().int().min(1).max(4), { nom: 'niveau' }) }).optional(),
    /** LDB 85 l.112 */
    competenceDuCavalier: refOuSpec('skill').optional(),
    /** Les Groupes qu'elle attaque de préférence (`estSaProie`, `engine/psychology.ts`). LSS 55 l.45 */
    proies: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    /** AA 70 l.21 */
    dompteurSeul: z.literal(true).optional(),
    specialisationDeDressage: specialisationDeDressageSchema.optional(),
    /** ADE3 68 l.5 */
    especeDeNaissance: ref('species').optional(),
    /** PX ajoutés à la valeur du profil (`valeurDuCombattant`, `noyau/valeurDuCombattant.ts`). MyEdO/game#6552 */
    ajustement: z.number().int().optional(),
    provenanceDeLAjustement: provenanceDeValeurSchema.optional(),
    /** Les milieux où la créature se rencontre ; absents, elle ne se rencontre pas au hasard. MyEdO/game#6550 */
    milieux: refs('milieu', { min: 1 }).optional(),
    provenanceDesMilieux: provenanceDeValeurSchema.optional(),
};

/** MyEdO/game#6552 ; MyEdO/game#6550 */
const provenancesExigees = exigerLesProvenances([
  ['ajustement', 'provenanceDeLAjustement', 'de l’ajustement de la valeur'],
  ['milieux', 'provenanceDesMilieux', 'des milieux de la créature'],
]);

/** Refuse un profil dont rien ne dit s'il se récolte (`rareteDeLaCreature`), ou qui dit les deux. MyEdO/game#738 */
const raffineLaRecolte = (lire: LecturesDuRaffinement) => {
  const cat = lire.catalogueLu('creature', 'groupe');
  return (e: Parameters<typeof rareteDeLaCreature>[0] & { readonly id?: unknown }, ctx: z.RefinementCtx): void => {
    if (e.harvest && e.sansRecolte) ctx.addIssue({ code: 'custom', path: ['sansRecolte'], message: `${String(e.id)} : la créature porte une récolte et la raison de ne pas en avoir ; garde l’une des deux.` });
    else if (rareteDeLaCreature(e, cat()) === undefined) ctx.addIssue({
      code: 'custom',
      path: ['harvest'],
      message: `${String(e.id)} : rien ne dit si cette créature se récolte. Remplis la Récolte (rareté et raison maison), le Genre d’une espèce qui se récolte, un Groupe qui ne se récolte pas, ou « Ne se récolte pas ».`,
    });
  };
};

/** Refuse une pièce « décrite par le Trait Armure » sur une forme qui ne porte pas d'armure. LDB 85 l.39 */
const raffineLArmureDecrite = (lire: LecturesDuRaffinement) => {
  const admetLaMatiere = lireLaCapaciteDuTrait(lire, 'matiere');
  return ({ profil: e, chemin }: FormeDuProfil, ctx: z.RefinementCtx): void => {
    const decritArmure = Array.isArray(e.trappings) && e.trappings.some((p: unknown) => estObjet(p) && p.decritLeTraitArmure === true);
    if (!decritArmure) return;
    const porteUneArmure = Array.isArray(e.traits) && e.traits.some((t: unknown) =>
      estObjet(t) && typeof t.id === 'string' && admetLaMatiere(t.id) && t.matiere !== 'peau');
    if (!porteUneArmure) ctx.addIssue({
      code: 'custom',
      path: [...chemin, 'trappings'],
      message: 'Une pièce décrite par le Trait Armure exige un Trait Armure porté sur la fiche.',
    });
  };
};

/** Les champs qu'une variante republie : le profil imprimé du CRB 104 à 112, le prix d'achat d'une monture au
 *  CRB 094 (#6981), le profil qu'un autre livre imprime. SWC 06 ; TOS 15 ; #7378 */
const VARIANT_RESOLVED_FIELDS = ['source', 'desc', 'descRef', 'titre', 'char', 'traits', 'optionals', 'skills', 'talents', 'trappings', 'spells', 'purchase', 'alsoIn'] as const;

const doc = document(
  'creatures',
  famille,
  champs,
  {
    titre: {
      label: 'Sous-titre (Codex)',
      hint: 'Second nom affiché sous le libellé — jamais lu pour détecter un individu nommé (c’est `named` qui le dit)',
    },
    individu: { label: 'Libellé de l’individu', hint: 'Nom singulier d’un seul corps, quand le livre titre la fiche au pluriel', texte: { regime: 'designation' } },
    named: { label: 'Individu nommé', hint: 'Source unique de la nommé-ité (vs créature générique) — éditable au Codex' },
    folder: {
      label: 'Catégorie Codex',
      hint: 'Catégorie de classement de la créature dans l’arborescence du Codex, distincte de Groupes accordés',
    },
    grantGroups: { label: 'Groupes accordés', hint: 'Catégorie de la créature et Groupe du dieu du Chaos servi' },
    genre: { label: 'Genre', hint: 'Créature dont celle-ci est une espèce ou une variante : elle en reçoit les Groupes accordés, la rareté de récolte et la pitance' },
    char: {
      label: 'Caractéristiques',
      hint: 'Table des 10 caractéristiques (CC/CT/F/E/I/Ag/Dex/Int/FM/Soc) — valeur ou vide si non imprimée',
    },
    traits: { label: 'Traits', inverseCodex: { type: 'trait', portee: 'directe' }, hint: 'Traits de créature structurés (identifiant + argument ou valeur)' },
    optionals: {
      label: 'Traits optionnels',
      inverseCodex: { type: 'trait', portee: 'directe', detail: 'facultatif' },
      hint: 'Traits ou notes composées proposés au choix à l’apparition de la créature (LDB 76)',
    },
    skills: { label: 'Compétences', inverseCodex: { type: 'skill', portee: 'directe' }, hint: 'Compétences de la créature : identifiant + valeur de Test imprimée' },
    talents: { label: 'Talents', inverseCodex: { type: 'talent', portee: 'directe' }, hint: 'Talents de la créature : identifiant + spécialisation ou niveau' },
    trappings: { label: 'Possessions', inverseCodex: { type: 'trapping', portee: 'directe' }, hint: 'Objets portés par la créature (référence catalogue ou texte narratif)' },
    spells: { label: 'Sorts connus', inverseCodex: true, hint: 'Sorts que la créature peut lancer' },
    appearance: { label: 'Apparence', hint: 'Apparence par défaut de la créature (espèce, tenue, couleurs), affichée en jeu' },
    harvest: { label: 'Récolte', hint: 'Rareté, dangerosité et usages des organes récoltables sur cette créature ; vide, la rareté est celle du Genre, et Unique pour un individu nommé' },
    sansRecolte: { label: 'Ne se récolte pas', hint: 'La raison pour laquelle ses restes ne se vendent pas ; inutile quand un de ses Groupes la dit', texte: { regime: 'technique' } },
    followsCharacterRules: {
      label: 'Suit les règles de Personnage',
      hint: 'La créature suit les règles réservées aux Personnages',
    },
    corruption: { label: 'Points de Corruption', hint: 'Points de Corruption imprimés par le profil (LDB 19)' },
    purchase: { label: 'Facette Achat', hint: 'Prix et Disponibilité à l’achat (montures)' },
    embauche: { label: 'Facette Embauche', hint: 'Coût quotidien et hebdomadaire de ce profil embauché comme mercenaire' },
    pitance: { label: 'Pitance', hint: 'Coût de la nourriture que son propriétaire doit lui acheter ; vide, celle du Genre' },
    carriere: { label: 'Carrière', hint: 'La carrière et le niveau dont ce profil tient son Statut, qui fait sa solde dans une troupe' },
    specialisationDeDressage: { label: 'Spécialisation du dresseur' },
    especeDeNaissance: { label: 'Espèce de naissance', hint: 'L’espèce du Personnage que devient ce familier à sa naissance' },
    ajustement: { label: 'Ajustement de la valeur', hint: 'PX ajoutés à la valeur du profil, avec leur provenance' },
    provenanceDeLAjustement: { label: 'Provenance de l’ajustement' },
    milieux: { label: 'Milieux', inverseCodex: true, hint: 'Milieux où la créature se rencontre ; absents, elle ne se rencontre pas au hasard' },
    provenanceDesMilieux: { label: 'Provenance des milieux', hint: 'Le livre et la page, ou la raison maison des milieux, ou de leur absence' },
    competenceDuCavalier: {
      label: 'Compétence exigée du cavalier',
      hint: 'Monture belliqueuse : elle n’accepte qu’un cavalier qui possède cette Compétence',
    },
    proies: { label: 'Proies préférées', hint: 'Livrée à elle-même, elle s’en prend d’abord à ces Groupes ; vide, elle ne préfère personne' },
    dompteurSeul: { label: 'N’accepte que son dompteur', hint: 'Léguée, elle refuse en selle son nouveau maître' },
  },
  {
    codex: { keys: ['creatures'] },
    edit: { dataset: 'creatures' },
  },
  {
    exiges: ['source'],
    variantes: VARIANT_RESOLVED_FIELDS, nullables: ['titre'],
    // `harvest` : pool de la source `creatures` (`grammaire/sourcesDeSpecs.ts`).
    espace: { marqueurs: ['harvest'] },
    /** #2993 */
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree.refine((e): e is { appearance: { species: string } } => estObjet(e.appearance) && typeof e.appearance.species === 'string', {
        path: ['appearance', 'species'],
        error: (iss) => `${estObjet(iss.input) ? String(iss.input.id) : ''} : statbloc sans \`appearance.species\` — son espèce range son corps au plan de bestiaire (planDeBestiaire.json).`,
      }).superRefine((e, ctx) => formesDuProfil(e).forEach((forme) => { sansTraitAussiFacultatif(forme, ctx); sansCompetenceEnDouble(forme, ctx); })).superRefine(provenancesExigees), (lire) => {
        const jugeLaRecolte = raffineLaRecolte(lire);
        const jugesDuProfil = [raffineLesIncompatibilites(lire), raffineLArmureDecrite(lire)];
        return (e, ctx) => {
          jugeLaRecolte(e as Parameters<typeof jugeLaRecolte>[0], ctx);
          for (const forme of formesDuProfil(e)) for (const juge of jugesDuProfil) juge(forme, ctx);
        };
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
/** L'entrée en PATCH, pour l'embarquement d'un profil ad hoc (`defs-scenes/narratif.ts`). */
export const entreePartielle = doc.entreePartielle;
