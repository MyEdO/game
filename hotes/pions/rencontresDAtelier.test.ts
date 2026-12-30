// @vitest-environment jsdom
/** La vue de la page Rencontres, montée par le gabarit de la rencontre en scène dans chacun de ses états, et ses dialogues.
 *  MyEdO/game#7507, MyEdO/game#6553 */
import { afterEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { apparenceDuCombattant } from '../../src/hote/figurinesEnVue';
import { dialogue } from '../kit/dialogues';
import { monterLeGabarit } from '../kit/gabarits';
import {
  dialogueDesRencontres,
  dessinsDesRencontres,
  rencontresEnScene,
  type DialogueDesRencontres,
  type LigneDesRencontres,
  type PageDesRencontres,
  type RencontreOuverte,
  type TerrainTenu,
} from './rencontresDAtelier';

const OUVERTE: RencontreOuverte = {
  nom: 'Embuscade <du> pont', terrain: 'Pont en forêt', offre: { entrees: [{ cle: 'profil|gobelin', nom: 'Gobelin' }] }, essais: 20, journaux: 0, tiree: false,
  cadence: { tenue: 'manuel', offres: [['manuel', 'Manuel'], ['rapide', 'Rapide'], ['auto', 'Auto']], aide: 'Chaque jet attend.' },
  camps: [
    { camp: 'groupe', titre: 'Alliés', main: 'joueur', lignes: [{ id: 'a1', ids: ['a1'], nom: 'Greta Holz', sousTitre: 'Agitatrice', nombre: 1 }] },
    { camp: 'ennemis', titre: 'Adversaires', main: 'ordinateur', lignes: [{ id: 'e1', ids: ['e1'], nom: 'Otto le Borgne', sousTitre: 'Hors-la-loi', nombre: 1 }, { id: 'e2', ids: ['e2', 'e3', 'e4', 'e5', 'e6'], nom: 'Gobelin', sousTitre: 'Bestiaire', nombre: 5 }] },
  ],
};
const FIGURE = { ...apparenceDuCombattant(combattantDeTest()), camp: 'ennemis' as const };
const ligne = (nom: string, adversaires: number, allies: number, terrain: string): LigneDesRencontres => {
  const camp = (cle: string, n: number) => Array.from({ length: n }, (_, i) => ({ ...FIGURE, id: `${nom}/${cle}${i}` }));
  return { nom, terrain, camps: { ennemis: camp('e', adversaires), groupe: camp('a', allies) } };
};
const LISTE = [ligne('Embuscade <du> pont', 6, 2, 'Pont en forêt'), ligne('La cave de Vogt', 1, 0, 'Égouts'), ligne('Escorte', 0, 1, 'Route'), ligne('Vide', 0, 0, 'Terrain vide')];
const TENU: TerrainTenu = { choisi: null, defait: { annuler: false, retablir: false }, refus: null };
const DESSINS = { icone: () => ({ svg: '' }), fond: () => '', paysage: () => '', portrait: () => '', motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 } };

function monter(page: PageDesRencontres, tenu: Partial<TerrainTenu> = {}): void {
  document.body.innerHTML = monterLeGabarit('rencontreDeScene', rencontresEnScene(page, { ...TENU, ...tenu }), dessinsDesRencontres(page, DESSINS));
}
const $ = (s: string) => document.querySelector<HTMLElement>(s);
const camp = (c: 'groupe' | 'ennemis') => $(`.gs-camp[data-camp="${c}"]`)!;
const gestes = (el: ParentNode) => [...el.querySelectorAll<HTMLElement>('[data-a]')].map((x) => x.dataset.a);
const ouvrir = (plus: Partial<RencontreOuverte> = {}, tenu: Partial<TerrainTenu> = {}) => monter({ liste: LISTE, ouverte: { ...OUVERTE, ...plus } }, tenu);
/** Le réglage du pied nommé `nom` : ce qu'il en dit, et ses gestes. */
const reglage = (nom: string) => {
  const r = [...document.querySelectorAll('.gs-reglage')].find((x) => x.querySelector('b')!.textContent === nom);
  return r && [r.querySelector('small')!.textContent, ...gestes(r)];
};
afterEach(() => { document.body.innerHTML = ''; });

