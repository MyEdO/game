/**
 * Catalogue d'Activités d'interlude data-driven (`activities.json`) — Activités d'Altdorf
 * (ACE 93 l.9-55) branchées dans le flux d'interlude :
 *  - gate géographique `where` résolu contre le lieu courant (carte du monde ↔ scène) ;
 *  - Pénitence : ±Péché (op sinMod), Exténué DIFFÉRÉ à la clôture, Maladresse → Colère des dieux ;
 *  - Tester des objets magiques : identification (voie ACE, coexiste avec l'ADE II) + Exposition ;
 *  - Entraînement d'arme inhabituelle : `masteredWeapons` ;
 *  - Mécénat : dépôt ≥ 5 CO, retrait par Test d'Évaluation (Effet `rendreLeMecenat`) ;
 *  - Recherche universitaire : mémorisation avec remise (achat immédiat).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { createHero, speciesSkillDefaults } from '../engine/character';
import { toBrass, fromBrass, PA_PER_CO } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { hasCondition } from '../engine/conditions';
import { findSpellById, spells } from '../data';
import { prixDuSort } from './depenseDePx';
import { testScene } from '../scenes/scene.testkit';
import { pratiquer, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { t } from '../i18n';
import { donneeDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { entreeDeFait, faitsDe } from '../engine/faits';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { corruptionDue } from './corruptionDue.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('Catalogue d’Activités d’interlude (ACE Annexe I, data-driven)', () => {
  beforeEach(() => {
    const a = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', speciesSkillAdvances: speciesSkillDefaults(entreeDe('species', 'humains-reiklander', catalogueDuProcessus())!), label: 'A', seed: 1 });
    // Prière et Recherche sont avancées : le héros les a apprises pour tenter Pénitence et l'étude (LDB 09 l.30).
    a.skills.push({ id: 'priere', characteristic: 'sociabilite', advances: 5 }, { id: 'recherche', characteristic: 'intelligence', advances: 5 });
    banc.setState({ party: [a] });
    banc.getState().lancerLaScene(testScene());
    banc.setState(avecLaPosition(banc.getState(), { lieu: lieuDeTest('altdorf') }));
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, fromBrass(5000));
    banc.getState().ensemencerLeTirage(13);
    banc.getState().ouvrirLInterlude(3);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    // Neutralise l'événement d100 tiré (on teste le catalogue, pas l'événement).
    const itl = banc.getState().interlude!;
    itl.perHero[hero().id] = { ...st(), modificateurs: undefined, left: 3 };
    banc.setState({ interlude: { ...itl } });
  });

  function hero() { return banc.getState().party[0]; }
  function st() { return banc.getState().interlude!.perHero[hero().id]; }
  const forceRoll = (roll: number, success: boolean, sl: number) => {
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll, success: verdictFixe(success), sl: drFixe(sl) }));
    banc.getState().jetValider('cascade');
  };

  it('gate `where` : hors d’Altdorf (le groupe à aucun lieu), la Pénitence n’est pas offerte, et le geste est refusé', () => {
    banc.setState(avecLaPosition(banc.getState(), null));
    const offertes = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'activite', hero().id).valeurs?.map((v) => v.valeur);
    expect(offertes, 'témoin : le catalogue de ce lieu est offert').toContain('convalescence');
    expect(offertes).not.toContain('penitence');
    const journal = banc.getState().journal.length;
    pratiquer(banc.getState, hero().id, 'penitence');
    expect(activiteOuverte(banc.getState())).toBeNull();
    expect([banc.getState().journal.map((e) => texteRedige(e)).slice(journal), banc.getState().refus?.raison]).toEqual([[], { motif: 'choixFerme' }]);
  });

  it('Pénitence — succès : −1 Péché (−2 dès +4 DR), Activité consommée, note VERBATIM à l’écran', () => {
    hero().sinPoints = 3;
    pratiquer(banc.getState, hero().id, 'penitence');
    const pa = activiteOuverte(banc.getState());
    expect(pa?.activityId).toBe('penitence');
    expect(pa?.difficulty).toBe('accessible'); // « Test de Prière Accessible (+20) »
    forceRoll(5, true, 4);
    expect(hero().sinPoints).toBe(1); // « ou 2 sur un Succès Impressionnant (+4 DR) ou mieux »
    expect(st().left).toBe(2);
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'peche')).toEqual([{ genre: 'peche', cible: hero().id, camp: 'groupe', valeur: -2, total: 1 }]);
  });

  it('Pénitence — Péché expié entre l’ouverture et le jet : la réussite ne descend pas sous zéro et n’annonce aucun Péché ôté', () => {
    hero().sinPoints = 1;
    pratiquer(banc.getState, hero().id, 'penitence');
    hero().sinPoints = 0;
    const avant = banc.getState().journal.length;
    forceRoll(5, true, 1);
    expect(faitsDe(banc.getState().journal.slice(avant)).filter((f) => f.genre === 'peche')).toEqual([]);
    expect(hero().sinPoints).toBe(0);
  });

  it('Pénitence — échec : Exténué DIFFÉRÉ à la clôture (posé APRÈS le repos, « premier jour de la prochaine aventure »)', () => {
    hero().sinPoints = 1;
    pratiquer(banc.getState, hero().id, 'penitence');
    forceRoll(97, false, -2);
    expect(hero().sinPoints).toBe(1); // l'échec n'expie rien
    expect(hasCondition(hero(), 'extenue')).toBe(false); // rien MAINTENANT (serait dissipé au repos)
    expect(st().closeOps).toEqual([{ ops: [{ op: 'condition', id: { id: 'extenue' }, pourLaProchaineAventure: 'pendant' }], ctx: { auteurId: null, label: 'Pénitence', now: banc.getState().gameTime, source: { kind: 'activite', id: 'penitence' }, issue: { reussi: false, sl: -2, maladresse: false } } }]);
    const avant = banc.getState().journal.length;
    banc.getState().fenetreValider('interlude');
    expect(hasCondition(hero(), 'extenue')).toBe(true); // posé après les nuits de clôture
    expect(faitsDe(banc.getState().journal.slice(avant))).toContainEqual(expect.objectContaining({ genre: 'etat', cible: hero().id, id: 'extenue', valeur: 1 }));
  });

  it('Pénitence — Maladresse : Colère des dieux « à la place » (table LDB 40, −1 Péché expié), pas d’Exténué', () => {
    hero().sinPoints = 2;
    pratiquer(banc.getState, hero().id, 'penitence');
    const parquees = banc.getState().suspendedCascades.length;
    forceRoll(44, false, -1); // 44 = double raté → Maladresse
    // Le tirage sur la table de la Colère est une étape de la séquence (#1426) : c'est en la jouant
    // que le contrecoup se dénoue — et donc que le Péché s'expie. HORS COMBAT, cette étape ne PARQUE
    // aucune séquence d'accueil : le contrecoup rejoint ce qui est en vol, il ne l'évince pas.
    expect(banc.getState().suspendedCascades.length, 'le contrecoup a parqué une séquence hors combat').toBe(parquees);
    draineCascade(banc.getState);
    expect(banc.getState().suspendedCascades.length).toBe(parquees);
    const journal = banc.getState().journal.map((e) => texteRedige(e)).join('\n');
    expect(journal).toMatch(/Colère/);
    expect(st().closeOps).toBeUndefined(); // « à la place » : l'issue d'échec ne tombe pas
    expect(hero().sinPoints).toBe(1); // « réduisez vos Points de Péché de 1 » (LDB 40 l.46)
  });

  // ── Tester des objets magiques (voie ACE — coexiste avec l'identification ADE II) ────────────────
  function armArtefact() {
    const h = hero();
    poserLInventaire(h, [...(h.items ?? []), { uid: 'art1', name: 'Amulette étrange', kind: 'trapping', qualities: [], enc: 0, equipped: false, identified: false } as never]);
    banc.setState({ party: [...banc.getState().party] });
  }
  const artefact = () => hero().items!.find((i) => i.uid === 'art1')!;

  it('Tester des objets : ≤ −4 DR → contamination : Test d’Exposition mineure à la Corruption (modale)', () => {
    armArtefact();
    pratiquer(banc.getState, hero().id, 'tester-objets-magiques', { itemUid: 'art1' });
    forceRoll(98, false, -5);
    const pc = corruptionDue(banc.getState());
    expect(pc?.niveau).toBe('mineure');
    expect(pc?.nature).toBe('physique');
    expect(artefact().identified).toBe(false);
  });

  const etudesCruelles = collectionDuCatalogue('trappings', catalogueDuBanc()).filter((t) => t.etudeManquee).map((t) => t.id);
  it.each(etudesCruelles)('étudier en vain « %s » inflige ce que dit sa fiche ; réussie, l’étude n’inflige rien (VDM 56 l.40)', (id) => {
    for (const reussie of [false, true]) {
      const h = hero();
      poserLInventaire(h, [{ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, banc.getState().catalogue)!, uid: 'art1', identified: false } as never]);
      banc.setState({ party: [...banc.getState().party], pendingCascade: null });
      const avant = hero().criticalWounds ?? 0;
      pratiquer(banc.getState, h.id, 'tester-objets-magiques', { itemUid: 'art1' });
      forceRoll(reussie ? 5 : 90, reussie, reussie ? 1 : -1);
      draineCascade(banc.getState);
      expect((hero().criticalWounds ?? 0) > avant, `réussie : ${reussie}`).toBe(!reussie);
    }
  });

  // ── Entraînement avec une arme inhabituelle ────────────────────────────────────────────────────
  function armUnusualWeapon() {
    const h = hero();
    poserLInventaire(h, [...(h.items ?? []), {
      uid: 'wm1', trappingId: 'couteau-de-harald', name: 'Couteau de Harald', kind: 'melee',
      qualities: [], enc: 0, equipped: false, requiresMastery: true,
    } as never]);
    banc.setState({ party: [...banc.getState().party] });
  }

  it('Entraînement : la compétence est IMPOSÉE par l’arme ; le succès inscrit la maîtrise (masteredWeapons)', () => {
    armUnusualWeapon();
    pratiquer(banc.getState, hero().id, 'entrainement-arme-inhabituelle', { itemUid: 'wm1' });
    const pa = activiteOuverte(banc.getState());
    expect(pa?.rollLabel).toMatch(/Corps à corps/); // arme de mêlée → CC imposé (« selon la spécialisation de l'arme »)
    expect(pa?.difficulty).toBe('complexe'); // « Complexe (−10) »
    const avant = banc.getState().journal.length;
    forceRoll(4, true, 2);
    expect(hero().masteredWeapons).toEqual(['couteau-de-harald']);
    const arme = hero().items!.find((i) => i.uid === 'wm1')!;
    expect(banc.getState().journal.slice(avant).filter((e) => e.sorte !== 'narration')).toEqual([entreeDeFait(hero(), {
      genre: 'acquis', cible: hero().id, camp: 'groupe', valeur: 1, acquis: { quoi: 'maitrise', objet: { id: 'couteau-de-harald', nom: dataLabel(arme.label) } },
    }, { entite: { kind: 'activite', id: 'entrainement-arme-inhabituelle' } })]);
    expect(st().left).toBe(2);
  });

  it('Entraînement : l’échec ne maîtrise rien (« attendre le prochain moment de pause ») ; arme ordinaire refusée', () => {
    armUnusualWeapon();
    pratiquer(banc.getState, hero().id, 'entrainement-arme-inhabituelle', { itemUid: 'wm1' });
    forceRoll(96, false, -3);
    expect(hero().masteredWeapons ?? []).toEqual([]);
    // Une arme SANS requiresMastery n'est pas une cible d'entraînement.
    const ordinary = hero().items!.find((i) => i.uid !== 'wm1' && (i.kind === 'melee' || i.kind === 'distance'));
    if (ordinary) {
      pratiquer(banc.getState, hero().id, 'entrainement-arme-inhabituelle', { itemUid: ordinary.uid });
      expect(activiteOuverte(banc.getState())).toBeNull();
    }
  });

  // ── Mécénat (variante d'Opération bancaire) ────────────────────────────────────────────────────
  it('Mécénat : mise minimale 5 CO ; dépôt puis retrait par Test d’Évaluation — +6 DR = 120 %', () => {
    const h = hero();
    banc.getState().deposerALaBanque(h.id, 'mecenat', 100); // < 5 CO → refus
    expect(banc.getState().bank).toHaveLength(0);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'mecenatMin', min: { gold: 5, silver: 0, brass: 0 } });
    const stake = 5 * PA_PER_CO;
    banc.getState().deposerALaBanque(h.id, 'mecenat', stake);
    expect(banc.getState().bank).toEqual([{ uid: expect.any(String), heroId: h.id, kind: 'mecenat', brass: stake, rate: 0 }]);
    expect(st().left).toBe(2);
    const before = toBrass(partyMoneyTotal(banc.getState));
    const depot = banc.getState().bank[0].uid;
    banc.getState().retirerDeLaBanque(depot);
    const pa = activiteOuverte(banc.getState());
    expect(pa?.depotId).toBe(depot);
    expect(pa?.rollLabel).toMatch(/valuation/); // Test d'Évaluation
    forceRoll(2, true, 6);
    expect(banc.getState().bank).toHaveLength(0);
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(before + Math.floor(stake * 1.2)); // « profit de 20 % »
    expect(st().left).toBe(1); // le retrait a coûté une Activité
  });

  it('Mécénat : échec du Test d’Évaluation = investissement perdu (payout 0)', () => {
    const h = hero();
    const stake = 5 * PA_PER_CO;
    banc.getState().deposerALaBanque(h.id, 'mecenat', stake);
    const before = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().retirerDeLaBanque(banc.getState().bank[0].uid);
    forceRoll(97, false, -1);
    expect(banc.getState().bank).toHaveLength(0);
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(before); // rien ne revient
    const depot = banc.getState().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'depot');
    expect(depot, 'le dépôt de Mécénat se dit perdu').toEqual([
      entreeDeFait(h, { genre: 'depot', cible: h.id, camp: 'groupe', depot: 'mecenat', montant: stake, valeur: 1 }, { libelle: t('if.deBancaireTitre') }),
      entreeDeFait(h, { genre: 'depot', cible: h.id, camp: 'groupe', depot: 'mecenat', montant: stake, valeur: -1 }, { entite: { kind: 'activite', id: 'mecenat' } }),
    ]);
  });

  // ── Recherche universitaire ────────────────────────────────────────────────────────────────────
  it('Recherche universitaire : chaque +DR = −100 PX sur la mémorisation d’UN sort (plancher 100), achat immédiat', () => {
    const h = hero();
    h.talents.push({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 } as never);
    const feu = spells.filter((s) => s.domain?.id === 'feu').map((s) => s.id);
    // BInt de A (Int ~30) = 3 → avec 4 sorts d'Arcane connus, le prochain coûte 100 × ⌈4/3⌉ = 200 PX.
    h.spells = feu.slice(0, 4);
    h.xp = 500;
    banc.setState({ party: [...banc.getState().party] });
    pratiquer(banc.getState, h.id, 'recherche-universitaire', { spellId: feu[4] });
    const pa = activiteOuverte(banc.getState());
    expect(pa?.spellId).toBe(feu[4]);
    forceRoll(10, true, 1); // +1 DR → remise 100 : 200 − 100 = 100 PX
    expect(hero().spells).toContain(feu[4]);
    expect(hero().xp).toBe(400);
    expect(banc.getState().journal.map(donneeDe)).toContainEqual(expect.objectContaining({ genre: 'acquis', acquis: { quoi: 'sort', sort: { id: feu[4] }, remise: 100 } }));
    expect(st().left).toBe(2);
  });

  it('Recherche universitaire d’un sort du Chaos : le coût remisé débité, une prise de plus et 1 seul Point de Corruption (ACE 93 l.55 ; LDB 10 l.701-705)', () => {
    const h = hero();
    h.talents.push({ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 });
    const tzeentch = (entreeDe('gods', 'tzeentch', catalogueDuProcessus())?.chaosSpells ?? []);
    h.spells = [tzeentch[0]];
    h.xp = 500;
    h.corruption = 0;
    banc.setState({ party: [...banc.getState().party] });
    const prix = prixDuSort(h, findSpellById(tzeentch[1])!, { discountXp: 100 })!;
    pratiquer(banc.getState, h.id, 'recherche-universitaire', { spellId: tzeentch[1] });
    forceRoll(10, true, 1);
    const apres = hero();
    expect(apres.spells).toContain(tzeentch[1]);
    expect([apres.xp, apres.corruption, apres.talents.find((x) => x.talentId === 'magie-du-chaos')!.times]).toEqual([500 - prix.cout, 1, 2]);
  });

  it('Recherche universitaire : sans sort payant à mémoriser, l’Activité ne s’ouvre pas', () => {
    pratiquer(banc.getState, hero().id, 'recherche-universitaire', { spellId: 'drain' });
    expect(activiteOuverte(banc.getState())).toBeNull(); // soldat sans Talent de lanceur
  });

  it('les DEUX voies d’identification coexistent : ADE II (Savoir Magie) ET ACE (Recherche, à Altdorf)', () => {
    armArtefact();
    const h = hero();
    h.skills.push({ id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 10 } as never);
    pratiquer(banc.getState, h.id, 'identify', { itemUid: 'art1' }); // voie ADE II (Savoir Magie)
    expect(activiteOuverte(banc.getState())?.activityId).toBe('identify');
    forceRoll(95, false, -3);
    pratiquer(banc.getState, h.id, 'tester-objets-magiques', { itemUid: 'art1' }); // voie ACE
    expect(activiteOuverte(banc.getState())?.activityId).toBe('tester-objets-magiques');
  });
});
