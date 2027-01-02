/** La porte d'infraction et la Conscience hors du clic d'attaque : la pièce que l'on sert, l'attaque gratuite, la Riposte,
 *  l'arme saisie au vol. LDB 40 l.25-31 ; LDB 41 l.76 ; CRB 066 l.77 ; MyEdO/game#7680 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, SANS_DEROUTE} from './banc.testkit';
import { avanceEtapeCascade, draineCascadeDifferee, poseSurDeNonTombe } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { runEnemyAI } from './combat/tourDeLIA';
import { resumeCleaveChain } from './combat/suiteDuCoup';
import { runPreemptShots } from './combat/tirsPreventifs';
import { jouerLApresCoup } from './combat/apresLeCoup';
import { aiAvailableFreeAttack } from './combat/attaque';
import { aiCreatureFreeAttacks, buildAiInput } from './combat/vueIA';
import { poursuivreLesFrappes, fuirDevant } from './combat/gratuites';
import { castSpell, surincantationDuMoteur } from './combat/incantation';
import { jouerLeSortLance } from './combat/imparfaite';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { confierLaSuite } from './effets/suites';
import { runFlow } from './effets/effets';
import { runCombatFlow } from './combat/triggeredTest';
import { fenetreDIncantation } from './fenetreDIncantation';
import { enfreint, faitsDuSort } from './infraction';
import { spendableAdvantage } from './combat/advantagePool';
import { buildScene } from './mapSpec';
import { chooseEnemyAction } from './monde/ai';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { AttackResult } from '../engine/modeDeCombat';
import { MINUTES_PER_DAY } from '../engine/clock';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { elanLu } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { engage } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { weaponFromItem } from '../engine/items/lots';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { nomDe } from '../engine/nom';
import { faireFuir } from './rompreLeContact.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { jouerLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import {
  ARC,
  arme,
  AVERTI,
  banc,
  bataille,
  camps,
  CARS,
  CAS,
  CAT,
  champ,
  cible,
  combattant,
  combien,
  DE_LA_MACHINE,
  enFile,
  g,
  glacis,
  kinds,
  loin,
  mener,
  poserLeBanc,
  refus,
  reste,
  rouvrirSous,
  SUITE,
  talent,
  type Tenu,
  tenuPar,
  terme,
  TOUCHE,
  VIDE,
  vif,
} from './infraction.testkit';
import { emptyScene } from './monde/sceneNeuve';

poserLeBanc();

const nain = (p: Partial<Combatant> = {}) => combattant({ id: 'nain', camp: 'ennemis', pos: { x: 3, y: 2 }, groups: ['nain'], ...p } as never);

describe('servir une pièce (LDB 31 l.39)', () => {
  const affut = (...crewIds: string[]) => combattant({ id: 'affut', camp: 'neutre', pos: { x: 3, y: 2 }, weapons: [], postes: [{ ...hydratePoste({ engin: { id: 'mortier' } } as never, idsDeTest('it')), crewIds }] } as never);
  const etat = () => [!!vif().mannedPoste, vif().weapons.filter((w) => w.mountSide || w.uid === vif('affut').postes![0].item.uid).length, vif().sinPoints ?? 0];

  it.each([['du bouton', () => g().servirLePoste()], ['du clic sur la pièce', () => g().cliquerLeCombattant('affut', { confirm: true })]])('le prêtre de Shallya est averti %s ; il renonce, ou persiste et le paie', (_nom, geste) => {
    bataille(tenuPar('shallya', 'pretre', { weapons: [] }), affut(), loin());
    geste();
    expect([kinds(), etat()]).toEqual([['infraction'], [false, 0, 0]]);
    mener({ infraction: 'renoncer' });
    expect(etat()).toEqual([false, 0, 0]);
    geste();
    mener({ infraction: 'persister' });
    expect(etat()).toEqual([true, 1, 2]);
  });

  it('le renfort d’une pièce servie est averti de même ; le prêtre d’un dieu qui ne la réprouve pas la sert sans fenêtre', () => {
    const chef = combattant({ id: 'c', pos: { x: 4, y: 2 }, weapons: [] });
    bataille(tenuPar('shallya', 'pretre', { weapons: [] }), affut('c'), chef, loin());
    vif('c').mannedPoste = vif('affut').postes![0];
    g().servirLePoste();
    expect(kinds()).toEqual(['infraction']);
    bataille(tenuPar('sigmar', 'pretre', { weapons: [] }), affut(), loin());
    g().servirLePoste();
    expect([kinds(), etat()]).toEqual([[], [true, 1, 0]]);
  });

  it.each([[95, [false, 0, 0]], [5, [true, 1, 0]]])('sous la garde de Shallya, le Test de Conscience la retient (dé %i)', (de, attendu) => {
    bataille(tenuPar('shallya', 'garde', { weapons: [] }), affut(), loin());
    g().servirLePoste();
    expect([kinds(), etat()]).toEqual([['protection'], [false, 0, 0]]);
    mener({}, de);
    expect(etat()).toEqual(attendu);
  });

  it.each<[string, Tenu, number, boolean]>([
    ['shallya', 'pretre', 5, false], ['sigmar', 'pretre', 5, true], ['shallya', 'garde', 95, false], ['shallya', 'garde', 5, true],
  ])('l’IA la sert selon le dieu et sa Conscience : %s, %s, dé %i', (dieu, tenu, de, sert) => {
    const h = tenuPar(dieu, tenu, { camp: 'ennemis', weapons: [unarmedWeapon()], movement: 0 });
    bataille(h, { ...affut(), camp: 'ennemis' }, combattant({ id: 'loin', pos: { x: 3, y: 9 }, weapons: [unarmedWeapon()] }));
    banc.setState({ facing: {}, lightLevel: 1, scene: buildScene({ id: 'glacis', label: 'Glacis', size: [20, 20], terrain: 'herbe', heroStart: [3, 9], ambientLight: 'jour' }) } as never);
    deDeCombat(de);
    runEnemyAI(banc.getState, banc.setState, 'h');
    expect(!!vif().mannedPoste).toBe(sert);
  });
});

it.each([[95, 'tir'], [5, 'melee']])('l’IA que garde Shallya teste sa Conscience avant de changer d’armes (dé %i)', (de, set) => {
  const [arc, lame] = ['arc', 'arme-simple'].map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: id }));
  const h = tenuPar('shallya', 'garde', { camp: 'ennemis', weapons: [], items: [arc, lame], loadouts: [{ id: 'tir', main: arc.uid }, { id: 'melee', main: lame.uid }], activeLoadoutId: 'tir' });
  recomputeLoadout(h, CAT);
  bataille(h, combattant({ id: 'x', pos: { x: 3, y: 2 } }));
  deDeCombat(de);
  runEnemyAI(banc.getState, banc.setState, 'h');
  expect(vif().activeLoadoutId).toBe(set);
});

describe('l’attaque gratuite acceptée (LDB 32 l.26 ; CRB 035 l.57)', () => {
  /** Le Nain hostile fuit devant `h`, qui a le Momentum. */
  function fuite(tenu: Tenu): void {
    rouvrirSous(catalogueDuJeu5e());
    const [h, n] = [tenuPar('sigmar', tenu, { advantage: elanFixe(2) }), nain()];
    engage(h, n);
    bataille(h, n, loin());
    deDeCombat(20);
    fuirDevant(banc.getState, banc.setState, vif('nain'), vif());
  }

  it('le « oui » dit le commandement et son prix, et vaut consentement : une seule fenêtre, puis le Péché', () => {
    fuite('pretre');
    const { options, defaultChoice } = g().pendingCascade!.participants[0];
    expect([options!.find((o) => o.key === 'oui')!.detail, options!.find((o) => o.key === 'non')!.detail ?? '', defaultChoice]).toEqual([expect.stringMatching(AVERTI), expect.not.stringMatching(AVERTI), 'non']);
    const vues = mener({ choixDeclenche: 'oui' });
    expect([combien(vues, 'infraction'), vif('nain').wounds.current < 30, vif().sinPoints]).toEqual([0, true, 2]);
  });

  it('le « non » ne coûte rien', () => {
    fuite('pretre');
    mener({ choixDeclenche: 'non' });
    expect([vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([30, 0]);
  });

  it.each([[95, false], [5, true]])('sous la garde de Sigmar, le Test de Conscience précède la frappe ; raté, rien n’est payé (dé %i)', (de, part) => {
    fuite('garde');
    const vues = mener({ choixDeclenche: 'oui' }, de);
    expect([combien(vues, 'protection'), vif('nain').wounds.current < 30, part || spendableAdvantage(g().battle, vif()) > 0, vif().sinPoints ?? 0, !!g().battle!.rupture]).toEqual([1, part, true, 0, true]);
  });

  it.each<[Tenu, string]>([['pretre', 'infraction'], ['garde', 'protection']])('l’Assaut féroce qui suit le coup principal ne redemande rien (%s)', (tenu, porte) => {
    const [h, n] = [tenuPar('sigmar', tenu, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3), characteristics: { ...CARS, 'capacite-de-combat': 95 } }), nain({ conditions: [{ id: 'surpris', value: 1 }] as never })];
    engage(h, n);
    bataille(h, n, loin());
    deDeCombat(12);
    g().cliquerLeCombattant('nain', { confirm: true });
    let portes = 0;
    for (let i = 0; i < 60 && (g().pendingCascade || attaqueEnCours(g())); i++) {
      if (attaqueEnCours(g())) avanceEtapeCascade(g); else portes += combien(mener({ infraction: 'persister', choixDeclenche: 'avantage' }), porte);
      banc.avancer(1);
    }
    expect([portes, Object.values(vif().freeAttacksThisRound ?? {}).some((n2) => !!n2), vif().sinPoints ?? 0]).toEqual([1, true, tenu === 'pretre' ? 2 : 0]);
  });
});

