/**
 * La Résistance à la Magie, les attributs des Domaines et des Dieux Sombres et l'offre des Sorts sous le cœur 5e, sur la
 * donnée du jeu ; 4e en regard. CRB 021 l.394 ; CRB 070 l.71, l.95-109, l.139 ; CRB 071 l.79, l.219, l.507 ; CRB 072 l.9, l.81, l.148 ;
 * CRB 074 l.11, l.39, l.61 ; CRB 115 l.174
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { applyMiscast } from './combat/contrecoupDuSort';
import { toucherLesCouverts } from './combat/sortSurCible';
import { buildAiInput } from './combat/vueIA';
import { effectiveSpellOf } from './combat/surincantation';
import { etapeDeFocalisation } from './combat/etapesDuMage';
import { jetNaturelDIncantation, refusDuLancer } from './combat/incantation';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { interludeCatalog } from './interlude/catalogue';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { pratiquer } from './interlude.testkit';
import { HORIZON_DE_BENEFICE } from './monde/pesees';
import { spellActionValue } from './monde/valeurDUneManoeuvre';
import { MELEE } from './combatDeTest.testkit';
import type { BattleState } from './etatDeBataille';
import type { IncantationEnCours } from './pendings/incantation';
import type { Combatant } from '../engine/types';
import { applyOps } from '../engine/ops';
import type { CastResult } from '../engine/magic';
import { lignesDuTestDeMagie, resistanceAuTest } from '../engine/testDeMagie';
import { maitriseLaMalepierre } from '../engine/magic';
import { learnableSpells } from '../engine/grimoire';
import { incompatibiliteDe, refusDeLaPrise } from '../engine/acquisitionTalents';
import { coutDeLAugmentation } from '../engine/advancement';
import { modulationDeLaFiche, type JetDUneFiche } from '../engine/apportsDeLaFiche';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { cibleDuTest } from '../engine/tests';
import { drFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import { rollLine } from './ligneDeJet';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
const g = () => banc.getState();
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() }); });

type Fiche = Parameters<typeof combattantDeTest>[0];
const langue = { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 };
const focalisation = (spec?: string) => ({ id: 'focalisation', ...(spec ? { spec } : {}), characteristic: 'force-mentale', advances: 20 });
const arcanes = (spec: string) => ({ talentId: 'magie-des-arcanes', spec, times: 1 });
const pion = (id: string, over: Fiche = {}): Combatant => combattantDeTest({
  id, label: id, camp: 'ennemis', ...(over?.camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), weapons: [MELEE], wounds: blessuresDeBase(60), pos: { x: 12, y: 10 },
  characteristics: { intelligence: 50, 'force-mentale': 40, endurance: 30, sociabilite: 40, initiative: 40 }, ...over,
} as Fiche);
const mage = (over: Fiche = {}): Combatant => pion('w', { camp: 'groupe', pos: { x: 10, y: 10 }, skills: [langue], ...over } as Fiche);
const RESISTANTS = { traits: [{ id: 'resistance-a-la-magie' }] } as never as Fiche;
const TALENTUEUX = { talents: [{ talentId: 'resistance-a-la-magie', times: 1 }] } as never as Fiche;

function auCombat(...combatants: Combatant[]): Combatant[] {
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  banc.setState({ mode: 'battle', enSceneDepuis: 0, scene: emptyScene('magie', 40, 40), battle, party: combatants.filter((c) => c.camp === 'groupe'), pendingCascade: null });
  return g().battle!.combatants;
}
const vivant = (id: string): Combatant => garanti(g().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const sort = (id: string, cat: Catalogue = g().catalogue) => garanti(entreeDe('spells', id, cat), id, 'sort');
const reussi = (sl: number, over: Partial<CastResult> = {}): CastResult => ({ cast: true, roll: 21, target: 80, sl: drFixe(sl), isCritical: false, isFumble: false, ...over });
const lancer = (id: string, cibles: Combatant[], res = reussi(6), options: IncantationEnCours['optionsDeSurincantation'] = undefined) => {
  const joue = garanti(effectiveSpellOf({ spellId: id, optionsDeSurincantation: options }, vivant('w'), g().catalogue), id, 'sort joué');
  applyCast(banc.getState, banc.setState, PASSE, vivant('w'), cibles, joue, res, !!joue.missile, undefined, { optionsDeSurincantation: options });
};
const effets = (c: Combatant) => (c.activeEffects ?? []).flatMap((e) => (e.effectId ? [e.effectId] : []));
/** Le DR que la fiche de `c` apporte au Test `teste`. */
const drDe = (c: Combatant, teste: JetDUneFiche['teste'], ctx: Pick<JetDUneFiche, 'contexte' | 'psych' | 'menace'> = {}): number | undefined =>
  modulationDeLaFiche(c, { teste, ...ctx }, cibleDuTest(50), g().catalogue)?.dr;
