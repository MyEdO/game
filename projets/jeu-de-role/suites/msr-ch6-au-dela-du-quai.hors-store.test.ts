/**
 * « Mort sur le Reik », chapitre 6 : le médecin, le temple, les cryptes et les bois de Wittgendorf (MSR, pages 73 à 81), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import {
  abattre,
  aller,
  cachee,
  dialogue,
  duo,
  entite,
  gagnes,
  get,
  jouerLaCampagne,
  jouerLesTests,
  lancer,
  lire,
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
/** Tous ceux que le groupe combat tombent, `dabord` les premiers : un cavalier que sa chute achève n'est l'œuvre de personne. */
const gagner = (...dabord: string[]) => abattre(...dabord, ...get().battle!.combatants.filter((c) => c.camp !== 'groupe' && !dabord.includes(c.id)).map((c) => c.id));
const RATE = 99, V = 'wittgendorf', TEMPLE = 'temple-de-wittgendorf', DESSOUS = 'sous-wittgendorf', BOIS = 'bois-de-wittgendorf';
const ICI = { 'edo-ch9-clos': true, 'msr-ch5-clos': true, 'msr-ch6-arrivee': true };
const su = (id: string) => get().flags[`msr-ch6-${id}`] === true;
const ou = () => get().scene?.id;
const tous = (n: number) => get().party.map(() => n);
function a(scene: string, flags: Record<string, boolean> = {}, heure = 12): void { lancer(duo(), scene, { ...ICI, ...flags }); sonner(heure); }

describe('chez le médecin (MSR, pages 73 à 76)', () => {
  it('le cabinet, le tiroir, puis le petit verre d’un an', () => {
    a(V, { 'msr-ch6-jour-2': true }); aller(18, 36); expect(dialogue()).toBe('msr-doc-seuil'); lire(); aller(17, 43); expect(dialogue()).toBe('msr-doc-cabinet'); suivre('diplome', 'fin'); toucher('le-bureau-du-cabinet', 'tiroir'); expect(dialogue()).toBe('msr-doc-le-tiroir'); lire();
    voir('rousseaux'); repondre('verre', 1); expect(dialogue()).toBe('msr-doc-l-eau-de-vie');
  });

  it('l’invitation, et le docteur qui monte au château', () => { a(V, { 'msr-ch6-jour-2': true }); voir('rousseaux'); suivre('diner', 'accepter', 'guetter'); expect([dialogue(), su('invites'), su('soir-du-diner')]).toEqual(['msr-doc-il-monte', true, false]); });

  it('la nuit, le secrétaire : les notes, la caisse, ou un visage sans poudre', () => {
    a(V, {}, 23); aller(17, 36); toucher('le-secretaire', 'ouvrir'); jouerLesTests(1); expect([dialogue(), su('notes-lues')]).toEqual(['msr-doc-les-notes', true]); suivre('lettre', 'fin');
    a(V, {}, 23); aller(17, 36); toucher('le-secretaire', 'ouvrir'); jouerLesTests(RATE); expect(dialogue()).toBe('msr-doc-sans-fard');
  });

  it('le mot de malepierre l’envoie au château ; le fer le garde ici', () => {
    a(V, { 'msr-ch6-notes-lues': true }); voir('rousseaux'); repondre('preuves'); suivre('poudre', 'laisser'); expect([dialogue(), su('medecin-demasque'), entite('rousseaux')]).toEqual(['msr-doc-il-y-va', true, undefined]);
    a(V, { 'msr-ch6-notes-lues': true }); voir('rousseaux'); repondre('preuves'); repondre('combattre'); jouerLesTests(1); gagner(); expect([dialogue(), entite('kurt'), entite('frau-blucher')]).toEqual(['msr-doc-blucher-hurle', undefined, undefined]);
  });

  it('Kurt défend l’alambic, et l’alambic se casse', () => { a(V, { 'msr-ch6-medecin-demasque': true }); const xp = px(); toucher('l-alambic', 'regarder'); expect(dialogue()).toBe('msr-doc-l-alambic'); repondre('renverser'); expect([dialogue(), su('tord-boyaux-detruit'), gagnes(xp)]).toEqual(['msr-doc-plus-de-bouteilles', true, tous(30)]); });

  const aTable = () => { a(V, { 'msr-ch6-invites': true, 'msr-ch6-soir-du-diner': true, 'msr-ch6-ressemblance': true }, 19); aller(17, 32); expect(dialogue()).toBe('msr-doc-le-carrosse'); repondre('entrer'); expect(dialogue()).toBe('msr-doc-le-salon'); suivre('nez', 'table'); expect(dialogue()).toBe('msr-doc-la-soupe'); };

  it('l’oie endort tout le monde, et l’on se réveille au fond', () => { aTable(); repondre('manger', RATE, RATE); expect(dialogue()).toBe('msr-doc-dans-l-assiette'); repondre('fin'); expect([su('captifs'), su('clos')]).toEqual([true, true]); });

  it('qui n’a pas faim se bat, et dame Margritte plie sa serviette', () => { aTable(); repondre('toy'); repondre('combattre'); gagner(); expect([dialogue(), su('medecin-demasque'), su('traques')]).toEqual(['msr-doc-la-chaise-vide', true, true]); });
});

