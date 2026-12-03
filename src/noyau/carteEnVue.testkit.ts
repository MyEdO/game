/** Les gardes d'un plan mis en page (`PlanMisEnPage`, `planDepuis`) à chacun de ses niveaux de zoom, jouées sur une carte
 *  du commun et sur celle d'un projet. MyEdO/game#5642, MyEdO/game#5651 */
import { CADRE_DES_MOTIFS } from '../data/schemas/motifs';
import { CHASSE_DES_LIGNES, montreAuNiveau, type PlanMisEnPage } from './carteEnVue';

type Boite = { x: number; y: number; l: number; h: number };
/** Un texte montré d'un lieu : ce qu'il couvre du plan (`boites`) et, en cartouche, son ruban et la boîte de son nom à la
 *  largeur que le plan lui donne. */
type Texte = { id: string; boites: Boite[]; cartouche: { ruban: Boite; nom: Boite } | null };
/** Les boîtes `a` et `b` se coupent-elles. */
export const coupe = (a: Boite, b: Boite) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;
const contient = (a: Boite, b: Boite) => a.x <= b.x && a.y <= b.y && b.x + b.l <= a.x + a.l && b.y + b.h <= a.y + a.h;

/** Chaque symbole et chaque texte montré du plan `p` à son niveau d'indice `n`, en unités de son cadre (`montres` : le
 *  lieu s'y montre-t-il, son symbole avec son nom, `montreAuNiveau`) : tailles et
 *  décalages divisés par le zoom du niveau. Un nom se mesure à la largeur que le plan lui donne (`largeur`), chaque ligne
 *  sous lui à la chasse de son genre (`CHASSE_DES_LIGNES`) ; sans cartouche, son halo compris, ses lignes sous lui dans
 *  sa boîte ; en cartouche, dans son ruban (`ruban`), ses lignes sous le ruban. Chaque texte est ancré comme l'hôte
 *  l'ancre. */
export function boitesAuNiveau(p: PlanMisEnPage, n: number) {
  const { w, h } = p.cadre;
  const z = p.niveaux[n];
  const cote = (p.symbole * w) / z;
  const haut = (cote * CADRE_DES_MOTIFS.hauteur) / CADRE_DES_MOTIFS.largeur;
  const symboles = p.lieux.map((l): Boite => ({ x: l.x * w - cote / 2, y: l.y * h - haut / 2, l: cote, h: haut }));
  const corps = (p.corps * w) / z;
  const textes = p.lieux.flatMap((l): Texte[] => {
    const e = l.etiquette;
    if (!e || !montreAuNiveau(l, n)) return [];
    const corpsDuNom = (e.corps * w) / z;
    const x = l.x * w + (e.dx * w) / z;
    const y = l.y * h + (e.dy * h) / z;
    const gauche = (larg: number) => ({ debut: x, milieu: x - larg / 2, fin: x - larg })[e.ancre];
    const lignes = l.lignes.map((g) => g.nom.length * CHASSE_DES_LIGNES[g.genre] * corps);
    const largeur = (e.largeur * w) / z;
    const hLignes = l.lignes.length * corps * p.interligne;
    if (!('cartouche' in e)) {
      const larg = Math.max(largeur, ...lignes);
      const halo = (p.halo * corpsDuNom) / 2;
      return [{ id: l.id, boites: [{ x: gauche(larg) - halo, y: y - halo, l: larg + 2 * halo, h: corpsDuNom * p.interligne + hLignes + 2 * halo }], cartouche: null }];
    }
    const c = e.cartouche;
    const ruban: Boite = { x: l.x * w + (c.dx * w) / z, y: l.y * h + (c.dy * h) / z, l: (c.largeur * w) / z, h: (c.hauteur * h) / z };
    const nom: Boite = { x: gauche(largeur), y, l: largeur, h: corpsDuNom * p.interligne };
    const larg = Math.max(0, ...lignes);
    const halo = (p.halo * corps) / 2;
    const sous = l.lignes.length ? [{ x: gauche(larg) - halo, y: ruban.y + ruban.h, l: larg + 2 * halo, h: hLignes + halo }] : [];
    return [{ id: l.id, boites: [ruban, ...sous], cartouche: { ruban, nom } }];
  });
  return { symboles, textes, montres: p.lieux.map((l) => montreAuNiveau(l, n)) };
}

/** Chaque faute du plan `p`, à chacun de ses niveaux : un texte hors du cadre à un niveau qui rapproche la carte, qui coupe un autre texte ou un symbole
 *  montré (celui de son lieu compris), hors de l'emprise, un nom en cartouche hors de son ruban, ou un symbole hors de l'emprise ; un lieu sans nom au niveau le plus fort. Un lieu porte son étiquette et
 *  son niveau d'apparition ensemble. */
export function fautesDuPlan(p: PlanMisEnPage): string[] {
  const cadre = { x: 0, y: 0, l: p.cadre.w, h: p.cadre.h };
  const e = { x: p.emprise.x * p.cadre.w, y: p.emprise.y * p.cadre.h, l: p.emprise.largeur * p.cadre.w, h: p.emprise.hauteur * p.cadre.h };
  return [
    ...p.lieux.filter((l) => (l.etiquette === null) !== (l.apparition === null)).map((l) => `${l.id} : étiquette et apparition dépareillées`),
    ...p.lieux.filter((l) => l.apparition === null).map((l) => `${l.id} sans nom au niveau ${p.niveaux[p.niveaux.length - 1]}`),
    ...p.niveaux.flatMap((z, n) => {
      const { symboles, textes, montres } = boitesAuNiveau(p, n);
      return [
        ...symboles.flatMap((b, j) => (contient(e, b) ? [] : [`z=${z} symbole de ${p.lieux[j].id} hors de l'emprise`])),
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