const etat = (c: Combatant, id: string) => c.conditions.filter((x) => x.id === id).reduce((n, x) => n + (x.value ?? 0), 0);
const journal = () => g().battle!.log.map((l) => l.entree);

describe('la Résistance à la Magie au Test d’Incantation (CRB 115 l.174 ; CRB 021 l.394)', () => {
  it.each([
    ['le Trait', [RESISTANTS], -3], ['le Talent', [TALENTUEUX], -3], ['Trait et Talent ensemble', [{ ...RESISTANTS, ...TALENTUEUX }], -3],
    ['deux résistants et un ordinaire', [RESISTANTS, TALENTUEUX, {}], -3], ['personne', [{}, {}], 0],
  ])('%s : une seule fois', (_, fiches, dr) => {
    const cibles = fiches.map((f, i) => pion(`c${i}`, f));
    expect(resistanceAuTest(cibles, sort('carreau'), g().catalogue)).toBe(dr);
    expect(resistanceAuTest(cibles, sort('benediction-de-bataille'), g().catalogue), 'une Prière n’est pas un Sort').toBe(0);
    expect(resistanceAuTest(cibles, sort('carreau', catalogueDuBanc()), catalogueDuBanc()), '4e : la réduction reste à chaque cible').toBe(0);
  });

  it('le Test la compte sur la cible désignée, et l’IA la prévoit sur l’occupant d’une Zone', () => {
    const [w, r, o] = auCombat(mage({ camp: 'ennemis', spells: ['carreau', 'explosion'] } as Fiche), pion('r', { ...RESISTANTS, camp: 'groupe' } as Fiche), pion('o', { camp: 'groupe', pos: { x: 14, y: 10 } } as Fiche));
    const jet = (c: Combatant) => jetNaturelDIncantation(g(), { missile: true }, w, c, sort('carreau'), g().catalogue).env.resistance?.reduce((n, l) => n + l.dr, 0);
    expect([jet(r), jet(o)]).toEqual([-3, undefined]);
    const vues = buildAiInput(w, banc.getState).spells;
    const carreau = garanti(vues.find((s) => s.id === 'carreau'), 'carreau', 'sort vu'), explosion = garanti(vues.find((s) => s.id === 'explosion'), 'explosion', 'sort vu');
    expect(carreau.landProb(r)).toBeLessThan(carreau.landProb(o));
    expect(explosion.landProb(null, [o])).toBe(explosion.landProb(null));
    expect(explosion.landProb(null, [r, o])).toBeLessThan(explosion.landProb(null));
  });

  it('une Zone posée sur trois cibles ôte 3 DR une fois, dit une fois', () => {
    const [, a, b, c] = auCombat(mage(), pion('a', RESISTANTS), pion('b', TALENTUEUX), pion('c'));
    lancer('explosion', [a, b, c], reussi(6, { niRequired: 4 }));
    const dites = journal().filter((e) => e.sorte === 'etapeDuSort' && e.etape.etape === 'resistanceALaMagie');
    expect(dites).toHaveLength(1);
    expect(dites[0]).toMatchObject({ etape: { reduction: 3 } });
    expect(new Set([a, b, c].map((x) => vivant(x.id).wounds.current)), 'le Sort retombe sous son NI pour les trois').toEqual(new Set([60]));
  });

  it('un impact différé la compte à sa chute, une fois pour ceux qu’il couvre, pas à sa pose', () => {
    const centre = { x: 12, y: 10 };
    const [, a, b] = auCombat(mage(), pion('a', RESISTANTS), pion('b', TALENTUEUX));
    const comete = garanti(effectiveSpellOf({ spellId: 'comete-de-cassandora' }, vivant('w'), g().catalogue), 'comete-de-cassandora', 'sort joué');
    applyCast(banc.getState, banc.setState, PASSE, vivant('w'), [], comete, reussi(6, { niRequired: 4 }), true, undefined, { pose: { centre, cases: [centre], forme: { kind: 'disque', rayon: 0 } } });
    const reductions = (l: ReturnType<typeof journal>) => l.flatMap((e) => (e.sorte === 'etapeDuSort' && e.etape.etape === 'resistanceALaMagie' ? [e.etape.reduction] : []));
    expect(reductions(journal())).toEqual([]);
    const impact = garanti(g().battle!.zones?.[0]?.impact, 'comete-de-cassandora', 'impact');
    expect(impact.lancer.res.sl).toEqual(drFixe(6));
    expect(reductions(toucherLesCouverts(banc.getState, banc.setState, vivant('w'), impact.lancer, [a, b]))).toEqual([3]);
    expect([a, b].map((c) => vivant(c.id).wounds.current), 'le Sort retombe sous son NI pour les deux').toEqual([60, 60]);
  });

  it('Focaliser et porter la Résistance s’excluent, dans les deux sens', () => {
    const cat = g().catalogue;
    const porteur = pion('p', TALENTUEUX), focalisateur = pion('f', { skills: [focalisation()] } as Fiche);
    const talent = (c: Combatant, id: string, dans: Catalogue = cat) => refusDeLaPrise(c, { id } as never, dans)?.motif ?? null;
    expect(incompatibiliteDe(porteur, { type: 'skill', id: 'focalisation' }, cat)).toEqual({ type: 'talent', id: 'resistance-a-la-magie' });
    const devis = (dans: Catalogue) => coutDeLAugmentation(porteur, { kind: 'competence', competence: { id: 'focalisation' } }, true, 0, dans);
    expect(devis(cat)).toMatchObject({ ok: false, raison: { motif: 'incompatible', avec: { type: 'talent', id: 'resistance-a-la-magie' } } });
    expect(devis(catalogueDuBanc()), '4e').toMatchObject({ ok: true });
    expect(talent(porteur, 'magie-mineure', catalogueDuBanc()), 'LDB 10 l.1022').toBe('incompatible');
    expect([talent(porteur, 'beni'), talent(porteur, 'resistance-a-la-magie')]).toEqual(['incompatible', 'talentMax']);
    expect(talent(focalisateur, 'resistance-a-la-magie')).toBe('incompatible');
    expect(talent(pion('n'), 'resistance-a-la-magie')).toBeNull();
    expect(talent(focalisateur, 'resistance-a-la-magie', catalogueDuBanc()), '4e').toBeNull();
  });
});

