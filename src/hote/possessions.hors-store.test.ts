/** Les porteurs et le navire dans la fiche partagée du groupe. MyEdO/game#5236, #614, #267 */
import { lotOuvert } from '../noyau/cargaison.testkit';
import { avanceEtapeCascade } from '../noyau/cascade.testkit';
import { expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ouvrirLeBanc } from '../noyau/banc.testkit';
import { piecesDeSerie } from '../noyau/monde/coqueDeCampagne';
import type { NavirePossede } from '../engine/possession';
import { lancerLeScenario } from '../noyau/lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { scenario } from '../scenes/test-scenarios/14-voyage-maritime';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import type { Entite } from './elements';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { emptyScene } from '../noyau/monde/sceneNeuve';

it('les deux membres retrouvent la cogue commune, seul le propriétaire voit ses bêtes, véhicules et navires privés', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const [capitaine, timoniere] = getState().party;
  const bien = { ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' } as const, items: [] };
  actions.ajouterLaPossession({ ...bien, nature: 'bete', ref: { id: 'chien' }, label: 'Pistache' });
  actions.ajouterLaPossession({ ...bien, nature: 'vehicule', vehicleId: 'charrette' });
  actions.ajouterLaPossession({ ...bien, nature: 'navire', vehicleId: 'barque-fluviale', label: 'Bise',
    jauges: moralDeTest({ score: 60 }) });
  const biensDe = (porteur: string) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    const z = zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur } }, null, []);
    return z['fiche.sections'].find((x) => x.id === 'section/possessions')!.elements
      .filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('bien/'));
  };
  const auCapitaine = biensDe(capitaine.id);
  const aLaTimoniere = biensDe(timoniere.id);
  for (const nom of ['Pistache', 'Charrette', 'Bise']) {
    expect(auCapitaine.some((b) => b.nom === nom)).toBe(true);
    expect(aLaTimoniere.some((b) => b.nom === nom)).toBe(false);
  }
  for (const biens of [auCapitaine, aLaTimoniere]) {
    const cogue = biens.find((b) => b.id === `bien/${getState().vessel!.uid}`)!;
    expect(cogue.nom).toBe('Cogue');
    expect(cogue.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'blessures', valeur: '15 / 50' }),
      expect.objectContaining({ id: 'moral', valeur: '75' }),
      expect.objectContaining({ id: 'eau', valeur: '2900' }),
    ]));
  }
});

it('ouvre la cale, déplace une partie du lot et relit les traits, les améliorations et la charge du véhicule', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const [capitaine, timoniere] = getState().party;
  const charrette = actions.ajouterLaPossession({
    ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: 'charrette',
  });
  setState({ vessel: { ...getState().vessel!, cargo: [{ uid: 'laine', cargoId: 'laine-mer', enc: 40, basePriceGold: 1 }], upgrades: [{ id: 'clinfoc' }] } });
  const dossier = (objet: string, porteur = capitaine.id) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur, objet } }, null, [])['fiche.objet'][0]?.elements;
  };
  const navire = `bien/${getState().vessel!.uid}`;
  const panneau = (objet: string, id = 'contenu') => dossier(objet).find((e): e is Entite => e.type === 'entite' && e.id === id)!.elements;
  expect(panneau(navire, 'volets')).toContainEqual(expect.objectContaining({
    id: 'volet/charge', jeu: { fiche: { porteur: capitaine.id, objet: `${navire}/charge` } },
  }));
  expect(panneau(navire, 'profil')).toContainEqual(expect.objectContaining({ libelle: 'Cap', valeur: '300' }));
  expect(panneau(`${navire}/ameliorations`)).toContainEqual(expect.objectContaining({ nom: 'Clinfoc' }));
  expect(panneau(`${navire}/equipage`)).toContainEqual(expect.objectContaining({ id: 'voiles', valeur: '8' }));
  expect(panneau(`${navire}/charge`)).toContainEqual(expect.objectContaining({ nom: 'Laine', elements: expect.arrayContaining([
    expect.objectContaining({ verbe: 'deplacerLaCargaison', champs: [
      expect.objectContaining({ valeur: 'laine' }), expect.objectContaining({ valeur: charrette }), expect.objectContaining({ min: 1, max: 25 }),
    ] }),
  ]) }));
  actions.deplacerLaCargaison('laine', charrette, 20);
  // MDG 54 l.21-37 : la cale (20), la charrette qui suit son propriétaire à bord (10 + 20) et les 4 héros Moyens en surnombre (24).
  expect(panneau(navire, 'identite')).toContainEqual(expect.objectContaining({ id: 'charge', courant: 74 }));
  expect(panneau('bien/' + charrette, 'identite')).toContainEqual(expect.objectContaining({ id: 'charge', courant: 20, max: 25 }));
  expect(dossier('bien/' + charrette, timoniere.id)).toBeUndefined();
  expect(panneau('bien/' + charrette, 'gestes')).not.toContainEqual(expect.objectContaining({ id: 'confirmer' }));
  expect(panneau('bien/' + charrette + '/abandon')).toContainEqual(expect.objectContaining({
    id: 'confirmer', jeu: { type: 'cederLaPossession', args: [charrette] },
  }));
});

