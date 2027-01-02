/**
 * Ce que les Sorts de la Waaagh demandent aux ops, chaque paramètre joué sur un Sort de fixture : qui mène une créature
 * envoûtée, une Langue comprise, un objet volé, une arrivée comptée du lanceur, un Avantage compté, des valeurs prêtées, un
 * coup critique subi, des États sans effet, un Trait remplacé. TT 11 ; #7695
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { attackModifiers, defenseTargetMods } from '../engine/modificateursDAttaque';
import { combatBaseValue } from '../engine/modeDeCombat';
import { resolveMelee } from '../engine/toucheResolue';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { conditionGating } from '../engine/porteeDUnTest';
import { jusquALaFinDuTourDe } from '../engine/duration';
import { armeDeTest, objetDeTest } from '../engine/objetsDeTest.testkit';
import { activeSymptoms } from '../engine/passifsDeMaladie';
import { soldeDuTest } from '../engine/reverseToken';
import { peutTenter, possesses, testValue } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { texteRedige } from '../hote/journal.testkit';
import { catalogueDuBanc, catalogueDuJeu5e } from './banc.testkit';
import { enSequence, feuilleDOps, incanterEnCombat, ouvrirLeCombatDeSorts, sortEnCombat } from './incantationEnCombat.testkit';
import { spellActionValue } from './monde/valeurDUneManoeuvre';
import { aiDriven } from './netOwnership';
import { siegeDe, tenuParUnHumain } from './sieges';
import { poserLesSorts } from './sortDeTest.testkit';
import { effectSourcesOf } from './triggeredEffects';

const CAT = catalogueDuProcessus();
const RIEN = enSequence();
const surLaCible = (nom: string, ...ops: object[]) => sortEnCombat(nom, feuilleDOps('target', ...ops));
const estUn = (groupe: string, who = 'target') => ({ kind: 'has', who, what: 'group', ref: { id: groupe } });

const ENVOUTE = surLaCible('envoute', { op: 'allegeance', conduite: 'lanceur' });
const PARLE = surLaCible('parle', { op: 'competenceDeBase', skill: { id: 'langue' }, contreLePorteur: true });
const VOLE = surLaCible('vole', { op: 'objetPerdu', tirage: 'auChoix', aLaTire: true });
const PORTE = surLaCible('porte', { op: 'teleport', metres: 6, depuisLeLanceur: true });
const DEPLACE = surLaCible('deplace', { op: 'teleport', metres: 6 });
const FAUCHE = sortEnCombat('fauche', { kind: 'repartition', count: { tire: 'cibles', de: { dice: { n: 1, sides: 10 } } }, distinctes: true, dispersion: 6,
  effects: feuilleDOps('target', { op: 'condition', id: { id: 'a-terre' } }) }, { target: { kind: 'special', texte: 'Spécial' } });
const EN_MELEE = surLaCible('en-melee', { op: 'avantageCompte', amount: 2, attaque: 'melee' });
const PARTOUT = surLaCible('partout', { op: 'avantageCompte', amount: 1, attaque: 'all' });
const AU_TOUR = surLaCible('au-tour', { op: 'avantageCompte', amount: 1, attaque: 'melee', auProchainTour: true });
const TETE = surLaCible('tete', { op: 'blessureCritique', lieu: 'tete' });
const COGNE = sortEnCombat('cogne', RIEN, { missile: true, damage: 12, localisation: 'tete', duration: { kind: 'instant' } });
const CHERCHE = sortEnCombat('cherche', { kind: 'test', test: { characteristic: 'force', opposed: { attacker: 'force', value: 80 } }, reussite: RIEN, echec: feuilleDOps('target', { op: 'condition', id: { id: 'a-terre' } }) });
const FOUILLE = sortEnCombat('fouille', { kind: 'test', test: { skill: { id: 'escamotage' }, difficulty: 'intermediaire', jeteur: 'auteur', value: 55 }, reussite: feuilleDOps('target', { op: 'condition', id: { id: 'a-terre' } }), echec: RIEN });
const POINGS = surLaCible('poings', { op: 'grantNaturalWeapon', label: 'Poings', damage: 9, plusBF: false, subType: { id: 'bagarre' }, value: 55 });
const MAUDIT = (groupe: string) => ({ op: 'critOnRoll', mod: 1, equals: 0, subi: [groupe] });
const nappe = (groupe: string) => feuilleDOps('caster', { op: 'zone', shape: 'disc', passive: [MAUDIT(groupe)] });
const NAPPE = sortEnCombat('nappe', { kind: 'si', condition: estUn('hobgobelins', 'caster'), alors: nappe('hobgobelins'), sinon: nappe('gobelins') }, { target: { kind: 'area', span: 'diameter', metres: 4 } });
const DUR = surLaCible('dur', { op: 'ignoreStatePenalties', toutEffet: true });
const RUDE = surLaCible('rude', { op: 'ignoreStatePenalties' });
const VENIMEUX = (nom: string, plus: object) => surLaCible(nom, { op: 'grantTrait', trait: { id: 'venin', arg: 'difficile' }, ...plus });
const REMPLACE = VENIMEUX('remplace', { remplace: true });
const AJOUTE = VENIMEUX('ajoute', {});

const SORTS = [ENVOUTE, PARLE, VOLE, PORTE, DEPLACE, FAUCHE, EN_MELEE, PARTOUT, AU_TOUR, TETE, COGNE, CHERCHE, FOUILLE, POINGS, NAPPE, DUR, RUDE, REMPLACE, AJOUTE];
type Ouverture = { cible?: SurchargeDeCombattant; autres?: Combatant[]; lanceur?: SurchargeDeCombattant; catalogue?: Catalogue };
/** Le combat où le lanceur vient d'incanter `sort`. */
function apres(sort: (typeof SORTS)[number], { cible, autres, ...reste }: Ouverture = {}, geste: Parameters<typeof incanterEnCombat>[2] = {}) {
  const monde = ouvrirLeCombatDeSorts(SORTS, cible, autres, reste);
  const vues = incanterEnCombat(monde.banc, sort, geste);
  return { ...monde, vues, lanceur: monde.acteur('lanceur'), visee: monde.acteur('cible') };
}
const pion = (id: string, champs: SurchargeDeCombattant = {}) => combattantDeTest({ id, label: id, camp: 'ennemis', wounds: blessuresDeBase(60), ...champs });
const aTerre = (c: Combatant) => (c.conditions ?? []).some((e) => e.id === 'a-terre');
poserLesSorts(...SORTS);

