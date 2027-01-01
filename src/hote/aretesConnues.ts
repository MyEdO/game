/** LES ARÊTES MONTRÉES (`TerrainEnVue.aretes`) : celles que le groupe connaît, chacune avec les étages qu'elle monte. PUR. */
import type { CaseEnVue, TerrainEnVue } from './formesDeLaProjection';
import type { AreteDessinee } from '../noyau/index';

type Bord = AreteDessinee['cases'][number];
type AreteEnVue = TerrainEnVue['aretes'][number];

/** Ce qui se montre d'une carte large de `w` cases : ses `cases`, les toits montrés au-dessus de chaque colonne
 *  (`sousUnToit`, clé `x,y`), si une case est `couverte` d'un plancher ou d'un toit montré, si une case montrée d'une
 *  colonne, fût-ce sous un plancher, est celle qu'on veut (`entrevue`), et si une case a un `plancher` ; avec le dessin et le
 *  navire de chaque arête. */
interface CarteConnue {
  cases: readonly (CaseEnVue | null)[]; w: number; metresParCase: number;
  dessins: ReadonlyMap<string, NonNullable<AreteEnVue['dessin']>>; navires: ReadonlyMap<string, string>; sousUnToit: ReadonlyMap<string, { egoutM: number }>;
  couverte: (c: Bord) => boolean; entrevue: (c: Bord, voulue: (vue: CaseEnVue) => boolean) => boolean; plancher: (c: Bord) => boolean;
}

/** Celles de `toutes` les arêtes d'une scène que la carte `connue` montre. */
export function aretesConnues(toutes: readonly AreteDessinee[], { cases, w, metresParCase, dessins, navires, sousUnToit, couverte, entrevue, plancher }: CarteConnue): AreteEnVue[] {
  const enCase = ({ x, y }: Bord) => cases[y * w + x];
  const sousLePlancher = (bord: Bord, pied: number) => { const c = enCase(bord); return c && c.z > bord.z && c.piedM > pied ? c.piedM - pied : Infinity; };
  /** Un pan sans aucun plancher à son étage, qui se voit de ce qui se montre dessous. */
  const panNu = ({ cases: bords, piece }: AreteDessinee) => piece !== 'breche' && bords.every((c) => c.z > 0 && !plancher(c)) && bords.some(enCase);
  const auSol = ({ milieu: { x, y } }: AreteDessinee) => `${x},${y}`;
  /** Le pied du plus bas des pans nus dressés au-dessus de chaque arête. */
  const pansNus = new Map<string, number>();
  for (const a of toutes) if (panNu(a)) pansNus.set(auSol(a), Math.min(a.pied, pansNus.get(auSol(a)) ?? Infinity));
  const hauteurMontree = (a: AreteDessinee): number => {
    if (a.escaladee) return a.hauteurM;
    if (a.piece === 'breche') return 0;
    const pan = pansNus.get(auSol(a)) ?? -Infinity;
    if (pan > a.pied) return pan - a.pied;
    if (!a.cases.some(couverte)) return 0;
    return Math.min(Math.max(a.hauteurM, ...a.cases.map((c) => (sousUnToit.get(`${c.x},${c.y}`)?.egoutM ?? -Infinity) - a.pied)), ...a.cases.map((c) => sousLePlancher(c, a.pied)));
  };
  return toutes
    .filter((a) => (a.cases.some((c) => (enCase(c)?.z ?? -Infinity) >= c.z) || panNu(a)) && (!a.escaladee || a.cases.some((c) => entrevue(c, (vue) => vue.hauteurM === a.pied))))
    .map((a) => {
      const { cle, cases: bords, milieu, sens, pied, piece, famille, palette, escaladee } = a, navire = navires.get(cle);
      return {
        cle, cases: bords, milieu, sens, pied, piece, famille, palette, ...(escaladee ? { escaladee } : {}), dessin: dessins.get(cle) ?? null,
        etages: Math.max(1, Math.round(hauteurMontree(a) / metresParCase)), ...(navire ? { navire } : {}),
      };
    });
}
