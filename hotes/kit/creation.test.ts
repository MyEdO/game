// @vitest-environment jsdom
// MyEdO/game#6916
import { describe, expect, it, vi } from 'vitest';
import { adresseDeCreation } from '../../src/engine/adresseDeCreation';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Element, Entite, Formulaire, Jauge, Jet, Jeu, Ligne, Puce } from '../../src/hote/elements';
import { CREATION } from './creation';
import { CADRES, PLACES } from './ecran';
import { brancherLesElements, type DessinsDeLHote } from './elements';
import { parcoursParEtapes } from './parcours';
import { installerLesSurvols } from './survols';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '', figurine: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
  table: (bloc) => (bloc.startsWith('|') ? { headers: ['Mouvement', 'Marche'], rows: [['4', '8']] } : null),
};
const bouton = (id: string, libelle: string, o: Partial<Bouton> = {}): Bouton => ({
  type: 'bouton', id, libelle, jeu: { type: id, args: [] }, presse: false, focus: false, touche: null, refus: null, detail: null, ...o,
});
const puce = (id: string, libelle: string, valeur: string | null = null): Puce => ({ type: 'puce', id, ton: 'neutre', libelle, valeur, detail: null, jeu: null });
const ligne = (id: string, texte: string): Ligne => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });
const jauge = (id: string, libelle: string, courant: number, max: number): Jauge => ({ type: 'jauge', id, ton: 'neutre', libelle, courant, max, texte: `${courant} / ${max}` });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });
const choix = (id: string, valeurs: Bouton[], page?: Entite): Choix => ({ type: 'choix', id, ton: 'neutre', libelle: id, focus: false, refus: null, valeurs, ...(page ? { page } : {}) });
/** Un compteur de 0 à `sur`, `n` pressé, chaque pas au-delà refusé. */
const compteur = (id: string, n: number, sur: number, page: Entite) =>
  choix(id, Array.from({ length: sur + 1 }, (_, k) => bouton(`${id}/${k}`, String(k), { presse: k === n, refus: k > n ? 'Plus rien à répartir.' : null })), page);

const PAGES = ['species', 'career', 'chars', 'star', 'presentation'];
/** Les zones de la création ouverte à la page `ouverte`, son corps `corps`, la suivante refusée de `refus`. */
const zones = (ouverte: string, corps: Element[], refus: string | null = null): Partial<ZonesDeLEcran> => ({
  'creation.titre': [{ ...ligne('page', 'titre'), etapes: PAGES.map((p) => bouton(p, `Page ${p}`, { presse: p === ouverte, jeu: { creation: { geste: 'page', args: [p as 'chars'] } } })) }],
  'creation.corps': corps,
  'creation.gestes': [bouton('precedente', 'Précédent'), bouton('suivante', 'Suivant', { refus })],
  'groupe.heros': [],
  'groupe.gestes': [bouton('creer', 'Créer', { page: entite('heros', 'Astrid <neuve>', [
    puce('px', 'PX de création', '70'),
    entite('acquis/species', 'Race', [puce('valeur', 'Humains'), puce('gain/px', 'PX', '+20 PX')]),
    entite('acquis/chars', 'Caractéristiques', [puce('gain/px', 'PX', '+50 PX')]),
  ]) })],
});
/** Une Caractéristique tirée : sa page (son dé, sa valeur, ce dont elle se compose). */
const tiree = (cle: string, nom: string, de: number, valeur: number): Puce => ({ ...puce(`carac/${cle}`, cle, String(valeur)), page: entite(`carac/${cle}`, nom, [puce('de', `${de} aux dés`, String(de)), puce('valeur', cle, String(valeur)), ligne('sous', `${de} aux dés + 20`)]) });
const METHODE = choix('methode', [
  bouton('methode/0', 'Garder', { presse: true, page: entite('methode', 'Garder les jets', [puce('gain/px', 'PX', '+50 PX')]) }),
  bouton('methode/1', 'Répartir', { page: entite('methode', 'Répartir 100 points', []) }),
]);
const AUGMENTATION = compteur('augmentation/F', 2, 5, entite('augmentation/F', 'Force', [puce('carac', 'F'), puce('valeur', 'F', '33'), jauge('reste', 'À répartir', 0, 5)]));

const poser = (z: Partial<ZonesDeLEcran>, pressee?: string) => {
  const page = document.createElement('main');
  page.innerHTML = parcoursParEtapes(z, CREATION, dessins, { pressee });
  return page;
};
/** La page des Caractéristiques, sans compagnie. */
const page0 = () => poser(zones('chars', [METHODE]));
const place = (page: HTMLElement, nom: string) => page.querySelector<HTMLElement>(`[data-place="choix/${nom}"]`);

