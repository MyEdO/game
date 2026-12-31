/**
 * Composants d'incantation, règle courante (LDB 46 l.110-116 ; arbitrage #4132 du 2026-11-16) : objet
 * d'inventaire lié à un Sort, consumé au point d'incantation ; achat (LDB 46 l.116, LDB 49 l.5) ; liaison
 * du joueur et du PNJ ; perte de Blessures du lanceur ogre (ADE II 13 l.13).
 */
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { applyFocusInterruption } from './combat/tirsPreventifs';
import { applyMiscast } from './combat/contrecoupDuSort';
import { useSpellComponent } from './combat/gratuites';
import { refusDeDesignation } from './partyFlow';
import { gestesDeLObjet } from './gestesDeLObjet';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { avecRencontres } from './monde/encounterAuthoring';
import { creatureToCombatant, spawnEnemy } from './monde/spawn';
import { findSpellById } from '../data';
import { pretire } from '../data/pregens';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { itemCapability } from '../engine/capabilities';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { toBrass, toMoney } from '../engine/money';
import { prendUnComposant } from '../engine/canauxDeMagie';
import { traitALaCapacite } from '../engine/traits/dispatch';
import type { CastResult } from '../engine/magic';
import type { Combatant } from '../engine/types';
import { entreeDEtapeDuSort, type EntreeDuJournal } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomDe } from '../engine/nom';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.getState().ensemencerLeTirage(2);
});

const SPELL = 'mur-de-feu'; // Sort de Domaine (Feu), NI 6

const composants = (c: Combatant) => (c.items ?? []).filter((it) => itemCapability(it, 'isSpellComponent'));
const lie = (sortLie: string, uid = `comp-${sortLie}`) => objetDeTest('composant-d-incantation', { uid, sortLie });

function mage(): Combatant {
  return createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 3 });
}

