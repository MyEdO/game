/**
 * La levée d'un brouillon qu'aucun siège ne crée (#6118) : les défauts de la création le mènent dans la partie, chaque
 * tirage par la porte des jets au porteur de la levée, qu'aucun siège ne tient ; la porte le résout d'office, « Dés
 * fixés » compris, et son jet va au journal. La levée ne touche pas la création d'un siège ; la recrue d'une carrière
 * tire son espèce parmi celles qui l'offrent. LDB 04 l.91 ; CRB 006 l.5-17
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc } from '../banc.testkit';
import { entreeDeDonnee, type RaisonDuRefus } from '../../engine/journal';
import { garanti } from '../../lib/garanti';
import { initialNet } from '../etat';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { tenuParUnHumain } from '../sieges';
import { resetDesFixes, setDesFixes } from '../../engine/fixedDie';
import { caracteristiquesTirees, especesQuiOffrent, recrueDeLaCarriere, validateStep, type CreatorDraft } from './brouillon';
import { brouillonDeLaPartie, rubriquesDeLaPage } from './vueDeLaCreation';
import { variantesDuSigneAuJet } from '../../engine/creation';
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
