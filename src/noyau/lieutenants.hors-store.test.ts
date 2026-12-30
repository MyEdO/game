/**
 * LES LIEUTENANTS D'UNE BANDE (`ReglageDuTour.lieutenants`, MyEdO/game#7875) : nommés et révoqués par leur siège, à PX entiers, et le
 * premier nommé succède au chef ; l'IA range les siens au plus expérimenté. LDB 75 l.11 ; CRB 101 l.17
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { placeDuHeros } from './compagnies';
import { engage } from './creation/engagement.testkit';
import type { EtatDeJeu } from './etat';
import { chefDeBande, compterLaBataille, lieutenantsDe, rangerLesBandes, rangsDeLaBande } from './lieutenants';
import { refusDeNommer, refusDeRevoquer } from './lieutenantsFlow';
import { interludeCatalog } from './interlude/catalogue';
import { ecrireActeur } from './monde/combatants';
import { crediterLesPx } from './progressionDuHeros';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { type SaveGame } from './persistance/formeDeLaSave';
import { REGLAGE } from './tourDeCampagne.testkit';

const RANGS = { ...REGLAGE, lieutenants: { max: 5, fondation: 2, batailles: 3 } } as EtatDeJeu['reglageDuTour'];
const TOUS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

/** Un banc où `a` engage `b` à `h`, ceux qui ne sont pas lieutenants ses Hommes de main ; au tour `tour`. */
function bande(reglageDuTour: EtatDeJeu['reglageDuTour'] = RANGS, tour = 1): Banc {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 10, reglageDuTour, successionDuPatron: { characteristic: 'sociabilite' } } });
  for (const id of TOUS) banc.getState().recruterLeHeros(engage(id));
  const rang = rangsDeLaBande(banc.getState(), groupe(banc));
  for (const id of TOUS.slice(1)) if (!rang(id)) banc.getState().affecterAuPatron(id, 'a');
  banc.setState({ tourDeCampagne: { numero: tour, debut: 0, graine: 1, ordres: {}, trajets: {}, rencontres: [] } } as never);
  return banc;
}
const groupe = (banc: Banc) => banc.getState().compagnieDuGroupe;
const lieutenants = (banc: Banc) => lieutenantsDe(banc.getState(), groupe(banc)).map((h) => h.id);
const heros = (banc: Banc, id: string) => placeDuHeros(banc.getState(), id)!.heros;
const aguerrir = (banc: Banc, ids: readonly string[], batailles: number) => banc.setState((s) => ecrireActeur(s, ids, (h) => ({ ...h, batailles })));
const tuer = (banc: Banc, id: string) => banc.setState((s) => ecrireActeur(s, [id], (h) => ({ ...h, dead: true })));

