// @vitest-environment jsdom
/** La fouille du vainqueur à la partie joueur (MyEdO/game#5274, MyEdO/game#7875) : la bataille du lieu gagnée au clic, la fouille
 *  d'office donne son butin au héros et se lit avant la suite. Banc de l'expédition (`src/bancDeLExpedition.testkit.ts`). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jeuDeLExpedition, lancer, objets, poserLeBancDeLExpedition } from '../../src/bancDeLExpedition.testkit';
import { GUILDE, LIGUE } from '../../src/engine/factionsDeTest.testkit';
import { findTrappingById } from '../../src/data';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import { nomDe } from '../../src/engine/nom';
import type { GameOp } from '../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { rouvrirLaSauvegarde, type PartieAuGroupe } from '../../src/hote/partie';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { AUTO_SLOT, ecrireLaSauvegarde } from '../../src/hote/sauvegardes';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import { heros } from '../../src/noyau/herosDeRencontre.testkit';
import { snapshotSave, type SaveGame } from '../../src/noyau/persistance/save';
import { FOUILLES, GRAVURE, OBJETS, RANGEES, RUINES, carteAuSite } from '../../src/noyau/sites.testkit';
import { REGLAGE, jouerLesOps, poserSous } from '../../src/noyau/tourDeCampagne.testkit';
import { combatOuvert } from './combatALEcran';
import { jouerAuClic } from './ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { joueurDeCampagne } from './joueurDeCampagne';
import { VIE_DE_LA_PAGE } from './page';

poserLeBancDeLExpedition({}, { gardes: false });

const JEU = jeuDeLExpedition({ ...REGLAGE, fouille: { vainqueur: 10 }, desDuMondeDOffice: true });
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

  /** La page, la bataille des ruines gagnée au clic, que lit `suite`. */
  function victorieux(suite: (page: { $: (sel: string) => HTMLElement | null; clic: (sel: string) => void; refus: () => string | null; etat: () => ReturnType<PartieAuGroupe['partie']['etat']> }) => void): void {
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
      joueurDeCampagne(campagne, PROJET, stockage, () => {}, () => 1, [], VIE_DE_LA_PAGE, {}).depuisLaCarte(section, RUINES, 'Ruines', () => {});
      clic('[data-reprendre]');
      clic('[data-ouvrir="carte"]');
      clic('[data-tour]');
      expect([refus(), combatOuvert()], 'la bataille ouverte').toEqual([null, true]);
      jouerAuClic(section.querySelector<HTMLElement>('.combat-ecran')!.parentElement!, () => !combatOuvert());
      vi.runAllTimers();
      suite({ $, clic, refus, etat: () => ouverte!.partie.etat() });
    } finally {
      ouverte?.partie.fermer();
      section.remove();
    }
  }

  it('la bataille gagnée, le site est fouillé sans rien demander : l’écran montre l’objet et qui l’a trouvé, Entrée le ferme, et le tour suivant se joue (MyEdO/game#7875)', () => {
    victorieux(({ $, clic, refus, etat }) => {
      const { numero } = etat().tourDeCampagne!;
      expect([refus(), etat().tourDeCampagne!.rencontres, etat().site]).toEqual([null, [], null]);
      expect(etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'issue' ? [fait.vainqueurs?.map((c) => c.id)] : [])), 'témoin : la bataille gagnée').toEqual([[etat().compagnieDuGroupe]]);
      const [bretteur] = etat().party;
      expect(objets(bretteur), 'le butin au héros').toContain(OBJETS.or);
      const panneau = $('.gs-fenetre:has([data-fouille-lue])')!;
      expect(panneau.textContent).toContain(findTrappingById(OBJETS.or)!.label);
      expect(panneau.querySelector(`.gs-gravure [id^="${GRAVURE}"]`), 'la gravure de sa rangée').not.toBeNull();
      expect(panneau.textContent, 'qui l’a trouvé').toContain(nomDe(bretteur));
      expect(panneau.querySelector('.gs-trouvaille > div > .gs-rond .portrait'), 'son visage devant son nom').not.toBeNull();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      vi.runAllTimers();
      expect($('[data-fouille-lue]')).toBeNull();
      clic('[data-bilan-lu]');
      clic('[data-ouvrir="carte"]');
      clic('[data-tour]');
      expect([refus(), etat().tourDeCampagne!.numero]).toEqual([null, numero + 1]);
    });
  }, 120_000);

  describe('ce qui corrompt', () => {
    poserLeDataset('activities', (toutes) => toutes.map((a) => ((a.id as string) === FOUILLES.sansTest
      ? { ...a, stake: 'Une trouvaille.', stakeForm: 'descripteur', reussite: [...a.reussite ?? [], { op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] } as typeof a : a)));

    it('se demande en une fenêtre ; laissé là, ce que la fouille a donné se lit aussitôt, sans bilan à fermer (MyEdO/game#7875)', () => {
      victorieux(({ $, clic, etat }) => {
        const [bretteur] = etat().party;
        expect(etat().pendingCascade?.participants[0].kind, 'témoin : la question').toBe('ramassage');
        expect($(`.gs-fenetre > .gs-gravure [id^="${GRAVURE}"]`), 'la gravure de sa rangée').not.toBeNull();
        expect($('.gs-fenetre .gs-corps')!.textContent, 'son nom à sa ligne seule').not.toContain(nomDe(bretteur));
        clic('.gs-fenetre .gs-ligne:last-of-type');
        expect([etat().pendingCascade, $('[data-fouille-lue]') !== null, objets(bretteur).includes(OBJETS.or)]).toEqual([null, true, false]);
      });
    }, 120_000);
  });
});
