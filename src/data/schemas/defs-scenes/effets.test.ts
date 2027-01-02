/**
 * Contrat des SCHÉMAS D'EFFET de scène (#1466 T3-b) — trois volets qui se répondent :
 *
 *  1. LE CORPUS RÉEL. Tout objet à clé `type` posé dans un contexte d'effet des DEUX racines
 *     authorées (`src/scenes`, `src/data`) parse contre `effectSchema`. Même patron de scan que
 *     `compare-reel.test.ts` (T3-a) : scan confronté à une SECONDE lecture indépendante, zéro KO. Un
 *     Effect réel qui ne parse pas accuse le schéma — sauf invalide manifeste, qui se traite en
 *     donnée et se liste au ticket.
 *  2. L'ARBITRAGE `setTime`. Les deux variantes de même discriminant sont FUSIONNÉES en une entrée
 *     `{phase?, heure?, minute?, dans?}` gardée par un choix STRICT — aucun loosening : ce test tient les
 *     coins (phase seule, heure seule/avec minute, durée seule, deux à la fois, aucun).
 *  3. L'ÉQUIVALENCE DE TYPE. `Effect` est COMPOSÉ des infers ; rien n'empêche un infer de
 *     retomber à `any` (auquel cas tout compilerait, muet). Les contrats ci-dessous sont gatés par
 *     `npm run typecheck` — jamais par `vitest --typecheck`, FAUX VERT mesuré sur `expectTypeOf`.
 *  4. LA LIAISON AU MOTEUR. Comparer un infer à `Extract<Effect, …>` ne prouve RIEN pour les champs
 *     descendus au moteur : `Effect` est fait de ces mêmes infers, la comparaison est tautologique.
 *     Ce qui se vérifie, c'est l'identité avec le type nommé côté code (`PursuitSpec`, `MassBattleSpec`,
 *     `FavorLevel`, `CrewHire`) — identité BIDIRECTIONNELLE, donc une dérive d'un côté comme de
 *     l'autre rend `true` inassignable (TS2322).
 */
import { feuilleDeBoucleSchema } from '../grammaire/resolutionDActivite';
import { favorLevelSchema } from '../grammaire/valeurs/recolte';
import { describe, it, expect, expectTypeOf } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listerArbre } from '../../../../scripts/guards/lib/lister.mjs';
import { CORPUS_DU_COMMUN, paquetsDuCommun } from '../../../../scripts/guards/lib/paquetsDuCommun.mjs';
import type { z } from 'zod';
import { noeudDuChamp } from '../validate';
import {
  effectSchema,
  sceneFlowSchema,
  setObjectiveSchema,
  delayedEffectSchema,
  petitePriereSchema,
  type Effect,
  type DelayedEffect,
  type PetitePriere,
  type FlowDeScene,
  type TestDeScene,
} from './effets';
import { setFlagSchema, startPursuitSchema, livingRefSchema, massBattleSpecSchema} from './variantesDEffet';
import type { testDeSceneSchema } from '../grammaire/mecanique/tests';
import type { Flow } from '../../../engine/flowCore';
import type { PursuitSpec } from '../../../noyau/pursuitFlow';
import type { MassBattleSpec } from '../../../engine/massBattle';
import type { FavorLevel } from '../../../engine/favor';
import type { CrewHire } from '../../../engine/crewMorale';
import { auChemin } from '../../../lib/objet.mjs';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { memoParValeur } from '../../../lib/memoParIdentite';
import { setTimeSchema } from './horloge';
import { crewHireSchema } from './effets-du-navire';

const ROOT = join(__dirname, '../../../..');

/** Clés dont la VALEUR est un effet (ou en contient) — établies par mesure sur les deux racines. */
const CONTEXTES_D_EFFET = ['effet', 'effects', 'onEnter', 'onExit', 'reward', 'interact'];

/** Les documents de chaque racine authorée, relatifs à elle : le contenu du commun, et tous les `.json`
 *  de `src/data`. */
const DOCUMENTS_DE_RACINE: Record<string, () => string[]> = {
  [CORPUS_DU_COMMUN.dossier]: () => paquetsDuCommun(ROOT).map((rel) => rel.slice(CORPUS_DU_COMMUN.dossier.length + 1)),
  'src/data': () => listerArbre(join(ROOT, 'src/data'), { filtre: (rel) => rel.endsWith('.json') }),
};

