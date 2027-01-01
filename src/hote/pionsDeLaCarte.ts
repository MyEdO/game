import { garanti } from '../lib/garanti';
import {
  type PlanMisEnPage,
  boitesAuNiveau,
  coupe,
  tenantDeLaMarque,
  type LieuMisEnPage,
  type CompagnieDuPlan,
  couperLeTrajet,
  type EndroitDeLaCarte,
  ARMES_DU_LIEU,
  ECU,
  type Etiquette,
  montreAuNiveau,
} from '../noyau/index';

/** La boîte `b` du plan `monde`, au repère de son cadre, ne coupe-t-elle aucun nom montré au niveau d'indice `niveau`,
 *  chaque nom à l'échelle `echelle` autour de son pivot (`boitesAuNiveau`). Le même pour tout hôte
 *  (`hotes/pions/compagnies.ts`, `piedsDesPions`). PUR. */
export function horsDesNoms(monde: PlanMisEnPage, niveau: number, echelle: number): (b: { x: number; y: number; l: number; h: number }) => boolean {
  const noms = boitesAuNiveau(monde, niveau, echelle).textes.flatMap((t) => t.boites);
  return (b) => !noms.some((n) => coupe(n, b));
}

/** Les jetons de teinte d'une faction sur la carte, du kit (`hotes/kit/jetons.css`) : une teinte par rang, au-delà
 *  elles reviennent ; puis celle d'une compagnie sans faction. */
const TEINTES = Array.from({ length: 12 }, (_, n) => `carte-teinte-${n}`);
const SANS_FACTION = 'carte-sans-faction';

/** Ce que la teinte d'une faction lit d'elle : son id, et sa couleur au catalogue (absente sans elle). */
interface FactionTeintee { readonly id: string; readonly couleur?: string }

/** La teinte de chaque faction du plan `monde`, celles de ses compagnies et des tenants que portent ses marques
 *  (`tenantDeLaMarque`) : sa couleur au catalogue (`Faction.couleur`, `#rrggbb`), sinon le jeton `carte-teinte-<n>` de son
 *  rang, triée par id, parmi celles qui n'en ont pas ; sans faction, `carte-sans-faction`. Le même pour tout hôte
 *  (`hotes/pions/carte.ts`, `planDeLaCarte`). MyEdO/game#5858, MyEdO/game#5989, MyEdO/game#5985, MyEdO/game#7563 PUR. */
export function teintesDesFactions(monde: Pick<PlanMisEnPage, 'compagnies' | 'lieux'>): (faction: FactionTeintee | null) => string {
  const ids = [...new Set([
    ...monde.compagnies.flatMap((c) => (c.faction && !c.faction.couleur ? [c.faction.id] : [])),
    ...monde.lieux.flatMap((l) => {
      const t = tenantDeLaMarque(l);
      return t?.genre === 'faction' && !t.couleur ? [t.id] : [];
    }),
  ])].sort();
  return (f) => (f ? f.couleur ?? TEINTES[ids.indexOf(f.id) % TEINTES.length] : SANS_FACTION);
}

/** La faction du tenant du lieu `l` du plan `monde` : la sienne, celle de la compagnie qui le tient ; `null` : aucune.
 *  PUR. */
function factionDuTenant(monde: Pick<PlanMisEnPage, 'compagnies'>, l: Pick<LieuMisEnPage, 'tenant'>): FactionTeintee | null {
  const t = l.tenant;
  if (t?.genre === 'faction') return t;
  return t?.genre === 'compagnie' ? monde.compagnies.find((c) => c.id === t.id)?.faction ?? null : null;
}

/** La teinte de l'écu que porte la marque du lieu `l` du plan `monde` (`tenantDeLaMarque`), celle de la faction de son
 *  tenant (`teintesDesFactions`, `factionDuTenant`) ; `null` : aucun écu. Le même pour tout hôte. MyEdO/game#7024 PUR. */
export function teinteDeLEcu(monde: Pick<PlanMisEnPage, 'compagnies' | 'lieux'>, l: Pick<LieuMisEnPage, 'tenant' | 'sortie'>): string | null {
  return tenantDeLaMarque(l) ? teintesDesFactions(monde)(factionDuTenant(monde, l)) : null;
}

/** Le point du lieu `id` du plan `monde`, en fractions du plan. PUR. */
export const pointDuLieuDuPlan = (monde: Pick<PlanMisEnPage, 'lieux'>, id: string) => {
  const l = garanti(monde.lieux.find((x) => x.id === id), id, 'lieu du plan');
  return { x: l.x, y: l.y };
};

/** Le point de la compagnie `c` du plan `monde`, en fractions du plan : son lieu, ou le point de sa marche, à la part
 *  faite du tracé de sa route (`couperLeTrajet`). PUR. MyEdO/game#7308 */
export function pointDeLaCompagnie(monde: Pick<PlanMisEnPage, 'lieux' | 'routes' | 'cadre'>, c: CompagnieDuPlan): { x: number; y: number } {
  return 'lieu' in c.ou ? pointDuLieuDuPlan(monde, c.ou.lieu) : couperLeTrajet(monde, c.ou.marche, c.ou.marche.part).reste[0];
}

/** Les sommets qui restent à la compagnie `c` du plan `monde` devant elle, jusqu'au lieu qu'elle vise, en fractions du
 *  plan ; aucun quand elle se tient à un lieu. PUR. MyEdO/game#7308 */
export const resteDuTrajet = (monde: Pick<PlanMisEnPage, 'lieux' | 'routes' | 'cadre'>, c: CompagnieDuPlan): readonly { x: number; y: number }[] =>
  ('lieu' in c.ou ? [] : couperLeTrajet(monde, c.ou.marche, c.ou.marche.part).reste.slice(1));