describe('Une alliée envoûtée est menée par le siège du lanceur (TT 11 l.136)', () => {
  const ALLIEE: Ouverture = { cible: { camp: 'groupe', aiControlled: true } };
  it('le temps du Sort : le siège du lanceur la tient, elle ne change pas de camp', () => {
    const { banc, acteur } = apres(ENVOUTE, ALLIEE);
    const jeu = banc.getState;
    const tenue = () => [aiDriven(jeu(), acteur('cible')), tenuParUnHumain(jeu(), 'cible'), siegeDe(jeu(), 'cible') === siegeDe(jeu(), 'lanceur'), acteur('cible').camp];
    banc.setState((s) => ({ net: { ...s.net, ownership: { ...s.net.ownership, lanceur: 3 } } }));
    expect(siegeDe(jeu(), 'cible')).toBe(3);
    banc.setState((s) => ({ net: { ...s.net, ownership: {} } }));
    expect(tenue()).toEqual([false, true, true, 'groupe']);
    const delie = (c: Combatant) => (c.id === 'cible' ? { ...c, activeEffects: [] } : c);
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map(delie) }, party: s.party.map(delie) }));
    expect(tenue()).toEqual([true, false, true, 'groupe']);
  });
  it('d’un lanceur que conduit le moteur, rien ne change de main', () => {
    const { banc, acteur } = apres(ENVOUTE, ALLIEE);
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'lanceur' ? { ...c, aiControlled: true } : c)) } }));
    expect([aiDriven(banc.getState(), acteur('cible')), tenuParUnHumain(banc.getState(), 'cible')]).toEqual([true, false]);
  });
});

describe('Une Langue comprise de la seule cible, pour le seul lanceur (TT 11 l.148)', () => {
  it('le lanceur la possède face à elle, ni face à un autre, ni l’inverse', () => {
    const { lanceur, visee, acteur } = apres(PARLE, { autres: [pion('autre', { pos: { x: 9, y: 9 } })] });
    const LANGUE = { id: 'langue', spec: 'bretonnien' };
    const sait = (c: Combatant, adversaire?: Combatant) => [possesses(c, LANGUE, CAT, undefined, adversaire), peutTenter(c, { skill: LANGUE, adversaire }, CAT)];
    expect([sait(lanceur, visee), sait(lanceur, acteur('autre')), sait(lanceur), sait(visee, lanceur), sait(acteur('autre'), visee)])
      .toEqual([[true, true], [false, false], [false, false], [false, false], [false, false]]);
  });
});

