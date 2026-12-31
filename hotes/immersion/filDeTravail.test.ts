import { afterEach, expect, it, vi } from 'vitest';
import { interroger, tenirLeFil } from './filDeTravail';

/** Un `Worker` que tient, sur-le-champ, ce que `tenirLeFil` écoute. */
function filEssaye() {
  const fil: { onmessage?: (message: { data: unknown }) => void; onerror?: (e: unknown) => void; terminate: () => void; postMessage: (data: unknown) => void } = { terminate: vi.fn(), postMessage: () => {} };
  vi.stubGlobal('addEventListener', (_type: string, ecouter: (message: unknown) => void) => { fil.postMessage = (data) => ecouter({ data }); });
  vi.stubGlobal('postMessage', (data: unknown) => fil.onmessage?.({ data }));
  return fil as unknown as Worker & { onerror: (e: unknown) => void };
}
afterEach(() => vi.unstubAllGlobals());

it('chaque demande reçoit sa réponse, même rendue dans un autre ordre, et un refus dit sa raison', async () => {
  const fil = filEssaye(), libres: (() => void)[] = [];
  tenirLeFil((n: number) => new Promise<number>((rendre, refuser) => { libres.push(() => (n < 0 ? refuser(new Error('négatif')) : rendre(2 * n))); }), () => []);
  const demander = interroger<number, number>(fil, 'panne'), reponses = [demander(1), demander(5), demander(-1)];
  for (const libre of libres.reverse()) libre();
  await expect(reponses[2]).rejects.toThrow('négatif');
  expect(await Promise.all(reponses.slice(0, 2))).toEqual([2, 10]);
});

it('un fil qui tombe, ou que son signal ferme, refuse ce qui l’attend', async () => {
  const fil = filEssaye(), vie = new AbortController();
  tenirLeFil(() => new Promise<never>(() => {}), () => []);
  const demander = interroger<number, never>(fil, 'panne', vie.signal), premiere = demander(1);
  fil.onerror({ preventDefault() {}, message: '' });
  await expect(premiere).rejects.toThrow('panne');
  const seconde = demander(2);
  vie.abort(new Error('fermée'));
  await expect(seconde).rejects.toThrow('fermée');
  expect(fil.terminate).toHaveBeenCalled();
});
