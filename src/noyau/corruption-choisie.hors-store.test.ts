/**
 * CORRUPTION CHOISIE (MyEdO/game#6002) : le porteur d'une capacité `deuxJets: ['mutation']` lance deux fois chaque dé de
 * sa mutation et garde l'un ; les deux jets sont tirés par la porte et tracés, le porteur choisit par la fenêtre de
 * choix, dont le défaut est la politique de garde. MSRC 61 l.181 ; LDB 19 l.87
 *
 * Talent et mutations DÉCLARÉS par la suite.
 */
import { willAutoResolve } from './combatAuto';
import { tenuParUnHumain } from './sieges';
import { describe, expect, it } from 'vitest';
import { battleRng, poserBattleRng } from './battleRng';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, draineEtLit } from './cascade.testkit';
import { mutationTableIdFor } from '../engine/corruption';
import { applyMutation } from './corruptionFlow';
import { DEUX_JETS, type DeuxJets, type TableSpec } from './etapesATable';
import { stepDetail } from './libellesDeJet';
import { tablesPosees } from './tablesPosees';
import { obsessionsDie } from '../data/schemas/catalogue/obsessions';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { findTableEntry } from '../engine/tables';
import { pushStep } from './cascade';
import { tableStep } from './etapesATable';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { tablesDeCiblesSchema } from '../data/schemas/grammaire/valeurs/enums';
import { dataLabel } from '../data/schemas/dataLabel';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { t } from '../i18n';
import { stepReady } from './jetDeLEtape';
import { stepInteraction } from './interactionDEtape';
import { modalOwnerOf } from './modalArbiter';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { mutationOfRow, mutationTableRows, natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { limitesDeMutation } from '../engine/corruption';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { applyLeafOps } from './effets/ops';
import { comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { MAIN_RENDUE } from './effets/marche';
import { idsDeTest } from '../engine/idsDeTest.testkit';

const DEUX_JETS_DE_MUTATION = 'talent-deux-jets-de-mutation-de-fixture';
const HUMAIN = 'humains-reiklander';
/** Trois mutations mentales de fixture : Force Mentale −10, +10, et sans modificateur. */
const FM_MOINS = 'mutation-fm-moins-dix-de-fixture';
const FM_PLUS = 'mutation-fm-plus-dix-de-fixture';
const SANS_MOD = 'mutation-sans-modificateur-de-fixture';
/** Une mutation de fixture dont le Trait octroyé tire sa Cible sur le Tableau des Obsessions, seule rangée de sa table. */
const CIBLEE = 'mutation-a-cible-de-fixture';
const TABLE_CIBLEE = 'table-de-la-mutation-a-cible-de-fixture';
const mutationMentale = (id: string, mod?: number) => ({
  id, type: 'mutations', label: id, desc: 'Mutation de fixture.', kind: 'mentale', source: { book: 'livre-de-base', page: 1 },
  ...(mod ? { passive: [{ op: 'charMod', characteristic: 'force-mentale', mod }] } : {}),
});
const CATALOGUE = catalogueAvec({
  'talents.json': [{
    id: DEUX_JETS_DE_MUTATION, type: 'talents', label: 'Deux jets de mutation', max: null, test: null, specs: [],
    desc: 'Talent de fixture.', source: { book: 'livre-de-base', page: 1 }, combat: { deuxJets: ['mutation'] },
  }],
  'mutations.json': [mutationMentale(FM_MOINS, -10), mutationMentale(FM_PLUS, 10), mutationMentale(SANS_MOD), {
    ...mutationMentale(CIBLEE), passive: [{ op: 'grantTrait', trait: { id: 'haine' }, target: { pick: 1, table: { id: 'obsessions' } } }],
  }],
  'mutationTables.json': [{
    id: TABLE_CIBLEE, type: 'mutationTables', label: 'Table de fixture', die: { n: 1, sides: 10 },
    entries: [{ id: CIBLEE, min: 1, max: 10 }], source: { book: 'livre-de-base', page: 1 },
  }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

/** Les dés naturels des deux natures de l'espèce (première rangée de chacune). */
const nature = (id: 'physique' | 'mentale') => natureDeMutationDe(HUMAIN, CATALOGUE).entries.find((e) => e.id === id)!.min;

/** Le banc d'un héros à une mutation mentale de sa Limite (LDB 19 l.87), `talent` porté ou non. */
function bancDuHeros(opts: { talent: boolean; aiControlled: boolean }): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const h = combattantDeTest({
    id: 'h', camp: 'groupe', species: HUMAIN, aiControlled: opts.aiControlled,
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

describe('Corruption choisie : deux jets de mutation, le porteur garde l’un (MSRC 61 l.181)', () => {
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

  it('un héros tenu par un humain : la fenêtre de choix lui revient, sous ses yeux, les deux jets en options ; tenu par personne, son défaut est déjà pris', () => {
    const [m, p] = [nature('mentale'), nature('physique')];
    const fenetreDuHeros = (aiControlled: boolean) => {
      const banc = bancDuHeros({ talent: true, aiControlled });
      return muterSous(banc, [m, p], () => {
        const cur = curseur(banc);
        return {
          genre: cur.kind, possesseur: cur.actorId, pret: stepReady(cur, banc.getState()), fenetreDe: modalOwnerOf(banc.getState()),
          sansTemoin: (!tenuParUnHumain(banc.getState(), cur.actorId!) || willAutoResolve(banc.getState())),
          jets: cur.deuxJets?.jets.map((j) => j.roll), options: cur.options?.map((o) => o.key), defaut: cur.defaultChoice,
        };
      });
    };
    const attendue = { genre: DEUX_JETS, possesseur: 'h', pret: false, fenetreDe: 'h', jets: [m, p], options: ['0', '1'], defaut: '1' };
    expect(fenetreDuHeros(false)).toEqual({ ...attendue, sansTemoin: false });
    expect(fenetreDuHeros(true)).toEqual({ ...attendue, pret: true, sansTemoin: true });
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
  const h = combattantDeTest({ id: 'h', camp: 'groupe', species: HUMAIN, aiControlled: true });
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

/** Les dés naturels extrêmes du Tableau des Obsessions et la Cible que chacun désigne. */
const OBSESSIONS = (() => {
  const de = obsessionsDie(CATALOGUE);
  const cible = (roll: number) => ({ roll, id: findTableEntry(collectionDuCatalogue('obsessions', CATALOGUE), roll).id, faces: Array<number>(de.n).fill(roll / de.n) });
  return { bas: cible(de.n), haut: cible(de.n * de.sides) };
})();

/** Ouvre la mutation de la table de fixture (`TABLE_CIBLEE`) sur `h`. */
type Ouverture = (banc: Banc, h: Combatant) => void;
const parLaCorruption: Ouverture = (banc) => pushStep(banc.setState, () => tableStep({
  id: 'mutation-a-cible', kind: 'mutationTable', label: t('step.mutation'), actorId: 'h', table: { tableId: TABLE_CIBLEE },
  mutation: { heroId: 'h', tableId: TABLE_CIBLEE }, stake: combatStakeRef('mutation-tableau', undefined, CATALOGUE),
}), 'test');
/** Venue sans dé, comme celle d'une source qui la nomme. SYL 35 l.97 */
const parSonNom: Ouverture = ({ getState, setState }, h) => { applyMutation(getState, setState, h, {}, undefined, CIBLEE as never); };
/** Par une op, dont l'appelant attend la fin pour avancer l'horloge. */
const parUneOp: Ouverture = ({ getState, setState }, h) => {
  const op = { op: 'rollMutation', table: { id: TABLE_CIBLEE } } as never; // table de fixture
  expect(applyLeafOps(getState, setState, h, { type: 'ops', ops: [op] }, { auteurId: null, idNeuf: idsDeTest })).toBe(MAIN_RENDUE);
  expect(comptePorteursDeSuite(getState())).toBe(1);
  confierLaSuite(setState, [{ verbe: 'avancerHorloge', minutes: 5 }]);
};

/** Le héros, tenu par un humain, tire la mutation qu'ouvre `ouvrir` sous les dés `faces` : la séquence, le journal des
 *  dés et l'`arg` de la Haine attachée. EDOC 084 l.183 */
function tirerLaMutationACible(talent: boolean, faces: readonly number[], ouvrir: Ouverture = parLaCorruption) {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const h = combattantDeTest({ id: 'h', camp: 'groupe', species: HUMAIN, aiControlled: false, talents: talent ? [{ talentId: DEUX_JETS_DE_MUTATION, times: 1 }] : [] });
  banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [] });
  const avant = battleRng();
  poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 1 })));
  try {
    ouvrir(banc, h);
    const debut = banc.getState().gameTime;
    const vues = new Map<string, CascadeStep>();
    const journal: string[] = [];
    while (banc.getState().pendingCascade) {
      for (const e of banc.getState().pendingCascade!.participants) vues.set(e.id, e);
      avanceEtapeCascade(banc.getState);
      if (banc.getState().gameTime !== debut) expect(heros(banc).mutations, 'la suite attend la mutation').toHaveLength(1);
      for (const e of banc.getState().pendingCascade?.participants ?? []) vues.set(e.id, e);
      for (const e of vues.values()) for (const l of e.outcome ?? []) if (l.entree.sorte === 'de') journal.push(`${l.entree.libelle} = ${l.entree.roll}`);
    }
    const cible = [...vues.values()].find((e) => e.kind === 'mutationCible');
    return {
      genres: [...vues.values()].map((e) => e.kind), cible: cible && { libelle: cible.label, jet: cible.table?.result?.roll, ligne: cible.table?.result?.id },
      des: [...new Set(journal)], arg: heros(banc).traits?.find((x) => x.id === 'haine')?.arg,
    };
  } finally { poserBattleRng(avant); }
}
const LIBELLE_CIBLE = stepDetail(t('step.mutation'), dataLabel(libelleDeValeur(tablesDeCiblesSchema, 'obsessions')));

describe('la Cible d’un Trait qu’octroie la mutation se tire par la porte des jets (EDOC 084 l.166, l.183 ; MSRC 61 l.181)', () => {
  it('sans la capacité : une étape à table de Cible sur le Tableau des Obsessions, tracée, sa rangée devient l’`arg` de la Haine', () => {
    const { bas } = OBSESSIONS;
    expect(tirerLaMutationACible(false, [5, ...bas.faces])).toEqual({
      genres: ['mutationTable', 'mutationCible', 'mutation'], cible: { libelle: LIBELLE_CIBLE, jet: bas.roll, ligne: bas.id }, des: [], arg: bas.id,
    });
  });

  it('la mutation venue sans dé tire sa Cible par la même porte (SYL 35 l.97)', () => {
    const { bas } = OBSESSIONS;
    expect(tirerLaMutationACible(false, bas.faces, parSonNom)).toEqual({
      genres: ['mutationCible', 'mutation'], cible: { libelle: LIBELLE_CIBLE, jet: bas.roll, ligne: bas.id }, des: [], arg: bas.id,
    });
  });

  it('porteur de Corruption choisie : la garde double le dé de la Cible, les deux jets au journal, le plus haut gardé', () => {
    const { bas, haut } = OBSESSIONS;
    expect(tirerLaMutationACible(true, [5, ...bas.faces, ...haut.faces])).toEqual({
      genres: ['mutationTable', DEUX_JETS, 'mutationCible', 'mutation'], cible: { libelle: LIBELLE_CIBLE, jet: haut.roll, ligne: haut.id },
      des: [`${stepDetail(LIBELLE_CIBLE, t('step.jetEcarte'))} = ${bas.roll}`, `${stepDetail(LIBELLE_CIBLE, t('step.jetGarde'))} = ${haut.roll}`],
      arg: haut.id,
    });
  });

  it('une op donne la mutation : le porteur de Corruption choisie double le dé de la table et celui de la Cible, un autre aucun ; la suite de l’op attend', () => {
    const { bas, haut } = OBSESSIONS;
    const { genres: doubles, arg: garde } = tirerLaMutationACible(true, [5, 6, ...bas.faces, ...haut.faces], parUneOp);
    expect([doubles, garde]).toEqual([[DEUX_JETS, 'operationsDe', DEUX_JETS, 'operationsDe'], haut.id]);
    const { genres: simples, arg } = tirerLaMutationACible(false, [5, ...bas.faces], parUneOp);
    expect([simples, arg]).toEqual([['operationsDe', 'operationsDe'], bas.id]);
  });
});