it('l’état d’un navire dit les pièces de ses postes, l’engin de leur propriétaire offre d’en remplacer une (MyEdO/game#7899)', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const capitaine = getState().party[0];
  const bien = { ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' } as const, items: [] };
  const corbeau = actions.ajouterLaPossession({ ...bien, nature: 'navire', vehicleId: 'navire-corbeau', jauges: moralDeTest({ score: 60 }) });
  const baliste = actions.ajouterLaPossession({ ...bien, nature: 'engin', trappingId: 'baliste-faucheuse' });
  const partie = (uid: string, id: string) => {
    const s = getState(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    const vu = zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur: capitaine.id, objet: `bien/${uid}` } }, null, [])['fiche.objet'][0]!.elements;
    return vu.find((e): e is Entite => e.type === 'entite' && e.id === id)!.elements;
  };
  const pieces = () => partie(corbeau, 'contenu').flatMap((e) => (e.type === 'puce' && e.id.startsWith('piece/') ? [[e.couple!.rubrique, e.couple!.valeur]] : []));
  const entieres = pieces();
  expect(entieres).toEqual(expect.arrayContaining([['Baliste faucheuse (bâbord)', '6'], ['Baliste faucheuse (tribord)', '6']]));
  const liste = partie(baliste, 'gestes').find((e) => e.id === 'armement');
  expect(liste).toMatchObject({ type: 'liste', valeurs: expect.arrayContaining([expect.objectContaining({
    libelle: 'Baliste faucheuse (bâbord), Navire corbeau', page: expect.objectContaining({ nom: 'Baliste faucheuse (bâbord)', elements: expect.arrayContaining([expect.objectContaining({ id: 'modele', valeur: 'Navire corbeau' })]) }),
  })]) });
  const premiere = piecesDeSerie(getState().possessions.find((p): p is NavirePossede => p.uid === corbeau)!, getState().catalogue)[0].piece;
  setState((s) => ({ possessions: s.possessions.map((p) => (p.uid === corbeau ? { ...p, pieces: [{ ...premiere, item: { ...premiere.item, destroyed: true } }] } as NavirePossede : p)) }));
  expect(pieces()).toHaveLength(entieres.length + 1);
  expect(pieces()).toContainEqual(['Baliste faucheuse (bâbord)', '1 · Détruite']);
});

