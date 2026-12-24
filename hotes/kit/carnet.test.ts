// @vitest-environment jsdom
/** Le carnet du kit monté sans affaire d'enquête, sur les objectifs et les Ambitions du groupe (`objectif/<id>`,
 *  `ambition/<id>`, `zonesDuCarnet` de `src/hote/ecran.ts`), à la forme des états `objectifs` et `ambition` de la maquette
 *  `carnet` (`hotes/godot/cibles/propositions/sources/maquettes/carnet.ts`) ; le choix d'une Ambition, à son emplacement ou
 *  dans celle qu'il change. MyEdO/game#7024 ; MyEdO/game#7025 ; MyEdO/game#7315 */
import { expect, it } from 'vitest';
import type { Element, Entite } from '../../src/hote/elements';
import { carnet } from './carnet';
import type { DessinsDeLHote } from './elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i class="portrait" data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const puce = (id: string, libelle: string, valeur: string | null): Element => ({ type: 'puce', id, ton: 'neutre', libelle, valeur, detail: null, jeu: null });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });
const ligne = (id: string, texte: string): Element => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });
const zones = {
  'carnet.titre': [entite('carnet', 'Carnet d’enquête', [])],
  'carnet.affaires': [
    entite('objectif/garde', 'Tenir le poste', [
      ligne('recit', 'Tenir le poste sept jours : la garnison paie.'),
      puce('poseur', 'Poseur', 'Garnison'), puce('montant', 'Montant', '2 CO'), puce('echeance', 'Échéance', 'Festag · 23 Pflugzeit 2512 CI'),
      puce('restant', 'Reste', '24 jours'), puce('etat', 'En cours', null), puce('lieu', 'Lieu', 'Le Poste'),
    ]),
    entite('ambition/carte', 'Trouver une carte.', [
      entite('etape/premiere', 'Une carte en main.', [puce('franchie', 'Franchie', null)]),
      entite('etape/seconde', 'La cité trouvée.', []),
    ]),
  ],
};
const monter = (pressee?: string, z: Parameters<typeof carnet>[0] = zones) => {
  document.body.innerHTML = carnet(z, dessins, pressee ? { pressee } : {});
  return document.body;
};

it('le rail range les objectifs et les Ambitions sous leur rubrique, chacun à son titre, l’ouvert armé', () => {
  const rail = monter().querySelector('#rail')!;
  expect([...rail.querySelectorAll('.rubrique-du-rail')].map((r) => [r.querySelector('.rub')!.textContent, [...r.querySelectorAll('.plaque')].map((p) => [p.getAttribute('data-id'), p.textContent, p.classList.contains('armee')])]))
    .toEqual([['Objectifs', [['objectif/garde', 'Tenir le poste', true]]], ['Ambitions', [['ambition/carte', 'Trouver une carte.', false]]]]);
});

it('l’objectif ouvert : son titre, puis son récit, son contrat (échéance et jours restants, état) et son lieu en trois blocs', () => {
  const page = monter().querySelector('#affaire')!;
  expect(page.querySelector('.titre')!.textContent).toBe('Tenir le poste');
  expect([...page.querySelectorAll('.blocs>.bloc')].map((b) => b.className)).toEqual(['bloc recit', 'bloc contrat', 'bloc lieu']);
  expect(page.querySelector('.bloc.recit')!.textContent).toBe('Tenir le poste sept jours : la garnison paie.');
  const contrat = page.querySelector('.bloc.contrat')!;
  expect(contrat.querySelector('.rub .etiquette')!.textContent).toBe('En cours');
  expect([...contrat.querySelectorAll('.libelle-valeur')].map((l) => [l.querySelector('.rub')!.textContent, l.querySelector('.valeur')!.textContent]))
    .toEqual([['Poseur', 'Garnison'], ['Montant', '2 CO'], ['Échéance', 'Festag · 23 Pflugzeit 2512 CI'], ['Reste', '24 jours']]);
  expect(page.querySelector('.bloc.lieu .nom-propre')!.textContent).toBe('Le Poste');
});

it('l’Ambition ouverte : son avancement, ses étapes en liste cochée, la franchie à la coche, l’autre à franchir', () => {
  const page = monter('ambition/carte').querySelector('#affaire')!;
  expect(page.querySelector('.titre')!.textContent).toBe('Trouver une carte.');
  expect(page.querySelector('.sous-titre')!.textContent).toBe('1/2 franchies');
  expect([...page.querySelectorAll('.etapes .ligne-de-liste')].map((e) => [e.getAttribute('data-id'), !!e.querySelector('.coche'), e.querySelector('.etiquette')!.textContent]))
    .toEqual([['etape/premiere', true, 'Franchie'], ['etape/seconde', false, 'À franchir']]);
});

