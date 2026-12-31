// @vitest-environment jsdom
/** Le carnet du kit monté sans affaire d'enquête, sur les objectifs et les Ambitions du groupe (`objectif/<id>`,
 *  `ambition/<id>`, `zonesDuCarnet` de `src/hote/ecran/carnet.ts`), à la forme des états `objectifs` et `ambition` de la maquette
 *  `carnet` (`hotes/godot/cibles/propositions/sources/maquettes/carnet.ts`) ; le choix d'une Ambition, à son emplacement ou
 *  dans celle qu'il change ; l'intrigue d'un objectif, à la forme de `intrigueEnElement` ; une jauge de campagne. MyEdO/game#7024 ;
 *  MyEdO/game#7025 ; MyEdO/game#7315 ; MyEdO/game#7489 */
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
/** Le carnet qui ne porte que `entrees`. */
const seules = (...entrees: Entite[]) => ({ ...zones, 'carnet.affaires': entrees });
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

it.each([['Suivre', false], ['Suivi', true]] as const)('l’objectif ouvert se suit d’un geste : « %s »', (libelle, presse) => {
  const suivre: Element = { type: 'bouton', id: 'suivre', ton: 'neutre', libelle, jeu: { type: 'epinglerLObjectif', args: ['garde'] }, refus: null, presse, touche: null, focus: false } as never;
  const bouton = monter(undefined, seules(entite('objectif/garde', 'Tenir le poste', [ligne('recit', 'Tenir.'), suivre]))).querySelector('#affaire .plaque')!;
  expect([bouton.textContent, bouton.classList.contains('armee')]).toEqual([libelle, !presse]);
});

it('un indice dit le lieu où il mène parmi ses étiquettes (#4277)', () => {
  const page = monter(undefined, seules(entite('affaire/moulin', 'Le moulin', [entite('indice/lettre', 'La lettre', [puce('genre', 'Indice', null), puce('lieu', 'Mène à', 'Le moulin')])]))).querySelector('#affaire')!;
  expect([...page.querySelectorAll('.indice .etiquette')].map((x) => x.textContent)).toEqual(['Indice', 'Mène à : Le moulin']);
});

it('un objectif sans intrigue garde sa page, ni défilé ni bloc de plus', () => {
  expect(monter().querySelector('#affaire .entree')!.outerHTML).toMatchInlineSnapshot(`"<div class="entree"><div class="tete"><div class="titre gothique" data-primitive="titre" data-texte="affaire">Tenir le poste</div></div><div class="filet" data-primitive="filet"></div><div class="blocs"><section class="bloc recit"><p class="prose" data-primitive="prose" data-texte="récit de l’objectif 1">Tenir le poste sept jours : la garnison paie.</p></section><section class="bloc contrat"><div class="rub" data-primitive="rubrique">Contrat<span class="etiquette rectangle" data-primitive="etiquette">En cours</span></div><div class="libelle-valeur courante" data-primitive="ligne"><div class="rub" data-primitive="rubrique">Poseur</div><div class="valeur texte" data-texte="poseur">Garnison</div></div><div class="libelle-valeur courante" data-primitive="ligne"><div class="rub" data-primitive="rubrique">Montant</div><div class="valeur texte" data-texte="montant">2 CO</div></div><div class="libelle-valeur courante" data-primitive="ligne"><div class="rub" data-primitive="rubrique">Échéance</div><div class="valeur texte" data-texte="echeance">Festag · 23 Pflugzeit 2512 CI</div></div><div class="libelle-valeur courante" data-primitive="ligne"><div class="rub" data-primitive="rubrique">Reste</div><div class="valeur texte" data-texte="restant">24 jours</div></div></section><section class="bloc lieu"><div class="rub" data-primitive="rubrique">Lieu</div><div class="nom-propre moyen gothique" data-primitive="nom" data-texte="lieu">Le Poste</div></section></div></div>"`);
});

