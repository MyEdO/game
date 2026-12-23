import { nommerChamps, metaDesChamps } from '../grammaire/meta';
/** EDOC 8 */
import { z } from 'zod';
import { document, tableTiree } from '../grammaire/document';
import {
  charKeySchema,
  difficultySchema,
  jourDuCalendrierSchema,
  maisonSchema,
  plageOuverteSchema,
  saisonSchema,
  sourceRefSchema,
} from '../grammaire/valeurs';
import { modDeContractionSchema } from '../grammaire/maladie';
import { temperatureSchema } from '../grammaire/temperature';
import { ecartsDeCouvertureDeclaree } from '../grammaire/couverture-table';
import { formatDice, type DiceSpec } from '../../../engine/dice';
import { listeCle } from '../grammaire/collection-cle';
import { ref, refs } from '../grammaire/ref';
import { creneauHoraireSchema, mecaniqueDe, REGIMES_DE_SCENE } from '../grammaire/mecanique';
import { provenanceDeValeurSchema } from '../grammaire/route';
import { estRegleAUneRangee } from '../../../engine/ruleRefs';
import { META_PROSE, proseAdressable, type ContexteProse } from '../grammaire/prose';

export const file = 'weather.json';
export const famille = 'config';

/** La prose d'un temps est adressée à son passage du livre. */
const PROSE: ContexteProse = { type: 'weather', exigeProse: false, porteurs: ['descRef'] };