describe('la Riposte (LDB 10 l.1033)', () => {
  /** `h` vient de gagner sa défense à la rapière contre le Nain. */
  function defense(tenu: Tenu): void {
    const [h, n] = [tenuPar('sigmar', tenu, { weapons: [arme('rapiere', [{ id: 'rapide' }])], talents: [talent('riposte')] as never }), nain()];
    engage(h, n);
    bataille(n, h, loin());
    applyAttackResult(banc.getState, banc.setState, vif('nain'), vif(), vif('nain').weapons[0], {
      hit: false, attackerRoll: 64, defenderRoll: 12, netSL: 4, critical: false, advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST, parryWeapon: vif().weapons[0],
      defenderDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 12, success: true, sl: drFixe(5), mods: [], mode: 'parade' },
      attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 64, success: false, sl: drFixe(-1), mods: [] },
    } as unknown as AttackResult, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } });
  }

  it.each([['renoncer', false, 0], ['persister', true, 2]] as const)('le prêtre est averti avant de frapper ; %s', (cle, frappe, peche) => {
    defense('pretre');
    expect([kinds()[0], vif('nain').wounds.current]).toEqual(['infraction', 30]);
    const vues = mener({ infraction: cle });
    expect([combien(vues, 'infraction'), vif('nain').wounds.current < 30, vif().sinPoints ?? 0]).toEqual([1, frappe, peche]);
  });

  it.each([[95, false], [5, true]])('sous la garde de Sigmar, le Test de Conscience la retient (dé %i)', (de, frappe) => {
    defense('garde');
    const vues = mener({}, de);
    expect([combien(vues, 'protection'), vif('nain').wounds.current < 30]).toEqual([1, frappe]);
  });
});

describe('l’arme saisie au vol (LDB 10 l.306 ; LDB 31 l.39)', () => {
  /** `acteur` gagne de loin son Désarmer sur l'épée de `e`, une main libre. */
  function desarmer(acteur: Combatant): void {
    const lame = itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!;
    const e = combattant({ id: 'e', camp: acteur.camp === 'groupe' ? 'ennemis' : 'groupe', pos: { x: 3, y: 2 }, weapons: [], items: [{ ...lame, uid: 'lame' }], loadouts: [{ id: 'set-e', main: 'lame' }], activeLoadoutId: 'set-e' } as never);
    const h = { ...acteur, items: [], loadouts: [{ id: 'set-h' }], activeLoadoutId: 'set-h' } as Combatant;
    for (const c of [h, e]) recomputeLoadout(c, CAT);
    engage(h, e);
    bataille(h, e, loin());
    deDeCombat(99);
    if (h.camp === 'groupe') g().tenterDeDesarmer('e'); else runEnemyAI(banc.getState, banc.setState, 'h');
  }
  const FORT = { characteristics: { ...CARS, 'capacite-de-combat': 90 }, weapons: [], talents: [talent('desarmer')] as never };
  const tient = () => vif().weapons.some((w) => w.uid === 'lame');
  /** Mène le Désarmer, son Test réussi de loin. */
  function menerLeDesarmer(choix: Record<string, string>, de = 5): CascadeStep[] {
    const vues: CascadeStep[] = [];
    for (let i = 0; i < 40 && g().pendingCascade; i++) {
      const { participants, cursor } = g().pendingCascade!;
      if (participants[cursor]) vues.push(participants[cursor]);
      const table = poseSurDeNonTombe(5);
      avanceEtapeCascade(g, (s) => (s.kind === 'desarmer' ? 1 : s.kind === 'protection' ? de : table(s)), (s) => choix[s.kind]);
      banc.avancer(1);
    }
    return vues;
  }

  it('« la saisir » annonce l’infraction, n’est plus le défaut, et le Péché tombe l’arme en main', () => {
    desarmer(tenuPar('shallya', 'pretre', FORT));
    const vues = menerLeDesarmer({ issueDuDesarmer: 'saisir' });
    const etape = vues.find((e) => e.kind === 'issueDuDesarmer')!;
    expect([etape.options!.find((o) => o.key === 'saisir')!.detail, etape.defaultChoice === 'saisir', combien(vues, 'infraction')]).toEqual([expect.stringMatching(AVERTI), false, 0]);
    expect([tient(), vif().sinPoints]).toEqual([true, 2]);
  });

  it('le prêtre d’un dieu qui ne la réprouve pas la saisit par défaut, sans annonce', () => {
    desarmer(tenuPar('sigmar', 'pretre', FORT));
    const etape = menerLeDesarmer({}).find((e) => e.kind === 'issueDuDesarmer')!;
    expect([etape.options!.find((o) => o.key === 'saisir')!.detail, etape.defaultChoice, tient(), vif().sinPoints ?? 0]).toEqual([undefined, 'saisir', true, 0]);
  });

  it.each([[95, false], [5, true]])('sous la garde de Shallya, le Test de Conscience raté la laisse tomber (dé %i)', (de, saisie) => {
    desarmer(tenuPar('shallya', 'garde', FORT));
    const vues = menerLeDesarmer({ issueDuDesarmer: 'saisir' }, de);
    expect([combien(vues, 'protection') > 0, tient(), vif('e').weapons.some((w) => w.uid === 'lame')]).toEqual([true, saisie, false]);
  });
});

it('le sort qui se donne une arme la prend en main (LDB 31 l.39 ; LDB 41 l.76)', () => {
  const [mage, autre] = [tenuPar('shallya', 'pretre'), nain()];
  const sort = (id: string, cat: Catalogue) => entreeDe('spells', id, cat)!;
  const trahit = (id: string, cible: Combatant) => enfreint(mage, faitsDuSort(mage, [cible], sort(id, CAT), CAT, 'aChoisir'), 0, CAT);
  expect([trahit('arme-aethyrique', mage), trahit('la-faux-de-shyish', mage), trahit('l-epee-ardente-de-rhuin', autre), trahit('lumiere', mage)]).toEqual([true, true, false, false]);
});

