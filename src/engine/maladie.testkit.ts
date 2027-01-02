/** Kit de TEST des dés d'une maladie : la porte les tire sur-le-champ. LDB 20 l.10-14 ; Lustria 79 l.111-126 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { DiseaseTime } from '../data/schemas/defs/sante/maladies';
import type { Id } from '../data/schemas/grammaire/ref';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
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

type EntreeDeMaladie = NonNullable<LivreDeTest['maladies.json']>[number];
const SANS_DONNEE = catalogueDeTest({});
/** L'id typé de la maladie de fixture `id` (`MALADIES_DE_TEST`), que le type fermé de la donnée livrée ne connaît pas. */
export const idDeMaladie = (id: string): Id<'maladie'> => idDeFixtureSousCatalogue('maladie', id, undefined, SANS_DONNEE);
const auxDe = (n: number, plus: number, unite: 'hours' | 'days') => ({ dice: { n, sides: 10, plus }, unite });
const maladie = (id: string, label: string, champs: Omit<EntreeDeMaladie, 'id' | 'type' | 'label' | 'source' | 'desc'>): EntreeDeMaladie =>
  ({ id: idDeMaladie(id), type: 'maladies', label, desc: 'Maladie de fixture.', source: { book: 'livre-de-base', page: 186 }, ...champs });
const PNEUMONIE = idDeMaladie('pneumonie-de-test');
const surLeMalade = <const O>(op: O) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: [op] } });

/** La maladie de fixture que contracte un échec d'Exposition des températures de fixture : incubation et prolongation
 *  à la ré-exposition de 1d10, que nulle donnée livrée ne porte. EDOC 052 l.43, l.73 */
export const MALADIE_DE_TEST = {
  id: idDeMaladie('rhume-de-test'), type: 'maladies', label: 'Rhume de test', desc: 'Maladie de fixture.', source: { book: 'livre-de-base', page: 186 },
  contractDifficulty: 'intermediaire',
  incubation: { dice: { n: 1, sides: 10 }, unite: 'hours' },
  duration: { dice: { n: 1, sides: 10 }, unite: 'days' },
  symptoms: [],
  reExposition: { prolonge: { dice: { n: 1, sides: 10 }, unite: 'days' } },
} as const satisfies EntreeDeMaladie;

/** Les maladies de fixture d'une suite, `MALADIE_DE_TEST` comprise : une par forme que la règle distingue (symptômes, immunité,
 *  contagion au contact, durée jusqu'au traitement, tonneau, infection passive, Test quotidien, épreuve tirée). La suite les
 *  pose au seam du registre (`poserLeDataset`) ou les joint au livre de son catalogue. LDB 20 l.10-14 */
