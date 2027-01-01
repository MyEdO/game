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
 * `titre` nomme qui s'est engagé sous le plan, à la place de sa carrière tant qu'il la suit (`planTitre`). `aLEngagement` : ce que
 * reçoit qui s'engage sous lui (`herosDuBrouillon`, `noyau/creation/engagement.ts`). `sansProtection` : ni armure ni bouclier tant qu'il porte ce titre
 * (`voieSansProtection`, `engine/advancement.ts`). MyEdO/game#5215
 *
 * Chaque élément de `equipement` est UN objet du catalogue (`trappings.json`) ; le même id deux fois vaut deux objets.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { ref, refOuSpec } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { levelsForCareer } from '../../catalogue/porteurs';
import { nommerNoeud } from '../../grammaire/meta';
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
    titre: z.string().min(1).optional(),
    aLEngagement: opsExecutees().optional(),
    sansProtection: z.literal(true).optional(),
  },
  {
    carriere: { label: 'Carrière', hint: 'Carrière que suit le plan' },
    talents: { label: 'Talents', hint: 'Par niveau, un rang de plus par occurrence ; sans spécialisation : toute spécialisation offerte' },
    spells: { label: 'Sorts', hint: 'Par niveau, un sort, une Bénédiction ou un Miracle appris par occurrence' },
    skills: { label: 'Compétences', hint: 'Par niveau, +5 Augmentations par occurrence ; sans spécialisation : toute spécialisation offerte' },
    characteristics: { label: 'Caractéristiques', hint: 'Par niveau, +5 Augmentations par occurrence' },
    equipement: { label: 'Équipement', hint: 'Par niveau, dans l’ordre d’achat, un objet du catalogue par occurrence' },
    titre: { label: 'Titre', hint: 'Le nom de qui s’engage sous ce plan ; absent : celui de sa carrière' },
    aLEngagement: { label: 'À l’engagement', hint: 'Ce que reçoit qui s’engage sous ce plan' },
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
        const cat = lire.catalogueLu('careerLevel');
        return (v, ctx) => {
          const plan = v as { carriere: { id: string } } & Partial<Record<(typeof PAR_NIVEAU)[number], object>>;
          const declares = levelsForCareer(plan.carriere.id, cat()).map((n) => String(n.niveau));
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
