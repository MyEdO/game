/** LA RÉSERVE EN SCÈNE (MyEdO/game#5215) : ce que la bande a mis de côté et ce que chaque rivale en a, sur ce qu'il en faut pour l'emporter, puis ce
 *  qu'elle peut en faire. Le noyau juge (`refusDeVendreDuCoffre`, `refusDUtiliser`). Lecteur PUR. */
import {
  argentEnMots, auCoffre, catalogueDu, compagnieParId, entreeDe, fromBrass, iconeDeLObjet, prixDesExemplaires, refusDeVendreDuCoffre, refusDUtiliser, usagesDuCoffre, type Catalogue, type Jeu,
} from '../noyau/index';
import { texteDesIssues } from '../data/schemas/catalogue/enjeux';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { ecuDe } from './citeEnScene';
import { voiesDuNoyau } from './commerce';
import type { Blason, Bouton } from './elements';

export interface ReserveEnScene {
  titre: string; objet: string; icone: string;
  /** Ce que la bande en a, et ce qu'il lui en faut pour l'emporter ; `null` : on ne l'emporte pas ainsi. */
  n: number; but: number | null;
  /** Les bandes de la cité, la plus riche d'abord. */
  bandes: { id: string; nom: string; ecu: string | Blason; n: number; nous: boolean }[];
  gestes: { titre: string; valeurs: readonly Bouton[]; tenu: Bouton };
}

/** Ce que la condition `c` demande au coffre d'une compagnie ; `null` : rien. */
function seuilDuCoffre(c: Condition): number | null {
  if (c.kind === 'coffre') return c.min;
  return c.kind === 'all' || c.kind === 'any' ? c.of.map(seuilDuCoffre).find((n) => n !== null) ?? null : null;
}

/** La réserve de la bande de la partie `jeu`, `geste` celui que le joueur songe à faire ; `null` : les bandes n'en ont pas. */
export function reserveEnScene(jeu: Jeu & { readonly catalogue?: Catalogue }, geste: string | null): ReserveEnScene | null {
  const s = { ...jeu, catalogue: catalogueDu(jeu) }, cat = s.catalogue, groupe = s.compagnieDuGroupe;
  const [objet] = s.reglageDuTour?.coffre?.objets ?? [], nous = compagnieParId(s, groupe);
  if (!objet || !nous) return null;
  const n = auCoffre(nous, objet), nom = entreeDe('trappings', objet, cat)?.label ?? objet;
  const vendre = (combien: number) => ({
    id: `vendre/${combien}`, nom: t(combien === 1 ? 'ecran.reserveDeLaBande.vendreUn' : 'ecran.reserveDeLaBande.vendreTout', { n: combien }), dessin: 'ressource/bourse' as const,
    geste: { geste: { verbe: 'vendreDuCoffre' as const, args: [groupe, objet, combien] as [string, string, number] }, refus: refusDeVendreDuCoffre(s, groupe, objet, combien) },
    exige: t(combien === 1 ? 'ecran.reserveDeLaBande.cours' : 'ecran.reserveDeLaBande.baisse'), prix: argentEnMots(fromBrass(prixDesExemplaires(s, groupe, objet, combien) ?? 0)),
  });
  const choix = voiesDuNoyau(t('ecran.reserveDeLaBande.quoiFaire'), [
    ...usagesDuCoffre(s, groupe).map((usage) => ({
      id: `usage/${usage.id}`, nom: dataLabel(usage.label), dessin: usage.icon ?? iconeDeLObjet({ trappingId: objet }, cat), exige: usage.stake ? texteDesIssues(usage.stake) : '',
      geste: { geste: { verbe: 'utiliserLeCoffre' as const, args: [groupe, usage.id] as [string, string] }, refus: refusDUtiliser(s, groupe, usage.id) },
      prix: t('ecran.reserveDeLaBande.cout', { n: coutDe(usage.flow) }),
    })),
    vendre(1), ...(n > 1 ? [vendre(n)] : []),
  ], cat);
  return {
    titre: t('ecran.reserveDeLaBande.titre'), objet: nom, icone: iconeDeLObjet({ trappingId: objet }, cat), n,
    but: (s.campaignNarratif?.clotures ?? []).filter((c) => !c.perdue).map((c) => seuilDuCoffre(c.when)).find((x) => x !== null) ?? null,
    bandes: s.compagnies.filter((c) => !c.garde && c.faction !== undefined && entreeDe('factions', c.faction, cat)?.usages).map((c) => ({ id: c.id, nom: c.id === groupe ? t('ecran.reserveDeLaBande.nous') : dataLabel(c.label), ecu: ecuDe(c.faction, cat), n: auCoffre(c, objet), nous: c.id === groupe }))
      .sort((a, b) => b.n - a.n || Number(b.nous) - Number(a.nous)),
    gestes: { titre: choix.libelle, valeurs: choix.valeurs, tenu: choix.valeurs.find((b) => b.id === geste) ?? choix.valeurs.find((b) => b.presse) ?? choix.valeurs[0] },
  };
}

/** Les exemplaires que l'enchaînement `flow` tire du coffre. */
function coutDe(flow: ReturnType<typeof usagesDuCoffre>[number]['flow']): number {
  if (flow?.kind === 'sequence') return flow.etapes.reduce((n, f) => n + coutDe(f), 0);
  return flow?.kind === 'effet' && flow.effet.type === 'changerLeCoffre' ? Math.max(0, -flow.effet.nombre) : 0;
}
