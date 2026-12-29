/**
 * La matière qu'un artisan emploie à un ouvrage (MyEdO/game#738) : la trempe au sang de dragon, les écailles de léviathan
 * et une matière de fixture ; ce que laisse un composant pris sur une dépouille. ZI 48 l.13-23, l.45-67, l.103, ZI 49 l.47
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { prixListeDeLObjet } from '../engine/items/inventaire';
import { toBrass } from '../engine/money';
import { encDeLObjet, isUnbreakable, qualityIndice } from '../engine/qualities/dispatch';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { reglageDuChoixDeFenetre, refusDuChoix } from './choixDeFenetre';
import {
  depecer,
  outiller,
  piecesDe,
  pratiquer,
  tirerSansEffet,
  ouvrageDe,
  approcherLesOuvrages,
  expertDeTest,
  issueDActivite,
  idDeLActivite,
} from './interlude.testkit';

const ARTISANAT = 'craft';
const TREMPE = 'trempe-au-sang-de-dragon';
const ECAILLES = 'ecailles-de-leviathan';

function armurier(): Combatant {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 738 }), { gold: 5000, silver: 0, brass: 0 }, idsDeTest);
  const appris = (id: string, spec: string, characteristic: 'intelligence' | 'dexterite') => ({ id, spec, characteristic, advances: 129 - h.characteristics[characteristic] });
  return outiller({
    ...h, id: 'A', expertConnu: expertDeTest(), items: (h.items ?? []).filter((i) => i.kind !== 'armor'),
    skills: [...h.skills.filter((s) => s.id !== 'metier' && s.id !== 'savoir'), appris('savoir', 'magie', 'intelligence'), appris('savoir', 'betes-sauvages', 'intelligence'), appris('metier', 'armurier', 'dexterite')],
    talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }],
  });
}
function interludeApres(butin: readonly string[], catalogue?: Catalogue): Banc {
  const banc = ouvrirLeBanc({ graine: 738, desFixes: false, etat: { party: [armurier()] }, ...(catalogue ? { catalogue } : {}) });
  for (const creature of butin) depecer(banc, creature, 'A');
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const heros = (banc: Banc): Combatant => banc.getState().party[0];
const bourse = (banc: Banc): number => toBrass(bourseOf(heros(banc)));
const unites = (banc: Banc): number => piecesDe(banc.getState, 'A').reduce((n, p) => n + (p.qty ?? 1), 0);
const engager = (banc: Banc, ouvrage: string, ...qualites: string[]) => pratiquer(banc.getState, 'A', ARTISANAT, { ouvrage, qualites });
/** Ce que l'ouvrage engagé offre encore. */
function offertes(banc: Banc, ouvrage: string): string[] {
  banc.actions.fenetreChoisir('interlude', 'activite', ARTISANAT, 'A');
  banc.actions.fenetreChoisir('interlude', 'ouvrage', ouvrage, 'A');
  return reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ajouterLaQualite', 'A').valeurs!.map((v) => String(v.valeur));
}
/** L'objet né de l'ouvrage engagé, achevé d'un dernier Test. */
function achever(banc: Banc, ouvrage: string) {
  approcherLesOuvrages(banc);
  pratiquer(banc.getState, 'A', ARTISANAT);
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }));
  banc.actions.jetValider('cascade');
  return heros(banc).items!.filter((i) => i.trappingId === ouvrage).slice(-1)[0]!;
}

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('la trempe au sang de dragon (ZI 48 l.57-67, l.103)', () => {
  it('s’offre à une arme de corps à corps en métal, ni à un bâton, ni à un arc, ni à une armure', () => {
    const banc = interludeApres([]);
    expect(['arme-simple', 'baton-de-combat', 'arc', 'plastron'].map((o) => offertes(banc, o).includes(TREMPE))).toEqual([true, false, false, false]);
  });

  it('une unité de sang et 20 CO par point d’Encombrement, l’Atout Solide, et aucun DR de plus', () => {
    const sans = interludeApres(['dragon-de-la-foret']);
    const avec = interludeApres(['dragon-de-la-foret']);
    const [b0, b1, u] = [bourse(sans), bourse(avec), unites(avec)];
    engager(sans, 'arme-simple');
    engager(avec, 'arme-simple', TREMPE);
    expect(ouvrageDe(heros(avec))!.cible).toBe(ouvrageDe(heros(sans))!.cible);
    expect([(b1 - bourse(avec)) - (b0 - bourse(sans)), u - unites(avec)]).toEqual([(20 * 240) / 4, 1]);
    const epee = achever(avec, 'arme-simple');
    const nue = achever(sans, 'arme-simple');
    expect([qualityIndice(epee, 'solide'), qualityIndice(nue, 'solide')]).toEqual([1, undefined]);
    const cat = avec.getState().catalogue;
    const prix = (i: typeof epee) => prixListeDeLObjet(i, entreeDe('trappings', 'arme-simple', cat), cat);
    expect(prix(epee) - prix(nue)).toBe(20 * 240);
  });

  it('sans assez de sang de dragon, l’ouvrage ne s’engage pas', () => {
    const banc = interludeApres(['griffon']);
    engager(banc, 'zweihander', TREMPE);
    const { motif, unites: n } = refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, 'A') as { motif: string; unites: number };
    expect([motif, n, ouvrageDe(heros(banc))]).toEqual(['composantManquant', entreeDe('trappings', 'zweihander', banc.getState().catalogue)!.enc, undefined]);
  });

  it('changer d’ouvrage la retire du brouillon', () => {
    const banc = interludeApres([]);
    offertes(banc, 'arme-simple');
    banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', TREMPE, 'A');
    banc.actions.fenetreChoisir('interlude', 'ouvrage', 'plastron', 'A');
    expect(heros(banc) && banc.getState().interlude!.perHero.A.composition!.atouts).toEqual([]);
  });
});