export const MALADIES_DE_TEST: readonly EntreeDeMaladie[] = [
  MALADIE_DE_TEST,
  maladie('infection-de-test', 'Infection de test', { contractDifficulty: 'tresFacile', incubation: auxDe(1, 0, 'days'), duration: auxDe(1, 0, 'days'),
    symptoms: [{ symptom: 'blesse' }, { symptom: 'malaise' }, { symptom: 'persistant', difficulty: 'facile' }] }),
  maladie('purulence-de-test', 'Purulence de test', { contractDifficulty: 'facile', aggravationInfection: { id: idDeMaladie('septicemie-de-test') }, incubation: auxDe(1, 0, 'days'), duration: auxDe(1, 0, 'days'),
    symptoms: [{ symptom: 'fievre' }, { symptom: 'persistant', difficulty: 'intermediaire' }, { symptom: 'malaise' }, { symptom: 'blesse' }] }),
  maladie('septicemie-de-test', 'Septicémie de test', { contractDifficulty: 'tresFacile', incubation: { dice: { n: 0, sides: 0 }, unite: 'hours' }, duration: auxDe(1, 0, 'days'),
    symptoms: [{ symptom: 'fievre', gravite: 'grave' }, { symptom: 'malaise' }, { symptom: 'toxine' }] }),
  maladie('courante-de-test', 'Courante de test', { contractDifficulty: 'facile', testDeContraction: { characteristic: 'endurance' }, contaminatesWaterBarrel: true, incubation: auxDe(1, 0, 'hours'), duration: auxDe(1, 0, 'days'),
    symptoms: [{ symptom: 'malaise' }, { symptom: 'nausee' }] }),
  maladie('flux-de-test', 'Flux de test', { contractDifficulty: 'facile', testDeContraction: { characteristic: 'endurance' }, contaminatesWaterBarrel: true, incubation: auxDe(2, 0, 'days'), duration: auxDe(1, 0, 'days'),
    symptoms: [{ symptom: 'malaise' }, { symptom: 'nausee' }] }),
  maladie('fievre-de-test', 'Fièvre de test', { contractDifficulty: 'accessible', incubation: auxDe(3, 5, 'days'), duration: auxDe(3, 10, 'days'),
    symptoms: [{ symptom: 'fievre' }, { symptom: 'malaise' }, { symptom: 'persistant', difficulty: 'accessible' }] }),
  maladie('grande-peste-de-test', 'Grande peste de test', { contractDifficulty: 'accessible', contaminatesWaterBarrel: true, incubation: auxDe(1, 0, 'hours'), duration: auxDe(3, 0, 'days'),
    symptoms: [{ symptom: 'bubons' }, { symptom: 'malaise' }] }),
  maladie('verole-de-test', 'Vérole de test', { contractDifficulty: 'accessible', contaminatesWaterBarrel: true, incubation: auxDe(1, 0, 'days'), duration: auxDe(1, 7, 'days'),
    symptoms: [{ symptom: 'demangeaisons' }, { symptom: 'touxEternuements' }], apresGuerison: 'immunite' }),
  maladie('carence-de-test', 'Carence de test', { contractDifficulty: 'intermediaire', incubation: { dice: { n: 0, sides: 0 }, unite: 'hours' }, duration: auxDe(1, 0, 'days'), dureeAuFrais: true,
    symptoms: [{ symptom: 'malaise' }, { symptom: 'nausee' }] }),
  maladie('colique-de-test', 'Colique de test', { contractDifficulty: 'intermediaire', incubation: auxDe(1, 0, 'hours'), duration: auxDe(2, 0, 'days'),
    symptoms: [{ symptom: 'crampes-abdominales' }, { symptom: 'fievre' }, { symptom: 'nausee' }] }),
  maladie('vers-de-test', 'Vers de test', { contractDifficulty: 'intermediaire', incubation: auxDe(1, 5, 'days'), duration: { dice: { n: 0, sides: 0, plus: 1 }, unite: 'weeks' }, symptoms: [{ symptom: 'vers-de-carie' }] }),
  maladie('ver-localise-de-test', 'Ver localisé de test', { contractDifficulty: 'intermediaire', incubation: auxDe(1, 85, 'days'), duration: { dice: { n: 0, sides: 0, plus: 7 }, unite: 'days' },
    symptoms: [{ symptom: 'vers-du-reik' }], infectionPassive: [{ op: 'diseaseTestMod', amount: -5 }] }),
  maladie('fievre-cerebrale-de-test', 'Fièvre cérébrale de test', { contractDifficulty: 'accessible', contagionParContact: true, incubation: auxDe(1, 0, 'hours'), duration: auxDe(1, 0, 'days'),
    symptoms: [{ symptom: 'convulsions' }, { symptom: 'fievre', gravite: 'grave' }, { symptom: 'persistant', difficulty: 'difficile' }, { symptom: 'toxine' }] }),
  maladie('rage-de-test', 'Rage de test', { contractDifficulty: 'facile', incubation: auxDe(3, 5, 'hours'), duration: auxDe(3, 10, 'days'),
    symptoms: [{ symptom: 'persistant', difficulty: 'accessible' }, { symptom: 'rage-meurtriere' }] }),
  maladie('pneumonie-de-test', 'Pneumonie de test', { contractDifficulty: 'intermediaire', incubation: { dice: { n: 0, sides: 0 }, unite: 'hours' }, duration: auxDe(3, 0, 'days'),
    symptoms: [{ symptom: 'touxEternuements' }, { symptom: 'fievre' }, { symptom: 'malaise' }],
    dailyTest: { symptom: 'fievre', test: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] },
      echec: surLeMalade({ op: 'aggravateSymptom', disease: { id: PNEUMONIE }, symptom: { id: 'fievre' }, gravite: 'grave', sinon: [{ op: 'grantSymptom', disease: { id: PNEUMONIE }, symptom: { id: 'toxine' } }] }) } } }),
  maladie('vermine-de-test', 'Vermine de test', { contractDifficulty: 'accessible', contagionParContact: true, incubation: auxDe(1, 5, 'hours'), duration: 'jusquAuTraitement', symptoms: [{ symptom: 'demangeaisons' }] }),
  maladie('brume-de-test', 'Brume de test', { apresGuerison: 'accoutumance', incubation: { dice: { n: 0, sides: 0 }, unite: 'hours' }, duration: { dice: { n: 0, sides: 0, plus: 1 }, unite: 'weeks' }, symptoms: [],
    epreuveTiree: { die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 5, test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' } }, { min: 6, max: 10, test: { skill: { id: 'calme' }, difficulty: 'complexe' } }] } }),
];
