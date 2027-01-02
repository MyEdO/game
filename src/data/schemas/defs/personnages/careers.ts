/**
 * Schéma de `careers.json` — dérivé du contenu RÉEL et de `CareerData`
 * (`src/data/index.ts`). Ses places au Tableau des Classes et Carrières aléatoires vivent dans
 * `carrieres-aleatoires.json` (LDB 05 l.214).
 *
 * `id` = slug du libellé, cible de `Combatant.career`, `CareerLevelData.career` et des pré-tirés.
 * `labelF` (clé d'ENVELOPPE) est la forme féminine d'AFFICHAGE — le LDB n'imprime QUE le masculin
 * (fiches ch. 07-08), donc féminisation standard FR MAISON ; omise = forme épicène.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { idDe, ref, refs, specRef } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { levelsForCareer, premierNiveau } from '../../catalogue/porteurs';
import { DECLARABLE_PAR_UN_PORTEUR } from '../../grammaire/sousListes';
import { mutationALEntreeDeNiveauSchema, talentBorneSchema } from '../../grammaire/avancement';
import { couvertureDeCarriereSchema, statutSousConditionSchema } from '../../grammaire/campagne';
import { coeurSchema } from '../../grammaire/valeurs/enums';
import { seuilsDesDomainesSchema } from '../../grammaire/valeurs/incantation';
import { sceneFlowSchema } from '../../defs-scenes/effets';
import { passifsDe } from '../../grammaire/mecanique/declarationsRecursives';

export const file = 'careers.json';
/** Les champs qui bornent la substitution `aLaPlaceDe`, refusés sans elle. */
export const BORNES_DE_LA_SUBSTITUTION = ['especesALaPlaceDe', 'talentALaPlaceDe'] as const;
export const famille = 'entite';

