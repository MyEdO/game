/**
 * BANDES de la NUIT (#1117 L3) — les jets de nuit ne défilent plus un par un : ils font UNE fenêtre
 * par entrée de RÈGLE et par JOUR (`noyau/nightBands`), une RANGÉE par héros appelé.
 *
 * Ce que ce fichier verrouille :
 *  1. la CLÉ contient le JOUR — trois jours franchis font trois fenêtres de Dessoûlage, jamais trois
 *     rangées de même id dans une seule (elles seraient INJOIGNABLES : les surfaces de rangée keyent
 *     par id nu) ; et l'INVARIANT structurel « aucune bande ne contient deux rangées de même id » ;
 *  2. une bande = N rangées (Faim de plusieurs affamés dans la MÊME fenêtre) ;
 *  3. la gueule de bois est due par TOUTE rangée du dessoûlage (LDB 09 l.485 : « Une fois tous les
 *     effets dissipés, effectuez un nouveau Test »), et forme UNE bande ;
 *  4. une bande par MALADIE (la contagion ne mélange pas deux entrées de règle) ;
 *  5. la file de fin de combat est SCINDÉE par pilote : rangées manuelles influençables, témoins
 *     résolus d'office DANS LEUR PROPRE bande (jamais `interactive:false` dans la bande jouée).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { emptyScene } from './monde/scene';
import { MINUTES_PER_DAY } from '../engine/clock';
import { exposureWaveBand, nightBands, splitBandRows } from './nightBands';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { EXPOSURE_BAND_KINDS } from './bandesDExposition';
import { pushStep } from './cascade';
import { modalOwnerOf } from './modalArbiter';
import { seatOwns } from './sieges';
import { checkBattleOver } from './combatFlow';
import { applyEffects } from './combatEffects';
import { poserLEtat } from '../engine/conditions';
import { contractDisease } from '../engine/disease';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from '../engine/types';
import type { CascadeStep, CascadeStepMeta } from './pendings';
import { monoStep } from './rollSeam';
import { type BuiltCascadeStep } from './stepBrand';
import { nightStakeRef } from '../data';
import { cascadeDeTest, TESTE_DE_TEST } from './cascade.testkit';
import type { GenreDEtape } from './tablesPosees';
import { deFixe } from '../engine/dice.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { MenaceId } from '../engine/menace';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

function h(id: string, over: Partial<Combatant> = {}): Combatant {
  const c = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 4 });
  c.id = id;
  Object.assign(c, over);
  return c;
}

/** Étape MONO de nuit MINTÉE : la fabrique accepte seulement des produits de la porte (#1262 V2). La
 *  ligne est posée telle quelle (`montee`) — chaque cas fixe ses propres valeurs de jet. */
