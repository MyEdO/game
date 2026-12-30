// @vitest-environment jsdom
// MyEdO/game#5742
import { describe, expect, it } from 'vitest';
import { dessinsDeLaPage, installerLaPage, racineDeLaPage, uneFois } from './page';
import { buste } from './figures';
import { partieDuScenario } from './partie.testkit';
import { ligneDeListe } from '../kit/listes';
import { defile } from '../kit/pages';
import { listeAChoisir } from '../kit/saisies';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { poserLesPretires } from '../../src/noyau/creation/pretireDeTest.testkit';
import { apparenceEnVue } from '../../src/hote/figurinesEnVue';
import { seMontreParLeMonde } from '../../src/noyau/planDeNavire';
import { zonesDeLaPartie } from '../../src/hote/groupe';
import type { Portrait } from '../../src/hote/elements';

describe('la page de l’hôte 2D', () => {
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

  it('trouve le conteneur du thème sans connaître le nom du projet (#5236)', () => {
    const racine = document.createElement('main');
    racine.dataset.theme = 'campagne';
    const jeu = document.createElement('div');
    jeu.id = 'jeu';
    for (const conteneur of [racine, jeu]) {
      document.body.replaceChildren(conteneur);
      expect(racineDeLaPage()).toBe(conteneur);
    }
    document.body.replaceChildren();
    expect(racineDeLaPage).toThrow('racine de la page');
  });

  it('installée, elle pose les textures du kit, bois et parchemin, que ses fonds lisent', () => {
    const racine = document.documentElement.style;
    racine.removeProperty('--tex-bois');
    racine.removeProperty('--tex-parchemin');
    installerLaPage();
    expect(['--tex-bois', '--tex-parchemin'].map((v) => racine.getPropertyValue(v).startsWith('url("data:image/svg+xml,'))).toEqual([true, true]);
  });

  it('installée, toute liste à choisir de la page se déroule au clic', () => {
    installerLaPage();
    document.body.insertAdjacentHTML('beforeend', listeAChoisir({ entrees: [{ cle: 'corde', nom: 'Corde' }] }, '', 'data-a="objet"', { libelle: 'Objet', coche: { trace: '<path/>' } }));
    document.querySelector<HTMLElement>('[data-filtre]')!.click();
    expect(document.querySelector<HTMLElement>('.deroulant')!.hidden).toBe(false);
  });

  it('la vue qu’elle pose amène en vue la ligne cochée de chaque liste défilante', () => {
    const vue = document.createElement('div');
    vue.innerHTML = defile(Array.from({ length: 10 }, (_, k) => ligneDeListe({ nom: `L${k}`, choisie: k === 8 })).join(''), { liste: true });
    const liste = vue.querySelector<HTMLElement>('[data-defile="liste"]')!;
    Object.defineProperties(liste, { offsetHeight: { value: 60 }, clientHeight: { value: 60 } });
    liste.getBoundingClientRect = () => ({ top: 0, height: 60 }) as DOMRect;
    liste.querySelectorAll<HTMLElement>('.ligne-de-liste').forEach((x, k) => { x.getBoundingClientRect = () => ({ top: k * 20 - liste.scrollTop, height: 20 }) as DOMRect; });
    installerLaPage()(vue);
    expect(liste.scrollTop).toBe(120);
  });

  it('la vue qu’elle pose montre de sa fin ce qui se lit de son pied (#7160)', () => {
    const vue = document.createElement('div');
    vue.innerHTML = defile('<p>…</p>', { classe: 'au-pied', liste: true }) + defile('<p>…</p>', { liste: true });
    const [journal, liste] = vue.querySelectorAll<HTMLElement>('[data-defile="liste"]');
    for (const d of [journal, liste]) Object.defineProperty(d, 'scrollHeight', { value: 900 });
    installerLaPage()(vue);
    expect([journal.scrollTop, liste.scrollTop]).toEqual([900, 0]);
  });

  it('dessine le portrait d’un combattant à la taille que le gabarit demande, au défaut sans elle (#6916)', () => {
    const o = partieDuScenario('salle-et-reduit', 7, 'auto');
    const d = dessinsDeLaPage(() => o.partie.etat());
    const id = o.partie.etat().party[0].id;
    const taille = (html: string) => new DOMParser().parseFromString(html, 'text/html').querySelector('[data-primitive="portrait"]')?.classList;
    o.partie.fermer();
    expect((['menu', 'petit', 'affiche'] as const).map((x) => taille(d.portrait(id, x))?.contains(x))).toEqual([true, true, true]);
    expect(taille(d.portrait(id))?.contains('moyen')).toBe(true);
  });

  it('au tour d’un véhicule, son portrait est son dessin entier, jamais un corps nu (#7491)', () => {
    const o = partieDuScenario('coque-terrestre', 7, 'auto');
    (o.partie.etat() as unknown as { lancerLeCombat(id: string): void }).lancerLeCombat('enc-diligence');
    const { battle, scene } = o.partie.etat();
    const { id } = battle!.combatants.find((c) => seMontreParLeMonde(scene, c.id))!;
    const d = dessinsDeLaPage(() => o.partie.etat());
    const cadre = (html: string) => new DOMParser().parseFromString(html, 'text/html').querySelector('.buste-fig')?.getAttribute('viewBox');
    const vue = apparenceEnVue(o.partie.etat(), battle!.combatants.find((c) => c.id === id)!);
    o.partie.fermer();
    expect(vue.vue, 'la diligence a son dessin').not.toBeNull();
    expect(cadre(d.portrait(id))).toBe(cadre(buste(vue, 'groupe')));
    expect(cadre(d.portrait(id))).not.toBe(cadre(buste({ ...vue, vue: null }, 'groupe')));
  });

  it('dessine le portrait du pré-tiré que la nouvelle partie offre, à la page de sa carte (#7160)', () => {
    poserLesPretires();
    const etat = ouvrirLeBanc({ etat: { offreLesPretires: true } }).getState();
    const [carte] = zonesDeLaPartie(etat, null, [])['groupe.pretires'];
    const portrait = carte.page?.elements.find((x): x is Portrait => x.type === 'portrait');
    const html = dessinsDeLaPage(() => etat).portrait(portrait!.combattant);
    expect(new DOMParser().parseFromString(html, 'text/html').querySelector('[data-primitive="portrait"]')).not.toBeNull();
  });
});
