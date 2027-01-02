/**
 * MENDIER (`LDB 09 l.97-99`) — l'Activité, entrée d'offre jouée par son Flow, et les pièces de vocabulaire qu'elle
 * demande au socle : le terme `{dr}` d'une `Formula`, l'op `money` (bourse PERSONNELLE), les modificateurs de situation
 * d'un Test de flux (`modificateurs`), la Condition `status` au Statut d'entrée de la carrière, et l'op `rollThreshold`
 * dont le dé passe par la porte des jets.
 *
 * RAW verbatim, `LDB 09 l.97` :
 * « Un Test réussi vous vaudra un nombre de sous de cuivre égal à votre Bonus de Sociabilité x DR par
 * heure de la part des passants […] Si vous n'obtenez pas de DR, mais que vous réussissez quand même
 * le Test, vous ne réussissez à glaner qu'un sou. Un Échec Stupéfiant (-6) signifie que vous vous êtes
 * peut-être attiré des ennuis […] »
 * `l.99` : « les Personnages surpris à mendier par leurs pairs ou associés perdront probablement leur
 * Statut, à moins qu'ils n'aient déjà une Carrière de Mendiant, ou une autre Carrière sans ressources. »
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, draineEtapes, poseSansEffet } from './cascade.testkit';
import { createHero } from '../engine/character';
import { adresseDeCreation } from '../engine/adresseDeCreation';
import { toBrass } from '../engine/money';
import { bourseOf, bourseBrass } from '../engine/bourse';
import { applyOps } from '../engine/ops';
import { resolveFormula } from '../engine/formule';
import { FORMULA_OBJECT_KEYS, type Formula } from '../engine/ops/formules';
import { activityById, activityAvailableAt } from '../engine/activities';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { schema as activitiesSchema } from '../data/schemas/defs/regles/activities';
import { actorStatus, statusMeets, statutTenu } from '../engine/social';
import { aPassifVisible } from '../engine/trauma';
import { buildActorView } from '../engine/actorView';
import { ACTIVITIES, careers } from '../data';
import { versDisque } from '../data/schemas/grammaire/prose';
import { interludeCatalog } from './interlude/catalogue';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import type { WorldMap } from './worldMap';
import { confirmerLeTestDuFlow, pratiquer } from './interlude.testkit';
import type { CascadeStep } from './pendings/cascade';
import { evalCondition } from '../engine/conditionsDuFlux';
import { type FlowTest } from '../engine/flowCore';
import { testValue, testValueParts } from '../engine/skills';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { faitsDe } from '../engine/faits';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { pointsDesEffets } from '../engine/auStatut.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { testOuvert } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Humains (Reiklander), « Affable *ou* Perspicace » (LDB 06 l.174) : Perspicace, la Sociabilité reste nue. */
const PERSPICACE = { [adresseDeCreation.especeTalent(0)]: { id: 'perspicace' } };

/** Le gain RAW de Mendier, tel qu'authoré : (Bonus de Sociabilité × DR) × heures. */
const GAIN: Formula = {
  times: {
    of: { times: { of: { bonusOf: 'sociabilite' }, facteur: { dr: true } } },
    facteur: { rule: 'mendier-heures-par-jour' },
  },
};

function heros(soc: number): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Mendiant', seed: 1, speciesTalentChoices: PERSPICACE });
  h.characteristics.sociabilite = soc;
  return h;
}