function nuit(spec: {
  id: string; kind: GenreDEtape; hero?: string; label?: string; rollLabel?: string;
  base?: number; target?: number; difficulty?: Difficulty; menace?: MenaceId; meta?: CascadeStepMeta;
}): BuiltCascadeStep {
  const step = monoStep({
    id: spec.id, kind: spec.kind, actor: h(spec.hero ?? 'h1'), label: fixtureText(spec.label ?? ''),
    rollLabel: spec.rollLabel ?? 'Résistance', difficulty: spec.difficulty ?? DIFFICULTE_PAR_DEFAUT,
    teste: TESTE_DE_TEST, montee: { base: spec.base ?? 40, target: spec.target ?? 40 },
    stake: nightStakeRef('faim'),
    ...(spec.menace ? { menace: spec.menace } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
  })!;
  // Une étape restaurée d'une sauvegarde peut n'avoir AUCUN intitulé ; le mint, lui, en exige un.
  if (spec.label === undefined) delete (step as { label?: string }).label;
  return step;
}

/** Toutes les bandes d'un `kind` de la cascade ouverte. */
const bandsOf = (kind: string): CascadeStep[] =>
  (get().pendingCascade?.participants ?? []).filter((s) => s.kind === kind);

beforeEach(() => {
  set({
    battle: null, pendingCascade: null, suspendedCascades: [], deferredUpkeepQueue: [],
    pendingRest: null, pendingVictory: null, journal: [], scene: emptyScene('scene-test', 6, 6),
    gameTime: 0, lastUpkeepDay: 0, lastNightDay: 0,
  } as never);
});

describe('CLÉ de bande = (entrée de règle, JOUR)', () => {
  it('3 jours franchis, 1 héros ivre → TROIS bandes de Dessoûlage (une par jour), jamais une bande à 3 rangées', () => {
    set({ party: [h('h1', { drunk: { failedTests: 3, drunk: true } })] } as never);
    get().avancerLeTemps(3 * MINUTES_PER_DAY);

    const bandes = bandsOf('dessoulage');
    expect(bandes).toHaveLength(3); // un Test par journée franchie (LDB 09 l.485), donc trois fenêtres
    expect(bandes.map((b) => b.meta?.day)).toEqual([1, 2, 3]);
    expect(bandes.every((b) => b.participants!.length === 1)).toBe(true);
  });

  /** SONDE du juge de design : aucune fenêtre ne peut contenir deux rangées de même porteur — une
   *  seconde serait INJOIGNABLE (les verbes de rangée s'adressent à `part.id`). */
  it('INVARIANT : aucune bande de nuit ne contient deux rangées de même id', () => {
    set({ party: [h('h1', { drunk: { failedTests: 2, drunk: true } }), h('h2', { drunk: { failedTests: 1, drunk: true } })] } as never);
    get().avancerLeTemps(3 * MINUTES_PER_DAY);

    const doublons: string[] = [];
    for (const band of get().pendingCascade!.participants) {
      const ids = (band.participants ?? []).map((p) => p.id);
      if (new Set(ids).size !== ids.length) doublons.push(`${band.id} : ${ids.join(',')}`);
    }
    expect(doublons, `bande(s) à rangées injoignables :\n${doublons.join('\n')}`).toEqual([]);
  });

  it('la fabrique SÉPARE aussi deux jets de même entrée le MÊME jour chez le MÊME héros (deux fenêtres)', () => {
    const mono = (id: string, day: number) => nuit({
      id, kind: 'convalescence-fracture', label: 'Convalescence', base: 40, difficulty: 'accessible', target: 60, meta: { day },
    });
    const out = nightBands([mono('a', 4), mono('b', 4)]);
    expect(out).toHaveLength(2); // deux Convalescences échéant le même jour : deux fenêtres, jamais un doublon
    expect(out.every((b) => b.participants!.length === 1)).toBe(true);
  });

  /**
   * #1277 — le DISCRIMINANT d'id. Deux jets de MÊME entrée, MÊME jour, MÊME héros ET MÊME `step.id`
   * (deux Convalescences échéant ensemble sur la même fiche) font DEUX fenêtres — dont les ids
   * doivent différer : le lookup-par-id de prod (`meta.nextWaveOf`) viserait sinon la mauvaise. Le jour ne suffit
   * pas : il faut aussi le rang.
   */
  const conv = (id: string, day?: number) => nuit({
    id, kind: 'convalescence-fracture', label: 'Convalescence', base: 40, difficulty: 'accessible', target: 60,
    ...(day !== undefined ? { meta: { day } } : {}),
  });

  it('deux bandes dédoublées le MÊME jour portent des ids DISTINCTS (#1277)', () => {
    const out = nightBands([conv('conv-h1', 4), conv('conv-h1', 4)]);
    expect(out).toHaveLength(2);
    expect(new Set(out.map((b) => b.id)).size, `ids de bande DUPLIQUÉS : ${out.map((b) => b.id).join(',')}`).toBe(2);
    // Le JOUR est préfixé `j` (espace de noms qui lui est propre) ; le rang ne s'ajoute qu'au doublon.
    expect(out[0].id).toBe('bande-conv-h1-j4');
    expect(out[1].id).toBe('bande-conv-h1-j4#2');
  });

  /** Les deux discriminants vivent dans des ESPACES DE NOMS SÉPARÉS : une étape SANS jour (la file de
   *  fin de combat en porte) prend le RANG nu, une étape avec jour prend `j<jour>` — un rang `2` et un
   *  jour `2` ne peuvent plus se confondre. */
  it('rang (sans jour) et jour ne partagent pas le même espace de noms (#1277)', () => {
    const out = nightBands([conv('conv'), conv('conv'), conv('conv', 2)]);
    expect(out).toHaveLength(3);
    const ids = out.map((b) => b.id);
    expect(new Set(ids).size, `ids de bande DUPLIQUÉS : ${ids.join(',')}`).toBe(3);
    expect(ids).toEqual(['bande-conv-1', 'bande-conv-2', 'bande-conv-j2']);
  });

  /** Une étape de nuit SANS intitulé ne doit pas donner une bande au libellé VIDE : `undefined` traverse
   *  la fabrique, et la fenêtre qui l'accueille prend son repli (`cascade.ts` : « Conséquences »). */
  it('une bande sans libellé ne porte pas de `label` — la fenêtre garde son repli', () => {
    const sansLabel = nuit({ id: 'faim-h1', kind: 'faim', base: 40, target: 40, meta: { day: 1 } });
    const [band] = nightBands([sansLabel]);
    expect('label' in band, 'aucun libellé vide posé à la place de l’absence').toBe(false);
    pushStep(set, band, 'test');
    expect(get().pendingCascade!.title).toBe('Conséquences');
  });

  /** Le JOUR est dans la CLÉ, pas seulement rattrapé par le filet anti-doublon : sans lui, la rangée
   *  d'un héros NON encore présent rejoindrait la fenêtre d'un AUTRE jour — un Test du jour 2 joué
   *  dans la fenêtre du jour 1, sous l'enjeu et le décompte de celle-ci. */
  it('deux JOURS, des porteurs différents : chaque fenêtre ne mêle QUE des rangées de son jour', () => {
    const mono = (id: string, hero: string, day: number) => nuit({
      id, kind: 'faim', hero, label: 'Faim', base: 40, target: 40, meta: { day },
    });
    const out = nightBands([mono('a', 'h1', 1), mono('b', 'h1', 2), mono('c', 'h2', 2)]);
    expect(out).toHaveLength(2);
    expect(out.map((b) => b.meta?.day)).toEqual([1, 2]);
    expect(out.map((b) => b.participants!.map((r) => r.id))).toEqual([['h1'], ['h1', 'h2']]);
    // Aucune fenêtre ne mêle deux jours : chaque rangée porte le jour de SA fenêtre.
    for (const band of out) expect(band.participants!.every((r) => r.meta?.day === band.meta?.day)).toBe(true);
  });
});

describe('une bande, N rangées', () => {
  it('deux affamés le même jour → UNE fenêtre « Faim » à deux rangées', () => {
    const affame = (id: string) => h(id, { hunger: { days: 1, tests: 0, failures: 0 } });
    set({ party: [affame('h1'), affame('h2')] } as never);
    get().avancerLeTemps(MINUTES_PER_DAY);

    const faim = bandsOf('faim');
    expect(faim).toHaveLength(1);
    expect(faim[0].participants!.map((p) => p.id)).toEqual(['h1', 'h2']);
    expect(faim[0].aggregate).toBe('none'); // jets INDÉPENDANTS : chaque rangée porte SA conséquence
    expect(faim[0].participants!.every((p) => p.interactive && p.result === null)).toBe(true);
  });
});

/**
 * POSSESSION des bandes de nuit (#1268, fermé par #1262 V1 lot 5c) — la fabrique passe par le
 * constructeur du socle (`rollSeam.bandStep`). Sans possession, l'arbitre (`modalArbiter`, entrée
 * `cascade`) rend `undefined` : la fenêtre échoit au siège du monde, et le siège qui tient le
 * dormeur ne voit jamais la rangée où se joue son jet de nuit.
 */
describe('POSSESSION d’une bande de nuit (#1268)', () => {
  const affame = (id: string) => h(id, { hunger: { days: 1, tests: 0, failures: 0 } });

  it('DEUX dormeurs → `groupOwner` (chaque siège voit la fenêtre où se tient SA rangée)', () => {
    set({ party: [affame('h1'), affame('h2')] } as never);
    get().avancerLeTemps(MINUTES_PER_DAY);

    const faim = bandsOf('faim')[0];
    expect(faim.groupOwner, 'plus d’un porteur : la fenêtre est partagée').toBe(true);
    expect(faim.actorId, 'et n’appartient à personne en particulier').toBeUndefined();
    expect(modalOwnerOf(get())).toBe('*');
  });

  it('UN dormeur → SON `actorId`, et la fenêtre part à SON siège (plus à l’hôte)', () => {
    const solo = affame('h1');
    set({ party: [solo] } as never);
    get().avancerLeTemps(MINUTES_PER_DAY);
    const faim = bandsOf('faim')[0];
    expect(faim.actorId, 'une bande d’un seul porteur EST son porteur').toBe('h1');
    expect(faim.groupOwner).toBeUndefined();

    // Deux sièges : le siège 1 possède le dormeur — l'hôte ne doit plus être le destinataire par défaut.
    set({ net: { ...get().net, mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership: { h1: 1 } } } as never);
    expect(modalOwnerOf(get())).toBe('h1');
    expect(seatOwns(get(), 1, 'h1'), 'la fenêtre est au siège qui tient le dormeur').toBe(true);
    expect(seatOwns(get(), 0, 'h1'), 'et plus à l’hôte').toBe(false);
  });

  /**
   * MURAGE (#1262 B4) : `splitBandRows` ne RECOPIE plus la bande d'origine — chaque moitié repasse par
   * le constructeur du socle (`bandStep`) depuis la déclaration relue. La possession se re-DÉRIVE donc
   * de SES rangées : une moitié à un seul porteur le NOMME (`actorId`), au lieu de garder le
   * `groupOwner` (owner `'*'`, n'importe quel siège) de la bande multi-porteurs dont elle sort.
   * L'inverse exact de la sonde-résidu du lot 5c, comme annoncé à son commentaire.
   */
  it('une moitié de `splitBandRows` à UNE rangée NOMME son porteur (possession re-dérivée)', () => {
    set({ party: [affame('h1'), affame('h2')] } as never);
    get().avancerLeTemps(MINUTES_PER_DAY);
    const faim = bandsOf('faim')[0];
    expect(faim.groupOwner, 'la bande d’origine est bien partagée').toBe(true);

    const { kept, others } = splitBandRows(faim, (id) => id === 'h1');

    expect(kept!.participants!.map((r) => r.id)).toEqual(['h1']);
    expect(others!.participants!.map((r) => r.id)).toEqual(['h2']);
    expect(kept!.actorId, 'une bande d’un seul porteur EST son porteur').toBe('h1');
    expect(kept!.groupOwner, 'et n’est plus une fenêtre partagée').toBeUndefined();
    expect(others!.actorId).toBe('h2');
    expect(others!.groupOwner).toBeUndefined();

    // La fenêtre part au siège qui tient le dormeur, plus à l'hôte (assertion COOP, #1262 B7).
    set({ pendingCascade: cascadeDeTest([kept!], { title: 'T' }) });
    set({ net: { ...get().net, mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership: { h1: 1 } } } as never);
    expect(modalOwnerOf(get())).toBe('h1');
    expect(seatOwns(get(), 1, 'h1')).toBe(true);
    expect(seatOwns(get(), 0, 'h1'), 'l’hôte ne tranche pas le jet de l’invité').toBe(false);
  });
});

describe('gueule de bois (LDB 09 l.485) — due par TOUTE rangée du dessoûlage', () => {
  it('deux ivres, l’un réussit l’autre rate → UNE bande de gueule de bois à DEUX rangées', () => {
    set({ party: [h('h1', { drunk: { failedTests: 2, drunk: true } }), h('h2', { drunk: { failedTests: 4, drunk: true } })] } as never);
    get().avancerLeTemps(MINUTES_PER_DAY);
    const desso = bandsOf('dessoulage')[0];
    expect(desso.participants).toHaveLength(2);

    const p = get().pendingCascade!;
    const rows = desso.participants!.map((r, i) => ({
      ...r, result: i === 0 ? { roll: 1, target: r.target, sl: drFixe(3), success: verdictFixe(true) } : { roll: 99, target: r.target, sl: drFixe(-3), success: verdictFixe(false) },
    }));
    set({ pendingCascade: { ...p, participants: p.participants.map((s) => (s.id === desso.id ? { ...s, participants: rows } : s)) } });
    get().jetValider('cascade');

    const hangover = bandsOf('dessoulage-gueule-de-bois');
    expect(hangover, 'le 2ᵉ Test est dû « une fois tous les effets dissipés », pas aux seuls perdants').toHaveLength(1);
    expect(hangover[0].participants!.map((r) => r.id)).toEqual(['h1', 'h2']);
  });
});

describe('une bande par MALADIE', () => {
  const contagion = (id: string, hero: string, maladie: string) => nuit({
    id, kind: 'contagion', hero, label: `Contagion (${maladie})`,
    base: 40, difficulty: 'accessible', target: 60,
    menace: 'maladie', meta: { diseaseName: maladie, day: 2 },
  });

  it('deux MALADIES distinctes → DEUX fenêtres ; deux héros exposés à la MÊME → UNE fenêtre à deux rangées', () => {
    // La clé de dédoublonnage du RAW est la maladie (LDB 20 l.206, « Toux et éternuements ») — une
    // `ContagionSpec` ne porte AUCUN id de source : la bande « par source » est inconstructible.
    const deux = nightBands([contagion('c1', 'h1', 'verole-urticante'), contagion('c2', 'h1', 'courante-galopante')]);
    expect(deux).toHaveLength(2);
    expect(deux.map((band) => band.meta?.diseaseName)).toEqual(['verole-urticante', 'courante-galopante']);

    const une = nightBands([contagion('c1', 'h1', 'verole-urticante'), contagion('c2', 'h2', 'verole-urticante')]);
    expect(une).toHaveLength(1);
    expect(une[0].participants!.map((r) => r.id)).toEqual(['h1', 'h2']);
    expect(une[0].menace, 'le tag Menace de la Résistance (LDB 10) survit à la bande').toBe('maladie');
  });

  it('CHEMIN RÉEL : un compagnon contagieux ouvre UNE fenêtre de Contagion, une rangée par héros sain', () => {
    const sick = contractDisease('verole-urticante', deFixe(1) as never, { incubation: 0, duration: 5 })!;
    set({ party: [h('m1', { diseases: [sick] }), h('s1'), h('s2')], scene: emptyScene('scene-test', 6, 6) } as never);
    get().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    for (const id of ['m1', 's1', 's2']) get().fenetreChoisir('repos', 'pitance', 'rien', id);
    get().fenetreValider('repos');

    const cont = bandsOf('contagion');
    expect(cont).toHaveLength(1);
    expect(cont[0].participants!.map((r) => r.id).sort()).toEqual(['s1', 's2']);
  });
});

/** La vague N+1 d'Exposition est un Test neuf, jugé sur l'état du porteur au moment de son Test. LDB 18 l.328-332 */
describe('Exposition (chaleur) : la vague suivante se rebâtit sur l’état courant', () => {
  it('l’Exténué du premier échec gardé pèse sur la cible de la vague 1, comme sur un Test monté à neuf', () => {
    const h1 = h('h1');
    h1.items = [{ uid: 'sac', trappingId: 'grand-sac', label: 'Grand sac à dos', kind: 'misc', qualities: [], equipped: true, enc: 3 } as never];
    set({ party: [h1], pendingCascade: null, journal: [] } as never);
    applyEffects(get, set, [{ type: 'exposureNight', kind: 'chaleur', count: 2, target: 'groupe' }]);
    const cur = () => { const c = get().pendingCascade!; return c.participants[c.cursor]; };
    const cible0 = cur().participants![0].target;
    const p = get().pendingCascade!;
    const rows = cur().participants!.map((r) => ({ ...r, result: { roll: 99, target: r.target, sl: drFixe(-5), success: verdictFixe(false) } }));
    set({ pendingCascade: { ...p, participants: p.participants.map((s, k) => (k === p.cursor ? { ...s, participants: rows } : s)) } });
    get().jetValider('cascade');
    get().jetRegler('cascade', 'choix', 'garder', cur().id);
    get().jetValider('cascade');

    const porteur = get().party[0];
    const aNeuf = exposureWaveBand([porteur], {
      route: 'exposition-nocturne', volet: 'chaleur', difficulte: DIFFICULTE_PAR_DEFAUT, vagues: 1, etape: null,
      stake: stakeRef('nuit', 'exposition-nocturne', undefined, get().catalogue),
    }, get().catalogue).bande[0].participants![0];
    expect(cur()).toMatchObject({ kind: 'exposition-nocturne', meta: { wave: 1 } });
    expect(aNeuf.target).toBeLessThan(cible0);
    expect(cur().participants![0]).toMatchObject({ target: aNeuf.target, mods: aNeuf.mods });
  });
});

/**
 * Le Test d'Exposition naît d'une seule fabrique, `exposureWaveBand`, quelle que soit sa route : aucun fichier hors d'elle
 * ne monte d'étape d'un genre de bande d'Exposition, et ses routes la nomment par `route:`. LDB 18 l.326-334 ; EDOC 08 l.90
 */
describe('le Test d’Exposition sort d’une seule fabrique, toutes routes', () => {
  it('les routes de mer, de nuit, d’effet de scène et d’Étape appellent la fabrique, et elle seule monte l’étape', () => {
    const genres = EXPOSURE_BAND_KINDS.join('|');
    const corpus = readCorpus(['src']);
    expect(corpus.filter((f) => new RegExp(`route: '(?:${genres})'`).test(f.text)).map((f) => f.rel))
      .toEqual(['src/noyau/combatEffects.ts', 'src/noyau/restFlow.ts', 'src/noyau/seaVoyageFlow.ts', 'src/noyau/travelPostes.ts']);
    expect(corpus.filter((f) => new RegExp(`kind: '(?:${genres})'`).test(f.text)).map((f) => f.rel), 'étape d’Exposition montée hors de la fabrique')
      .toEqual([]);
  });
});

describe('file de fin de combat — SCISSION par pilote (invariant 7)', () => {
  it('`splitBandRows` rend DEUX bandes entières, aucune rangée `interactive:false` dans la jouée', () => {
    const band: CascadeStep = {
      id: 'bande-faim', kind: 'faim', label: fixtureText('Faim'), aggregate: 'none',
      participants: [
        { difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: 'manuel', interactive: true, label: 'Résistance', base: 40, target: 40, result: null },
        { difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: 'temoin', interactive: true, label: 'Résistance', base: 35, target: 35, result: null },
      ],
    };
    const { kept, others } = splitBandRows(band, (id) => id === 'manuel');
    expect(kept!.participants!.map((r) => r.id)).toEqual(['manuel']);
    expect(others!.participants!.map((r) => r.id)).toEqual(['temoin']);
    expect(kept!.participants!.every((r) => r.interactive !== false)).toBe(true);
    expect(others!.participants!.every((r) => r.interactive !== false)).toBe(true);
    expect(others!.id).not.toBe(kept!.id); // deux étapes DISTINCTES, jamais le même id dans la séquence
  });

  it('fin de combat : le témoin HORS D’ACTION voit sa conséquence appliquée d’office, le manuel garde son jet', () => {
    const manuel = h('manuel', { hunger: { days: 2, tests: 0, failures: 0 } });
    const temoin = h('temoin', { hunger: { days: 2, tests: 0, failures: 0 } });
    poserLEtat(temoin, 'inconscient', 1, catalogueDuProcessus(), { auteur: null }); // hors d'action → jamais un jet à influencer
    const ennemi = combattantDeTest({ id: 'e', kind: 'ennemi', label: 'Bandit', characteristics: { endurance: 30 } as never,
      wounds: blessuresDeBase(10, 0), dead: true, conditions: [], skills: [], items: [], weapons: [], movement: 4, advantage: elanFixe(0)});
    const queue = nightBands([
      nuit({ id: 'faim-manuel-0', kind: 'faim', hero: 'manuel', label: 'Faim', base: 40, target: 40, meta: { day: 1 } }),
      nuit({ id: 'faim-temoin-1', kind: 'faim', hero: 'temoin', label: 'Faim', base: 35, target: 35, meta: { day: 1 } }),
    ]);
    expect(queue).toHaveLength(1); // une SEULE fenêtre est mise en file (même règle, même jour)
    set({
      party: [manuel, temoin],
      battle: { combatants: [{ ...manuel }, { ...temoin }, ennemi], order: ['manuel', 'temoin', 'e'], turn: 0, round: 1, log: [], over: null } as never,
      deferredUpkeepQueue: queue, pendingCascade: null, pendingVictory: null,
    } as never);

    expect(checkBattleOver(get, set)).toBe(true);
    expect(get().deferredUpkeepQueue).toHaveLength(0); // file consommée
    const faim = (get().pendingCascade?.participants ?? []).filter((s) => s.kind === 'faim');
    expect(faim).toHaveLength(1);
    expect(faim[0].participants!.map((r) => r.id), 'seul le pilote manuel joue son jet').toEqual(['manuel']);
    // Le témoin, lui, a bien SUBI son Test (résolu d'office dans sa propre bande) — jamais un silence.
    expect(get().party.find((c) => c.id === 'temoin')!.hunger!.tests).toBe(1);
    expect(get().party.find((c) => c.id === 'manuel')!.hunger!.tests).toBe(0);
  });

  /** SONDE A — FAIL-OPEN : une étape que la fabrique REFUSE de bander (kind hors vocabulaire de nuit)
   *  ne doit pas se dissoudre dans la scission de rangées. `splitBandRows` rendrait `{}` sur elle : la
   *  file étant VIDÉE dans le même geste, l'étape — et sa conséquence — disparaîtraient en silence. */
  it('SONDE A : une étape NON bandable de la file survit (chemin d’origine), jamais dissoute par la scission', () => {
    const manuel = h('manuel');
    const ennemi = combattantDeTest({ id: 'e', kind: 'ennemi', label: 'Bandit', characteristics: { endurance: 30 } as never,
      wounds: blessuresDeBase(10, 0), dead: true, conditions: [], skills: [], items: [], weapons: [], movement: 4, advantage: elanFixe(0)});
    // `maladieDeFinDeCombat` n'est PAS un `NightTestKind` → `nightBands` la laisse passer INTACTE.
    const etrangere = nuit({
      id: 'maladieDeFinDeCombat-manuel-x', kind: 'maladieDeFinDeCombat', hero: 'manuel', label: 'Résistance',
      base: 40, target: 40, meta: { disease: 'courante-galopante' },
    });
    expect(nightBands([etrangere])[0]).toBe(etrangere); // garde du prémisse : elle traverse la fabrique telle quelle
    set({
      party: [manuel],
      battle: { combatants: [{ ...manuel }, ennemi], order: ['manuel', 'e'], turn: 0, round: 1, log: [], over: null } as never,
      deferredUpkeepQueue: [etrangere], pendingCascade: null, pendingVictory: null,
    } as never);

    expect(checkBattleOver(get, set)).toBe(true);
    const vues = (get().pendingCascade?.participants ?? []).filter((s) => s.kind === 'maladieDeFinDeCombat');
    expect(vues, 'l’étape non bandable a disparu de la file ET de la cascade').toHaveLength(1);
    expect(vues[0].id).toBe('maladieDeFinDeCombat-manuel-x');
  });
});

/**
 * SONDE B — les ids de BANDE doivent rester uniques dans une séquence : deux insertions issues du
 * MÊME `step.id` (la gueule de bois `dessoulage-hangover-<héros>` de deux Dessoûlages) proviennent de
 * DEUX appels distincts à la fabrique, qui ne peut donc pas les dédoublonner entre elles — c'est le
 * DISCRIMINANT de clé porté par l'id (le jour, sinon le rang) qui les sépare.
 */
describe('SONDE B — ids de bande UNIQUES dans la séquence', () => {
  it('deux jours de Dessoûlage → deux bandes de gueule de bois aux ids DISTINCTS', () => {
    set({ party: [h('h1', { drunk: { failedTests: 3, drunk: true } })] } as never);
    get().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(bandsOf('dessoulage')).toHaveLength(2);

    // Déroule TOUTE la séquence (chaque Dessoûlage INSÈRE sa gueule de bois derrière lui) en relevant
    // les fenêtres traversées : les insertions viennent de DEUX appels distincts à la fabrique.
    const vus: { kind: string; id: string }[] = [];
    let guard = 0;
    while (get().pendingCascade && guard++ < 30) {
      const p = get().pendingCascade!;
      const cur = p.participants[p.cursor];
      vus.push({ kind: cur.kind, id: String(cur.id) });
      const rows = cur.participants!.map((r) => ({ ...r, result: { roll: 50, target: r.target, sl: drFixe(0), success: verdictFixe(true) } }));
      set({ pendingCascade: { ...p, participants: p.participants.map((s, k) => (k === p.cursor ? { ...s, participants: rows } : s)) } });
      get().jetValider('cascade');
    }

    const hangovers = vus.filter((v) => v.kind === 'dessoulage-gueule-de-bois');
    expect(hangovers, 'chaque Dessoûlage doit sa gueule de bois (LDB 09 l.485)').toHaveLength(2);
    const ids = vus.map((v) => v.id);
    const doublons = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(doublons, `ids de bande DUPLIQUÉS dans la séquence : ${doublons.join(',')}`).toEqual([]);
  });
});

/**
 * SONDE D — Exposition de bout en bout sur le banc : deux rangées ratent, une seule offre un délestage ; « jeter » annule
 * l'échec de h1, qui ne laisse aucun effet d'Exposition, et déclenche la vague 1 ; le second échec de h2 y est de rang 2.
 * LDB 18 l.330, l.332
 */
describe('SONDE D — Exposition (chaleur) de bout en bout : délestage → vague N+1', () => {
  it('h1, délesté, rate la vague 1 au rang 1 ; h2 la rate au rang 2', () => {
    const heavy = { uid: 'sac', trappingId: 'grand-sac', label: 'Grand sac à dos', kind: 'misc', qualities: [], equipped: true, enc: 3 } as never;
    const h1 = h('h1'); h1.items = [heavy];
    const h2 = h('h2'); h2.items = [];
    set({ party: [h1, h2], pendingCascade: null, journal: [] } as never);
    applyEffects(get, set, [{ type: 'exposureNight', kind: 'chaleur', count: 2, target: 'groupe' }]);
    const cur = () => { const c = get().pendingCascade!; return c.participants[c.cursor]; };
    const rater = () => {
      const p = get().pendingCascade!;
      const rows = cur().participants!.map((r) => ({ ...r, result: { roll: 99, target: r.target, sl: drFixe(-5), success: verdictFixe(false) } }));
      set({ pendingCascade: { ...p, participants: p.participants.map((s, k) => (k === p.cursor ? { ...s, participants: rows } : s)) } });
      get().jetValider('cascade');
    };
    const effets = (id: string) => (get().party.find((c) => c.id === id)!.activeEffects ?? []).filter((e) => e.effectId === 'exposition-chaleur').map((e) => e.characteristic).sort();

    expect(cur().participants!.map((r) => r.id)).toEqual(['h1', 'h2']);
    rater();
    expect(cur().kind).toBe('exposition-delestage');
    expect(cur().actorId).toBe('h1');
    get().jetRegler('cascade', 'choix', 'jeter', cur().id);
    get().jetValider('cascade');
    expect(effets('h1'), 'l’échec annulé ne laisse aucune pénalité').toEqual([]);
    expect(get().party.find((c) => c.id === 'h1')!.items).toHaveLength(0);

    expect(cur()).toMatchObject({ kind: 'exposition-nocturne', meta: { wave: 1 } });
    rater();
    expect(effets('h1'), 'h1 : premier échec réel, −10 Int/FM').toEqual(['force-mentale', 'intelligence']);
    expect(effets('h2'), 'h2 : second échec, −10 aux autres Caractéristiques').toHaveLength(2 + 8);
  });
});
