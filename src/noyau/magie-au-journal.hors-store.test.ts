/**
 * L'issue d'une incantation et d'une Focalisation au journal (#4574) : une entrée `incantation` ou `focalisation` que
 * l'application du jet dérive de son résultat, une seule source. Puissance totale : LDB 46 l.31, VDM 10 l.55 ;
 * Focalisation : LDB 46 l.131-135 ; Résilience : LDB 17 l.68.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { fenetreDIncantation } from './fenetreDIncantation';
import { applyFullPower } from '../engine/testDeMagie';
import { type CastResult, type CritChoice } from '../engine/magic';
import type { EntreeDuJournal } from '../engine/journal';
import { spells, findSpellById } from '../data/index';
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../data/schemas/datasets';
import { setDataset } from '../data/overrides';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import type { Combatant } from '../engine/types';
import { drFixe } from '../engine/tests.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { garanti } from '../lib/garanti';
import { PASSE } from './laissezPasser.testkit';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

type SpellData = EntreeDuDataset<'spells'>;

const SORT: EntreeVivante<SpellData> = {
  id: 'epreuve-ni-6', label: 'Épreuve', type: 'spells', ecole: 'Magie des Arcanes', famille: 'arcane', subType: null, cn: 6,
  range: { kind: 'self' }, target: { kind: 'self' }, duration: { kind: 'rounds', value: { charOf: 'force-mentale' } }, desc: '',
  source: { book: 'livre-de-base', page: 238 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'ap', amount: 1 }] } },
};
const SORT_NI_0: EntreeVivante<SpellData> = { ...SORT, id: 'epreuve-ni-0', cn: 0 };
const original = [...spells];
beforeAll(() => { setDataset('spells', [...original, SORT, SORT_NI_0]); });
afterAll(() => { setDataset('spells', original); });

/** Un lanceur de Langue (Magick) et de Focalisation, Résilience en réserve. */
function lanceur(): Combatant {
  const h = herosDeScenario(idsDeTest, 'sorcier');
  h.id = 'L'; h.label = 'Lanceur';
  h.skills = [
    ...h.skills.filter((s) => s.id !== 'langue' && s.id !== 'focalisation'),
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 },
    { id: 'focalisation', characteristic: 'force-mentale', advances: 30 },
  ] as typeof h.skills;
  h.spells = [SORT.id];
  return h;
}

/** Les entrées de magie que l'application de `res` écrit au journal, hors combat. */
function incanter(res: CastResult, critChoice?: CritChoice): EntreeDuJournal[] {
  const banc = ouvrirLeBanc();
  const L = lanceur();
  banc.setState({ battle: null, party: [L] });
  const entrees = capterLesEntrees(banc);
  applyCast(banc.getState, banc.setState, PASSE, L, [L], findSpellById(SORT.id)!, res, false, critChoice);
  return entrees.filter((e) => e.sorte === 'incantation');
}

const critiqueSousLeNi: CastResult = { cast: false, roll: 22, target: 60, sl: drFixe(3), isCritical: true, isFumble: false, niRequired: 6 };

