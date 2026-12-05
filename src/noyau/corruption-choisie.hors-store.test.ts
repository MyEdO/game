/**
 * CORRUPTION CHOISIE (MyEdO/game#6002) : le porteur d'une capacité `deuxJets: ['mutation']` lance deux fois chaque dé de
 * sa mutation et garde l'un ; les deux jets sont tirés par la porte et tracés, le porteur choisit par la fenêtre de
 * choix, dont le défaut est la politique de garde. MSRC 17 l.307 ; LDB 19 l.87
 *
 * Talent et mutations DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { battleRng, poserBattleRng } from './battleRng';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, draineEtLit } from './cascade.testkit';
import { applyMutation, mutationTableIdFor } from './corruptionFlow';
import { DEUX_JETS, stepDetail, type DeuxJets, type TableSpec } from './rollSeam';
import { tablesPosees } from './tablesPosees';
import { fenetreSansTemoin } from './combatAuto';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { t } from '../i18n';
import { stepInteraction, stepReady } from './cascade';
import { modalOwnerOf } from './modalArbiter';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { mutationOfRow, mutationTableRows, natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { limitesDeMutation } from '../engine/corruption';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings';

const DEUX_JETS_DE_MUTATION = 'talent-deux-jets-de-mutation-de-fixture';
const HUMAIN = 'humains-reiklander';
/** Trois mutations mentales de fixture : Force Mentale −10, +10, et sans modificateur. */
const FM_MOINS = 'mutation-fm-moins-dix-de-fixture';
const FM_PLUS = 'mutation-fm-plus-dix-de-fixture';
const SANS_MOD = 'mutation-sans-modificateur-de-fixture';
const mutationMentale = (id: string, mod?: number) => ({
  id, type: 'mutations', label: id, desc: 'Mutation de fixture.', kind: 'mentale', source: { book: 'livre-de-base', page: 1 },
  ...(mod ? { passive: [{ op: 'charMod', characteristic: 'force-mentale', mod }] } : {}),
});
const CATALOGUE = catalogueAvec({
  'talents.json': [{
    id: DEUX_JETS_DE_MUTATION, type: 'talents', label: 'Deux jets de mutation', max: null, test: null, specs: [],
    desc: 'Talent de fixture.', source: { book: 'livre-de-base', page: 1 }, combat: { deuxJets: ['mutation'] },
  }],
  'mutations.json': [mutationMentale(FM_MOINS, -10), mutationMentale(FM_PLUS, 10), mutationMentale(SANS_MOD)],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

/** Les dés naturels des deux natures de l'espèce (première rangée de chacune). */
const nature = (id: 'physique' | 'mentale') => natureDeMutationDe(HUMAIN, CATALOGUE).entries.find((e) => e.id === id)!.min;

/** Le banc d'un héros à une mutation mentale de sa Limite (LDB 19 l.87), `talent` porté ou non. */
function bancDuHeros(opts: { talent: boolean; aiControlled: boolean }): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const h = combattantDeTest({
    id: 'h', kind: 'heros', species: HUMAIN, aiControlled: opts.aiControlled,
    talents: opts.talent ? [{ talentId: DEUX_JETS_DE_MUTATION, times: 1 }] : [],
  });
  const mentale = mutationTableRows('mentale', CATALOGUE)[0];
  h.mutations = [];
  while (limitesDeMutation(h, CATALOGUE).ment < limitesDeMutation(h, CATALOGUE).limiteMent) h.mutations.push(structuredClone(mutationOfRow(mentale.id, mentale.min, CATALOGUE)));
  banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [] });
  return banc;
}

const heros = (banc: Banc): Combatant => banc.getState().party[0];
const genres = (etapes: readonly CascadeStep[]) => etapes.map((e) => e.kind);
const curseur = (banc: Banc): CascadeStep => { const pc = banc.getState().pendingCascade!; return pc.participants[pc.cursor]; };

/** Ouvre la mutation de `h` sous les dés `faces` (puis 1), le RNG de la partie rétabli ensuite. */
function muterSous<T>(banc: Banc, faces: readonly number[], suite: () => T): T {
  const avant = battleRng();
  poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 1 })));
  try {
    applyMutation(banc.getState, banc.setState, heros(banc));
    return suite();
  } finally { poserBattleRng(avant); }
}

