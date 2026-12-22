// @vitest-environment jsdom
/** L'ouverture d'une création dans un outil sans partie (`creationDAtelier`) : un brouillon que le noyau refuse rend son
 *  refus, sa partie fermée, sans rien montrer ni rendre. MyEdO/game#7427 */
import { expect, it, vi } from 'vitest';
import { ouvrirAuGroupe, type JeuOuvert } from '../../src/hote/partie';
import { newDraft, refusDeLEdition, humanizeRefus } from '../../src/noyau';
import { creationDAtelier } from './creationDAtelier';

const JEU: JeuOuvert = {
  tailleDuGroupe: 1, formatDuContenu: null, successionDuPatron: null, offreLesPretires: false, tientUneReserve: false, richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: {}, reglageDuTour: null, composition: { coeur: '5e', regles: {} },
};

it('un brouillon d’une autre édition ne s’ouvre pas : son refus rendu, sa partie fermée, rien de montré', () => {
  const o = { ...ouvrirAuGroupe({ graine: 1, regles: {}, coeur: '5e', cadence: 'auto', desFixes: false }, JEU, () => {}), lignes: 0, jour: null };
  const { catalogue } = o.partie.etat();
  const brouillon = { ...newDraft(1, catalogue), procedure: '4e' as const };
  const refus = humanizeRefus(refusDeLEdition(brouillon.procedure, catalogue), catalogue);
  expect(refus).not.toBeNull();
  const conteneur = document.createElement('div');
  conteneur.hidden = true;
  const [fermer, sortir] = [vi.spyOn(o.partie, 'fermer'), vi.fn()];
  expect(creationDAtelier(conteneur, () => {})({ partie: o, brouillon, sortir })).toBe(refus);
  expect([fermer.mock.calls.length, sortir.mock.calls.length, conteneur.hidden, conteneur.querySelector('.vue')!.innerHTML]).toEqual([1, 0, true, '']);
});
