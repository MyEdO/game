/**
 * #4208 — option « Armure, règles rapides » (LDB 63 l.93-101) : les possessions se convertissent aux coutures du
 * noyau (`patchDeLaRemise`, `ecrireLesPorteurs`, `patchDeLEquipement`, `fixerLeGroupe`, `assemblerLeHeros`, `recruterLeHeros`, spawn).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { pretire } from '../data/pregens';
import { giveTrappingSchema } from '../data/schemas/defs-scenes/variantesDEffet';
import type { Possession } from '../engine/possession';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc, partieDuBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { draineEtapes } from './cascade.testkit';
import { PRETIRE_DE_TEST, poserLesPretires } from './creation/pretireDeTest.testkit';
import { fichesDeLaCourse } from './monde/combatants';
import { spawnEnemy } from './monde/spawn';
import { ouvrirLaPoursuite } from './pursuitFlow';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composerLeJeu } from '../hote/catalogue';
import { reglerUneRegleDeLaPartie } from '../hote/reglesMaison';
import { sourceDeLaGraine } from './rollSeam';

const REGLE = 'armure-regles-rapides';
afterEach(() => retablirLaPartie(REGLE));

const objet = (id: string, equipped = true): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, equipped });
const heros = (id: string, items: ItemInstance[] = []): Combatant =>
  ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 1, id }), items, progression: '5e' });
const mule = (items: ItemInstance[]): Possession =>
  ({ uid: 'mule', ownerId: 'a', nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items });
const armures = (items: readonly ItemInstance[] | undefined) => (items ?? []).filter((i) => i.kind === 'armor').map((i) => i.trappingId);
const herosDe = (banc: Banc, id: string) => banc.getState().party.find((h) => h.id === id)!;

describe('les possessions se convertissent aux coutures du noyau', () => {
  it('un plastron donné devient une armure lourde (`patchDeLaRemise`)', () => {
    const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { [REGLE]: true } }) });
    banc.setState({ party: [heros('a')] });
    applyEffects(() => banc.getState(), banc.setState, [jugerSousCatalogue(catalogueDuProcessus(), () => giveTrappingSchema.parse({ type: 'giveTrapping', objet: { id: 'plastron' }, heroId: 'a' }))]);
    expect(armures(herosDe(banc, 'a').items)).toEqual(['armure-lourde']);
  });

  it('un heaume repris à sa mule par qui porte une armure lourde s’y fond et coche heaume et plastron (`ecrireLesPorteurs`)', () => {
    const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { [REGLE]: true } }) });
    const heaume = objet('heaume', false);
    banc.setState({ party: [heros('a', [objet('armure-lourde')])], possessions: [mule([heaume])] });
    banc.getState().transmettreLObjet(heaume.uid, 'a');
    const a = herosDe(banc, 'a');
    expect(armures(a.items)).toEqual(['armure-lourde']);
    expect(a.casesDeCarriere?.soldat?.[1]?.dotations).toEqual(['heaume', 'plastron']);
  });

  it('un heaume qu’un compagnon transmet, fait pour lui, ne se fond pas dans l’armure du receveur (ADE3 22 l.11)', () => {
    const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { [REGLE]: true } }) });
    const heaume = objet('heaume', false);
    banc.setState({ party: [heros('a', [objet('armure-lourde')]), heros('b', [heaume])] });
    banc.getState().transmettreLObjet(heaume.uid, 'a');
    expect(herosDe(banc, 'a').items!.filter((i) => i.kind === 'armor').map((i) => [i.trappingId, i.equipped, i.mesures?.pour?.id]))
      .toEqual([['armure-lourde', true, undefined], ['armure-lourde', false, 'b']]);
  });

  it('une armure prêtée puis rendue sans que personne l’ait essayée fond de nouveau avec les pièces de son porteur (ADE3 22 l.11)', () => {
    const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { [REGLE]: true } }) });
    const [armure, heaume] = [objet('armure-lourde', false), objet('heaume', false)];
    banc.setState({ party: [heros('a'), heros('b', [armure])], possessions: [{ ...mule([heaume]), ownerId: 'b' }] });
    banc.getState().transmettreLObjet(armure.uid, 'a');
    expect(herosDe(banc, 'a').items!.map((i) => i.mesures)).toEqual([{ pour: { id: 'b', taille: 'moyenne' }, essais: {} }]);
    banc.getState().transmettreLObjet(armure.uid, 'b');
    banc.getState().transmettreLObjet(heaume.uid, 'b');
    expect(herosDe(banc, 'b').items!.map((i) => [i.trappingId, i.uid, i.mesures])).toEqual([['armure-lourde', armure.uid, undefined]]);
  });

  it('un heaume transmis à une possession devient une armure lourde (`ecrireLesPorteurs`)', () => {
    const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { [REGLE]: true } }) });
    const heaume = objet('heaume', false);
    banc.setState({ party: [heros('a', [heaume])], possessions: [mule([])] });
    banc.getState().transmettreLObjet(heaume.uid, 'mule');
    expect(armures(banc.getState().possessions[0].items)).toEqual(['armure-lourde']);
  });

  it('la bascule convertit le groupe et les possessions, et désactiver ne rend pas les pièces (`patchDeLEquipement`)', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ party: [heros('a', [objet('heaume'), objet('plastron')])], possessions: [mule([objet('cotte-de-mailles', false)])] });
    const regles = () => banc.getState().catalogue.composition.regles;
    reglerUneRegleDeLaPartie(partieDuBanc(banc), REGLE, true);
    expect(regles()).toEqual({ [REGLE]: true });
    expect(armures(herosDe(banc, 'a').items)).toEqual(['armure-lourde']);
    expect(herosDe(banc, 'a').armour.tete).toBe(3);
    expect(armures(banc.getState().possessions[0].items)).toEqual(['armure-moyenne']);
    reglerUneRegleDeLaPartie(partieDuBanc(banc), REGLE);
    expect(regles()).toEqual({});
    expect(armures(herosDe(banc, 'a').items)).toEqual(['armure-lourde']);
  });

  it('la bascule convertit l’adversaire que la poursuite en cours héberge (`fichesDeLaCourse`)', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ party: [heros('a')] });
    ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards: [{ id: 'a' }], poursuivants: [{ id: 'x' }], fiches: [heros('x', [objet('heaume'), objet('plastron')])], distance: 5 });
    reglerUneRegleDeLaPartie(partieDuBanc(banc), REGLE, true);
    expect(fichesDeLaCourse(banc.getState()).map((f) => armures(f.items))).toEqual([['armure-lourde']]);
  });

  it('le chargement convertit le groupe et les possessions', () => {
    const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { [REGLE]: true } }), etat: { party: [heros('a', [objet('heaume')])], possessions: [mule([objet('veste-de-cuir', false)])] } });
    expect(armures(herosDe(banc, 'a').items)).toEqual(['armure-lourde']);
    expect(armures(banc.getState().possessions[0].items)).toEqual(['armure-legere']);
  });

  it('le groupe fixé au lancement naît converti (`fixerLeGroupe`)', () => {
    const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { [REGLE]: true } }) });
    banc.getState().fixerLeGroupe([heros('a', [objet('heaume'), objet('brassards')])]);
    expect(armures(herosDe(banc, 'a').items)).toEqual(['armure-lourde']);
  });

  it('un prétiré naît converti et fondu (`heroDeFiche`, `assemblerLeHeros`)', () => {
    reglerLaPartie(REGLE, true);
    const sigrid = pretire(idsDeTest, 'sigrid-sommerfeld');
    expect(armures(sigrid.items).sort()).toEqual(['armure-legere', 'armure-lourde', 'armure-moyenne']);
    expect(sigrid.armour.corps).toBe(5);
  });

  it('un prétiré engagé fond ses possessions tirées aux dés (`recruterLeHeros`)', () => {
    reglerLaPartie(REGLE, true);
    poserLesPretires([{ ...PRETIRE_DE_TEST, trappings: [{ id: 'veste-de-cuir' }, { id: 'calotte-de-cuir', count: { roll: { n: 1, sides: 10 } } }] }]);
    const { getState } = ouvrirLeBanc({ catalogue: catalogueDuProcessus() });
    getState().recruterLeHeros({ pretire: 'pretire-de-test' });
    draineEtapes(getState, 20);
    const [hero] = getState().party;
    expect(armures(hero.items)).toEqual(['armure-legere']);
    expect(hero.armour.tete).toBe(1);
  });

  it('un PNJ apparaît converti et fondu (`spawnEnemy`)', () => {
    reglerLaPartie(REGLE, true);
    const pnj = spawnEnemy({ ref: 'troll-des-rivieres' }, 'troll', undefined, sourceDeLaGraine, { inventaire: { heaume: true, plastron: true } });
    expect(armures(pnj.items)).toEqual(['armure-lourde']);
  });
});
