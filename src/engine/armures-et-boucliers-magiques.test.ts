/** Les atouts d'armure et de bouclier magiques du catalogue, joués sur l'objet porté. ADE II 21 l.341-394 */
import { describe, expect, it } from 'vitest';
import { bypassedAP } from './armourBypass';
import { critiqueIgnore } from './toucheResolue';
import { finishMelee } from './combat';
import { combattantDeTest } from './combattantDeTest.testkit';
import { bonus, effectiveChar } from './characteristics';
import { idsDeTest } from './idsDeTest.testkit';
import { damageArmour } from './items/usure';
import { itemFromTrappingById } from './items/gabarit';
import { objetInconnu } from './items/objetInconnu.testkit';
import { recomputeLoadout } from './items/armesDuPorteur';
import { weaponFromItem } from './items/lots';
import { capacitesDeLArmureA, qualitesEnVigueur, sauvegardesDesObjets } from './pieceDArmure';
import { bonusDOpposition, encDeLObjet, protectriceQuiCompte } from './qualities/dispatch';
import { applyOps } from './ops';
import { degatsAttenues } from './typesDeDegats';
import { hasCondition } from './conditions';
import { castTestDRModsInconditionnels, evaluateMissile } from './testDeMagie';
import { woundsFromHit } from './woundsCalc';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { findSpellById } from '../data';
import { garanti } from '../lib/garanti';
import { drFixe } from './tests.testkit';
import { cibleDuTest, evaluateTest } from './tests';
import type { EffectOp, Flow } from './flowCore';
import { sommeDesModificateursDR, type Combatant, type HitLocation, type ItemInstance, type Weapon } from './types';

const objet = (id: string, ...qualites: string[]): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, equipped: true, qualities: [...o.qualities, ...qualites.map((q) => ({ id: q }))] };
};
const porteur = (...items: ItemInstance[]): Combatant => {
  const c = combattantDeTest({ id: 'porteur', camp: 'groupe', items });
  recomputeLoadout(c);
  return c;
};
/** Un porteur qui tient `items` dans son set, comme l'écran de fiche les range : aucun n'est `equipped`. */
const tenant = (...items: ItemInstance[]): Combatant => porteur(...items.map((i) => ({ ...i, equipped: false })));
/** Un coup d'arme ordinaire. */
const ARME = { projectileMagique: false, magique: false };
const PLATES = ['plastron', 'brassards', 'jambieres-d-acier', 'heaume'];
const plates = (...qualites: string[]) => PLATES.map((id) => objet(id, ...qualites));
const MAILLES = ['cotte-de-mailles', 'chausses-de-mailles', 'coiffe-de-mailles'];
const enVigueur = (c: Combatant, i = 0) => qualitesEnVigueur(c, c.items![i]).map((q) => q.id);

/** Une flamme qui embrase à la touche. */
const EMBRASE: Flow<EffectOp> = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } };

describe('gromril et ithilmar (ADE II 21 l.341, l.345)', () => {
  it('la plate en gromril a 3 PA, la maille en gromril garde les siens', () => {
    expect(porteur(objet('plastron', 'armure-en-gromril')).armour!.corps).toBe(3);
    expect(porteur(objet('cotte-de-mailles', 'armure-en-gromril')).armour!.corps).toBe(porteur(objet('cotte-de-mailles')).armour!.corps);
  });
  it('la plate en gromril écarte toute Blessure critique là où elle est portée, sauf à 0 Blessure', () => {
    const c = porteur(objet('plastron', 'armure-en-gromril'));
    const ignore = (qui: Combatant, lieu: HitLocation) => critiqueIgnore({ origine: 'depassement', relance: false }, 22, qui, lieu);
    expect([ignore(c, 'corps'), ignore(c, 'tete')]).toEqual([true, false]);
    expect(ignore({ ...c, wounds: { ...c.wounds, current: 0 } }, 'corps')).toBe(false);
    expect(ignore(porteur(objet('cotte-de-mailles', 'armure-en-gromril')), 'corps')).toBe(false);
  });
  it('l’ithilmar retire 2 Encombrement à une armure et 1 à un bouclier, jamais sous 0', () => {
    expect(encDeLObjet(objet('plastron', 'armure-en-ithilmar'))).toBe(1);
    expect(encDeLObjet(objet('heaume-ouvert', 'armure-en-ithilmar'))).toBe(0);
    const bouclier = objet('bouclier');
    expect(encDeLObjet(objet('bouclier', 'bouclier-en-ithilmar'))).toBe(Math.max(0, encDeLObjet(bouclier) - 1));
  });
});

