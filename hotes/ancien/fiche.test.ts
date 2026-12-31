// @vitest-environment jsdom
// MyEdO/game#5805
import { describe, expect, it } from 'vitest';
import type { Bouton, Element, Entite, Puce } from '../../src/hote/elements';
import { CADRES } from '../kit/ecran';
import { jeuDuClic, type DessinsDeLHote } from '../kit/elements';
import { caseDeCarac, fiche, ficheDuHeros } from './fiche';

const poser = (html: string) => {
  const hote = document.createElement('div');
  hote.innerHTML = html;
  return hote;
};
const reglage = { dessins: { moins: { trace: '' }, plus: { trace: '' } }, attrsMoins: 'data-a="moins" data-k="F"', attrsPlus: 'data-a="plus" data-k="F"', plus: false };

describe('la fiche d’un personnage du kit', () => {
  const page = poser(fiche({
    identite: { portrait: '<div class="portrait"></div>', nom: 'Bjorn <le Rouge>', lignes: ['Humain', 'Soldat'], precision: 'Pour l’Empereur !', blessures: { pv: 9, max: 13 }, corps: '<p class="etats"></p>', pied: '<button data-a="renvoyer"></button>' },
    bande: [{ abr: 'CC', valeur: 41, marquee: true, sous: '<i class="crans"></i>' }, { abr: 'F', valeur: 35, reglage }],
    gauche: { contenu: '<p>compétences</p>', ruban: 'Compétences' },
    droite: { contenu: '<p>talents</p>', onglets: '<div class="onglets"></div>' },
  }));
  const role = (r: keyof typeof CADRES) => page.querySelector<HTMLElement>(`[data-rect="${CADRES[r].join(' ')}"] > .cadre`)!;

  it('pose l’identité, la bande et les deux panneaux à leurs rôles du gabarit', () => {
    expect(role('identite').classList.contains('ident')).toBe(true);
    expect(role('profil').querySelector('.ruban')!.textContent).toBe('Caractéristiques');
    expect(role('progression-gauche').querySelector('.ruban')!.textContent).toBe('Compétences');
    expect(role('progression-droite').querySelector(':scope > .onglets')).not.toBeNull();
  });

  it('l’identité dit son nom échappé, ses lignes, ses Blessures et porte son pied', () => {
    const ident = role('identite');
    expect(ident.querySelector('.nom-propre')!.textContent).toBe('Bjorn <le Rouge>');
    expect([...ident.querySelectorAll('.l')].map((l) => l.textContent)).toEqual(['Humain', 'Soldat']);
    expect(ident.querySelector('.libelle-valeur.mesure')!.textContent).toContain('9 / 13');
    expect(ident.querySelector('.gestes-ident [data-a="renvoyer"]')).not.toBeNull();
  });

  it('chaque case de la bande dit son abréviation et sa valeur ; la marquée se distingue, la réglée porte son −/+', () => {
    const cases = [...role('profil').querySelectorAll<HTMLElement>('.carac')];
    expect(cases.map((c) => [c.querySelector('.ab')!.textContent, c.querySelector('.v')!.textContent])).toEqual([['CC', '41'], ['F', '35']]);
    expect(cases.map((c) => c.classList.contains('marquee'))).toEqual([true, false]);
    expect(cases[0].querySelector('.v + .crans')).not.toBeNull();
    const regle = cases[1].querySelector('.moins-plus')!;
    expect(regle.querySelector('.v')!.textContent).toBe('35');
    expect(regle.querySelector<HTMLButtonElement>('[data-a="moins"]')!.disabled).toBe(false);
    expect(regle.querySelector<HTMLButtonElement>('[data-a="plus"]')!.disabled).toBe(true);
  });

  it('une case seule se compose hors de la bande', () => {
    expect(poser(caseDeCarac({ abr: 'Ag', valeur: 30 })).querySelector('.carac .moins-plus')).toBeNull();
  });
});

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '', figurine: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, nom, ton: 'neutre', elements });
const puce = (id: string, libelle: string, valeur: string | null, objet?: string): Puce => ({
  type: 'puce', id, libelle, valeur, ton: 'neutre', detail: null, jeu: objet ? { fiche: { porteur: 'berta', objet } } : null,
});
const ligne = (id: string, libelle: string): Bouton => ({
  type: 'bouton', id: `possession/${id}`, libelle, jeu: { fiche: { porteur: 'berta', objet: id } }, presse: false, focus: false, touche: null, refus: null, detail: null,
});
const localisation = (id: string, nom: string, [souple, flexible, rigide]: (readonly [string, string] | null)[], pa: number) => entite(`localisation/${id}`, nom, [
  puce('couche/souple', 'Souple', souple?.[1] ?? null, souple?.[0] ?? `localisation/${id}/souple`), puce('couche/flexible', 'Flexible', flexible?.[1] ?? null, flexible?.[0] ?? `localisation/${id}/flexible`),
  puce('couche/rigide', 'Rigide', rigide?.[1] ?? null, rigide?.[0] ?? `localisation/${id}/rigide`), puce('pa', 'PA', String(pa)),
]);