function mageInBattle(): Combatant {
  banc.setState({ party: [mage()] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  return banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!;
}

const reussite: CastResult = { cast: true, roll: 20, target: 60, sl: drFixe(4), isCritical: false, isFumble: false };

describe('composant d’incantation au point d’incantation (LDB 46 l.114)', () => {
  it('Imparfaite Majeure → Mineure, le composant est consumé', () => {
    const hero = mageInBattle();
    poserLInventaire(hero, [...(hero.items ?? []), lie(SPELL)]);
    banc.setState({ pendingCascade: null });
    const consumes: EntreeDuJournal[] = [];
    const used = useSpellComponent(hero, SPELL, consumes, banc.getState().catalogue);
    expect(used).toBe(true);
    expect(composants(hero)).toEqual([]);
    expect(consumes.map((e) => (e.sorte === 'fait' && e.fait.genre === 'possession' ? [e.fait.cible, e.fait.valeur, e.source] : e.sorte)), 'le composant consumé se dit sous le Sort')
      .toEqual([[hero.id, -1, { entite: { kind: 'sort', id: SPELL } }]]);
    const out = applyMiscast(banc.getState, banc.setState, hero, 'majeure', { componentDowngrade: used });
    expect(out).toEqual([entreeDEtapeDuSort({ etape: 'imparfaiteDegradee', lanceur: { id: hero.id, nom: nomDe(hero) } })]);
    expect(banc.getState().pendingCascade!.participants[0].table!.tableId).toBe('miscast-mineure');
    avanceEtapeCascade(banc.getState);
    expect(banc.getState().pendingCascade?.participants.find((s) => s.kind === 'incantationImparfaite')?.label).toBe('Imparfaite');
  });

  it('Imparfaite Mineure annulée : aucune table ouverte', () => {
    const hero = mageInBattle();
    poserLInventaire(hero, [...(hero.items ?? []), lie(SPELL)]);
    banc.setState({ pendingCascade: null });
    const used = useSpellComponent(hero, SPELL, [], banc.getState().catalogue);
    const out = applyMiscast(banc.getState, banc.setState, hero, 'mineure', { componentDowngrade: used });
    expect(out).toEqual([{ sorte: 'sansObjet', nom: nomDe(hero), raison: { motif: 'imparfaiteAbsorbee' } }]);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('consumé à l’incantation même sans Imparfaite (applyCast)', () => {
    const hero = mage();
    poserLInventaire(hero, [...(hero.items ?? []), lie('armure-aethyrique')]);
    banc.setState({ party: [hero] });
    applyCast(banc.getState, banc.setState, PASSE, hero, [hero], findSpellById('armure-aethyrique')!, reussite, false);
    expect(composants(hero)).toEqual([]);
  });

  it('le composant d’un autre Sort reste intact et ne dégrade rien', () => {
    const hero = mageInBattle();
    poserLInventaire(hero, [...(hero.items ?? []), lie('un-autre-sort')]);
    banc.setState({ pendingCascade: null });
    const used = useSpellComponent(hero, SPELL, [], banc.getState().catalogue);
    expect(used).toBe(false);
    expect(composants(hero).map((it) => it.sortLie)).toEqual(['un-autre-sort']);
    const out = applyMiscast(banc.getState, banc.setState, hero, 'mineure', { componentDowngrade: used });
    expect({ out, table: banc.getState().pendingCascade!.participants[0].table!.tableId }, 'aucune absorption : la table Mineure s’ouvre').toEqual({ out: [], table: 'miscast-mineure' });
  });

  it('un composant à lier n’est jamais consumé', () => {
    const hero = mage();
    poserLInventaire(hero, [...(hero.items ?? []), objetDeTest('composant-d-incantation', { uid: 'libre' })]);
    expect(useSpellComponent(hero, SPELL, [], banc.getState().catalogue)).toBe(false);
    expect(composants(hero).map((it) => it.uid)).toEqual(['libre']);
  });

  it('tout lanceur : une créature du bestiaire consume son composant lié', () => {
    const orc = creatureToCombatant(entreeDe('creatures', 'orc', catalogueDuProcessus())!, 'e1', sourceDeLaGraine, { x: 0, y: 0 });
    poserLInventaire(orc, [...(orc.items ?? []), lie(SPELL)]);
    expect(useSpellComponent(orc, SPELL, [], banc.getState().catalogue)).toBe(true);
    expect(composants(orc)).toEqual([]);
  });

  it('la Colère des dieux n’est jamais dégradée : sa table s’ouvre telle quelle (LDB 46 l.114 ; LDB 40 l.36)', () => {
    const hero = mageInBattle();
    banc.setState({ pendingCascade: null });
    const out = applyMiscast(banc.getState, banc.setState, hero, 'colere', { componentDowngrade: true });
    expect({ out, table: banc.getState().pendingCascade!.participants[0].table!.tableId }).toEqual({ out: [], table: 'miscast-colere' });
  });
});

describe('achat d’un composant (LDB 46 l.116 ; LDB 49 l.5)', () => {
  function acheter(spellId: string): { avant: Combatant; apres: Combatant } {
    const avant = { ...withBourseMoney(mage(), toMoney({ gold: 100 }), idsDeTest), spells: [spellId] };
    banc.setState({ party: [avant] });
    banc.getState().acheterLaComposante(avant.id, spellId);
    return { avant, apres: banc.getState().party[0] };
  }

  it('crée un objet lié au Sort et débite le NI en pistoles d’argent', () => {
    const { avant, apres } = acheter(SPELL);
    expect(composants(apres).map((it) => it.sortLie)).toEqual([SPELL]);
    expect(toBrass(bourseOf(avant)) - toBrass(bourseOf(apres))).toBe(toBrass(toMoney({ silver: 6 })));
  });

  it('débite le NI du sort privé en cuivre selon le Domaine du catalogue de la partie', () => {
    const fond = banc.getState().catalogue;
    const modele = entreeDe('spells', SPELL, fond)!;
    const sort = { ...modele, id: 'sort-du-banc', cn: 3 };
    const composantId = 'composant-d-incantation';
    const libelle = 'Composant du banc de Sorcellerie';
    const catalogue = catalogueDeTest({
      ...livreDe(fond),
      'trappings.json': fond['trappings.json'].map((objet) =>
        objet.id === composantId ? { ...objet, label: libelle } : objet),
      'spells.json': [...fond['spells.json'], sort],
      'domains.json': fond['domains.json'].map((domaine) =>
        domaine.id === modele.domain!.id ? { ...domaine, composant: { prixAuNi: true } } : domaine),
    });
    const ambiant = ouvrirLeBanc();
    banc.recomposer(catalogue);
    expect(catalogueDuProcessus()).toBe(ambiant.getState().catalogue);
    expect(entreeDe('spells', sort.id, catalogueDuProcessus())).toBeUndefined();
    expect(entreeDe('trappings', composantId, catalogueDuProcessus())!.label).not.toBe(libelle);
    const avant = { ...withBourseMoney(mage(), toMoney({ brass: 3 }), idsDeTest, catalogue), spells: [sort.id] };
    banc.setState({ party: [avant] });
    expect(toBrass(bourseOf(avant))).toBe(3);
    banc.getState().acheterLaComposante(avant.id, sort.id);
    const apres = banc.getState().party[0];
    expect(composants(apres)).toMatchObject([{ trappingId: composantId, label: libelle, sortLie: sort.id }]);
    expect(toBrass(bourseOf(avant)) - toBrass(bourseOf(apres))).toBe(3);
  });

  it('Sorcellerie : le NI en sous de cuivre', () => {
    const { avant, apres } = acheter('horreur-obsedante'); // NI 8
    expect(composants(apres).map((it) => it.sortLie)).toEqual(['horreur-obsedante']);
    expect(toBrass(bourseOf(avant)) - toBrass(bourseOf(apres))).toBe(8);
  });
});

describe('liaison par le joueur (arbitrage #4132 « Choisi à l’acquisition »)', () => {
  const erina = () => pretire(idsDeTest, 'erina-eberhauer');

  it('Erina reçoit ses composants à lier, et en lie un à un de ses Sorts', () => {
    const h = erina();
    expect(composants(h).length).toBeGreaterThan(0);
    expect(composants(h).every((it) => !it.sortLie)).toBe(true);
    banc.setState({ party: [h] });
    const uid = composants(h)[0].uid;
    banc.getState().designerLObjet(uid, 'envol');
    expect(composants(banc.getState().party[0]).find((it) => it.uid === uid)?.sortLie).toBe('envol');
  });

  it('la fiche offre chacun de ses Sorts qui prennent un composant, et plus rien une fois lié (LDB 46 l.116)', () => {
    const h = { ...erina(), spells: ['envol', 'lumiere', 'chute'] };
    banc.setState({ party: [h] });
    const uid = composants(h)[0].uid;
    const lier = () => gestesDeLObjet(banc.getState(), h.id, uid)!.lier;
    expect(lier()?.choix.map((c) => [c.libelle, c.geste])).toEqual(['envol', 'chute'].map((id) => [findSpellById(id)!.label, { verbe: 'designerLObjet', args: [uid, id] }]));
    banc.getState().designerLObjet(uid, 'chute');
    expect([composants(banc.getState().party[0]).find((it) => it.uid === uid)?.sortLie, lier()]).toEqual(['chute', null]);
  });

  it('refus : Sort introuvable, Sort inconnu, Sort sans composant, objet déjà lié', () => {
    const h = erina();
    const [a] = composants(h);
    expect(refusDeDesignation(h, a.uid, 'sort-inexistant')).toEqual({ motif: 'sortAbsent', id: 'sort-inexistant' });
    expect(refusDeDesignation(h, a.uid, SPELL)).toEqual({ motif: 'spellUnknown', qui: nomDe(h), sort: { id: SPELL } });
    expect(refusDeDesignation(h, a.uid, 'lumiere')).toEqual({ motif: 'componentArcaneOnly', sort: { id: 'lumiere' } });
    a.sortLie = 'envol';
    expect(refusDeDesignation(h, a.uid, 'chute')).toEqual({ motif: 'componentAlreadyBound', objet: dataLabel(a.label), sort: { id: 'envol' } });
    banc.setState({ party: [h] });
    banc.getState().designerLObjet(a.uid, 'chute');
    expect(banc.getState().refus?.raison, 'le geste dit le refus de son verdict')
      .toEqual({ motif: 'componentAlreadyBound', objet: 'Composant d’incantation', sort: { id: 'envol' } });
  });

  it('acheter un composant pour un héros ni au groupe ni en réserve : refusé, rien n’est payé', () => {
    banc.setState({ party: [erina()] });
    const avant = banc.getState().party;
    banc.getState().acheterLaComposante('heros-absent', SPELL);
    expect(banc.getState().party).toBe(avant);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'horsDesPlaces' });
  });
});

describe('liaison d’un PNJ au spawn : ses Sorts connus dans l’ordre, en cycle', () => {
  const sortsAComposant = (c: Combatant) => (c.spells ?? []).filter((id) => prendUnComposant(findSpellById(id)!));

  it('Boucher ogre (Niveau 3) : ses 10 composants de dotation liés en cycle', () => {
    const parcours = { carrieres: { 'boucher-ogre': 3 }, talentsDeCarriere: { 'boucher-ogre': [{ id: 'magie-des-arcanes', spec: 'gueule' }] } };
    const c = spawnEnemy({ ref: 'ogre', parcours }, 'e1', { x: 0, y: 0 }, sourceDeLaGraine, { spells: ['goutemort', 'bouf-crane', 'trollboyaux'] });
    const sorts = sortsAComposant(c);
    expect(sorts.length, `sorts connus : ${c.spells?.join(', ')}`).toBeGreaterThan(0);
    expect(composants(c).map((it) => it.sortLie)).toEqual(Array.from({ length: 10 }, (_, i) => sorts[i % sorts.length]));
  });

  it('Middenheim 31 l.139 : Kanker Flett apparaît avec ses composants et son équipement de fiche', () => {
    const decor = testScene();
    const scene = avecRencontres({ ...decor, entities: decor.entities.filter((e) => e.kind === 'heroStart') }, [{
      id: 'kanker', enemies: [{ creature: { id: 'kanker-flett' }, pos: { x: 16, y: 11 } }],
    }]);
    const [encounter] = scene.encounters;
    banc.setState({ party: [mage()] });
    banc.getState().lancerLaScene(scene);
    banc.getState().lancerLeCombat(encounter.id);
    const c = banc.getState().battle!.combatants.find((personnage) => personnage.id === encounter.members![0].entityId.id)!;
    expect(composants(c).map((it) => it.sortLie)).toEqual([
      'flot-de-corruption', 'malediction-de-douleur-paralysante', 'menace-rampante', 'infecte-benediction',
    ]);
    expect(c.items?.filter((it) => it.trappingId === 'bequille')).toHaveLength(2);
    expect(new Set(c.items?.map((it) => it.uid)).size).toBe(7);
    const epee = c.items?.find((it) => it.trappingId === 'arme-simple');
    expect(epee).toBeDefined();
    expect(c.weapons).toEqual([expect.objectContaining({ uid: epee?.uid, damage: expect.objectContaining({ flat: 7 }) })]);
  });
});

describe('lanceur ogre sans ingrédient (ADE II 13 l.13)', () => {
  function ogre(...items: ReturnType<typeof objetDeTest>[]): Combatant {
    const o = createHero({ idNeuf: idsDeTest, speciesId: 'ogres', careerId: 'boucher-ogre', label: 'Ogre', seed: 5 });
    poserLInventaire(o, [...(o.items ?? []).filter((it) => !itemCapability(it, 'isRations') && !itemCapability(it, 'isSpellComponent')), ...items]);
    banc.setState({ party: [o] });
    return o;
  }
  const perte = (c: Combatant, spellId: string): number => {
    const avant = c.wounds.current;
    applyCast(banc.getState, banc.setState, PASSE, c, [c], findSpellById(spellId)!, reussite, false);
    return avant - c.wounds.current;
  };

  it('perd 1 Blessure par NI du Sort lancé, dite par son fait à la source du Trait qui l’affame', () => {
    const o = ogre();
    const depuis = banc.getState().journal.length;
    expect(perte(o, 'armure-aethyrique')).toBe(2);
    const faim = traitALaCapacite(o.traits, 'castingHunger', banc.getState().catalogue);
    expect(faim?.kind, 'le Trait porteur de la Faim').toBe('trait');
    expect(banc.getState().journal.slice(depuis).filter((e) => e.sorte === 'fait' && e.fait.genre === 'blessures'))
      .toMatchObject([{ sorte: 'fait', fait: { genre: 'blessures', cible: o.id, valeur: -2 }, source: { entite: faim } }]);
  });

  it('le composant lié au Sort l’en dispense', () => {
    expect(perte(ogre(lie('armure-aethyrique')), 'armure-aethyrique')).toBe(0);
  });

  it('le composant d’un autre Sort ne l’en dispense pas', () => {
    expect(perte(ogre(lie(SPELL)), 'armure-aethyrique')).toBe(2);
  });

  it('des Vivres sur lui l’en dispensent (arbitrage #4132 « la viande ordinaire suffit »)', () => {
    expect(perte(ogre(objetDeTest('ration')), 'armure-aethyrique')).toBe(0);
  });

  it('un lanceur non ogre ne perd rien', () => {
    const m = mage();
    banc.setState({ party: [m] });
    expect(perte(m, 'armure-aethyrique')).toBe(0);
  });

  it('la Magie mineure ne coûte rien', () => {
    expect(perte(ogre(), 'lumiere')).toBe(0);
  });

  it('une Focalisation ne coûte rien', () => {
    const o = ogre();
    o.focus = { spell: 'armure-aethyrique', dr: 2 };
    const avant = o.wounds.current;
    applyFocusInterruption(banc.getState, banc.setState, o);
    expect(o.wounds.current).toBe(avant);
  });
});