/** Les deux racines authorées, racine par racine — le scan doit voir chacune d'elles. */
const RACINES = Object.keys(DOCUMENTS_DE_RACINE);

/** Les documents des deux racines authorées, en chemins absolus. */
const fichiersJson = (): string[] =>
  RACINES.flatMap((racine) => DOCUMENTS_DE_RACINE[racine]().map((rel) => join(ROOT, racine, rel)));

/** Tous les objets à clé `type` posés SOUS une clé de contexte d'effet, dans les deux racines. */
function effetsPoses(): { chemin: string; noeud: unknown }[] {
  const out: { chemin: string; noeud: unknown }[] = [];
  for (const f of fichiersJson()) {
    const rel = f.slice(ROOT.length + 1).replace(/\\/g, '/');
    const walk = (n: unknown, chemin: string, sousEffet: boolean) => {
      if (Array.isArray(n)) return n.forEach((x, i) => walk(x, `${chemin}[${i}]`, sousEffet));
      if (!n || typeof n !== 'object') return;
      const o = n as Record<string, unknown>;
      if (sousEffet && typeof o.type === 'string') out.push({ chemin: `${rel}:${chemin}`, noeud: o });
      for (const [k, v] of Object.entries(o)) walk(v, `${chemin}.${k}`, CONTEXTES_D_EFFET.includes(k));
    };
    walk(JSON.parse(readFileSync(f, 'utf8')), '', false);
  }
  return out;
}

/** Un nœud est SOUS un contexte d'effet si son chemin s'y termine, à travers les seuls indices de
 *  tableau — filtre par CHEMIN, là où `effetsPoses` propage un drapeau au fil de la descente. La
 *  liste est RÉÉCRITE ici, jamais partagée : une clé oubliée d'un côté fait diverger les ensembles. */
const SOUS_CONTEXTE = /\.(?:effet|effects|onEnter|onExit|reward|interact)(?:\[\d+\])*$/;

/** SECONDE lecture du même corpus, par une autre route : elle doit voir le MÊME ensemble. */
function cheminsParFiltreDeChemin(): string[] {
  const out: string[] = [];
  for (const f of fichiersJson()) {
    const rel = f.slice(ROOT.length + 1).replace(/\\/g, '/');
    const walk = (n: unknown, chemin: string) => {
      if (Array.isArray(n)) return n.forEach((x, i) => walk(x, `${chemin}[${i}]`));
      if (!n || typeof n !== 'object') return;
      const o = n as Record<string, unknown>;
      if (typeof o.type === 'string' && SOUS_CONTEXTE.test(chemin)) out.push(`${rel}:${chemin}`);
      for (const [k, v] of Object.entries(o)) walk(v, `${chemin}.${k}`);
    };
    walk(JSON.parse(readFileSync(f, 'utf8')), '');
  }
  return out;
}

/** Le document `nom` de `src/data`. */
const datasetDe = memoParValeur((nom: string): unknown => JSON.parse(readFileSync(join(ROOT, 'src/data', nom), 'utf8')));

/** Le champ d'une entrée de dataset de `src/data`, ou d'un document qui n'en est pas une liste, qui porte la feuille posée en `chemin`, et le nœud que déclare
 *  le def de ce champ : sa famille mécanique admet ses champs RÉSERVÉS (`grammaire/mecanique/declarationsRecursives.ts`, `CHAMPS_RESERVES`,
 *  `CONDITIONS_RESERVEES`) et ses ops à chemin restreint (`OPS_A_CHEMIN_RESTREINT`), que la famille de scène
 *  d'`effectSchema` refuse. Il se juge ENTIER, dans sa forme déclarée. */
