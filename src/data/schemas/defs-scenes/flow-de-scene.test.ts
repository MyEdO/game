/**
 * Le `flowSchema` de la GRAMMAIRE n'est PAS le Flow de SCÈNE (#1466, sonde du juge promue en garde).
 *
 * `flowSchema` est `Flow<EffectOp>` : sa feuille `effet` porte un `EffectOp` (`{ type: 'ops', ops }`),
 * le vocabulaire du MOTEUR. Le Flow de scène est `Flow<Effect>` : sa feuille porte l'union `Effect`
 * de `defs-scenes/effets.ts` (`startCombat`, `transition`, `journal`…). Réutiliser le premier pour valider
 * le second rejetterait TOUTES les feuilles authorées — ce test le mesure sur le paquet de test, pour
 * que le lot T3-b compose un `sceneFlowSchema` propre au lieu de recycler celui de la grammaire.
 * La `Condition`, elle, est bien PARTAGÉE (même algèbre des deux côtés).
 */
import { describe, it, expect } from 'vitest';
import { flowSchema, mecaniqueDe } from '../grammaire/mecanique/declarationsRecursives';
import { conditionSchema } from '../grammaire/mecanique/conditions';
import { REGIMES_DE_SCENE } from '../grammaire/mecanique/regimes';
import { effectSchema, sceneFlowSchema } from './effets';
import { feuillesDo } from './feuillesDo.testkit';
import paquetDeTest from '../../../scenes/fixtures/paquet-de-test.json';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

const projets: unknown[] = [structuredClone(paquetDeTest)];
const croissance = structuredClone(projets) as (typeof paquetDeTest)[];
const [paquet] = croissance;
const [scene] = paquet.scenes;
(paquet.worldMap.places as unknown[]).push({ id: 'lieu-croissance-2337', label: 'Lieu de contrôle', pos: { x: 20, y: 20 }, scene: { id: scene.id }, motif: 'lieu/hameau' });
(scene.triggers as unknown[]).push({ id: 'declencheur-croissance-2337', rect: { x: 0, y: 0, w: 1, h: 1 }, once: true, flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'croissance-2337' } } });

describe.each([
  { nom: 'paquet de test', corpus: projets, ajoute: false },
  { nom: 'corpus avec un lieu et un déclencheur supplémentaires', corpus: croissance, ajoute: true },
])('grammaire — $nom : `flowSchema` (Flow<EffectOp>) ≠ Flow de scène (Flow<Effect>)', ({ corpus, ajoute }) => {
  const feuilles = feuillesDo(corpus);

  it('le corpus reste branché : le journal du déclencheur de test est observé', () => {
    expect(feuilles).toContainEqual({ type: 'journal', desc: 'Journal de test.' });
    if (ajoute) {
      expect(feuilles).toContainEqual({ type: 'setFlag', flag: 'croissance-2337' });
      expect(feuilles.length).toBe(feuillesDo(projets).length + 1);
    }
  });

  it('POSITIF — les feuilles `do` authorées passent TOUTES `effectSchema` (le vocabulaire de scène)', () => {
    const refusees = feuilles
      .map((e, i) => ({ i, e, r: parserSousCatalogue(effectSchema, e, catalogueDuProcessus()) }))
      .filter((x) => !x.r.success)
      .map((x) => `#${x.i} ${JSON.stringify(x.e).slice(0, 120)}`);
    expect(refusees, 'une feuille authorée refusée par `effectSchema` : la donnée ou le schéma ment.').toEqual([]);
  });

  it('POSITIF — un Flow de scène entier passe `sceneFlowSchema`, celui-là même que `flowSchema` refuse', () => {
    const flow = { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'enc-1' } } }] };
    expect(sceneFlowSchema.safeParse(flow).success).toBe(true);
    expect(flowSchema.safeParse(flow).success).toBe(false);
  });

  it('seule la feuille `ops` (l’`EffectOp` de la famille de scène, `REGIMES_DE_SCENE`) est commune : toute autre feuille `do` de scène est refusée par l’`EffectOp`', () => {
    const { effectOp } = mecaniqueDe(REGIMES_DE_SCENE);
    const ops = feuilles.filter((e) => (e as { type?: unknown }).type === 'ops');
    expect(ops.length, 'témoin : le paquet de test porte des feuilles `ops` (cible `navire`)').toBeGreaterThan(0);
    expect(ops.filter((e) => !parserSousCatalogue(effectOp, e, catalogueDuProcessus()).success), 'une feuille `ops` de scène refusée par la feuille MOTEUR').toEqual([]);
    const acceptees = feuilles.filter((e) => (e as { type?: unknown }).type !== 'ops' && effectOp.safeParse(e).success);
    expect(acceptees, 'une feuille de scène hors `ops` acceptée par la feuille MOTEUR : vérifier le vocabulaire').toEqual([]);
  });

  it('un Flow de scène entier est donc REFUSÉ par `flowSchema`, sur le `type` de sa feuille', () => {
    const res = flowSchema.safeParse({ kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'enc-1' } } }] });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].path.join('.')).toBe('etapes.0.effet.type');
  });

  it('la `Condition`, elle, est PARTAGÉE : celle d\'une scène passe `conditionSchema`', () => {
    expect(conditionSchema.safeParse({ kind: 'flag', expr: 'porte-ouverte' }).success).toBe(true);
  });
});