/** Le point de l'endroit `ou` du plan `monde`, en fractions du plan : son lieu, ou le milieu du tracé de sa route. PUR.
 *  MyEdO/game#7308 */
export function pointDeLEndroit(monde: Pick<PlanMisEnPage, 'lieux' | 'routes' | 'cadre'>, ou: EndroitDeLaCarte): { x: number; y: number } {
  if ('lieu' in ou) return pointDuLieuDuPlan(monde, ou.lieu);
  const { route, entre: [de, vers] } = ou;
  return couperLeTrajet(monde, { route, de, vers }, 0.5).reste[0];
}

/** La largeur d'un pion de compagnie, en symboles de lieu. */
export const LARGEUR_DU_PION = 0.62;
/** Le pion d'une compagnie, un écu (`ECU`), en largeurs de son écu : son effectif seul au corps `effectif.corps`, centré
 *  `effectif.haut` au-dessus de sa pointe ; sous l'emblème de sa faction, le disque de rayon `disque.rayon` centré
 *  `disque.haut` au-dessus d'elle porte l'emblème large de `disque.embleme`, et l'effectif passe au corps
 *  `sousLEmbleme.corps`, centré `sousLEmbleme.haut` au-dessus d'elle. Le même pour tout hôte. MyEdO/game#5985 */
const PION = {
  effectif: { corps: 0.62, haut: 0.68 },
  disque: { rayon: 0.3, haut: 0.78, embleme: 0.46 },
  sousLEmbleme: { corps: 0.34, haut: 0.32 },
} as const;
/** Les proportions des armes de la carte du monde que chaque hôte trace : celles d'un lieu (`ARMES_DU_LIEU`), le
 *  contour d'un écu (`ECU`) et le pion d'une compagnie (`PION`). */
export const HERALDIQUE_DE_LA_CARTE = { armes: ARMES_DU_LIEU, ecu: ECU, pion: PION } as const;

/** Où se plante le pion de chaque compagnie du plan `monde` au niveau d'indice `niveau`, ses noms à l'échelle `echelle`,
 *  au repère du cadre : la pointe de son écu. Les compagnies d'un même lieu côte à côte, au-dessus du milieu de son
 *  symbole, une compagnie en marche à son point ; sinon dessous, à droite puis à gauche de lui : à la première place où
 *  la rangée ne couvre aucun nom montré (`horsDesNoms`), la première quand toutes en couvrent un. Le même pour tout
 *  hôte (`hotes/pions/compagnies.ts`, `planDeLaCarte`). MyEdO/game#5858, MyEdO/game#5985 PUR. */
export function piedsDesPions(monde: PlanMisEnPage, niveau: number, echelle: number): ReadonlyMap<string, { x: number; y: number }> {
  const { w: L, h: H } = monde.cadre;
  const cote = (monde.symbole * L) / monde.niveaux[niveau];
  const largeur = cote * LARGEUR_DU_PION;
  const pas = largeur * 1.1;
  const haut = largeur * ECU.hauteur;
  const libre = horsDesNoms(monde, niveau, echelle);
  const rangees = new Map<string, CompagnieDuPlan[]>();
  for (const c of monde.compagnies) {
    const cle = 'lieu' in c.ou ? c.ou.lieu : c.id;
    rangees.set(cle, [...(rangees.get(cle) ?? []), c]);
  }
  return new Map([...rangees.values()].flatMap((rangee) => {
    const p = pointDeLaCompagnie(monde, rangee[0]);
    const [x, y] = [p.x * L, p.y * H];
    const long = largeur + pas * (rangee.length - 1);
    const places = [
      [0, 'lieu' in rangee[0].ou ? -cote * 0.15 : 0], [0, cote / 2 + haut], [cote / 2 + long / 2, haut / 2], [-cote / 2 - long / 2, haut / 2],
    ];
    const [dx, dy] = places.find(([dx, dy]) => libre({ x: x + dx - long / 2, y: y + dy - haut, l: long, h: haut })) ?? places[0];
    return rangee.map((c, i) => [c.id, { x: x + dx + (i - (rangee.length - 1) / 2) * pas, y: y + dy }] as const);
  }));
}

/** Le nom posé du lieu `l` montré au niveau de zoom d'indice `niveau` (`montreAuNiveau`), `null` sinon. Le même
 *  pour tout hôte (`hotes/pions/carte.ts`, `pointDuLieu`). PUR. */
export function etiquetteAuNiveau(l: Pick<LieuMisEnPage, 'etiquette' | 'apparition'>, niveau: number): Etiquette | null {
  return montreAuNiveau(l, niveau) ? l.etiquette : null;
}

/** Le symbole du lieu `l` du plan `plan` au niveau de zoom d'indice `niveau` et son échelle : entier là où il se montre
 *  (`montreAuNiveau`), à l'échelle d'un lieu sans nom (`PlanMisEnPage.echelleSansNom`) avant ; `null` : le lieu n'a pas
 *  de symbole, il est un point. Le même pour tout hôte (`hotes/pions/carte.ts`, `pointDuLieu`). MyEdO/game#5728 PUR. */
export function marqueAuNiveau(plan: Pick<PlanMisEnPage, 'echelleSansNom'>, l: Pick<LieuMisEnPage, 'symbole' | 'apparition'>, niveau: number): { symbole: string; echelle: number } | null {
  return l.symbole ? { symbole: l.symbole, echelle: montreAuNiveau(l, niveau) ? 1 : plan.echelleSansNom } : null;
}
