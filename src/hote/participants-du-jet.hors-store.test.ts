/**
 * Le réglage des participants d'un Test de groupe, à la fenêtre de l'hôte : une rangée de valeurs, chacune la liste
 * qu'un clic pose ; pressées, celles qui ôtent un participant retenu. LDB 12 l.189 ; #6561
 * Le réglage de la voie d'un Test « de X ou de Y » : chaque voie que le groupe peut tenter, nommée, la retenue pour valeur.
 * LDB 12 l.195 ; EDOC 050 l.9
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { jetsEnVue } from '../noyau/jetsEnVue';
import { runFlow } from '../noyau/effets/effets';
import { testFlow } from '../noyau/monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { testeDeLaCle } from '../engine/skills';
import { libelleDuTeste } from '../noyau/rollSeam';
import { fenetreADessiner } from './gestes';
import { gesteDuVerbe, SANS_PISTE } from './geste';
import { startCascade } from '../noyau/cascade';
import { monoStep } from '../noyau/rollSeam';
import { cleDeFixture } from '../noyau/noyau.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { elementsDesGestes } from './elements';
import type { Appel, Bouton, Choix } from './elements';
import { idDuTest, testOuvert } from '../noyau/testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const heros = (id: string, dexterite: number) => combattantDeTest({ id, label: id, camp: 'groupe', characteristics: { dexterite } });

/** La rangée des participants que la fenêtre dessine. */
const rangee = (): Choix => {
  const gestes = (fenetreADessiner(banc.getState())?.gestes ?? []).filter((g) => g.ouvert && g.cle === 'jetRegler@cascade#participants');
  const [element] = elementsDesGestes(gestes);
  return element as Choix;
};
const lue = () => rangee().valeurs.map((b: Bouton) => [b.libelle, (b.jeu as Appel).args, b.presse, b.refus]);

describe('réglage des participants à la fenêtre', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingCascade: null, party: [heros('h1', 55), heros('h2', 35)] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
  });

  it('une rangée de choix : chaque valeur pose sa liste, pressée quand elle ôte un participant retenu', () => {
    expect(rangee().type).toBe('choix');
    expect(lue()).toEqual([['h1', ['cascade', 'participants', ['h2'], idDuTest(banc.getState())], true, null], ['h2', ['cascade', 'participants', ['h1'], idDuTest(banc.getState())], true, null]]);
  });

  it('chaque participant dit sa cible seul et le Soutien qu’il donne au jeteur ; un autre jeteur retenu change qui soutient', () => {
    const apports = () => rangee().valeurs.map((b: Bouton) => b.detail);
    const [h1] = rangee().valeurs;
    expect(apports()).toEqual(['≤ 55', '≤ 35 · Soutien +10']);
    (banc.getState().jetRegler as (...a: unknown[]) => void)(...(h1.jeu as Appel).args);
    expect(apports()).toEqual(['≤ 55', '≤ 35']);
  });

  it('la cible annoncée à chacun est celle du jet qu’il ferait, les DR de sa fiche comptés. CRB 024 l.58-63', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const epuise = { ...heros('h1', 55), conditions: [{ id: 'extenue', value: 1 }] };
    banc.setState({ battle: null, pendingCascade: null, party: [epuise, heros('h2', 35)] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const [jet] = jetsEnVue(banc.getState()).flatMap((v) => v.lignes);
    expect([jet.qui, jet.genre === 'test' && jet.cible]).toEqual(['h1', 49]);
    expect(rangee().valeurs.map((b: Bouton) => b.detail)).toEqual(['≤ 49', '≤ 35 · Soutien, Avantage']);
  });

  it('le clic joue la liste de sa valeur ; celle qui rajoute un membre n’est plus pressée', () => {
    const [h1] = rangee().valeurs;
    (banc.getState().jetRegler as (...a: unknown[]) => void)(...(h1.jeu as Appel).args);
    expect(testOuvert(banc.getState())!.actorId).toBe('h2');
    expect(lue().map(([libelle, , presse]) => [libelle, presse])).toEqual([['h1', false], ['h2', true]]);
  });
});

