/**
 * Les manœuvres qu'un coup d'arme déclare une fois dans l'aventure, aux deux cœurs : le Tir parfait de Fanmaris
 * (AA 85 l.9-18) et la Défense de Leitdorf (AA 85 l.28-30). MyEdO/game#7696
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, livreAugmente, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { creatureAttacks } from '../engine/creatureAttacks';
import { elanFixe } from '../engine/elan.testkit';
import { decayEngagement } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste } from '../engine/items/postes';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { applyOps } from '../engine/ops';
import { acquisSuspendus } from '../engine/suspension';
import type { Combatant, HitLocation, Weapon } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { openAttackCascade } from './combat/attaque';
import { victimeEnVue } from './combat/resolution';
import { defenseAttendueDe, fenetreDAttaque } from './fenetreDAttaque';
import { elementsDesGestes, type Choix } from '../hote/elements';
import { fenetreADessiner } from '../hote/gestes';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const COEURS = ['4e', '5e'] as const;
type Coeur = (typeof COEURS)[number];
const FANMARIS = 'tir-parfait-de-fanmaris';
const LEITDORF = 'defense-de-leitdorf';
const cat = (coeur: Coeur) => (coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc());

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 50, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 14 }, range: 100, qualities: [] } as unknown as Weapon;
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as unknown as Weapon;
const PA = 3;
const combattant = (camp: 'groupe' | 'ennemis', id: string, x: number, over: object = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos: { x, y: 10 }, movement: 4, characteristics: CHARS,
  weapons: [EPEE], conditions: [], skills: [], talents: [], wounds: blessuresDeBase(60), advantage: elanFixe(0), engagedWith: [], psychState: [],
  armour: { tete: PA, brasG: PA, brasD: PA, corps: PA, jambeG: PA, jambeD: PA }, ...over,
}) as unknown as Combatant);

/** Le héros `h` accordé de `fois` manœuvres `trait`, face à l'ennemi `e` à `ecart` cases, au tour de `h`. */
function face(coeur: Coeur, trait: string, ecart: number, h: object = {}, e: object = {}, fois = 1, catalogue: Catalogue = cat(coeur)): Banc {
  const banc = ouvrirLeBanc({ catalogue });
  const combattants = [combattant('groupe', 'h', 5, h), combattant('ennemis', 'e', 5 + ecart, e)];
  for (let i = 0; i < fois; i++) applyOps(combattants[0], [{ op: 'grantTrait', trait: { id: trait }, pourLaProchaineAventure: 'pendant' }], { idNeuf: idsDeTest, caster: combattants[0], auteurId: null, catalogue });
  banc.setState({ mode: 'battle', scene: emptyScene('champ', 60, 21), party: [], pendingCascade: null,
    battle: { combatants: combattants, order: ['h', 'e'], turn: 0, round: 2, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map(), acted: false, movementUsed: 0, movedPreAction: false } as never });
  return banc;
}
const lui = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const attaquer = (banc: Banc): void => {
  banc.setState({ battle: { ...banc.getState().battle!, turn: 0, acted: false }, pendingCascade: null });
  openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
};
const declarer = (banc: Banc): void => { banc.getState().jetRegler('cascade', 'manoeuvre', true, idDeLAttaque(banc.getState())); };
const lancer = (banc: Banc, ...des: number[]) => {
  imposerLesD100(...des);
  lancerLAttaque(banc.getState());
  return attaqueEnCours(banc.getState())!.result!;
};
const resoudre = (banc: Banc): void => { banc.getState().jetValider('cascade'); draineCascade(banc.getState); };
/** La manœuvre que la fenêtre dessinée offre : son nom, et ce que dit son « oui ». */
const surLEcran = (banc: Banc): [string, string | null] | null => {
  const choix = elementsDesGestes(fenetreADessiner(banc.getState())!.gestes).find((e): e is Choix => e.type === 'choix' && e.id === 'jetRegler@cascade#manoeuvre');
  return choix ? [choix.libelle, choix.valeurs[0].detail] : null;
};
const offerte = (banc: Banc): string | null => surLEcran(banc)?.[0] ?? null;

