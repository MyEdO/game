/**
 * LE PALIER STUPÉFIANT SUR LA RANGÉE D'UN TEST (#5791) : LDB 12 l.104-114, l.127. Sous la règle `test-critiques-doubles`,
 * la rangée d'un Test de scène porte son palier en donnée (`DeDuTest.stupefiant`), l'écran et le journal le rédigent.
 * Piloté par la surface (`creerPartie`, `partie.envoyer`).
 */
import { describe, it, expect } from 'vitest';
import { creerPartie, etatInitialDuJeu, jetsEnVue, type EntreesDeLaPartie, type Jeu } from './index';
import { campDuJet } from '../engine/journal';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { DIFFICULTE_PAR_DEFAUT, type Difficulty } from '../engine/types';
import { flowFromEffects } from './monde/flow';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { composerLeJeu } from '../hote/catalogue';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { redigerLEntree } from '../hote/journal';
import { fixtureText } from '../i18n/fixtureText';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

const DOUBLES = [11, 22, 33, 44, 55, 66, 77, 88];

/** La partie ouverte sur un Test de Dextérité `difficulty` d'un établi, la règle `test-critiques-doubles` à `doubles`, le
 *  Test lancé. */
function partieAuTest(doubles: boolean, difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT) {
  const entrees: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: { 'test-critiques-doubles': doubles } }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };
  const scene = { ...emptyScene('atelier', 4, 4), id: 'atelier' };
  scene.entities.push({
    id: 'etabli', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Établi',
    usable: { actions: [{ id: 'ouvrager', label: 'Ouvrager', flow: {
      kind: 'test', test: { characteristic: 'dexterite', difficulty },
      reussite: flowFromEffects([]), echec: flowFromEffects([]),
    } }] },
  } as never);
  const [h] = tousLesHerosDeScenario(idsDeTest);
  const partie = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', party: [{ ...h, pos: { x: 0, y: 0 } }], scene, flags: {} }, entrees);
  partie.envoyer({ type: 'jouerAction', args: ['etabli', 'ouvrager'] });
  partie.envoyer({ type: 'jetLancer', args: ['cascade', idDuTest(partie.etat())] });
  return partie;
}

type Partie = ReturnType<typeof partieAuTest>;

/** Le dé du Test imposé par le verbe du jeu, puis la ligne que la fenêtre montre et le verdict que l'écran en rédige. */
function imposer(partie: Partie, de: number) {
  partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', de, idDuTest(partie.etat())] });
  const etat: Jeu = partie.etat();
  const [ligne] = jetsEnVue(etat)[0].lignes;
  const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
  const jet = Object.values(zones).flat().find((e) => e.type === 'jet' && e.resultat === String(de));
  return { jet: ligne.genre === 'test' ? ligne.jet : null, verdict: jet?.type === 'jet' ? jet.verdict : undefined };
}

/** Les dés témoins sous la cible `cible` : un double réussi et un double raté sous le palier Stupéfiant par leur DR, et un
 *  dé réussi ni double ni automatique. */
function desTemoins(cible: number) {
  const doubleReussi = [...DOUBLES].reverse().find((d) => d <= cible)!;
  const doubleRate = DOUBLES.find((d) => d > cible)!;
  const simple = [cible - 1, cible - 2].find((d) => d % 11 !== 0 && d > 5)!;
  expect(evaluateTest(doubleReussi, cibleDuTest(cible)), 'témoin : double réussi, DR sous +4').toMatchObject({ success: true, isDouble: true, sl: expect.toSatisfy((sl: number) => sl < 4) });
  expect(evaluateTest(doubleRate, cibleDuTest(cible)), 'témoin : double raté, DR au-dessus de −4').toMatchObject({ success: false, isDouble: true, sl: expect.toSatisfy((sl: number) => sl > -4) });
  expect(evaluateTest(simple, cibleDuTest(cible)), 'témoin : réussite sans double').toMatchObject({ success: true, isDouble: false, sl: 0 });
  return { doubleReussi, doubleRate, simple };
}

