import { avecSigne } from '../lib/avecSigne';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { resolveMelee, resolveRanged, rangeBandName, belowMinRangeBand, resolveStrayRangedHit } from './toucheResolue';
import { rangeBandId, attackModifiers, defenseModifiers, composeAttack, frozenDifficulty, REDERIVATIONS, hydrateAttackTR } from './modificateursDAttaque';
import { rollMeleeDefender, finishMelee, freeAttackWeapon, compositionDuCoupDansLeDos, type ModLine} from './combat';
import { attackTestLabel, type RollBreakdown } from './modeDeCombat';
import { evaluateTest, hydrateTR, bumpSL, cibleDuTest, cibleDuJetDeCombat } from './tests';
import { makeRNG, d100 } from './dice';
import { desEnSuite, desDe } from './dice.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { tirDOrigine, drFixe, verdictFixe } from './tests.testkit';
import { Combatant, Weapon, modificateurDeDifficulte, type QualityInstance, sommeDesModificateursDR } from './types';
import { attaqueNaturelle } from './creatureAttacks';
import { ligneDeRegle, refDeRegle } from './reglesChiffrees';
import { ligneDe } from './modLine.testkit';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { resolveMeleePassive, rederivePassiveAttack } from './attaqueSansOpposition';
import { psychDRAdjust } from './psych/drDuCoup';


const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const objetDuTest = (id: string | null | undefined) => entreeDe('trappings', id, cat);

const mk = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x',
    name: 'X',
    camp: 'ennemis',
    characteristics: { 'capacite-de-combat': 50, 'capacite-de-tir': 50, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12),
    advantage: elanFixe(0),
    conditions: [],
    weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [],
    talents: [],
    movement: 4,
    ...over,
  })) as unknown as Combatant;

const sword: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const bow: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] };

it.each([
  { defense: 'aucune', drAvecElan: 6, drOrdinaire: 3 },
  { defense: 'parade', drAvecElan: 10, drOrdinaire: 7 },
] as const)('résout une attaque de mêlée sous la psychologie du catalogue reçu ($defense)', ({ defense, drAvecElan, drOrdinaire }) => {
  const catalogueOrdinaire = catalogueDuBanc();
  const documents = livreDe(catalogueOrdinaire);
  const id = 'elan-du-temoin';
  expect(entreeDe('psychologies', id, catalogueOrdinaire)).toBeUndefined();
  const fiche = {
    id, type: 'psychology' as const, label: 'Élan du témoin',
    source: { book: 'livre-de-base', page: 190 },
    attackDR: { amount: 3, vs: 'any' as const }, rendu: null, marqueCouleur: '#c0301e',
  };
  const a = catalogueDeTest({ ...documents, 'psychology.json': [...(documents['psychology.json'] ?? []), fiche] });
  const { attackDR: _sansElan, ...ficheSansElan } = fiche;
  const b = catalogueDeTest({ ...documents, 'psychology.json': [...(documents['psychology.json'] ?? []), ficheSansElan] });

  const jouer = (cat: typeof a) => {
    const attaquant = mk({ id: 'a', psychState: [{ type: id, active: true }] });
    const cible = mk({ id: 'c' });
    const resultat = resolveMelee(attaquant, cible, sword, desDe(desEnSuite([24, 96], { boucle: true })), { defense }, cat);
    expect(resultat.hit).toBe(true);
    expect(resultat.defenderDetail !== undefined).toBe(defense === 'parade');
    return { dr: resultat.netSL, degats: resultat.damage };
  };
  expect([jouer(a), jouer(b), jouer(a)]).toEqual([
    { dr: drAvecElan, degats: 7 + drAvecElan },
    { dr: drOrdinaire, degats: 7 + drOrdinaire },
    { dr: drAvecElan, degats: 7 + drAvecElan },
  ]);
});

it.each(['melee', 'distance'] as const)('localise un coup défendu (%s) sur la table du catalogue reçu', (genre) => {
  const documents = livreDe(cat);
  const toutALaTete = catalogueDeTest({
    ...documents,
    'localisation.json': { ...documents['localisation.json']!, shapes: { humanoide: [{ min: 1, max: 100, localisation: 'tete' }] } },
  });
  const jouer = (sous: typeof cat) => (genre === 'melee'
    ? resolveMelee(mk({ id: 'a' }), mk({ id: 'c' }), sword, desDe(desEnSuite([24, 96], { boucle: true })), { defense: 'parade' }, sous)
    : resolveRanged(objetDuTest, mk({ id: 'a' }), mk({ id: 'c' }), bow, desDe(desEnSuite([24, 96], { boucle: true })), 2, undefined, undefined, { mode: 'esquive' }, 2, undefined, undefined, { deFace: false }, sous));
  const touche = jouer(toutALaTete);
  expect(touche.defenderDetail, 'le coup est défendu').toBeDefined();
  expect(touche.location).toBe('tete');
  expect(jouer(cat).location).not.toBe('tete');
});

describe('rollMeleeDefender : pénalité de main secondaire APPLIQUÉE au jet de parade (pas que l’affichage)', () => {
  const main: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], hand: 'main', hands: 1, uid: 'm' };
  const off: Weapon = { label: 'Dague', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], hand: 'secondaire', hands: 1, uid: 'o' };
  it('parer avec l’arme de main secondaire (non Parade) → cible du jet -20 vs main principale', () => {
    const d = mk({ weapons: [main, off] });
    const withMain = rollMeleeDefender(d, 'parade', d100(makeRNG(1)), undefined, main, undefined, undefined, cat).target;
    const withOff = rollMeleeDefender(d, 'parade', d100(makeRNG(1)), undefined, off, undefined, undefined, cat).target;
    expect(withMain - withOff).toBe(20);
  });
});

describe('attackModifiers : pénalité de main secondaire (LDB 14 l.179)', () => {
  const off: Weapon = { label: 'Dague', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], hand: 'secondaire', hands: 1 };
  const main: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hand: 'main', hands: 1 };
  it('arme de main secondaire → -20', () => {
    const mods = attackModifiers(mk(), mk(), off, { kind: 'melee' }, cat).mods;
    expect(ligneDe(mods, refDeRegle('main-secondaire'))?.value).toBe(-20);
  });
  it('Ambidextre 1× → -10', () => {
    const mods = attackModifiers(mk({ talents: [{ talentId: 'ambidextre', times: 1 }] }), mk(), off, { kind: 'melee' }, cat).mods;
    expect(ligneDe(mods, refDeRegle('main-secondaire'))?.value).toBe(-10);
  });
  it('arme de main principale → aucune pénalité', () => {
    const mods = attackModifiers(mk(), mk(), main, { kind: 'melee' }, cat).mods;
    expect(ligneDe(mods, refDeRegle('main-secondaire'))).toBeUndefined();
  });
});