it('renomme la bête du propriétaire et la débarque par le dossier du navire qui la porte', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const porteur = getState().party[0].id;
  const bien = { ownerId: porteur, location: { kind: 'avec-son-proprietaire' } as const, items: [] };
  const bete = actions.ajouterLaPossession({ ...bien, nature: 'bete', ref: { id: 'mule' } });
  const navire = actions.ajouterLaPossession({ ...bien, nature: 'navire', vehicleId: 'cogue',
    jauges: moralDeTest({ score: 60 }) });
  const ouvrir = (uid: string) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur, objet: 'bien/' + uid } }, null, [])['fiche.objet'][0];
  };
  actions.renommerLaPossession(bete, 'Marguerite');
  expect(ouvrir(bete).nom).toBe('Marguerite');
  const sequelles = () => (ouvrir(bete).elements.find((e) => e.id === 'contenu') as Entite).elements.find((e) => e.id === 'sequelles');
  expect(sequelles()).toBeUndefined();
  setState((s) => ({ possessions: s.possessions.map((x) => (x.uid === bete && x.nature === 'bete' ? { ...x, mountInjuries: ['boiteux', 'patte-brisee'] } : x)) }));
  expect(sequelles()).toMatchObject({ elements: [
    { nom: 'Boiteux', elements: [{ id: 'texte', texte: expect.stringContaining('la moitié de sa vitesse de marche') }] }, { nom: 'Patte (Jambe) brisée' },
  ] });
  expect(ouvrir(bete).elements).toContainEqual(expect.objectContaining({
    id: 'profil', elements: expect.arrayContaining([expect.objectContaining({ id: 'profil/m' })]),
  }));
  actions.embarquer(bete, navire);
  const aBord = ouvrir(navire + '/charge');
  expect(aBord.elements).toContainEqual(expect.objectContaining({ id: 'contenu', elements: expect.arrayContaining([
    expect.objectContaining({ id: 'abord', elements: [expect.objectContaining({ nom: 'Marguerite', elements: expect.arrayContaining([
      expect.objectContaining({ jeu: { type: 'debarquer', args: [bete] }, refus: null }),
    ]) })] }),
  ]) }));
  actions.debarquer(bete);
  expect(getState().possessions.find((x) => x.uid === bete)?.location.kind).toBe('avec-son-proprietaire');
});

