/**
 * CE QU'UN HOMME A ENCORE À ACHETER, ET OÙ (MyEdO/game#5215) — l'équipement que son plan attend à son niveau de carrière et au suivant
 * (`equipementManquant`), les dotations du niveau suivant qui lui cocheraient une case (`objetsACocher`), et chaque quartier qui les vend à sa compagnie, à son prix, le sien d'abord ; puis, pour toute la compagnie, qui
 * veut quoi. Lecteurs PURS.
 */
import { objetsACocher } from '../engine/casesDeCarriere';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogEntryOf } from '../engine/articles';
import { toBrass, type Money } from '../engine/money';
import type { Combatant } from '../engine/types';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import { garanti } from '../lib/garanti';
import { tenantDe } from '../engine/factions';
import { vivantsDe } from './besoinsDeCompagnie';
import { campDe } from './camps';
import { munitionSansArme } from './comptoirEnVue';
import { compagnieDeLaPlace, compagnieParId, membreParId, placeDuHeros } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import { parseRefKey } from '../engine/careerSlots';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { etalsDAilleurs } from './merchantFlow';
import type { PrixAuCoffre } from './offreDuMarchand';
import { equipementManquant, niveauxAEquiper, planDe } from './monde/planDuNiveau';

type Etat = Jeu & Partial<CatalogueDeLaPartie>;

/** Un quartier qui vend l'objet, sous l'article `article` : son camp (`camp`), ou un autre, la faction qui le tient contre elle (`tenuPar`), si l'échoppe lui est ouverte, son
 *  prix, et s'il s'y fabrique au lieu de s'y prendre (`surCommande`). */
export interface VenteEnVue { article: string; lieu: IdDeLieu; nom: string; echoppe: string; camp: boolean; tenuPar: Id<'faction'> | null; ouverte: boolean; prix: Money; coffre?: PrixAuCoffre; surCommande: boolean }
/** Un objet que veut un membre, et où il se vend, le plus à portée d'abord ; aucune vente : nul quartier ne l'a cette semaine. `coche` : l'acquérir lui coche une case de carrière. CRB 018 l.25 */
export interface ObjetVoulu { id: string; nom: string; ventes: VenteEnVue[]; coche: boolean }
/** Les objets qu'il lui faut pour le niveau `niveau`, celui qu'il a ou un suivant. */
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
/** La vente la plus à portée d'abord : chez elle, puis où elle entre, puis ailleurs ; en rayon avant la commande, la moins chère. */
const aPortee = (a: VenteEnVue, b: VenteEnVue): number => proche(a) - proche(b) || Number(a.surCommande) - Number(b.surCommande) || enSous(a) - enSous(b);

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
        article: l.id, lieu: p.id, nom: p.label, echoppe: echoppe.id, camp: p.id === chezElle, tenuPar: faction === undefined || faction === elle.faction ? null : faction, ouverte,
        prix: l.prix, ...(l.coffre ? { coffre: l.coffre } : {}), surCommande: l.surCommande !== undefined,
      });
    }
  }
  for (const ventes of rendu.values()) ventes.sort(aPortee);
  return rendu;
}

/** Ce que chacun des `membres` de la compagnie `compagnie` a encore à acheter, rang par rang, et où (`ventesDesObjets`) : les objets de son plan
 *  (`voulusParRang`), puis, au rang suivant, pour chaque case qu'ils laissent à cocher (`objetsACocher`), l'objet en vente le plus à portée. PUR. CRB 018 l.25 */
function achatsDe(s: Etat, compagnie: IdDeCompagnie, membres: readonly Combatant[]): AchatsDuRang[][] {
  const cat = catalogueDu(s), voulus = membres.map((c) => ({ c, rangs: voulusParRang(c, cat), cases: planDe(c, cat) ? objetsACocher(c, cat) : [] }));
  const ventes = ventesDesObjets(s, compagnie, new Set(voulus.flatMap((v) => [...v.rangs.flatMap((r) => r.ids), ...v.cases.flat()])));
  const objet = (id: string, coche: boolean): ObjetVoulu => ({ id, nom: garanti(catalogEntryOf(id, cat), id, 'objet voulu').label, ventes: ventes.get(id)!, coche });
  return voulus.map(({ c, rangs, cases }) => {
    const duPlan = new Set(rangs.flatMap((r) => r.ids)), suivant = (c.careerLevel ?? 1) + 1;
    const enPlus = new Set(cases.filter((ids) => !ids.some((id) => duPlan.has(id)))
      .flatMap((ids) => ids.filter((id) => ventes.get(id)!.length).sort((a, b) => aPortee(ventes.get(a)![0], ventes.get(b)![0])).slice(0, 1)));
    const aCocher = new Set(cases.flat());
    return [...new Set([...rangs.map((r) => r.niveau), ...(enPlus.size ? [suivant] : [])])].sort((a, b) => a - b).map((niveau) => ({
      niveau, objets: [...(rangs.find((r) => r.niveau === niveau)?.ids ?? []).map((id) => objet(id, aCocher.has(id))), ...(niveau === suivant ? [...enPlus].map((id) => objet(id, true)) : [])],
    }));
  });
}

/** Ce que le membre `heroId` a encore à acheter, rang par rang, et où (`achatsDe`) ; vide sans plan. PUR. */
export function achatsEnVue(s: Etat, heroId: string): AchatsDuRang[] {
  const place = placeDuHeros(s, heroId), c = place && membreParId(s, heroId);
  return c ? achatsDe(s, compagnieDeLaPlace(s, place), [c])[0] : [];
}

/** Un objet que veulent des membres de la compagnie, et ceux qui le veulent (`qui`). */
export interface BesoinDeLaBande extends ObjetVoulu { qui: string[] }

/** Ce que veulent les vivants de la compagnie `compagnie` au premier rang où il leur en manque (`achatsDe`), chaque objet une fois avec ceux qui le veulent, une munition de qui a l'arme qu'elle charge,
 *  et où il se vend ; `coche` : à l'un d'eux au moins. PUR. */
export function besoinsDeLaBande(s: Etat, compagnie: IdDeCompagnie): BesoinDeLaBande[] {
  const cat = catalogueDu(s), membres = vivantsDe(s, compagnie), besoins = new Map<string, BesoinDeLaBande>();
  achatsDe(s, compagnie, membres).forEach(([premier], i) => {
    for (const o of premier?.objets ?? []) {
      if (munitionSansArme(s, membres[i], o.id, cat)) continue;
      const deja = besoins.get(o.id);
      besoins.set(o.id, { ...o, coche: o.coche || !!deja?.coche, qui: [...deja?.qui ?? [], membres[i].id] });
    }
  });
  return [...besoins.values()];
}
