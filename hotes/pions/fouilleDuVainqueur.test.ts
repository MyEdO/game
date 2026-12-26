// @vitest-environment jsdom
/** La fouille du vainqueur à la partie joueur (MyEdO/game#5274) : la bataille du lieu gagnée au clic, l'entrée au site s'offre
 *  à l'écran du lieu, la fouille donne son butin au héros. Banc de l'expédition (`src/bancDeLExpedition.testkit.ts`). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jeuDeLExpedition, lancer, objets, poserLeBancDeLExpedition } from '../../src/bancDeLExpedition.testkit';
import { GUILDE, LIGUE } from '../../src/engine/factionsDeTest.testkit';
import type { GameOp } from '../../src/engine/ops';
import { rouvrirLaSauvegarde, type PartieAuGroupe } from '../../src/hote/partie';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { AUTO_SLOT, ecrireLaSauvegarde } from '../../src/hote/sauvegardes';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import { heros } from '../../src/noyau/herosDeRencontre.testkit';
import { snapshotSave, type SaveGame } from '../../src/noyau/persistance/save';
import { OBJETS, RANGEES, RUINES, carteAuSite } from '../../src/noyau/sites.testkit';
import { REGLAGE, jouerLesOps, poserSous } from '../../src/noyau/tourDeCampagne.testkit';
import { combatOuvert } from './ecranDeCombat';
import { jouerAuClic } from './ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { joueurDeCampagne } from './joueurDeCampagne';
import { VIE_DE_LA_PAGE } from './page';

poserLeBancDeLExpedition({}, { gardes: false });

const JEU = jeuDeLExpedition({ ...REGLAGE, fouille: { vainqueur: 10 } });
const PROJET = { id: 'fouille-du-vainqueur', formatDuContenu: null, composition: JEU.composition };

/** La sauvegarde du groupe d'un bretteur aux ruines, face à une ligueuse de l'IA à une Blessure. */
function sauvegardeAuxRuines(): SaveGame {
  const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
  try {
    const compagnie = { id: o.partie.etat().compagnieDuGroupe };
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie, vers: { lieu: { id: RUINES } } } as GameOp, { op: 'changerDeFaction', compagnie, faction: { id: GUILDE } } as GameOp);
    poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
    const save = snapshotSave(o.partie.etat(), '2026-12-22T00:00:00.000Z');
    const blessee = <H extends { wounds: { current: number } }>(h: H): H => ({ ...h, wounds: { ...h.wounds, current: 1 } });
    return { ...save, data: {
      ...save.data, party: [heros('h1', 95, ['epee-batarde'])],
      compagnies: save.data.compagnies.map((c) => (c.label === 'Ligue' ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: blessee(m.heros) })) } : c)),
    } };
  } finally {
    o.partie.fermer();
  }
}

describe('La fouille du vainqueur à la partie joueur', () => {
  poserLEcranDeJsdom();
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('l’entrée au site, fermée avant la bataille, s’ouvre au vainqueur ; il entre, fouille, reçoit le butin, et le tour suivant attend qu’il quitte le site (MyEdO/game#5274)', () => {
    let ouverte: PartieAuGroupe | undefined;
    const campagne = {
      contenu: JEU,
      recharger: (save) => (ouverte = rouvrirLaSauvegarde(save, JEU, () => {})),
      sauver: (o, date) => snapshotSave(o.partie.etat(), date),
    } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
    const stockage = stockageEnMemoire();
    expect(ecrireLaSauvegarde(stockage, { ...PROJET, id: `${PROJET.id}-joueur` }, AUTO_SLOT, sauvegardeAuxRuines())).toBe(true);
    const section = document.createElement('section');
    document.body.append(section);
    try {
      const $ = (sel: string) => section.querySelector<HTMLElement>(sel);
      const clic = (sel: string) => {
        expect($(`${sel}:enabled`), sel).toBeTruthy();
        $(`${sel}:enabled`)!.click();
        vi.runAllTimers();
      };
      const refus = () => $('.refus')?.textContent ?? null;
      const etat = () => ouverte!.partie.etat();
      const entrer = '.lieu-ouvert [data-id="entrerAuSite"]';
      joueurDeCampagne(campagne, PROJET, stockage, () => {}, () => 1, [], VIE_DE_LA_PAGE).depuisLaCarte(section, RUINES, 'Ruines', () => {});
      clic('[data-reprendre]');
      expect([$(entrer) !== null, $(`${entrer}:enabled`)], 'l’entrée fermée avant la bataille').toEqual([true, null]);
      clic('[data-tour]');
      expect([refus(), combatOuvert()], 'la bataille ouverte').toEqual([null, true]);
      jouerAuClic(section.querySelector<HTMLElement>('.combat-ecran')!.parentElement!, () => !combatOuvert());
      vi.runAllTimers();
      expect([refus(), etat().tourDeCampagne!.rencontres, etat().site]).toEqual([null, [], null]);
      expect(etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'issue' ? [fait.vainqueurs?.map((c) => c.id)] : [])), 'témoin : la bataille gagnée').toEqual([[etat().compagnieDuGroupe]]);
      clic(entrer);
      clic('.lieu-ouvert [data-jeu*="fouillerLeSite"]');
      expect([refus(), objets(etat().party[0]).includes(OBJETS.or)], 'le butin au héros').toEqual([null, true]);
      // Le jour de la fouille passe : son entretien quotidien.
      clic('.vue [data-jeu*="fenetreFermer"]');
      const { numero } = etat().tourDeCampagne!;
      clic('[data-tour]');
      expect([refus(), etat().tourDeCampagne!.numero]).toEqual(['Quittez d’abord le site.', numero]);
      clic('.lieu-ouvert [data-jeu*="quitterLeSite"]');
      clic('[data-tour]');
      expect([refus(), etat().tourDeCampagne!.numero]).toEqual([null, numero + 1]);
    } finally {
      ouverte?.partie.fermer();
      section.remove();
    }
  }, 120_000);
});
