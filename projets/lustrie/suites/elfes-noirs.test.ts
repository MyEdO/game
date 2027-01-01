/** Les Elfes noirs de la côte de Skeggi (MyEdO/game#8019) : leurs barques débarquent une bande toutes les dix semaines, qui cherche un temple
 *  à piller. Lustria 39 l.13, l.41, l.49 ; Lustria 54 l.47 */
import { seulsAuPays } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { visiblePlaces } from '../../../src/noyau/routesDuPlan';
import { expect, it } from 'vitest';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { partie } from '../skeggi';
import { leGroupeALaTour, rechargerAvec, type Ouverte } from './skeggi.testkit';

const ELFES = 'elfes-noirs-de-karond-kar';
const ANSE = 'anse-aux-barques';

/** Les minutes entre deux bandes : dix semaines de huit jours. */
const RYTHME = 10 * 8 * 24 * 60;

/** Un tour de `x`, les Elfes noirs seuls au pays avec le groupe, la séquence qui l'arrête drainée (`drainerCeQuiArrete`). MyEdO/game#7221 */
const jouerUnTour = (x: Ouverte): void => {
  seulsAuPays(x.partie, [ELFES]);
  drainerCeQuiArrete(x, () => partie.jouerLeTour(x));
};
/** Joue les tours de `x` jusqu'à l'échéance d'une bande, le tour de l'échéance compris. */
const jusquALEcheance = (x: Ouverte): void => {
  for (const passees = Math.floor(x.partie.etat().gameTime / RYTHME); Math.floor(x.partie.etat().gameTime / RYTHME) === passees;) {
    expect(bandes(x), 'aucune avant l’échéance').toEqual([]);
    jouerUnTour(x);
  }
};
const bandes = (x: Ouverte) => x.partie.etat().compagnies.filter((c) => c.faction === ELFES);

it('à l’échéance, l’anse débarque une bande de six corsaires, de leur chef et d’un chirurgien, qui quitte ses barques', () => {
  const x = ouvrirAuDepartRetenu(partie)(1);
  try {
    jusquALEcheance(x);
    const [bande, ...autres] = bandes(x);
    expect(autres).toEqual([]);
    expect(bande.position?.lieu).toBe(ANSE);
    const gens = effectifDeLaCompagnie(x.partie.etat(), bande.id);
    expect(gens.map((h) => h.creatureId ?? '').sort()).toEqual(['', ...Array(6).fill('elfe-noir'), 'elfe-noir-de-haute-naissance']);
    expect(gens.find((h) => h.creatureId === undefined)?.skills?.map((k) => k.id)).toContain('guerison');
    for (let i = 0; i < 3 && bandes(x)[0]?.position?.lieu === ANSE; i++) jouerUnTour(x);
    expect(bandes(x)[0]?.position?.lieu).not.toBe(ANSE);
  } finally {
    x.partie.fermer();
  }
}, 180_000);

it('au premier débarquement, le journal du joueur dit ce que cherchent les Elfes noirs, et l’anse paraît sur sa carte', () => {
  const x = leGroupeALaTour();
  try {
    x.partie.envoyer({ type: 'ouvrirLeLieu', args: [] });
    jusquALEcheance(x);
    const s = x.partie.etat();
    const dit = s.journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'politique' && e.fait.faction.id === ELFES);
    expect(dit).toBeDefined();
    expect(dit?.ailleurs).toBeUndefined();
    expect(visiblePlaces(s.worldMap!, conditionCtxDe(s)).map((p) => p.id)).toContain(ANSE);
  } finally {
    x.partie.fermer();
  }
}, 180_000);

it('l’anse sans un corsaire ne débarque personne', () => {
  const x = rechargerAvec(ouvrirAuDepartRetenu(partie)(1), (data) => ({
    ...data, worldMap: { ...data.worldMap!, places: data.worldMap!.places.map((p) => (p.id === ANSE ? { ...p, effectif: { garnison: [] } } : p)) },
  }));
  try {
    jusquALEcheance(x);
    expect(bandes(x)).toEqual([]);
  } finally {
    x.partie.fermer();
  }
}, 120_000);