describe('réglage de la voie à la fenêtre', () => {
  const savant = combattantDeTest({ id: 'savant', label: 'savant', camp: 'groupe', skills: [{ id: 'savoir', spec: 'reikland', advances: 40 }] as never });
  const guide = combattantDeTest({ id: 'guide', label: 'guide', camp: 'groupe', skills: [{ id: 'orientation', advances: 30 }] as never });
  /** L'argument `valeur` du réglage de la voie : la voie retenue, et chaque voie offerte, nommée. */
  const laVoie = () => {
    const geste = (fenetreADessiner(banc.getState())?.gestes ?? []).find((g) => g.cle === 'jetRegler@cascade#voie');
    const valeur = geste?.arguments.find((a) => a.nom === 'valeur');
    return [geste?.ouvert, valeur?.valeur, valeur?.valeurs?.map((v) => [v.valeur, v.libelle, v.refus])];
  };

  beforeEach(() => {
    banc.setState({ battle: null, pendingCascade: null, party: [savant, guide] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'orientation' }, ou: [{ skill: { id: 'savoir', spec: 'reikland' } }], drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
  });

  it('chaque voie que le groupe peut tenter, nommée ; la voie du meilleur, retenue', () => {
    const nommee = (cle: string) => [cle, libelleDuTeste(testeDeLaCle(cle), banc.getState().catalogue), null];
    expect(laVoie()).toEqual([true, 'savoir|reikland', [nommee('orientation'), nommee('savoir|reikland')]]);
  });

  it('la voie réglée est la valeur courante, et le jeteur de cette voie jette', () => {
    banc.getState().jetRegler('cascade', 'voie', 'orientation', idDuTest(banc.getState()));
    expect([laVoie()[1], testOuvert(banc.getState())?.actorId]).toEqual(['orientation', 'guide']);
  });
});

describe('réglage de la voie d’une séquence à deux Tests à voies : chaque étape n’offre et n’admet que les siennes', () => {
  const porteur = (id: string, skills: unknown[]) => combattantDeTest({ id, label: id, camp: 'groupe', skills: skills as never });
  /** Les valeurs offertes par le réglage de la voie de la séquence. */
  const offertes = () => {
    const geste = (fenetreADessiner(banc.getState())?.gestes ?? []).find((g) => g.cle === 'jetRegler@cascade#voie');
    return geste?.arguments.find((a) => a.nom === 'valeur')?.valeurs?.map((v) => v.valeur);
  };

  it('la seconde étape, à son tour, n’offre que ses voies, et la première que les siennes', () => {
    const membres = [
      porteur('guide', [{ id: 'orientation', advances: 30 }]), porteur('savant', [{ id: 'savoir', spec: 'reikland', advances: 40 }]),
      porteur('charpentier', [{ id: 'metier', spec: 'charpentier', advances: 30 }]), porteur('constructeur', [{ id: 'metier', spec: 'construction-de-bateaux', advances: 40 }]),
    ];
    banc.setState({ party: membres, battle: null, pendingCascade: null, suspendedCascades: [], journal: [] });
    const kind = cleDeFixture('etape-a-voies');
    const stake = combatStakeRef('taverne-partie', { values: { jeu: 'x', adversaire: 'y', mise: 'aucune' } }, catalogueDuProcessus());
    const etape = (id: string, voies: { test: { skill: { id: string; spec?: string } } }[]) =>
      monoStep({ id, kind, label: fixtureText(id), difficulty: 'intermediaire', groupe: { membres }, test: voies, stake })!;
    const route = etape('route', [{ test: { skill: { id: 'orientation' } } }, { test: { skill: { id: 'savoir', spec: 'reikland' } } }]);
    const coque = etape('coque', [{ test: { skill: { id: 'metier', spec: 'construction-de-bateaux' } } }, { test: { skill: { id: 'metier', spec: 'charpentier' } } }]);
    startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [route, coque] });
    expect(offertes()?.sort()).toEqual(Object.keys(route.voies!).sort());
    const refus = () => {
      try { gesteDuVerbe(banc.getState(), { type: 'jetRegler', args: ['cascade', 'voie', 'metier|charpentier', 'route'] }, SANS_PISTE); } catch (e) { return (e as Error).message; }
      return null;
    };
    const message = refus();
    // La clé refusée, `metier|charpentier`, est nommée par le refus ; l'autre voie de l'étape suivante ne l'est pas.
    expect([...Object.keys(route.voies!), 'metier|construction-de-bateaux'].map((cle) => message?.includes(cle)), 'la frontière ne nomme que les voies de l’étape courante')
      .toEqual([...Object.keys(route.voies!).map(() => true), false]);
    banc.getState().jetLancer('cascade', 'route');
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade?.participants[banc.getState().pendingCascade!.cursor].id).toBe('coque');
    expect(offertes()?.sort()).toEqual(Object.keys(coque.voies!).sort());
  });
});
