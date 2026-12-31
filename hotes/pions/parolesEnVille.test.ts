// @vitest-environment jsdom
/** Les paroles d'une rue : celles d'un habitant, puis la conversation de la partie. MyEdO/game#7262 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdresseDeVille, Habitant } from '../immersion/immersion';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { type GroupeQuiParle, tenirLesParoles } from './parolesEnVille';

poserLEcranDeJsdom();
const HANNE = { id: 'hanne', nom: 'Hanne', metier: 'Potière', repliques: ['« Un ». ', '« Deux ».'] } as Habitant;
const ETAL = { id: 'etal', nom: 'Le tableau', service: 'etal' } as AdresseDeVille;
type Conversation = NonNullable<ReturnType<GroupeQuiParle['conversation']>>;
const dit = (id: string, refus: string | null = null) => ({ id, texte: id, marques: [], note: null, refus, jeu: { sujet: null } });

let finir = () => {};
afterEach(() => finir());

function rue(groupe?: Pick<GroupeQuiParle, 'conversation' | 'aborder' | 'repondre'>) {
  const racine = document.createElement('div'), vie = new AbortController(), converser = vi.fn();
  document.body.append(racine);
  let relire = () => {};
  const aborder = tenirLesParoles(racine, { converser }, groupe && { ...groupe, sOffre: () => true, suivre: (f) => { relire = f; } }, vie.signal);
  finir = () => { vie.abort(); racine.remove(); };
  const reponses = () => [...racine.querySelectorAll<HTMLElement>('[data-reponse]')].map((b) => b.dataset.reponse);
  const presser = (key: string, code = key) => {
    const e = new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true });
    document.body.dispatchEvent(e);
    return e;
  };
  return { racine, converser, aborder, relire: () => relire(), reponses, presser, choisir: (id: string) => racine.querySelector<HTMLElement>(`[data-reponse="${id}"]`)!.click() };
}

describe('Les paroles en ville', () => {
  it('sans la partie, un habitant dit ses répliques, puis le visiteur s’éloigne ; aucune touche ne passe à la rue', () => {
    const { racine, converser, aborder, reponses, presser } = rue(), marche = vi.fn();
    addEventListener('keydown', marche);
    aborder(HANNE, undefined);
    expect(racine.textContent).toContain('Potière');
    expect([racine.textContent?.includes('« Un »'), reponses()]).toEqual([true, ['suite', 'conge']]);
    expect(converser).toHaveBeenLastCalledWith({ avec: 'hanne' });
    presser('1', 'Digit1');
    expect([racine.textContent?.includes('« Deux »'), reponses()]).toEqual([true, ['conge']]);
    presser('z', 'KeyW');
    expect(marche).not.toHaveBeenCalled();
    presser('Escape');
    expect(converser).toHaveBeenLastCalledWith(null);
    expect(reponses()).toEqual([]);
    presser('z', 'KeyW');
    expect(marche).toHaveBeenCalledOnce();
    removeEventListener('keydown', marche);
  });

  it('avec la partie, il accueille à son étal, dont une réponse fermée ne se joue pas, et se tait quand elle se tait', () => {
    let tenue: Conversation | null = null;
    const etal: Conversation = { orateur: null, replique: null, reponses: [dit('acheter'), dit('vendre', 'Rien à vendre.'), dit('laisser')] };
    const repondre = vi.fn((id: string) => { if (id === 'laisser') tenue = null; });
    const { racine, converser, aborder, relire, reponses, choisir, presser } = rue({ conversation: () => tenue, aborder: () => { tenue = etal; }, repondre });
    aborder(HANNE, ETAL);
    expect(racine.textContent).toContain('« Un »');
    expect(reponses()).toEqual(['suite', 'acheter', 'vendre', 'laisser']);
    choisir('vendre');
    expect(repondre).not.toHaveBeenCalled();
    choisir('acheter');
    expect(repondre).toHaveBeenLastCalledWith('acheter');
    tenue = { orateur: { id: 'autre', nom: 'Un huissier', visage: false }, replique: '« Suivez-moi. »', reponses: [dit('suivre')] };
    relire();
    expect([racine.textContent?.includes('Un huissier'), racine.textContent?.includes('Potière'), reponses()]).toEqual([true, false, ['suivre']]);
    presser('Escape');
    expect(reponses(), 'un choix qui attend ne s’esquive pas').toEqual(['suivre']);
    tenue = null;
    relire();
    expect([converser.mock.lastCall, reponses()]).toEqual([[null], []]);
  });

  it('une adresse que nul ne tient dit ce qu’elle offre sous son nom, sans personne en face ; ce que la partie refuse n’ouvre rien', () => {
    let tenue: Conversation | null = { orateur: null, replique: 'Des annonces sont clouées au panneau.', reponses: [dit('lire'), dit('laisser')] };
    const { racine, converser, aborder, relire, reponses } = rue({ conversation: () => tenue, aborder: () => {}, repondre: () => {} });
    aborder(undefined, ETAL);
    expect([racine.textContent?.includes(ETAL.nom), racine.textContent?.includes('Des annonces'), reponses()]).toEqual([true, true, ['lire', 'laisser']]);
    expect(converser).toHaveBeenLastCalledWith({ avec: undefined });
    tenue = null;
    relire();
    aborder(undefined, ETAL);
    expect([converser.mock.lastCall, reponses()]).toEqual([[null], []]);
  });
});