describe('le sort qui arme son lanceur pèse une fois l’arme en main (LDB 31 l.39 ; LDB 40 l.25-31)', () => {
  const competences = (groupes: string[]) => [
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 },
    ...groupes.map((spec, i) => ({ id: 'corps-a-corps', spec, characteristic: 'capacite-de-combat', advances: 10 - i })),
  ] as never;
  const mage = (dieu: string, ...groupes: string[]) => tenuPar(dieu, 'pretre', {
    weapons: [], items: [], loadouts: [{ id: 'set-h' }], activeLoadoutId: 'set-h', spells: ['arme-aethyrique'], talents: [talent('magie-des-arcanes', 'lumiere')] as never, skills: competences(groupes),
  } as never);
  const lanceur = () => (g().battle ? vif() : g().party.find((c) => c.id === 'h')!);
  const etat = () => [lanceur().weapons.length, lanceur().sinPoints ?? 0, lanceur().infractionsConsenties?.length ?? 0];
  /** Mène l'incantation jusqu'à son terme, `forme` à l'arme choisie ; rend les portes ouvertes en route. */
  function incanter(infraction: string, forme?: string): number {
    if (forme) {
      jeterLIncantation(g());
      g().jetRegler('cascade', 'formeConjuree', forme, idDeLIncantation(g()));
    }
    return draineCascadeDifferee(g, () => banc.avancer(1), 40, poseSurDeNonTombe(20), (s) => (s.kind === 'infraction' ? infraction : undefined)).filter((kind) => kind === 'infraction').length;
  }
  const horsCombat = (h: Combatant) => banc.setState({ mode: 'exploration', battle: null, party: [h], scene: emptyScene('fenetres', 40, 40), partyPos: { x: 2, y: 2 }, pendingCascade: null, gameTime: 10 * MINUTES_PER_DAY } as never);

  it.each([['renoncer', [0, 0, 0]], ['persister', [1, 2, 0]]])('en combat, un seul avertissement ; %s', (cle, attendu) => {
    bataille(mage('shallya'), nain({ pos: { x: 20, y: 20 } }));
    deDeCombat(5);
    g().incanterLeSort('h', 'arme-aethyrique');
    expect([kinds(), incanter(cle), etat()]).toEqual([['infraction'], 1, attendu]);
  });

  it.each([['renoncer', [0, 0, 0]], ['persister', [1, 2, 0]]])('hors combat de même ; %s', (cle, attendu) => {
    horsCombat(mage('shallya'));
    deDeCombat(5);
    g().incanterLeSort('h', 'arme-aethyrique');
    expect([kinds(), incanter(cle), etat()]).toEqual([['infraction'], 1, attendu]);
  });

  it.each([['shallya', 'arme-aethyrique', [undefined]], ['verena', 'carreau', [undefined]], ['verena', 'fauche-demon', []]])('inscrit sur un parchemin, il n’est pas lancé : ni avertissement ni Péché : %s, %s (VDM 74 l.27)', (dieu, spec, ecrits) => {
    const parchemin = itemFromTrappingById('parchemin-de-sort', idsDeTest, undefined, undefined, CAT)!;
    const h = { ...mage(dieu, 'base'), spells: [spec], items: [{ ...parchemin, uid: 'p', spec, ebauche: true as const }], talents: [talent('beni', dieu), talent('magie-des-arcanes', 'feu'), talent('magie-des-arcanes', 'lumiere'), talent('lire-ecrire')] };
    horsCombat(h);
    deDeCombat(5);
    g().incanterLeSort('h', spec, 'h', 'p');
    expect(kinds()).not.toContain('infraction');
    expect([!!incantationEnCours(g()), incanter('persister'), etat().slice(1), lanceur().items!.map((i) => i.ebauche)]).toEqual([true, 0, [0, 0], ecrits]);
  });

  it.each([['hallebarde', 1, 2], ['baton-de-combat', 0, 0]])('au choix des formes, l’avertissement porte sur l’arme choisie : %s', (forme, portes, peche) => {
    bataille(mage('shallya', 'armes-d-hast'), nain({ pos: { x: 20, y: 20 } }));
    deDeCombat(5);
    g().incanterLeSort('h', 'arme-aethyrique');
    expect(kinds()).not.toContain('infraction');
    expect([incanter('persister', forme), etat()]).toEqual([portes, [1, peche, 0]]);
  });

  describe('sans toucher au réglage, l’écran, la porte et la main ont la même forme (LDB 47 l.319)', () => {
    const tenue = () => lanceur().weapons[0]?.label;
    /** L'arme que la fenêtre montre choisie, et celles qu'elle offre. */
    const montree = () => { const { choisie, options } = fenetreDIncantation(g())!.forme!; return { choisie, offertes: options.map((o) => o.valeur) }; };

    it.each([['en combat', true], ['hors combat', false]])('deux spécialités, une forme permise : elle se pose d’office, sans porte ni Péché, %s', (_nom, enCombat) => {
      const h = mage('shallya', 'base', 'armes-d-hast');
      if (enCombat) bataille(h, nain({ pos: { x: 20, y: 20 } })); else horsCombat(h);
      deDeCombat(5);
      g().incanterLeSort('h', 'arme-aethyrique');
      if (enCombat) g().cliquerLeCombattant('h', { confirm: true });
      const { choisie, offertes } = montree();
      expect([offertes[0], choisie]).toEqual(['arme-simple', 'baton-de-combat']);
      expect([incanter('persister'), etat(), tenue()]).toEqual([0, [1, 0, 0], expect.stringContaining('Bâton de combat')]);
    });

    it('la première forme offerte, réprouvée, prise au réglage : la porte parle, le Péché tombe', () => {
      bataille(mage('shallya', 'base', 'armes-d-hast'), nain({ pos: { x: 20, y: 20 } }));
      deDeCombat(5);
      g().incanterLeSort('h', 'arme-aethyrique');
      expect([incanter('persister', 'arme-simple'), etat(), tenue()]).toEqual([1, [1, 2, 0], expect.stringContaining('Arme simple')]);
    });

    it('la forme réprouvée s’annonce à son choix, avant le jet ; y renoncer garde la permise', () => {
      bataille(mage('shallya', 'base', 'armes-d-hast'), nain({ pos: { x: 20, y: 20 } }));
      deDeCombat(5);
      g().incanterLeSort('h', 'arme-aethyrique');
      g().jetRegler('cascade', 'formeConjuree', 'arme-simple', idDeLIncantation(g()));
      expect([kinds()[0], incantationEnCours(g())!.result]).toEqual(['infraction', null]);
      avanceEtapeCascade(g, undefined, () => 'renoncer');
      banc.avancer(1);
      expect([montree().choisie, incanter('persister'), etat(), tenue()]).toEqual(['baton-de-combat', 0, [1, 0, 0], expect.stringContaining('Bâton de combat')]);
    });

    it.each([[['base', 'armes-d-hast'], 'Bâton de combat'], [['base'], 'Arme simple']])('le lanceur de l’IA prend une forme permise s’il en a une : %j', (groupes, nom) => {
      const h = mage('shallya', ...groupes);
      bataille({ ...h, camp: 'ennemis' }, combattant({ id: 'heros', pos: { x: 20, y: 20 } }));
      deDeCombat(5);
      castSpell(banc.getState, banc.setState, vif(), vif(), 'arme-aethyrique', null);
      expect([incanter('persister'), tenue()]).toEqual([0, expect.stringContaining(nom)]);
    });

    it('le Sort joué sans fenêtre donne la même forme', () => {
      bataille(mage('shallya', 'base', 'armes-d-hast'), nain({ pos: { x: 20, y: 20 } }));
      jouerLeSortLance(banc.getState, banc.setState, vif(), vif(), entreeDe('spells', 'arme-aethyrique', CAT)!, 3);
      expect(tenue()).toContain('Bâton de combat');
    });

    it('une op d’auteur, hors de tout Sort, donne la même forme', () => {
      horsCombat(mage('shallya', 'base', 'armes-d-hast'));
      runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'grantWeapon', label: 'Lame', damage: 3, chooseForm: true }] } } as never);
      expect(tenue()).toBe('Lame (Bâton de combat)');
    });
  });
});