describe('la liste', () => {
  it('vide, dit par où commencer, et son seul bouton en crée une', () => {
    monter({ liste: [] });
    expect([$('.gs-toutes')!.textContent, gestes($('footer')!)]).toEqual(['Aucune rencontre. Commencez-en une, puis ajoutez-y vos personnages et des adversaires.', ['nouvelleRencontre']]);
  });

  it('une carte par rencontre : ses deux camps face à face, ce qu’ils comptent et son terrain', () => {
    monter({ liste: LISTE });
    expect([...document.querySelectorAll<HTMLElement>('[data-a="voirLaRencontre"]')].map((c) => [c.dataset.k, c.querySelector('small')!.textContent, ...[...c.querySelectorAll('.gs-troupe-en-pied')].map((t) => t.querySelectorAll('svg.figurine').length)])).toEqual([
      ['Embuscade <du> pont', '6 adversaires, 2 alliés · Pont en forêt', 2, 6], ['La cave de Vogt', '1 adversaire · Égouts', 0, 1],
      ['Escorte', '1 allié · Route', 1, 0], ['Vide', '0 adversaire · Terrain vide', 0, 0],
    ]);
  });
});

describe('la rencontre ouverte', () => {
  it('son nom s’écrit en tête, un camp de chaque côté du terrain, chaque ligne à sa fiche et à son nombre', () => {
    ouvrir();
    expect($('input.gs-titre')!.getAttribute('value')).toBe('Embuscade <du> pont');
    expect(gestes($('header')!)).toEqual(['nomDeLaRencontre', 'quitterLaRencontre', 'exporterLaRencontre', 'supprimerLaRencontre']);
    expect([...$('.gs-rencontre')!.children].map((x) => x.getAttribute('data-camp') ?? (x.className || x.localName))).toEqual(['header', 'groupe', 'gs-terrain', 'ennemis', 'footer']);
    expect([$('.gs-du-terrain > p')!.textContent, ...gestes($('.gs-terrain')!)]).toEqual(['Pont en forêt', 'changerDeTerrain']);
    const adversaires = camp('ennemis');
    expect(adversaires.querySelector('h2')!.textContent).toBe('Adversaires');
    expect([...adversaires.querySelectorAll('.gs-effectif')].map((l) => [l.querySelector('.gs-elu')!.textContent, l.querySelector('input')!.value, ...[...l.querySelectorAll<HTMLElement>('[data-a]')].map((b) => `${b.dataset.a} ${b.dataset.id}`)])).toEqual([
      ['Otto le BorgneHors-la-loi', '1', 'ficheDeLaRencontre e1', 'moinsDUn e1', 'combienDansLeCamp e1', 'plusDUn e1'], ['GobelinBestiaire', '5', 'ficheDeLaRencontre e2', 'moinsDUn e2', 'combienDansLeCamp e2', 'plusDUn e2'],
    ]);
    expect((['ennemis', 'groupe'] as const).map((c) => [/data-sorte="(\w+)"/.exec(camp(c).querySelector<HTMLElement>('.liste-a-choisir')!.dataset.attrs!)![1], gestes(camp(c)).includes('tirerUneBande')])).toEqual([['ennemis', true], ['groupe', false]]);
  });

  it('chaque camp dit qui le dirige, et le bouton ce qu’il va faire', () => {
    const dit = (allie: 'joueur' | 'ordinateur', ennemis: 'joueur' | 'ordinateur') => {
      ouvrir({ camps: OUVERTE.camps.map((c) => ({ ...c, main: c.camp === 'groupe' ? allie : ennemis })) });
      return [...(['groupe', 'ennemis'] as const).map((c) => camp(c).querySelector<HTMLElement>('[data-a="quiDirige"].tenu')!.dataset.k), $('[data-a="jouerLaRencontre"]')!.textContent];
    };
    expect([dit('joueur', 'ordinateur'), dit('joueur', 'joueur'), dit('ordinateur', 'joueur')].map((x) => x.join(' '))).toEqual(['joueur ordinateur Jouer le combat', 'joueur joueur Jouer le combat', 'ordinateur joueur Jouer le combat']);
    expect(dit('ordinateur', 'ordinateur')).toEqual(['ordinateur', 'ordinateur', 'Regarder le combat']);
    expect(reglage('Cadence'), 'la cadence reste à sa place, « Auto » pressé').toBeDefined();
  });

  it('les trois cadences se choisissent avant de lancer, la tenue dit ce qu’elle fait', () => {
    ouvrir({ cadence: { ...OUVERTE.cadence, tenue: 'rapide', aide: 'Les jets vont seuls.' } });
    expect([...document.querySelectorAll<HTMLElement>('[data-a="cadenceDuCombat"]')].map((b) => [b.dataset.k, b.classList.contains('tenu')])).toEqual([['manuel', false], ['rapide', true], ['auto', false]]);
    expect(reglage('Cadence')![0]).toBe('Les jets vont seuls.');
  });

  it('le portrait d’une ligne montre son personnage, à la teinte de son camp ; une fiche fautive n’en a pas', () => {
    ouvrir({ camps: OUVERTE.camps.map((c) => (c.camp === 'ennemis' ? { ...c, lignes: c.lignes.map((l, i) => (i ? l : { ...l, figure: FIGURE })) } : c)) });
    expect([...document.querySelectorAll('.gs-effectif')].map((l) => l.querySelector('.portrait.ennemis svg') !== null)).toEqual([false, true, false]);
  });

  it('un camp vide ferme « Jouer », la raison sur le bouton, et n’offre pas d’essai ; un pion à déplacer se dit', () => {
    const refus = 'Ajoutez un allié pour jouer.';
    ouvrir({ refus });
    const ferme = (a: string) => [...document.querySelectorAll<HTMLElement>('button')].filter((b) => b.textContent!.startsWith(a)).map((b) => b.getAttribute('aria-disabled') === 'true');
    expect([ferme('Jouer le combat'), $('.gs-appel')!.textContent!.includes(refus), $('[data-a="mesurerLaRencontre"]'), $('.gs-du-terrain > small')!.textContent]).toEqual([[true], true, null, 'Glissez un pion pour le déplacer.']);
    ouvrir({ refus, camps: OUVERTE.camps.map((c) => ({ ...c, lignes: [] })) });
    expect($('.gs-du-terrain > small')).toBeNull();
    expect((['groupe', 'ennemis'] as const).map((c) => gestes(camp(c)).includes('groupeDebutant')), 'sans allié, un groupe prêt à jouer s’offre').toEqual([true, false]);
  });

  it('un tirage encore là offre de tirer à nouveau, à côté', () => {
    ouvrir();
    expect(gestes(camp('ennemis'))).not.toContain('tirerANouveau');
    ouvrir({ tiree: true });
    expect([gestes(camp('ennemis')).includes('tirerANouveau'), gestes(camp('groupe')).includes('tirerANouveau')]).toEqual([true, false]);
  });

  it('l’essai : à jouer, en cours, lu ; le dernier combat, qui y reste debout', () => {
    const lecture = { libelle: 'Difficile', phrase: 'Sur 6 combats, vos alliés en gagnent 2.' };
    ouvrir();
    expect(reglage('Est-ce équilibré ?')).toEqual(['L’ordinateur joue 20 fois ce combat, seul, et vous dit qui gagne.', 'mesurerLaRencontre']);
    ouvrir({ mesure: { enCours: true, joues: 0 } });
    expect(reglage('Essai 1 sur 20')).toEqual(['L’ordinateur joue les deux camps.', 'arreterLaMesure']);
    ouvrir({ mesure: { enCours: true, joues: 6, lecture } });
    expect(reglage('Essai 7 sur 20 · Difficile')).toEqual([lecture.phrase, 'arreterLaMesure']);
    ouvrir({ mesure: { enCours: false, joues: 6, lecture }, journaux: 6 });
    expect(reglage('Difficile')).toEqual([lecture.phrase, 'mesurerLaRencontre', 'lireLesCombats']);
    ouvrir({ journaux: 1, bilan: { issue: 'Le camp allié l’emporte', camps: [{ titre: 'Alliés debout', survivants: [{ nom: 'Greta <Holz>', etat: '9/12 Blessures, À Terre' }] }, { titre: 'Adversaires debout', survivants: [] }] } });
    expect(reglage('Le camp allié l’emporte')).toEqual(['Alliés debout : Greta <Holz> (9/12 Blessures, À Terre). Adversaires debout : personne.', 'lireLesCombats']);
    expect(reglage('Est-ce équilibré ?')!.slice(1)).toEqual(['mesurerLaRencontre']);
  });

  it('un pion choisi sur le terrain se lit à la ligne qui le compte, le refus de sa case en tête ; le déplacement se défait', () => {
    ouvrir({}, { choisi: 'e4', refus: 'La case est prise.', defait: { annuler: true, retablir: false } });
    expect([...document.querySelectorAll('.gs-essai')].map((l) => l.classList.contains('tenu'))).toEqual([false, false, true]);
    expect([$('.gs-refus')!.textContent, [...$('.gs-du-terrain')!.querySelectorAll('button')].map((b) => b.textContent)]).toEqual(['La case est prise.', ['Changer de terrain', 'Annuler', 'Rétablir']]);
  });
});

