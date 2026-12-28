// @vitest-environment jsdom
/** La page de l'éditeur de campagne jouée au clic (MyEdO/game#5004) : une scène renommée part au dépôt, un refus se lit et
 *  laisse l'écriture à refaire. */
import { afterEach, describe, expect, it } from 'vitest';
import paquet from '../../../src/scenes/fixtures/paquet-de-test.json';
import { poserLePointeurDeJsdom } from '../editeurDuPlateau.testkit';
import { monterLEditeur } from './page';

poserLePointeurDeJsdom();
afterEach(() => document.body.replaceChildren());

/** Renomme la scène ouverte et l'enregistre au dépôt, qui répond `refus` ; ce que le dépôt a reçu, et la page. */
async function renommer(refus: string | null) {
  const page = document.body.appendChild(document.createElement('main'));
  const ecrits: { id: string; projet: { scenes: { label: string }[] } }[] = [];
  monterLEditeur(page, structuredClone(paquet), {
    manifeste: {}, chapitre: async () => null,
    ecrire: async (id, texte) => { ecrits.push({ id, projet: JSON.parse(texte) }); return refus; },
  });
  const formulaire = page.querySelector<HTMLFormElement>('form[data-verbe="nommer"]')!;
  formulaire.querySelector<HTMLInputElement>('input')!.value = 'La cour';
  formulaire.requestSubmit();
  const enregistrer = () => page.querySelector<HTMLButtonElement>('[data-id="enregistrer"]')!;
  enregistrer().click();
  await new Promise((r) => setTimeout(r));
  return { page, ecrits, enregistrer };
}

describe('la page de l’éditeur de campagne jouée au clic (MyEdO/game#5004)', () => {
  it('une scène renommée part au dépôt, et rien ne reste à enregistrer', async () => {
    const { ecrits, enregistrer } = await renommer(null);
    expect(ecrits.map((e) => [e.id, e.projet.scenes[0].label])).toEqual([[paquet.id, 'La cour']]);
    expect(enregistrer().disabled).toBe(true);
  }, 60_000);

  it('un refus du dépôt se lit, et l’écriture reste à refaire', async () => {
    const { page, enregistrer } = await renommer('le disque est plein');
    expect(page.textContent).toContain('le disque est plein');
    expect(enregistrer().disabled).toBe(false);
  }, 60_000);
});