describe('la Fuite accorde un coup, elle ne l’impose pas (LDB 15 l.63)', () => {
  /** Le Nain hostile fuit devant `h`. */
  function fuite(h: Combatant): void {
    const n = nain();
    engage(h, n);
    bataille(n, h, loin());
    deDeCombat(20);
    faireFuir(g, banc.setState, vif('nain'));
  }
  /** Tranche le coup, puis mène la fuite. */
  function menerLaFuite(coup?: string, de = 5): CascadeStep[] {
    const vues: CascadeStep[] = [];
    for (let i = 0; i < 20 && g().pendingCascade; i++) {
      vues.push(...mener(coup ? { frapperLesFuyards: coup } : {}, de));
      banc.avancer(1);
    }
    return vues;
  }
  const issue = () => [vif('nain').wounds.current < 30, vif().sinPoints ?? 0, spendableAdvantage(g().battle, vif()) > 0, g().battle!.rupture?.voie];
  const choix = () => g().pendingCascade!.participants.find((e) => e.kind === 'frapperLesFuyards')!;

  it('le joueur frappe par défaut, ou laisse filer ; l’Avantage lui reste', () => {
    fuite(combattant({ id: 'h', pos: { x: 2, y: 2 } }));
    expect([choix().options!.map((o) => o.key), choix().defaultChoice]).toEqual([['frapper', 'laisser'], 'frapper']);
    menerLaFuite('laisser');
    expect(issue()).toEqual([false, 0, true, 'fuite']);
    fuite(combattant({ id: 'h', pos: { x: 2, y: 2 } }));
    menerLaFuite('frapper');
    expect(issue()[0]).toBe(true);
  });

  it('le prêtre est averti sur « frapper », et laisse filer par défaut ; frapper vaut consentement et pèse', () => {
    fuite(tenuPar('sigmar', 'pretre'));
    expect([choix().options!.find((o) => o.key === 'frapper')!.detail, choix().defaultChoice]).toEqual([expect.stringMatching(AVERTI), 'laisser']);
    const vues = menerLaFuite('frapper');
    expect([combien(vues, 'infraction'), issue().slice(0, 2)]).toEqual([0, [true, 2]]);
  });

  it.each([[95, false], [5, true]])('sous la garde de Sigmar, le Test de Conscience précède le coup ; raté, le Nain file (dé %i)', (de, frappe) => {
    fuite(tenuPar('sigmar', 'garde'));
    const vues = menerLaFuite('frapper', de);
    expect([combien(vues, 'protection'), issue()[0], issue()[3]]).toEqual([1, frappe, 'fuite']);
  });

  it.each([['sigmar', false], ['ulric', true]])('l’IA que son dieu détourne laisse filer : %s', (dieu, frappe) => {
    const [h, n] = [tenuPar(dieu, 'pretre', { camp: 'ennemis' }), nain({ camp: 'groupe' })];
    engage(h, n);
    bataille(n, h, combattant({ id: 'loin', camp: 'ennemis', pos: { x: 30, y: 30 } }));
    deDeCombat(20);
    faireFuir(g, banc.setState, vif('nain'));
    menerLaFuite();
    expect(issue()).toEqual([frappe, 0, true, 'fuite']);
  });

  it('au bord du plateau, l’offre de courir après lui avertit aussi sur le coup (AA 83 l.123)', () => {
    const [h, n] = [tenuPar('sigmar', 'pretre', { pos: { x: 2, y: 4 } }), nain({ pos: { x: 1, y: 4 } })];
    engage(h, n);
    bataille(n, h);
    glacis();
    faireFuir(g, banc.setState, vif('nain'));
    const { options, defaultChoice } = choix();
    expect([options!.map((o) => [o.key, AVERTI.test(o.detail ?? '')]), defaultChoice]).toEqual([[['frapper', true], ['laisser', false], ['poursuivre', false]], 'laisser']);
  });
});

describe('le croyant de l’IA au contact d’une cible interdite (LDB 40 l.25-31 ; LDB 15 l.49)', () => {
  function tour({ autre = true, groupe = 'nain', de = 20, chars = {} }: { autre?: boolean; groupe?: string; de?: number; chars?: object } = {}): void {
    const h = tenuPar('sigmar', 'pretre', { camp: 'ennemis', characteristics: { ...CARS, ...chars } });
    const n = combattant({ id: 'nain', pos: { x: 3, y: 2 }, groups: [groupe] } as never);
    bataille(h, n, ...(autre ? [combattant({ id: 'humain', pos: { x: 12, y: 9 } })] : []));
    glacis();
    engage(h, n);
    deDeCombat(de);
    runEnemyAI(banc.getState, banc.setState, 'h');
    banc.jusquA((s) => !!defenseEnCours(s) || s.battle?.turn !== 0);
  }
  const vise = () => defenseEnCours(g())?.defenderId;

  it('une cible permise hors d’atteinte, il se désengage vers elle, sans pécher', () => {
    tour({ chars: { agilite: 95 }, de: 3 });
    const [adverse] = g().pendingCascade!.participants.filter((x) => !x.committed);
    expect([adverse.kind, adverse.actorId]).toEqual(['adverseDuTestOppose', 'nain']);
    g().jetLancer('cascade', adverse.id);
    g().jetValider('cascade');
    banc.jusquA((s) => !!defenseEnCours(s) || s.battle?.turn !== 0);
    expect([vise(), vif().pos, vif().sinPoints ?? 0, vif('nain').wounds.current]).toEqual([undefined, expect.not.objectContaining({ x: 2, y: 2 }), 0, 30]);
  });

  it('l’Esquive fermée, son Avantage au plafond et ses adversaires, en Frénésie, sourds à son Charme, il se met sur la défensive', () => {
    rouvrirSous(CAT);
    const h = tenuPar('sigmar', 'pretre', { camp: 'ennemis', movement: 0, advantage: elanLu(4) });
    const n = combattant({ id: 'nain', pos: { x: 3, y: 2 }, groups: ['nain'], psychState: [{ type: 'frenesie' }] } as never);
    bataille(h, n, combattant({ id: 'humain', pos: { x: 12, y: 9 }, psychState: [{ type: 'frenesie' }] } as never));
    glacis();
    engage(h, n);
    runEnemyAI(banc.getState, banc.setState, 'h');
    expect([vif().defensiveStance, vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([expect.objectContaining({ id: expect.any(String) }), 30, 0]);
  });

  it.each([[{ autre: false }], [{ groupe: 'humain' }]])('toutes ses cibles interdites, ou aucune, il se bat : %o', (cas) => {
    tour(cas);
    expect(vise()).toBe('nain');
  });
});

it('le balayage de l’IA saute qui son dieu protège, sans y perdre un enchaînement (LDB 14 l.9 ; LDB 40 l.25-31)', () => {
  const h = tenuPar('sigmar', 'pretre', { camp: 'ennemis' });
  const [touche, n, humain] = [combattant({ id: 'touche', pos: { x: 2, y: 3 } }), combattant({ id: 'nain', pos: { x: 3, y: 2 }, groups: ['nain'] } as never), combattant({ id: 'humain', pos: { x: 1, y: 2 } })];
  bataille(h, touche, n, humain);
  resumeCleaveChain(banc.getState, banc.setState, vif(), vif('touche'), { hitIds: ['touche'], n: 0, bcc: 1, fm: false }, { hit: true });
  expect([defenseEnCours(g())?.defenderId, vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual(['humain', 30, 0]);
});

it('supprimer la panoplie en main n’arme pas la suivante sans la porte (LDB 31 l.39)', () => {
  const [baton, lame] = ['baton-de-combat', 'arme-simple'].map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: id }));
  const h = tenuPar('shallya', 'pretre', { weapons: [], items: [baton, lame], loadouts: [{ id: 'a', main: baton.uid }, { id: 'b', main: lame.uid }], activeLoadoutId: 'a' });
  recomputeLoadout(h, CAT);
  banc.setState({ mode: 'exploration', battle: null, party: [h], pendingCascade: null } as never);
  const etat = () => { const p = g().party[0]; return [p.activeLoadoutId, p.sinPoints ?? 0]; };
  g().supprimerLaPanoplie('h', 'a');
  expect([kinds(), etat()]).toEqual([['infraction'], ['a', 0]]);
  mener({ infraction: 'persister' });
  expect(etat()).toEqual(['b', 2]);
});

describe('Au contact et l’Empoignade passent la porte de leur verbe (LDB 62 l.174 ; LDB 14 l.159)', () => {
  it.each([['ouvrirLAuContact'], ['ouvrirLEmpoignade']] as const)('%s : le prêtre est averti, et le Péché tombe au Test joué', (verbe) => {
    rouvrirSous(catalogueAvec({}, { ...CAT.composition, regles: { ...CAT.composition.regles, 'combat-longueur-arme': true } }));
    const [h, n] = [tenuPar('sigmar', 'pretre'), nain()];
    engage(h, n);
    if (verbe === 'ouvrirLEmpoignade') { h.grapplingWith = ['nain']; n.grapplingWith = ['h']; }
    n.weapons = [{ ...arme('pique'), reach: 'longue' } as never];
    bataille(h, n, loin());
    g()[verbe]('nain');
    expect(kinds()).toEqual(['infraction']);
    mener({ infraction: 'persister', ouvertureDEmpoignade: 'tester' });
    expect(vif().sinPoints).toBe(2);
  });
});
const PAREE = { hit: false, attackerRoll: 64, defenderRoll: 12, netSL: 4, critical: false, advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST, parryWeapon: arme('rapiere', [{ id: 'rapide' }]),
  defenderDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 12, success: true, sl: drFixe(5), mods: [], mode: 'parade' },
  attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 64, success: false, sl: drFixe(-1), mods: [] } } as unknown as AttackResult;
