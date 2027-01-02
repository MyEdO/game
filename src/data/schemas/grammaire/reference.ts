import { litLIndiceDeLInstance } from '../../../engine/indiceDeLInstance';
import { libelleDeValeur, metaDesChamps, nommerChamps, nommerNoeud, type MetaDesChamps } from './meta';
/**
 * RÉFÉRENCES de la grammaire de document (#1466 L1a) — les formes ACTUELLES de désignation d'une
 * entité par son id (réf simple, réf de Qualité, dotation, emplacement d'avancement, Trait posé).
 * Les fabriques FERMÉES qui les remplaceront vivent dans `ref.ts` ; leur adoption par les defs et
 * la migration de la donnée se font aux lots L2/L3 (#1463).
 */
import { z } from 'zod';
import { avecApparenceDObjetDonne, OBJETS_DU_PROJET } from './valeurs/objets';
import { baremeDEmbaucheSchema, monnaieSchema, moneySchema, natureDeMentionSchema } from './valeurs/monnaie';
import { caracteristiqueChiffreeSchema, sizeCategorySchema } from './valeurs/profil';
import { chaosAlignSchema, enumNomme, genreDArmeSchema, varianteDeCibleSchema } from './valeurs/enums';
import { countSpecSchema } from './valeurs/incantation';
import { difficultySchema } from './valeurs/difficulte';
import { formuleSansTirageSchema } from './valeurs/formules';
import { maisonSchema, secondarySourceRefSchema, sourceRefSchema } from './valeurs/source';
import { matiereDArmureSchema, parLocalisationSchema } from './valeurs/armure';
import { perSLSchema, plageSchema } from './valeurs/plages';
import { reachSchema, weaponDamageSpecSchema, weaponRangeSpecSchema } from './valeurs/armes';
import { marquerProduit } from './interne/produits';
import { listeSansCle } from './liste-sans-cle';
import { estObjet } from '../../../lib/objet.mjs';
import { tableTotale } from '../../../lib/tableTotale';
import { idDe, recordDIds, ref, refOuSpec, refs, refTypee, specDe, specDesigneeSchema } from './ref';
import { affinerAvecCatalogues, type LecturesDuRaffinement, raffinementDeCatalogue } from './raffinement';
import { messageDeFormes, parmi, type Parmi } from './formes';
import { type RefusDeSpec } from './lectures-d-ids';
import { entreeDe, libelleDe, type Catalogue } from '../catalogue/catalogue';
import { listesHorsDesDomaines, runesDeDotation } from '../catalogue/ids';

import { CIBLE_D_APPARTENANCE, RACINE_D_APPARENCE } from './sousListes';
import { porteLeMarqueur, type FormeDeMarqueur } from '../catalogue/marqueurs';
import { cibleDeLArg, estCibleType, individusNommes, varianteAdmise, varianteDe } from '../../../engine/psych/ciblage';

/**
 * Refus de l'`arg` `arg` sur le Trait `id` quand cet `arg` n'est qu'un Indice ou qu'une Portée que la
 * def du Trait DÉCLARE (`marqueurDeLaForme`) — message nommé (id, valeur, champ attendu), sinon `null`.
 * Appelé par le schéma d'instance ci-dessous.
 */
export function refusDArgDeTrait(id: string, arg: string, lireForme: (id: string, arg: string) => FormeDeMarqueur | undefined): string | null {
  const forme = lireForme(id, arg);
  return forme ? `Trait « ${id} » : « ${arg} » est ${forme.nature} — il s'écrit en « ${forme.champ} » (nombre), jamais en « arg ».` : null;
}

/** Capacité que la def d'un Trait DÉCLARE pour admettre un champ d'instance : une fourchette fixe un
 *  Indice (`indice`), l'Indice par Localisation et la matière de l'armure ont la leur (`parLocalisation`), un
 *  Trait d'attaque confère des Traits à ses touches (`attaque`), la Difficulté de l'État qu'un Trait inflige a
 *  la sienne (`difficulty`). */
const CAPACITES_DE_TRAIT = { plage: 'indice', parLocalisation: 'parLocalisation', matiere: 'parLocalisation', confere: 'attaque', difficulty: 'difficulty' } as const;
type CapaciteDuTrait = keyof typeof CAPACITES_DE_TRAIT;
const CHAMPS_A_CAPACITE = Object.keys(CAPACITES_DE_TRAIT) as CapaciteDuTrait[];

/** Les Talents et les Compétences que l'entrée ferme à son porteur, et qui la lui ferment, dans les deux sens
 *  (`incompatibiliteDe`, `engine/acquisitionTalents.ts`). CRB 021 l.394 ; CRB 115 l.174 */
export const incompatibleSchema = z.array(nommerNoeud(refTypee(enumNomme({ talent: 'Talent', skill: 'Compétence' })), { label: 'Talent ou Compétence' })).min(1);
export const metaDIncompatible = { label: 'Incompatible avec', hint: 'Talents et Compétences que son porteur ne peut acquérir, et dont le porteur ne peut acquérir celui-ci' } as const;

/** LDB 09 l.200-202 ; CRB 020 l.61-65 */
export const specialisationDeDressageSchema = specDe('skill', 'dressage');

export const lireLaCapaciteDuTrait = (lire: LecturesDuRaffinement, champ: CapaciteDuTrait) =>
  lire.catalogue('trait').porteLeMarqueur(CAPACITES_DE_TRAIT[champ]);

/** La def du Trait `id` sous `cat` admet-elle le champ d'instance `champ` ? Lu par la saisie (`parseTraitInstance`). */
export function traitAdmet(id: string, champ: CapaciteDuTrait, cat: Catalogue): boolean {
  return porteLeMarqueur('trait', CAPACITES_DE_TRAIT[champ], id, cat);
}

/** Refus du champ `champ` sur le Trait `id` quand sa def ne déclare pas la capacité qui l'admet — message
 *  nommé, sinon `null`. Appelé par le schéma d'instance ci-dessous. */
export function refusDeCapaciteDeTrait(id: string, champ: CapaciteDuTrait, admet: (id: string, champ: CapaciteDuTrait) => boolean): string | null {
  return admet(id, champ) ? null : `Trait « ${id} » : sa def ne déclare pas « ${CAPACITES_DE_TRAIT[champ]} » — « ${champ} » ne s'y pose pas.`;
}

/** Joker d'un `arg` de Trait d'un statbloc RAW (« Animosité (un au choix) », « Peur (Au choix) ») : il
 *  désigne un choix, jamais une entrée du registre. */
export const ARG_JOKER = /^(un |une |deux )?au choix$/i;
/** Combien de Précisions l'`arg` d'un Trait laisse à choisir (`ARG_JOKER`). */
export const choixDeLArg = (arg: string | undefined): 0 | 1 | 2 => (!ARG_JOKER.test(arg ?? '') ? 0 : /^deux /i.test(arg!) ? 2 : 1);

/**
 * Refus de l'`arg` `arg` sur le Trait `id` quand `refusDeSpec` le refuse parce qu'il ne résout aucune entrée
 * d'un registre FERMÉ (`horsCatalogue`) ou parce qu'il reproduit, sur un registre OUVERT (`specsOpen`), le
 * LIBELLÉ d'une de ses entrées (`libelle`) — message nommé, sinon `null`. Un joker n'est jamais refusé.
 * Prédicat UNIQUE, lu par le schéma d'instance ci-dessous ; un registre ouvert admet tout autre texte
 * libre. Une instance porte une seule spécialisation.
 */
export function refusDArgHorsRegistre(id: string, arg: string, juger: (id: string, spec: string) => RefusDeSpec | null): string | null {
  const spec = arg.trim();
  if (!spec || ARG_JOKER.test(spec)) return null;
  const refus = juger(id, spec);
  return refus === 'horsCatalogue' || refus === 'libelle'
    ? `Trait « ${id} » : « ${spec} » ne résout aucune entrée de son registre — un id du registre, jamais un libellé.`
    : null;
}

/** Ce que la Cible d'un Trait psy peut désigner selon le document qui la pose : le catalogue n'a que des
 *  Groupes, une scène a aussi ses personnages. #3045 */
type RegimeDeCible = 'catalogue' | 'scene';

/** Refus de toute Cible d'individu (`individusNommes` sous `cat`) de `valeur`, dans un `document` sans personnages
 *  de scène. EDOC 078 l.31 ; #3045 */