describe('le lieu où un Vent se rassemble (CRB 070 l.71, l.95-109)', () => {
  const sources = (w: Combatant, id: string) => {
    const etape = garanti(etapeDeFocalisation(banc.getState, w, sort(id)), id, 'étape');
    return ('sources' in etape && etape.sources) || [];
  };
  it('le Vent prépondérant de la scène donne un Avantage à sa Focalisation, jamais à l’Incantation', () => {
    const [w, o] = auCombat(mage({ talents: [arcanes('metal')], skills: [langue, focalisation('metal')], spells: ['creuset-de-chamon'] } as Fiche), pion('o'));
    expect(sources(w, 'creuset-de-chamon')).toEqual([]);
    banc.setState({ scene: { ...g().scene!, magie: { dominantWinds: ['metal'] } } as never });
    expect(sources(w, 'creuset-de-chamon')).toMatchObject([{ sens: 'avantage', cause: 'domains/metal' }]);
    const jet = jetNaturelDIncantation(g(), { missile: true }, w, o, sort('creuset-de-chamon'), g().catalogue);
    expect(jet).toMatchObject({ mods: [], extraMod: 0 });
    banc.setState({ scene: { ...g().scene!, magie: { dominantWinds: ['mort'] } } as never });
    expect(sources(w, 'creuset-de-chamon')).toEqual([]);
  });

  it('la campagne rassemble Ghyran et Ghur ; la Sorcellerie se focalise par Dhar', () => {
    const [w] = auCombat(mage({ talents: [arcanes('sorcellerie')], skills: [langue, focalisation('dhar')] } as Fiche), pion('o'));
    banc.setState({ scene: { ...g().scene!, magie: { dominantWinds: ['dhar'] } } as never });
    expect(sources(w, 'mauvais-oeil')).toHaveLength(1);
    const [druide] = auCombat(mage({ talents: [arcanes('bete')], skills: [langue, focalisation('bete')] } as Fiche), pion('o'));
    banc.setState({ scene: { ...g().scene!, environment: 'sauvage' } });
    expect(sources(druide, 'langue-bestiale')).toHaveLength(1);
  });
});

