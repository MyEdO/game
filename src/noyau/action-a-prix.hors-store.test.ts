/**
 * Une action authorée à prix (MyEdO/game#5468) : refusée sans le sou, à l'offre et au verbe d'un même refus
 * (`refusDuPrix`), sinon encaissée par `payerLePrix` puis jouée, son flow APRÈS le débit ; payée par le groupe, par la
 * compagnie, réserve comprise, ou par le seul meneur (`prixHorsChoix`). Le même contrat vaut pour le flow que l'hôte joue
 * (`jouerLeFlowDeScene`) et la réponse de dialogue ; l'offre compose son prix à son libellé (`avecLeMontant`).
 */
import { describe, expect, it } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { emptyScene } from './monde/scene';
import { offresDExploration } from './interactionsDExploration';
import { gestesDExploration } from './gestesDExploration';
import { refusDuMontant } from './bourseFlow';
import { creerPartie } from './partie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { avecLeMontant, fromBrass, toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { texteDe } from '../engine/journal.testkit';
import type { PrixSansTirage } from '../data/schemas/grammaire/mecanique';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { etatInitialDuJeu, type Jeu } from './etat';
import type { Dialogue } from './monde/scene';

const { compagnies, compagnieDuGroupe } = etatInitialDuJeu();

/** Le flow du service : il témoigne de la bourse du groupe qu'il trouve (la Condition `money`) ; joué après le débit de
 *  `PRIX` sur 20 sous, il ne voit plus les 20 sous. */
const TEMOIN: FlowDeScene = {
  kind: 'si', condition: { kind: 'money', atLeast: { brass: 20 } },
  alors: { kind: 'effet', effet: { type: 'setFlag', flag: 'avant-le-debit', value: true } },
  sinon: { kind: 'effet', effet: { type: 'setFlag', flag: 'apres-le-debit', value: true } },
};
const MONTANT = 12;
const prix = (payeur: PrixSansTirage['payeur']): PrixSansTirage => ({ montant: { brass: MONTANT }, payeur });
const REFUS = refusDuMontant({ party: [], compagnies, compagnieDuGroupe }, fromBrass(MONTANT));

/** La bourse du héros `id`, au groupe ou en réserve, en sous. */
const bourseDans = (s: Jeu, id: string): number => toBrass(bourseOf(garanti(placeDuHeros(s, id), id, 'héros placé').heros));

/** Un groupe `g` (son meneur) et `r` de la compagnie, aux bourses `bourses` (en sous), devant le tronc `tronc` qui vend
 *  son service `offrir` au prix de `payeur` ; `r` est réserviste, ou au groupe (`auGroupe`). */
function auTronc(payeur: PrixSansTirage['payeur'], bourses: { g: number; r: number }, auGroupe = false) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 2, tientUneReserve: true } });
  banc.getState().creerLaCompagnie('Candidats');
  banc.getState().recruterLeHeros(engage('g'));
  banc.getState().recruterLeHeros(engage('r'));
  if (!auGroupe) banc.getState().mettreEnReserve('r');
  const scene = emptyScene('chapelle', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 2 } });
  scene.entities.push({ id: 'tronc', kind: 'prop', pos: { x: 3, y: 2 }, label: 'Tronc', usable: { actions: [{ id: 'offrir', label: 'Offrir', flow: TEMOIN, prix: prix(payeur) }] } });
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'chapelle', projet: null });
  banc.setState((s) => ecrireActeur(s, ['g', 'r'], (h) => withBourseMoney(h, fromBrass(bourses[h.id as 'g' | 'r']), idsDeTest)));
  const bourse = (id: 'g' | 'r') => bourseDans(banc.getState(), id);
  const offre = () => offresDExploration(banc.getState()).find((p) => p.porteurId === 'tronc')?.offres.find((o) => o.id === 'offrir');
  const dernier = () => texteDe(banc.getState().journal[banc.getState().journal.length - 1]);
  const geste = () => gestesDExploration(banc.getState()).find((g) => g.gestes[0]?.verbe === 'jouerAction' && g.gestes[0].args[1] === 'offrir');
  return { banc, bourse, offre, dernier, geste };
}

