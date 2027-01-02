/** Se procurer un animal doué : la commande, l'achat chez un marchand, la recherche de nuit, le gîte et la méditation. ADE3 69 l.5-13 */
import { describe, expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { profilDeLaBete, type Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { runFlow } from './effets/effets';
import { clore, confirmerLeTestDuFlow, pratiquer, tirerSansEffet, expertDeTest } from './interlude.testkit';
import { acheterAuPanier } from './marchand.testkit';
import { refusDeCommande } from './verdictsDInterlude/commande';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

type Bete = Extract<Possession, { nature: 'bete' }>;
const NUIT = 'chercher-un-animal-doue-la-nuit';
const GITE = 'chercher-un-gite-d-animal-doue';
const MEDITATION = 'mediter-pour-un-animal-doue';
const ESPECES = ['blaireau-doue', 'chat-doue', 'corbeau-doue', 'renard-doue', 'hibou-doue', 'hermine-douee'];
const CO = 240;

function interludeDe(talents: string[] = [], skills: Combatant['skills'] = []) {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 3 }), { gold: 500, silver: 0, brass: 0 }, idsDeTest);
  h.talents = talents.map((talentId) => ({ id: talentId, times: 1 }));
  h.skills.push(...skills);
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { party: [h], screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(2);
  tirerSansEffet(banc.getState);
  return { banc, id: h.id };
}
const betes = (banc: Banc) => banc.getState().possessions.filter((p): p is Bete => p.nature === 'bete');
const especeDe = (b: Bete) => ('id' in b.ref ? b.ref.id : undefined);
const bourse = (banc: Banc) => bourseBrass(banc.getState().party[0]);
const poser = (banc: Banc, n: number) => avanceEtapeCascade(banc.getState, poseSurDeNonTombe(n));
const domptee = (b: Bete) => profilDeLaBete(b).traits.some((t) => t.id === 'dresse-dompte');

describe('Commande d’un animal doué (ADE3 69 l.13)', () => {
  it('sans expert connu, la commande se refuse et rien ne se paie (LDB 23 l.182)', () => {
    const { banc, id } = interludeDe();
    const avant = bourse(banc);
    expect(refusDeCommande(banc.getState(), id, 'renard-doue')).toMatchObject({ motif: 'expertRequis' });
    banc.actions.commanderLObjet(id, 'renard-doue');
    expect([avant - bourse(banc), banc.getState().pendingOrders]).toEqual([0, []]);
  });

  it.each([
    { article: 'renard-doue|jeune', prix: 200, jeune: true },
    { article: 'renard-doue', prix: 100, jeune: undefined },
  ])('$article : $prix CO payées à la commande, livré dompté à l’interlude suivant', ({ article, prix, jeune }) => {
    const { banc, id } = interludeDe();
    banc.setState((s) => ({ party: s.party.map((x) => ({ ...x, expertConnu: expertDeTest() })) })); // LDB 23 l.182
    const avant = bourse(banc);
    banc.actions.commanderLObjet(id, article);
    expect(avant - bourse(banc)).toBe(prix * CO);
    expect(betes(banc)).toEqual([]);

    clore(banc);
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    expect(betes(banc).map((b) => [especeDe(b), b.jeune, b.ownerId, domptee(b)])).toEqual([['renard-doue', jeune, id, true]]);
    expect(banc.getState().pendingOrders).toEqual([]);
  });
});

describe('Achat d’un animal doué chez un marchand (ADE3 69 l.13)', () => {
  it.each([
    { article: 'renard-doue|jeune', prix: 200, jeune: true },
    { article: 'renard-doue', prix: 100, jeune: undefined },
  ])('$article : $prix CO payées à l’étal, livré dompté', ({ article, prix, jeune }) => {
    const { banc, id } = interludeDe();
    const scene = emptyScene('foire', 4, 4);
    scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'maquignon' }, settlement: 'ville' } });
    banc.setState((s) => ({ interlude: null, screen: 'campaign', scene, merchantStocks: { pnj: { stock: [{ id: article, qty: 1 }], rolledAt: s.gameTime } } }));
    banc.actions.ouvrirLeMarchand('pnj');
    const avant = bourse(banc);
    acheterAuPanier(banc.getState, article);
    expect(avant - bourse(banc)).toBe(prix * CO);
    expect(poser(banc, 11), 'la Sociabilité que lui vaut son dressage').toBe('bonusDeDressage');
    expect(betes(banc).map((b) => [especeDe(b), b.jeune, b.ownerId, domptee(b)])).toEqual([['renard-doue', jeune, id, true]]);
  });
});

describe('Recherche de nuit (ADE3 69 l.5)', () => {
  it('se refuse sans Seconde vue ni Perception de la magie, et s’ouvre par l’un ou l’autre', () => {
    const refus = (talents: string[]) => {
      const { banc, id } = interludeDe(talents);
      return reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'activite', id).valeurs?.find((v) => v.valeur === NUIT)?.refus ?? null;
    };
    expect(refus([])).not.toBeNull();
    expect([refus(['seconde-vue']), refus(['perception-de-la-magie'])]).toEqual([null, null]);
  });

  it.each([
    { de: 25, jeune: true },
    { de: 26, jeune: undefined },
  ])('réussie : l’espèce du premier dé, jeune $jeune au d100 $de, non domptée', ({ de, jeune }) => {
    const { banc, id } = interludeDe(['seconde-vue']);
    pratiquer(banc.getState, id, NUIT);
    expect(testOuvert(banc.getState())).toMatchObject({ difficulty: 'difficile' });
    confirmerLeTestDuFlow(banc, true, 1);
    expect(betes(banc)).toEqual([]);
    expect(poser(banc, 5)).toBe('possessionDe');
    expect(poser(banc, de)).toBe('possessionDe');
    expect(betes(banc).map((b) => [especeDe(b), b.jeune, b.ownerId, domptee(b)])).toEqual([[ESPECES[4], jeune, id, false]]);
  });

  it('manquée : aucune bête', () => {
    const { banc, id } = interludeDe(['seconde-vue']);
    pratiquer(banc.getState, id, NUIT);
    expect(testOuvert(banc.getState())).not.toBeNull();
    confirmerLeTestDuFlow(banc, false, -1);
    expect([betes(banc), banc.getState().pendingCascade]).toEqual([[], null]);
  });
});

