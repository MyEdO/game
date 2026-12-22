/**
 * La création en cours dans la partie (#6048) : un slot de `Jeu`, ouvert par `ouvrirLaCreation` au siège qui ouvre
 * (`net.ownership[porteur]`), joué par sa fenêtre (`fenetreChoisir('creation', 'jouer', cle)`), engagé par sa validation,
 * abandonné par sa sortie ; seul le siège de son porteur la joue, et elle traverse la sauvegarde.
 */
import { describe, it, expect } from 'vitest';
import { capterLeJournal, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { initialNet } from '../etat';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { refusDuChoix } from '../choixDeFenetre';
import { chargerLaSave, snapshotSave } from '../persistance/save';
import {
  brouillonDeLaPartie,
  cleDuGesteDeCreation,
  gestesOfferts,
  pagesDeCreation,
  porteurDuBrouillon,
  refusDeLaPage,
  rubriquesDeLaPage,
  type GesteDuBrouillon,
} from './vueDeLaCreation';
import { creationDuSiege } from './creationEnCours';
import { fermerLeSiege } from '../sieges';
import { brouillonComplet, engage } from './engagement.testkit';
import { testScene } from '../../scenes/test-fixture';
import { GENRE_DU_HEROS } from '../../lib/idDeHerosDuRoster';
import { rosterDeTest } from '../../engine/idsDeTest.testkit';
import { brouillonAuxJets } from './remplir.testkit';
import type { RaisonDuRefus } from '../../engine/journal';
import { draineCascade } from '../cascade.testkit';
import { resetDesFixes, setDesFixes } from '../../engine/fixedDie';
import { findTableEntry } from '../../engine/tables';
import { randomSpeciesTable, rangeeDuSigneAuJet, signeAuJet } from '../../engine/creation';
import { charRollPairs, especesOffertes } from './brouillon';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';

/** La table de deux sièges : l'hôte (0), qui ouvre, et l'invité (1). */
const aDeux = (banc: Banc) => banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
const ENTREE = { compagnie: 'groupe', options: {} };

/** La création ouverte par le siège `siege` (`appliquerLIntentionDUnSiege`) sur un banc à deux sièges. */
function ouverteAuSiege(siege: number): Banc {
  const banc = ouvrirLeBanc();
  aDeux(banc);
  expect(appliquerLIntentionDUnSiege(banc.getState, siege, 'ouvrirLaCreation', [{ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe }])).toBe('appliquee');
  return banc;
}

/** Le premier choix ouvert de la création en cours de `banc` : un geste qui n'ouvre aucune étape de la porte. */
const premierOuvert = (banc: Banc) => gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((g) => g.refus === null && g.geste.geste === 'espece')!;

describe('la création en cours, slot de la partie (#6048)', () => {
  it('ouverte, elle porte le brouillon de la suite de la partie, son porteur attribué au siège qui ouvre ; une seconde ouverture est refusée', () => {
    const banc = ouverteAuSiege(1);
    const { graine } = banc.getState().suiteDesBrouillons;
    const c = banc.getState().creation!;
    expect([c.brouillon, c.porteur], 'le brouillon de rang 0 et son porteur').toEqual([brouillonDeLaPartie(graine, 0, banc.getState().catalogue), porteurDuBrouillon(graine, 0)]);
    expect(banc.getState().net.ownership[c.porteur], 'le siège qui ouvre tient le porteur').toBe(1);
    const journal = capterLeJournal(banc);
    banc.getState().ouvrirLaCreation(ENTREE);
    expect([journal, banc.getState().refus?.raison, banc.getState().creation], 'la seconde refusée, dite, la première intacte').toEqual([[], { motif: 'creationDejaOuverte', siege: 'Invité' }, c]);
  });

  it('le nom libre appartient au siège du brouillon, en dehors des clés de gestes offertes', () => {
    const banc = ouverteAuSiege(1);
    const avant = banc.getState().creation!;
    const nom = 'Anja von Bär, dite « la Rousse »';
    expect(refusDuChoix(banc.getState(), 'creation', 'jouer', nom)).not.toBeNull();
    for (const saisie of [null, 42, false, ' ', { label: 'Usurpé' }]) {
      expect(refusDuChoix(banc.getState(), 'creation', 'renommer', saisie)).not.toBeNull();
    }
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'fenetreChoisir', ['creation', 'renommer', `  ${nom}  `])).toBe('appliquee');
    expect(banc.getState().creation).toEqual({ ...avant, brouillon: { ...avant.brouillon, label: nom } });
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'fenetreFermer', ['creation'])).toBe('appliquee');
    expect(refusDuChoix(banc.getState(), 'creation', 'renommer', nom)).not.toBeNull();
  });

  it('un geste offert se joue par la fenêtre ; un geste non offert se refuse', () => {
    const banc = ouverteAuSiege(0);
    const avant = banc.getState().creation!.brouillon;
    const offert = premierOuvert(banc);
    expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', offert.cle])).toBe('appliquee');
    expect(banc.getState().creation!.brouillon, 'le geste offert change le brouillon').not.toEqual(avant);
    const horsOffre = cleDuGesteDeCreation({ geste: 'espece', args: ['inconnue'] } as never);
    expect(refusDuChoix(banc.getState(), 'creation', 'jouer', horsOffre), 'hors des gestes offerts').not.toBeNull();
  });

  it('le tirage de l’espèce ouvre au siège qui crée l’étape du Tableau des Races aléatoires ; son dé tombé pose l’espèce de sa rangée (LDB 04 l.91)', () => {
    const banc = ouverteAuSiege(0);
    const tirage = gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((g) => g.geste.geste === 'tirerLEspece')!;
    expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', tirage.cle])).toBe('appliquee');
    const cascade = banc.getState().pendingCascade!;
    const etape = cascade.participants[cascade.cursor];
    expect([etape.kind, etape.actorId, banc.getState().creation!.brouillon.speciesId]).toEqual(['tirageDEspece', banc.getState().creation!.porteur, '']);
    expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetLancer', ['cascadeTirage', etape.id])).toBe('appliquee');
    draineCascade(banc.getState);
    const d = banc.getState().creation!.brouillon;
    expect([d.speciesRoll?.ids[0], banc.getState().pendingCascade]).toEqual([d.speciesId, null]);
  });

  it('sa race et sa carrière choisies, le siège qui retire sa race tire encore le Tableau entier (LDB 04 l.91)', () => {
    const banc = ouverteAuSiege(0);
    const jouer = (quel: GesteDuBrouillon['geste']) => {
      const g = gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((x) => x.refus === null && x.geste.geste === quel)!;
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', g.cle]), quel).toBe('appliquee');
    };
    jouer('espece');
    jouer('classe');
    expect(banc.getState().creation!.brouillon.careerId, 'la Classe ouvre ses carrières sans en choisir une').toBe('');
    jouer('carriere');
    expect(banc.getState().creation!.brouillon.careerId, 'une carrière choisie').not.toBe('');
    jouer('tirerLEspece');
    const cascade = banc.getState().pendingCascade!;
    expect(cascade.participants[cascade.cursor].kind).toBe('tirageDEspece');
  });

  it('sous « Dés fixés », le siège qui crée pose le dé du Tableau des Races aléatoires : sa rangée pose l’espèce (LDB 04 l.91)', () => {
    setDesFixes(true);
    try {
      const banc = ouvrirLeBanc();
      banc.setState({ net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'ouvrirLaCreation', [{ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe }])).toBe('appliquee');
      const tirage = gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((g) => g.geste.geste === 'tirerLEspece')!;
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', tirage.cle])).toBe('appliquee');
      const cascade = banc.getState().pendingCascade!;
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetImposerLeResultat', ['cascadeTirage', 92, cascade.participants[cascade.cursor].id])).toBe('appliquee');
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetValider', ['cascade'])).toBe('appliquee');
      const d = banc.getState().creation!.brouillon;
      expect([d.speciesRoll?.roll, d.speciesId]).toEqual([92, findTableEntry(randomSpeciesTable(especesOffertes(d, banc.getState().catalogue), banc.getState().catalogue).entries, 92).ids[0]]);
    } finally {
      resetDesFixes();
    }
  });

  it('sous « Dés fixés », le siège qui crée pose le jet de carrière, les deux de plus, puis le second lancer : chaque rangée s’inscrit au brouillon (LDB 05 l.210-212 ; AA 02 l.109-113)', () => {
    setDesFixes(true);
    try {
      const banc = ouvrirLeBanc();
      banc.setState({ net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'ouvrirLaCreation', [{ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe }])).toBe('appliquee');
      const jouer = (voulu: (g: GesteDuBrouillon) => boolean) => {
        const g = gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((x) => x.refus === null && voulu(x.geste))!;
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', g.cle])).toBe('appliquee');
      };
      const poser = (...jets: number[]) => {
        for (const jet of jets) {
          const cascade = banc.getState().pendingCascade!;
          const etape = cascade.participants[cascade.cursor];
          expect(etape.actorId, 'le porteur du brouillon').toBe(banc.getState().creation!.porteur);
          expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetImposerLeResultat', ['cascadeTirage', jet, etape.id])).toBe('appliquee');
          expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetValider', ['cascade'])).toBe('appliquee');
        }
        expect(banc.getState().pendingCascade).toBeNull();
      };
      const brouillon = () => banc.getState().creation!.brouillon;
      jouer((g) => g.geste === 'espece' && g.args[0] === 'humains-reiklander');
      jouer((g) => g.geste === 'tirerLaCarriere');
      poser(31);
      expect([brouillon().careerRolls, brouillon().careerId]).toEqual([[{ roll: 31, id: 'soldat' }], 'soldat']);
      jouer((g) => g.geste === 'tirerLaCarriere');
      poser(1, 96);
      expect([brouillon().careerRolls.map((r) => r.id), brouillon().careerId], 'les deux de plus s’offrent sans engager').toEqual([['soldat', 'agitateur', 'villageois'], 'soldat']);
      jouer((g) => g.geste === 'tirerLaVariante' && g.args[0] === 0);
      poser(47);
      expect([brouillon().careerRolls[0].second, brouillon().careerId]).toEqual([{ roll: 47, id: 'archer' }, 'archer']);
    } finally {
      resetDesFixes();
    }
  });

  it('sous « Dés fixés », le siège qui crée pose les vingt d10 des dix 2d10, puis la relance les fait retomber (LDB 05 l.337, l.341)', () => {
    setDesFixes(true);
    try {
      const banc = ouvrirLeBanc();
      banc.setState({ net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'ouvrirLaCreation', [{ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe }])).toBe('appliquee');
      const jouer = (voulu: (g: GesteDuBrouillon) => boolean) => {
        const g = gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((x) => x.refus === null && voulu(x.geste))!;
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', g.cle])).toBe('appliquee');
      };
      const poser = (faces: readonly number[]) => {
        for (const face of faces) {
          const cascade = banc.getState().pendingCascade!;
          const etape = cascade.participants[cascade.cursor];
          expect(etape.actorId, 'le porteur du brouillon').toBe(banc.getState().creation!.porteur);
          expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetImposerLeResultat', ['cascadeTirage', face, etape.id])).toBe('appliquee');
          expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetValider', ['cascade'])).toBe('appliquee');
        }
        expect(banc.getState().pendingCascade).toBeNull();
      };
      const brouillon = () => banc.getState().creation!.brouillon;
      const faces = Array.from({ length: 20 }, (_, i) => (i % 10) + 1);
      jouer((g) => g.geste === 'espece' && g.args[0] === 'humains-reiklander');
      jouer((g) => g.geste === 'tirerLaCarriere');
      poser([31]);
      jouer((g) => g.geste === 'tirerLesCaracteristiques');
      poser(faces);
      expect(brouillon().charFaces).toEqual(faces);
      expect(charRollPairs(brouillon())[0]).toEqual([1, 2]);
      jouer((g) => g.geste === 'relancerLesCaracteristiques');
      expect([brouillon().charRerolls, brouillon().charFaces]).toEqual([1, []]);
      poser([...faces].reverse());
      expect(brouillon().charFaces).toEqual([...faces].reverse());
    } finally {
      resetDesFixes();
    }
  });

  it('sous « Dés fixés », le siège qui crée pose le d100 du signe et le d10 de son sous-tirage, puis l’ascendant et chaque demeure céleste (ADE II 03 l.36, l.63, l.496, l.514)', () => {
    setDesFixes(true);
    try {
      const banc = ouvrirLeBanc();
      banc.setState({ net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'ouvrirLaCreation', [{ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe }])).toBe('appliquee');
      const jouer = (nom: GesteDuBrouillon['geste']) => {
        const g = gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((x) => x.refus === null && x.geste.geste === nom)!;
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', g.cle])).toBe('appliquee');
      };
      const poser = (jets: readonly number[]) => {
        for (const jet of jets) {
          const cascade = banc.getState().pendingCascade!;
          const etape = cascade.participants[cascade.cursor];
          expect(etape.actorId, 'le porteur du brouillon').toBe(banc.getState().creation!.porteur);
          expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetImposerLeResultat', ['cascadeTirage', jet, etape.id])).toBe('appliquee');
          expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetValider', ['cascade'])).toBe('appliquee');
        }
        expect(banc.getState().pendingCascade).toBeNull();
      };
      const cat = banc.getState().catalogue;
      const brouillon = () => banc.getState().creation!.brouillon;
      const creation = banc.getState().creation!;
      banc.setState({ creation: { ...creation, brouillon: brouillonAuxJets(creation.brouillon, 'chars', cat) } });
      jouer('tirerLeSigne');
      poser([100, 10]);
      expect([brouillon().star, brouillon().starRoll, brouillon().starRollValue]).toEqual([signeAuJet(100, 10, cat), signeAuJet(100, 10, cat), 100]);
      jouer('tirerLAstrologie');
      const demeures = collectionDuCatalogue('celestialHouses', cat);
      const jets = demeures.map((_h, i) => 20 * i + 1);
      poser([100, ...jets]);
      expect(brouillon().ascendant, 'la rangée imprimée, sans sous-tirage').toBe(rangeeDuSigneAuJet(100, cat));
      expect(brouillon().dwellings).toEqual(demeures.map((h, i) => ({ house: h.id, sign: rangeeDuSigneAuJet(jets[i]!, cat) })));
      expect(brouillon().star, 'le signe astral reste le sien').toBe(signeAuJet(100, 10, cat));
    } finally {
      resetDesFixes();
    }
  });

  it('l’entrée refusée, groupe plein, l’ouverture est refusée et dite, sans brouillon tiré', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ tailleDuGroupe: banc.getState().party.length });
    const suite = banc.getState().suiteDesBrouillons;
    const journal = capterLeJournal(banc);
    banc.getState().ouvrirLaCreation({ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe });
    expect([journal, banc.getState().refus?.raison, banc.getState().creation, banc.getState().suiteDesBrouillons]).toEqual([[], { motif: 'partyFull', max: 0 }, null, suite]);
  });

  /** L'hôte et l'invité (1), chacun son héros au groupe : `h0`, `h1`. */
  const aDeuxHeros = () => {
    const banc = ouvrirLeBanc();
    aDeux(banc);
    for (const [siege, id] of [[0, 'h0'], [1, 'h1']] as const) expect(appliquerLIntentionDUnSiege(banc.getState, siege, 'recruterLeHeros', [engage(id)])).toBe('appliquee');
    return banc;
  };

  it('ouverte par l’invité sur son héros au brouillon qu’il envoie, elle le porte ; engagée, le héros change en place : id, rang, siège (#6079)', () => {
    const banc = aDeuxHeros();
    const depart = brouillonComplet('Réédité');
    const { rangs, ownership } = banc.getState().net;
    const { rang } = banc.getState().suiteDesBrouillons;
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'ouvrirLaCreation', [{ idDeLEntree: 'h1', heroId: 'h1' }, depart])).toBe('appliquee');
    const c = banc.getState().creation!;
    expect([c.brouillon, c.entree, banc.getState().net.ownership[c.porteur], banc.getState().suiteDesBrouillons.rang]).toEqual([depart, { idDeLEntree: 'h1', heroId: 'h1' }, 1, rang + 1]);
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'fenetreValider', ['creation'])).toBe('appliquee');
    const s = banc.getState();
    expect([s.creation, s.party.map((h) => `${h.id}:${h.label}`), s.net.rangs, s.net.ownership]).toEqual([null, ['h0:Héros h0', 'h1:Réédité'], rangs, ownership]);
  });

  it('sur le héros d’un autre siège, un héros absent, ou en partie, l’ouverture est refusée et dite (#6079)', () => {
    const banc = aDeuxHeros();
    const refus = (heroId: string) => {
      banc.setState({ refus: null });
      banc.getState().ouvrirLaCreation({ idDeLEntree: rosterDeTest('session')(GENRE_DU_HEROS), heroId }, brouillonComplet());
      expect(banc.getState().creation).toBeNull();
      return banc.getState().refus?.raison;
    };
    expect(refus('h1')).toEqual({ motif: 'heroOfAnotherSeat' });
    expect(refus('parti')).toEqual({ motif: 'herosAbsentDuGroupe' });
    banc.getState().lancerLaScene(testScene());
    expect(refus('h0')).toEqual({ motif: 'editionEnPartie' });
  });

  it('la partie lancée pendant l’édition, l’engagement est refusé et dit, le héros intact (#6079)', () => {
    const banc = aDeuxHeros();
    banc.getState().ouvrirLaCreation({ idDeLEntree: rosterDeTest('session')(GENRE_DU_HEROS), heroId: 'h0' }, brouillonComplet('Réédité'));
    banc.getState().lancerLaScene(testScene());
    const [avant] = banc.getState().party;
    banc.getState().fenetreValider('creation');
    expect([banc.getState().refus?.raison, banc.getState().party[0]]).toEqual([{ motif: 'editionEnPartie' }, avant]);
    banc.getState().fenetreFermer('creation');
    expect(banc.getState().creation, 'elle s’abandonne').toBeNull();
  });

  it('un geste ouvert d’une page au-delà de la première qui refuse est refusé par la fenêtre, le brouillon intact', () => {
    const banc = ouverteAuSiege(0);
    const { brouillon } = banc.getState().creation!;
    const cat = banc.getState().catalogue;
    const pages = pagesDeCreation(brouillon, cat);
    const bloquante = pages.findIndex((p) => refusDeLaPage(brouillon, p, cat) !== null);
    const [au_dela] = pages.slice(bloquante + 1).filter((p) => p !== 'presentation').flatMap((p) => rubriquesDeLaPage(brouillon, p, undefined, cat))
      .flatMap((r): { geste: GesteDuBrouillon; refus: RaisonDuRefus | null }[] => (r.genre === 'geste' ? [r] : r.genre === 'choix' ? r.options : [])).filter((o) => o.refus === null);
    expect(au_dela, 'témoin : un geste ouvert à l’écran d’une page au-delà').toBeDefined();
    const cle = cleDuGesteDeCreation(au_dela.geste);
    const refus = refusDuChoix(banc.getState(), 'creation', 'jouer', cle);
    expect(refus, 'témoin : la fenêtre ne l’ouvre pas').not.toBeNull();
    const journal = capterLeJournal(banc);
    appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', cle]);
    expect([journal, banc.getState().refus?.raison, banc.getState().creation!.brouillon], 'refusé et dit, le brouillon intact').toEqual([[], refus, brouillon]);
  });

  it('le siège qui crée parti, son porteur revient à l’hôte, qui tient la création', () => {
    const banc = ouverteAuSiege(1);
    expect(creationDuSiege(banc.getState()), 'témoin : celle de l’invité').toBeNull();
    banc.getState().poserLeReseau(fermerLeSiege(banc.getState().net, 1));
    expect(creationDuSiege(banc.getState())).toEqual(banc.getState().creation);
  });

  it('un autre siège ne joue, n’engage ni n’abandonne la création', () => {
    const banc = ouverteAuSiege(1);
    const c = banc.getState().creation!;
    const offert = premierOuvert(banc);
    for (const [action, args] of [['fenetreChoisir', ['creation', 'jouer', offert.cle]], ['fenetreChoisir', ['creation', 'renommer', 'Usurpé']], ['fenetreValider', ['creation']], ['fenetreFermer', ['creation']]] as const) {
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, action, args), `${action} par l’hôte`).toBe('refusee');
    }
    expect(banc.getState().creation, 'intacte').toEqual(c);
  });

  it('engagée par le siège qui crée, le héros entre au groupe à ce siège et la création se retire', () => {
    const banc = ouverteAuSiege(1);
    const { porteur } = banc.getState().creation!;
    banc.setState({ creation: { ...banc.getState().creation!, brouillon: brouillonComplet() } });
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'fenetreValider', ['creation'])).toBe('appliquee');
    const [heros] = banc.getState().party;
    expect([banc.getState().creation, porteur in banc.getState().net.ownership, banc.getState().net.ownership[heros.id]]).toEqual([null, false, 1]);
  });

  it('abandonnée par le siège qui crée, elle se retire', () => {
    const banc = ouverteAuSiege(1);
    const { porteur } = banc.getState().creation!;
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'fenetreFermer', ['creation'])).toBe('appliquee');
    expect([banc.getState().creation, porteur in banc.getState().net.ownership]).toEqual([null, false]);
  });

  it('sauvegardée puis rechargée, la création en cours revient intacte', () => {
    const banc = ouverteAuSiege(0);
    banc.getState().fenetreChoisir('creation', 'jouer', premierOuvert(banc).cle);
    const c = banc.getState().creation;
    expect(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(banc.getState(), '2026-12-05T00:00:00.000Z'))), banc.getState().catalogue).etat.creation).toEqual(c);
  });
});
