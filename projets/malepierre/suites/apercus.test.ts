// @vitest-environment jsdom
/** L'aperçu d'une chose du catalogue au survol, sur chaque écran qui la nomme : la création (ce que donne un choix, un
 *  Talent de race, un objet du bagage) et la fiche du héros, d'un seul producteur
 *  (`termeDuCodex`, `apercuDuTerme`). MyEdO/game#7066 */
import { describe, expect, it } from 'vitest';
import { ficheDuPorteur, type Catalogue, type Jeu as Partie } from '../../../src/noyau';
import type { Apercu } from '../../../src/hote/elements';
import { zonesDeLaFiche } from '../../../src/hote/fiche';
import { ficheEnScene } from '../../../src/hote/ficheEnScene';
import { ficheDeScene } from '../../../hotes/kit/ficheDeScene';
import { MONTREE } from '../../../hotes/kit/survols';
import { dessinsDeLaPage } from '../../../hotes/pions/page';
import { menerLaCreation } from '../../../hotes/pions/creation.testkit';
import { pageDeLaFaction } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { demarrer } from '../page';
import { JEU, partie } from '../partie';

/** Les aperçus que porte `racine`, chacun lu de son `data-apercu`, sous le sélecteur `sel`. */
const apercusDe = (racine: ParentNode, sel: string): { el: HTMLElement; apercu: Apercu }[] =>
  [...racine.querySelectorAll<HTMLElement>(sel)].map((el) => ({ el, apercu: JSON.parse(el.dataset.apercu!) as Apercu }));

/** Les Caractéristiques d'une étape de la création : celle qui se règle, celles du personnage. */
const CASES = '.gs-creation :is(.gs-compteur > :first-child[data-detail^="carac/"], .gs-scores [data-id^="carac/"])';

/** Le HTML `html` posé sous un conteneur neuf. */
const pose = (html: string) => {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div;
};

describe('l’aperçu d’une chose du catalogue, sur chaque écran qui la nomme (#7066)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');

  it('la création montre au survol ce que donne un choix, le Talent de race et l’objet du bagage ; un même Talent a le même aperçu à la création, à la fiche et à l’encadré de l’atelier', () => {
    const { racine, $, cliquer, choisir, gardee: relue } = pageDeLaFaction({ demarrer, jeu: JEU, partie });
    const gardee = (): Partie & { readonly catalogue?: Catalogue } => relue()!;
    choisir('bande-de-mordheim');
    const mener = () => {
      for (let n = 0; n < 40; n++) {
        const armee = $('.gs-fenetre .gs-appel');
        if (!armee) return;
        cliquer(armee);
      }
    };
    const vus = { ecran: [] as Apercu[], talent: [] as Apercu[], bagage: [] as Apercu[], cases: [] as (Apercu | null)[] };
    const complet = (a: Apercu) => !!(a.nature && a.texte && a.pied);
    const survole = (el: HTMLElement, a: Apercu) => {
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      const montre = document.querySelector<HTMLElement>('.apercu-du-jeu')!, pied = el.dataset.bulle ?? a.pied;
      expect([montre.hidden, montre.textContent!.includes(a.nom), !pied || montre.textContent!.includes(pied)], `l’aperçu de ${a.nom} montré au survol`).toEqual([false, true, true]);
    };
    cliquer($('.gs-fondation [data-id="creation"]'));
    menerLaCreation(racine, cliquer, gardee, () => {
      mener();
      const etape = $('.gs-etapes > [aria-pressed="true"]')?.dataset.id ?? '';
      const options = apercusDe(racine, '.gs-creation .gs-lignes [data-apercu]');
      const ecran = vus.ecran.some(complet) ? null : $('.gs-creation .gs-cartes-de-choix [data-detail]');
      if (ecran) {
        cliquer(ecran);
        vus.ecran.push(...apercusDe(racine, '.gs-choix [data-apercu]').map((x) => x.apercu));
        cliquer($('.gs-choix [data-detail=""]'));
      }
      if (etape.includes('talent')) vus.talent.push(...apercusDe(racine, '.gs-creation :is(.gs-lignes, .gs-puces) [data-apercu]').map((x) => x.apercu));
      for (const c of racine.querySelectorAll<HTMLElement>(CASES)) vus.cases.push(c.dataset.apercu ? JSON.parse(c.dataset.apercu) as Apercu : null);
      for (const x of apercusDe(racine, CASES).filter((x) => !x.el.matches(MONTREE)).slice(0, 1)) survole(x.el, x.apercu);
      for (const x of apercusDe(racine, '.gs-creation .gs-choses [data-apercu]')) {
        vus.bagage.push(x.apercu);
        if (!x.el.matches(MONTREE)) survole(x.el, x.apercu);
      }
      const option = options.find((x) => x.apercu.nature && x.apercu.pied && !x.el.matches(MONTREE));
      if (option) survole(option.el, option.apercu);
    });
    expect(vus.ecran.some(complet), 'ce que donne un choix, sur son écran : nature, texte, source').toBe(true);
    expect(vus.talent.some((a) => a.texte && a.pied), 'un Talent : texte, source').toBe(true);
    expect(vus.bagage.some((a) => a.nature && a.pied), 'un objet du bagage : nature, source').toBe(true);
    expect(vus.cases.length, 'des cases du profil à la création').toBeGreaterThan(0);
    expect(vus.cases.every((a) => a && a.nom.length > 2 && a.pied), 'chaque case du profil : son nom entier, sa source').toBe(true);

    const etat = gardee();
    const heros = etat.party[0];
    const fiche = pose(ficheDeScene({ zones: zonesDeLaFiche(etat, { porteur: heros.id }), scene: ficheEnScene(etat, { porteur: heros.id })!, onglet: 'combat', pressee: false, deroule: '', refus: null }, dessinsDeLaPage(() => etat)));
    const cases = [...fiche.querySelectorAll<HTMLElement>('.gs-scores > *')].map((c) => c.dataset.apercu && JSON.parse(c.dataset.apercu) as Apercu);
    expect([cases.length > 0, cases.every((a) => a && a.nom.length > 2 && a.pied)], 'chaque case du profil de la fiche : son nom entier, sa source').toEqual([true, true]);
    const f = ficheDuPorteur(etat, heros.id)!;
    const communs = f.talents.flatMap((x) => {
      const aLaCreation = vus.talent.find((a) => a.nom === x.libelle);
      const aLaFiche = apercusDe(fiche, '[data-apercu]').find((y) => y.apercu.nom === x.libelle)?.apercu;
      return aLaCreation ? [[aLaCreation, aLaFiche]] : [];
    });
    expect(communs.length, 'un Talent nommé à la création et à la fiche').toBeGreaterThan(0);
    for (const [creation, fiche] of communs) expect(fiche, creation!.nom).toEqual(creation);
  }, 120_000);
});
