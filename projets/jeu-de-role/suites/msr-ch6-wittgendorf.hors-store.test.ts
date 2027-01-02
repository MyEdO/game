/**
 * « Mort sur le Reik », chapitre 6 : Wittgendorf, ses trois jours, son auberge (MSR, pages 68 à 73), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { poserLInventaire } from '../../../src/engine/items/pose';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  abattre,
  aller,
  banc,
  dialogue,
  duo,
  entite,
  gagner,
  gagnes,
  get,
  jouerLaCampagne,
  jouerLesTests,
  lancer,
  lire,
  objectifs,
  offertes,
  px,
  repondre,
  sonner,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, V = 'wittgendorf', BOIS = 'bois-de-wittgendorf';
const ICI = { 'edo-ch9-clos': true, 'msr-ch5-clos': true, 'msr-ch6-arrivee': true };
const su = (id: string) => get().flags[`msr-ch6-${id}`] === true;
const ou = () => get().scene?.id;
const tous = (n: number) => get().party.map(() => n);
function a(scene: string, flags: Record<string, boolean> = {}, heure = 12): void { lancer(duo(), scene, { ...ICI, ...flags }); sonner(heure); }

describe('l’arrivée (MSR, pages 68 à 71)', () => {
  it('l’appontement, la horde, et le calendrier qui se met en marche', () => {
    lancer(duo(), V, { 'edo-ch9-clos': true, 'msr-ch5-clos': true }); sonner(10); for (const h of get().party) creditBourse(get, banc.setState, h.id, { gold: 5, silver: 0, brass: 0 }, SOURCE_DE_TEST); unPas(); expect(dialogue()).toBe('msr-witt-ponton'); repondre('suite'); expect(dialogue()).toBe('msr-witt-la-horde'); repondre('donner'); expect(dialogue()).toBe('msr-witt-la-poignee'); suivre('fin', 'fin');
    expect([su('arrivee'), su('jour-2'), objectifs()]).toEqual([true, false, expect.arrayContaining(['msr-ch6-village'])]);
  });

  it('prendre la main du mendiant se paie ; montrer du fer les fait courir', () => {
    lancer(duo(), V, { 'edo-ch9-clos': true, 'msr-ch5-clos': true }); sonner(10); unPas(); repondre('suite'); repondre('serrer', RATE, RATE, RATE); jouerLesTests(1); expect(dialogue()).toBe('msr-witt-sept-doigts'); lire();
    lancer(duo(), V, { 'edo-ch9-clos': true, 'msr-ch5-clos': true }); sonner(10); unPas(); repondre('suite'); repondre('crier'); expect(dialogue()).toBe('msr-witt-envoles');
  });
});

describe('la dame au teint pâle (MSR, pages 69 et 70)', () => {
  const croiser = (flags = {}) => { a(V, flags); aller(44, 28); aller(40, 28); expect(dialogue()).toBe('msr-witt-la-dame'); };

  it('qui se range la laisse remonter avec lui', () => { croiser(); expect(offertes()).toEqual(['arreter', 'laisser']); suivre('laisser', 'fin'); expect([su('mari-sauf'), entite('jeune-homme'), entite('margritte')]).toEqual([false, undefined, undefined]); });

  it('qui a vu les portraits reconnaît le nez', () => { croiser({ 'msr-portraits-vus': true }); repondre('regarder', 1); expect([dialogue(), su('ressemblance')]).toEqual(['msr-witt-le-nez', true]); });

  it('battre les six gardes sauve le jeune homme, et fait descendre Kratz', () => {
    croiser(); const xp = px(); repondre('arreter'); repondre('combattre', 1, 1); abattre('garde-de-margritte-1', 'garde-de-margritte-2', 'garde-de-margritte-3', 'garde-de-margritte-4', 'garde-de-margritte-5', 'garde-de-margritte-6');
    expect([dialogue(), su('mari-sauf'), su('traques'), gagnes(xp)]).toEqual(['msr-witt-le-mari', true, true, tous(30)]); repondre('fin'); expect(dialogue()).toBe('msr-witt-hilda'); repondre('suivre'); expect([ou(), su('avec-hilda')]).toEqual([BOIS, true]);
  });

  it('battus, on garde sa bourse et un sabot', () => { croiser(); repondre('arreter'); repondre('combattre', 1, 1); tomber(); expect([dialogue(), su('mari-sauf'), su('captifs')]).toEqual(['msr-witt-dans-la-boue', false, false]); });
});

describe('les trois jours (MSR, pages 70 et 71)', () => {
  it('un os, un chien, et une embrassade', () => { a(V); aller(51, 37); expect(dialogue()).toBe('msr-witt-un-os'); repondre('aider'); gagner(); expect(dialogue()).toBe('msr-witt-embrassade'); repondre('fin', 1, 1); jouerLesTests(1); expect(entite('chien-a-l-os')).toBeUndefined(); });

  it('Emrer demande de l’aide pour ce qu’elle a dans les bras', () => { a(V, { 'msr-ch6-jour-2': true, 'msr-witt-dame-vue': true }); aller(44, 28); aller(41, 30); if (dialogue() === 'msr-witt-la-dame') suivre('laisser', 'fin'); aller(39, 29); expect(dialogue()).toBe('msr-witt-emrer'); repondre('regarder', 1, 1); jouerLesTests(1); expect(dialogue()).toBe('msr-witt-la-couverture'); suivre('oui', 'fin'); expect(entite('emrer')).toBeUndefined(); });

  it('le soir du deuxième jour, on confisque le bateau, et le boulier n’y change rien', () => {
    a(V, { 'msr-ch6-jour-2': true, 'msr-ch6-soir-2': true }, 19); unPas(); expect(dialogue()).toBe('msr-witt-confisque'); suivre('pourquoi', 'payer', 'obeir', 'fin'); expect([su('bateau-saisi'), entite('votre-bateau'), objectifs()]).toEqual([true, undefined, expect.arrayContaining(['msr-ch6-bateau'])]);
  });

  it('trois pailles : on se tait, et le vieil homme pend ; le lendemain, ils reviennent', () => {
    a(V, { 'msr-ch6-jour-2': true, 'msr-ch6-jour-3': true, 'msr-ch6-bateau-saisi': true }); aller(48, 22); if (dialogue() === 'msr-witt-salle') { lire(); aller(49, 22); } expect(dialogue()).toBe('msr-witt-trois-pailles'); suivre('laisser', 'fin'); expect([su('vieil-homme-pendu'), su('vieil-homme-sauf'), entite('vieux-lothar')]).toEqual([true, false, undefined]);
  });

  it('trois pailles : on renverse la table, et Hilda s’approche', () => {
    a(V, { 'msr-ch6-jour-2': true, 'msr-ch6-jour-3': true, 'msr-ch6-bateau-saisi': true }); aller(48, 22); if (dialogue() === 'msr-witt-salle') { lire(); aller(49, 22); } const xp = px(); repondre('combattre'); gagner(); expect([dialogue(), gagnes(xp), su('traques')]).toEqual(['msr-witt-trois-pintes', tous(30), true]); repondre('fin'); expect(dialogue()).toBe('msr-witt-hilda');
  });

  it('trois pailles : une autre forêt que la bonne', () => { a(V, { 'msr-ch6-jour-2': true, 'msr-ch6-jour-3': true, 'msr-ch6-bateau-saisi': true }); aller(48, 22); if (dialogue() === 'msr-witt-salle') { lire(); aller(49, 22); } repondre('piste', 1); expect([dialogue(), su('vieil-homme-sauf'), su('traques')]).toEqual(['msr-witt-vers-le-sud', true, false]); });

  it('la fouille : cachés sous le foin, ou pris', () => {
    a(V, { 'msr-ch6-traques': true, 'msr-ch6-fouille': true }); unPas(); expect(dialogue()).toBe('msr-witt-la-fouille'); repondre('cacher', 1); expect([dialogue(), su('fouille-passee')]).toEqual(['msr-witt-sous-le-foin', true]);
    a(V, { 'msr-ch6-traques': true, 'msr-ch6-fouille': true }); unPas(); repondre('attendre'); tomber(); expect([su('captifs'), su('clos'), dialogue()]).toEqual([true, true, 'msr-witt-au-fond']);
  });

  it('Kratz tombe dans la rue, une seule fois', () => {
    a(V, { 'msr-ch6-traques': true, 'msr-ch6-fouille': true }); unPas(); const xp = px(); repondre('attendre'); abattre('kratz-a-la-fouille', 'garde-de-la-fouille-1', 'garde-de-la-fouille-2', 'garde-de-la-fouille-3', 'garde-de-la-fouille-4', 'garde-de-la-fouille-5', 'garde-de-la-fouille-6'); expect([dialogue(), su('kratz-mort'), gagnes(xp)]).toEqual(['msr-witt-apres-la-fouille', true, tous(50)]);
  });
});

describe('le bourg (MSR, pages 72 à 78)', () => {
  it('Herbert dit la tempête, et pas le château', () => { a(V); voir('herbert'); expect(dialogue()).toBe('msr-witt-herbert'); expect(offertes()).not.toContain('dernier'); suivre('village', 'retour', 'chateau', 'retour', 'cave', 'fin'); });

  it('le puits prend la poudre, qui serre d’abord un cou', () => { a(V); poserLInventaire(get().party[0]!, [...get().party[0]!.items!, { ...structuredClone(get().party[0]!.items![0]!), id: 'msr-fiole-de-poudre-verte', trappingId: 'msr-fiole-de-poudre-verte', uid: 'fiole' } as never]); const xp = px(); toucher('le-puits', 'ouvrir'); expect(dialogue()).toBe('msr-witt-la-fiole-ouverte'); repondre('lacher', RATE); expect(dialogue()).toBe('msr-witt-etranglement'); repondre('tirer', 1); expect([dialogue(), su('poudre-detruite'), gagnes(xp)]).toEqual(['msr-witt-plus-de-poudre', true, tous(30)]); });
});