describe('Formula `{dr}` — le DR du Test courant (LDB 09 l.97 « Bonus de Sociabilité x DR »)', () => {
  it('BSoc 4, DR 3 → 12 ; le facteur d’heures multiplie ensuite', () => {
    const h = heros(45); // Bonus de Sociabilité = 4
    expect(resolveFormula({ times: { of: { bonusOf: 'sociabilite' }, facteur: { dr: true } } }, h, undefined, undefined, undefined, undefined, undefined, { issue: issueDeMarge(3) })).toBe(12);
    reglerLaPartie('mendier-heures-par-jour', 4);
    expect(resolveFormula(GAIN, h, undefined, undefined, undefined, undefined, undefined, { issue: issueDeMarge(3) })).toBe(48);
    retablirLaPartie('mendier-heures-par-jour');
  });

  it('hors contexte de Test (aucun DR passé) : 0, jamais NaN', () => {
    const h = heros(45);
    const n = resolveFormula(GAIN, h);
    expect(Number.isNaN(n)).toBe(false);
    expect(n).toBe(0);
  });

  it('`dr` est DÉCLARÉE aux clés de Formula — la garde de données la connaît', () => {
    expect([...FORMULA_OBJECT_KEYS]).toContain('dr');
  });
});

/**
 * MUTATION (op `money`) : rebrancher `applyOps` sur `o.brass` au lieu de `o.montant.brass`
 * (`engine/ops/objets.ts` op `money`) — les quatre `it` de ce bloc tombent (`bourseBrass` reste à 0, la
 * `Formula` n'est plus trouvée). Le NOM de la charge est le contrat (`monnaie-forme-unique`, sonde A).
 */
describe('op `money` — la bourse PERSONNELLE de la cible (bourse = trapping, LDB 61 l.29)', () => {
  it('crédite un héros qui n’a PAS de bourse : l’instance est créée', () => {
    const h = heros(45);
    poserLInventaire(h, (h.items ?? []).filter((i) => i.trappingId !== 'bourse'));
    expect(bourseOf(h)).toEqual({ gold: 0, silver: 0, brass: 0 });
    const lignes = applyOps(h, [{ op: 'money', montant: { brass: 37 } }], { auteurId: null, idNeuf: idsDeTest, label: 'Mendier' });
    expect(bourseBrass(h)).toBe(37);
    expect(h.items!.some((i) => i.trappingId === 'bourse')).toBe(true);
    expect(faitsDe(lignes)).toEqual([expect.objectContaining({ genre: 'argent', cible: h.id, valeur: 37 })]);
  });

  it('débit BORNÉ à 0 : la bourse tombe à zéro ET le fait dit ce qui a RÉELLEMENT été perdu', () => {
    const h = heros(45);
    poserLInventaire(h, (h.items ?? []).filter((i) => i.trappingId !== 'bourse'));
    applyOps(h, [{ op: 'money', montant: { brass: 10 } }], { auteurId: null, idNeuf: idsDeTest });
    const lignes = applyOps(h, [{ op: 'money', montant: { brass: -50 } }], { auteurId: null, idNeuf: idsDeTest });
    expect(bourseBrass(h)).toBe(0);
    // Le solde ne descend pas sous 0 : le fait porte les 10 sous réellement retirés, pas les 50 demandés.
    expect(faitsDe(lignes)).toEqual([expect.objectContaining({ genre: 'argent', cible: h.id, valeur: -10 })]);
  });

  it('le montant est une `Formula` : `{dr}` y entre par `ctx.issue`', () => {
    const h = heros(45);
    poserLInventaire(h, (h.items ?? []).filter((i) => i.trappingId !== 'bourse'));
    reglerLaPartie('mendier-heures-par-jour', 4);
    applyOps(h, [{ op: 'money', montant: { brass: GAIN } }], { auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(3) });
    expect(bourseBrass(h)).toBe(48);
    retablirLaPartie('mendier-heures-par-jour');
  });
});