describe('parade : pénalité de main secondaire + exception Parade/Défensive (LDB 62 l.149)', () => {
  const parrySpec = { id: 'corps-a-corps', spec: 'parade', characteristic: 'capacite-de-combat', advances: 0 } as any;
  const offShield: Weapon = { label: 'Bouclier', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [{ id: 'defensive' }], hand: 'secondaire', hands: 1 };
  it('parade main secondaire : bouclier Défensive + spé Parade → AUCUNE pénalité', () => {
    const mods = defenseModifiers(mk({ skills: [parrySpec] }), 'parade', undefined, offShield, cat).mods;
    expect(ligneDe(mods, refDeRegle('main-secondaire'))).toBeUndefined();
  });
  it('parade main secondaire SANS spé Parade → -20', () => {
    const mods = defenseModifiers(mk({ skills: [] }), 'parade', undefined, offShield, cat).mods;
    expect(ligneDe(mods, refDeRegle('main-secondaire'))?.value).toBe(-20);
  });
  it('parade main principale → aucune pénalité', () => {
    const mods = defenseModifiers(mk(), 'parade', undefined, { ...offShield, hand: 'main' }, cat).mods;
    expect(ligneDe(mods, refDeRegle('main-secondaire'))).toBeUndefined();
  });
});

describe('Taille en combat (T1) + env injecté — attackModifiers (LDB 14 l.116-129 / LDB 85 l.364-366)', () => {
  // bow portée 60, distanceTiles 28 → 56 m ≤ 60 = Moyenne (+0, pas de ligne de portée) : isole la Taille.
  it('tir : mod de Taille de la cible (Grande → +20)', () => {
    const mods = attackModifiers(mk(), mk({ size: 'grande' }), bow, { kind: 'distance', distanceTiles: 28, metresPerTile: 2, env: [], resolveTrapping: objetDuTest }, cat).mods;
    expect(ligneDe(mods, refDeRegle('taille-cible-au-tir'))?.value).toBe(20);
  });
  it('tir : env injecté (Couvert -20) figure dans les mods', () => {
    const mods = attackModifiers(mk(), mk(), bow, { kind: 'distance', distanceTiles: 28, metresPerTile: 2, env: [{ label: 'Couvert (moyenne)', value: -20, famille: 'circonstance', ref: refDeRegle('cible-sous-couverture') }], resolveTrapping: objetDuTest }, cat).mods;
    expect(ligneDe(mods, refDeRegle('cible-sous-couverture'))?.value).toBe(-20);
  });
  it('+10 au plus petit en mêlée (attaquant Petite vs cible Moyenne, LDB 85 l.366)', () => {
    const mods = attackModifiers(mk({ size: 'petite' }), mk({ size: 'moyenne' }), sword, { kind: 'melee', env: [] }, cat).mods;
    expect(ligneDe(mods, refDeRegle('taille-modificateurs-en-combat'))?.value).toBe(10);
  });
  it('tir : +10 plus petit ET mod de cible se cumulent (halfling Petite tire un ogre Grande)', () => {
    const mods = attackModifiers(mk({ size: 'petite' }), mk({ size: 'grande' }), bow, { kind: 'distance', distanceTiles: 28, metresPerTile: 2, env: [], resolveTrapping: objetDuTest }, cat).mods;
    expect(ligneDe(mods, refDeRegle('taille-cible-au-tir'))?.value).toBe(20);
    expect(ligneDe(mods, refDeRegle('taille-modificateurs-en-combat'))?.value).toBe(10);
  });
  it('Moyenne par défaut (size absent des deux côtés) : aucun mod de Taille', () => {
    const mods = attackModifiers(mk(), mk(), bow, { kind: 'distance', distanceTiles: 28, metresPerTile: 2, env: [], resolveTrapping: objetDuTest }, cat).mods;
    expect(ligneDe(mods, refDeRegle('taille-cible-au-tir'))).toBeUndefined();
    expect(ligneDe(mods, refDeRegle('taille-modificateurs-en-combat'))).toBeUndefined();
  });
  it('Peur : −1 DR au jet (PAS un −10 sur la cible) quand l’attaquant vise sa source (LDB 21 l.27)', () => {
    const a = mk({ psychState: [{ type: 'peur', sourceId: 'B', calmeDR: 0 }] });
    // Le modificateur n'est PAS une ligne de mods sur la cible : c'est un ajustement de DR (psychDRAdjust).
    const mods = attackModifiers(a, mk({ id: 'B' }), sword, { kind: 'melee', env: [] }, cat).mods;
    expect(ligneDe(mods, { category: 'psychologies', id: 'peur' })).toBeUndefined();
    // …ni une ligne SANS renvoi : les lignes et leurs valeurs sont celles d'un attaquant sans Peur.
    expect(mods).toEqual(attackModifiers(mk(), mk({ id: 'B' }), sword, { kind: 'melee', env: [] }, cat).mods);
    expect(sommeDesModificateursDR(psychDRAdjust(a, mk({ id: 'B' }), cat))).toBe(-1);
  });
  it('Peur : aucun ajustement de DR si la cible n’est PAS la source de Peur', () => {
    const a = mk({ psychState: [{ type: 'peur', sourceId: 'B', calmeDR: 0 }] });
    expect(sommeDesModificateursDR(psychDRAdjust(a, mk({ id: 'C' }), cat))).toBe(0);
  });
  it('Frénésie : +1 Bonus de Force au calcul des Dégâts (LDB 21 l.33)', () => {
    const tgt = mk({ id: 'T' });
    // Graine DÉTERMINISTE d'une touche : la Frénésie ne change pas le jet, seulement les Dégâts.
    const graine = Array.from({ length: 100 }, (_, i) => i + 1).find((sd) => resolveMelee(mk(), tgt, sword, desDe(makeRNG(sd)), { defense: 'aucune' }, cat).hit)!;
    const fr = resolveMelee(mk({ psychState: [{ type: 'frenesie' }] }), tgt, sword, desDe(makeRNG(graine)), { defense: 'aucune' }, cat);
    const no = resolveMelee(mk(), tgt, sword, desDe(makeRNG(graine)), { defense: 'aucune' }, cat);
    expect([fr.hit, no.hit], `graine ${graine} : les deux coups touchent`).toEqual([true, true]);
    expect(fr.woundsLost!).toBe(no.woundsLost! + 1);
  });
});

