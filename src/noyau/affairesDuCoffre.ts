/**
 * CE QU'UNE COMPAGNIE FAIT DE SON COFFRE (`noyau/coffre.ts`, MyEdO/game#5215) : elle le vend, elle s'en sert par les Activités de sa
 * faction (`factions.usages`), et qui la bat ou prend son repaire en emporte sa part.
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Id } from '../data/schemas/grammaire/ref';
import { catalogueDu } from '../engine/catalogueDu';
import { tenantDe } from '../engine/factions';
import { toBrass } from '../engine/money';
import { t } from '../i18n';
import type { IdDeLieu } from '../lib/idDeLieu';
import { verser } from './bourseDuLieu';
import { vivantsDe } from './besoinsDeCompagnie';
import { auCoffre, changerLeCoffre, direLeCoffre, refusDePuiserAuCoffre } from './coffre';
import { changerLaCompagnie, compagnieParId, designeLaCompagnie, tenantDeLaCompagnie } from './compagnies';
import { prixDesExemplaires, ventesDuCoffre } from './coursDesBiens';
import type { IdDActivite, IdDeCompagnie, IdDObjetDuCatalogue } from './designations';
import { refusDOuvrirLeFlow, runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import type { GesteFermable } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { refuserGeste } from './refusVisible';
import { refusDAgir } from './sortDesCaptifs';
import { chefDeBande } from './lieutenants';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { GestesDe } from './classesDesActions';

type EnJeu = Jeu & CatalogueDeLaPartie;

/** Ce qui refuse à la compagnie `id` de vendre `n` exemplaires de `objet` de son coffre ; `null` : elle les vend. PUR. */
export function refusDeVendreDuCoffre(s: EnJeu, id: IdDeCompagnie, objet: Id<'trapping'>, n: number): RaisonDuRefus | null {
  return refusDAgir(s, id) ?? refusDePuiserAuCoffre(s, id, objet, n) ?? (prixDesExemplaires(s, id, objet, n) === null ? { motif: 'entiteAbsente', id: objet } : null);
}

/** La compagnie `id` vend `n` exemplaires de `objet` de son coffre, au cours de leur marché. */
function vendre(get: Get, set: Set, id: IdDeCompagnie, objet: Id<'trapping'>, n: number): void {
  const argent = prixDesExemplaires(get(), id, objet, n) ?? 0, ventes = ventesDuCoffre(get(), id, objet, n);
  changerLeCoffre(set, id, objet, -n);
  if (ventes) changerLaCompagnie(set, id, (c) => ({ ...c, ventes }));
  verser(get, set, { compagnie: id }, argent, t('bourse.source.coffre'));
  direLeCoffre(get, id, objet, -n, { argent });
}

/** Les Activités par où la compagnie `id` se sert de son coffre (`factions.usages`). PUR. */
export function usagesDuCoffre(s: EnJeu, id: IdDeCompagnie) {
  const cat = catalogueDu(s);
  return (entreeDe('factions', compagnieParId(s, id)?.faction, cat)?.usages ?? []).flatMap((a) => entreeDe('activities', a, cat) ?? []);
}

/** Ce qui refuse à la compagnie `id` de se servir de son coffre par l'Activité `activite` ; `null` : elle le fait. PUR. */
export function refusDUtiliser(s: EnJeu, id: IdDeCompagnie, activite: string): RaisonDuRefus | null {
  const usage = usagesDuCoffre(s, id).find((a) => a.id === activite), chef = chefDeBande(s, id);
  if (!usage?.flow) return { motif: 'entiteAbsente', id: activite };
  if (!chef) return { motif: 'chefAbsent', compagnie: dataLabel(compagnieParId(s, id)!.label) };
  const etapes = usage.flow.kind === 'sequence' ? usage.flow.etapes : [usage.flow];
  return refusDAgir(s, id) ?? etapes.reduce<RaisonDuRefus | null>((refus, etape) => refus ?? refusDOuvrirLeFlow(s, etape, chef.id), null);
}

/** Le geste par où la compagnie `id` vend `n` exemplaires de `objet` de son coffre. PUR. */
export const gesteDeVendreDuCoffre = (s: EnJeu, id: IdDeCompagnie, objet: Id<'trapping'>, n: number): GesteFermable =>
  ({ geste: { verbe: 'vendreDuCoffre', args: [id, objet, n] }, refus: refusDeVendreDuCoffre(s, id, objet, n) });

/** Celui par où elle s'en sert, par l'Activité `activite`. PUR. */
export const gesteDUtiliserLeCoffre = (s: EnJeu, id: IdDeCompagnie, activite: string): GesteFermable =>
  ({ geste: { verbe: 'utiliserLeCoffre', args: [id, activite] }, refus: refusDUtiliser(s, id, activite) });