describe('l’incantation au journal : une issue dérivée de son résultat (#4574)', () => {
  it('le résultat dit l’issue : échec, sous le NI, lancé (LDB 46 l.22-24)', () => {
    expect(incanter({ cast: false, roll: 87, target: 60, sl: drFixe(-2), isCritical: false, isFumble: false, niRequired: 6 })).toEqual([expect.objectContaining({ issue: { genre: 'echec' } })]);
    expect(incanter({ ...critiqueSousLeNi, isCritical: false })).toEqual([expect.objectContaining({ issue: { genre: 'sousLeNi', dr: 3, ni: 6 } })]);
    expect(incanter({ cast: true, roll: 21, target: 60, sl: drFixe(7), isCritical: false, isFumble: false, niRequired: 6 })).toEqual([expect.objectContaining({ issue: { genre: 'lance', dr: 7 } })]);
  });

  it('la Puissance totale qui lance un Sort sous son NI se dit Puissance totale, une seule source (LDB 46 l.31)', () => {
    expect(applyFullPower(critiqueSousLeNi).cast, 'la Puissance totale change le résultat').toBe(true);
    expect(incanter(critiqueSousLeNi, 'puissance')).toEqual([
      { sorte: 'incantation', lanceur: 'Lanceur', sort: { id: SORT.id }, issue: { genre: 'puissanceTotale' } },
    ]);
  });

  it('la Puissance totale qui ne change rien laisse au Sort son DR, et se dit au critique de l’issue (LDB 46 l.31)', () => {
    const lance: CastResult = { ...critiqueSousLeNi, cast: true, sl: drFixe(7) };
    expect(applyFullPower(lance)).toMatchObject({ cast: true, sl: lance.sl });
    expect(incanter(lance, 'puissance')).toEqual([{ sorte: 'incantation', lanceur: 'Lanceur', sort: { id: SORT.id }, issue: { genre: 'lance', dr: 7, critique: 'puissance' } }]);
  });
});

describe('la fenêtre d’incantation projette la même issue du jet (LDB 46 l.22-32)', () => {
  const issue = (res: CastResult) => {
    const banc = ouvrirLeBanc();
    const L = lanceur();
    banc.setState({ battle: null, party: [L], ...incantationPosee({ casterId: L.id, targetId: L.id, spellId: SORT.id, missile: false, result: res }) });
    return fenetreDIncantation(banc.getState())?.issue;
  };

  it('refus, échec, Maladresse, réussite sous le NI, Sort lancé', () => {
    expect(issue({ cast: false, roll: 0, target: 0, sl: drFixe(0), isCritical: false, isFumble: false })).toEqual({ genre: 'nonMaitrisee', competence: { skill: { id: 'langue', spec: 'magick' } } });
    expect(issue({ cast: false, roll: 87, target: 60, sl: drFixe(-2), isCritical: false, isFumble: false, niRequired: 6 })).toEqual({ genre: 'echec' });
    expect(issue({ cast: false, roll: 88, target: 60, sl: drFixe(-2), isCritical: false, isFumble: true, niRequired: 6 })).toEqual({ genre: 'maladresse' });
    expect(issue({ ...critiqueSousLeNi, isCritical: false })).toEqual({ genre: 'tropFaible', dr: 3, ni: 6 });
    expect(issue({ cast: true, roll: 21, target: 60, sl: drFixe(7), isCritical: false, isFumble: false, niRequired: 6 })).toEqual({ genre: 'lance' });
  });
});

describe('le refus d’incanter sans la Compétence (LDB 09 l.17 ; LDB 17 l.24)', () => {
  for (const sort of [SORT, SORT_NI_0]) {
    it(`NI ${sort.cn} : la Chance n’a pas de Test à améliorer, rien ne s’applique, le journal dit le refus`, () => {
      const banc = ouvrirLeBanc();
      const L = lanceur();
      L.skills = L.skills.filter((s) => s.id !== 'langue');
      L.spells = [sort.id];
      L.fortune = 3;
      banc.setState({ battle: null, party: [L] });
      const entrees = capterLesEntrees(banc);
      banc.getState().incanterLeSort(L.id, sort.id, L.id);
      jeterLIncantation(banc.getState());
      banc.getState().jetAjouterUnDR('cascade', idDeLIncantation(banc.getState()));
      expect(banc.getState().party[0].fortune, 'la Chance n’est pas dépensée').toBe(3);
      banc.getState().jetValider('cascade');
      expect(incantationEnCours(banc.getState()), 'aucun effet d’Incantation Critique demandé').toBeNull();
      expect(entrees.filter((e) => e.sorte === 'fait'), 'aucun effet appliqué').toEqual([]);
      expect(entrees.filter((e) => e.sorte === 'incantation')).toEqual([
        { sorte: 'incantation', lanceur: 'Lanceur', sort: { id: sort.id }, issue: { genre: 'nonMaitrisee', competence: { skill: { id: 'langue', spec: 'magick' } } } },
      ]);
    });
  }
});