describe('Exemption de Statut (LDB 09 l.99) — DÉRIVÉE du registre des carrières, jamais listée', () => {
  /** La Condition d'exposition de Mendier : un Statut d'ENTRÉE de carrière d'au moins Bronze 1. */
  const EXPOSE = { kind: 'status', atLeast: { tier: 'bronze', standing: 1 }, who: 'any', carriere: 'entree' } as const;
  const juge = (h: Combatant) => evalCondition(EXPOSE, { flags: {}, gameTime: 0, party: [h] });
  /** Les carrières dont le Statut d'ENTRÉE (niveau 1) n'atteint pas Bronze 1 : « sans ressources ». */
  const sansRessources = careers
    .map((c) => c.id)
    .filter((id) => !statusMeets(statutTenu({ career: id, careerLevel: 1 }), { tier: 'bronze', standing: 1 }));

  it('le registre en porte au moins une, et Mendiant en est', () => {
    expect(sansRessources.length).toBeGreaterThan(0);
    expect(sansRessources).toContain('mendiant');
  });

  it('une Carrière sans ressources n’est pas exposée ; les autres le sont', () => {
    for (const id of sansRessources) {
      const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: id, label: id, seed: 1, speciesTalentChoices: PERSPICACE });
      expect(juge(h), `exempté : ${id}`).toBe(false);
    }
    expect(juge(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'S', seed: 1, speciesTalentChoices: PERSPICACE }))).toBe(true);
  });

  /** MUTATION : lire `actorStatus(m)` sans `carriere: 'entree'` (`engine/flowCore.ts`, case `status`) — le Mendiant monté
   *  au niveau 4 atteint Bronze et le `expect` tombe. */
  it('l’exemption lit le Statut d’ENTRÉE de la carrière, pas l’avancement du porteur', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'mendiant', label: 'M', seed: 1, speciesTalentChoices: PERSPICACE });
    h.careerLevel = 4;
    expect(statusMeets(actorStatus(h), { tier: 'bronze', standing: 1 }), 'témoin : le Mendiant monté atteint Bronze 1').toBe(true);
    expect(juge(h)).toBe(false);
  });
});

describe('Modificateurs de situation d’un Test de flux (LDB 09 l.97 : discours + apparence)', () => {
  /** Les modificateurs d'un Test de Charme : un discours toujours, une apparence sous lésion visible du jeteur. */
  const MODS: NonNullable<FlowTest['modificateurs']> = [
    { mod: { rule: 'mendier-discours' }, label: 'Discours' },
    { when: { kind: 'visiblePassive', who: 'target' }, mod: { rule: 'mendier-apparence-bonus' }, label: 'Apparence' },
  ];
  const ecart = (h: Combatant) => testValue(h, { skill: { id: 'charme' }, modificateurs: MODS }) - testValue(h, { skill: { id: 'charme' } });

  it('sans atteinte visible : seul le discours entre', () => {
    reglerLaPartie('mendier-discours', -10);
    reglerLaPartie('mendier-apparence-bonus', 10);
    expect(ecart(heros(45))).toBe(-10);
  });

  /** Vers du Reik (MSRC 55 l.74) : la cloque au VISAGE est la lésion apparente du catalogue —
   *  `symptoms.json › vers-du-reik.visiblePassive` gaté par `visibleLocations`. */
  function avecLesionVisible(loc: 'tete' | 'corps'): Combatant {
    const h = heros(45);
    h.diseases = [{
      id: 'ver-localise-de-test', phase: 'active', minutesLeft: 4320, durationMinutes: 4320,
      localisation: loc, symptoms: [{ symptom: 'vers-du-reik' }],
    }];
    return h;
  }

  /** MUTATION : retirer `modificateursDeSituation` de `testValue` (`engine/skills.ts`) — les deux écarts tombent à 0. */
  it('la lésion APPARENTE (tête) bascule le terme conditionnel ; la même lésion cachée (corps) non', () => {
    reglerLaPartie('mendier-discours', -10);
    reglerLaPartie('mendier-apparence-bonus', 10);
    expect(aPassifVisible(avecLesionVisible('tete'))).toBe(true);
    expect(aPassifVisible(avecLesionVisible('corps'))).toBe(false);
    expect(ecart(avecLesionVisible('tete'))).toBe(0); // −10 discours +10 apparence
    expect(ecart(avecLesionVisible('corps'))).toBe(-10); // témoin : rien de visible
  });

  /** MUTATION : retirer `!semble(c, 'sansTache', cat)` d'`aPassifVisible` (`engine/trauma.ts`) : la lésion se voit encore. EDOC 103 l.27 */
  it('sous l’Aspect sublime, la lésion ne se voit plus ; sous un leurre d’une autre forme, si', () => {
    reglerLaPartie('mendier-discours', -10);
    reglerLaPartie('mendier-apparence-bonus', 10);
    const sous = (forme: 'sansTache' | 'ordinaire'): Combatant => ({
      ...avecLesionVisible('tete'),
      activeEffects: [{ label: forme, source: { kind: 'sort', id: 'aspect-sublime' }, bonus: 0, duration: { scale: 'rounds', left: 4 }, passive: [{ op: 'inapercu', forme }] }],
    });
    expect([aPassifVisible(sous('sansTache')), aPassifVisible(sous('ordinaire'))]).toEqual([false, true]);
    expect([ecart(sous('sansTache')), ecart(sous('ordinaire'))]).toEqual([-10, 0]);
  });

  it('chaque terme RETENU est une ligne NOMMÉE de la décomposition du Test', () => {
    reglerLaPartie('mendier-discours', -10);
    reglerLaPartie('mendier-apparence-bonus', 20);
    const lignes = testValueParts(avecLesionVisible('tete'), { skill: { id: 'charme' }, modificateurs: MODS });
    expect(lignes.filter((l) => l.label === 'Discours' || l.label === 'Apparence').map((l) => [l.label, l.value])).toEqual([['Discours', -10], ['Apparence', 20]]);
  });
});