describe('Atouts Dévastatrice / Percutante (LDB 62 l.242/264)', () => {
  // roll 34 vs cible 52 → DR (sl) = 5−3 = 2 ; dé des unités = 4. Arme '+8' (ranged) ; cible mk() E30 → BE3, PA0.
  // Sans Atout : dégâts = 8 + 2 = 10 → woundsLost 7. Dévastatrice : 8 + max(2,4)=12 → 9. Percutante : 8+2+4=14 → 11.
  const ranged = (qualities: QualityInstance[]) => ({ label: 'X', type: 'distance' as const, damage: { plusBF: false, flat: 8 }, qualities });
  it('Dévastatrice : dégâts utilisent max(DR, dé des unités)', () => {
    expect(resolveStrayRangedHit(mk(), mk(), ranged([]), evaluateTest(34, cibleDuJetDeCombat(52)), { catalogue: cat, deFace: false }, tirDOrigine(34, 52)).woundsLost).toBe(7);
    expect(resolveStrayRangedHit(mk(), mk(), ranged([{ id: 'devastatrice' }]), evaluateTest(34, cibleDuJetDeCombat(52)), { catalogue: cat, deFace: false }, tirDOrigine(34, 52)).woundsLost).toBe(9);
  });
  it('De plaies atroces (qualité magique ADE II 21 l.237) = Dévastatrice : max(DR, dé des unités)', () => {
    expect(resolveStrayRangedHit(mk(), mk(), ranged([{ id: 'de-plaies-atroces' }]), evaluateTest(34, cibleDuJetDeCombat(52)), { catalogue: cat, deFace: false }, tirDOrigine(34, 52)).woundsLost).toBe(9);
  });
  it('Percutante : +dé des unités sur les dégâts', () => {
    expect(resolveStrayRangedHit(mk(), mk(), ranged([{ id: 'percutante' }]), evaluateTest(34, cibleDuJetDeCombat(52)), { catalogue: cat, deFace: false }, tirDOrigine(34, 52)).woundsLost).toBe(11);
  });
  it('Inoffensive annule Dévastatrice et Percutante', () => {
    expect(resolveStrayRangedHit(mk(), mk(), ranged([{ id: 'devastatrice' }, { id: 'percutante' }, { id: 'inoffensive' }]), evaluateTest(34, cibleDuJetDeCombat(52)), { catalogue: cat, deFace: false }, tirDOrigine(34, 52)).woundsLost).toBe(7);
  });
});

describe('Taille — Frappe Mortelle (cleave) + Piétinement (LDB 85 l.362/387)', () => {
  const hit = evaluateTest(20, cibleDuTest(60)); // succès
  it('cleave posé sur une touche de mêlée d’un plus grand', () => {
    const r = resolveMeleePassive(mk({ size: 'enorme' }), mk({ size: 'moyenne' }), sword, hit, { catalogue: cat });
    expect(r.hit).toBe(true);
    expect(r.cleave).toBe(true);
  });
  it('pas de cleave si l’attaquant n’est pas plus grand', () => {
    expect(resolveMeleePassive(mk(), mk(), sword, hit, { catalogue: cat }).cleave).toBeFalsy();
  });
  it('le Trait Frappe mortelle balaie à Taille égale, jamais sur un coup manqué (EDOC, page 87)', () => {
    const felin = mk({ traits: [{ id: 'frappe-mortelle' }] });
    expect(resolveMeleePassive(felin, mk(), sword, hit, { catalogue: cat }).cleave).toBe(true);
    expect(resolveMeleePassive(felin, mk(), sword, evaluateTest(90, cibleDuTest(60)), { catalogue: cat }).cleave).toBeFalsy();
  });
  it('Piétinement : Test OPPOSÉ de Corps à corps (Bagarre) — LDB 13 l.123 ; LDB 85 l.387', () => {
    const grand = mk({
      size: 'enorme', characteristics: { ...mk().characteristics, 'capacite-de-combat': 60 },
      skills: [
        { id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 5 },
        { id: 'corps-a-corps', spec: 'bagarre', characteristic: 'capacite-de-combat', advances: 20 },
      ],
    } as never);
    const r = resolveMelee(grand, mk({ size: 'moyenne', weapons: [sword] }), freeAttackWeapon(attaqueNaturelle([], 'pietinement', cat)!), desDe(makeRNG(3)), { defense: 'parade' }, cat);
    expect(r.defenderDetail, 'le défenseur oppose sa Parade').toBeDefined();
    expect(r.attackerDetail!.base, 'la Spé Bagarre, jamais la meilleure Spé').toBe(80);
  });
});

describe('Taille — Dégâts ×N + Atouts conférés (LDB 85 l.360-361)', () => {
  const ranged = { label: 'Arc', type: 'distance' as const, damage: { plusBF: false, flat: 8 }, qualities: [] };
  it('attaquant Énorme (+2 cat) vs Moyen : ×2 + Dévastatrice + Percutante, AVANT soak', () => {
    expect(resolveStrayRangedHit(mk(), mk(), ranged, evaluateTest(34, cibleDuJetDeCombat(52)), { catalogue: cat, deFace: false }, tirDOrigine(34, 52)).woundsLost).toBe(7); // 8+2 −3
    // (8 + max(2,4) + 4)×2 − 3 = 32 − 3 = 29
    expect(resolveStrayRangedHit(mk({ size: 'enorme' }), mk(), ranged, evaluateTest(34, cibleDuJetDeCombat(52)), { catalogue: cat, deFace: false }, tirDOrigine(34, 52)).woundsLost).toBe(29);
  });
  it('+1 cat (Grande vs Moyen) : Dévastatrice mais pas de ×N', () => {
    // 8 + max(2,4)=12, ×1 → 12 − 3 = 9
    expect(resolveStrayRangedHit(mk({ size: 'grande' }), mk(), ranged, evaluateTest(34, cibleDuJetDeCombat(52)), { catalogue: cat, deFace: false }, tirDOrigine(34, 52)).woundsLost).toBe(9);
  });
});