const champDuDataset = (chemin: string): { noeud: z.ZodType; valeur: unknown } | undefined => {
  const m = /^src\/data\/([^/:]+\.json):(?:\[(\d+)\])?\.([^.[]+)/.exec(chemin);
  const noeud = m ? (noeudDuChamp(m[1], m[3]) as z.ZodType | undefined) : undefined;
  if (!m || !noeud) return undefined;
  const valeur = auChemin(datasetDe(m[1]), m[2] === undefined ? [m[3]] : [m[2], m[3]]);
  return { noeud, valeur };
};

/** Les feuilles que seule la boucle d'une Activité joue, hors de l'union `Effect` : nulle scène ne les porte. */
const FEUILLES_DE_BOUCLE: ReadonlySet<unknown> = new Set(feuilleDeBoucleSchema.options.map((o) => o.shape.type.value));

/** Un effet posé parse contre `effectSchema` ; une feuille `ops` ou de boucle d'un dataset, avec le champ d'entrée qui la porte. */
function parseDuPose(p: { chemin: string; noeud: unknown }): z.ZodSafeParseResult<unknown> {
  const r = parserSousCatalogue(effectSchema, p.noeud, catalogueDuProcessus());
  const { type } = p.noeud as { type?: unknown };
  if (r.success || (type !== 'ops' && !FEUILLES_DE_BOUCLE.has(type))) return r;
  const champ = champDuDataset(p.chemin);
  return champ ? parserSousCatalogue(champ.noeud, champ.valeur, catalogueDuProcessus()) : r;
}

describe('effectSchema — le corpus RÉELLEMENT posé dans les deux racines authorées', () => {
  const poses = effetsPoses();

  it('le scan VOIT le corpus qu’il prétend mesurer (sinon un vert vide passerait)', () => {
    expect(poses.length).toBeGreaterThan(0);
    for (const racine of RACINES) {
      const vus = poses.filter((p) => p.chemin.startsWith(`${racine}/`));
      expect(vus.length, `aucun effet lu sous ${racine}/ : le scan y est aveugle`).toBeGreaterThan(0);
    }
    // Les deux routes de lecture voient le MÊME ensemble : un chemin vu par une seule accuse le scan.
    const manques = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));
    const parDrapeau = poses.map((p) => p.chemin).sort();
    const parChemin = cheminsParFiltreDeChemin().sort();
    expect(
      [manques(parChemin, parDrapeau), manques(parDrapeau, parChemin)],
      'les deux lectures du corpus divergent (vu par le filtre de chemin seul, puis par le drapeau seul)',
    ).toEqual([[], []]);
    // Chaque `type` posé est un DISCRIMINANT DÉCLARÉ par l'union : un discriminant inconnu fait
    // porter à `effectSchema` une issue sur `type` lui-même, là où un champ manquant la porte ailleurs.
    const parType = new Set(poses.map((p) => (p.noeud as { type: string }).type));
    const inconnus = [...parType].filter((t) => !FEUILLES_DE_BOUCLE.has(t)).filter((t) => {
      const r = parserSousCatalogue(effectSchema, { type: t }, catalogueDuProcessus());
      return !r.success && r.error.issues.some((i) => i.path.length === 1 && i.path[0] === 'type');
    });
    expect(inconnus, 'type(s) posé(s) qu’aucune variante de l’union ne discrimine').toEqual([]);
    expect(parType.has('ops')).toBe(true);
    expect(parType.has('startCombat')).toBe(true);
  });

  it('CHAQUE effet posé parse contre `effectSchema` — le refus NOMME son chemin', () => {
    const ko = poses
      .filter((p) => !parseDuPose(p).success)
      .map((p) => {
        const r = parseDuPose(p);
        return `${p.chemin} — ${r.success ? '' : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(' ; ')}`;
      });
    expect(ko, `Effect(s) posé(s) que le schéma refuse :\n${ko.join('\n')}`).toEqual([]);
  });
});

