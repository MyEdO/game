/**
 * Schéma de `factions.json` — les factions du monde (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.4) :
 * ce qu'une faction pense d'une autre (`relations`, lues dans un seul sens), désignées par `ref('faction')`, et les Groupes
 * qu'elle accorde à ses membres (`grantGroups`, `groupesDe`, MyEdO/game#5513), les Signes secrets de son recrutement (`signes`, MyEdO/game#7781), son emblème (`embleme`, MyEdO/game#5638) et sa
 * couleur d'affichage (`couleur`, MyEdO/game#5490) ; les espèces et le nombre de membres qu'admet une compagnie de la
 * faction (`races`, `effectifMax`, `refusDeLaBande`, MyEdO/game#5215), la bourse dont elle part (`richesseDeDepartPct`, MyEdO/game#5215), les Talents de ses membres (`atouts`, MyEdO/game#5215), les raretés qu'un marchand lui sort en plus (`raretesEnPlus`, MyEdO/game#5215), ceux qu'aucun ne lui vend (`nAchetePas`, MyEdO/game#5215), le sexe et la tenue de ses membres (`sex`,
 * `tenues`).
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { listeCle } from '../../grammaire/collection-cle';
import { finsDeCaptiviteSchema } from '../../grammaire/captivite';
import { variante } from '../../grammaire/meta';
import { accueilSchema, relationSchema } from '../../grammaire/faction';
import {
  recordDIds,
  ref,
  refs,
  refOuSpec,
  specDe,
} from '../../grammaire/ref';
import { talentRefSchema } from '../../grammaire/reference';
import { DECLARABLE_PAR_UN_PORTEUR } from '../../grammaire/sousListes';
import { couleurHexSchema, couleursSchema, sexeSchema } from '../../grammaire/valeurs/apparence';
import { themesPesesSchema } from '../../grammaire/gouvernement';
import { emblemeSchema } from '../../grammaire/valeurs/objets';
import { nommerChamps } from '../../grammaire/meta';
import { enumNomme } from '../../grammaire/valeurs/enums';

export const file = 'factions.json';
export const famille = 'entite';

const atoutSchema = nommerChamps(z.strictObject({
  talents: z.array(talentRefSchema).min(1).readonly(), chef: z.literal(true).optional(), plans: refs('planDeCarriere', { min: 1 }).optional(), effet: z.string().min(1),
}), { talents: { label: 'Talents' }, chef: { label: 'au chef seul' }, plans: { label: 'aux seuls métiers', hint: 'Plans de carrière titrés ; vide, à tous' }, effet: { label: 'effet', hint: 'Ce que l’atout change au jeu, dit au joueur qui choisit sa faction', texte: { regime: 'narration' } } });

const doc = document(
  'factions',
  famille,
  {
    relations: listeCle(relationSchema, { nom: 'faction', de: (r) => r.faction?.id }).optional(),
    /** Ids de `groups.json` accordés à tout membre de cette faction (`groupesDe`). Absent = la faction n'ouvre aucun
     *  Groupe d'appartenance. */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    /** L'accueil des lieux que tient la faction : seuls les membres de `groupes` y entreprennent des Activités d'interlude
     *  et y subissent un Événement (`accueilliAuLieu`). LSS 40 l.7-9 */
    accueil: accueilSchema.optional(),
    /** La faction fait la loi (le Guet, les patrouilles, l'armée) : la table lue à 1 pour chaque criminel que ses compagnies
     *  battent (`noyau/justiceDuTour.ts`). DSLF 083 ; DSLF 085 l.5 */
    justice: ref('table', undefined, 'parValeur').optional(),
    /** La table des délits que tire une compagnie de la faction qui sévit (`noyau/justiceDuTour.ts`) ; absente : ses membres ne
     *  relèvent pas de la justice. DSLF 091 */
    delits: ref('table', undefined, 'tiree').optional(),
    /** Ce que la faction fait de ses prisonniers au bout du temps qu'elle attend leur rançon (`noyau/captifs.ts`) : les enrôler, les
     *  vendre sans demander rançon, ou les renvoyer ; ou les Activités `voies` qui finissent leur captivité, au choix de qui les garde, à la place de l'enrôlement et de la justice, la première menée
     *  par l'IA, sauf si elle les `renvoie` ; absente : elle n'en fait pas, et n'en est pas faite. DSLF 086 l.11 ; Lustria 39 l.49 ; MyEdO/game#7707 ; MyEdO/game#8019 ; MyEdO/game#5215 */
    captifs: z.union([
      variante('Un seul sort', enumNomme({ rancon: 'Les renvoyer', enrolement: 'Les enrôler', vente: 'Les vendre' })),
      variante('Des Activités au choix', finsDeCaptiviteSchema),
    ]).optional(),
    /** Les Activités par où une compagnie de la faction se sert de son coffre (`noyau/affairesDuCoffre.ts`) ; absentes : elle ne fait que le vendre. MyEdO/game#5215 */
    usages: refs('activity', { min: 1 }).optional(),
    /** La faction met à sac les lieux qu'elle prend de force (`noyau/priseDuLieu.ts`). EER 068 l.51 ; MyEdO/game#7713 */
    sac: z.literal(true).optional(),
    /** Les accords que la faction passe (`noyau/accords.ts`) ; absente : elle ne traite avec personne. LDB 54 l.84-86 ; MSR 80 l.73 ; MyEdO/game#7712 */
    traite: enumNomme({ accords: 'Tout, sauf un mariage', mariages: 'Tout, mariages compris' }).optional(),
    /** La langue de la faction (Spécialisation de Langue), qu'il faut comprendre pour traiter avec elle (`seComprennent`) ; absente : celle de tout le monde. Lustria 54 l.79-91 */
    langue: specDe('skill', 'langue').optional(),
    /** La faction ne prend ni ne verse d'argent : nul présent, nul accord dont le dû se paie en pièces (`noyau/accords.ts`). Lustria 55 l.9 ; Lustria 56 l.87 */
    sansArgent: z.literal(true).optional(),
    /** Ce dont se soucie la faction quand elle bâtit aux lieux qu'elle tient (`noyau/chantierDuLieu.ts`). MyEdO/game#6075 */
    penchants: themesPesesSchema.optional(),
    /** Les Signes secrets par lesquels la faction recrute : son affiche n'est lue que de qui les connaît (`litSesSignes`) ;
     *  absents : elle recrute au grand jour. LDB 09 l.496-514 */
    signes: refOuSpec('skill').optional(),
    /** L'emblème de la faction (`emblemeDe`), porté par ses membres et montré sur la carte. MyEdO/game#5638 */
    embleme: emblemeSchema.optional(),
    /** La couleur d'affichage de la faction sur la carte : la zone d'une région qu'elle tient (`decorDuPlan`), l'écu de ses
     *  lieux et le pion de ses compagnies (`teintesDesFactions`). MyEdO/game#5490 ; MyEdO/game#7563 */
    couleur: couleurHexSchema.optional(),
    /** Le champ de l'écu de la faction (`Blason`) ; absent, sa `couleur`. MyEdO/game#5215 */
    champDeLEcu: couleurHexSchema.optional(),
    /** Ids de `races.json` admis dans une compagnie de la faction (`admetLEspece`). Absent = toutes. MyEdO/game#5215 */
    races: refs('race').optional(),
    /** Le nombre de membres vivants d'une compagnie de la faction, réserve comprise (`refusDeLaBande`). Absent = sans
     *  borne. MyEdO/game#5215 */
    effectifMax: z.number().int().positive().optional(),
    /** La variation signée, en pour cent, de la richesse de départ d'une compagnie de la faction (`richesseDeDepartDe`).
     *  Absente = la richesse que le jeu déclare. MyEdO/game#5215 */
    richesseDeDepartPct: z.number().int().optional(),
    /** Les Talents que la faction donne à ses membres (`atoutsDeLaFaction`, `noyau/transitionDuJeu.ts`) : à tous, au seul `chef` de leur bande, ou à ceux des
     *  métiers `plans`. MyEdO/game#5215 */
    atouts: z.array(atoutSchema).min(1).readonly().optional(),
    /** Les raretés de plus qu'un marchand expose à une compagnie de la faction (`raretesTirees`). MyEdO/game#5215 */
    raretesEnPlus: z.int().min(1).optional(),
    /** Les objets qu'aucun marchand ne montre à une compagnie de la faction (`lignesDAchat`). MyEdO/game#5215 */
    nAchetePas: refs('trapping', { min: 1 }).optional(),
    /** Le sexe des membres que la faction engage (`admetLeSexe`). Absent = au choix. MyEdO/game#5215 */
    sex: sexeSchema.optional(),
    /** Par carrière, la tenue de la garde-robe que portent les membres de la faction (`porteeDuCombattant`) ; absente, celle
     *  de la carrière. MyEdO/game#5215 */
    tenues: recordDIds('career', ref('gardeRobe', undefined, 'tenue')).optional(),
    /** Les couleurs que portent les membres de la faction, par emplacement de palette, par-dessus celles de leur tenue. */
    livree: couleursSchema.optional(),
  },
  {
    relations: { label: 'Relations', inverseCodex: true, hint: 'Ce que la faction pense d’autres factions ; une faction absente est neutre' },
    grantGroups: { label: 'Groupes accordés', hint: 'Groupes d’appartenance accordés à tout membre de cette faction' },
    accueil: { label: 'Accueil', hint: 'Les Groupes à qui les lieux de la faction laissent leurs Activités et leurs Événements d’interlude ; absent, tous' },
    justice: { label: 'Fait la loi', hint: 'La table jouée pour chaque criminel que ses compagnies battent' },
    delits: { label: 'Délits', hint: 'La table que tire sa compagnie quand elle sévit ; vide, la faction ne relève pas de la justice' },
    captifs: { label: 'Prisonniers', hint: 'Ce qu’elle fait de ceux que nul ne rachète ; vide, elle ne prend personne et nul ne la prend' },
    usages: { label: 'Usages de la réserve', hint: 'Les Activités par où sa compagnie se sert de ce qu’elle a mis en réserve', texte: { regime: 'technique' } },
    sac: { label: 'Met à sac', hint: 'Un lieu qu’elle prend de force est pillé' },
    traite: { label: 'Traite', hint: 'Les accords qu’elle passe avec d’autres ; vide, elle ne traite avec personne' },
    langue: { label: 'Langue', hint: 'Celle qu’il faut comprendre pour traiter avec elle ; vide, la langue de tout le monde' },
    sansArgent: { label: 'Refuse l’argent', hint: 'Ni présent, ni accord dont le dû se paie en pièces' },
    penchants: { label: 'Ce dont elle se soucie', hint: 'Ce qu’elle bâtit d’abord aux lieux qu’elle tient' },
    signes: { label: 'Signes secrets', hint: 'La Compétence sans laquelle nul ne lit ses annonces de recrutement ; vide, elle recrute au grand jour' },
    embleme: { label: 'Emblème', hint: 'Emblème de la garde-robe que portent les membres de la faction' },
    couleur: { label: 'Couleur d’affichage', hint: 'Teinte `#rrggbb` de la faction sur la carte : la zone de ses régions, l’écu de ses lieux et le pion de ses compagnies ; vide, l’écu et le pion prennent une teinte du kit' },
    champDeLEcu: { label: 'Champ de l’écu', hint: 'Teinte `#rrggbb` du fond de l’écu de la faction, sous son emblème ; vide, sa couleur d’affichage' },
    races: { label: 'Espèces admises', hint: 'Peuples qui entrent dans une compagnie de la faction ; absent, tous y entrent' },
    effectifMax: { label: 'Effectif maximal', hint: 'Membres vivants d’une compagnie de la faction, réserve comprise ; absent, sans borne' },
    richesseDeDepartPct: { label: 'Richesse de départ (%)', hint: 'Variation de la bourse que reçoit une compagnie de la faction qui se fonde ; vide, aucune' },
    atouts: { label: 'Atouts', hint: 'Les Talents que la faction donne à ses membres, sans PX' },
    raretesEnPlus: { label: 'Raretés en plus', hint: 'Objets rares de plus à l’étal d’un marchand qui en expose' },
    nAchetePas: { label: 'N’achète pas', hint: 'Les objets qu’aucun marchand ne vend à une compagnie de la faction' },
    sex: { label: 'Sexe des membres', hint: 'Sexe des héros que la faction engage ; absent, au choix' },
    tenues: { label: 'Tenues', hint: 'Par carrière, la tenue de la garde-robe des membres de la faction ; absente, celle de la carrière' },
    livree: { label: 'Livrée', hint: 'Les couleurs du nuancier que portent ses membres, par emplacement de palette, au lieu de celles de leur tenue' },
  },
  {
    codex: { keys: ['factions'] },
    edit: { dataset: 'factions' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
