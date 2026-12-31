// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { carte, cartouche } from './figures';
import { rond, picto } from '../kit/kit';
import { uneFois, cadre, caseObjet, jauge, medaillon, onglets, outil, plaque, rondEnMarque, sceau } from './primitives';
import { puce } from '../kit/listes';
import { mention } from './primitives';
import { fondDeCarton } from './ecran';
import { colonne } from './primitives';
import { rangDePas, reserves } from './primitives';
import { ligne } from '../kit/textes';

/** Le fragment HTML `html` posé dans un conteneur. */
const poser = (html: string) => {
  const hote = document.createElement('div');
  hote.innerHTML = html;
  return hote;
};

describe('les pièces de base de l’ancien kit', () => {
  it('le sceau écrit un chiffre, nombre ou chiffres écrits, et grave un pictogramme', () => {
    const contenu = (c: Parameters<typeof sceau>[0]) => poser(sceau(c, 'grand')).querySelector('.sceau')!;
    expect([contenu(7), contenu('05')].map((e) => e.querySelector('b')?.textContent)).toEqual(['7', '05']);
    expect(contenu({ trace: '<path d="M0 0"/>' }).querySelector('svg[data-primitive="picto"]')).not.toBeNull();
    expect(contenu('').children.length).toBe(0);
  });

  it('le rond en marque est une image nommée à l’habit du rond, qui ne se presse pas', () => {
    const r = poser(rondEnMarque({ trace: '<path d="M1 1h2"/>' }, 'Fait', 'menu', true));
    const m = r.querySelector<HTMLElement>('.bouton-rond')!;
    expect([r.querySelector('button'), m.tagName, m.getAttribute('role'), m.getAttribute('aria-label'), m.dataset.bulle]).toEqual([null, 'SPAN', 'img', 'Fait', undefined]);
    expect(m.className).toBe(poser(rond({ trace: '<path d="M1 1h2"/>' }, 'Fait', '', 'menu', { arme: true })).querySelector('button')!.className);
  });

  it('le pictogramme peint un tracé nu au trait de la primitive qui le porte, et laisse une pièce peinte telle quelle', () => {
    const trace = { trace: '<path d="M4 4h16"/>' };
    const peint = (html: string) => {
      const svg = poser(html).querySelector('svg[data-primitive="picto"]')!;
      return ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'].map((a) => svg.getAttribute(a));
    };
    expect(peint(picto(trace))).toEqual(['none', 'currentColor', '1.6', 'round', 'round']);
    expect(peint(picto(trace, 15, '', 2.2))[2]).toBe('2.2');
    expect([plaque('Partir', '', { icone: trace }), rond(trace, 'Fait', '', 'menu'), rond(trace, 'Fait', '', 'petit'), sceau(trace, 'grand'), puce(trace)].map((h) => peint(h)[2])).toEqual(['1.7', '3', '1.6', '1.9', '2']);
    expect(peint(picto({ svg: '<path fill="currentColor" d="M4 4h16"/>' }))).toEqual([null, null, null, null, null]);
  });

  it('la plaque est un bouton : fermée, il ne se presse pas ; armée, elle porte l’appel principal', () => {
    const fermee = poser(plaque('Partir', 'data-a="partir"', { fermee: true })).querySelector('button')!;
    const armee = poser(plaque('Partir', 'data-a="partir"', { armee: true })).querySelector('button')!;
    expect(fermee.disabled).toBe(true);
    expect(fermee.classList.contains('fermee')).toBe(true);
    expect(armee.disabled).toBe(false);
    expect(armee.classList.contains('armee')).toBe(true);
    expect(armee.dataset.a).toBe('partir');
  });

  it('la jauge borne sa part entre vide et pleine, et sa part prévue au reste', () => {
    const largeur = (part: number) => poser(jauge(part)).querySelector<HTMLElement>('.jauge > i')!.style.width;
    expect([largeur(-1), largeur(0.25), largeur(2)]).toEqual(['0%', '25%', '100%']);
    expect(poser(jauge(0.75, { ajout: 0.5 })).querySelector<HTMLElement>('.jauge > u')!.style.width).toBe('25%');
  });

  it('le rang de pas compte ses pas pleins puis vides, bornés à son total, et se dit', () => {
    const pas = (pleins: number) => poser(rangDePas({ pleins, total: 4 })).querySelector<HTMLElement>('.pas')!;
    expect([...pas(3).children].map((i) => i.classList.contains('vide'))).toEqual([false, false, false, true]);
    expect([...pas(9).children].every((i) => !i.classList.contains('vide'))).toBe(true);
    expect(pas(-2).getAttribute('aria-label')).toBe('0 sur 4');
  });

  it('la mesure porte son libellé, sa valeur et, collée dessous, sa jauge', () => {
    const m = poser(ligne({ libelle: 'Blessures', valeur: '7 / 8', variante: 'mesure', format: 'nombre', dessous: jauge(7 / 8, { taille: 'forte' }) })).querySelector('.libelle-valeur.mesure')!;
    expect([...m.children].map((e) => e.className)).toEqual(['rub', 'valeur nombre', 'jauge cire forte']);
    expect([m.querySelector('.rub')?.textContent, m.querySelector('.valeur')?.textContent]).toEqual(['Blessures', '7 / 8']);
  });

  it('l’outil est un bouton qui dit son écran ouvert ; fermé, il ne se presse pas', () => {
    const ouvert = poser(outil({ trace: '<path d="M1 1h2"/>' }, 'Carte', 'data-a="carte"', { ouvert: true })).querySelector('button')!;
    const ferme = poser(outil({ trace: '<path d="M1 1h2"/>' }, 'Carte', '', { ferme: true })).querySelector('button')!;
    expect([ouvert.getAttribute('aria-pressed'), ouvert.disabled, ouvert.textContent]).toEqual(['true', false, 'Carte']);
    expect(ferme.disabled).toBe(true);
  });

  it('la carte de choix est un bouton : choisie, elle se distingue de l’armée ; fermée, elle ne se presse pas et dit son refus', () => {
    const choisie = poser(carte({ nom: 'Bjorn', sous: 'Chasseur', attrs: 'data-id="b"', choisie: true, corps: '<p>13 / 13</p>' })).querySelector('button')!;
    expect(choisie.querySelector<HTMLElement>('.n')!.style.getPropertyValue('--signes'), 'le corps du nom se mesure à ses signes').toBe('5');
    expect([choisie.getAttribute('aria-pressed'), choisie.classList.contains('choisie'), choisie.classList.contains('armee')]).toEqual(['true', true, false]);
    expect(choisie.querySelector('.qui > .c + .corps-de-carte > p')?.textContent).toBe('13 / 13');
    const fermee = poser(carte({ nom: 'Bjorn', sous: 'Chasseur', attrs: '', fermee: true, titre: 'Il attend au hameau.' })).querySelector('button')!;
    expect([fermee.disabled, fermee.dataset.bulle, fermee.getAttribute('aria-pressed')]).toEqual([true, 'Il attend au hameau.', 'false']);
  });

  it('la mention d’une chose de règle : une pastille à son genre, une Caractéristique en rectangle, un État à la cire, son rang à sa suite', () => {
    const m = (html: string) => poser(html).querySelector<HTMLElement>('[data-primitive="mention"]')!;
    const formes = ([['talent', 'Sixième sens', null], ['trait', 'Protectrice', 2], ['caracteristique', 'CC', '+5'], ['etat', 'À Terre', 1]] as const).map(([genre, nom, rang]) => m(mention({ genre, nom, rang })));
    expect(formes.map((e) => [e.dataset.genre, e.className, e.firstChild!.textContent, e.querySelector('em')?.textContent ?? null])).toEqual([
      ['talent', 'etiquette pastille mention', 'Sixième sens', null], ['trait', 'etiquette pastille mention', 'Protectrice', '2'],
      ['caracteristique', 'etiquette rectangle mention', 'CC', '+5'], ['etat', 'etiquette pastille mention cire', 'À Terre', '1'],
    ]);
  });

  it('la mention dit ses états : choisie au laiton, refusée au fer et son refus en bulle, ce qui dessert au sang ; elle porte son aperçu et son geste', () => {
    const m = (html: string) => poser(html).querySelector<HTMLElement>('[data-primitive="mention"]')!;
    const etats = [m(mention({ genre: 'etat', nom: 'À Terre', choisie: true })), m(mention({ genre: 'sort', nom: 'Dard', refus: 'Déjà connu' })), m(mention({ genre: 'trait', nom: 'Lente', malus: true }))];
    expect(etats.map((e) => [e.className, e.dataset.bulle ?? null])).toEqual([
      ['etiquette pastille mention or choisie', null], ['etiquette pastille mention fer refusee', 'Déjà connu'], ['etiquette pastille mention malus', null],
    ]);
    const ouvrable = m(mention({ genre: 'talent', nom: 'Seconde vue', apercu: { nom: 'Seconde vue', nature: 'Talent' }, attrs: 'data-jeu="{}"' }));
    expect([JSON.parse(ouvrable.dataset.apercu!), ouvrable.dataset.jeu]).toEqual([{ nom: 'Seconde vue', nature: 'Talent' }, '{}']);
  });

  it('les réserves disent le nom et la valeur de chaque jeton au survol, et marquent l’épuisée', () => {
    const r = poser(reserves([{ valeur: 2, icone: '', nom: 'Destin' }, { valeur: 0, icone: '', nom: 'Résilience' }]));
    expect([...r.querySelectorAll<HTMLElement>('.res')].map((e) => [e.dataset.bulle, e.classList.contains('vide')])).toEqual([['Destin : 2', false], ['Résilience : 0', true]]);
    const ouverte = poser(reserves([{ valeur: 1, icone: '', nom: 'Chance', bulle: '<span class="bulle-refus">Chance : 1</span>' }]));
    expect(ouverte.querySelector('.res > .bulle-refus')!.textContent).toBe('Chance : 1');
  });

  it('le cartouche de titre porte un médaillon inerte, de fer ; celui d’une ligne, de laiton', () => {
    expect(poser(cartouche({ icone: { trace: '<path/>' }, nom: 'Grisefosse', taille: 'titre' })).querySelector('.cartouche .medaillon')!.className).toContain('fer');
    expect(poser(cartouche({ icone: { trace: '<path/>' }, nom: 'Grisefosse', taille: 'titre' })).querySelector('.medaillon.inerte')).not.toBeNull();
    expect(poser(cartouche({ icone: { trace: '<path/>' }, nom: 'Forge' })).querySelector('.cartouche .medaillon.laiton')).not.toBeNull();
  });

  it('le médaillon d’un titre est inerte et de fer ; visé, il le dit', () => {
    expect(poser(medaillon({ trace: '<path/>' }, { taille: 'grand', inerte: true, vise: true })).querySelector('.medaillon')!.className.split(/\s+/)).toEqual(expect.arrayContaining(['fer', 'inerte', 'vise']));
  });

  it('le cadre pose son contenu dans son fond, et son ruban sur lui', () => {
    const c = poser(cadre('<p>corps</p>', { ruban: 'Titre', fond: 'parchemin' })).firstElementChild!;
    expect(c.querySelector(':scope > .fond.parchemin > p')?.textContent).toBe('corps');
    expect(c.querySelector(':scope > .ruban')?.textContent).toBe('Titre');
  });

  it('la case d’objet montre son pictogramme, son compte et son nom ; un `refus` la ferme et se dit en bulle', () => {
    const c = poser(caseObjet({ icone: { trace: '<path d="M1 1h2"/>' }, nom: 'Potion <soin>', apercu: { nom: 'Potion' }, compte: 3, attrs: 'data-a="utiliser"', refus: 'Sac plein' }));
    const boite = c.querySelector<HTMLButtonElement>('.case-objet.petite > button.boite-objet')!;
    expect([boite.disabled, boite.dataset.bulle, boite.dataset.a, boite.querySelector('em')?.textContent]).toEqual([true, 'Sac plein', 'utiliser', '3']);
    expect(c.querySelector('.nom-objet')?.textContent).toBe('Potion <soin>');
    expect(poser(caseObjet({ nom: 'Vide', apercu: { nom: 'Vide' } })).querySelector('.case-objet.vide > span.boite-objet > svg')).toBeNull();
  });

  it('les onglets font de l’actif le ruban, des autres des plaques qui portent leur clé', () => {
    const o = poser(onglets([['talents', 'Talents'], ['sorts', 'Sorts']], 'talents')).querySelector('.onglets')!;
    expect(o.querySelector(':scope > .ruban')?.textContent).toBe('Talents');
    expect([...o.querySelectorAll<HTMLButtonElement>(':scope > button.plaque')].map((b) => [b.dataset.a, b.dataset.k])).toEqual([['onglet', 'sorts']]);
  });

  it('un onglet dit son compte, zéro compris, et joue le geste que `geste` nomme', () => {
    const o = poser(onglets([['pj', 'Joueurs', 4], ['pnj', 'PNJ', 0], ['autres', 'Autres']], 'pj', { geste: 'lieu' })).querySelector('.onglets')!;
    expect([...o.children].map((x) => x.querySelector('em.chiffres')?.textContent)).toEqual(['4', '0', undefined]);
    expect([...o.querySelectorAll<HTMLButtonElement>('button.plaque')].map((b) => [b.dataset.a, b.dataset.k])).toEqual([['lieu', 'pnj'], ['lieu', 'autres']]);
  });

  it('les onglets et la colonne posent chaque part dans la place que `place` nomme, par son id', () => {
    const place = (nom: string) => `data-place="panneau/${nom}"`;
    const o = poser(onglets([['talents', 'Talents'], ['sorts', 'Sorts']], 'talents', { place })).querySelector('.onglets')!;
    expect([...o.querySelectorAll<HTMLElement>(':scope > .place')].map((p) => [p.dataset.place, p.firstElementChild?.className.split(' ')[0]])).toEqual([['panneau/talents', 'ruban'], ['panneau/sorts', 'plaque']]);
    const c = poser(colonne({ tete: 'Titre', corps: 'Corps', place })).querySelector('.colonne-de-panneau')!;
    expect([...c.querySelectorAll<HTMLElement>(':scope > .place')].map((p) => p.dataset.place)).toEqual(['panneau/tete', 'panneau/corps']);
    expect([...poser(colonne({ tete: 'Titre' })).querySelectorAll<HTMLElement>('.place')].map((p) => p.dataset.place)).toEqual(['tete']);
  });

  it('le fond du carton pose sa vignette, sa tête, son texte et ses gestes à leurs places', () => {
    const f = poser(fondDeCarton({ vignette: '<svg></svg>', titre: 'Le pont', surTitre: 'Salle 1', texte: '<p>Récit</p>', gestes: '<button>Continuer</button>' }));
    expect([...f.querySelectorAll<HTMLElement>(':scope > .place-carton')].map((p) => p.dataset.place)).toEqual(['vignette', 'tete', 'texte', 'gestes']);
    expect(f.querySelector('[data-place="vignette"] > svg')).not.toBeNull();
    expect(f.querySelector('[data-place="tete"] .nom-propre')?.textContent).toBe('Le pont');
    expect(f.querySelector('[data-place="gestes"] > .gestes > button')?.textContent).toBe('Continuer');
  });
});

it('ce qui se joue une fois se rejoue après un échec, jamais après une réussite (MyEdO/game#7810)', () => {
  const essais: string[] = [];
  const ouvrir = uneFois(() => {
    essais.push(essais.length ? 'ouverte' : 'coupure');
    if (essais.length === 1) throw new Error('coupure');
  });
  expect(ouvrir).toThrow('coupure');
  ouvrir();
  ouvrir();
  expect(essais).toEqual(['coupure', 'ouverte']);
});