export function refuserLesIndividus(valeur: unknown, ctx: z.RefinementCtx, document: string, cat: Catalogue): void {
  for (const id of new Set(individusNommes(valeur, cat)))
    ctx.addIssue({ code: 'custom', message: `Cible psy « ${id} » : ${document} n'a pas de personnages de scène, sa Cible est un Groupe.` });
}

/** L'`arg` du Trait `id` désigne-t-il un individu (`@id`) à la place d'une Cible psy (`specsSource: ciblesPsy`) ? */
function argDIndividu(id: string, arg: string, cat: Catalogue): boolean {
  const cible = cibleDeLArg(id, arg, cat);
  return cible !== undefined && varianteDe(cible) === 'individu';
}

export function lireLesCiblesPsy(lire: LecturesDuRaffinement) {
  const cat = lire.catalogueLu('psychology');
  return {
    estCibleType: (id: string) => estCibleType(id, cat()),
    varianteAdmise: (id: string, variante: z.infer<typeof varianteDeCibleSchema>) => varianteAdmise(id, variante, cat()),
  };
}

/** Refus de l'`arg` du Trait psy `id` dont le type (`capabilities.psychType`) n'admet pas la variante de Cible
 *  (`psychology.json`, `targets`) — message nommé, sinon `null`. */
function refusDeVarianteDeCible(id: string, arg: string, cat: Catalogue): string | null {
  const trait = entreeDe('traits', id, cat);
  const type = trait?.capabilities?.psychType;
  const cible = cibleDeLArg(id, arg, cat);
  if (!type || cible === undefined || varianteAdmise(type, varianteDe(cible), cat)) return null;
  return `Trait « ${id} » : ${libelleDe('psychologies', type, cat)} ne vise pas ${libelleDeValeur(varianteDeCibleSchema, varianteDe(cible))} (« ${arg} »).`;
}

/** L'id d'un Trait posé : le moteur porte des ids nus (`TraitInstance.id`, `engine/statEntry.ts`). */
const idDeTrait: z.ZodType<string, string> = idDe('trait');

/** L'argument d'une Qualité ou d'un Trait posé : une chaîne que juge sa déclaration. */
const argumentSchema = z.string();
/** La MAGNITUDE d'une « référence indicée » `{id, value}`. */
const magnitude = () => nommerNoeud(z.number().optional(), { nom: 'valeur' });

/** `QualityRef` — id + Indice éventuel (« Solide 3 », « Taillade (1A) » → `value`). Vue COMMUNE du joker de
 *  qualité d'une dotation (`TrappingRef.qualities`, #657 Lot 1) ET du catalogue `trappings.json` lui-même, qui
 *  l'importe (#1463 L-gram-2). Ce que le livre imprime entre parenthèses (`AA 49 l.11` « Taillade (XA) ») est une
 *  MAGNITUDE, portée par `value` et déclarée par la qualité (`QualityData.indice`) ; son argument, `arg` comme celui d'un
 *  Trait posé, est un id de la source qu'elle déclare (`QualityData.specsSource`). ADE II 21 l.118-133, l.159, l.167 */
export const qualityRefSchema = affinerAvecCatalogues(ref('quality', { value: magnitude(), arg: nommerNoeud(argumentSchema.optional(), { nom: 'argument' }) }), (lire) => {
  const cat = lire.catalogueLu('quality');
  const specialisations = lire.specialisations('quality');
  return (q, ctx) => {
    // MyEdO/game#6968
    const indice = entreeDe('qualities', q.id, cat())?.indice;
    if (q.value === undefined && indice && !indice.facultatif)
      ctx.addIssue({ code: 'custom', path: ['value'], message: `Qualité « ${q.id} » : elle déclare un Indice ; sa référence porte sa valeur.` });
    const refus = q.arg === undefined ? null : specialisations.refus(q.id, q.arg);
    if (refus) ctx.addIssue({ code: 'custom', path: ['arg'], message: specialisations.message(q.id, q.arg!, refus, false) });
  };
});
export type QualityRef = z.infer<typeof qualityRefSchema>;

/** L'animal qu'un chasseur vise et dépèce. DSLF 122 l.11 ; DSLF 124 l.7-22, l.30-39 ; MSRC 36 l.107 */
export const gibierSchema = nommerChamps(z.strictObject({
  jours: z.int().min(1),
  difficulty: difficultySchema,
  depouille: ref('trapping').optional(),
  peche: z.literal(true).optional(),
  noble: z.literal(true).optional(),
}), {
  jours: { label: 'Jours de nourriture', hint: 'Les rations d’un jour que rend l’animal dépecé' },
  difficulty: { label: 'Difficulté de chasse', hint: 'La Difficulté du Test de Survie en extérieur qui le vise' },
  depouille: { label: 'Dépouille', hint: 'Ce que le dépeçage laisse à garder ou à vendre, en plus de la viande' },
  peche: { label: 'Se pêche', hint: 'Les bêtes de chasse n’aident pas à le prendre' },
  noble: { label: 'Gibier noble', hint: 'Réservé aux seigneurs, il peuple leurs terres gardées' },
});

/** Un prix qui n'est qu'une revente : à sa valeur (`true`), ou à un cours qui baisse, chaque exemplaire du marché `marche`
 *  vendu par une compagnie dans la semaine à son pourcentage `parts` de la valeur, le dernier valant pour les suivants.
 *  Lustria 85 l.7, l.15-21 ; MyEdO/game#5215 */
export const valeurDeReventeSchema = z.union([
  nommerNoeud(z.literal(true), { nom: 'valeur', label: 'à sa valeur' }),
  nommerNoeud(nommerChamps(z.strictObject({
    cours: nommerChamps(z.strictObject({ marche: z.string().min(1), parts: z.array(z.int().min(1).max(100)).min(1) }), {
      marche: { label: 'Marché', hint: 'Les objets du même marché comptent ensemble' },
      parts: { label: 'Pourcentages', hint: 'La part de sa valeur que paie chaque exemplaire vendu dans la semaine, dans l’ordre ; la dernière vaut pour les suivants' },
    }),
  }), { cours: { label: 'Cours' } }), { nom: 'cours', label: 'à un cours qui baisse' }),
]);

/** Un franc-tireur : la prime de son engagement, en semaines de ses gages, en plus de la première, absente s'il n'en
 *  demande pas ; les factions qu'il ne sert pas ; sa solde hebdomadaire, celle de son Statut si elle est absente ;
 *  `sansRenouvellement`, il part au règlement de la semaine qui suit la première bataille de sa compagnie.
 *  MyEdO/game#5215 */
export const francTireurSchema = nommerChamps(z.strictObject({
  semaines: z.number().int().positive().optional(),
  refuse: refs('faction'),
  weekly: moneySchema.optional(),
  sansRenouvellement: z.literal(true).optional(),
}), {
  semaines: { label: 'prime d’engagement', hint: 'En semaines de ses gages' },
  refuse: { label: 'factions refusées' },
  weekly: { label: 'paie hebdomadaire' },
  sansRenouvellement: { label: 'une bataille seulement' },
});
export type FrancTireur = z.infer<typeof francTireurSchema>;

/** Une créature qui s'engage sans carrière : son prix, payé une fois, et où se tire le nom que son
 *  engagement lui donne quand son espèce n'a pas de banque : une liste, ou une race. MyEdO/game#7875 */
const prixDEngagementSchema = nommerChamps(z.strictObject({
  price: moneySchema,
  noms: listeSansCle(z.array(z.string().min(1)).min(1)).optional(),
  race: ref('race').optional(),
  ration: moneySchema.optional(),
}).refine((p) => !p.noms || !p.race, { message: 'le nom se tire à une liste ou à la banque d’une race, une seule des deux' }), {
  price: { label: 'prix de l’engagement', hint: 'Payé une fois' },
  noms: { label: 'noms', hint: 'L’un d’eux est tiré à l’engagement' },
  race: { label: 'race qui la nomme', hint: 'Son nom se tire à la banque de cette race' },
  ration: { label: 'nourriture de la semaine', hint: 'Sa compagnie la paie chaque semaine, dès la première ; impayée, il part' },
});