describe('resolveStrayRangedHit — tir dévié sur un allié (LDB 14 l.114)', () => {
  it('touche automatiquement la victime depuis le jet d’origine (sans relancer)', () => {
    const att = mk({ label: 'Tireur' });
    const ally = mk({ label: 'Allié', wounds: blessuresDeBase(10) });
    const res = resolveStrayRangedHit(att, ally, bow, evaluateTest(30, cibleDuJetDeCombat(55)), { catalogue: cat, deFace: false }, tirDOrigine(30, 55)); // roll 30 ≤ cible 55 → touche
    expect(res.hit).toBe(true);
    expect(res.woundsLost).toBeGreaterThan(0); // dégâts recalculés sur l'allié
    expect(res.location).toBeTruthy();
  });
});

describe('AttackResult — détail des jets (breakdown) pour la modale', () => {
  it('mêlée opposée : détaille l’attaquant ET le défenseur (cible + DR)', () => {
    const res = resolveMelee(mk({ label: 'Att' }), mk({ label: 'Def' }), sword, desDe(makeRNG(7)), undefined, cat);
    expect(res.attackerDetail).toBeTruthy();
    expect(res.attackerDetail!.label).toBe('Corps à corps');
    expect(res.attackerDetail!.base).toBe(50); // CC de base
    // cible = base + modificateurs (Avantage, viser, États…)
    expect(res.attackerDetail!.target).toBe(res.attackerDetail!.base + res.attackerDetail!.modifier);
    expect(typeof res.attackerDetail!.sl).toBe('number'); // le DR du jet
    expect(res.defenderDetail).toBeTruthy(); // jet OPPOSÉ → le défenseur est détaillé aussi
    expect(['parade', 'esquive']).toContain(res.defenderDetail!.mode);
  });

  it('distance : détaille l’attaquant, pas de défenseur (non opposé)', () => {
    const res = resolveRanged(objetDuTest, mk({ label: 'Tir' }), mk({ label: 'Cible' }), bow, desDe(makeRNG(3)), undefined, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false }, cat);
    expect(res.attackerDetail!.label).toBe('Projectiles');
    expect(res.defenderDetail).toBeUndefined();
  });
});

/**
 * Z5c (`docs/ajouter-un-flux-de-jet.md`) — le RÉSOLVEUR du Test opposé dit POURQUOI il a tranché, sur la LIGNE
 * du camp concerné : le départage à la valeur nue (LDB 12 l.160) n'est jamais une déduction de l'UI.
 * L'annotation est CONDITIONNÉE aux DR que les lignes AFFICHENT (les DR naturels) : un verdict rendu
 * sur des DR AJUSTÉS hors lignes (Lente, Défensive…) reste MUET — sa phrase citerait une égalité de DR
 * introuvable à l'écran.
 */
describe('AttackResult — la RAISON du départage voyage sur le détail de ligne (Z5c)', () => {
  // Attaquant CC 45, défenseur Agilité 30 (base d'Esquive) : DR STRICTEMENT égaux des deux côtés,
  // aucun ajustement de DR en jeu (épée sans qualité, même Taille, aucun Talent) — seul le
  // départage à la valeur nue peut trancher.
  const attaquant = mk({ label: 'Att', characteristics: { ...mk().characteristics, 'capacite-de-combat': 45 } });
  const defenseur = mk({ label: 'Def', characteristics: { ...mk().characteristics, agilite: 30 } });

  it('DR égaux, valeurs nues différentes → la raison va au VAINQUEUR, avec les deux grandeurs comparées', () => {
    const atk = evaluateTest(32, cibleDuTest(45), 45); // DR 1
    const def = evaluateTest(21, cibleDuTest(30), 30); // DR 1
    expect(atk.sl).toBe(def.sl);
    const res = finishMelee(attaquant, defenseur, sword, atk, def, 'esquive', { catalogue: cat }, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, cat);
    expect(res.attackerDetail!.decided).toEqual({ by: 'valeur', own: 45, other: 30 });
    expect(res.defenderDetail!.decided, 'la ligne perdante n’explique rien : son verdict est dit par l’autre').toBeUndefined();
  });

  it('DR ET valeurs nues égaux → les DEUX lignes portent le statu quo', () => {
    const atk = evaluateTest(32, cibleDuTest(45), 45);
    const def = evaluateTest(32, cibleDuTest(45), 45);
    const res = finishMelee(attaquant, defenseur, sword, atk, def, 'esquive', { catalogue: cat }, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, cat);
    expect(res.hit).toBe(false);
    expect(res.attackerDetail!.decided).toEqual({ by: 'egalite' });
    expect(res.defenderDetail!.decided).toEqual({ by: 'egalite' });
  });

  it('DR différents → AUCUNE raison : le cas nominal ne se commente pas', () => {
    const atk = evaluateTest(13, cibleDuTest(45), 45); // DR 3
    const def = evaluateTest(21, cibleDuTest(30), 30); // DR 1
    const res = finishMelee(attaquant, defenseur, sword, atk, def, 'esquive', { catalogue: cat }, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, cat);
    expect(res.attackerDetail!.decided).toBeUndefined();
    expect(res.defenderDetail!.decided).toBeUndefined();
  });

  it('DR naturels DIFFÉRENTS, égalité créée par une ligne de DR → la ligne du vainqueur dit le départage', () => {
    // Lente (LDB 62 l.329) : l'arme de l'attaquant donne +1 DR à la défense, sur sa ligne. Le verdict se joue sur 3
    // contre 3 et se départage à la valeur nue (55 > 45). LDB 12 l.160 ; #1152
    const lente: Weapon = { ...sword, qualities: [{ id: 'lente' }] };
    const attaquant = mk({ label: 'Att', characteristics: { ...mk().characteristics, 'capacite-de-combat': 45 } });
    const pareur = mk({ label: 'Def', weapons: [sword], characteristics: { ...mk().characteristics, 'capacite-de-combat': 55 } });
    const atk = evaluateTest(13, cibleDuTest(45), 45); // DR 3 naturel
    const def = evaluateTest(31, cibleDuTest(55), 55); // DR 2 naturel → 3 une fois Lente appliquée
    expect(atk.sl, 'précondition : les DR des dés diffèrent').not.toBe(def.sl);
    const res = finishMelee(attaquant, pareur, lente, atk, def, 'parade', { catalogue: cat }, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, cat);
    expect(res.hit, 'précondition : le défenseur l’emporte au départage à la valeur nue').toBe(false);
    expect([res.attackerDetail!.sl, res.defenderDetail!.sl]).toEqual([3, 3]);
    expect([res.attackerDetail!.decided, res.defenderDetail!.decided]).toEqual([undefined, { by: 'valeur', own: 55, other: 45 }]);
  });
});

