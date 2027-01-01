import { describe, expect, it } from 'vitest';
import type { Jeu } from './etat';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import { refermer } from './stateFields';

describe('Set des flux : les clés réservées hors du patch (#319, #2724, #2817 D7)', () => {
  it('refuse journal, gameTime, la recopie de l’état et un Partial<Jeu> brut', () => {
    const recus: unknown[] = [];
    const set: Set = (partial) => { recus.push(partial); };
    const brut: Partial<Jeu> = {};
    const patch: PatchDeFlux = { party: [] };

    // @ts-expect-error journal ne s'écrit pas par le patch d'un flux
    set({ journal: [] });
    // @ts-expect-error gameTime n'avance que par `avancerLHorloge`
    set({ gameTime: 0 });
    // @ts-expect-error ni mêlé à un champ de jeu, ni par updater
    set((s) => ({ party: s.party, gameTime: s.gameTime + 60 }));
    // @ts-expect-error recopier l'état emporte journal
    set((s) => ({ ...s }));
    // @ts-expect-error Partial<Jeu> laisse journal ouvert
    set(brut);
    set(patch);

    expect(recus).toHaveLength(6);
  });

  it('refuse de vider à la main un champ transitoire, que `refermer` ferme (#6815)', () => {
    const recus: unknown[] = [];
    const set: Set = (partial) => { recus.push(partial); };
    // @ts-expect-error un pending ne se ferme que par `refermer`
    set({ pendingRest: null });
    // @ts-expect-error ni mêlé à un champ de jeu, ni par updater
    set((s) => ({ party: s.party, pendingRest: null }));
    // @ts-expect-error ni une file rendue vide
    set({ pendingLogQueue: [] });
    // @ts-expect-error ni un drapeau éteint
    set({ cargoRaid: false });
    // @ts-expect-error ni sous condition
    set({ party: [], ...(recus.length ? { pendingRest: null } : {}) });
    set(refermer('pendingRest', 'pendingLogQueue'));

    expect(recus[recus.length - 1]).toEqual({ pendingRest: null, pendingLogQueue: [] });
  });
});

describe('Get et Set des flux : le noyau ne touche aucun champ ni aucune action d’adaptateur (#2817 D5)', () => {
  it('refuse la lecture, l’appel et l’écriture, littérale ou non, d’un membre d’interface', () => {
    const etat = { party: [] } as unknown as JeuDuNoyau;
    const get: Get = () => etat;
    const recus: unknown[] = [];
    const set: Set = (partial) => { recus.push(partial); };

    // @ts-expect-error lecture d'un champ d'interface
    void get().zoom;
    // @ts-expect-error appel d'une action d'adaptateur
    void get().setScreen;
    // @ts-expect-error écriture littérale d'un champ d'interface
    set({ sheetId: null });
    // @ts-expect-error écriture par updater, mêlée à un champ de jeu
    set((s) => ({ camPan: { x: 0, y: 0 }, party: s.party }));
    const melange = { zoom: 2, party: [] as Jeu['party'] };
    // @ts-expect-error écriture par un patch non littéral, mêlée à un champ de jeu
    set(melange);
    set((s) => ({ party: s.party }));

    expect(recus).toHaveLength(4);
  });
});