describe('le temple et les cryptes (MSR, pages 76 à 78)', () => {
  it('la voix ne parle qu’à qui dit oui', () => { a(TEMPLE); unPas(); expect(dialogue()).toBe('msr-temple-entree'); lire(); const xp = px(); toucher('l-autel', 'livre'); suivre('lire', 'oui'); expect([dialogue(), su('benediction'), gagnes(xp)]).toEqual(['msr-temple-un-signe', true, tous(30)]); lire(); toucher('l-autel', 'livre'); expect(offertes()).toEqual(['fin']); });

  it('qui se moque ne l’entendra plus', () => { a(TEMPLE); unPas(); lire(); toucher('l-autel', 'livre'); repondre('rire'); expect([dialogue(), su('moqueurs')]).toEqual(['msr-temple-rien', true]); lire(); toucher('l-autel', 'livre'); expect(offertes()).toEqual(['fin']); });

  it('le bras baissé, l’autel descend ; l’épée ne vient qu’à qui la convainc', () => {
    a(TEMPLE); unPas(); lire(); toucher('la-statue', 'main'); repondre('baisser'); expect(dialogue()).toBe('msr-temple-l-autel-descend'); repondre('descendre'); expect(ou()).toBe(DESSOUS); unPas(); lire(); toucher('la-niche-de-siegfried', 'ouvrir'); repondre('tirer', 1, 1); expect([dialogue(), su('barrakul')]).toEqual(['msr-sous-barrakul', true]);
    a(DESSOUS, { 'msr-ch6-autel-descendu': true }); toucher('la-niche-de-siegfried', 'ouvrir'); repondre('tirer', RATE, RATE); expect([dialogue(), su('barrakul')]).toEqual(['msr-sous-elle-reste', false]);
  });

  it('les affamés parlent à qui ne vient pas du château', () => { a(DESSOUS); aller(14, 13); expect(dialogue()).toBe('msr-sous-les-affames'); repondre('chateau', 1); expect(dialogue()).toBe('msr-sous-les-pelles'); lire(); expect(entite('affame-du-nid-1')).toBeUndefined(); });

  it('la fiole ouverte met le mort debout : on le suit jusqu’à la grotte, ou on le recouche', () => {
    a(DESSOUS); unPas(); expect(dialogue()).toBe('msr-sous-la-cave'); lire(); toucher('la-table-aux-fioles', 'regarder'); suivre('ouvrir', 'attendre', 'suivre', 'fin'); expect([ou(), su('grotte-connue'), su('poudre-detruite')]).toEqual([V, true, true]);
    a(DESSOUS); unPas(); lire(); toucher('la-table-aux-fioles', 'regarder'); suivre('ouvrir', 'attendre'); repondre('arreter'); jouerLesTests(1); gagner(); expect(dialogue()).toBe('msr-sous-il-se-recouche');
  });
});

describe('les bois (MSR, pages 79 à 81)', () => {
  it('avec Hilda, le camp, la grotte de Sigrid, et une place au feu', () => { a(BOIS, { 'msr-ch6-avec-hilda': true }); aller(40, 22); expect(dialogue()).toBe('msr-bois-le-camp'); repondre('manger'); suivre('grotte', 'retenir', 'mari', 'fin'); expect([su('camp'), su('grotte-connue'), cachee('hilda-au-camp')]).toEqual([true, true, false]); });

  it('sans elle, on tourne en rond', () => { a(BOIS); unPas(); lire(); aller(42, 24); expect(dialogue()).toBe('msr-bois-en-rond'); lire(); expect(su('camp')).toBe(false); });

  it('la patrouille de Kratz : surprise, ou surpris', () => {
    a(BOIS, { 'msr-ch6-camp': true, 'msr-ch6-grotte-connue': true }); aller(24, 32); if (dialogue() === 'msr-bois-foret') { lire(); } aller(22, 32); expect(dialogue()).toBe('msr-bois-la-patrouille'); const xp = px(); repondre('guetter', 1); gagner('kratz-a-cheval'); expect([dialogue(), su('kratz-mort'), gagnes(xp)]).toEqual(['msr-bois-personne-n-ira-le-dire', true, tous(50)]); lire();
    toucher('le-chemin-de-la-grotte', 'grotte'); expect(dialogue()).toBe('msr-bois-la-grotte'); repondre('entrer'); expect([su('clos'), su('captifs')]).toEqual([true, false]);
  });

  it('la nuit, un homme-bête seul ; battus, on se réveille au fossé', () => { a(BOIS, {}, 23); unPas(); if (dialogue() === 'msr-bois-foret') lire(); aller(64, 32); expect(dialogue()).toBe('msr-bois-nuit-seul'); repondre('combattre'); tomber(); unPas(); expect([ou(), dialogue()]).toEqual([V, 'msr-witt-au-fosse']); });
});