/** Un tireur au talent Tir rapide. */
const tireur = (id: string, y: number, garde: Partial<Combatant> = {}) => combattant({ ...garde, id, camp: 'ennemis', pos: { x: 8, y }, weapons: [ARC], items: [{ uid: 'arc', label: 'Arc', kind: 'distance', qualities: [] }], loadouts: [{ id: 's', main: 'arc' }], activeLoadoutId: 's', talents: [talent('tir-rapide')] } as never);

describe('le Test de Conscience ne décide que du coup : ce qui le suivait reprend toujours (LDB 41 l.76)', () => {
  it.each(CAS)('la Riposte : %o', ({ ia, protege, de }) => {
    const n = cible(ia, protege);
    champ(ia, de, { weapons: [arme('rapiere', [{ id: 'rapide' }])], talents: [talent('riposte')] as never }, n, loin());
    engage(vif(), vif('nain'));
    const signal = applyAttackResult(banc.getState, banc.setState, vif('nain'), vif(), vif('nain').weapons[0], PAREE, { suite: SUITE });
    if (ia) expect([signal, reste()]).toEqual([undefined, VIDE]);
    expect([terme(de), vif('nain').wounds.current < 90, g().battle!.acted, reste()]).toEqual([protege ? 1 : 0, !protege || de === 5, false, VIDE]);
  });

  it.each(CAS)('l’attaque gratuite de talent : %o', ({ ia, protege, de }) => {
    const n = cible(ia, protege, { conditions: [{ id: 'surpris', value: 1 }] as never });
    champ(ia, de, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, n, loin());
    engage(vif(), vif('nain'));
    applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
    if (ia && protege && de === 95) expect(reste()).toEqual(VIDE);
    expect([terme(de, { choixDeclenche: 'avantage' }), Object.values(vif().freeAttacksThisRound ?? {}).some((x) => !!x), g().battle!.acted, reste()]).toEqual([protege ? 1 : 0, !protege || de === 5, false, VIDE]);
  });

  it.each(CAS)('la volée : %o', ({ ia, protege, de }) => {
    const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { count: { n: 1, sides: 10 }, radiusM: 1.5 } } }] } as never;
    rouvrirSous(catalogueAvec(livre, { regles: SANS_DEROUTE }));
    const n = cible(ia, protege, { pos: { x: 6, y: 2 } });
    champ(ia, de, { weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }, n, loin());
    jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 2 } } });
    if (ia && protege && de === 95) expect(reste()).toEqual(VIDE);
    expect([terme(de), g().battle!.acted, reste()]).toEqual([protege ? 1 : 0, false, VIDE]);
  });

  it.each(DE_LA_MACHINE)('la 2ᵉ frappe des deux armes : %o', ({ ia, protege, de }) => {
    const lames = [{ ...arme('m'), hand: 'main', hands: 1 }, { ...arme('o'), hand: 'secondaire', hands: 1 }] as never as Weapon[];
    champ(ia, de, { weapons: lames, talents: [talent('maniement-de-deux-armes')] as never }, cible(ia, protege));
    engage(vif(), vif('nain'));
    applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, dualMain: { offWeaponUid: 'o' } } });
    if (protege && de === 95) expect(reste()).toEqual(VIDE);
    expect([terme(de), g().battle!.acted, reste()]).toEqual([protege ? 1 : 0, false, VIDE]);
  });

  it.each(DE_LA_MACHINE)('le Tir rapide, puis celui du tireur suivant : %o', ({ protege, de }) => {
    bataille(cible(true, protege), tireur('h', 2, tenuPar('sigmar', 'garde')), tireur('second', 4));
    banc.setState({ battle: { ...g().battle!, turn: -1 } });
    deDeCombat(de);
    runPreemptShots(banc.getState, banc.setState);
    const tests = terme(de);
    const tire = g().battle!.log.some((l) => l.kind === 'tir' && l.actorId === 'h');
    expect([tests, tire, !!vif('second').loseNextAction, g().battle!.turn >= 0, reste()]).toEqual([protege ? 1 : 0, !protege || de === 5, true, true, VIDE]);
  });

  it.each(CAS)('l’arme que le coup fait lâcher : %o', ({ ia, protege, de }) => {
    const lame = { ...itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!, uid: 'lame' };
    const n = cible(ia, false, { weapons: [], items: [lame], loadouts: [{ id: 'n', main: 'lame' }], activeLoadoutId: 'n' } as never);
    const h = tenuPar(protege ? 'shallya' : 'sigmar', 'garde', { camp: camps(ia).h, weapons: [], items: [], loadouts: [{ id: 'h' }], activeLoadoutId: 'h', advantage: elanFixe(3), talents: [talent('desarmer')] } as never);
    for (const c of [h, n]) recomputeLoadout(c, CAT);
    engage(h, n);
    bataille(h, n, loin());
    banc.setState({ battle: { ...g().battle!, turn: 1, acted: true } });
    deDeCombat(de);
    jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: unarmedWeapon(), res: { ...TOUCHE, suiteDuMode: 'desarmement' }, depuis: 'reaction', suite: SUITE });
    if (ia) expect(g().battle!.acted, 'la suite attend la chute de l’arme').toBe(protege && de === 95);
    expect([terme(de, { saisieEnLAir: 'saisir' }), vif().weapons.some((w) => w.uid === 'lame'), vif('nain').weapons.some((w) => w.uid === 'lame'), g().battle!.acted, reste()])
      .toEqual([protege ? 1 : 0, !protege || de === 5, false, false, VIDE]);
  });

  describe.each([['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]])('la Fuite, cœur %s (LDB 15 l.63 ; CRB 035 l.57)', (coeur, cat) => {
    it.each(CAS.flatMap((c) => [1, 2].map((adversaires) => ({ ...c, adversaires }))))('%o', ({ ia, protege, de, adversaires }) => {
      rouvrirSous(cat);
      const n = cible(ia, protege);
      const second = combattant({ id: 'second', camp: camps(ia).h, pos: { x: 4, y: 2 }, advantage: elanFixe(2) });
      champ(ia, de, { advantage: elanFixe(2) }, n, adversaires === 2 ? second : loin());
      engage(vif(), vif('nain'));
      if (adversaires === 2) engage(vif('second'), vif('nain'));
      banc.setState({ battle: { ...g().battle!, turn: 1 } });
      faireFuir(g, banc.setState, vif('nain'));
      const tests = terme(de, { frapperLesFuyards: 'frapper', choixDeclenche: 'oui' });
      const frappe = !protege || de === 5;
      const faits = g().battle!.log.map((l) => `${l.kind}:${l.actorId}`).filter((f, rang, tous) => /^(fuite|information|attaque|peur):/.test(f) && (f !== 'information:h' || f !== tous[rang - 1]));
      const conscience = protege ? ['information:h'] : [];
      const coup = frappe ? ['attaque:h'] : [];
      expect(faits, 'le Test, le coup, puis ce qui les suit, une seule fois').toEqual(coeur === '4e'
        ? [...conscience, 'fuite:nain', ...coup, ...(!ia && de === 5 ? ['information:nain'] : [])]
        : ['fuite:nain', ...conscience, ...coup, ...(adversaires === 2 ? ['attaque:second'] : []), 'peur:nain']);
      expect(vif('nain').conditions.find((c) => c.id === 'brise')?.value).toBe(coeur === '4e' ? undefined : adversaires);
      expect(['nain', 'h', 'second'].map((id) => g().battle!.combatants.find((c) => c.id === id)?.engagedWith?.length ?? 0)).toEqual([0, 0, 0]);
      if (coeur === '4e') expect(vif('nain').wounds.current < 90).toBe(de === 5);
      expect([tests, g().battle!.rupture?.voie, defenseEnCours(g()), reste()]).toEqual([protege ? 1 : 0, 'fuite', null, VIDE]);
    });
  });

  it.each([5, 95])('ce que le coup rendu ouvre reçoit la suite : le fuyard du joueur se défend avant de partir : dé %s (CRB 035 l.57)', (de) => {
    rouvrirSous(catalogueDuJeu5e());
    champ(true, de, { advantage: elanFixe(2) }, cible(true, true), loin());
    banc.setState({ net: { ...g().net, gmSeat: 0 }, battle: { ...g().battle!, turn: 1 } });
    engage(vif(), vif('nain'));
    faireFuir(g, banc.setState, vif('nain'));
    const film: unknown[] = [];
    for (let i = 0; i < 20 && (g().pendingCascade || defenseEnCours(g())); i++) {
      film.push([defenseEnCours(g()) ? 'defense' : kinds()[0], g().battle!.rupture?.voie]);
      if (defenseEnCours(g())) jouerLaDefense(g);
      else avanceEtapeCascade(g, (s) => (s.kind === 'protection' ? de : 20), (s) => ({ choixDeclenche: 'oui' } as Record<string, string>)[s.kind]);
      banc.avancer(1);
    }
    expect(film).toEqual([['choixDeclenche', undefined], ['protection', undefined], ...(de === 5 ? [['jetDAttaque', undefined], ['defense', undefined]] : [])]);
    expect([g().battle!.rupture?.voie, reste()]).toEqual(['fuite', VIDE]);
    expect(g().battle!.log.map((l) => `${l.kind}:${l.actorId}`)).toEqual(['detail:h', 'fuite:nain', 'information:h', ...(de === 5 ? ['detail:h', 'attaque:h'] : ['information:h']), 'peur:nain']);
  });

  describe('ce que le dieu d’un prêtre conduit par l’IA retient (LDB 40 l.25-31)', () => {
    const pretre = () => tenuPar('sigmar', 'pretre', { camp: 'ennemis' });

    it.each([['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]])('le coup dû au fuyard, cœur %s : le refus se lit au journal, une fois (LDB 15 l.63 ; CRB 035 l.57)', (_coeur, cat) => {
      rouvrirSous(cat);
      bataille({ ...pretre(), advantage: elanFixe(2) }, cible(true, true), loin());
      engage(vif(), vif('nain'));
      deDeCombat(5);
      banc.setState({ battle: { ...g().battle!, turn: 1 } });
      faireFuir(g, banc.setState, vif('nain'));
      terme(5);
      expect([refus(), vif('nain').wounds.current, g().battle!.rupture?.voie, reste()]).toEqual([[{ motif: 'gesteFerme', qui: nomDe(vif()), culte: { id: 'sigmar' } }], 90, 'fuite', VIDE]);
    });

    it('la cible qu’il contourne de lui-même ne dit rien', () => {
      const autre = combattant({ id: 'autre', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) });
      bataille(pretre(), cible(true, true), autre);
      glacis();
      for (const id of ['nain', 'autre']) engage(vif(), vif(id));
      deDeCombat(5);
      runEnemyAI(banc.getState, banc.setState, 'h');
      for (let i = 0; i < 5 && g().battle!.turn === 0; i++) { banc.jusquA((s) => !!defenseEnCours(s) || !!s.pendingCascade || s.battle?.turn !== 0); terme(5); }
      expect([g().battle!.log.some((l) => l.kind === 'attaque' && l.actorId === 'h'), vif('nain').wounds.current, refus()]).toEqual([true, 90, []]);
    });

    it('frénétique, les deux coups de son tour vont à l’autre, à égale distance du protégé plus blessé (LDB 21 l.33)', () => {
      const autre = combattant({ id: 'autre', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) });
      bataille({ ...pretre(), psychState: [{ type: 'frenesie' }] } as never, cible(true, true, { wounds: blessuresDeBase(90, 80) }), autre);
      glacis();
      for (const id of ['nain', 'autre']) engage(vif(), vif(id));
      deDeCombat(5);
      runEnemyAI(banc.getState, banc.setState, 'h');
      const vises: string[] = [];
      for (let i = 0; i < 5 && g().battle!.turn === 0; i++) {
        banc.jusquA((s) => !!defenseEnCours(s) || s.battle!.turn !== 0);
        if (defenseEnCours(g())) vises.push(defenseEnCours(g())!.defenderId);
        terme(5);
      }
      expect([vises, vif('nain').wounds.current, refus(), reste()]).toEqual([['autre', 'autre'], 80, [], VIDE]);
    });
  });

  describe.each([['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]])('la porte d’un geste joué au milieu d’une séquence de combat s’y insère, cœur %s (LDB 40 l.25-31 ; LDB 41 l.76)', (_coeur, cat) => {
    const LAMES = [{ ...arme('m'), hand: 'main', hands: 1 }, { ...arme('o'), hand: 'secondaire', hands: 1 }] as never as Weapon[];
    const OFFRES = [
      { nom: 'le balayage', slot: 'pendingCleave', ferme: 'frappeMortelle', geste: () => g().frapperEnBalayage('nain'), res: { ...TOUCHE, cleave: true }, suite: { ...SUITE, enchainement: { mode: 'balayage', wasChain: false } } },
      { nom: 'la seconde arme', slot: 'pendingDualStrike', ferme: 'secondeFrappe', geste: () => g().frapperDeLaSecondeArme('nain'), res: TOUCHE, suite: { ...SUITE, dualMain: { offWeaponUid: 'o' } } },
    ] as const;
    type Offre = typeof OFFRES[number];
    /** Le coup de `h` sur `touche` offre la frappe suivante, `nain` à portée. */
    function offrir({ slot, res, suite }: Offre, h: Combatant): void {
      rouvrirSous(cat);
      const touche = combattant({ id: 'touche', camp: 'ennemis', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) });
      bataille(h, cible(false, true), touche);
      for (const c of ['nain', 'touche']) engage(vif(), vif(c));
      deDeCombat(5);
      applyAttackResult(banc.getState, banc.setState, vif(), vif('touche'), vif().weapons[0], res as never, { suite: suite as never });
      expect([!!g()[slot], kinds(), g().suspendedCascades.length]).toEqual([true, ['jetDAttaque'], 0]);
    }
    /** Mène la fenêtre de la porte seule. */
    const trancher = (choix: string | undefined, de: number) => {
      avanceEtapeCascade(g, () => de, () => choix);
      banc.avancer(1);
    };

    it.each(OFFRES.flatMap((o) => ([['pretre', 'persister', 5], ['pretre', 'renoncer', 5], ['garde', undefined, 5], ['garde', undefined, 95]] as const).map((c) => [o.nom, ...c, o] as const)))('%s, %s, %s, dé %i', (_nom, tenu, choix, de, o) => {
      offrir(o, tenuPar('sigmar', tenu, { weapons: LAMES }));
      const part = choix === 'persister' || (tenu === 'garde' && de === 5);
      o.geste();
      expect([kinds(), g().suspendedCascades.length]).toEqual([[tenu === 'pretre' ? 'infraction' : 'protection', 'jetDAttaque'], 0]);
      trancher(choix, de);
      expect([!!attaqueEnCours(g()), !!g()[o.slot], kinds(), g().suspendedCascades.length]).toEqual([part, true, ['jetDAttaque'], 0]);
      if (part) { if (!attaqueEnCours(g())!.result) lancerLAttaque(g()); g().jetValider('cascade'); terme(de); }
      if (g()[o.slot]) g().fenetreFermer(o.ferme);
      expect([reste(), !!attaqueEnCours(g())]).toEqual([VIDE, false]);
    });

    it.each(OFFRES.map((o) => [o.nom, o] as const))('%s : renoncer, puis le même geste persisté', (_nom, o) => {
      offrir(o, tenuPar('sigmar', 'pretre', { weapons: LAMES }));
      for (const choix of ['renoncer', 'persister']) { o.geste(); trancher(choix, 5); }
      expect([attaqueEnCours(g())?.targetId, kinds(), g().suspendedCascades.length]).toEqual(['nain', ['jetDAttaque'], 0]);
    });
  });

  it.each([1, 2])('la Fuite devant un siège humain, sans dieu : le dernier coup se joue avant le départ, %i adversaire(s) (CRB 035 l.57)', (adversaires) => {
    rouvrirSous(catalogueDuJeu5e());
    const frappeur = (id: string, x: number) => combattant({ id, camp: 'ennemis', pos: { x, y: 2 }, advantage: elanFixe(2) });
    bataille(frappeur('h', 2), cible(true, false), ...(adversaires === 2 ? [frappeur('second', 4)] : []), loin());
    const frappeurs = ['h', ...(adversaires === 2 ? ['second'] : [])];
    for (const id of frappeurs) engage(vif(id), vif('nain'));
    deDeCombat(5);
    banc.setState({ net: { ...g().net, gmSeat: 0 }, battle: { ...g().battle!, turn: 1 } });
    faireFuir(g, banc.setState, vif('nain'));
    terme(5, { choixDeclenche: 'oui' });
    expect(g().battle!.log.map((l) => `${l.kind}:${l.actorId}`)).toEqual([
      ...frappeurs.map((id) => `detail:${id}`), 'fuite:nain', ...frappeurs.flatMap((id) => [`detail:${id}`, `attaque:${id}`]), 'peur:nain']);
    expect([vif('nain').engagedWith?.length ?? 0, g().battle!.rupture?.voie, reste()]).toEqual([0, 'fuite', VIDE]);
  });

  it('le coup qu’accorde un Test déclenché se joue avant la suite confiée au Test (CRB 035 l.57)', () => {
    rouvrirSous(catalogueDuJeu5e());
    bataille(combattant({ id: 'h', camp: 'ennemis', pos: { x: 2, y: 2 } }), cible(true, false), loin());
    engage(vif(), vif('nain'));
    deDeCombat(5);
    banc.setState({ net: { ...g().net, gmSeat: 0 }, battle: { ...g().battle!, turn: 1 } });
    const frappe = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] } } as const;
    runCombatFlow({ get: banc.getState, set: banc.setState, target: vif(), caster: vif(), label: 'Test', opsCtx: { source: { kind: 'talent', id: 'frappe-reactive' } }, freeAttack: { targetId: 'nain', cap: 1, key: 'fuite' } },
      { kind: 'test', test: { characteristic: 'initiative', difficulty: 'intermediaire' }, reussite: frappe, echec: { kind: 'sequence', etapes: [] } } as never);
    confierLaSuite(banc.setState, [{ verbe: 'completerLaFuite', moverId: 'nain', foeId: 'h', brises: 1 }]);
    terme(5);
    expect([g().battle!.log.map((l) => `${l.kind}:${l.actorId}`).filter((l) => /^(attaque|peur):/.test(l)), reste()]).toEqual([['attaque:h', 'peur:nain'], VIDE]);
  });

  it.each([[false, 1, 0], [true, 1, 1]])('renoncer à une cible de la volée vaut pour la volée entière : une autre à portée %s (ADE II 21 l.285 ; LDB 40 l.29-31)', (autre, avertis, choisis) => {
    const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { count: { n: 1, sides: 10 }, radiusM: 1.5 } } }] } as never;
    rouvrirSous(catalogueAvec(livre, { regles: SANS_DEROUTE }));
    bataille(tenuPar('sigmar', 'pretre', { weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }), cible(false, true, { pos: { x: 6, y: 2 } }), ...(autre ? [cible(false, false, { id: 'autre', pos: { x: 6, y: 3 } })] : []), loin());
    deDeCombat(5);
    jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 3 } } });
    const vues = mener({ infraction: 'renoncer', cibleDeLaVolee: 'nain' });
    expect([combien(vues, 'infraction'), combien(vues, 'cibleDeLaVolee'), vif('nain').wounds.current, autre && vif('autre').wounds.current < 90, reste()]).toEqual([avertis, choisis, 90, autre, VIDE]);
  });

  describe.each([[true], [false]])('nulle cible que la machine choisit pour un prêtre ne vient de sous son dieu, une autre possible : %s (LDB 40 l.25-31)', (autre) => {
    const pretre = (p: Partial<Combatant> = {}) => tenuPar('sigmar', 'pretre', { camp: 'ennemis', ...p });
    const permis = (p: Partial<Combatant> = {}) => combattant({ id: 'autre', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90), ...p });
    /** `h` à son tour, son Action prise, devant `n` et, s'il en reste une autre, `p` ; tous au contact. */
    function poser(h: Combatant, n: Combatant, p: Combatant = permis()): void {
      bataille(h, n, ...(autre ? [p] : []), loin());
      glacis();
      banc.setState({ battle: { ...g().battle!, acted: true } });
      for (const c of [n, ...(autre ? [p] : [])]) engage(vif(), vif(c.id));
      deDeCombat(5);
    }
    const vise = () => { banc.jusquA((s) => !!defenseEnCours(s) || s.battle!.turn !== 0, 10); return defenseEnCours(g())?.defenderId; };
    const coups = (sorte: string) => g().battle!.log.filter((l) => l.kind === sorte && l.actorId === 'h').length;

    it('le Tir rapide prend l’autre, plus loin, ou ne part pas (LDB 11 l.97-103)', () => {
      bataille(cible(true, true), tireur('h', 2, pretre()), ...(autre ? [permis({ pos: { x: 2, y: 20 } })] : []));
      vif().talents = [...pretre().talents!, talent('tir-rapide')] as never;
      banc.setState({ battle: { ...g().battle!, turn: -1 } });
      deDeCombat(5);
      runPreemptShots(banc.getState, banc.setState);
      terme(5);
      expect([coups('tir') > 0, !!vif().loseNextAction, vif('nain').wounds.current, refus(), g().battle!.turn >= 0, reste()]).toEqual([autre, autre, 90, [], true, VIDE]);
    });

    it('la 2ᵉ frappe des deux armes, puis la suite du coup (LDB 10 l.763-769)', () => {
      const lames = [{ ...arme('m'), hand: 'main', hands: 1 }, { ...arme('o'), hand: 'secondaire', hands: 1 }] as never as Weapon[];
      poser(pretre({ weapons: lames }), cible(true, true, { characteristics: { ...CARS, endurance: 10 } }));
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, dualMain: { offWeaponUid: 'o' } } });
      expect(defenseEnCours(g())?.defenderId).toBe(autre ? 'autre' : undefined);
      terme(5);
      expect([vif('nain').wounds.current, refus(), g().battle!.acted, reste()]).toEqual([88, [], false, VIDE]);
    });

    it('la volée épargne la principale protégée tant qu’une autre est à portée (ADE II 21 l.285)', () => {
      const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { count: { n: 1, sides: 10 }, radiusM: 1.5 } } }] } as never;
      rouvrirSous(catalogueAvec(livre, { regles: SANS_DEROUTE }));
      poser(pretre({ weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }), cible(true, true, { pos: { x: 8, y: 2 } }), permis({ pos: { x: 8, y: 3 } }));
      jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 2 } } });
      terme(5);
      expect([coups('tir'), vif('nain').wounds.current < 90, reste()]).toEqual([2, !autre, VIDE]);
    });

    it('la volée dont la principale est tombée ne se détourne pas sur une protégée (ADE II 21 l.285)', () => {
      const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { count: { n: 1, sides: 10 }, radiusM: 1.5 } } }] } as never;
      rouvrirSous(catalogueAvec(livre, { regles: SANS_DEROUTE }));
      const tombe = combattant({ id: 'tombe', pos: { x: 8, y: 2 }, dead: true });
      bataille(pretre({ weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }), tombe, cible(true, true, { pos: { x: 8, y: 1 } }), ...(autre ? [permis({ pos: { x: 8, y: 3 } })] : []), loin());
      deDeCombat(5);
      jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'tombe', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 1 } } });
      terme(5);
      expect([coups('tir'), vif('nain').wounds.current, refus(), reste()]).toEqual([autre ? 1 : 0, 90, [], VIDE]);
    });

    it('l’attaque gratuite de la Frénésie (LDB 21 l.33)', () => {
      poser(pretre({ psychState: [{ type: 'frenesie' }] as never }), cible(true, true, { wounds: blessuresDeBase(90, 80) }));
      const parti = aiAvailableFreeAttack(banc.getState, vif());
      expect([parti, vise(), vif('nain').wounds.current, refus()]).toEqual([autre, autre ? 'autre' : undefined, 80, []]);
    });

    it('l’attaque gratuite de créature (LDB 85 l.387)', () => {
      poser(pretre({ size: 'enorme', advantage: elanFixe(3), pendingFreeAttacks: ['pietinement'] } as never), cible(true, true));
      const parti = aiCreatureFreeAttacks(banc.getState, vif());
      expect([parti, vise(), vif('nain').wounds.current, refus()]).toEqual([autre, autre ? 'autre' : undefined, 90, []]);
    });

    it('le Souffle gratuit ne part pas quand sa zone couvre une protégée (LDB 85 l.314)', () => {
      const large = combattant({ id: 'large', pos: { x: 3, y: 2 }, characteristics: { ...CARS, force: 90 }, wounds: blessuresDeBase(90) });
      const souffleur = pretre({ traits: [{ id: 'souffle', value: 6 }], characteristics: { ...CARS, endurance: 90 }, advantage: elanFixe(3), pendingFreeAttacks: ['souffle'] } as never);
      bataille(souffleur, large, cible(true, true, { pos: { x: 6, y: 2 } }), ...(autre ? [permis({ pos: { x: 2, y: 6 }, characteristics: { ...CARS, force: 10 } })] : []));
      glacis();
      banc.setState({ battle: { ...g().battle!, acted: true } });
      deDeCombat(5);
      const parti = aiCreatureFreeAttacks(banc.getState, vif());
      terme(5);
      expect([parti, coups('attaque') > 0, vif('nain').wounds.current, refus()]).toEqual([autre, autre, 90, []]);
    });

    it('l’attaque gratuite de talent, contre la cible du coup (LDB 10 l.72)', () => {
      poser(pretre({ talents: [...pretre().talents!, talent('assaut-feroce')] as never, advantage: elanFixe(3) }), cible(true, true));
      const touchee = autre ? 'autre' : 'nain';
      applyAttackResult(banc.getState, banc.setState, vif(), vif(touchee), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      expect([vise(), vif('nain').wounds.current, refus()]).toEqual([autre ? 'autre' : undefined, autre ? 90 : 88, []]);
    });

    it('la Riposte, contre qui le frappe (LDB 10 l.1033)', () => {
      poser(pretre({ weapons: [arme('rapiere', [{ id: 'rapide' }])], talents: [...pretre().talents!, talent('riposte')] as never }), cible(true, true));
      const assaillant = autre ? 'autre' : 'nain';
      applyAttackResult(banc.getState, banc.setState, vif(assaillant), vif(), vif(assaillant).weapons[0], PAREE, { suite: SUITE });
      terme(5);
      expect([vif(assaillant).wounds.current < 90, refus(), reste()]).toEqual([autre, [], VIDE]);
    });

    it('la réaction de Porte-bouclier en Dégâts (AA 86 l.79)', () => {
      reglerLaPartie('combat-aa-avantage-groupe', true);
      const bouclier = { ...weaponFromItem(itemFromTrappingById('bouclier', idsDeTest, undefined, undefined, CAT)!), uid: 'bouclier' } as Weapon;
      poser(pretre({ weapons: [arme('epee'), bouclier], talents: [...pretre().talents!, talent('porte-bouclier')] as never, advantage: elanFixe(9) }), cible(true, true));
      banc.setState({ battle: { ...g().battle!, advantagePools: { groupe: 5, ennemis: 5 } } });
      const assaillant = autre ? 'autre' : 'nain';
      applyAttackResult(banc.getState, banc.setState, vif(assaillant), vif(), vif(assaillant).weapons[0], { ...PAREE, parryWeapon: bouclier }, { suite: SUITE });
      terme(5);
      expect([vif(assaillant).wounds.current < 90, refus(), reste()]).toEqual([autre, [], VIDE]);
    });

    it('le rebond des Attaques en chaîne (LDB 47 l.338)', () => {
      const touchee = combattant({ id: 'touchee', pos: { x: 6, y: 2 }, wounds: blessuresDeBase(8, 1) });
      bataille(pretre(), touchee, cible(true, true, { pos: { x: 6, y: 3 } }), ...(autre ? [permis({ pos: { x: 6, y: 4 } })] : []), loin());
      deDeCombat(5);
      const jet = { cast: true, roll: 30, target: 70, sl: drFixe(2), isCritical: false, isFumble: false, hit: true, woundsLost: 5, damage: 20, location: 'corps', defenderDefeated: false, issue: { ...TOUCHE_DE_TEST, sort: { id: 'attaques-en-chaine' } } };
      applyCast(banc.getState, banc.setState, PASSE, vif(), [vif('touchee')], entreeDe('spells', 'attaques-en-chaine', CAT)!, jet as never, true);
      terme(5);
      expect([vif('nain').wounds.current, autre && vif('autre').wounds.current < 90, refus()]).toEqual([90, autre, []]);
    });

    it('les cibles en plus de la Surincantation (LDB 47 l.28-31)', () => {
      bataille(pretre(), combattant({ id: 'touchee', pos: { x: 6, y: 2 } }), cible(true, true, { pos: { x: 6, y: 3 } }), ...(autre ? [permis({ pos: { x: 6, y: 6 } })] : []));
      glacis();
      const sort = entreeDe('spells', 'carreau', CAT)!;
      const jet = { cast: true, sl: drFixe(12), niRequired: 2, roll: 10, target: 85, isCritical: false, isFumble: false };
      const plan = surincantationDuMoteur(g(), { casterId: 'h', targetId: 'touchee', spellId: sort.id } as never, vif(), sort, jet as never, undefined);
      expect(plan.extraTargetIds ?? []).toEqual(autre ? ['autre'] : []);
    });

    it('la charge (LDB 15 l.35)', () => {
      bataille(pretre(), cible(true, true, { pos: { x: 7, y: 2 } }), ...(autre ? [permis({ pos: { x: 2, y: 8 } })] : []));
      glacis();
      deDeCombat(5);
      runEnemyAI(banc.getState, banc.setState, 'h');
      banc.jusquA((s) => !!defenseEnCours(s) || s.battle!.turn !== 0);
      expect([defenseEnCours(g())?.defenderId, vif().chargedThisTurn, refus()]).toEqual([autre ? 'autre' : 'nain', true, []]);
    });

    it('l’arme à Explosion ne vise personne dont l’aire prendrait une protégée (LDB 62 l.252)', () => {
      const bombarde = { ...ARC, subType: undefined, qualities: [{ id: 'a-explosion', value: 5 }] } as never;
      bataille(pretre({ weapons: [bombarde] }), cible(true, true, { pos: { x: 12, y: 2 } }), permis({ pos: { x: 12, y: 3 }, wounds: blessuresDeBase(90, 5) }), ...(autre ? [permis({ id: 'isole', pos: { x: 2, y: 14 } })] : []));
      glacis();
      const action = chooseEnemyAction(buildAiInput(vif(), g));
      expect(action.kind === 'tir' && action.targetId).toBe(autre && 'isole');
    });

    it('le survol (SWC 06 l.83)', () => {
      bataille(pretre({ traits: [{ id: 'sillage-de-feu' }] } as never), cible(true, true, { pos: { x: 6, y: 2 } }), ...(autre ? [permis({ pos: { x: 7, y: 2 } })] : []));
      glacis();
      banc.setState({ battle: { ...g().battle!, trajetDuTour: [6, 7].map((x) => ({ x, y: 2 })) } });
      expect(buildAiInput(vif(), g).attaquesDeZone!.map(({ id, cibles }) => [id, cibles().map((c) => c.id)])).toEqual([['pluie-de-braises', autre ? [] : ['nain']]]);
    });

    it('la frappe accordée en file (SWC 05)', () => {
      poser(pretre(), cible(true, true));
      poursuivreLesFrappes(banc.getState, banc.setState, { frappes: [enFile(autre ? ['nain', 'autre'] : ['nain'])], fin: [] });
      expect([vise(), vif('nain').wounds.current, refus().length]).toEqual([autre ? 'autre' : undefined, 90, autre ? 0 : 1]);
    });

    it('la frappe de la monture chevauchée (LDB 14 l.180)', () => {
      const cavalier = combattant({ id: 'cavalier', camp: 'ennemis', pos: { x: 2, y: 2 }, mountId: 'h' });
      bataille(pretre({ riderId: 'cavalier' }), cible(true, true), permis(autre ? {} : { pos: { x: 20, y: 20 } }), cavalier);
      glacis();
      for (const id of autre ? ['nain', 'autre'] : ['nain']) engage(vif(), vif(id));
      deDeCombat(20);
      runEnemyAI(banc.getState, banc.setState, 'h');
      expect([vise(), vif('nain').wounds.current]).toEqual([autre ? 'autre' : undefined, 90]);
    });
  });

  it.each([true, false])('la Fuite retentée à l’échec du même tour laisse filer sans nouveau Test : ia %s', (ia) => {
    const n = cible(ia, true);
    champ(ia, 95, {}, n, loin());
    let tests = 0;
    engage(vif(), vif('nain'));
    for (let i = 0; i < 2; i++) {
      banc.setState({ battle: { ...g().battle!, turn: 1, rupture: undefined } });
      engage(vif(), vif('nain'));
      faireFuir(g, banc.setState, vif('nain'));
      tests = Math.max(tests, terme(95, { frapperLesFuyards: 'frapper' }));
      expect([tests, g().battle!.rupture?.voie, reste()]).toEqual([1, 'fuite', VIDE]);
    }
  });
});
