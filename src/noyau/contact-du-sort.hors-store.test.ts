/**
 * Le contact d'un Sort en combat (`contactDuSort.ts`) : le Test que le lanceur fait pour toucher sa cible, après l'incantation
 * réussie et avant ses effets. Opposé contre l'adversaire (LDB 46 l.108 ; CRB 070 l.35), simple contre l'allié au cœur 4e,
 * acquis contre qui ne se défend pas (LDB 16 l.113) ; la Localisation d'un Projectile vient de son dé (VDM 10 l.99-101) ; une
 * arme qui prolonge le contact le fait à sa Compétence et à son allonge (VDM 10 l.103). Sorts et armes sont des fixtures.
 */
import { describe, expect, it } from 'vitest';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { effectiveChar } from '../engine/characteristics';
import { elanDe } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { castingBaseValue, incantationArcane } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { emptyScene } from './monde/scene';
import { refusDuLancer } from './combat/incantation';
import { deDeCombat } from './ouvertureDuTour.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { IncantationEnCours } from './pendings/incantation';
import { incantationPosee } from './incantation.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 };
const sort = (id: string, champs: object) => ({
  id, type: 'spells', label: id, famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 0, range: { kind: 'touch' },
  target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 }, desc: '', source: SOURCE, ...champs,
});
const auCible = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
const FORCE = auCible({ op: 'charMod', characteristic: 'force', mod: 30 });
const TOUCHER = 'toucher-de-fixture';
const A_LA_MAIN = 'toucher-a-la-main-de-fixture';
const MIRACLE = 'miracle-de-fixture';
const DU_DOMAINE = 'toucher-de-domaine-de-fixture';
const FRAPPER = 'projectile-de-fixture';
const BATON = 'baton-de-fixture';

/** Les documents du banc, les Sorts de fixture et l'arme qui prolonge le contact, d'allonge « Très longue ». */
function documents(): Record<string, unknown> {
  const { regles: _regles, ...base } = livreDe(catalogueDuBanc());
  return {
    ...base,
    'spells.json': [...(base['spells.json'] ?? []),
      sort(TOUCHER, { effects: FORCE }), sort(DU_DOMAINE, { effects: FORCE, domain: { id: 'feu' } }), sort(A_LA_MAIN, { effects: FORCE, contactALaMain: true }),
      sort(MIRACLE, { effects: FORCE, famille: 'invocation', ecole: 'Invocation' }), sort(FRAPPER, { missile: true, damage: 6 })],
    'trappings.json': [...(base['trappings.json'] ?? []), {
      id: BATON, type: 'trappings', label: 'Bâton de fixture', accord: 'masculin', categorie: 'melee', subType: { id: 'armes-d-hast' }, enc: 2, availability: null, hands: 2,
      reach: 'Très longue', localisation: null, pa: null, damage: { plusBF: true, flat: 4 }, qualities: [], price: null, source: SOURCE, capabilities: { prolongeLeContact: true },
    }],
  };
}
const CAT = composer(documents(), { regles: {} });
const CAT_VDM = composer(documents(), { regles: { 'magie-vdm-incantation': true } });
const CAT_5E = composer(documents(), { regles: {}, coeur: '5e' });

const CARS = { 'capacite-de-combat': 50, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 40, sociabilite: 30 };
const combattant = (p: Partial<Combatant> & { id: string }): Combatant => blessuresSurLeProfil({
  label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4, size: 'moyenne',
  weapons: [], items: [], loadouts: [{ id: `set-${p.id}` }], activeLoadoutId: `set-${p.id}`,
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], fortune: 0, resilience: 0, ...p,
}) as Combatant;

