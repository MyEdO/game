/**
 * « En route vers Middenheim » (PDT, pages 6 à 19) sur le paquet RÉEL : la caisse de Blucher, six jours de diligence, l'auberge, l'embuscade et la cave.
 * Aucune donnée de fixture. #7705
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  aller,
  banc,
  dialogue,
  duo,
  entite,
  gagnes,
  get,
  jouerLaCampagne,
  lancer,
  lire,
  offertes,
  px,
  repondre,
  sous,
  suivre,
  tomber,
  toucher,
  unPas,
  vaincre,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, COURONNE = 240;
const TOUR = 'pdt-tour-du-roc', DRAKWALD = 'pdt-drakwald', MI = 'pdt-maison-mi-chemin', COLLINES = 'pdt-route-des-collines', PIED = 'pdt-pied-du-fauschlag', TEMPLIER = 'pdt-armes-du-templier', HOFFEN = 'pdt-hoffen-strasse', CAVE = 'pdt-cave';
const su = (id: string) => get().flags[`pdt-${id}`] === true;
const ou = () => get().scene?.id;
/** `scene`, une partie avancée jusqu'aux drapeaux `flags`, trente couronnes en poche, la première page ouverte. */
function a(scene: string, flags: Record<string, boolean> = {}): void {
  lancer(duo(), scene, { 'edo-ch9-clos': true, ...flags });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 30, silver: 0, brass: 0 });
  if (!get().dialogue) unPas();
}

describe('la caisse de Blucher (PDT, pages 9 à 11)', () => {
  it('l’Employée paie d’avance, et la caisse donne des billets', () => {
    a(TOUR); lire(); voir('employee-de-blucher'); const argent = sous();
    suivre('emploi', 'oui'); expect([sous() - argent, dialogue()]).toEqual([100 * COURONNE, 'pdt-tour-billets']);
    repondre('fin'); expect(su('tour-du-roc-billets')).toBe(true);
  });

  it('les guetteurs voient l’adresse et s’en vont ; rattrapés, ils parlent comme à un des leurs', () => {
    a(TOUR); lire(); voir('employee-de-blucher'); suivre('emploi', 'oui', 'fin', 'fin');
    expect(dialogue()).toBe('pdt-tour-guetteurs'); repondre('courir', 1);
    expect(dialogue()).toBe('pdt-tour-rattrapes'); const avant = px(); suivre('middenheim', 'fin'); expect(gagnes(avant)).toEqual([10, 10]);
  });

  it('ouvrir la caisse à la lame : la lettre dit ce qu’est Blucher', () => {
    a(TOUR, { 'pdt-caisse': true }); lire(); toucher('la-caisse-sur-le-quai', 'ouvrir'); const avant = px();
    repondre('lame'); expect([dialogue(), gagnes(avant), su('caisse-ouverte')]).toEqual(['pdt-tour-dedans', [25, 25], true]);
  });
});

describe('six jours de diligence (PDT, pages 12 à 14)', () => {
  it('les brigands attendent derrière l’arbre : la hache vue, le groupe frappe d’abord', () => {
    a(DRAKWALD); for (let i = 0; i < 30 && dialogue() !== 'pdt-bois-l-arbre'; i++) repondre(offertes()[0], 1);
    repondre('voir', 1); expect(dialogue()).toBe('pdt-bois-hache'); repondre('premiers');
    vaincre(...get().battle!.combatants.filter((c) => c.camp !== 'allie' && !get().party.some((h) => h.id === c.id)).map((c) => c.id));
    get().fenetreFermer('victoire'); expect(dialogue()).toBe('pdt-bois-depouilles');
    for (let i = 0; i < 12 && dialogue() !== 'pdt-bois-silence'; i++) repondre(offertes()[0], 1);
    expect(dialogue()).toBe('pdt-bois-silence');
  });

  it('la défaite ne finit pas le voyage', () => {
    a(DRAKWALD); for (let i = 0; i < 30 && dialogue() !== 'pdt-bois-l-arbre'; i++) repondre(offertes()[0], 1);
    repondre('voir', RATE); repondre('se-battre'); tomber(); expect([dialogue(), get().party.every((h) => h.wounds.current > 0)]).toEqual(['pdt-bois-passes', true]);
  });

  it('la pistole au fond de la chope : bue, elle mène en fuite ; rendue, elle vaut un point', () => {
    a(MI); lire(); voir('racoleur'); repondre('assis'); repondre('trinquer', 1); expect(dialogue()).toBe('pdt-mi-piece');
    const avant = px(); repondre('rendre'); expect(gagnes(avant)).toEqual([10, 10]);
    a(MI); lire(); voir('racoleur'); repondre('assis'); repondre('trinquer', RATE); expect(dialogue()).toBe('pdt-mi-bue');
    repondre('fenetre', 1); expect(su('pistole-bue')).toBe(true); repondre('suite'); expect(ou()).toBe(COLLINES);
  });

  it('les collines : le barrage, le loup sur la couronne, les Fils d’Ulric, et le Fauschlag', () => {
    a(COLLINES); const vues = new Set<string>();
    for (let i = 0; i < 40 && ou() === COLLINES && get().dialogue; i++) { vues.add(dialogue()!); repondre(offertes().includes('hurler') ? 'hurler' : offertes()[0], 1); }
    expect(ou()).toBe(PIED);
    for (const id of ['barrage', 'delberz', 'malstedt', 'fils-d-ulric', 'freres', 'schoninghagen', 'refugies']) expect([...vues]).toContain(`pdt-lande-${id}`);
  });
});