/** Les compagnies de l'IA vendent de leur coffre, chaque semaine, ce que leur marché paie encore à sa pleine valeur, et un exemplaire de plus par homme qui
 *  manque à leur effectif de départ (`ProfilDeCompagnie.depart`) ; elles gardent le reste. */
export function menerLesCoffres(get: Get, set: Set): void {
  for (const objet of get().reglageDuTour?.coffre?.objets ?? []) {
    const prix = entreeDe('trappings', objet, catalogueDu(get()))?.price;
    if (!prix || typeof prix !== 'object') continue;
    for (const { id, pilotage } of get().compagnies) {
      if (!pilotage) continue;
      const enStock = () => auCoffre(compagnieParId(get(), id), objet), manque = (get().profilsDeCompagnie[pilotage.profil]?.depart ?? 0) - vivantsDe(get(), id).length;
      if (enStock() && (prixDesExemplaires(get(), id, objet, 1) ?? 0) >= toBrass(prix)) vendre(get, set, id, objet, 1);
      const deTrop = Math.min(manque, enStock());
      if (deTrop > 0 && prixDesExemplaires(get(), id, objet, deTrop) !== null) vendre(get, set, id, objet, deTrop);
    }
  }
}

/** Qui a battu la compagnie `id`, ou pris son repaire. */
type Pilleur = { readonly bataille: readonly IdDeCompagnie[] } | { readonly repaire: IdDeLieu };

/** La bande qui a battu la compagnie `id`, ou qui tient le repaire qu'elle perd, emporte de chaque objet de son coffre la part que dit le réglage
 *  (`ReglageDuTour.coffre`), arrondie au-dessus ; une garde de lieu n'emporte rien. */
export function pillerLeCoffre(get: Get, set: Set, id: IdDeCompagnie, par: Pilleur): void {
  const s = get(), { objets = [], pillage } = s.reglageDuTour?.coffre ?? {};
  const pilleur = s.compagnies.find((c) => c.id !== id && !c.garde && ('bataille' in par ? par.bataille.includes(c.id) : tenantDeLaCompagnie(s, tenantDe(s, { lieu: par.repaire }), c)));
  if (!pillage || !pilleur) return;
  const part = 'bataille' in par ? pillage.bataille : pillage.repaire;
  for (const objet of objets) {
    const n = Math.ceil(auCoffre(compagnieParId(get(), id), objet) * part / 100);
    if (!n) continue;
    changerLeCoffre(set, id, objet, -n);
    changerLeCoffre(set, pilleur.id, objet, n);
    direLeCoffre(get, id, objet, -n, { pilleur: designeLaCompagnie(s, pilleur.id) });
  }
}

/** Les actions que `creerActionsDuCoffre` joue. */
export interface ActionsDuCoffre {
  /** La compagnie `compagnie` vend `nombre` exemplaires de `objet` de son coffre (noyau/affairesDuCoffre). Refus DIT (`refusDeVendreDuCoffre`). MyEdO/game#5215 */
  vendreDuCoffre: (compagnie: IdDeCompagnie, objet: IdDObjetDuCatalogue, nombre: number) => void;
  /** Elle s'en sert par l'Activité `activite` de sa faction (`factions.usages`). Refus DIT (`refusDUtiliser`). MyEdO/game#5215 */
  utiliserLeCoffre: (compagnie: IdDeCompagnie, activite: IdDActivite) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  vendreDuCoffre: { classe: 'invité', qui: 'compagnieArg0' },
  utiliserLeCoffre: { classe: 'invité', qui: 'compagnieArg0' },
} as const satisfies GestesDe<ActionsDuCoffre>;

export function creerActionsDuCoffre(get: Get, set: Set) {
  return {
    vendreDuCoffre: (compagnie: IdDeCompagnie, objet: IdDObjetDuCatalogue, nombre: number) => {
      const refus = refusDeVendreDuCoffre(get(), compagnie, objet as Id<'trapping'>, nombre);
      if (refus) refuserGeste(get, set, refus);
      else vendre(get, set, compagnie, objet as Id<'trapping'>, nombre);
    },
    utiliserLeCoffre: (compagnie: IdDeCompagnie, activite: IdDActivite) => {
      const refus = refusDUtiliser(get(), compagnie, activite);
      if (refus) return void refuserGeste(get, set, refus);
      const usage = usagesDuCoffre(get(), compagnie).find((a) => a.id === activite)!;
      jouerFlowEntier(runFlow(get, set, usage.flow!, dataLabel(usage.label), { heroId: chefDeBande(get(), compagnie)!.id }));
    },
  } satisfies FabriqueDuNoyau;
}
