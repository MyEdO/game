import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
import { META_PROSE, proseAdressable, type ContexteProse } from '../../grammaire/prose';
/** MDG 79 l.5-50 */
import { z } from 'zod';
import { document, tableTiree } from '../../grammaire/document';
import { deDuParse, plageOuverteSchema } from '../../grammaire/valeurs/plages';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { humeurLueSchema } from '../../grammaire/jauge';
import { formatDice, totalDuDe, type DiceSpec } from '../../../../engine/dice';
import { facesDuDe } from '../../../../engine/tables';
import { mecaniqueDe } from '../../grammaire/mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from '../../grammaire/mecanique/regimes';

export const file = 'sea-events.json';
export const famille = 'config';

/** Le texte d'un événement et d'un palier : adressé au livre, ou écrit ici. */
const PROSE: ContexteProse = { type: 'sea-events', exigeProse: true };

/** La `consequence` d'une rangée, jouée par `runFlow` (`noyau/voyageEnMer/`) : un Flow de la famille de scène. #5650 #5663 */
const consequenceDeRangee = mecaniqueDe(REGIMES_DE_SCENE).flow;

/** `SeaEventDef` (`src/engine/seaVoyage.ts`) — `consequence` = sa suite MÉCANIQUE en grammaire (`Flow`),
 *  jouée par `runFlow` ; sans elle, la rangée est narrative. `relache` : la rangée ne se joue qu'avec la
 *  relâche à terre accordée (MDG 79 l.164, l.178) ; `taillePortMax` : qu'à l'escale d'un port de Taille au
 *  plus celle-ci (MDG 79 l.168). `maison` : la raison des valeurs que la `consequence` pose là où le livre
 *  laisse la main au MJ (AGENTS.md règle 7). #1652 */
const seaEventDef = nommerChamps(proseAdressable(z.strictObject({
  ...plageOuverteSchema.shape,
  id: z.string(),
  label: z.string(),
  relache: z.literal(true).optional(),
  infligeUsure: z.literal(true).optional(),
  taillePortMax: z.number().int().min(1).optional(),
  consequence: consequenceDeRangee.optional(),
  liaisonEquipage: z.string().min(1).optional(),
  maison: maisonSchema.optional(),
  source: sourceRefSchema,
}), PROSE), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  ...META_PROSE,
  relache: { label: 'Relâche à terre requise' },
  infligeUsure: { label: 'Blessures dues à l’Usure' },
  taillePortMax: { label: 'Taille de port maximale' },
  consequence: { label: 'Conséquence' },
  liaisonEquipage: { label: 'Liaison du retour', texte: { regime: 'technique' } },
  maison: { label: 'Arbitrage maison' },
  source: { label: 'Source' },
});

/** Palier du VOYAGE RAPIDE — cran du dé de sa table (MDG 78 l.33-37) :
 *  fourchette `[min,max]` (`findTableEntry`) et `consequence`, ses pertes en grammaire (`Flow`, ops du navire),
 *  absente pour un palier sans perte. */
const fastVoyagePalier = nommerChamps(proseAdressable(z.strictObject({
  ...plageOuverteSchema.shape,
  id: z.string(),
  label: z.string(),
  consequence: consequenceDeRangee.optional(),
  source: sourceRefSchema,
}), PROSE), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  ...META_PROSE,
  consequence: { label: 'Conséquence' },
  source: { label: 'Source' },
});