describe('les dialogues', () => {
  const dialoguer = (d: DialogueDesRencontres) => { document.body.innerHTML = dialogue(dialogueDesRencontres(d)); return document.querySelector<HTMLElement>('.dialogue')!; };

  it('le tirage demande où et combien dangereux ; face à des alliés, des essais l’ajustent', () => {
    const d: DialogueDesRencontres = { sorte: 'tirage', lieux: { entrees: [{ cle: 'foret', nom: 'Forêt' }] }, lieu: 'foret', dangers: [['facile', 'Facile'], ['mortelle', 'Mortelle']], danger: 'mortelle', ajuste: true };
    expect(dialoguer(d).querySelector('.corps > p')!.textContent).toBe('L’ordinateur joue ensuite quelques essais et ajuste leur nombre à vos alliés.');
    const neuf = dialoguer({ ...d, ajuste: false });
    expect(neuf.querySelector('.corps > p')!.textContent).toBe('Sans allié ajouté, le danger est celui de quatre personnages débutants.');
    expect(neuf.querySelector('[aria-pressed="true"]')!.textContent).toBe('Mortelle');
    expect(neuf.querySelector<HTMLInputElement>('[data-filtre]')!.value).toBe('Forêt');
  });

  it('« Ajouter à une rencontre » demande le camp, et laquelle quand il y en a ; elle dit son refus', () => {
    const d = { sorte: 'dans', qui: ['Bella'], rencontres: ['Pont'], vers: 'Pont', camps: [['ennemis', 'Adversaires'], ['groupe', 'Alliés']], camp: 'groupe' } as const;
    const quand = dialoguer(d);
    expect([quand.querySelector<HTMLInputElement>('[data-filtre]')!.value, gestes(quand)]).toEqual(['Pont', ['fermerDialogue', 'campDansLaRencontre', 'campDansLaRencontre', 'fermerDialogue', 'poserDansLaRencontre']]);
    const premiere = dialoguer({ ...d, rencontres: [], vers: '', refus: 'Plus de place.' });
    expect([premiere.querySelector('[data-filtre]'), premiere.querySelector('.glose.avertissement')!.textContent]).toEqual([null, 'Plus de place.']);
  });

  it('le journal d’un combat se lit, ses dés sous chaque coup ; il s’exporte seul ou avec les autres', () => {
    const lu = {
      issue: 'Le camp allié l’emporte', fin: [{ titre: 'Alliés', combattants: ['Greta <Holz> : 9/12 Blessures'] }],
      lignes: [{ texte: '— Round 2 —', details: [], round: true }, { texte: 'Greta <Holz> touche Otto.', details: ['Corps à corps : 12 pour 45'], round: false }],
    };
    const seul = dialoguer({ sorte: 'journaux', rang: 0, combats: ['Combat joué : Le camp allié l’emporte'], lu });
    expect([...seul.querySelector('.journal-lu')!.children].map((x) => x.textContent))
      .toEqual(['Le camp allié l’emporte', '— Round 2 —', 'Greta <Holz> touche Otto.', 'Corps à corps : 12 pour 45', 'Alliés à la fin', 'Greta <Holz> : 9/12 Blessures']);
    expect([...seul.querySelectorAll<HTMLElement>('[data-a="exporterLesJournaux"]')].map((b) => b.dataset.i)).toEqual(['0']);
    const plusieurs = dialoguer({ sorte: 'journaux', rang: 1, combats: ['Combat 1 : gagné', 'Combat 2 : perdu'], lu });
    expect(plusieurs.querySelector<HTMLInputElement>('[data-filtre]')!.value).toBe('Combat 2 : perdu');
    expect([...plusieurs.querySelectorAll<HTMLElement>('[data-a="exporterLesJournaux"]')].map((b) => b.dataset.i)).toEqual([undefined, '1']);
  });

  it('la suppression se confirme, un terrain se quitte pour le vide', () => {
    expect(gestes(dialoguer({ sorte: 'supprimer', nom: 'Pont' }))).toEqual(['fermerDialogue', 'fermerDialogue', 'oublierLaRencontre']);
    expect(gestes(dialoguer({ sorte: 'terrain' }))).toEqual(['fermerDialogue', 'terrainVide']);
  });
});