it('le dossier dit ce que la maquette dessine : compteurs nommés, mesures, titre et signes du profil, pictos des traits, porteurs visés ouverts', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const capitaine = getState().party[0];
  const bien = { ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' } as const, items: [] };
  const mule = actions.ajouterLaPossession({ ...bien, nature: 'bete', ref: { id: 'mule' } });
  const diligence = actions.ajouterLaPossession({ ...bien, nature: 'vehicule', vehicleId: 'diligence' });
  actions.ajouterLaPossession({ ...bien, nature: 'navire', vehicleId: 'cogue', label: 'La Sterne',
    jauges: moralDeTest({ score: 60 }) });
  setState({ vessel: { ...getState().vessel!, cargo: [{ uid: 'sel', cargoId: 'laine-mer', enc: 40, basePriceGold: 1 }] } });
  const part = (objet: string, id: string) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur: capitaine.id, objet } }, null, [])['fiche.objet'][0].elements
      .find((e): e is Entite => e.type === 'entite' && e.id === id)!;
  };
  const cogue = `bien/${getState().vessel!.uid}`;
  // Le scénario épingle ses quatre héros à un rôle d'équipage (`shipRole`).
  expect(part(cogue, 'identite').compteurs).toEqual([
    expect.objectContaining({ libelle: 'Équipage', valeur: '15' }), expect.objectContaining({ libelle: 'Aux voiles', valeur: '8' }),
    expect.objectContaining({ libelle: 'Héros à un poste', valeur: '4' }),
  ]);
  expect(part(cogue, 'identite').elements).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'blessures', libelle: 'Coque' }), expect.objectContaining({ id: 'moral', texte: '75' }),
    expect.objectContaining({ id: 'charge', libelle: 'Cale' }), expect.objectContaining({ id: 'longueur', libelle: '25 mètres', valeur: null }),
  ]));
  expect(part(cogue, 'profil')).toMatchObject({ nom: 'Profil du navire' });
  expect(part(cogue, 'profil').elements).toContainEqual(expect.objectContaining({ libelle: 'Man', valeur: '−1' }));
  expect(part(cogue, 'contenu').elements).toContainEqual(expect.objectContaining({ id: 'traits', elements: [
    expect.objectContaining({ nom: 'Peu maniable', icone: 'action/tenir-la-barre' }), expect.objectContaining({ nom: 'Robuste', icone: 'nautique/coque' }),
  ] }));
  const vers = part(`${cogue}/charge`, 'contenu').elements.flatMap((e) => (e.type === 'entite' ? e.elements : []))
    .find((e) => e.type === 'formulaire' && e.champs.some((c) => 'valeur' in c && c.valeur === diligence));
  expect(vers).toMatchObject({ page: { nom: 'Diligence', elements: expect.arrayContaining([
    expect.objectContaining({ type: 'icone', id: 'figure/vehicule', icone: 'voyage/diligence' }),
    expect.objectContaining({ id: 'proprietaire', valeur: capitaine.label }),
    expect.objectContaining({ id: 'charge', courant: 0, max: 80 }),
  ]) } });

  expect(part('bien/' + mule, 'identite').compteurs).toEqual([
    expect.objectContaining({ libelle: 'Enc de charge' }), expect.objectContaining({ libelle: 'Enc de place à bord' }),
    expect.objectContaining({ libelle: 'Mouvement', valeur: '4' }),
  ]);
  expect(part('bien/' + mule, 'identite').elements).toContainEqual(expect.objectContaining({ id: 'charge', libelle: 'Charge' }));
  expect(part('bien/' + mule, 'profil')).toMatchObject({ nom: 'Profil de la bête' });
  expect(part('bien/' + mule, 'contenu').elements).toContainEqual(expect.objectContaining({ id: 'traits', elements: expect.arrayContaining([
    expect.objectContaining({ nom: 'Dressé (Trait)', icone: 'voyage/dresse' }), expect.objectContaining({ nom: 'Nerveux', icone: 'voyage/nerveux' }),
  ]) }));
  expect(part('bien/' + mule, 'gestes').elements).toContainEqual(expect.objectContaining({ id: 'embarquement', valeurs: [
    expect.objectContaining({ libelle: 'La Sterne', page: expect.objectContaining({ elements: expect.arrayContaining([
      expect.objectContaining({ type: 'icone', id: 'figure/navire' }), expect.objectContaining({ id: 'modele', valeur: 'Cogue' }),
      expect.objectContaining({ id: 'charge', courant: 0, max: 300 }),
    ]) }) }),
  ] }));

  expect(part('bien/' + diligence, 'identite').compteurs).toEqual([
    expect.objectContaining({ libelle: 'Enc de chargement', valeur: '80' }), expect.objectContaining({ libelle: 'Enc du véhicule', valeur: '100' }),
    expect.objectContaining({ libelle: 'Bêtes de trait', valeur: '2-4' }),
  ]);
  expect(part('bien/' + diligence, 'identite').elements).toContainEqual(expect.objectContaining({ id: 'charge', libelle: 'Chargement' }));
  expect(part('bien/' + diligence, 'profil')).toMatchObject({ nom: 'Profil du véhicule' });
  expect(part('bien/' + diligence, 'profil').elements).toContainEqual(expect.objectContaining({ id: 'profil/Att', detail: 'Attelage : 2-4 bêtes' }));
  expect(part('bien/' + diligence, 'profil').elements).toContainEqual(expect.objectContaining({ id: 'profil/Ch', libelle: 'Ch', detail: 'Chargement' }));
  const attelage = (vehicleId: string) => {
    const bienNeuf = `bien/${actions.ajouterLaPossession({ ...bien, nature: 'vehicule', vehicleId })}`;
    return [part(bienNeuf, 'identite').compteurs!, part(bienNeuf, 'profil').elements].map((els) => els[els.length - 1]).map((e) => e.type === 'puce' && [e.libelle, e.valeur, e.detail]);
  };
  expect(attelage('charrette'), 'EDOC 044 l.52').toEqual([['Bête de trait', '1', null], ['Att', '1', 'Attelage : 1 bête']]);
  expect(attelage('chaise'), 'EDOC 044 l.54').toEqual([['Porteurs', '2', null], ['Por', '2', 'Porteurs : 2']]);
});