/** L'embauche d'un profil : le barème d'un mercenaire (MDG 77 l.11-20), un franc-tireur (MyEdO/game#5215), ou un prix
 *  seul (MyEdO/game#7875). */
export const embaucheSchema = z.union([
  nommerNoeud(baremeDEmbaucheSchema, { nom: 'bareme', label: 'au barème' }),
  nommerNoeud(francTireurSchema, { nom: 'francTireur', label: 'franc-tireur' }),
  nommerNoeud(prixDEngagementSchema, { nom: 'prix', label: 'à prix fixe' }),
]);

/** Une pénalité de port d'armure à une Compétence, d'une pièce ou de son type d'armure : en pourcentage (`valeur`) ou
 *  en DR (`dr`). LDB 63 l.12, l.90 ; CRB 087 l.15, l.85 */
export const penaliteDePortSchema = nommerChamps(
  z.strictObject({
    skill: ref('skill'),
    value: z.number().int().negative().optional(),
    dr: z.number().int().negative().optional(),
  }).refine((p) => (p.value === undefined) !== (p.dr === undefined), { message: 'une pénalité de port porte une valeur ou un DR, un seul des deux' }),
  {
    skill: { label: 'Compétence' }, value: { label: 'Pénalité', hint: 'En pourcentage' }, dr: { label: 'Pénalité en DR' },
  },
);

/** ADE II 12 l.108 ; ZI 44 l.83, l.99, l.101 ; Guide de Frenchy, chap. 26, ligne 882 */
const ajustementsDArmeSchema = nommerChamps(z.strictObject({
  qualities: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
  removeQualities: refs('quality', { min: 1 }).optional(),
  reach: reachSchema.optional(),
  ajusteeAuPorteur: z.literal(true).optional(),
  groupesDeManiement: refs('weaponGroup', { sousListe: 'melee', min: 1 }).optional(),
  sansSpecialisation: z.literal(true).optional(),
  value: z.number().int().positive().optional(),
}).refine((p) => Object.values(p).some((v) => v !== undefined), {
  message: 'Indiquer au moins un écart au profil de l’arme.',
}), {
  qualities: { label: 'Atouts et Défauts', hint: 'Remplacent ceux de même id de l’arme' },
  removeQualities: { label: 'Atouts et Défauts ôtés' },
  reach: { label: 'Allonge' },
  ajusteeAuPorteur: { label: 'Ajustée au porteur' },
  groupesDeManiement: { label: 'Groupes de maniement alternatifs' },
  sansSpecialisation: { label: 'Compétence sans spécialisation imprimée' },
  value: { label: 'Valeur du Test d’attaque', hint: 'Celle que la fiche imprime pour cette attaque, à la place de sa Compétence de combat' },
});

/** Les clés qui disent la valeur d'un Trait posé : une seule par pose. AA 70 l.46 ; ZI 41 l.31 */
export const CLES_DE_VALEUR_DU_TRAIT = ['value', 'plage', 'parLocalisation'] as const;

/** Les libellés des champs du Trait posé. */
const CHAMPS_DU_TRAIT_POSE = { id: { label: "identifiant" }, value: { label: "valeur" }, arg: { label: "argument" }, count: { label: "nombre" }, range: { label: "portée" }, plage: { label: "fourchette" }, parLocalisation: { label: "par Localisation" }, matiere: { label: "matière" }, difficulty: { label: "Difficulté" }, align: { label: "alignement" }, confere: { label: "Traits conférés" }, profilDArme: { label: "Profil d’arme" }, shape: { label: "forme" }, natural: { label: "naturel" }, hidden: { label: "caché" }, source: { label: "source" }, alsoIn: { label: "autres sources" }, maison: { label: "arbitrage maison" } } as const;

/** Les refus du Trait posé : une seule clé de valeur, la capacité de la def, l'`arg` (un individu, hors du
 *  registre, n'est admis que dans une scène, `regime`). EDOC 078 l.31 ; #3045 */
function refusDuTraitPose(lire: LecturesDuRaffinement, regime: RegimeDeCible) {
  const predicats = tableTotale(CHAMPS_A_CAPACITE, (champ) => lireLaCapaciteDuTrait(lire, champ));
  const admet = (id: string, champ: CapaciteDuTrait): boolean => predicats[champ](id);
  const specialisations = lire.specialisations('trait');
  const cat = lire.catalogueLu('trait', 'psychology', 'groupe', 'god');
  return (t: TraitPose, ctx: z.RefinementCtx): void => {
    const valeurs = CLES_DE_VALEUR_DU_TRAIT.filter((k) => t[k] !== undefined);
    if (valeurs.length > 1) ctx.addIssue({ code: 'custom', path: [valeurs[1]], message: `Trait « ${t.id} » : « ${valeurs.join(' » et « ')} » disent tous deux sa valeur — une seule de ces clés.` });
    if (t.parLocalisation && t.arg !== undefined) ctx.addIssue({ code: 'custom', path: ['arg'], message: `Trait « ${t.id} » : un Indice par Localisation nomme ses zones, sans Aspect.` });
    const indice = entreeDe('traits', t.id, cat())?.indice;
    // MyEdO/game#6968
    if (indice && indice.defaut === undefined && valeurs.length === 0 && litLIndiceDeLInstance(entreeDe('traits', t.id, cat())?.effects))
      ctx.addIssue({ code: 'custom', path: ['value'], message: `Trait « ${t.id} » : un effet lit son Indice, sans valeur par défaut ; la pose porte sa valeur.` });
    if (t.plage && !(Number.isInteger(t.plage.min) && Number.isInteger(t.plage.max) && t.plage.min >= 0 && t.plage.min < t.plage.max)) ctx.addIssue({ code: 'custom', path: ['plage'], message: `Trait « ${t.id} » : une fourchette d'Indice va d'un entier positif ou nul à un entier plus grand.` });
    const source = t.profilDArme === undefined && t.shape === undefined && t.matiere === undefined ? undefined : entreeDe('traits', t.id, cat())?.specsSource;
    const armant = source === 'weaponsMelee' || source === 'weaponsRanged';
    for (const champ of CHAMPS_A_CAPACITE) {
      const refus = t[champ] === undefined || (champ === 'matiere' && armant) ? null : refusDeCapaciteDeTrait(t.id, champ, admet);
      if (refus) ctx.addIssue({ code: 'custom', path: [champ], message: refus });
    }
    if (t.align !== undefined && !entreeDe('traits', t.id, cat())?.capabilities?.mutationAtSpawn)
      ctx.addIssue({ code: 'custom', path: ['align'], message: `Trait « ${t.id} » : sa def ne déclare pas « mutationAtSpawn » — « align » ne s'y pose pas.` });
    if (t.profilDArme !== undefined) {
      if (!armant && !entreeDe('traits', t.id, cat())?.attaque)
        ctx.addIssue({ code: 'custom', path: ['profilDArme'], message: 'Ce Trait ne définit pas de profil d’arme.' });
      else if (source === 'weaponsRanged') {
        if (t.profilDArme.reach !== undefined)
          ctx.addIssue({ code: 'custom', path: ['profilDArme', 'reach'], message: 'L’Allonge se pose sur un profil de mêlée.' });
        if (t.profilDArme.groupesDeManiement !== undefined)
          ctx.addIssue({ code: 'custom', path: ['profilDArme', 'groupesDeManiement'], message: 'Les Groupes de maniement alternatifs se posent sur un profil de mêlée.' });
      }
    }
    for (const [champ, nom] of [['shape', 'forme'], ['matiere', 'matière']] as const) {
      if (t[champ] === undefined || (champ === 'matiere' && !armant)) continue;
      const refus = !armant ? 'Ce Trait ne définit pas d’arme.'
        : t.natural ? `Une attaque naturelle ne porte pas de ${nom}.`
        : t.arg !== undefined && specialisations.specAuCatalogue(t.id, t.arg) ? `« ${t.arg} » est un objet du catalogue : sa ${nom} est la sienne.`
        : null;
      if (refus) ctx.addIssue({ code: 'custom', path: [champ], message: `Trait « ${t.id} » : ${refus}` });
    }
    if (t.arg === undefined) return;
    const refusDIndividu = regime === 'scene' ? null : `Trait « ${t.id} » : « ${t.arg} » désigne une personne de la scène ; hors d'une scène, sa Cible est un Groupe.`;
    const refusDeRegistre = argDIndividu(t.id, t.arg, cat()) ? refusDIndividu
      : listesHorsDesDomaines(t.id, cat()).some((liste) => liste.id === t.arg) ? null
      : refusDArgHorsRegistre(t.id, t.arg, specialisations.refus);
    for (const refus of [refusDArgDeTrait(t.id, t.arg, specialisations.marqueurDeLaForme), refusDeRegistre, refusDeVarianteDeCible(t.id, t.arg, cat())]) {
      if (refus) ctx.addIssue({ code: 'custom', path: ['arg'], message: refus });
    }
  };
}