describe('ce que donne tout objet magique (ADE II 21 l.347, l.383)', () => {
  it('le premier Dégât du jour ne coûte rien, le second use la pièce', () => {
    const c = porteur(objet('plastron', 'armure-de-chance'));
    damageArmour(c, 'corps');
    expect(c.armour!.corps).toBe(2);
    damageArmour(c, 'corps');
    expect(c.armour!.corps).toBe(1);
  });
  it('le Dégât que la magie retient se dit épargné ; le groupe l’ignore, la pièce est intacte (l.41)', () => {
    const issue = (it: ItemInstance) => damageArmour(porteur(it), 'corps');
    expect(issue(objet('plastron', 'armure-de-chance'))).toMatchObject({ issue: 'epargnee' });
    expect(issue(objetInconnu(objet('plastron', 'armure-de-chance')))).toMatchObject({ issue: 'intacte' });
  });
  it('les PA d’une armure magique tiennent contre ce qui ignore l’armure non magique', () => {
    expect(bypassedAP(porteur(objet('plastron', 'armure-magique')), 'corps', 'nonMagic', 2)).toBe(0);
    expect(bypassedAP(porteur(objet('plastron')), 'corps', 'nonMagic', 2)).toBe(2);
  });
});

describe('les atouts d’armure (ADE II 21 l.362-368)', () => {
  it('soulagement : la pièce fait tirer deux fois la Blessure critique, là où elle est portée', () => {
    const c = porteur(objet('plastron', 'armure-de-soulagement'));
    const auPlusBas = (loc: HitLocation) => capacitesDeLArmureA(c, loc).some((x) => x.critiqueAuPlusBas);
    expect([auPlusBas('corps'), auPlusBas('tete')]).toEqual([true, false]);
  });
  it('sans faille : complète, la plate perd Points faibles et la maille gagne Impénétrable', () => {
    expect(enVigueur(porteur(...plates('armure-sans-faille')))).not.toContain('points-faibles');
    expect(enVigueur(porteur(...MAILLES.map((id) => objet(id, 'armure-sans-faille'))))).toContain('impenetrable');
  });
  it('sans faille : incomplète, elle ne fait rien', () => {
    expect(enVigueur(porteur(...plates('armure-sans-faille').slice(1)))).toContain('points-faibles');
    expect(enVigueur(porteur(objet('cotte-de-mailles', 'armure-sans-faille')))).not.toContain('impenetrable');
  });
  it('écailles de dragon : un coup enflammé et un Projectile de feu perdent la moitié de leurs Dégâts avant l’Endurance et les PA', () => {
    const [sans, avec] = [porteur(objet('plastron', 'armure-magique')), porteur(objet('plastron', 'armure-en-ecailles-de-dragon'))];
    const absorbe = bonus(effectiveChar(sans, 'endurance')) + sans.armour!.corps;
    const torche: Weapon = { label: 'Torche', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [], onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: EMBRASE }] };
    expect([sans, avec].map((c) => woundsFromHit(torche, c, 'corps', 25, 0, 1, undefined))).toEqual([25 - absorbe, 13 - absorbe]);
    const sort = garanti(findSpellById('tete-enflammee'), 'tete-enflammee', 'sort de feu');
    const lanceur = combattantDeTest({ id: 'mage' });
    const perdues = (c: Combatant) => evaluateMissile(lanceur, c, sort, { cast: true, roll: 44, target: 60, sl: drFixe(12), isCritical: false, isFumble: false }, 'corps').woundsLost!;
    expect(perdues(avec)).toBe(Math.ceil((perdues(sans) + absorbe) / 2) - absorbe);
  });
  it('écailles de dragon : le feu fait moitié moins et n’embrase pas où la pièce est portée', () => {
    const c = porteur(objet('plastron', 'armure-en-ecailles-de-dragon'));
    expect([degatsAttenues(c, 'corps', ['feu'], 7), degatsAttenues(c, 'tete', ['feu'], 7), degatsAttenues(c, 'corps', ['poison'], 7)]).toEqual([4, 7, 7]);
    const embraser = (location: HitLocation) => applyOps(c, [{ op: 'condition', id: { id: 'en-flammes' } }], { auteurId: 'foe', idNeuf: idsDeTest, location });
    embraser('corps');
    expect(hasCondition(c, 'en-flammes')).toBe(false);
    embraser('tete');
    expect(hasCondition(c, 'en-flammes')).toBe(true);
  });
  it('résilience : +5 en Endurance, une fois, l’armure complète portée', () => {
    const E = effectiveChar(porteur(), 'endurance');
    expect(effectiveChar(porteur(...plates('armure-de-resilience')), 'endurance')).toBe(E + 5);
    expect(effectiveChar(porteur(...plates('armure-de-resilience').slice(1)), 'endurance')).toBe(E);
  });
  it.each([['armure-du-farceur', 10], ['armure-de-chance', 9]])('%s : 1d10, le coup s’ignore à partir de %i, là où elle est portée', (id, indice) => {
    const c = porteur(objet('plastron', id));
    expect(sauvegardesDesObjets(c, 'corps', ARME)).toEqual([{ source: { kind: 'qualite', id }, sauvegarde: { faces: 10, sens: 'auMoins', indice } }]);
    expect(sauvegardesDesObjets(c, 'tete', ARME)).toEqual([]);
    expect(sauvegardesDesObjets(porteur(objetInconnu(objet('plastron', id))), 'corps', ARME).map((s) => s.source)).toEqual([{ kind: 'qualite', id, tue: true }]);
  });
});