/** Le choix d'une Ambition par `a1`, qui en offre une. */
const choix = entite('choix/a1', 'Choisir l’Ambition d’Ada', [
  puce('accomplissement', 'Une fois accomplie', '250 PX'),
  entite('ambition/or/a1', 'Faire fortune', [
    ligne('recit', 'Repartir riche.'),
    { type: 'bouton', id: 'choisir', libelle: 'Choisir', jeu: { type: 'fixerLAmbition', args: ['or', 'a1'] }, presse: false, focus: false, detail: null, touche: null, refus: null },
    entite('etape/bourse', 'Posséder 10 CO.', []),
  ]),
]);
/** Le carnet qui ne porte que `entrees`. */
const seules = (...entrees: Entite[]) => ({ ...zones, 'carnet.affaires': entrees });

it('un emplacement libre se range aux Ambitions ; ouvert, il dit ce que l’Ambition rapporte et offre chacune, son récit, ses étapes et le geste qui la choisit', () => {
  const page = monter('choix/a1', seules(choix)).querySelector('#affaire')!;
  expect(document.querySelector('#rail .rubrique-du-rail .plaque')!.textContent).toBe('Choisir l’Ambition d’Ada');
  expect(page.querySelector('.libelle-valeur .valeur')!.textContent).toBe('250 PX');
  const offerte = page.querySelector('[data-id="ambition/or/a1"]')!;
  expect([offerte.querySelector('.glose')!.textContent, offerte.querySelector('[data-id="etape/bourse"]')!.textContent]).toEqual(['Repartir riche.', 'Posséder 10 CO.']);
  expect(JSON.parse(offerte.querySelector('[data-id="choisir"]')!.getAttribute('data-jeu')!)).toEqual({ type: 'fixerLAmbition', args: ['or', 'a1'] });
});

it('une Ambition tenue qui se change ouvre son choix, le rail restant sur elle ; avancée, « Changer » est fermé et dit pourquoi ; accomplie, elle le dit', () => {
  const tenue = (...e: Element[]) => seules(entite('ambition/carte/a1', 'Trouver une carte.', [...e, entite('etape/une', 'Une carte.', [])]));
  const changer = monter('ambition/carte/a1', tenue(choix)).querySelector('#affaire [data-id="choix/a1"]')!;
  expect([changer.textContent, changer.getAttribute('data-a')]).toEqual(['Changer', 'presse']);
  const ouvert = monter('choix/a1', tenue(choix));
  expect([ouvert.querySelector('#affaire .titre')!.textContent, ouvert.querySelector('#rail .armee')!.textContent]).toEqual(['Choisir l’Ambition d’Ada', 'Trouver une carte.']);

  const page = monter('ambition/carte/a1', tenue(ligne('refus', 'Elle a avancé.'))).querySelector('#affaire')!;
  expect([page.querySelector('.plaque')!.classList.contains('fermee'), page.querySelector('.glose')!.textContent]).toEqual([true, 'Elle a avancé.']);
  expect(monter('ambition/carte/a1', tenue(puce('accomplie', 'Accomplie', null))).querySelector('#affaire .tete .etiquette')!.textContent).toBe('Accomplie');
});

it('les rumeurs se rangent sous leur rubrique ; l’ouverte dit ce qu’on raconte, où et quand on l’a entendue, sans contrat (MyEdO/game#7128)', () => {
  const rumeur = entite('rumeur/ruines', 'Les Ruines', [puce('genre', 'Rumeur', null), ligne('recit', 'Des ruines y attendraient.'), puce('neeA', 'Entendue à', 'Le Poste'), puce('jour', 'Nouvelle du', '23 Pflugzeit 2512 CI')]);
  const page = monter('rumeur/ruines', seules(...zones['carnet.affaires'], rumeur));
  const rubriques = [...page.querySelectorAll('#rail .rubrique-du-rail')];
  expect(rubriques.map((r) => r.querySelector('.rub')!.textContent)).toEqual(['Objectifs', 'Ambitions', 'Rumeurs']);
  expect([...rubriques[2].querySelectorAll('.plaque')].map((p) => p.textContent)).toEqual(['Les Ruines']);
  expect(page.querySelector('#affaire .titre')!.textContent).toBe('Les Ruines');
  expect(page.querySelector('#affaire .bloc.recit')!.textContent).toBe('Des ruines y attendraient.');
  const contrat = page.querySelector('#affaire .bloc.contrat')!;
  expect(contrat.textContent).not.toContain('Contrat');
  expect([...contrat.querySelectorAll('.libelle-valeur')].map((l) => l.querySelector('.valeur')!.textContent)).toEqual(['Le Poste', '23 Pflugzeit 2512 CI']);
});