let banc: Banc;
const vif = (id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant du banc');
const force = (id: string): number => effectiveChar(vif(id), 'force', banc.getState().catalogue) - CARS.force;

interface Mise { cat?: Catalogue; h?: Partial<Combatant>; e?: Partial<Combatant>; a?: Partial<Combatant>; baton?: true }

/** Le lanceur `h`, son allié `a` et l'adversaire `e`, à son contact, au tour de `h` ; `e` est au joueur `humain` près d'un
 *  lanceur que l'IA conduit quand `h` est ennemi. */
function mise({ cat = CAT, h, e, a, baton }: Mise = {}): void {
  banc = ouvrirLeBanc({ catalogue: cat });
  const H = combattant({ id: 'h', pos: { x: 5, y: 5 }, ...h });
  const E = combattant({ id: 'e', camp: 'ennemis', pos: { x: 6, y: 5 }, ...e });
  const A = combattant({ id: 'a', pos: { x: 5, y: 6 }, ...a });
  if (baton) {
    const objet = garanti(itemFromTrappingById(BATON, idsDeTest, undefined, undefined, cat), BATON, 'arme de fixture');
    Object.assign(H, { items: [objet], loadouts: [{ id: 'set-h', main: objet.uid }] });
    recomputeLoadout(H, cat);
  }
  const combatants = [H, E, A];
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: combatants.filter((c) => c.camp === 'groupe'), scene: emptyScene('contact', 20, 20), pendingCascade: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}

/** Lance `spellId` de `h` sur `cible`, au jet d'Incantation `roll` figé, la défense figée de la cible au d100 `defense`. */
function lancer(spellId: string, cible: string, p: { defense?: number; roll?: number; champs?: Partial<IncantationEnCours> } = {}): void {
  deDeCombat(p.defense ?? 99);
  const lanceur = vif('h');
  banc.setState({
    ...incantationPosee({
      casterId: 'h', targetId: cible, spellId, missile: spellId === FRAPPER,
      result: { cast: true, roll: p.roll ?? 32, target: 70, sl: drFixe(3), base: castingBaseValue(lanceur, incantationArcane()), isCritical: false, isFumble: false },
      ...p.champs,
    }),
  });
  banc.getState().jetValider('cascade');
}
const contacts = (): CascadeStep[] => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'contactDuSort');
const contactOuvert = () => contacts().map((s) => ({ jeteur: s.actorId, teste: s.teste, contexte: s.contexte, oppose: s.meta?.opposed?.attackerId }));
/** Joue la séquence, chaque Test de contact au d100 `de`. */
const jouer = (de: number): string[] => draineCascade(banc.getState, 30, (e) => (e.kind === 'contactDuSort' ? de : undefined));
const motifs = (): string[] => JSON.stringify(banc.getState().battle!.log).match(/contactManque/g) ?? [];

const BAGARRE = { skill: { id: 'corps-a-corps', spec: 'bagarre' } };

