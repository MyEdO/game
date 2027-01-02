/** Les feux des décors qui éclairent (`sourcesPoseesDeLaScene`) : autour de l'œil, `LAMPES` lampes au plus, chacune tenue au
 *  foyer d'un feu proche. Sous un toit ils éclairent à toute heure l'œil qui y est aussi ; ceux du dehors, et ceux d'une maison
 *  vue de la rue, à la nuit. */
import { PointLight, Vector3, type Scene } from 'three';
import { boiteDe, indexDeBoites } from '../../src/geometry/indexDeBoites';
import { allumage } from './verreDeLanterne';

/** `solM`, le sol (m) que le feu éclaire : le plus haut sous lui ; `brule`, ce que dit d'une lanterne qui l'allume. */
export interface Feu { place: Vector3; couleur: string; energie: number; porteeM: number; abrite: boolean; solM: () => number; brule?: () => boolean }

const LAMPES = 6;
/** Le côté (px) d'une face de l'ombre du plus vif des feux tenus. */
const OMBRE_PX = 512;
/** L'intensité (candelas) d'un feu d'énergie 1. */
const ECLAT = 3.4;
/** La portée (m) sous laquelle un feu perd de son éclat à mesure. */
const PLEIN_ECLAT_M = 8;
/** Le déclin d'un feu avec la distance : en raison de la distance, et non de son carré : la pierre qui le touche ne brûle pas l’image. */
const DECLIN = 1;
/** La portée au plus d'un feu du dehors ; sous un toit, chacun garde la sienne. */
const PORTEE_M = 11;
/** L'écart (m) au-delà duquel le sol d'un feu abrité est d'un autre étage que celui de l'œil, sous un toit lui aussi. */
const ETAGE_M = 1.5;
/** La part d'un feu abrité qui passe ses fenêtres. */
const PAR_LES_FENETRES = 0.4;
/** L'avance (m) de l'œil vers ce qu'il regarde, d'où se comptent les feux proches. */
const AVANCE_M = 3;
/** La part du chemin vers sa force que fait une lampe en une seconde. */
const PAR_SECONDE = 5;

/** La distance (m) au foyer d'un feu où brûlent les flammes qui sont les siennes. */
const SA_FLAMME_M = 1.2;

/** Le côté (m) d'une cellule où se rangent les flammes. */
const CELLULE_M = 10;

/** Rend chaque feu plus vif s'il a plusieurs des `flammes` : un lustre éclaire plus qu'une chandelle. */
export function selonLeursFlammes(flammes: readonly { place: Vector3 }[]) {
  const auPlan = ({ x, z }: Vector3) => ({ x, y: z }), proches = indexDeBoites(flammes.map(({ place }) => [boiteDe([auPlan(place)], SA_FLAMME_M), place]), CELLULE_M);
  return (feu: Feu): Feu => {
    let siennes = 0;
    proches(auPlan(feu.place), auPlan(feu.place), (flamme) => {
      if (flamme.distanceTo(feu.place) < SA_FLAMME_M) siennes++;
      return false;
    });
    return { ...feu, energie: feu.energie * Math.sqrt(Math.max(1, siennes)) };
  };
}

/** Ce que chaque feu utile à l'œil `depuis`, au-dessus du sol `solM`, donne, de 0 à 1, les plus proches d'abord, à la mesure de leur portée et de ce qu'ils donnent. */
export function feuxUtiles(feux: readonly Feu[], depuis: Vector3, solM: number, abrite: boolean, nuit: number, combien = LAMPES): { feu: Feu; part: number }[] {
  return feux.flatMap((feu) => {
    const part = feu.abrite && abrite ? 1 : allumage(nuit) * (feu.abrite ? PAR_LES_FENETRES : 1), ecart = feu.place.distanceTo(depuis) / feu.porteeM;
    return part > 0.01 && ecart < 2 && feu.brule?.() !== false && (!feu.abrite || !abrite || Math.abs(feu.solM() - solM) < ETAGE_M) ? [{ feu, part, ecart: ecart / part }] : [];
  }).sort((a, b) => a.ecart - b.ecart).slice(0, combien).map(({ feu, part }) => ({ feu, part }));
}

/** `autour` rend les feux qui vont et viennent avec l'œil, chacun le même d'une lecture à l'autre. */
export function allumerLesFeux(scene: Scene, feux: readonly Feu[], autour?: () => readonly Feu[]) {
  const lampes = Array.from({ length: autour ? LAMPES : Math.min(LAMPES, feux.length) }, () => ({ lampe: new PointLight(0xffffff, 0, PORTEE_M, DECLIN), feu: undefined as Feu | undefined }));
  for (const { lampe } of lampes) scene.add(lampe);
  // La première lampe porte ombre : elle prend le plus vif des feux qui attendent.
  if (lampes.length) {
    const [{ lampe }] = lampes;
    lampe.castShadow = true;
    lampe.shadow.mapSize.set(OMBRE_PX, OMBRE_PX);
    lampe.shadow.camera.near = 0.35;
    lampe.shadow.normalBias = 0.05;
    lampe.shadow.bias = -0.006;
    // L'ombre d'une lampe éteinte ne se redessine pas : elle coûte six fois celle du soleil.
    lampe.shadow.autoUpdate = false;
    lampe.shadow.needsUpdate = true;
  }
  let avant = performance.now();
  return {
    /** Mène les lampes aux feux de l'œil, tourné vers `regard` au-dessus du sol `solM` ; une lampe ne change de feu qu'éteinte. Rend si l'ombre d'une lampe est à refaire. */
    actualiser(oeil: Vector3, regard: Vector3, solM: number, abrite: boolean, nuit: number) {
      const instant = performance.now(), pas = Math.min(1, PAR_SECONDE * (instant - avant) / 1000);
      avant = instant;
      const utiles = feuxUtiles(autour ? [...feux, ...autour()] : feux, regard.clone().setY(0).multiplyScalar(AVANCE_M).add(oeil), solM, abrite, nuit), attendent = utiles.filter(({ feu }) => !lampes.some((l) => l.feu === feu));
      let ombre = false;
      for (const l of lampes) {
        const utile = utiles.find(({ feu }) => feu === l.feu), cible = utile ? ECLAT * utile.feu.energie * utile.part * Math.min(1, utile.feu.porteeM / PLEIN_ECLAT_M) : 0;
        l.lampe.intensity += (cible - l.lampe.intensity) * pas;
        if (utile || l.lampe.intensity > 0.05) continue;
        const { castShadow } = l.lampe, rang = castShadow ? attendent.reduce((a, { feu }, i) => (feu.energie > attendent[a].feu.energie ? i : a), 0) : 0;
        l.feu = attendent.splice(rang, 1)[0]?.feu;
        l.lampe.intensity = 0;
        if (!l.feu) continue;
        l.lampe.position.copy(l.feu.place);
        l.lampe.color.set(l.feu.couleur);
        l.lampe.distance = l.feu.abrite ? l.feu.porteeM : Math.min(PORTEE_M, l.feu.porteeM);
        if (castShadow) ombre = l.lampe.shadow.needsUpdate = true;
      }
      return ombre;
    },
    /** Une ombre a changé autour de l'œil : celle de la lampe tenue à un feu se redessine avec les autres. */
    ombrer() {
      for (const { lampe, feu } of lampes) if (lampe.castShadow && feu) lampe.shadow.needsUpdate = true;
    },
    demonter() {
      for (const { lampe } of lampes) { scene.remove(lampe); lampe.dispose(); }
    },
  };
}