describe('Échec Stupéfiant (LDB 09 l.97 : « des ennuis ») — la bande RENVOIE à la table MAISON', () => {
  it('les trois volets NOMMÉS par le livre sont tirables, et seuls les deux premiers marquent le héros', () => {
    const table = findEffectTableById('mendier-ennuis', catalogueDuProcessus());
    expect(table.die).toEqual({ n: 1, sides: 10 });
    expect(table.entries.map((r) => `${r.min}-${r.max}`)).toEqual(['1-3', '4-7', '8-10']);
    reglerLaPartie('mendier-amende-sous', 12);
    for (const r of table.entries) {
      const h = heros(45);
      applyOps(h, [{ op: 'money', montant: { brass: 100 } }], { auteurId: null, idNeuf: idsDeTest });
      const pvAvant = h.wounds.current;
      const bourseAvant = bourseBrass(h);
      opsAuxDes(h, r.ops, { auteurId: null, idNeuf: idsDeTest }, desDuTest);
      const marque =
        h.wounds.current !== pvAvant || (h.conditions ?? []).length > 0 || bourseBrass(h) !== bourseAvant;
      expect(marque, r.label).toBe(r.ops.length > 0);
    }
    retablirLaPartie('mendier-amende-sous');
  });

  /**
   * Le volet des gardes de `mendier-ennuis` (`LDB 09 l.97`) porte une AMENDE et RIEN d'autre — le
   * champ `maison` de la table dit d'où vient ce choix, les deux branches de l'arbitrage étant
   * exclusives. Fait MESURÉ qui rend l'amende seule applicable : la table n'est tirée que par la
   * branche « échec à −6 DR » (`activities.json › mendier.resolution`), où aucune op `money` n'a rien
   * crédité — confisquer les sous du jour retirerait zéro.
   *
   * MUTATION : retirer l'op `money` de la rangée 1-3 de `tables.json` — les deux bourses restent à
   * leur solde d'entrée et les trois `expect` de montant tombent ; y remettre une op `condition`
   * fait tomber l'`expect` d'exclusivité.
   */
  it('le volet des GARDES prend une amende ÉDITABLE, bornée à zéro, et elle SEULE', () => {
    const gardes = findEffectTableById('mendier-ennuis', catalogueDuProcessus()).entries.find((r) => r.min === 1)!;
    reglerLaPartie('mendier-amende-sous', 30);
    const bourseNue = (soc: number, sous: number): Combatant => {
      const h = heros(soc);
      poserLInventaire(h, (h.items ?? []).filter((i) => i.trappingId !== 'bourse'));
      if (sous) applyOps(h, [{ op: 'money', montant: { brass: sous } }], { auteurId: null, idNeuf: idsDeTest });
      return h;
    };
    const riche = bourseNue(45, 100);
    applyOps(riche, gardes.ops, { auteurId: null, idNeuf: idsDeTest });
    expect(bourseBrass(riche), '100 − 30 d’amende').toBe(70);
    expect(gardes.ops.map((o) => o.op), 'la branche AMENDE exclut l’État de l’autre branche').toEqual(['money']);
    expect(riche.conditions ?? []).toEqual([]);

    const pauvre = bourseNue(45, 5);
    applyOps(pauvre, gardes.ops, { auteurId: null, idNeuf: idsDeTest });
    expect(bourseBrass(pauvre), 'on ne doit jamais d’argent').toBe(0);

    // La valeur vient de la RÈGLE, pas d'une constante : la changer change l'amende.
    reglerLaPartie('mendier-amende-sous', 7);
    const autre = bourseNue(45, 100);
    applyOps(autre, gardes.ops, { auteurId: null, idNeuf: idsDeTest });
    expect(bourseBrass(autre)).toBe(93);
    retablirLaPartie('mendier-amende-sous');
  });
});

