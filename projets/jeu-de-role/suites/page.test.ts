// @vitest-environment jsdom
/** La page du jeu de rôle jouée au clic (MyEdO/game#5004) : le choix d'une campagne, son groupe, puis son premier lieu en
 *  scène. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { EN_SCENE } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { demarrer } from '../page';
import { JEUX } from '../partie';
import { rosterDeTest } from '../../../src/engine/idsDeTest.testkit';
import { brouillonComplet } from '../../../src/noyau/creation/engagement.testkit';
import { engagement } from '../../../src/noyau/creation/engagement';
import { rosterExport } from '../../../src/noyau/persistance/roster';
import { t } from '../../../src/i18n';
import { quiComprime } from '../../../src/lib/stockage';

/** Le geste qui mène la fenêtre des dés d'une recrue : chaque dé se lance, puis se continue. */
const DES = ['jetLancer', 'jetValider', 'fenetreFermer'].map((geste) => `[data-jeu*='"${geste}"']:enabled`).join(', ');

/** La page neuve, et ce qu'un clic y presse ou y lit. */
function ouvrir() {
  const page = document.createElement('main');
  document.body.replaceChildren(page);
  demarrer(page);
  const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
  const clic = (sel: string) => { expect($(sel), sel).not.toBeNull(); $(sel)!.click(); };
  /** Recrute le premier héros offert, et joue les dés de sa dotation et leur clôture jusqu'à rendre la main. LDB 06 l.258 */
  const recruterLePremier = () => {
    clic('[data-id^="recruter/"]');
    for (let n = 0; n < 40 && $(DES); n++) clic(DES);
  };
  return { page, $, clic, recruterLePremier };
}

describe('la page du jeu de rôle jouée au clic (MyEdO/game#5004)', () => {
  poserLEcranDeJsdom();
  afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });
  it('offre chaque campagne, puis en ouvre une : son titre, sans monde à observer', () => {
    const { page, $, clic } = ouvrir();
    expect([...page.querySelectorAll<HTMLElement>('[data-geste]')].map((b) => b.dataset.geste)).toEqual(JEUX.map((j) => j.id));
    clic('[data-geste="barge-du-sel"]');
    expect($('[data-geste]'), 'le choix fait').toBeNull();
    expect(page.textContent).toContain(JEUX.find((j) => j.id === 'barge-du-sel')!.titre);
    expect($('[data-id="observer"]')).toBeNull();
  }, 60_000);

  it.each([['barge-du-sel', `${EN_SCENE} .gs-lieu h1`, 'Le quai de départ'], ['arene', '.gs-panneau h2', 'Le Bourg de l’Arène']])('%s : un héros recruté, le groupe commence au premier lieu de sa campagne, en scène et sans refus', (campagne, titre, lieu) => {
    const { $, clic, recruterLePremier } = ouvrir();
    clic(`[data-geste="${campagne}"]`);
    clic('[data-id="jouer"]');
    recruterLePremier();
    clic('[data-geste="commencer"]:enabled');
    expect([$(titre)?.textContent, $('[role="alert"]')?.textContent]).toEqual([lieu, undefined]);
  }, 120_000);

  it('une règle maison réglée à l’écran titre vaut dans la partie que le joueur ouvre ensuite, et dans ce jeu seul (MyEdO/game#8053)', () => {
    const REGLE = 'penurie-d-eau';
    const aLAccueil = (campagne: string) => {
      const vue = ouvrir();
      vue.clic(`[data-geste="${campagne}"]`);
      vue.clic('[data-id="reglages"]');
      const presse = () => vue.$(`[data-jeu*='"regle","args":["${REGLE}",true]']`)!.getAttribute('aria-pressed');
      return { ...vue, presse };
    };
    const { clic, presse, recruterLePremier } = aLAccueil('arene');
    expect(presse(), 'la valeur du projet').toBe('false');
    clic(`[data-jeu*='"regle","args":["${REGLE}",true]']`);
    clic('[data-id="reglages"]');
    expect(presse(), 'la règle réglée').toBe('true');
    clic('[data-id="jouer"]');
    recruterLePremier();
    clic('[data-geste="commencer"]:enabled');
    expect(quiComprime(localStorage)!.getItem('wfrp4.save.jeu-de-role-arene-joueur.auto'), 'la partie ouverte la joue').toContain(`"${REGLE}":true`);
    expect(aLAccueil('barge-du-sel').presse(), 'l’autre campagne garde les siennes').toBe('false');
  }, 120_000);

  it('un personnage importé se garde pour toutes ses campagnes : recruté dans l’une, exporté puis retiré dans l’autre', async () => {
    const cat = JEUX[0].ouvrir().partie.ouvrir(1).partie.etat().catalogue;
    const ids = rosterDeTest('session');
    const heros = engagement(brouillonComplet('Magda', cat), ids, ids('hero'), cat);
    const mesPersonnages = (campagne: string) => {
      const vue = ouvrir();
      vue.clic(`[data-geste="${campagne}"]`);
      vue.clic('[data-id="jouer"]');
      return vue;
    };
    const importe = mesPersonnages('barge-du-sel');
    const choisir = async (texte: string) => {
      importe.clic('[data-id="importer"]');
      const champ = document.querySelector<HTMLInputElement>('input[data-fichier]')!;
      Object.defineProperty(champ, 'files', { value: [new File([texte], 'perso.json', { type: 'application/json' })] });
      champ.dispatchEvent(new Event('change'));
      await vi.waitFor(() => expect(document.querySelector('input[data-fichier]')).toBeNull());
    };
    await choisir('illisible');
    expect(importe.page.textContent).toContain(t('refus.personnageIllisible'));
    await choisir(rosterExport(heros));
    /** Regarde Magda parmi ceux qui s'offrent au groupe. */
    const regarder = (vue: typeof importe) => vue.clic(`.gs-rang [data-regarde$="${heros.hero.id}"]`);
    regarder(importe);
    importe.clic(`[data-id="recruter/${heros.hero.id}"]`);
    importe.clic(`[data-regarde="membre/${heros.hero.id}"]`);
    expect(importe.$(`[data-id="renvoyer/${heros.hero.id}"]`), 'au groupe').not.toBeNull();

    const autre = mesPersonnages(JEUX.find((j) => j.id !== 'barge-du-sel')!.id);
    regarder(autre);
    const remis: Blob[] = [];
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => { remis.push(b); return 'blob:perso'; }, revokeObjectURL: () => {} }));
    autre.clic(`[data-id="exporter/${heros.hero.id}"]`);
    expect(await remis[0].text()).toBe(rosterExport(heros));
    autre.clic(`[data-id="retirer/${heros.hero.id}"]`);
    expect(autre.$(`[data-id="recruter/${heros.hero.id}"]`)).toBeNull();
  }, 120_000);
});
