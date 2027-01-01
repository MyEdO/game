/**
 * « Mort sur le Reik », chapitre 7 : la haute lice, la tour sombre, le temple, les habitations, la tour de sorcellerie et la chute du château (MSR, pages 99 à 119), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import {
  aller,
  apprend,
  cachee,
  contre,
  combattant,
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
  offertes,
  portes,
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
const FOND = 'oubliettes-de-wittgenstein', LICE = 'basse-lice-de-wittgenstein', HAUTE = 'haute-lice-de-wittgenstein', SOMBRE = 'tour-sombre', TEMPLE = 'temple-de-slaanesh', LOGIS = 'habitations-de-wittgenstein', ECLAIRS = 'tour-de-sorcellerie';
const ICI = { 'edo-ch9-clos': true, 'msr-ch5-clos': true, 'msr-ch6-arrivee': true, 'msr-ch6-clos': true, 'msr-ch7-entre': true };
const su = (id: string) => get().flags[`msr-ch7-${id}`] === true;
const ou = () => get().scene?.id;
const tous = (n: number) => get().party.map(() => n);
function a(scene: string, flags: Record<string, boolean> = {}, heure = 12): void { lancer(duo(), scene, { ...ICI, ...flags }); sonner(heure); }
const auCachot = () => { unPas(); expect([ou(), dialogue(), su('prisonniers')]).toEqual([FOND, 'msr-oubl-la-cellule', true]); };

describe('la haute lice (MSR, pages 99 à 104)', () => {
  it('le porche : les casques, le fer, ou Sigrid à côté', () => {
    a(HAUTE, { 'msr-ch7-en-gardes': true }); const xp = px(); aller(40, 60); aller(40, 58); expect(dialogue()).toBe('msr-haut-le-porche'); repondre('casque', 1); expect([dialogue(), su('tour-de-garde-prise'), gagnes(xp)]).toEqual(['msr-haut-la-releve', true, tous(50)]);
    a(HAUTE, { 'msr-ch7-basse-lice-prise': true, 'msr-ch7-sigrid-vient': true }); aller(40, 60); aller(40, 58); expect(offertes()).not.toContain('casque'); repondre('combattre'); expect(combattant('sigrid-au-porche').camp).toBe('groupe'); gagner(); expect([dialogue(), su('tour-de-garde-prise')]).toEqual(['msr-haut-la-tour-est-prise', true]);
    a(HAUTE); aller(40, 60); aller(40, 58); repondre('combattre'); tomber(); auCachot();
  });

  it('la gueule du potager recrache qui elle a gardé', () => {
    a(HAUTE); unPas(); aller(66, 43); lire(); aller(67, 43); expect(dialogue()).toBe('msr-haut-le-potager'); repondre('couper'); gagner(); expect(dialogue()).toBe('msr-haut-elle-se-ferme');
    a(HAUTE); unPas(); aller(66, 43); lire(); aller(67, 43); repondre('couper'); tomber(); expect(dialogue()).toBe('msr-haut-recraches');
  });

  it('les graines font parler l’oiseau', () => { a(HAUTE); aller(64, 28); lire(); apprend('crochetage'); toucher('l-armoire-a-graines', 'crocheter'); jouerLesTests(1); expect(dialogue()).toBe('msr-haut-les-graines'); suivre('parler', 'dame', 'autre', 'tour', 'autre'); expect(offertes()).toContain('jardin'); });

  it('Hegel, sorti de sa tour, attend au jardin', () => { a(HAUTE, { 'msr-ch7-hegel-sorti': true, 'msr-ch7-basse-lice-prise': true, 'msr-ch7-tour-de-garde-prise': true }); aller(40, 45); if (dialogue() === 'msr-haut-le-jardin') { lire(); aller(41, 45); } expect(dialogue()).toBe('msr-haut-hegel'); repondre('combattre'); jouerLesTests(1); gagner(); expect(su('hegel-vaincu')).toBe(true); });

  it('au fond de la fosse, la Chose : elle s’écroule, ou elle rend', () => {
    a(FOND); toucher('la-porte-au-crane', 'ouvrir'); jouerLesTests(1); aller(52, 10); expect(dialogue()).toBe('msr-foss-la-chose'); repondre('combattre'); const xp = px(); gagner(); expect([dialogue(), su('chose-detruite'), gagnes(xp)]).toEqual(['msr-foss-elle-s-ecroule', true, tous(40)]); repondre('porte'); expect(ou()).toBe(FOND);
    a(FOND); aller(52, 10); repondre('combattre'); tomber(); unPas(); expect([ou(), dialogue()]).toEqual([HAUTE, 'msr-foss-elle-les-a-rendus']);
  });
});

describe('la tour sombre et le temple (MSR, pages 104 à 108)', () => {
  it('Ludwig reçoit, parle de sa famille, et du fils dont on a vu le portrait', () => { a(SOMBRE); toucher('le-portrait-de-gotthard', 'regarder'); lire(); aller(43, 9); expect(dialogue()).toBe('msr-somb-des-visiteurs'); suivre('asseoir', 'famille', 'autre', 'fils', 'autre'); expect(offertes()).toContain('orgue'); repondre('fin'); expect(dialogue()).toBe('msr-somb-conge'); });

  it('la démonette s’en va en fumée, l’orgue se tait', () => {
    a(TEMPLE); aller(14, 30); jouerLesTests(1); lire(); aller(15, 9); jouerLesTests(1); expect(dialogue()).toBe('msr-slan-la-demonette'); repondre('combattre'); gagner(); expect([dialogue(), su('demonette-partie')]).toEqual(['msr-slan-fumee-rose', true]); lire();
    toucher('l-orgue', 'casser'); repondre('casser'); gagner(); expect([dialogue(), su('orgue-detruit')]).toEqual(['msr-slan-le-silence', true]);
  });

  it('l’orgue jette dehors qui le rate', () => { a(TEMPLE, { 'msr-ch7-demonette-partie': true }); toucher('l-orgue', 'casser'); repondre('casser'); tomber(); unPas(); expect([ou(), dialogue()]).toEqual([HAUTE, 'msr-slan-jetes-dehors']); });

  it('l’autel ne glisse qu’après l’orage', () => {
    a(TEMPLE, { 'msr-ch7-demonette-partie': true }); get().jouerAction('l-autel-profane', 'derriere'); expect(su('escalier-de-l-autel')).toBe(false);
    a(TEMPLE, { 'msr-ch7-demonette-partie': true, 'msr-ch7-orage': true }); toucher('l-autel-profane', 'derriere'); jouerLesTests(1); expect([dialogue(), su('escalier-de-l-autel')]).toEqual(['msr-slan-l-autel-glisse', true]); lire(); toucher('l-autel-profane', 'descendre'); expect(ou()).toBe(FOND);
  });
});

describe('les habitations (MSR, pages 108 à 113)', () => {
  it('la cuisine : on fait rire, ou l’on se bat avec Boris', () => { a(LOGIS); aller(9, 43); expect(dialogue()).toBe('msr-logi-grundar'); repondre('repondre', 1); expect(dialogue()).toBe('msr-logi-elle-rit'); a(LOGIS); aller(9, 43); expect(dialogue()).toBe('msr-logi-grundar'); suivre('frapper', 'combattre'); jouerLesTests(1); gagner(); expect(entite('grundar')).toBeUndefined(); });

  it('Ulfhednar pactise, et trahit quand l’orage passe', () => { a(LOGIS); aller(41, 14); expect(dialogue()).toBe('msr-logi-ulfhednar'); repondre('accepter'); expect(su('ulfhednar-allie')).toBe(true); a(LOGIS, { 'msr-ch7-ulfhednar-allie': true, 'msr-ch7-orage': true }); aller(48, 18); lire(); if (!get().battle) { aller(49, 18); if (dialogue() === 'msr-logi-il-trahit') repondre('combattre'); } gagner(); expect(su('ulfhednar-vaincu')).toBe(true); });

  it('dame Ingrid tombée, sa boîte à bijoux porte la clef des graines', () => { a(LOGIS); aller(74, 12); expect(dialogue()).toBe('msr-logi-ingrid'); suivre('repondre', 'dire', 'combattre'); gagner(); expect(dialogue()).toBe('msr-logi-le-silence-des-chats'); lire(); toucher('la-boite-a-bijoux', 'prendre'); get().fenetreFermer('butin'); expect(portes('msr-cle-du-garde-manger')).toBe(1); });

  it('battu chez Kurt, on se réveille dans une armure', () => { a(LOGIS); aller(63, 26); if (dialogue() === 'msr-logi-l-atelier') lire(); voir('kurt-von-wittgenstein'); suivre('oui', 'combattre'); tomber(); expect(dialogue()).toBe('msr-logi-dans-une-armure'); });
});

describe('la tour aux éclairs et la chute (MSR, pages 113 à 119)', () => {
  it('l’étincelle : la dame seule, puis le monstre s’en va ; la manivelle montre l’autel', () => {
    a(ECLAIRS); aller(18, 12); expect(dialogue()).toBe('msr-ecla-l-orage'); repondre('regarder'); expect(su('orage')).toBe(true); repondre('attaquer'); gagner(); expect([dialogue(), portes('msr-bague-contre-le-feu')]).toEqual(['msr-ecla-les-chaines', 1]); repondre('ecarter', 1); expect([dialogue(), su('laboratoire'), su('monstre-echappe')]).toEqual(['msr-ecla-il-s-en-va', true, true]); lire();
  });

  it('attendre l’éclair, c’est les combattre tous les deux ; battus, le cachot', () => {
    a(ECLAIRS); aller(18, 12); suivre('regarder', 'attendre', 'combattre'); jouerLesTests(1); const xp = px(); gagner(); expect([dialogue(), su('monstre-detruit'), gagnes(xp)]).toEqual(['msr-ecla-la-manivelle', true, tous(60)]);
    a(ECLAIRS); aller(18, 12); suivre('regarder', 'attendre', 'combattre'); jouerLesTests(1); tomber(); auCachot();
  });

  it('la lettre de Gotthard s’emporte', () => { a(ECLAIRS); toucher('la-table-de-dagmar', 'lettre'); expect(dialogue()).toBe('msr-ecla-la-lettre'); lire(); expect(portes('msr-lettre-de-gotthard')).toBe(1); });

  const sousLAutel = (flags = {}) => { a(FOND, { 'msr-ch7-orage': true, 'msr-ch7-laboratoire': true, ...flags }); aller(29, 38); expect(dialogue()).toBe('msr-oubl-chambre'); lire(); toucher('les-traces', 'entrer'); repondre('suivre'); jouerLesTests(1); expect(dialogue()).toBe('msr-oubl-la-fissure'); };

  it('la fissure : cinq rats, une bouffée, et le château tombe ; on sort par la cour', () => {
    sousLAutel(); repondre('charger'); gagner(); expect(dialogue()).toBe('msr-oubl-le-fracas'); repondre('retenir'); expect([dialogue(), su('gaz')]).toEqual(['msr-oubl-la-secousse', true]); repondre('fuir'); expect([dialogue(), su('ecroulement'), offertes()]).toEqual(['msr-oubl-par-ou', true, ['cour']]);
    const xp = px(); repondre('cour'); expect(ou()).toBe(LICE); unPas(); expect(dialogue()).toBe('msr-lice-tout-tombe'); repondre('sauter', 1, 1); repondre('fin'); expect([ou(), su('clos'), gagnes(xp)]).toEqual(['wittgendorf', true, tous(150)]);
  });

  it('avec le bateau au quai, on sort par le fleuve, et le bateau est à soi', () => {
    sousLAutel({ 'msr-ch6-bateau-saisi': true }); repondre('laisser'); repondre('courir', 1, 1); repondre('fuir'); repondre('fleuve'); unPas(); expect(dialogue()).toBe('msr-grot-la-herse-tombe'); repondre('couper', 1, 1); expect(dialogue()).toBe('msr-grot-au-large'); repondre('fin'); expect([ou(), su('clos'), get().flags['msr-ch6-bateau-saisi'] === true]).toEqual(['le-reik-sous-wittgenstein', true, false]);
  });

  it('le château tombé, on n’y remonte plus', () => { a('wittgendorf', { 'msr-ch7-ecroulement': true, 'msr-ch7-clos': true, 'msr-ch8-depart': true }); expect(cachee('rousseaux')).toBe(false); contre('le-chemin-du-chateau'); get().jouerAction('le-chemin-du-chateau', 'monter-au-chateau'); expect(ou()).toBe('wittgendorf'); });
});
