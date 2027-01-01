/**
 * Ce que les phénomènes du lieu jouent sur les Sorts : le DR que tire une faille à chaque Round, les démons qu'elle fait venir deux fois plus
 * nombreux, et la Surincantation dont une Tempête de Magie gonfle chaque Sort lancé. VDM 87 l.63, l.69 ; VDM 85 l.103-105 ; #8093
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { castSpell } from './combat/incantation';
import { advanceTurn } from './combat/passageDuTour';
import { etatDeTourNeuf } from './combat/tour';
import { drDeSurincantation, effectiveSpellOf } from './combat/surincantation';
import { incantationEnCours } from './etapeDIncantation';
import { fenetreDIncantation } from './fenetreDIncantation';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { magieDuLieu } from './magieDuLieu';
import { type Scene } from './monde/scene';
import { applySummon } from './summonFlow';
import { lignesDuTestDeMagie } from '../engine/testDeMagie';
import { emptyScene } from './monde/sceneNeuve';

const SORT = 'sort-du-lieu', INSTANTANE = 'sort-sans-axe-du-lieu', PRIERE = 'priere-du-lieu';
const DURABLE = { ...SORT_COMMUN, duration: { kind: 'rounds', value: 3 }, effects: { kind: 'sequence', etapes: [] } };
const SORTS = [
  { ...DURABLE, id: SORT, label: 'Sort du lieu' },
  { ...DURABLE, id: INSTANTANE, label: 'Sort sans axe', range: { kind: 'self' }, target: { kind: 'self' }, duration: { kind: 'instant' } },
  { ...DURABLE, id: PRIERE, label: 'Prière du lieu', commun: undefined, famille: 'beni', cn: undefined },
];
const catalogue = (ouverte: boolean) => {
  const { composition, ...augmente } = catalogueAvec({ 'spells.json': SORTS as never });
  return composer({ ...BIBLIOTHEQUE, ...augmente }, { ...composition, regles: { ...composition.regles, ...SANS_DEROUTE, 'magie-vdm-environnementale': ouverte } });
};
const OUVERT = catalogue(true), FERME = catalogue(false);

const lanceur = (): Combatant => combattantDeTest({
  id: 'l', label: 'Lanceur', camp: 'groupe', pos: { x: 5, y: 5 }, characteristics: { intelligence: 60, 'force-mentale': 40, sociabilite: 60 }, spells: SORTS.map((s) => s.id),
  talents: [{ talentId: 'magie-des-arcanes', times: 1 }, { talentId: 'beni', spec: 'sigmar', times: 1 }],
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }, { id: 'priere', characteristic: 'sociabilite', advances: 30 }],
} as Partial<Combatant>);
const allie = (id: string, x: number): Combatant => combattantDeTest({ id, label: id, camp: 'groupe', pos: { x, y: 5 } });
const ennemi = (): Combatant => combattantDeTest({ id: 'e', label: 'Ennemi', camp: 'ennemis', pos: { x: 25, y: 5 }, wounds: blessuresDeBase(60) });

let banc: Banc;
const g = () => banc.getState();
afterEach(() => { vi.restoreAllMocks(); });
function ouvrir(phenomenes: NonNullable<NonNullable<Scene['magie']>['phenomena']>, { enCombat = true, cat = OUVERT, autres = [ennemi()] }: { enCombat?: boolean; cat?: typeof OUVERT; autres?: Combatant[] } = {}): void {
  banc = ouvrirLeBanc({ catalogue: cat, desFixes: true });
  const combatants = [lanceur(), ...autres], order = combatants.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('lieu', 30, 11), metresPerTile: 1, magie: { phenomena: phenomenes } }, enSceneDepuis: 0, partyPos: { x: 5, y: 5 },
    gameTime: 720, journal: [], party: combatants.filter((c) => c.camp === 'groupe'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
}
const lu = (id: string): Combatant => (g().battle?.combatants ?? g().party).find((c) => c.id === id)!;
const etapes = () => (g().pendingCascade?.participants ?? []).map((e) => e.kind);
const courante = () => { const c = g().pendingCascade; return c?.participants[c.cursor]?.kind; };
const drDuLieu = (): number[] => lignesDuTestDeMagie(lu('l'), 'incantation', 'toujours', { env: magieDuLieu(g(), lu('l')), spell: effectiveSpellOf({ spellId: SORT }, lu('l'), g().catalogue)! }, g().catalogue)
  .filter((l) => l.ref?.category === 'arcanePhenomena').map((l) => l.dr);
/** Le Round finit, chaque dé du lieu à `de` : les étapes du lieu jouées. */
const finirLeRound = (de: number): string[] => {
  banc.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(g, banc.setState);
  const jouees = draineCascade(g, 40, (e) => (e.kind === 'deDuLieu' ? de : undefined)).filter((k) => k === 'deDuLieu');
  if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
  return jouees;
};
const lancer = (sort = SORT, sur = 'l'): void => castSpell(g, banc.setState, lu('l'), lu(sur), sort, null);

