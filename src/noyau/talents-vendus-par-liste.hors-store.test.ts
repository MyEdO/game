/**
 * Une liste de Talents vendue à son propre prix (op `ouvrirDesTalents`) : ce que coûte chacun, qui l'achète, ce que l'achat
 * n'avance pas, et la figure qu'il donne au combat. Fixtures déclarées au seam des datasets. #7491 ; CRB 045 l.62
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema } from '../data/schemas/defs/personnages/talents';
import { learnOptionOf } from '../engine/apprentissage';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { talentsAjoutesALaCarriere } from '../engine/talentEffects';
import type { Combatant } from '../engine/types';
import { projeter } from '../hote/projection';
import { testScene } from '../scenes/scene.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { combatReduit } from './combatDeTest.testkit';
import { humanizeOp } from './codex/humanize';
import { sourceDeLaGraine } from './rollSeam';
import { buildAdvancementView } from './monde/advancement';
import { HORS_COMBAT, planDuNiveau } from './monde/planDuNiveau';

const SOURCE = { book: 'livre-de-base', page: 0 };
const DANSES = ['danse-une', 'danse-deux', 'danse-trois'];
const VOISINE = 'danse-voisine';
const talent = (id: string, plus: object = {}) => ({ id, type: 'talents', label: id, max: 1, test: null, source: SOURCE, ...plus });
const ouvrir = (ids: string[], pxParConnu: number, inclus: number) => ({ op: 'ouvrirDesTalents', talents: ids.map((id) => ({ id })), pxParConnu, inclus });
poserLeDataset('maneuvers', (livre) => [...livre, {
  id: 'figure-de-danse', type: 'maneuvers', label: 'Figure', kind: 'technique', activation: 'free', coutEnAvantage: 0, ciblage: 'soi',
  effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'ap', amount: 1, durationRounds: 1 }] } } }], rendu: null, source: SOURCE,
}] as never);
poserLeDataset('traits', (livre) => [...livre,
  { id: 'trait-de-danse', type: 'traits', label: 'Trait de danse', grantsManeuvers: [{ id: 'figure-de-danse' }], source: SOURCE },
  { id: 'maitre-de-danse', type: 'traits', label: 'Maître de danse', passive: [ouvrir(['danse-trois'], 50, 1)], source: SOURCE },
] as never);
poserLeDataset('talents', (livre) => [...livre,
  talent('danseur', { passive: [ouvrir(DANSES, 100, 1)] }),
  ...DANSES.map((id) => talent(id, { confereTrait: { id: 'trait-de-danse' } })),
  talent(VOISINE),
] as never);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
const cat = () => banc.getState().catalogue;
const heros = () => banc.getState().party[0]!;
const connait = (id: string) => heros().talents.some((t) => t.talentId === id);

function soldat(progression: '4e' | '5e', over: Partial<Combatant> = {}): Combatant {
  return { ...herosDeScenario(idsDeTest, 'soldat'), xp: 1000, talents: [{ talentId: 'danseur', times: 1 }], ...(progression === '5e' ? { progression } : {}), ...over } as Combatant;
}
const poserLeHeros = (h: Combatant) => banc.setState({ battle: null, party: [h], journal: [] });
/** Achète `id` ; les PX dépensés, et le motif du refus. */
function acheter(id: string): [number, string | null] {
  const avant = heros().xp!;
  banc.setState({ refus: null });
  banc.getState().acheterLeTalent(heros().id, { id });
  const raison = banc.getState().refus?.raison;
  return [avant - heros().xp!, raison ? (raison.motif === 'progressionRefusee' ? raison.raison.motif : raison.motif) : null];
}
const rangees = () => buildAdvancementView({ ...HORS_COMBAT, catalogue: cat() }, heros()).talents.flatMap((r) => (DANSES.includes(r.talentId ?? '') ? [[r.talentId, r.nextCost, r.refus?.motif ?? null]] : []));