describe('l’ingrédient (LDB 48 l.790 ; CRB 072 l.9, l.81)', () => {
  const composant = (sortLie: string) => objetDeTest('composant-d-incantation', { uid: 'comp', sortLie });
  it('la Magie naturelle ne se lance pas sans lui ; un PNJ en est tenu pour muni', () => {
    const [w] = auCombat(mage({ talents: [arcanes('magie-naturelle')], spells: ['nepenthes'] } as Fiche), pion('o'));
    const refus = () => refusDuLancer(g(), w, w, sort('nepenthes'));
    expect(refus()).toMatchObject({ motif: 'composantRequis', sort: { id: 'nepenthes' } });
    poserLInventaire(w, [composant('separer-les-branches')]);
    expect(refus()).toMatchObject({ motif: 'composantRequis' });
    poserLInventaire(w, [composant('nepenthes')]);
    expect(refus()).toBeNull();
    const pnj = pion('w', { talents: [arcanes('magie-naturelle')], spells: ['nepenthes'], skills: [langue] } as Fiche);
    expect(refusDuLancer(g(), pnj, pnj, sort('nepenthes'))).toBeNull();
    banc.recomposer(catalogueDuBanc());
    poserLInventaire(w, []);
    expect(refus(), '4e').toMatchObject({ motif: 'composantRequis' });
  });

  it.each([
    { severite: 'mineure', de: 40, tables: ['miscast-mineure-crb'], absorbee: true },
    { severite: 'mineure', de: 41, tables: ['miscast-mineure-crb'], absorbee: false },
    { severite: 'majeure', de: 40, tables: ['miscast-majeure-crb', 'miscast-mineure-crb'], absorbee: false },
    { severite: 'majeure', de: 41, tables: ['miscast-majeure-crb'], absorbee: false },
  ] as const)('Sorcellerie, $severite à $de : $tables', ({ severite, de, tables, absorbee }) => {
    const [w] = auCombat(mage(), pion('o'));
    applyMiscast(banc.getState, banc.setState, w, severite, { sort: 'mauvais-oeil', composantJusqua: 40 });
    imposerLesD100(de);
    const vues: string[] = [];
    for (let i = 0; i < 2; i++) {
      const etape = g().pendingCascade?.participants.slice(-1)[0];
      if (etape?.kind !== 'tableDIncantationImparfaite') break;
      vues.push(garanti(etape.table?.tableId, etape.id, 'table'));
      avanceEtapeCascade(banc.getState);
    }
    expect(vues).toEqual(tables);
    draineCascade(banc.getState);
    expect(journal().some((e) => e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'imparfaiteAbsorbee')).toBe(absorbee);
  });
});