beforeEach(() => { vi.restoreAllMocks(); });
afterEach(() => { vi.restoreAllMocks(); });

describe.each(COEURS)('Le Tir parfait de Fanmaris au cœur %s (AA 85 l.9-18)', (coeur) => {
  const VISE = { weapons: [ARC], aiming: coeur === '5e' ? { cible: 'e' } : true };
  /** Un tir à `dr` DR, sans double, déclaré ou non, d'une arme aux Atouts `qualites`. */
  function tirer(dr: number, { declare = true, qualites = [] as string[], unites = [4, 9, 8] } = {}) {
    for (const u of unites) for (let dizaines = 0; dizaines < 10; dizaines++) {
      if (dizaines === u) continue;
      const banc = face(coeur, FANMARIS, 6, { ...VISE, weapons: [{ ...ARC, qualities: qualites.map((id) => ({ id })) }] });
      attaquer(banc);
      if (declare) declarer(banc);
      const res = lancer(banc, dizaines * 10 + u);
      if (res.hit && res.attackerDetail!.sl === dr) return { banc, res };
    }
    throw new Error(`aucun dé ne rend ${dr} DR`);
  }

  it('offert à l’arc contre l’adversaire visé, jamais sans viser ni à l’épée', () => {
    const offre = (h: object) => { const banc = face(coeur, FANMARIS, h === VISE || !('weapons' in h) ? 6 : 1, h); attaquer(banc); return offerte(banc); };
    expect([offre(VISE), offre({ weapons: [ARC] }), offre({ ...VISE, weapons: [EPEE] })]).toEqual(['Tir parfait de Fanmaris', null, null]);
  });

  it('la fenêtre dit qu’elle ne sert qu’une fois', () => {
    const banc = face(coeur, FANMARIS, 6, VISE);
    attaquer(banc);
    expect(surLEcran(banc)).toEqual(['Tir parfait de Fanmaris', 'Une seule fois dans l’aventure, après un Round à viser cet adversaire.']);
  });

  it('se tire à la cible ordinaire du tir, visée comprise', () => {
    const banc = face(coeur, FANMARIS, 6, VISE);
    attaquer(banc);
    const cible = () => { const { jet } = fenetreDAttaque(banc.getState())!; return jet && 'pending' in jet ? [jet.pending.target, jet.pending.modsDR ?? []] : null; };
    const avant = cible();
    declarer(banc);
    expect(cible()).toEqual(avant);
  });

  it('dès +1 DR, l’attaquant choisit la Localisation des Dégâts, sans changer son jet', () => {
    expect(fenetreDAttaque(tirer(1, { declare: false }).banc.getState())!.localisationAuPalier).toBeNull();
    const { banc, res } = tirer(1);
    const choix = fenetreDAttaque(banc.getState())!.localisationAuPalier!;
    const autre = choix.options.map((o) => o.valeur as HitLocation).find((l) => l !== res.location)!;
    expect(choix.choisie).toBe(res.location);
    banc.getState().jetRegler('cascade', 'localisationAuPalier', autre, idDeLAttaque(banc.getState()));
    const apres = attaqueEnCours(banc.getState())!.result!;
    expect([apres.location, apres.attackerDetail!.sl, apres.attackerDetail!.target]).toEqual([autre, 1, res.attackerDetail!.target]);
  });

  if (coeur === '4e') it('un tir dévié dans la mêlée frappe la Localisation que l’attaquant choisit, quelle que soit sa victime (LDB 14 l.114)', () => {
    const banc = face(coeur, FANMARIS, 6, VISE, { engagedWith: ['c', 'd'] }, 2);
    const battle = banc.getState().battle!;
    const engages = ['c', 'd'].map((id, i) => combattant('groupe', id, 11, { pos: { x: 11, y: 9 + 2 * i }, engagedWith: ['e'] }));
    banc.setState({ battle: { ...battle, combatants: [...battle.combatants, ...engages] } });
    attaquer(banc);
    declarer(banc);
    const { attackerDetail } = lancer(banc, 98);
    attaquer(banc);
    lui(banc, 'h').aiming = VISE.aiming;
    declarer(banc);
    lancer(banc, attackerDetail!.target + 1);
    const hasard = () => {
      const pa = attaqueEnCours(banc.getState());
      const vue = victimeEnVue(banc.getState(), lui(banc, 'h'), lui(banc, 'e'), pa!.weapon!, pa!, pa!.result!);
      return vue.eligibles ? vue.eligibles.map((c) => ({ id: c.id, ...vue.touche(c) })) : [];
    };
    expect(hasard().map(({ id }) => id), 'prémisse : le tir a dévié').toEqual(['c', 'd']);
    for (const lieu of ['tete', 'brasG', 'brasD', 'corps', 'jambeG', 'jambeD'] as const) {
      banc.getState().jetRegler('cascade', 'localisationAuPalier', lieu, idDeLAttaque(banc.getState()));
      expect(hasard()).toMatchObject(['c', 'd'].map((id) => ({ id, hit: true, location: lieu, woundsLost: expect.any(Number) })));
    }
  });

  it.each([null, 'corps'] as const)('un dé imposé par une rune : le Critique suit la Localisation choisie au palier, visée %s avant le jet (DPG 34 l.437)', (visee) => {
    const poste = { ...hydratePoste({ engin: { id: 'baliste' }, side: 'tribord' }, 'poste', cat(coeur)), crewIds: ['h'] };
    const banc = face(coeur, FANMARIS, 6, { ...VISE, mannedPoste: { ...poste, item: { ...poste.item, qualities: [...poste.item.qualities, { id: 'rune-maitresse-d-embrochement' }] } } }, { important: true });
    recomputeLoadout(lui(banc, 'h'));
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', weaponUid: 'poste', location: visee, result: null }, fixtureText('Attaque'), 'action/attaquer');
    banc.getState().jetRegler('cascade', 'imposerLeDe', true, idDeLAttaque(banc.getState()));
    declarer(banc);
    const res = lancer(banc, 97);
    expect(res).toMatchObject({ attackerRoll: 1, critical: true, critLocation: res.location });
    expect(res.location).not.toBe('tete');
    banc.getState().jetRegler('cascade', 'localisationAuPalier', 'tete', idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())!.result).toMatchObject({ location: 'tete', critLocation: 'tete' });
  });

  it('un Coup Critique d’office à +4 DR, pas à +3', () => {
    expect([3, 4].map((dr) => tirer(dr).res.critical)).toEqual([false, true]);
    expect(tirer(4, { declare: false }).res.critical).toBe(false);
  });

  it('usé par le jet : l’attaque suivante ne l’offre plus ; deux Succès le donnent deux fois', () => {
    const banc = face(coeur, FANMARIS, 6, VISE, {}, 2);
    const offres: (string | null)[] = [];
    for (let i = 0; i < 3; i++) {
      lui(banc, 'h').aiming = VISE.aiming;
      attaquer(banc);
      offres.push(offerte(banc));
      declarer(banc);
      lancer(banc, 4);
      resoudre(banc);
    }
    expect(offres).toEqual(['Tir parfait de Fanmaris', 'Tir parfait de Fanmaris', null]);
  });

  it('une attaque sans le déclarer ne l’use pas', () => {
    const banc = face(coeur, FANMARIS, 6, VISE);
    attaquer(banc);
    lancer(banc, 4);
    resoudre(banc);
    lui(banc, 'h').aiming = VISE.aiming;
    attaquer(banc);
    expect(offerte(banc)).toBe('Tir parfait de Fanmaris');
  });

  if (coeur === '4e') {
    /** Ce que la déclaration ajoute aux Dégâts et aux Blessures d'un tir à `dr` DR, de même dé. */
    const gain = (dr: number, qualites: string[]) => {
      const [avec, sans] = [true, false].map((declare) => tirer(dr, { declare, qualites, unites: [9] }).res);
      return { degats: avec.damage! - sans.damage!, blessures: avec.woundsLost! - sans.woundsLost! };
    };
    it('à +2 DR l’arme est Perforante, ou à +2 Dégâts si elle l’est déjà ; rien à +1', () => {
      expect([gain(1, []), gain(2, []), gain(2, ['perforante'])]).toEqual([{ degats: 0, blessures: 0 }, { degats: 0, blessures: 1 }, { degats: 2, blessures: 2 }]);
    });
    it('à +6 DR l’arme est Dévastatrice, ou Percutante si elle l’est déjà', () => {
      expect([gain(5, []).degats, gain(6, []).degats, gain(6, ['devastatrice']).degats]).toEqual([0, 3, 9]);
    });
  }
});

