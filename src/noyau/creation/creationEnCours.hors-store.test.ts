/**
 * La création en cours dans la partie (#6048) : un slot de `Jeu`, ouvert par `ouvrirLaCreation` au siège qui ouvre
 * (`net.ownership[porteur]`), joué par sa fenêtre (`fenetreChoisir('creation', 'jouer', cle)`), engagé par sa validation,
 * abandonné par sa sortie ; seul le siège de son porteur la joue, et elle traverse la sauvegarde.
 */
import { describe, it, expect } from 'vitest';
import {
  capterLesEntrees,
  catalogueDuBanc,
  ouvrirLeBanc,
  type Banc,
} from '../banc.testkit';
import { initialNet } from '../etat';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { refusDuChoix } from '../choixDeFenetre';
import { chargerLaSave, snapshotSave } from '../persistance/save';
import { apresLeGeste, type GesteDuBrouillon } from './pagesDeLaCreation';
import {
  brouillonDeLaPartie,
  cleDuGesteDeCreation,
  gestesOfferts,
  pagesDeCreation,
  porteurDuBrouillon,
  refusDeLaPage,
  rubriquesDeLaPage,
} from './vueDeLaCreation';
import { creationDuSiege } from './creationEnCours';
import { fermerLeSiege } from '../sieges';
import { brouillonComplet, engage } from './engagement.testkit';
import { testScene } from '../../scenes/scene.testkit';
import { GENRE_DU_HEROS } from '../../lib/idDeHerosDuRoster';
import { idsDeTest, rosterDeTest } from '../../engine/idsDeTest.testkit';
import { avecLeNom, brouillonAuxJets } from './remplir.testkit';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { draineCascade } from '../cascade.testkit';
import { resetDesFixes, setDesFixes } from '../../engine/fixedDie';
import { tableTotale } from '../../lib/tableTotale';
import { findTableEntry } from '../../engine/tables';
import { randomSpeciesTable, rangeeDuSigneAuJet, signeAuJet } from '../../engine/creation';
import { buildHero, refusDesJets, withSexe } from './choixDuBrouillon';
import { carrieresOffertes, especesOffertes, withCareer, withSpecies, type CreatorDraft } from './tiragesDuBrouillon';
import { charRollPairs, desDesDotations, draftStatus, draftWealth, ilManqueUnDe, speciesTalentRandomDrawn, tiragesDeTalentAFaire } from './brouillon';
import { engagement } from './engagement';
import { rosterExport, rosterImport } from '../persistance/roster';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Condition } from '../../engine/flowCore';
import { emptyNarratif } from '../monde/campaignNarratif';
import type { Origine } from '../../data/schemas/defs-scenes/narratif';
import type { Sexe } from '../../data/schemas/grammaire/valeurs/apparence';
import { gainDeStatut } from '../../engine/money';
import { catalogueAvecDotations, CARRIERE_FIXTURE } from '../../data/schemas/catalogue/dotationsDeTest.testkit';
import { capterLeJournal } from '../../hote/journal.testkit';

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

  it('sous « Dés fixés », le siège qui crée pose le jet de carrière, les deux de plus, puis le second lancer : chaque rangée s’inscrit au brouillon (LDB 05 l.210-212 ; AA 10 l.5-9)', () => {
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

  it('sous « Dés fixés », le siège qui crée pose les vingt d10 des dix 2d10, puis la relance les fait retomber (LDB 06 l.21, l.25)', () => {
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

  it('sous « Dés fixés », le siège qui crée pose le d100 du signe et le d10 de son sous-tirage, puis l’ascendant et chaque demeure céleste (ADE II 18 l.9, l.36, ADE II 20 l.90, l.108)', () => {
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

  for (const [edition, regles, poses, attendus, dernier] of [
    // LDB 06 l.198-215 : 35 Doué en calcul, 2 Affable (d'espèce), 98 Vivacité, 76 Sens aiguisé, à utilisation au choix (LDB 10 l.17).
    ['4e', {}, [[35, 35, 76], [2], [98]], [[35], [35, 2, 98], [76]], { ref: { id: 'sens-aiguise' }, acquis: false }],
    // CRB 006 l.31-54 : 35 Linguistique, 71 Vivacité, 4 Ambidextre, 1 Sens aiguisé (Vue).
    ['5e', { 'creation-5e': true }, [[35, 35, 35, 71, 4, 1]], [[35], [35, 35, 71], [4], [1]], { ref: { id: 'sens-aiguise', spec: 'vue' }, acquis: true }],
  ] as const) {
    it(`${edition} : sous « Dés fixés », le siège qui crée pose le d100 de chaque Talent d’espèce, et la relance d’un doublon, ${edition === '4e' ? 'offerte (LDB 06 l.168)' : 'enchaînée (CRB 006 l.29)'}`, () => {
      setDesFixes(true);
      try {
        const banc = ouvrirLeBanc({ catalogue: catalogueDeTest({ ...livreDe(catalogueDuBanc()), regles }) });
        banc.setState({ net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'ouvrirLaCreation', [{ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe }])).toBe('appliquee');
        const cat = banc.getState().catalogue;
        const creation = banc.getState().creation!;
        const pret = brouillonAuxJets(withCareer(withSpecies(creation.brouillon, 'humains-reiklander'), 'soldat'), 'skills', cat);
        banc.setState({ creation: { ...creation, brouillon: structuredClone({ ...pret, jetsDesTalents: {}, randomSpecPicks: {} }) } });
        const brouillon = () => banc.getState().creation!.brouillon;
        const aTirer = tiragesDeTalentAFaire(brouillon(), cat).map((x) => x.adresse);
        const offerts = (nom: GesteDuBrouillon['geste']) => gestesOfferts(brouillon(), cat).filter((x) => x.refus === null && x.geste.geste === nom);
        const journal = capterLesEntrees(banc);
        poses.forEach((jets, k) => {
          const nom = k === 0 ? 'tirerLesTalents' : 'relancerLeTalent';
          const [g, ...autres] = offerts(nom);
          expect([autres, offerts('tirerLaSpecialisation')]).toEqual([[], []]);
          expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', g!.cle])).toBe('appliquee');
          for (const jet of jets) {
            const cascade = banc.getState().pendingCascade!;
            const etape = cascade.participants[cascade.cursor];
            expect([etape.kind, etape.actorId]).toEqual(['tirageDeTalent', creation.porteur]);
            expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetImposerLeResultat', ['cascadeTirage', jet, etape.id])).toBe('appliquee');
            expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetValider', ['cascade'])).toBe('appliquee');
          }
          expect(banc.getState().pendingCascade).toBeNull();
        });
        expect(brouillon().jetsDesTalents).toEqual(tableTotale(aTirer, (_a, i) => attendus[i]));
        expect([offerts('tirerLesTalents'), offerts('relancerLeTalent'), offerts('tirerLaSpecialisation')]).toEqual([[], [], []]);
        expect(journal.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'talentTire' ? [e.detail.jet] : []))).toEqual(poses.flat());
        expect(speciesTalentRandomDrawn(brouillon(), cat).slice(-1)[0]).toMatchObject(dernier);
        if (edition === '5e') expect(journal[journal.length - 1], 'le journal dit la spécialisation que fixe la rangée').toMatchObject({ cible: { id: dernier.ref.id }, detail: { nature: 'talentTire', jet: 1, spec: 'vue' } });
      } finally {
        resetDesFixes();
      }
    });
  }

  it('sous « Dés fixés », le siège qui crée pose chaque d10 de la bourse et le dé de la dotation, puis, la carrière changée, les seuls qui manquent (LDB 06 l.236, l.258-264)', () => {
    setDesFixes(true);
    try {
      const banc = ouvrirLeBanc();
      banc.setState({ net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'ouvrirLaCreation', [{ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe }])).toBe('appliquee');
      const cat = banc.getState().catalogue;
      const creation = banc.getState().creation!;
      const brouillon = () => banc.getState().creation!.brouillon;
      const offerts = () => gestesOfferts(brouillon(), cat).filter((x) => x.geste.geste === 'tirerLaBourse');
      const tirer = (carriere: string, poses: readonly (readonly [string, number])[]) => {
        const { facesDeLaBourse } = brouillon();
        banc.setState({ creation: { ...creation, brouillon: structuredClone({ ...brouillonAuxJets(withCareer(withSpecies(creation.brouillon, 'humains-reiklander'), carriere), 'skills', cat), facesDeLaBourse }) } });
        const [g, ...autres] = offerts();
        expect([autres, g!.refus]).toEqual([[], null]);
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', g!.cle])).toBe('appliquee');
        for (const [genre, jet] of poses) {
          const cascade = banc.getState().pendingCascade!;
          const etape = cascade.participants[cascade.cursor];
          expect([etape.kind, etape.actorId]).toEqual([genre, creation.porteur]);
          expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetImposerLeResultat', ['cascadeTirage', jet, etape.id])).toBe('appliquee');
          expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetValider', ['cascade'])).toBe('appliquee');
        }
        expect([banc.getState().pendingCascade, offerts()]).toEqual([null, []]);
      };
      tirer('soldat', [['jetDeBourse', 7]]);
      expect(draftWealth(brouillon(), 1, cat)!.faces).toEqual([7]);
      tirer('duelliste', [['jetDeBourse', 2], ['jetDeBourse', 10], ['jetDeDotation', 6]]);
      expect(draftWealth(brouillon(), 1, cat)).toEqual({ faces: [7, 2, 10], montant: { gold: 0, silver: 19, brass: 0 } });
      expect(brouillon().jetsDesDotations).toEqual({ [desDesDotations(brouillon(), cat)[0]!.adresse]: 6 });
      const objets = buildHero(brouillon(), idsDeTest, 'h', cat).items ?? [];
      expect(objets.filter((it) => it.trappingId === 'bandages')).toHaveLength(6);
      tirer('noble', [['jetDeDotation', 23]]);
      expect(buildHero(brouillon(), idsDeTest, 'h', cat).items?.find((it) => it.trappingId === 'bijoux')?.valeurDeMarche).toEqual({ gold: 23, silver: 0, brass: 0 });
    } finally {
      resetDesFixes();
    }
  });

  /** La création ouverte au siège 0 sur l'espèce `espece` au sexe `sexe`, menée jusqu'aux Possessions ; `tirer` joue le geste
   *  offert et pose les dés de `poses`, chacun à son étape de genre `genre`. */
  const aLIdentite = (espece: string, sexe: Sexe, catalogue = catalogueDuBanc()) => {
    const banc = ouvrirLeBanc({ catalogue });
    banc.setState({ net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
    expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'ouvrirLaCreation', [{ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe }])).toBe('appliquee');
    const cat = banc.getState().catalogue;
    const creation = banc.getState().creation!;
    const pret = brouillonAuxJets(withSexe(withSpecies(creation.brouillon, espece), sexe), 'trappings', cat);
    banc.setState({ creation: { ...creation, brouillon: structuredClone(pret) } });
    const brouillon = () => banc.getState().creation!.brouillon;
    const offerts = (nom: GesteDuBrouillon['geste']) => gestesOfferts(brouillon(), cat).filter((x) => x.refus === null && x.geste.geste === nom);
    const tirer = (offert: { cle: string }, genre: string, poses: readonly (readonly [de: string, jet: number])[], entreLesDes: (banc: Banc, rang: number) => void = () => undefined) => {
      const labels: (string | undefined)[] = [];
      expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', offert.cle])).toBe('appliquee');
      for (const [rang, [de, jet]] of poses.entries()) {
        entreLesDes(banc, rang);
        const cascade = banc.getState().pendingCascade!;
        const etape = cascade.participants[cascade.cursor];
        expect([etape.kind, etape.actorId, `${etape.de!.spec.n}d${etape.de!.spec.sides}`]).toEqual([genre, creation.porteur, de]);
        labels.push(etape.label);
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetImposerLeResultat', ['cascadeTirage', jet, etape.id])).toBe('appliquee');
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetValider', ['cascade'])).toBe('appliquee');
      }
      expect(banc.getState().pendingCascade).toBeNull();
      return labels;
    };
    return { cat, brouillon, offerts, tirer };
  };

  for (const [espece, race, sexe, cas] of [
    ['humains-reiklander', 'humain', 'F', 'prénom et nom'],
    ['nains', 'nain', 'F', 'prénom, parent, suffixe et nom de clan'],
    ['hauts-elfes', 'haut-elfe', 'M', 'trois composantes de prénom et épithète'],
    ['gnomes', 'gnome', 'M', 'prénom et clan'],
    ['ogres', 'ogre', 'F', 'racine et terminaison'],
  ] as const) {
    it(`sous « Dés fixés », le siège qui crée pose chaque dé du nom, ${race} : ${cas} ; le geste relance un nom neuf (LDB 06 l.305-363 ; NADJ 51 l.55-72 ; ADE II 08 l.224-281)`, () => {
      setDesFixes(true);
      try {
        const { cat, brouillon, offerts, tirer } = aLIdentite(espece, sexe);
        const { maleFirstNames: m, femaleFirstNames: f, lastNames, lastNameSuffixes, firstNamePrefixes, firstNameMiddles, firstNameSuffixes, clanNames = [] } = entreeDe('races', race, cat)!;
        const prenoms = sexe === 'F' ? f : m;
        const parents = [...m, ...f].filter((p) => !p.includes(' '));
        const suffixes = lastNameSuffixes?.[sexe];
        const medianes = firstNameMiddles && [...firstNameMiddles, ...firstNameMiddles.map(() => '')];
        const reservoirs = medianes ? [firstNamePrefixes!, medianes, firstNameSuffixes!, lastNames] : firstNamePrefixes ? [firstNamePrefixes, firstNameSuffixes!] : suffixes ? [prenoms, parents, suffixes, clanNames] : [prenoms, lastNames];
        const nomDe = (rangs: readonly number[]) => {
          const [a, b, c = '', clan] = rangs.map((r, i) => reservoirs[i]![r - 1]!);
          return medianes ? `${a}${b}${c} ${clan}` : firstNamePrefixes ? `${a}${b}` : `${a} ${b}${c}${clan ? ` ${clan}` : ''}`;
        };
        for (const rangs of [reservoirs.map(({ length }) => length), reservoirs.map((_, i) => (i === 1 ? 5 : 2))]) {
          const labels = tirer(offerts('tirerUnNom')[0]!, 'jetDuNom', rangs.map((rang, i) => [`1d${reservoirs[i]!.length}`, rang]));
          expect(labels).toEqual(rangs.map((_, i) => `Nom, tirage ${i + 1} sur ${rangs.length}`));
          expect([brouillon().label, brouillon().jetsDuNom]).toEqual([nomDe(rangs), { race, rangs }]);
        }
      } finally {
        resetDesFixes();
      }
    });
  }

  it('le nom d’emprunt se tire à la banque qu’il désigne : l’ogre au nom humain (ADE II 08 l.226)', () => {
    setDesFixes(true);
    try {
      const { cat, brouillon, offerts, tirer } = aLIdentite('ogres', 'M');
      const { maleFirstNames, lastNames } = entreeDe('races', 'humain', cat)!;
      const [, emprunt, ...autres] = offerts('tirerUnNom');
      expect([emprunt!.geste.args, autres]).toEqual([[true], []]);
      tirer(emprunt!, 'jetDuNom', [[`1d${maleFirstNames.length}`, 3], [`1d${lastNames.length}`, 4]]);
      expect([brouillon().label, brouillon().jetsDuNom?.race]).toEqual([`${maleFirstNames[2]} ${lastNames[3]}`, 'humain']);
    } finally {
      resetDesFixes();
    }
  });

  it('un réservoir d’un seul élément et un trait sans dé se lisent sans étape : seuls le parent, entre un prénom et un suffixe uniques, puis la taille, les yeux et les cheveux se posent', () => {
    setDesFixes(true);
    try {
      const livre = livreDe(catalogueDuBanc());
      const { brouillon, offerts, tirer } = aLIdentite('humains-reiklander', 'M', catalogueDeTest({ ...livre, 'races.json': livre['races.json']!.map((r) => (r.id === 'humain'
        ? { ...r, maleFirstNames: ['Armand'], femaleFirstNames: ['Berta', 'Clothilde'], lastNames: [], lastNameSuffixes: { M: ['sson'], F: ['sdottir'] }, age: { ...r.age, dice: { n: 0, sides: 10, plus: 33 } } } : r)) }));
      expect(tirer(offerts('tirerUnNom')[0]!, 'jetDuNom', [['1d3', 2]])).toEqual(['Nom, tirage 2 sur 3']);
      expect([brouillon().label, brouillon().jetsDuNom!.rangs]).toEqual(['Armand Bertasson', [1, 2, 1]]);
      expect(tirer(offerts('tirerLePhysique')[0]!, 'jetDuPhysique', [['5d10', 30], ['2d10', 20], ['2d10', 2]])).toEqual(['Taille', 'Yeux', 'Cheveux']);
      expect([brouillon().age, brouillon().jetsDuPhysique]).toEqual([33, { age: 0, height: 30, yeux: [20], cheveux: 2 }]);
    } finally {
      resetDesFixes();
    }
  });

  it('sous « Dés fixés », le siège qui crée pose un dé par jet du physique : l’elfe, deux jets des yeux, l’humain un seul (LDB 06 l.385-452)', () => {
    setDesFixes(true);
    try {
      const elfe = aLIdentite('hauts-elfes', 'F');
      expect(elfe.tirer(elfe.offerts('tirerLePhysique')[0]!, 'jetDuPhysique', [['10d10', 42], ['2d10', 13], ['2d10', 2], ['2d10', 20], ['2d10', 11]]))
        .toEqual(['Âge', 'Taille', 'Yeux', 'Yeux', 'Cheveux']);
      const couleur = (tableau: 'yeux' | 'cheveux', race: string, jet: number) => ({ id: findTableEntry(entreeDe('races', race, elfe.cat)![tableau].entries, jet).id, colonne: race });
      expect(elfe.brouillon()).toMatchObject({
        age: 72, height: 193, yeux: [couleur('yeux', 'haut-elfe', 2), couleur('yeux', 'haut-elfe', 20)], cheveux: couleur('cheveux', 'haut-elfe', 11),
        jetsDuPhysique: { age: 42, height: 13, yeux: [2, 20], cheveux: 11 },
      });
      expect(elfe.offerts('tirerLePhysique')).toEqual([]);
      const humain = aLIdentite('humains-reiklander', 'M');
      humain.tirer(humain.offerts('tirerLePhysique')[0]!, 'jetDuPhysique', [['1d10', 9], ['5d10', 30], ['2d10', 20], ['2d10', 2]]);
      expect(humain.brouillon()).toMatchObject({ age: 24, height: 175, yeux: [couleur('yeux', 'humain', 20)], cheveux: couleur('cheveux', 'humain', 2) });
    } finally {
      resetDesFixes();
    }
  });

  describe('le dé en plus de la taille des humains (LDB 06 l.408)', () => {
    const REGLE = 'creation-taille-au-de-en-plus';
    const sous = (regles: Record<string, boolean>, coeur?: '5e') => catalogueDeTest({ ...livreDe(catalogueDuBanc()), regles, ...(coeur && { coeur }) });
    const allume = sous({ [REGLE]: true });
    const autour = (taille: readonly (readonly [string, number])[], espece: string) => [[espece === 'gors' ? '2d10' : '1d10', 9], ...taille, ['2d10', 20], ['2d10', 2]] as const;
    const faces = (l: readonly number[]) => l.map((f) => ['1d10', f] as const);
    /** Le physique tiré de l'espèce `espece` sous `cat`, sa taille aux dés posés `taille`. */
    const physique = (cat: typeof allume, taille: readonly (readonly [string, number])[], espece = 'humains-reiklander', entre?: (banc: Banc, rang: number) => void) => {
      const c = aLIdentite(espece, 'M', cat);
      setDesFixes(true);
      try {
        c.tirer(c.offerts('tirerLePhysique')[0]!, 'jetDuPhysique', autour(taille, espece), entre);
      } finally {
        resetDesFixes();
      }
      return c.brouillon();
    };

    it.each([
      ['aucun 10 : cinq dés', [1, 2, 3, 4, 5], 160],
      ['un 10 : un dé de plus, après le cinquième', [1, 10, 3, 4, 5, 7], 175],
      ['deux 10 : un seul dé de plus, que son 10 ne relance pas', [10, 2, 3, 4, 10, 10], 184],
    ] as const)('active, chaque dé se pose, %s ; le brouillon garde chaque face et reste lisible, règle éteinte ensuite', (_cas, tombes, cm) => {
      const d = physique(allume, faces(tombes));
      expect([d.height, d.jetsDuPhysique]).toEqual([cm, { age: 9, height: tombes, yeux: [20], cheveux: 2 }]);
      expect([refusDesJets(d, allume), refusDesJets(d, catalogueDuBanc())]).toEqual([null, null]);
      expect(buildHero(d, idsDeTest, 'h', allume).details?.height).toBe(cm);
      expect(rubriquesDeLaPage(d, 'details', undefined, allume)).toContainEqual(expect.objectContaining({ id: 'taille', donnee: { genre: 'taille', cm, jet: { de: { n: 5, sides: 10, plus: 145 }, n: tombes } } }));
    });

    it('éteinte, un seul jet, que la règle allumée ensuite laisse lisible', () => {
      const d = physique(catalogueDuBanc(), [['5d10', 30]]);
      expect([d.height, d.jetsDuPhysique!.height, refusDesJets(d, allume)]).toEqual([175, 30, null]);
    });

    it('un changement de règle entre deux dés ne change pas les dés du geste commencé', () => {
      const vers = (catalogue: typeof allume) => (banc: Banc, rang: number) => { if (rang === 1) banc.setState({ catalogue }); };
      expect(physique(allume, faces([1, 10, 3, 4, 5, 7]), undefined, vers(catalogueDuBanc())).height).toBe(175);
      expect(physique(catalogueDuBanc(), [['5d10', 30]], undefined, vers(allume)).height).toBe(175);
    });

    it('l’homme-bête, aux mêmes dés, ne la porte pas ; la création du livre de base 5e ne tire pas la taille (CRB 006 l.21)', () => {
      expect(physique(sous({ [REGLE]: true, 'creation-peuples-du-bestiaire': true }), [['5d10', 30]], 'gors').height).toBe(175);
      const cinquieme = aLIdentite('humains-reiklander', 'M', sous({ [REGLE]: true, 'creation-5e': true }));
      expect([cinquieme.brouillon().procedure, cinquieme.offerts('tirerLePhysique')]).toEqual(['5e', []]);
    });

    it('un jet de trop, ou un dé en plus qu’aucun 10 n’appelle, se refuse', () => {
      const d = physique(allume, faces([1, 10, 3, 4, 5, 7]));
      const avec = (height: number[]) => refusDesJets({ ...d, jetsDuPhysique: { ...d.jetsDuPhysique, height } }, allume);
      expect([avec([1, 10, 3, 4, 5, 7, 2]), avec([1, 2, 3, 4, 5, 7]), avec([1, 11, 3, 4, 5])]).toEqual(Array.from({ length: 3 }, () => ({ motif: 'personnageIllisible' })));
    });
  });

  for (const [cas, regles, carriere, geste] of [
    ['choisit une branche à dés', {}, CARRIERE_FIXTURE, 'dotation'],
    ['retient une dotation à dés du niveau suivant', { 'creation-5e': true, 'carrieres-crb': true }, 'colporteur-5e', 'dotationDuNiveauSuivant'],
  ] as const) {
    it(`sous « Dés fixés », la bourse tombée, le siège qui crée ${cas} : la fenêtre de son dé s’ouvre, son total s’écrit et la bourse garde ses faces (LDB 06 l.236)`, () => {
      setDesFixes(true);
      try {
        const des = { roll: { n: 1, sides: 10 } };
        const base = catalogueDeTest({ ...livreDe(catalogueDuBanc()), regles });
        const banc = ouvrirLeBanc({ catalogue: geste === 'dotation'
          ? catalogueAvecDotations(base, CARRIERE_FIXTURE, { classe: [], niveau: [{ pick: 1, of: [{ id: 'arc' }, { id: 'fleche', count: des }] }] })
          : base });
        banc.setState({ net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'ouvrirLaCreation', [{ ...ENTREE, compagnie: banc.getState().compagnieDuGroupe }])).toBe('appliquee');
        const cat = banc.getState().catalogue;
        const creation = banc.getState().creation!;
        const brouillon = () => banc.getState().creation!.brouillon;
        const pret = { ...brouillonAuxJets({ ...withCareer(withSpecies(creation.brouillon, 'humains-reiklander'), carriere), careerRolls: [{ roll: 1, id: carriere }] }, 'skills', cat), dotationsDuNiveauSuivant: [], trappingChoices: {} };
        const communes = Object.fromEntries(desDesDotations(pret, cat).map(({ adresse }) => [adresse, 5]));
        const { tier, standing } = draftStatus(pret, 1, cat);
        const facesDeLaBourse = Array.from({ length: gainDeStatut(tier, standing).de.n }, () => 4);
        expect(facesDeLaBourse).not.toEqual([]);
        banc.setState({ creation: { ...creation, brouillon: structuredClone({ ...pret, facesDeLaBourse, jetsDesDotations: communes }) } });
        const aDe = (g: GesteDuBrouillon) => desDesDotations(apresLeGeste(brouillon(), g, cat), cat).length > desDesDotations(brouillon(), cat).length;
        const g = gestesOfferts(brouillon(), cat).find((x) => x.refus === null && x.geste.geste === geste && aDe(x.geste))!;
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', g.cle])).toBe('appliquee');
        const cascade = banc.getState().pendingCascade!;
        expect(cascade.participants.map((e) => [e.kind, e.actorId])).toEqual([['jetDeDotation', creation.porteur]]);
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetImposerLeResultat', ['cascadeTirage', 9, cascade.participants[0].id])).toBe('appliquee');
        expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetValider', ['cascade'])).toBe('appliquee');
        expect([banc.getState().pendingCascade, brouillon().facesDeLaBourse, ilManqueUnDe(brouillon(), 1, cat)]).toEqual([null, facesDeLaBourse, false]);
        const neuves = desDesDotations(brouillon(), cat).map(({ adresse }) => adresse).filter((a) => communes[a] === undefined);
        expect(neuves.map((a) => brouillon().jetsDesDotations![a])).toEqual([9]);
      } finally {
        resetDesFixes();
      }
    });
  }

  it('l’entrée refusée, groupe plein, l’ouverture est refusée et dite, sans brouillon tiré', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ tailleDuGroupe: banc.getState().party.length });
    const suite = banc.getState().suiteDesBrouillons;
    const journal = capterLeJournal(banc);
    banc.getState().ouvrirLaCreation({ idDeLEntree: rosterDeTest('session')(GENRE_DU_HEROS) });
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

  it('un brouillon venu de dehors dont un jet sort de son dé se refuse à l’import, au recrutement, au remplacement et à l’ouverture, sans lever (#6048)', () => {
    const banc = aDeuxHeros();
    const cat = banc.getState().catalogue;
    const sain = avecLeNom(brouillonAuxJets(withCareer(withSpecies(brouillonComplet(), 'humains-reiklander'), 'duelliste'), 'presentation', cat), cat);
    const adresse = Object.keys(sain.jetsDesTalents)[0]!;
    const illisible = { motif: 'personnageIllisible' };
    const entree = { idDeLEntree: 'h0', heroId: 'h0' };
    const roster = rosterDeTest('roster');
    const importer = (draft: CreatorDraft) => rosterImport(rosterExport({ ...engagement(sain, roster, roster(GENRE_DU_HEROS), cat), draft }), cat).error;
    expect(importer(sain), 'témoin').toBeUndefined();
    for (const jet of [999, -5]) {
      for (const brouillon of [{ ...sain, jetsDesTalents: { ...sain.jetsDesTalents, [adresse]: [jet] } }, { ...sain, facesDeLaBourse: [jet, 1, 1] }, { ...sain, jetsDuNom: { ...sain.jetsDuNom!, rangs: [1, jet * 1000] } }]) {
        const { party } = banc.getState();
        const refus = (action: string, args: unknown[]) => {
          banc.setState({ refus: null });
          appliquerLIntentionDUnSiege(banc.getState, 0, action as never, args as never);
          expect([banc.getState().party, banc.getState().creation], action).toEqual([party, null]);
          return banc.getState().refus?.raison;
        };
        expect(importer(brouillon)).toEqual(illisible);
        expect(refus('recruterLeHeros', [{ brouillon, id: 'h2' }])).toEqual(illisible);
        expect(refus('remplacerLeHeros', ['h0', { brouillon, id: 'h0' }])).toEqual(illisible);
        expect(refus('ouvrirLaCreation', [entree, brouillon])).toEqual(illisible);
      }
    }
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
    const atteignables = new Set(gestesOfferts(brouillon, cat).map((g) => g.cle));
    const [au_dela] = pages.slice(bloquante + 1).filter((p) => p !== 'presentation').flatMap((p) => rubriquesDeLaPage(brouillon, p, undefined, cat))
      .flatMap((r): { geste: GesteDuBrouillon; refus: RaisonDuRefus | null }[] => (r.genre === 'geste' ? [r] : r.genre === 'choix' ? r.options : [])).filter((o) => o.refus === null && !atteignables.has(cleDuGesteDeCreation(o.geste)));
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

describe('la création d’un personnage dont l’origine est choisie d’abord', () => {
  /** La création ouverte pour l'origine que `when` réserve, au cœur `coeur`. */
  const pour = (when: Condition | undefined): Banc => {
    const banc = ouvrirLeBanc();
    banc.getState().chargerLeProjet({
      scenes: [testScene()], entryId: testScene().id, projet: null,
      narratif: { ...emptyNarratif(), origines: [{ id: 'la-sienne', titre: 'La sienne', desc: 'Le récit.', ...(when && { when, refus: { texte: 'Réservée.' } }) }] as unknown as Origine[] },
    });
    banc.getState().ouvrirLaCreation({ idDeLEntree: rosterDeTest('session')(GENRE_DU_HEROS), origine: 'la-sienne' });
    return banc;
  };
  const ecran = (banc: Banc) => ({ d: banc.getState().creation!.brouillon, cat: banc.getState().catalogue });
  const gestes = (banc: Banc) => { const { d, cat } = ecran(banc); return gestesOfferts(d, cat).map((g) => g.geste); };

  it('ouverte à tous, elle ne restreint rien', () => {
    expect(ecran(pour(undefined)).d.admis).toBeUndefined();
  });

  it('réservée à une Espèce : la création n’offre qu’elle, sans dé d’Espèce, avec toutes ses Carrières', () => {
    const banc = pour({ kind: 'species', id: 'nains' } as Condition);
    const { d, cat } = ecran(banc);
    expect(d.admis).toMatchObject({ especes: ['nains'] });
    expect(especesOffertes(d, cat).map((e) => e.id)).toEqual(['nains']);
    expect(gestes(banc).some((g) => g.geste === 'tirerLEspece')).toBe(false);
    const nain = withSpecies(d, 'nains', cat);
    expect(carrieresOffertes(nain, cat)).toEqual(carrieresOffertes({ ...nain, admis: undefined }, cat));
  });

  it('réservée à une classe : la création n’offre que ses Carrières, et que les Espèces qui en ont une', () => {
    const { d, cat } = ecran(pour({ kind: 'classeDeCarriere', classes: ['cotiers'] } as unknown as Condition));
    const offertes = especesOffertes(d, cat);
    expect(offertes.length).toBeGreaterThan(0);
    for (const e of offertes) {
      const siennes = carrieresOffertes(withSpecies(d, e.id, cat), cat);
      expect(siennes.length, e.id).toBeGreaterThan(0);
      expect(siennes.map((c) => c.class.id).filter((c) => c !== 'cotiers'), e.id).toEqual([]);
    }
  });
});