/** Les champs du Trait posé hors de la liste de ses Traits conférés. */
const champsDuTraitPose = {
  id: idDeTrait,
  value: formuleSansTirageSchema.optional(),
  arg: argumentSchema.optional(),
  count: z.number().optional(),
  range: z.number().optional(),
  /** Fourchette imprimée à la place de l'Indice (« Peur 1-2 », ZI 41 l.31), tirée pour son porteur
   *  (`traitsDuPorteur`) ; admise si la def déclare un Indice. */
  plage: plageSchema.optional(),
  /** Indice par Localisation (AA 70 l.46), à la place de l'Indice unique ; admis si la def le déclare. */
  parLocalisation: parLocalisationSchema.optional(),
  /** Matière de l'armure, à toutes ses Localisations ; admise si la def déclare l'Indice par Localisation.
   *  LDB 62 l.268 ; LDB 63 l.95 ; LDB 85 l.39 ; #1463. Matière de l'arme générique d'un Trait d'arme, lue par
   *  `armeDuTrait` : LDB 48 l.134 ; LRCC 23 l.245. */
  matiere: matiereDArmureSchema.optional(),
  /** Difficulté des Tests qui éliminent l'État que le Trait inflige (MDG 88 l.56 ; LDB 16 l.70) ; admise
   *  si la def la déclare. */
  difficulty: difficultySchema.optional(),
  /** Puissance dont la colonne tire les mutations du Trait sous la règle `corruption-tables-edoc` ; admise si la def
   *  déclare `mutationAtSpawn`. EDOC 084 l.7, l.12 ; TT 10 l.153 */
  align: chaosAlignSchema.optional(),
  profilDArme: ajustementsDArmeSchema.optional(),
  /** Forme racine de l'arme générique du Trait d'arme, lue au dessin par `armeDuTrait`. #5409 */
  shape: ref('apparence', undefined, RACINE_D_APPARENCE).optional(),
  natural: z.boolean().optional(),
  hidden: z.boolean().optional(),
  /** PROVENANCE de la valeur posée, quand elle ne vient pas du passage de l'entrée qui la porte : la
   *  `sourceRef` canonique (jugée par `folioLineAlign`), une seconde citation en `alsoIn`, ou la raison
   *  `maison`. Aucune lecture de jeu : `resoudreTrait` ne la transmet pas. */
  source: sourceRefSchema.optional(),
  alsoIn: z.array(secondarySourceRefSchema).optional(),
  maison: maisonSchema.optional(),
};

/**
 * La forme AUTHORÉE d'un Trait posé : ses champs, inférés de leur schéma, et les Traits qu'il confère, de
 * la même forme, partagée entre le bestiaire (`creatures.json`
 * `traits`/`optionals`), l'espèce jouable (`species.json` `traits`, #572 : Ogre `{id:'ogre'}`), le statbloc
 * de scène, l'invocation (`summon.addTraits`), l'octroi (`grantTrait.trait`) et le Trait CONFÉRÉ par une attaque
 * (`confere`). MÊME forme
 * partout — jamais recopiée. Le jeu n'en lit que l'instance RÉSOLUE (`TraitInstance`, `src/engine/statEntry.ts`),
 * rendue par `resoudreTrait`.
 */
export type TraitPose = z.infer<z.ZodObject<typeof champsDuTraitPose>> & { confere?: TraitPose[] };

/**
 * Le Trait posé. Son Indice (`value`) est une formule sans tirage, lue sur le profil du porteur au statbloc
 * (« Arme (BF +4) », MCLB 39 l.18) ou sur le lanceur à l'octroi (LDB 47 l.439).
 */
const poseDeTrait = (regime: RegimeDeCible): z.ZodType<TraitPose> => {
  const pose: z.ZodType<TraitPose> = marquerProduit(nommerChamps(z.strictObject({
    ...champsDuTraitPose,
    /** Traits conférés aux touches de ce Trait d'attaque (ZI 15 l.19 ; ZI 31 l.31) ; admis si la def
     *  déclare `attaque`. */
    confere: listeSansCle(z.array(z.lazy(() => pose))).optional(),
  }).check(raffinementDeCatalogue((lire) => refusDuTraitPose(lire, regime))), CHAMPS_DU_TRAIT_POSE), 'traitPose', 'pose', { value: formuleSansTirageSchema });
  return pose;
};

/** Le Trait posé d'un document du CATALOGUE : la Cible d'un Trait psy y est un Groupe. */
export const traitInstanceSchema = nommerNoeud(poseDeTrait('catalogue'), { label: 'Trait' });

/** Un Trait ajouté à une créature invoquée, son Indice accru au DR du jet. VDM 51 l.136 */
export const traitInvoqueSchema = nommerNoeud(nommerChamps((traitInstanceSchema as unknown as z.ZodObject).safeExtend({ indiceParDR: perSLSchema.optional() }), {
  ...metaDesChamps(traitInstanceSchema as unknown as z.ZodObject, { exigees: true }), indiceParDR: { label: 'Indice par DR' },
}), { label: 'Trait' }) as unknown as z.ZodType<TraitPose & { indiceParDR?: z.output<typeof perSLSchema> }>;

/** Refuse la fourchette d'un Trait qu'une op accorde, à lui ou à un Trait qu'il confère : l'op ne la tire pas
 *  (`traitsSansTirage`). #7587 */
export function refuserLaFourchette(t: TraitPose, ctx: z.RefinementCtx, chemin: readonly (string | number)[]): void {
  if (t.plage) ctx.addIssue({ code: 'custom', path: [...chemin, 'plage'], message: `Trait « ${t.id} » : une op accorde un Indice écrit, jamais une fourchette à tirer.` });
  t.confere?.forEach((c, i) => refuserLaFourchette(c, ctx, [...chemin, 'confere', i]));
}

/** La Compétence CHIFFRÉE d'un profil imprimé (statbloc du Bestiaire, octroi d'une note « swap ») : `value` est la valeur de
 *  Test imprimée, sa Spécialisation peut rester au choix que le spawn désigne (`competencesDesignees`,
 *  `noyau/monde/designationsDuProfil.ts`). #1463 */
export const competenceChiffreeAEmplacementSchema = refOuSpec('skill', { value: nommerNoeud(z.number(), { nom: 'valeur' }) }, 'specOuChoixFacultatifs');

/** Un octroi d'une note « swap » (`OptionalSwap['grant']`, `engine/statEntry.ts`) : un bonus sur une Caractéristique, ou une
 *  Compétence à la valeur de Test imprimée. */
const swapGrantSchema = z.union([caracteristiqueChiffreeSchema, competenceChiffreeAEmplacementSchema]);

/** Les Traits qu'une note « swap » ou un gabarit de créature retire au profil (`retires`, `noyau/monde/spawn.ts`).
 *  TT 03 l.485-487 ; MyEdO/game#6005 */
export const traitsRetiresSchema = z.array(idDe('trait', undefined, { nue: true }));

/** Le rang d'un Talent. LDB 10 l.313 */
export const rangDeTalentSchema = z.number().int().min(1);

/** Ce qu'une référence de Talent ajoute à sa désignation : son rang (« Maîtrise du combat 2 »), et le texte que prédit un
 *  Talent de Destinée. LDB 10 l.313 ; #1621 */
const chargeDuTalent = {
  times: nommerNoeud(rangDeTalentSchema.optional(), { nom: 'rang' }),
  prediction: nommerNoeud(z.string().min(1).optional(), { nom: 'prédiction', texte: { regime: 'designation' } }),
};