describe('le lanceur skaven et la malepierre (CRB 070 l.139)', () => {
  const dr = (c: Combatant, cat = g().catalogue) => lignesDuTestDeMagie(c, 'focalisation', 'toujours', { spell: sort('carreau', cat), env: {} }, cat).map((l) => l.dr);
  it('sans malepierre, −4 DR ; seul le plus accompli ne la compte pas comme Influence', () => {
    const skaven = pion('s', { creatureId: 'prophete-gris', groups: ['skaven'] } as never);
    expect(dr(skaven)).toEqual([-4]);
    expect(dr({ ...skaven, items: [objetDeTest('malepierre-brute', { uid: 'm' })] }), 'un morceau de malepierre').toEqual([]);
    expect(dr(pion('h'))).toEqual([]);
    expect(dr(skaven, catalogueDuBanc()), '4e').toEqual([]);
    expect([maitriseLaMalepierre(skaven, g().catalogue), maitriseLaMalepierre({ ...skaven, creatureId: 'prophete-gris-ancien' as never }, g().catalogue)]).toEqual([false, true]);
  });
});

describe('les Dieux Sombres (CRB 074 l.11, l.39, l.61)', () => {
  const adepte = (dieu: string) => mage({ camp: 'ennemis', talents: [{ talentId: 'magie-du-chaos', spec: dieu, times: 1 }] } as Fiche);
  const cible = () => pion('o', { camp: 'groupe' } as Fiche);

  it('Nurgle : un Sort à durée rend purulentes les Blessures de sa cible', () => {
    const [, o] = auCombat(adepte('nurgle'), cible());
    lancer('enchevetrement', [o]);
    expect(effets(vivant('o'))).toEqual(['purulence']);
    applyOps(vivant('o'), [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: g().catalogue });
    expect(vivant('o').diseaseExposure).toMatchObject([{ disease: 'blessure-purulente' }]);
    for (let i = 0; i < 4; i++) { franchirLeRound(banc, ['w', 'o']); lancerLeRoundDu(banc); }
    expect(effets(vivant('o')), 'le Sort fini, son attribut finit').toEqual([]);
  });

  it('Slaanesh : un Sort à durée exacerbe les sens de sa cible, un Sort instantané non', () => {
    const [, o] = auCombat(adepte('slaanesh'), cible());
    lancer('carreau', [o]);
    expect(effets(vivant('o'))).toEqual([]);
    lancer('enchevetrement', [o]);
    expect(effets(vivant('o'))).toEqual(['sens-exacerbes']);
    const calme = (ctx: Parameters<typeof drDe>[2]) => drDe(vivant('o'), { skill: { id: 'calme' } }, ctx);
    expect([calme({ contexte: 'psych', psych: 'peur' }), calme({ contexte: 'psych', psych: 'haine' }), calme({ menace: 'corruption' }), calme({})]).toEqual([2, -2, -2, 0]);
  });

  it.each([{ de: 1, fortune: 1, corruption: 0 }, { de: 99, fortune: 0, corruption: 1 }])('Tzeentch, Résistance à $de : Fortune $fortune, Corruption $corruption', ({ de, fortune, corruption }) => {
    const [, o] = auCombat(adepte('tzeentch'), cible());
    const avant = { fortune: o.fortune ?? 0, corruption: o.corruption ?? 0 };
    imposerLesD100(de, de, de);
    lancer('enchevetrement', [o]);
    draineCascade(banc.getState);
    const apres = vivant('o');
    expect({ fortune: (apres.fortune ?? 0) - avant.fortune, corruption: (apres.corruption ?? 0) - avant.corruption }).toEqual({ fortune, corruption });
  });

  it('l’IA compte la Corruption que son dieu inflige', () => {
    const valeur = (w: Combatant) => spellActionValue(w, sort('carreau'), { kind: 'unit', subject: cible() }, { landProb: 1, refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: g().catalogue });
    expect(valeur(adepte('tzeentch'))).toBeGreaterThan(valeur(adepte('slaanesh')));
  });

  it('4e : aucun de ces attributs', () => {
    banc.recomposer(catalogueDuBanc());
    for (const dieu of ['nurgle', 'slaanesh', 'tzeentch']) {
      const [, o] = auCombat(adepte(dieu), cible());
      lancer('enchevetrement', [o]);
      expect(effets(vivant('o'))).toEqual([]);
      expect(g().pendingCascade).toBeNull();
    }
  });
});

