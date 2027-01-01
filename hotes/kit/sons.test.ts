// @vitest-environment jsdom
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { DOSSIER_DES_SONS, lecteurDeMusique, lecteurDeSons, type Son } from './sons';
import { audioEnregistre } from './audioEnregistre.testkit';

const pas: Son = { id: 'pas', fichiers: ['pas-1.ogg', 'pas-2.ogg', 'pas-3.ogg'], volume: 0.6, canal: 'effets' };

describe('le lecteur de sons du kit (#5792)', () => {
  /** L'`Audio` enregistré, reposé à la fin du test. */
  const enregistrer = (o?: { refuse: boolean }) => {
    const audio = audioEnregistre(o);
    onTestFinished(audio.restaurer);
    return audio;
  };

  it('joue chaque variante à son tour, d’un son au suivant, au gain que la page lui donne, depuis le dossier des sons', () => {
    const audio = enregistrer();
    const lecteur = lecteurDeSons((s) => s.volume / 2);
    // Des variantes propres à ce test : le tour d'une liste court d'un appel au suivant, d'un test à l'autre.
    const neuf = { ...pas, fichiers: ['tour-5792-a.ogg', 'tour-5792-b.ogg', 'tour-5792-c.ogg'] };
    for (let i = 0; i < 4; i++) lecteur.jouer(neuf);
    expect(audio.lus.map((a) => [a.src, a.volume, a.loop, a.joue])).toEqual(
      ['a', 'b', 'c', 'a'].map((f) => [`${DOSSIER_DES_SONS}tour-5792-${f}.ogg`, 0.3, false, true]),
    );
  });

  it('se tait à un gain nul (le son coupé du joueur) : aucun lecteur n’est créé', () => {
    const audio = enregistrer();
    lecteurDeSons(() => 0).jouer(pas);
    expect(audio.lus).toEqual([]);
  });

  it('relit le gain de ce qui joue à `reaccorder` (#6000) : une boucle commencée à un gain nul joue muette, puis reprend le sien', () => {
    const audio = enregistrer();
    let gain = 0;
    const lecteur = lecteurDeSons((s) => s.volume * gain);
    lecteur.boucler(pas);
    lecteur.jouer(pas);
    expect(audio.lus.map((a) => [a.loop, a.volume, a.joue])).toEqual([[true, 0, true]]);
    gain = 0.5;
    lecteur.reaccorder();
    expect(audio.lus.map((a) => a.volume)).toEqual([0.3]);
  });

  it('joue une boucle jusqu’à son arrêt, et coupe tout ce qui joue', () => {
    const audio = enregistrer();
    const lecteur = lecteurDeSons(() => 1);
    const arreter = lecteur.boucler(pas);
    lecteur.jouer(pas);
    expect(audio.lus.map((a) => [a.loop, a.joue])).toEqual([[true, true], [false, true]]);
    arreter();
    expect(audio.lus.map((a) => a.joue)).toEqual([false, true]);
    lecteur.couper();
    expect(audio.lus.map((a) => a.joue)).toEqual([false, false]);
  });

  it('la musique de fond boucle la piste qui vient à son tour, tant que sa sélection ne change pas, et se tait à `null`', () => {
    const audio = enregistrer();
    const piste = (id: string): Son => ({ id, fichiers: [`${id}.mp3`], volume: 1, canal: 'musique' });
    const ville = { cle: 'ctx:ville-3825', pistes: [piste('a-3825'), piste('b-3825')] }, combat = { cle: 'def:c-3825', pistes: [piste('c-3825')] };
    const { jouer } = lecteurDeMusique(() => 1);
    for (const m of [ville, { ...ville }, combat, ville, null]) jouer(m);
    expect(audio.lus.map((a) => [a.src, a.loop, a.joue])).toEqual(['a', 'c', 'b'].map((f) => [`${DOSSIER_DES_SONS}${f}-3825.mp3`, true, false]));
  });

  it('joue un effet par Web Audio quand la page en a un, sans élément `Audio` : lu une fois, réveillé par un geste, coupé au son près', async () => {
    const sources: { buffer: unknown; loop: boolean; joue: boolean }[] = [], gains: { gain: { value: number }; connect: () => void }[] = [], lus: string[] = [];
    let reveils = 0;
    vi.stubGlobal('AudioContext', class {
      state = 'suspended';
      destination = {};
      resume = () => { reveils++; return Promise.resolve(); };
      createGain = () => { const g = { gain: { value: 1 }, connect() {} }; gains.push(g); return g; };
      createBufferSource = () => { const q = { buffer: null, loop: false, joue: false, connect() {}, start() { q.joue = true; }, stop() { q.joue = false; } }; sources.push(q); return q; };
      decodeAudioData = (octets: unknown) => Promise.resolve(octets);
    });
    vi.stubGlobal('fetch', (chemin: string) => { lus.push(chemin); return Promise.resolve({ arrayBuffer: () => Promise.resolve(chemin) }); });
    const audio = enregistrer();
    onTestFinished(() => { vi.unstubAllGlobals(); });
    // Des variantes propres à ce test, que nul autre n'a lues.
    const son = { ...pas, fichiers: ['memoire-5792-a.ogg', 'memoire-5792-b.ogg'] };
    const neuf = lecteurDeSons((s) => s.volume);
    neuf.jouer(son);
    const arreter = neuf.boucler(son);
    await vi.waitFor(() => expect(sources.map((q) => q.joue)).toEqual([true, true]));
    expect(lus).toEqual(son.fichiers.map((f) => DOSSIER_DES_SONS + f));
    expect([audio.lus.length, sources.map((q) => q.loop), gains.map((g) => g.gain.value)]).toEqual([0, [false, true], [0.6, 0.6]]);
    document.dispatchEvent(new MouseEvent('click'));
    expect(reveils).toBe(1);
    arreter();
    expect(sources.map((q) => q.joue)).toEqual([true, false]);
    neuf.couper();
    expect(sources[0].joue).toBe(false);
  });

  it('se tait sans erreur sans audio : aucun `Audio`, aucun Ogg Vorbis lisible (jsdom), lecture refusée par le navigateur', async () => {
    const lecteur = lecteurDeSons(() => 1);
    expect(() => lecteur.jouer(pas), 'jsdom ne lit aucun Ogg Vorbis').not.toThrow();
    const jsdom = globalThis.Audio;
    onTestFinished(() => void (globalThis.Audio = jsdom));
    (globalThis as { Audio?: unknown }).Audio = undefined;
    expect(() => lecteur.jouer(pas)).not.toThrow();
    const refuse = enregistrer({ refuse: true });
    const rejets: unknown[] = [];
    const surRejet = (e: PromiseRejectionEvent) => rejets.push(e.reason);
    window.addEventListener('unhandledrejection', surRejet);
    lecteur.jouer(pas);
    await new Promise((r) => setTimeout(r, 0));
    window.removeEventListener('unhandledrejection', surRejet);
    expect([refuse.lus.length, rejets]).toEqual([1, []]);
  });
});