/** Le nœud `noeud` d'une référence de Talent, où seul un Talent qui prédit une mort (`destinee`) porte une `prediction`. */
const auSeulTalentQuiPredit = <S extends z.ZodType<{ id: string; prediction?: string }>>(noeud: S): S => affinerAvecCatalogues(noeud, (lire) => {
  const predit = lire.catalogue('talent').porteLeMarqueur('destinee');
  return (v, ctx) => {
    if (v.prediction !== undefined && !predit(v.id)) ctx.addIssue({ code: 'custom', path: ['prediction'], message: `« ${v.id} » ne prédit aucune mort : ce Talent ne porte pas de « prediction ».` });
  };
});

/** `TalentRef` (`schemas/catalogue/refFormatLivre.ts`) — le Talent désigné d'un statbloc de scène, d'une fiche de héros ou
 *  d'une note « swap ». */
export const talentRefSchema = auSeulTalentQuiPredit(refOuSpec('talent', chargeDuTalent));

/** Le Talent d'un profil du Bestiaire : sa Spécialisation désignée, ou laissée au choix que le spawn désigne
 *  (`talentsDesignes`, `noyau/monde/designationsDuProfil.ts`). LDB 09 l.40 ; #1621 */
export const talentDeProfilSchema = auSeulTalentQuiPredit(refOuSpec('talent', chargeDuTalent, 'specOuChoixFacultatifs'));

/** La note « swap » (`OptionalSwap`, `engine/statEntry.ts`, en dérive) d'un statbloc (Grand Loup ZI 08 l.33, Griffon ZI) : son
 *  `label` source VERBATIM et ses champs d'application. Composée par les `optionals` du Bestiaire (`defs/creatures/creatures.ts`)
 *  et par ceux d'une entité de scène (`defs-scenes/scene.ts`). */
export const optionalSwapSchema = nommerNoeud(nommerChamps(z.strictObject({
  note: z.literal('swap'),
  label: z.string(),
  remove: traitsRetiresSchema,
  /** Un ou plusieurs octrois (Vouivre ZI : 4 — 3 caractéristiques + 1 compétence). */
  grant: listeSansCle(z.array(swapGrantSchema)),
  /** Les Traits que la note pose à la place des retirés. TNP 23 l.31-33 */
  ajouteTraits: listeSansCle(z.array(traitInstanceSchema)).optional(),
  /** Les Talents facultatifs de la note. SYL 19 l.39 */
  ajouteTalents: listeSansCle(z.array(talentRefSchema)).optional(),
  size: sizeCategorySchema.optional(),
  blessures: z.number().optional(),
}), { note: { label: "note" }, label: { label: "libellé" }, remove: { label: "retirer" }, grant: { label: "ajouts" }, ajouteTraits: { label: "Traits posés" }, ajouteTalents: { label: "Talents posés" }, size: { label: "Taille" }, blessures: { label: "Blessures" } }), { label: 'remplacement de Traits' });

/** Le Trait posé du statbloc d'une SCÈNE : la Cible d'un Trait psy y est aussi un individu (`@id`,
 *  EDOC 078 l.31), dont `validateScene` juge l'existence. #3045 */
export const traitPoseDeSceneSchema = poseDeTrait('scene');

/** `NavalTraitRef` (`src/data/index.ts`) — Trait ou Amélioration de navire (MDG 54-58), + Indice éventuel, et le
 *  bateau embarqué d'une Embarcation de bord (`modele`, MDG 56 l.73-79). Son foyer est `naval-traits.json`, jamais `traits.json` : `traitInstanceSchema` ouvrirait les Traits de
 *  créature aux navires. */
export const navalTraitRefSchema = ref('navalTrait', { value: magnitude(), modele: nommerNoeud(ref('vehicle').optional(), { nom: 'modèle' }),
  endommagee: nommerNoeud(z.literal(true).optional(), { nom: 'endommagée' }) });

/** Le Trait d'un véhicule, et son Indice. EW 19 l.114 */
export const traitDeVehiculeSchema = ref('trait', { value: magnitude() });

/** Qualité MAJORÉE d'une munition (« Explosion +1 », « Tir de zone +3 ») : `majoration` s'ajoute à l'Indice de la même
 *  qualité de l'arme, exclusive de `value` ; négative, elle le réduit. Résolue par `weaponWithAmmo` (`engine/items/munitions.ts`). LDB 62 l.121 ;
 *  AA 62 l.64-65 ; VDM 21 l.95 ; #4346 */
const qualiteMajoreeRefSchema = ref('quality', { majoration: nommerNoeud(z.number().int().refine((n) => n !== 0, { message: 'une majoration change l’Indice' }), { nom: 'majoration' }) });

/** Qualité d'un objet du CATALOGUE (`TrappingData.qualities`) : la référence indicée, ou la qualité majorée d'une
 *  munition (admise sur la seule catégorie `ammunition`, `defs/objets/trappings.ts`). */
export const qualiteDObjetRefSchema = nommerNoeud(z.union([qualityRefSchema, qualiteMajoreeRefSchema]), { label: 'qualité' });
/** Les deux branches se lisent sans garde de clé (`q.value`, `q.arg`, `q.majoration`) : chacune déclare les clés de l'autre absentes. */
export type QualiteDObjetRef = (QualityRef & { majoration?: never }) | (z.infer<typeof qualiteMajoreeRefSchema> & { value?: never; arg?: never });

/** Ce que subit une arme maniée par une autre Spécialisation
 *  (`manieAussi`), sans Augmentation dans son Groupe (`GroupeDArme.sansAugmentation`) ou tirée sans équipe
 *  (`perteSansEquipe`). LDB 62 l.137 ; LDB 62 l.145 ; LDB 62 l.182-186 ; CRB 086 l.19 ; CRB 086 l.98 ; CRB 086 l.114-118 ;
 *  AA 78 l.15 ; ZI 44 l.53 */
export const consequenceDeManiementSchema = nommerChamps(z.strictObject({
  qualities: listeSansCle(z.array(qualityRefSchema)).optional(),
  removeQualities: refs('quality').optional(),
  removeType: z.literal('atout').optional(),
  dr: z.number().int().negative().optional(),
  damageBonus: z.number().int().optional(),
}), {
  qualities: { label: 'Atouts et Défauts', hint: 'Remplacent ceux de même id de l’arme' },
  removeQualities: { label: 'Atouts et Défauts ôtés', hint: 'Ôtés de l’arme et de son Groupe' },
  removeType: { label: 'Perd tous ses Atouts' },
  dr: { label: 'DR du Test', hint: 'Modificateur de DR du Test d’attaque' },
  damageBonus: { label: 'Dégâts', hint: 'Ajoutés aux Dégâts de l’arme, ôtés s’ils sont négatifs' },
});

/** Maniements alternatifs, keyés par les Groupes d'arme dont la Spécialisation manie
 *  aussi l'arme : `TrappingData.manieAussi`, `GroupeDArme.manieAussi`. AA 53 l.9 ; AA 54 l.5 ; AA 59 l.7 ;
 *  LDB 62 l.186-190 ; CRB 086 l.27 ; CRB 086 l.110 ; CRB 086 l.118 */
export const manieAussiSchema = recordDIds('weaponGroup', nommerChamps(z.strictObject({
  ...consequenceDeManiementSchema.shape,
  aPied: z.literal(true).optional(),
  mains: z.literal(1).optional(),
}), {
  ...metaDesChamps(consequenceDeManiementSchema, { exigees: true }),
  aPied: { label: 'À pied seulement', hint: 'Ouvert seulement quand le porteur n’est pas monté' },
  mains: { label: 'Tenue à une main', hint: 'L’arme y est tenue à une main' },
}), 'weapon');

/** Ce que gagne une arme contre une cible de l'un des Groupes `onlyGroups` : `TrappingData.contre`, `QualityData.contre`,
 *  repliés par `effectiveWeapon`. EER 010 l.539 ; EER 010 l.579 ; EER 093 l.33 */
export const contreSchema = nommerChamps(z.strictObject({
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }),
  ...consequenceDeManiementSchema.pick({ qualities: true, damageBonus: true }).shape,
}), {
  onlyGroups: { label: 'Groupes visés', hint: 'La cible appartient à l’un d’eux' },
  qualities: { label: 'Atouts et Défauts', hint: 'Remplacent ceux de même id de l’arme' },
  damageBonus: { label: 'Dégâts', hint: 'Ajoutés aux Dégâts de l’arme, ôtés s’ils sont négatifs' },
});