/**
 * LIEU — `LDB 09 l.97` : « La Compétence de Charme peut être utilisée pour mendier dans les rues. »
 * Les rues sont PARTOUT : l'Activité est proposable à tout lieu de la carte du monde, et hors carte.
 *
 * MUTATION : poser `"where": ["altdorf"]` sur l'entrée `mendier` d'`activities.json` — les deux `it`
 * de ce bloc tombent (hors carte refusé, et tout lieu du paquet de test perd l'Activité).
 */
describe('Lieu — Mendier se fait « dans les rues » (LDB 09 l.97), donc PARTOUT', () => {
  it('l’entrée authorée ne porte aucun gate de lieu, et hors carte l’Activité reste proposable', () => {
    const def = activityById('mendier')!;
    expect(def.where, 'aucun id de lieu ne conditionne Mendier').toBeUndefined();
    expect(activityAvailableAt(def, null)).toBe(true);
  });

  it('proposable sur CHAQUE lieu du contenu du commun (population DÉRIVÉE de son paquet)', () => {
    const def = activityById('mendier')!;
    const lieux = paquetDeTest.worldMap.places.map((p) => p.id);
    expect(lieux.length, 'aucun lieu dérivé : la sonde ne mesurerait rien').toBeGreaterThan(0);
    expect(lieux.filter((id) => !activityAvailableAt(def, id)), 'lieu(x) où Mendier n’est pas proposable').toEqual([]);
  });
});

