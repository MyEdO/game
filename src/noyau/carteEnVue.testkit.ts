/** Les gardes d'un plan mis en page (`PlanMisEnPage`, `planDepuis`) à chacun de ses niveaux de zoom, jouées sur une carte
 *  du commun et sur celle d'un projet. MyEdO/game#5642, MyEdO/game#5651 */
import { CADRE_DES_MOTIFS } from '../data/schemas/motifs';
import type { PlanMisEnPage } from './carteEnVue';

/** La chasse d'un caractère mesurée sur la police rendue (IM Fell, `hotes/kit/kit.css`), en corps : le Fell, le Fell SC en
 *  capitales. */
const FELL = 0.585;
const FELL_SC = 0.82;
type Boite = { x: number; y: number; l: number; h: number };
const coupe = (a: Boite, b: Boite) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;
const contient = (a: Boite, b: Boite) => a.x <= b.x && a.y <= b.y && b.x + b.l <= a.x + a.l && b.y + b.h <= a.y + a.h;

/** Chaque symbole et chaque texte montré du plan `p` à son niveau d'indice `n`, en unités de son cadre : tailles et
 *  décalages divisés par le zoom du niveau, la boîte du texte à la chasse mesurée, son halo compris, ancrée comme l'hôte
 *  l'ancre. */
export function boitesAuNiveau(p: PlanMisEnPage, n: number) {
  const { w, h } = p.cadre;
  const z = p.niveaux[n];
  const cote = (p.symbole * w) / z;
  const haut = (cote * CADRE_DES_MOTIFS.hauteur) / CADRE_DES_MOTIFS.largeur;
  const symboles = p.lieux.map((l): Boite => ({ x: l.x * w - cote / 2, y: l.y * h - haut / 2, l: cote, h: haut }));
  const textes = p.lieux.flatMap((l): { id: string; b: Boite }[] => {
    const e = l.etiquette;
    if (!e || l.apparition === null || l.apparition > n) return [];
    const corpsDuNom = ((l.bandeau ? p.corpsDuBandeau : p.corps) * w) / z;
    const corps = (p.corps * w) / z;
    const larg = Math.max(l.nom.length * (l.bandeau ? FELL_SC : FELL) * corpsDuNom, ...l.lignes.map((g) => g.nom.length * (g.genre === 'tenant' ? FELL_SC : FELL) * corps));
    const halo = (p.halo * corpsDuNom) / 2;
    const x = l.x * w + (e.dx * w) / z;
    const gauche = { debut: x, milieu: x - larg / 2, fin: x - larg }[e.ancre];
    return [{ id: l.id, b: { x: gauche - halo, y: l.y * h + (e.dy * h) / z - halo, l: larg + 2 * halo, h: (corpsDuNom + l.lignes.length * corps) * p.interligne + 2 * halo } }];
  });
  return { symboles, textes };
}

/** Chaque faute du plan `p`, à chacun de ses niveaux : un nom hors du cadre, qui coupe un autre nom ou le symbole d'un
 *  autre lieu, hors de l'emprise, ou un symbole hors de l'emprise ; un lieu sans nom au niveau le plus fort. Un lieu porte
 *  son étiquette et son niveau d'apparition ensemble. */
export function fautesDuPlan(p: PlanMisEnPage): string[] {
  const cadre = { x: 0, y: 0, l: p.cadre.w, h: p.cadre.h };
  const e = { x: p.emprise.x * p.cadre.w, y: p.emprise.y * p.cadre.h, l: p.emprise.largeur * p.cadre.w, h: p.emprise.hauteur * p.cadre.h };
  return [
    ...p.lieux.filter((l) => (l.etiquette === null) !== (l.apparition === null)).map((l) => `${l.id} : étiquette et apparition dépareillées`),
    ...p.lieux.filter((l) => l.apparition === null).map((l) => `${l.id} sans nom au niveau ${p.niveaux[p.niveaux.length - 1]}`),
    ...p.niveaux.flatMap((z, n) => {
      const { symboles, textes } = boitesAuNiveau(p, n);
      return [
        ...symboles.flatMap((b, j) => (contient(e, b) ? [] : [`z=${z} symbole de ${p.lieux[j].id} hors de l'emprise`])),
        ...textes.flatMap(({ id, b }, i) => [
          ...(contient(cadre, b) ? [] : [`z=${z} ${id} hors du cadre`]),
          ...(contient(e, b) ? [] : [`z=${z} ${id} hors de l'emprise`]),
          ...textes.slice(i + 1).filter((o) => coupe(o.b, b)).map((o) => `z=${z} ${id} coupe le nom de ${o.id}`),
          ...p.lieux.filter((l, j) => l.id !== id && coupe(symboles[j], b)).map((l) => `z=${z} ${id} coupe le symbole de ${l.id}`),
        ]),
      ];
    }),
  ];
}
