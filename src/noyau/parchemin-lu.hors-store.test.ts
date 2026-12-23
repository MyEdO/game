/** Le parchemin de sort lu en jeu : son Test, sa destruction, ses Expositions. ADE II 04 l.418-424 ; VDM 12 l.61-69 ;
 *  LDB 09 l.312 ; LDB 10 l.650 ; MyEdO/game#741 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { DOMAINE_B, SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import { nomDe } from '../engine/nom';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './combatEffects';
import type { BattleState } from './etat';
import { emplacementsRapides } from './emplacementsRapides';
import { fenetreDIncantation } from './fenetreDIncantation';
import { gestesDeLObjet } from './gestesDeLObjet';
import { emptyScene } from './monde/scene';
import { sourceDeLaGraine } from './rollSeam';
import { spawnEnemy } from './monde/spawn';
import { materialiserLaBarre } from './dispositionConsole';
import { objetDuNarratif } from './monde/resolveursDuNarratif';

const LIVRE = { book: 'livre-de-base', page: 1 } as const;
const PARCHEMIN = 'parchemin-de-test';
const LIT = 'talent-de-lecture-de-test';
const NOIR = { ...DOMAINE_B, id: 'domaine-noir-de-test' };
/** Un Sort que son lanceur ne vise pas à distance : soi, ou qui l'on touche. NI 4, hors d'atteinte des lectures d'épreuve. */
const sort = (id: string, portee: 'self' | 'touch', domaine?: string) => ({
  ...SORT_COMMUN, id, label: `Sort ${id}`, cn: 4, range: { kind: portee }, target: portee === 'self' ? { kind: 'self' } : { kind: 'count', n: 1 },
  effects: { kind: 'sequence', etapes: [] }, ...(domaine ? { commun: undefined, domainId: { id: domaine } } : {}),
}) as never;
const SORT = 'sort-sur-soi-de-test';
const DU_TOUCHER = 'sort-du-toucher-de-test';
const SORT_NOIR = 'sort-noir-de-test';
const PROJECTILE = 'projectile-de-test';
const CAT = catalogueAvec({
  'domains.json': [NOIR],
  'talents.json': [{ id: LIT, type: 'talents', label: 'Lecture de test', max: 1, desc: 'Talent de test.', source: LIVRE }] as never,
  'spells.json': [sort(SORT, 'self'), sort(DU_TOUCHER, 'touch'), sort(SORT_NOIR, 'self', NOIR.id), { ...SORT_COMMUN, id: PROJECTILE, label: 'Projectile de test', cn: 4 }],
  'trappings.json': [{
    id: PARCHEMIN, type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Parchemin de test', categorie: 'trapping', subType: null,
    specsSource: 'sorts', qualities: [], source: LIVRE,
    lecture: {
      talent: { id: LIT }, langue: 'magick', difficulte: 'intermediaire', difficulteDesAutresLangues: 'difficile',
      effets: { kind: 'si', condition: { kind: 'domaineDeLObjet', parmi: [NOIR.id] }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', level: 'moderee' }] } } },
    } as never,
  }],
});
/** La langue que tout Personnage parle (LDB 09 l.312). */
const DE_TOUS = entreeDe('skills', 'langue', CAT)!.specsDeBase![0];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); banc.getState().ensemencerLeTirage(21); });

const parchemin = (spec: string, langue?: string): ItemInstance => ({ ...itemFromTrappingById(PARCHEMIN, idsDeTest, undefined, undefined, CAT)!, spec, ...(langue ? { langue } : {}) });

/** Un héros d'Intelligence 30 qui lit, sans Talent de lanceur, porteur de `item`. */
function lecteur(item: ItemInstance, { lit = true, magick = 60, id = 'lecteur' } = {}): Combatant {
  return combattantDeTest({
    id, label: id, kind: 'heros', talents: lit ? [{ talentId: LIT, times: 1 }] : [], items: [item],
    skills: magick ? [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: magick }] : [],
  });
}
const heros = (id: string) => banc.getState().party.find((h) => h.id === id)!;
const porte = (h: Combatant, uid: string) => (heros(h.id).items ?? []).some((i) => i.uid === uid);

