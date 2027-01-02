/**
 * « Le Carnaval du Pandémonium » (EDOC, pages 101 à 108) sur le paquet RÉEL : le pré, les cinq cages, la fuite, et les caves du manoir.
 * Aucune donnée de fixture. #694
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  abattre,
  aller,
  banc,
  dialogue,
  duo,
  entite,
  gagnes,
  get,
  jouerLaCampagne,
  lancer,
  objectifs,
  offertes,
  px,
  repondre,
  sous,
  suivre,
  toucher,
  tomber,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, BOURG = 'weissbruck', PRE = 'carnaval-du-pandemonium', CAVES = 'caves-du-manoir-gruber', BETE = 'homme-bete-en-fuite';
const su = (id: string) => get().flags[`edoc-carnaval-${id}`] === true;
const ou = () => get().scene?.id;
/** `scene`, une partie avancée jusqu'aux drapeaux `flags`, dix couronnes en poche. */
function a(scene: string, flags: Record<string, boolean> = {}): void {
  lancer(duo(), scene, flags);
  creditBourse(get, banc.setState, get().party[0].id, { gold: 10, silver: 0, brass: 0 }, SOURCE_DE_TEST);
}

describe('le pré Gruber (EDOC, pages 101 à 107)', () => {
  it('l’affiche mène au pré ; sans payer, la toile ; payé, on voit', () => {
    a(BOURG); aller(5, 16); expect(dialogue()).toBe('edoc-carnaval-weissbruck-laffiche'); repondre('aller'); expect(ou()).toBe(PRE);
    aller(20, 24); expect(dialogue()).toBe('edoc-carnaval-le-pre'); repondre('fin');
    toucher('cage-de-urzo', 'regarder'); expect(dialogue()).toBe('edoc-carnaval-la-toile'); repondre('fin');
    voir('wolfgang-hollseher'); const argent = sous(); repondre('payer'); expect([argent - sous(), dialogue()]).toEqual([24, 'edoc-carnaval-entrez']); repondre('fin');
    toucher('cage-de-rassarak', 'regarder'); repondre('soutenir'); expect(dialogue()).toBe('edoc-carnaval-il-se-lasse');
  });

  it('Rassarak salue qui porte un point de Corruption', () => {
    a(PRE, { 'edoc-carnaval-paye': true }); banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, corruption: 1 })) }));
    toucher('cage-de-rassarak', 'regarder'); repondre('soutenir'); expect(dialogue()).toBe('edoc-carnaval-il-sent');
  });

  it('trois cages vues, la lampe passe la barrière : la bête s’échappe, et la foule cherche une corde', () => {
    a(PRE, { 'edoc-carnaval-paye': true });
    for (const id of ['urzo', 'imperiale', 'basse-cour']) { toucher(`cage-de-${id}`, 'regarder'); expect(dialogue()).toBe(`edoc-carnaval-cage-${id}`); repondre('fin'); }
    if (dialogue() !== 'edoc-carnaval-la-lanterne') aller(23, 15);
    expect(dialogue()).toBe('edoc-carnaval-la-lanterne'); suivre('bras', 'courir'); expect([dialogue(), entite('badaud-du-pre-2')]).toEqual(['edoc-carnaval-lynchage', undefined]);
    const avant = px(); repondre('calmer'); expect([dialogue(), gagnes(avant)]).toEqual(['edoc-carnaval-supplique', [10, 10]]);
    repondre('oui'); expect(objectifs()).toContain('edoc-carnaval'); expect(entite('wolfgang-hollseher')).toBeTruthy();
    aller(36, 8); expect(dialogue()).toBe('edoc-carnaval-la-trappe'); repondre('descendre'); expect(ou()).toBe(CAVES);
  });

  it('refuser : les gardiens descendent, et le carnaval est parti au matin', () => {
    a(PRE, { 'edoc-carnaval-paye': true }); toucher('cage-de-khorne', 'regarder'); suivre('lampe', 'crier', 'courir', 'ecouter', 'suite', 'non', 'fin');
    expect([su('fini'), entite('wolfgang-hollseher'), entite('benbow')]).toEqual([true, undefined, undefined]);
  });
});

describe('les caves (EDOC, page 107)', () => {
  const EN_CHASSE = { 'edoc-carnaval-paye': true, 'edoc-carnaval-fuite': true, 'edoc-carnaval-cherche': true };
  /** Devant la bête, au fond des grottes. */
  function devantLaBete(flags: Record<string, boolean> = {}): void { a(CAVES, { ...EN_CHASSE, ...flags }); aller(24, 18); expect(dialogue()).toBe('edoc-carnaval-caves-la-grotte'); }
  /** De la cave au pré, le doktor paie par la réponse `issue` ; rend les sous reçus. */
  function compte(issue: string): number {
    expect(ou()).toBe(PRE); if (!get().dialogue) unPas(); expect([dialogue(), offertes()]).toEqual(['edoc-carnaval-le-compte', [issue]]);
    const argent = sous(); repondre(issue); expect(su('fini')).toBe(true); return sous() - argent;
  }

  it('qui sait le feu le fait rentrer dans sa cage : trois couronnes', () => {
    devantLaBete({ 'edoc-carnaval-sait-le-feu': true }); const avant = px(); repondre('feu'); expect([dialogue(), gagnes(avant), entite(BETE)]).toEqual(['edoc-carnaval-caves-par-le-feu', [30, 30], undefined]);
    repondre('suite'); expect(compte('vivant')).toBe(720);
  });

  it('dans le noir, il n’y a personne à craindre', () => {
    devantLaBete(); expect(offertes()).toEqual(['eteindre', 'battre', 'reculer']); const avant = px(); repondre('eteindre'); expect([dialogue(), gagnes(avant)]).toEqual(['edoc-carnaval-caves-dans-le-noir', [40, 40]]);
  });

  it('au quart de ses Blessures il se rend ; mort, il vaut une couronne et dix pistoles', () => {
    devantLaBete(); repondre('battre'); abattre(BETE); expect(dialogue()).toBe('edoc-carnaval-caves-a-terre');
    suivre('finir', 'suite'); expect(compte('mort')).toBe(360);
  });

  it('perdu sous la mine : Liesel remonte, et le doktor paie une couronne', () => {
    devantLaBete(); repondre('eteindre', RATE); tomber(); expect(dialogue()).toBe('edoc-carnaval-caves-perdu');
    repondre('suite'); expect(compte('perdu')).toBe(240);
  });
});
