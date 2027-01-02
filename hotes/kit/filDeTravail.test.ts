import { afterEach, expect, it, vi } from 'vitest';
import { interroger, tenirLeFil } from './filDeTravail';

/** Un `Worker` que tient, sur-le-champ, ce que `tenirLeFil` écoute. */
function filEssaye() {
  const entree = new EventTarget();
  const fil = {
    terminate: vi.fn(),
    postMessage: (data: unknown) => entree.dispatchEvent(new MessageEvent('message', { data: structuredClone(data) })),
    demandeIllisible: () => entree.dispatchEvent(new MessageEvent('messageerror')),
  } as unknown as Worker & { onerror: (e: unknown) => void; demandeIllisible: () => void };
  vi.stubGlobal('addEventListener', entree.addEventListener.bind(entree));
  vi.stubGlobal('postMessage', (data: unknown) => fil.onmessage?.(new MessageEvent('message', { data: structuredClone(data) })));
  return fil;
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
  const autre = filEssaye(), seconde = interroger<number, never>(autre, 'panne', vie.signal)(2);
  vie.abort(new Error('fermée'));
  await expect(seconde).rejects.toThrow('fermée');
  expect(autre.terminate).toHaveBeenCalled();
});

it('une réponse illisible refuse les demandes en attente', async () => {
  const fil = filEssaye(), vie = new AbortController();
  const demander = interroger<number, never>(fil, 'illisible', vie.signal), reponse = demander(1);
  fil.onmessageerror?.(new MessageEvent('messageerror'));
  vie.abort(new Error('fermée'));
  await expect(reponse).rejects.toThrow('illisible');
});

it('une panne au chargement refuse la première demande même si elle arrive plus tard', async () => {
  const fil = filEssaye(), vie = new AbortController();
  const demander = interroger<number, never>(fil, 'panne', vie.signal);
  fil.onerror({ preventDefault() {}, message: 'chargement impossible' });
  const reponse = demander(1);
  vie.abort(new Error('fermée'));
  await expect(reponse).rejects.toThrow('chargement impossible');
});

it('une demande illisible refuse toutes les attentes et laisse le fil répondre ensuite', async () => {
  const fil = filEssaye();
  tenirLeFil((n: number) => Promise.resolve(n), () => []);
  const demander = interroger<number, number>(fil, 'illisible'), attentes = [demander(1), demander(2)];
  fil.demandeIllisible();
  await Promise.all(attentes.map((reponse) => expect(reponse).rejects.toThrow('illisible')));
  await expect(demander(3)).resolves.toBe(3);
});

it('un échec de copie à l’aller ou au retour ne refuse que sa demande', async () => {
  const fil = filEssaye();
  tenirLeFil((n: number) => Promise.resolve(n < 0 ? () => n : n), () => []);
  const demander = interroger<number | (() => number), number>(fil, 'panne');
  const enCours = demander(1);
  await expect(demander(() => 2)).rejects.toMatchObject({ name: 'DataCloneError' });
  await expect(enCours).resolves.toBe(1);
  await expect(demander(-1)).rejects.toThrow(/clone/i);
  await expect(demander(3)).resolves.toBe(3);
});

it('un échec de préparation des tampons refuse le rang et laisse le fil répondre ensuite', async () => {
  const fil = filEssaye();
  tenirLeFil((n: number) => Promise.resolve(n), (n) => {
    if (n < 0) throw new Error('tampons invalides');
    return [];
  });
  const demander = interroger<number, number>(fil, 'panne');
  await expect(demander(-1)).rejects.toThrow('tampons invalides');
  await expect(demander(1)).resolves.toBe(1);
});
