/**
 * « Mort sur le Reik », chapitre 7 : les grottes, la basse lice, le donjon, la tour du capitaine et l'assaut (MSR, pages 85 à 98), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import {
  aller,
  apprend,
  cachee,
  combattant,
  dialogue,
  duo,
  entite,
  gagner,
  gagnes,
  get,
  heureDuJour,
  jouerLaCampagne,
  jouerLesTests,
  lancer,
  lire,
  portes,
  px,
  repondre,
  sonner,
  sous,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, GROTTES = 'grottes-de-wittgenstein', FOND = 'oubliettes-de-wittgenstein', LICE = 'basse-lice-de-wittgenstein', DONJON = 'donjon-de-wittgenstein', CAPITAINE = 'tour-du-capitaine', BOIS = 'bois-de-wittgendorf';
const ICI = { 'edo-ch9-clos': true, 'msr-ch5-clos': true, 'msr-ch6-arrivee': true, 'msr-ch6-clos': true };
const su = (id: string) => get().flags[`msr-ch7-${id}`] === true;
const ou = () => get().scene?.id;
const tous = (n: number) => get().party.map(() => n);
function a(scene: string, flags: Record<string, boolean> = {}, heure = 12): void { lancer(duo(), scene, { ...ICI, ...flags }); sonner(heure); }
/** Le groupe est revenu à lui dans la cellule, sans rien. */
const auCachot = () => { unPas(); expect([ou(), dialogue(), su('prisonniers')]).toEqual([FOND, 'msr-oubl-la-cellule', true]); };

describe('les grottes (MSR, pages 85 à 87)', () => {
  it('le ver fouetteur se paie d’une ration, ou d’une balafre', () => {
    a(GROTTES); unPas(); lire(); aller(24, 16); expect(dialogue()).toBe('msr-grot-fissures'); repondre('regarder', 1); expect(dialogue()).toBe('msr-grot-un-cheveu'); repondre('passer'); repondre('sentir', RATE, RATE, RATE, RATE); expect([dialogue(), su('vers-repus')]).toEqual(['msr-grot-ils-mangent', true]);
  });

  it('Brutagh gardait le pont ; on l’écoute, ou on l’achève', () => { a(GROTTES); unPas(); lire(); aller(45, 17); expect(dialogue()).toBe('msr-grot-brutagh'); repondre('combattre'); const xp = px(); gagner(); expect([dialogue(), su('brutagh-mort'), gagnes(xp)]).toEqual(['msr-grot-il-pleure', true, tous(15)]); repondre('ecouter'); expect(dialogue()).toBe('msr-grot-le-geai'); });

  it('sous la voûte, la sangsue attend ; battus, le ruisseau rend le groupe', () => {
    a(GROTTES); toucher('le-courant', 'nager'); repondre('nager'); repondre('crier', 1, 1); jouerLesTests(1); tomber(); expect([ou(), dialogue()]).toEqual([GROTTES, 'msr-grot-rejetes']);
    a(GROTTES); toucher('le-courant', 'nager'); repondre('nager'); repondre('crier', 1, 1); jouerLesTests(1); gagner(); expect(dialogue()).toBe('msr-grot-l-autre-bout'); repondre('fin'); expect(get().partyPos.y).toBeGreaterThan(30);
  });

  it('le poste du bassin : un ordre, ou trois gardes ; battus, la cellule', () => {
    a(GROTTES); aller(65, 40); lire(); aller(64, 41); expect(dialogue()).toBe('msr-grot-qui-va-la'); repondre('ordre', 1); expect(dialogue()).toBe('msr-grot-plus-de-vin');
    a(GROTTES); aller(65, 40); lire(); aller(64, 41); repondre('combattre'); tomber(); auCachot();
  });

  it('le poste pris, la mise reste sur la table', () => { a(GROTTES, { 'msr-ch7-quai-pris': true }); const avant = sous(); toucher('la-table-des-gardes', 'ramasser'); jouerLesTests(1); expect(sous()).toBeGreaterThan(avant); });

  it('la trappe de la remise mène dans la lice', () => { a(GROTTES); const xp = px(); toucher('la-trappe', 'chercher'); jouerLesTests(1); expect([su('trappe'), dialogue()]).toEqual([true, 'msr-grot-un-trait']); lire(); toucher('la-trappe', 'monter'); expect([ou(), su('entre'), gagnes(xp)]).toEqual([LICE, true, tous(105)]); });
});

