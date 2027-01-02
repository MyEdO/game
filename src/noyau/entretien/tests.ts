/** Les Tests que doit l'entretien, montés au moment dû et remis à qui les ouvre. */
import type { Ciel } from '../../engine/ciel';
import { garanti } from '../../lib/garanti';
import { testDeRegle } from '../../engine/reglesChiffrees';
import type { Combatant, ContexteDeTest, Difficulty, TestIds, UpkeepDeferTest } from '../../engine/types';
import { type LigneMontee, rollStep } from '../jetMonte';
import type { MetaDeLEntretien } from '../../engine/metaDeLEntretien';
import { openSequence } from '../rollSeam';
import type { Jeu } from '../etat';
import { trajetDEtape, voyageursDuHeros } from '../voyageursDuTrajet';
import { cielSubiPar } from '../meteoDuLieu';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { testDeFaimHorsDesJours } from '../../engine/provisions';
import { testValue } from '../../engine/skills';
import type { Get, Set } from '../flowTypes';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import { finitHorsDeSaRegion } from '../maladiesDeRegion';
import { ecrireLesLignes, lignesDEntretien } from './lignes';
import { cureDiseases } from '../../engine/rest';
import { touchActors } from '../combatOrParty';
import { garderPourLeBilan } from './horloge';
import { dayIndex } from '../../engine/clock';
import { estMembreHorsGroupe } from '../monde/combatants';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nightBands } from '../nightBands';
import { deferredUpkeepSteps } from '../restFlow';
import { compteurDeSequence } from '../sequenceOuverte';
import { type ContagionSpec, etapesDeContagion } from '../contagion';
import { aggravationDeLInfection, infectionsActives } from '../../engine/cycleDesMaladies';
import { plaiesOuvertesActives } from '../../engine/plaiesOuvertes';


/** Un Test d'entretien, à l'id de son enjeu de nuit (#1117 point 5) : un `kind` inventé ne compile pas. */
type TestDeNuit = Extract<Parameters<UpkeepDeferTest>[0], { difficulty: Difficulty }>;

/** Un dû d'entretien qui n'est pas un Test : table, dé nu ou choix. */
type DeDEntretien<S = Exclude<Parameters<UpkeepDeferTest>[0], TestDeNuit>> = S extends { kind: unknown } ? Pick<S, Extract<keyof S, 'kind' | 'tirage' | 'de' | 'pourcent'>> : never;

/** Un Test de Résistance d'entretien DIFFÉRÉ, prêt à devenir une étape de cascade de nuit, ou un tirage de Localisation
 *  (`tirage`, MSRC 55 l.74 ; LDB 20 l.170). */
export type DeferredUpkeepTest = {
  heroId: string;
  label: string;
  /** JOUR calendaire (`dayIndex`) auquel ce Test est DÛ — l'entretien traite chaque franchissement
   *  (boucle ci-dessous), donc un saut de 3 jours doit 3 Tests de Dessoûlage au MÊME héros. Le jour
   *  entre dans la CLÉ de bande (`noyau/nightBands`) : sans lui, ces 3 jets seraient 3 rangées de
   *  même id dans une seule fenêtre — injoignables. */
  day: number;
  meta?: MetaDeLEntretien;
  /** Contexte du Test (`CascadeStepCore.contexte`). */
  contexte?: ContexteDeTest;
} & (LigneMontee & {
  kind: TestDeNuit['kind'];
  /** Ids du Test (`UpkeepDeferTest.test`) quand le producteur les porte — la base est alors le Niveau
   *  de Compétence NU et le libellé de compétence de l'étape s'en DÉRIVE (`testSkillLabel`). */
  test?: TestIds;
  /** Difficulté DÉCLARÉE du Test (comprise dans `target`) — la ligne de jet la DIT (#1112). */
  difficulty: Difficulty;
  tirage?: never;
  de?: never;
} | DeDEntretien & {
  base?: never; test?: never; difficulty?: never; mods?: never; modsDR?: never; target?: never; clamped?: never;
});

/** Le ciel que subit en route le voyageur `heroId` (`cielSubiPar`), aucun hors d'un trajet. EDOC 052 l.33 ; Lustria 83 l.56 */
const cielDuVoyageur = (s: Jeu, heroId: string): Ciel | undefined => (trajetDEtape(s, voyageursDuHeros(s, heroId)) ? cielSubiPar(s, heroId) : undefined);