describe('la Focalisation au journal : une issue dérivée de son résultat (#4574)', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  /** L'id de l'étape de Focalisation de la cascade ouverte. */
  const etapeDe = (banc: Banc): string => garanti(banc.getState().pendingCascade?.participants.find((e) => e.kind === 'focalisation'), 'L', 'étape de Focalisation').id;

  /** Les entrées de Focalisation et de réserve qu'un Round joué par ses verbes écrit au journal, `jouer` entre
   *  l'ouverture de l'étape et sa validation, et la Focalisation acquise. */
  function focaliser(jouer: (banc: Banc, id: string) => void, desFixes = false): { entrees: EntreeDuJournal[]; acquis?: number } {
    const banc = ouvrirLeBanc({ desFixes });
    const L = lanceur();
    L.resilience = 2;
    L.fortune = 2;
    banc.setState({ battle: null, party: [L] });
    const entrees = capterLesEntrees(banc);
    banc.getState().focaliserLeSort(L.id, SORT.id);
    jouer(banc, etapeDe(banc));
    banc.getState().jetValider('cascade');
    return {
      entrees: entrees.filter((e) => e.sorte === 'focalisation' || (e.sorte === 'fait' && e.fait.genre === 'reserve')),
      acquis: banc.getState().party[0]?.focus?.dr,
    };
  }

  /** Le Round dont le jet naturel au dé `naturel` est remplacé par le dé posé `de` (« Dés fixés »). */
  const deposer = (naturel: number, de: number) => focaliser((banc, id) => {
    imposerLesD100(naturel);
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', de, id);
  }, true);

  it('le dé posé décide seul de la réussite : un échec naturel devient une réussite, et l’inverse', () => {
    const versReussite = deposer(87, 4);
    expect(versReussite.entrees).toEqual([expect.objectContaining({ issue: expect.objectContaining({ genre: 'reussie' }) })]);
    expect(versReussite.acquis, 'le progrès cumule le DR du dé posé').toBeGreaterThan(0);
    const versEchec = deposer(21, 97);
    expect(versEchec.entrees).toEqual([expect.objectContaining({ issue: { genre: 'echec' } })]);
    expect(versEchec.acquis ?? 0, 'un échec n’ajoute aucun DR').toBe(0);
  });

  it('la réussite forcée par Résilience, avant le jet comme après un échec, se dit réussie au DR acquis, et le point sacrifié en fait, sa réserve avec lui (LDB 17 l.7, l.68)', () => {
    const avantLeJet = focaliser((banc, id) => banc.getState().jetForcerLaReussite('cascade', id));
    const apresUnEchec = focaliser((banc, id) => {
      imposerLesD100(87);
      banc.getState().jetLancer('cascade', id);
      banc.getState().jetForcerLaReussite('cascade', id);
    });
    for (const { entrees, acquis } of [avantLeJet, apresUnEchec]) {
      expect(acquis, 'la réussite forcée gagne du DR').toBeGreaterThan(0);
      expect(entrees).toEqual([
        { sorte: 'fait', fait: { genre: 'reserve', cible: 'L', camp: 'groupe', champ: 'resilience', valeur: -1, total: 1 }, nom: 'Lanceur' },
        { sorte: 'fait', fait: { genre: 'reserve', cible: 'L', camp: 'groupe', champ: 'resolve', valeur: -1, total: 1 }, nom: 'Lanceur' },
        { sorte: 'focalisation', lanceur: 'Lanceur', sort: { id: SORT.id }, issue: { genre: 'reussie', dr: acquis } },
      ]);
    }
  });
});
