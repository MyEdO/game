/** Rituels des malédictions, des pierres de pouvoir, des pierres gardiennes et des pierres d’ogham. VDM 12 l.33-68, l.175-254, l.329-374 */
import { poserLInventaire } from '../engine/items/pose';
import { poserLEtat } from '../engine/poseDesEtats';
import { COND } from '../engine/etatsNommes';
import { describe, it, expect } from 'vitest';
import { type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { pratiquer } from './interlude.testkit';
import { niModsDuRituel } from './rituelFlow';
import { niSansFocalisation } from '../engine/magic';
import { applyOps } from '../engine/ops';
import { jouerLeRound, poserLeDR, testEtendu } from './testEtendu.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { fermeturesDuFlux } from './verbesOuverts';
import { spellOps } from '../engine/flowCore';
import { effectiveTalents } from '../engine/talentEffects';
import { daysPerYear, MINUTES_PER_DAY } from '../engine/clock';
import { campOf } from '../engine/relations';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { expositionsDues } from './corruptionFlow';
import { incantationEnCours } from './etapeDIncantation';
import { testScene } from '../scenes/scene.testkit';
import { invocationsEnScene } from './summonFlow';
import {
  ACTIVITE,
  REUSSI,
  MANQUE,
  ouvrir,
  heros,
  objets,
  etape,
  activites,
  rituelAuJournal,
  jouer,
  surLeTour,
  focaliser,
  focaliserN,
  incanter,
  PIERRE,
  JONCTION,
  sortDe,
  avecApprentis,
  relire,
  lanceurDe,
  refus,
  avecPresents,
} from './rituel.testkit';

describe('Créer une pierre de pouvoir (VDM 12 l.175-187, VDM 13 l.5-13)', () => {
  it.each([[['feu'], undefined, 'rubis-igne'], [['feu', 'mort'], 'mort', 'mortegemme']] as const)('en Activité, un sorcier de %j l’accomplit seul à une Jonction, au quart du NI, et reçoit la pierre de son Domaine', (domaines, choisi, pierre) => {
    const { banc, id } = ouvrir({ sorts: [PIERRE], domaines: [...domaines] });
    const avant = [activites(banc), banc.getState().gameTime];
    pratiquer(banc.getState, id, ACTIVITE, { spellId: PIERRE });
    if (choisi) { expect(etape(banc)).toMatchObject({ kind: 'domaineDuRituel', label: 'Créer une pierre de pouvoir (NI 16) : Domaine' }); jouer(banc, choisi); }
    expect([etape(banc)?.kind, etape(banc)?.label]).toEqual(['tourDuRituel', 'Créer une pierre de pouvoir, Jonction tellurique : 0 DR focalisés pour un NI de 16']);
    expect([activites(banc), banc.getState().gameTime]).toEqual([avant[0]! - 1, avant[1]]);
    focaliserN(banc, 3);
    incanter(banc, REUSSI, PIERRE);
    draineCascade(banc.getState);
    expect(heros(banc).items!.flatMap((i) => (['saphir-veritable', 'mortegemme', 'ambrespectre', 'luminante', 'rubis-igne', 'pierre-d-or', 'cristal-de-brume', 'vitaellum'].includes(i.trappingId!) ? [i.trappingId] : []))).toEqual([pierre]);
  });

  /** Le même, dans une scène d'état magique `magie`, entouré de `apprentis`. */
  const enScene = (apprentis: number, magie?: object) => {
    const ouvert = ouvrir({ sorts: [PIERRE], interlude: false });
    reglerLaPartie('magie-vdm-environnementale', false);
    if (magie) ouvert.banc.setState((s) => ({ scene: { ...s.scene!, magie } }) as never);
    avecApprentis(ouvert.banc, apprentis);
    return ouvert;
  };
  const motif = (b: Banc, id: string) => { b.setState({ refus: null }); b.actions.focaliserLeSort(id, PIERRE); return b.getState().refus?.raison.motif; };

  it.each([[0, 'conditionDeLancement'], [1, 'conditionDeLancement'], [2, undefined]])('hors Activité, avec %i apprentis : %s', (n, attendu) => {
    const { banc, id } = enScene(n);
    heros(banc).talents = [...heros(banc).talents, { talentId: 'seconde-vue', times: 1 }];
    expect(motif(banc, id)).toBe(attendu);
  });

  it('pendant un interlude, hors de l’Activité, les apprentis restent dus', () => {
    const { banc, id } = ouvrir({ sorts: [PIERRE] });
    expect(banc.getState().interlude).not.toBeNull();
    expect(motif(banc, id)).toBe('conditionDeLancement');
    pratiquer(banc.getState, id, ACTIVITE, { spellId: PIERRE });
    expect(etape(banc)?.kind).toBe('tourDuRituel');
  });

  it('un apprenti hors d’état ne compte pas', () => {
    const { banc, id } = enScene(2);
    poserLEtat(banc.getState().party[1]!, COND.inconscient, 1, banc.getState().catalogue, { auteur: null });
    expect(motif(banc, id)).toBe('conditionDeLancement');
  });

  it.each([[undefined, 64], [JONCTION, 32]])('hors Activité, 1d10 heures passent avant le premier tour, au NI du lieu, la règle environnementale éteinte', (magie, ni) => {
    const { banc, id } = enScene(2, magie);
    const avant = banc.getState().gameTime;
    expect(motif(banc, id)).toBeUndefined();
    expect(etape(banc)).toMatchObject({ kind: 'preparationDuRituel', actorId: id });
    avanceEtapeCascade(banc.getState, () => 7);
    expect(banc.getState().gameTime - avant).toBe(7 * 60);
    expect(etape(banc)?.label).toBe(`Créer une pierre de pouvoir : 0 DR focalisés pour un NI de ${ni}`);
  });

  it.each(['preparationDuRituel', 'tourDuRituel'])('quitter la scène à l’étape %s le fait échouer ; la save ne le fait pas', (genre) => {
    const ouvert = enScene(2);
    const autre = { ...testScene(), id: 'ailleurs' };
    const ici = { ...testScene(), id: 'ici' };
    ouvert.banc.getState().chargerLeProjet({ scenes: [ici, autre], entryId: 'ici', projet: null } as never);
    draineCascade(ouvert.banc.getState);
    expect(motif(ouvert.banc, ouvert.id)).toBeUndefined();
    if (genre === 'tourDuRituel') avanceEtapeCascade(ouvert.banc.getState, () => 1);
    const banc = relire(ouvert.banc);
    expect(etape(banc)?.kind).toBe(genre);
    banc.getState().quitterLaScene('ailleurs');
    expect(banc.getState().scene?.id).toBe('ailleurs');
    draineCascade(banc.getState, 200, () => 1, () => 'focaliser');
    expect([etape(banc), rituelAuJournal(banc), heros(banc).focus]).toEqual([undefined, 1, undefined]);
  });

  it('un lanceur qui n’a plus le Talent d’un Domaine du Rituel appris ne l’accomplit plus (VDM 12 l.23)', () => {
    const { banc, id } = enScene(2);
    heros(banc).talents = heros(banc).talents.map((x) => (x.talentId === 'magie-des-arcanes' ? { ...x, spec: 'dhar' } : x));
    expect(motif(banc, id)).toBe('rituelHorsDomaine');
    const { catalogue, forgerUnId } = banc.getState();
    applyOps(heros(banc), [{ op: 'sortOuvert', spell: { id: PIERRE }, duree: { scale: 'rounds', left: 3 } } as never], { catalogue, auteurId: null, idNeuf: forgerUnId, label: 'Sort ouvert' });
    expect(motif(banc, id), 'un effet qui ouvre le Rituel tient lieu de Talent').not.toBe('rituelHorsDomaine');
  });

  it('Lier un esprit à une pierre de pouvoir est aussi réduit de moitié à une Jonction (VDM 12 l.370)', () => {
    const ni = (magie?: object) => { const { banc } = enScene(0, magie); const s = banc.getState(); const sort = sortDe(banc, 'lier-un-esprit-a-une-pierre-de-pouvoir'); return niSansFocalisation(sort, heros(banc), {}, s.catalogue, niModsDuRituel(s, heros(banc), sort)); };
    expect([ni(), ni(JONCTION), ni({ phenomena: [{ id: 'portail-magique' }] }), ni({ phenomena: [{ id: 'cercle-d-oghams' }] })]).toEqual([32, 16, 16, 32]);
  });
});

describe('L’objet que vise un Rituel (VDM 12 l.366-374)', () => {
  const LIER = 'lier-un-esprit-a-une-pierre-de-pouvoir';
  const rubis = (b: Banc) => heros(b).items!.filter((i) => i.trappingId === 'rubis-igne');
  /** Un esprit semblable à un élémentaire mineur, devant le lanceur. */
  const unEsprit = (b: Banc) => avecPresents(b, ['elementaire-mineur', 1]);
  const receptacle = (b: Banc, uid: string) => applyOps(heros(b), [{ op: 'poserLEtatDeLObjet', etat: { id: 'receptacle' } }], { catalogue: b.getState().catalogue, auteurId: null, idNeuf: b.getState().forgerUnId, label: 'Réceptacle', objet: uid });

  it('se refuse sans réceptacle ; deux se choisissent avant le premier tour, et l’esprit habite le seul choisi', () => {
    const { banc, id } = lanceurDe(LIER, [], ['rubis-igne', 'rubis-igne', 'rubis-igne']);
    heros(banc).skills.find((k) => k.id === 'focalisation')!.advances = 200;
    unEsprit(banc);
    expect(refus(banc, LIER)).toBe('sansObjetVise');
    const [, premier, second] = rubis(banc).map((i) => i.uid);
    receptacle(banc, premier!);
    receptacle(banc, second!);
    banc.actions.focaliserLeSort(id, LIER);
    expect([etape(banc)?.kind, etape(banc)?.options?.map((o) => o.key)]).toEqual(['objetDuRituel', [premier, second, 'renoncer']]);
    jouer(banc, second);
    while (etape(banc)!.defaultChoice === 'focaliser') focaliser(banc);
    incanter(banc, REUSSI, LIER);
    draineCascade(banc.getState);
    expect(rubis(banc).map((i) => i.etat)).toEqual([undefined, { id: 'receptacle' }, { id: 'habite', esprit: 'elementaire-mineur' }]);
    expect(banc.getState().scene!.entities.filter((e) => e.kind === 'personnage' && !banc.getState().fichesDesPnj.some((f) => f.fiche.id === e.id && f.fiche.dead)), 'l’esprit a quitté la scène').toEqual([]);
  });

  it('le réceptacle perdu en cours de Rituel le fait échouer', () => {
    const { banc, id } = lanceurDe(LIER, [], ['rubis-igne']);
    unEsprit(banc);
    receptacle(banc, rubis(banc)[0]!.uid);
    banc.actions.focaliserLeSort(id, LIER);
    surLeTour(banc);
    poserLInventaire(heros(banc), heros(banc).items!.filter((i) => i.trappingId !== 'rubis-igne'));
    jouer(banc, 'focaliser');
    expect([etape(banc), rituelAuJournal(banc)]).toEqual([undefined, 1]);
  });
});

describe('Art de la malédiction, Lever une malédiction (VDM 12 l.33-52, l.329-346)', () => {
  const ART = 'art-de-la-malediction', LEVER = 'lever-une-malediction', DECRYPTER = 'decrypter-une-malediction';
  const objet = (b: Banc, id: string) => heros(b).items!.find((i) => i.trappingId === id)!;
  const ids = (b: Banc, id: string) => objet(b, id).qualities.map((q) => q.id);
  const focaliserTout = (b: Banc, de = REUSSI) => { while (etape(b)?.defaultChoice === 'focaliser') { jouer(b, 'focaliser'); while (etape(b) && etape(b)!.kind !== 'tourDuRituel') jouer(b, undefined, etape(b)!.kind === 'focalisation' ? REUSSI : de); } };
  const maitre = (sort: string, items: string[]) => {
    const ouvert = lanceurDe(sort, [], items);
    heros(ouvert.banc).skills.find((k) => k.id === 'focalisation')!.advances = 200;
    return ouvert;
  };

  it('le joueur désigne l’objet, donne une Blessure à jamais, puis choisit un Bienfait et un Méfait qui vont à l’objet', () => {
    const { banc, id } = maitre(ART, ['epee', 'corde']);
    const { max } = heros(banc).wounds;
    banc.actions.focaliserLeSort(id, ART);
    expect(etape(banc)?.kind).toBe('objetDuRituel');
    jouer(banc, objet(banc, 'epee').uid);
    expect(heros(banc).wounds.max).toBe(max - 1);
    while (etape(banc)!.kind !== 'tourDuRituel') jouer(banc);
    expect(expositionsDues(banc.getState())).toEqual([{ heroId: id, niveau: 'moderee' }]);
    focaliserTout(banc);
    incanter(banc, REUSSI, ART);
    const offerts: string[][] = [];
    const prendre = ['tranchant-maudit', 'chance-volee'];
    for (let i = 0; i < 50 && etape(banc); i++) {
      const cles = etape(banc)!.options?.map((o) => o.key) ?? [];
      const voulu = prendre.find((k) => cles.includes(k));
      if (voulu) offerts.push(cles);
      jouer(banc, voulu);
    }
    expect(offerts).toHaveLength(2);
    expect(offerts[0]).not.toContain('mailles-usurpees');
    expect(offerts[1]).not.toContain('bravoure-usurpee');
    expect(ids(banc, 'epee')).toEqual(['maudit', 'tranchant-maudit', 'chance-volee']);
    expect(ids(banc, 'corde')).toEqual([]);
  });

  it('échoué, il détruit l’objet (VDM 12 l.50), pas les autres', () => {
    const { banc, id } = maitre(ART, ['epee', 'corde']);
    banc.actions.focaliserLeSort(id, ART);
    jouer(banc, objet(banc, 'epee').uid);
    while (etape(banc)!.kind !== 'tourDuRituel') jouer(banc);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    expect([rituelAuJournal(banc), !objet(banc, 'epee') || !!objet(banc, 'epee').destroyed, !!objet(banc, 'corde').destroyed]).toEqual([1, true, false]);
  });

  /** Lance « Décrypter une malédiction » sur l'objet `cible` du lanceur. */
  const decrypter = (b: Banc, id: string, cible: string, de = REUSSI) => {
    b.actions.incanterLeSort(id, DECRYPTER, id);
    jeterLIncantation(b.getState());
    b.actions.jetImposerLeResultat('cascade', de, idDeLIncantation(b.getState()));
    b.actions.jetValider('cascade');
    expect(etape(b)?.kind).toBe('objetDuSort');
    jouer(b, objet(b, cible).uid);
    draineCascade(b.getState);
  };

  it('ne se lève que d’un objet que « Décrypter une malédiction » a révélé maudit (VDM 12 l.340), et l’arme reste Magique', () => {
    const { banc, id } = maitre(LEVER, ['epee-de-retenue', 'dague-voleuse-de-chance']);
    heros(banc).spells!.push(DECRYPTER);
    expect(refus(banc, LEVER), 'su maudit autrement ne suffit pas').toBe('sansObjetVise');
    decrypter(banc, id, 'epee-de-retenue');
    expect(objet(banc, 'epee-de-retenue').effetsDurables).toEqual(['malediction-decryptee']);
    expect(refus(banc, LEVER)).toBeUndefined();
    banc.actions.focaliserLeSort(id, LEVER);
    surLeTour(banc);
    focaliserTout(banc);
    incanter(banc, REUSSI, LEVER);
    draineCascade(banc.getState);
    expect([ids(banc, 'epee-de-retenue'), objet(banc, 'epee-de-retenue').effetsDurables]).toEqual([['magique'], undefined]);
    expect(ids(banc, 'dague-voleuse-de-chance')).toContain('maudit');
    expect(refus(banc, LEVER)).toBe('sansObjetVise');
  });

  it('un objet sain décrypté ne porte aucune trace', () => {
    const { banc, id } = maitre(LEVER, ['epee']);
    heros(banc).spells!.push(DECRYPTER);
    decrypter(banc, id, 'epee');
    expect(objet(banc, 'epee').effetsDurables).toBeUndefined();
  });

  it('chaque Round demande un Test de Calme ; manqué, il expose à la Corruption ; l’échec laisse l’objet maudit', () => {
    const { banc, id } = maitre(LEVER, ['epee-de-retenue']);
    objet(banc, 'epee-de-retenue').effetsDurables = ['malediction-decryptee'];
    banc.actions.focaliserLeSort(id, LEVER);
    jouer(banc, 'focaliser');
    while (etape(banc)!.kind !== 'tourDuRituel') jouer(banc, undefined, etape(banc)!.kind === 'focalisation' ? REUSSI : MANQUE);
    expect(expositionsDues(banc.getState())).toEqual([{ heroId: id, niveau: 'moderee' }]);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    expect([rituelAuJournal(banc), ids(banc, 'epee-de-retenue').includes('maudit'), !!objet(banc, 'epee-de-retenue').destroyed]).toEqual([1, true, false]);
  });
});

describe('Les Tests préalables de « Graver une pierre d’ogham » (VDM 12 l.226-240)', () => {
  const OGHAM = 'graver-une-pierre-d-ogham';
  const graveur = () => {
    const ouvert = lanceurDe(OGHAM, [['art', 'gravure']], ['bloc-de-granite']);
    heros(ouvert.banc).talents.push({ talentId: 'lire-ecrire', times: 1 });
    ouvert.banc.actions.focaliserLeSort(ouvert.id, OGHAM);
    return ouvert.banc;
  };

  it('Langue (Magick) puis Art (Gravure) réussis, le premier tour s’ouvre', () => {
    const banc = graveur();
    expect(testEtendu(banc.getState())?.teste).toMatchObject({ skill: { id: 'langue', spec: 'magick' } });
    jouerLeRound(banc, 1);
    expect(testEtendu(banc.getState())?.teste).toMatchObject({ skill: { id: 'art', spec: 'gravure' } });
    jouerLeRound(banc, 0);
    surLeTour(banc);
  });

  it('un seul manqué, même de peu, et le Rituel n’a pas lieu, sans conséquence', () => {
    const banc = graveur();
    poserLeDR(banc, 0, { reussi: false });
    banc.actions.jetValider('cascade');
    draineCascade(banc.getState);
    expect([etape(banc), rituelAuJournal(banc), objets(banc, 'bloc-de-granite')]).toEqual([undefined, 0, []]);
    expect(banc.getState().journal).toContainEqual(expect.objectContaining({ sorte: 'refus', raison: expect.objectContaining({ motif: 'rituelPrealableManque' }) }));
  });

  it('sa fenêtre fermée sans dé, le Rituel finit, et le journal le dit', () => {
    const banc = graveur();
    banc.actions.jetAnnuler('cascade');
    draineCascade(banc.getState);
    expect([etape(banc), rituelAuJournal(banc)]).toEqual([undefined, 0]);
    expect(banc.getState().journal).toContainEqual(expect.objectContaining({ sorte: 'refus', raison: expect.objectContaining({ motif: 'rituelPrealableManque' }) }));
  });

  it('exige Lire/Écrire et le bloc de granite', () => {
    const { banc } = lanceurDe(OGHAM, [['art', 'gravure']], []);
    expect(refus(banc, OGHAM)).toBe('conditionDeLancement');
    heros(banc).talents.push({ talentId: 'lire-ecrire', times: 1 });
    expect(refus(banc, OGHAM)).toBe('paiementEnObjetsRefuse');
  });
});

describe('Une pierre de pouvoir est une Qualité (VDM 77 l.22-29)', () => {
  const FICTIVE = 'pierre-fictive', LIER = 'lier-un-esprit-a-une-pierre-de-pouvoir';
  poserLeDataset('trappings', (livre) => [...livre, { ...livre.find((t) => t.id === 'rubis-igne')!, id: FICTIVE, label: 'Pierre fictive', qualities: [{ id: 'pierre-de-pouvoir', arg: 'vie' }] }] as never);
  const DOMAINES = { feu: ['l-egide-d-aqshy', 'corps-de-feu'], vie: ['almanach', 'chute-de-feuilles'] } as const;
  const PIERRES: [string, 'feu' | 'vie', string][] = [['rubis-igne', 'feu', 'empreint-d-aqshy'], [FICTIVE, 'vie', 'empreint-de-ghyran']];
  const pierre = (b: Banc, id: string) => objets(b, id)[0]!;
  /** Un sorcier du Feu et de la Vie qui tient la pierre `id`, habitée ou non. */
  const tenant = (id: string, habitee = false) => {
    const ouvert = ouvrir({ interlude: false, domaines: ['feu', 'vie'], sorts: [...DOMAINES.feu, ...DOMAINES.vie], objets: [id] });
    const { banc } = ouvert;
    banc.actions.equiperLObjet(pierre(banc, id).uid, true);
    expect(pierre(banc, id).equipped).toBe(true);
    if (habitee) applyOps(heros(banc), [{ op: 'poserLEtatDeLObjet', etat: { id: 'habite' }, esprit: { id: 'elementaire-mineur' } }], { catalogue: banc.getState().catalogue, auteurId: null, idNeuf: banc.getState().forgerUnId, objet: pierre(banc, id).uid });
    return ouvert;
  };
  const fenetre = (b: Banc) => idDeLIncantation(b.getState());
  /** Lance `sort`, la pierre dépensée ou non ; rend le DR du jet. */
  const lancer = (b: Banc, id: string, sort: string, depense: boolean) => {
    b.actions.incanterLeSort(id, sort, id);
    if (depense) b.actions.jetJouerLeModificateur('cascade', fenetre(b));
    b.actions.jetLancer('cascade', fenetre(b));
    b.actions.jetImposerLeResultat('cascade', REUSSI, fenetre(b));
    return incantationEnCours(b.getState())!.result!.sl;
  };

  it.each(PIERRES)('%s : tenue, le joueur la dépense pour +3 DR à un Sort de sa couleur, et elle se désintègre (VDM 77 l.27)', (p, d) => {
    const sans = tenant(p);
    const base = lancer(sans.banc, sans.id, DOMAINES[d][0], false);
    expect(objets(sans.banc, p), 'non jouée, elle reste').toHaveLength(1);
    const avec = tenant(p);
    expect(lancer(avec.banc, avec.id, DOMAINES[d][0], true)).toBe(base + 3);
    expect(objets(avec.banc, p)).toHaveLength(0);
  });

  it.each(PIERRES)('%s : rien à un Sort d’une autre couleur, ni rangée (VDM 77 l.27)', (p, d) => {
    const autre = tenant(p);
    autre.banc.actions.incanterLeSort(autre.id, DOMAINES[d === 'feu' ? 'vie' : 'feu'][0], autre.id);
    expect(fermeturesDuFlux(autre.banc.getState(), 'cascade', fenetre(autre.banc)).jouerLeModificateur).toBe('nonOffert');
    const rangee = tenant(p);
    rangee.banc.actions.equiperLObjet(pierre(rangee.banc, p).uid, false);
    rangee.banc.actions.incanterLeSort(rangee.id, DOMAINES[d][0], rangee.id);
    expect(fermeturesDuFlux(rangee.banc.getState(), 'cascade', fenetre(rangee.banc)).jouerLeModificateur).toBe('nonOffert');
  });

  it.each(PIERRES)('%s : sa lueur s’éteint au bout d’un an ou deux (VDM 77 l.26)', (p) => {
    const { banc } = tenant(p);
    banc.actions.avancerLeTemps(60);
    const terme = pierre(banc, p).qualities[0]!.jusquA!;
    expect([1, 2]).toContain(terme / (daysPerYear() * MINUTES_PER_DAY) | 0);
    banc.setState({ gameTime: terme - 30 });
    expect(pierre(banc, p).qualities).toHaveLength(1);
    banc.actions.avancerLeTemps(60);
    expect(pierre(banc, p).qualities).toEqual([]);
  });

  it.each(PIERRES)('%s : qui a la Seconde Vue l’identifie sans Test (VDM 77 l.26)', (p) => {
    const { banc } = tenant(p);
    pierre(banc, p).identified = false;
    heros(banc).talents = heros(banc).talents.filter((x) => x.talentId !== 'seconde-vue');
    banc.actions.evaluerLObjet(pierre(banc, p).uid, 'detection');
    expect(pierre(banc, p).identified).toBe(false);
    heros(banc).talents.push({ talentId: 'seconde-vue', times: 1 });
    banc.actions.evaluerLObjet(pierre(banc, p).uid, 'detection');
    expect([pierre(banc, p).identified, etape(banc)]).toEqual([undefined, undefined]);
  });

  it.each(PIERRES)('%s : habitée, elle rend Empreint qui la tient, et lui seul (VDM 77 l.28)', (p, _d, talent) => {
    const { banc } = tenant(p, true);
    const empreint = () => effectiveTalents(heros(banc), banc.getState().catalogue).some((x) => x.talentId === talent);
    expect(empreint()).toBe(true);
    banc.actions.equiperLObjet(pierre(banc, p).uid, false);
    expect(empreint()).toBe(false);
  });

  it.each(PIERRES)('%s : habitée, elle retient un Sort de sa couleur, le libère sans Test à +0 DR, reste entière et l’oublie (VDM 77 l.29)', (p, d) => {
    const { banc, id } = tenant(p, true);
    const { uid } = pierre(banc, p);
    const [sort] = DOMAINES[d];
    expect(gestesDeLObjet(banc.getState(), id, uid)!.ecrire!.choix.map((c) => c.cible.id).sort()).toEqual([...DOMAINES[d]].sort());
    banc.actions.incanterLeSort(id, sort, id, uid);
    jeterLIncantation(banc.getState());
    banc.actions.jetImposerLeResultat('cascade', REUSSI, fenetre(banc));
    banc.actions.jetValider('cascade');
    draineCascade(banc.getState);
    expect(pierre(banc, p).sortRetenu).toBe(sort);
    heros(banc).spells = [];
    expect(gestesDeLObjet(banc.getState(), id, uid)!.lire!.refus).toBeNull();
    banc.actions.incanterLeSort(id, sort, id, uid);
    expect(incantationEnCours(banc.getState())!.result).toMatchObject({ cast: true, sansTest: true, sl: 0 });
    banc.actions.jetValider('cascade');
    draineCascade(banc.getState);
    expect([objets(banc, p).length, pierre(banc, p).sortRetenu]).toEqual([1, undefined]);
  });

  it('créée par son Rituel, elle reçoit un esprit (VDM 77 l.28 ; VDM 12 l.366-374)', () => {
    const { banc, id } = ouvrir({ interlude: false, domaines: ['feu'], sorts: [LIER], objets: [] });
    const creer = spellOps(sortDe(banc, 'creer-une-pierre-de-pouvoir').effects, 'caster');
    const deFeu = creer.slice(creer.findIndex((o) => o.op === 'giveTrapping' && o.objet?.id === 'rubis-igne')).slice(0, 1);
    applyOps(heros(banc), deFeu, { catalogue: banc.getState().catalogue, auteurId: null, idNeuf: banc.getState().forgerUnId });
    avecPresents(banc, ['elementaire-mineur', 1]);
    expect(refus(banc, LIER)).toBeUndefined();
    heros(banc).skills.find((k) => k.id === 'focalisation')!.advances = 200;
    banc.actions.focaliserLeSort(id, LIER);
    while (etape(banc) && etape(banc)!.kind !== 'tourDuRituel') jouer(banc);
    while (etape(banc)!.defaultChoice === 'focaliser') focaliser(banc);
    incanter(banc, REUSSI, LIER);
    draineCascade(banc.getState);
    expect(pierre(banc, 'rubis-igne')).toMatchObject({ etat: { id: 'habite', esprit: 'elementaire-mineur' }, lieurDeLEsprit: id });
  });

  describe('brisée, elle libère son esprit (VDM 77 l.29)', () => {
    const briser = (p: string, lie: boolean) => {
      const { banc, id } = tenant(p, true);
      if (!lie) pierre(banc, p).lieurDeLEsprit = 'parti';
      const { uid } = pierre(banc, p);
      expect(gestesDeLObjet(banc.getState(), id, uid)!.liberer!.refus).toBeNull();
      banc.actions.libererLOccupant(uid);
      draineCascade(banc.getState);
      expect(!pierre(banc, p) || !!pierre(banc, p).destroyed).toBe(true);
      return { banc, esprits: [...invocationsEnScene(banc.getState()), ...(banc.getState().battle?.combatants.filter((c) => c.summon) ?? [])] };
    };
    it.each(PIERRES)('%s : près de qui l’a lié, il lui obéit, le temps de son Bonus de Force Mentale', (p) => {
      const { banc, esprits } = briser(p, true);
      expect(esprits.map((c) => [campOf(c), c.summon!.byId])).toEqual([['groupe', heros(banc).id]]);
      expect(esprits[0]!.summon!.expiresAtTime).toBe(banc.getState().gameTime + 6 * MINUTES_PER_DAY);
    });
    it('sinon il disparaît, attaque ou obéit, selon le dé', () => {
      const vus = new Set<string>();
      for (let graine = 0; graine < 40 && vus.size < 3; graine++) {
        const { banc, id } = tenant('rubis-igne', true);
        pierre(banc, 'rubis-igne').lieurDeLEsprit = 'parti';
        banc.getState().ensemencerLeTirage(graine);
        banc.actions.libererLOccupant(pierre(banc, 'rubis-igne').uid);
        draineCascade(banc.getState);
        const venus = [...invocationsEnScene(banc.getState()), ...(banc.getState().battle?.combatants.filter((c) => c.summon) ?? [])];
        const attendus = banc.getState().party.find((c) => c.id === id)!.appelsEnAttente?.length;
        vus.add(venus[0] ? campOf(venus[0]) : attendus ? 'ennemis' : 'aucun');
      }
      expect([...vus].sort()).toEqual(['aucun', 'ennemis', 'groupe']);
    });
  });
});
