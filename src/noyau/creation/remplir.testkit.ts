/** Le remplissage d'un brouillon hors partie pour les bancs : les défauts de la création (`remplirJusquAuTirage`), chaque
 *  tirage répondu par la transition même que joue l'applier de son étape (`creationEnCours.ts`), au jet donné. #6118 */
import { gainDeStatut } from '../../engine/money';
import {
  draftStatus,
  avecLaFaceDeCaracteristique,
  avecLaSpecialisation,
  avecLeJetDuSigne,
  avecLeJetDuTalent,
  specialisationsLibres,
  desDesDotations,
  tiragesDeTalentAFaire,
} from './brouillon';
import { avecLeJetDuPhysique, avecLesRangsDuNom, desDuPhysique, nomATirer, physiqueATirer, type StepId } from './choixDuBrouillon';
import { avecLeJetDeCarriere, avecLeJetDEspece, type CreatorDraft } from './tiragesDuBrouillon';
import { CHAR_KEYS } from '../../engine/types';
import { remplirJusquAuTirage } from './defauts';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { tableDeTalents } from '../../data/schemas/catalogue/creation';
import { fluxDeCreation } from '../../engine/character';
import { fluxDerive, hashSeed, makeRNG, roll, rollDice, type RNG } from '../../engine/dice';
import { banqueDeNoms } from '../../engine/names';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { humanizeRefus } from '../codex/refus';

/** Les jets que reçoivent les tirages d'un remplissage : celui de l'espèce et celui de la carrière, 1 par défaut (la
 *  première rangée) ; les faces des dix 2d10, 5 chacune par défaut. Le signe tombe sur la première rangée, chaque Talent, la bourse, chaque dotation et le nom au jet de la graine du brouillon, une spécialisation
 *  sur la première libre. */
export interface JetsDuRemplissage { espece?: number; carriere?: number; caracteristiques?: readonly number[] }

/** Le brouillon `d` aux faces `faces` des dix 2d10, dans l'ordre de `CHAR_KEYS` (`avecLaFaceDeCaracteristique`, que joue
 *  l'applier `jetDeCaracteristique`). */
export const avecLesFaces = (d: CreatorDraft, faces: readonly number[] = CHAR_KEYS.flatMap(() => [5, 5])): CreatorDraft =>
  faces.reduce(avecLaFaceDeCaracteristique, d);

/** Le brouillon `d` aux dix 2d10 de totaux `totaux`, chacun en deux faces aussi égales que possible. */
export const avecLesJets = (d: CreatorDraft, totaux: readonly number[]): CreatorDraft =>
  avecLesFaces(d, totaux.flatMap((total) => [Math.ceil(total / 2), Math.floor(total / 2)]));

/** Le brouillon `d`, chaque tirage de Talent d'espèce à faire tombé (`avecLeJetDuTalent`, que joue l'applier
 *  `tirageDeTalent`) au jet que `createHero` tire à la même graine, au flux de son adresse et de son rang. */
export const avecLesTalents = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft => tiragesDeTalentAFaire(d, cat)
  .reduce((b, { adresse, rang, table }) => avecLeJetDuTalent(b, adresse, rollDice(tableDeTalents(table, cat).die, fluxDeCreation(d.seed, 'talents', adresse, rang))), d);

/** Le brouillon `d` au nom tiré à sa banque, celle du nom d'emprunt si `emprunt` (`nomATirer`), chaque rang tombé sur `rng`
 *  (`avecLesRangsDuNom`, que joue l'applier `jetDuNom`) ; sans espèce ni banque, inchangé. */
export function avecLeNom(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus(), rng: RNG = makeRNG(hashSeed(`${d.seed}/nom`)), emprunt = false): CreatorDraft {
  let cur = nomATirer(d, emprunt, cat);
  if (cur === d || !cur.jetsDuNom) return cur;
  const { race } = cur.jetsDuNom;
  const { reservoirs } = banqueDeNoms(race, d.apparence.sex, cat)!;
  while (cur.jetsDuNom!.rangs.length < reservoirs.length) {
    const { rangs } = cur.jetsDuNom!;
    cur = avecLesRangsDuNom(cur, race, [...rangs, rng.int(1, reservoirs[rangs.length].length)], cat);
  }
  return cur;
}