describe('une action authorée à prix (MyEdO/game#5468)', () => {
  it('sans le sou : refusée à l’offre et au verbe d’une même raison, ni débit ni flow', () => {
    const { banc, bourse, offre, dernier } = auTronc('groupe', { g: MONTANT - 1, r: 100 });
    expect(offre()?.prix?.montant, 'l’offre dit son prix résolu').toEqual(fromBrass(MONTANT));
    expect(offre()?.gate).toEqual({ ok: false, reason: REFUS });
    banc.getState().jouerAction('tronc', 'offrir');
    expect(dernier()).toBe(REFUS);
    expect([bourse('g'), banc.getState().flags['avant-le-debit'], banc.getState().flags['apres-le-debit']]).toEqual([MONTANT - 1, undefined, undefined]);
  });

  it('payée par le groupe : encaissée, puis jouée, le flow après le débit', () => {
    const { banc, bourse, offre } = auTronc('groupe', { g: 20, r: 100 });
    expect(offre()?.gate).toEqual({ ok: true });
    banc.getState().jouerAction('tronc', 'offrir');
    expect([bourse('g'), bourse('r')]).toEqual([20 - MONTANT, 100]);
    expect(banc.getState().flags['apres-le-debit']).toBe(true);
  });

  it('payée par la compagnie : le réserviste paie ce que le groupe ne couvre pas', () => {
    const { banc, bourse, offre } = auTronc('compagnie', { g: 0, r: 100 });
    expect(offre()?.gate).toEqual({ ok: true });
    banc.getState().jouerAction('tronc', 'offrir');
    expect([bourse('g'), bourse('r')]).toEqual([0, 100 - MONTANT]);
  });
});

describe('le flow à prix que l’hôte joue (`jouerLeFlowDeScene`, MyEdO/game#5468)', () => {
  /** La partie ouverte sur l'état du tronc ; fermée à son retour. */
  function joue(payeur: PrixSansTirage['payeur'], bourses: { g: number; r: number }) {
    const partie = creerPartie(auTronc(payeur, bourses).banc.getState(), ENTREES_DU_BANC);
    try {
      const resultat = partie.jouerLeFlowDeScene({ flow: TEMOIN, label: 'Offrande', prix: prix(payeur) });
      const s = partie.etat();
      return { resultat, bourse: (id: 'g' | 'r') => bourseDans(s, id), flags: s.flags };
    } finally {
      partie.fermer();
    }
  }

  it('sans le sou : refusé, de la même raison, sans débit', () => {
    const { resultat, bourse, flags } = joue('groupe', { g: MONTANT - 1, r: 100 });
    expect([resultat.issue, resultat.refus, bourse('g'), flags['apres-le-debit']]).toEqual(['refusee', REFUS, MONTANT - 1, undefined]);
  });

  it('payé par le groupe : encaissé, puis joué, le flow après le débit', () => {
    const { resultat, bourse, flags } = joue('groupe', { g: 20, r: 100 });
    expect([resultat.issue, bourse('g'), flags['apres-le-debit']]).toEqual(['appliquee', 20 - MONTANT, true]);
  });

  it('payé par la compagnie : le réserviste paie', () => {
    const { resultat, bourse } = joue('compagnie', { g: 0, r: 100 });
    expect([resultat.issue, bourse('g'), bourse('r')]).toEqual(['appliquee', 0, 100 - MONTANT]);
  });
});

describe('le payeur `heros` d’un prix hors choix : le meneur, seul (MyEdO/game#5468)', () => {
  const DIALOGUE = {
    id: 'd-tronc', start: { id: 'n1' },
    nodes: [{ id: 'n1', desc: '…', choices: [{ id: 'payer', label: 'Payer', prix: prix('heros'), flow: TEMOIN }] }],
  } as Dialogue;

  it('l’action : sa bourse seule couvre le prix, ou l’offre se refuse', () => {
    const pauvre = auTronc('heros', { g: MONTANT - 1, r: 100 }, true);
    expect(pauvre.offre()?.gate).toEqual({ ok: false, reason: REFUS });
    const { banc, bourse } = auTronc('heros', { g: MONTANT, r: 100 }, true);
    banc.getState().jouerAction('tronc', 'offrir');
    expect([bourse('g'), bourse('r')]).toEqual([0, 100]);
  });

  it('la réponse de dialogue : le meneur paie seul', () => {
    const { banc, bourse } = auTronc('heros', { g: MONTANT, r: 100 }, true);
    banc.setState({ dialogue: { dialogue: DIALOGUE, nodeId: 'n1', session: 1 } } as Partial<Jeu>);
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'payer');
    expect([bourse('g'), bourse('r')]).toEqual([0, 100]);
  });

  it('le flow que l’hôte joue : le meneur paie seul', () => {
    const partie = creerPartie(auTronc('heros', { g: MONTANT, r: 100 }, true).banc.getState(), ENTREES_DU_BANC);
    try {
      const resultat = partie.jouerLeFlowDeScene({ flow: TEMOIN, label: 'Offrande', prix: prix('heros') });
      expect([resultat.issue, bourseDans(partie.etat(), 'g'), bourseDans(partie.etat(), 'r')]).toEqual(['appliquee', 0, 100]);
    } finally {
      partie.fermer();
    }
  });
});

describe('le prix d’une action à l’écran (MyEdO/game#5468)', () => {
  it('le libellé de son geste compose son montant', () => {
    const { geste } = auTronc('groupe', { g: 20, r: 100 });
    expect(geste()?.libelle).toBe(avecLeMontant(t('exploration.offre', { porteur: 'Tronc', action: 'Offrir' }), fromBrass(MONTANT)));
  });
});
