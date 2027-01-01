/**
 * Schéma de `plans-de-carriere.json` — le plan de carrière d'un archétype (MyEdO/game#5600, MyEdO/game#5601) : par niveau
 * de carrière (CRB 048 l.45), les Talents, sorts, Compétences et Caractéristiques qu'un héros de la carrière `carriere`
 * vise, et l'équipement qu'il vise, dans l'ordre d'achat. Valeur maison, aucun folio : provenance exclusive. Le plan par défaut
 * d'une carrière porte l'id de la carrière.
 *
 * Chaque élément d'une liste est UN PAS du plan : un Talent, un rang de plus (le même Talent deux fois vise le rang 2) ;
 * un sort du catalogue (`spells.json` : Sort, Bénédiction, Miracle), appris (LDB 46 l.20) ; une Compétence ou une Caractéristique, +5 Augmentations de plus (CRB 045 l.15). La cible d'un achat au niveau n est le
 * cumul de ses occurrences aux niveaux ≤ n. Un Talent ou une Compétence sans `spec` vaut toute spécialisation offerte.
 * Ordre du plan : par niveau croissant, les Talents, puis les sorts, puis les Compétences, puis les Caractéristiques,
 * chacun dans l'ordre de sa liste. Un niveau vise au moins un Talent, une Compétence ou une Caractéristique. Un niveau absent d'un record n'y vise rien.
 *
 * `titre` nomme qui s'est engagé sous le plan, à la place de sa carrière tant qu'il la suit (`planTitre`). `prix` : ce que demande, une fois, qui
 * s'engage sous lui, en plus de son équipement (`contratDe`, `engine/gages.ts`). `aLEngagement` : ce que
 * reçoit qui s'engage sous lui (`herosDuBrouillon`, `noyau/creation/engagement.ts`). `sansProtection` : ni armure ni bouclier tant qu'il porte ce titre
 * (`voieSansProtection`, `engine/advancement.ts`). MyEdO/game#5215
 * `mutations` : celles qu'il propose à leur prix ; qui s'engage sous lui en porte une (`mutationsDuPlan`, `engine/gages.ts`). MyEdO/game#5215
 * `commandement` : qui le suit peut être lieutenant dès son engagement, ou n'a jamais de rang (`horsDesRangs`, `noyau/lieutenants.ts`). MyEdO/game#5215
 * `archetypeDe` : le plan dont celui-ci est un autre archétype, du même métier (`idDuMetier`) et de la même carrière ; qui s'engage sous ce
 * plan prend l'un d'eux (`archetypesDe`). MyEdO/game#5215
 *
 * Chaque élément de `equipement` est UN objet du catalogue (`trappings.json`) ; le même id deux fois vaut deux objets.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { ref, refOuSpec } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { entreeDe } from '../../catalogue/catalogue';
import { levelsForCareer } from '../../catalogue/porteurs';
import { mutationOfferteSchema } from '../../grammaire/avancement';
import { nommerNoeud } from '../../grammaire/meta';
import { moneySchema } from '../../grammaire/valeurs/monnaie';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';

export const file = 'plans-de-carriere.json';
export const famille = 'entite';

const PAR_NIVEAU = ['talents', 'spells', 'skills', 'characteristics', 'equipement'] as const;
const parNiveau = <T extends z.ZodType>(pas: T) => z.record(z.string(), nommerNoeud(z.array(pas).min(1), { nom: 'niveau' }));

const doc = document(
  'plans-de-carriere',
  famille,
  {
    carriere: ref('career'),
    talents: parNiveau(refOuSpec('talent')),
    spells: parNiveau(ref('spell')).optional(),
    skills: parNiveau(refOuSpec('skill')),
    characteristics: parNiveau(charKeySchema),
    equipement: parNiveau(refOuSpec('trapping')),
    archetypeDe: ref('planDeCarriere').optional(),
    titre: z.string().min(1).optional(),
    price: moneySchema.optional(),
    aLEngagement: opsExecutees().optional(),
    mutations: z.array(mutationOfferteSchema).min(1).optional(),
    commandement: enumNomme({ engagement: 'Dès l’engagement', jamais: 'Jamais' }).optional(),
    sansProtection: z.literal(true).optional(),
  },
  {
    carriere: { label: 'Carrière', hint: 'Carrière que suit le plan' },
    talents: { label: 'Talents', hint: 'Par niveau, un rang de plus par occurrence ; sans spécialisation : toute spécialisation offerte' },
    spells: { label: 'Sorts', hint: 'Par niveau, un sort, une Bénédiction ou un Miracle appris par occurrence' },
    skills: { label: 'Compétences', hint: 'Par niveau, +5 Augmentations par occurrence ; sans spécialisation : toute spécialisation offerte' },
    characteristics: { label: 'Caractéristiques', hint: 'Par niveau, +5 Augmentations par occurrence' },
    equipement: { label: 'Équipement', hint: 'Par niveau, dans l’ordre d’achat, un objet du catalogue par occurrence' },
    archetypeDe: { label: 'Archétype de', hint: 'Le plan dont celui-ci est une autre façon, sous une autre arme ; vide : aucun' },
    titre: { label: 'Titre', hint: 'Le nom de qui s’engage sous ce plan ; absent : celui de sa carrière' },
    price: { label: 'Prix de l’engagement', hint: 'Payé une fois, en plus de l’équipement ; vide : rien' },
    aLEngagement: { label: 'À l’engagement', hint: 'Ce que reçoit qui s’engage sous ce plan' },
    mutations: { label: 'Mutations', hint: 'Celles qu’il propose : la première à l’engagement, les autres au choix' },
    commandement: { label: 'Commande', hint: 'Quand qui le suit peut être lieutenant ; vide : au rang demandé' },
    sansProtection: { label: 'Ni armure ni bouclier', hint: 'Qui porte ce titre n’en porte pas' },
  },
  {
    codex: { keys: ['plansDeCarriere'] },
    edit: { dataset: 'plansDeCarriere' },
  },
  {
    exiges: ['maison'],
    provenanceExclusive: true,
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree, (lire) => {
        const cat = lire.catalogueLu('careerLevel', 'planDeCarriere');
        return (v, ctx) => {
          const plan = v as { carriere: { id: string }; archetypeDe?: { id: string } } & Partial<Record<(typeof PAR_NIVEAU)[number], object>>;
          const declares = levelsForCareer(plan.carriere.id, cat()).map((n) => String(n.niveau));
          const souche = entreeDe('plansDeCarriere', plan.archetypeDe?.id, cat());
          if (souche && (souche.archetypeDe || souche.carriere.id !== plan.carriere.id))
            ctx.addIssue({ code: 'custom', path: ['archetypeDe'], message: `« ${souche.id} » n’est pas un premier archétype de la carrière « ${plan.carriere.id} ».` });
          for (const champ of PAR_NIVEAU)
            for (const niveau of Object.keys(plan[champ] ?? {}))
              if (!declares.includes(niveau))
                ctx.addIssue({ code: 'custom', path: [champ, niveau], message: `la carrière « ${plan.carriere.id} » n’a pas de niveau ${niveau} — ses niveaux : ${declares.join(', ')}.` });
        };
      }).refine(
        (v) => ['talents', 'skills', 'characteristics'].some((k) => Object.keys(v[k] as object).length > 0),
        { message: 'plans-de-carriere.json : un plan vise au moins un pas (Talent, Compétence ou Caractéristique).' },
      ).refine((v) => !v.sansProtection || !!v.titre, { path: ['sansProtection'], message: 'Une interdiction d’armure suit un titre : écrire « titre ».' }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
