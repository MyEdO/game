/**
 * Schéma de `weaponGroups.json`.
 * `document()` valide les charges discriminées par `kind` ; `combat` fournit les pools de spécialisation.
 * LDB 46 l.153-155 ; VDM 10 l.169 ; LDB 62 l.99/127.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { coucheDArmureSchema, essaiDArmureSchema, matiereDArmureSchema } from '../../grammaire/valeurs/armure';
import { enumNomme, genreDArmeSchema } from '../../grammaire/valeurs/enums';
import { palierSchema } from '../../grammaire/valeurs/plages';
import { consequenceDeManiementSchema, manieAussiSchema, penaliteDePortSchema, qualityRefSchema } from '../../grammaire/reference';
import { ref, refs } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { reparationParUnHerosSchema } from '../../grammaire/reparation';
import { metiersSchema } from '../../grammaire/outillage';
import { variantesPiecesSchema, varierSesPieces } from '../apparence/garde-robe';
import { entreeDe } from '../../catalogue/catalogue';
import { varianteDePiece } from '../../catalogue/garde-robe';

export const file = 'weaponGroups.json';
export const famille = 'entite';
const VARIANT_RESOLVED_FIELDS = ['source', 'qualities', 'manieAussi', 'sansAugmentation', 'luComme', 'improviseeAPied', 'reglesIgnorees', 'penalitesDePort', 'couvertSansSpecialisation', 'rangDePort', 'dessousAdmis', 'reparation'] as const;

const KINDS = { weapon: 'Groupe d’arme', ammo: 'Munitions', armour: 'Armure', inventory: 'Inventaire' } as const;

type Kind = keyof typeof KINDS;

/** CHARGE par `kind` (`espace.chargeParDiscriminant`) : seul le `kind` qui la déclare porte une clé. #3076 */
const chargeParDiscriminant = {
  weapon: ['combat', 'rendu', 'poudre', 'siege', 'lancee', 'manieAussi', 'sansAugmentation', 'luComme', 'manieLesDefensives', 'opposeSansMainSecondaire', 'uneMainMonte', 'improviseeAPied', 'reglesIgnorees', 'couvertSansSpecialisation', 'deuxMains', 'explosive', 'sansMunition', 'munitionDeSiege', 'meleeParLaForce', 'nomDesMunitions', 'poursuivante'],
  ammo: ['poudre'],
  armour: ['matiere', 'couche', 'rangDePort', 'dessousAdmis', 'seuil', 'teinte', 'variantesPieces', 'penalitesDePort', 'reparation', 'essayage'],
  inventory: ['faconne', 'doseSelonLaTaille'],
} as const satisfies Record<Kind, readonly string[]>;
/** Clés EXIGÉES de la charge (`espace.requisesParDiscriminant`). */
const requisesParDiscriminant = {
  weapon: [],
  ammo: [],
  armour: ['couche'],
  inventory: [],
} as const satisfies { readonly [K in Kind]: readonly (typeof chargeParDiscriminant)[K][number][] };
/** Rangs d'un Groupe d'armure UNIQUES parmi les Groupes d'armure : deux couches égales laisseraient l'ordre
 *  d'inventaire trancher l'affichage, deux paliers égaux la matière d'une armure de statbloc. */
const RANGS_D_ARMURE = ['couche', 'seuil'] as const;