/** Le Test d'entretien `spec` du héros `h` au jour `d` sous le `ciel` qu'il subit (`cielDuVoyageur`), prêt à devenir
 *  une étape (`deferredUpkeepSteps`), sa ligne montée par la porte (`rollStep`) au moment où il est dû. */
export function testDEntretien(h: Combatant, d: number, spec: Parameters<UpkeepDeferTest>[0], ciel: Ciel | undefined, cat: Catalogue): DeferredUpkeepTest {
  const commun = { heroId: h.id, label: spec.label, day: d, meta: spec.meta };
  if (spec.kind === 'temps-de-maladie') return { ...commun, kind: spec.kind, de: spec.de };
  if (spec.kind === 'destin-de-maladie') return { ...commun, kind: spec.kind };
  if (spec.kind === 'echeance-de-jauge') return { ...commun, kind: spec.kind, de: spec.de };
  if (spec.kind === 'epreuve-de-maladie') return { ...commun, kind: spec.kind, tirage: spec.tirage };
  if (spec.kind === 'risque-de-maladie' || spec.kind === 'epreuve-du-parasite') return { ...commun, kind: spec.kind, pourcent: spec.pourcent };
  // MSRC 55 l.74 ; LDB 20 l.170
  if (spec.tirage) return { ...commun, kind: spec.kind, tirage: spec.tirage };
  // Les modificateurs du producteur passent TELS QUELS : ce site ne re-classe rien (famille) et ne perd rien
  // (renvoi Codex) — il transporte.
  const surLaCible = spec.mods ?? [];
  // Le producteur DIT les ids de son Test (`spec.test`) → la valeur est celle de la PORTE (`testValue` : États,
  // Encombrement, séquelles, passifs), décomposée en Niveau de Compétence nu + composantes NOMMÉES. Une `base` déjà
  // calculée par le producteur (Faim/Soif/Dessoûlage) la remplace — `rollLine` vérifie qu'elle se reconstruit. Sans
  // ids : valeur étrangère assumée.
  const decl = !spec.test
    ? { actor: h, valeur: spec.base, valeurEtrangere: true as const, difficulty: spec.difficulty, surLaCible }
    : spec.base !== undefined
      ? { actor: h, test: spec.test, valeur: spec.base, difficulty: spec.difficulty, surLaCible }
      : { actor: h, test: spec.test, difficulty: spec.difficulty, surLaCible };
  return {
    heroId: h.id, kind: spec.kind, label: spec.label, difficulty: spec.difficulty, day: d,
    ...(spec.test ? { test: spec.test } : {}),
    ...rollStep({ ...decl, ciel, surLeDR: spec.modsDR, ...(spec.sources?.length ? { sources: spec.sources } : {}) }, cat),
    meta: spec.meta,
  };
}

/** Le Test de Faim du voyageur `h` hors de ses jours sans manger (`testDeFaimHorsDesJours`), dû au jour `d`. Lustria 83 l.119 */
export const testDeFaim = (s: Jeu & { catalogue: Catalogue }, h: Combatant, d: number): DeferredUpkeepTest =>
  testDEntretien(h, d, testDeFaimHorsDesJours(h, testValue(h, RESISTANCE, undefined, s.catalogue), s.catalogue), cielDuVoyageur(s, h.id), s.catalogue);

/** Met les étapes `etapes` de l'entretien en file jusqu'à la fin de la bataille (`Jeu.deferredUpkeepQueue`). #253 */
export function enfilerLEntretien(get: Get, set: Set, etapes: readonly BuiltCascadeStep[]): void {
  if (etapes.length) set({ deferredUpkeepQueue: [...get().deferredUpkeepQueue, ...etapes] });
}

/** Le Test d'entretien DIFFÉRÉ du héros `h` au jour `d`, sinon à celui de la minute où il est dû (`testDEntretien`), remis à `onDeferTest` (cascade de nuit, pas
 *  d'horloge) au lieu d'être roulé ici (sinon témoin pré-résolu). Le Test
 *  d'un membre hors du groupe, que personne ne voit (`estMembreHorsGroupe`), s'ouvre à son instant par la porte des
 *  jets (`openSequence`) : ses conséquences précèdent les actes qui le suivent dans la boucle. La maladie dont la région est quittée
 *  finit sans son Test (`finitHorsDeSaRegion`). MyEdO/game#5803 ; Lustria 79 l.126 */