describe('attackTestLabel — libellé du Test SUIT combatValue, ne ment jamais (#203)', () => {
  const belier: Weapon = { label: 'Bélier', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], resolveChar: 'force' };
  it('arme à Résolution alternative (bélier → Force, ADE II 29 l.124) → libellé de la Carac', () => {
    expect(attackTestLabel(mk(), belier, 'melee', cat)).toBe('Force');
  });
  it('arme sans Groupe → la Compétence nue', () => {
    expect(attackTestLabel(mk(), sword, 'melee', cat)).toBe('Corps à corps');
    expect(attackTestLabel(mk(), bow, 'distance', cat)).toBe('Projectiles');
  });
  it('Piétinement → « Corps à corps (Bagarre) », la Spé du Groupe que le jet résout (LDB 85 l.387)', () => {
    const avecSpe = mk({ skills: [{ id: 'corps-a-corps', spec: 'bagarre', characteristic: 'capacite-de-combat', advances: 3 }] });
    expect(attackTestLabel(avecSpe, freeAttackWeapon(attaqueNaturelle([], 'pietinement', cat)!), 'melee', cat)).toBe('Corps à corps (Bagarre)');
    expect(attackTestLabel(mk(), freeAttackWeapon(attaqueNaturelle([], 'pietinement', cat)!), 'melee', cat)).toBe('Corps à corps (Bagarre)');
  });
  it('arc de Groupe Arc → « Projectiles (Arc) »', () => {
    expect(attackTestLabel(mk(), { ...bow, subType: 'arc' }, 'distance', cat)).toBe('Projectiles (Arc)');
  });
  it('resolveMeleePassive avec un bélier : le breakdown affiche « Force », pas « Corps à corps »', () => {
    const hit = evaluateTest(20, cibleDuTest(60));
    const r = resolveMeleePassive(mk({ characteristics: { ...mk().characteristics, force: 60 } }), mk(), belier, hit, { catalogue: cat });
    expect(r.attackerDetail!.label).toBe('Force');
  });
});

describe('Bandes de portée (table des Difficultés, 14 - Critiques et Maladresses.md l.82-116)', () => {
  // Arc portée 60 m ; échelle 1 case = 2 m → distanceTiles × 2 = mètres.
  it('Bout portant ≤ Portée÷10', () => expect(rangeBandId(2, 60, 2, {}, {}, cat)).toBe('bout-portant')); // 4 m ≤ 6
  it('Courte ≤ Portée÷2', () => expect(rangeBandId(10, 60, 2, {}, {}, cat)).toBe('courte')); // 20 m ≤ 30
  it('Moyenne ≤ Portée', () => expect(rangeBandId(28, 60, 2, {}, {}, cat)).toBe('moyenne')); // 56 m ≤ 60
  it('Longue ≤ Portée×2', () => expect(rangeBandId(50, 60, 2, {}, {}, cat)).toBe('longue')); // 100 m ≤ 120
  it('Extrême ≤ Portée×3', () => expect(rangeBandId(80, 60, 2, {}, {}, cat)).toBe('extreme')); // 160 m ≤ 180
  it('hors de portée → null', () => expect(rangeBandId(100, 60, 2, {}, {}, cat)).toBeNull()); // 200 m > 180
  it('rangeBandName cohérent', () => {
    expect(rangeBandName(2, 60, 2, {}, {}, cat)).toBe('Bout portant');
    expect(rangeBandName(10, 60, 2, {}, {}, cat)).toBe('Courte portée');
    expect(rangeBandName(50, 60, 2, {}, {}, cat)).toBe('Longue');
  });
});

describe('Bandes de portée : cible en vol, tireur au sol (LDB 85 l.437)', () => {
  const [AU_SOL, EN_VOL] = [{}, { altitude: 90 }];
  const bandes = (tireur: { altitude?: number }, cible: { altitude?: number }) => [2, 10, 28, 50, 80, 100].map((d) => rangeBandId(d, 60, 2, tireur, cible, cat));
  const ORDINAIRES = ['bout-portant', 'courte', 'moyenne', 'longue', 'extreme', null];
  it('chaque catégorie monte d’un cran, Extrême est hors de portée', () => {
    expect(bandes(AU_SOL, EN_VOL)).toEqual(['courte', 'moyenne', 'longue', 'extreme', null, null]);
    expect(rangeBandName(50, 60, 2, AU_SOL, EN_VOL, cat)).toBe('Extrême');
  });
  it('tireur en vol, cible au sol ou en vol : la portée ordinaire ; 0 pied vaut le sol', () => {
    expect([bandes(EN_VOL, AU_SOL), bandes(EN_VOL, { altitude: 300 }), bandes(AU_SOL, { altitude: 0 })]).toEqual([ORDINAIRES, ORDINAIRES, ORDINAIRES]);
  });
  it('une arme à Portée unique n’a pas de cran suivant', () => {
    const unique = new Set(['portee-d-une-arme']) as never;
    expect([rangeBandId(10, 60, 2, AU_SOL, AU_SOL, cat, unique), rangeBandId(10, 60, 2, AU_SOL, EN_VOL, cat, unique)]).toEqual(['moyenne', null]);
  });
  it('la portée minimale se juge au cran monté', () => {
    expect([belowMinRangeBand(2, 60, 'courte', 2, AU_SOL, AU_SOL, cat), belowMinRangeBand(2, 60, 'courte', 2, AU_SOL, EN_VOL, cat)]).toEqual([true, false]);
  });
  it('le modificateur du jet et le tir hors de portée suivent le cran', () => {
    const lignes = (altitude?: number) => attackModifiers(mk(), mk({ altitude }), { ...bow, range: 60 }, { kind: 'distance', distanceTiles: 28, metresPerTile: 2, env: [], resolveTrapping: () => undefined }, cat).mods;
    expect(lignes(90)).not.toEqual(lignes());
    const tir = (altitude?: number) => resolveRanged(() => undefined, mk(), mk({ altitude }), { ...bow, range: 60 }, desDe(makeRNG(1)), 80, undefined, undefined, undefined, 2, false, undefined, { deFace: false }, cat).issue?.genre;
    expect([tir(90), tir() === 'horsDePortee']).toEqual(['horsDePortee', false]);
  });
});

