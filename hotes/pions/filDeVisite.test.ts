import { afterEach, expect, it, vi } from 'vitest';
import { documentDeVille } from '../../src/scenes/fixtures/villeDEssai.testkit';
import { NOM_DU_FIL_DE_VISITE, servirLaVisite, visiteEnFond } from './filDeVisite';

afterEach(() => vi.unstubAllGlobals());

function essayerLeFil() {
  const fermer = vi.fn(), demander = vi.fn(), reponses: unknown[] = [];
  vi.stubGlobal('Worker', class {
    terminate = fermer;
    onmessage?: (message: { data: unknown }) => void;
    recevoir?: (message: { data: unknown }) => void;
    constructor(adresse: string, options: WorkerOptions) {
      expect([adresse, options]).toEqual(['campagne.js', { type: 'module', name: NOM_DU_FIL_DE_VISITE }]);
      vi.stubGlobal('addEventListener', (type: string, ecouter: typeof this.recevoir) => {
        if (type === 'message') this.recevoir = ecouter;
      });
      vi.stubGlobal('postMessage', (data: unknown) => {
        reponses.push(data);
        this.onmessage?.({ data: structuredClone(data) });
      });
      servirLaVisite();
    }
    postMessage(data: unknown, transfer: ArrayBuffer[]) {
      demander(data);
      this.recevoir?.({ data: structuredClone(data, { transfer }) });
    }
  });
  return { fermer, demander, reponses };
}

const octets = (ville: unknown) => new TextEncoder().encode(JSON.stringify(ville)).buffer;
const visiter = visiteEnFond('campagne.js');

it('cède la ville et reçoit séparément la scène auteur et la partie avec ses portes', async () => {
  const { fermer, reponses } = essayerLeFil(), ville = documentDeVille([]), tampon = octets(ville);
  const visite = await visiter(async () => tampon, { ouverte: true }, new AbortController().signal, () => {
    expect(reponses).toEqual([{ rang: 0, rendu: { label: ville.label, depart: ville.scene.heroStart, auteur: expect.any(Object) } }]);
  });
  expect(tampon.byteLength).toBe(0);
  expect(reponses[1]).toEqual({ rang: 1, rendu: { save: visite.save } });
  expect(visite.save.data.scene?.flags.ouverte).toBe(true);
  expect(fermer).toHaveBeenCalledOnce();
});

it('transmet le refus du document et ferme le fil', async () => {
  const { fermer } = essayerLeFil(), ville = documentDeVille([]);
  ville.scene.heroStart.x = ville.scene.dimensions.w;
  await expect(visiter(async () => octets(ville), undefined, new AbortController().signal, () => {})).rejects.toThrow('hors du plan');
  expect(fermer).toHaveBeenCalledOnce();
});

it('ferme le fil sans lui envoyer de demande quand le téléchargement échoue', async () => {
  const { fermer, demander } = essayerLeFil();
  const charger = async () => { throw new Error('HTTP 503'); };
  await expect(visiter(charger, undefined, new AbortController().signal, () => {})).rejects.toThrow('HTTP 503');
  expect(demander).not.toHaveBeenCalled();
  expect(fermer).toHaveBeenCalledOnce();
});

it('ferme le fil sur abandon entre les deux lectures', async () => {
  const { fermer, reponses } = essayerLeFil(), vie = new AbortController();
  await expect(visiter(async () => octets(documentDeVille([])), undefined, vie.signal, () => vie.abort(new Error('sortie')))).rejects.toThrow('sortie');
  expect(reponses).toHaveLength(1);
  expect(fermer).toHaveBeenCalledOnce();
});
