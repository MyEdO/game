/** Schéma de `tables-de-coque.json` — où un coup porte sur une coque, et ce qui vaut pour tous ses Critiques :
 *  MDG 68 l.7-37, MDG 70 l.5-17, l.27-37 ; MSRC 29 l.7-31 ; EER 014 l.49-115 ; DPG 28 l.25. */
import { z } from 'zod';
import { critiqueSurBlessuresSchema } from '../../grammaire/critiqueSurBlessures';
import { document } from '../../grammaire/document';
import { refuserLesDes } from '../../grammaire/mecanique/valeursDOp';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { ref } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { entreeDe } from '../../catalogue/catalogue';
import { critiquesDeLaTable } from '../../catalogue/shipCriticals';
import { feuDeCoqueSchema, souffleDeCoqueSchema, reparationsDeCoqueSchema, tablesDeChuteSchema, tirageDeCoqueSchema } from '../../grammaire/localisation';
import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';

export const file = 'tables-de-coque.json';
export const famille = 'entite';

const doc = document(
  'tables-de-coque',
  famille,
  {
    tirage: tirageDeCoqueSchema.optional(),
    /** MDG 68 l.20, MDG 70 l.51 ; MSRC 29 l.27, l.57 */
    parDefaut: ref('localisationDeCoque').optional(),
    /** MDG 70 l.5 ; MSRC 29 l.31 ; EDOC 047 l.25 ; EER 014 l.62 */
    critiqueAZero: enumNomme({ toutCoup: 'Tout coup à 0 Blessure', depassement: 'Le coup qui dépasse les Blessures restantes' }),
    /** EW 19 l.124 */
    critiqueSurBlessures: critiqueSurBlessuresSchema.optional(),
    /** EW 19 l.122 */
    etatAZero: ref('etat').optional(),
    /** MDG 68 l.39-72 ; DPG 28 l.23 */
    comparaisonDesTailles: z.literal(true).optional(),
    /** DPG 28 l.23 ; EW 19 l.116 */
    drDuDefenseurImmobile: z.number().int().negative().optional(),
    /** MDG 68 l.26-37 ; EER 014 l.68-105 */
    feu: feuDeCoqueSchema.optional(),
    /** EER 014 l.115 ; DPG 28 l.25 */
    reparations: reparationsDeCoqueSchema.optional(),
    /** EER 014 l.85-93 */
    souffle: souffleDeCoqueSchema.optional(),
    /** MDG 70 l.13-17 */
    shrapnelHit: opsExecutees().optional(),
    /** MDG 70 l.27-37 */
    tablesDeChute: tablesDeChuteSchema.optional(),
  },
  {
    tirage: { label: 'Tirage de la localisation', hint: 'Où porte un coup, au dé à cent faces, selon la propulsion du véhicule, selon le côté d’où vient l’attaque ou en une seule colonne ; vide : aucun coup ne se localise' },
    parDefaut: { label: 'Localisation par défaut', hint: 'Celle qui encaisse le coup à l’équipage quand aucun marin n’est exposé, et le Critique que rien ne localise' },
    critiqueAZero: { label: 'Critique à 0 Blessure', hint: 'Le coup qui cause une Blessure critique sur une coque à bout de Blessures' },
    critiqueSurBlessures: { label: 'Critique selon les Blessures', hint: 'Les Blessures d’une seule attaque qui causent ou permettent un Critique ; vide : tout Critique compte, aucune perte n’en cause' },
    etatAZero: { label: 'État à 0 Blessure', hint: 'L’État que prend la coque réduite à 0 Blessure : plus de marche, plus de tir, plus de réserve ni de Critique ; vide : aucun' },
    comparaisonDesTailles: { label: 'Comparaison des Tailles', hint: 'Au corps à corps, le Bonus d’Endurance de la coque suit le tableau de comparaison des Tailles ; elle ignore aussi les tirs de petites armes. Vide : la coque encaisse comme un personnage' },
    drDuDefenseurImmobile: { label: 'DR du défenseur immobile', hint: 'Attaqué au corps à corps à l’arrêt, sans conducteur, ou depuis son bord, le véhicule ne jette pas et compte ce DR. Vide : l’attaque ne rencontre aucune opposition' },
    feu: { label: 'Feu à bord', hint: 'Ce qui ne brûle pas, où le feu se répand et ce qu’il gâte. Vide : la coque ne prend pas feu' },
    souffle: { label: 'Souffle d’une Explosion', hint: 'Qui une Explosion prend à bord, et la Difficulté de l’éviter. Vide : tout l’équipage exposé, sans Test' },
    reparations: { label: 'Réparations', hint: 'Ce que le groupe répare en route avec les outils du Métier, et ce que rend le chantier d’une ville. Vide : rien' },
    shrapnelHit: { label: 'Éclats', hint: 'Effets posés sur les occupants touchés par les éclats' },
    tablesDeChute: { label: 'Tables de hauteur de chute', hint: 'Hauteur dont tombe un membre d’équipage, par Taille de bateau et par présence à bord' },
  },
  {
    codex: { keys: ['tablesDeCoque'] },
    edit: { dataset: 'tablesDeCoque' },
  },
  {
    exiges: ['source'],
    affinerEntree: (entree) => affinerAvecCatalogues(entree.superRefine((v, ctx) => {
      const { id, tirage, parDefaut, shrapnelHit, souffle } = v as {
        id: string; tirage?: z.output<typeof tirageDeCoqueSchema>; parDefaut?: { id: string }; shrapnelHit?: unknown[]; souffle?: z.output<typeof souffleDeCoqueSchema>;
      };
      refuserLesDes(shrapnelHit, ctx, 'shrapnelHit');
      const trous = souffle ? ecartsDeCouverture<{ min: number | null; max: number | null }>(souffle.bandes, 1, 'ouverte', (b) => `la bande ${b.min}-${b.max}`) : [];
      if (trous.length) ctx.addIssue({ code: 'custom', path: ['souffle', 'bandes'], message: `${file} › ${id} : les bandes ne couvrent pas tout Indice — ${trous.join(' ; ')}.` });
      if (!tirage) return;
      if (!parDefaut) ctx.addIssue({ code: 'custom', path: ['parDefaut'], message: `${id} : un tirage sans localisation par défaut` });
      const ecarts = ecartsDeCouverture<{ min: number; max: number }>(tirage.entries, 1, 100, (r) => `la rangée ${r.min}-${r.max}`);
      if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['tirage', 'entries'], message: `${file} › ${id} : les rangées ne couvrent pas le d100 d'un seul tenant — ${ecarts.join(' ; ')}.` });
    }), (lire) => {
      const cat = lire.catalogueLu('localisationDeCoque', 'critiques-de-coque.json');
      return (v, ctx) => {
        const { id, parDefaut, tirage } = v as { id: string; parDefaut?: { id: string }; tirage?: z.output<typeof tirageDeCoqueSchema> };
        if (entreeDe('localisationsDeCoque', parDefaut?.id, cat())?.frappeEquipage) ctx.addIssue({ code: 'custom', path: ['parDefaut'], message: `${id} : la localisation par défaut frappe l’équipage` });
        const sansCritique = (localisation: string) => !entreeDe('localisationsDeCoque', localisation, cat())?.frappeEquipage && !critiquesDeLaTable(id, localisation, cat())
          && !(parDefaut && critiquesDeLaTable(id, parDefaut.id, cat())?.document.entries.some((r) => r.siVise?.some((s) => s.localisation.id === localisation)));
        const tirees = [...(parDefaut ? [parDefaut] : []), ...(tirage?.entries ?? []).flatMap((r) => Object.values(r).filter((x) => typeof x === 'object'))];
        for (const localisation of new Set(tirees.map((l) => l.id).filter(sansCritique))) ctx.addIssue({ code: 'custom', path: ['tirage'], message: `${file} › ${id} : aucun Critique de « ${localisation} » pour cette table (critiques-de-coque.json)` });
      };
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