describe('la porte et l’auberge (PDT, pages 15 à 17)', () => {
  it('le droit, la question, la taxe, puis la ville', () => {
    a(PIED); lire(); voir('garde-du-viaduc'); suivre('viaduc', 'attendre'); lire();
    voir('sergente-de-porte'); const argent = sous(); repondre('payer'); expect(argent - sous()).toBe(2 * COURONNE);
    repondre('non', 1); lire(); if (!su('arrives')) { voir('sergente-de-porte'); lire(); }
    expect(su('arrives')).toBe(true); if (ou() === PIED) unPas(); expect(ou()).toBe(TEMPLIER);
  });

  it('la chambre ouvre la veille du Carnaval ; la caisse trouve son adresse sur le plan', () => {
    a(TEMPLIER, { 'pdt-arrives': true, 'pdt-caisse': true }); lire(); voir('uli-breitner'); const argent = sous();
    repondre('chambre'); expect([argent - sous(), su('veille'), dialogue()]).toEqual([COURONNE, true, 'pdt-templier-matin']); lire();
    toucher('plan-de-middenheim', 'aller-hoffen'); expect(ou()).toBe(HOFFEN);
  });
});

describe('la Hoffen Strasse (PDT, pages 18 et 19)', () => {
  /** Derrière le garçon des rues, au fond de la ruelle. */
  function dansLaRuelle(): void {
    a(HOFFEN, { 'pdt-arrives': true, 'pdt-caisse': true, 'pdt-veille': true }); lire(); toucher('porte-des-cles', 'voir'); lire();
    voir('garcon-des-rues'); for (const id of ['oui', 'suivre', 'suivre']) repondre(id);
    lireJusqua('pdt-hoffen-ruelle');
  }
  const lireJusqua = (page: string) => { for (let i = 0; i < 6 && get().dialogue && dialogue() !== page; i++) repondre(offertes()[0], 1); expect(dialogue()).toBe(page); };

  it('l’embuscade gagnée dit ce que valait le mot de passe', () => {
    dansLaRuelle(); repondre('battre'); vaincre(...get().battle!.combatants.filter((c) => !get().party.some((h) => h.id === c.id)).map((c) => c.id));
    get().fenetreFermer('victoire'); lireJusqua('pdt-hoffen-la-verite'); repondre('fin'); expect([ou(), su('ch1-clos')]).toEqual([TEMPLIER, true]);
  });

  it('perdue, elle mène à la cave ; se dire Kastor en ouvre la porte', () => {
    dansLaRuelle(); repondre('battre'); tomber(); for (let i = 0; i < 6 && ou() !== CAVE; i++) repondre(offertes()[0], 1);
    expect(ou()).toBe(CAVE); if (!get().dialogue) unPas(); lire(); toucher('le-tas-de-pommes-de-terre', 'crier'); lireJusqua('pdt-cave-porte');
    const avant = px(); repondre('kastor', 1); expect(dialogue()).toBe('pdt-cave-magister'); repondre('sortir'); expect(gagnes(avant)).toEqual([25, 25]); lire();
    toucher('les-affaires', 'prendre'); lire(); toucher('l-escalier', 'monter'); lire(); expect(su('ch1-clos')).toBe(true);
  });

  it('la cave s’ouvre aussi à coups d’épaule', () => {
    a(CAVE, { 'pdt-arrives': true, 'pdt-veille': true }); lire(); toucher('le-tas-de-pommes-de-terre', 'crier'); lireJusqua('pdt-cave-porte');
    repondre('manger', 1); repondre('sortir'); vaincre(...get().battle!.combatants.filter((c) => !get().party.some((h) => h.id === c.id)).map((c) => c.id));
    get().fenetreFermer('victoire'); lire(); expect([su('cave-libres'), entite('l-escalier') !== undefined]).toEqual([true, true]); aller(7, 9);
  });
});
