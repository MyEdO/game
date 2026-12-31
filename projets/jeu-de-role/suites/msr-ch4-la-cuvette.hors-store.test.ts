/**
 * « Mort sur le Reik », chapitre 4 : la Cuvette du Diable, Brunhilde Gratten, les hommes-rats et les morts de Dagmar (MSR, pages 58 à 62), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import {
  abattre,
  aller,
  apprend,
  combattant,
  contre,
  dialogue,
  duo,
  entite,
  gagnes,
  get,
  heros,
  jouerLaCampagne,
  jouerLesTests,
  lancer,
  lire,
  objectifs,
  offertes,
  px,
  repondre,
  sonner,
  sous,
  suivre,
  tomber,
  toucher,
  unPas,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, CUVETTE = 'cuvette-du-diable', GROTTES = 'grottes-de-la-cuvette', NARN = 'haute-narn';
const EN_ROUTE = { 'edo-ch9-clos': true, 'msr-ch1-clos': true, 'msr-ch2-clos': true, 'msr-ch3-clos': true, 'msr-ch4-corrobreth-guide': true };
const RATS = ['crap-raudig', ...[1, 2, 3, 4, 5].map((i) => `rat-de-crap-${i}`)], MORTS = [1, 2, 3, 4].map((i) => `mort-de-dagmar-${i}`);
const DEDANS = { 'msr-brunhilde-apparue': true, 'msr-ch4-cuvette-atteinte': true }, SANS_RATS = { ...DEDANS, 'msr-grottes-racontee': true, 'msr-ch4-promesse-a-brunhilde': true, 'msr-ch4-skavens-regles': true }, SANS_MORTS = { ...SANS_RATS, 'msr-ch4-morts-couches': true };
const su = (id: string) => get().flags[`msr-${id}`] === true;
const ou = () => get().scene?.id;
const refus = () => JSON.stringify(get().refus);
const portes = (id: string) => get().party.flatMap((h) => h.items ?? []).filter((x) => x.trappingId === id).length;
const tous = (n: number) => get().party.map(() => n);
function a(scene: string, flags: Record<string, boolean> = {}, heure = 12, membres = duo()): void {
  lancer(membres, scene, { ...EN_ROUTE, ...flags }); sonner(heure); unPas(); lire();
}

describe('la Cuvette du Diable (MSR, pages 59 à 61)', () => {
  it('trente points au bord du cratère, puis une femme bleue à minuit', () => {
    lancer(duo(), CUVETTE, EN_ROUTE); const xp = px(); sonner(18); unPas(); expect([dialogue(), gagnes(xp)]).toEqual(['msr-cuvette-cratere', tous(30)]); suivre('suite', 'fin');
    contre('l-entree-de-la-grotte'); get().jouerAction('l-entree-de-la-grotte', 'entrer'); expect(refus()).toContain('Tout dit le contraire');
    toucher('le-bivouac', 'veiller'); jouerLesTests(1); expect(dialogue()).toBe('msr-cuvette-minuit'); suivre('suite', 'rester', 'rester'); expect([dialogue(), offertes()]).toEqual(['msr-cuvette-encore', ['suivre']]); suivre('suivre', 'entrer'); expect(ou()).toBe(GROTTES);
  });

  it('un feu froid : le pistage, ou le prêtre', () => {
    a(CUVETTE); apprend('pistage'); toucher('le-feu-froid', 'chercher'); repondre('lire', 1); expect([dialogue(), su('ch4-couronne-rouge-repartie')]).toEqual(['msr-cuvette-ils-sont-partis', true]);
    a(CUVETTE); toucher('le-feu-froid', 'chercher'); repondre('lire', RATE); expect(dialogue()).toBe('msr-cuvette-corrobreth-sait'); repondre('fin'); expect(su('ch4-couronne-rouge-repartie')).toBe(true);
  });

  it('on peut partir sans avoir fini ; elle vous rappelle', () => {
    a(CUVETTE, DEDANS); toucher('le-retour-aux-canoes', 'rentrer'); expect(dialogue()).toBe('msr-cuvette-pas-fini'); repondre('partir'); expect([ou(), su('ch4-retour')]).toEqual([NARN, true]); unPas(); expect(dialogue()).toBe('msr-narn-retour-1');
  });
});

describe('les hommes-rats (MSR, pages 59 et 60)', () => {
  const jusquAuxRats = () => { a(GROTTES, DEDANS); aller(13, 19); expect(dialogue()).toBe('msr-grottes-la-tombe'); suivre('suite', 'suite', 'promettre', 'suite'); expect([dialogue(), su('ch4-promesse-a-brunhilde'), objectifs()]).toEqual(['msr-grottes-sommation', true, expect.arrayContaining(['msr-ch4-brunhilde'])]); };

  it('attaqués, trois de plus sortent du ruisseau, même si les premiers sont déjà tombés', () => {
    jusquAuxRats(); const xp = px(); repondre('attaquer'); expect(get().battle!.combatants.filter((x) => x.camp !== 'groupe')).toHaveLength(3); abattre(...RATS.slice(0, 3)); abattre(...RATS.slice(3)); expect([dialogue(), su('ch4-skavens-regles'), gagnes(xp)]).toEqual(['msr-grottes-des-rats', true, tous(20)]); lire(); expect(entite('crap-raudig')).toBeUndefined();
  });

  it('encerclés, on se rend, puis on les surprend pendant la torture', () => {
    jusquAuxRats(); suivre('parler', 'dire', 'suite', 'rendre'); expect(dialogue()).toBe('msr-grottes-le-pretre'); repondre('surprendre', 1); expect(combattant('crap-raudig').conditions?.some((x) => x.id === 'surpris')).toBe(true); abattre(...RATS); expect(su('ch4-skavens-regles')).toBe(true);
  });

  it('encerclés, on dégaine contre les six', () => {
    jusquAuxRats(); suivre('attendre', 'rien', 'attaquer'); expect(get().battle!.combatants.filter((x) => x.camp !== 'groupe')).toHaveLength(6);
  });

  it('on court avec le prêtre, et ils s’en vont', () => {
    jusquAuxRats(); const xp = px(); suivre('attendre', 'rien', 'rendre'); repondre('fuir', 1); expect(dialogue()).toBe('msr-grottes-echappes'); repondre('fin'); expect([ou(), gagnes(xp), su('ch4-skavens-regles')]).toEqual([CUVETTE, tous(20), true]);
  });

  it('Brunhilde frappe la première ; battus, on se réveille près d’elle', () => {
    jusquAuxRats(); suivre('attendre', 'rien', 'immobile'); repondre('frapper', 1); expect(combattant('brunhilde-en-colere').camp).toBe('groupe'); expect(RATS.some((id) => combattant(id).conditions?.some((x) => x.id === 'surpris'))).toBe(true); const xp = px(); tomber(); expect([dialogue(), gagnes(xp), su('ch4-skavens-regles')]).toEqual(['msr-grottes-laisses-la', tous(0), true]); lire(); expect(entite('brunhilde-gratten')).toBeDefined();
  });
});

describe('les morts de Dagmar (MSR, pages 60 à 62)', () => {
  it('deux heures de pierres, quatre morts, dix couronnes et une clef', () => {
    a(GROTTES, SANS_RATS); toucher('l-eboulis', 'creuser'); repondre('suite'); expect([dialogue(), entite('l-eboulis')]).toEqual(['msr-grottes-le-premier', undefined]); repondre('armes'); abattre(...MORTS); expect(su('ch4-morts-couches')).toBe(true); lire();
    const avant = sous(); toucher('les-sacs', 'fouiller'); lire(); expect([sous() - avant, portes('msr-flasque-d-argent')]).toEqual([2436, 1]);
    const xp = px(); toucher('le-sac-de-dagmar', 'fouiller'); suivre('demander', 'ouvrir'); expect([dialogue(), gagnes(xp), portes('msr-clef-des-collines'), portes('msr-carte-du-sac'), su('ch4-derniere-clef')]).toEqual(['msr-grottes-la-clef-et-la-carte', tous(30), 1, 1, true]);
  });

  it('battus, on y retourne, et ils sont quatre', () => {
    a(GROTTES, SANS_RATS); toucher('l-eboulis', 'creuser'); suivre('suite', 'armes'); tomber(); unPas(); expect(dialogue()).toBe('msr-grottes-releves'); lire(); aller(28, 20); abattre(...MORTS); expect(su('ch4-morts-couches')).toBe(true);
  });

  it('le cairn : la prière du prêtre, l’adieu, et le retour', () => {
    a(GROTTES, SANS_MORTS); toucher('la-tombe-de-brunhilde', 'pierres'); expect(dialogue()).toBe('msr-grottes-le-sac-de-dagmar'); lire(); expect(portes('msr-clef-des-collines')).toBe(1); toucher('la-tombe-de-brunhilde', 'pierres'); expect(offertes()).toEqual(['pretre']); suivre('pretre', 'suite', 'suite'); expect([dialogue(), su('ch4-brunhilde-en-paix'), entite('brunhilde-gratten')]).toEqual(['msr-grottes-sous-les-pierres', true, undefined]);
    lire(); toucher('la-tombe-de-brunhilde', 'pierres'); expect(dialogue()).toBe('msr-grottes-le-cairn');
    a(GROTTES, { ...SANS_MORTS, 'msr-ch4-derniere-clef': true }, 12, [heros('Un', 1, 'pretre'), heros('Deux', 2, 'soldat')]); toucher('la-tombe-de-brunhilde', 'pierres'); expect(offertes()).toEqual(['soi', 'pretre']);
  });
});
