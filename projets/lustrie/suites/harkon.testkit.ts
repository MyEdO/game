/** Luthor Harkon dans ses suites : sa politique, sa ville, son armée, et ce qu'on a promis contre lui. MyEdO/game#8124 */
import { expect } from 'vitest';
import { neLeverQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { partie } from '../skeggi';
import type { auLarge } from './grandLarge.testkit';

export const AXLOTL = 'axlotl', MAGRITTA = 'santa-magritta', HARKON = 'harkon';
export const QUAI = 'nouvelle-bechafen-quai', PLACE = 'santa-magritta-place', PILIERS = 'axlotl-piliers';
export const VOLONTAIRES = 'volontaires-contre-harkon';
export type Meneur = Parameters<Parameters<typeof auLarge>[0]>[0];
export const CRANS = ['chercher', 'lever', 'marcher', 'regner'];

export const cran = (x: Meneur) => x.s().etats['politique-de-harkon'];
export const auCran = (x: Meneur, value: string) => x.jouer({ type: 'poserEtat', etat: 'politique-de-harkon', value });
export const tenir = (x: Meneur, l: string, faction: string | null) => x.jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'changerDeTenant', lieu: { lieu: { id: l } }, tenant: faction && { faction: { id: faction } } }] });
export const armee = (x: Meneur) => x.s().compagnies.filter((c) => c.faction === HARKON && c.reserve.some((m) => !m.heros.dead));
export const promis = (x: Meneur, objectif: string) => x.s().objectives.some((o) => o.id === objectif);
export const faction = (x: Meneur) => x.s().compagnies.find((k) => k.id === x.s().compagnieDuGroupe)!.faction ?? null;
/** Les compagnies que `qui` retient, hors du groupe, tombent jusqu'au dernier. */
const abattre = (x: Meneur, qui: (faction: string | undefined) => boolean) => x.reprendre((data) => ({
  ...data, compagnies: data.compagnies!.map((k) => (k.id !== data.compagnieDuGroupe && qui(k.faction) ? { ...k, reserve: k.reserve.map((m) => ({ ...m, heros: { ...m.heros, dead: true } })) } : k)),
}));
export const battre = (x: Meneur) => abattre(x, (f) => f === HARKON);
/** Le pays sans ses autres bandes : Harkon, les villes et le groupe. */
export const seuls = (x: Meneur) => abattre(x, (f) => f !== HARKON);
/** Passe `n` semaines à son lieu, le groupe nourri et soigné, Harkon seul à lever, `drainer` répondant à ce qui les arrête. */
export const passerLesSemaines = (drainer: Parameters<Meneur['aller']>[0]) => (x: Meneur, n: number) => {
  for (let k = 0; k < n; k++) {
    x.jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'nourrir' }, { op: 'heal', amount: 20 }] });
    neLeverQue(x.j.o.partie, [HARKON]);
    x.envoyer('ouvrirLeLieu');
    drainer(x.j.o, () => partie.jouerLeTour(x.j.o));
    x.envoyer('fenetreFermer', 'ecranDuLieu');
  }
};
export const installer = (x: Meneur, l: string) => { x.recevoir('ration', 60); x.poser(l); };
type Donnees = Parameters<Parameters<Meneur['reprendre']>[0]>[0];
/** Mène à l'armée de Harkon debout à la Nouvelle-Bechafen, au cran `lever`, le groupe à la Pointe ; levée une fois pour tout le fichier. */
export const leverParLesSemaines = (semaines: ReturnType<typeof passerLesSemaines>) => {
  let debout: Donnees | null = null;
  return (x: Meneur) => {
    if (!debout) {
      seuls(x);
      auCran(x, 'lever');
      installer(x, 'la-pointe-de-la-lustrie');
      for (let n = 0; n < 6 && !armee(x).length; n++) semaines(x, 1);
      auCran(x, 'lever');
      x.reprendre((data) => (debout = data));
    }
    const levee = debout!;
    x.reprendre(() => levee);
    expect(armee(x)).toHaveLength(1);
  };
};
/** Les rencontres jouées au lieu `l`, lues à l'archive des faits du tour. */
export const combatsA = (x: Meneur, l: string) => x.s().faitsDuTour.filter(({ fait }) => fait.genre === 'rencontre' && 'lieu' in fait && fait.lieu.id === l).length;
