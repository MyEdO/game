/**
 * CE QU'UN HOMME A ENCORE À ACHETER, ET OÙ (MyEdO/game#5215) — l'équipement que son plan attend à son niveau de carrière et au suivant
 * (`equipementManquant`), et chaque quartier qui le vend à sa compagnie, à son prix, le sien d'abord ; puis, pour toute la compagnie, qui
 * veut quoi. Lecteurs PURS.
 */
import { catalogueDu } from '../engine/catalogueDu';
import { toBrass, type Money } from '../engine/money';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import { garanti } from '../lib/garanti';
import { tenantDe } from '../engine/factions';
import { vivantsDe } from './besoinsDeCompagnie';
import { campDe } from './camps';
import { compagnieDeLaPlace, compagnieParId, membreParId, placeDuHeros } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import { parseRefKey } from '../engine/careerSlots';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { etalsDAilleurs } from './merchantFlow';
import type { PrixAuCoffre } from './offreDuMarchand';
import { equipementManquant, niveauxAEquiper, planDe } from './monde/planDuNiveau';

type Etat = Jeu & Partial<CatalogueDeLaPartie>;

/** Un quartier qui vend l'objet : son camp (`camp`), ou un autre, la faction qui le tient contre elle (`tenuPar`), si l'échoppe lui est ouverte, son
 *  prix, et s'il s'y fabrique au lieu de s'y prendre (`surCommande`). */
export interface VenteEnVue { lieu: IdDeLieu; nom: string; echoppe: string; camp: boolean; tenuPar: Id<'faction'> | null; ouverte: boolean; prix: Money; coffre?: PrixAuCoffre; surCommande: boolean }
/** Un objet que veut un plan, et où il se vend, le plus à portée d'abord ; aucune vente : nul quartier ne l'a cette semaine. */
export interface ObjetVoulu { id: string; nom: string; ventes: VenteEnVue[] }
/** Les objets que son plan attend au niveau `niveau`, celui qu'il a ou le suivant. */
export interface AchatsDuRang { niveau: number; objets: ObjetVoulu[] }

/** Les objets que le plan de `c` attend et qu'il n'a pas, à son niveau, puis au premier des suivants qui en attend d'autres. */
function voulusParRang(c: Combatant, cat: Parameters<typeof planDe>[1]): { niveau: number; ids: string[] }[] {
  const plan = planDe(c, cat);
  if (!plan) return [];
  const vus = new Set<string>();
  return niveauxAEquiper(plan, c.careerLevel ?? 1).slice(0, 2).flatMap((niveau) => {
    const ids = equipementManquant({ ...c, careerLevel: niveau }, cat).map(({ ref }) => ref.id).filter((id) => !vus.has(id) && !!vus.add(id));
    return ids.length ? [{ niveau, ids }] : [];
  });
}

/** Le prix de la ligne `l`, celui que rend le tri. */
const enSous = (v: VenteEnVue): number => toBrass(v.prix);
const proche = (v: VenteEnVue): number => (v.ouverte ? (v.camp ? 0 : 1) : 2);

/** Où la compagnie `compagnie` trouverait chacun des objets `ids` cette semaine : aux lieux de la carte d'un tour de campagne, hors les camps des
 *  autres, sinon au seul lieu où elle se tient ; chez elle d'abord, puis où elle entre, puis chez les autres, du moins cher au plus cher. PUR. */
export function ventesDesObjets(s: Etat, compagnie: IdDeCompagnie, ids: ReadonlySet<string>): ReadonlyMap<string, VenteEnVue[]> {
  const cat = catalogueDu(s), etat = { ...s, catalogue: cat };
  const elle = garanti(compagnieParId(s, compagnie), compagnie, 'compagnie qui achète');
  const chezElle = campDe(s, elle), autres = new Set(s.compagnies.flatMap((c) => (c.id === compagnie ? [] : campDe(s, c) ?? [])));
  const lieux = (s.worldMap?.places ?? []).filter((p) => (s.reglageDuTour ? p.id === chezElle || !autres.has(p.id) : p.id === elle.position?.lieu));
  const rendu = new Map<string, VenteEnVue[]>([...ids].map((id) => [id, []]));
  if (ids.size) for (const p of lieux) {
    const tenant = tenantDe(s, { lieu: p.id });
    const faction = tenant === null ? undefined : 'faction' in tenant ? tenant.faction.id : 'compagnie' in tenant ? compagnieParId(s, tenant.compagnie.id)?.faction : undefined;
    for (const { echoppe, ouverte, lignes } of etalsDAilleurs(etat, compagnie, p.id, ids)) for (const l of lignes) {
      if (!l.prix) continue;
      rendu.get(parseRefKey(l.id).id)!.push({
        lieu: p.id, nom: p.label, echoppe: echoppe.id, camp: p.id === chezElle, tenuPar: faction === undefined || faction === elle.faction ? null : faction, ouverte,
        prix: l.prix, ...(l.coffre ? { coffre: l.coffre } : {}), surCommande: l.surCommande !== undefined,
      });
    }
  }
  for (const ventes of rendu.values()) ventes.sort((a, b) => proche(a) - proche(b) || Number(a.surCommande) - Number(b.surCommande) || enSous(a) - enSous(b));
  return rendu;
}

/** Ce que le membre `heroId` a encore à acheter pour son plan, rang par rang, et où (`ventesDesObjets`) ; vide sans plan. PUR. */
export function achatsEnVue(s: Etat, heroId: string): AchatsDuRang[] {
  const place = placeDuHeros(s, heroId), c = place && membreParId(s, heroId);
  if (!c) return [];
  const cat = catalogueDu(s), rangs = voulusParRang(c, cat);
  const ventes = ventesDesObjets(s, compagnieDeLaPlace(s, place), new Set(rangs.flatMap((r) => r.ids)));
  return rangs.map(({ niveau, ids }) => ({ niveau, objets: ids.map((id) => ({ id, nom: garanti(entreeDe('trappings', id, cat), id, 'objet du plan').label, ventes: ventes.get(id)! })) }));
}

/** Un objet que veulent des membres de la compagnie (`quiVeutQuoi`). */
export interface BesoinDeLaBande extends ObjetVoulu { qui: string[] }

/** Les vivants de la compagnie `compagnie` qui veulent chaque objet : ce que leur plan attend au premier rang où il leur en manque (`voulusParRang`). PUR. */
export function quiVeutQuoi(s: Etat, compagnie: IdDeCompagnie): ReadonlyMap<string, string[]> {
  const cat = catalogueDu(s), qui = new Map<string, string[]>();
  for (const h of vivantsDe(s, compagnie)) for (const id of voulusParRang(h, cat)[0]?.ids ?? []) qui.set(id, [...qui.get(id) ?? [], h.id]);
  return qui;
}

/** Ce que veulent les vivants de la compagnie `compagnie` (`quiVeutQuoi`), chaque objet une fois avec ceux qui le veulent, et où il se vend. PUR. */
export function besoinsDeLaBande(s: Etat, compagnie: IdDeCompagnie): BesoinDeLaBande[] {
  const cat = catalogueDu(s), qui = quiVeutQuoi(s, compagnie);
  const ventes = ventesDesObjets(s, compagnie, new Set(qui.keys()));
  return [...qui].map(([id, eux]) => ({ id, nom: garanti(entreeDe('trappings', id, cat), id, 'objet du plan').label, ventes: ventes.get(id)!, qui: eux }));
}