describe('Mendier de bout en bout, par le Flow de son offre (LDB 09 l.97-99)', () => {
  const carte = (): WorldMap => ({
    id: 'w', label: 'Carte',
    places: [{
      id: lieuDeTest('halle'), label: 'La Halle', pos: { x: 10, y: 10 }, scene: { id: testScene().id },
      taille: 2, richesse: 2, market: { produits: [] },
    }],
    routes: [],
  });

  /** Le groupe d'UN héros de `careerId` (Bonus de Sociabilité 4), l'intermède ouvert, « Dés fixés » allumé. */
  function intermede(careerId = 'soldat'): void {
    const a = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: 'A', seed: 1, speciesTalentChoices: PERSPICACE });
    a.characteristics.sociabilite = 45;
    banc = ouvrirLeBanc({ desFixes: true, graine: 13, etat: { party: [a] } });
    banc.getState().lancerLaScene(testScene());
    banc.setState({ worldMap: carte() });
    seedBattleRng(13);
    reglerLaPartie('mendier-heures-par-jour', 4);
    banc.getState().ouvrirLInterlude(3);
    draineCascade(banc.getState, 200, poseSansEffet);
  }

  beforeEach(() => intermede());

  const heroId = () => banc.getState().party[0].id;
  const bourse = () => toBrass(bourseOf(banc.getState().party[0]));
  const standing = () => pointsDesEffets(banc.getState().party[0]).reduce((n, p) => n + p, 0);

  /** Pratique Mendier, pose le Test (`success`, `sl`), puis draine : le d100 d'être surpris est posé à `surpris`, toute
   *  table tirée garde son dé. Rend les étapes jouées. */
  function joue(success: boolean, sl: number, surpris = 1): CascadeStep[] {
    pratiquer(banc.getState, heroId(), 'mendier');
    expect(testOuvert(banc.getState())?.actorId).toBe(heroId());
    confirmerLeTestDuFlow(banc, success, sl);
    return draineEtapes(banc.getState, 200, (e) => (e.de && !e.de.result && e.de.spec.sides === 100 ? surpris : undefined));
  }
  const tables = (etapes: CascadeStep[]) => etapes.flatMap((e) => (e.table ? [e.table.tableId] : []));
  const desDe100 = (etapes: CascadeStep[]) => etapes.filter((e) => e.de?.spec.sides === 100);

  it('l’Activité est au CATALOGUE d’interlude du lieu courant', () => {
    expect(interludeCatalog(banc.getState(), banc.getState().party[0]).map((d) => d.id)).toContain('mendier');
  });

  /** MUTATION : retirer `modificateurs` de la ligne montée du Test de scène (`effets/testDuFlux.preparerLeTestDeScene`) —
   *  la ligne « Discours » quitte les modificateurs du Test ouvert. */
  it('les modificateurs de situation du Test entrent à la ligne du Test ouvert', () => {
    reglerLaPartie('mendier-discours', -20);
    pratiquer(banc.getState, heroId(), 'mendier');
    expect((testOuvert(banc.getState())?.mods ?? []).filter((m) => m.label === 'Discours').map((m) => m.value)).toEqual([-20]);
    retablirLaPartie('mendier-discours');
  });

  it('réussite SANS DR (DR 0) : « vous ne réussissez à glaner qu’un sou »', () => {
    const avant = bourse();
    joue(true, 0);
    expect(bourse() - avant).toBe(1);
  });

  it('réussite à +3 DR : (Bonus de Sociabilité 4 × 3) × 4 heures = 48 sous', () => {
    const avant = bourse();
    joue(true, 3);
    expect(bourse() - avant).toBe(48);
  });

  it('Échec Stupéfiant (−7 ≤ −6) : aucun GAIN — la table des ennuis est tirée à la porte', () => {
    reglerLaPartie('mendier-amende-sous', 0); // l’amende est ÉDITABLE : à zéro, seule l’absence de gain se mesure ici
    const avant = bourse();
    expect(tables(joue(false, -7))).toEqual(['mendier-ennuis']);
    expect(bourse()).toBe(avant);
    retablirLaPartie('mendier-amende-sous');
  });

  it('échec ORDINAIRE (−2) : ni gain, ni table', () => {
    const avant = bourse();
    expect(tables(joue(false, -2))).toEqual([]);
    expect(bourse()).toBe(avant);
  });

  /** Le d100 d'être surpris par ses pairs se jette à la porte après le Test, quelle qu'en soit l'issue : il tombe
   *  à 101 − `mendier-surpris-pct` ou plus, soit `mendier-surpris-pct` chances sur 100.
   *  MUTATION : `rolled >= th.atLeast` évalué sur le seul littéral (`engine/ops/jets.ts`, op `rollThreshold`) — la
   *  formule n'est plus lue et le Standing ne baisse plus. */
  it.each([
    ['au seuil : surpris, −1 Standing', 66, -1],
    ['sous le seuil : rien', 65, 0],
  ] as const)('surpris à mendier, 35 %% — %s', (_cas, de, delta) => {
    reglerLaPartie('mendier-surpris-pct', 35);
    const avant = standing();
    const etapes = joue(false, -2, de);
    expect(desDe100(etapes)).toHaveLength(1);
    expect(standing() - avant).toBe(delta);
    retablirLaPartie('mendier-surpris-pct');
  });

  /** MUTATION : retirer le `si` de Statut d'entrée du Flow de Mendier — le Mendiant jette le d100. */
  it('une Carrière sans ressources ne jette aucun d100 d’être surpris (LDB 09 l.99)', () => {
    intermede('mendiant');
    reglerLaPartie('mendier-surpris-pct', 100);
    const avant = standing();
    expect(desDe100(joue(true, 0))).toEqual([]);
    expect(standing()).toBe(avant);
    retablirLaPartie('mendier-surpris-pct');
  });

  /**
   * L'ENJEU du gain — `LDB 23 l.164`, sous la règle `argent-a-gaspiller`. La clause d'« Argent à gaspiller » porte sur TOUTE pièce en
   * bourse à la clôture, sans exception pour la provenance : les sous mendiés y passent comme les
   * autres, et seul un dépôt bancaire y échappe. C'est ce que le `stake` de l'Activité annonce au
   * joueur AVANT qu'il n'engage son Activité.
   *
   * MUTATION : neutraliser la purge de bourse de `cloreLInterlude` (`noyau/interlude/cloture.ts`) — la bourse
   * garde ses 48 sous et le premier `expect` tombe ; retirer le dépôt du filet de survie fait tomber le
   * second.
   */
  it('le gain suit « Argent à gaspiller » : la bourse est vidée à la clôture, le dépôt bancaire SURVIT', () => {
    reglerLaPartie('argent-a-gaspiller', true);
    joue(true, 3);
    expect(bourse(), '(BSoc 4 × 3 DR) × 4 heures').toBe(48);
    banc.setState({ bank: [{ uid: 'depot-1', heroId: heroId(), kind: 'planque', brass: 60, rate: 5 }] });
    banc.getState().fenetreValider('interlude');
    draineCascade(banc.getState, 200, poseSansEffet);
    expect(bourse(), 'LDB 23 l.164 : les pièces restantes sont perdues').toBe(0);
    expect(banc.getState().bank).toEqual([{ uid: 'depot-1', heroId: banc.getState().party[0].id, kind: 'planque', brass: 60, rate: 5 }]);
    retablirLaPartie('argent-a-gaspiller');
  });
});

