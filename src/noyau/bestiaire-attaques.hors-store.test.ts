/** Attaques et auras des créatures : zone engagée à délai, localisation du critique, aura en DR, valeur liée d'un effet,
 *  Condition sur la victime, Empoignade reproposée. CRB 115 l.66, l.74, l.96, l.118, l.134, l.374 ; LDB 85 l.71 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { cibleDuTest } from '../engine/tests';
import { elanFixe } from '../engine/elan.testkit';
import { drPassifs } from '../engine/porteeDUnTest';
import { areGrappling } from '../engine/grapple';
import { garanti } from '../lib/garanti';
import { availableAttacks } from './effetsDeManoeuvre';
import { etapeDeManoeuvre } from './combatManeuvers';
import { applyTriggeredEffects } from './declenchement';
import { jetDeLEtape } from './jetDeLEtape';
import { soldeAttendu } from './soldeDuJet';
import type { CascadeTestStep } from './pendings/etape';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { runEnemyAI } from './combat/tourDeLIA';
import { deDeCombat } from './ouvertureDuTour.testkit';
import type { Combatant } from '../engine/types';
import type { TestDesigne } from '../engine/skills';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

type Manoeuvre = NonNullable<LivreDeTest['maneuvers.json']>[number];
type Trait = NonNullable<LivreDeTest['traits.json']>[number];
type Effets = NonNullable<Trait['effects']>;
const SOURCE = { book: 'livre-de-test', page: 1 };
const blesse = (amount: unknown): Manoeuvre['effects'] => [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true }] } } }] as never;
const BASE = { type: 'maneuvers', rendu: null, source: SOURCE, stake: 'Enjeu.', stakeForm: 'descripteur' } as const;
const GERBE = {
  ...BASE, id: 'gerbe-de-test', label: 'Gerbe de test', kind: 'vomi', activation: 'action', coutEnAvantage: 0, stat: 'capacite-de-tir', difficulty: 'facile', defense: 'esquive',
  ciblage: 'toutAutour', range: { plus: 2 }, ouverte: { kind: 'engaged' }, movement: 'entier', delaiHeures: 12, effects: blesse(3),
} as Manoeuvre;
const CRI = {
  ...BASE, id: 'cri-de-test', label: 'Cri de test', kind: 'hurlement', activation: 'free', coutEnAvantage: 1, modeDAvantage: 'tout', defense: 'resist',
  ciblage: 'toutAutour', range: { plus: 10 }, localisationDuCritique: 'tete', effects: blesse(5),
} as Manoeuvre;
const GLACE = {
  ...BASE, id: 'glace-de-test', label: 'Glace de test', kind: 'etreinte', activation: 'action', coutEnAvantage: 1, stat: 'capacite-de-combat', defense: 'auto',
  ciblage: 'melee', subType: { id: 'bagarre' }, effects: blesse(1),
} as Manoeuvre;
const CRI_SANS_LIEU = { ...CRI, id: 'cri-sans-lieu-de-test', localisationDuCritique: undefined } as Manoeuvre;
const trait = (id: string, reste: object): Trait => ({ id, type: 'traits', label: id, desc: 'Texte.', source: SOURCE, ...reste }) as Trait;
const TROUBLANT = trait('troublant-de-test', { aura: { rangeChar: 'endurance', affects: 'tous', cibleVivante: true, passive: [{ op: 'testMod', amount: -2, unite: 'dr' }] } });
const MORT = trait('mort-de-test', { capabilities: { undead: true } });
const ACIDE = trait('acide-de-test', { effects: [{ trigger: 'onWoundLoss', on: 'engages', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { tire: 'acide', de: { dice: { n: 1, sides: 10 } } }, ignoreTB: true, ignoreAP: true, min: 0 }] } } }] });
const GOULU = trait('goulu-de-test', { effects: [{ trigger: 'onKill', on: 'soi', flow: {
  kind: 'si', condition: { kind: 'not', of: { kind: 'has', who: 'victime', what: 'trait', ref: { id: MORT.id } } },
  alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'loseTurn' }] } },
} }] });
const etreint = (grapple: boolean) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empetre' }, value: 1, ...(grapple ? { grapple: true } : {}), escapeStrength: { charOf: 'force' } }] } });
const SERRANT = trait('serrant-de-test', { effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'choix', invite: 'Entamer une Empoignade', options: [{ id: 'oui', label: 'Oui', flow: etreint(true) }, { id: 'non', label: 'Non', flow: etreint(false) }] } }] });

const livre = livreDe(catalogueDuBanc(SANS_DEROUTE));
const CAT4 = catalogueDeTest({
  ...livre,
  'maneuvers.json': [...(livre['maneuvers.json'] ?? []), GERBE, CRI, CRI_SANS_LIEU, GLACE],
  'traits.json': [...(livre['traits.json'] ?? []), TROUBLANT, MORT, ACIDE, GOULU, SERRANT,
    trait('gerbe-trait', { grantsManeuvers: [{ id: GERBE.id }] }), trait('glace-trait', { grantsManeuvers: [{ id: GLACE.id }] }), trait('cri-trait', { grantsManeuvers: [{ id: CRI.id }] }), trait('cri-sans-lieu', { grantsManeuvers: [{ id: CRI_SANS_LIEU.id }] })],
});
const CAT5 = composer(bibliothequeDe(CAT4), { regles: CAT4.composition.regles, coeur: '5e' });

let banc: Banc;
const g = () => banc.getState();
const vif = (id: string) => garanti(g().battle!.combatants.find((c) => c.id === id), id, 'combattant');
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT5 }); });

const combattant = (over: Partial<Combatant> & { id: string }): Combatant => combattantDeTest({
  camp: 'groupe', label: over.id, wounds: blessuresDeBase(20), engagedWith: [], ...(over.camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}), ...over,
} as never);
/** Le combat posé, au tour du premier. */
function poser(...combatants: Combatant[]): void {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: combatants.filter((c) => c.camp === 'groupe'), scene: emptyScene('bestiaire'), pendingCascade: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
}
const blessures = (...ids: string[]) => ids.map((id) => vif(id).wounds.current);