describe('Bandes de portée — échelle métrique de la Scène (#249, metresPerTile) : arme Portée 60 m', () => {
  // Scène Mer (MDG 65, ~10 m/case) : les mêmes seuils EN MÈTRES tombent sur MOINS de cases —
  // Courte ≤ Portée÷2 = 30 m → 3 cases au lieu de 15 (mpt=2, cf. describe ci-dessus).
  it('mpt=10 : Courte portée ≤ 3 cases (au lieu de 15 à mpt=2)', () => {
    expect(rangeBandId(3, 60, 10, {}, {}, cat)).toBe('courte'); // 30 m ≤ 30
    expect(rangeBandId(4, 60, 10, {}, {}, cat)).toBe('moyenne'); // 40 m > 30 → Moyenne
    expect(rangeBandId(15, 60, 2, {}, {}, cat)).toBe('courte'); // même arme, échelle person-scale : Courte à 15 cases
  });
  it('mpt=10 : Bout portant/Moyenne/Longue/Extrême dérivent du MÊME seuil métrique', () => {
    expect(rangeBandId(0, 60, 10, {}, {}, cat)).toBe('bout-portant'); // 0 m ≤ 6
    expect(rangeBandId(1, 60, 10, {}, {}, cat)).toBe('courte'); // 10 m > 6 (Bout portant) mais ≤ 30 (Courte)
    expect(rangeBandId(6, 60, 10, {}, {}, cat)).toBe('moyenne'); // 60 m ≤ 60
    expect(rangeBandId(12, 60, 10, {}, {}, cat)).toBe('longue'); // 120 m ≤ 120
    expect(rangeBandId(18, 60, 10, {}, {}, cat)).toBe('extreme'); // 180 m ≤ 180
    expect(rangeBandId(19, 60, 10, {}, {}, cat)).toBeNull(); // 190 m > 180
  });
  it('attackModifiers propage metresPerTile jusqu’au mod de portée affiché', () => {
    const mods = attackModifiers(mk({ label: 'A' }), mk({ label: 'B' }), bow, { kind: 'distance', distanceTiles: 3, metresPerTile: 10, resolveTrapping: objetDuTest }, cat).mods;
    expect(mods).toContainEqual(ligneDeRegle('portee-d-une-arme', 'courte', undefined, cat));
  });
  it('à 2 m par case (LDB 15 l.12) : même distanceTiles=3 reste Bout Portant/hors-Courte', () => {
    const mods = attackModifiers(mk({ label: 'A' }), mk({ label: 'B' }), bow, { kind: 'distance', distanceTiles: 3, metresPerTile: 2, resolveTrapping: objetDuTest }, cat).mods;
    expect(mods).toContainEqual(ligneDeRegle('portee-d-une-arme', 'bout-portant', undefined, cat)); // 6 m ≤ 6
  });
});

describe('attackModifiers — modificateurs étiquetés (source unique)', () => {
  it('tir à courte portée → mod « Courte portée » +20', () => {
    const mods = attackModifiers(mk({ label: 'A' }), mk({ label: 'B' }), bow, { kind: 'distance', distanceTiles: 10, metresPerTile: 2, resolveTrapping: objetDuTest }, cat).mods;
    expect(mods).toContainEqual(ligneDeRegle('portee-d-une-arme', 'courte', undefined, cat));
  });
  it('tireur qui a Visé → mod « Viser » +20 (action Viser, LDB 14 l.61)', () => {
    const mods = attackModifiers(mk({ label: 'A', aiming: true }), mk({ label: 'B' }), bow, { kind: 'distance', distanceTiles: 28, metresPerTile: 2, resolveTrapping: objetDuTest }, cat).mods;
    // La ligne porte SA règle : la chip du breakdown ouvre `regles/viser` (#1078).
    expect(mods).toContainEqual(ligneDeRegle('viser', 'viser', undefined, cat));
  });
  it('viser une localisation → mod « Localisation visée » −20 (« Une attaque ou un tir qui cherche à atteindre une Localisation particulière », LDB 14 l.73)', () => {
    const mods = attackModifiers(mk({ label: 'A' }), mk({ label: 'B' }), bow, { kind: 'distance', distanceTiles: 28, metresPerTile: 2, location: 'tete', resolveTrapping: objetDuTest }, cat).mods;
    expect(mods).toContainEqual(ligneDeRegle('viser-une-localisation', 'localisation', undefined, cat));
  });
  it('mêlée vs cible À Terre → la ligne NOMME l’État qui expose la cible (+20 À Terre, lié au Codex)', () => {
    const downed = mk({ label: 'B', conditions: [{ id: 'a-terre', value: 1 }] });
    const mods = attackModifiers(mk({ label: 'A' }), downed, sword, { kind: 'melee' }, cat).mods;
    expect(mods).toContainEqual({ label: refLabel('etats', { id: 'a-terre' }, undefined, cat), value: 20, famille: 'circonstance', ref: { category: 'etats', id: 'a-terre' } });
  });

  it('bonus de flanc/dos ADDITIF : DEUX lignes nommées (À Terre +20, Assourdi +10), jamais fondues', () => {
    const target = mk({ label: 'B', conditions: [{ id: 'a-terre', value: 1 }, { id: 'assourdi', value: 1 }] });
    const mods = attackModifiers(mk({ label: 'A' }), target, sword, { kind: 'melee', flankRear: true }, cat).mods;
    expect(mods).toContainEqual({ label: refLabel('etats', { id: 'a-terre' }, undefined, cat), value: 20, famille: 'circonstance', ref: { category: 'etats', id: 'a-terre' } });
    expect(mods).toContainEqual({ label: refLabel('etats', { id: 'assourdi' }, undefined, cat), value: 10, famille: 'circonstance', ref: { category: 'etats', id: 'assourdi' } });
  });
});

describe('Charge montée — dégâts à la Force + Taille de la monture (LDB 14 l.181)', () => {
  it('dmgProxy augmente les dégâts (Force de la monture) et déclenche le balayage (Taille de la monture)', () => {
    const att = mk({ label: 'Cavalier', size: 'moyenne' }); // BF 3, Moyenne
    const def = mk({ label: 'Gobelin', size: 'moyenne' });
    const okAtk = { roll: 35, target: 50, success: verdictFixe(true), sl: drFixe(2), isDouble: false }; // touche nette (déterministe)
    // Seul le proxy de dégâts (monture Grande, BF 6) change : touche identique → DÉGÂTS isolés.
    const normal = resolveMeleePassive(att, def, sword, okAtk, { catalogue: cat });
    const charge = resolveMeleePassive(att, def, sword, okAtk, { catalogue: cat }, undefined, [], { sb: 6, size: 'grande' });
    expect(normal.hit && charge.hit).toBe(true);
    expect(charge.damage!).toBeGreaterThan(normal.damage!); // Force de la monture (6) > Force du cavalier (3)
    expect(charge.cleave).toBe(true); // monture Grande vs Moyenne → Frappe Mortelle (balayage)
    expect(normal.cleave).toBeFalsy(); // à pied, Moyenne vs Moyenne → pas de balayage
  });
  it('le toucher reste celui du CAVALIER (le proxy n’affecte que les dégâts)', () => {
    const att = mk({ label: 'Cavalier' });
    const def = mk({ label: 'Cible' });
    const a = resolveMelee(att, def, sword, desDe(makeRNG(5)), { defense: 'aucune' }, cat);
    const b = resolveMelee(att, def, sword, desDe(makeRNG(5)), { defense: 'aucune', dmgProxy: { sb: 9, size: 'enorme' } }, cat);
    expect(a.attackerRoll).toBe(b.attackerRoll); // jet d'attaque identique : la CC du cavalier n'est pas touchée
  });
});

