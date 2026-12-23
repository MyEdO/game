import { nommerChamps, metaDesChamps } from '../grammaire/meta';
/** EDOC 8 */
import { z } from 'zod';
import { document, tableTiree } from '../grammaire/document';
import {
  charKeySchema,
  jourDuCalendrierSchema,
  plageOuverteSchema,
  saisonSchema,
  sourceRefSchema,
} from '../grammaire/valeurs';
import { temperatureSchema } from '../grammaire/temperature';
import { ecartsDeCouvertureDeclaree } from '../grammaire/couverture-table';
import { formatDice, type DiceSpec } from '../../../engine/dice';
import { listeCle } from '../grammaire/collection-cle';
import { ref } from '../grammaire/ref';
import { mecaniqueDe, REGIMES_DE_SCENE } from '../grammaire/mecanique';
import { provenanceDeValeurSchema } from '../grammaire/route';
import { estRegleAUneRangee } from '../../../engine/ruleRefs';

export const file = 'weather.json';
export const famille = 'config';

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
          debut: jourDuCalendrierSchema.optional(),
          provenanceDuDebut: provenanceDeValeurSchema.optional(),
          /** Le lieu où l'Étape tire sa météo à cette table (`saisonDuProfil`). LSS 35 l.9-13 */
          lieu: ref('milieu').optional(),
          /** EDOC 08 l.92 */
          froide: z.literal(true).optional(),
          source: sourceRefSchema.optional(),
        },
        meta: {
          id: { label: 'Identifiant' },
          label: { label: 'Libellé' },
          debut: { label: 'Début' },
          provenanceDuDebut: { label: 'Provenance du début' },
          lieu: { label: 'Lieu', hint: 'Le milieu que porte la région de la route pour que l’Étape tire sa météo à cette table ; absent, la table vaut partout ailleurs' },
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
    nommerChamps(z.strictObject({
      id: z.string(),
      /** Le NOM de la météo à l'écran, et le seul (`weatherCondition(w).label`). `.min(1)` STRUCTUREL,
       *  patron de l'enveloppe (`grammaire/document.ts`) : tant que le nom venait du catalogue i18n, le
       *  non-vide était acquis par construction — la donnée reprend la garantie avec la charge. */
      label: z.string().min(1),
      /** Description VERBATIM (Markdown) de la source — rendue par `<Prose>` (règle 5). */
      desc: z.string().optional(),
      /** Visibilité en mètres (0 ≈ nulle) — plafonne la portée du tir en combat. */
      visibiliteM: z.number().optional(),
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
      /** Ce que joue l'ouverture de l'Étape sous ce temps, un Flow de la famille de scène (`etapeEpreuve`,
       *  `src/noyau/travelPostes.ts`). EDOC 08 l.86, l.127 ; LSS 35 l.65, l.75-77 */
      epreuve: mecaniqueDe(REGIMES_DE_SCENE).flow.optional(),
      /** L'énoncé VERBATIM de l'enjeu de l'épreuve, que nomme la clé `meteo` d'un Test (`texteDeLEnjeu`). */
      enjeu: z.string().optional(),
      source: sourceRefSchema.optional(),
    }), {
      id: { label: 'Identifiant' },
      label: { label: 'Libellé' },
      desc: { label: 'Description' },
      visibiliteM: { label: 'Visibilité (m)' },
      rangedUseless: { label: 'Tir inutilisable' },
      powderUseless: { label: 'Poudre inutilisable' },
      physicalTestMod: { label: 'Modificateur des Tests physiques' },
      movementWalkOnly: { label: 'Marche uniquement' },
      lightningNervous: { label: 'Nervosité face à la foudre' },
      temperature: { label: 'Température' },
      attaque: { label: 'Règle d’attaque' },
      epreuve: { label: 'Épreuve de traversée', hint: 'Ce que le groupe joue à l’ouverture de l’Étape sous ce temps' },
      enjeu: { label: 'Enjeu de l’épreuve' },
      source: { label: 'Source' },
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
    conditions: { label: 'Conditions météo', hint: 'Effets par météo : visibilité, pénalités, température, épreuve de traversée' },
    temperatures: { label: 'Températures', hint: 'Catalogue des températures, terre et mer, et de leur exigence de Test d’Exposition' },
  },
  {
    edit: { niche: { categories: { weather: 'seasons', weatherConditions: 'conditions', weatherTemperatures: 'temperatures' } } },
  },
  {
    // COUVERTURE du dé de chaque saison, sa borne haute DÉCLARÉE ouverte (`ecartsDeCouvertureDeclaree`) : les bornes
    //    étant éditables au Codex, le schéma vérifie qu'à chaque jet correspond une seule météo, la dernière
    //    au-delà de la dernière face. EDOC 08 l.230 ; LDB 40 l.89 ; MDG 15 l.235
    // SAISONS : chacune de `saisonSchema` a son entrée, que le calendrier date (`currentSeason`) ; une autre n'est datée que si elle suit l'année.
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

        const saisons = (v as { seasons: { id: string; debut?: unknown; provenanceDuDebut?: unknown; die: DiceSpec; entries: { min: number | null; max: number | null; weather: { id: string } }[] }[] }).seasons;
        for (const id of saisonSchema.options) {
          if (!saisons.some((s) => s.id === id && s.debut)) {
            ctx.addIssue({
              code: 'custom',
              path: ['seasons'],
              message: `weather.json : la saison « ${id} » manque ou n'a pas de début ; le calendrier en date chacune (saisonSchema).`,
            });
          }
        }
        for (const [i, s] of saisons.entries()) {
          if (!s.debut !== !s.provenanceDuDebut) {
            ctx.addIssue({
              code: 'custom',
              path: ['seasons', i, 'provenanceDuDebut'],
              message: `weather.json › saison « ${s.id} » : un début et sa provenance vont ensemble.`,
            });
          }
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