/** Le brouillon `d` au physique tiré (`physiqueATirer`), chaque jet à la graine du brouillon (`avecLeJetDuPhysique`, que joue
 *  l'applier `jetDuPhysique`) ; sans espèce, inchangé. */
export function avecLePhysique(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const rng = fluxDerive(d.seed, 'details');
  const pret = physiqueATirer(d, cat);
  return desDuPhysique(pret, cat).filter(({ de }) => de.n > 0)
    .reduce((b, { trait, de }) => avecLeJetDuPhysique(b, trait, roll(de.n, de.sides, rng), cat), pret);
}

/** Le brouillon `d` rempli jusqu'à l'étape `upto` incluse, chaque tirage répondu par sa transition au jet de `jets`
 *  (`avecLeJetDEspece`, `avecLeJetDeCarriere`, `avecLesFaces`, `avecLeJetDuSigne`, `avecLesTalents`, `avecLaSpecialisation`,
 *  `avecLeNom`, que jouent les appliers `tirageDEspece`, `tirageDeCarriere`, `jetDeCaracteristique`, `tirageDuSigne`,
 *  `tirageDeTalent`, `specialisationDeTalent`, `jetDuNom` et `tirageDeLaDestinee`) ; le refus d'une étape lève. */
export function brouillonAuxJets(d: CreatorDraft, upto: StepId, cat: Catalogue = catalogueDuProcessus(), jets: JetsDuRemplissage = {}): CreatorDraft {
  let cur = d;
  for (;;) {
    const pas = remplirJusquAuTirage(cur, upto, cat);
    if ('refus' in pas) throw new Error(humanizeRefus(pas.refus, cat));
    if (!pas.tirage) return pas.brouillon;
    const { geste } = pas.tirage;
    if (geste === 'tirerLEspece') cur = avecLeJetDEspece(pas.brouillon, jets.espece ?? 1, cat);
    else if (geste === 'tirerLaCarriere') cur = avecLeJetDeCarriere(pas.brouillon, jets.carriere ?? 1, cat);
    else if (geste === 'tirerLesCaracteristiques') cur = avecLesFaces(pas.brouillon, jets.caracteristiques);
    else if (geste === 'tirerLeSigne') cur = avecLeJetDuSigne(pas.brouillon, 1, undefined, cat);
    else if (geste === 'tirerLesTalents') cur = avecLesTalents(pas.brouillon, cat);
    else if (geste === 'tirerLaSpecialisation') cur = avecLaSpecialisation(pas.brouillon, pas.tirage.args[0], specialisationsLibres(pas.brouillon, pas.tirage.args[0], cat)[0], cat);
    else if (geste === 'tirerUnNom') cur = avecLeNom(pas.brouillon, cat);
    else if (geste === 'tirerLaDestinee') cur = { ...pas.brouillon, jetDeLaDestinee: 1 };
    else if (geste === 'tirerLaBourse') {
      const { tier, standing } = draftStatus(pas.brouillon, 1, cat);
      const [bourse, possessions] = ['bourse', 'possessions'].map((flux) => fluxDerive(d.seed, flux));
      const faces = Array.from({ length: gainDeStatut(tier, standing).de.n }, () => roll(1, 10, bourse));
      const tires = Object.fromEntries(desDesDotations(pas.brouillon, cat).map(({ adresse, de }) => [adresse, roll(de.n, de.sides, possessions)]));
      cur = { ...pas.brouillon, facesDeLaBourse: [...pas.brouillon.facesDeLaBourse, ...faces.slice(pas.brouillon.facesDeLaBourse.length)], jetsDesDotations: { ...tires, ...pas.brouillon.jetsDesDotations } };
    } else throw new Error(`tirage sans transition au banc : ${geste}`);
  }
}