describe.each(['4e', '5e'] as const)('au modèle %s', (progression) => {
  it('chaque danse coûte cent PX par danse connue, celle du Talent comprise, et ne coche aucune case de Carrière', () => {
    poserLeHeros(soldat(progression));
    const cases = structuredClone(heros().casesDeCarriere);
    expect(rangees()).toEqual(DANSES.map((id) => [id, 100, null]));
    expect(DANSES.map(acheter)).toEqual([[100, null], [200, null], [300, null]]);
    expect(DANSES.every(connait)).toBe(true);
    expect(heros().casesDeCarriere).toEqual(cases);
  });

  it('refusée sans les PX, sans le Talent qui l’ouvre, ou déjà connue', () => {
    poserLeHeros(soldat(progression, { xp: 150 }));
    expect([acheter('danse-une'), rangees()[1], acheter('danse-deux'), acheter('danse-une')])
      .toEqual([[100, null], ['danse-deux', 200, 'pxInsuffisantsDuHeros'], [0, 'pxInsuffisantsDuHeros'], [0, 'talentMax']]);
    poserLeHeros(soldat(progression, { talents: [] }));
    expect([rangees(), acheter('danse-une')]).toEqual([[], [0, 'talentOutOfCareer']]);
  });

  it('un Talent hors de la liste garde son coût, et l’Apprentissage n’offre que lui', () => {
    const offert = (h: Combatant, id: string) => learnOptionOf(h, id, cat())?.xpCost;
    for (const h of [soldat(progression), soldat(progression, { talents: [] })])
      expect([...DANSES, VOISINE].map((id) => offert(h, id))).toEqual([undefined, undefined, undefined, 100]);
  });

  it('le plan du niveau n’achète pas une danse pour avancer la Carrière', () => {
    const plan = planDuNiveau(soldat(progression), sourceDeLaGraine, (a) => a.genre !== 'talent' || DANSES.includes(a.ref.id), cat());
    expect(plan.flatMap((e) => (e.genre === 'talent' && DANSES.includes(e.ref.id) ? [e.ref.id] : []))).toEqual([]);
  });
});

describe('la liste', () => {
  it('ouverte par deux porteurs, le Talent se vend au prix le plus bas', () => {
    poserLeHeros(soldat('4e', { traits: [{ id: 'maitre-de-danse' }] }));
    expect(acheter('danse-trois')).toEqual([50, null]);
  });

  it('n’ajoute rien aux Talents de Carrière, dont se tire celui d’un PNJ', () => {
    expect(talentsAjoutesALaCarriere(soldat('4e'), cat())).toEqual([]);
  });

  it('se dit en clair', () => {
    expect(humanizeOp(ouvrir(DANSES.slice(0, 2), 100, 1) as never, cat()))
      .toBe('peut apprendre, contre des PX, les Talents danse-une, danse-deux : 100 PX le premier, 100 de plus pour chacun déjà connu');
  });

  it('refuse un Talent absent du catalogue, une liste vide et un prix nul', () => {
    const juger = (op: object) => {
      const r = parserSousCatalogue(schema, [talent('x', { passive: [op] })], catalogueDuProcessus());
      return r.success ? [] : r.error.issues.map((i) => i.path.slice(3).join('.'));
    };
    expect([ouvrir(DANSES, 100, 0), ouvrir(['inconnue-de-test'], 100, 0), ouvrir([], 100, 0), ouvrir(DANSES, 0, 0)].map(juger))
      .toEqual([[], ['talents.0.id'], ['talents'], ['pxParConnu']]);
  });
});

it('la danse apprise s’offre au combat', () => {
  poserLeHeros(soldat('4e'));
  acheter('danse-une');
  const offertes = (h: Combatant) => {
    combatReduit(banc, testScene(), [h], 1);
    return (projeter(banc.getState(), 0, 0, { autres: 0, offres: 100, cibles: 0, gestes: 0, entites: 0 }).combat?.offres?.liste
      .find((o) => o.id === 'manoeuvre-sur-soi-gratuite')?.candidats ?? []).map((k) => k.nom);
  };
  expect([offertes(heros()), offertes(soldat('4e'))]).toEqual([['Figure'], []]);
});