describe('setTime — UNE entrée, choix STRICT `phase` ⊕ `heure` ⊕ `dans` (`minute` seulement avec `heure`)', () => {
  const parse = (v: unknown) => parserSousCatalogue(effectSchema, v, catalogueDuProcessus());

  it('`phase` seule : VERT', () => {
    expect(parse({ type: 'setTime', phase: 'nuit' }).success).toBe(true);
  });

  it('`heure` (+`minute`) : VERT', () => {
    expect(parse({ type: 'setTime', heure: 7 }).success).toBe(true);
    expect(parse({ type: 'setTime', heure: 7, minute: 30 }).success).toBe(true);
  });

  it('`dans` seul : VERT ; avec une heure, ou sans durée : ROUGE', () => {
    expect(parse({ type: 'setTime', dans: 60 }).success).toBe(true);
    expect(parse({ type: 'setTime', dans: 60, heure: 7 }).success).toBe(false);
    expect(parse({ type: 'setTime', dans: 0 }).success).toBe(false);
  });

  it('`phase` ET `heure` : ROUGE, et le refus NOMME la règle', () => {
    const r = parse({ type: 'setTime', phase: 'nuit', heure: 7 });
    expect(r.success).toBe(false);
    expect(r.success ? '' : r.error.issues[0].message).toContain("exactement l'un de `phase`, `heure` ou `dans`");
  });

  it('ni `phase`, ni `heure`, ni `dans` : ROUGE (une horloge qu’on ne règle sur rien n’est pas un effet)', () => {
    expect(parse({ type: 'setTime' }).success).toBe(false);
  });

  it('`minute` sans `heure` : ROUGE NOMMÉ (elle n’a de sens qu’avec une heure)', () => {
    const r = parserSousCatalogue(setTimeSchema, { type: 'setTime', phase: 'nuit', minute: 30 }, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toContain('`minute` ne se pose qu\'avec `heure`');
  });

  it('une `phase` hors des sept clés du jour : ROUGE', () => {
    expect(parse({ type: 'setTime', phase: 'brunante' }).success).toBe(false);
  });
});

describe('l’id que pose ou solde un Effet n’est jamais vide', () => {
  it.each([
    [{ type: 'setFlag', flag: '' }, { type: 'setFlag', flag: 'porte-ouverte' }],
    [{ type: 'setObjective', id: '', titre: 'Livrer', desc: 'Livrer.' }, { type: 'setObjective', id: 'livrer', titre: 'Livrer', desc: 'Livrer.' }],
    [{ type: 'clearObjective', id: '' }, { type: 'clearObjective' }],
    [{ type: 'revelerLesObjectifs', id: '' }, { type: 'revelerLesObjectifs' }],
  ])('%j est refusé, %j admis', (vide, nomme) => {
    expect(parserSousCatalogue(effectSchema, vide, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(effectSchema, nomme, catalogueDuProcessus()).success).toBe(true);
  });
});

describe('ouvrirLEtablissement — `difficulty` est celle du Test de Ragot', () => {
  it.each([['rumeurs', []], ['repos', ['difficulty']], ['boutique', ['difficulty']]] as const)('à l’écran « %s »', (ecran, fautes) => {
    const lu = parserSousCatalogue(effectSchema, { type: 'ouvrirLEtablissement', ecran, difficulty: 'facile' }, catalogueDuProcessus());
    expect(lu.error?.issues.map((i) => i.path.join('.')) ?? []).toEqual(fautes);
  });
});

describe('sceneFlowSchema — le MÊME arbre que la grammaire, feuille `do` = `Effect` de scène', () => {
  it('accepte une feuille `do` de SCÈNE (ce que le `flowSchema` de la grammaire refuse)', () => {
    expect(sceneFlowSchema.safeParse({ kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'enc-1' } } }).success).toBe(true);
  });

  it('accepte la feuille MÉCANIQUE `type:"ops"` — l’union `Effect` la contient', () => {
    expect(parserSousCatalogue(sceneFlowSchema, { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'heal', amount: 1 }] } }, catalogueDuProcessus()).success).toBe(true);
  });

  it('une feuille `do` INCONNUE est refusée, et le refus SITUE la faute', () => {
    const r = sceneFlowSchema.safeParse({ kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'faisMoiUnCafe' } }] });
    expect(r.success).toBe(false);
    expect(r.success ? '' : r.error.issues[0].path.join('.')).toBe('etapes.0.effet.type');
  });

  it('la RÉCURSION tient dans les deux sens (un Flow sous un Effect sous un Flow)', () => {
    expect(
      parserSousCatalogue(sceneFlowSchema, {
        kind: 'effet',
        effet: {
          type: 'delayedEffect',
          afterMinutes: 60,
          flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'journal', desc: 'boum' } }] },
        },
      }, catalogueDuProcessus()).success,
    ).toBe(true);
  });
});

// ── Volet 3 : les contrats de TYPE (gatés par `npm run typecheck`) ───────────────────────────────

