/**
 * Les 8 Activités de Classe/répandues LDB 23 (#508) + les 5 Activités de Guerrier AA Annexe II
 * (#510) : gate de Classe générique appliqué au chemin réel, bout-en-bout pour 3 Activités
 * représentatives (Entraînement au Combat, Réputation, Semer la dissension).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import { createHero } from '../engine/character';
import { toBrass, fromBrass, PA_PER_SC } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { testScene } from '../scenes/scene.testkit';
import { applyReverse } from '../engine/reverseToken';
import { cibleDuTest } from '../engine/tests';
import { easeDifficulty } from '../engine/tests';
import { testValue } from '../engine/skills';
import { faireConnaitreUnLieu, pratiquer, activiteOuverte, issueDActivite, idDeLActivite, confirmerLeTestDuFlow } from './interlude.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { pointsDesEffets } from '../engine/auStatut.testkit';
import { testOuvert } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function setup(careerId: string) {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: 'H', seed: 1 });
  banc.setState({ party: [h], battle: null, interlude: null, bank: [], pendingOrders: [], pendingCascade: null, journal: [] });
  banc.getState().lancerLaScene(testScene());
  verserEnBourse(banc.getState, banc.setState, h.id, fromBrass(20000));
  banc.getState().ensemencerLeTirage(13);
  banc.getState().ouvrirLInterlude(3);
  draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
  const itl = banc.getState().interlude!;
  itl.perHero[h.id] = { ...itl.perHero[h.id], modificateurs: undefined, left: 3 };
  banc.setState({ interlude: { ...itl } });
  return h.id;
}

describe('Gate de Classe (LDB 23 l.195 / AA 85 l.5) — appliqué au chemin réel', () => {
  it("Observer une cible (Roublards) : un Roublard garde la Difficulté déclarée, un Guerrier la subit +1 Niveau", () => {
    const roublardId = setup('charlatan'); // classe roublards
    pratiquer(banc.getState, roublardId, 'observer-une-cible', { cible: faireConnaitreUnLieu(banc) });
    expect(testOuvert(banc.getState())?.difficulty).toBe('intermediaire');
  });

  it('hors Classe : la Difficulté durcit d’un Niveau (Intermédiaire → Complexe)', () => {
    const guerrierId = setup('soldat'); // classe guerriers, PAS roublards
    pratiquer(banc.getState, guerrierId, 'observer-une-cible', { cible: faireConnaitreUnLieu(banc) });
    expect(testOuvert(banc.getState())?.difficulty).toBe('complexe');
  });

  it.each([
    ['Guerrier actuel', 'soldat', undefined, 'complexe'],
    ['ex-Guerrier reconverti en Érudit', 'erudit', { soldat: 1, erudit: 1 }, 'complexe'],
    ['Érudit qui n’a jamais été Guerrier', 'erudit', undefined, 'difficile'],
  ] as const)('Tir parfait de Fanmaris (AA 85 l.5, « n’a jamais appartenu ») : %s (carrière %s)', (_cas, carriere, historique, difficulte) => {
    const id = setup(carriere);
    const h = banc.getState().party[0];
    h.skills = [...h.skills, { id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 5 } as (typeof h.skills)[number]];
    if (historique) h.careerHistory = { ...historique };
    banc.setState({ party: [h] });
    pratiquer(banc.getState, id, 'fanmaris');
    expect([testOuvert(banc.getState())?.actorId, testOuvert(banc.getState())?.difficulty]).toEqual([id, difficulte]);
  });

  it('Activité de Guerrier AA (Fabuleuse Vente de Punchausen) : hors Classe, la Difficulté durcit d’un Niveau', () => {
    const guerrierId = setup('soldat');
    pratiquer(banc.getState, guerrierId, 'punchausen');
    const guerrierDifficulty = activiteOuverte(banc.getState())?.difficulty;
    expect(guerrierDifficulty).toBeTruthy();

    const eruditId = setup('erudit'); // classe lettres, PAS guerriers
    pratiquer(banc.getState, eruditId, 'punchausen');
    expect(activiteOuverte(banc.getState())?.difficulty).toBe(easeDifficulty(guerrierDifficulty!, -1));
  });

  it('Punchausen : Charme et Divertissement (Narration) à égalité de valeur brute — le flux retient la voie de CIBLE la plus favorable (Divertissement, Intermédiaire), pas la première Compétence déclarée (Charme, Complexe)', () => {
    const heroId = setup('soldat'); // classe guerriers (couverte par la condition de Classe du Test)
    let h = banc.getState().party[0];
    // Force l'égalité de valeur BRUTE (« pour un héros sans avance », les deux retombent sur la même
    // Caractéristique Sociabilité) — sans quoi une sélection par VALEUR choisirait Divertissement
    // par coïncidence sur ce tirage de héros.
    h = { ...h, skills: h.skills.filter((k) => k.id !== 'charme' && k.id !== 'divertissement') };
    banc.setState({ party: [h] });
    expect(testValue(h, { skill: { id: 'charme' } })).toBe(testValue(h, { skill: { id: 'divertissement', spec: 'narration' } }));
    pratiquer(banc.getState, heroId, 'punchausen');
    const pa = activiteOuverte(banc.getState())!;
    expect(pa.teste.skill).toEqual({ id: 'divertissement', spec: 'narration' });
    expect(pa.difficulty).toBe('intermediaire');
  });
});

describe('Fabuleuse Vente de Punchausen (AA 85 l.44-48) — la vente dite par son fait d’argent', () => {
  it('réussie, 2d10 posés à 7 : le fait de 7 pistoles, à la source de l’Activité', () => {
    const heroId = setup('soldat');
    pratiquer(banc.getState, heroId, 'punchausen');
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }));
    const journal = capterLesEntrees(banc);
    banc.getState().jetValider('cascade');
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(7))).toBe('operationsDe');
    const h = banc.getState().party[0];
    expect(journal.find((e) => e.sorte === 'fait' && e.fait.genre === 'argent')).toMatchObject(entreeDeFait(h, faitDArgent(h, 7 * PA_PER_SC), { entite: { kind: 'activite', id: 'punchausen' } }));
  });
});

describe('Entraînement au Combat (LDB 23 l.203-207) — jeton d’inversion SCOPÉ à la Compétence testée', () => {
  it('succès → grantReverseToken scopé, consommable une fois pour la Compétence testée', () => {
    const heroId = setup('soldat');
    pratiquer(banc.getState, heroId, 'entrainement-au-combat');
    const pa = activiteOuverte(banc.getState())!;
    expect(pa.activityId).toBe('entrainement-au-combat');
    expect(['corps-a-corps', 'projectiles']).toContain(pa.teste.skill?.id);
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }));
    banc.getState().jetValider('cascade');
    expect(activiteOuverte(banc.getState())).toBeNull();
    const hero = banc.getState().party[0];
    const inverse = () => applyReverse(hero, { skill: { id: pa.teste.skill!.id } }, 71, cibleDuTest(50), []);
    expect(inverse()).toMatchObject({ roll: 17 });
    expect(inverse()).toBeNull(); // épuisé, une seule utilisation
  });
});

describe('Réputation (LDB 23 l.226-232) — coût dépensé DANS TOUS LES CAS, Standing +1/+2/-1', () => {
  it('succès : +1 Standing (statusMod) retenu pour la clôture, coût débité', () => {
    const heroId = setup('agitateur'); // classe citadins
    const before = toBrass(partyMoneyTotal(banc.getState));
    pratiquer(banc.getState, heroId, 'reputation');
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }));
    banc.getState().jetValider('cascade');
    const hero = banc.getState().party[0];
    expect(banc.getState().interlude?.perHero[heroId].closeOps).toEqual([{ ops: [{ op: 'statusMod', amount: 1, pourLaProchaineAventure: 'pendant' }], ctx: expect.objectContaining({ auteurId: null, label: 'Réputation', source: { kind: 'activite', id: 'reputation' }, issue: { reussi: true, sl: 2, maladresse: false } }) }]);
    expect(pointsDesEffets(hero), 'posé avant la prochaine aventure').toEqual([]);
    expect(toBrass(partyMoneyTotal(banc.getState))).toBeLessThan(before);
  });
});

describe('Semer la dissension (LDB 23 l.234-246) — un Repérage, puis une Émeute, pour deux Activités', () => {
  it('Repérage réussi : l’Émeute s’ouvre à sa suite, et gagne la foule et son oreille', () => {
    const heroId = setup('agitateur');
    const left = () => banc.getState().interlude!.perHero[heroId].left;
    const avant = left();
    pratiquer(banc.getState, heroId, 'semer-dissension', { cible: faireConnaitreUnLieu(banc) });
    expect([activiteOuverte(banc.getState())?.teste, avant - left()]).toEqual([{ skill: { id: 'ragot' } }, 2]);
    confirmerLeTestDuFlow(banc, true, 2);
    expect(activiteOuverte(banc.getState())?.teste).toEqual({ skill: { id: 'charme' } });
    confirmerLeTestDuFlow(banc, true, 2);
    expect(banc.getState().interlude?.perHero[heroId].closeOps?.flatMap(({ ops }) => ops.map((o) => o.op))).toEqual(['effetDurable', 'effetDurable']);
  });

  it('Repérage raté : pas d’Émeute, les deux Activités prises', () => {
    const heroId = setup('agitateur');
    pratiquer(banc.getState, heroId, 'semer-dissension', { cible: faireConnaitreUnLieu(banc) });
    confirmerLeTestDuFlow(banc, false, -2);
    expect(activiteOuverte(banc.getState())).toBeNull();
  });

  // LDB 08 l.110 ; LDB 23 l.238
  it.each([['au Repérage', 0], ['à l’Émeute', 1]] as const)('l’Agitateur touche la moitié de ses Revenus à l’échec %s, rien à l’Échec Stupéfiant', (_ou, reussis) => {
    const gain = (sl: number) => {
      const heroId = setup('agitateur');
      pratiquer(banc.getState, heroId, 'semer-dissension', { cible: faireConnaitreUnLieu(banc) });
      if (reussis) confirmerLeTestDuFlow(banc, true, 2);
      confirmerLeTestDuFlow(banc, false, sl);
      draineCascade(banc.getState);
      return banc.getState().interlude!.perHero[heroId].revenueBrass ?? 0;
    };
    expect([gain(-5) > 0, gain(-6)]).toEqual([true, 0]);
  });
});
