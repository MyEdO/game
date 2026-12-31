/**
 * Les Talents à usage par séance, joués au banc sur des Talents de fixture : le Test sans modificateur négatif
 * (CRB 021 l.652), la réussite d'office contre une menace (CRB 021 l.514 ; LDB 10 l.1012-1016), l'objet prévu
 * (CRB 021 l.740 ; LDB 10) et les Blessures guéries en plus (CRB 021 l.534). #7376
 */
import { poserLIssue, soinTenu, validerLeSoin } from './soin.testkit';
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bourseOf } from '../engine/bourse';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { issuesOffertes } from '../engine/issueDeSeance';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Coeur } from '../engine/modeleDeProgression';
import { toBrass, fromBrass } from '../engine/money';
import { jeterLeTest, cibleDuTest } from '../engine/tests';
import type { MenaceId } from '../engine/menace';
import { entreeEnRencontre, sortieDeRencontre } from '../engine/persistence';
import { prendreLUsageDeSeance } from '../engine/usagesDeSeance';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, Difficulty } from '../engine/types';
import { garanti } from '../lib/garanti';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { testScene } from '../scenes/scene.testkit';
import { battleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { reluDans } from './combatDeTest.testkit';
import { applyEffects, runFlow } from './effets/effets';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { catalogueDuDuel, combatDeLElan, herosDeLElan } from './elanDuDuel.testkit';
import { initialNet, type Jeu } from './etat';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { jetsEnVue } from './jetsEnVue';
import { testFlow } from './monde/flow';
import { intentAllowedFor } from './netOwnership';
import { objetsPrevusEnVue, refusDeLObjetPrevu } from './objetPrevu';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { fermeturesDuFlux } from './verbesOuverts';
import { corruptionDue } from './corruptionDue.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLInventaire } from '../engine/items/pose';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];

const TALENT = 'talent-de-seance-de-fixture';
const SPEC = 'maladie';
const COEURS = ['4e', '5e'] as const;
const catAvec = (combat: NonNullable<Talent['combat']>, coeur: Coeur = '5e', reste: Partial<Talent> = {}, objets: Objet[] = []): Catalogue => catalogueAvec({
  'talents.json': [{ id: TALENT, type: 'talents', label: 'Talent de séance', source: sourceDuCoeur(coeur), max: 3, test: null, ...(Object.keys(combat).length ? { combat } : {}), ...reste }],
  ...(objets.length ? { 'trappings.json': objets } : {}),
}, { regles: {}, coeur });
const REUSSITE_AVANT = { op: 'issueDeSeance', issues: ['reussite'], moment: 'avantLeJet', menaceDeLInstance: true } satisfies NonNullable<Talent['passive']>[number];
const SANS_MALUS = { sansMalusParSeance: true } as const;

const heros = (over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => {
  const h = combattantDeTest({ id: 'H', camp: 'groupe', fortune: 0, talents: [{ talentId: TALENT, times: 1 }], ...over });
  h.characteristics.force = 40;
  return h;
};
const seul = (catalogue: Catalogue, h: Combatant = heros(), etat: Partial<Jeu> = {}): Banc => {
  const b = ouvrirLeBanc({ catalogue });
  b.setState({ party: [h], battle: null, mode: 'exploration', journal: [], pendingCascade: null, ...etat });
  return b;
};
const usages = (b: Banc, i = 0): Record<string, number> | undefined => b.getState().party[i].usagesDeSeance;
const ouvrirLeTest = (b: Banc, difficulty: Difficulty = 'difficile', menace?: MenaceId): void => {
  runFlow(b.getState, b.setState, testFlow({ characteristic: 'force', difficulty, noSupport: true, ...(menace ? { menace } : {}) }, EMPTY_FLOW, EMPTY_FLOW));
};
const ligneDuJet = (b: Banc) => {
  const [l] = jetsEnVue(b.getState())[0].lignes;
  if (l.genre !== 'test') throw new Error('un Test est attendu');
  return l;
};

describe('le Test sans modificateur négatif (CRB 021 l.652)', () => {
  /** Le Test de Force `difficulty` au dé `de`, levé ou non : sa cible annoncée, son DR, sa réussite. */
  const jouer = (coeur: Coeur, leve: boolean, difficulty: Difficulty, de: number, h = heros()) => {
    const b = seul(catAvec(SANS_MALUS, coeur), h);
    ouvrirLeTest(b, difficulty);
    if (leve) b.getState().jetJouerSansMalus('cascade', idDuTest(b.getState()));
    const annonce = ligneDuJet(b);
    imposerLesD100(de);
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    const p = testOuvert(b.getState())!;
    return { cible: annonce.cible, dit: annonce.sources?.map((s) => s.sens) ?? [], sl: p.sl, success: p.success, b };
  };

  it.each(COEURS)('au cœur %s, la Difficulté qui pénalise ne compte plus, avant le jet comme au résultat', (coeur) => {
    const nu = jouer(coeur, false, 'intermediaire', 23);
    const pese = jouer(coeur, false, 'difficile', 23);
    const leve = jouer(coeur, true, 'difficile', 23);
    expect(pese.sl, 'prémisse : la Difficulté pèse').toBeLessThan(nu.sl!);
    expect([leve.cible, leve.sl, leve.success]).toEqual([nu.cible, nu.sl, nu.success]);
    expect([pese.dit, leve.dit]).toEqual([[], ['sansMalus']]);
  });

  it('un Test que rien ne pénalise ne prend pas l’usage : le verbe se ferme et le geste est refusé', () => {
    const b = seul(catAvec(SANS_MALUS));
    ouvrirLeTest(b, 'accessible');
    expect(fermeturesDuFlux(b.getState(), 'cascade', idDuTest(b.getState())).jouerSansMalus).toBe('sansMalusALever');
    expect(ditParLeGeste(b, () => b.getState().jetJouerSansMalus('cascade', idDuTest(b.getState()))).refus).toEqual({ motif: 'jetFerme', fermeture: 'sansMalusALever' });
    expect(usages(b)).toBeUndefined();
  });

  it('sans le Talent, le verbe n’est pas offert ; le dé tombé, il est trop tard', () => {
    const sans = seul(catAvec(SANS_MALUS), heros({ talents: [] }));
    ouvrirLeTest(sans);
    expect(fermeturesDuFlux(sans.getState(), 'cascade', idDuTest(sans.getState())).jouerSansMalus).toBe('nonOffert');
    const { b } = jouer('5e', false, 'difficile', 23);
    expect(fermeturesDuFlux(b.getState(), 'cascade', idDuTest(b.getState())).jouerSansMalus).toBe('jetLance');
  });

  it('une fois par séance : l’usage se dit, se sauvegarde, ferme le Test suivant, et la séance neuve le rend', () => {
    const { b } = jouer('5e', true, 'difficile', 23);
    expect(b.getState().journal.filter((e) => e.sorte === 'usageDeSeance')).toHaveLength(1);
    expect(fermeturesDuFlux(b.getState(), 'cascade', idDuTest(b.getState())).jouerSansMalus).toBe('jetLance');
    b.getState().jetValider('cascade');
    const { catalogue } = b.getState();
    chargerSurLeBanc(b, sauverLeBanc(b));
    expect(usages(b)).toEqual({ [TALENT]: 1 });
    b.setState({ catalogue });
    ouvrirLeTest(b);
    expect(fermeturesDuFlux(b.getState(), 'cascade', idDuTest(b.getState())).jouerSansMalus).toBe('usageDeSeancePris');
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    b.getState().jetValider('cascade');
    b.getState().restaurerLaFortune();
    expect(usages(b)).toBeUndefined();
    ouvrirLeTest(b);
    expect(fermeturesDuFlux(b.getState(), 'cascade', idDuTest(b.getState())).jouerSansMalus).toBeNull();
  });

  it('l’usage pris pendant une rencontre reste pris au sortir d’elle', () => {
    const h = heros();
    const enCombat = entreeEnRencontre(h, []);
    prendreLUsageDeSeance(enCombat, { id: TALENT });
    expect(sortieDeRencontre(h, enCombat, []).usagesDeSeance).toEqual({ [TALENT]: 1 });
  });

  it('en coop, seul le siège du porteur le prend', () => {
    const b = seul(catAvec(SANS_MALUS));
    ouvrirLeTest(b);
    const s: Jeu = { ...b.getState(), net: { ...initialNet(), mode: 'hote', seats: [0, 1], ownership: { H: 1 } } as Jeu['net'] };
    expect([0, 1].map((siege) => intentAllowedFor(s, siege, 'jetJouerSansMalus', ['cascade', idDuTest(s)]))).toEqual([false, true]);
  });

  describe('à l’attaque, dont les modificateurs de DR se comptent après le dé', () => {
    const attaque = (leve: boolean) => {
      const b = ouvrirLeBanc({ catalogue: catalogueDuDuel({ regles: {}, coeur: '5e' }, { talents: [
        { id: TALENT, type: 'talents', label: TALENT, desc: '', source: sourceDuCoeur('5e'), max: 1, test: null, combat: SANS_MALUS }] }) });
      b.getState().ensemencerLeTirage(3);
      const { H: [H], E: [E] } = combatDeLElan(b, testScene(), [herosDeLElan()], 1);
      reluDans(b.getState, H).talents = [{ talentId: TALENT, times: 1 }];
      reluDans(b.getState, E).pos = { ...reluDans(b.getState, H).pos!, x: reluDans(b.getState, H).pos!.x + 1 };
      const order = [H.id, E.id];
      b.setState({ battle: { ...b.getState().battle!, order, baseOrder: order, turn: 0 } });
      cliquerSurLeCombattant(b.getState, E.id, { confirm: true });
      b.getState().jetRegler('cascade', 'localisation', 'tete', idDeLAttaque(b.getState()));
      expect(attaqueEnCours(b.getState())?.location, 'prémisse : la Tête visée').toBe('tete');
      if (leve) b.getState().jetJouerSansMalus('cascade', idDeLAttaque(b.getState()));
      const { cible } = ligneDuJet(b);
      imposerLesD100(31, 99);
      lancerLAttaque(b.getState());
      const r = attaqueEnCours(b.getState())?.result ?? defenseEnCours(b.getState())?.result;
      return { cible, usages: reluDans(b.getState, H).usagesDeSeance, sl: garanti(r?.attackerDetail, H.id, 'jet d’attaque').sl };
    };
    it('viser la Tête ne coûte plus rien', () => {
      const pese = attaque(false);
      const leve = attaque(true);
      expect(pese.usages).toBeUndefined();
      expect(leve.usages).toEqual({ [TALENT]: 1 });
      expect(leve.sl).toBeGreaterThan(pese.sl);
    });
  });
});

describe('la réussite d’office contre une menace, prise avant le jet (CRB 021 l.514)', () => {
  const AVANT: Partial<Talent> = { passive: [REUSSITE_AVANT], specs: [SPEC, 'poison'].map((id) => ({ id, label: id })) as Talent['specs'], test: { matches: [{ menaceDeLInstance: true, apresLUsage: true, donne: 'avantage' }] } };
  const cat = catAvec({}, '5e', AVANT);
  const immunise = (over: Parameters<typeof combattantDeTest>[0] = {}) => heros({ talents: [{ talentId: TALENT, spec: SPEC, times: 1 }], ...over });
  /** L'Exposition en cours menace de `SPEC`. */
  const contreLaMenace = (b: Banc) => {
    const p = b.getState().pendingCascade!;
    b.setState({ pendingCascade: { ...p, participants: p.participants.map((e) => ({ ...e, participants: e.participants!.map((r) => ({ ...r, menace: SPEC as MenaceId })) })) } });
  };
  const contre = (b: Banc, menace: string) => ouvrirLeTest(b, 'intermediaire', menace as MenaceId);

  it('réussit au DR +0, compte l’usage, puis donne l’Avantage à tout autre Test contre cette menace', () => {
    const b = seul(cat, immunise());
    contre(b, SPEC);
    imposerLesD100(72);
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    expect(testOuvert(b.getState())?.roll, 'sans l’usage, aucun Avantage').toBe(72);
    b.getState().jetValider('cascade');
    const exposer = () => applyEffects(b.getState, b.setState, [{ type: 'corruptionExposure', niveau: 'majeure', nature: 'physique', heroId: 'H' }]);
    exposer();
    contreLaMenace(b);
    b.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(b.getState())!.heroId);
    expect(corruptionDue(b.getState())).toMatchObject({ success: true, sl: 0 });
    expect(usages(b)).toEqual({ [`${TALENT}|${SPEC}`]: 1 });
    b.getState().jetValider('cascade');
    expect(b.getState().party[0].corruption, 'Majeure à +0 DR : CRB 043 l.40').toBe(2);
    contre(b, SPEC);
    imposerLesD100(72);
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    expect(testOuvert(b.getState())?.roll, '72 se lit 27').toBe(27);
    b.getState().jetValider('cascade');
    contre(b, 'poison');
    imposerLesD100(72);
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    expect(testOuvert(b.getState())?.roll, 'une autre menace').toBe(72);
  });

  it('le dé tombé, il est trop tard ; au moment « à tout moment » du LDB, l’échec se rattrape', () => {
    const essai = (catalogue: Catalogue) => {
      const b = seul(catalogue, immunise());
      applyEffects(b.getState, b.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: 'H' }]);
      contreLaMenace(b);
      imposerLesD100(98);
      b.getState().jetLancer('cascadeEnBande', corruptionDue(b.getState())!.heroId);
      return fermeturesDuFlux(b.getState(), 'cascadeEnBande', 'H').deciderLIssue;
    };
    expect([essai(cat), essai(catAvec({}, '4e', { specs: AVANT.specs, passive: [{ ...REUSSITE_AVANT, moment: 'toutMoment', dr: { bonusOf: 'endurance' } }] }))]).toEqual(['jetLance', null]);
  });
});