const doc = document(
  'weather',
  famille,
  {
  seasons: listeCle(
    tableTiree(
      nommerChamps(z.strictObject({
        ...plageOuverteSchema.shape,
        weather: ref('weatherCondition'),
      }), { ...metaDesChamps(plageOuverteSchema, { exigees: true }), weather: { label: 'Météo' } }),
      {
        champs: {
          id: z.string(),
          label: z.string().min(1),
          /** Le jour où la saison s'ouvre (`periodeALaDate`). EDO 12 l.66-181 */
          debut: jourDuCalendrierSchema,
          provenanceDuDebut: provenanceDeValeurSchema,
          /** EDOC 08 l.92 */
          froide: z.literal(true).optional(),
          source: sourceRefSchema.optional(),
        },
        meta: {
          id: { label: 'Identifiant' },
          label: { label: 'Libellé' },
          debut: { label: 'Début' },
          provenanceDuDebut: { label: 'Provenance du début' },
          froide: { label: 'Saison froide' },
          source: { label: 'Source' },
        },
      },
    ),
    'id',
    { espace: {} },
  ),
  /** EDOC 8 l.82 */
  physicalTestChars: z.array(charKeySchema),
  conditions: listeCle(
    nommerChamps(proseAdressable(z.strictObject({
      id: z.string(),
      /** Le NOM de la météo à l'écran, et le seul (`weatherCondition(w).label`). `.min(1)` STRUCTUREL,
       *  patron de l'enveloppe (`grammaire/document.ts`) : tant que le nom venait du catalogue i18n, le
       *  non-vide était acquis par construction — la donnée reprend la garantie avec la charge. */
      label: z.string().min(1),
      /** La portée (m) où ce temps borne la vue (`VoileDeVue`) ; absente, il ne la réduit pas. EDOC 08 l.76, l.82 */
      visibiliteM: z.number().positive().optional(),
      /** Armes à distance INUTILES (blizzard). */
      rangedUseless: z.boolean().optional(),
      /** Poudre à canon exposée inutilisable (pluie diluvienne). */
      powderUseless: z.boolean().optional(),
      /** Pénalité à tous les Tests PHYSIQUES (caracs de `physicalTestChars`). */
      physicalTestMod: z.number().optional(),
      /** Mouvement plafonné à la marche (neige/blizzard). */
      movementWalkOnly: z.boolean().optional(),
      /** Animaux au Trait Nerveux effrayables par les éclairs (pluie diluvienne). */
      lightningNervous: z.boolean().optional(),
      /** La température du temps, dont l'Exposition se dérive (`severiteDExposition`). EDOC 08 l.90 ; LDB 18 l.328 */
      temperature: ref('temperature').optional(),
      /** Règle chiffrée à une rangée qui pénalise les attaques sous ce temps, sur le canal de sa rangée. LDB 14 l.76 ;
       *  EDOC 08 l.76, l.82 */
      attaque: ref('regle').optional(),
      /** Le créneau de la journée où tiennent ses pénalités en un lieu, une Étape les subissant à toute heure ; absent :
       *  tout le jour. Lustria 83 l.48 */
      creneau: creneauHoraireSchema().optional(),
      /** Ce qu'il ajoute aux Tests pour éviter une maladie : sur la cible, ou au DR. Lustria 83 l.52, l.56 */
      contraction: modDeContractionSchema.optional(),
      /** Les seules Activités de voyage qu'admet une Étape sous ce temps ; absent : toutes. Lustria 83 l.60 */
      activitesSeules: refs('activity', { min: 1 }).optional(),
      /** Ce qu'il déclenche à l'Étape, joué une fois pour les voyageurs après leurs Activités, avant la Rencontre. Lustria 83 l.56, l.60 */
      consequence: mecaniqueDe(REGIMES_DE_SCENE).flow.optional(),
      /** Test de Résistance de traversée (ou État) — DISTINCT de l'Exposition de fin d'Étape.
       *  `enjeu` = énoncé VERBATIM de la source (ce que l'échec coûte), rendu sous le titre d'étape. */
      resistanceTest: nommerChamps(z
        .strictObject({ difficulty: difficultySchema, onFail: z.enum(['extenue']), enjeu: z.string().optional() }), { difficulty: { label: 'Difficulté' }, onFail: { label: 'À l’échec' }, enjeu: { label: 'Enjeu' } })
        .optional(),
      source: sourceRefSchema.optional(),
      maison: maisonSchema.optional(),
    }), PROSE), {
      id: { label: 'Identifiant' },
      label: { label: 'Libellé' },
      ...META_PROSE,
      visibiliteM: { label: 'Visibilité (m)' },
      rangedUseless: { label: 'Tir inutilisable' },
      powderUseless: { label: 'Poudre inutilisable' },
      physicalTestMod: { label: 'Modificateur des Tests physiques' },
      movementWalkOnly: { label: 'Marche uniquement' },
      lightningNervous: { label: 'Nervosité face à la foudre' },
      temperature: { label: 'Température' },
      attaque: { label: 'Règle d’attaque' },
      creneau: { label: 'Créneau des pénalités', hint: 'Les heures où ce temps pénalise les Tests et les attaques, hors d’une Étape ; absent, tout le jour' },
      contraction: { label: 'Tests de contraction', hint: 'Ce que ce temps ajoute aux Tests pour éviter une maladie' },
      activitesSeules: { label: 'Seules Activités de voyage', hint: 'Les seules Activités qu’admet une Étape sous ce temps ; absent, toutes' },
      consequence: { label: 'Suite à l’Étape', hint: 'Jouée une fois pour les voyageurs, après leurs Activités et avant la Rencontre' },
      resistanceTest: { label: 'Test de résistance' },
      source: { label: 'Source' },
      maison: { label: 'Arbitrage maison' },
    }),
    'id',
    { espace: {} },
  ),
  /** MDG 13 l.203-225 ; EDOC 08 l.90 ; LDB 18 l.328 */
  temperatures: listeCle(
    temperatureSchema,
    'id',
    { espace: {} },
  ),
  },
  {
    seasons: { label: 'Tirage saisonnier', hint: 'Table de tirage de la météo, par saison' },
    physicalTestChars: {
      label: 'Caractéristiques physiques',
      hint: 'Liste MAISON des Caractéristiques réputées « physiques » (non définie par la source)',
    },
    conditions: { label: 'Conditions météo', hint: 'Effets par météo : visibilité, pénalités, température, Test de Résistance de traversée' },
    temperatures: { label: 'Températures', hint: 'Catalogue des températures, terre et mer, et de leur exigence de Test d’Exposition' },
  },
  {
    edit: { niche: { categories: { weather: 'seasons', weatherConditions: 'conditions', weatherTemperatures: 'temperatures' } } },
  },
  {
    // COUVERTURE du dé de chaque saison, sa borne haute DÉCLARÉE ouverte (`ecartsDeCouvertureDeclaree`) : les bornes
    //    étant éditables au Codex, le schéma vérifie qu'à chaque jet correspond une seule météo, la dernière
    //    au-delà de la dernière face. EDOC 08 l.230 ; LDB 40 l.89 ; MDG 15 l.235
    // SAISONS : chacune de `saisonSchema` a son entrée, que le calendrier date (`currentSeason`).
    // RÈGLE D'ATTAQUE : une règle chiffrée à une seule rangée, la ligne que `weatherAttackLine` (engine) émet.
    // Refus NOMINATIF dans chaque cas, aux deux portes (CI `schema-contract`, `validerMutation` du Compendium).
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        for (const [i, c] of ((v as { conditions?: { id: string; attaque?: { id: string } }[] }).conditions ?? []).entries()) {
          const regle = c.attaque?.id;
          if (regle !== undefined && !estRegleAUneRangee(regle)) {
            ctx.addIssue({
              code: 'custom',
              path: ['conditions', i, 'attaque'],
              message: `weather.json › « ${c.id} » : la règle d'attaque « ${regle} » doit être une règle chiffrée à une seule rangée (RANGEES_DE_REGLE).`,
            });
          }
        }

        const saisons = (v as { seasons: { id: string; die: DiceSpec; entries: { min: number | null; max: number | null; weather: { id: string } }[] }[] }).seasons;
        for (const id of saisonSchema.options) {
          if (!saisons.some((s) => s.id === id)) {
            ctx.addIssue({
              code: 'custom',
              path: ['seasons'],
              message: `weather.json : la saison « ${id} » manque ; le calendrier en date chacune (saisonSchema).`,
            });
          }
        }
        for (const [i, s] of saisons.entries()) {
          const ecarts = ecartsDeCouvertureDeclaree(s, 'ouverte', (r) => `« ${r.weather.id} » (${r.min}-${r.max})`);
          if (ecarts.length) {
            ctx.addIssue({
              code: 'custom',
              path: ['seasons', i, 'entries'],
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