describe('zone engagée, au prix de l’Action et du Mouvement, à délai (CRB 115 l.374)', () => {
  const offerte = () => availableAttacks(g().scene, vif('h'), g().battle!, g().catalogue).some((o) => o.id === GERBE.id && !o.refus);
  const mele = (engage = true) => {
    poser(
      combattant({ id: 'h', pos: { x: 2, y: 2 }, traits: [{ id: 'gerbe-trait' }], engagedWith: engage ? ['e'] : [], characteristics: { 'capacite-de-tir': 60 } as never }),
      combattant({ id: 'e', camp: 'ennemis', pos: { x: 3, y: 2 }, engagedWith: engage ? ['h'] : [] }),
      combattant({ id: 'loin', camp: 'ennemis', pos: { x: 8, y: 2 } }),
    );
    if (engage) banc.setState({ battle: { ...g().battle!, engageAuDebutDuTour: 'h' } });
  };
  const cracher = () => { g().lancerLAttaqueDeZone(GERBE.id); deDeCombat(95); avanceEtapeCascade(g, () => 5); };

  it('ne s’offre qu’Engagé, avant tout mouvement', () => {
    mele(false);
    expect(offerte()).toBe(false);
    mele();
    expect(offerte()).toBe(true);
    banc.setState({ battle: { ...g().battle!, movementUsed: 1 } });
    expect(offerte()).toBe(false);
  });

  it('ouvre le Test de l’attaquant, touche autour de lui, prend l’Action et le Mouvement', () => {
    mele();
    g().lancerLAttaqueDeZone(GERBE.id);
    expect(g().pendingCascade?.participants[0]).toMatchObject({ kind: 'manoeuvre', actorId: 'h', difficulty: 'facile', meta: { attaque: GERBE.id, avantage: 0 } });
    expect(g().battle!.acted).toBe(false);
    deDeCombat(95);
    avanceEtapeCascade(g, () => 5);
    expect([blessures('e', 'loin', 'h'), g().battle!.acted, g().battle!.movementUsed >= vif('h').movement]).toEqual([[17, 20, 20], true, true]);
  });

  it('non offerte, l’exécution ne joue rien', () => {
    mele(false);
    g().lancerLAttaqueDeZone(GERBE.id);
    expect(g().pendingCascade).toBeNull();
  });

  it('ne revient qu’au bout de douze heures', () => {
    mele();
    cracher();
    const tour = () => { banc.setState({ battle: { ...g().battle!, acted: false, movementUsed: 0 } }); return offerte(); };
    expect(tour()).toBe(false);
    g().avancerLeTemps(11 * 60);
    expect(tour()).toBe(false);
    g().avancerLeTemps(60);
    expect(tour()).toBe(true);
  });

  it('l’IA engagée la joue contre un adversaire qu’elle seule touche', () => {
    banc = ouvrirLeBanc({ catalogue: CAT5, cadence: 'auto' });
    mele();
    vif('h').weapons = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], uid: 'epee' }];
    deDeCombat(5);
    runEnemyAI(banc.getState, banc.setState, 'h');
    banc.jusquA((s) => s.battle!.turn !== 0 || !!s.battle!.combatants.find((c) => c.id === 'h')?.activeEffects?.length);
    banc.abandonner();
    expect(vif('h').activeEffects?.length).toBe(1);
  });
});