export function differe(get: Get, set: Set, h: Combatant, d: number, onDeferTest: (t: DeferredUpkeepTest) => void, cat: Catalogue): UpkeepDeferTest {
  return (spec, minute) => {
    if ((spec.kind === 'epreuve-de-maladie' || spec.kind === 'maladie-fin-de-duree') && finitHorsDeSaRegion(get(), h.id, garanti(spec.meta?.diseaseName, spec.kind, 'maladie'))) {
      const lignes = lignesDEntretien(cureDiseases(h, 1, garanti(spec.meta?.diseaseName, spec.kind, 'maladie'), undefined, cat), h.id);
      set(touchActors(get()));
      ecrireLesLignes(get, lignes);
      garderPourLeBilan(set, lignes);
      return;
    }
    const test = testDEntretien(h, minute === undefined ? d : dayIndex(minute), spec, cielDuVoyageur(get(), h.id), cat);
    if (!estMembreHorsGroupe(get(), h.id)) return onDeferTest(test);
    openSequence(get, set, { title: dataLabel(spec.label), purpose: 'upkeep', steps: nightBands(deferredUpkeepSteps(get(), [test], compteurDeSequence(get(), 'upkeep'), cat)) });
  };
}

/** Les Contractions `dues` remises à `onContagion`, ou ouvertes à leur instant, ensemble, par la porte des jets pour les membres hors
 *  du groupe (`etapesDeContagion`), comme `differe`. MyEdO/game#5803 */
export function contracte(get: Get, set: Set, onContagion: (c: ContagionSpec) => void): (...dues: ContagionSpec[]) => void {
  return (...dues) => {
    const horsGroupe = dues.filter((c) => estMembreHorsGroupe(get(), c.porteurId));
    if (horsGroupe.length) etapesDeContagion(get, set, horsGroupe);
    for (const c of dues) if (!horsGroupe.includes(c)) onContagion(c);
  };
}

/** Le Test de Résistance de l'entretien quotidien. LDB 18 l.336 ; AA 66 l.9 */
export const RESISTANCE = { skill: { id: 'resistance' }, characteristic: 'endurance' } as const;

/** CRB 038 l.31, CRB 039 l.173-175. Un seul jet d'évolution, quel que soit le nombre
 *  d'Infections. Son issue décide si un autre jet est dû le lendemain. */
export function testDeLInfection(c: Combatant, dernierJour: number, cat: Catalogue) {
  const purulente = aggravationDeLInfection(c, cat);
  return {
    kind: 'infection-plaie', label: t('upkeep.infection'), test: RESISTANCE,
    difficulty: testDeRegle('guerison-des-blessures', purulente ? 'infection-purulente' : 'infection', cat).difficulty, meta: { dernierJour, kind: purulente ? 'aggravation' : 'plaie' },
  } as const;
}

/** CRB 038 l.31. On fige le risque avant les pertes de clôture. L'évolution de
 *  l'Infection nouvelle commence seulement le lendemain. Si deux jets sont dus,
 *  le dernier reprend seul un éventuel saut de plusieurs jours. */
export function cloreLesPlaiesDuJour(c: Combatant, jour: number, dernierJour: number, defer: UpkeepDeferTest, cat: Catalogue): void {
  if (c.dead || !plaiesOuvertesActives(cat)) return;
  const ouverte = c.plaieOuverte;
  if (ouverte) delete c.plaieOuverte;
  if (infectionsActives(c, cat)) defer(testDeLInfection(c, ouverte ? jour : dernierJour, cat));
  if (ouverte) defer({
    kind: 'plaie-ouverte', label: t('upkeep.plaieOuverte'), test: RESISTANCE,
    difficulty: testDeRegle('guerison-des-blessures', 'plaie-ouverte', cat).difficulty, meta: { dernierJour },
  });
}

/** Le Test de la bête dont les soins sont négligés un jour, ou la pitance impayée (`sansPitance`), différé à la cascade de
 *  nuit. AA 66 l.9, AA 70 l.29 */
export const testDeLaBeteNegligee = (sansPitance = false) => ({ kind: 'animal-neglige', label: t(sansPitance ? 'step.animalSansPitance' : 'step.animalNeglige'), test: { ...RESISTANCE, contexte: 'etat' }, difficulty: 'intermediaire' }) as const;