describe('un porteur qu’aucun siège ne tient use de ses Talents de lui-même', () => {
  const pnj = (over: Parameters<typeof combattantDeTest>[0]) => combattantDeTest({ id: 'P', camp: 'neutre', ...over });
  const jeter = (c: Combatant, malus: number, menace?: string) => jeterLeTest({
    porteur: c.id, teste: { characteristic: 'force' }, malus: { valeur: 0, dr: malus }, ...(menace ? { menace: menace as never } : {}),
  }, cibleDuTest(50 as never, 'intermediaire'), battleRng());

  it('la levée au premier Test qui le pénalise, une fois ; jamais sur un Test sans malus', () => {
    const p = pnj({ talents: [{ talentId: TALENT, times: 1 }] });
    const b = seul(catAvec(SANS_MALUS), heros({ talents: [] }));
    b.setState({ party: [b.getState().party[0], p] });
    expect([jeter(p, 0).sources ?? [], usages(b, 1)]).toEqual([[], undefined]);
    expect(jeter(p, -2).sources?.map((s) => s.sens)).toEqual(['sansMalus']);
    expect(usages(b, 1)).toEqual({ [TALENT]: 1 });
    expect(jeter(p, -2).sources ?? []).toEqual([]);
  });

  it('le Test qui prend l’usage prend aussi l’effet de son prochain Test (VDM 33 l.203)', () => {
    const p = pnj({ talents: [{ talentId: TALENT, times: 1 }], activeEffects: [{ label: 'Essai', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'testMod', amount: 2, unite: 'dr', characteristic: 'force', usage: 'prochain' }] }] as never });
    const b = seul(catAvec(SANS_MALUS), heros({ talents: [] }));
    b.setState({ party: [b.getState().party[0], p] });
    jeter(p, -2);
    expect([usages(b, 1), b.getState().party[1].activeEffects]).toEqual([{ [TALENT]: 1 }, []]);
  });

  it('la réussite d’office au premier Test contre sa menace, une fois ; jamais contre une autre', () => {
    const p = pnj({ talents: [{ talentId: TALENT, spec: SPEC, times: 1 }] });
    const b = seul(catAvec({}, '5e', { passive: [REUSSITE_AVANT], specs: [{ id: SPEC, label: SPEC }] as Talent['specs'] }), heros({ talents: [] }));
    b.setState({ party: [b.getState().party[0], p] });
    expect(jeter(p, 0, 'poison').dOffice).toBeUndefined();
    expect(jeter(p, 0, SPEC)).toMatchObject({ dOffice: true, success: true, sl: 0 });
    expect(jeter(p, 0, SPEC).dOffice).toBeUndefined();
    expect(usages(b, 1)).toEqual({ [`${TALENT}|${SPEC}`]: 1 });
  });

  it('l’échec d’office n’est jamais pris', () => {
    const p = pnj({ talents: [{ talentId: TALENT, spec: SPEC, times: 1 }] });
    const b = seul(catAvec({}, '5e', { passive: [{ ...REUSSITE_AVANT, issues: ['echec'] }], specs: [{ id: SPEC, label: SPEC }] as Talent['specs'] }), heros({ talents: [] }));
    b.setState({ party: [b.getState().party[0], p] });
    expect(issuesOffertes(p, { menace: SPEC }, b.getState().catalogue).map((o) => [o.issue, o.avantLeJet]), 'prémisse : offert').toEqual([['echec', true]]);
    expect(jeter(p, 0, SPEC).dOffice).toBeUndefined();
    expect(usages(b, 1)).toBeUndefined();
  });

  it('en combat, l’attaquant du moteur la prend à sa première attaque qui pèse, et garde l’usage pris', () => {
    const b = ouvrirLeBanc({ catalogue: catalogueDuDuel({ regles: {}, coeur: '5e' }, { talents: [
      { id: TALENT, type: 'talents', label: TALENT, desc: '', source: sourceDuCoeur('5e'), max: 1, test: null, combat: SANS_MALUS }] }) });
    b.getState().ensemencerLeTirage(3);
    const { H: [H], E: [E] } = combatDeLElan(b, testScene(), [herosDeLElan()], 1);
    const e = reluDans(b.getState, E);
    e.talents = [{ talentId: TALENT, times: 1 }];
    poserLEtat(e, 'extenue', 1, b.getState().catalogue);
    e.pos = { ...reluDans(b.getState, H).pos!, x: reluDans(b.getState, H).pos!.x + 1 };
    jouerLeTourDeLIA(b, H.id, E.id);
    expect(reluDans(b.getState, E).usagesDeSeance).toEqual({ [TALENT]: 1 });
    expect(b.getState().battle!.log.filter((l) => l.entree.sorte === 'usageDeSeance')).toHaveLength(1);
  });

  it('un héros tenu par un siège ne l’engage pas sans son joueur', () => {
    const h = heros();
    const b = seul(catAvec(SANS_MALUS), h);
    jeter(h, -2);
    expect(usages(b)).toBeUndefined();
  });
});