describe('le Test de contact', () => {
  it('sur un adversaire, s’oppose à sa défense ; remporté, le Sort l’affecte et le lanceur prend l’élan', () => {
    mise();
    lancer(TOUCHER, 'e');
    expect(contactOuvert()).toEqual([{ jeteur: 'h', teste: BAGARRE, contexte: 'contact', oppose: 'e' }]);
    expect(force('e')).toBe(0);
    jouer(12);
    expect([force('e'), elanDe(vif('h'))]).toEqual([30, 1]);
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('perdu, le Sort reste lancé, sans effet sur la cible', () => {
    mise();
    lancer(TOUCHER, 'e', { defense: 3 });
    jouer(97);
    expect([force('e'), motifs().length, banc.getState().battle!.acted]).toEqual([0, 1, true]);
    expect(elanDe(vif('h'))).toBe(0);
  });

  it('sur un allié, au cœur 4e, se fait sans opposition pour un Sort, et pas pour un Miracle', () => {
    mise();
    lancer(TOUCHER, 'a');
    expect(contactOuvert()).toEqual([{ jeteur: 'h', teste: BAGARRE, contexte: 'contact', oppose: undefined }]);
    jouer(97);
    expect(force('a')).toBe(0);
    mise();
    lancer(MIRACLE, 'a');
    expect([contacts(), force('a')]).toEqual([[], 30]);
  });

  it('sur un allié, au cœur 5e, n’a pas lieu', () => {
    mise({ cat: CAT_5E });
    lancer(TOUCHER, 'a');
    expect([contacts(), force('a')]).toEqual([[], 30]);
  });

  it('un Miracle touche l’adversaire au même Test', () => {
    mise();
    lancer(MIRACLE, 'e');
    expect(contactOuvert()).toHaveLength(1);
  });

  it('contre une cible Inconsciente, le contact est acquis ; contre une cible Surprise, le Test est simple', () => {
    mise({ e: { conditions: [{ id: 'inconscient', value: 1 }] } });
    lancer(TOUCHER, 'e');
    expect(contacts()).toEqual([]);
    mise({ e: { conditions: [{ id: 'surpris', value: 1 }] } });
    lancer(TOUCHER, 'e');
    expect(contactOuvert()).toEqual([{ jeteur: 'h', teste: BAGARRE, contexte: 'contact', oppose: undefined }]);
  });

  it('un Sort qui n’est pas lancé ne touche personne', () => {
    mise();
    lancer(TOUCHER, 'e', { champs: { result: { cast: false, roll: 92, target: 70, sl: drFixe(-2), base: 40, isCritical: false, isFumble: false } } });
    expect([contacts(), force('e')]).toEqual([[], 0]);
  });

  it('un Sort que « Puissance totale » lance malgré son NI passe par le contact', () => {
    mise();
    lancer(TOUCHER, 'e', { champs: { critChoice: 'puissance', result: { cast: false, roll: 33, target: 70, sl: drFixe(-1), base: castingBaseValue(vif('h'), incantationArcane()), isCritical: true, isFumble: false } } });
    expect(contactOuvert()).toHaveLength(1);
    jouer(12);
    expect(force('e')).toBe(30);
  });

  it('chaque cible supplémentaire a son Test', () => {
    mise({ a: { camp: 'ennemis' } });
    lancer(TOUCHER, 'e', { champs: { extraTargetIds: ['a'] } });
    const des = { e: 97, a: 12 } as Record<string, number>;
    draineCascade(banc.getState, 30, (s) => (s.kind === 'contactDuSort' ? des[s.meta!.cibleDuSort!] : undefined));
    expect([force('e'), force('a')]).toEqual([0, 30]);
  });

  it('au cœur 5e, l’Escamotage que le lanceur possède vaut mieux que sa Bagarre', () => {
    mise({ cat: CAT_5E, h: { characteristics: { ...CARS, 'capacite-de-combat': 20, dexterite: 60 }, skills: [{ id: 'escamotage', characteristic: 'dexterite', advances: 20 }] } });
    lancer(TOUCHER, 'e');
    expect(contactOuvert().map((c) => c.teste)).toEqual([{ skill: { id: 'escamotage' } }]);
  });

  it('un double raté du lanceur est une Maladresse', () => {
    mise();
    lancer(TOUCHER, 'e', { defense: 3 });
    expect(jouer(88)).toContain('jetDeMaladresse');
  });

  it.each([['par l’IA', false], ['par un joueur', true]])('la défense d’un adversaire Empoisonné tenu %s compte son DR, au cœur 5e (CRB 042 l.13)', (_qui, joueur) => {
    const defense = (conditions: Combatant['conditions']) => {
      mise({ cat: CAT_5E, e: { conditions, ...(joueur ? { camp: 'groupe' } : {}) }, ...(joueur ? { h: { camp: 'ennemis' }, a: { camp: 'ennemis' } } : {}) });
      lancer(TOUCHER, 'e', { defense: 22 });
      const etape: { target?: number; drComptes?: number; meta?: CascadeStep['meta'] } = garanti(contacts()[0], 'e', 'Test de contact');
      return joueur ? { cible: etape.target, dr: etape.drComptes ?? 0 } : { cible: etape.meta!.opposed!.aT.target, dr: etape.meta!.opposed!.aT.sl };
    };
    const [sain, atteint] = [defense([]), defense([{ id: 'empoisonne', value: 1 }])];
    expect(atteint.cible).toBe(sain.cible);
    expect(atteint.dr).toBeLessThan(sain.dr);
  });

  it.each([['par l’IA', false], ['par un joueur', true]])('le lanceur tenu %s ajoute une fois son DR de réussite au contact réussi, jamais au contact raté (LDB 10 l.19)', (_qui, joueur) => {
    const dr = (de: number, bonus: number) => {
      const drBonus = [{ skill: { id: 'corps-a-corps' }, bonus, surReussite: true as const }];
      mise({ h: { activeEffects: [{ label: 'Main sûre', bonus: 0, duration: { scale: 'adventure' }, drBonus }] as never, ...(joueur ? {} : { camp: 'ennemis' }) }, ...(joueur ? {} : { e: { camp: 'groupe' }, a: { camp: 'ennemis' } }) });
      lancer(TOUCHER, 'e', { defense: joueur ? 50 : de });
      if (!joueur) return contacts()[0].meta!.opposed!.aT.sl;
      deDeCombat(de);
      banc.getState().jetLancer('cascade', contacts()[0].id);
      return contacts()[0].result!.sl!;
    };
    expect([dr(12, 1) - dr(12, 0), dr(90, 1) - dr(90, 0)]).toEqual([1, 0]);
  });

  it.each([['la défense de la cible', 'h', 99, 1], ['la défense de la cible', 'h', 3, 0], ['le contact du lanceur', 'e', 99, 1], ['le contact du lanceur', 'e', 3, 0]] as const)(
    '%s, jet figé face à « %s » tenu par un joueur et tombé à %i, joue son issue propre, une fois (LDB 12 l.160)', (_quoi, joueur, de, attendu) => {
      const depit = { activeEffects: [{ label: 'Dépit de fixture', bonus: 0, duration: { scale: 'permanent' }, effects: [{ trigger: 'onOwnTestFailed', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'aveugle' } }] } } }] } as never] };
      if (joueur === 'h') mise({ e: depit });
      else mise({ h: { camp: 'ennemis', ...depit }, e: { camp: 'groupe' }, a: { camp: 'ennemis' } });
      lancer(TOUCHER, 'e', { defense: de });
      const fige = joueur === 'h' ? 'e' : 'h';
      const aveugle = () => vif(fige).conditions.find((c) => c.id === 'aveugle')?.value ?? 0;
      expect(aveugle(), 'rien avant la clôture').toBe(0);
      jouer(50);
      expect(aveugle()).toBe(attendu);
    });

  it('l’adversaire tenu par un joueur défend lui-même contre le contact figé d’un lanceur que l’IA conduit', () => {
    mise({ h: { camp: 'ennemis' }, e: { camp: 'groupe' }, a: { camp: 'ennemis' } });
    lancer(TOUCHER, 'e', { defense: 12 });
    expect(contactOuvert().map((c) => [c.jeteur, c.oppose])).toEqual([['e', 'h']]);
    jouer(97);
    expect(force('e')).toBe(30);
    mise({ h: { camp: 'ennemis' }, e: { camp: 'groupe' }, a: { camp: 'ennemis' } });
    lancer(TOUCHER, 'e', { defense: 97 });
    jouer(3);
    expect(force('e')).toBe(0);
  });
});