describe('la création d’un héros au gabarit du kit', () => {
  it('rien sans page ouverte', () => {
    expect(parcoursParEtapes({ 'creation.corps': [METHODE] }, CREATION, dessins)).toBe('');
  });

  it('la frise : chaque page jouant son geste, les faites cochées, l’ouverte en ruban à son rang, la croix du bouton qui ouvre la création', () => {
    const page = poser(zones('chars', [METHODE]));
    const etapes = [...page.querySelectorAll<HTMLElement>('#etapes .etape')];
    expect(etapes.map((e) => [e.dataset.id, e.className.replace('etape ', '')])).toEqual([['species', 'faite'], ['career', 'faite'], ['chars', 'en-cours'], ['star', 'a-venir'], ['presentation', 'a-venir']]);
    expect(page.querySelector('.en-cours')!.textContent).toBe('Page chars3/5');
    expect(JSON.parse(etapes[3].dataset.jeu!)).toEqual({ creation: { geste: 'page', args: ['star'] } });
    const croix = (p: HTMLElement) => p.querySelector<HTMLElement>('#etapes .croix [data-id]')!;
    expect(croix(page).dataset.id).toBe('creer');
    const joues: Jeu[] = [];
    brancherLesElements(page, (jeu) => joues.push(jeu));
    croix(page).click();
    expect([joues.length, croix(page).dataset.bulle], 'un parcours entamé dit d’abord ce qu’il perd').toEqual([0, expect.stringContaining('perdu')]);
    croix(page).click();
    expect(joues.length, 'le second clic le quitte').toBe(1);
    expect(croix(poser(zones('species', [METHODE]))).dataset.confirme, 'rien n’est perdu à la première page').toBeUndefined();
  });

  it('les places de la page : la méthode et ses gains, le tirage et le sien, chaque compteur réglé vers ses voisines', () => {
    const tirage = bouton('tirage', 'Relancer', { page: entite('tirage', 'Relancer les dix 2d10', [puce('gain/px', 'PX', 'sans PX')]) });
    const page = poser(zones('chars', [METHODE, tirage, tiree('F', 'Force', 11, 31), AUGMENTATION]));
    const methodes = [...place(page, 'rangee-1')!.querySelectorAll('.ligne-de-liste')];
    expect(methodes.map((l) => [l.textContent, l.classList.contains('choisie')])).toEqual([[expect.stringContaining('Garder les jets'), true], [expect.stringContaining('Répartir 100 points'), false]]);
    expect(methodes[0].textContent).toContain('+50 PX');
    const relance = place(page, 'rangee-2')!.querySelector<HTMLElement>('[data-id="tirage"]')!;
    expect(relance.textContent).toBe('Relancer les dix 2d10sans PX');
    const aug = place(page, 'rangee-3')!;
    expect(aug.textContent).toContain('À répartir');
    expect(aug.querySelector('.ligne-de-liste')!.textContent).toContain('Force');
    expect(aug.querySelector('.val')!.textContent).toBe('33');
    const [moins, plus] = [...aug.querySelectorAll<HTMLButtonElement>('.moins-plus button')];
    expect([moins.dataset.id, moins.disabled, plus.dataset.id, plus.disabled]).toEqual(['augmentation/F/1', false, 'augmentation/F/3', true]);
  });

  it('les Points à répartir : ce qu’il en reste, en cire tant qu’il en reste, et les bornes, sans tirage', () => {
    const points = choix('carac/F', [bouton('carac/F/9', '9', { presse: true }), bouton('carac/F/10', '10')],
      entite('carac/F', 'Force', [puce('points', '9 points', '9'), puce('valeur', 'F', '29'), ligne('bornes', 'De 4 à 18 points.'), jauge('reste', 'À répartir', 4, 100)]));
    const page = poser(zones('chars', [METHODE, points], 'Total 96/100.'));
    const rangee = place(page, 'rangee-2')!;
    const reste = rangee.querySelector('.etiquette')!;
    expect(reste.textContent).toMatch(/^À répartir.*4 \/ 100$/);
    expect(reste.className).toContain('cire');
    expect(rangee.textContent).toContain('De 4 à 18 points.');
    expect(page.querySelector('#detail .carac.marquee .pts.nb')!.textContent).toBe('9');
  });

  it('le détail : le profil, chaque case qui se presse, la pressée cernée, sa page ; les jets qu’elle échange quand ses valeurs en portent', () => {
    const jets = choix('carac/I', [
      bouton('carac/I/0', '11', { page: entite('jet', '11', [puce('carac', 'CC')]) }),
      bouton('carac/I/1', '14', { presse: true, page: entite('jet', '14', [puce('carac', 'I')]) }),
    ], entite('carac/I', 'Initiative', [puce('de', '14 aux dés', '14'), puce('valeur', 'I', '36'), ligne('sous', '14 aux dés + 20 + 2'), puce('fait/b', 'Blessures', 'BF + (2 × BE)')]));
    const page = poser(zones('chars', [tiree('F', 'Force', 11, 31), { ...jets, libelle: 'I' }]), 'carac/I');
    const cases = [...page.querySelectorAll<HTMLElement>('#detail .profil-en-cases .carac')];
    expect(cases.map((c) => [c.querySelector('.ab')!.textContent, c.querySelector('.v')!.textContent, c.classList.contains('marquee')])).toEqual([['F', '31', false], ['I', '36', true]]);
    expect(cases.map((c) => [c.dataset.a, c.dataset.element, c.dataset.id, c.getAttribute('aria-pressed')])).toEqual([['presse', 'puce', 'carac/F', 'false'], ['presse', 'choix', 'carac/I', 'true']]);
    const detail = page.querySelector<HTMLElement>('#detail')!;
    expect(detail.querySelector('.ruban')!.textContent).toBe('Profil');
    expect(detail.querySelector('.titre')!.textContent).toBe('Initiative');
    expect([...detail.querySelectorAll<HTMLElement>('.jet')].map((j) => [j.dataset.id, j.textContent, j.classList.contains('pris')])).toEqual([['carac/I/0', '11CC', false], ['carac/I/1', '14I', true]]);
    expect(detail.querySelector('.faits')!.textContent).toContain('Blessures');
  });

  it('le signe : le jet au dé, l’option gardée et ses PX, la liste sans gains, la table du d10 de la page du jet, le signe ouvert sous sa constellation', () => {
    const variante = (nom: string, plage: string, presse = false) => bouton(`variantes/${nom}`, nom, { presse, refus: presse ? null : 'Pas ce signe.', page: entite('variante', nom, [puce('plage', 'd10', plage)]) });
    const jet: Jet = { type: 'jet', id: 'tirage', ton: 'neutre', qui: null, combattant: null, libelle: 'Signe au d100', cible: null, resultat: '13', dr: null, verdict: null, modificateurs: [], detail: null,
      page: entite('tirage', 'Signe au d100', [ligne('note', 'Gardé, il vaut ses PX.'), choix('variantes/etoile', [variante('Sixième sens', '1-3'), variante('Sorcier !', '10', true)], entite('variantes/etoile', 'Étoile', [ligne('note', 'l’Étoile seule')]))]) };
    const signes = { ...choix('signe', [
      bouton('signe/0', 'Wymund', { page: entite('option', 'Wymund', []) }),
      bouton('signe/1', 'Le Trait', { presse: true, page: entite('option', 'Le Trait', [puce('gain/px', 'PX', '+25 PX')]) }),
    ]), type: 'liste' as const };
    const ouvert: Puce = { ...puce('signeChoisi', 'Le Trait'), page: entite('signe', 'Le Trait', [ligne('constellation', 'Signe de la Précision'), { type: 'fond', id: 'ciel', fond: 'le-trait' },
      puce('classique', 'Nom classique', 'Verros'), entite('attributs', 'Attributs de départ', [puce('attribut/CT', 'CT', '+2'), { ...puce('attribut/CC', 'CC', '−3'), ton: 'alerte' }]), ligne('texte', 'Les natifs.')]) };
    const page = document.createElement('main');
    page.innerHTML = parcoursParEtapes(zones('star', [jet, signes, ouvert]), CREATION, { ...dessins, fond: (id: string) => `<svg data-fond="${id}"></svg>` });
    const tire = place(page, 'rangee-1')!;
    expect([tire.querySelector('[data-primitive="d10"]')!.textContent, tire.querySelector('.rub')!.textContent]).toEqual(['13', expect.stringMatching(/^Signe au d100\s*tiré$/)]);
    expect(tire.querySelector('.ligne-de-liste')!.textContent).toMatch(/Le Trait.*\+25 PX/);
    expect(tire.textContent).toContain('Gardé, il vaut ses PX.');
    const liste = [...place(page, 'rangees-2-3')!.querySelectorAll('.ligne-de-liste')];
    expect(liste.map((l) => l.parentElement!.className), 'la liste sur une colonne : aucun nom ne passe sur deux lignes').toEqual(['defile lignes', 'defile lignes']);
    expect(liste.map((l) => [l.textContent, l.classList.contains('choisie')])).toEqual([[expect.stringContaining('Wymund'), false], ['Le Trait', true]]);
    const table = place(page, 'rangee-4')!;
    expect(table.querySelector('.rub')!.textContent).toMatch(/^variantes\/etoile\s*l’Étoile seule$/);
    expect([...table.querySelectorAll('.pills .etiquette')].map((e) => [e.textContent, e.className.includes('or')])).toEqual([['1-3Sixième sens', false], ['10Sorcier !', true]]);
    const detail = page.querySelector<HTMLElement>('#detail')!;
    expect([detail.querySelector('.ruban')!.textContent, detail.querySelector('.titre')!.textContent]).toEqual(['Signe de la Précision', 'Le Trait']);
    expect(detail.querySelector('.vignette [data-fond]')!.getAttribute('data-fond')).toBe('le-trait');
    expect([...detail.querySelectorAll<HTMLElement>('.attributs [data-primitive="mention"]')].map((e) => [e.dataset.genre, e.firstChild!.textContent, e.querySelector('em')!.textContent, e.classList.contains('malus')]), 'chaque attribut en mention de Caractéristique, le malus au sang')
      .toEqual([['caracteristique', 'CT', '+2', false], ['caracteristique', 'CC', '−3', true]]);
    expect(detail.querySelector('.prose')!.textContent).toBe('Les natifs.');
  });

  it('les Compétences de race : chaque palier en pastille (le pris au laiton, l’épuisé au fer), le geste en tête, ce qui n’en est pas une au kit ; au pied et au détail, chaque palier et ses lignes', () => {
    const paliers = [jauge('palier/5', '+5', 1, 1), jauge('palier/3', '+3', 0, 2)];
    const competence = (i: number, nom: string, palier: number) => ({
      ...choix(`palier/${i}`, [0, 3, 5].map((n) => bouton(`palier/${i}/${n}`, n ? `+${n}` : '0', { presse: n === palier, refus: n === 5 && palier !== 5 ? 'Plus rien à répartir.' : null, page: entite(`palier/${n}`, n ? `+${n}` : '0', []) }))),
      page: entite(`palier/${i}`, nom, [puce('carac', 'Soc', '35'), puce('test', 'Test', String(35 + palier)), ligne('note', 'Humains'), ...paliers]),
    });
    const z = { ...zones('chars', [bouton('defaut', 'Par défaut'), puce('langue/0', 'Reikspiel', 'courante'), competence(0, 'Charme', 5), competence(1, 'Ragot', 0)]) };
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.race', 'Race', { presse: true })] }];
    const page = poser(z);
    const corps = place(page, 'corps')!;
    expect(corps.querySelector('.tete-l')!.textContent).toMatch(/Compétences de race\s*Par défaut/);
    expect([...corps.querySelectorAll('.paliers')].map((p) => [...p.querySelectorAll('.etiquette')].map((e) => e.className.replace('etiquette compte', '').trim()))).toEqual([['', '', 'or'], ['or', '', 'fer']]);
    expect(corps.querySelector('[data-id="langue/0"]')).not.toBeNull();
    expect([...place(page, 'pied')!.querySelectorAll('.etiquette')].map((e) => [e.textContent, e.className.includes('fer')])).toEqual([['À +5 · 1 / 1', true], ['À +3 · 0 / 2', false]]);
    const detail = page.querySelector<HTMLElement>('#detail')!;
    expect([detail.querySelector('.ruban')!.textContent, detail.querySelector('.titre')!.textContent, detail.querySelector('.sous-titre')!.textContent]).toEqual(['Humains', 'Compétences de race', '1 à +5 · 2 à +3']);
    expect([...detail.querySelectorAll('.lignes')].map((r) => [...r.querySelectorAll('[data-primitive="ligneDeListe"]')].map((c) => [c.querySelector('[data-primitive="mention"]')?.textContent ?? null, c.querySelector('.n')!.textContent, c.querySelector('.val')?.textContent ?? null])))
      .toEqual([[['Soc', 'CharmeSoc 35 +5', '40']], [[null, 'À choisir', null], [null, 'À choisir', null]]]);
  });

  it('les Compétences de carrière : chacune réglée, ses points d’espèce, chacune se presse, la pressée choisie et ouverte, la première sans pressée ; au pied, ce qu’il reste et le plafond', () => {
    const competence = (i: number, nom: string, n: number, espece: Puce[], suite: Element[] = []) => compteur(`competence/${i}`, n, 10, entite(`competence/${i}`, nom, [
      puce('carac', 'Dex', '39'), puce('test', 'Test', String(39 + n)), ...espece, ligne('note', 'Apprentie'), jauge('reste', 'À répartir', 6, 40), ligne('plafond', '10 au plus.'), ...suite]));
    const specs = { ...choix('specialisations', [bouton('s/0', 'Gravure'), bouton('s/1', 'Peinture', { presse: true })]), libelle: 'Spécialisation d’Art' };
    const z = { ...zones('chars', [bouton('defaut', 'Simple'), competence(0, 'Calme', 4, [puce('espece', '+3')]), competence(1, 'Art', 10, [puce('specialisation', 'Peinture')], [ligne('sous', 'Dextérité 39, 10 Augmentations'), specs, ligne('texte/0', 'Créez.'), ligne('texte/1', 'Outils.')])]) };
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.career', 'Carrière', { presse: true })] }];
    const page = poser(z, 'competence/1');
    const lignes = [...place(page, 'corps')!.querySelectorAll('.ligne-de-liste')];
    expect(lignes.map((l) => [l.classList.contains('choisie'), l.querySelector('.race')!.className, l.querySelector('.val')!.textContent])).toEqual([[false, 'race', '43'], [true, 'race sans', '49']]);
    expect(lignes.map((l) => [l.getAttribute('data-a'), l.getAttribute('data-id'), l.getAttribute('aria-pressed')])).toEqual([['presse', 'competence/0', 'false'], ['presse', 'competence/1', 'true']]);
    const sansPressee = poser(z);
    expect([...place(sansPressee, 'corps')!.querySelectorAll('.ligne-de-liste')].map((l) => l.classList.contains('choisie')), 'sans pressée, la première').toEqual([true, false]);
    expect(sansPressee.querySelector('#detail .titre')!.textContent).toBe('Calme');
    expect(place(page, 'pied')!.textContent).toBe('À répartir · 6 / 4010 au plus.');
    const detail = page.querySelector<HTMLElement>('#detail')!;
    expect([detail.querySelector('.ruban')!.textContent, detail.querySelector('.titre')!.textContent, detail.querySelector('.sous-titre')!.textContent, detail.querySelector('.test')!.textContent])
      .toEqual(['Apprentie', 'Art', 'Peinture · ', expect.stringMatching(/^49\s*Test\s*Dextérité 39, 10 Augmentations$/)]);
    expect([...detail.querySelectorAll('.pills .etiquette')].map((e) => e.className.includes('or'))).toEqual([false, true]);
    expect([...detail.querySelectorAll('.prose')].map((p) => p.textContent)).toEqual(['Créez.', 'Outils.']);
  });

  for (const type of ['choix', 'liste'] as const) {
    it(`les Compétences de carrière : la spécialisation à trancher, en ${type}, s’ouvre avec sa Compétence pressée, chaque valeur en pastille qui se joue, hors de la liste`, () => {
      const musicien = compteur('competence/6', 5, 10, entite('competence/6', 'Musicien (Tambour ou Fifre)', [puce('carac', 'Dex', '26'), puce('test', 'Test', '31'), ligne('note', 'Recrue')]));
      const trancher = { ...choix('specialite/6', [bouton('specialite/6/0', 'Tambour'), bouton('specialite/6/1', 'Fifre')]), type, libelle: 'Spécialisation de Musicien' };
      const z = { ...zones('chars', [compteur('competence/0', 0, 10, entite('competence/0', 'Calme', [puce('carac', 'FM', '30'), puce('test', 'Test', '30')])), musicien, trancher]) };
      z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.career', 'Carrière', { presse: true })] }];
      expect(place(poser(z, 'competence/0'), 'corps')!.querySelectorAll('[data-id^="specialite/"]').length, 'hors de la liste').toBe(0);
      const detail = poser(z, 'competence/6').querySelector<HTMLElement>('#detail')!;
      expect([...detail.querySelectorAll('[data-primitive="rubrique"]')].map((r) => r.textContent)).toContain('Spécialisation de Musicien');
      expect([...detail.querySelectorAll<HTMLElement>('.pills .etiquette')].map((e) => [e.textContent, e.dataset.id])).toEqual([['Tambour', 'specialite/6/0'], ['Fifre', 'specialite/6/1']]);
    });
  }

  it('les Talents : les acquis cochés, le choix de la race, les tirés à leur jet (l’état, l’utilisation, la relance), le Talent de carrière ; au détail, le choisi et ses faits', () => {
    const talent = (nom: string, suite: Element[] = []) => entite('talent', nom, [ligne('note', 'Apprentie'), ...suite]);
    const tire = (i: number, nom: string, de: number, etat: string | null = null): Puce => ({ ...puce(`tire/${i}`, nom, etat), page: entite(`tire/${i}`, nom, [puce('de', 'd100', String(de))]) });
    const z = zones('skills.talents', [
      { ...puce('acquis/0', 'Destinée'), page: entite('acquis/0', 'Destinée', []) },
      choix('option/0', [bouton('option/0/0', 'Affable'), bouton('option/0/1', 'Perspicace', { presse: true })]),
      tire(0, 'Artiste', 15), choix('utilisation/0', [bouton('utilisation/0/0', 'Peinture')]), tire(1, 'Perspicace', 68, 'Maxi atteint'), bouton('relance/1', 'Relancer Perspicace'),
      choix('talentDeCarriere', [bouton('talentDeCarriere/0', 'Artiste (Au choix)', { page: talent('Artiste', [puce('specialisation', 'Au choix')]) }),
        bouton('talentDeCarriere/1', 'Infatigable', { presse: true, icone: 'melee/poing', page: talent('Infatigable', [puce('maxi', 'Maxi', 'Bonus de Force'), puce('tests', 'Tests', 'Natation'), ligne('texte/0', 'L’échine.')]) })]),
    ]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.talents', 'Talents', { presse: true })] }];
    const page = poser(z, 'talentDeCarriere');
    expect(place(page, 'rangee-1')!.querySelector('.ligne-de-liste')!.textContent).toBe('DestinéeAcquis');
    expect(place(page, 'rangee-2')!.querySelector('.choisie')!.textContent).toBe('Perspicace');
    const tires = [...place(page, 'rangee-3')!.querySelectorAll('.tire')];
    expect(place(page, 'rangee-3')!.querySelector('.rub')!.textContent).toBe('2 Talents au d100');
    expect(tires.map((t) => [t.querySelector('[data-primitive="d10"]')!.textContent, t.querySelector('.precision')?.textContent ?? '', t.querySelector('.etiquette')?.textContent ?? '', t.querySelector<HTMLElement>('.plaque')?.dataset.id ?? ''])).toEqual([['15', '', 'Utilisation ', ''], ['68', 'Maxi atteint', '', 'relance/1']]);
    const carriere = place(page, 'rangee-4')!;
    expect(carriere.querySelector('.rub')!.textContent).toBe('Talent de carrière un seul');
    expect(carriere.querySelector('small')!.textContent).toBe('(Au choix)');
    expect([...page.querySelectorAll<HTMLElement>('[data-ouvre]')].map((x) => [x.dataset.ouvre, x.dataset.id]), 'chaque Talent à choisir ouvre son choix au détail').toEqual(expect.arrayContaining([['talentDeCarriere', 'talentDeCarriere/0'], ['talentDeCarriere', 'talentDeCarriere/1']]));
    const detail = page.querySelector<HTMLElement>('#detail')!;
    expect([detail.querySelector('.ruban')!.textContent, detail.querySelector('.titre')!.textContent, detail.querySelector('.sous-titre')!.textContent]).toEqual(['Talent de carrière', 'Infatigable', 'Apprentie']);
    expect(detail.querySelector('.medaillon')).not.toBeNull();
    expect([...detail.querySelectorAll('.faits.tenu .libelle-valeur')].map((f) => f.textContent), 'Maxi en tête, tenu sur sa ligne').toEqual(['MaxiBonus de Force', 'TestsNatation']);
    expect([detail.querySelector('.prose')!.className, detail.querySelector('.filigrane') !== null]).toEqual(['prose', true]);
    expect(tires.map((t) => [t.getAttribute('data-a'), t.getAttribute('data-id'), t.getAttribute('aria-pressed'), t.querySelector('.etiquette')?.className.includes('cire') ?? null]), 'chaque tiré se presse, son utilisation à la cire tant qu’elle reste à préciser')
      .toEqual([['presse', 'tire/0', 'false', true], ['presse', 'tire/1', 'false', null]]);
  });

  it('les Talents sans Talent de carrière choisi ni rien de pressé : au détail, sous son ruban, ce que le joueur choisira (#7066)', () => {
    const z = zones('skills.talents', [choix('talentDeCarriere', [bouton('talentDeCarriere/0', 'Infatigable', { page: entite('talent', 'Infatigable', []) })])]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.talents', 'Talents', { presse: true })] }];
    const detail = poser(z).querySelector<HTMLElement>('#detail')!;
    expect([detail.querySelector('.ruban')!.textContent, detail.querySelector('.glose')?.textContent, detail.querySelector('.titre'), detail.querySelector('.filigrane') !== null])
      .toEqual(['Talent de carrière', 'Ce que vous choisirez se lit ici.', null, true]);
  });

  it('un Talent de carrière refusé dit son refus au survol : en bulle sans aperçu, au pied de son aperçu à la place de sa source (#7066)', () => {
    installerLesSurvols();
    const [bulle, apercu] = ['.bulle-du-jeu', '.apercu-du-jeu'].map((c) => [...document.querySelectorAll<HTMLElement>(c)].pop()!);
    const z = zones('skills.talents', [choix('talentDeCarriere', [
      bouton('talentDeCarriere/0', 'Infatigable', { presse: true, page: entite('talent', 'Infatigable', []) }),
      bouton('talentDeCarriere/1', 'Vivacité', { refus: 'Maxi atteint', page: entite('talent', 'Vivacité', []) }),
      bouton('talentDeCarriere/2', 'Perspicace', { refus: 'Maxi atteint', page: entite('talent', 'Perspicace', []), apercu: { nom: 'Perspicace', nature: 'Talent', texte: 'Vous lisez les gens.', pied: 'pied de l’aperçu' } }),
    ])]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.talents', 'Talents', { presse: true })] }];
    const page = poser(z, 'talentDeCarriere');
    document.body.append(page);
    const option = (id: string) => page.querySelector<HTMLElement>(`.ligne-de-liste[data-id="talentDeCarriere/${id}"]`)!;
    option('1').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect([option('1').classList.contains('refusee'), bulle.hidden, bulle.textContent, apercu.hidden]).toEqual([true, false, 'Maxi atteint', true]);
    option('2').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect([apercu.hidden, apercu.querySelector('.sous-titre')?.textContent, apercu.querySelector('.pied')?.textContent]).toEqual([false, 'Talent', 'Maxi atteint']);
    page.remove();
  });

  it('un Talent tiré pressé : sa ligne choisie ; au détail, sous son ruban, sa page et son utilisation, chaque valeur en pastille qui joue son geste, la retenue au laiton', () => {
    const tire = (i: number, nom: string): Puce => ({ ...puce(`tire/${i}`, nom), page: entite(`tire/${i}`, nom, [puce('de', 'd100', '15'), ligne('note', 'Humains'), ligne('texte/0', 'Un talent.')]) });
    const utilisation = { ...choix('utilisation/0', [bouton('utilisation/0/0', 'Peinture'), bouton('utilisation/0/1', 'Sculpture', { presse: true })]), libelle: 'Utilisation de Artiste' };
    const z = zones('skills.talents', [tire(0, 'Artiste'), utilisation, tire(1, 'Chanceux'),
      choix('talentDeCarriere', [bouton('talentDeCarriere/0', 'Infatigable', { presse: true, page: entite('talent', 'Infatigable', []) })])]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.talents', 'Talents', { presse: true })] }];
    const page = poser(z, 'tire/0');
    const tires = [...place(page, 'rangee-3')!.querySelectorAll('.tire')];
    expect(tires.map((t) => [t.getAttribute('aria-pressed'), t.querySelector('.ligne-de-liste')!.classList.contains('choisie'), t.querySelector('.etiquette')?.className.includes('cire') ?? null])).toEqual([['true', true, false], ['false', false, null]]);
    const detail = page.querySelector<HTMLElement>('#detail')!;
    expect([detail.querySelector('.ruban')!.textContent, detail.querySelector('.titre')!.textContent, detail.querySelector('.sous-titre')!.textContent, detail.querySelector('.tete-l')!.textContent])
      .toEqual(['Talent tiré', 'Artiste', 'Humains', 'Utilisation de Artiste']);
    expect([...detail.querySelectorAll<HTMLElement>('.mineurs .etiquette')].map((e) => [e.dataset.id, JSON.parse(e.dataset.jeu!), e.className.includes('or')]))
      .toEqual([['utilisation/0/0', { type: 'utilisation/0/0', args: [] }, false], ['utilisation/0/1', { type: 'utilisation/0/1', args: [] }, true]]);
    const autre = poser(z, 'tire/1').querySelector<HTMLElement>('#detail')!;
    expect([autre.querySelector('.titre')!.textContent, autre.querySelector('.mineurs'), autre.querySelector('.filigrane') !== null], 'un tiré sans utilisation : sa page seule').toEqual(['Chanceux', null, true]);
    expect(poser(z, 'talentDeCarriere').querySelector('#detail .ruban')!.textContent).toBe('Talent de carrière');
  });

  it('l’utilisation d’un Talent octroyé, qu’aucun tiré n’apparie, se dessine à la suite des tirés et joue son geste (#7158)', () => {
    const tire = (i: number, nom: string): Puce => ({ ...puce(`tire/${i}`, nom), page: entite(`tire/${i}`, nom, [puce('de', 'd100', '15')]) });
    const octroye = { ...choix('utilisation/9', [bouton('utilisation/9/0', 'Usage A'), bouton('utilisation/9/1', 'Usage B')]), libelle: 'Utilisation du Talent octroyé' };
    const z = zones('skills.talents', [tire(0, 'Artiste'), choix('utilisation/0', [bouton('utilisation/0/0', 'Peinture')]), octroye,
      choix('talentDeCarriere', [bouton('talentDeCarriere/0', 'Infatigable', { presse: true, page: entite('talent', 'Infatigable', []) })])]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.talents', 'Talents', { presse: true })] }];
    const rangee = place(poser(z, 'talentDeCarriere'), 'rangee-3')!;
    expect([...rangee.querySelectorAll<HTMLElement>('[data-jeu]')].map((e) => [e.dataset.id, JSON.parse(e.dataset.jeu!)]))
      .toEqual([['utilisation/9/0', { type: 'utilisation/9/0', args: [] }], ['utilisation/9/1', { type: 'utilisation/9/1', args: [] }]]);
  });

  it('l’échange d’un Talent tiré s’ouvre à son détail, sous son utilisation quand il en a une : rubrique, options et gestes ; la place des tirés n’en porte que l’état (VDM 03 l.598)', () => {
    const tire = (i: number, nom: string, etat: string | null = null): Puce => ({ ...puce(`tire/${i}`, nom, etat), page: entite(`tire/${i}`, nom, [puce('de', 'd100', '15')]) });
    const echange = (i: number, pris: boolean) => ({ ...choix(`echange/${i}`, [bouton(`echange/${i}/0`, 'Le garder', { presse: !pris }), bouton(`echange/${i}/1`, 'Don (+5)', { presse: pris })]), libelle: 'Abandonner ce Talent' });
    const utilisation = { ...choix('utilisation/1', [bouton('utilisation/1/0', 'Peinture')]), libelle: 'Utilisation de Artiste' };
    const z = zones('skills.talents', [tire(0, 'Chanceux', 'Abandonné'), echange(0, true), tire(1, 'Artiste'), utilisation, echange(1, false)]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.talents', 'Talents', { presse: true })] }];
    const lu = (presse: string) => {
      const page = poser(z, presse);
      const detail = page.querySelector<HTMLElement>('#detail')!;
      expect([page.querySelectorAll('#choix [data-id^="echange/"]').length, page.querySelector('.restes')], 'hors de la place des tirés').toEqual([0, null]);
      expect(place(page, 'rangee-3')!.querySelector('.tire .precision')!.textContent).toBe('Abandonné');
      return [[...detail.querySelectorAll('[data-primitive="rubrique"]')].map((r) => r.textContent),
        [...detail.querySelectorAll<HTMLElement>('.mineurs .etiquette')].map((e) => [e.dataset.id, JSON.parse(e.dataset.jeu!).type, e.textContent, e.className.includes('or')])];
    };
    expect(lu('tire/0')).toEqual([['Abandonner ce Talent'], [['echange/0/0', 'echange/0/0', 'Le garder', false], ['echange/0/1', 'echange/0/1', 'Don (+5)', true]]]);
    expect(lu('tire/1')).toEqual([['Utilisation de Artiste', 'Abandonner ce Talent'],
      [['utilisation/1/0', 'utilisation/1/0', 'Peinture', false], ['echange/1/0', 'echange/1/0', 'Le garder', true], ['echange/1/1', 'echange/1/1', 'Don (+5)', false]]]);
  });

  for (const [type, n] of [['choix', 2], ['liste', 12]] as const) {
    it(`l’utilisation du Talent que le signe octroie, en ${type} de ${n} usages : chacun se dessine et joue son geste (#7158)`, () => {
      const usages = Array.from({ length: n }, (_, k) => bouton(`utilisation/signe:1/${k}`, `Usage ${k}`));
      const signes = { ...choix('signe', [bouton('signe/0', 'Les Deux Bœufs', { presse: true })]), type: 'liste' as const };
      const ouvert: Puce = { ...puce('signeChoisi', 'Les Deux Bœufs'), page: entite('signe', 'Les Deux Bœufs', []) };
      const page = poser(zones('star', [bouton('tirage', 'Tirer'), signes, ouvert, { ...choix('utilisation/signe:1', usages), type }], "Choisissez l'utilisation du Talent « Maître artisan »."));
      expect([...page.querySelectorAll<HTMLElement>('[data-jeu]')].filter((e) => e.dataset.id!.startsWith('utilisation/')).map((e) => [e.dataset.id, JSON.parse(e.dataset.jeu!)]))
        .toEqual(usages.map((u) => [u.id, { type: u.id, args: [] }]));
    });
  }

  it('les Talents d’une lanceuse : au détail, les sorts qu’inclut le Talent choisi, ce qu’il en reste, chacun en pastille qui joue son geste, la description au pied', () => {
    const sorts = { ...choix('sorts', ['Lumière', 'Drain'].map((n, k) => bouton(`sorts/${k}`, n, { presse: !k, refus: k ? 'Plus rien à répartir.' : null })), entite('sorts', 'Magie mineure (1 sort)', [jauge('reste', 'À répartir', 0, 1)])), libelle: 'Magie mineure (1 sort)' };
    const z = zones('skills.talents', [
      choix('talentDeCarriere', [bouton('talentDeCarriere/0', 'Magie mineure', { presse: true, page: entite('talent', 'Magie mineure', [ligne('note', 'Novice'), ligne('texte/0', 'Des sorts.')]) })]), sorts,
    ]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.talents', 'Talents', { presse: true })] }];
    const detail = poser(z).querySelector<HTMLElement>('#detail')!;
    expect(detail.querySelector('.tete-l')!.textContent).toBe('Magie mineure (1 sort)À répartir · 0 / 1');
    expect([...detail.querySelectorAll<HTMLElement>('.mineurs .etiquette')].map((e) => [e.dataset.id, e.className.replace('etiquette pastille', '').trim()])).toEqual([['sorts/0', 'or'], ['sorts/1', 'fer']]);
    expect([detail.querySelector('.faits'), detail.querySelector('.filigrane'), detail.querySelector('.proses')!.className]).toEqual([null, null, 'defile proses pied']);
  });

  it('les possessions : la bourse tombée (son dé, la somme, le Statut et sa formule), le choix du niveau sous son nom, chaque dotation et ses objets ; au détail, le bagage à ses vignettes et l’objet pris', () => {
    const pinceau = bouton('dotation/6/0', 'Pinceau (brosse)', { presse: true, icone: 'objet/palette', page: entite('option', 'Pinceau', [puce('specialisation', 'brosse'), ligne('sous', 'Outils'), puce('prix', 'Prix', '4/–'), { type: 'fond', id: 'vignette', fond: 'pinceau' }]) });
    const objet = (id: string, nom: string, note: string | null = null): Puce => ({ ...puce(id, nom, note), page: entite(id, nom, [{ type: 'fond', id: 'vignette', fond: nom }]) });
    const bourse: Jet = { type: 'jet', id: 'bourse', ton: 'neutre', qui: null, combattant: null, libelle: 'Bourse', cible: null, resultat: '7/–', dr: null, verdict: null, modificateurs: [], detail: '7',
      page: entite('bourse', 'Bourse', [puce('de', '1d10', '7'), puce('statut', 'Statut', 'Argent 1'), ligne('formule', '1d10 pistoles × Standing')]) };
    const z = zones('trappings', [
      bourse, choix('dotation/6', [pinceau, bouton('dotation/6/1', 'Ciseau')], entite('dotation/6', 'Au choix', [ligne('note', 'Apprentie')])),
      { ...puce('dotations/0', 'Classe'), page: entite('dotations/0', 'Dotation des Courtisans', [objet('objet/0', 'Dague'), objet('objet/1', 'Cure-oreille', '× 2')]) },
      { ...puce('dotations/1', 'Niveau'), page: entite('dotations/1', 'Dotation de l’Apprentie', [pinceau]) },
      { ...puce('bagage', 'Le bagage'), page: entite('bagage', 'Le bagage', [objet('objet/0', 'Dague'), pinceau]) },
    ]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('trappings', 'Possessions', { presse: true })] }];
    const page = poser(z, 'bagage');
    const tirage = place(page, 'rangee-1')!;
    expect([tirage.querySelector('[data-primitive="d10"]')!.textContent, tirage.querySelector('.somme')!.textContent, [...tirage.querySelectorAll('.rub')].map((r) => r.textContent)]).toEqual(['7', '7/–', ['Bourse', 'Statut · Argent 1 1d10 pistoles × Standing']]);
    const largeursDesDes = (de: string) => {
      const tombee = { ...bourse, page: entite('bourse', 'Bourse', [puce('de', '2d10', de), puce('statut', 'Statut', 'Bronze 5')]) };
      return [...place(poser({ ...z, 'creation.corps': [tombee] }), 'rangee-1')!.querySelectorAll('[data-primitive="d10"]')].map((d) => d.getAttribute('width'));
    };
    expect([largeursDesDes('7'), largeursDesDes('7 2'), largeursDesDes('7 2 9 4 1 10 3 8 6 5')], 'en grand jusqu’à deux dés, à leur taille au-delà').toEqual([['54'], ['54', '54'], Array(10).fill('36')]);
    expect([place(page, 'rangee-2')!.querySelector('.rub')!.textContent, place(page, 'rangee-2')!.querySelector('.choisie small')!.textContent]).toEqual(['Au choix · Apprentie un seul', '(brosse)']);
    expect([...place(page, 'rangee-3')!.querySelectorAll('[data-primitive="ligneDeListe"]')].map((d) => [d.querySelector('.n')!.textContent, d.querySelector('.raison')?.textContent ?? null]), 'chaque objet d’une dotation en ligne de liste, sa note au bout').toEqual([['Dague', null], ['Cure-oreille', '× 2']]);
    expect([place(page, 'rangee-4')!.querySelector('.rub')!.textContent, place(page, 'rangee-4')!.querySelector('[data-primitive="ligneDeListe"]')!.textContent]).toEqual(['Dotation de l’Apprentie', 'Pinceau (brosse)Choisi']);
    const detail = page.querySelector<HTMLElement>('#detail')!;
    expect([detail.querySelector('.ruban')!.textContent, detail.querySelector('.sous-titre')!.textContent]).toEqual(['Possessions', '2 possessions · bourse 7/–']);
    expect([...detail.querySelectorAll('.objet')].map((o) => [o.className, o.textContent])).toEqual([['objet', 'Dague'], ['objet choisi', 'PinceauAu choix']]);
    expect([detail.querySelector('.objet-pris .cartouche')!.textContent, detail.querySelector('.objet-pris>.chiffres')!.textContent]).toEqual(['Pinceau (brosse)Outils', '4/–']);
  });

  it('l’identité : le sexe en plaques, le tirage du nom et sa ligne écrite au champ du kit, jouée dès qu’elle est écrite, le physique à ses dés ; au détail, le héros, son espèce et son Niveau, ses traits, la Motivation à sa liste, chaque ligne écrite et l’emblème de sa carrière', () => {
    const ecrit = (id: string, libelle: string, valeur: string, focus = false): Formulaire => ({ type: 'formulaire', id, libelle, verbe: 'renommer', focus, refus: null,
      champs: [{ type: 'fixe', id: 'axe', nom: 'axe', optionnel: false, valeur: id }, { type: 'saisieTexte', id: 'nom', nom: 'valeur', optionnel: false, ton: 'neutre', libelle, valeur }] });
    const trait = (id: string, nom: string, valeur: string, de: string, n: string): Puce => ({ ...puce(id, nom, valeur), page: entite(id, nom, [puce('de', de, n)]) });
    const couleur = (id: string, nom: string, plage: string, presse = false) => bouton(id, nom, { presse, page: entite('option', nom, [puce('plage', '2d10', plage)]) });
    const z = zones('details', [
      { ...choix('sexe', [bouton('sexe/0', 'Masculin'), bouton('sexe/1', 'Féminin', { presse: true })]), libelle: 'Sexe' },
      bouton('nom', 'Tirer un nom'), ecrit('nomDuHeros', 'Nom', 'Astrid <A>'), trait('age', 'Âge', '23', '1d10+15', '8'), trait('yeux', 'Yeux', 'Marron', '2d10', '16'),
      { ...choix('motivation', [bouton('motivation/0', 'Curieux'), bouton('motivation/1', 'Rebelle', { presse: true })]), type: 'liste', libelle: 'Motivation' },
      { ...choix('choixYeux', [couleur('choixYeux/0', 'Bleu', '05–07', true), couleur('choixYeux/1', 'Marron', '15–17')]), libelle: 'Choisir la couleur des yeux' },
      { ...choix('choixSecondeCouleur', [bouton('choixSecondeCouleur/0', 'Une seule couleur', { presse: true }), couleur('choixSecondeCouleur/1', 'Bleu', '05–07')]), libelle: 'Seconde couleur des yeux' },
    ]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('details', 'Identité', { presse: true })] }];
    z['groupe.gestes'] = [bouton('creer', 'Créer', { page: entite('heros', 'Astrid <A>', [puce('espece', 'Humains'), { ...puce('carriere', 'Artiste Apprentie'), icone: 'objet/palette' }]) })];
    const page = poser(z);
    const nom = place(page, 'rangee-1')!;
    expect([...nom.querySelectorAll('.plaque')].map((p) => [p.textContent!.trim(), p.classList.contains('armee')])).toEqual([['Masculin', false], ['Féminin', true], ['Tirer un nom', false]]);
    expect([[...nom.querySelectorAll('.rub')].map((r) => r.textContent), nom.querySelector<HTMLInputElement>('form.ligne-ecrite[data-id="nomDuHeros"] .champ input')!.value]).toEqual([['Sexe', 'Nom tiré ou écrit'], 'Astrid <A>']);
    const joues: Jeu[] = [];
    brancherLesElements(page, (jeu) => joues.push(jeu));
    const champDuNom = nom.querySelector<HTMLInputElement>('.ligne-ecrite input')!;
    champDuNom.value = 'Brunhilde';
    champDuNom.dispatchEvent(new Event('change', { bubbles: true }));
    expect(joues, 'le nom écrit joue son formulaire').toEqual([{ type: 'renommer', args: ['nomDuHeros', 'Brunhilde'] }]);
    vi.useFakeTimers();
    document.body.append(page);
    try {
      champDuNom.value = 'Brunhilda';
      champDuNom.dispatchEvent(new Event('input', { bubbles: true }));
      vi.advanceTimersByTime(299);
      expect(joues, 'la frappe en cours ne joue rien').toHaveLength(1);
      vi.advanceTimersByTime(1);
      expect(joues[1], 'la pause joue ce qui est écrit').toEqual({ type: 'renommer', args: ['nomDuHeros', 'Brunhilda'] });
    } finally {
      page.remove();
      vi.useRealTimers();
    }
    expect([...place(page, 'rangee-3')!.querySelectorAll('.mesure')].map((m) => [m.querySelector('[data-primitive="d10"]')!.textContent, m.textContent!.replace(/\s+/g, ' ').trim()])).toEqual([['8', '8Âge 1d10+1523'], ['16', '16Yeux 2d10Marron']]);
    const yeux = place(page, 'rangee-4')!;
    expect([...yeux.querySelectorAll('.rub')].map((r) => r.textContent)).toEqual(['Choisir la couleur des yeux', 'Seconde couleur des yeux']);
    expect([...yeux.querySelectorAll('.lignes')].map((l) => [...l.querySelectorAll('.ligne-de-liste')].map((x) => [x.className.includes('choisie'), x.querySelector('.n')!.textContent, x.querySelector('em.chiffres')?.textContent ?? null])))
      .toEqual([[[true, 'Bleu', '05–07'], [false, 'Marron', '15–17']], [[true, 'Une seule couleur', null], [false, 'Bleu', '05–07']]]);
    const detail = page.querySelector<HTMLElement>('#detail')!;
    expect([detail.querySelector('.ruban')!.textContent, detail.querySelector('.titre')!.textContent, detail.querySelector('.sous-titre')!.textContent]).toEqual(['Identité', 'Astrid <A>', 'Humains · Artiste Apprentie']);
    expect([...detail.querySelectorAll('.faits.quatre>.libelle-valeur')].map((f) => f.textContent)).toEqual(['Âge23', 'YeuxMarron']);
    const motivation = detail.querySelector<HTMLElement>('.ligne-ecrite[data-id="motivation"]')!;
    expect([motivation.querySelector('.rub')!.textContent, motivation.querySelector('input')!.value, JSON.parse(motivation.querySelector<HTMLElement>('.liste-a-choisir')!.dataset.arbre!).entrees.map((e: { nom: string }) => e.nom)]).toEqual(['Motivation', 'Rebelle', ['Curieux', 'Rebelle']]);
    expect([...detail.querySelector('.signature')!.children].map((e) => e.tagName === 'svg' ? 'svg' : e.className.split(' ')[0])).toEqual(['svg', 'sceau']);
  });

  it('la présentation : la tête du héros présenté, ses faits, ses Blessures, ses réserves ; ce qui s’écrit au pied ; au détail, sous sa carrière, son profil, ses Compétences par nom nu et spécialisation, ses Talents', () => {
    const z = zones('presentation', [puce('nom', 'Astrid'), puce('carac/CC', 'CC', '28'), puce('motivation', 'Motivation', 'Peindre <tout>')]);
    z['groupe.gestes'] = [bouton('creer', 'Créer', { page: entite('heros', 'Astrid <A>', [
      puce('espece', 'Humains'), puce('carriere', 'Artiste Apprentie'), puce('classe', 'Courtisans'), puce('age', 'Âge', '23'), puce('statut', 'Statut', 'Argent 1'),
      jauge('blessures', 'Blessures', 9, 10), puce('reserve/fate', 'Destin', '3'), puce('profil/m', 'M', '4'), puce('carac/CC', 'CC', '28'),
      { ...puce('competence/0', 'Art (Peinture)', '49'), page: entite('art', 'Art', [puce('specialisation', 'Peinture')]) }, { ...puce('competence/1', 'Calme', '37'), page: entite('calme', 'Calme', []) },
      puce('talent/0', 'Chanceux'),
    ]) })];
    const page = poser(z);
    const corps = place(page, 'corps')!;
    expect([corps.querySelector('.nom-propre')!.textContent, [...corps.querySelectorAll('.tete .l')].map((l) => l.textContent)]).toEqual(['Astrid <A>', ['Humains', 'Artiste Apprentie · Courtisans']]);
    expect([...corps.querySelectorAll('.faits>.libelle-valeur')].map((f) => f.textContent)).toEqual(['Âge23', 'StatutArgent 1']);
    expect([corps.querySelector('.libelle-valeur.mesure')!.textContent!.replace(/\s+/g, ''), corps.querySelectorAll('.en-reserve .res').length]).toEqual(['Blessures9/10', 1]);
    expect([place(page, 'pied')!.querySelector('.rub')!.textContent, place(page, 'pied')!.querySelector('.motivation')!.textContent]).toEqual(['Motivation', 'Peindre <tout>']);
    const detail = page.querySelector<HTMLElement>('#detail')!;
    expect(detail.querySelector('.ruban')!.textContent).toBe('Artiste Apprentie');
    expect([...detail.querySelectorAll('.profil-en-cases .carac')].map((c) => c.textContent)).toEqual(['M4', 'CC28']);
    expect([...detail.querySelectorAll('.competences .ligne-de-liste')].map((l) => [l.querySelector('small')?.textContent ?? null, l.textContent!.replace(/\s+/g, ' ').trim()])).toEqual([['(Peinture)', 'Art (Peinture)49'], [null, 'Calme37']]);
    expect([...detail.querySelectorAll('.talents [data-primitive="ligneDeListe"]')].map((t) => t.textContent), 'ses Talents en lignes, comme à la fiche').toEqual(['Chanceux']);
    expect(detail.querySelector('.etiquette'), 'aucune étiquette : ce que le héros possède est en ligne').toBeNull();
  });

  it('le héros en création : son nom échappé, ses PX, le registre des pages (la rubrique et le gain de chaque acquis, ce qu’il retient ; l’ouverte, celles à venir)', () => {
    const page = poser(zones('chars', [METHODE]));
    const heros = page.querySelector<HTMLElement>('#registre-des-etapes')!;
    expect(heros.querySelector('.nom-propre')!.textContent).toBe('Astrid <neuve>');
    expect(heros.querySelector('.niche')).toBeNull();
    expect(heros.querySelector('[data-texte="total des gains"]')!.textContent).toBe('70');
    const registre = [...heros.querySelectorAll<HTMLElement>('.registre-d-etapes > .etape-du-registre')];
    expect(registre.map((r) => [r.className.replace('etape-du-registre ', ''), r.querySelector('.rub')!.textContent, r.querySelector('.valeur')!.textContent])).toEqual([
      ['faite', 'Race+20 PX', 'Humains'], ['faite', 'Page career', ''], ['ouverte', 'Caractéristiques+50 PX', ''], ['a-venir', 'Page star', ''], ['a-venir', 'Page presentation', ''],
    ]);
  });

  it('une étape refusée de la frise ne porte aucun jeu et dit son refus au survol (#7525)', () => {
    const z = zones('species', []);
    const titre = z['creation.titre']![0];
    const etapes = titre.etapes!.map((b) => (b.id === 'chars' ? { ...b, refus: 'Choisissez une Carrière.' } : b));
    const frise = poser({ ...z, 'creation.titre': [{ ...titre, etapes }] }).querySelector('.suite-d-etapes')!;
    expect(['chars', 'career'].map((id) => { const e = frise.querySelector(`[data-id="${id}"]`)!; return [e.hasAttribute('data-jeu'), e.getAttribute('aria-disabled'), e.getAttribute('data-bulle')]; }))
      .toEqual([[false, 'true', 'Choisissez une Carrière.'], [true, null, null]]);
  });

  it('les gestes de la page au coin : la précédente, puis la suivante fermée de son refus ; la première page n’a que la suivante', () => {
    const gestes = (page: HTMLElement) => [...page.querySelectorAll<HTMLButtonElement>('#pas .gestes-de-pas .plaque')].map((b) => [b.dataset.id, b.disabled]);
    expect(gestes(poser(zones('chars', [METHODE], 'Total 96/100.')))).toEqual([['precedente', false], ['suivante', true]]);
    expect(page0().querySelector('#registre-des-etapes .plaque')).toBeNull();
    expect(gestes(poser({ ...zones('species', []), 'creation.gestes': [bouton('suivante', 'Suivant')] }))).toEqual([['suivante', false]]);
  });

  it('le refus que l’hôte dit : sa bulle sur le geste qui avance, aucune sans lui', () => {
    const page = document.createElement('main');
    page.innerHTML = parcoursParEtapes(zones('chars', [METHODE], 'Total 96/100.'), CREATION, dessins, { avis: '<span class="bulle-refus">Refusé.</span>' });
    expect(page.querySelector('#pas [data-id="suivante"] .bulle-refus')!.textContent).toBe('Refusé.');
    expect(page0().querySelector('.bulle-refus')).toBeNull();
  });

  /** Un dé de la création encore à lancer, à fixer d'un formulaire. */
  const JET: Jet = { type: 'jet', id: 'jets/0/0', ton: 'neutre', libelle: 'Race au d100', qui: null, combattant: null, cible: null, resultat: null, dr: null, verdict: null, modificateurs: [], detail: null };
  const FIXER: Formulaire = { type: 'formulaire', id: 'fixer', libelle: 'Fixer le dé', verbe: 'fixer', focus: false, refus: null, champs: [
    { type: 'saisieNombre', id: 'fixer/roll', nom: 'roll', optionnel: false, ton: 'neutre', libelle: 'Dé', valeur: 7, min: 1, max: 100, pas: 1 }] };
  const poserUneRangee = (id: string) => bouton(`rangees/${id}`, id, { jeu: { type: 'fixer', args: [id] } });
  const rangees = (...ids: string[]): Choix => ({ ...choix('rangees', ids.map(poserUneRangee)), type: 'liste', libelle: 'Choisir la rangée' });
  const jeuDe = (el: Element | HTMLElement | null) => JSON.parse((el as HTMLElement).dataset.jeu!) as Jeu;

  it('la fenêtre qui demande un choix : posée devant le parcours, inerte sous elle, son geste jouable ; sans elle, le parcours joue', () => {
    const prendre = bouton('prendre', 'Prendre', { focus: true });
    const page = poser({ ...zones('chars', [METHODE]), 'fenetre.titre': [ligne('titre', 'Variante')], 'fenetre.corps': [JET], 'fenetre.gestes': [prendre, choix('option', [bouton('option/0', 'Cornu')])] });
    expect(page.querySelector('.parcours-par-etapes')!.hasAttribute('inert')).toBe(true);
    const fenetre = page.querySelector<HTMLElement>('.scene-fixe > [data-piece="fenetre"]')!;
    expect(fenetre.dataset.rect).toBe(CADRES.fenetre.join(' '));
    expect(fenetre.querySelector('.ruban')!.textContent).toBe('Variante');
    expect(fenetre.closest('.parcours-par-etapes')).toBeNull();
    expect([page0().querySelector('.parcours-par-etapes')!.hasAttribute('inert'), page0().querySelector('[data-piece="fenetre"]')]).toEqual([false, null]);
  });

  it('un dé en main se pose à la place de sa valeur, son chiffre à écrire sur sa face, sans fenêtre ; les autres places inertes. MyEdO/game#7883', () => {
    const tirage = bouton('tirage', 'Race au d100');
    const page = poser({ ...zones('species', [tirage, choix('famille', [bouton('famille/0', 'Humains')])]), 'fenetre.titre': [ligne('titre', 'Race')], 'fenetre.corps': [JET], 'fenetre.gestes': [bouton('lancer', 'Lancer le dé', { focus: true }), FIXER, rangees('humains', 'nains')] });
    expect(page.querySelector('[data-piece="fenetre"]')).toBeNull();
    const auDe = place(page, 'rangee-1')!;
    const form = auDe.querySelector<HTMLFormElement>('form[data-verbe="fixer"]')!;
    expect([form.querySelector('.de-a-ecrire input')!.getAttribute('value'), [...form.querySelectorAll('.gestes-du-de button')].map((b) => b.textContent!.trim())]).toEqual(['7', ['Fixer le dé', 'Lancer le dé']]);
    const arbre = JSON.parse(auDe.querySelector<HTMLElement>('[data-arbre]')!.dataset.arbre!) as { entrees: { nom: string }[] };
    expect(arbre.entrees.map((e) => e.nom), 'les rangées hors de la page, à choisir sous le dé').toEqual(['humains', 'nains']);
    expect(['rangee-1', 'colonne-1'].map((nom) => place(page, nom)!.hasAttribute('inert'))).toEqual([false, true]);
    expect(['#etapes', '#pas', '#detail'].map((s) => page.querySelector(s)!.hasAttribute('inert'))).toEqual([true, true, true]);
  });

  it('les rangées que la page montre déjà se choisissent dans sa liste, sans être redites sous le dé. MyEdO/game#7883', () => {
    const famille = choix('famille', [bouton('famille/0', 'Humains', { jeu: poserUneRangee('humains').jeu })]);
    const page = poser({ ...zones('species', [bouton('tirage', 'Race au d100'), famille]), 'fenetre.corps': [JET], 'fenetre.gestes': [bouton('lancer', 'Lancer le dé'), FIXER, rangees('humains')] });
    expect([place(page, 'colonne-1')!.hasAttribute('inert'), jeuDe(place(page, 'colonne-1')!.querySelector('[data-jeu]'))]).toEqual([false, famille.valeurs[0].jeu]);
    expect(place(page, 'rangee-1')!.querySelector('[data-arbre]')).toBeNull();
  });

  it('le dé en main se pose où est l’élément qui l’a appelé. MyEdO/game#7883', () => {
    const page = document.createElement('main');
    const titre = { ...ligne('page', 'titre'), etapes: [bouton('details', 'Identité', { presse: true })] };
    page.innerHTML = parcoursParEtapes({ ...zones('details', [bouton('nom', 'Tirer un nom'), bouton('physique', 'Tirer le physique')]), 'creation.titre': [titre], 'fenetre.corps': [JET], 'fenetre.gestes': [bouton('lancer', 'Lancer le dé')] }, CREATION, dessins, { tire: 'physique' });
    expect(['rangee-1', 'rangee-3'].map((nom) => !!place(page, nom)!.querySelector('.de-en-main'))).toEqual([false, true]);
  });

  it('le physique dit « un seul tirage » quand un dé le tire, rien quand le joueur le choisit (CRB 006 l.21)', () => {
    const age = (page?: Puce['page']) => ({ ...puce('age', 'Âge', '23'), ...(page && { page }) });
    const rub = (els: Parameters<typeof zones>[1]) => place(poser({ ...zones('details', els), 'creation.titre': [{ ...ligne('page', 'titre'), etapes: [bouton('details', 'Identité', { presse: true })] }] }), 'rangee-3')!.querySelector('.rub')!.textContent;
    expect([rub([bouton('physique', 'Tirer le physique')]), rub([age(entite('age', 'Âge', [puce('de', '1d10', '8')]))]), rub([age()])])
      .toEqual(['Physique un seul tirage', 'Physique un seul tirage', 'Physique']);
  });

  it('la compagnie en bande : chaque héros au rang, son portrait et ce qu’il est, sans ses mesures ; sans personne, ce qu’elle en dit ; aucun socle', () => {
    const bjorn = entite('bjorn', 'Bjorn', [{ type: 'portrait', id: 'portrait', combattant: 'bjorn' }, ligne('carriere', 'Chasseur'), jauge('blessures', 'Blessures', 16, 16)]);
    const page = poser({ ...zones('chars', [METHODE]), 'groupe.heros': [bjorn] });
    const rangs = [...page.querySelectorAll<HTMLElement>('#groupe-en-bande .rang')];
    expect(rangs.map((r) => [r.querySelector('.nom-propre')!.textContent, r.querySelector('.sous-titre')!.textContent, r.querySelector('.jauge')])).toEqual([['Bjorn', 'Chasseur', null]]);
    expect(page.querySelector('.socle-compagnie')).toBeNull();
    expect(page0().querySelector('#groupe-en-bande .glose')!.textContent).toBe('Ce héros en sera le premier.');
  });

  it('hors du groupe (`creation.horsGroupe`) : aucune bande', () => {
    const page = poser({ ...zones('chars', [METHODE]), 'creation.horsGroupe': [] });
    expect([page.querySelector('#groupe-en-bande'), page.querySelector('#pas') !== null]).toEqual([null, true]);
  });

  it('l’importance d’un PNJ : une bascule à sa place, au-dessus de Destin et Résilience ; un Personnage Joueur n’en a pas', () => {
    const destin = compteur('destin', 1, 3, entite('destin', 'Destin', [jauge('reste', 'À répartir', 0, 3)]));
    const pnj = poser(zones('chars', [METHODE, AUGMENTATION, bouton('important', 'PNJ important', { presse: true }), destin]));
    expect([...pnj.querySelectorAll<HTMLElement>('#choix .bascule')].map((b) => [b.closest<HTMLElement>('.place')!.dataset.place, b.dataset.id, b.className.includes('allumee')])).toEqual([['choix/bascules', 'important', true]]);
    expect(PLACES['choix/bascules'][1] + PLACES['choix/bascules'][3]).toBeLessThanOrEqual(PLACES['choix/rangee-4'][1]);
    expect([pnj.querySelector('.restes'), place(poser(zones('chars', [METHODE, AUGMENTATION, destin])), 'bascules')]).toEqual([null, null]);
  });

  it('la race : avant le dé, le tirage et son gain, le détail à choisir ; la tirée gardée cochée à son gain, sans lui quand une autre est choisie ; les races à leur plage, les lignées à côté, la race ouverte', () => {
    const races = choix('famille', [bouton('famille/0', 'Humains', { presse: true, page: entite('option', 'Humains', [puce('plage', 'd100', '01–90')]) }), bouton('famille/1', 'Nains', { page: entite('option', 'Nains', [puce('plage', 'd100', '95–98')]) })]);
    const avant = poser(zones('species', [bouton('tirage', 'Race au d100 (+20 PX)', { page: entite('tirage', 'Race au d100', [puce('gain/px', 'PX', '+20 PX')]) }), races]));
    expect([place(avant, 'rangee-1')!.querySelector<HTMLElement>('.plaque')!.dataset.id, place(avant, 'rangee-1')!.querySelector('.plaque')!.textContent]).toEqual(['tirage', 'Race au d100+20 PX']);
    expect(avant.querySelector('#detail .glose')!.textContent).toBe('Ce que vous choisirez se lit ici.');
    const jet: Jet = { type: 'jet', id: 'tirage', ton: 'neutre', qui: null, combattant: null, libelle: 'Race au d100', cible: null, resultat: '14', dr: null, verdict: null, modificateurs: [], detail: 'Humains (Reiklander)' };
    const espece = { ...puce('espece', 'Humains (Reiklander)'), page: entite('espece', 'Humains (Reiklander)', [
      ligne('sous', 'Douze Compétences'), puce('fait/0', 'Mouvement', '4'), entite('talents', 'Talents', [puce('talent/0', 'Destinée')]), ligne('texte/0', 'Un.'), ligne('texte/1', 'Deux.')]) };
    const lignees = choix('lignee', [bouton('lignee/0', 'Reiklander', { presse: true }), bouton('lignee/1', 'Middenheim')]);
    const gardee = poser(zones('species', [jet, races, lignees, espece, puce('px', 'PX de création', '+20 PX')]));
    const tiree = place(gardee, 'rangee-1')!;
    expect([tiree.querySelector('[data-primitive="d10"]')!.textContent, tiree.querySelector('.rub')!.textContent, tiree.querySelector('.ligne-de-liste')!.className, tiree.querySelector('.ligne-de-liste')!.textContent]).toEqual(['14', 'Race au d100', expect.stringContaining('choisie'), 'Humains (Reiklander)+20 PX']);
    expect([...place(gardee, 'colonne-1')!.querySelectorAll('.ligne-de-liste')].map((l) => [l.className.includes('choisie'), l.querySelector('.n')!.textContent, l.querySelector('em.chiffres')!.textContent])).toEqual([[true, 'Humains', '01–90'], [false, 'Nains', '95–98']]);
    expect([place(gardee, 'colonne-2')!.querySelector('.rub')!.textContent, ...[...place(gardee, 'colonne-2')!.querySelectorAll('.ligne-de-liste .n')].map((l) => l.textContent)]).toEqual(['Lignée', 'Reiklander', 'Middenheim']);
    const detail = gardee.querySelector<HTMLElement>('#detail')!;
    expect([detail.querySelector('.ruban')!.textContent, detail.querySelector('.titre')!.textContent, detail.querySelector('.sous-titre')!.textContent, detail.querySelector('.vignette')]).toEqual(['Race', 'Humains (Reiklander)', 'Douze Compétences', null]);
    expect([detail.querySelector('.attributs')!.textContent!.trim(), ...[...detail.querySelectorAll('.prose')].map((x) => x.textContent)]).toEqual(['Destinée', 'Un.', 'Deux.']);
    const autre = place(poser(zones('species', [jet, races, espece])), 'rangee-1')!.querySelector('.ligne-de-liste')!;
    expect([autre.className.includes('choisie'), autre.textContent]).toEqual([false, 'Humains (Reiklander)']);
  });

  it('la variante : la liste au corps, le tirage au pied, la choisie ouverte', () => {
    const page = poser({ ...zones('chars', []), 'creation.titre': [{ ...ligne('page', 'titre'), etapes: [bouton('species', 'Race'), bouton('variante', 'Variante', { presse: true })] }], 'creation.corps': [
      bouton('tirage', 'Tirer la variante'), choix('variante', [bouton('variante/0', 'Aucune variante'), bouton('variante/1', 'Armure 2', { presse: true })]),
      { ...puce('varianteChoisie', 'Armure 2'), page: entite('varianteChoisie', 'Armure 2', [ligne('texte/0', 'Protégée.')]) }] });
    expect([...place(page, 'corps')!.querySelectorAll('.ligne-de-liste')].map((l) => [l.className.includes('choisie'), l.textContent])).toEqual([[false, 'Aucune variante'], [true, 'Armure 2']]);
    expect(place(page, 'pied')!.querySelector<HTMLElement>('.plaque')!.dataset.id).toBe('tirage');
    expect([page.querySelector('#detail .titre')!.textContent, page.querySelector('#detail .prose')!.textContent]).toEqual(['Armure 2', 'Protégée.']);
  });

  it('la carrière : avant le dé, le tirage et son gain ; ses jets, chaque tirée en pastille qui joue son geste (la choisie au laiton), le second lancer avec elles, la relance en plaque ; la classe et ses carrières côte à côte ; les bascules ; la carrière ouverte', () => {
    const classes = choix('classe', [bouton('classe/0', 'Courtisans', { presse: true }), bouton('classe/1', 'Riverains')]);
    const avant = poser(zones('career', [bouton('tirage', 'Carrière au d100 (+50 PX)', { page: entite('tirage', 'Carrière au d100', [puce('gain/px', 'PX', '+50 PX')]) }), classes]));
    expect(place(avant, 'rangee-1')!.querySelector('.plaque')!.textContent).toBe('Carrière au d100+50 PX');
    const jet: Jet = { type: 'jet', id: 'tirage', ton: 'neutre', qui: null, combattant: null, libelle: 'Carrière au d100', cible: null, resultat: '14 · 31', dr: null, verdict: null, modificateurs: [], detail: null };
    const page = poser(zones('career', [
      jet, bouton('relance', 'Relancer'), bouton('variante/1', 'Second lancer : Soldat'), choix('tirees', [bouton('tirees/0', 'Artiste', { presse: true }), bouton('tirees/1', 'Soldat')]),
      classes, choix('carriere', [bouton('carriere/0', 'Artiste', { presse: true }), bouton('carriere/1', 'Noble')]),
      bouton('restrictions', 'Ignorer les restrictions', { presse: true }), bouton('cotiers', 'Côtiers'),
      { ...puce('carriereChoisie', 'Artiste'), page: entite('carriereChoisie', 'Artiste', [ligne('sous', 'Courtisans'), puce('fait/statut', 'Statut', 'Argent 1')]) },
    ]));
    const tirage = place(page, 'rangee-1')!;
    expect([tirage.querySelector('.rub')!.textContent, [...tirage.querySelectorAll('[data-primitive="d10"]')].map((e) => e.textContent)]).toEqual(['Carrière au d100', ['14', '31']]);
    expect([...tirage.querySelectorAll<HTMLElement>('.tirees .pills .etiquette')].map((e) => [e.dataset.id, e.className.includes(' or')])).toEqual([['tirees/0', true], ['tirees/1', false], ['variante/1', false]]);
    expect([...tirage.querySelectorAll<HTMLElement>('.plaque')].map((b) => b.dataset.id)).toEqual(['relance']);
    expect(['colonne-1', 'colonne-2'].map((c) => [place(page, c)!.querySelector('.rub')!.textContent, place(page, c)!.querySelector('.choisie')!.textContent])).toEqual([['Classe', 'Courtisans'], ['Carrière', 'Artiste']]);
    expect([...place(page, 'rangee-4')!.querySelectorAll<HTMLElement>('.bascule')].map((b) => [b.dataset.id, b.className.includes('allumee')])).toEqual([['restrictions', true], ['cotiers', false]]);
    expect([page.querySelector('#detail .ruban')!.textContent, page.querySelector('#detail .sous-titre')!.textContent, page.querySelector('#detail .faits .valeur')!.textContent]).toEqual(['Carrière', 'Courtisans', 'Argent 1']);
  });

  it('un compteur aux valeurs espacées compte ce que disent ses valeurs : quinze clous, dix pleins, pour 0, 5, 10 et 15', () => {
    const page = entite('competence/0', 'Calme', [puce('carac', 'FM', '32'), puce('test', 'Test', '42')]);
    const z = zones('chars', [choix('competence/0', [0, 5, 10, 15].map((n) => bouton(`competence/0/${n}`, String(n), { presse: n === 10 })), page)]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('skills.career', 'Carrière', { presse: true })] }];
    const clous = poser(z).querySelector('[data-place="choix/corps"] .pas.clous')!;
    expect([clous.querySelectorAll('i').length, clous.querySelectorAll('i:not(.vide)').length, clous.getAttribute('aria-label')]).toEqual([15, 10, '10 sur 15']);
  });

  it('ce qu’aucune place de l’étape ne nomme défile à la suite de sa dernière place, sans quitter celles qui le nomment', () => {
    const dotations = { ...choix('dotationsDuNiveauSuivant', [bouton('dotationsDuNiveauSuivant/0', 'Veste de cuir', { presse: true }), bouton('dotationsDuNiveauSuivant/1', 'Porte-voix')]), libelle: 'Dotations du niveau 2' };
    const page = poser(zones('career', [bouton('restrictions', 'Ignorer les restrictions'), dotations, { ...puce('carriereChoisie', 'Artiste'), page: entite('carriereChoisie', 'Artiste', []) }]));
    const restes = place(page, 'rangee-4')!.querySelector('.restes')!;
    expect([...restes.querySelectorAll<HTMLElement>('[data-id]')].map((b) => b.dataset.id)).toEqual(expect.arrayContaining(['dotationsDuNiveauSuivant/0', 'dotationsDuNiveauSuivant/1']));
    expect([place(page, 'rangee-4')!.querySelector<HTMLElement>('.bascule')!.dataset.id, restes.querySelector('.bascule'), restes.textContent!.includes('Artiste')]).toEqual(['restrictions', null, false]);
    expect(poser(zones('career', [bouton('restrictions', 'Ignorer les restrictions')])).querySelector('.restes')).toBeNull();
  });

  it('la prose d’une page : ses paragraphes, la table que lit l’hôte et sa liste, le gras et l’italique rendus, le reste échappé', () => {
    const texte = '*Vif* et **fort** <ici>.\n\n| Mouvement | Marche |\n| --- | --- |\n| 4 | 8 |\n\n- un\n- deux';
    const page = poser({ ...zones('chars', []), 'creation.titre': [{ ...ligne('page', 'titre'), etapes: [bouton('variante', 'Variante', { presse: true })] }], 'creation.corps': [
      choix('variante', [bouton('variante/0', 'Armure 2', { presse: true })]), { ...puce('varianteChoisie', 'Armure 2'), page: entite('varianteChoisie', 'Armure 2', [ligne('texte/0', texte)]) }] });
    const proses = [...page.querySelectorAll('#detail .proses > .prose')];
    expect(proses.map((x) => x.tagName)).toEqual(['P', 'TABLE', 'UL']);
    expect([proses[0].innerHTML, [...proses[1].querySelectorAll('th')].map((c) => c.textContent), [...proses[1].querySelectorAll('td')].map((c) => c.textContent), [...proses[2].querySelectorAll('li')].map((c) => c.textContent)])
      .toEqual(['<i>Vif</i> et <b>fort</b> &lt;ici&gt;.', ['Mouvement', 'Marche'], ['4', '8'], ['un', 'deux']]);
  });

  it('les emplacements d’une dotation : une branche en options, la choisie devenue la liste de ce qu’elle ouvre, déroulée au clic ; plusieurs, ou trop de valeurs, chacun sa liste', () => {
    const [septieme, huitieme, ouverteEn] = [[7], [8], [7, 1]].map(adresseDeCreation.dotation);
    const branche = (id: string, noms: string[], presse?: number) => choix(id, noms.map((nom, k) => bouton(`${id}/${k}`, nom, { presse: k === presse })));
    const armes = (id: string, n: number): Choix => ({ ...choix(id, Array.from({ length: n }, (_, k) => bouton(`${id}/${k}`, `Arme ${k}`))), type: 'liste', libelle: 'Arme (au choix)' });
    const rangee = (...els: Element[]) => {
      const z = zones('trappings', els);
      z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('trappings', 'Possessions', { presse: true })] }];
      const page = poser(z);
      document.body.replaceChildren(page);
      return place(page, 'rangee-2')!;
    };
    const cases = (r: HTMLElement) => [...r.querySelectorAll('.ligne-de-liste .n, .liste-a-choisir input')].map((x) => (x instanceof HTMLInputElement ? `[${x.value || x.placeholder}]` : x.textContent));
    expect(cases(rangee(branche(septieme, ['Fléau', 'Arme'])))).toEqual(['Fléau', 'Arme']);
    const ouverte = rangee(branche(septieme, ['Fléau', 'Arme'], 1), armes(ouverteEn, 14));
    expect([cases(ouverte), ouverte.querySelector('.rub')!.textContent]).toEqual([['Fléau', '[Arme (au choix)]'], 'Au choix un seul']);
    const joues: Jeu[] = [];
    brancherLesElements(document.querySelector('main')!, (jeu) => joues.push(jeu));
    ouverte.querySelector<HTMLElement>('.voir')!.click();
    ouverte.querySelectorAll<HTMLElement>('.deroulant .entree')[3].click();
    expect(joues, 'la liste s’ouvre sur la page qui la montre').toEqual([{ type: `${ouverteEn}/3`, args: [] }]);
    expect(cases(rangee(branche(septieme, ['Fléau', 'Arme'], 0), branche(huitieme, ['Filet', 'Fouet'])))).toEqual(['[Fléau]', '[Filet ou Fouet]']);
    expect(cases(rangee(armes(septieme, 40)))).toEqual(['[Arme (au choix)]']);
    document.body.replaceChildren();
  });

  it('les possessions : sans choix, la rangée des options reste vide ; les dotations au-delà de la première, à la suite l’une de l’autre ; l’objet du bagage sans fond, à son icône', () => {
    const dotation = (k: number, nom: string) => ({ ...puce(`dotations/${k}`, nom), page: entite(`dotations/${k}`, nom, [{ ...puce('objet/0', 'Cape'), page: entite('objet/0', 'Cape', []) }]) });
    const bagage = { ...puce('bagage', 'Le bagage'), page: entite('bagage', 'Le bagage', [{ ...puce('objet/0', 'Cape'), page: entite('cape', 'Cape', [{ type: 'icone', id: 'icone', icone: 'objet/cape' }]) }]) };
    const z = zones('chars', [dotation(0, 'Dotation : Citadins'), dotation(1, 'Dotation : Agitateur'), dotation(2, 'Dotation : Pamphlétaire'), bagage]);
    z['creation.titre'] = [{ ...ligne('page', 'titre'), etapes: [bouton('trappings', 'Possessions', { presse: true })] }];
    const page = poser(z);
    expect((place(page, 'rangee-2')?.textContent ?? '').trim()).toBe('');
    expect(['rangee-3', 'rangee-4'].map((r) => [...place(page, r)!.querySelectorAll('.rub')].map((x) => x.textContent))).toEqual([['Dotation : Citadins'], ['Dotation : Agitateur', 'Dotation : Pamphlétaire']]);
    expect(page.querySelector('#detail .objet .img svg[data-primitive="picto"]')).not.toBeNull();
  });

  it('la race tirée et gardée : sa ligne cochée dit le gain de la page, quelle que soit sa part', () => {
    const jet: Jet = { type: 'jet', id: 'tirage', ton: 'neutre', qui: null, combattant: null, libelle: 'Race au d100', cible: null, resultat: '63', dr: null, verdict: null, modificateurs: [], detail: 'Humains' };
    const gardee = (gain: Puce[]) => place(poser(zones('species', [jet, ...gain])), 'rangee-1')!.querySelector('.ligne-de-liste')!;
    expect(['px', 'fortune'].map((part) => { const l = gardee([puce(part, 'Gain', `+1 ${part}`)]); return [l.classList.contains('choisie'), l.querySelector('.etiquette')!.textContent]; })).toEqual([[true, '+1 px'], [true, '+1 fortune']]);
    expect(gardee([]).classList.contains('choisie')).toBe(false);
    const chars = poser(zones('chars', [METHODE, puce('bonusDeCarriere', 'Caractéristiques de carrière', '+6')]));
    expect(chars.querySelector('.restes'), 'le gain d’une page se dit au registre, pas à la suite de ses places').toBeNull();
  });
});