/** L'objectif de la garde, qui porte en plus l'intrigue d'éléments `elements`. */
const menee = (...elements: Element[]) => {
  const [garde] = zones['carnet.affaires'];
  return seules({ ...garde, elements: [...garde.elements, entite('intrigue', 'Intrigue', [puce('cible', 'Cible', 'Dame Elviel'), puce('complexite', 'Complexité', 'Mineure'), ...elements])] });
};

it('l’intrigue se lit sous les trois blocs de l’objectif, le tout défilé : la cible, les leviers, ce qui pèse, les actes', () => {
  const page = monter(undefined, menee(
    puce('adhesion', 'Adhésion', 'Sympathie'), puce('rivaux', 'Rivaux', '2'), puce('reponse', 'Réponse attendue', '23 Pflugzeit 2512 CI · 14:30'), ligne('devinee', 'Dame Elviel semble bien disposée.'),
    entite('levier/0', 'La cible cherche un ami', [puce('tactique', 'Tactique', 'Charme'), puce('dr', 'Modificateur', '+2 DR'), puce('contrecoup', 'Contrecoup', '10 %')]),
    entite('levier/1', 'La cible est friande de ragots', [puce('tactique', 'Tactique', 'Ragot'), ligne('sourd', 'La cible y est devenue sourde.')]),
    puce('modificateur/0', 'La cible soupçonne l’intrigant · Ada', '−1 DR'),
    entite('acte/persuader', 'Persuader', [ligne('refus', 'La cible n’a pas encore donné sa réponse.')]), entite('acte/observer', 'Observer la cible', []),
  )).querySelector('#affaire')!;
  expect([...page.querySelector('.entree>.defile')!.children].map((e) => e.className)).toEqual(['blocs', 'intrigue']);
  const [cible, leviers, pese, actes] = page.querySelectorAll('.intrigue>.blocs>.bloc');
  expect([...page.querySelectorAll('.intrigue>.blocs>.bloc')].map((b) => b.querySelector('.rub')!.textContent)).toEqual(['Cible', 'Leviers', 'Ce qui pèse', 'Actes']);
  expect([cible.querySelector('.nom-propre')!.textContent, ...[...cible.querySelectorAll('.libelle-valeur')].map((l) => l.textContent), cible.querySelector('.glose')!.textContent])
    .toEqual(['Dame Elviel', 'ComplexitéMineure', 'AdhésionSympathie', 'Réponse attendue23 Pflugzeit 2512 CI · 14:30', 'Dame Elviel semble bien disposée.']);
  const lignes = (b: ParentNode) => [...b.querySelectorAll('.ligne-de-liste')].map((l) => [l.getAttribute('data-id'), l.querySelector('.n')!.firstChild!.textContent, l.querySelector('.precision')?.textContent ?? null, l.classList.contains('refusee'), [...l.querySelectorAll('.etiquette, .chiffres')].map((e) => e.textContent)]);
  expect(lignes(leviers)).toEqual([
    ['levier/0', 'La cible cherche un ami', 'Charme · Contrecoup 10 %', false, ['+2 DR']],
    ['levier/1', 'La cible est friande de ragots', 'Ragot · La cible y est devenue sourde.', true, []],
  ]);
  expect(lignes(pese).map(([id, , , , fin]) => [id, fin])).toEqual([['rivaux', ['2']], ['modificateur/0', ['−1 DR']]]);
  expect(lignes(actes)).toEqual([
    ['acte/persuader', 'Persuader', 'La cible n’a pas encore donné sa réponse.', true, []],
    ['acte/observer', 'Observer la cible', null, false, []],
  ]);
});