const doc = document(
  'careers',
  famille,
  {
    /** Son nom sous sa tête, à l'écran où un joueur la choisit ; absent : son libellé y tient. MyEdO/game#6587 */
    nomCourt: z.string().min(1).optional(),
    /** Classe (`ClassData.id`). */
    class: ref('classe'),
    /** Ids de `groups.json` accordés au titulaire de cette carrière (`groupesDe`), en plus de ceux de
     *  sa Classe. Absent = la carrière n'ouvre aucun Groupe d'appartenance. */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    /** Races, et espèces du plan de bestiaire (`species.refChar`). AA 10 l.34 ; ADE I 40 l.11-23 ; ADE3 72 */
    races: z.array(z.union([idDe('race'), idDe('planDeBestiaire')], {
      error: (iss) => `race « ${String(iss.input)} » inconnue : ni race (races.json), ni espèce du plan de bestiaire (planDeBestiaire.json).`,
    })).optional(),
    /** MyEdO/game#5215 */
    factions: refs('faction').optional(),
    /** ADE I 40 l.11-23 ; MCLB 54 l.11 ; AA 24 l.23-28 ; VDM 14 l.11 */
    aLaPlaceDe: ref('career').optional(),
    /** MCLB 54 l.11 ; AA 24 l.23 ; ADE I 40 l.11 */
    especesALaPlaceDe: refs('species').optional(),
    /** AA 24 l.25 */
    talentALaPlaceDe: specRef('talent').optional(),
    /** CRB 071 l.289 ; VDM 15 l.92-98 */
    talentsBornes: z.array(talentBorneSchema).min(1).optional(),
    /** #7492 */
    prolonge: ref('career').optional(),
    /** ADE I 40 l.9 */
    gatedByRule: ref('regleOptionnelle').optional(),
    /** #1816 ; #6168 */
    coeur: coeurSchema.optional(),
    /** EDOC 095 l.13 */
    mutationALEntreeDeNiveau: mutationALEntreeDeNiveauSchema.optional(),
    /** LSS 50 l.29 */
    sansDevoirsDuPouvoir: ref('regleOptionnelle').optional(),
    /** DPG 20 l.231-237 */
    sansProtection: ref('regleOptionnelle').optional(),
    /** MSRC 61 l.177 */
    ascension: z.literal(true).optional(),
    /** Ce qui précède les Revenus que le héros tire de sa carrière, joué l'Activité acceptée (`pratiquer`, `noyau/interlude/pratique.ts`).
     *  Salzenmund 71 l.69 */
    avantLesRevenus: sceneFlowSchema.optional(),
    /** Ce qui suit les Revenus que le héros tire de sa carrière, joué le gain crédité (`toucherLesRevenus`).
     *  DSLF 099 l.23-41 */
    suiteDesRevenus: sceneFlowSchema.optional(),
    /** HEPG 35 l.23 */
    seuilsDesDomaines: seuilsDesDomainesSchema.optional(),
    /** HEPG 44 l.211 */
    statutSous: statutSousConditionSchema.optional(),
    /** DSLF 039 l.29, l.37-39 */
    couverture: couvertureDeCarriereSchema.optional(),
    /** HEPG 44 l.228 */
    passive: passifsDe().optional(),
    /** CRB 021 l.460 */
    mendicite: z.literal(true).optional(),
    /** DSLF 094 l.7 */
    enGeole: z.literal(true).optional(),
    /** LDB 59 l.50 */
    faitLeMarche: z.literal(true).optional(),
  },
  {
    nomCourt: { label: 'Nom sous sa tête', texte: { regime: 'designation' }, hint: 'Présent : le nom plus court qu’elle prend sous sa tête, à l’écran où un joueur la choisit' },
    class: { label: 'Classe', inverseCodex: true },
    grantGroups: { label: 'Groupes accordés' },
    races: { label: 'Races', hint: 'Présentes : seules ces races la tirent au second lancer ou la prennent à la place d’une carrière tirée au Tableau des Classes et Carrières aléatoires ; la carrière s’ouvre au choix de ces races et de celles dont le Tableau la porte. Absentes : au choix des seules races dont le Tableau la porte. Une espèce du plan de bestiaire la réserve aux animaux de cette espèce nés en Personnage' },
    factions: { label: 'Factions', hint: 'Présentes : seul un membre de ces factions prend la carrière, à la création comme en changeant de carrière' },
    aLaPlaceDe: { label: 'À la place de', hint: 'Présente : qui tire cette carrière au Tableau peut choisir celle-ci à la place' },
    especesALaPlaceDe: {
      label: 'Espèces de la substitution',
      hint: 'Présentes : seules ces espèces peuvent prendre cette carrière à la place de celle tirée (« À la place de ») ; elles bornent la substitution, pas la carrière',
    },
    talentALaPlaceDe: {
      label: 'Talent de la substitution',
      hint: 'Présent : prise à la place de la carrière tirée (« À la place de »), la carrière perd le bonus d’XP du tirage si son Talent de carrière est ce Talent à une spécialisation hors de cette liste',
    },
    talentsBornes: { label: 'Talents bornés', hint: 'Présents : de chacun, qui a pris la carrière n’apprend que ces Sorts, tant qu’aucune autre de ses carrières ne l’offre' },
    prolonge: { label: 'Prolonge', hint: 'La carrière dont celle-ci prend la suite : son premier niveau exige d’avoir achevé, dans celle-là, le niveau juste au-dessous' },
    gatedByRule: { label: 'Règle optionnelle requise', hint: 'Présente : la carrière n’est offerte que si cette règle optionnelle est active' },
    coeur: { label: 'Cœur de règles', hint: 'Le cœur de partie sous lequel la carrière est offerte, quand son livre ne le dit pas ; vide = celui de son livre' },
    mutationALEntreeDeNiveau: {
      label: 'Mutation à l’entrée d’un niveau',
      hint: 'Présente : chaque niveau de la carrière atteint pour la première fois ouvre un dé de cette chance ; s’il réussit, le porteur subit une mutation, sa table physique prise à la colonne nommée',
    },
    sansDevoirsDuPouvoir: { label: 'Dispense des devoirs du rang', hint: 'Présente : sous cette règle optionnelle, qui suit la carrière ne perd pas de niveau pour avoir négligé ses Revenus pendant un interlude' },
    sansProtection: { label: 'Ni armure ni bouclier', hint: 'Présent : sous cette règle optionnelle, qui a pris un jour cette carrière ne porte plus ni armure ni bouclier, même passé à une autre' },
    ascension: {
      label: 'Ascension vers le pouvoir',
      hint: 'Présente : monter à un niveau supérieur de la carrière exige une offrande au niveau courant, un recrutement dans sa compagnie ou un lieu qu’elle prend, sous la règle optionnelle « Ascension vers le pouvoir »',
    },
    avantLesRevenus: { label: 'Avant les Revenus', hint: 'Présent : ce que joue le héros avant de prendre ses Revenus de cette carrière, et qui pèse sur eux' },
    suiteDesRevenus: { label: 'Suite des Revenus', hint: 'Présent : ce que joue le héros après avoir pris ses Revenus de cette carrière' },
    seuilsDesDomaines: { label: 'Seuils d’un Domaine de plus', hint: 'Présents : ce que le dernier Domaine tenu exige avant un autre, à la place des seuils du Talent' },
    statutSous: { label: 'Statut sous condition', hint: 'Présent : tant que sa condition est vraie, le porteur est tenu pour de ce Statut, à la place de celui de son niveau' },
    couverture: { label: 'Couverture', hint: 'Présente : le métier honnête sous lequel passe le porteur, aux Tests sociaux et aux Événements d’intermède' },
    passive: { label: 'Effets continus', hint: 'Présents : ce que tient qui suit la carrière' },
    mendicite: { label: 'Vit de mendicité', hint: 'Présente : le Test de gain de cette carrière se passe en mendiant' },
    faitLeMarche: { label: 'Rompue aux achats', hint: 'Présente : ce que le groupe cherche à acheter se trouve plus aisément si l’un des siens tient cette carrière' },
    enGeole: { label: 'Pratiquée en prison', hint: 'Présente : un détenu peut prendre cette carrière, et trouver parmi ses codétenus un tuteur pour ses Compétences et ses Talents' },
  },
  {
    codex: { keys: ['careers'] },
    edit: { dataset: 'careers' },
  },
  {
    exiges: ['desc', 'source'],
    variantes: ['descRef', 'source'],
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree, (lire) => {
        const cat = lire.catalogueLu('careerLevel');
        return (v, ctx) => {
          const { id, prolonge } = v as { id: string; prolonge?: { id: string } };
          const premier = premierNiveau(id, cat())?.niveau;
          if (premier === undefined) return;
          const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: ['prolonge'], message: `careers.json : « ${id} » ${message}` });
          if (premier > 1 && !prolonge)
            refuser(`commence au niveau ${premier} sans \`prolonge\` — nomme la carrière dont elle prend la suite (« Prolonge »).`);
          else if (premier === 1 && prolonge)
            refuser(`commence au niveau 1 et porte \`prolonge\` — retire ce champ, ou fais-la commencer plus haut.`);
          else if (prolonge && !levelsForCareer(prolonge.id, cat()).some((n) => n.niveau === premier - 1))
            refuser(`commence au niveau ${premier} et prolonge « ${prolonge.id} », qui n’a pas de niveau ${premier - 1} — nomme une carrière qui le porte.`);
        };
      }).superRefine((v, ctx) => {
        const c = v as { id: string; aLaPlaceDe?: unknown; especesALaPlaceDe?: unknown; talentALaPlaceDe?: unknown };
        if (c.aLaPlaceDe !== undefined) return;
        for (const borne of BORNES_DE_LA_SUBSTITUTION)
          if (c[borne] !== undefined)
            ctx.addIssue({ code: 'custom', path: [borne], message: `careers.json : « ${c.id} » porte \`${borne}\` sans \`aLaPlaceDe\` — ce champ borne une substitution : renseigne la carrière tirée (« À la place de »).` });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;


export const exposition = doc.exposition;