describe('les lieutenants d’une bande (MyEdO/game#7875)', () => {
  it('à la fondation, les deux premiers engagés après le chef ; chacun dit son rang', () => {
    const banc = bande();
    expect([chefDeBande(banc.getState(), groupe(banc))?.id, lieutenants(banc)]).toEqual(['a', ['b', 'c']]);
    expect(TOUS.map(rangsDeLaBande(banc.getState(), groupe(banc)))).toEqual(['chef', 'lieutenant', 'lieutenant', ...Array<undefined>(5).fill(undefined)]);
    expect(TOUS.map((id) => heros(banc, id).patron)).toEqual([undefined, undefined, undefined, 'a', 'a', 'a', 'a', 'a']);
  });

  it('à la fondation, l’un se révoque et un autre se nomme sans bataille ; révoqué, il redevient Homme de main', () => {
    const banc = bande();
    expect([refusDeNommer(banc.getState(), 'd')?.motif, refusDeRevoquer(banc.getState(), 'd')?.motif, refusDeNommer(banc.getState(), 'a')?.motif, refusDeNommer(banc.getState(), 'b')?.motif])
      .toEqual(['pasAssezDeBatailles', 'sansRang', 'dejaChef', 'dejaLieutenant']);
    banc.getState().retirerLeLieutenant('b');
    expect([lieutenants(banc), heros(banc, 'b').patron]).toEqual([['c'], 'a']);
    banc.getState().designerLeLieutenant('d');
    expect([lieutenants(banc), heros(banc, 'd').patron]).toEqual([['c', 'd'], undefined]);
  });

  it('ensuite, trois batailles survécues, cinq au plus : le sixième est refusé', () => {
    const banc = bande(RANGS, 2);
    banc.getState().retirerLeLieutenant('c');
    aguerrir(banc, ['c', 'd', 'e', 'f', 'g'], 2);
    expect(refusDeNommer(banc.getState(), 'c')).toEqual({ motif: 'pasAssezDeBatailles', qui: heros(banc, 'c').label, batailles: 3 });
    compterLaBataille(banc.getState, banc.setState, ['c', 'd', 'e', 'f', 'g']);
    for (const id of ['c', 'd', 'e', 'f', 'g']) banc.getState().designerLeLieutenant(id);
    expect(lieutenants(banc)).toEqual(['b', 'c', 'd', 'e', 'f']);
    expect([banc.getState().refus?.raison, heros(banc, 'g').patron]).toEqual([{ motif: 'lieutenantsAuComplet', max: 5 }, 'a']);
  });

  it('un mort ne compte pas la bataille', () => {
    const banc = bande();
    tuer(banc, 'd');
    compterLaBataille(banc.getState, banc.setState, ['d', 'e']);
    expect([heros(banc, 'd').batailles, heros(banc, 'e').batailles]).toEqual([undefined, 1]);
  });

  it('chef et lieutenants reçoivent leurs PX entiers, un Homme de main la moitié', () => {
    const banc = bande();
    const avant = TOUS.map((id) => heros(banc, id).xp ?? 0);
    crediterLesPx(banc.getState, banc.setState, TOUS, () => 100);
    expect(TOUS.map((id, i) => (heros(banc, id).xp ?? 0) - avant[i])).toEqual([100, 100, 100, 50, 50, 50, 50, 50]);
  });

  it('le chef mort, le premier lieutenant nommé lui succède ; sans lieutenant, la succession du patron', () => {
    const banc = bande();
    banc.getState().retirerLeLieutenant('b');
    banc.getState().designerLeLieutenant('b');
    expect(lieutenants(banc)).toEqual(['c', 'b']);
    tuer(banc, 'a');
    expect([chefDeBande(banc.getState(), groupe(banc))?.id, lieutenants(banc), ['b', 'd', 'e'].map((id) => heros(banc, id).patron)]).toEqual(['c', ['b'], [undefined, 'c', 'c']]);
    const seul = bande();
    for (const id of ['b', 'c']) seul.getState().retirerLeLieutenant(id);
    seul.setState((s) => ecrireActeur(s, ['g'], (h) => ({ ...h, characteristics: { ...h.characteristics, sociabilite: 99 } })));
    tuer(seul, 'a');
    expect([chefDeBande(seul.getState(), groupe(seul))?.id, heros(seul, 'b').patron]).toEqual(['g', 'g']);
  });

  it('qui mène la bande reçoit le Talent du chef, une fois ; son successeur aussi, à sa mort', () => {
    const banc = bande({ ...REGLAGE, lieutenants: { max: 5, fondation: 2, batailles: 3, talentDuChef: 'seigneur-de-guerre' } } as EtatDeJeu['reglageDuTour']);
    const voix = (id: string) => heros(banc, id).talents?.filter((x) => x.talentId === 'seigneur-de-guerre').map((x) => x.times) ?? [];
    expect(TOUS.map(voix)).toEqual([[1], ...Array<number[]>(7).fill([])]);
    tuer(banc, 'a');
    expect(['b', 'c'].map(voix)).toEqual([[1], []]);
  });

  it('le chef pris ne se remplace pas ; mort en geôle, le premier lieutenant nommé lui succède', () => {
    const banc = bande();
    banc.setState((s) => ({
      party: s.party.filter((h) => h.id !== 'a'),
      detenus: [{ heros: s.party.find((h) => h.id === 'a')!, compagnie: s.compagnieDuGroupe, lieu: { lieu: lieuDeTest('geole') }, geole: 'cachot', gravite: 'mineur', depuis: s.gameTime, captif: {} }],
    }) as never);
    expect([lieutenants(banc), heros(banc, 'd').patron]).toEqual([['b', 'c'], 'a']);
    tuer(banc, 'a');
    expect([chefDeBande(banc.getState(), groupe(banc))?.id, lieutenants(banc), heros(banc, 'd').patron]).toEqual(['b', ['c'], 'b']);
  });

  it('l’IA : les plus expérimentés après le chef, les autres ses Hommes de main', () => {
    const banc = bande();
    banc.getState().creerLaCompagnie('Rivaux', undefined);
    const id = banc.getState().compagnies[1].id;
    for (const h of ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7']) banc.getState().recruterLeHeros(engage(h), id);
    banc.setState((s) => ({
      ...ecrireActeur(s, ['r3', 'r4', 'r5', 'r6', 'r7'], (h) => ({ ...h, xpGagnes: 10 * Number(h.id[1]) })),
    }));
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, pilotage: { profil: 'x', dernierTour: 0 } } : c)) }) as never);
    rangerLesBandes(banc.getState, banc.setState);
    expect([chefDeBande(banc.getState(), id)?.id, lieutenantsDe(banc.getState(), id).map((h) => h.id), heros(banc, 'r2').patron]).toEqual(['r1', ['r7', 'r6', 'r5', 'r4', 'r3'], 'r1']);
    expect(lieutenants(banc), 'la bande du joueur garde les siens').toEqual(['b', 'c']);
  });

  it('une bête ne commande pas : la fondation passe au suivant, et nul ne la nomme (LDB 85 l.59)', () => {
    const banc = bande();
    banc.setState((s) => ecrireActeur(s, ['d'], (h) => ({ ...h, traits: [{ id: 'bestial' }] })));
    banc.getState().retirerLeLieutenant('b');
    expect([refusDeNommer(banc.getState(), 'd')?.motif, refusDeNommer(banc.getState(), 'e')?.motif]).toEqual(['sansRang', undefined]);
    const catalogue = (career?: string) => interludeCatalog(banc.getState(), { ...heros(banc, 'd'), career } as never).map((d) => d.id);
    expect(catalogue().every((id) => id.startsWith('entrainement-au-combat')), 'sans Carrière, l’Entraînement au Combat seul').toBe(true);
    expect(catalogue('soldat').length, 'une Carrière les lui rend').toBeGreaterThan(catalogue().length);
  });

  it('une save les garde', () => {
    const banc = bande();
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-26T00:00:00Z')), null) as SaveGame;
    expect(lieutenantsDe(chargerLaSave(lue).etat, groupe(banc)).map((h) => h.id)).toEqual(['b', 'c']);
  });

  it('sans le réglage, ni rang, ni verbe, ni bataille comptée', () => {
    const banc = bande(REGLAGE as EtatDeJeu['reglageDuTour']);
    compterLaBataille(banc.getState, banc.setState, TOUS);
    rangerLesBandes(banc.getState, banc.setState);
    banc.getState().designerLeLieutenant('b');
    expect([lieutenants(banc), rangsDeLaBande(banc.getState(), groupe(banc))('a'), heros(banc, 'b').batailles, heros(banc, 'b').patron, banc.getState().refus?.raison]).toEqual([[], undefined, undefined, 'a', { motif: 'aucunTour' }]);
  });
});