it('le critique d’une manœuvre va à la Localisation qu’elle nomme, au corps sinon (CRB 115 l.118)', () => {
  const localisation = (id: string, cri: Manoeuvre) => {
    poser(combattant({ id: 'h', pos: { x: 2, y: 2 }, advantage: elanFixe(1), traits: [{ id }] }),
      combattant({ id: 'e', camp: 'ennemis', important: true, pos: { x: 4, y: 2 }, wounds: { ...blessuresDeBase(20), current: 2 } }));
    g().lancerLAttaqueDeZone(cri.id);
    draineCascade(g, 20);
    const subis = garanti(vif('e').critEntriesSuffered, 'e', 'critiques subis');
    return subis.map((c) => garanti(CAT5['criticals.json'].find((t) => t.entries.some((x) => x.id === c)), c, 'critique').localisation);
  };
  expect([localisation('cri-trait', CRI), localisation('cri-sans-lieu', CRI_SANS_LIEU)]).toEqual([['tete'], ['corps']]);
});

it('le Momentum que la manœuvre dépense ne vaut plus Avantage à son Test, celui d’un geste gratuit oui (CRB 115 l.58 ; CRB 037 l.13)', () => {
  poser(combattant({ id: 'h', pos: { x: 2, y: 2 }, advantage: elanFixe(1), traits: [{ id: 'glace-trait' }] }), combattant({ id: 'e', camp: 'ennemis', pos: { x: 3, y: 2 } }));
  const solde = (avantage: number) => {
    const etape = garanti(etapeDeManoeuvre(banc.getState, vif('h'), { passe: PASSE, attaque: GLACE.id, cible: 'e', avantage }), 'glace', 'étape') as CascadeTestStep;
    return soldeAttendu(g(), { ...jetDeLEtape(etape), teste: etape.teste as TestDesigne }, cibleDuTest(etape.target ?? 0, 'intermediaire'));
  };
  expect([solde(1), solde(0)]).toEqual([0, 1]);
});

describe('aura en DR sur les seuls vivants (CRB 115 l.96)', () => {
  const dr = (id: string) => drPassifs(vif(id), { skill: { id: 'calme' } }, g().catalogue).map((l) => l.dr);
  it('deux porteurs ne cumulent pas, un Mort-vivant n’y est pas soumis, hors de portée non plus', () => {
    poser(
      combattant({ id: 'h', pos: { x: 5, y: 5 } }),
      combattant({ id: 'p1', camp: 'ennemis', pos: { x: 6, y: 5 }, traits: [{ id: TROUBLANT.id }] }),
      combattant({ id: 'p2', camp: 'ennemis', pos: { x: 5, y: 6 }, traits: [{ id: TROUBLANT.id }] }),
      combattant({ id: 'm', pos: { x: 6, y: 6 }, traits: [{ id: MORT.id }] }),
      combattant({ id: 'loin', pos: { x: 15, y: 15 } }),
    );
    expect(vif('h').passifsProjetes).toHaveLength(2);
    expect([dr('h'), dr('m'), dr('loin')]).toEqual([[-2], [], []]);
  });
});

