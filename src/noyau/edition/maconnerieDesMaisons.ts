/** La pierre des maisons d'un secteur tracé : contreforts entre les fenêtres des murs d'appareil, soubassements et chaînes d'angle des murs lisses. PUR.
 *  MyEdO/game#7949 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { HabillageDeMur } from '../../data/schemas/grammaire/encombrementDesAjouts';
import { encombrementDePorte } from '../../data/schemas/grammaire/encombrementDesAjouts';
import { hash32 } from '../../lib/hash';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import type { Emprise } from '../monde/scene';
import { type MaisonMarchande, mursDuTrace } from './mursDuTrace';

type Applique = Extract<HabillageDeMur, { type: 'applique' }>;
/** Un contrefort (m) : sa largeur, sa part de la hauteur du mur et le plus qu'il monte, le mur qui en porte, ce qui le tient d'un angle, d'un autre, d'un jour, et son vide devant. */
const CONTREFORT = { large: 0.56, part: 0.74, plusHaut: 7, mur: 7, angle: 1.4, pas: 3.2, jour: 0.34, devant: 1.5 };
/** Un soubassement et une chaîne d'angle (m) : la hauteur de l'un, la largeur de l'autre et ce qu'elle laisse sous l'égout, le moindre pan de l'un, et le vide devant eux. */
const LISSE = { socle: 0.72, chaine: 0.72, sousLEgout: 0.45, pan: 0.4, devant: 0.6 };
/** Le pas (m) dont se cherche la place d'un contrefort. */
const PAS_M = 0.2;
const DE_PIERRE: ReadonlySet<string> = new Set(['chaine', 'soubassement', 'contrefort', 'pinacle']);
const auCentieme = (v: number) => Math.round(v * 100) / 100, pair = (v: number) => 2 * auCentieme(v / 2);

/** Ce que la pierre fait d'une maison : des contreforts sur son appareil, ou le pied et les angles de son mur lisse ; rien si elle en porte déjà. */
function partiDe({ batisseur: b, ajouts }: Emprise): 'contreforts' | 'lisse' | undefined {
  if (b?.type !== 'maisonMarchande' || b.ossatureBois || b.aile || b.gabarit || ajouts?.some((a) => a.type === 'applique' && DE_PIERRE.has(a.modele))) return undefined;
  return b.parement === 'lisse' ? 'lisse' : b.genre === 'roc' && !b.parement ? 'contreforts' : undefined;
}

/** `emprises`, leurs maisons de pierre renforcées ; `voisines`, les emprises des autres secteurs. */
export function maconnerLesMaisons(emprises: readonly Emprise[], voisines: readonly Emprise[], rep: RepereTrace, cat: Catalogue): Emprise[] {
  const partis = new Map(emprises.flatMap((e) => { const parti = partiDe(e); return parti ? [[e, parti] as const] : []; }));
  if (!partis.size) return [...emprises];
  const releve = mursDuTrace(emprises, voisines, rep, cat);
  return emprises.map((e) => {
    const parti = partis.get(e), maison = e.batisseur as MaisonMarchande;
    if (!parti) return e;
    const { murs, ajouts, portes, accrocher } = releve.de(e, maison), avant = ajouts.length;
    const poser = (modele: Applique['modele'], cote: number, x: number, w: number, bas: number, h: number, jour?: number) =>
      accrocher({ type: 'applique', modele, cote, x: auCentieme(x), y: auCentieme(bas + pair(h) / 2), z: 0, w: pair(w), h: pair(h), graine: hash32('pierre', e.id, cote, modele) % 1000 }, jour);
    murs.forEach((mur, cote) => {
      const l = mur.longueur, libre = (x: number, loin: number) => releve.degage(e, mur, x, loin);
      if (!l || e.cotesAveugles?.includes(cote)) return;
      const passages = portes.filter((p) => p.cote === cote).map((p) => {
        const modele = e.ajouts?.find((a) => a.type === 'porteDeFacade' && a.cote === cote && Math.abs(a.x - p.a) < PAS_M);
        return [p.a, (modele?.type === 'porteDeFacade' ? encombrementDePorte(modele).demi : p.largeur / 2 + 0.3) + 0.02] as const;
      }).sort(([a], [b]) => a - b);
      if (parti === 'contreforts') {
        const { large, part, plusHaut, angle, pas, jour, devant } = CONTREFORT, h = Math.min(part * maison.h, plusHaut), poses: number[] = [];
        if (l >= CONTREFORT.mur) for (let x = angle + large / 2 - l / 2; x <= l / 2 - angle - large / 2; x += PAS_M) {
          if (poses.length && x - poses[poses.length - 1] < pas || passages.some(([a, demi]) => Math.abs(a - x) < demi + large / 2) || !libre(x, devant)) continue;
          if (poser('contrefort', cote, x, large, 0, h, jour)) poses.push(x);
        }
        return;
      }
      const { socle, chaine, sousLEgout, pan, devant } = LISSE;
      for (const s of [-1, 1]) if (l > 2 * chaine && libre(s * (l / 2 - 0.1), devant)) poser('chaine', cote, s * (l / 2 - chaine / 2 - 0.01), chaine, socle, maison.h - socle - sousLEgout);
      let g = -l / 2;
      for (const [a, demi] of [...passages, [l / 2, 0] as const]) {
        const d = Math.min(a - demi, l / 2);
        if (d - g > pan && libre((g + d) / 2, devant)) poser('soubassement', cote, (g + d) / 2, d - g - 0.03, 0, socle);
        g = a + demi;
      }
    });
    return ajouts.length > avant ? { ...e, ajouts } : e;
  });
}
