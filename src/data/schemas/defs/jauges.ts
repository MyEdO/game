/**
 * Schéma de `jauges.json` — les JAUGES nommées : un score que son `porteur` tient (`JaugesPortees`,
 * `src/engine/jauges.ts`), né à sa `base` et déplacé par l'op `jauge`, d'une variation libre ou d'un de ses `facteurs`.
 * `uneFois`, `cadence`, `groupe` d'un facteur (valeur `maison` de l'entrée) : `compterLeFacteur`, `noterLeFacteur`.
 * `gatedByRule`, `onlyGroups` : `tientLaJauge`. `revueA` : `reglerLesJaugesDe` (`src/noyau/upkeep.ts`). `effects` : `effectSourcesOf`.
 * `paliers` : `palierDeLaJauge`, leurs effets passifs par `passifsDesJauges` et `passifsDesJaugesDuPersonnage`. MDG 14 l.141-202 ; MDG 15 l.85, l.97-124
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { listeCle } from '../grammaire/collection-cle';
import { circonstanceDeJaugeSchema, estConstatDuLieu, facteurDeJaugeSchema, type ConstatDeJauge } from '../grammaire/jauge';
import { triggeredEffectSchema } from '../grammaire/mecanique';
import { palierDeJaugeSchema } from '../grammaire/palierDeJauge';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { ref, refs } from '../grammaire/ref';
import { CIBLE_D_APPARTENANCE } from '../grammaire/sousListes';
import { ecartsDeCouverture, enumNomme, periodeDHorlogeSchema } from '../grammaire/valeurs';

export const file = 'jauges.json';
export const famille = 'entite';

/** Les champs d'une jauge que seul un personnage lit. */
const DU_PERSONNAGE = ['onlyGroups', 'revueA', 'effects'] as const;
/** Les porteurs dont la partie constate ce qui leur arrive. */
const CONSTATES = ['lieu', 'chef', 'avisDeChef'];