// TRANSPORT DE LA DIFFICULTÉ sur les chemins de RE-DÉRIVATION (#1153 L4) — promotion des sondes du
// juge adversarial.
//
// CONTRAT : pour tout `AttackResult` produit par un chemin de re-dérivation (Chance « +1 DR », dé
// choisi, Résilience, touche déviée), `attackerDetail` s'explique intégralement (`inexplique === 0`)
// ET annonce la MÊME `difficulty`/`difficultyParts` que la résolution d'ORIGINE de la même attaque.
//
// Un re-jet ne connaît ni la distance, ni l'`env` de scène, ni le flanc/dos : la Difficulté est COMPOSÉE
// une fois par qui roule le jet, puis TRANSPORTÉE (`frozenDifficulty`) ; dépenser un point de Chance ne
// rejoue pas les circonstances.
/** L'arithmétique EXACTE de l'écran (`reconciled`) — reste ≠ 0 ⇒ chip « autres ». */
const inexplique = (d: RollBreakdown): number =>
  d.target - d.base
  - (d.difficultyCombined ?? (d.difficulty ? modificateurDeDifficulte(d.difficulty, '4e') : 0))
  - (d.mods ?? []).reduce((s, m) => s + m.value, 0);

/** Ce que la ligne ANNONCE de sa Difficulté — la grandeur comparée avant/après re-dérivation. */
const dit = (d: RollBreakdown) => ({
  difficulty: d.difficulty,
  combined: d.difficultyCombined,
  parts: (d.difficultyParts ?? []).map((m: ModLine) => [m.ref, m.value]),
});

describe('TIR + Chance : la re-dérivation dit la MÊME Difficulté que la résolution (#1153 L4)', () => {
  /** Trois bandes de portée de la table (`LDB 14`) : le palier composé doit traverser le re-jet. */
  for (const [dist, palier] of [[10, 'accessible'], [40, 'complexe'], [80, 'tresDifficile']] as const) {
    it(`à ${dist} cases (${palier}) : même Difficulté, et la ligne s'explique`, () => {
      const a = mk({ id: 'a', weapons: [bow] });
      const repli = REDERIVATIONS.recomposees; // aucune re-composition ne doit s'ajouter (#1153 L4, R5)
      const c = mk({ id: 'c' });
      const origine = resolveRanged(objetDuTest, a, c, bow, desDe(makeRNG(9)), dist, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false }, cat).attackerDetail!;
      expect(origine.difficulty, 'la fixture doit VRAIMENT composer un palier').toBe(palier);
      expect(inexplique(origine)).toBe(0);
      const re = rederivePassiveAttack(a, c, bow, bumpSL(hydrateTR(origine)), 'distance', { catalogue: cat, deFace: false }, undefined, false, frozenDifficulty(origine));
      expect(dit(re.attackerDetail!)).toEqual(dit(origine));
      expect(inexplique(re.attackerDetail!), 'aucune chip « autres » après la Chance').toBe(0);
      expect(REDERIVATIONS.recomposees, 'la Difficulté est TRANSPORTÉE, jamais recomposée').toBe(repli);
    });
  }
});

describe('MÊLÉE + Chance : le surnombre survit au re-jet (#1153 L4)', () => {
  it('l’`env` de la scène est perdu par la re-dérivation — la Difficulté, elle, voyage', () => {
    const a = mk({ id: 'a', weapons: [sword] });
    const repli = REDERIVATIONS.recomposees; // aucune re-composition ne doit s'ajouter (#1153 L4, R5)
    const b = mk({ id: 'b', weapons: [sword] });
    const env: ModLine[] = [{ label: 'Surnombre (2 c.1)', value: 20, famille: 'circonstance' }];
    const r = resolveMelee(a, b, sword, desDe(makeRNG(11)), { defense: 'parade', env }, cat);
    const origine = r.attackerDetail!;
    expect(origine.difficulty, 'les circonstances composent Accessible (+20)').toBe('accessible');
    expect(inexplique(origine)).toBe(0);
    const re = finishMelee(
      a, b, sword, bumpSL(hydrateTR(origine)), hydrateTR(r.defenderDetail!), 'parade',
      { catalogue: cat }, undefined, [], undefined, undefined, undefined, false, undefined, frozenDifficulty(origine), undefined, cat
    );
    expect(dit(re.attackerDetail!)).toEqual(dit(origine));
    expect(inexplique(re.attackerDetail!)).toBe(0);
    expect(REDERIVATIONS.recomposees, 'la Difficulté est TRANSPORTÉE, jamais recomposée').toBe(repli);
  });
});

describe('COUP DANS LE DOS : le +20 est NOMMÉ à sa cause (#1153 L4, #1218)', () => {
  /** Le +20 du dos tourné est l'entrée `LDB 14 l.62` (`LDB 13 l.171`, `LDB 15 l.68` ; rappel
   *  `LDB 15 l.66`) : il COMPOSE la Difficulté du jet, il n'est pas une chip hors table. */
  for (const [nom, cible, palier] of [
    ['cible saine', mk({ id: 'c' }), 'accessible'],
    ['cible À TERRE', mk({ id: 'c', conditions: [{ id: 'a-terre', value: 1 }] as never }), 'facile'],
  ] as const) {
    it(`${nom} : la Difficulté porte le dos tourné, et la ligne s'explique`, () => {
      const frappeur = mk({ id: 'f', weapons: [sword] });
      const jete = { ...evaluateTest(33, cibleDuTest(70 + (palier === 'facile' ? 20 : 0))), base: 50 };
      const d = rederivePassiveAttack(frappeur, cible, sword, jete, 'melee', { catalogue: cat }, undefined, false, composeAttack(compositionDuCoupDansLeDos(frappeur, cible, sword, cat), cat)).attackerDetail!;
      expect(inexplique(d)).toBe(0);
      expect(ligneDe(d.difficultyParts, refDeRegle('fuite'))?.value).toBe(20);
      expect(d.difficulty, 'les circonstances composent la Difficulté').toBe(palier);
      expect(ligneDe(d.mods, refDeRegle('fuite')), 'plus aucune chip hors table ne porte ce +20').toBeUndefined();
    });
  }
});