/**
 * `ActorView.visiblePassive` est PARESSEUX (`engine/actorView.ts`) : `aPassifVisible` rebalaie tout
 * le collecteur `passiveMods`, et la vue se rebâtit à CHAQUE évaluation de `Condition` — alors qu'une
 * seule famille de Condition le lit (le terme d'apparence de Mendier, LDB 09 l.97).
 *
 * MUTATION : remettre `visiblePassive: aPassifVisible(c)` à plat dans l'objet de `buildActorView` —
 * le balayage a lieu À LA CONSTRUCTION, donc `apres1 === avant` et le premier `expect` tombe.
 */
describe('Vue d’acteur — `visiblePassive` ne balaie qu’à la LECTURE, et une seule fois', () => {
  /** Compte les lectures de `traumas`, que `passiveMods` traverse à chaque balayage. */
  function sonde(): { h: Combatant; lectures: () => number } {
    const h = heros(45);
    const traumas = h.traumas ?? [];
    let n = 0;
    Object.defineProperty(h, 'traumas', { get: () => { n++; return traumas; }, configurable: true });
    return { h, lectures: () => n };
  }

  it('la construction ne déclenche rien ; le premier accès balaie ; le second est mémoïsé', () => {
    const { h, lectures } = sonde();
    const vue = buildActorView(h)!;
    const avant = lectures();
    expect(vue.visiblePassive).toBe(false);
    const apres1 = lectures();
    expect(apres1, 'lire `visiblePassive` déclenche le balayage').toBeGreaterThan(avant);
    void vue.visiblePassive;
    expect(lectures(), 'mémoïsé : le 2ᵉ accès ne rebalaie pas').toBe(apres1);
  });

  it('la VALEUR est inchangée, lésion apparente comprise, et survit à une copie à plat', () => {
    const malade = heros(45);
    malade.diseases = [{
      id: 'ver-localise-de-test', phase: 'active', minutesLeft: 4320, durationMinutes: 4320,
      localisation: 'tete', symptoms: [{ symptom: 'vers-du-reik' }],
    }];
    expect(buildActorView(malade)!.visiblePassive).toBe(true);
    expect({ ...buildActorView(malade)! }.visiblePassive, '`enumerable` : la copie à plat garde le champ').toBe(true);
    expect(buildActorView(heros(45))!.visiblePassive).toBe(false);
  });
});