describe('Cieux, Ombres et Mort (CRB 071 l.79, l.219, l.507)', () => {
  it('Cieux : un Point de Chance jusqu’au début du prochain Tour', () => {
    const [w] = auCombat(mage({ talents: [arcanes('cieux')] } as Fiche), pion('o'));
    const avant = w.fortune ?? 0;
    lancer('bouclier-ceruleen', [w]);
    expect((vivant('w').fortune ?? 0) - avant).toBe(1);
  });

  it('Ombres : un Sort de protection à durée voile son lanceur, un autre non', () => {
    const [w] = auCombat(mage({ talents: [arcanes('ombres')] } as Fiche), pion('o'));
    lancer('effrayant', [w]);
    expect(effets(vivant('w'))).toEqual([]);
    lancer('bouclier-magique', [w]);
    expect(effets(vivant('w'))).toEqual(['voile-d-ombre']);
    expect([drDe(vivant('w'), { skill: { id: 'discretion', spec: 'urbaine' } }), drDe(vivant('w'), { skill: { id: 'calme' } })]).toEqual([2, 0]);
  });

  it('Ombres au cœur 4e : le voile vaut +20 en Discrétion (VDM 51 l.5)', () => {
    banc.recomposer(catalogueDuBanc());
    auCombat(mage({ talents: [arcanes('ombres')] } as Fiche), pion('o'));
    lancer('bouclier-magique', [vivant('w')]);
    const ligne = rollLine({ actor: vivant('w'), test: { skill: { id: 'discretion', spec: 'urbaine' } }, difficulty: 'intermediaire', whenHolds: () => false }, g().catalogue);
    expect(ligne.target - ligne.base).toBe(20);
  });

  it('Mort : une seule Exténuation par cible tant qu’elle dure', () => {
    const [, o] = auCombat(mage({ talents: [arcanes('mort')] } as Fiche), pion('o'));
    lancer('vol-de-vie', [o]);
    const une = etat(vivant('o'), 'extenue');
    lancer('vol-de-vie', [vivant('o')]);
    expect(etat(vivant('o'), 'extenue')).toBe(une);
  });
});

describe('Guérison à distance : la Portée payée 3 DR (CRB 072 l.148)', () => {
  it.each([{ options: undefined, soignees: 0 }, { options: ['spells:make-hale:portee'], soignees: 4 }])('option $options : $soignees Blessures rendues', ({ options, soignees }) => {
    const [w, o] = auCombat(mage({ talents: [arcanes('sorcellerie')], spells: ['make-hale'] } as Fiche), pion('o', { camp: 'groupe', wounds: { ...blessuresDeBase(60), current: 20 } } as Fiche));
    expect(refusDuLancer(g(), w, o, sort('make-hale'))).toBeNull();
    lancer('make-hale', [o], reussi(6), options as IncantationEnCours['optionsDeSurincantation']);
    expect(vivant('o').wounds.current - 20).toBe(soignees);
  });
});