describe('l’objet prévu (CRB 021 l.740 ; LDB 10)', () => {
  const objet = (id: string, over: Partial<Objet> = {}): Objet => ({
    id, type: 'trappings', label: id, accord: 'masculin', categorie: 'autre', subType: null, enc: 0, qualities: [], availability: 'commune', price: { gold: 0, silver: 1, brass: 0 }, source: sourceDuCoeur('4e'), ...over,
  } as Objet);
  const FLASQUE = 'flasque-de-fixture', RARE = 'rare-de-fixture', LOURD = 'lourd-de-fixture', SANS_PRIX = 'sans-prix-de-fixture';
  const OBJETS = [objet(FLASQUE), objet(RARE, { availability: 'rare' }), objet(LOURD, { enc: 1 }), objet(SANS_PRIX, { price: null })];
  const prevoyance = (coeur: Coeur) => catAvec({ objetPrevu: { encMax: 0, parSeance: 1, ...(coeur === '5e' ? { puisChance: 1 } : {}), disponibilites: ['commune'], maison: 'Fixture.' } }, coeur, {}, OBJETS);
  const riche = (sous: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => {
    const h = heros(over);
    poserLInventaire(h, [{ ...garanti(itemFromTrappingById('bourse', idsDeTest, undefined, undefined, catalogueDuBanc()), 'bourse', 'Bourse'), money: fromBrass(sous) }]);
    return h;
  };
  const tirer = (b: Banc, id = FLASQUE): RaisonDuRefus | null => ditParLeGeste(b, () => b.getState().prendreDansSesPoches('H', id)).refus;
  const etat = (b: Banc) => { const h = b.getState().party[0]; return [toBrass(bourseOf(h)), h.items!.filter((i) => i.trappingId === FLASQUE).length, h.fortune, h.usagesDeSeance]; };
  const QUI = heros().label as never;

  it('au 5e : une fois sans rien, puis un Point de Chance par usage, refusé sans Chance ; le prix part de sa bourse', () => {
    const b = seul(prevoyance('5e'), riche(100, { fortune: 1 }));
    expect([tirer(b), etat(b)]).toEqual([null, [88, 1, 1, { [TALENT]: 1 }]]);
    expect([tirer(b), etat(b)]).toEqual([null, [76, 2, 0, { [TALENT]: 2 }]]);
    expect([tirer(b), etat(b)]).toEqual([{ motif: 'objetPrevuEpuise', qui: QUI }, [76, 2, 0, { [TALENT]: 2 }]]);
  });

  it('au 4e : une fois par niveau et par séance, la Chance n’y ajoute rien', () => {
    const b = seul(prevoyance('4e'), riche(100, { fortune: 3, talents: [{ talentId: TALENT, times: 2 }] }));
    expect([tirer(b), tirer(b), tirer(b)]).toEqual([null, null, { motif: 'objetPrevuEpuise', qui: QUI }]);
    expect(etat(b)).toEqual([76, 2, 3, { [TALENT]: 2 }]);
  });

  it.each([RARE, LOURD, SANS_PRIX])('%s ne tient pas dans ses poches', (id) => {
    const b = seul(prevoyance('5e'), riche(1000));
    expect(tirer(b, id)).toEqual({ motif: 'objetPrevuHorsDesPoches', qui: QUI, objet: id });
    expect(usages(b)).toBeUndefined();
    expect(objetsPrevusEnVue(b.getState(), 'H')!.offre.choix.map((c) => c.cible.id)).not.toContain(id);
  });

  it('sans argent ou sans le Talent, rien ne sort et rien ne se compte ; l’offre dit le même refus que le geste', () => {
    const b = seul(prevoyance('5e'), riche(0));
    const refus = tirer(b);
    expect(refus).toMatchObject({ motif: 'bourseDuHerosInsuffisante' });
    expect(objetsPrevusEnVue(b.getState(), 'H')!.offre.choix.find((c) => c.cible.id === FLASQUE)!.refus).toEqual(refus);
    expect(usages(b)).toBeUndefined();
    const sans = seul(prevoyance('5e'), riche(100, { talents: [] }));
    expect([tirer(sans), objetsPrevusEnVue(sans.getState(), 'H')]).toEqual([{ motif: 'objetPrevuSansTalent', qui: QUI }, null]);
    expect(refusDeLObjetPrevu(sans.getState().party[0], FLASQUE, prevoyance('5e'))).toMatchObject({ motif: 'objetPrevuSansTalent' });
  });

  it('Inconscient ou mort, il ne tire rien de ses poches (LDB 16 l.113 ; #7580)', () => {
    for (const etat of [{ dead: true }, { conditions: [{ id: 'inconscient', value: 1 }] }] as Parameters<typeof combattantDeTest>[0][]) {
      const b = seul(prevoyance('5e'), riche(100, etat));
      expect([tirer(b), objetsPrevusEnVue(b.getState(), 'H')!.offre.refus]).toEqual([{ motif: 'unableToAct' }, { motif: 'unableToAct' }]);
    }
  });

  it('la fiche l’offre sur le Talent', () => {
    const b = seul(prevoyance('5e'), riche(100));
    const s = b.getState();
    expect(JSON.stringify(zonesDeLEtat(s, { fiche: { porteur: 'H', objet: `talent/${TALENT}` } }))).toContain('prendreDansSesPoches');
  });
});

describe('les Blessures guéries en plus par Test (CRB 021 l.534)', () => {
  const cat = catAvec({ guerisonEnPlus: 2 });
  const GUERISON = [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] as never;
  const soigner = (healerId: 'H' | 'A', success: boolean) => {
    const b = seul(cat, heros({ wounds: blessuresDeBase(20, 5), skills: healerId === 'H' ? GUERISON : [] }));
    const bandages = garanti(itemFromTrappingById('bandages', idsDeTest), 'bandages', 'Bandages');
    const autre = combattantDeTest({ id: 'A', camp: 'groupe', skills: healerId === 'A' ? GUERISON : [], items: [bandages] });
    b.setState({ party: [b.getState().party[0], autre], medic: { patientId: 'H' } });
    poserLIssue(b, { roll: 20, success: verdictFixe(success), sl: drFixe(success ? 2 : -2) });
    expect(soinTenu(b.getState())?.healerId).toBe(healerId);
    validerLeSoin(b);
    return b.getState().party[0].wounds.current - 5;
  };
  it('le porteur qui se soigne lui-même en guérit deux de plus ; soigné par un autre, non ; à l’échec, rien', () => {
    const parUnAutre = soigner('A', true);
    expect(parUnAutre, 'prémisse : le soin guérit').toBeGreaterThan(0);
    expect(soigner('H', true)).toBe(parUnAutre + 2);
    expect(soigner('H', false)).toBe(soigner('A', false));
  });
});