it('une valeur liée d’un effet à plusieurs cibles se tire une fois pour toutes (CRB 115 l.74)', () => {
  poser(
    combattant({ id: 'a', camp: 'ennemis', pos: { x: 5, y: 5 }, traits: [{ id: ACIDE.id }], engagedWith: ['h1', 'h2'] }),
    combattant({ id: 'h1', pos: { x: 6, y: 5 }, engagedWith: ['a'] }), combattant({ id: 'h2', pos: { x: 4, y: 5 }, engagedWith: ['a'] }), combattant({ id: 'h3', pos: { x: 9, y: 5 } }),
  );
  const pertes = [4, 9].map((face) => {
    const avant = blessures('h1', 'h2', 'h3');
    applyTriggeredEffects(banc.getState, vif('a'), garanti(ACIDE.effects, 'acide', 'effets') as Effets, 'onWoundLoss', { set: banc.setState });
    expect(avanceEtapeCascade(banc.getState, () => face)).toBe('ciblesDeLEffet');
    const apres = blessures('h1', 'h2', 'h3');
    return avant.map((n, i) => n - apres[i]);
  });
  expect(pertes.map(([un, deux, trois]) => [un === deux, trois])).toEqual([[true, 0], [true, 0]]);
  expect(pertes[1][0] - pertes[0][0]).toBe(5);
});

describe('la Condition sur la victime de l’événement (CRB 115 l.134)', () => {
  const abattre = (traits: Combatant['traits']) => {
    poser(combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 5 }, traits: [{ id: GOULU.id }] }), combattant({ id: 'h', pos: { x: 6, y: 5 }, traits }), combattant({ id: 'h2', pos: { x: 12, y: 12 } }));
    Object.assign(vif('h'), { misHorsDeCombatPar: 'e', dead: true });
    poserLesBlessures(vif('h'), { ...vif('h').wounds, current: 0 });
    checkBattleOver(banc.getState, banc.setState);
    return !!vif('e').loseNextAction;
  };
  it('un vivant abattu se dévore, un Mort-vivant non', () => {
    expect([abattre([]), abattre([{ id: MORT.id }])]).toEqual([true, false]);
  });
});

describe.each([['4e', CAT4], ['5e', CAT5]] as const)('Empoignade déjà tenue, au cœur %s (LDB 85 l.71 ; CRB 115 l.66)', (_nom, cat) => {
  const toucher = () => { applyTriggeredEffects(banc.getState, vif('h'), garanti(SERRANT.effects, 'serrant', 'effets') as Effets, 'onHit', { victim: vif('e'), set: banc.setState }); };
  it('la touche suivante ne repropose pas de l’entamer et pose encore l’État', () => {
    banc = ouvrirLeBanc({ catalogue: cat });
    poser(combattant({ id: 'h', pos: { x: 5, y: 5 }, traits: [{ id: SERRANT.id }] }), combattant({ id: 'e', camp: 'ennemis', pos: { x: 6, y: 5 } }));
    const empetre = () => vif('e').conditions.find((c) => c.id === 'empetre')?.value ?? 0;
    toucher();
    expect(g().pendingCascade?.participants[0]?.kind, 'première touche : le choix s’offre').toBe('choixDeclenche');
    avanceEtapeCascade(g, undefined, () => 'oui');
    expect([areGrappling(vif('h'), vif('e')), empetre()]).toEqual([true, 1]);
    toucher();
    expect([g().pendingCascade, empetre()]).toEqual([null, 2]);
  });
});
