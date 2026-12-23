/**
 * La levée d'un brouillon qu'aucun siège ne crée (#6118) : les défauts de la création le mènent dans la partie, chaque
 * tirage par la porte des jets au porteur de la levée, qu'aucun siège ne tient ; la porte le résout d'office, « Dés
 * fixés » compris, et son jet va au journal. La levée ne touche pas la création d'un siège ; la recrue d'une carrière
 * tire son espèce parmi celles qui l'offrent. LDB 04 l.91 ; CRB 006 l.5-17
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc } from '../banc.testkit';
import { seedBattleRng } from '../battleRng';
import { entreeDeDonnee, type RaisonDuRefus } from '../../engine/journal';
import { garanti } from '../../lib/garanti';
import { initialNet } from '../etat';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { tenuParUnHumain } from '../sieges';
import { resetDesFixes, setDesFixes } from '../../engine/fixedDie';
import {
  buildHero,
  caracteristiquesTirees,
  desDesDotations,
  draftWealth,
  especesQuiOffrent,
  ilManqueUnDe,
  recrueDeLaCarriere,
  speciesTalentRandomDrawn,
  tiragesDeTalentAFaire,
  validateStep,
  withCareer,
  withSpecies,
  type CreatorDraft,
} from './brouillon';
import { brouillonDeLaPartie, rubriquesDeLaPage, tirerLaBourse } from './vueDeLaCreation';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { bourseOf } from '../../engine/bourse';
import { traitsDuPhysique, variantesDuSigneAuJet } from '../../engine/creation';
import { banqueDeNoms } from '../../engine/names';
import { brouillonAuxJets } from './remplir.testkit';

const leve = (d: CreatorDraft | { refus: RaisonDuRefus }): CreatorDraft => {
  if ('refus' in d) throw new Error(JSON.stringify(d.refus));
  return d;
};

describe('la levée d’un brouillon sans siège (#6118)', () => {
  it('sous « Dés fixés », l’espèce et la carrière tombent d’office : aucune étape ne reste ouverte, leurs jets sont au journal, la levée est retirée', () => {
    const banc = ouvrirLeBanc();
    setDesFixes(true);
    try {
      const journal = capterLesEntrees(banc);
      const d = leve(banc.getState().leverLeBrouillon(brouillonDeLaPartie(1, 0, banc.getState().catalogue), 'presentation'));
      const cat = banc.getState().catalogue;
      expect(d.speciesRoll?.ids[0]).toBe(d.speciesId);
      expect(validateStep(d, 'presentation', cat)).toBeNull();
      expect([banc.getState().pendingCascade, banc.getState().levee]).toEqual([null, null]);
      expect(journal).toContainEqual(entreeDeDonnee({ category: 'especes', id: d.speciesId }, { nature: 'especeTiree', jet: d.speciesRoll!.roll }));
      const jet = garanti(d.careerRolls[0], 'levée', 'jet de carrière');
      expect(journal).toContainEqual(entreeDeDonnee({ category: 'careers', id: jet.id }, { nature: 'carriereTiree', jet: jet.roll }));
    } finally {
      resetDesFixes();
    }
  });

  it('un groupe entièrement mort n’arrête aucune levée : la recrue de secours tombe la même que sous un groupe vivant (#6125)', () => {
    const recrue = (dead: boolean) => {
      const banc = ouvrirLeBanc();
      const { catalogue: cat, party } = banc.getState();
      const premier = party[0] ?? buildHero(brouillonAuxJets(brouillonDeLaPartie(1, 0, cat), 'presentation', cat), idsDeTest, undefined, cat);
      banc.setState({ party: [{ ...premier, dead }] });
      seedBattleRng(1);
      return [1, 2].map((rang) => leve(banc.getState().leverLeBrouillon(withSpecies(brouillonDeLaPartie(1, rang, cat), 'humains-reiklander'), 'presentation')));
    };
    expect(recrue(true)).toEqual(recrue(false));
  });

  it('sous « Dés fixés », les Talents d’espèce tombent d’office, au journal, chacun acquis à une utilisation qu’offre sa table (LDB 05 l.484 ; LDB 10 l.17)', () => {
    const banc = ouvrirLeBanc();
    const cat = banc.getState().catalogue;
    setDesFixes(true);
    try {
      const specialises = new Set<string | undefined>();
      for (let graine = 1; graine <= 12; graine++) {
        const journal = capterLesEntrees(banc);
        const d = leve(banc.getState().leverLeBrouillon(withSpecies(brouillonDeLaPartie(graine, 0, cat), 'humains-reiklander'), 'presentation'));
        const tires = speciesTalentRandomDrawn(d, cat);
        expect([tires.length, tiragesDeTalentAFaire(d, cat), tires.filter((x) => !x.acquis)]).toEqual([3, [], []]);
        for (const x of tires) {
          expect(journal).toContainEqual(entreeDeDonnee({ category: 'talents', id: x.ref.id }, { nature: 'talentTire', jet: x.jet }));
          if (x.utilisations.length) { expect(x.utilisations).toContain(x.ref.spec); specialises.add(`${x.ref.id}/${x.utilisations.indexOf(x.ref.spec!) > 0}`); }
        }
      }
      expect([...specialises].some((s) => s?.endsWith('/true')), 'témoin : une utilisation tirée ailleurs qu’à la première').toBe(true);
    } finally {
      resetDesFixes();
    }
  });

  it('un signe levé qui tombe sur une rangée à variantes tire d’office son sous-tirage : le brouillon porte une variante, la levée est retirée. ADE II 03 l.63', () => {
    const banc = ouvrirLeBanc();
    const cat = banc.getState().catalogue;
    const d = brouillonAuxJets(brouillonDeLaPartie(1, 0, cat), 'chars', cat);
    const tirage = garanti(rubriquesDeLaPage(d, 'star', undefined, cat).flatMap((r) => (r.genre === 'geste' && r.geste.geste === 'tirerLeSigne' ? [r.geste] : []))[0], 'signe', 'tirage offert');
    let variantes: string[] = [];
    for (let n = 0; n < 200 && !variantes.length; n++) {
      const leve = banc.getState().leverLeTirage(d, tirage);
      expect([banc.getState().pendingCascade, banc.getState().levee]).toEqual([null, null]);
      variantes = variantesDuSigneAuJet(garanti(leve.starRollValue, 'levée', 'jet du signe'), cat).map((v) => v.id);
      if (variantes.length) expect([variantes.includes(leve.star!), leve.starRoll]).toEqual([true, leve.star]);
    }
    expect(variantes.length, 'aucun signe tombé sur une rangée à variantes en 200 levées').toBeGreaterThan(0);
  });

  it('la bourse et les dés des dotations tombent d’office, tous les emplacements « ou » tranchés avant ; le héros porte sa quantité, sa valeur et sa somme (LDB 05 l.552, l.574-580)', () => {
    const banc = ouvrirLeBanc();
    const cat = banc.getState().catalogue;
    const leveDe = (carriere: string) => {
      const d = leve(banc.getState().leverLeBrouillon(withCareer(withSpecies(brouillonDeLaPartie(6, 0, cat), 'humains-reiklander'), carriere), 'presentation'));
      const total = d.jetsDesDotations![desDesDotations(d, cat)[0]!.adresse]!;
      expect([ilManqueUnDe(d, 1, cat), validateStep(d, 'trappings', cat), Object.keys(d.jetsDesDotations!).length]).toEqual([false, null, 1]);
      return { d, total, h: buildHero(d, idsDeTest, 'h', cat) };
    };
    const duelliste = leveDe('duelliste');
    expect(draftWealth(duelliste.d, 1, cat)!.montant.silver).toBe(duelliste.d.facesDeLaBourse.reduce((a, f) => a + f, 0));
    expect((duelliste.h.items ?? []).filter((it) => it.trappingId === 'bandages')).toHaveLength(duelliste.total);
    const noble = leveDe('noble');
    expect(noble.d.facesDeLaBourse, 'Or : aucun dé de bourse').toEqual([]);
    expect(noble.h.items?.find((it) => it.trappingId === 'bijoux')?.valeurDeMarche?.gold).toBe(noble.total);
    const marchand = leveDe('marchand');
    expect(bourseOf(marchand.h).silver).toBe(marchand.total);
  });

  it('le nom tombe d’office, écrit aux rangs de sa banque ; un nom écrit ne se tire pas, et le physique ne se lève que par son geste (LDB 05 l.590-633, l.701-768)', () => {
    const banc = ouvrirLeBanc();
    const cat = banc.getState().catalogue;
    setDesFixes(true);
    try {
      const nain = leve(banc.getState().leverLeBrouillon(withSpecies(brouillonDeLaPartie(8, 0, cat), 'nains'), 'presentation'));
      const { race, rangs } = nain.jetsDuNom!;
      expect([race, rangs.length, nain.label]).toEqual(['nain', 3, banqueDeNoms('nain', 'M', cat)!.nomAuxRangs(rangs)]);
      expect([nain.age, nain.height, nain.eyes, nain.hair, nain.jetsDuPhysique]).toEqual([undefined, undefined, undefined, undefined, undefined]);
      const nomme = leve(banc.getState().leverLeBrouillon({ ...withSpecies(brouillonDeLaPartie(8, 0, cat), 'nains'), label: 'Gotrek' }, 'presentation'));
      expect([nomme.label, nomme.jetsDuNom]).toEqual(['Gotrek', undefined]);
      const elfe = withSpecies(brouillonDeLaPartie(8, 1, cat), 'elfes-sylvains');
      const physique = garanti(rubriquesDeLaPage(elfe, 'details', undefined, cat).flatMap((r) => (r.genre === 'geste' && r.geste.geste === 'tirerLePhysique' ? [r.geste] : []))[0], 'physique', 'tirage offert');
      const tire = banc.getState().leverLeTirage(elfe, physique);
      const { age, height, eyes, hair } = tire.jetsDuPhysique!;
      expect([tire.age, tire.height, eyes!.length, tire.eyes!.length]).toEqual([30 + age!, 180 + height!, 2, 2]);
      expect(tire.hair).toEqual(traitsDuPhysique.hair.lire('elfe-sylvain', hair!, cat));
      expect([banc.getState().pendingCascade, banc.getState().levee]).toEqual([null, null]);
    } finally {
      resetDesFixes();
    }
  });

  it('au niveau 3, la levée n’appelle que les dés de bourse qui manquent à ce Statut (LDB 05 l.574-580 ; ZI 14 l.57-62)', () => {
    const banc = ouvrirLeBanc();
    const cat = banc.getState().catalogue;
    const d = leve(banc.getState().leverLeBrouillon(withCareer(withSpecies(brouillonDeLaPartie(6, 0, cat), 'humains-reiklander'), 'soldat'), 'presentation'));
    expect([d.facesDeLaBourse.length, draftWealth(d, 3, cat), ilManqueUnDe(d, 3, cat)]).toEqual([1, null, true]);
    const au3 = banc.getState().leverLeTirage(d, tirerLaBourse(3));
    expect({ ...au3, facesDeLaBourse: au3.facesDeLaBourse.slice(0, 1) }).toEqual(d);
    expect([au3.facesDeLaBourse.length, ilManqueUnDe(au3, 3, cat), banc.getState().levee]).toEqual([5, false, null]);
    expect(draftWealth(au3, 1, cat), 'le niveau 1 lit toujours sa face').toEqual(draftWealth(d, 1, cat));
  });

  it('le porteur de la levée n’est tenu par aucun siège, pendant qu’une création d’un siège reste la sienne', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'ouvrirLaCreation', [{ compagnie: banc.getState().compagnieDuGroupe, options: {} }])).toBe('appliquee');
    const creation = banc.getState().creation;
    let tenue: boolean | undefined;
    const puits = banc.getState().ecrireAuJournal;
    banc.setState({ ecrireAuJournal: (msg, porteur) => { const s = banc.getState(); tenue ??= s.levee ? tenuParUnHumain(s, s.levee.porteur) : undefined; return puits(msg, porteur); } });
    leve(banc.getState().leverLeBrouillon(brouillonDeLaPartie(2, 0, banc.getState().catalogue), 'species'));
    expect(tenue).toBe(false);
    expect(banc.getState().creation).toBe(creation);
  });

  it('la recrue d’une carrière : son espèce tombe parmi les admises qui l’offrent ; aucune ne l’offre : la levée la refuse et se retire', () => {
    const banc = ouvrirLeBanc();
    const cat = banc.getState().catalogue;
    const recrue = (graine: number, carriere: string): CreatorDraft => recrueDeLaCarriere(brouillonDeLaPartie(graine, 0, cat), carriere);
    const ratier = recrue(3, 'ratier');
    const d = leve(banc.getState().leverLeBrouillon(ratier, 'species'));
    expect(especesQuiOffrent(ratier, 'ratier', cat).map((s) => s.id)).toContain(d.speciesId);
    expect(banc.getState().leverLeBrouillon(recrue(4, 'carriere-inexistante'), 'species')).toMatchObject({ refus: { motif: 'aucuneEspece', carriere: { id: 'carriere-inexistante' } } });
    expect(banc.getState().levee).toBeNull();
  });

  it('un seul tirage levé (#6121) : la relance des Caractéristiques retombe d’office, vingt faces neuves, rien d’autre ne bouge, la levée est retirée', () => {
    const banc = ouvrirLeBanc();
    const d = leve(banc.getState().leverLeBrouillon(brouillonDeLaPartie(5, 0, banc.getState().catalogue), 'presentation'));
    const offert = rubriquesDeLaPage(d, 'chars', undefined, banc.getState().catalogue).flatMap((r) => (r.genre === 'geste' && r.geste.geste === 'relancerLesCaracteristiques' ? [r.geste] : []));
    const relance = banc.getState().leverLeTirage(d, garanti(offert[0], 'relance', 'offerte'));
    expect([caracteristiquesTirees(relance), relance.charRerolls]).toEqual([true, d.charRerolls + 1]);
    expect({ ...relance, charFaces: d.charFaces, charRerolls: d.charRerolls }).toEqual(d);
    expect([banc.getState().pendingCascade, banc.getState().levee]).toEqual([null, null]);
  });

});