describe('`Effect` EST composé des infers (aucun n’est retombé à `any`)', () => {
  it('variante SIMPLE : identité stricte entre l’infer et le membre de l’union', () => {
    expectTypeOf<z.infer<typeof setFlagSchema>>().toEqualTypeOf<Extract<Effect, { type: 'setFlag' }>>();
    expectTypeOf<z.infer<typeof setTimeSchema>>().toEqualTypeOf<Extract<Effect, { type: 'setTime' }>>();
  });

  it('variante à INTERSECTION `& ScheduleSpec` : assignabilité MUTUELLE (l’identité échoue, sonde p6)', () => {
    expectTypeOf<z.infer<typeof setObjectiveSchema>>().toExtend<Extract<Effect, { type: 'setObjective' }>>();
    expectTypeOf<Extract<Effect, { type: 'setObjective' }>>().toExtend<z.infer<typeof setObjectiveSchema>>();
    expectTypeOf<z.infer<typeof delayedEffectSchema>>().toExtend<DelayedEffect>();
    expectTypeOf<DelayedEffect>().toExtend<z.infer<typeof delayedEffectSchema>>();
  });

  it('variante à FLOW : le `reward` d’une Petite Prière EST le Flow de scène, sortie de `sceneFlowSchema`', () => {
    expectTypeOf<z.infer<typeof petitePriereSchema>['reward']>().toEqualTypeOf<FlowDeScene>();
    expectTypeOf<PetitePriere['reward']>().toEqualTypeOf<FlowDeScene>();
  });

  it('le Flow de scène DÉRIVE de son schéma : son Test est la sortie de `testDeSceneSchema`, son coût un nombre (#841, #4056)', () => {
    expectTypeOf<Extract<FlowDeScene, { kind: 'test' }>['test']>().toEqualTypeOf<z.output<typeof testDeSceneSchema>>();
    expectTypeOf<TestDeScene>().toEqualTypeOf<z.output<typeof testDeSceneSchema>>();
    expectTypeOf<Extract<FlowDeScene, { kind: 'choix' }>['options'][number]['cout']>().toEqualTypeOf<{ en: 'avantage' | 'fortune' | 'determination' | 'fate' | 'focalisation'; points: number } | undefined>();
  });

  it('un Flow de scène est un `Flow<Effect>` jouable ; un `Flow<Effect>` (enjeu de catalogue, `$indice`) n’est pas un Flow de scène', () => {
    expectTypeOf<FlowDeScene>().toExtend<Flow<Effect>>();
    expectTypeOf<Flow<Effect>>().not.toExtend<FlowDeScene>();
  });
});

// ── Volet 4 : la LIAISON AU MOTEUR (gatée par `npm run typecheck`) ────────────────────────────

/** `true` seulement si `A` et `B` s'incluent MUTUELLEMENT ; sinon `false`, et `= true` ne compile plus. */
type Eq<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

const liaisonFoes: Eq<z.infer<typeof startPursuitSchema>['foes'], PursuitSpec['foes']> = true;
const liaisonSpec: Eq<z.infer<typeof massBattleSpecSchema>, MassBattleSpec> = true;
const liaisonFavor: Eq<z.infer<typeof favorLevelSchema>, FavorLevel> = true;
const liaisonCrew: Eq<z.infer<typeof crewHireSchema>, CrewHire> = true;

describe('les schémas DESCENDUS au moteur SONT le type moteur nommé (identité bidirectionnelle)', () => {
  it('`startPursuitSchema.foes` ↔ `PursuitSpec.foes`, `massBattleSpecSchema` ↔ `MassBattleSpec`, `favorLevelSchema` ↔ `FavorLevel`, `crewHireSchema` ↔ `CrewHire`', () => {
    expect([liaisonFoes, liaisonSpec, liaisonFavor, liaisonCrew]).toEqual([true, true, true, true]);
  });

  it('un adversaire de poursuite saisi EST une référence de vivant : son identité de course est posée par le runtime (#4234)', () => {
    expect(startPursuitSchema.shape.foes.element).toBe(livingRefSchema);
    expect(parserSousCatalogue(startPursuitSchema, { type: 'startPursuit', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: 'loup' }] }, catalogueDuProcessus()).success).toBe(true);
  });

  it.each([[{}, true], [{ partyRole: 'fleeing' }, true], [{ partyRole: 'pursuing' }, false], [{ encounter: { id: 'enc' } }, false]] as const)('une fuite sans rencontre blesse ses rattrapés, sous %j : %s', (plus, admis) => {
    const effet = { type: 'startPursuit', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: 'loup' }], rattrapes: [{ op: 'wounds', amount: 3 }], ...plus };
    expect(parserSousCatalogue(startPursuitSchema, effet, catalogueDuProcessus()).success).toBe(admis);
  });
});