describe('le Projectile au contact', () => {
  it('frappe la Localisation du dé de contact inversé, non celle de l’Incantation', () => {
    mise({ e: { armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } } });
    lancer(FRAPPER, 'e', { roll: 32 }); // 32 inversé : 23, bras ; 10 inversé : 01, tête
    jouer(10);
    const journal = JSON.stringify(banc.getState().battle!.log);
    expect(vif('e').wounds.current).toBeLessThan(12);
    expect(journal).toContain('"tete"');
    expect(journal).not.toMatch(/"bras[GD]"/);
  });

  it('manqué, ne blesse pas', () => {
    mise();
    lancer(FRAPPER, 'e', { defense: 3 });
    jouer(97);
    expect(vif('e').wounds.current).toBe(12);
  });
});

describe('l’arme qui prolonge le contact', () => {
  const loin = { pos: { x: 7, y: 5 } };

  it('touche à son allonge et à sa Compétence, où la main n’atteint pas', () => {
    mise({ baton: true, e: loin });
    lancer(TOUCHER, 'e');
    expect(contactOuvert().map((c) => [c.teste, c.contexte])).toEqual([[{ skill: { id: 'corps-a-corps', spec: 'armes-d-hast' } }, 'oppose']]);
    expect(contacts()[0].meta?.armeDuContact).toBe(vif('h').weapons[0].uid);
  });

  it('étend la portée du lancer, sauf pour le Sort qui veut la main', () => {
    mise({ baton: true, e: loin });
    const refus = (spellId: string) => refusDuLancer(banc.getState(), vif('h'), vif('e'), garanti(entreeDe('spells', spellId, CAT), spellId, 'Sort de fixture'));
    expect(refus(A_LA_MAIN)?.motif).toBe('sortHorsDePortee');
    expect(refus(TOUCHER)).toBeNull();
  });
});

describe('le Vent qui reste sur la cible d’un contact manqué', () => {
  it.each([['« visée »', CAT, ['e']], ['« affectée »', CAT_VDM, []]] as const)('la cible %s par le Domaine (LDB 46 l.126 ; VDM 10 l.126)', (_nom, cat, marquees) => {
    mise({ cat });
    lancer(DU_DOMAINE, 'e', { defense: 3 });
    jouer(97);
    expect((banc.getState().battle!.domainCasts ?? []).map((m) => m.targetId)).toEqual(marquees);
  });
});
