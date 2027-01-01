/**
 * LES VILLES GOUVERNÉES (MyEdO/game#7769), lues et écrites : quel gouvernement administre un lieu, les héros qui y siègent, sa caisse, et
 * ses délibérations ouvertes, une affaire du catalogue ou l'élection à un siège, avec la position de chaque voix. SEUL écrivain de
 * `EtatDeJeu.villes`. EERC 100 l.63 ; EDO 74 l.9-16 ; EDOC 027 l.5-7
 */
import type { DeliberationEnCours, EtatDeVille } from './etatDesCompagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { placeById, type MapPlace } from './worldMap';
import { SEIGNEUR, type Gouvernement } from '../data/schemas/grammaire/gouvernement';
import { collectionDuCatalogue, entreeDe, regle, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { daysPerYear, joursParSemaine } from '../engine/clock';
import { constructionPreferee, prixDeLaConstruction, type SorteABatir } from '../engine/constructions';
import { tenantDe } from '../engine/factions';
import {
  ouvriersDesRues,
  positionsDesSieges,
  recettesDuJour,
  type IssueProposee,
  type NiveauDImpot,
  type Positions,
  type SoinDesRues,
} from '../engine/gouvernement';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { compagnieParId, placeDuHeros } from './compagnies';
import { constructionsOffertes, laRegie } from './constructionsDuLieu';
import { ecrireAuLieu } from './etatsDesLieux';
import { tenantEnPersonne } from './garde';
import { paysDuLieu } from './paysDuLieu';

export type Affaire = EntreeDuDataset<'affairesDeVille'>;
export type VilleEnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Les semaines de revenu que tiennent d'avance la caisse d'une ville et le trésor d'une faction (`noyau/bourseDuLieu.ts`) sans état en partie. Valeur maison. */
export const SEMAINES_D_AVANCE = 8;

/** Une compagnie ou un héros de la partie tient-il le lieu `lieu` en propre, la compagnie `id` si elle est donnée. PUR. */
export function tenueParLaPartie(s: VilleEnJeu, lieu: IdDeLieu, id?: IdDeCompagnie): boolean {
  const tenant = tenantDe(s, { lieu });
  if (tenant === null || 'faction' in tenant) return false;
  const c = id === undefined ? undefined : compagnieParId(s, id);
  return id === undefined || (c !== undefined && tenantEnPersonne(s, lieu, c));
}

/** Le gouvernement qui administre le lieu `place` : le sien, tant que le tient son tenant d'auteur ; tenu en propre par la partie, le même
 *  conseil sous elle, qui en est le seigneur ; pris par une autre faction, il est suspendu. PUR. */
export function gouvernementEnPlace(s: VilleEnJeu, { id: lieu, tenant, gouvernement }: MapPlace): Gouvernement | undefined {
  const joue = tenantDe(s, { lieu });
  if (!gouvernement || joue === null) return undefined;
  if ('faction' in joue) return tenant && 'faction' in tenant && tenant.faction.id === joue.faction.id ? gouvernement : undefined;
  return { ...gouvernement, seigneur: { label: t('ville.seigneurDeLaPartie') } };
}

/** Les âmes du lieu `lieu` que l'impôt frappe (`MapPlace.habitants`) ; aucune où la carte n'en dit rien. PUR. */
const habitantsDe = (s: VilleEnJeu, lieu: IdDeLieu): number => placeById(s.worldMap!, lieu)?.habitants ?? 0;

/** Ce que lève en `jours` jours, une semaine par défaut, l'impôt `impot` au lieu `lieu`, en sous de cuivre : l'unité des caisses et des coûts. PUR. */
export const recettes = (s: VilleEnJeu, lieu: IdDeLieu, impot: NiveauDImpot = 'ordinaire', jours?: number): number => {
  const cat = catalogueDu(s);
  return recettesDuJour(habitantsDe(s, lieu), { pistoles: regle('impot-par-tete-pistoles', cat), imposes: regle('habitants-imposes-pct', cat), joursParAn: daysPerYear(cat), impot }) * (jours ?? joursParSemaine(cat));
};

/** Ce que lève en `jours` jours le lieu `lieu` à l'impôt `impot` : ses recettes (`recettes`), à la part des habitants que la guerre
 *  y a laissés (`paysDuLieu`). PUR. MyEdO/game#7713 */
export const impotLeve = (s: VilleEnJeu, lieu: IdDeLieu, impot: NiveauDImpot = 'ordinaire', jours?: number): number =>
  Math.round((recettes(s, lieu, impot, jours) * paysDuLieu(s, lieu).habitants) / 100);

/** Les ouvriers qu'emploie aux rues la ville `lieu` : aucun, si elle les a laissées (`rues`). PUR. MCLB 30 l.38 */
export const ouvriersDe = (s: VilleEnJeu, lieu: IdDeLieu, rues: SoinDesRues = 'tenues'): number =>
  (rues === 'laissees' ? 0 : ouvriersDesRues(habitantsDe(s, lieu), regle('habitants-par-ouvrier-des-rues', catalogueDu(s))));

/** L'état de la ville `lieu` : celui de la partie, sinon sa caisse de départ. PUR. */
export const villeDe = (s: VilleEnJeu, lieu: IdDeLieu): EtatDeVille => s.villes[lieu] ?? { caisse: recettes(s, lieu) * SEMAINES_D_AVANCE };

/** Écrit la ville `lieu` par `f`. */
export function ecrireLaVille(get: Get, set: Set, lieu: IdDeLieu, f: (v: EtatDeVille) => EtatDeVille): void {
  const ville = villeDe(get(), lieu);
  ecrireAuLieu(get, set, 'villes', lieu, () => f(ville));
}

/** La construction que bâtirait au lieu `lieu` l'issue `issue` (`construit`) : de celles que sa caisse paie, celle qui sert le mieux le thème voulu ; `undefined` : aucune. PUR. MyEdO/game#6075 */
export const constructionDeLIssue = (s: VilleEnJeu, lieu: IdDeLieu, { effects }: Affaire['issues'][number]): SorteABatir | undefined =>
  (effects?.construit === undefined ? undefined : constructionPreferee(constructionsOffertes(s, placeById(s.worldMap!, lieu)!, villeDe(s, lieu).caisse), { [effects.construit]: 1 }));

/** Le coût de l'issue `issue` pour la ville `lieu`, en sous de cuivre : le sien, et le prix de ce qu'elle bâtit. PUR. */
export const coutDeLIssue = (s: VilleEnJeu, lieu: IdDeLieu, issue: Affaire['issues'][number]): number => {
  const batie = constructionDeLIssue(s, lieu, issue);
  return Math.round((issue.coute ?? 0) * recettes(s, lieu)) + (batie ? prixDeLaConstruction(batie) : 0);
};

/** Les affaires qu'un élu propose : celles qui ne naissent pas d'elles-mêmes, hors de celles qui bâtissent quand les lieux ne s'administrent pas (`laRegie`). PUR. EDO 74 l.9 */
export const affairesAProposer = (s: VilleEnJeu): Affaire[] =>
  collectionDuCatalogue('affairesDeVille', catalogueDu(s)).filter((a) => !a.when && (laRegie(s) || !a.issues.some((i) => i.effects?.construit)));

/** Les issues de l'affaire `affaire` que la ville peut payer, et bâtir. PUR. */
export const issuesOuvertes = (s: VilleEnJeu, lieu: IdDeLieu, affaire: Affaire): Affaire['issues'] =>
  affaire.issues.filter((i) => (i.effects?.construit === undefined || constructionDeLIssue(s, lieu, i) !== undefined) && coutDeLIssue(s, lieu, i) <= villeDe(s, lieu).caisse);

/** Les héros qui tiennent une voix du siège `siege` au lieu `lieu`. PUR. */
export const siegesTenus = (s: Pick<Jeu, 'villes'>, lieu: IdDeLieu, siege: string): readonly { readonly id: string }[] => s.villes[lieu]?.tenus?.[siege] ?? [];

/** Le siège que tient le héros `heros` au conseil du lieu `lieu` ; `undefined` : aucun. PUR. */
export const siegeDuHeros = (s: Pick<Jeu, 'villes'>, lieu: IdDeLieu, heros: string): string | undefined =>
  Object.entries(s.villes[lieu]?.tenus ?? {}).find(([, assis]) => assis.some((h) => h.id === heros))?.[0];

/** Le gouvernement `g` tel qu'il siège en partie : chaque héros élu y tient une voix, prise à celles de son siège. PUR. */
export function gouvernementJoue(s: VilleEnJeu, lieu: IdDeLieu, g: Gouvernement): Gouvernement {
  const sieges = g.sieges.flatMap((siege) => {
    const assis = siegesTenus(s, lieu, siege.id);
    if (!assis.length) return [siege];
    const reste = (siege.poids ?? 1) - assis.length;
    return [...(reste > 0 ? [{ ...siege, poids: reste }] : []), ...assis.map(({ id }) => ({ id, label: placeDuHeros(s, id) ? nomDe(placeDuHeros(s, id)!.heros) : siege.label, ...(siege.corps ? { corps: siege.corps } : {}) }))];
  });
  return { ...g, sieges };
}

/** Une délibération ouverte : ce qui se tranche, d'ici quand, et vers quoi penche chaque voix. */
export interface Deliberation {
  readonly label: string;
  readonly echeance: number;
  readonly issues: readonly (IssueProposee & { readonly label: string })[];
  readonly sinon: string;
  /** Ce qu'ont dit les voix, sur les seules issues ouvertes ; `positions` y joint les penchants des autres. */
  readonly dites: Positions;
  readonly positions: Positions;
  readonly duSeigneur?: string | undefined;
  /** Le héros qui se présente à un siège, dont la délibération est l'élection. */
  readonly candidat?: string;
}

const ELECTION = 'election:';
/** Les issues d'une élection. */
export const [ELIRE, ECARTER] = ['elire', 'ecarter'] as const;
/** La clé de la délibération qui élit au siège `siege`. */
export const cleDElection = (siege: string): string => `${ELECTION}${siege}`;
/** Le siège que pourvoit la délibération de clé `cle` ; `undefined` : une affaire. */
export const siegeDeLElection = (cle: string): string | undefined => (cle.startsWith(ELECTION) ? cle.slice(ELECTION.length) : undefined);

/** Les clés des délibérations ouvertes à la ville `lieu`, ses affaires puis ses élections. PUR. */
export const deliberationsOuvertes = ({ affaires = {}, scrutins = {} }: EtatDeVille): string[] => [...Object.keys(affaires), ...Object.keys(scrutins).map(cleDElection)];

/** La délibération ouverte de clé `cle` à la ville `lieu`, sinon l'affaire `cle` telle qu'elle s'ouvrirait (`enProjet`) ; `undefined` : aucune. PUR. */
export function deliberationDe(s: VilleEnJeu, lieu: IdDeLieu, g: Gouvernement, cle: string, enProjet?: DeliberationEnCours): Deliberation | undefined {
  const { affaires, scrutins } = villeDe(s, lieu);
  const siege = siegeDeLElection(cle);
  const ouverte = siege === undefined ? affaires?.[cle] ?? enProjet : scrutins?.[siege];
  if (!ouverte) return undefined;
  const joue = gouvernementJoue(s, lieu, g);
  const lue = (issues: Deliberation['issues']) => {
    const { [SEIGNEUR]: duSeigneur, ...dites } = Object.fromEntries(Object.entries(ouverte.dites ?? {}).filter(([, dite]) => issues.some((i) => i.id === dite)));
    return { echeance: ouverte.echeance, issues, dites, positions: positionsDesSieges(joue, issues, dites), duSeigneur };
  };
  if (siege === undefined) {
    const affaire = entreeDe('affairesDeVille', cle, catalogueDu(s));
    return affaire && { ...lue(issuesOuvertes(s, lieu, affaire)), label: affaire.label, sinon: affaire.sinon.id };
  }
  const { candidat } = scrutins![siege];
  const nom = placeDuHeros(s, candidat.id);
  const issues = [{ id: ELIRE, label: t('ville.election.elire', { heros: nom ? nomDe(nom.heros) : '' }) }, { id: ECARTER, label: t('ville.election.ecarter') }];
  return { ...lue(issues), label: t('ville.election.titre', { siege: g.sieges.find((x) => x.id === siege)?.label ?? siege }), sinon: ECARTER, candidat: candidat.id };
}

/** Les villes de la carte qu'administre un gouvernement. MyEdO/game#7769 */
export const lesVilles = (s: VilleEnJeu) => (s.worldMap?.places ?? []).flatMap((place) => {
  const g = gouvernementEnPlace(s, place);
  return g ? [{ lieu: place.id, g }] : [];
});

/** Les délibérations ouvertes de ces villes (`lesVilles`), chacune à sa clé. MyEdO/game#7769 */
export const lesDeliberations = (s: VilleEnJeu) => lesVilles(s).flatMap(({ lieu, g }) => deliberationsOuvertes(villeDe(s, lieu)).map((id) => ({ ...garanti(deliberationDe(s, lieu, g, id), id, 'délibération ouverte'), id })));
