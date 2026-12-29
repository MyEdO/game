/** Les feux des décors qui éclairent (`sourcesPoseesDeLaScene`) : autour de l'œil, `LAMPES` lampes au plus, chacune tenue au
 *  foyer d'un feu proche. Sous un toit ils éclairent à toute heure l'œil qui y est aussi ; ceux du dehors, et ceux d'une maison
 *  vue de la rue, à la nuit. */
import { PointLight, Vector3, type Scene } from 'three';

/** `solM`, le sol (m) que le feu éclaire : le plus haut sous lui. */
export interface Feu { place: Vector3; couleur: string; energie: number; porteeM: number; abrite: boolean; solM: () => number }

const LAMPES = 4;
/** L'intensité (candelas) d'un feu d'énergie 1. */
const ECLAT = 2.5;
/** La portée (m) sous laquelle un feu perd de son éclat à mesure. */
const PLEIN_ECLAT_M = 8;
/** Le déclin d'un feu avec la distance : doux, pour que la pierre qui le touche ne brûle pas l'image. */
const DECLIN = 0.5;
/** La portée au plus d'un feu du dehors ; sous un toit, chacun garde la sienne. */
const PORTEE_M = 11;
/** L'écart (m) au-delà duquel le sol d'un feu abrité est d'un autre étage que celui de l'œil. */
const ETAGE_M = 1.5;
/** La part d'un feu abrité qui passe ses fenêtres. */
const PAR_LES_FENETRES = 0.4;
/** L'avance (m) de l'œil vers ce qu'il regarde, d'où se comptent les feux proches. */
const AVANCE_M = 3;
/** La part du chemin vers sa force que fait une lampe en une seconde. */
const PAR_SECONDE = 5;

/** La distance (m) au foyer d'un feu où brûlent les flammes qui sont les siennes. */
const SA_FLAMME_M = 1.2;

/** `feu`, plus vif s'il a plusieurs `flammes` : un lustre éclaire plus qu'une chandelle. */
export const selonSesFlammes = (feu: Feu, flammes: readonly { place: Vector3 }[]): Feu => (
  { ...feu, energie: feu.energie * Math.sqrt(Math.max(1, flammes.filter((f) => f.place.distanceTo(feu.place) < SA_FLAMME_M).length)) });

/** Ce que chaque feu utile à l'œil `depuis`, au-dessus du sol `solM`, donne, de 0 à 1, les plus proches d'abord, à la mesure de leur portée. */
export function feuxUtiles(feux: readonly Feu[], depuis: Vector3, solM: number, abrite: boolean, nuit: number, combien = LAMPES): { feu: Feu; part: number }[] {
  return feux.flatMap((feu) => {
    const part = feu.abrite ? (abrite ? 1 : PAR_LES_FENETRES * nuit) : nuit, ecart = feu.place.distanceTo(depuis) / feu.porteeM;
    return part > 0.01 && ecart < 2 && (!feu.abrite || Math.abs(feu.solM() - solM) < ETAGE_M) ? [{ feu, part, ecart }] : [];
  }).sort((a, b) => a.ecart - b.ecart).slice(0, combien).map(({ feu, part }) => ({ feu, part }));
}

export function allumerLesFeux(scene: Scene, feux: readonly Feu[]) {
  const lampes = Array.from({ length: Math.min(LAMPES, feux.length) }, () => ({ lampe: new PointLight(0xffffff, 0, PORTEE_M, DECLIN), feu: undefined as Feu | undefined }));
  for (const { lampe } of lampes) scene.add(lampe);
  let avant = performance.now();
  return {
    /** Mène les lampes aux feux de l'œil, tourné vers `regard` au-dessus du sol `solM` ; une lampe ne change de feu qu'éteinte. */
    actualiser(oeil: Vector3, regard: Vector3, solM: number, abrite: boolean, nuit: number) {
      const instant = performance.now(), pas = Math.min(1, PAR_SECONDE * (instant - avant) / 1000);
      avant = instant;
      const utiles = feuxUtiles(feux, regard.clone().setY(0).multiplyScalar(AVANCE_M).add(oeil), solM, abrite, nuit), attendent = utiles.filter(({ feu }) => !lampes.some((l) => l.feu === feu));
      for (const l of lampes) {
        const utile = utiles.find(({ feu }) => feu === l.feu), cible = utile ? ECLAT * utile.feu.energie * utile.part * Math.min(1, utile.feu.porteeM / PLEIN_ECLAT_M) : 0;
        l.lampe.intensity += (cible - l.lampe.intensity) * pas;
        if (utile || l.lampe.intensity > 0.05) continue;
        l.feu = attendent.shift()?.feu;
        l.lampe.intensity = 0;
        if (!l.feu) continue;
        l.lampe.position.copy(l.feu.place);
        l.lampe.color.set(l.feu.couleur);
        l.lampe.distance = l.feu.abrite ? l.feu.porteeM : Math.min(PORTEE_M, l.feu.porteeM);
      }
    },
    demonter() {
      for (const { lampe } of lampes) { scene.remove(lampe); lampe.dispose(); }
    },
  };
}