/** Ce qui se dit d'une arme du catalogue et de l'arme qu'en tire un profil. */
export const CHAMPS_DE_L_ARME = {
  hands: z.union([z.literal(1), z.literal(2)]).optional(),
  /** AA 78 l.33-35 */
  indirect: z.boolean().optional(),
};
export const META_DE_L_ARME = {
  hands: { label: 'Mains requises', hint: '1 ou 2 mains pour manier l’objet' },
  indirect: { label: 'Tir indirect', hint: 'Tir en arc qui vise une case' },
} satisfies MetaDesChamps<typeof CHAMPS_DE_L_ARME>;
/** Ce que l'arme oppose aux sorts et aux Atouts qui la jugent. */
export const CHAMPS_DE_LA_FACTURE = {
  /** LDB 62 l.276 */
  bladed: z.boolean().optional(),
  /** VDM 39 l.74, l.243 */
  typesDeDegats: refs('damageType', { min: 1 }).optional(),
  /** LDB 47 */
  organicProjectile: z.boolean().optional(),
};
export const META_DE_LA_FACTURE = {
  bladed: { label: 'Porte une lame (maison)', hint: 'Approximation maison : l’arme a une lame (condition de la Qualité Piège-lame)' },
  typesDeDegats: { label: 'Types de ses Dégâts (maison)', hint: 'Approximation maison : l’arme écrase, ou c’est une hache', texte: { regime: 'technique' } },
  organicProjectile: { label: 'Projectile organique (maison)', hint: 'Approximation maison : le projectile est organique (arrêté par le Bouclier anti-flèches)' },
} satisfies MetaDesChamps<typeof CHAMPS_DE_LA_FACTURE>;

/** LDB 73 */
export const weaponSchema = nommerChamps(z.strictObject({
  label: z.string(),
  type: genreDArmeSchema,
  damage: weaponDamageSpecSchema,
  reach: reachSchema.nullable().optional(),
  range: weaponRangeSpecSchema.nullable().optional(),
  qualities: listeSansCle(z.array(qualityRefSchema)),
  subType: ref('weaponGroup').optional(),
  weaponGroup: ref('weaponGroup').optional(),
  perteSansEquipe: consequenceDeManiementSchema.optional(),
  ...CHAMPS_DE_L_ARME,
  ...CHAMPS_DE_LA_FACTURE,
  /** LDB 48 l.134 ; LRCC 23 l.245 */
  matiere: matiereDArmureSchema.optional(),
}), {
  label: { label: 'Libellé' },
  type: { label: 'Type' },
  damage: { label: 'Dégâts' },
  reach: { label: 'Allonge' },
  range: { label: 'Portée' },
  qualities: { label: 'Qualités' },
  subType: { label: 'Sous-type' },
  weaponGroup: { label: 'Groupe d’armes' },
  perteSansEquipe: { label: 'Perte sans équipe' },
  ...META_DE_L_ARME,
  ...META_DE_LA_FACTURE,
  matiere: { label: 'Matière' },
});

/** Une somme : `count` pièces de `monnaie` (`Somme`, tirée par `sommeTiree`, `engine/possessionGrants.ts`). Dotation
 *  d'argent, valeur d'un objet doté, Richesse de départ d'un prétiré. LDB 58 */
export const sommeSchema = nommerNoeud(nommerChamps(z.strictObject({ monnaie: monnaieSchema, count: countSpecSchema }), { monnaie: { label: 'monnaie' }, count: { label: 'nombre de pièces' } }), { label: 'somme d’argent' });
export type Somme = z.infer<typeof sommeSchema>;

const idDObjetDeCatalogue = idDe('trapping');

/** Où naît un objet doté : dans un contenant, ou sur une bête, que la même liste nomme avant lui (`listeDeDotations`).
 *  LDB 06 l.238-252 ; LDB 08 l.1099 */
const placeDeDotationSchema = z.union([
  nommerNoeud(ref('trapping'), { label: 'dans un contenant' }),
  nommerNoeud(refTypee(enumNomme({ creature: 'Créature' })), { label: 'sur une bête' }),
], { error: messageDeFormes });

/** Objet du catalogue doté tel quel, sans emplacement : sa `spec` est la précision imprimée de la dotation, que le pool
 *  de son trapping (`specsSource`) ne juge pas. Membre d'un lot (`lotDeDotationSchema`). */
const objetDeCatalogueSansApparence = nommerNoeud(nommerChamps(marquerProduit(z.strictObject({
  id: idDObjetDeCatalogue,
  spec: specDesigneeSchema.optional(),
  count: countSpecSchema.optional(),
  qualities: listeSansCle(z.array(qualityRefSchema)).optional(),
  value: sommeSchema.optional(),
  place: placeDeDotationSchema.optional(),
}), 'dotationDObjet', 'objet', { id: idDObjetDeCatalogue }), {
  id: { label: 'identifiant' }, spec: { label: 'précision' }, count: { label: 'nombre' }, qualities: { label: 'qualités' }, value: { label: 'valeur' },
  place: { label: 'rangé', hint: 'Le contenant ou la bête, nommé plus haut dans la même liste, où l’objet se trouve au départ' },
}), { label: 'objet du catalogue' });

const avecApparenceDeDotation = <N extends z.ZodType<{ appearance?: { id: string } }>>(noeud: N): N =>
  avecApparenceDObjetDonne(noeud, (valeur) => valeur);

export const objetDeCatalogueSchema = nommerNoeud(nommerChamps(avecApparenceDeDotation(
  objetDeCatalogueSansApparence.extend({ appearance: ref('apparence').optional() }),
), { ...metaDesChamps(objetDeCatalogueSansApparence, { exigees: true }), appearance: { label: 'apparence' } }), { label: 'objet du catalogue' });

/** HCVM p.265 ; LDB 84 l.7 ; #4053. */
export const armureDecriteParLeTraitSchema = nommerNoeud(ref('trapping', {
  spec: nommerNoeud(objetDeCatalogueSchema.shape.spec, { nom: 'précision' }),
  decritLeTraitArmure: nommerNoeud(z.literal(true), { nom: 'Décrit le Trait Armure' }),
}, 'armor'), { label: 'pièce de l’armure décrite par le Trait' });

/** La classe de qualité d'un objet doté dont les Atouts, ou la rune qu'il porte gravée, sont au choix. LDB 60 l.7 ; LDB 60 l.11 ; DPG 20 l.476, l.769 */
const CLASSES_DE_RUNE = { rune: 'à rune', runeMaitresse: 'à rune maîtresse' } as const;
const classeDeRuneSchema = enumNomme(CLASSES_DE_RUNE);
export const classeDeQualiteSchema = enumNomme({ qualite: 'de qualité', haute: 'de Haute Qualité', ...CLASSES_DE_RUNE });
export type ClasseDeQualite = z.infer<typeof classeDeQualiteSchema>;
export type ClasseDeRune = z.infer<typeof classeDeRuneSchema>;
/** La classe `c` donne-t-elle une rune, et non des Atouts de Fabrication ? */
export const estClasseDeRune = (c: ClasseDeQualite): c is ClasseDeRune => c in CLASSES_DE_RUNE;

/** Le refus d'une dotation à rune dont aucune forme n'admet les objets `quoi`. */
const SANS_RUNE = (quoi: string) => `« ${quoi} » : aucune forme de rune n'admet cette dotation (« runique », artefacts.json).`;

/** Dotation d'un objet du catalogue : l'objet, et son emplacement « Atouts au choix » (`qualityChoice`), sa classe de
 *  qualité, ou son emplacement « spécialisation au choix » (`choix`), parmi le pool de la source que déclare son objet
 *  (`specsSource`), sans précision imprimée. LDB 60 ; CRB 018 l.1385 */
