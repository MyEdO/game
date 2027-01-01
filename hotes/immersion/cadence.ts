/** La part des pixels qu'une immersion peint, réglée sur le temps que prennent ses propres images. MyEdO/game#7374 */

/** Les parts de la finesse pleine, de la plus fine à la plus grossière. */
export const PARTS = [1, 0.84, 0.7, 0.59, 0.5];
/** Les images d'un relevé ; le temps (s) au-dessus duquel leur médiane saccade, et celui sous lequel elle est fluide. */
const RELEVE = 24, LENTE_S = 1 / 48, FLUIDE_S = 1 / 55;
/** Ce que la part la plus grossière garde au plus du temps d'une image, si les pixels en sont la cause. */
const GAIN = 0.9;
/** Les relevés fluides qu'il faut pour tenter plus fin, au plus deux fois plus à chaque échec ; ceux que dure la part gardée quand peindre moins n'a servi à rien. */
const PATIENCE = { depart: 2, auPlus: 64 }, RENONCEMENT = 60;

export function suivreLaCadence() {
  let rang = 0, temps: number[] = [], fluides = 0, patience = PATIENCE.depart, renonce = 0, essai = false;
  /** Le temps d'une image, et sa part, quand elle a commencé à grossir. */
  let avant: { s: number; rang: number } | undefined;
  function juger(s: number): number {
    if (renonce) renonce--;
    if (s <= FLUIDE_S) {
      avant = undefined;
      essai = false;
      if (++fluides < patience || !rang) return rang;
      essai = true;
      return rang - 1;
    }
    fluides = 0;
    if (s <= LENTE_S || renonce) return rang;
    if (essai) {
      essai = false;
      patience = Math.min(PATIENCE.auPlus, 2 * patience);
      return rang + 1;
    }
    avant ??= { s, rang };
    // Le temps d'une image suit d'abord le nombre de ses pixels.
    const plusGrossiere = PARTS.findIndex((part, i) => i > rang && part <= PARTS[rang] * Math.sqrt(LENTE_S / s));
    if (rang < PARTS.length - 1) return plusGrossiere < 0 ? PARTS.length - 1 : plusGrossiere;
    if (s < GAIN * avant.s) return rang;
    renonce = RENONCEMENT;
    const { rang: fin } = avant;
    avant = undefined;
    return fin;
  }
  return {
    get part() { return PARTS[rang]; },
    /** Une image en mouvement a pris `secondes` ; vrai quand la part change. */
    noter(secondes: number): boolean {
      temps.push(secondes);
      if (temps.length < RELEVE) return false;
      const suivant = juger(temps.sort((a, b) => a - b)[RELEVE >> 1]);
      temps = [];
      if (suivant === rang) return false;
      [rang, fluides] = [suivant, 0];
      return true;
    },
  };
}
