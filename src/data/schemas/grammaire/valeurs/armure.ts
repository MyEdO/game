import { nommerChamps } from '../meta';
import { tableTotale } from '../../../../lib/tableTotale';
import { z } from 'zod';
import { HIT_LOCATION_LABELS, LOCALISATIONS_DE_COUP } from '../../../../engine/types';
import { enumNomme } from './enums';

/** `HitLocation` (`src/engine/types.ts`) — 6 zones de touche (dé inversé, LDB). Resserré depuis
 *  `z.string()` (variantes `domains`/`talents`/`etats`/`spells`) sur l'enum SOURCE : aucune des 9 JSON
 *  ne porte de valeur hors de ces 6 (vérifié au parse). */
export const hitLocationSchema = z.enum(LOCALISATIONS_DE_COUP);

/** Matière d'une armure : celle du Groupe d'une pièce (`weaponGroups.matiere`) et celle du Trait Armure posé
 *  (`TraitPose.matiere`). LDB 63 l.41-58 ; LDB 63 l.97 ; LDB 85 l.39 ; VDM 02 l.169 ; #1463. */
const LIBELLES_DES_MATIERES = { metal: 'métal', leather: 'cuir', chaos: 'armure du Chaos', peau: 'peau' } as const;
export const matiereDArmureSchema = enumNomme(LIBELLES_DES_MATIERES);
export type MatiereDArmure = z.infer<typeof matiereDArmureSchema>;
const LIBELLES_DES_MATIERES_D_OBJET = { ...LIBELLES_DES_MATIERES, verre: 'verre', organique: 'matière organique' } as const;
/** Matière d'un objet (`trappings.matiere`). LDB 47 l.238 ; VDM 07 l.186 */
export const matiereDObjetSchema = enumNomme(LIBELLES_DES_MATIERES_D_OBJET);
export type MatiereDObjet = z.infer<typeof matiereDObjetSchema>;
/** Le métal ou la gemme que cherche une rune, que nomment un objet ou un décor (`metauxEtGemmes`) et l'alliage d'une Qualité
 *  (`capabilities.alliage`). DPG 34 l.289 */
export const metalOuGemmeSchema = enumNomme({
  or: 'Or', argent: 'Argent', laiton: 'Laiton', cuivre: 'Cuivre', etain: 'Étain', plomb: 'Plomb', fer: 'Fer', acier: 'Acier', gromril: 'Gromril', ithilmar: 'Ithilmar', obsinite: 'Obsinite', malepierre: 'Malepierre',
  diamant: 'Diamant', rubis: 'Rubis', saphir: 'Saphir', opale: 'Opale', jade: 'Jade', jais: 'Jais', ambre: 'Ambre', obsidienne: 'Obsidienne',
});
export type MetalOuGemme = z.infer<typeof metalOuGemmeSchema>;
/** Matière d'un objet que vise un sort (`cibleObjet`) ; `nonMetal` : toute autre que le métal ; `organique` : le cuir et la peau
 *  compris (`deLaMatiereVisee`). VDM 05 l.409 ; LDB 47 l.238 */
export const matiereViseeSchema = enumNomme({ ...LIBELLES_DES_MATIERES_D_OBJET, nonMetal: 'autre que le métal' });

/** Catégorie d'armure ignorée d'un `ArmourBypass` (`engine/armourBypass.bypassedAP`) ; `nonMetal` : LDB 62 l.270 ;
 *  `pointsFaibles` : ADE II 04 l.139. */
export const armourBypassCategorieSchema = enumNomme({
  all: "toute l'armure",
  metal: 'le métal',
  nonMagic: 'le non-magique',
  nonMetal: 'le non-métal',
  magic: 'le magique',
  pointsFaibles: 'les pièces à Points faibles',
});

/** Couche d'une armure portée, de l'intérieure à l'extérieure : `weaponGroups.rangDePort`, `weaponGroups.dessousAdmis`
 *  et la table de la fiche. LDB 63 l.60, l.74 ; ADE3 25 l.56-64 */
export const coucheDArmureSchema = enumNomme({ souple: 'souple', flexible: 'flexible', rigide: 'rigide' });
export type CoucheDArmure = z.infer<typeof coucheDArmureSchema>;

/** L'issue de l'essayage d'une armure faite pour un autre : l'id de rangée d'une table `weaponGroups.essayage`, et l'essai
 *  que garde l'exemplaire (`ItemInstance.mesures`). ADE3 22 l.13-33 */
export const essaiDArmureSchema = z.enum(['bien', 'mal', 'non']);
export type EssaiDArmure = z.infer<typeof essaiDArmureSchema>;

/** L'issue du dé qui menace un PA d'une pièce : l'id de rangée d'une table `trappings.avantagesDuModele.usure`. ADE3 27 l.21-28 */
export const issueDUsureSchema = z.enum(['usee', 'intacte', 'bloquee']);

/** Le marqueur de Groupe d'arme (`weaponGroups.json`) de l'arme du coup, testé par la Condition `armeDuGroupe` : à poudre
 *  (`groupeAPoudre`), lancée (`groupeLance`). CRB 086 l.232-234 */
export const marqueurDeGroupeSchema = enumNomme({ poudre: 'à poudre', lancee: 'lancée' });

/** L'arme qu'admet un enchantement (`augmentWeapon.magie`). RM 48 l.103 */
export const magieDeLArmeSchema = enumNomme({ requise: 'arme déjà magique', absente: 'arme sans magie' });

/** Ce qui touche le porteur, testé par la Condition `armeAdverse` : le contact du corps (mains nues, arme naturelle) ou la
 *  matière de l'arme adverse. LRCC 23 l.245 ; LDB 62 l.28 */
export const armeAdverseSchema = enumNomme({ corps: 'contact du corps', ...LIBELLES_DES_MATIERES });

/** Indice par Localisation : les six Localisations, chacune son Indice. AA 09 l.184 ; MCLB 02 l.101. */
export const parLocalisationSchema = nommerChamps(
  z.strictObject(tableTotale(LOCALISATIONS_DE_COUP, () => z.number().int().nonnegative())),
  tableTotale(LOCALISATIONS_DE_COUP, (loc) => ({ label: HIT_LOCATION_LABELS[loc] })),
);