/** `h` lit `item` sur lui-même hors combat, au dé `de`. */
function lire(h: Combatant, item: ItemInstance, de: number) {
  banc.setState({ party: [h] });
  banc.getState().incanterLeSort(h.id, item.spec!, h.id, item.uid);
  banc.getState().jetLancer('incantation');
  banc.getState().jetImposerLeResultat('incantation', de);
  const res = banc.getState().pendingCast!.result!;
  const fenetre = fenetreDIncantation(banc.getState())!;
  banc.getState().jetValider('incantation');
  return { res, fenetre };
}
const expositions = () => {
  const { pendingCorruption, corruptionQueue } = banc.getState();
  return [...(pendingCorruption ? [pendingCorruption] : []), ...corruptionQueue].map((p) => p.level);
};

describe('lire un parchemin', () => {
  it('réussi, lance le Sort sans que son NI compte et détruit le parchemin (ADE II 04 l.422)', () => {
    const p = parchemin(SORT);
    const h = lecteur(p, { magick: 10 });
    const { res, fenetre } = lire(h, p, 6);
    expect(res).toMatchObject({ cast: true });
    expect(fenetre.ni, 'aucun NI exigé').toBeNull();
    expect(porte(h, p.uid)).toBe(false);
    expect(expositions(), 'un Sort d’Arcane commun n’expose pas').toEqual([]);
  });
  it('raté, ne lance rien et garde le parchemin (ADE II 04 l.422)', () => {
    const p = parchemin(SORT);
    const h = lecteur(p, { magick: 1 });
    expect(lire(h, p, 98).res.cast).toBe(false);
    expect(porte(h, p.uid)).toBe(true);
  });
  it('expose à la Corruption selon le Domaine, une fois le Sort lancé seulement (ADE II 04 l.418)', () => {
    const rate = parchemin(SORT_NOIR);
    lire(lecteur(rate), rate, 98);
    expect(expositions()).toEqual([]);
    const reussi = parchemin(SORT_NOIR);
    lire(lecteur(reussi), reussi, 6);
    expect(expositions()).toEqual(['moderee']);
  });
  it('n’use d’aucun composant du lecteur : le Sort compte comme lancé avec (ADE II 04 l.424)', () => {
    const p = parchemin(SORT);
    const h = lecteur(p);
    const composant = objetDeTest('composant-d-incantation', { uid: 'composant', sortLie: SORT });
    h.items!.push(composant);
    lire(h, p, 6);
    expect(heros(h.id).items!.map((i) => i.uid)).toEqual(['composant']);
  });
});

describe('la langue du parchemin (ADE II 04 l.420 ; VDM 12 l.63-65)', () => {
  it('en Magick, Test Intermédiaire ; dans une autre langue, Difficile, et tout Personnage parle reikspiel', () => {
    const enMagick = parchemin(SORT);
    expect(lire(lecteur(enMagick), enMagick, 6).fenetre.ligne!.difficulty).toBe('intermediaire');
    const enReikspiel = parchemin(SORT, DE_TOUS);
    const h = lecteur(enReikspiel, { magick: 0 });
    const { fenetre } = lire(h, enReikspiel, 98);
    expect(fenetre.ligne).toMatchObject({ difficulty: 'difficile', base: h.characteristics.intelligence });
  });
  it('refuse qui n’en parle pas la langue, et qui ne lit pas (LDB 10 l.650)', () => {
    const p = parchemin(SORT);
    const offre = (h: Combatant) => { banc.setState({ party: [h] }); return gestesDeLObjet(banc.getState(), h.id, p.uid)!.lire!; };
    expect(offre(lecteur(p, { magick: 0 }))).toMatchObject({ refus: { motif: 'nonTentable' }, choix: [] });
    const illettre = lecteur(p, { lit: false });
    expect(offre(illettre)).toEqual({ refus: { motif: 'talentManquant', qui: nomDe(illettre), talent: { id: LIT } }, choix: [] });
    banc.getState().incanterLeSort(illettre.id, SORT, illettre.id, p.uid);
    expect(banc.getState().pendingCast).toBeNull();
  });
});

