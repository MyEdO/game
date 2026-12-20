/** Les gardes d'un plan mis en page (`PlanMisEnPage`, `planDepuis`) à chacun de ses niveaux de zoom, jouées sur une carte
 *  du commun et sur celle d'un projet. MyEdO/game#5642, MyEdO/game#5651 */
import { boitesAuNiveau, coupe, coupeLeTrait, type Boite, type PlanMisEnPage } from './carteEnVue';

const contient = (a: Boite, b: Boite) => a.x <= b.x && a.y <= b.y && b.x + b.l <= a.x + a.l && b.y + b.h <= a.y + a.h;

/** Chaque faute du plan `p`, à chacun de ses niveaux : un texte hors du cadre à un niveau qui rapproche la carte, qui coupe un autre texte ou un symbole
 *  montré (celui de son lieu compris) ou, sous le niveau le plus fort, le trait d'une route d'un autre lieu (`nomsSurLesRoutes`), hors de l'emprise, un nom en cartouche hors de son ruban, ou un symbole hors de l'emprise ; un lieu sans nom au niveau le plus fort. Un lieu porte son étiquette et
 *  son niveau d'apparition ensemble. */
export function fautesDuPlan(p: PlanMisEnPage): string[] {
  const cadre = { x: 0, y: 0, l: p.cadre.w, h: p.cadre.h };
  const e = { x: p.emprise.x * p.cadre.w, y: p.emprise.y * p.cadre.h, l: p.emprise.largeur * p.cadre.w, h: p.emprise.hauteur * p.cadre.h };
  return [
    ...p.lieux.filter((l) => (l.etiquette === null) !== (l.apparition === null)).map((l) => `${l.id} : étiquette et apparition dépareillées`),
    ...p.lieux.filter((l) => l.apparition === null).map((l) => `${l.id} sans nom au niveau ${p.niveaux[p.niveaux.length - 1]}`),
    ...p.niveaux.flatMap((z, n) => {
      const { symboles, textes, montres } = boitesAuNiveau(p, n, 1);
      return [
        ...symboles.flatMap((b, j) => (contient(e, b) ? [] : [`z=${z} symbole de ${p.lieux[j].id} hors de l'emprise`])),
        ...(n < p.niveaux.length - 1 ? nomsSurLesRoutes(p, n) : []),
        ...textes.flatMap((t, i) => [
          ...(t.cartouche && !contient(t.cartouche.ruban, t.cartouche.nom) ? [`z=${z} ${t.id} hors de son ruban`] : []),
          ...t.boites.flatMap((b) => [
            ...(n === 0 || contient(cadre, b) ? [] : [`z=${z} ${t.id} hors du cadre`]),
            ...(contient(e, b) ? [] : [`z=${z} ${t.id} hors de l'emprise`]),
            ...textes.slice(i + 1).filter((o) => o.boites.some((ob) => coupe(ob, b))).map((o) => `z=${z} ${t.id} coupe le nom de ${o.id}`),
            ...p.lieux.filter((_, j) => montres[j] && coupe(symboles[j], b)).map((l) => `z=${z} ${t.id} coupe le symbole de ${l.id}`),
          ]),
        ]),
      ];
    }),
  ];
}

/** Chaque nom montré du plan `p` au niveau d'indice `n` qui coupe le trait d'une route qui ne part pas de son lieu
 *  (`coupeLeTrait`). MyEdO/game#5708 */
export function nomsSurLesRoutes(p: PlanMisEnPage, n: number): string[] {
  const { textes, traits } = boitesAuNiveau(p, n, 1);
  return textes.flatMap((t) => p.routes.filter((r, j) => r.de !== t.id && r.vers !== t.id && t.boites.some((b) => coupeLeTrait(b, traits[j]))).map((r) => `z=${p.niveaux[n]} ${t.id} coupe la route ${r.route}`));
}
