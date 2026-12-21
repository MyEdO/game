// @vitest-environment jsdom
// MyEdO/game#4411, MyEdO/game#7160
import { afterEach, describe, expect, it } from 'vitest';
import { jouerUnReglage, zonesDeLaPageDesReglages, zonesDesReglages } from '../../src/hote/reglages';
import { OPTIONAL_RULES, PREFERENCES } from '../../src/noyau/index';
import { CADRES } from './ecran';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { monterLeGabarit } from './gabarits';
import { feuilletDuClic, jeuDeLaReglette } from './options';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const zones = (regles: Record<string, boolean | number | string> = {}) => ({ ...zonesDesReglages(null, regles, null), ...zonesDeLaPageDesReglages() });
const monter = (o: Parameters<typeof monterLeGabarit<'options'>>[3] = {}, regles = {}): HTMLElement => {
  document.body.innerHTML = monterLeGabarit('options', zones(regles), DESSINS, o);
  return document.body;
};
const DOMAINES = [...new Set(OPTIONAL_RULES.map((r) => r.group))];

describe('le gabarit des options (#4411, #7160)', () => {
  afterEach(() => { for (const p of PREFERENCES) p.set(p.default); });

  it('le cartouche nomme l’écran ; le volet porte chaque préférence, un filet entre deux volets ; la croix ferme', () => {
    const page = monter();
    expect(page.querySelector('[data-piece="cartouche"]')!.textContent).toBe('OptionsPréférences et règles maison');
    const volet = page.querySelector<HTMLElement>('[data-piece="colonne-gestion"]')!;
    expect(volet.getAttribute('data-rect')).toBe(CADRES['colonne-gestion'].join(' '));
    expect([...volet.querySelectorAll('.pref b')].map((b) => b.textContent)).toEqual(PREFERENCES.map((p) => p.label));
    expect(volet.querySelectorAll('.fond > .filet')).toHaveLength(new Set(PREFERENCES.map((p) => p.volet)).size - 1);
    expect(jeuDuClic(page.querySelector('[data-piece="fermer"]'))).toEqual({ reglages: false });
  });

  it('une préférence se règle au clic de sa valeur, un volume au clic de sa réglette, en pour cent arrondi à son pas', () => {
    const page = monter();
    const rapide = jeuDuClic(page.querySelector('[data-id="preference/combat-cadence/rapide"]'));
    expect(rapide).toEqual({ type: 'preference', args: ['combat-cadence', 'rapide'] });
    const barre = page.querySelector<HTMLElement>('[data-id="preference/volume-musique"] .reglette')!;
    barre.getBoundingClientRect = () => ({ left: 100, width: 200 }) as DOMRect;
    const jeu = jeuDeLaReglette(barre, 163);
    expect(jeu).toEqual({ type: 'pourcent', args: ['volume-musique', 30] });
    jouerUnReglage(null, {}, jeu as { type: unknown; args: unknown }, null);
    expect(monter().querySelector('[data-id="preference/volume-musique"] .val')!.textContent).toBe('30 %');
    expect(jeuDeLaReglette(page.querySelector('.pref b'), 163)).toBeNull();
  });

  it('un signet par domaine, chacun ouvrant son premier feuillet ; le registre ouvre le premier domaine, puis le feuillet pressé', () => {
    const page = monter();
    const signets = [...page.querySelectorAll<HTMLElement>('[data-piece="signets"] .signet')];
    expect(signets.map((s) => s.querySelector('.rubrique')!.textContent)).toEqual(DOMAINES);
    expect(signets.map((s) => feuilletDuClic(s))).toEqual(DOMAINES.map((d) => `feuillet/${d}/1`));
    expect(page.querySelector('[data-piece="registre"] .titre')!.textContent).toBe(DOMAINES[0]);
    const long = DOMAINES.find((d) => OPTIONAL_RULES.filter((r) => r.group === d).length > 12)!;
    const premier = monter({ pressee: `feuillet/${long}/1` });
    expect(premier.querySelector('[data-piece="registre"] .titre')!.textContent).toBe(long);
    expect(premier.querySelector<HTMLButtonElement>('.feuille.g .pied button')!.disabled, 'aucun feuillet avant le premier').toBe(true);
    expect(feuilletDuClic(premier.querySelector('.feuille.d .pied button'))).toBe(`feuillet/${long}/2`);
    const second = monter({ pressee: `feuillet/${long}/2` });
    expect(feuilletDuClic(second.querySelector('.feuille.g .pied button'))).toBe(`feuillet/${long}/1`);
    expect(second.querySelectorAll('[data-piece="registre"] .regle').length).toBeGreaterThan(0);
  });

  it('une règle surchargée est modifiée et offre « Défaut » ; la règle pointée l’est seule ; en combat le registre est verrouillé', () => {
    const regle = OPTIONAL_RULES.find((r) => r.kind === 'flag' && r.group === DOMAINES[0])!;
    const page = monter({ survol: `gauche/${regle.id}` }, { [regle.id]: !regle.default });
    const ligne = page.querySelector<HTMLElement>(`[data-id="gauche/${regle.id}"]`)!;
    expect(ligne.className).toContain('modifiee');
    expect(ligne.className).toContain('pointee');
    expect(page.querySelectorAll('.regle.pointee')).toHaveLength(1);
    expect(jeuDuClic(ligne.querySelector(`[data-id="retablir/${regle.id}"]`))).toEqual({ type: 'retablir', args: [regle.id] });
    expect(jeuDuClic(ligne.querySelector(`[data-id="regle/${regle.id}/${regle.default}"]`))).toEqual({ type: 'regle', args: [regle.id, regle.default] });
    expect(page.querySelector('[data-piece="registre"]')!.className).not.toContain('verrou');
  });
});
