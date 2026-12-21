// @vitest-environment jsdom
/** L'aperçu d'une chose du catalogue au survol, sur chaque écran qui la nomme : la création (une option de liste, un
 *  Talent de race, un objet du bagage), la fiche du héros et l'encadré de l'atelier, d'un seul producteur
 *  (`termeDuCodex`, `apercuDuTerme`). MyEdO/game#7066 */
import { describe, expect, it } from 'vitest';
import { catalogueDu, ficheDuPorteur, type Catalogue, type Jeu as Partie } from '../../../src/noyau';
import type { Apercu } from '../../../src/hote/elements';
import { zonesDeLaFiche } from '../../../src/hote/fiche';
import { SANS_COMPLEMENT, termeDuCodex } from '../../../src/hote/ficheDePnj';
import type { Stockage } from '../../../src/lib/stockage';
import { ficheDuHeros } from '../../../hotes/kit/fiche';
import { MONTREE } from '../../../hotes/kit/survols';
import { ficheEnHtml } from '../../../hotes/pions/ficheDePnj';
import { dessinsDeLaPage } from '../../../hotes/pions/page';
import { quitterLAccueil } from '../../../hotes/pions/accueil.testkit';
import { menerLaCreation } from '../../../hotes/pions/creation.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { reprendre } from '../partie';
import { demarrer } from '../page';

/** Un stockage en mémoire, comme celui du navigateur. */
function stockageEnMemoire(): Stockage {
  const cles = new Map<string, string>();
  return { getItem: (k) => cles.get(k) ?? null, setItem: (k, v) => void cles.set(k, v), removeItem: (k) => void cles.delete(k) };
}

/** Les aperçus que porte `racine`, chacun lu de son `data-apercu`, sous le sélecteur `sel`. */
const apercusDe = (racine: ParentNode, sel: string): { el: HTMLElement; apercu: Apercu }[] =>
  [...racine.querySelectorAll<HTMLElement>(sel)].map((el) => ({ el, apercu: JSON.parse(el.dataset.apercu!) as Apercu }));

/** Le HTML `html` posé sous un conteneur neuf. */
const pose = (html: string) => {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div;
};

describe('l’aperçu d’une chose du catalogue, sur chaque écran qui la nomme (#7066)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');

  it('la création montre au survol l’option de liste, le Talent de race et l’objet du bagage ; un même Talent a le même aperçu à la création, à la fiche et à l’encadré de l’atelier', () => {
    const stockage = stockageEnMemoire();
    const racine = document.createElement('main');
    document.body.replaceChildren(racine);
    demarrer(racine, stockage, 1);
    quitterLAccueil(racine);
    const $ = (sel: string) => racine.querySelector<HTMLElement>(sel);
    const cliquer = (cible: HTMLElement | null) => {
      expect(cible, 'élément rendu').toBeTruthy();
      cible!.click();
    };
    const gardee = (): Partie & { readonly catalogue?: Catalogue } => {
      const o = reprendre(stockage)!;
      const etat = o.partie.etat();
      o.partie.fermer();
      return etat;
    };
    const mener = () => {
      for (let n = 0; n < 40; n++) {
        const armee = $('.vue [data-zone="fenetre.gestes"] .plaque.armee, .vue [data-zone="fenetre.corps"] .plaque.armee');
        if (!armee) return;
        cliquer(armee);
      }
    };
    const vus = { option: [] as Apercu[], talent: [] as Apercu[], bagage: [] as Apercu[], cases: [] as (Apercu | null)[] };
    const survole = (el: HTMLElement, a: Apercu) => {
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      const montre = document.querySelector<HTMLElement>('.apercu-du-jeu')!;
      expect([montre.hidden, montre.textContent!.includes(a.nom), !a.pied || montre.textContent!.includes(a.pied)], `l’aperçu de ${a.nom} montré au survol`).toEqual([false, true, true]);
    };
    cliquer($('.vue [data-element="bouton"][data-id="creation"]'));
    menerLaCreation(racine, cliquer, gardee, () => {
      mener();
      const etape = $('[data-piece="etapes"] .en-cours')?.dataset.id ?? '';
      const options = apercusDe(racine, '[data-piece="choix"] .ligne-de-liste[data-apercu]');
      if (etape === 'species' || etape === 'career') vus.option.push(...options.map((x) => x.apercu));
      if (etape.includes('talent')) vus.talent.push(...apercusDe(racine, '.ligne-de-liste[data-apercu]').map((x) => x.apercu));
      for (const c of racine.querySelectorAll<HTMLElement>('.carac')) vus.cases.push(c.dataset.apercu ? JSON.parse(c.dataset.apercu) as Apercu : null);
      for (const x of apercusDe(racine, '.carac[data-apercu]').filter((x) => !x.el.matches(MONTREE)).slice(0, 1)) survole(x.el, x.apercu);
      for (const x of apercusDe(racine, '.objet[data-apercu]')) {
        vus.bagage.push(x.apercu);
        survole(x.el, x.apercu);
      }
      const option = options.find((x) => x.apercu.nature && x.apercu.pied && !x.el.matches(MONTREE));
      if (option) survole(option.el, option.apercu);
    });
    const complet = (a: Apercu) => !!(a.nature && a.texte && a.pied);
    expect(vus.option.some(complet), 'une option de liste : nature, texte, source').toBe(true);
    expect(vus.talent.some((a) => a.texte && a.pied), 'un Talent : texte, source').toBe(true);
    expect(vus.bagage.some((a) => a.nature && a.pied), 'un objet du bagage : nature, source').toBe(true);
    expect(vus.cases.length, 'des cases du profil à la création').toBeGreaterThan(0);
    expect(vus.cases.every((a) => a && a.nom.length > 2 && a.pied), 'chaque case du profil : son nom entier, sa source').toBe(true);

    const etat = gardee();
    const heros = etat.party[0];
    const cat = catalogueDu(etat);
    const fiche = pose(ficheDuHeros(zonesDeLaFiche(etat, { porteur: heros.id }), dessinsDeLaPage(() => etat), { pressee: 'section/talents' }));
    const cases = [...fiche.querySelectorAll<HTMLElement>('.carac')].map((c) => c.dataset.apercu && JSON.parse(c.dataset.apercu) as Apercu);
    expect([cases.length > 0, cases.every((a) => a && a.nom.length > 2 && a.pied)], 'chaque case du profil de la fiche : son nom entier, sa source').toEqual([true, true]);
    const f = ficheDuPorteur(etat, heros.id)!;
    const encadre = pose(ficheEnHtml(f, {}, { ...SANS_COMPLEMENT, lire: (r) => termeDuCodex(r, cat) }));
    const communs = f.talents.flatMap((x) => {
      const aLaCreation = vus.talent.find((a) => a.nom === x.libelle);
      const aLaFiche = apercusDe(fiche, '[data-apercu]').find((y) => y.apercu.nom === x.libelle)?.apercu;
      const aLAtelier = x.renvoi && apercusDe(encadre, `[data-renvoi="talents:${x.renvoi.id}"]`)[0]?.apercu;
      return aLaCreation ? [[aLaCreation, aLaFiche, aLAtelier]] : [];
    });
    expect(communs.length, 'un Talent nommé à la création, à la fiche et à l’atelier').toBeGreaterThan(0);
    for (const [creation, ...ailleurs] of communs) expect(ailleurs, creation!.nom).toEqual([creation, creation]);
  }, 120_000);
});