const doc = document(
  'jauges',
  famille,
  {
    porteur: enumNomme({ navire: 'Navire', personnage: 'Personnage', lieu: 'Lieu', chef: 'Chef', avisDeChef: 'Avis d’un chef sur une compagnie' }),
    base: z.number().int(),
    gatedByRule: ref('regleOptionnelle').optional(),
    onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
    uneFois: z.literal(true).optional(),
    cadence: periodeDHorlogeSchema.optional(),
    revueA: enumNomme({ aventure: 'À la fin de l’aventure' }).optional(),
    facteurs: listeCle(facteurDeJaugeSchema, 'id', { espace: {} }),
    circonstances: listeSansCle(z.array(circonstanceDeJaugeSchema).min(1)).optional(),
    paliers: listeCle(palierDeJaugeSchema, 'id').optional(),
    effects: z.array(triggeredEffectSchema).optional(),
  },
  {
    porteur: { label: 'Porteur', hint: 'Qui tient la jauge' },
    base: { label: 'Base', hint: 'Le score de départ' },
    gatedByRule: { label: 'Règle optionnelle requise', hint: 'Présente : nul ne tient la jauge sans cette règle optionnelle active' },
    onlyGroups: { label: 'Groupes autorisés', hint: 'Présents : seul un membre de l’un de ces Groupes tient la jauge, visible dès sa base' },
    uneFois: { label: 'Chaque facteur une seule fois', hint: 'Un facteur déjà compté sur un porteur n’y compte plus' },
    cadence: { label: 'Recalcul périodique', hint: 'Les facteurs se notent, puis se tirent ensemble au terme de chaque période ; sans elle, un facteur joue aussitôt' },
    revueA: { label: 'Revue hors période', hint: 'Les facteurs notés se tirent aussi à l’ouverture de l’interlude, qui rouvre une période' },
    facteurs: { label: 'Facteurs', hint: 'Ce qui déplace la jauge, chacun de son effet en dés signés ; dans un même groupe un seul compte : le meilleur effet obtenu, ou le dernier noté d’une jauge à recalcul périodique' },
    circonstances: { label: 'Constats', hint: 'Ce que la partie constate au lieu, ou du chef, à chaque période, et le facteur que chaque constat suscite' },
    paliers: { label: 'Paliers', hint: 'Les effets passifs du porteur selon son score, d’un seul tenant ; une borne extrême chiffrée arrête le score' },
    effects: { label: 'Effets déclenchés', hint: 'Ce qu’un événement fait à qui tient la jauge' },
  },
  {
    codex: { keys: ['jauges'] },
    edit: { dataset: 'jauges' },
  },
  {
    exiges: ['source'],
    espace: { discriminant: 'porteur' },
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      const { id, porteur, base, uneFois, cadence, revueA, facteurs, circonstances, paliers } = v as {
        id: string; porteur: 'navire' | 'personnage' | 'lieu' | 'chef' | 'avisDeChef'; base: number; uneFois?: true; cadence?: unknown; revueA?: unknown; facteurs: { id: string; groupe?: string }[]; circonstances?: { fait: ConstatDeJauge; caractere?: unknown; facteur: { id: string } }[];
        paliers?: { id: string; min: number | null; max: number | null; passive?: unknown; parRole?: unknown; conduite?: unknown; parAge?: z.output<typeof palierDeJaugeSchema>['parAge'] }[];
      };
      if ('gatedByRule' in v && (porteur === 'navire' || porteur === 'lieu')) ctx.addIssue({ code: 'custom', path: ['gatedByRule'], message: 'Seules les jauges d’un personnage et d’un chef s’ouvrent par une règle optionnelle.' });
      if (porteur !== 'personnage') for (const champ of DU_PERSONNAGE) {
        if (champ in v) ctx.addIssue({ code: 'custom', path: [champ], message: 'Ce champ ne vaut que pour une jauge de personnage.' });
      }
      if (revueA && !cadence) ctx.addIssue({ code: 'custom', path: ['revueA'], message: 'Sans recalcul périodique, un facteur joue aussitôt : rien n’est à revoir.' });
      if (uneFois && cadence) ctx.addIssue({ code: 'custom', path: ['uneFois'], message: 'Une jauge à recalcul périodique rejoue ses facteurs : « une seule fois » ne s’y combine pas.' });
      if (!uneFois && !cadence) facteurs.forEach((f, i) => {
        if (f.groupe !== undefined) ctx.addIssue({ code: 'custom', path: ['facteurs', i, 'groupe'], message: 'Un groupe non cumulatif exige une jauge où chaque facteur compte une seule fois, ou à recalcul périodique.' });
      });
      if (circonstances && (!CONSTATES.includes(porteur) || !cadence)) ctx.addIssue({ code: 'custom', path: ['circonstances'], message: 'Seule une jauge de lieu ou de chef à recalcul périodique lit des constats.' });
      else circonstances?.forEach((c, i) => {
        if (estConstatDuLieu(c.fait) !== (porteur === 'lieu')) ctx.addIssue({ code: 'custom', path: ['circonstances', i, 'fait'], message: 'Une jauge de lieu lit ce qui se constate au lieu, celle d’un chef ce qui lui arrive.' });
        if (c.caractere && porteur === 'lieu') ctx.addIssue({ code: 'custom', path: ['circonstances', i, 'caractere'], message: 'Seul un chef a un caractère.' });
      });
      circonstances?.forEach((c, i) => {
        if (!facteurs.some((f) => f.id === c.facteur.id)) ctx.addIssue({ code: 'custom', path: ['circonstances', i, 'facteur', 'id'], message: `« ${c.facteur.id} » n’est pas un facteur de cette jauge.` });
      });
      if (!paliers) return;
      paliers.forEach((p, i) => {
        if (p.parRole && porteur !== 'navire') ctx.addIssue({ code: 'custom', path: ['paliers', i, 'parRole'], message: 'Seule une jauge de navire donne des effets aux titulaires de rôles.' });
        if (p.conduite && porteur !== 'chef' && porteur !== 'avisDeChef') ctx.addIssue({ code: 'custom', path: ['paliers', i, 'conduite'], message: 'Seule une jauge de chef règle la conduite d’un chef.' });
        if (!p.parAge) return;
        const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: ['paliers', i, 'parAge'], message });
        if (porteur !== 'personnage') refuser('Seul un personnage a un âge.');
        if (p.passive) refuser('Un palier donne ses effets passifs à tout âge, ou par tranche d’âge, jamais les deux.');
        const trous = ecartsDeCouverture(p.parAge, 'ouverte', 'ouverte', (a) => `la tranche d’âge ${a.min ?? '…'} à ${a.max ?? '…'}`);
        if (trous.length) refuser(`jauges.json : les tranches d’âge du palier « ${p.id} » ne se suivent pas d’un seul tenant — ${trous.join(' ; ')}.`);
      });
      const bornes = [...paliers].sort((a, b) => (a.min ?? -Infinity) - (b.min ?? -Infinity));
      const [bas, haut] = [bornes[0]?.min ?? 'ouverte', bornes[bornes.length - 1]?.max ?? 'ouverte'] as const;
      const ecarts = ecartsDeCouverture(paliers, bas, haut, (p) => `le palier « ${p.id} »`);
      if ((bas !== 'ouverte' && base < bas) || (haut !== 'ouverte' && base > haut)) ecarts.push(`la base ${base} est hors des paliers`);
      if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['paliers'], message: `jauges.json : les paliers de « ${id} » ne couvrent pas son score d'un seul tenant — ${ecarts.join(' ; ')}.` });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