const formeDObjetDote = <S extends typeof objetDeCatalogueSansApparence.shape>(objet: z.ZodObject<S>, id = objet.shape.id) => {
  return marquerProduit(z.strictObject({ ...objet.shape, id, qualityChoice: classeDeQualiteSchema.optional(), choix: z.literal(true).optional() }).check(raffinementDeCatalogue((lire) => {
    const cat = lire.catalogueLu('trapping');
    return (valeur, ctx) => {
      const v = valeur as { id: string; spec?: string; choix?: true; qualityChoice?: ClasseDeQualite };
      if (v.qualityChoice && estClasseDeRune(v.qualityChoice) && !runesDeDotation(v.qualityChoice, [v.id], cat()).length) ctx.addIssue({ code: 'custom', path: ['qualityChoice'], message: SANS_RUNE(v.id) });
      if (!v.choix) return;
      if (v.spec !== undefined) ctx.addIssue({ code: 'custom', path: ['choix'], message: `« ${v.id} » : une spécialisation au choix ne porte pas de précision (« spec »).` });
      if (!entreeDe('trappings', v.id, cat())?.specsSource) ctx.addIssue({ code: 'custom', path: ['choix'], message: `« ${v.id} » : l'objet ne déclare aucune source de spécialisations (« specsSource ») où choisir.` });
    };
  })), 'dotationDObjet', 'objet', { id });
};

function dotationDObjet<S extends typeof objetDeCatalogueSansApparence.shape>(
  objet: z.ZodObject<S>,
  id = objet.shape.id,
  controler?: (forme: ReturnType<typeof formeDObjetDote<S>>) => ReturnType<typeof formeDObjetDote<S>>,
) {
  const forme = formeDObjetDote(objet, id);
  return nommerNoeud(nommerChamps(controler?.(forme) ?? forme, {
    ...metaDesChamps(objet, { exigees: true }), qualityChoice: { label: 'qualité au choix' }, choix: { label: 'spécialisation au choix' },
  }), { label: 'objet du catalogue' });
}
export const dotationDeCatalogueSchema = dotationDObjet(objetDeCatalogueSchema, undefined, avecApparenceDeDotation);

/** Dotation d'une MENTION : un bien imprimé que la fiche porte sous sa nature ; un immeuble désigne la sorte
 *  d'établissement dont il remplit la fonction (`sorte`), que le héros tient sur la carte (`poserLesBiensDuHeros`) ; une
 *  personne, la sorte de Contact qu'elle est (`contact`), que le héros a dès l'entrée en jeu (`poserLesContactsDeDepart`).
 *  #4053 ; MyEdO/game#5484 ; MyEdO/game#7628 */
export const dotationDeMentionSchema = nommerNoeud(nommerChamps(z.strictObject({
  label: z.string().min(1),
  nature: natureDeMentionSchema,
  sorte: ref('serviceDeLieu').optional(),
  contact: ref('contact').optional(),
  count: countSpecSchema.optional(),
}).superRefine((mention, ctx) => {
  if (mention.contact && mention.nature !== 'personne') ctx.addIssue({ code: 'custom', path: ['contact'], message: 'seule une mention de personne (nature « personne ») désigne une sorte de Contact.' });
  if (mention.sorte && mention.nature !== 'immeuble') ctx.addIssue({ code: 'custom', path: ['sorte'], message: 'seule une mention de lieu (nature « immeuble ») désigne une sorte d’établissement.' });
}), { label: { label: 'libellé' }, nature: { label: 'nature' }, sorte: { label: 'sorte d’établissement' }, contact: { label: 'sorte de Contact' }, count: { label: 'nombre' } }), { label: 'mention' });
export type DotationDeMention = z.infer<typeof dotationDeMentionSchema>;

/** Un objet hors catalogue que l'auteur ou le joueur écrit à un personnage : son texte et sa quantité. */
export const dotationDeTexteSchema = nommerNoeud(nommerChamps(z.strictObject({ texte: z.string(), count: countSpecSchema.optional() }), { texte: { label: "texte" }, count: { label: "nombre" } }), { label: 'ligne de texte' });

/** Un objet de l'inventaire d'auteur d'un personnage de scène : vrai s'il le porte, ou son port, le nombre d'exemplaires
 *  qu'il en tient, zéro pour celui de sa fiche que l'auteur lui retire, et la somme que l'objet tient (`ItemInstance.money`, celle de la Bourse) ; le nombre d'une munition
 *  compte ses unités. MyEdO/game#5816 */
export const objetDAuteurSchema = z.union([
  nommerNoeud(z.boolean(), { nom: 'porté', label: 'porté seulement' }),
  nommerChamps(z.strictObject({ porte: z.literal(true).optional(), count: z.number().int().nonnegative().optional(), money: moneySchema.optional() }), {
    porte: { label: 'porté' }, count: { label: 'nombre d’exemplaires' }, money: { label: 'somme tenue' },
  }, { label: 'avec nombre ou somme' }),
]);

/** Ce qu'un effet `givePossession` donne hors du sac : une bête du bestiaire ou un véhicule (SOCLE POSSESSIONS #615). */
const LIBELLES_DE_POSSESSION = { creature: 'Créature', vehicle: 'Véhicule' } as const;
export const typeDePossessionSchema = enumNomme(LIBELLES_DE_POSSESSION);
/** Ce qu'une dotation POSSÈDE hors du sac : une possession, ou un engin de siège servi en poste
 *  (AA 10 l.230-234). */
export const typeDeDotationDePossessionSchema = enumNomme({ ...LIBELLES_DE_POSSESSION, engin: 'Engin de siège' });
/** Dotation d'une POSSESSION : la référence typée, sa quantité et son libellé imprimé. */
export const dotationDePossessionSchema = nommerNoeud(refTypee(typeDeDotationDePossessionSchema, undefined, {
  count: nommerNoeud(countSpecSchema.optional(), { nom: 'nombre' }),
  label: nommerNoeud(z.string().optional(), { nom: 'libellé' }),
}), { label: 'possession' });
export type DotationDePossession = z.infer<typeof dotationDePossessionSchema>;
export type ObjetDeCatalogue = z.infer<typeof objetDeCatalogueSchema>;
type ObjetDeCreature = z.infer<typeof objetDeCatalogueSansApparence>;
type FormeSansMention<O = ObjetDeCatalogue> =
  | (O & { qualityChoice?: ClasseDeQualite; choix?: true })
  | DotationDePossession
  | Somme;
/** Plusieurs objets dotés gravés de la même rune au choix. DPG 20 l.608 ; DPG 34 l.119 */
type LotGrave = { lot: ObjetDeCreature[]; qualityChoice: ClasseDeRune };
type LotDeDotation = { lot: (ObjetDeCreature | DotationDePossession)[] };
type FormeDeCarriere = FormeDeDotation | JokerDObjetMagique | LotGrave;
type DotationSansMention = FormeSansMention | Parmi<1, FormeSansMention>;
type FormeDeDotation<O = ObjetDeCatalogue> = FormeSansMention<O> | JokerDeDotation | DotationDeMention;

/** Une arme au choix, de tout le catalogue ou du seul Groupe d'armes `groupe` ; `qualityChoice`, l'emplacement de son
 *  Atout au choix. LDB 62 ; LDB 60 */
const jokerDeDotationSchema = nommerNoeud(nommerChamps(z.strictObject({
  wildcard: z.literal('arme'),
  groupe: ref('weaponGroup', undefined, 'weapon').optional(),
  qualityChoice: z.literal('qualite').optional(),
}), { wildcard: { label: "choix libre" }, groupe: { label: "Groupe d’armes" }, qualityChoice: { label: 'qualité au choix' } }), { label: 'arme au choix' });
type JokerDeDotation = z.infer<typeof jokerDeDotationSchema>;

/** Un objet magique au choix, ou une arme magique (`objetsMagiquesChoisissables`). LDB 08 l.2500 ; ADE II 21 l.21 ; HEPG 26 l.17 */
const jokerDObjetMagiqueSchema = nommerNoeud(nommerChamps(z.strictObject({ wildcard: enumNomme({ objetMagique: 'un objet magique', armeMagique: 'une arme magique' }) }), { wildcard: { label: 'choix libre' } }), { label: 'objet magique au choix' });
type JokerDObjetMagique = z.infer<typeof jokerDObjetMagiqueSchema>;

/** Plusieurs objets ou possessions dotés ENSEMBLE, option d'un « 1 parmi » : ni emplacement, ni somme, ni mention. */
const lotDeDotationSchema = nommerNoeud(nommerChamps(z.strictObject({
  lot: listeSansCle(z.array(z.union([objetDeCatalogueSansApparence, dotationDePossessionSchema], { error: messageDeFormes })).min(2)),
}), { lot: { label: 'lot' } }), { label: 'lot' });

