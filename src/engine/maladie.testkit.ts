/** Kit de TEST des dés d'une maladie : la porte les tire sur-le-champ. LDB 20 l.10-14 ; Lustria 79 l.111-126 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { DiseaseTime } from '../data/schemas/defs/sante/maladies';
import type { Id } from '../data/schemas/grammaire/ref';
import { garanti } from '../lib/garanti';
import { rollDice, type RNG } from './dice';
import { MINUTES_PER_DAY, dayIndex } from './clock';
import { avancerLesMaladies, differerLeTestDeFinTire, poserLeTemps, type CycleDeFiche } from './cycleDesMaladies';
import { contractDisease, suivieJusqua, type Disease, type OuvreurDeTemps, type PorteurDeMaladies } from './disease';
import { perteSansCritique } from './conditions';
import { dailyDiseaseUpkeep, vivreLesMaladiesDeLaFiche } from './rest';
import type { Applique } from './faits';
import type { Combatant, UpkeepDeferTest } from './types';

/** L'heure où en sont les maladies de `p`, midi avant leur premier pas : chaque jour passé y franchit un minuit. */
function heureDe(p: PorteurDeMaladies): number {
  const heures = (p.diseases ?? []).flatMap((dz) => suivieJusqua(dz) ?? []);
  return heures.length ? Math.max(...heures) : MINUTES_PER_DAY / 2;
}

/** `minutes` minutes vécues par les maladies de l'équipage sans fiche `p` (`avancerLesMaladies`), à la suite de son heure. */
export function ecouler(p: PorteurDeMaladies, minutes: number, ouvrir: OuvreurDeTemps, cat: Catalogue = catalogueDuProcessus()): Applique {
  const depuis = heureDe(p);
  return avancerLesMaladies(p, depuis, depuis + minutes, ouvrir, cat);
}

/** `minutes` minutes de la fiche `c`, à la suite de son heure : l'horloge jusqu'à minuit (`vivreLesMaladiesDeLaFiche`), puis
 *  l'entretien de chaque jour franchi (`dailyDiseaseUpkeep`), vie du reste du jour comprise. */
export function tickDisease(
  c: Combatant, minutes: number, ouvrir: OuvreurDeTemps, defer: UpkeepDeferTest,
  peutDeclarer: CycleDeFiche['peutDeclarer'] = undefined, cat: Catalogue = catalogueDuProcessus(), soigne = false,
): Applique {
  const depuis = heureDe(c);
  const fin = depuis + minutes;
  let minuit = (dayIndex(depuis) + 1) * MINUTES_PER_DAY;
  const log = vivreLesMaladiesDeLaFiche(c, { depuis, jusqua: Math.min(fin, minuit) }, ouvrir, defer, peutDeclarer, cat, perteSansCritique(cat));
  for (; minuit <= fin; minuit += MINUTES_PER_DAY) {
    log.push(...dailyDiseaseUpkeep(c, { minuit, jusqua: Math.min(fin, minuit + MINUTES_PER_DAY) }, ouvrir, defer, soigne, peutDeclarer, cat));
  }
  return log;
}

/** Un jour de la fiche `c`, à la suite de son heure (`tickDisease`). */
export const vivreUnJour = (
  c: Combatant, ouvrir: OuvreurDeTemps, defer: UpkeepDeferTest, soigne = false,
  peutDeclarer: CycleDeFiche['peutDeclarer'] = undefined, cat: Catalogue = catalogueDuProcessus(),
): Applique => tickDisease(c, MINUTES_PER_DAY, ouvrir, defer, peutDeclarer, cat, soigne);

/** L'ouvreur qui tire chaque temps dû par `rng` et le pose sur-le-champ, sauf l'offre du Destin, laissée au test ; les entrées de la pose vont à `sortie`. */
export const auxDes = (rng: RNG, cat: Catalogue = catalogueDuProcessus(), sortie: Applique = []): OuvreurDeTemps => (p, maladieId, du) => {
  if (du.sur === 'destin') return;
  sortie.push(...poserLeTemps(p, maladieId, du.sur, rollDice(du.temps.dice, rng), auxDes(rng, cat, sortie), undefined, cat));
};

/** Ce que rend `geste`, puis les entrées des temps qu'il ouvre, tirés par `rng`. */
export function avecSesTemps(rng: RNG, cat: Catalogue, geste: (ouvrir: OuvreurDeTemps) => Applique): Applique {
  const sortie: Applique = [];
  return [...geste(auxDes(rng, cat, sortie)), ...sortie];
}

/** `defer`, où l'épreuve qu'une maladie de `c` tire tombe par `rng` et doit son Test de fin sur-le-champ. */
export const epreuvesAuxDes = (c: Combatant, rng: RNG, defer: UpkeepDeferTest, cat: Catalogue): UpkeepDeferTest => (spec) => {
  if (spec.kind !== 'epreuve-de-maladie') return defer(spec);
  const id = spec.tirage.epreuve;
  differerLeTestDeFinTire(c, id, rollDice(garanti(entreeDe('maladies', id, cat)?.epreuveTiree, id, 'épreuve tirée').die, rng), defer, cat);
};

/** Un temps fixe de `n` jours. */
export const enJours = (n: number): DiseaseTime => ({ dice: { n: 0, sides: 0, plus: n }, unite: 'days' });

/** La `persistance` d'un symptôme de fixture : l'Échec contracte `echec`, l'Échec Stupéfiant `stupefiant`, instantanées ;
 *  l'Échec Minime prolonge d'1d10 jours. LDB 20 l.194 */
export function persistanceDeTest(echec: Id<'maladie'>, stupefiant: Id<'maladie'>) {
  const jouer = <const O>(op: O) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: [op] } });
  const auDR = (value: number) => ({ kind: 'slThreshold' as const, op: '<=' as const, value });
  return {
    kind: 'si' as const, condition: auDR(-6), alors: jouer({ op: 'contractDisease', disease: { id: stupefiant }, incubation: 'instant' }),
    sinon: {
      kind: 'si' as const, condition: auDR(-2), alors: jouer({ op: 'contractDisease', disease: { id: echec }, incubation: 'instant' }),
      sinon: jouer({ op: 'contractDisease', duration: { dice: { n: 1, sides: 10 }, unite: 'days' }, contraction: false }),
    },
  };
}

/** La maladie `id` neuve, ses temps tirés par `rng` ; `null` hors des données. */
export function maladieAuxDes(id: string, rng: RNG, opts: Parameters<typeof contractDisease>[1] = undefined, cat: Catalogue = catalogueDuProcessus()): Disease | null {
  const dz = contractDisease(id, opts, cat);
  if (!dz?.tempsDus) return dz;
  const porteur: PorteurDeMaladies = { id: 'porteur', label: 'Porteur', camp: 'groupe', diseases: [dz] };
  auxDes(rng, cat)(porteur, id, dz.tempsDus[0]);
  return dz;
}