describe('Gîte d’animal doué (ADE3 69 l.7)', () => {
  const PISTAGE: Combatant['skills'] = [{ id: 'pistage', characteristic: 'initiative', advances: 10 }];
  const VOIES = [
    { skill: 'survie-en-exterieur', difficulty: 'intermediaire' },
    { skill: 'pistage', difficulty: 'accessible' },
  ] as const;
  /** Le gîte composé pour l'espèce choisie, son Test ouvert et réglé par le joueur sur la voie `skill`. */
  const chercher = (skill: (typeof VOIES)[number]['skill']) => {
    const { banc, id } = interludeDe(['seconde-vue'], PISTAGE);
    pratiquer(banc.getState, id, GITE);
    expect(testOuvert(banc.getState()), 'sans espèce choisie, rien ne se joue').toBeNull();
    pratiquer(banc.getState, id, GITE, { possession: 'hibou-doue' });
    banc.getState().jetRegler('cascade', 'voie', skill, idDuTest(banc.getState()));
    return { banc, id };
  };

  it.each(VOIES)('la voie $skill se choisit, à la Difficulté $difficulty', ({ skill, difficulty }) => {
    expect(testOuvert(chercher(skill).banc.getState())).toMatchObject({ sujet: { skill: { id: skill } }, difficulty });
  });

  it.each(VOIES)('trouvé par $skill, au d100 à 50 : l’espèce choisie, jeune, non domptée ; à 51 : rien', ({ skill }) => {
    const issue = (de: number) => {
      const { banc, id } = chercher(skill);
      confirmerLeTestDuFlow(banc, true, 1);
      expect(betes(banc)).toEqual([]);
      expect(poser(banc, de)).toBe('possessionDe');
      expect(banc.getState().pendingCascade).toBeNull();
      return betes(banc).map((b) => [especeDe(b), b.jeune, b.ownerId === id, domptee(b)]);
    };
    expect([issue(50), issue(51)]).toEqual([[['hibou-doue', true, true, false]], []]);
  });

  it('manqué : ni dé ni bête', () => {
    const { banc } = chercher('pistage');
    confirmerLeTestDuFlow(banc, false, -1);
    expect([betes(banc), banc.getState().pendingCascade]).toEqual([[], null]);
  });

  it('la chance se jette avant l’espèce et l’âge, et un don manqué laisse jouer la suite du Flow', () => {
    const jouer = (...des: number[]) => {
      const { banc, id } = interludeDe();
      runFlow(banc.getState, banc.setState, { kind: 'sequence', etapes: [
        { kind: 'effet', effet: { type: 'givePossession', nature: 'bete', parmi: [{ id: 'chat-doue', type: 'creature' }, { id: 'renard-doue', type: 'creature' }], auHasard: true, jeune: { chance: 25 }, chance: 40 } },
        { kind: 'effet', effet: { type: 'setFlag', flag: 'suite' } },
      ] }, 'Trouvaille', { heroId: id });
      const etapes = des.map((de) => poser(banc, de));
      return [etapes, betes(banc).map((b) => [especeDe(b), b.jeune]), banc.getState().flags.suite, banc.getState().pendingCascade];
    };
    expect(jouer(41)).toEqual([['possessionDe'], [], true, null]);
    expect(jouer(40, 2, 25)).toEqual([['possessionDe', 'possessionDe', 'possessionDe'], [['renard-doue', true]], true, null]);
  });
});

describe('Méditation (ADE3 69 l.9-11)', () => {
  const FOCALISATION: Combatant['skills'] = [{ id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 10 }];

  it.each([
    { de: 50, jeune: true },
    { de: 51, jeune: undefined },
  ])('l’espèce choisie avant le jet, jeune $jeune au d100 $de, non domptée', ({ de, jeune }) => {
    const { banc, id } = interludeDe(['harmonisation-aethyrique'], FOCALISATION);
    banc.actions.fenetreChoisir('interlude', 'activite', MEDITATION, id);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'possession', id).valeurs?.map((v) => [v.valeur, v.refus])).toEqual(ESPECES.map((e) => [e, null]));
    pratiquer(banc.getState, id, MEDITATION);
    expect(testOuvert(banc.getState()), 'sans espèce choisie, rien ne se jette').toBeNull();
    pratiquer(banc.getState, id, MEDITATION, { possession: 'hermine-douee' });
    expect(testOuvert(banc.getState())).toMatchObject({ difficulty: 'complexe' });
    confirmerLeTestDuFlow(banc, true, 1);
    expect(poser(banc, de)).toBe('possessionDe');
    expect(betes(banc).map((b) => [especeDe(b), b.jeune, domptee(b)])).toEqual([['hermine-douee', jeune, false]]);
  });
});
