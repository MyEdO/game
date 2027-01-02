/** ADE II 18 l.9-36. */
import { z } from 'zod';
import { document, sousTirage } from '../../grammaire/document';
import { mecaniqueDe } from '../../grammaire/mecanique/declarationsRecursives';
import { metaDesChamps, nommerChamps } from '../../grammaire/meta';
import { presentationDuChoixSchema } from '../../grammaire/presentation';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';
import { ecartsDuDeDeLaTable, plageDeSousTirageSchema, plageSchema } from '../../grammaire/valeurs/plages';
import { sourceRefSchema } from '../../grammaire/valeurs/source';
import { formatDice, type DiceSpec } from '../../../../engine/dice';
import { executeesDe } from '../../grammaire/mecanique/opsPorteuses';

export const file = 'stars.json';
export const famille = 'config';

export const rangee = nommerChamps(proseAdressable(z.strictObject({
  id: z.string(),
  label: z.string(),
  ...plageSchema.shape,
  signe: z.string().optional(),
  classique: z.string().optional(),
  ascendant: z.string().optional(),
  dates: z.string().optional(),
  dieux: z.string().optional(),
  appearance: z.string().optional(),
  /** Effet du signe aux ATTRIBUTS DE DÉPART (ADE II 18 l.11) — `GameOp[]`, jamais de la prose : la
   *  clé porte le nom du CONCEPT qu'elle contient (`ops`, comme `drunkenness`/`traumas`/les
   *  Critiques), et la langue unique `applyOps`/`GameOpEditor` la lit sans exception d'atelier.
   *  Désignateur : `createHero` (`engine/character.ts`), via `appliquerLesOpsDeNaissance` (`engine/creation.ts`). */
  ops: executeesDe(mecaniqueDe({ 'grantTalent.talent': 'specOuChoixFacultatifs' }).gameOp).optional(),
  /** ADE II 18 l.36. */
  sub: plageDeSousTirageSchema.optional(),
  /** Ce que montre l'écran où un joueur le choisit (`presentationDuChoix`, `src/hote/presentation.ts`). MyEdO/game#6587 */
  presentation: presentationDuChoixSchema.optional(),
  source: sourceRefSchema,
}), { type: 'stars', exigeProse: false }), {
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  ...metaDesChamps(plageSchema, { exigees: true }),
  signe: { label: 'Signe' },
  classique: { label: 'Nom classique' },
  ascendant: { label: 'Ascendant' },
  dates: { label: 'Dates' },
  dieux: { label: 'Dieux associés' },
  appearance: { label: 'Apparence' },
  ops: {
    label: 'Effets accordés',
    hint: 'Ajustement de Caractéristique / Talent octroyé, appliqué une fois à la création',
  },
  sub: { label: 'Sous-tirage', hint: 'Fourchette du dé du sous-tirage (Étoile du Sorcier)' },
  presentation: { label: 'Présentation au choix', hint: 'Ce que montre l’écran où le joueur le choisit : sa gravure, son propos, ses figures' },
  ...META_PROSE,
  source: { label: 'source' },
});

/** Les champs de la rangée imprimée, que ses variantes ne répètent pas. ADE II 18 l.15-36 */
const CHAMPS_DE_LA_RANGEE = ['signe', 'classique', 'ascendant', 'dates', 'dieux', 'appearance', 'desc'] as const;

const doc = document(
  'stars',
  famille,
  {
    // ADE II 18 l.36
    sub: sousTirage,
  },
  {
    sub: { label: 'Sous-tirage', hint: 'Départage les variantes d’une même fourchette (Étoile du Sorcier)' },
  },
  {
    edit: { niche: { categories: { stars: 'entries' } } },
  },
  {
    // ADE II 18 l.15
    rangee,
    deDeTirage: true,
    affinerDataset: (dataset) => dataset.superRefine((v, ctx) => {
      const table = v as { die: DiceSpec; sub: { die: DiceSpec }; entries: z.output<typeof rangee>[] };
      const groupes = new Map<number, typeof table.entries>();
      for (const r of table.entries) {
        const groupe = groupes.get(r.min);
        if (groupe) groupe.push(r);
        else groupes.set(r.min, [r]);
      }
      const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: ['entries'], message: `${file} : ${message}` });
      for (const r of table.entries) {
        const absents = CHAMPS_DE_LA_RANGEE.filter((k) => r[k] === undefined && !(k === 'desc' && r.descRef));
        const portes = CHAMPS_DE_LA_RANGEE.filter((k) => !absents.includes(k));
        if (r.sub ? portes.length : absents.length) {
          refuser(r.sub
            ? `la variante « ${r.id} » porte ${portes.join(', ')}, que seule sa rangée porte.`
            : `la rangée « ${r.id} » ne porte pas ${absents.join(', ')}.`);
        }
      }
      const bandes = [...groupes.values()].map(([r]) => r);
      const ecarts = ecartsDuDeDeLaTable(table, bandes, (r) => `la rangée « ${r.id} »`);
      if (ecarts.length) {
        refuser(`les signes ne couvrent pas le ${formatDice(table.die)} d'un seul tenant — ${ecarts.join(' ; ')}.`);
      }
      for (const [bande, ...autres] of groupes.values()) {
        const nom = `la bande ${bande.min}–${bande.max}`;
        const variantes = [bande, ...autres].flatMap(({ id, sub }) => sub ? [{ ...sub, id }] : []);
        if (autres.some((r) => r.max !== bande.max)) {
          refuser(`${nom} regroupe des rangées de bornes hautes différentes.`);
        }
        if (autres.length === 0 && variantes.length === 0) continue;
        if (variantes.length < 2 || variantes.length !== autres.length) {
          refuser(`${nom} doit porter un signe simple, ou une rangée sans sous-tirage et au moins deux variantes ayant chacune un sous-tirage.`);
          continue;
        }
        const ecartsDuSousTirage = ecartsDuDeDeLaTable(table.sub, variantes, (r) => `la variante « ${r.id} »`);
        if (ecartsDuSousTirage.length) {
          refuser(`les variantes de ${nom} ne couvrent pas le sous-tirage ${formatDice(table.sub.die)} d'un seul tenant — ${ecartsDuSousTirage.join(' ; ')}.`);
        }
      }
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