const doc = document(
  'weaponGroups',
  famille,
  {
    kind: enumNomme(KINDS),
    /** #7946 */
    foundry: z.string().min(1).optional(),
    /** #7946 */
    munitionsFoundry: z.string().min(1).optional(),
    matiere: matiereDArmureSchema.optional(),
    combat: genreDArmeSchema.optional(),
    /** Qualités COMMUNES à toute la famille, mergées par `resolveQualities` (LDB 62 l.99 ; CRB 086 l.196). */
    qualities: z.array(qualityRefSchema).optional(),
    /** Rang de couche d'un Groupe d'armure : la pièce de rang le plus haut s'affiche par-dessus. */
    couche: z.number().int().min(0).optional(),
    /** LDB 63 l.58 ; CRB 087 l.83 ; ADE3 25 l.56-64 */
    rangDePort: coucheDArmureSchema.optional(),
    /** ADE3 25 l.58-64 */
    dessousAdmis: z.array(coucheDArmureSchema).min(1).optional(),
    /** PALIER (`palierSchema`) de PA d'une armure de statbloc portée : à partir de `seuil` PA, elle est de la matière du
     *  Groupe ; absent, aucune armure de statbloc n'en est (#2948, #3456). */
    ...palierSchema.partial().shape,
    /** Teinte d'une pièce d'armure du Groupe, à défaut de la sienne (#3456). */
    teinte: ref('material', undefined, 'objet').optional(),
    /** Par pièce de la garde-robe, la variante que prend une pièce d'armure du Groupe (#6485). */
    variantesPieces: variantesPiecesSchema.optional(),
    /** LDB 63 l.90 ; CRB 087 l.85 */
    penalitesDePort: z.array(penaliteDePortSchema).optional(),
    /** LDB 63 l.64 ; ADE3 24 l.11-24 ; CRB 031 l.21 */
    reparation: reparationParUnHerosSchema.optional(),
    /** ADE3 22 l.11-19 */
    essayage: ref('table', undefined, 'tiree').optional(),
    /** #3771 */
    rendu: ref('rendu').optional(),
    /** LDB 62 l.99 ; LDB 62 l.127 */
    poudre: z.literal(true).optional(),
    /** AA 78 l.3 */
    siege: z.literal(true).optional(),
    /** LDB 14 l.140 ; #4330 */
    lancee: z.literal(true).optional(),
    /** AA 54 l.5 ; LDB 62 l.186-190 ; CRB 086 l.27 ; CRB 086 l.110 ; CRB 086 l.118 */
    manieAussi: manieAussiSchema.optional(),
    /** LDB 62 l.137 ; LDB 62 l.145 ; LDB 62 l.178-182 ; CRB 086 l.19 ; CRB 086 l.31 ; CRB 086 l.104-114 */
    sansAugmentation: consequenceDeManiementSchema.optional(),
    /** CRB 020 l.169 ; CRB 086 l.73-78 ; #6163 */
    luComme: ref('weaponGroup').optional(),
    /** LDB 62 l.149 */
    manieLesDefensives: z.literal(true).optional(),
    /** LDB 62 l.149 ; LDB 14 l.78 */
    opposeSansMainSecondaire: z.literal(true).optional(),
    /** LDB 62 l.141 ; CRB 086 l.23 */
    uneMainMonte: z.literal(true).optional(),
    /** LDB 62 l.7 */
    deuxMains: z.literal(true).optional(),
    /** LDB 14 l.34 */
    explosive: z.literal(true).optional(),
    /** LDB 62 l.74-76 */
    sansMunition: z.literal(true).optional(),
    /** MDG 57 l.44-57 */
    munitionDeSiege: z.literal(true).optional(),
    /** ADE II 29 l.124 */
    meleeParLaForce: z.literal(true).optional(),
    /** DSLF 104 l.19 */
    poursuivante: z.literal(true).optional(),
    /** LDB 62 l.106-129 */
    nomDesMunitions: z.string().min(1).optional(),
    /** CRB 086 l.23 */
    improviseeAPied: z.literal(true).optional(),
    /** CRB 115 l.260 */
    couvertSansSpecialisation: z.literal(true).optional(),
    /** LDB 62 l.74 ; LDB 62 l.101 */
    reglesIgnorees: refs('regle', { min: 1 }).optional(),
    /** LDB 60 l.3, l.42 */
    faconne: z.literal(true).optional(),
    /** ADE II 12 l.106 */
    doseSelonLaTaille: z.literal(true).optional(),
    /** LDB 23 l.74 */
    metiers: metiersSchema.optional(),
  },
  {
    kind: {
      label: 'Type de Groupe',
      hint: 'Arme, munition, armure ou inventaire',
    },
    foundry: { label: 'Clé Foundry', hint: 'Clé que lui donne le système « wfrp4e » de Foundry VTT ; vide : il ne le connaît pas' },
    munitionsFoundry: { label: 'Clé Foundry des munitions', hint: 'Clé que le système « wfrp4e » de Foundry VTT donne aux munitions du Groupe ; vide : aucune' },
    matiere: {
      label: 'Matière (armure)',
      hint: 'Matériau typé de l’armure (Perforante, Domaines des Cieux et du Métal, exemptions de Magie des Arcanes) — présent seulement sur les Groupes d’armure',
    },
    combat: {
      label: 'Registre de combat',
      hint: 'Mêlée ou distance — source des pools de spécialisation de Compétence',
    },
    qualities: { label: 'Qualités communes', hint: 'Qualités communes à toute la famille, fusionnées à celles de l’objet' },
    couche: { label: 'Rang de couche (armure)', hint: 'Deux armures portées qui revêtent une même pièce : celle de rang le plus haut la donne' },
    rangDePort: { label: 'Rang de port (armure)', hint: 'Couche où se porte toute pièce du type ; vide : flexible si la pièce a la Qualité Flexible, rigide sinon' },
    dessousAdmis: { label: 'Couches admises dessous (armure)', hint: 'Seules couches qui se portent sous une pièce du type, sauf capacité « Se porte par-dessus » ; vide : toute couche inférieure' },
    seuil: { label: 'Palier de PA (armure)', hint: 'PA à partir desquels une armure de statbloc portée est de cette matière, et en prend la teinte — vide : jamais' },
    teinte: { label: 'Teinte (armure)', hint: 'Teinte d’objet que prend une pièce d’armure du Groupe, à défaut de la sienne' },
    penalitesDePort: { label: 'Pénalités de port du type (armure)', hint: 'Comptées une fois quel que soit le nombre de pièces du type, en plus de celles de chaque pièce' },
    reparation: { label: 'Réparation par un héros (armure)', hint: 'Ce qu’il faut à un héros pour réparer lui-même une pièce du type ; vide : aucun héros ne la répare' },
    essayage: { label: 'Table d’essayage (armure)', hint: 'Table que tire un héros qui essaie une pièce du type faite pour un autre ; vide : toute pièce va à tout porteur' },
    variantesPieces: { label: 'Variantes des pièces (armure)', hint: 'Apparence que prend une pièce de l’armure du Groupe, à défaut de celle que choisit sa tenue ou sa composition' },
    rendu: { label: 'Rendu du coup (arme)', hint: 'Rendu visuel et sonore d’une arme du Groupe (`rendus.json`), à défaut du sien' },
    poudre: { label: 'À poudre', hint: 'Arme ou munition à Poudre noire et d’Ingénierie' },
    siege: { label: 'Engins de siège', hint: 'Les objets du Groupe sont des engins de siège, posés en combat et servis par une équipe' },
    lancee: { label: 'Armes lancées', hint: 'Les armes du Groupe quittent la main au jet : Dispersion sur un raté, puis chute au sol' },
    manieAussi: { label: 'Armes aussi maniées en', hint: 'Par Groupe d’arme dont la Spécialisation manie aussi toute arme du Groupe : ses Atouts et Défauts, son DR, ses Dégâts, ses mains, à pied seulement' },
    sansAugmentation: { label: 'Maniées sans Augmentation', hint: 'Ce que subit une arme du Groupe maniée sans Augmentation dans sa Spécialisation ; vide : une arme à distance du Groupe ne se tire pas' },
    luComme: { label: 'Lu comme', hint: 'Groupe sous lequel se lit ce Groupe : ses armes en sont, sa Spécialisation devient la sienne' },
    manieLesDefensives: { label: 'Manie les armes Défensives', hint: 'Sa Spécialisation manie aussi toute arme Défensive à une main d’un autre Groupe' },
    opposeSansMainSecondaire: { label: 'Oppose sans malus de main secondaire', hint: 'Sa Spécialisation oppose une attaque sans la pénalité de main secondaire' },
    uneMainMonte: { label: 'Tenue à une main monté', hint: 'Une arme à deux mains du Groupe se tient à une main quand son porteur est monté' },
    deuxMains: { label: 'À deux mains', hint: 'Une arme du Groupe dont la fiche ne dit pas les mains se tient à deux mains' },
    explosive: { label: 'Armes explosives', hint: 'Une Maladresse au jet pair y cause un Incident de tir' },
    sansMunition: { label: 'Sans munition', hint: 'Les armes à distance du Groupe ne tirent aucune munition' },
    munitionDeSiege: { label: 'Munitions de siège', hint: 'Les munitions du Groupe chargent les engins de siège' },
    meleeParLaForce: { label: 'Force en mêlée', hint: 'Une arme de mêlée du Groupe se manie par un Test de Force' },
    poursuivante: { label: 'Sert à la poursuite', hint: 'Une arme du Groupe rattrape un fuyard à la chasse : son Test d’attaque y remplace celui de Mouvement' },
    nomDesMunitions: { label: 'Nom des munitions', hint: 'Munitions que réclame une arme du Groupe dont la fiche n’en nomme aucune' },
    improviseeAPied: { label: 'Improvisée à pied', hint: 'Une arme à une main du Groupe compte comme une arme improvisée quand son porteur n’est pas monté, sauf maniement à pied' },
    couvertSansSpecialisation: { label: 'Couvert sans Spécialisation', hint: 'Une Compétence de combat imprimée sans Spécialisation vaut pour les armes du Groupe' },
    reglesIgnorees: { label: 'Règles ignorées', hint: 'Règles chiffrées dont les lignes ne s’appliquent pas aux armes du Groupe, à défaut des leurs' },
    faconne: { label: 'Façonné', hint: 'Un objet du Groupe sort d’un atelier, où il a pu naître défectueux, comme une arme ou une armure' },
    doseSelonLaTaille: { label: 'Dose selon la Taille', hint: 'Qui réclame plusieurs doses pour un effet, comme un Ogre, les prend d’un objet du Groupe' },
    metiers: { label: 'Métiers', hint: 'Les Métiers qui fabriquent les objets du Groupe, sauf ceux d’une préparation, que nomme sa forme ; vide : tous' },
  },
  {
    codex: { keys: ['weaponGroups'] },
    edit: { dataset: 'weaponGroups' },
  },
  // `combat` : univers des sources `weaponGroupsMelee`/`weaponGroupsRanged` (`grammaire/sourcesDeSpecs.ts`) ;
  // `kind` : la sous-liste `armour`, type d'armure d'une pièce (`subType`, `defs/objets/trappings.ts`) ;
  // `poudre` : la sous-liste des Groupes à poudre (`groupeAPoudre`, `src/engine/weaponGroup.ts`) ;
  // `siege` : la sous-liste des Groupes d'engins de siège (`groupeDeSiege`, `src/data/schemas/catalogue/objets.ts`) ;
  // `lancee` : la sous-liste des Groupes d'armes lancées (`isThrownWeapon`, `src/engine/weaponGroup.ts`) ;
  // `manieLesDefensives`, `opposeSansMainSecondaire` : les Groupes que lisent `maniementRetenu` et `parryPenalty` ;
  // `uneMainMonte`, `deuxMains` : les Groupes que lit `weaponHands` ;
  // `explosive` : ceux que lit `armeAPoudre` (`src/engine/oups.ts`) ;
  // `sansMunition`, `munitionDeSiege` : ceux que lit `ammoFamily`, et `meleeParLaForce`, `warMachineResolveChar` (`src/engine/items/`) ;
  // `poursuivante` : ceux que lit `groupePoursuivant` (`src/engine/weaponGroup.ts`) ;
  // `faconne` : ceux que lit `estFaconne` (`src/engine/qualities/craftEconomy.ts`), et `doseSelonLaTaille`, `dosesDeLUsage` (`src/engine/consumables.ts`).
  {
    variantes: VARIANT_RESOLVED_FIELDS,
    espace: { discriminant: ['combat', 'kind'], champDeCharge: 'kind', chargeParDiscriminant, requisesParDiscriminant, marqueurs: ['poudre', 'siege', 'lancee', 'manieLesDefensives', 'opposeSansMainSecondaire', 'uneMainMonte', 'deuxMains', 'explosive', 'sansMunition', 'munitionDeSiege', 'meleeParLaForce', 'poursuivante', 'faconne', 'doseSelonLaTaille'] },
    affinerEntree: (entree) => affinerAvecCatalogues(
      entree
        .refine((g: { seuil?: number }) => g.seuil === undefined || g.seuil >= 0, { path: ['seuil'], message: 'le palier de PA d’un Groupe d’armure est ≥ 0' })
        // ADE3 25 l.56
        .superRefine((entree, ctx) => {
          const g = entree as { id: string; kind?: Kind; matiere?: unknown; rangDePort?: string };
          if (g.kind === 'armour' && g.matiere === undefined && g.rangDePort !== 'souple')
            ctx.addIssue({ code: 'custom', path: ['matiere'], message: `« ${g.id} » (kind « armour ») exige « matiere », sauf au rang de port souple` });
        })
        .refine(
          (g: { kind?: Kind; variants?: readonly { qualities?: unknown; manieAussi?: unknown; sansAugmentation?: unknown; luComme?: unknown }[] }) =>
            g.kind === 'weapon' || !g.variants?.some((v) => v.qualities !== undefined || v.manieAussi !== undefined || v.sansAugmentation !== undefined || v.luComme !== undefined),
          { path: ['variants'], message: 'seul un Groupe d’arme peut porter une variante de Qualités, de maniement ou de lecture' },
        ),
      (lire) => {
        const cat = lire.catalogueLu('gardeRobe', 'table');
        return (g, ctx) => {
          varierSesPieces((g as { variantesPieces?: Readonly<Partial<Record<string, { id: string }>>> }).variantesPieces, (id) => varianteDePiece(id, cat())?.piece.id, ctx);
          // ADE3 22 l.13-19
          const essayage = (g as { essayage?: { id: string } }).essayage;
          const table = essayage && entreeDe('effectTables', essayage.id, cat());
          if (table?.entries.some((r) => !essaiDArmureSchema.safeParse(r.id).success))
            ctx.addIssue({ code: 'custom', path: ['essayage'], message: `une rangée de « ${table.id} » n’est pas une issue d’essayage (${essaiDArmureSchema.options.join(', ')})` });
        };
      },
    ),
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        const groupes = v as ({ id: string; kind: string } & Partial<Record<(typeof RANGS_D_ARMURE)[number], number | null>>)[];
        const armures = groupes.filter((g) => g.kind === 'armour');
        for (const rang of RANGS_D_ARMURE) {
          const vus = new Map<number, string>();
          groupes.forEach((g, i) => {
            const valeur = g[rang];
            if (g.kind !== 'armour' || valeur === undefined || valeur === null) return;
            const premier = vus.get(valeur);
            if (premier !== undefined)
              ctx.addIssue({ code: 'custom', path: [i, rang], message: `weaponGroups.json : « ${g.id} » et « ${premier} » portent le même ${rang} ${valeur} — il est unique parmi les Groupes d’armure.` });
            else vus.set(valeur, g.id);
          });
        }
        groupes.forEach((g, i) => {
          const lecture = g as { luComme?: { id: string }; variants?: readonly { luComme?: { id: string } }[] };
          const porteurs = [{ luComme: lecture.luComme, path: [i, 'luComme'] }, ...(lecture.variants ?? []).map((v, j) => ({ luComme: v.luComme, path: [i, 'variants', j, 'luComme'] }))];
          for (const { luComme, path } of porteurs) {
            if (!luComme) continue;
            const cible = groupes.find((c) => c.id === luComme.id) as { id: string; combat?: string } | undefined;
            if (luComme.id === g.id || (cible && cible.combat !== (g as { combat?: string }).combat))
              ctx.addIssue({ code: 'custom', path, message: `weaponGroups.json : « ${g.id} » se lit comme « ${luComme.id} » — un autre Groupe, du même registre de combat.` });
          }
        });
        if (!armures.some((g) => g.seuil === 0))
          ctx.addIssue({ code: 'custom', path: [], message: 'weaponGroups.json : aucun Groupe d’armure au seuil 0 — une armure de statbloc portée n’aurait pas de matière.' });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
