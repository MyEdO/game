// @vitest-environment jsdom
/** La suite d'une partie de Skeggi : son héros mort, le joueur en compose un autre sur les pages du départ, qui entre dans le même monde. MyEdO/game#7026 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { t } from '../../../src/i18n';
import { fixtureText } from '../../../src/i18n/fixtureText';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { compagnieParId, flowFromEffects, idDeLieuSchema, lieuDuGroupe } from '../../../src/noyau';
import type { Effect } from '../../../src/data/schemas/defs-scenes/effets';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { partie } from '../skeggi';
import { demarrer } from '../skeggi-page';

const [PREMIER, SECOND] = partie.prets;
const CONCESSION = idDeLieuSchema.parse('la-concession');

/** La page où commence la première origine avec le premier héros prêt, sa partie et ce qu'elle garde ; `mourir` tue le groupe après ce qu'il obtient (`obtenu`) ; `prets` les personnages prêts que la première origine offre, `auDepart` ceux d'une partie neuve. */
function enJeu() {
  const ouvertes: PartieAuGroupe[] = [], ouvrir = partie.ouvrir;
  vi.spyOn(partie, 'ouvrir').mockImplementation((...args) => {
    const o = ouvrir(...args);
    ouvertes.push(o);
    return o;
  });
  const page = document.createElement('main'), stockage = stockageEnMemoire();
  page.dataset.theme = 'campagne';
  document.body.append(page);
  demarrer(page, stockage, () => 1);
  const touche = (key: string) => dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  const presser = (sel: string) => {
    expect(page.querySelector(sel), sel).toBeTruthy();
    page.querySelector<HTMLElement>(sel)!.click();
    expect(page.querySelector('.gs-refus')?.textContent ?? null, sel).toBeNull();
  };
  const prendre = (id: string) => {
    presser('[data-origine-dite]:not([data-origine-dite=""])');
    presser(`[data-heros-pret="${id}"]:not([aria-disabled])`);
    presser('[data-commencer]');
    expect(page.querySelector('.gs-lieu h1'), 'son histoire commence').toBeTruthy();
  };
  const prets = () => {
    presser('[data-origine-dite]:not([data-origine-dite=""])');
    const offerts = [...page.querySelectorAll<HTMLElement>('[data-heros-pret]')].map((b) => b.dataset.herosPret);
    presser('[data-origine-dite=""]');
    return offerts;
  };
  presser('[data-id="jouer"]');
  const auDepart = prets();
  prendre(PREMIER.id);
  const monde = ouvertes[ouvertes.length - 1];
  const mourir = (...obtenu: Effect[]) => {
    monde.partie.jouerLeFlowDeScene({ flow: flowFromEffects([...obtenu, { type: 'ops', on: 'groupe', ops: [{ op: 'kill' }] }, { type: 'setTime', phase: 'nuit' }]) });
    touche('p');
    presser('[data-jeu*="accepter"]');
    for (let i = 0; i < 5 && !page.querySelector('.gs-recit'); i++) touche('Enter');
  };
  return { page, presser, prendre, prets, auDepart, mourir, touche, s: monde.partie.etat };
}
const TENIR: Effect = { type: 'ops', on: 'groupe', ops: [{ op: 'changerDeTenant', lieu: { lieu: { id: CONCESSION } }, tenant: { compagnie: 'groupe' } }] };

describe('la suite d’une partie de Skeggi', () => {
  poserLEcranDeJsdom();
  afterEach(() => { vi.restoreAllMocks(); document.body.replaceChildren(); });

  it('son héros mort, un autre reprend la colonie qu’il tenait, composé sur les pages du départ', () => {
    const { page, presser, prendre, mourir, s } = enJeu();
    const { compagnieDuGroupe } = s();
    mourir(TENIR);
    presser('[data-jeu*="heritier"][data-jeu*="true"]');
    presser('[data-geste="renoncer"]');
    expect(page.querySelector('.gs-recit')).toBeTruthy();
    presser('[data-jeu*="heritier"][data-jeu*="true"]');
    const minute = s().gameTime;
    prendre(SECOND.id);
    expect(s().party.map((h) => h.label)).toEqual([SECOND.nom]);
    expect([s().compagnieDuGroupe, s().tenants[CONCESSION], s().gameTime - minute < 60 * 24]).toEqual([compagnieDuGroupe, { compagnie: { id: compagnieDuGroupe } }, true]);
  });

  it('le mort est nommé, et ne s’offre plus parmi les personnages prêts, ni ceux qui sont morts avant lui', () => {
    const { page, presser, prendre, prets, auDepart, mourir } = enJeu();
    const vivants = [...auDepart];
    expect(vivants.slice(0, 2)).toEqual([PREMIER.id, SECOND.id]);
    for (const mort of [PREMIER, SECOND]) {
      mourir();
      expect(page.querySelector('.gs-recit')!.textContent).toContain(t('ecran.suite.mort', { nom: fixtureText(mort.nom) }));
      presser('[data-jeu*="heritier"][data-jeu*="false"]');
      vivants.shift();
      expect(prets()).toEqual(vivants);
      if (mort === PREMIER) prendre(SECOND.id);
    }
  });

  it('un autre repart de rien, d’où il veut ; ce que tenait le mort n’est plus à personne', () => {
    const { page, presser, prendre, mourir, s } = enJeu();
    const { compagnieDuGroupe } = s();
    mourir(TENIR);
    presser('[data-jeu*="heritier"][data-jeu*="false"]');
    prendre(SECOND.id);
    expect(s().compagnieDuGroupe).not.toBe(compagnieDuGroupe);
    expect([compagnieParId(s(), compagnieDuGroupe), s().tenants[CONCESSION] ?? null]).toEqual([undefined, null]);
    expect(page.querySelector('.gs-lieu h1')!.textContent).toBe(lieuDuGroupe(s())!.label);
  });

  it('qui ne tenait rien ne laisse rien à reprendre', () => {
    const { page, mourir } = enJeu();
    mourir();
    expect([page.querySelector('[data-jeu*="heritier"][data-jeu*="true"]'), !!page.querySelector('[data-jeu*="heritier"][data-jeu*="false"]')]).toEqual([null, true]);
    expect(page.textContent).toContain(t('ecran.suite.perte'));
  });
});