it('une intrigue dont on ne sait rien encore ne montre que sa cible', () => {
  expect([...monter(undefined, menee()).querySelectorAll('.intrigue>.blocs>.bloc')].map((b) => b.querySelector('.rub')!.textContent)).toEqual(['Cible']);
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

it('une jauge de campagne se range sous « Compagnie » ; l’ouverte dit son palier en étiquette et ce qu’il change, une ligne par effet (MyEdO/game#7486)', () => {
  const allegeance = entite('jauge/allegeance', 'Allégeance', [puce('palier', 'Neutres', null), ligne('effet/0', '−1 DR envers les Sigmarites militants'), ligne('effet/1', '−1 DR envers les Ulricains militants')]);
  const corps = monter(undefined, seules(allegeance));
  expect([...corps.querySelectorAll('#rail .rubrique-du-rail')].map((r) => [r.querySelector('.rub')!.textContent, r.querySelector('.plaque')!.textContent])).toEqual([['Compagnie', 'Allégeance']]);
  const page = corps.querySelector('#affaire')!;
  expect([page.querySelector('.titre')!.textContent, page.querySelector('.tete .etiquette')!.textContent, page.querySelector('.bloc .rub')!.textContent]).toEqual(['Allégeance', 'Neutres', 'Ce que cela change']);
  expect(['−1 DR envers les Sigmarites militants', '−1 DR envers les Ulricains militants'].map((x) => page.querySelector('.bloc')!.textContent!.includes(x))).toEqual([true, true]);
});

it('l’objectif secret d’un héros dit à qui il est, et qu’il n’est connu que du joueur (MyEdO/game#5278)', () => {
  const secret = entite('objectif/sceau/gotz', 'Voler le sceau', [ligne('recit', 'Voler le sceau.'), puce('porteur', 'Porteur', 'Gotz'), puce('secret', 'Secret', 'connu de vous seul'), puce('etat', 'En cours', null)]);
  const contrat = monter(undefined, seules(secret)).querySelector('#affaire .bloc.contrat')!;
  expect([...contrat.querySelectorAll('.libelle-valeur')].map((l) => [l.querySelector('.rub')!.textContent, l.querySelector('.valeur')!.textContent])).toEqual([['Porteur', 'Gotz'], ['Secret', 'connu de vous seul']]);
});

it('les rumeurs se rangent sous leur rubrique ; l’ouverte dit ce qu’on raconte, où et quand on l’a entendue, sans contrat (MyEdO/game#7128)', () => {
  const rumeur = entite('rumeur/ruines', 'Les Ruines', [puce('genre', 'Rumeur', null), ligne('recit', 'Des ruines y attendraient.'), puce('neeA', 'Source', 'Le Poste'), puce('jour', 'Nouvelle du', '23 Pflugzeit 2512 CI')]);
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

it('une Ambition offerte se prend aussi comme une autre sorte, et l’étape que le joueur déclare porte son geste à la place de l’étiquette', () => {
  const geste = (id: string, libelle: string, type: string, args: string[]): Element => ({ type: 'bouton', id, libelle, jeu: { type, args }, presse: false, focus: false, detail: null, touche: null, refus: null } as Element);
  const deux = entite('choix/a1', 'Choisir', [entite('ambition/or/a1', 'Faire fortune', [ligne('recit', 'Riche.'), geste('choisir', 'Choisir', 'fixerLAmbition', ['or', 'a1']), geste('choisir/fixe', 'Prendre comme fixe', 'fixerLAmbition', ['or', 'a1', 'fixe'])])]);
  expect([...monter('choix/a1', seules(deux)).querySelectorAll('#affaire [data-id^="choisir"]')].map((b) => [b.textContent, JSON.parse(b.getAttribute('data-jeu')!).args])).toEqual([['Choisir', ['or', 'a1']], ['Prendre comme fixe', ['or', 'a1', 'fixe']]]);

  const page = monter('ambition/songe/a1', seules(entite('ambition/songe/a1', 'Le songe', [entite('etape/vu', 'Le rêve se réalise.', [geste('declarer', 'C’est arrivé', 'declarerLEtape', ['vu', 'a1'])])]))).querySelector('#affaire')!;
  expect(JSON.parse(page.querySelector('.etapes [data-id="declarer"]')!.getAttribute('data-jeu')!)).toEqual({ type: 'declarerLEtape', args: ['vu', 'a1'] });
  expect(page.querySelector('.etapes .etiquette')).toBeNull();
});