const lotGraveSchema: z.ZodType<LotGrave> = nommerNoeud(nommerChamps(z.strictObject({
  lot: listeSansCle(z.array(objetDeCatalogueSansApparence).min(2)),
  qualityChoice: classeDeRuneSchema,
}).check(raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu('trapping');
  return (valeur, ctx) => {
    const { lot, qualityChoice } = valeur as LotGrave;
    const ids = lot.map((o) => o.id);
    if (!runesDeDotation(qualityChoice, ids, cat()).length) ctx.addIssue({ code: 'custom', path: ['qualityChoice'], message: SANS_RUNE(ids.join(', ')) });
  };
})), { lot: { label: 'lot' }, qualityChoice: { label: 'rune au choix' } }), { label: 'lot gravé' });

/** Les formes d'une dotation et son « 1 parmi ». HCVM p.265 ; #4210. */
function formesDeDotation<F, O = never, D = never>(
  formes: readonly z.ZodType<F>[],
  enPlusDansOf: readonly z.ZodType<O>[] = [],
  formesDirectes: readonly z.ZodType<D>[] = [],
  formesAuChoix: readonly z.ZodType<F>[] = formes,
): z.ZodType<F | D | Parmi<1, F | O>> {
  const auChoix = nommerNoeud(parmi<F | O, 1>([...formesAuChoix, ...enPlusDansOf], z.literal(1)), { label: 'une parmi' });
  return z.union([auChoix, ...formes, ...formesDirectes], { error: messageDeFormes });
}

/** Ce que le contrôle des places lit d'une dotation, d'une branche ou d'un membre de lot. */
type DotationPlacee = { id?: string; type?: string; place?: { id: string; type?: string }; of?: readonly DotationPlacee[]; lot?: readonly DotationPlacee[] };

/** Une liste de dotations : la `place` d'un objet y est une bête, ou un contenant, qu'une dotation nomme avant lui. */
export const listeDeDotations = <N extends z.ZodType>(dotation: N) => z.array(dotation).check(raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu('trapping');
  return (liste, ctx) => {
    /** Les dotations que `d` nomme, sa place jugée parmi `avant`. */
    const nommees = (d: DotationPlacee, chemin: readonly PropertyKey[], avant: readonly DotationPlacee[]): DotationPlacee[] => {
      if (d.of) return d.of.flatMap((b, j) => nommees(b, [...chemin, 'of', j], avant));
      if (d.lot) return enSuite(d.lot, [...chemin, 'lot'], avant);
      const { place } = d;
      if (place && !avant.some((x) => x.id === place.id && x.type === place.type)) ctx.addIssue({ code: 'custom', path: [...chemin, 'place'], message: `« ${place.id} » : aucune dotation plus haut dans la liste ne la donne.` });
      else if (place && !place.type && !entreeDe('trappings', place.id, cat())?.container) ctx.addIssue({ code: 'custom', path: [...chemin, 'place'], message: `« ${place.id} » n'est pas un contenant (« container », trappings.json).` });
      return [d];
    };
    const enSuite = (dotations: readonly DotationPlacee[], chemin: readonly PropertyKey[], avant: readonly DotationPlacee[]): DotationPlacee[] =>
      dotations.reduce<DotationPlacee[]>((vues, d, i) => [...vues, ...nommees(d, [...chemin, i], [...avant, ...vues])], []);
    enSuite(liste as readonly DotationPlacee[], [], []);
  };
}));

/** Dotation sans mention, joker ni lot : `classes.json`. LDB 06 l.236 ; #4053 */
export const dotationSansMentionSchema: z.ZodType<DotationSansMention> = formesDeDotation<FormeSansMention>([dotationDeCatalogueSchema, dotationDePossessionSchema, sommeSchema]);
/** `TrappingRef` — dotation d'une carrière (`trappingRefSchema`) ou d'une créature (`possessionDeCreatureSchema`) : par id
 *  de catalogue (+ quantité, + Atouts ATTACHÉS `qualities` ou emplacement « Atouts au choix » `qualityChoice`, sa classe de qualité — LDB 60 l.7 ; LDB 60 l.11),
 *  dotation de POSSESSION (`dotationDePossessionSchema`,
 *  véhicule ou bête — SOCLE POSSESSIONS #615/#617 §9), somme d'argent (`sommeSchema`), mention par nature
 *  (`dotationDeMentionSchema`), « 1 parmi » (`pick`, `{ pick: 1, of }`, RÉCURSIF, EN MIROIR d'`advancementRefSchema`,
 *  dont une option peut aussi être un lot `{ lot }`), ou joker (`wildcard`) : d'arme (+ `groupe`, + `qualityChoice`) ou, d'une carrière seule, d'objet magique. Composé
 *  par `careerLevels`/`creatures` ; `classes` compose `dotationSansMentionSchema`, sans mention, joker ni lot. Sa `spec` est la PRÉCISION imprimée d'un
 *  objet, que le pool de son trapping (`specsSource`) ne juge pas ; seul l'objet donné (`objetDonneSpecialisableSchema`)
 *  y désigne une entrée de ce pool. */
export type TrappingRef = FormeDeCarriere | Parmi<1, FormeDeCarriere | LotDeDotation>;
/** Un échange de dotations : ce qu'il vise (des objets, les armes de Groupes, des bêtes), et ce que le joueur peut
 *  recevoir à la place, une arme et sa munition en lot. DPG 20 l.31-43 */
export const echangeDeDotationSchema = nommerChamps(z.strictObject({
  objets: refs('trapping', { min: 1 }).optional(),
  groupes: refs('weaponGroup', { min: 1 }).optional(),
  betes: refs('creature', { min: 1 }).optional(),
  contre: listeSansCle(z.array(z.union([objetDeCatalogueSansApparence, lotDeDotationSchema], { error: messageDeFormes })).min(1)),
}).refine((e) => e.objets || e.groupes || e.betes, { message: 'un échange vise des objets, des Groupes d’armes ou des bêtes.' }), {
  objets: { label: 'objets échangés' }, groupes: { label: 'Groupes d’armes échangés' }, betes: { label: 'bêtes échangées' }, contre: { label: 'contre' },
}, { label: 'échange de dotation' });
export type EchangeDeDotation = z.infer<typeof echangeDeDotationSchema>;

const formesDuCatalogue = [dotationDeMentionSchema, dotationDePossessionSchema, sommeSchema, jokerDeDotationSchema];
/** Dotation de `careerLevels.json`. */
export const trappingRefSchema: z.ZodType<TrappingRef> = formesDeDotation<FormeDeCarriere, LotDeDotation>(
  [dotationDeCatalogueSchema, ...formesDuCatalogue, jokerDObjetMagiqueSchema, lotGraveSchema], [lotDeDotationSchema],
);

const dotationDObjetDeCreature = dotationDObjet(objetDeCatalogueSansApparence);
const dotationDirecteDeCreature = dotationDObjet(objetDeCatalogueSansApparence, idDe('trapping', undefined, { portee: OBJETS_DU_PROJET }));

/** Les possessions d'une créature, et les formes `enPlus`. HCVM p.265 ; LDB 84 l.7 ; #4210. */
const possessionsDeCreature = <J = never>(...enPlus: readonly z.ZodType<J>[]) => formesDeDotation<FormeDeDotation<ObjetDeCreature> | J, LotDeDotation, z.infer<typeof armureDecriteParLeTraitSchema>>(
  [dotationDirecteDeCreature, ...formesDuCatalogue, ...enPlus],
  [lotDeDotationSchema], [armureDecriteParLeTraitSchema], [dotationDObjetDeCreature, ...formesDuCatalogue, ...enPlus],
).meta({
  retientBrancheDeLUnion: (branche: unknown, valeur: unknown) => {
    if (!estObjet(valeur)) return true;
    if ('type' in valeur) return branche === dotationDePossessionSchema;
    if ('decritLeTraitArmure' in valeur) return branche === armureDecriteParLeTraitSchema;
    return branche !== dotationDePossessionSchema && branche !== armureDecriteParLeTraitSchema;
  },
});
export const possessionDeCreatureSchema = possessionsDeCreature();
/** La dotation d'un gabarit : celle d'une créature, ou un objet magique que l'auteur de la pose choisit. WBM 15 l.17 */
export const dotationDeGabaritSchema = possessionsDeCreature(jokerDObjetMagiqueSchema);