describe('le geste « lire »', () => {
  it('à la fiche : une cible par membre du groupe, aucune sans Sort écrit', () => {
    const p = parchemin(DU_TOUCHER);
    const h = lecteur(p);
    const ami = combattantDeTest({ id: 'ami', kind: 'heros' });
    banc.setState({ party: [h, ami] });
    expect(gestesDeLObjet(banc.getState(), h.id, p.uid)!.lire).toEqual({
      refus: null,
      choix: [h, ami].map((cible) => ({ cible, libelle: nomDe(cible), geste: { verbe: 'incanterLeSort', args: [h.id, DU_TOUCHER, cible.id, p.uid] } })),
    });
    const vierge = { ...p, uid: 'vierge', spec: undefined };
    banc.setState({ party: [{ ...h, items: [p, vierge] }] });
    expect(gestesDeLObjet(banc.getState(), h.id, 'vierge')!.lire, 'un parchemin sans Sort ne se lit pas').toBeNull();
    expect(gestesDeLObjet(banc.getState(), h.id, p.uid)!.utiliser, 'il se lit, il ne se boit pas').toBeNull();
  });

  /** `h` à son tour, face à un ennemi à deux cases. */
  function auCombat(h: Combatant) {
    h.pos = { x: 5, y: 5 };
    const e = spawnEnemy({ ref: 'humain' }, 'e', { x: 7, y: 5 }, sourceDeLaGraine);
    e.skills = [];
    const order = [h.id, e.id];
    const battle: BattleState = {
      combatants: [h, e], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
    };
    banc.setState({ mode: 'battle', scene: emptyScene('s', 20, 20) as never, battle, party: [h], net: { ...banc.getState().net, gmSeat: 0 } });
    return e;
  }
  it('en combat : sa case vise, le clic lance, la réussite prend l’Action et le parchemin', () => {
    const p = parchemin(PROJECTILE);
    const h = lecteur(p);
    const e = auCombat(h);
    banc.jouerLaCase('lecture-de-parchemin', { spellId: PROJECTILE, itemUid: p.uid });
    expect(banc.getState().battle).toMatchObject({ action: 'incantation', selectedSpellId: PROJECTILE, selectedSupportUid: p.uid });
    banc.actions.cliquerLeCombattant(e.id);
    expect(banc.getState().pendingCast).toMatchObject({ targetId: e.id, support: { uid: p.uid, langue: 'magick' } });
    banc.getState().jetLancer('incantation');
    banc.getState().jetImposerLeResultat('incantation', 6);
    banc.getState().jetValider('incantation');
    expect(banc.getState().battle!.combatants.find((c) => c.id === h.id)!.items!.some((i) => i.uid === p.uid)).toBe(false);
  });
  it('le re-clic de sa case la désarme', () => {
    const p = parchemin(PROJECTILE);
    auCombat(lecteur(p));
    banc.jouerLaCase('lecture-de-parchemin', { spellId: PROJECTILE, itemUid: p.uid });
    banc.jouerLaCase('lecture-de-parchemin', { spellId: PROJECTILE, itemUid: p.uid });
    expect(banc.getState().battle).toMatchObject({ action: null, selectedSpellId: null });
    expect(banc.getState().battle!.selectedSupportUid).toBeUndefined();
  });
  it('à la barre : une case par modèle, au nom du parchemin et de son Sort', () => {
    const p = parchemin(PROJECTILE);
    const h = lecteur(p);
    h.items!.push(parchemin(PROJECTILE), parchemin(SORT));
    const garni = materialiserLaBarre(h, objetDuNarratif(null, banc.getState().catalogue));
    auCombat(garni);
    const cases = emplacementsRapides(banc.getState(), garni).filter((x) => x?.entree.actionId === 'lecture-de-parchemin');
    expect(cases.map((x) => x!.sort)).toEqual([PROJECTILE, SORT]);
    expect(cases[0]).toMatchObject({ refus: null, armee: false, geste: { verbe: 'incanterLeSort', args: [h.id, PROJECTILE, h.id, p.uid] } });
    expect(cases[0]!.label).not.toBe(cases[1]!.label);
  });
});

describe('le parchemin qu’une scène donne', () => {
  it('porte son Sort et sa langue', () => {
    const h = combattantDeTest({ id: 'donataire', kind: 'heros' });
    banc.setState({ party: [h] });
    applyEffects(banc.getState, banc.setState, [{ type: 'giveTrapping', objet: { id: PARCHEMIN, spec: SORT }, langue: DE_TOUS, heroId: h.id }] as never);
    expect(heros(h.id).items).toContainEqual(expect.objectContaining({ trappingId: PARCHEMIN, spec: SORT, langue: DE_TOUS }));
  });
});