describe('Un objet volé dans les poches (TT 11 l.248)', () => {
  const EPEE = { ...objetDeTest('arme-simple', { uid: 'epee', equipped: true }) };
  const CORDE = objetDeTest('corde', { uid: 'corde', equipped: false });
  const uids = (c: Combatant) => (c.items ?? []).map((i) => i.uid);
  it('le lanceur le choisit et le reçoit ; ce qu’elle tient ne se prend pas', () => {
    const { vues, lanceur, visee } = apres(VOLE, { cible: { items: [EPEE, CORDE] } }, { choisir: (e) => (e.kind === 'choixDOp' ? 'corde' : undefined) });
    expect(vues.filter((v) => v.kind === 'choixDOp').flatMap((v) => v.options!.map((o) => o.key))).not.toContain('epee');
    expect([uids(visee), lanceur.items?.map((i) => i.label)]).toEqual([['epee'], [CORDE.label]]);
  });
  it('les poches vides ne donnent rien, et le journal le dit', () => {
    const { banc, lanceur, visee } = apres(VOLE, { cible: { items: [EPEE] } });
    expect([uids(visee), uids(lanceur)]).toEqual([['epee'], []]);
    expect(JSON.stringify(banc.getState().battle!.log)).toContain('"op":"objetPerdu"');
  });
});

describe('Une arrivée comptée du lanceur (TT 11 l.418)', () => {
  const LOIN = { cible: { pos: { x: 20, y: 6 } } };
  const cases = (sort: typeof PORTE) => [...apres(sort, LOIN).banc.getState().battle!.reachable.keys()].map((k) => Number(k.split(',')[0]));
  it('ses cases entourent le lanceur, et non la cible', () => {
    expect([Math.max(...cases(PORTE)) <= 9, Math.min(...cases(DEPLACE)) >= 17]).toEqual([true, true]);
  });
  it('la cible s’y pose au choix du siège du lanceur', () => {
    const { banc, acteur } = apres(PORTE, LOIN);
    banc.getState().cliquerLaCase({ x: 20, y: 7 });
    expect(acteur('cible').pos).toMatchObject({ x: 20, y: 6 });
    banc.getState().cliquerLaCase({ x: 7, y: 7 });
    expect(acteur('cible').pos).toMatchObject({ x: 7, y: 7 });
  });
});

describe('Des cibles comptées au dé, proches les unes des autres (TT 11 l.418)', () => {
  const autres = () => [pion('voisin', { pos: { x: 10, y: 6 } }), pion('proche', { pos: { x: 12, y: 6 } }), pion('lointain', { pos: { x: 15, y: 6 } })];
  const jouer = (de: number) => {
    const { vues, acteur } = apres(FAUCHE, { autres: autres() }, { poser: () => de, choisir: (e) => (e.kind === 'cibleRepartie' ? e.options![0].key : undefined) });
    return { offres: vues.filter((v) => v.kind === 'cibleRepartie').map((v) => v.options!.map((o) => o.key)), tombes: ['cible', 'voisin', 'proche', 'lointain'].filter((id) => aTerre(acteur(id))) };
  };
  it('le dé fixe le nombre de désignations', () => {
    expect([jouer(1).offres.length, jouer(2).offres.length]).toEqual([1, 2]);
  });
  it('chaque désignée borne les suivantes à la distance dite', () => {
    const { offres } = jouer(10);
    expect([offres[0].includes('lointain') || offres[0].includes('lanceur'), offres.slice(1).some((o) => o.includes('lointain') && o.includes('cible'))]).toEqual([true, false]);
  });
});

