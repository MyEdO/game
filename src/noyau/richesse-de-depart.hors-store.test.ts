/**
 * La richesse de départ d'une compagnie (MyEdO/game#5202) : le jeu la déclare (`richesseDeDepartDeCompagnie`), le
 * premier membre recruté dans une compagnie la reçoit dans sa bourse, une fois par compagnie, même vidée puis
 * repeuplée ; la sauvegarde garde le versement.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { compagnieParId, placeDuHeros } from './compagnies';
import { chargerLaSave, lireSave, snapshotSave, type SaveGame } from './persistance/save';
import { ouvrirAuGroupe } from '../hote/partie';
import { bourseOf } from '../engine/bourse';
import { faitsDe } from '../engine/faits';
import { toBrass, type Money } from '../engine/money';
import type { EtatDeJeu } from './etat';
import type { IdDeCompagnie } from './designations';

const RICHESSE: Money = { gold: 3, silver: 7, brass: 5 };
const ENTREES = { graine: 1, regles: {}, cadence: 'manuel' as const, desFixes: false };

function bande(richesse: Money | null) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 4, tientUneReserve: true, richesseDeDepartDeCompagnie: richesse } });
  return { banc, ...deuxCompagnies(banc.getState) };
}

/** Les héros crédités de la richesse de départ, dans l'ordre du journal de `s`. */
const credites = (s: Pick<EtatDeJeu, 'journal'>) => faitsDe(s.journal).filter((f) => f.genre === 'argent' && f.valeur === toBrass(RICHESSE)).map((f) => f.cible);
/** La bourse de `id`, en sous, et la somme des faits d'argent que le journal lui dit. */
const bourseEtFaits = (banc: Banc, id: string) => [
  toBrass(bourseOf(placeDuHeros(banc.getState(), id)!.heros)),
  faitsDe(banc.getState().journal).flatMap((f) => (f.genre === 'argent' && f.cible === id ? [f.valeur] : [])).reduce((t, v) => t + v, 0),
];
const versee = (s: Pick<EtatDeJeu, 'compagnies'>, id: IdDeCompagnie) => compagnieParId(s, id)?.richesseVersee;

describe('la richesse de départ d’une compagnie', () => {
  it('va au premier membre recruté seul, dans sa bourse, son fait d’argent au journal', () => {
    const { banc, bande: groupe } = bande(RICHESSE);
    for (const id of ['a', 'b', 'c']) banc.getState().recruterLeHeros(engage(id));
    expect(credites(banc.getState())).toEqual(['a']);
    for (const id of ['a', 'b', 'c']) {
      const [bourse, faits] = bourseEtFaits(banc, id);
      expect(bourse, `la bourse de ${id} est ce que le journal lui crédite`).toBe(faits);
    }
    expect(versee(banc.getState(), groupe)).toBe(true);
  });

  it('jamais deux fois à la même compagnie, même vidée puis repeuplée ; une compagnie neuve reçoit la sienne', () => {
    const { banc, bande: groupe, candidats } = bande(RICHESSE);
    banc.getState().recruterLeHeros(engage('a'));
    banc.getState().recruterLeHeros(engage('c'), candidats);
    expect(credites(banc.getState())).toEqual(['a', 'c']);
    banc.getState().changerDeCompagnie('c', groupe);
    expect(compagnieParId(banc.getState(), candidats)!.reserve).toEqual([]);
    banc.getState().recruterLeHeros(engage('d'), candidats);
    banc.getState().changerDeCompagnie('c', candidats);
    expect(compagnieParId(banc.getState(), candidats)!.reserve.map((m) => m.heros.id)).toEqual(['d', 'c']);
    expect(credites(banc.getState())).toEqual(['a', 'c']);
  });

  it('sans richesse déclarée (`null`), le premier membre ne reçoit que la sienne', () => {
    const { banc, bande: groupe } = bande(null);
    banc.getState().recruterLeHeros(engage('a'));
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'argent').map((f) => f.cible)).toEqual(['a']);
    const [bourse, faits] = bourseEtFaits(banc, 'a');
    expect(bourse).toBe(faits);
    expect(versee(banc.getState(), groupe)).toBeUndefined();
  });

  it('le versement revient de la sauvegarde : la compagnie rouverte ne la verse plus', () => {
    const { banc, bande: groupe } = bande(RICHESSE);
    banc.getState().recruterLeHeros(engage('a'));
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-02T00:00:00Z')), null) as SaveGame;
    const jeu = { tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, tientUneReserve: true, richesseDeDepartDeCompagnie: RICHESSE };
    const { partie } = ouvrirAuGroupe(ENTREES, jeu, () => {}, 0, chargerLaSave(lue).etat);
    try {
      expect(versee(partie.etat(), groupe)).toBe(true);
      expect(partie.envoyer({ type: 'recruterLeHeros', args: [engage('b')] }).issue).toBe('appliquee');
      expect(credites(partie.etat())).toEqual(['a']);
    } finally {
      partie.fermer();
    }
  });
});