/**
 * Le nœud `test` est déclaré UNE fois (`noeudTest`, `grammaire/mecanique/tests.ts`) et paramétré par sa
 * branche : les deux instances du Flow en reçoivent la MÊME forme (#1657). Ce contrat est POSITIF et
 * SYMÉTRIQUE — il nomme les clés attendues des deux côtés et refuse la clé inconnue des deux côtés :
 * une clé renommée dans la fabrique fait rougir les deux, jamais un seul.
 */
describe('grammaire — le nœud `test` des DEUX instances du Flow vient de la même fabrique', () => {
  const jet = { skill: { id: 'escalade' }, difficulty: 'intermediaire' };
  const noeudMecanique = {
    kind: 'test',
    test: jet,
    reussite: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'heal', amount: 1 }] } },
    echec: { kind: 'sequence', etapes: [] },
  };
  const noeudScene = {
    kind: 'test',
    test: jet,
    reussite: { kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'enc-1' } } },
    echec: { kind: 'sequence', etapes: [] },
  };

  it('POSITIF — le nœud `test` passe `flowSchema` (branche mécanique) ET `sceneFlowSchema` (branche de scène)', () => {
    const m = parserSousCatalogue(flowSchema, noeudMecanique, catalogueDuProcessus());
    expect(m.success, m.success ? '' : JSON.stringify(m.error.issues)).toBe(true);
    const sc = parserSousCatalogue(sceneFlowSchema, noeudScene, catalogueDuProcessus());
    expect(sc.success, sc.success ? '' : JSON.stringify(sc.error.issues)).toBe(true);
  });

  it('les DEUX branches sont exigées, sous les MÊMES noms — `success` et `fail`', () => {
    const cas = [
      ['flowSchema', flowSchema, noeudMecanique],
      ['sceneFlowSchema', sceneFlowSchema, noeudScene],
    ] as const;
    for (const [nom, schema, noeud] of cas)
      for (const branche of ['reussite', 'echec'] as const) {
        const ampute: Record<string, unknown> = { ...noeud };
        delete ampute[branche];
        expect(parserSousCatalogue(schema, ampute, catalogueDuProcessus()).success, `${nom} : la branche \`${branche}\` n'est plus exigée.`).toBe(false);
      }
  });

  it('une clé INCONNUE est refusée des deux côtés (le nœud reste STRICT)', () => {
    expect(parserSousCatalogue(flowSchema, { ...noeudMecanique, success: noeudMecanique.reussite }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(sceneFlowSchema, { ...noeudScene, success: noeudScene.reussite }, catalogueDuProcessus()).success).toBe(false);
  });
});