describe('Un Avantage compté aux Tests d’attaque, sans être gagné (TT 11 l.358, l.418, l.438)', () => {
  const EPEE = armeDeTest('arme-simple');
  const chiffres = (c: Combatant, cat: Catalogue) => {
    const somme = (l: readonly { value: number }[]) => l.reduce((n, m) => n + m.value, 0);
    return [somme(attackModifiers(c, null, EPEE, { kind: 'melee' }, cat).mods), somme(attackModifiers(c, null, EPEE, { kind: 'distance' }, cat).mods),
      somme(defenseTargetMods(c, 'parade', undefined, EPEE, undefined, cat).mods), somme(defenseTargetMods(c, 'esquive', undefined, undefined, undefined, cat).mods)];
  };
  it.each([['au Corps à corps', EN_MELEE, [20, 0, 20, 0]], ['partout', PARTOUT, [10, 10, 10, 0]]] as const)('%s, sans point au compteur', (_, sort, attendu) => {
    const { visee } = apres(sort);
    const avant = ouvrirLeCombatDeSorts(SORTS).acteur('cible');
    const temoin = chiffres(avant, catalogueDuBanc());
    expect([chiffres(visee, catalogueDuBanc()).map((n, i) => n - temoin[i]), visee.advantage]).toEqual([attendu, avant.advantage]);
  });
  it('sous le cœur 5e, il compte pour une source d’Avantage', () => {
    const cat = catalogueDuJeu5e();
    const { visee } = apres(EN_MELEE);
    const solde = (id: string) => soldeDuTest(visee, { skill: { id } }, { cible: 40, sources: [], combat: true } as never, cat).net;
    expect([solde('corps-a-corps'), solde('projectiles'), solde('esquive')]).toEqual([1, 0, 0]);
  });
  it('`auProchainTour` : jusqu’à la fin du prochain Tour de qui le reçoit', () => {
    expect(apres(AU_TOUR).visee.activeEffects!.map((e) => e.duration)).toEqual([jusquALaFinDuTourDe('cible')]);
    expect(apres(EN_MELEE).visee.activeEffects!.map((e) => e.duration)).not.toEqual([jusquALaFinDuTourDe('cible')]);
  });
});

describe('Une Localisation dite (TT 11 l.324, l.346)', () => {
  it('la Blessure critique est à la tête, sans jet de Localisation', () => {
    const { banc, visee, vues } = apres(TETE);
    expect(vues.map((v) => v.kind)).not.toContain('localisationDeCritique');
    expect([visee.criticalWounds, banc.getState().battle!.log.some((l) => texteRedige(l.entree).startsWith('Blessure critique (Tête)'))]).toEqual([1, true]);
  });
  it('le Projectile magique frappe la tête, quel que soit le jet', () => {
    const perdues = (de: number, armure: object) => { const c = apres(COGNE, { cible: { armour: armure } as never }, { de }).visee; return c.wounds.max - c.wounds.current; };
    for (const de of [13, 24, 51]) expect(perdues(de, {}) - perdues(de, { tete: 3 })).toBe(3);
  });
});

describe('Une valeur que le livre prête (TT 11 l.224, l.248, l.382)', () => {
  it('celle contre laquelle la cible s’oppose', () => {
    const { vues } = apres(CHERCHE, { lanceur: { characteristics: { force: 20, intelligence: 50, 'force-mentale': 40 } } });
    expect(vues.flatMap((v) => v.meta?.opposed?.aT.target ?? [])).toEqual([80]);
  });
  it('celle que l’auteur compte au moins, et la sienne si elle est meilleure', () => {
    const jet = (dexterite: number) => apres(FOUILLE, { lanceur: { characteristics: { dexterite, intelligence: 50, 'force-mentale': 40 }, skills: [{ id: 'escamotage', advances: 10, characteristic: 'dexterite' }, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }] } })
      .vues.find((v) => v.kind === 'testDeclenche');
    expect([jet(20), jet(70)].map((e) => [e?.actorId, e?.base])).toEqual([['lanceur', 55], ['lanceur', 80]]);
    expect(testValue(pion('sans'), { skill: { id: 'escamotage' }, value: 55 }, undefined, CAT)).toBe(55);
  });
  it('celle de l’arme naturelle accordée', () => {
    const attaque = (cc: number) => { const { visee } = apres(POINGS, { cible: { characteristics: { 'capacite-de-combat': cc } } }); return combatBaseValue(visee, 'melee', visee.weapons.find((w) => w.label === 'Poings'), { cat: CAT }); };
    expect([attaque(30), attaque(70)]).toEqual([55, 70]);
  });
});

