/**
 * Un Test d'Exposition, quelle que soit sa route : la nuit lit volet et Difficulté de la température du temps du lieu,
 * le rang d'un échec se lit des effets d'Exposition persistés du héros, la protection magique dispense du Test et le
 * manteau manquant est la même ligne nommée. LDB 18 l.326-334 ; LDB 65 l.44
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './combatEffects';
import { emptyScene } from './monde/scene';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { texteDe } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant, Difficulty } from '../engine/types';
import type { CascadeStep } from './pendings';

let banc: Banc;
const get = () => banc.getState();

const GIVRE = idDeFixture('weatherCondition', 'givre-de-test');
const FOURNAISE = idDeFixture('weatherCondition', 'fournaise-de-test');

/** Le catalogue du banc, plus deux temps de fixture : un givre (froid, Difficile) et une fournaise (chaleur), chacun à
 *  un Test toutes les 4 h. */
function sousLesTempsDeTest(): void {
  const origine = get().catalogue;
  const source = { book: 'livre-de-base', page: 1 };
  const meteo = origine['weather.json'];
  const GLACE = { id: idDeFixture('temperature', 'glace-de-test') };
  const BRULANT = { id: idDeFixture('temperature', 'brulant-de-test') };
  banc.recomposer(catalogueDeTest({
    ...livreDe(origine),
    'weather.json': {
      ...meteo,
      conditions: [...meteo.conditions, { id: GIVRE, label: 'Givre de test', temperature: GLACE }, { id: FOURNAISE, label: 'Fournaise de test', temperature: BRULANT }],
      temperatures: [
        ...meteo.temperatures,
        { id: GLACE.id, label: 'Glace de test', testEveryHours: 4, difficulty: 'difficile', exposure: 'froid', source },
        { id: BRULANT.id, label: 'Brûlant de test', testEveryHours: 4, difficulty: 'complexe', exposure: 'chaleur', source },
      ],
    },
  }));
}

const heros = (id: string): Combatant => combattantDeTest({ id, label: `Héros ${id}`, kind: 'heros', characteristics: { endurance: 40 }, items: [] });

beforeEach(() => {
  banc = ouvrirLeBanc();
  sousLesTempsDeTest();
});

/** L'étape courante de la séquence ouverte. */
const courante = (): CascadeStep => { const p = get().pendingCascade!; return p.participants[p.cursor]; };

/** Pose sur chaque rangée sans jet de l'étape courante (ou sur l'étape mono) l'issue `reussi`, puis valide. */
function trancher(reussi: boolean): void {
  const p = get().pendingCascade!;
  const cur = courante();
  const issue = (target: number) => ({ roll: reussi ? 1 : 100, target, sl: drFixe(reussi ? 3 : -5), success: verdictFixe(reussi) });
  const etape = cur.participants
    ? { ...cur, participants: cur.participants.map((r) => (r.result ? r : { ...r, result: issue(r.target) })) }
    : cur.target != null && !cur.result ? { ...cur, result: issue(cur.target) } : cur;
  banc.setState({ pendingCascade: { ...p, participants: p.participants.map((s, i) => (i === p.cursor ? etape as CascadeStep : s)) } });
  get().jetValider('cascade');
}

/** Une nuit au camp sous le temps `temps` : l'abri de fortune et tout autre jet échouent, la vague d'Exposition `n`
 *  prend l'issue `vague(n)`. Rend les bandes d'Exposition traversées. */
function nuitDehors(temps: string, vague: (n: number) => boolean): CascadeStep[] {
  const sc = emptyScene('scene-test', 10, 10);
  sc.weather = { id: temps as never };
  banc.setState({ scene: sc, pendingCascade: null });
  get().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
  for (const h of get().party) get().fenetreChoisir('repos', 'pitance', 'rien', h.id);
  get().fenetreValider('repos');
  const bandes: CascadeStep[] = [];
  for (let garde = 0; get().pendingCascade && garde < 60; garde++) {
    const cur = courante();
    if (cur.kind === 'exposition-nocturne') { bandes.push(cur); trancher(vague(Number(cur.meta?.wave ?? 0))); } else trancher(false);
  }
  return bandes;
}

const effetsDe = (id: string, kind: 'froid' | 'chaleur') =>
  (get().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.effectId === `exposition-${kind}`).map((e) => e.characteristic).sort();

describe('la nuit dehors : volet et Difficulté de la température du temps du lieu', () => {
  it('par temps de givre, la bande est de froid, à la Difficulté de la température', () => {
    banc.setState({ party: [heros('a')] });
    const [bande] = nuitDehors(GIVRE, () => true);
    expect(bande.meta?.kind).toBe('froid');
    expect(bande.participants!.map((r) => r.difficulty)).toEqual<Difficulty[]>(['difficile']);
  });

  it('par temps de fournaise, la bande est de chaleur, et son échec rend Exténué', () => {
    banc.setState({ party: [heros('a')] });
    const [bande] = nuitDehors(FOURNAISE, (n) => n > 0);
    expect(bande.meta?.kind).toBe('chaleur');
    expect(bande.participants!.map((r) => r.difficulty)).toEqual<Difficulty[]>(['complexe']);
    expect(effetsDe('a', 'chaleur')).toEqual(['force-mentale', 'intelligence']);
    expect((get().party[0].conditions ?? []).some((c) => c.id === 'extenue')).toBe(true);
  });

  it('un héros sous protection magique de la météo n’a aucun Test, et le journal le dit', () => {
    const abrite = heros('b');
    applyOps(abrite, [{ op: 'weatherWard' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Peau de loup d’hiver', defaultDurationRounds: 9999 });
    banc.setState({ party: [heros('a'), abrite], journal: [] });
    const bandes = nuitDehors(GIVRE, () => true);
    expect(bandes.map((b) => b.participants!.map((r) => r.id))).toEqual([['a'], ['a']]);
    expect(get().journal.map((e) => texteDe(e))).toContain(t('eff.meteoConjuree', { name: 'Héros b', what: t('eff.protectionDuFroid') }));
  });
});

describe('une seule mémoire d’escalade : les effets d’Exposition persistés', () => {
  it('deux nuits de givre, un échec chaque nuit : le second est de rang 2 (−10 aux autres Caractéristiques)', () => {
    banc.setState({ party: [heros('a')] });
    nuitDehors(GIVRE, (n) => n > 0);
    expect(effetsDe('a', 'froid')).toEqual(['agilite', 'capacite-de-tir', 'dexterite']);
    nuitDehors(GIVRE, (n) => n > 0);
    expect(effetsDe('a', 'froid')).toEqual(['agilite', 'capacite-de-combat', 'capacite-de-tir', 'dexterite', 'endurance', 'force', 'force-mentale', 'initiative', 'intelligence', 'sociabilite']);
  });
});

describe('le manteau manquant : la même ligne nommée sur chaque route', () => {
  const sansManteau = (b: CascadeStep) => b.participants![0].mods?.filter((m) => m.label === t('exp.noCoatMod'));

  it('la nuit et l’effet de scène portent la ligne « Sans manteau » au Test de froid', () => {
    banc.setState({ party: [heros('a')] });
    const [nuit] = nuitDehors(GIVRE, () => true);
    banc.setState({ pendingCascade: null });
    applyEffects(get, banc.setState, [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }]);
    const scene = courante();
    expect(sansManteau(nuit)).toHaveLength(1);
    expect(sansManteau(scene)).toEqual(sansManteau(nuit));
  });
});
