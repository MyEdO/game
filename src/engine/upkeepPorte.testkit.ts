import { auxDes } from './maladie.testkit';
/**
 * LA PORTE d'entretien, côté test (#1657 B3-3). Le moteur ne roule aucun Test du cycle de maladie
 * ni de convalescence : il DIFFÈRE (`UpkeepDeferTest`). Un test qui veut juger une CONSÉQUENCE doit donc
 * (1) collecter la spec — c'est ce que la porte reçoit — puis (2) INJECTER l'issue qu'il veut juger.
 *
 * `applique` est le miroir STRICT des appliers de nuit (`bandeDeNuit`, appliers `'maladie-test-quotidien' |
 * 'maladie-perte-localisee' | 'maladie-persistance' | 'maladie-fin-de-duree' | 'maladie-epreuve-tiree')`, `src/noyau/restFlow.ts`) : mêmes trois routes, même lecture du
 * `meta`, et surtout LES MÊMES FONCTIONS — chaque route appelle l'unique foyer de sa conséquence
 * (`applyOps` ancré à la maladie, `compterLaPerteLocalisee`, `applyDiseaseEnd` qui porte la guérison ET la
 * réconciliation des États portés par un passif). Le kit ne peut donc pas dériver de l'applier réel : il n'y a
 * qu'un exemplaire de chaque geste, et `maladie-porte-valeur.hors-store.test.ts` le mesure (cure kit === nuit).
 */
import type { EntreeDuJournal } from './journal';
import { idsDeTest } from './idsDeTest.testkit';
import type { Combatant, EffectSource, UpkeepDeferTest } from './types';
import type { RNG } from './dice';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { compterLaPerteLocalisee } from './disease';
import { perteSansCritique } from './conditions';
import { applyDiseaseEnd } from './rest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { issueDeTest } from './issueDeTest';
import { issue as issueFixee } from './tests.testkit';
import { opsAuxDes } from './opsAuxDes.testkit';

/** Ce que le moteur remet à la porte pour UN Test d'entretien. */
export type SpecEntretien = Parameters<UpkeepDeferTest>[0];

/** Collecteur : `defer` à passer au moteur, `specs` à juger. */
export function porteEntretien(): { specs: SpecEntretien[]; defer: UpkeepDeferTest } {
  const specs: SpecEntretien[] = [];
  return { specs, defer: (s) => { specs.push(s); } };
}

/** ISSUE INJECTÉE d'un Test différé → sa conséquence, par la MÊME route que l'applier de nuit ; les Tests qu'elle doit, à `defer`. */
export function applique(
  c: Combatant,
  spec: SpecEntretien,
  res: { success: boolean; sl?: number },
  rng: RNG,
  catalogue: Catalogue = catalogueDuProcessus(),
  defer: UpkeepDeferTest = () => {},
): EntreeDuJournal[] {
  const sl = res.sl ?? 0;
  const meta = spec.meta ?? {};
  const issue = issueDeTest({ roll: res.success ? 1 : 98, target: 50, ...issueFixee(sl, res.success) }, { requis: 0 }, catalogue);
  const source = { kind: 'maladie' as const, id: String(meta.diseaseName ?? '') };
  const contexte = { auteurId: null, idNeuf: idsDeTest, onTempsDeMaladie: auxDes(rng, catalogue), issue, catalogue };
  if (spec.kind === 'maladie-persistance' || spec.kind === 'maladie-fin-de-duree' || spec.kind === 'maladie-epreuve-tiree') {
    return applyDiseaseEnd(c, source.id, issue, (ops) => opsAuxDes(c, [...ops], { ...contexte, source }, rng), auxDes(rng, catalogue), defer, undefined, catalogue, perteSansCritique(catalogue));
  }
  if (spec.kind === 'maladie-perte-localisee') {
    const { applique: journal, perte } = compterLaPerteLocalisee(c, source.id, issue, Number(meta.be ?? 0), catalogue);
    return perte ? [...journal, ...opsAuxDes(c, perte.ops, { ...contexte, location: perte.localisation, source }, rng)] : journal;
  }
  if (res.success) return []; // `maladie-test-quotidien` : la réussite n'applique RIEN (branche `success` vide au schéma)
  // MÊME ancrage que l'applier de nuit : l'origine du symptôme est l'entité SOURCE de ce que son échec inflige.
  const origine = meta.source as EffectSource | undefined;
  return opsAuxDes(c, (meta.opsEchec ?? []) as GameOp[], { ...contexte, ...(origine ? { source: origine } : {}) }, rng);
}