describe('Toute touche d’un Groupe fait un Coup critique (TT 11 l.200)', () => {
  const critique = (defenseur: Combatant, groupe: string) =>
    resolveMelee(pion('assaillant', { groups: [groupe], characteristics: { 'capacite-de-combat': 90 } }), defenseur, armeDeTest('arme-simple'), { attaque: 12 }, { defense: 'aucune' }, CAT).critical;
  it('aux coups de ce Groupe seul, contre qui se tient dans la zone', () => {
    const { visee, acteur } = apres(NAPPE, { autres: [pion('dehors', { pos: { x: 1, y: 1 } })] });
    expect([critique(visee, 'gobelins-et-snotlings'), critique(visee, 'orcs'), critique(acteur('dehors'), 'gobelins-et-snotlings')]).toEqual([true, false, false]);
  });
  it.each([['gobelins', 'gobelins'], ['hobgobelins', 'hobgobelins']])('portée par une zone, au Groupe que dit le lanceur (%s)', (duLanceur, vise) => {
    const { banc } = apres(NAPPE, { lanceur: { groups: [duLanceur] } });
    expect(banc.getState().battle!.zones!.flatMap((z) => z.passive ?? [])).toEqual([MAUDIT(vise)]);
  });
  it('la grammaire admet une zone par branche d’un « si » comme plusieurs ensemble, jamais auprès d’un vortex', () => {
    const admis = (effets: object) => parserSousCatalogue(effetsDeSortSchema, effets, CAT).success;
    const vortex = feuilleDOps('caster', { op: 'zone', shape: 'disc', vortex: { mouvements: { id: 'vdm-mouvements-du-vortex' }, auPoint: true } });
    const branches = { kind: 'si', condition: estUn('hobgobelins', 'caster'), alors: nappe('hobgobelins'), sinon: nappe('gobelins') };
    expect([admis(branches), admis(enSequence(branches, nappe('orcs'))), admis(enSequence(nappe('orcs'), vortex))]).toEqual([true, true, false]);
  });
});

describe('Tout effet des États et des Maladies ignoré (TT 11 l.310)', () => {
  const ATTEINT = { conditions: [{ id: 'aveugle', value: 1 }, { id: 'empoisonne', value: 1 }, { id: 'surpris', value: 1 }], diseases: [{ phase: 'active', symptoms: [{ symptom: 'fievre' }] }] } as never;
  const lu = (c: Combatant) => ({ gating: conditionGating(c, CAT).cannotDefend, blesse: effectSourcesOf(c, () => undefined, undefined, CAT).filter((s) => s.key === 'cond:empoisonne').flatMap((s) => s.effects.map((e) => JSON.stringify(e.flow).includes('"wounds"'))).includes(true), fievre: activeSymptoms(c).length, portes: c.conditions?.length });
  it('elle les porte encore, sans rien en subir ; ignorer les seules pénalités ne lève ni blocage ni Maladie', () => {
    expect(lu(apres(DUR, { cible: ATTEINT }).visee)).toEqual({ gating: false, blesse: false, fievre: 0, portes: 3 });
    expect(lu(apres(RUDE, { cible: ATTEINT }).visee)).toEqual({ gating: true, blesse: true, fievre: 1, portes: 3 });
  });
});

describe('Un Trait accordé à la place du sien (TT 11 l.176)', () => {
  const venins = (sort: typeof REMPLACE) => effectSourcesOf(apres(sort, { cible: { traits: [{ id: 'venin', arg: 'accessible' }] } }).visee, () => undefined, undefined, CAT)
    .filter((s) => s.key === 'trait:venin').map((s) => JSON.stringify(s.effects).includes('difficile'));
  it('le sien se tait tant que dure l’autre ; sans `remplace`, les deux agissent', () => {
    expect([venins(REMPLACE), venins(AJOUTE)]).toEqual([[true], [false, true]]);
  });
});

describe('Le moteur donne un prix à l’Avantage compté', () => {
  it('à un allié qui n’a rien, d’autant plus haut que l’Avantage est grand', () => {
    const allie = pion('allie', { weapons: [armeDeTest('arme-simple')] });
    const sorts = ouvrirLeCombatDeSorts(SORTS).banc.getState().catalogue['spells.json']!;
    const prix = ({ id }: { id: string }) => spellActionValue(pion('mage'), sorts.find((s) => s.id === id)!, { kind: 'unit', subject: allie }, { landProb: 1, refEnemy: null, horizon: 3 });
    expect(prix(AU_TOUR)).toBeGreaterThan(0);
    expect(prix(EN_MELEE)).toBeGreaterThan(prix(AU_TOUR));
  });
});