describe('Corruption choisie : deux jets de mutation, le porteur garde l’un (MSRC 17 l.307)', () => {
  it('un héros sans humain, à une mutation mentale de sa Limite, tire mentale puis physique : le pilote applique le défaut de la politique, la physique gardée, les deux jets au journal', () => {
    const banc = bancDuHeros({ talent: true, aiControlled: true });
    const [m, p] = [nature('mentale'), nature('physique')];
    const des = muterSous(banc, [m, p], () => draineEtLit(banc.getState, (e) => (e.sorte === 'de' ? `${e.libelle} = ${e.roll}` : '')));
    const h = heros(banc);
    expect({ derniere: h.mutations?.[h.mutations.length - 1]?.kind, damne: !!h.damned }).toEqual({ derniere: 'physique', damne: false });
    expect([...new Set(des.filter((d) => d.startsWith(t('step.dissolution'))))])
      .toEqual([`${stepDetail(t('step.dissolution'), t('step.jetEcarte'))} = ${m}`, `${stepDetail(t('step.dissolution'), t('step.jetGarde'))} = ${p}`]);
  });

  it('un héros sans la capacité : la nature est une seule étape à table, sans garde', () => {
    const banc = bancDuHeros({ talent: false, aiControlled: false });
    const etapes = muterSous(banc, [], () => draineEtapes(banc.getState, 50));
    expect(genres(etapes).slice(0, 2)).toEqual(['mutationNature', 'mutationTable']);
  });

  it('un héros tenu par un humain : la fenêtre de choix lui revient, sous ses yeux, les deux jets en options', () => {
    const [m, p] = [nature('mentale'), nature('physique')];
    const fenetreDuHeros = (aiControlled: boolean) => {
      const banc = bancDuHeros({ talent: true, aiControlled });
      return muterSous(banc, [m, p], () => {
        const cur = curseur(banc);
        return {
          genre: cur.kind, possesseur: cur.actorId, pret: stepReady(cur, banc.getState()), fenetreDe: modalOwnerOf(banc.getState()),
          sansTemoin: fenetreSansTemoin(banc.getState(), cur.actorId!),
          jets: cur.deuxJets?.jets.map((j) => j.roll), options: cur.options?.map((o) => o.key), defaut: cur.defaultChoice,
        };
      });
    };
    const attendue = { genre: DEUX_JETS, possesseur: 'h', pret: false, fenetreDe: 'h', jets: [m, p], options: ['0', '1'], defaut: '1' };
    expect(fenetreDuHeros(false)).toEqual({ ...attendue, sansTemoin: false });
    expect(fenetreDuHeros(true)).toEqual({ ...attendue, sansTemoin: true });
  });

  it('l’humain garde le jet « 1 » : l’étape doublée arrive déjà tirée à ce jet, aucune fenêtre de dé, puis la table suit', () => {
    const banc = bancDuHeros({ talent: true, aiControlled: false });
    const [m, p] = [nature('mentale'), nature('physique')];
    const apres = muterSous(banc, [m, p], () => {
      const s = banc.getState();
      s.jetRegler('cascade', 'choix', '1', curseur(banc).id);
      s.jetValider('cascade');
      const doublee = curseur(banc);
      const lue = { genre: doublee.kind, interaction: stepInteraction(doublee), pret: stepReady(doublee, banc.getState()), jet: doublee.table?.result?.roll, nature: doublee.table?.result?.id };
      banc.getState().jetValider('cascade');
      const suite = curseur(banc);
      return { ...lue, suite: [suite.kind, suite.deuxJets?.etape.kind] };
    });
    expect(apres).toEqual({ genre: 'mutationNature', interaction: 'affichage', pret: true, jet: p, nature: 'physique', suite: [DEUX_JETS, 'mutationTable'] });
  });
});

/** La politique de garde de la table de Corruption, appelée comme la porte l'appelle (`tablesPosees().politiquesDeGarde`). */
function gardeDOffice(ecartALaLimite: number, [a, b]: readonly [string, string]): 0 | 1 {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const h = combattantDeTest({ id: 'h', kind: 'heros', species: HUMAIN, aiControlled: true });
  h.characteristics['force-mentale'] = 30;
  h.mutations = [];
  while (limitesDeMutation(h, CATALOGUE).limiteMent - limitesDeMutation(h, CATALOGUE).ment > ecartALaLimite) h.mutations.push(structuredClone(mutationOfRow(SANS_MOD, 1, CATALOGUE)));
  banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [] });
  const tableId = mutationTableIdFor('mentale', undefined, CATALOGUE);
  const etape: TableSpec = {
    id: 'garde', kind: 'mutationTable', label: t('step.mutation'), actorId: 'h', table: { tableId },
    mutation: { heroId: 'h', tableId }, stake: combatStakeRef('mutation-tableau', undefined, CATALOGUE),
  };
  // Le jet qui damne est toujours le plus haut : `plusHaut` le garderait.
  const damne = ecartALaLimite === 0 ? SANS_MOD : FM_MOINS;
  const jets = [a, b].map((id) => ({ roll: id === damne ? 90 : 10, die: id === damne ? 90 : 10, id, lines: [] })) as unknown as DeuxJets;
  return tablesPosees().politiquesDeGarde.mutationTable!(banc.getState, etape, jets);
}

describe('politique de garde de la table de Corruption : la mutation dont l’attache ne franchit pas les Limites (LDB 19 l.87)', () => {
  it('à sa Limite mentale, la mutation sans modificateur damne : celle qui élève la Force Mentale est gardée, dans les deux ordres', () => {
    expect([gardeDOffice(0, [FM_PLUS, SANS_MOD]), gardeDOffice(0, [SANS_MOD, FM_PLUS])]).toEqual([0, 1]);
  });

  it('à une mutation de sa Limite mentale, celle qui abaisse la Force Mentale damne : celle sans modificateur est gardée, dans les deux ordres', () => {
    expect([gardeDOffice(1, [FM_MOINS, SANS_MOD]), gardeDOffice(1, [SANS_MOD, FM_MOINS])]).toEqual([1, 0]);
  });
});
