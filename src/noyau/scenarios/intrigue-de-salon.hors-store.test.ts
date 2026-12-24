/**
 * Scénario `intrigue-de-salon` (MyEdO/game#7489) : les deux affaires du maître d'hôtel, menées aux dés de la partie. Une
 * graine les solde toutes deux, un rival en chemin ; l'autre démasque l'émissaire, qui redore sa réputation à l'interlude.
 * HEPG 51 ; HEPG 52 ; SWC 07 l.165-189
 */
import { expect, it } from 'vitest';
import { bourseOf } from '../../engine/bourse';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { toBrass } from '../../engine/money';
import { garanti } from '../../lib/garanti';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/intrigue-de-salon';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { avanceEtapeCascade } from '../cascade.testkit';
import { refusDuChoix } from '../choixDeFenetre';
import { relireLesConditionsDEtat } from '../combatEffects';
import { gestesDExploration } from '../gestesDExploration';
import { pratiquer, tirerSansEffet } from '../interlude.testkit';
import { lancerLeScenario } from '../lancementDeScenario';

const [KONRAD, GRETE] = ['konrad', 'grete'];
const [LAISSEZ_PASSER, ESCORTE] = ['laissez-passer', 'contrat-d-escorte'];

/** La partie du scénario aux dés de `graine`, et ce que le joueur y fait ; `gestes` compte ses actes. */
function jouer(graine: number) {
  const banc: Banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(scenario.rules), graine });
  const s = () => banc.getState();
  const partie = { banc, s, gestes: 0 };
  /** Joue les étapes ouvertes aux dés de la partie : Konrad mène, par la tactique `voie`. */
  const suite = (voie?: string): string[] => {
    const genres: string[] = [];
    for (let i = 0; i < 200; i++) {
      if (!s().pendingCascade && s().pendingRest) s().fenetreValider('repos');
      if (!s().pendingCascade) relireLesConditionsDEtat(s, banc.setState);
      const p = s().pendingCascade;
      if (!p) return genres;
      const etape = p.participants[p.cursor];
      const cle = voie && etape?.voies && Object.keys(etape.voies).find((v) => v.includes(voie));
      if (cle) s().jetRegler('cascade', 'voie', cle, etape.id);
      const genre = avanceEtapeCascade(s, undefined, (e) => (e.kind === 'choixDIntrigant' ? KONRAD : undefined));
      if (genre) genres.push(genre);
    }
    throw new Error('la séquence ne finit pas');
  };
  lancerLeScenario(s, banc.setState, lancementDuScenario(scenario, idsDeTest, s().catalogue));
  suite();
  const agir = (entite: string, action: string, voie?: string): string[] => {
    partie.gestes++;
    s().jouerAction(entite, action);
    return suite(voie);
  };
  const parler = (qui: string, reponse: string, voie?: string): string[] => {
    agir(qui, 'parler');
    s().fenetreChoisir('dialogue', 'reponse', reponse);
    return suite(voie);
  };
  const intrigue = (id: string) => [...s().objectives, ...s().objectifsSoldes].find((o) => o.id === id)?.intrigue;
  const heros = (id: string) => garanti(s().party.find((h) => h.id === id), id, 'héros');
  const entache = (id: string) => heros(id).activeEffects?.some((e) => e.effectId === 'reputation-entachee') ?? false;
  return Object.assign(partie, { suite, agir, parler, intrigue, heros, entache, bourse: () => toBrass(bourseOf(heros(KONRAD))) });
}

type Partie = ReturnType<typeof jouer>;

function prendreLesAffaires(x: Partie): void {
  x.parler('maitre-d-hotel', LAISSEZ_PASSER);
  x.parler('maitre-d-hotel', ESCORTE);
}
/** Le valet, le paravent, chaque cible plaidée puis sondée, trois jours d'attente. */
function unTourDeTable(x: Partie): string[] {
  const genres = [...x.parler('valet', 'se-renseigner'), ...x.agir('paravent', 'observer')];
  for (const [qui, id] of [['intendant', LAISSEZ_PASSER], ['dame', ESCORTE]]) {
    if (x.s().objectives.some((o) => o.id === id)) genres.push(...x.parler(qui, 'persuader', 'charme'), ...x.parler(qui, 'sonder'));
  }
  return [...genres, ...x.parler('maitre-d-hotel', 'rester')];
}
const adhesions = (x: Partie) => [LAISSEZ_PASSER, ESCORTE].map((id) => x.intrigue(id)?.adhesion?.id);

it('le maître d’hôtel, le valet, les deux cibles et le paravent sont à portée dès l’entrée', () => {
  const offerts = gestesDExploration(jouer(1).s()).flatMap((g) => g.gestes);
  for (const args of [['maitre-d-hotel', 'parler'], ['valet', 'parler'], ['intendant', 'parler'], ['dame', 'parler'], ['paravent', 'observer']]) {
    expect(offerts).toContainEqual({ verbe: 'jouerAction', args });
  }
});

it('graine 1 : deux tours de table découvrent les leviers et, un rival paru, soldent les deux affaires et les paient', () => {
  const x = jouer(1);
  const avant = x.bourse();
  prendreLesAffaires(x);
  expect(x.intrigue(ESCORTE)).toMatchObject({ complexite: { id: 'moderee' }, connus: {} });
  const genres = unTourDeTable(x);
  expect(genres).toContain('complicationDIntrigue');
  expect(x.intrigue(ESCORTE)?.rivaux).toHaveLength(1);
  expect(x.s().flags['laissez-passer-obtenu']).toBe(true);
  unTourDeTable(x);
  expect(Object.keys(x.intrigue(ESCORTE)?.connus ?? {}).length).toBeGreaterThan(0);
  expect([adhesions(x), x.s().objectives, x.s().flags['escorte-obtenue']]).toEqual([['engagement-solide', 'interet-passager'], [], true]);
  expect([x.bourse() - avant, x.gestes]).toEqual([240 + 1200, 14]);
});

it('graine 10 : démasqué, Konrad perd ses Revenus et non Grete, puis redore sa réputation à l’interlude où mène la porte de l’est', () => {
  const x = jouer(10);
  prendreLesAffaires(x);
  unTourDeTable(x);
  expect(x.intrigue(LAISSEZ_PASSER)?.demasquee).toEqual({ heros: KONRAD });
  expect([x.s().flags['laissez-passer-obtenu'], x.entache(KONRAD), x.entache(GRETE)]).toEqual([undefined, true, false]);
  expect(x.s().objectives.map((o) => o.id), 'l’autre affaire continue').toEqual([ESCORTE]);
  x.s().cliquerLaCase({ x: 11, y: 4 });
  tirerSansEffet(x.s);
  if (x.s().interlude?.phase === 'achats') x.banc.actions.fenetreValider('interlude');
  const refus = (activite: string, heros: string) => refusDuChoix(x.s(), 'interlude', 'activite', activite, heros)?.motif ?? null;
  expect([refus('revenus', KONRAD), refus('revenus', GRETE), refus('intrigue-persuader', KONRAD)]).toEqual(['accesReserve', null, null]);
  for (let essai = 0; essai < 3 && x.entache(KONRAD); essai++) {
    pratiquer(x.s, KONRAD, 'redorer-sa-reputation');
    x.banc.actions.jetLancer('test');
    x.banc.actions.jetValider('test');
  }
  expect([x.entache(KONRAD), refus('redorer-sa-reputation', KONRAD), refus('revenus', KONRAD)]).toEqual([false, 'accesReserve', null]);
});