describe('les atouts de bouclier (ADE II 21 l.390-394)', () => {
  const protectrice = (attaque: 'melee' | 'distance', ...qualites: string[]) => protectriceQuiCompte(weaponFromItem(objet('bouclier-grand', ...qualites), 'secondaire'), undefined, attaque)?.pa;
  it('le grand bouclier en gromril a Protectrice 4 ; celui de Ptolos 3 au corps à corps, 5 contre les projectiles', () => {
    expect([protectrice('melee', 'bouclier-en-gromril'), protectrice('distance', 'bouclier-en-gromril')]).toEqual([4, 4]);
    expect([protectrice('melee', 'bouclier-de-ptolos'), protectrice('distance', 'bouclier-de-ptolos')]).toEqual([3, 5]);
  });
  it('le bouclier enchanté donne +3 DR à qui pare, au lieu de +1', () => {
    const dr = (...qualites: string[]) => sommeDesModificateursDR(bonusDOpposition(porteur(objet('bouclier', ...qualites)), 'parade', undefined, 'melee'));
    expect([dr(), dr('bouclier-enchante')]).toEqual([1, 3]);
  });
  it('le bouclier enchanté sanglé au bras garde ses +3 DR au cœur 5e', () => {
    const cat = catalogueAvec({}, { regles: {}, coeur: '5e' });
    const dr = (...qualites: string[]) => {
      const o = itemFromTrappingById('bouclier', idsDeTest, undefined, undefined, cat)!;
      const c = combattantDeTest({ id: 'sangle', items: [{ ...o, equipped: true, qualities: [...o.qualities, ...qualites.map((id) => ({ id }))] }] });
      return sommeDesModificateursDR(bonusDOpposition(c, 'parade', undefined, 'melee', cat));
    };
    expect([dr(), dr('bouclier-enchante')]).toEqual([1, 3]);
  });
  it('les PA d’un bouclier magique tiennent contre une arme qui ignore l’armure non magique', () => {
    const lame: Weapon = { label: 'Lame', type: 'melee', damage: { plusBF: false, flat: 20 }, qualities: [], bypass: 'nonMagic' };
    const perdues = (...qualites: string[]) => {
      const c = porteur(objet('bouclier-grand', ...qualites));
      return finishMelee(combattantDeTest({ id: 'a' }), c, lame, evaluateTest(11, cibleDuTest(90), 50), evaluateTest(96, cibleDuTest(30), 30), 'parade', {},
        'corps', [], undefined, undefined, c.weapons.find((w) => w.shield), false).woundsLost!;
    };
    expect(perdues() - perdues('bouclier-magique')).toBe(3);
  });
  it('le bouclier de sort tenu dans le set : 30 % d’arrêter un Projectile magique, partout, et +3 DR pour en dissiper un', () => {
    const c = tenant(objet('bouclier', 'bouclier-de-sort'));
    expect(c.items![0].equipped).toBe(false);
    expect(sauvegardesDesObjets(c, 'jambes-gauche' as HitLocation, { projectileMagique: true, magique: true })).toEqual([{ source: { kind: 'qualite', id: 'bouclier-de-sort' }, sauvegarde: { faces: 100, sens: 'auPlus', indice: 30, contre: 'projectileMagique' } }]);
    expect(sauvegardesDesObjets(c, 'corps', ARME)).toEqual([]);
    const dissipe = (id: string) => castTestDRModsInconditionnels(c, 'dissipation', { env: {}, dissipe: garanti(findSpellById(id), id, 'sort') });
    expect([dissipe('tete-enflammee'), dissipe('embrasement')]).toEqual([3, 0]);
  });
});