function afficher(objet?: Entite, reste: Element[] = []) {
  const veste = ['veste', 'Veste de cuir'] as const;
  const possessions = entite('possessions', 'Possessions', [
    entite('armure', 'Armure portée', [
      localisation('tete', 'Tête', [null, null, null], 0),
      localisation('corps', 'Corps', [veste, ['cotte', 'Cotte de mailles'], ['plastron', 'Plastron']], 5),
      entite('cape', 'Cape', [puce('piece', 'Cape', 'Cape', 'cape')]),
    ]),
    entite('panoplies', 'Panoplies', []), entite('porte', 'Porté', [ligne('sac', 'Sac à dos')]), entite('vrac', 'En vrac et rangé', [ligne('dague', 'Dague')]),
  ]);
  const page = document.createElement('main');
  page.innerHTML = ficheDuHeros({
    'fiche.porteur': [entite('berta', 'Berta', [])], 'fiche.sections': [{ ...entite('section/possessions', 'Possessions', [ligne('sac', 'Sac à dos'), ligne('dague', 'Dague'), ...reste]), page: possessions }],
    'fiche.objet': objet ? [objet] : [],
  }, dessins);
  return page;
}

describe('les emplacements rapides au pied de la fiche (MyEdO/game#7779)', () => {
  const rapide = (k: number, plein: boolean, presse = false): Bouton => ({
    ...ligne(`r${k}`, plein ? `Sort ${k}` : `Raccourci ${k + 1}`), id: `raccourci/${k}`, jeu: { fiche: { porteur: 'berta', objet: `raccourci/${k}` } }, presse, ...(plein ? { icone: 'action/incanter' } : {}),
  });
  const page = document.createElement('main');
  const poserLes = (rapides: Bouton[]) => {
    page.innerHTML = ficheDuHeros({ 'fiche.porteur': [entite('berta', 'Berta', [])], 'fiche.sections': [entite('section/talents', 'Talents', [puce('t', 'Rapide', null)])], 'fiche.rapides': rapides }, dessins);
    return [...page.querySelectorAll<HTMLElement>('.page-de-fiche .raccourcis .case-r')];
  };

  it('chaque case se presse pour s’ouvrir, la libre sans mot, l’ouverte dite pressée', () => {
    const cases = poserLes([rapide(0, true), rapide(1, false, true)]);
    expect(cases.map((c) => c.querySelector('span.rubrique')!.textContent)).toEqual(['Sort 0', '']);
    expect(cases.map((c) => c.querySelector('[aria-label]')!.getAttribute('aria-label'))).toEqual(['Sort 0', 'Case 2, libre']);
    expect(cases.map((c) => c.querySelector('[aria-pressed]')!.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(jeuDuClic(cases[1].querySelector<HTMLElement>('.plaque')!)).toEqual({ fiche: { porteur: 'berta', objet: 'raccourci/1' } });
  });

  it('un porteur sans emplacement n’en montre pas la rangée', () => {
    expect(poserLes([])).toEqual([]);
    expect(page.querySelector('.raccourcis')).toBeNull();
  });
});

describe('les possessions de la fiche du héros (#6916)', () => {
  it('l’armure portée se lit par localisation : une pièce par couche, les Points d’Armure, la cape à part', () => {
    const page = afficher();
    const table = page.querySelector('.armure .table')!;
    expect([...table.querySelectorAll('i')].map((i) => i.textContent)).toEqual(['', 'Souple', 'Flexible', 'Rigide', 'PA']);
    expect([...table.querySelectorAll('b')].map((b) => b.textContent)).toEqual(['Tête', 'Corps', 'Cape']);
    expect([...table.querySelectorAll('.couche')].map((c) => c.textContent)).toEqual(['—', '—', '—', 'Veste de cuir', 'Cotte de mailles', 'Plastron', 'Cape']);
    expect([...table.querySelectorAll('.pa')].map((c) => c.textContent)).toEqual(['PA', '0', '5', '']);
    expect(jeuDuClic(table.querySelector<HTMLElement>('.couche.sans')!), 'une couche vide ouvre son emplacement').toEqual({ fiche: { porteur: 'berta', objet: 'localisation/tete/souple' } });
    expect(jeuDuClic(table.querySelector<HTMLElement>('.couche[data-texte="piece Cotte de mailles"]')!), 'la pièce ouvre sa possession').toEqual({ fiche: { porteur: 'berta', objet: 'cotte' } });
    expect(table.querySelectorAll('.couche[data-bulle]').length, 'la bulle est au refus seul').toBe(0);
    expect(table.querySelector('.couche.large')?.textContent, 'la cape, hors des couches').toBe('Cape');
  });

  it('la possession ouverte : la main qui tient l’arme est la plaque armée (MyEdO/game#6890)', () => {
    const main = (id: string, presse: boolean): Bouton => ({ ...ligne(id, id), id: `main/${id}`, presse });
    const gestes = [...afficher(entite('epee', 'Épée', [main('principale', true), main('secondaire', false)])).querySelectorAll('.gestes-o .plaque')];
    expect(gestes.map((g) => [g.textContent!.trim(), g.classList.contains('armee')])).toEqual([['principale', true], ['secondaire', false]]);
  });

  it('l’armure du statbloc n’a pas d’onglet : la place des possessions l’absorbe ; une section hors de la table en prend un', () => {
    const onglets = (sections: Entite[]) => {
      const page = document.createElement('main');
      page.innerHTML = ficheDuHeros({ 'fiche.porteur': [entite('berta', 'Berta', [])], 'fiche.sections': sections }, dessins);
      return [...page.querySelectorAll('#sections .onglets .place, #sections .onglets > *')].map((o) => o.textContent?.trim());
    };
    const armure = entite('section/armure', 'Armure', [puce('pa', 'PA', '5')]);
    const possessions = entite('section/possessions', 'Possessions', [puce('sac', 'Sac', null)]);
    expect(onglets([armure, possessions])).toContain('Possessions');
    expect(onglets([armure, possessions])).not.toContain('Armure');
    expect(onglets([armure, possessions, entite('section/traits', 'Traits', [puce('t', 'Rapide', null)])])).toContain('Traits');
  });

  it('une section absente ne laisse pas de trou : chaque onglet prend la place de son rang parmi celles du héros', () => {
    const page = document.createElement('main');
    page.innerHTML = ficheDuHeros({ 'fiche.porteur': [entite('berta', 'Berta', [])], 'fiche.sections': ['attaques', 'competences', 'talents', 'possessions'].map((k) => entite(`section/${k}`, k, [puce('x', 'X', null)])) }, dessins);
    expect([...page.querySelectorAll<HTMLElement>('#sections .onglets .place')].map((o) => [o.textContent, o.dataset.place])).toEqual([
      ['attaques', 'sections-du-heros/onglet-1'], ['competences', 'sections-du-heros/onglet-2'], ['talents', 'sections-du-heros/onglet-3'], ['possessions', 'sections-du-heros/onglet-4']]);
  });

  it('chaque bien se dessine en ligne : sa presse ouvre son dossier, sa plaque sa fiche ; chaque mention sous son titre (#7465)', () => {
    const bouton = (id: string, libelle: string, fiche: { porteur: string; objet?: string }): Bouton => ({ ...ligne(id, libelle), id, jeu: { fiche } });
    const dossier = (uid: string) => bouton(`dossier/${uid}`, 'Ouvrir le dossier', { porteur: 'berta', objet: `bien/${uid}` });
    const page = afficher(undefined, [
      entite('bien/rex', 'Rex', [puce('nature', 'Bête', null), dossier('rex'), bouton('fiche/rex', 'Fiche', { porteur: 'rex' }), puce('lieu', 'Lieu', 'Bögenhafen'), puce('charge', 'Charge', '0 / 20'), puce('blessures', 'Blessures', '4 / 5'), puce('moral', 'Moral', '3')]),
      entite('bien/charrette', 'Charrette', [puce('nature', 'Véhicule', null), dossier('charrette')]),
      puce('mention/personne', 'Personnes', 'Deux domestiques, Un cocher'),
    ]);
    const groupes = [...page.querySelectorAll<HTMLElement>('.inventaire > .liste [data-groupe]')];
    expect(groupes.map((g) => [g.dataset.groupe, g.querySelector('.rub')!.textContent])).toEqual([
      ['porte', 'Porté'], ['vrac', 'En vrac et rangé'], ['biens', 'Animaux et autres biens'], ['mention/personne', 'Personnes'],
    ]);
    expect(groupes[3].querySelector('.lignes')!.textContent).toBe('Deux domestiques, Un cocher');
    const lignes = [...groupes[2].querySelectorAll<HTMLElement>('.ligne-de-liste')];
    expect(lignes.map((l) => [l.querySelector('.n > span')!.textContent, l.querySelector('.precision')!.textContent, l.querySelector('.raison')?.textContent, l.dataset.apercu && JSON.parse(l.dataset.apercu).faits])).toEqual([
      ['Rex', 'Bête · Bögenhafen', 'Blessures 4 / 5', 'Charge 0 / 20 · Moral 3'], ['Charrette', 'Véhicule', undefined, undefined],
    ]);
    expect(lignes.map((l) => jeuDuClic(l))).toEqual([{ fiche: { porteur: 'berta', objet: 'bien/rex' } }, { fiche: { porteur: 'berta', objet: 'bien/charrette' } }]);
    expect(lignes.map((l) => { const fiche = l.querySelector<HTMLElement>('.plaque'); return fiche && jeuDuClic(fiche); })).toEqual([{ fiche: { porteur: 'rex' } }, null]);
  });

  it('la liste tient ce qui est porté d’autre et le vrac ; le volet tient sa place à droite, ouvert comme fermé', () => {
    expect([...afficher().querySelectorAll('.inventaire > .liste [data-groupe]')].map((g) => (g as HTMLElement).dataset.groupe)).toEqual(['porte', 'vrac']);
    expect(afficher().querySelector('.page-a-volet > .colonne-du-volet > .chose-ouverte')?.classList.contains('sans')).toBe(true);
    const ouvert = afficher({ ...entite('dague', 'Dague', []), page: entite('dague', 'Dague', []) }).querySelector('.page-a-volet > .colonne-du-volet > .chose-ouverte');
    expect([ouvert?.classList.contains('sans'), ouvert?.textContent]).toEqual([false, expect.stringContaining('Dague')]);
  });
});

describe('les Augmentations et le volet de la fiche du héros (#7066)', () => {
  const bouton = (id: string, libelle: string, refus: string | null, detail: string | null = null): Bouton => ({ type: 'bouton', id, libelle, jeu: { type: id, args: [] }, presse: false, focus: false, touche: null, refus, detail });
  const fiche = (z: Parameters<typeof ficheDuHeros>[0]) => poser(ficheDuHeros({ 'fiche.porteur': [entite('berta', 'Berta', [])], ...z }, dessins));

  it('la puce du porteur ouverte au volet est choisie, les autres non', () => {
    const page = poser(ficheDuHeros({ 'fiche.porteur': [entite('berta', 'Berta', [
      { ...puce('carriere', 'Soldat', null, 'carriere'), ton: 'reussite' }, puce('espece', 'Humain', null, 'espece'), { ...puce('etat/sonne', 'Sonné', '1', 'etat/sonne'), ton: 'reussite' },
    ])] }, dessins));
    expect(['carriere', 'espece', 'etat/sonne'].map((id) => page.querySelector(`[data-id="${id}"]`)!.classList.contains('choisie'))).toEqual([true, false, true]);
  });

  it('la carrière que le nom du porteur répète ne s’écrit qu’une fois : le nom l’ouvre au volet (#7465)', () => {
    const lu = (nom: string, ton: Puce['ton'] = 'neutre') => {
      const page = poser(ficheDuHeros({ 'fiche.porteur': [entite('rex', nom, [{ ...puce('carriere', 'Familier de combat', null, 'carriere'), ton }])] }, dessins));
      const carriere = page.querySelectorAll<HTMLElement>('[data-id="carriere"]');
      return { nom: page.querySelector('[data-texte="nom"]')!.textContent, lignes: [...page.querySelectorAll('.identite-du-heros .l')].map((l) => l.textContent), ouvre: [...carriere].map((c) => c.dataset.jeu), auNom: !!carriere[0].closest('[data-texte="nom"]'), choisie: carriere[0].classList.contains('choisie') };
    };
    const renomme = lu('Griffu');
    expect(renomme).toMatchObject({ nom: 'Griffu', lignes: ['Familier de combat'], auNom: false });
    expect(lu('Familier de combat')).toEqual({ nom: 'Familier de combat', lignes: [], ouvre: renomme.ouvre, auNom: true, choisie: false });
    expect(lu('Familier de combat', 'reussite').choisie).toBe(true);
    expect(renomme.ouvre[0]).toBeTruthy();
  });

  it('la nature d’une Faveur se rend en Markdown (#7465)', () => {
    const faveur = { ...entite('faveur/1', 'Faveur mineure', []), page: entite('1', 'Faveur mineure', [{ type: 'ligne', id: 'nature', ton: 'neutre', texte: 'Rendre la *Bible*.\n\nAvant **Mitterfruhl**.', detail: null, touche: null }]) };
    expect([...fiche({ 'fiche.objet': [faveur] }).querySelectorAll('.prose.nature')].map((p) => p.innerHTML)).toEqual(['Rendre la <i>Bible</i>.', 'Avant <b>Mitterfruhl</b>.']);
  });

  it('le don de PX du propriétaire tient en tête de la colonne du volet, hors de l’identité ; le renvoi au Compendium sur le rang des PX (#7465)', () => {
    const page = fiche({ 'fiche.porteur': [entite('rex', 'Rex', [
      puce('experience', 'PX', '20'), bouton('renvoi', 'Compendium', null), { ...puce('proprietaire', 'Propriétaire', 'Berta'), jeu: { fiche: { porteur: 'berta' } } }, puce('proprietaire/px', 'PX du propriétaire', '300'),
      { type: 'formulaire', id: 'donner-des-px', libelle: 'Donner des PX', verbe: 'donnerDesPx', champs: [], refus: null, focus: false },
    ])] });
    const ids = (sel: string) => [...page.querySelectorAll<HTMLElement>(`${sel} [data-id]`)].map((e) => e.dataset.id);
    expect(ids('.colonne-du-volet > .tenue')).toEqual(['proprietaire', 'proprietaire/px', 'donner-des-px']);
    expect(ids('.identite-du-heros .avoirs')).toEqual(['experience', 'renvoi']);
    expect(ids('.identite-du-heros')).not.toContain('donner-des-px');
  });

  it('mener la bande et le rang au départ se choisissent en tête de la colonne du volet, hors de l’identité (#7905)', () => {
    const page = fiche({ 'fiche.porteur': [entite('rex', 'Rex', [bouton('mener', 'À la tête', null), { type: 'choix', id: 'rang', libelle: 'Rang au départ', valeurs: [bouton('rang/devant', 'Devant', null)] } as Element])] });
    expect(page.querySelector('.colonne-du-volet > .tenue')?.textContent).toMatch(/À la tête.*Rang au départ.*Devant/s);
    expect(page.querySelector('.identite-du-heros')?.textContent).not.toMatch(/À la tête|Devant/);
  });

  it('un État du porteur et un Atout d’une arme sont des mentions : l’État à la cire et son niveau, l’ouvert choisi, chacun son geste et son aperçu', () => {
    const terme = (p: Puce, nom: string): Puce => ({ ...p, apercu: { nom } });
    const page = fiche({
      'fiche.porteur': [entite('berta', 'Berta', [{ ...terme(puce('etat/sonne', 'Sonné', '1', 'etat/sonne'), 'Sonné'), ton: 'alerte' }, { ...puce('etat/a-terre', 'À Terre', '1', 'etat/a-terre'), ton: 'reussite' }, puce('bourse', 'Bourse', '3 CO')])],
      'fiche.sections': [{ ...entite('section/attaques', 'Attaques', []), page: entite('attaques', 'Attaques', [entite('arme/0', 'Bouclier', [puce('test', 'Test', '46'), terme(puce('qualite/0', 'Protectrice 2', null, 'qualite/0'), 'Protectrice')])]) }],
    });
    const mentions = [...page.querySelectorAll<HTMLElement>('[data-primitive="mention"]')];
    expect(mentions.map((m) => [m.dataset.id, m.dataset.genre, m.className, m.dataset.jeu !== undefined, m.dataset.apercu ? JSON.parse(m.dataset.apercu).nom : null])).toEqual([
      ['etat/sonne', 'etat', 'etiquette pastille mention cire', true, 'Sonné'], ['etat/a-terre', 'etat', 'etiquette pastille mention or choisie', true, null],
      ['qualite/0', 'trait', 'etiquette pastille mention', true, 'Protectrice'],
    ]);
    expect(page.querySelector('[data-id="bourse"] .etiquette')!.matches('.mention'), 'la bourse n’est pas une chose de règle').toBe(false);
  });

  it('une Compétence se lit en Caractéristique, Augmentations et total ; son achat sur la ligne, refusé en bulle', () => {
    const competence = (k: number, nom: string, total: string, aug: string | null, achat: Bouton[], ton: Puce['ton'] = 'neutre'): Puce => ({
      ...puce(`competence/${k}`, nom, total), ton, page: entite(`competence/${k}`, nom, [puce('caracteristique', 'FM', '34'), puce('augmentations', 'Augmentations', aug), ...achat]),
    });
    const page = fiche({ 'fiche.sections': [entite('section/competences', 'Compétences', [
      competence(0, 'Calme', '39', '5', [bouton('acheter', '+1', null, '15 PX')], 'reussite'), competence(1, 'Focalisation', '34', null, [bouton('acheter', '+1', 'Il manque 10 PX.', '10 PX')]), competence(2, 'Intuition', '34', null, []),
    ])] });
    expect([...page.querySelectorAll('.termes.composes.achetes .ligne-de-liste')].map((l) => [l.classList.contains('choisie'), l.querySelector('.de')?.textContent, l.querySelector('.aug')?.textContent, l.querySelector('.val')?.textContent, l.querySelector('.plaque')?.textContent ?? null]))
      .toEqual([[true, 'FM 34', '5', '39', '+115 PX'], [false, 'FM 34', '', '34', '+110 PX'], [false, 'FM 34', '', '34', null]]);
    const refusee = page.querySelectorAll<HTMLButtonElement>('.termes .plaque')[1];
    expect([refusee.disabled, refusee.dataset.bulle]).toEqual([true, 'Il manque 10 PX.']);
    expect(page.querySelector('.tete-de-table')?.textContent).toBe('Carac.Aug.');
  });

  it('des termes sans composition gardent leur ligne nue, un intertitre par groupe', () => {
    const page = fiche({ 'fiche.sections': [entite('section/talents', 'Talents', [puce('talent/0', 'Sang-froid', null), { type: 'ligne', id: 'groupe/offerts', ton: 'neutre', texte: 'À apprendre', detail: null, touche: null }, puce('talent/1', 'Costaud', null)])] });
    expect([page.querySelector('.tete-de-table'), page.querySelector('.termes > .rub')?.textContent, page.querySelectorAll('.termes .ligne-de-liste').length]).toEqual([null, 'À apprendre', 2]);
  });

  it('le volet dit toute chose ouverte : ses faits, le texte du livre et sa source, le renvoi au Codex en dernier geste', () => {
    const calme = { ...entite('competence/0', 'Calme', [bouton('renvoi', 'Ouvrir au Codex', null), bouton('augmenter', 'Augmenter · 15 PX', null)]),
      page: entite('competence/0', 'Calme', [puce('fait/0', 'FM', '34'), { type: 'ligne' as const, id: 'texte', ton: 'neutre' as const, texte: 'Premier.\n\nSecond.', detail: null, touche: null }, { type: 'ligne' as const, id: 'source', ton: 'neutre' as const, texte: 'Livre de base, p. 119', detail: null, touche: null }]) };
    const volet = fiche({ 'fiche.sections': [entite('section/talents', 'Talents', [puce('talent/0', 'Sang-froid', null)])], 'fiche.objet': [calme] }).querySelector('.page-a-volet > .colonne-du-volet > .chose-ouverte')!;
    expect([...volet.querySelectorAll('.livre .prose')].map((p) => p.textContent)).toEqual(['Premier.', 'Second.']);
    expect(volet.querySelector('.livre .glose')?.textContent).toBe('Livre de base, p. 119');
    expect([...volet.querySelectorAll('.gestes-o .plaque')].map((p) => p.textContent)).toEqual(['Augmenter · 15 PX', 'Ouvrir au Codex']);
  });

  it('le volet de la carrière dit ce que le niveau demande et donne, puis ses niveaux, avant le texte du livre ; les autres listes suivent', () => {
    const liste = (id: string, libelle: string, nom: string) => ({ type: 'liste' as const, id, ton: 'neutre' as const, libelle, focus: false, refus: null, valeurs: [bouton(`${id}/0`, nom, null)] });
    const carriere = { ...entite('carriere', 'Soldate', []), page: entite('carriere', 'Soldate', [
      entite('passage', 'Pour achever Recrue', [{ ...puce('condition/talent', 'Un Talent de ce niveau', '1 / 1'), ton: 'reussite' as const }, puce('condition/competences', '8 Compétences à +5', '6 / 8')]),
      entite('apport/0', 'Talents', [puce('talent/0', 'Vigilance', null)]),
      liste('classe/guerriers', 'Changer de carrière : Guerriers', 'Cavalier'), liste('parcours', 'Les niveaux de la carrière', 'Recrue'),
      { type: 'ligne' as const, id: 'texte', ton: 'neutre' as const, texte: 'Le livre.', detail: null, touche: null },
    ]) };
    const volet = fiche({ 'fiche.sections': [entite('section/talents', 'Talents', [puce('talent/0', 'Sang-froid', null)])], 'fiche.objet': [carriere] }).querySelector('.chose-ouverte')!;
    const rangs = ['Pour achever Recrue', '6 / 8', 'Talents', 'Vigilance', 'Les niveaux de la carrière', 'Recrue', 'Le livre.', 'Changer de carrière'].map((mot, k, tous) => volet.textContent!.indexOf(mot, k ? volet.textContent!.indexOf(tous[k - 1]) + 1 : 0));
    expect(rangs.every((r, k) => r >= 0 && (!k || r > rangs[k - 1])), rangs.join()).toBe(true);
    expect([...volet.querySelectorAll('.passage .ligne-de-liste')].map((l) => l.querySelector('svg') !== null), 'seule la condition remplie porte la coche').toEqual([true, false]);
  });

  it('une case du profil augmentée dit ce qui la compose, l’ouverte cernée', () => {
    const carac = (abr: string, valeur: string, ton: Puce['ton'], page?: Entite): Puce => ({ ...puce(`carac/${abr}`, abr, valeur), ton, ...(page ? { page } : {}) });
    const page = fiche({ 'fiche.profil': [carac('M', '4', 'neutre'), carac('Int', '80', 'reussite', entite('Int', 'Intelligence', [puce('initiale', 'Initiale', '65'), puce('augmentations', 'Augmentations', '+15')])), carac('F', '26', 'neutre', entite('F', 'Force', [puce('initiale', 'Initiale', '26'), puce('augmentations', 'Augmentations', null)]))] });
    expect([...page.querySelectorAll('.profil-en-cases .carac')].map((c) => [c.classList.contains('marquee'), c.querySelector('.compose')?.textContent ?? null])).toEqual([[false, null], [true, '65 +15'], [false, null]]);
  });
});
