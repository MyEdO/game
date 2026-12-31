// @vitest-environment jsdom
// MyEdO/game#4411, MyEdO/game#7160
import { afterEach, describe, expect, it } from 'vitest';
import { ligne } from '../../src/hote/elements';
import { jouerUnReglage, zonesDeLaPageDesReglages, zonesDesReglages } from '../../src/hote/reglages';
import { coeurDeLaPartie, OPTIONAL_RULES, PREFERENCES, regleOffertePour } from '../../src/noyau/index';
import { CADRES } from './ecran';
import { brancherLesElements, jeuDuClic, type DessinsDeLHote } from './elements';
import { monterLeGabarit } from './gabarits';
import { feuilletDuClic, pageDuClic, repartirLesRegles } from './options';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const zones = (regles: Record<string, boolean | number | string> = {}) => ({ ...zonesDesReglages(null, { id: 'essai', composition: { regles } }, null), ...zonesDeLaPageDesReglages() });
const monter = (o: Parameters<typeof monterLeGabarit<'options'>>[3] = {}, regles = {}): HTMLElement => {
  document.body.innerHTML = monterLeGabarit('options', zones(regles), DESSINS, o);
  return document.body;
};
const DOMAINES = [...new Set(OPTIONAL_RULES.map((r) => r.group))];
/** Le premier domaine dont les règles offertes hors partie débordent d'un feuillet. */
const long = DOMAINES.find((d) => OPTIONAL_RULES.filter((r) => r.group === d && regleOffertePour(r, coeurDeLaPartie(null))).length > 12)!;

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

  it('un réglage de la page prend place sous les préférences, sa valeur tenue entre deux pas (#7617)', () => {
    const volet = monter({ page: { nom: 'Matière', a: 'matiere', valeurs: [['claire', 'Claire'], ['sombre', 'Sombre'], ['bois', 'Bois']], tenue: 'sombre' } }).querySelector('[data-piece="colonne-gestion"]')!;
    const pref = volet.querySelector('[data-id="matiere"]')!;
    expect(pref.matches(':last-child'), 'sous les préférences').toBe(true);
    expect([...pref.querySelectorAll('b')].map((b) => b.textContent)).toEqual(['Matière', 'Sombre']);
    expect([...pref.querySelectorAll<HTMLElement>('[data-a="matiere"]')].map((b) => [b.dataset.k, b.ariaLabel])).toEqual([['claire', 'Claire'], ['bois', 'Bois']]);
  });

  it('une préférence se règle au clic de sa valeur, un volume à la prise de sa réglette, dont la poignée suit, une liste à ses deux pas ; tout au clavier', () => {
    const page = monter();
    const rapide = jeuDuClic(page.querySelector('[data-id="preference/combat-cadence/rapide"]'));
    expect(rapide).toEqual({ type: 'preference', args: ['combat-cadence', 'rapide'] });
    const jeux: unknown[] = [];
    const racine = document.createElement('div');
    racine.append(...page.childNodes);
    brancherLesElements(racine, (j) => jeux.push(j));
    const prise = racine.querySelector<HTMLInputElement>('[data-id="preference/volume-musique"] .reglette > input[type="range"]')!;
    prise.value = '30';
    prise.dispatchEvent(new Event('input', { bubbles: true }));
    expect(prise.parentElement!.querySelector('i')!.style.left, 'la poignée suit').toBe('30%');
    expect(jeux, 'tirer ne règle rien').toEqual([]);
    prise.dispatchEvent(new Event('change', { bubbles: true }));
    const [jeu] = jeux;
    expect(jeu).toEqual({ type: 'pourcent', args: ['volume-musique', 30] });
    jouerUnReglage(null, { id: 'essai', composition: { regles: {} } }, jeu as { type: unknown; args: unknown }, null);
    expect(monter().querySelector('[data-id="preference/volume-musique"] .val')!.textContent).toBe('30 %');
    expect(document.querySelectorAll('.pas-a-pas .pas:not(button)'), 'un pas est un bouton').toHaveLength(0);
  });

  it('en combat, l’avis du verrou se lit au-dessus du registre, hors de tout autre cadre : les préférences restent réglables', () => {
    document.body.innerHTML = monterLeGabarit('options', { ...zones(), 'reglages.avis': [ligne('verrou', 'Un combat est en cours.')] }, DESSINS);
    const avis = document.querySelector<HTMLElement>('[data-piece="avis"]')!;
    expect(avis.textContent).toContain('Un combat est en cours.');
    const rect = (e: Element) => e.getAttribute('data-rect')!.split(' ').map(Number);
    const [x, y, l, h] = rect(avis);
    const couverts = [...document.querySelectorAll('[data-piece][data-rect]')].filter((e) => e !== avis).filter((e) => {
      const [x2, y2, l2, h2] = rect(e);
      return x < x2 + l2 && x2 < x + l && y < y2 + h2 && y2 < y + h;
    });
    expect(couverts.map((e) => e.getAttribute('data-piece'))).toEqual([]);
  });

  it('un signet par domaine, chacun ouvrant son premier feuillet ; le registre ouvre le premier domaine, puis le feuillet pressé', () => {
    const page = monter();
    const signets = [...page.querySelectorAll<HTMLElement>('[data-piece="signets"] .signet')];
    expect(signets.map((s) => s.querySelector('.rubrique')!.textContent)).toEqual(DOMAINES);
    expect(signets.map((s) => feuilletDuClic(s))).toEqual(DOMAINES.map((d) => `feuillet/${d}/1`));
    expect(page.querySelector('[data-piece="registre"] .titre')!.textContent).toBe(DOMAINES[0]);
    const premier = monter({ pressee: `feuillet/${long}/1` });
    expect(premier.querySelector('[data-piece="registre"] .titre')!.textContent).toBe(long);
    expect(premier.querySelector<HTMLButtonElement>('.feuille.g .pied button')!.disabled, 'aucun feuillet avant le premier').toBe(true);
    expect(feuilletDuClic(premier.querySelector('.feuille.d .pied button'))).toBe(`feuillet/${long}/2`);
    const second = monter({ pressee: `feuillet/${long}/2` });
    expect(feuilletDuClic(second.querySelector('.feuille.g .pied button'))).toBe(`feuillet/${long}/1`);
    expect(second.querySelectorAll('[data-piece="registre"] .regle').length).toBeGreaterThan(0);
  });

  it('au registre mesuré, les règles du domaine se répartissent à leur hauteur : la gauche garde ce qui tient, la droite la suite, le reste part à la page suivante que son rond tourne', () => {
    const mesurer = (rang: number, parPage: number) => {
      const page = monter({ pressee: `feuillet/${long}/1`, rang });
      for (const f of page.querySelectorAll<HTMLElement>('.feuille')) {
        Object.defineProperty(f, 'clientHeight', { get: () => parPage });
        Object.defineProperty(f, 'scrollHeight', { get: () => f.querySelectorAll(':scope > .regle').length });
      }
      repartirLesRegles(page);
      return page;
    };
    const compte = (page: HTMLElement) => [...page.querySelectorAll('.feuille')].map((f) => f.querySelectorAll(':scope > .regle').length);
    const premiere = mesurer(0, 4);
    const total = Number(premiere.querySelector<HTMLElement>('[data-piece="registre"]')!.dataset.total);
    expect(total).toBeGreaterThan(12);
    expect(compte(premiere)).toEqual([4, 4]);
    expect(premiere.querySelector('.feuille.g .pied .glose')!.textContent).toBe(`Règles 1 à 8 sur ${total}`);
    expect(premiere.querySelector<HTMLButtonElement>('.feuille.g .pied button')!.disabled, 'aucune page avant la première').toBe(true);
    expect(pageDuClic(premiere.querySelector('.feuille.d .pied button'))).toBe(8);
    const derniere = mesurer(total - 3, 4);
    expect(compte(derniere)).toEqual([3, 0]);
    expect(derniere.querySelector('.feuille.d')!.childElementCount, 'la page de droite sans règle reste blanche').toBe(0);
    expect(pageDuClic(derniere.querySelector('.feuille.g .pied button'))).toBe('avant');
    expect(compte(mesurer(0, 0)), 'une règle au moins par page').toEqual([1, 1]);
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
