// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { bourse, carte, cartouche } from './figures';
import {
  apercuDe,
  cadre,
  caseObjet,
  esc,
  jauge,
  medaillon,
  moinsPlus,
  onglets,
  outil,
  plaque,
  portrait,
  reposerLesRondsDuZoom,
  rond,
  rondsDuZoom,
  signets,
  picto,
} from './kit';
import {
  ligneDeListe,
  mention,
  plierLesLignes,
  puce,
  defilerAuBesoin,
  montrerLesCochees,
} from './listes';
import { fondDeCarton } from './ecran';
import { colonne, defile } from './pages';
import { rangDePas, reglette, reserves, sceau } from './marques';
import { champ, segments } from './saisies';
import { glose, ligne } from './textes';

/** Le fragment HTML `html` posé dans un conteneur. */
const poser = (html: string) => {
  const hote = document.createElement('div');
  hote.innerHTML = html;
  return hote;
};

describe('les primitives du kit', () => {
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

  it('la réglette borne sa part entre vide et pleine', () => {
    const curseur = (part: number) => poser(reglette(part)).querySelector<HTMLElement>('.reglette > i')!.style.left;
    expect([curseur(-1), curseur(0.5), curseur(3)]).toEqual(['0%', '50%', '100%']);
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

  it('le rond est un bouton nommé : fermé, il ne se presse pas ; il porte un pictogramme ou un chiffre', () => {
    const ferme = poser(rond({ trace: '<path d="M1 1h2"/>' }, 'Journal', 'data-a="journal"', 'moyen', { ferme: true })).querySelector('button')!;
    expect([ferme.disabled, ferme.getAttribute('aria-label'), ferme.dataset.a]).toEqual([true, 'Journal', 'journal']);
    expect(poser(rond(2, 'Deux', '')).querySelector('button > div > b')?.textContent).toBe('2');
  });

  it('le rond en marque est une image nommée à l’habit du rond, qui ne se presse pas', () => {
    const r = poser(rond({ trace: '<path d="M1 1h2"/>' }, 'Fait', '', 'menu', { arme: true, marque: true }));
    const m = r.querySelector<HTMLElement>('.bouton-rond')!;
    expect([r.querySelector('button'), m.tagName, m.getAttribute('role'), m.getAttribute('aria-label'), m.dataset.bulle]).toEqual([null, 'SPAN', 'img', 'Fait', undefined]);
    expect(m.className).toBe(poser(rond({ trace: '<path d="M1 1h2"/>' }, 'Fait', '', 'menu', { arme: true })).querySelector('button')!.className);
  });

  it('l’outil est un bouton qui dit son écran ouvert ; fermé, il ne se presse pas', () => {
    const ouvert = poser(outil({ trace: '<path d="M1 1h2"/>' }, 'Carte', 'data-a="carte"', { ouvert: true })).querySelector('button')!;
    const ferme = poser(outil({ trace: '<path d="M1 1h2"/>' }, 'Carte', '', { ferme: true })).querySelector('button')!;
    expect([ouvert.getAttribute('aria-pressed'), ouvert.disabled, ouvert.textContent]).toEqual(['true', false, 'Carte']);
    expect(ferme.disabled).toBe(true);
  });

  it('le −/+ ferme le rond du bord atteint', () => {
    const r = poser(moinsPlus('<b>0</b>', { dessins: { moins: { trace: '<path/>' }, plus: { trace: '<path/>' } }, attrsMoins: 'data-a="moins"', attrsPlus: 'data-a="plus"', moins: false }));
    expect([...r.querySelectorAll('button')].map((b) => [b.dataset.a, b.disabled])).toEqual([['moins', true], ['plus', false]]);
  });

  it('les ronds du zoom reposés gardent le focus sur le rond qui le tenait, sauf fermé à sa borne (#6549)', () => {
    const dessins = { zoomAvant: { trace: '<path/>' }, zoomArriere: { trace: '<path/>' } };
    const hote = poser(rondsDuZoom(dessins));
    document.body.append(hote);
    /** Le rond de la pile posée qui tient le focus. */
    const focus = () => [...hote.querySelectorAll<HTMLElement>('[data-zoom]')].find((b) => b === document.activeElement)?.dataset.zoom ?? null;
    hote.querySelector<HTMLButtonElement>('[data-zoom="1"]')!.focus();
    reposerLesRondsDuZoom(hote.querySelector('.ronds-du-zoom')!, rondsDuZoom(dessins, { eloigner: false }));
    expect([hote.querySelectorAll('.ronds-du-zoom').length, focus()]).toEqual([1, '1']);
    reposerLesRondsDuZoom(hote.querySelector('.ronds-du-zoom')!, rondsDuZoom(dessins, { rapprocher: false }));
    expect([hote.querySelector<HTMLButtonElement>('[data-zoom="1"]')!.disabled, focus()]).toEqual([true, null]);
    hote.remove();
  });

  it('la carte de choix est un bouton : choisie, elle se distingue de l’armée ; fermée, elle ne se presse pas et dit son refus', () => {
    const choisie = poser(carte({ nom: 'Bjorn', sous: 'Chasseur', attrs: 'data-id="b"', choisie: true, corps: '<p>13 / 13</p>' })).querySelector('button')!;
    expect(choisie.querySelector<HTMLElement>('.n')!.style.getPropertyValue('--signes'), 'le corps du nom se mesure à ses signes').toBe('5');
    expect([choisie.getAttribute('aria-pressed'), choisie.classList.contains('choisie'), choisie.classList.contains('armee')]).toEqual(['true', true, false]);
    expect(choisie.querySelector('.qui > .c + .corps-de-carte > p')?.textContent).toBe('13 / 13');
    const fermee = poser(carte({ nom: 'Bjorn', sous: 'Chasseur', attrs: '', fermee: true, titre: 'Il attend au hameau.' })).querySelector('button')!;
    expect([fermee.disabled, fermee.dataset.bulle, fermee.getAttribute('aria-pressed')]).toEqual([true, 'Il attend au hameau.', 'false']);
  });

  it('les segments font de chaque valeur un bouton à sa clé, la tenue pressée', () => {
    const s = poser(segments([['fer', 'Fer'], ['bois', 'Bois']], 'bois', 'data-a="matiere"'));
    expect([...s.querySelectorAll('button')].map((b) => [b.dataset.a, b.dataset.k, b.getAttribute('aria-pressed')])).toEqual([['matiere', 'fer', 'false'], ['matiere', 'bois', 'true']]);
  });

  it('les signets font de chaque section un bouton à sa clé, l’ouverte pressée', () => {
    const s = poser(signets([{ id: 'tests', nom: 'Tests', compte: 11 }, { id: 'combat', nom: 'Combat' }], 'combat'));
    expect([...s.querySelectorAll('button')].map((b) => [b.dataset.k, b.getAttribute('aria-pressed')])).toEqual([['tests', 'false'], ['combat', 'true']]);
    expect(poser(signets([{ id: 'tests', nom: 'Tests' }], 'tests', { attrs: 'id="registre-signets"' })).querySelector('.signets')?.id).toBe('registre-signets');
  });

  it('le champ est une saisie de texte qui garde sa valeur ou son attente, échappées', () => {
    const c = poser(champ('Nom', 'data-a="nom"', { valeur: 'Bjorn "le Roux"', attente: 'Un nom…' }));
    const saisie = c.querySelector<HTMLInputElement>('label.champ > input')!;
    expect([saisie.value, saisie.placeholder, saisie.dataset.a, c.querySelector('.rubrique')?.textContent]).toEqual(['Bjorn "le Roux"', 'Un nom…', 'nom', 'Nom']);
    expect(c.querySelector('.curseur-texte')).toBeNull();
  });

  it('le champ en saisie garde sa saisie et dessine sa valeur, échappée, suivie d’un curseur fixe, cachée aux lecteurs d’écran', () => {
    const c = poser(champ('Nom', '', { valeur: 'Bjorn <le Roux>', enSaisie: true }));
    const dessin = c.querySelector<HTMLElement>('label.champ.en-saisie > .valeur-saisie')!;
    expect([c.querySelector<HTMLInputElement>('label.champ > input')!.value, dessin.textContent, dessin.lastElementChild?.className, dessin.getAttribute('aria-hidden')])
      .toEqual(['Bjorn <le Roux>', 'Bjorn <le Roux>', 'curseur-texte', 'true']);
  });

  it('la ligne de liste dit son choix, son refus en bulle, et porte son aperçu', () => {
    const l = poser(ligneDeListe({ nom: 'Lettrés', choisie: true, refus: 'Maxi atteint', apercu: { nom: 'Lettrés' } })).querySelector<HTMLElement>('.ligne-de-liste')!;
    expect([l.classList.contains('choisie'), l.classList.contains('refusee'), l.dataset.bulle, JSON.parse(l.dataset.apercu!).nom]).toEqual([true, true, 'Maxi atteint', 'Lettrés']);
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

  it('plierLesLignes passe sur deux lignes le nom qui en prend deux une fois libre de se couper, pas celui qui tient ni la ligne à précision', () => {
    const racine = poser(`<div>${ligneDeListe({ nom: 'Métier (Imprimerie)' })}${ligneDeListe({ nom: 'Calme' })}${ligneDeListe({ nom: 'Art', precision: 'Peinture' })}</div>`);
    const noms = [...racine.querySelectorAll<HTMLElement>('.ligne-de-liste > .n')];
    document.body.append(racine);
    noms.forEach((n, k) => { n.style.lineHeight = '19px'; Object.defineProperty(n, 'offsetHeight', { value: k === 1 ? 19 : 38 }); });
    plierLesLignes(racine);
    expect(noms.map((n) => n.parentElement!.classList.contains('a-deux-lignes'))).toEqual([true, false, false]);
  });

  it('defilerAuBesoin fait défiler la liste au besoin qui dépasse sa hauteur, et laisse celle qui y tient', () => {
    const racine = poser('<div class="defile-au-besoin"></div><div class="defile-au-besoin"></div>');
    const listes = [...racine.querySelectorAll<HTMLElement>('.defile-au-besoin')];
    listes.forEach((l, i) => Object.defineProperties(l, { clientHeight: { value: 100 }, scrollHeight: { value: [140, 100][i] } }));
    defilerAuBesoin(racine);
    expect(listes.map((l) => [l.classList.contains('defile'), l.dataset.defile])).toEqual([[true, 'liste'], [false, undefined]]);
  });

  it('montrerLesCochees amène au plus court la ligne cochée de chaque liste défilante en vue, à l’échelle de la scène ; une liste sans cochée ou qui la montre ne bouge pas', () => {
    const lignes = (cochee: number) => Array.from({ length: 10 }, (_, k) => ligneDeListe({ nom: `L${k}`, choisie: k === cochee })).join('');
    const racine = poser(`${defile(lignes(7), { liste: true })}${defile(lignes(1), { liste: true })}${defile(lignes(2), { liste: true })}${defile(lignes(-1), { liste: true })}`);
    const echelle = 2;
    const listes = [...racine.querySelectorAll<HTMLElement>('[data-defile="liste"]')];
    listes.forEach((l, i) => {
      l.scrollTop = [0, 80, 20, 0][i];
      Object.defineProperties(l, { offsetHeight: { value: 100 }, clientHeight: { value: 100 } });
      l.getBoundingClientRect = () => ({ top: 0, height: 100 * echelle }) as DOMRect;
      l.querySelectorAll<HTMLElement>('.ligne-de-liste').forEach((x, k) => {
        x.getBoundingClientRect = () => ({ top: (k * 20 - l.scrollTop) * echelle, height: 20 * echelle }) as DOMRect;
      });
    });
    montrerLesCochees(racine);
    expect(listes.map((l) => l.scrollTop)).toEqual([60, 20, 20, 0]);
  });

  it('les réserves disent le nom et la valeur de chaque jeton au survol, et marquent l’épuisée', () => {
    const r = poser(reserves([{ valeur: 2, icone: '', nom: 'Destin' }, { valeur: 0, icone: '', nom: 'Résilience' }]));
    expect([...r.querySelectorAll<HTMLElement>('.res')].map((e) => [e.dataset.bulle, e.classList.contains('vide')])).toEqual([['Destin : 2', false], ['Résilience : 0', true]]);
    const ouverte = poser(reserves([{ valeur: 1, icone: '', nom: 'Chance', bulle: '<span class="bulle-refus">Chance : 1</span>' }]));
    expect(ouverte.querySelector('.res > .bulle-refus')!.textContent).toBe('Chance : 1');
  });

  it('le sceau écrit un chiffre, nombre ou chiffres écrits, et grave un pictogramme', () => {
    const contenu = (c: Parameters<typeof sceau>[0]) => poser(sceau(c, 'grand')).querySelector('.sceau')!;
    expect([contenu(7), contenu('05')].map((e) => e.querySelector('b')?.textContent)).toEqual(['7', '05']);
    expect(contenu({ trace: '<path d="M0 0"/>' }).querySelector('svg[data-primitive="picto"]')).not.toBeNull();
    expect(contenu('').children.length).toBe(0);
  });

  it('le cartouche de titre porte un médaillon inerte, de fer ; celui d’une ligne, de laiton', () => {
    expect(poser(cartouche({ icone: { trace: '<path/>' }, nom: 'Grisefosse', taille: 'titre' })).querySelector('.cartouche .medaillon')!.className).toContain('fer');
    expect(poser(cartouche({ icone: { trace: '<path/>' }, nom: 'Grisefosse', taille: 'titre' })).querySelector('.medaillon.inerte')).not.toBeNull();
    expect(poser(cartouche({ icone: { trace: '<path/>' }, nom: 'Forge' })).querySelector('.cartouche .medaillon.laiton')).not.toBeNull();
  });

  it('le médaillon d’un titre est inerte et de fer ; visé, il le dit', () => {
    expect(poser(medaillon({ trace: '<path/>' }, { taille: 'grand', inerte: true, vise: true })).querySelector('.medaillon')!.className.split(/\s+/)).toEqual(expect.arrayContaining(['fer', 'inerte', 'vise']));
  });

  it('le portrait d’une place libre est de fer, vide ; choisi, il porte son halo', () => {
    expect(poser(portrait('<svg></svg>', 'libre', { taille: 'grand' })).querySelector('.portrait.fer.vide')).not.toBeNull();
    expect(poser(portrait('<svg></svg>', 'groupe', { taille: 'grand', choisi: true })).querySelector('.portrait.laiton.groupe.choisi')).not.toBeNull();
  });

  it('la bourse commune pose la part de chacun et le total', () => {
    const b = poser(bourse({ icone: { trace: '<path/>' }, parts: [{ nom: 'Bjorn', part: '10/-', avoir: '14/-' }, { nom: 'Mira', part: '5/-', avoir: '9/-' }], total: '15/-' }));
    expect([...b.querySelectorAll('.part > span')].map((e) => e.textContent)).toEqual(['Bjorn', 'Mira']);
    expect(b.querySelector('.total > b')?.textContent).toBe('15/-');
  });

  it('le cadre pose son contenu dans son fond, et son ruban sur lui', () => {
    const c = poser(cadre('<p>corps</p>', { ruban: 'Titre', fond: 'parchemin' })).firstElementChild!;
    expect(c.querySelector(':scope > .fond.parchemin > p')?.textContent).toBe('corps');
    expect(c.querySelector(':scope > .ruban')?.textContent).toBe('Titre');
  });

  it('esc échappe ce que le HTML lirait comme balise, entité ou fin d’attribut', () => {
    expect(esc('<b a="1">&</b>')).toBe('&lt;b a=&quot;1&quot;&gt;&amp;&lt;/b&gt;');
    expect(poser(`<span title="${esc('"><i>')}">${esc('<i>x</i>')}</span>`).querySelector('span')!.textContent).toBe('<i>x</i>');
  });

  it('la glose est une note à sa variante', () => {
    expect(poser(glose({ texte: 'Coûte 20 PX', variante: 'avertissement' })).querySelector('.glose.avertissement')?.textContent).toBe('Coûte 20 PX');
  });

  it('l’aperçu d’une chose se relit tel quel sur son porteur', () => {
    const a = { nom: 'Épée « longue »', nature: 'Arme', texte: 'Dégâts +4 & <rapide>' };
    expect(JSON.parse(poser(`<span${apercuDe(a)}></span>`).querySelector('span')!.dataset.apercu!)).toEqual(a);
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
