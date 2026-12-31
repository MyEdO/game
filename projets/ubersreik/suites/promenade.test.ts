// @vitest-environment jsdom
/** La promenade du groupe d'Ubersreik, jouée à sa partie joueur : seule la ville en 3D est doublée. MyEdO/game#7254 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { combatOuvert } from '../../../hotes/pions/combatALEcran';
import { jouerAuClic } from '../../../hotes/pions/ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { EN_SCENE } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { PLACE, adresse, promenerLeGroupe } from '../../../hotes/pions/promenade.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { carnetDeLaVille } from '../../../src/hote/carnetDeVisite';
import { lieuEnVue } from '../../../src/noyau';
import { contenu } from '../contenu';
import { partie } from '../partie';
import { visites } from '../visites';
import { partieRefaite } from './promenade.testkit';

poserLEcranDeJsdom();
sousLaCadence('auto');
let fermer = () => {};
afterEach(() => {
  fermer();
  vi.useRealTimers();
});
const enVille = (label: string, jeu = partie, stockage?: Parameters<typeof promenerLeGroupe>[4]) => {
  const ville = promenerLeGroupe(jeu, contenu, visites, label, stockage);
  fermer = ville.fermer;
  return ville;
};

/** La partie d'Ubersreik, un rat posté à l'arrivée au quartier des Marchands. */
const partieAuRat = () => partieRefaite((paquet) => {
  const { triggers, encounters, entities }: Record<'triggers' | 'encounters' | 'entities', object[]> = paquet.scenes.find((s) => s.id === 'rencontre-marchands')!;
  triggers.push({
    id: 'le-rat', rect: { x: 0, y: 0, w: 28, h: 22 }, when: { kind: 'flag', expr: '!rat_battu' },
    flow: { kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'au-rat' } } },
  });
  encounters.push({ id: 'au-rat', members: [{ entityId: { id: 'rat' } }], onVictory: { kind: 'effet', effet: { type: 'setFlag', flag: 'rat_battu' } } });
  entities.push({ id: 'rat', kind: 'personnage', creature: { id: 'rat' }, label: 'Rat', pos: { x: 14, y: 11 }, facing: 'O' });
});

describe('La promenade du groupe', () => {
  it('garde au carnet de la partie ce qu’il laisse de lui, et le retrouve à la suivante', () => {
    const { $, section, villes, etat, stockage } = enVille('La Marktplatz');
    expect(section.hidden).toBe(true);
    const { groupe } = villes[0].visite;
    groupe!.noter({ portes: { __door_a: true }, adresses: ['a'], evenements: ['fete'] });
    villes[0].quitter();
    expect(section.hidden).toBe(false);
    const carnet = { place: PLACE, portes: { __door_a: true }, adresses: ['a'], habitants: [], evenements: ['fete'] };
    expect(carnetDeLaVille(etat(), 'rue-du-48')).toEqual(carnet);
    expect(stockage.getItem('wfrp4.save.ubersreik-joueur.auto'), 'sauvé').toContain('__door_a');
    $(`${EN_SCENE} [data-parcourir]`)!.click();
    expect(villes).toHaveLength(2);
    expect(villes[1].visite.groupe!.carnet()).toEqual(carnet);
  }, 60_000);

  it('mène le groupe au quartier voisin, dont les établissements le servent alors', () => {
    const { section, villes, etat } = enVille('La Marktplatz');
    const { groupe } = villes[0].visite;
    const auMarche = [...visites.keys()].filter((c) => c.startsWith('marchands/')).map((c) => c.split('/'));
    const servis = () => auMarche.filter(([lieu, service]) => {
      groupe!.aborder('quelqu-un', adresse(lieu, service));
      const c = groupe!.conversation();
      groupe!.repondre('laisser');
      return !!c;
    }).length;
    expect(servis(), 'd’un autre quartier').toBe(0);
    expect(villes[0].dits.pop()).toBe('Cet établissement est dans un autre quartier : le groupe n’y est pas.');
    groupe!.passer('marchands');
    expect(groupe!.lieu()).toBe('marchands');
    expect(etat().scene!.id).toContain('marchands');
    expect(section.hidden, 'sans quitter la rue').toBe(true);
    expect(villes).toHaveLength(1);
    expect(villes[0].dits.slice(-1)[0]).toBe(etat().worldMap!.places.find((p) => p.id === 'marchands')!.label);
    expect(servis()).toBe(auMarche.length);
  }, 60_000);

  it('parle dans la rue à qui se tient au quartier, et la conversation reprend où elle en est', () => {
    const { section, villes, etat, refermer } = enVille('Quartier des Marchands');
    const groupe = villes[0].visite.groupe!, relue = vi.fn();
    groupe.suivre(relue);
    groupe.aborder('berta', undefined);
    const bonjour = groupe.conversation()!;
    expect(bonjour.orateur).toMatchObject({ id: 'berta', nom: 'Berta' });
    expect([relue.mock.calls.length > 0, section.hidden, villes[0].pause], 'la rue reste à l’écran').toEqual([true, true, false]);
    groupe.repondre('panier');
    groupe.repondre('porter');
    expect(etat().flags).toMatchObject({ fournee_prise: true });
    expect([section.hidden, villes[0].pause], 'le panier reçu se range').toEqual([false, true]);
    refermer();
    expect([section.hidden, villes[0].pause]).toEqual([true, false]);
    groupe.repondre('conge');
    expect([groupe.conversation(), section.hidden]).toEqual([null, true]);
    groupe.aborder('berta', undefined);
    expect(groupe.conversation()?.replique).not.toBe(bonjour.replique);
  }, 60_000);

  it('ouvre l’étal de qui le tient, avec les refus de l’écran du lieu, et retrouve la rue', () => {
    const { section, villes, etat } = enVille('Quartier des Marchands');
    const groupe = villes[0].visite.groupe!;
    groupe.aborder('om-fraises-des-bois', adresse('marchands', 'boulangerie-des-deux-soeurs'));
    const c = groupe.conversation()!;
    expect(c.replique, 'elle accueille de ses propres mots').toBeNull();
    const lieu = lieuEnVue({ ...etat(), lieuOuvert: true })!.services.find((x) => x.id === 'boulangerie-des-deux-soeurs')!;
    expect(c.reponses.map((r) => [r.id, r.refus !== null])).toEqual([...lieu.gestes.filter((g) => !g.jamais).map((g) => [g.id, g.refus !== null]), ['laisser', false]]);
    groupe.repondre(c.reponses[0].id);
    expect([section.hidden, villes[0].pause, villes[0].fermee], 'l’étal prend l’écran').toEqual([false, true, false]);
  }, 60_000);

  it('quitte la rue pour se battre, et la retrouve à la même place, l’issue gardée', () => {
    vi.useFakeTimers();
    const { section, villes, etat } = enVille('La Marktplatz', partieAuRat());
    villes[0].visite.groupe!.passer('marchands');
    expect(etat().battle, 'le rat attaque').not.toBeNull();
    expect([villes[0].fermee, section.hidden]).toEqual([true, false]);
    const heros = etat().party.map((h) => h.id);
    jouerAuClic(section.querySelector('.combat')!, () => !combatOuvert());
    expect(etat().battle).toBeNull();
    expect(etat().flags).toMatchObject({ rat_battu: true });
    expect(etat().party.map((h) => h.id)).toEqual(heros);
    expect([villes.length, section.hidden]).toEqual([2, true]);
    expect(villes[1].visite.groupe!.lieu()).toBe('marchands');
    expect(villes[1].visite.groupe!.carnet().place).toEqual(PLACE);
  }, 60_000);
});