it('le dossier écrit pour le kit ce que la maquette dessine (MyEdO/game#7200)', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const capitaine = getState().party[0];
  const bien = { ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' } as const, items: [] };
  const sterne = actions.ajouterLaPossession({ ...bien, nature: 'navire', vehicleId: 'cogue', label: 'La Sterne', jauges: moralDeTest({ score: 60 }) });
  const mule = actions.ajouterLaPossession({ ...bien, nature: 'bete', ref: { id: 'mule' } });
  actions.embarquer(mule, sterne);
  const part = (objet: string, id: string) => {
    const s = getState();
    return zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), { fiche: { porteur: capitaine.id, objet } }, null, [])['fiche.objet'][0].elements
      .find((e): e is Entite => e.type === 'entite' && e.id === id)!;
  };
  const cogue = `bien/${getState().vessel!.uid}`;
  expect(part(cogue, 'identite').elements).toContainEqual(expect.objectContaining({ id: 'nature', couple: { rubrique: 'Navire à voile', valeur: '' } }));
  expect(part(cogue, 'contenu').elements).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'salissures', libelle: 'Salissures', valeur: '0', couple: { rubrique: 'Salissures', valeur: 'aucune' } }),
    expect.objectContaining({ id: 'eau', couple: { rubrique: 'Eau douce', valeur: expect.stringMatching(/ L$/) } }),
    expect.objectContaining({ id: 'vivres', couple: { rubrique: 'Vivres', valeur: expect.stringMatching(/ rations$/) } }),
  ]));
  const abord = part(`bien/${sterne}/charge`, 'contenu').elements.find((e): e is Entite => e.type === 'entite' && e.id === 'abord')!;
  expect(abord.elements[0]).toMatchObject({ id: 'bien/0', elements: expect.arrayContaining([
    expect.objectContaining({ type: 'icone', id: 'figure/bete' }), expect.objectContaining({ id: 'modele', valeur: 'Mule' }), expect.objectContaining({ id: 'proprietaire', valeur: capitaine.label }),
  ]) });
  const abandon = part(`bien/${sterne}/abandon`, 'contenu');
  expect([abandon.elements.map((e) => e.id), abandon.page?.id, abandon.page?.elements.map((e) => e.id)]).toEqual([['perte', 'confirmer'], 'etat', expect.arrayContaining(['salissures', 'avaries'])]);
});

it('à quai, Entrée reste sur la fermeture du port malgré les formulaires de recrutement et de vivres', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  for (let i = 0; i < 20 && getState().pendingCascade; i++) avanceEtapeCascade(getState);
  actions.ouvrirLePort();
  if (lotOuvert(getState())) actions.jetValider('cascade');
  const etat = getState();
  const p = projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  const zones = zonesDeLEcran(etat, p, fenetreADessiner(etat), null, null, []);
  const services = zones['fenetre.corps'].flatMap((e) => e.type === 'entite' ? e.elements : []);
  expect(services.flatMap((e) => e.type === 'formulaire' && e.principal ? [e.verbe] : []))
    .toEqual(expect.arrayContaining(['recruterLEquipage', 'avitaillerLeNavire']));
  expect([...zones['fenetre.gestes'], ...services].filter((e) => 'focus' in e && e.focus).map((e) => e.id))
    .toEqual(['fenetreFermer@port']);
});

it.each([
  { cas: 'quatre héros Moyens, leur cheval Grand et 11 inscrits', petits: 0, cheval: true, attendu: '18 sur 15' },
  { cas: 'un héros Petit, trois Moyens et 11 inscrits, l’espace entamé compté entier', petits: 1, cheval: false, attendu: '15 sur 15' },
])('la puce Équipage du navire compte les espaces occupés à bord : $cas (MDG 54 l.21-37)', ({ petits, cheval, attendu }) => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const [capitaine] = getState().party;
  setState({
    party: getState().party.map((h, i) => (i < petits ? { ...h, size: 'petite' } : h)),
    vessel: { ...getState().vessel!, crew: [{ role: 'mousse', count: 11 }] },
  });
  if (cheval) actions.ajouterLaPossession({ ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'bete',
    ref: { custom: { type: 'statblock', label: 'Cheval', char: {}, traits: [{ id: 'taille', arg: 'Grande' }] } } } as never);
  const s = getState();
  const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  const equipage = zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur: capitaine.id, objet: `bien/${s.vessel!.uid}/equipage` } }, null, [])['fiche.objet'][0]
    .elements.find((e): e is Entite => e.type === 'entite' && e.id === 'contenu')!.elements;
  expect(equipage).toContainEqual(expect.objectContaining({ id: 'equipage', valeur: attendu }));
});