describe('au fond (MSR, pages 88 et 89)', () => {
  const enCellule = () => a(FOND, { 'msr-suite-oubl-la-cellule': true, 'msr-ch7-prisonniers': true, 'msr-ch7-entre': true });

  it('de la cellule, on sort par la pierre d’Hermann, ou l’on parle à Slagdarg', () => {
    enCellule(); aller(26, 20); expect(dialogue()).toBe('msr-oubl-la-cellule'); suivre('tater', 'entrer'); expect(dialogue()).toBe('msr-oubl-hermann'); lire(); expect(get().partyPos.y).toBeGreaterThan(24);
    enCellule(); aller(26, 20); repondre('porte'); repondre('mur', 1); expect(dialogue()).toBe('msr-oubl-il-ouvre'); repondre('courir'); expect(su('slagdarg-vous-croit')).toBe(true);
  });

  it('Slagdarg croit qui a l’air d’être là pour ça ; les cinq sortent par le fleuve', () => {
    a(FOND); aller(22, 10); expect(dialogue()).toBe('msr-oubl-slagdarg'); repondre('inspection'); expect([dialogue(), su('slagdarg-vous-croit')]).toEqual(['msr-oubl-il-croit', true]); lire();
    voir('percepteur'); repondre('ouvrir'); expect(dialogue()).toBe('msr-oubl-une-entourloupe'); repondre('mentir', 1); const xp = px(); repondre('fleuve'); expect([su('cellules-ouvertes'), gagnes(xp)]).toEqual([true, tous(20)]);
  });

  it('l’ogre tombe, et les affaires se reprennent', () => { a(FOND, { 'msr-ch7-prisonniers': true }); aller(22, 10); repondre('combattre'); gagner(); expect([dialogue(), su('slagdarg-vaincu'), cachee('slagdarg')]).toEqual(['msr-oubl-l-ogre-est-tombe', true, false]); lire(); toucher('le-coin-de-slagdarg', 'reprendre'); repondre('reprendre'); expect(su('prisonniers')).toBe(false); });
});

describe('la basse lice (MSR, pages 89 à 92)', () => {
  it('la sixième cage n’ouvre à personne', () => { a(LICE); toucher('la-sixieme-cage', 'ouvrir'); repondre('insister', RATE); expect(dialogue()).toBe('msr-lice-la-salve'); });

  it('un garde regarde : on le fait taire, on se rend, ou l’on file', () => {
    const vus = () => { a(LICE); aller(20, 40); lire(); vi.spyOn(Math, 'random').mockReturnValue(0); aller(38, 18); expect(dialogue()).toBe('msr-lice-vu'); };
    vus(); repondre('fuir'); expect([su('alarme'), dialogue()]).toEqual([true, 'msr-lice-la-cloche']);
    vus(); repondre('rendre'); auCachot();
    vus(); repondre('taire'); gagner(); expect([dialogue(), su('alarme')]).toEqual(['msr-lice-silence', false]);
  });

  it('en guenilles, personne ne regarde', () => { a(LICE); aller(20, 40); lire(); voir('mendiant-de-la-lice-2'); repondre('guenilles'); expect(su('deguises')).toBe(true); lire(); aller(38, 18); expect(dialogue()).toBe('msr-lice-en-mendiant'); });

  it('Hans se calme à qui montre ses mains', () => { a(LICE); aller(20, 40); lire(); aller(65, 37); expect(dialogue()).toBe('msr-lice-hans'); repondre('mains'); expect(su('hans-calme')).toBe(true); });

  it('le bureau de la porte pris, la grande porte s’ouvre', () => { a(LICE); aller(20, 40); lire(); aller(47, 47); expect(dialogue()).toBe('msr-lice-au-bureau'); repondre('combattre'); jouerLesTests(1); gagner(); expect([dialogue(), su('porte-principale-prise')]).toEqual(['msr-lice-le-bureau-vide', true]); });
});