const doc = document(
  'sea-events',
  famille,
  {
    humeur: humeurLueSchema,
    /** MDG 79 l.54 */
    boardEvents: tableTiree(seaEventDef),
    /** MDG 79 l.162 */
    portEvents: tableTiree(seaEventDef),
    /** MDG 78 l.32 */
    fastVoyage: tableTiree(fastVoyagePalier, { champs: { source: sourceRefSchema }, meta: { source: { label: 'Source' } } }),
  },
  {
    humeur: { label: 'Humeur de Manann', hint: 'La jauge du navire que lisent les trois tables, et ce que son signe ajoute au dé de l’événement de port' },
    boardEvents: { label: 'Événements de bord', hint: 'Table de tirage d’événements en cours de traversée' },
    portEvents: { label: 'Événements de port', hint: 'Table de tirage d’événements à l’escale' },
    fastVoyage: {
      label: 'Voyage rapide',
      hint: 'Paliers de conséquences (équipage, cargaison, coque, Critiques) d’une traversée résolue en un Test',
    },
  },
  {
    edit: {
      niche: {
        categories: {
          seaBoardEvents: 'boardEvents.entries', seaPortEvents: 'portEvents.entries',
          seaFastVoyage: 'fastVoyage.entries',
        },
      },
    },
  },
  {
    // MDG 79 l.56, l.95 (boardEvents) ; MDG 78 l.33, l.37 (fastVoyage) ; MDG 79 l.50, l.162-181 (portEvents) ;
    // patron `structure-criticals.ts`.
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        type Bande = { id?: string; min?: number | null; max?: number | null };
        type Table<T extends Bande = Bande> = { die: DiceSpec; entries: T[] };
        type Evenement = z.infer<typeof seaEventDef>;
        const d = v as {
          boardEvents?: Table<Evenement>; fastVoyage?: Table; portEvents?: Table<Evenement>;
          humeur?: { modDePort?: number };
        };
        const bord = d.boardEvents?.entries ?? [];
        // MDG 79 l.79, l.164
        bord.forEach((evenement, i) => {
          if (evenement.liaisonEquipage !== undefined) {
            ctx.addIssue({
              code: 'custom', path: ['boardEvents', 'entries', i, 'liaisonEquipage'],
              message: 'La liaison de retour de l’équipage s’emploie dans un événement de port.',
            });
          }
          if (!evenement.infligeUsure) return;
          const effet = evenement.consequence?.kind === 'effet' ? evenement.consequence.effet : undefined;
          if (effet?.type !== 'ops' || effet.on !== 'navire' || !effet.ops.length || effet.ops.some((op) => op.op !== 'wounds')) {
            ctx.addIssue({
              code: 'custom',
              path: ['boardEvents', 'entries', i, 'consequence'],
              message: 'L’Usure exige une conséquence qui inflige directement des Blessures au navire.',
            });
          }
        });
        (d.portEvents?.entries ?? []).forEach((evenement, i) => {
          if (evenement.infligeUsure) {
            ctx.addIssue({
              code: 'custom',
              path: ['portEvents', 'entries', i, 'infligeUsure'],
              message: 'L’Usure est réservée aux événements de bord.',
            });
          }
        });
        const modDePort = d.humeur?.modDePort ?? 0;
        const deDePort = d.portEvents ? deDuParse(d.portEvents) : null;
        const tables: [(string | number)[], string, Bande[], number | 'ouverte', number | 'ouverte'][] = [
          [['boardEvents', 'entries'], "le jet d'Événement de bord", bord, 'ouverte', 'ouverte'],
          [['fastVoyage', 'entries'], `le ${d.fastVoyage ? formatDice(d.fastVoyage.die) : ''} du Voyage rapide`, d.fastVoyage?.entries ?? [], 'ouverte', 'ouverte'],
          ...(deDePort ? [[['portEvents', 'entries'], `le ${formatDice(deDePort)} de l'escale, Humeur de Manann comprise`, d.portEvents!.entries, totalDuDe(deDePort, deDePort.n) - modDePort, facesDuDe(deDePort) + modDePort] as [(string | number)[], string, Bande[], number, number]] : []),
        ];
        for (const [path, domaine, bandes, depuis, jusqua] of tables) {
          const ecarts = ecartsDeCouverture(bandes, depuis, jusqua, (b) => `la bande « ${b.id} »`);
          if (ecarts.length) {
            ctx.addIssue({
              code: 'custom',
              path,
              message: `sea-events.json › ${path.join('.')} : les bandes ne couvrent pas ${domaine} d'un seul tenant — ${ecarts.join(' ; ')}.`,
            });
          }
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