describe('le DR d’une faille du Warp et d’un portail (VDM 87 l.63, l.69)', () => {
  it.each(['faille-du-warp', 'portail-magique'])('%s : 1d10/2 tiré à chaque Round, un nouveau dé au Round suivant', (id) => {
    ouvrir([{ id }] as never);
    expect(finirLeRound(7)).toEqual(['deDuLieu']);
    expect(drDuLieu()).toEqual([4]);
    finirLeRound(1);
    expect(drDuLieu()).toEqual([1]);
    finirLeRound(10);
    expect(drDuLieu()).toEqual([5]);
  });

  it('le DR que la scène écrit vaut seul, sans dé', () => {
    ouvrir([{ id: 'faille-du-warp', dr: 3 }] as never);
    expect([finirLeRound(10), drDuLieu()]).toEqual([[], [3]]);
  });

  it('sans la règle optionnelle, aucun dé ni aucun DR', () => {
    ouvrir([{ id: 'faille-du-warp' }] as never, { cat: FERME });
    expect([finirLeRound(10), drDuLieu()]).toEqual([[], []]);
  });

  it('hors combat, chaque lancement tire le sien avant le Test ; une Prière n’en tire pas', () => {
    ouvrir([{ id: 'faille-du-warp' }] as never, { enCombat: false });
    lancer();
    expect(etapes()).toEqual(['deDuLieuAuLancement']);
    avanceEtapeCascade(g, () => 9);
    expect(courante()).toBe('incantation');
    expect(incantationEnCours(g())?.desDuLieu).toEqual({ 'faille-du-warp': 9 });
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 1, idDeLIncantation(g()));
    const avec = Number(incantationEnCours(g())!.result!.sl);
    banc.setState((s) => ({ pendingCascade: null, scene: { ...s.scene!, magie: undefined } }));
    lancer();
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 1, idDeLIncantation(g()));
    expect(avec - Number(incantationEnCours(g())!.result!.sl)).toBe(5);
    banc.setState((s) => ({ pendingCascade: null, scene: { ...s.scene!, magie: { phenomena: [{ id: 'faille-du-warp' }] } } as Scene }));
    lancer(PRIERE);
    expect(etapes()).toEqual(['incantation']);
  });

  it('en combat, le dé du Round vaut à tout lancement, sans autre dé', () => {
    ouvrir([{ id: 'faille-du-warp' }] as never);
    finirLeRound(6);
    lancer();
    expect(etapes()).toEqual(['incantation']);
  });
});