describe('PIÉTINEMENT et TIR DÉVIÉ : la ligne s’explique aussi (#1153 L4)', () => {
  it('Piétinement : la Difficulté est celle des mods qui ont fait la cible', () => {
    const d = resolveMelee(mk({ id: 'a', size: 'enorme' } as never), mk({ id: 'c' }), freeAttackWeapon(attaqueNaturelle([], 'pietinement', cat)!), desDe(makeRNG(5)), undefined, cat).attackerDetail!;
    expect(inexplique(d)).toBe(0);
  });

  it('tir DÉVIÉ : la cible chargée porte sa ligne nommée, jamais un `mods: []` muet', () => {
    const a = mk({ id: 'a', weapons: [bow] });
    const origine = resolveRanged(objetDuTest, a, mk({ id: 'c' }), bow, desDe(makeRNG(9)), 80, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false }, cat).attackerDetail!; // bande Extrême (−30)
    // Le tir dévie vers l'allié intercalé : cible SANS le −20 du tir dans la mêlée (LDB 14 l.114).
    const d = resolveStrayRangedHit(a, mk({ id: 'x2' }), bow, evaluateTest(origine.roll, cibleDuJetDeCombat(origine.target + 20)), { catalogue: cat, deFace: false }, origine).attackerDetail!;
    expect(d.difficulty, 'même jet, même Difficulté').toBe(origine.difficulty);
    expect(ligneDe(d.mods, refDeRegle('tir-dans-un-combat-au-corps-a-corps'))?.value).toBe(20);
    expect(inexplique(d)).toBe(0);
  });
});

/* Le CÂBLAGE des re-dérivations du produit (la Chance passe-t-elle vraiment la composition figée ?)
   se mesure à l'EXÉCUTION, sur le chemin réel du flux : `preview-attack.hors-store.test.ts`. Un scan de source
   dirait « transport présent » d'un argument nommé `compo` qui vaudrait `undefined`. */

describe('Re-dérivation passive = résolution passive au même dé (LDB 85 l.362, LDB 62 l.321, LDB 17 l.68)', () => {
  const imprecise = (type: 'melee' | 'distance'): Weapon => ({
    label: 'Imprécise', type, damage: { plusBF: type === 'melee', flat: 4 }, ...(type === 'distance' ? { range: 60 } : {}),
    qualities: [{ id: 'imprecise' }],
  });
  const grand = () => mk({ id: 'g', size: 'enorme' });
  const cible = () => mk({ id: 'c', size: 'moyenne' });
  for (const [nom, de] of [['touche', 22], ['échec', 88]] as const) {
    it(`mêlée, ${nom} : balayage de Taille et ajustements de DR identiques`, () => {
      const w = imprecise('melee');
      const atk = evaluateTest(de, cibleDuTest(60));
      const origine = resolveMeleePassive(grand(), cible(), w, atk, { catalogue: cat });
      if (atk.success) expect(origine.cleave, 'la fixture doit VRAIMENT poser le balayage').toBe(true);
      const compo = frozenDifficulty(origine.attackerDetail);
      expect(rederivePassiveAttack(grand(), cible(), w, atk, 'melee', { catalogue: cat }, undefined, false, compo))
        .toEqual(resolveMeleePassive(grand(), cible(), w, atk, { catalogue: cat }, undefined, [], undefined, false, compo));
    });
  }
  it('tir passif : ajustements de DR identiques à `resolveRanged`', () => {
    const w = imprecise('distance');
    const a = mk({ id: 'a', weapons: [w] });
    const c = cible();
    const rng = makeRNG(5);
    let origine = resolveRanged(objetDuTest, a, c, w, desDe(rng), 10, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false }, cat);
    while (!origine.hit) origine = resolveRanged(objetDuTest, a, c, w, desDe(rng), 10, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false }, cat);
    const ad = origine.attackerDetail!;
    const compo = frozenDifficulty(ad);
    const re = rederivePassiveAttack(a, c, w, hydrateAttackTR(ad, cat), 'distance', { catalogue: cat, deFace: false }, undefined, false, compo);
    expect(re).toEqual(origine);
  });
});

describe('Re-dérivation passive au même dé : Charge montée, Pratique/Peu fiable', () => {
  const cible = () => mk({ id: 'c', size: 'moyenne' });
  it('Charge montée (LDB 14 l.181) : la re-dérivation garde Force et Taille de la monture', () => {
    const epee: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
    const atk = evaluateTest(22, cibleDuTest(60));
    const proxy = { sb: 6, size: 'grande' as const };
    const a = mk({ id: 'a', size: 'moyenne' });
    const origine = resolveMeleePassive(a, cible(), epee, atk, { catalogue: cat }, undefined, [], proxy);
    expect(origine.cleave, 'la Taille de la monture pose le balayage').toBe(true);
    expect(rederivePassiveAttack(a, cible(), epee, atk, 'melee', { catalogue: cat }, undefined, false, frozenDifficulty(origine.attackerDetail), proxy)).toEqual(origine);
  });
  for (const [q, delta] of [['pratique', 1], ['peu-fiable', -1]] as const) {
    it(`${q} (LDB 60) : un tir passif RATÉ reçoit ${avecSigne(delta)} DR`, () => {
      const arc: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [{ id: q }] };
      const a = mk({ id: 'a', weapons: [arc] });
      const rng = makeRNG(5);
      let o = resolveRanged(objetDuTest, a, cible(), arc, desDe(rng), 10, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false }, cat);
      while (o.hit) o = resolveRanged(objetDuTest, a, cible(), arc, desDe(rng), 10, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false }, cat);
      const ad = o.attackerDetail!;
      expect([o.netSL, ad.modsDR?.map((l) => l.dr)]).toEqual([ad.sl, [delta]]);
      const compo = frozenDifficulty(ad);
      const re = rederivePassiveAttack(a, cible(), arc, hydrateAttackTR(ad, cat), 'distance', { catalogue: cat, deFace: false }, undefined, false, compo);
      expect(re).toEqual(o);
    });
  }
});