describe('la rangée d’un Test de scène porte son palier Stupéfiant (LDB 12 l.104-114, l.127)', () => {
  it('avec ou sans la règle, un DR de +6 ou plus est un Succès Stupéfiant, de −6 ou moins un Échec Stupéfiant', () => {
    for (const doubles of [true, false]) {
      for (const [difficulte, de, verdict, dr] of [['tresFacile', 2, 'Succès Stupéfiant', 6], ['impossible', 89, 'Échec Stupéfiant', -6]] as const) {
        const partie = partieAuTest(doubles, difficulte);
        try {
          const cible = testOuvert(partie.etat())!.target;
          const temoin = evaluateTest(de, cibleDuTest(cible));
          expect(temoin.isDouble, `témoin : ${de} n’est pas un double`).toBe(false);
          expect(Math.abs(temoin.sl), `témoin : DR de ${de}/${cible} au palier Stupéfiant`).toBeGreaterThanOrEqual(Math.abs(dr));
          expect(Math.sign(temoin.sl)).toBe(Math.sign(dr));
          const { jet, verdict: redige } = imposer(partie, de);
          expect(jet, `${difficulte}, doubles ${doubles}`).toMatchObject({ d100: de, stupefiant: true });
          expect(redige, `${difficulte}, doubles ${doubles}`).toBe(verdict);
        } finally {
          partie.fermer();
        }
      }
    }
  });

  it('sous la règle, un double réussi est un Succès Stupéfiant, un double raté un Échec Stupéfiant, un dé simple rien', () => {
    for (const cas of ['doubleReussi', 'doubleRate', 'simple'] as const) {
      const partie = partieAuTest(true);
      try {
        const de = desTemoins(testOuvert(partie.etat())!.target)[cas];
        const { jet, verdict } = imposer(partie, de);
        const attendu = { doubleReussi: ['reussite', 'Succès Stupéfiant'], doubleRate: ['echec', 'Échec Stupéfiant'], simple: ['reussite', 'réussite'] }[cas];
        expect(jet, cas).toMatchObject({ d100: de, verdict: attendu[0] });
        expect(jet?.stupefiant, cas).toBe(cas === 'simple' ? undefined : true);
        expect(verdict, `${cas} : le verdict que l’écran rédige`).toBe(attendu[1]);
      } finally {
        partie.fermer();
      }
    }
  });

  it('sans la règle, un double réussi reste une réussite à son DR', () => {
    const partie = partieAuTest(false);
    try {
      const de = desTemoins(testOuvert(partie.etat())!.target).doubleReussi;
      const { jet, verdict } = imposer(partie, de);
      expect(jet).toMatchObject({ d100: de, verdict: 'reussite' });
      expect(jet?.stupefiant).toBeUndefined();
      expect(verdict).toBe('réussite');
    } finally {
      partie.fermer();
    }
  });

  it('le journal rédige le palier du camp que pose sa fabrique, avec son DR', () => {
    const partie = partieAuTest(true);
    try {
      const sujet = { teste: { characteristic: 'dexterite' as const }, difficulte: 'intermediaire' as const };
      const nom = fixtureText('Brawn');
      const reussi = evaluateTest(55, cibleDuTest(60));
      const rate = evaluateTest(66, cibleDuTest(60));
      expect(redigerLEntree({ sorte: 'jet', camp: campDuJet(nom, sujet, reussi), reussi: true })).toBe('Brawn — Test de Dextérité Intermédiaire (+0) : 55/60, réussi (DR +1, Succès Stupéfiant).');
      expect(redigerLEntree({ sorte: 'jet', camp: campDuJet(nom, sujet, rate), reussi: false })).toBe('Brawn — Test de Dextérité Intermédiaire (+0) : 66/60, échec (DR +0, Échec Stupéfiant).');
      expect(redigerLEntree({ sorte: 'jet', camp: campDuJet(nom, sujet, evaluateTest(54, cibleDuTest(60))), reussi: true })).toBe('Brawn — Test de Dextérité Intermédiaire (+0) : 54/60, réussi (DR +1).');
    } finally {
      partie.fermer();
    }
  });
});
