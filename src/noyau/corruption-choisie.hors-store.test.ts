/**
 * CORRUPTION CHOISIE (MyEdO/game#6002) : le porteur d'une capacité `deuxJets: ['mutation']` lance deux fois chaque dé de
 * sa mutation et garde l'un ; les deux jets sont tirés par la porte et tracés, le porteur choisit par la fenêtre de
 * choix, tranchée d'office par la politique quand nul humain ne le tient. MSRC 17 l.307 ; LDB 19 l.87
 *
 * Talent DÉCLARÉ par la suite.
 */
import { describe, expect, it } from 'vitest';
import { battleRng, poserBattleRng } from './battleRng';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, draineEtLit } from './cascade.testkit';
import { applyMutation } from './corruptionFlow';
import { DEUX_JETS, stepDetail } from './rollSeam';
import { t } from '../i18n';
import { stepReady } from './cascade';
import { modalOwnerOf } from './modalArbiter';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { mutationOfRow, mutationTableRows, natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { limitesDeMutation } from '../engine/corruption';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings';

const DEUX_JETS_DE_MUTATION = 'talent-deux-jets-de-mutation-de-fixture';
const HUMAIN = 'humains-reiklander';
const CATALOGUE = catalogueAvec({
  'talents.json': [{
    id: DEUX_JETS_DE_MUTATION, type: 'talents', label: 'Deux jets de mutation', max: null, test: null, specs: [],
    desc: 'Talent de fixture.', source: { book: 'livre-de-base', page: 1 }, combat: { deuxJets: ['mutation'] },
  }],
} as never); // id de fixture hors de l'index des ids (`catalogueAvec`)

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
  it('un héros sans humain, à une mutation mentale de sa Limite, tire mentale puis physique : la physique est gardée, les deux jets au journal', () => {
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

  it('un héros tenu par un humain : la fenêtre de choix lui revient, les deux jets en options', () => {
    const banc = bancDuHeros({ talent: true, aiControlled: false });
    const [m, p] = [nature('mentale'), nature('physique')];
    const fenetre = muterSous(banc, [m, p], () => {
      const pc = banc.getState().pendingCascade!;
      const cur = pc.participants[pc.cursor];
      return {
        genre: cur.kind, possesseur: cur.actorId, pret: stepReady(cur, banc.getState()), fenetreDe: modalOwnerOf(banc.getState()),
        jets: cur.deuxJets?.jets.map((j) => j.roll), options: cur.options?.map((o) => o.key), defaut: cur.defaultChoice,
      };
    });
    expect(fenetre).toEqual({ genre: DEUX_JETS, possesseur: 'h', pret: false, fenetreDe: 'h', jets: [m, p], options: ['0', '1'], defaut: '1' });
  });
});
