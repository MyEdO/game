/** Ce qu'un phénomène arcanique du lieu fait à qui s'y tient, à l'heure et en passif, et les signes de corruption qu'un Sorcier y cherche.
 *  VDM 92 l.17 ; VDM 09 l.88 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import type { MagicEnvironment } from '../engine/magicEnvironment';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { pionsRetirables, poserLEtat } from '../engine/poseDesEtats';
import { walkFlow } from '../engine/flowCore';
import { MINUTES_PER_DAY } from '../engine/clock';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { offresDesHeros } from './interactionsDExploration';
import { emptyScene } from './monde/sceneNeuve';

const REGLE = 'magie-vdm-environnementale';
const ouvert = catalogueDuBanc({ [REGLE]: true }), ferme = catalogueDuBanc({ [REGLE]: false });
const VAL = ouvert['arcane-phenomena.json'].phenomena.find((p) => p.effects)!;
/** L'offre d'un Talent qui lit la Saturation du lieu. */
const [CHERCHEUR, OFFRE] = collectionDuCatalogue('talents', ouvert).flatMap((t) => (t.offres ?? []).filter((o) => {
  let lit = false;
  walkFlow(o.flow, (n) => { lit ||= n.kind === 'si' && n.condition.kind === 'phenomene'; return undefined; });
  return lit;
}).map((o) => [t, o] as const))[0];

/** Un héros du groupe entre dans un lieu à la magie `magie`, voisin d'une plaine. */
function entrer(magie: MagicEnvironment, catalogue = ouvert, champs: Parameters<typeof combattantDeTest>[0] = {}): Banc {
  const scene = (id: string, m?: MagicEnvironment) => ({ ...emptyScene(id, 10, 10), id, label: id, entities: [{ id: `depart-${id}`, kind: 'heroStart', pos: { x: 5, y: 5 } }], ...(m && { magie: m }) });
  const banc = ouvrirLeBanc({ desFixes: true, catalogue, etat: { party: [combattantDeTest({ id: 'visiteur', camp: 'groupe', ...champs })] } });
  banc.getState().chargerLeProjet({ scenes: [scene('lieu', magie), scene('plaine')], entryId: 'lieu', projet: null } as never);
  return banc;
}
const heros = (banc: Banc) => banc.getState().party[0];
const extenue = (banc: Banc) => stacks(heros(banc), 'extenue');
/** Laisse passer `minutes`, chaque Test au d100 `d100` ; rend le nombre d'États *Exténué*. */
function attendre(banc: Banc, minutes: number, d100: number): number {
  banc.getState().avancerLHorloge(minutes);
  draineEtapes(banc.getState, 200, () => d100);
  return extenue(banc);
}

describe('un phénomène du lieu agit à l’heure sur chaque héros qui s’y tient (VDM 92 l.17)', () => {
  const lieu = { phenomena: [{ id: VAL.id }] };

  it('chaque heure passée, un Test de Force Mentale ; raté, *Exténué*', () => {
    const banc = entrer(lieu);
    expect([attendre(banc, 59, 99), attendre(banc, 1, 99), attendre(banc, 60, 1), attendre(banc, 60, 99)]).toEqual([0, 1, 1, 2]);
  });

  it('rien hors du lieu, et l’heure s’y compte à nouveau au retour', () => {
    const banc = entrer(lieu);
    attendre(banc, 40, 99);
    banc.getState().quitterLaScene('plaine');
    expect(attendre(banc, 180, 99)).toBe(0);
    banc.getState().quitterLaScene('lieu');
    expect([attendre(banc, 59, 99), attendre(banc, 1, 99)]).toEqual([0, 1]);
  });

  it('un héros de la réserve, qui n’y est pas, ne le subit pas', () => {
    const banc = entrer(lieu), absent = combattantDeTest({ id: 'absent', camp: 'groupe' });
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, reserve: [{ heros: absent }] } : c)) }) as never);
    attendre(banc, 60, 99);
    const enReserve = banc.getState().compagnies.flatMap((c) => c.reserve).find((m) => m.heros.id === 'absent')!.heros;
    expect([extenue(banc), stacks(enReserve, 'extenue')]).toEqual([1, 0]);
  });

  it('rien quand sa règle est fermée', () => {
    expect(attendre(entrer(lieu, ferme), 180, 99)).toBe(0);
  });

  it('le repos n’y retire pas l’État, la Détermination si ; dehors, le repos le retire', () => {
    const banc = entrer(lieu);
    attendre(banc, 60, 99);
    const retirables = (parLeRepos: boolean) => pionsRetirables(heros(banc), 'extenue', false, ouvert, parLeRepos);
    expect([retirables(true), retirables(false)]).toEqual([0, 1]);
    banc.getState().quitterLaScene('plaine');
    expect(retirables(true)).toBe(1);
  });

  it('un lieu sans ce phénomène laisse le repos agir', () => {
    const banc = entrer({ phenomena: [] });
    poserLEtat(heros(banc), 'extenue', 1, ouvert);
    expect(pionsRetirables(heros(banc), 'extenue', false, ouvert, true)).toBe(1);
  });
});

describe('un Sorcier cherche les signes d’une corruption arcanique (VDM 09 l.88)', () => {
  const id = `talents:${CHERCHEUR.id}:${OFFRE.id}`;
  const sorcier = { talents: [{ talentId: CHERCHEUR.id, times: 1 }] };
  const offert = (banc: Banc) => offresDesHeros(banc.getState()).some((o) => o.actionId === id);
  /** Ce que le Test au d100 `d100` dit du lieu au palier `saturationLevelId`. */
  function dit(saturationLevelId: string, d100: number): string {
    const banc = entrer({ saturationLevelId }, ouvert, sorcier), avant = banc.getState().journal.length;
    banc.getState().jouerAction('visiteur', id as never);
    draineEtapes(banc.getState, 200, () => d100);
    return JSON.stringify(banc.getState().journal.slice(avant));
  }

  it('s’offre là où la magie du lieu est connue, sous sa règle, une fois par jour', () => {
    expect([offert(entrer({ saturationLevelId: 'basse' }, ouvert, sorcier)), offert(entrer({}, ouvert, sorcier)), offert(entrer({ saturationLevelId: 'basse' }, ferme, sorcier)), offert(entrer({ saturationLevelId: 'basse' }))])
      .toEqual([true, false, false, false]);
    const banc = entrer({ saturationLevelId: 'basse' }, ouvert, sorcier);
    banc.getState().jouerAction('visiteur', id as never);
    draineEtapes(banc.getState, 200, () => 99);
    expect(offert(banc)).toBe(false);
    attendre(banc, MINUTES_PER_DAY, 99);
    expect(offert(banc)).toBe(true);
  });

  it('réussi, il distingue un lieu sain, menacé et corrompu ; raté, il ne dit rien du lieu', () => {
    const reussis = ['elevee', 'extreme', 'corrompue'].map((p) => dit(p, 1));
    expect(new Set(reussis).size).toBe(3);
    expect(reussis.map((r) => /menace/.test(r))).toEqual([false, true, false]);
    expect(new Set(['elevee', 'extreme', 'corrompue'].map((p) => dit(p, 99))).size).toBe(1);
  });
});