describe('les invocations près d’une faille (VDM 87 l.63, l.69)', () => {
  const venus = (creature: string, opts: object): number => {
    applySummon(g, banc.setState, lu('l'), { creature: { id: creature as never }, count: 2 }, opts);
    draineCascade(g);
    return g().battle!.combatants.filter((c) => c.summon).length;
  };
  it.each(['faille-du-warp', 'portail-magique'])('%s : un Sort y appelle deux fois plus de démons, et d’eux seuls', (id) => {
    for (const [creature, combien] of [['horreur-bleue', 4], ['loup', 2]] as const) {
      ouvrir([{ id, dr: 1 }] as never);
      expect(venus(creature, { spellId: SORT }), creature).toBe(combien);
    }
  });
  it('hors d’un Sort, ou sans la règle, le nombre reste celui de l’appel', () => {
    ouvrir([{ id: 'faille-du-warp', dr: 1 }] as never);
    expect(venus('horreur-bleue', {})).toBe(2);
    ouvrir([{ id: 'faille-du-warp', dr: 1 }] as never, { cat: FERME });
    expect(venus('horreur-bleue', { spellId: SORT })).toBe(2);
  });
});

describe('la Surincantation d’une Tempête de Magie (VDM 85 l.103-105)', () => {
  const TEMPETE = [{ id: 'tempete-de-magie' }] as never;
  /** Le Sort lancé réussit, la Tempête gonfle l'axe de rang `axe` de `dr` DR ; les étapes de la Tempête jouées. */
  const gonfler = (axe: number, dr: number, sort = SORT, sur = 'l'): (string | undefined)[] => {
    lancer(sort, sur);
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 21, idDeLIncantation(g()));
    g().jetValider('cascade');
    const vues: (string | undefined)[] = [];
    while (courante() === 'axeDeLaTempete' || courante() === 'drDeLaTempete') vues.push(avanceEtapeCascade(g, (e) => (e.kind === 'axeDeLaTempete' ? axe : dr)));
    return vues;
  };

  it('tire un axe du Sort, y verse 2d10 DR après le choix du lanceur, et le lanceur ne les redistribue pas', () => {
    ouvrir(TEMPETE);
    lancer();
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 21, idDeLIncantation(g()));
    expect(fenetreDIncantation(g())!.surincantation!.axes.map((a) => a.axe)).toEqual(['range', 'duration', 'targets']);
    g().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(g()));
    g().jetValider('cascade');
    expect(courante()).toBe('axeDeLaTempete');
    avanceEtapeCascade(g, () => 2);
    expect(courante()).toBe('drDeLaTempete');
    avanceEtapeCascade(g, () => 11);
    const pc = incantationEnCours(g())!;
    expect([pc.tempete, pc.overcast?.duration, pc.overcast?.range]).toEqual([{ axe: 'duration', dr: 10 }, 6, 0]);
    expect(fenetreDIncantation(g())!.surincantation?.axes ?? []).toEqual([]);
    expect(drDeSurincantation(lu('l'), pc, effectiveSpellOf(pc, lu('l'), g().catalogue)!, g().catalogue)).toBe(2);
    expect(g().battle!.log.map((l) => texteRedige(l.entree)).join('\n')).toContain('La Tempête de Magie prolonge le Sort de Lanceur');
  });

  it('l’axe Cible frappe les plus proches de la première', () => {
    ouvrir(TEMPETE, { autres: [ennemi(), allie('loin', 12), allie('pres', 6), allie('entre', 8)] });
    expect(gonfler(3, 4, SORT, 'l')).toEqual(['axeDeLaTempete', 'drDeLaTempete']);
    expect(incantationEnCours(g())?.extraTargetIds).toEqual(['pres', 'entre']);
  });

  it('un Sort sans axe, une Prière et un lieu sans Tempête ne tirent rien', () => {
    ouvrir(TEMPETE);
    expect(gonfler(1, 10, INSTANTANE)).toEqual([]);
    ouvrir(TEMPETE);
    expect(gonfler(1, 10, PRIERE)).toEqual([]);
    ouvrir([]);
    expect(gonfler(1, 10)).toEqual([]);
    ouvrir(TEMPETE, { cat: FERME });
    expect(gonfler(1, 10)).toEqual([]);
  });
});