it('la bête porte son portrait à son dossier, au transfert et à bord, un véhicule et un navire aucun ; un Trait sans icône en donnée reçoit celle d’une chose de règle (#7465)', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const capitaine = getState().party[0];
  const bien = { ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' } as const, items: [] };
  const mule = actions.ajouterLaPossession({ ...bien, nature: 'bete', ref: { id: 'mule' }, label: 'Pistache' });
  const familier = actions.ajouterLaPossession({ ...bien, nature: 'bete', ref: { id: 'familier-de-combat' } });
  const charrette = actions.ajouterLaPossession({ ...bien, nature: 'vehicule', vehicleId: 'charrette' });
  const sterne = actions.ajouterLaPossession({ ...bien, nature: 'navire', vehicleId: 'cogue', label: 'La Sterne', jauges: moralDeTest() });
  setState({ vessel: { ...getState().vessel!, cargo: [{ uid: 'sel', cargoId: 'laine-mer', enc: 40, basePriceGold: 1 }] } });
  const part = (objet: string, id: string) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur: capitaine.id, objet } }, null, [])['fiche.objet'][0].elements
      .find((e): e is Entite => e.type === 'entite' && e.id === id)!.elements;
  };
  const portraits = (e: Pick<Entite, 'elements'>) => e.elements.flatMap((x) => (x.type === 'portrait' ? [x.combattant] : []));
  const identite = (uid: string) => portraits({ elements: part(`bien/${uid}`, 'identite') });
  expect([identite(mule), identite(charrette), identite(sterne)]).toEqual([[mule], [], []]);

  const lot = part(`bien/${getState().vessel!.uid}/charge`, 'contenu').find((e): e is Entite => e.type === 'entite' && e.id === 'lot/0')!;
  const destinations = Object.fromEntries(lot.elements.flatMap((e) => (e.type === 'formulaire' ? [[e.page!.nom, portraits(e.page!)]] : [])));
  expect(destinations).toMatchObject({ Pistache: [mule], Charrette: [] });

  actions.embarquer(mule, sterne);
  actions.embarquer(charrette, sterne);
  const abord = part(`bien/${sterne}/charge`, 'contenu').find((e): e is Entite => e.type === 'entite' && e.id === 'abord')!;
  expect(abord.elements.map((e) => e.type === 'entite' && [e.nom, portraits(e), ...['figure/', 'modele', 'proprietaire', 'place'].map((id) => { const x = e.elements.find((y) => y.id.startsWith(id)); return x?.type === 'icone' ? x.id : x?.type === 'puce' && x.valeur; })])).toEqual([
    ['Pistache', [mule], 'figure/bete', 'Mule', capitaine.label, expect.any(String)], ['Charrette', [], 'figure/vehicule', 'Charrette', capitaine.label, expect.any(String)],
  ]);

  const traits = part(`bien/${familier}`, 'contenu').find((e): e is Entite => e.type === 'entite' && e.id === 'traits')!.elements;
  const icones = Object.fromEntries(traits.map((e) => (e.type === 'entite' ? [e.nom, e.icone] : [])));
  expect(icones).toMatchObject({ 'Familier créé': 'mecanique/invocation', Magique: 'interface/etoile' });
});

it('dit ce qui s’ôte avec la doublure, et offre d’ouvrir puis de fermer la visière du casque', () => {
  const catalogue = catalogueDuBanc({ 'armures-ade3': true });
  const { getState, setState } = ouvrirLeBanc({ catalogue });
  const porte = (id: string) => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogue), id, 'objet de test'), uid: id, equipped: true });
  setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe', items: ['doublure', 'brassards', 'armet'].map(porte) })], scene: emptyScene('place', 4, 4), partyPos: { x: 1, y: 1 } });
  const dossier = (objet: string) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur: 'h', objet } }, null, [])['fiche.objet'][0].elements;
  };
  expect(dossier('doublure')).toContainEqual(expect.objectContaining({ id: 'emporte', texte: 'S’ôte avec : Brassards' }));
  expect(dossier('brassards').some((e) => e.id === 'emporte' || e.id === 'visiere')).toBe(false);
  expect(dossier('armet')).toContainEqual(expect.objectContaining({ id: 'visiere', libelle: 'Ouvrir la visière' }));
  getState().basculerLaVisiere('armet');
  expect(dossier('armet')).toContainEqual(expect.objectContaining({ id: 'visiere', libelle: 'Fermer la visière' }));
});
