import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** EDOC 052 l.5-43 ; MDG 63 l.3-140 */
import { z } from 'zod';
import { document, tableTiree } from '../../grammaire/document';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import { idDeCoucheSchema } from '../../grammaire/valeurs/motifs';
import { idDIconeSchema } from '../../grammaire/valeurs/enums';
import { jourDuCalendrierSchema, plageOuverteSchema } from '../../grammaire/valeurs/plages';
import { circonstanceDuVentSchema, META_DE_LA_CIRCONSTANCE } from '../../grammaire/valeurs/circonstances';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { axeDuCielSchema, cielEcritSchema, META_DU_CIEL, saisonSchema, type AxeDuCiel } from '../../grammaire/valeurs/meteo';
import { integriteDuLieuSchema } from '../../grammaire/integrite';
import { modDeContractionSchema } from '../../grammaire/maladie';
import { temperatureSchema } from '../../grammaire/temperature';
import { ecartsDeCouvertureDeclaree } from '../../grammaire/couverture-table';
import { formatDice, type DiceSpec } from '../../../../engine/dice';
import { listeCle } from '../../grammaire/collection-cle';
import { idPropre, ref, refs } from '../../grammaire/ref';
import { creneauHoraireSchema } from '../../grammaire/mecanique/conditions';
import { mecaniqueDe, passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from '../../grammaire/mecanique/regimes';
import { provenanceDeValeurSchema } from '../../grammaire/route';
import { estRegleAUneRangee } from '../../../../engine/ruleRefs';
import {
  decalagesSchema,
  forceDeVentSchema,
  META_DE_LA_TEMPETE,
  META_DES_MODS,
  modsDuDegre,
  precipitationSchema,
  visibiliteSchema,
} from '../../grammaire/degresDuCiel';
import { META_PROSE, proseAdressable, type ContexteProse } from '../../grammaire/prose';

export const file = 'weather.json';
export const famille = 'config';

/** La prose d'un temps est adressée à son passage du livre. */
const PROSE: ContexteProse = { type: 'weather', exigeProse: false, porteurs: ['descRef'] };

/** Les axes que tire une table dont la première rangée est `premiere`, un dé chacun : le temps d'une Étape, ou les quatre d'un
 *  jour de mer. EDOC 052 l.7-14 ; MDG 63 l.5 */
const axesDeLaTable = (premiere: Partial<Record<AxeDuCiel, unknown>>): AxeDuCiel[] => axeDuCielSchema.options.filter((axe) => (axe === 'temps') === !!premiere.temps);

const doc = document(
  'weather',
  famille,
  {
  saisons: listeCle(
    tableTiree(
      nommerChamps(z.strictObject({
        ...plageOuverteSchema.shape,
        ...cielEcritSchema.shape,
      }), { ...metaDesChamps(plageOuverteSchema, { exigees: true }), ...META_DU_CIEL }),
      {
        champs: {
          id: z.string(),
          label: z.string().min(1),
          /** Le jour où la saison s'ouvre (`periodeALaDate`). EDO 84 l.57-203 */
          debut: jourDuCalendrierSchema.optional(),
          provenanceDuDebut: provenanceDeValeurSchema.optional(),
          /** Le lieu où le trajet tire sa météo à cette table (`saisonDeLaRoute`). LSS 35 l.9-13 ; MDG 63 l.5 */
          lieu: ref('milieu').optional(),
          /** EDOC 052 l.43 */
          froide: z.literal(true).optional(),
          /** Ce qui décale ses dés, au lieu de la latitude de la région : la saison du calendrier, puis, axe par axe, une mer
           *  plus chaude. MDG 63 l.5-7 */
          decalages: decalagesSchema.optional(),
          source: sourceRefSchema.optional(),
        },
        meta: {
          id: { label: 'Identifiant' },
          label: { label: 'Libellé' },
          debut: { label: 'Début' },
          provenanceDuDebut: { label: 'Provenance du début' },
          lieu: { label: 'Lieu', hint: 'Le milieu que porte la région de la route, ou la voie qu’elle suit, pour que le trajet y tire sa météo ; absent, la table vaut partout ailleurs' },
          froide: { label: 'Saison froide' },
          decalages: { label: 'Décalages', hint: 'Ce qui décale ses dés ; absents, la latitude de la région' },
          source: { label: 'Source' },
        },
      },
    ),
    'id',
    { espace: {} },
  ),
  /** EDOC 052 l.33 */
  physicalTestChars: z.array(charKeySchema),
  conditions: listeCle(
    nommerChamps(proseAdressable(z.strictObject({
      id: idPropre('weatherCondition'),
      /** Le NOM de la météo à l'écran, et le seul (`weatherCondition(w).label`). `.min(1)` STRUCTUREL,
       *  patron de l'enveloppe (`grammaire/document.ts`) : tant que le nom venait du catalogue i18n, le
       *  non-vide était acquis par construction — la donnée reprend la garantie avec la charge. */
      label: z.string().min(1),
      icon: idDIconeSchema,
      /** Ce que ce temps pose devant le paysage du voyage. */
      couche: idDeCoucheSchema.optional(),
      /** La portée (m) où ce temps borne la vue (`VoileDeVue`) ; absente, il ne la réduit pas. EDOC 052 l.29, l.33 */
      visibiliteM: z.number().positive().optional(),
      /** Une tempête, que le Sort qui les révèle nomme. HEPG 46 l.111 */
      tempete: z.literal(true).optional(),
      /** Brume ou vapeurs, que lit la Condition `dansLaBrume`. Lustria 83 l.48 */
      brume: z.literal(true).optional(),
      /** VDM 47 l.23 */
      circonstance: circonstanceDuVentSchema,
      /** Armes à distance INUTILES (blizzard). */
      rangedUseless: z.boolean().optional(),
      /** Poudre à canon exposée inutilisable (pluie diluvienne). */
      powderUseless: z.boolean().optional(),
      mods: modsDuDegre.optional(),
      /** Mouvement plafonné à la marche (neige/blizzard). */
      movementWalkOnly: z.boolean().optional(),
      /** Animaux au Trait Nerveux effrayables par les éclairs (pluie diluvienne). */
      lightningNervous: z.boolean().optional(),
      /** La température du temps, dont l'Exposition se dérive (`severiteDExposition`). EDOC 052 l.41 ; LDB 18 l.326 */
      temperature: ref('temperature').optional(),
      /** Règle chiffrée à une rangée qui pénalise les attaques sous ce temps, sur le canal de sa rangée. LDB 14 l.76 ;
       *  EDOC 052 l.29, l.33 */
      attaque: ref('regle').optional(),
      /** Le créneau de la journée où tiennent ses pénalités en un lieu, une Étape les subissant à toute heure ; absent :
       *  tout le jour. Lustria 83 l.48 */
      creneau: creneauHoraireSchema().optional(),
      /** Ce qu'il ajoute aux Tests pour éviter une maladie : sur la cible, ou au DR. Lustria 83 l.52, l.56 */
      contraction: modDeContractionSchema.optional(),
      /** Ce que joue l'ouverture de l'Étape sous ce temps, un Flow de la famille de scène (`etapeEpreuve`,
       *  `src/noyau/travelPostes.ts`). EDOC 052 l.37, l.78 ; LSS 35 l.65, l.75-77 */
      epreuve: mecaniqueDe(REGIMES_DE_SCENE).flow.optional(),
      /** L'énoncé VERBATIM de l'enjeu de l'épreuve, que nomme la clé `meteo` d'un Test (`texteDeLEnjeu`). */
      stake: z.string().optional(),
      /** Ce qu'il déclenche à l'Étape, joué une fois pour les voyageurs après leurs Activités, avant la Rencontre. Lustria 83 l.56, l.60 */
      consequence: mecaniqueDe(REGIMES_DE_SCENE).flow.optional(),
      /** Les passifs des voyageurs tant que l'Étape est ouverte sous ce temps (`passifsDuVoyage`). LSS 35 l.55 ; Lustria 83 l.52, l.56 */
      passive: passifsDe().optional(),
      /** Les tirages de la rencontre d'Étape sous ce temps, dont les voyageurs retiennent un. LSS 35 l.35 */
      rencontresTirees: z.number().int().min(2).optional(),
      /** Les Activités de voyage que ce temps ferme à l'Étape (`posteDuMoment`). LSS 35 l.35, l.45 ; LSS 36 l.39 */
      activitesFermees: refs('activity', { min: 1 }).optional(),
      /** Les seules Activités de voyage qu'admet une Étape sous ce temps ; absent : toutes. Lustria 83 l.60 */
      activitesSeules: refs('activity', { min: 1 }).optional(),
      /** L'Intégrité du lieu traversé sous ce temps, à l'ouverture de l'Étape. LSS 35 l.41, l.49, l.59, l.69, l.79 */
      integrite: integriteDuLieuSchema.optional(),
      source: sourceRefSchema.optional(),
      maison: maisonSchema.optional(),
    }), PROSE), {
      id: { label: 'Identifiant' },
      label: { label: 'Libellé' },
      ...META_PROSE,
      icon: { label: 'Icône' },
      couche: { label: 'Couche du paysage', hint: 'Ce que ce temps pose devant le paysage du voyage' },
      maison: { label: 'Arbitrage maison' },
      visibiliteM: { label: 'Visibilité (m)' },
      rangedUseless: { label: 'Tir inutilisable' },
      powderUseless: { label: 'Poudre inutilisable' },
      mods: META_DES_MODS,
      movementWalkOnly: { label: 'Marche uniquement' },
      lightningNervous: { label: 'Nervosité face à la foudre' },
      tempete: META_DE_LA_TEMPETE,
      brume: { label: 'Brume ou vapeurs', hint: 'Ce que voilent les airs de ce temps' },
      circonstance: META_DE_LA_CIRCONSTANCE,
      temperature: { label: 'Température' },
      attaque: { label: 'Règle d’attaque' },
      creneau: { label: 'Créneau des pénalités', hint: 'Les heures où ce temps pénalise les Tests et les attaques, hors d’une Étape ; absent, tout le jour' },
      contraction: { label: 'Tests de contraction', hint: 'Ce que ce temps ajoute aux Tests pour éviter une maladie' },
      epreuve: { label: 'Épreuve de traversée', hint: 'Ce que le groupe joue à l’ouverture de l’Étape sous ce temps' },
      stake: { label: 'Enjeu de l’épreuve' },
      consequence: { label: 'Suite à l’Étape', hint: 'Jouée une fois pour les voyageurs, après leurs Activités et avant la Rencontre' },
      passive: { label: 'Effets passifs', hint: 'Ce que subit chaque voyageur jusqu’à l’Étape suivante' },
      rencontresTirees: { label: 'Rencontres tirées', hint: 'Combien de rencontres se tirent à l’Étape, le groupe retenant la sienne ; absent : une seule' },
      activitesFermees: { label: 'Activités fermées', hint: 'Les Activités de voyage qu’on ne peut pas tenir à l’Étape sous ce temps' },
      activitesSeules: { label: 'Seules Activités de voyage', hint: 'Les seules Activités qu’admet une Étape sous ce temps ; absent, toutes' },
      integrite: { label: 'Intégrité', hint: 'La règle et le score du lieu traversé ; absente : rien n’y tombe' },
      source: { label: 'Source' },
    }),
    'id',
    { espace: {} },
  ),
  /** MDG 63 l.24-41 */
  precipitations: listeCle(
    precipitationSchema,
    'id',
    { espace: {} },
  ),
  /** De la plus claire à la plus bouchée (`cielAlentour`). MDG 63 l.67-83 */
  visibilites: listeCle(
    visibiliteSchema,
    'id',
    { espace: {} },
  ),
  /** De la plus faible à la plus forte. MDG 63 l.85-122 ; MDG 56 l.53-71 */
  vents: listeCle(
    forceDeVentSchema,
    'id',
    { espace: {} },
  ),
  /** MDG 63 l.43-65 ; EDOC 052 l.41 ; LDB 18 l.326 */
  temperatures: listeCle(
    temperatureSchema,
    'id',
    { espace: {} },
  ),
  },
  {
    saisons: { label: 'Tables de météo', hint: 'Ce que tire une Étape à sa saison ou en son lieu, et un jour de mer, un dé par axe' },
    physicalTestChars: {
      label: 'Caractéristiques physiques',
      hint: 'Liste MAISON des Caractéristiques réputées « physiques » (non définie par la source)',
    },
    conditions: { label: 'Conditions météo', hint: 'Effets par météo : visibilité, pénalités, température, épreuve de traversée' },
    precipitations: { label: 'Précipitations', hint: 'Les degrés de précipitations et ce qu’ils ajoutent aux Tests sur un pont' },
    visibilites: { label: 'Visibilités', hint: 'Les degrés de visibilité, leur pénalité et la portée où elle commence' },
    vents: { label: 'Forces de vent', hint: 'Du calme plat à la violente tempête, et leur effet sur un navire par vent relatif' },
    temperatures: { label: 'Températures', hint: 'Catalogue des températures, terre et mer, et de leur exigence de Test d’Exposition' },
  },
  {
    edit: { niche: { categories: { weather: 'saisons', weatherConditions: 'conditions', weatherTemperatures: 'temperatures', precipitations: 'precipitations', visibilites: 'visibilites', vents: 'vents' } } },
  },
  {
    // COUVERTURE du dé de chaque saison, sa borne haute DÉCLARÉE ouverte (`ecartsDeCouvertureDeclaree`) : les bornes
    //    étant éditables au Codex, le schéma vérifie qu'à chaque jet correspond une seule météo, la dernière
    //    au-delà de la dernière face. EDOC 054 l.51 ; LDB 40 l.86 ; MDG 79 l.95
    // SAISONS : chacune de `saisonSchema` a son entrée, que le calendrier date (`currentSeason`) ; une autre n'est datée que si elle suit l'année.
    // AXES : chaque rangée porte ceux de sa table (`axesDeLaTable`), et eux seuls ; sans `temps`, la table a un lieu.
    // RÈGLE D'ATTAQUE : une règle chiffrée à une seule rangée, la ligne que `ligneDAttaqueDuCiel` (engine) émet.
    // Refus NOMINATIF dans chaque cas, aux deux portes (CI `schema-contract`, `validerMutation` du Compendium).
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const { conditions = [], vents = [] } = v as Partial<Record<'conditions' | 'vents', { id: string; attaque?: { id: string } }[]>>;
        for (const [volet, i, c] of [...conditions.map((c, i) => ['conditions', i, c] as const), ...vents.map((c, i) => ['vents', i, c] as const)]) {
          const regle = c.attaque?.id;
          if (regle !== undefined && !estRegleAUneRangee(regle)) {
            ctx.addIssue({
              code: 'custom',
              path: [volet, i, 'attaque'],
              message: `weather.json › « ${c.id} » : la règle d'attaque « ${regle} » doit être une règle chiffrée à une seule rangée (RANGEES_DE_REGLE).`,
            });
          }
        }

        const saisons = (v as { saisons: { id: string; debut?: unknown; provenanceDuDebut?: unknown; lieu?: unknown; die: DiceSpec; entries: ({ min: number | null; max: number | null } & Partial<Record<AxeDuCiel, unknown>>)[] }[] }).saisons;
        for (const id of saisonSchema.options) {
          if (!saisons.some((s) => s.id === id && s.debut)) {
            ctx.addIssue({
              code: 'custom',
              path: ['saisons'],
              message: `weather.json : la saison « ${id} » manque ou n'a pas de début ; le calendrier en date chacune (saisonSchema).`,
            });
          }
        }
        for (const [i, s] of saisons.entries()) {
          if (!s.debut !== !s.provenanceDuDebut) {
            ctx.addIssue({
              code: 'custom',
              path: ['saisons', i, 'provenanceDuDebut'],
              message: `weather.json › saison « ${s.id} » : un début et sa provenance vont ensemble.`,
            });
          }
          const axes = axesDeLaTable(s.entries[0] ?? {});
          if (!axes.includes('temps') && !s.lieu) {
            ctx.addIssue({
              code: 'custom',
              path: ['saisons', i, 'lieu'],
              message: `weather.json › table « ${s.id} » : une table qui tire ${axes.join(', ')} nomme son lieu.`,
            });
          }
          for (const [j, r] of s.entries.entries()) {
            if (axeDuCielSchema.options.some((axe) => axes.includes(axe) !== (r[axe] !== undefined))) {
              ctx.addIssue({
                code: 'custom',
                path: ['saisons', i, 'entries', j],
                message: `weather.json › table « ${s.id} » : la rangée ${r.min}-${r.max} porte exactement ${axes.join(', ')}.`,
              });
            }
          }
          const ecarts = ecartsDeCouvertureDeclaree(s, 'ouverte', (r) => `${r.min}-${r.max}`);
          if (ecarts.length) {
            ctx.addIssue({
              code: 'custom',
              path: ['saisons', i, 'entries'],
              message: `weather.json › saison « ${s.id} » : le ${formatDice(s.die)} n'est pas couvert EXACTEMENT une fois — ${ecarts.join(' ; ')}.`,
            });
          }
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