describe.each(COEURS)('La Défense de Leitdorf au cœur %s (AA 85 l.28-30)', (coeur) => {
  const AUX_PRISES = { engagedWith: ['e'], engagesDuRoundPasse: ['e'], characteristics: { ...CHARS, endurance: 5 } };
  const ESCRIMEUR = { engagedWith: ['h'], skills: [{ id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 30 }], talents: [{ talentId: 'riposte', times: 1 }] };
  const duel = (h: object = AUX_PRISES, e: object = ESCRIMEUR): Banc => { const banc = face(coeur, LEITDORF, 1, h, e); attaquer(banc); return banc; };

  it('offerte contre l’adversaire Engagé au Round passé, pas contre un nouveau venu', () => {
    expect([offerte(duel()), offerte(duel({ engagedWith: ['e'] })), offerte(duel({ engagedWith: ['e'], engagesDuRoundPasse: ['x'] }))]).toEqual(['Défense de Leitdorf', null, null]);
  });

  it('le Round passé retient ceux avec qui on reste Engagé', () => {
    const [a, b, c] = [combattant('groupe', 'a', 5, { engagedWith: ['b', 'c'], meleeThisRound: ['b'] }), combattant('ennemis', 'b', 6, { engagedWith: ['a'] }), combattant('ennemis', 'c', 7, { engagedWith: ['a'] })];
    decayEngagement([a, b, c]);
    expect([a, b, c].map((x) => x.engagesDuRoundPasse)).toEqual([['b'], ['a'], undefined]);
  });

  it('Test Complexe pour l’auteur ; l’adversaire se défend sans Augmentations ni Talents, le temps de l’attaque', () => {
    const banc = duel();
    const jet = () => { const { jet: j } = fenetreDAttaque(banc.getState())!; return j && 'pending' in j ? j.pending : null; };
    const defense = () => { const { defense: d } = fenetreDAttaque(banc.getState())!; return d && 'pending' in d ? d.pending : null; };
    const [cible, drAvant, garde] = [jet()!.target, (jet()!.modsDR ?? []).length, defense()!.test];
    declarer(banc);
    expect(coeur === '4e' ? jet()!.target - cible : (jet()!.modsDR ?? []).length - drAvant).toBe(coeur === '4e' ? -10 : 1);
    expect((coeur === '4e' ? jet()!.difficultyParts : jet()!.modsDR)!.map((m) => m.label)).toContain('Défense de Leitdorf');
    expect(defense()!.test).toEqual(garde);
    lancer(banc, 5, 90);
    expect(attaqueEnCours(banc.getState())!.result!.defenderDetail!.base).toBe(CHARS['capacite-de-combat']);
    expect(acquisSuspendus(lui(banc, 'e'))).toBe(true);
    resoudre(banc);
    expect([acquisSuspendus(lui(banc, 'e')), lui(banc, 'e').talents]).toEqual([false, ESCRIMEUR.talents]);
  });

  it('la défense annoncée avant le jet est celle qui sera jetée', () => {
    const banc = duel();
    declarer(banc);
    const { base } = lancer(banc, 5, 90).defenderDetail!;
    const s = banc.getState();
    expect([base, defenseAttendueDe(s, lui(banc, 'h'), lui(banc, 'e'), attaqueEnCours(s)!.weapon!)!.mods]).toEqual([CHARS['capacite-de-combat'], expect.any(Array)]);
  });

  it('Test remporté : la touche, puis 1d10 Dégâts pour l’auteur, Armure ignorée', () => {
    const banc = duel();
    declarer(banc);
    const h = lui(banc, 'h').wounds.current;
    const e = lui(banc, 'e').wounds.current;
    expect(lancer(banc, 5, 90).advantageTo).toBe('attaquant');
    vi.restoreAllMocks();
    imposerLesD100(...Array.from({ length: 20 }, () => 65)); // 7 au d10
    resoudre(banc);
    expect([h - lui(banc, 'h').wounds.current, e > lui(banc, 'e').wounds.current]).toEqual([7, true]);
  });

  it('Test perdu : l’adversaire inflige un Coup Critique, et ne riposte pas', () => {
    const banc = duel();
    declarer(banc);
    expect(lancer(banc, 90, 5).advantageTo).toBe('defenseur');
    resoudre(banc);
    expect([lui(banc, 'h').criticalWounds ?? 0, lui(banc, 'e').ripostesThisRound ?? 0]).toEqual([1, 0]);
  });

  it('usée par le jet', () => {
    const banc = duel();
    declarer(banc);
    lancer(banc, 90, 5);
    resoudre(banc);
    attaquer(banc);
    expect(offerte(banc)).toBeNull();
  });

  it('elle exclut les autres options de l’attaque, et elles l’excluent', () => {
    const banc = duel();
    banc.getState().jetRegler('cascade', 'retenirSesCoups', true, idDeLAttaque(banc.getState()));
    declarer(banc);
    expect(attaqueEnCours(banc.getState())).toMatchObject({ manoeuvre: LEITDORF, withhold: false });
    banc.getState().jetRegler('cascade', 'retenirSesCoups', true, idDeLAttaque(banc.getState()));
    expect([attaqueEnCours(banc.getState())!.manoeuvre, attaqueEnCours(banc.getState())!.withhold]).toEqual([undefined, true]);
  });

  it('n’est jamais une attaque naturelle', () => {
    expect(creatureAttacks([{ id: LEITDORF }, { id: FANMARIS }], cat(coeur))).toEqual([]);
  });
});

describe('L’attaque perdue déclenche les effets de son auteur', () => {
  const VEXE = 'trait-du-vexe';
  const catalogue = composer({ ...BIBLIOTHEQUE, ...livreAugmente(BIBLIOTHEQUE, { 'traits.json': [{
    id: VEXE, type: 'traits', label: 'Vexé', source: { book: 'livre-de-test', page: 1 },
    effects: [{ trigger: 'onAttaquePerdue', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' }, value: 1 }] } } }],
  }] } satisfies LivreDeTest) }, { regles: {} });
  it.each([['perdue', 90, 5, ['a-terre']], ['remportée', 5, 90, []]] as const)('%s', (_cas, attaque, defense, etats) => {
    const banc = face('4e', LEITDORF, 1, { traits: [{ id: VEXE }], engagedWith: ['e'] }, { engagedWith: ['h'] }, 0, catalogue);
    attaquer(banc);
    lancer(banc, attaque, defense);
    resoudre(banc);
    expect(lui(banc, 'h').conditions.map((c) => c.id)).toEqual(etats);
  });
});