describe('le donjon et la tour du capitaine (MSR, pages 92 à 95)', () => {
  it('six casques entrent dans la salle, et la salle continue sa partie', () => { a(DONJON, { 'msr-ch7-en-gardes': true, 'msr-ch7-entre': true }); aller(20, 24); expect(dialogue()).toBe('msr-donj-la-salle'); repondre('casques', 1); expect(dialogue()).toBe('msr-donj-sonne-encore'); });

  it('sous la table des cuisines, on se laisse convaincre', () => { a(DONJON); aller(20, 16); expect(dialogue()).toMatch(/sous-la-table|la-sonnette/); while (dialogue() === 'msr-donj-la-sonnette') repondre('fin'); if (!dialogue()) voir('helga'); repondre('persuader', 1); expect([dialogue(), su('cuisines')]).toEqual(['msr-donj-ils-sortent', true]); });

  it('Doppler se rend, et sonne : sa clef ouvre la cage du mari', () => {
    a(DONJON); aller(55, 16); expect(dialogue()).toBe('msr-donj-doppler'); suivre('accepter', 'clef'); expect(portes('msr-cle-de-la-cage')).toBe(1); lire();
    a(DONJON, { 'msr-ch6-kratz-mort': true }); aller(55, 16); repondre('refuser'); gagner(); expect(dialogue()).toBe('msr-donj-le-cou-casse'); apprend('guerison'); repondre('examiner', 1); expect(dialogue()).toBe('msr-donj-il-respire'); repondre('lier'); expect(su('doppler-pris')).toBe(true); lire();
    toucher('le-rideau', 'tirer'); repondre('clef'); expect([dialogue(), su('mari-de-sigrid')]).toEqual(['msr-donj-il-sort', true]);
  });

  it('Hegel se rassoit à qui s’excuse, et se lève sinon', () => {
    a(CAPITAINE); aller(29, 8); expect(dialogue()).toBe('msr-capi-hegel'); suivre('excuses', 'rester'); expect(dialogue()).toBe('msr-capi-il-se-leve'); repondre('combattre'); jouerLesTests(1); const xp = px(); gagner(); expect([su('hegel-vaincu'), gagnes(xp)]).toEqual([true, tous(30)]);
  });
});

describe('l’assaut (MSR, pages 96 à 98)', () => {
  it('au camp, on dresse le plan ; Sigrid peut venir', () => {
    a(BOIS, { 'msr-ch6-camp': true, 'msr-ch7-entre': true, 'msr-ch7-mari-de-sigrid': true }); const xp = px(); voir('sigrid'); suivre('le-mari', 'fin'); expect(su('mari-rendu')).toBe(true); lire();
    voir('sigrid'); suivre('chateau', 'corde'); repondre('venez', 1); suivre('fin', 'partir'); expect([ou(), su('assaut'), su('sigrid-vient'), heureDuJour(), gagnes(xp)]).toEqual([LICE, true, true, 22, tous(50)]);
  });

  it('la cour, puis la porte et le pont dans l’ordre qu’on veut ; et Hegel sort de sa tour', () => {
    a(LICE, { 'msr-ch7-assaut': true, 'msr-ch7-entre': true }, 22); aller(76, 44); expect(dialogue()).toBe('msr-lice-l-assaut'); repondre('devant'); expect(combattant('sigrid-a-l-assaut').camp).toBe('groupe'); gagner(); expect(dialogue()).toBe('msr-lice-un-instant');
    repondre('pont'); gagner(); if (dialogue() === 'msr-lice-encore-une') { repondre('courir'); gagner(); } expect(dialogue()).toBe('msr-lice-la-lice-est-prise'); repondre('fin'); expect([su('basse-lice-prise'), entite('garde-de-la-cour-1')]).toEqual([true, undefined]);
  });

  it('l’assaut perdu finit au cachot', () => { a(LICE, { 'msr-ch7-assaut': true, 'msr-ch7-entre': true }, 22); aller(76, 44); repondre('devant'); tomber(); auCachot(); });
});
