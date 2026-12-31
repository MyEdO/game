// @vitest-environment jsdom
// MyEdO/game#5805
import { describe, expect, it } from 'vitest';
import { CADRES } from './ecran';
import { caseDeCarac, fiche } from './fiche';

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