/**
 * Un modificateur de situation d'un Test de flux est AFFICHÉ avant le jet : la valeur montrée EST celle qui
 * s'applique. Un terme tiré au jet (`{dice}`, `{rolled}`) rendrait l'écran menteur — la grammaire du champ
 * (`formuleSansTirageSchema`) le REFUSE, nominativement, sur la donnée réelle mutée, au chemin de l'Activité.
 */
describe('`modificateurs[].mod` d’un Test de flux est DÉTERMINISTE — garde de DONNÉE (#1612)', () => {
  const REELLES = versDisque(ACTIVITIES);
  /** Le premier modificateur de situation d'un Test du Flow de `a`, s'il en porte. */
  const premierModificateur = (a: { flow?: unknown }): { mod: unknown } | undefined => {
    const descend = (n: unknown): { mod: unknown } | undefined => {
      if (!n || typeof n !== 'object') return undefined;
      const mods = (n as { modificateurs?: { mod: unknown }[] }).modificateurs;
      if (mods?.length) return mods[0];
      for (const v of Object.values(n)) { const m = descend(v); if (m) return m; }
      return undefined;
    };
    return descend(a.flow);
  };
  const CIBLE = REELLES.findIndex((a) => premierModificateur(a) !== undefined);
  const dope = (mod: unknown) => {
    const m = structuredClone(REELLES);
    const premier = premierModificateur(m[CIBLE]);
    if (premier === undefined) throw new Error('aucune Activité à modificateur de situation : la sonde ne mesure rien.');
    Object.assign(premier, { mod });
    return m;
  };

  it('la donnée RÉELLE passe, et la cible des mutations existe', () => {
    expect(CIBLE).toBeGreaterThanOrEqual(0);
    expect(parserSousCatalogue(activitiesSchema, REELLES, catalogueDuProcessus()).success).toBe(true);
  });

  it('un `mod` à `{dice}` est REFUSÉ, et le message NOMME le terme et l’Activité', () => {
    const r = parserSousCatalogue(activitiesSchema, dope({ dice: { n: 1, sides: 10 } }), catalogueDuProcessus());
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.map((i) => i.message).join('\n')).toContain('{dice}');
      expect(r.error.issues[0].path.slice(0, 2), 'le refus porte au chemin de l’Activité').toEqual([CIBLE, 'flow']);
    }
  });

  it('un `mod` à `{rolled}` NICHÉ sous un `times` est REFUSÉ aussi — la garde descend la formule', () => {
    const r = parserSousCatalogue(activitiesSchema, dope({ times: { of: { rolled: true }, facteur: 2 } }), catalogueDuProcessus());
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message).join('\n')).toContain('{rolled}');
  });

  it('un `mod` à `{rule}` (la forme authorée) reste ACCEPTÉ', () => {
    expect(parserSousCatalogue(activitiesSchema, dope({ rule: 'mendier-discours' }), catalogueDuProcessus()).success).toBe(true);
  });
});