describe('les plates du léviathan (ZI 48 l.13-23)', () => {
  it('s’offrent aux seules pièces de plates', () => {
    const banc = interludeApres([]);
    expect(['plastron', 'heaume', 'cotte-de-mailles', 'arme-simple'].map((o) => offertes(banc, o).includes(ECAILLES))).toEqual([true, true, false, false]);
  });
  it.each(['il-potente-granchio', 'leviathan-noir'])('une unité de %s par point d’Encombrement de la pièce, qui pèse un point de moins', (creature) => {
    const banc = interludeApres([creature]);
    const avant = unites(banc);
    engager(banc, 'plastron', ECAILLES);
    expect(avant - unites(banc)).toBe(2);
    expect(encDeLObjet(achever(banc, 'plastron'), banc.getState().catalogue)).toBe(2);
  });
});

describe('une matière de fixture', () => {
  const catalogue = catalogueAvec({ 'qualities.json': [{
    id: 'plumes-de-fixture', type: 'qualities', label: 'Plumes', polarite: 'atout', subType: null, source: { book: 'zoo-imperial', page: 1 },
    capabilities: { paDelta: 1 }, matiere: { groupes: ['mailles'], creatures: ['griffon'], prixParEnc: { gold: 1, silver: 0, brass: 0 } },
  }] } as never, catalogueDuProcessus().composition); // ids de fixture hors de l'index des ids
  it('s’offre, se paie et agit comme celles du livre', () => {
    const banc = interludeApres(['griffon'], catalogue);
    expect([offertes(banc, 'cotte-de-mailles').includes('plumes-de-fixture'), offertes(banc, 'plastron').includes('plumes-de-fixture')]).toEqual([true, false]);
    const avant = unites(banc);
    engager(banc, 'cotte-de-mailles', 'plumes-de-fixture');
    expect(avant - unites(banc)).toBe(entreeDe('trappings', 'cotte-de-mailles', catalogue)!.enc);
  });
});

describe('un composant pris de force (ZI 48 l.45-53, ZI 49 l.47)', () => {
  /** Les Qualités de `ouvrage`, fait des pièces de `creature` récoltées, ou reçues autrement. */
  function qualites(ouvrage: string, creature: string, recoltee: boolean): string[] {
    const banc = interludeApres([creature]);
    if (!recoltee) banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: h.items!.map((i) => { const { recolte: _, ...reste } = i; return reste; }) })) }));
    engager(banc, ouvrage);
    return achever(banc, ouvrage).qualities.map((q) => q.id);
  }
  it('la lame à poignée en bois de cerf ne se brise pas (ZI 48 l.45)', () => {
    const cat = catalogueDuProcessus();
    expect(['lame-a-poignee-en-bois-de-cerf', 'arme-simple'].map((id) => isUnbreakable(itemFromTrappingById(id, idsDeTest)!, cat))).toEqual([true, false]);
  });
  it('la ramure d’un cerf tué marque la lame, une mue non', () => {
    expect([true, false].map((r) => qualites('lame-a-poignee-en-bois-de-cerf', 'grand-cerf', r).includes('ramure-prise-de-force'))).toEqual([true, false]);
  });
});
