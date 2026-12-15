// @vitest-environment jsdom
// MyEdO/game#5805
import { describe, expect, it } from 'vitest';
import type { Bouton, Element, Entite, Puce } from '../../src/hote/elements';
import { CADRES } from './ecran';
import { jeuDuClic, type DessinsDeLHote } from './elements';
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
  puce('couche/souple', 'Souple', souple?.[1] ?? null, souple?.[0]), puce('couche/flexible', 'Flexible', flexible?.[1] ?? null, flexible?.[0]),
  puce('couche/rigide', 'Rigide', rigide?.[1] ?? null, rigide?.[0]), puce('pa', 'PA', String(pa)),
]);

function afficher(objet?: Entite) {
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
    'fiche.porteur': [entite('berta', 'Berta', [])], 'fiche.sections': [{ ...entite('section/possessions', 'Possessions', []), page: possessions }],
    'fiche.objet': objet ? [objet] : [],
  }, dessins);
  return page;
}

describe('les possessions de la fiche du héros (#6916)', () => {
  it('l’armure portée se lit par localisation : une pièce par couche, les Points d’Armure, la cape à part', () => {
    const page = afficher();
    const table = page.querySelector('.armure .table')!;
    expect([...table.querySelectorAll('i')].map((i) => i.textContent)).toEqual(['', 'Souple', 'Flexible', 'Rigide', 'PA']);
    expect([...table.querySelectorAll('b')].map((b) => b.textContent)).toEqual(['Tête', 'Corps', 'Cape']);
    expect([...table.querySelectorAll('.couche')].map((c) => c.textContent)).toEqual(['—', '—', '—', 'Veste de cuir', 'Cotte de mailles', 'Plastron', 'Cape']);
    expect([...table.querySelectorAll('.pa')].map((c) => c.textContent)).toEqual(['PA', '0', '5', '']);
    expect(table.querySelectorAll('.couche.sans[data-jeu]').length, 'une couche vide ne se presse pas').toBe(0);
    expect(jeuDuClic(table.querySelector<HTMLElement>('.couche[data-bulle="Cotte de mailles"]')!), 'la pièce ouvre sa possession').toEqual({ fiche: { porteur: 'berta', objet: 'cotte' } });
    expect(table.querySelector('.couche.large')?.textContent, 'la cape, hors des couches').toBe('Cape');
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

  it('la liste tient ce qui est porté d’autre et le vrac, l’objet ouvert à côté d’elle', () => {
    expect([...afficher().querySelectorAll('.inventaire > .liste [data-groupe]')].map((g) => (g as HTMLElement).dataset.groupe)).toEqual(['porte', 'vrac']);
    expect(afficher().querySelector('.inventaire > .ouvert')).toBeNull();
    expect(afficher({ ...entite('dague', 'Dague', []), page: entite('dague', 'Dague', []) }).querySelector('.inventaire > .ouvert')?.textContent).toContain('Dague');
  });
});
