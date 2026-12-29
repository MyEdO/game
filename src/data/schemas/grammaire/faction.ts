/**
 * LA FACTION DU MONDE (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.2, § 3.4) : une entrée du
 * catalogue (`factions.json`, `ref('faction')`). Ce module porte les nœuds que composent la def `factions`, la carte
 * (`MapPlace`, `PlaceService`), les ops du monde et les Conditions de campagne : ce qu'une faction pense d'une autre
 * (`relationSchema`), le tenant qu'un auteur écrit (`tenantDeFactionSchema`) et la compagnie de départ qu'un lieu rallie à
 * une faction (`compagnieDeDepartSchema`) ; et le tenant JOUÉ, que l'état pose (`Tenant`, `EtatDeJeu.tenants`).
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { troupeDeCreaturesSchema } from './effectif';
import { nommerChamps } from './meta';
import { enumNomme } from './valeurs/enums';
import { maisonSchema } from './valeurs/source';
import { ref, refs } from './ref';
import { structureDuDomaine } from './interne/domaine';

/** Ce qu'une faction pense d'une autre : un cran, du moins grave au plus grave (`cranEntre`). MyEdO/game#7191 */
export const attitudeSchema = enumNomme({ allie: 'Allié', neutre: 'Neutre', rival: 'Rival', hostile: 'Hostile', guerre: 'En guerre' });
export type Attitude = z.output<typeof attitudeSchema>;

/** Ce que pense une faction de la faction `faction`. */
export const relationSchema = nommerChamps(z.strictObject({ faction: ref('faction'), attitude: attitudeSchema }), { faction: { label: 'envers' }, attitude: { label: 'attitude' } });
export type Relation = z.output<typeof relationSchema>;

/** Les Activités d'interlude que la règle optionnelle `rule` ouvre à qui l'accueil refuse. LSS 40 l.9 */
const exceptionsDAccueilSchema = structureDuDomaine(nommerChamps(
  z.strictObject({ rule: ref('regleOptionnelle'), activites: refs('activity', { min: 1 }) }),
  { rule: { label: 'Règle optionnelle' }, activites: { label: 'Activités ouvertes aux autres' } },
), { raison: 'les exceptions d’un accueil : seul l’accueil d’une faction les déclare', ticket: 7493 });

/** L'accueil des lieux que tient une faction, réservé aux membres de `groupes`, sauf ses `exceptions`. LSS 40 l.7-9 */
export const accueilSchema = structureDuDomaine(nommerChamps(
  z.strictObject({
    groupes: refs('groupe', { min: 1 }),
    exceptions: exceptionsDAccueilSchema.optional(),
    maison: maisonSchema.optional(),
  }),
  { groupes: { label: 'Groupes accueillis' }, exceptions: { label: 'Exceptions' }, maison: { label: 'Arbitrage maison' } },
), { raison: 'l’hospitalité d’une faction : seule son entrée de catalogue la déclare', ticket: 7493 });

/** Le tenant qu'un auteur écrit sur un lieu ou un établissement : une faction du catalogue. MSRC 13 l.185 ; MDG 15 l.478 */
export const tenantDeFactionSchema = nommerChamps(z.strictObject({ faction: ref('faction') }), { faction: { label: 'faction' } });
export type TenantDAuteur = z.output<typeof tenantDeFactionSchema>;

/** Ce que l'écran qui offre la compagnie en dit au joueur : son nom sous l'écu, son propos, son rang parmi celles qu'il
 *  offre, et les créatures qu'elle engage plus tard, montrées avec sa bande (`figures`). MyEdO/game#5215 */
const presentationSchema = structureDuDomaine(nommerChamps(
  z.strictObject({ nomCourt: z.string(), propos: z.string(), rang: z.number().int().positive(), figures: refs('creature', { min: 1 }).optional() }),
  { nomCourt: { label: 'nom sous l’écu', texte: { regime: 'designation' } }, propos: { label: 'propos', texte: { regime: 'narration' } }, rang: { label: 'rang' }, figures: { label: 'créatures à venir' } },
), { raison: 'ce que l’écran du choix dit d’une compagnie de départ : elle seule le déclare', ticket: 5215 });

/** Une compagnie de départ d'un lieu : son libellé, l'id du profil de compagnie que le jeu déclare, la faction qui la
 *  rallie, l'Ambition de groupe du narratif qu'elle porte (`ambitionId`), sa `presentation`, et, si elle se loue entière, les
 *  semaines qui restent à son contrat (`franche`), 0 : libre, elle n'a pas de faction, et les `hommes` qu'elle amène, ses
 *  membres en plus (`poserLesCompagniesDeDepart`, `noyau/tourDeCampagne/levees.ts`). MyEdO/game#5585 ; MyEdO/game#7020 ; MyEdO/game#7860 */
export const compagnieDeDepartSchema = structureDuDomaine(nommerChamps(z.strictObject({
  label: z.string(),
  profil: z.string(),
  faction: ref('faction').optional(),
  ambitionId: z.string().optional(),
  presentation: presentationSchema.optional(),
  franche: z.int().nonnegative().optional(),
  hommes: listeCle(troupeDeCreaturesSchema, 'id').optional(),
}), { label: { label: 'libellé', texte: { regime: 'designation' } }, profil: { label: 'profil', texte: { regime: 'technique' } }, faction: { label: 'faction' }, ambitionId: { label: 'Ambition de groupe', texte: { regime: 'technique' } }, franche: { label: 'semaines de contrat' }, hommes: { label: 'hommes' }, presentation: { label: 'présentation' } }).refine(({ faction, franche }) => (franche === 0) === (faction === undefined), { message: 'une compagnie sans faction est une compagnie franche libre (`franche` : 0)' }), { raison: 'la compagnie qu’une partie neuve pose à un lieu : seul le lieu de la carte la déclare', ticket: 5585 });

/** Le tenant JOUÉ d'un lieu ou d'un établissement : une faction, une compagnie, un PNJ ou un héros. */
export type Tenant =
  | TenantDAuteur
  | { compagnie: { id: string } }
  | { pnj: { id: string } }
  | { heros: { id: string } };
