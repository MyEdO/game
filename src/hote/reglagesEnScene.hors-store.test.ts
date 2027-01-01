/** Les réglages d'une partie en scène (`reglagesEnScene`, MyEdO/game#7875) : les règles offertes par famille, ce que le joueur en change. */
import { expect, it } from 'vitest';
import { OPTIONAL_RULES } from '../noyau/index';
import { stockageEnMemoire } from '../lib/stockage.testkit';
import { jouerUnReglage, reglagesEnScene } from './reglages';
import type { JeuQuiSeRegle } from './reglesMaison';

const JEU: JeuQuiSeRegle = { id: 'essai', composition: { regles: {} } };
const lus = (s: ReturnType<typeof stockageEnMemoire>) => reglagesEnScene(s, JEU, null);
const regle = (s: ReturnType<typeof stockageEnMemoire>, id: string) => lus(s).familles.flatMap((f) => f.regles).find((r) => r.id === id)!;

it('chaque règle est dans la famille de son groupe, une fois', () => {
  const ids = lus(stockageEnMemoire()).familles.flatMap((f) => f.regles.filter((r) => r.maison !== null).map((r) => `${f.nom}/${r.id}`));
  expect(ids.length).toBeGreaterThan(200);
  expect(new Set(ids).size).toBe(ids.length);
  const groupes = new Map<string, string>(OPTIONAL_RULES.map((r) => [r.id, r.group]));
  expect(ids.filter((x) => !x.startsWith(`${groupes.get(x.slice(x.indexOf('/') + 1))}/`))).toEqual([]);
});

it('une règle changée le dit, garde à lire sa valeur de départ, et y revient par son geste', () => {
  const s = stockageEnMemoire();
  const { depart } = regle(s, 'penurie-d-eau');
  expect([regle(s, 'penurie-d-eau').changee, depart.lecture]).toEqual([false, 'Non']);
  jouerUnReglage(s, JEU, { type: 'regle', args: ['penurie-d-eau', true] }, null);
  expect([regle(s, 'penurie-d-eau').changee, regle(s, 'penurie-d-eau').depart.lecture]).toEqual([true, 'Non']);
  jouerUnReglage(s, JEU, depart.remettre, null);
  expect(regle(s, 'penurie-d-eau').changee).toBe(false);
});

it('une règle que le jeu ouvert règle part de sa valeur, non de celle du livre, et y revient', () => {
  const s = stockageEnMemoire(), duJeu: JeuQuiSeRegle = { id: 'assoiffe', composition: { regles: { 'penurie-d-eau': true } } };
  const lue = () => reglagesEnScene(s, duJeu, null).familles.flatMap((f) => f.regles).find((r) => r.id === 'penurie-d-eau')!;
  expect(lue()).toMatchObject({ changee: false, depart: { lecture: 'Oui', duLivre: false } });
  jouerUnReglage(s, duJeu, { type: 'regle', args: ['penurie-d-eau', false] }, null);
  expect(lue().changee).toBe(true);
  jouerUnReglage(s, duJeu, lue().depart.remettre, null);
  expect(lue().changee).toBe(false);
});

it('un nombre se lit à la virgule', () => {
  expect(regle(stockageEnMemoire(), 'eclairage-seuil-pleine-lumiere').lecture).toMatch(/^0,\d+$/);
});

it('aucune règle ne montre au joueur la référence de son livre à la ligne', () => {
  expect(lus(stockageEnMemoire()).familles.flatMap((f) => f.regles).filter((r) => /\bl\.\s?\d/.test(`${r.nom} ${r.aide}`)).map((r) => r.id)).toEqual([]);
});