describe('l’offre suit l’édition et le Dieu (CRB 074)', () => {
  const NEUFS = ['haletha-s-joy', 'shepherd-s-eye', 'glamour', 'make-hale', 'festering-inflammation', 'miasma-of-pestilence'];
  const offre = (talent: object, cat: Catalogue): string[] => learnableSpells(mage({ talents: [talent] } as Fiche), cat).map((o) => o.spell.id);
  it('un adepte n’apprend que les Sorts de son dieu', () => {
    const du = (dieu: string) => offre({ talentId: 'magie-du-chaos', spec: dieu, times: 1 }, g().catalogue);
    expect(du('nurgle')).toContain('festering-inflammation');
    expect(du('tzeentch')).not.toContain('festering-inflammation');
    expect(du('tzeentch')).not.toContain('fantasmagorie');
    expect(du('slaanesh')).toContain('fantasmagorie');
  });
  it('aucun Sort neuf sous le cœur 4e', () => {
    const cat = catalogueDuBanc();
    const tous = [...['nurgle', 'tzeentch', 'slaanesh'].map((spec) => ({ talentId: 'magie-du-chaos', spec, times: 1 })), arcanes('magie-naturelle'), arcanes('sorcellerie')].flatMap((t) => offre(t, cat));
    expect(tous.filter((id) => NEUFS.includes(id))).toEqual([]);
    expect(offre(arcanes('sorcellerie'), g().catalogue)).toEqual(expect.arrayContaining(['glamour', 'make-hale']));
  });
});

describe('la cueillette des composants (LDB 48 l.792 ; LDB 49 l.5 ; CRB 072 l.11, l.81)', () => {
  it.each([
    { coeur: '5e' as const, activite: 'cueillir-pour-la-magie-naturelle', spec: 'magie-naturelle', autre: 'sorcellerie', gain: 5 },
    { coeur: '5e' as const, activite: 'cueillir-pour-la-sorcellerie', spec: 'sorcellerie', autre: 'magie-naturelle', gain: 5 },
    { coeur: '4e' as const, activite: 'cueillir-pour-la-magie-naturelle', spec: 'magie-naturelle', autre: 'sorcellerie', gain: 3 },
    { coeur: '4e' as const, activite: 'cueillir-pour-la-sorcellerie', spec: 'sorcellerie', autre: 'magie-naturelle', gain: 3 },
  ])('$coeur, $activite : 1 + DR composants, au seul praticien', ({ coeur, activite, spec, autre, gain }) => {
    if (coeur === '4e') banc.recomposer(catalogueDuBanc());
    const heros = (talent: string) => combattantDeTest({ id: 'w', label: 'w', camp: 'groupe', progression: coeur, talents: [arcanes(talent)], characteristics: { intelligence: 50 },
      skills: [{ id: 'savoir', spec: 'folklore', characteristic: 'intelligence', advances: 10 }, { id: 'savoir', spec: 'herbes', characteristic: 'intelligence', advances: 10 },
        { id: 'survie-en-exterieur', characteristic: 'intelligence', advances: 10 }] } as Fiche);
    const ouvrir = (h: Combatant) => banc.setState({ party: [h], battle: null, pendingCascade: null, interlude: { semaines: 1, phase: 'activities', perHero: { w: { left: 3, granted: 3, revenueBrass: 0 } } } } as never);
    const offerte = () => interludeCatalog(g(), g().party[0]).some((d) => d.id === activite && refusDeLActivite(g(), 'w', d) === null);
    ouvrir(heros(autre));
    expect(offerte()).toBe(false);
    ouvrir(heros(spec));
    expect(offerte()).toBe(true);
    pratiquer(banc.getState, 'w', activite);
    imposerLesD100(41);
    draineCascade(banc.getState);
    const cueillis = (g().party[0].items ?? []).filter((i) => i.trappingId === 'composant-d-incantation').reduce((n, i) => n + (i.qty ?? 1), 0);
    expect(cueillis, '41 sous 60 : DR +2, et +2 à Accessible').toBe(gain);
  });
});
