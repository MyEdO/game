/** L’écran des conversations, de l’interlude, des fiches et des décisions. */
import { formatSpellDuration, formatSpellRange, formatSpellTarget } from '../engine/spellRangeFormat';
import { entreeDeNarration } from '../engine/journal';
import { offertASonEdition } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { lignesDuJournal, zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { ACTIONS, apercuDuPreview, type Jeu, type LigneDuJournal } from '../noyau/index';
import { catalogueDu } from '../engine/catalogueDu';
import { jaugeDuMoral } from '../engine/crewMorale';
import { ev } from '../noyau/combatLog';
import { ACTIVITIES } from '../data';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import type { Bouton, Entite } from './elements';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from '../noyau/banc.testkit';
import { adversaireDeCourse } from '../noyau/pursuit.testkit';
import { ouvrirLaPoursuite } from '../noyau/pursuitFlow';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';
import { naitreDOffice } from '../noyau/cascade.testkit';
import { auContact, combatReduit, heroDuDuel, reluDans } from '../noyau/combatDeTest.testkit';
import { setEngaged } from '../engine/engagement';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { PROJECTILE_DE_ZONE, poserLesSorts, sortDeTest } from '../noyau/sortDeTest.testkit';
import { materialiserLaBarre } from '../noyau/dispositionConsole';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { poserLEtat } from '../engine/poseDesEtats';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemLabel } from '../engine/items/don';
import { ouvrirDialogue } from '../noyau/dialogue';
import type { Dialogue } from '../noyau/monde/scene';
import { bancDeLInterlude } from '../noyau/interlude.testkit';
import { craftCatalog, orderCatalog } from '../engine/activities';
import { learnableTalents } from '../engine/apprentissage';
import { argentEnMots, formatMoney, fromBrass, toBrass } from '../engine/money';
import { coutDUnJour } from '../engine/trainDeVie';
import { reglerLaPartie, retablirLaPartie } from '../noyau/reglesDeLaPartie.testkit';
import type { Choix } from './elements';
import { prendreLaVoie } from '../noyau/rompreLeContact.testkit';
import { lancerLAttaque } from '../noyau/attaque.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { CATALOGUE } from './ecranDeTest.testkit';
import { emptyScene } from '../noyau/monde/sceneNeuve';
import { joue } from '../engine/effetsDActivite';
import type { ActiveEffect } from '../engine/effetActif';
import { EMPTY_FLOW } from '../engine/flowCore';

describe('la conversation à l’écran (`Projection.conversation`, #4574)', () => {
  it('chaque réponse en bouton : son Test annoncé, son libellé, puis son coût ; l’orateur par son nom', () => {
    const gustav = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Gustav', seed: 11 }), { gold: 0, silver: 0, brass: 0 }, idsDeTest);
    const scene = { ...emptyScene('s', 4, 4), entities: [{ id: 'aubergiste', kind: 'personnage', creature: { id: 'humain' }, label: 'Isolde', pos: { x: 1, y: 1 } }] } as Jeu['scene'];
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [gustav], scene } as Partial<Jeu> });
    const sonder = { kind: 'test', test: { skill: { id: 'intuition' }, difficulty: 'difficile', label: 'Quelque chose cloche' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } };
    const dialogue = { id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Une chambre ?', choix: [
      { id: 'sonder', label: 'La sonder', flow: sonder },
      { id: 'chambre', label: 'Prendre une chambre', price: { montant: { brass: 60 }, payeur: 'groupe' } },
      { id: 'partir', label: 'Partir' },
    ] }] } as unknown as Dialogue;
    banc.setState({ dialogue: ouvrirDialogue(banc.getState(), dialogue, 'aubergiste') });
    const etat = banc.getState();
    const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
    expect(zones['dialogue.orateur'].map((l) => l.texte)).toEqual(['Isolde']);
    expect(zones['dialogue.reponses'].map((b) => [b.id, b.libelle, b.refus])).toEqual([
      ['reponse/sonder', '[Intuition — Difficile (−20)] La sonder', null],
      ['reponse/chambre', 'Prendre une chambre 5/–', 'Pas assez d’argent : il faut 5 pistoles.'],
      ['reponse/partir', 'Partir', null],
    ]);
  });
});

describe('l’interlude à l’écran (`Projection.interlude`, #4574)', () => {
  const corps = (etat: Jeu) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'];

  it('sous la règle `argent-a-gaspiller`, la clôture annonce la perte des bourses tant que le groupe garde des pièces hors de la banque', () => {
    const { banc, id } = bancDeLInterlude();
    reglerLaPartie('argent-a-gaspiller', true);
    const alerte = () => corps(banc.getState()).find((e) => e.id === 'repit/cloture');
    expect(alerte()).toMatchObject({ ton: 'alerte', texte: t('ecran.repit.cloture', { montant: formatMoney(fromBrass(2400)) }) });
    banc.actions.deposerALaBanque(id, 'planque', 2400);
    expect(alerte()).toBeUndefined();
    retablirLaPartie('argent-a-gaspiller');
  });

  it('sans la règle `argent-a-gaspiller`, la clôture n’annonce aucune perte et la bourse ne paie que les jours de repos (LDB 57 l.36 ; MyEdO/game#7129)', () => {
    const { banc, id } = bancDeLInterlude();
    const heros = () => banc.getState().party.find((h) => h.id === id)!;
    const [avant, coutDuJour, jour] = [toBrass(bourseOf(heros())), coutDUnJour(heros(), banc.getState().catalogue), banc.getState().lastUpkeepDay];
    expect(corps(banc.getState()).find((e) => e.id === 'repit/cloture')).toBeUndefined();
    banc.actions.fenetreValider('interlude');
    expect(toBrass(bourseOf(heros()))).toBe(avant - (banc.getState().lastUpkeepDay - jour) * coutDuJour);
  });

  /** Le héros de l'interlude à l'écran, chacun de ses choix par son libellé. */
  const choixDuHeros = (etat: Jeu, id: string) => {
    const heros = corps(etat).find((e): e is Entite => e.id === `repit/${id}`)!;
    return (id: string) => heros.elements.find((e): e is Choix => e.id === id)!.valeurs.map((v) => v.libelle);
  };

  it.each([['4e', undefined], ['5e', '5e']] as const)('la Commande et la Faveur d’un héros %s montrent leur fiche du Codex, sous son édition (LDB 23 l.137-149, l.176-182 ; CRB 048 l.78-84, l.196-206)', (edition, progression) => {
    const { banc, id } = bancDeLInterlude();
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, progression })) }));
    banc.getState().accorderLaFaveur(id, 'mineure', 'un aubergiste', 'Un service', 'due');
    const elements = corps(banc.getState()).find((e): e is Entite => e.id === `repit/${id}`)!.elements;
    for (const [choix, genre] of [['order', 'passerCommande'], ['faveur', 'acquitterLaFaveur']] as const) {
      const activite = ACTIVITIES.find((a) => joue(genre)(a) && offertASonEdition(a, edition, catalogueDuProcessus()))!;
      const offre = elements.find((e): e is Choix => e.id === choix)!;
      const fiche = expect.objectContaining({ nom: offre.libelle, texte: expect.any(String), pied: expect.stringMatching(new RegExp(` p\\.${activite.source.page}$`)) });
      expect(offre.valeurs.length, choix).toBeGreaterThan(0);
      expect(offre.valeurs.map((v) => v.apercu), choix).toEqual(offre.valeurs.map(() => fiche));
    }
  });

  it('chaque valeur dite avec son coût, en PX ou en prix, par le même composeur que l’échoppe', () => {
    const { banc, id } = bancDeLInterlude();
    const article = (nom: string, prix: string) => t('ecran.aCout', { nom, prix });
    expect(choixDuHeros(banc.getState(), id)('order'), 'chaque Commande et son prix').toEqual(orderCatalog().map((o) => article(o.label, formatMoney(fromBrass(o.priceBrass)))));
    banc.actions.fenetreChoisir('interlude', 'activite', 'craft', id);
    expect(choixDuHeros(banc.getState(), id)('ouvrage'), 'chaque ouvrage et ses matériaux').toEqual(craftCatalog().map((o) => (o.materialsBrass === null ? o.label : article(o.label, formatMoney(fromBrass(o.materialsBrass))))));
    banc.actions.fenetreChoisir('interlude', 'activite', 'learn', id);
    const talents = learnableTalents(banc.getState().party[0]);
    expect(choixDuHeros(banc.getState(), id)('talent'), 'chaque Talent et ses PX').toEqual(talents.map((o) => article(o.label, t('ecran.px', { px: o.xpCost }))));
  });
});

describe('la fiche à l’écran compose ses données (`fiche.porteur`, `fiche.objet`, #4574)', () => {
  it('la bourse et l’argent d’une possession en monnaie, le contenant par son nom', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const etat = partie.etat();
      const heros = etat.battle!.combatants.find((c) => c.camp === 'groupe')!;
      let n = 0;
      const fab = () => `ecran-fiche-${++n}`;
      const bourse = { ...itemFromTrappingById('bourse', fab)!, money: { gold: 1, silver: 2, brass: 3 } };
      const besace = itemFromTrappingById('besace', fab)!;
      const dague = { ...itemFromTrappingById('dague', fab)!, inside: besace.uid };
      for (const c of [heros, ...etat.party.filter((h) => h.id === heros.id)]) poserLInventaire(c, [bourse, besace, dague]);
      const zones = (objet: string) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), { fiche: { porteur: heros.id, objet } }, null, []);
      const enMonnaie = formatMoney({ gold: 1, silver: 2, brass: 3 });
      const z = zones(bourse.uid);
      expect(z['fiche.porteur'][0].elements.find((e) => e.id === 'bourse'), 'la bourse du héros').toMatchObject({ libelle: t('ecran.bourse'), valeur: argentEnMots({ gold: 1, silver: 2, brass: 3 }) });
      expect(z['fiche.objet'][0].elements.find((e) => e.id === 'argent'), 'l’argent de la Bourse').toMatchObject({ libelle: enMonnaie });
      expect(zones(dague.uid)['fiche.objet'][0].elements.find((e) => e.id === 'contenant'), 'le contenant de la dague')
        .toMatchObject({ libelle: t('ecran.objet.contenant', { contenant: itemLabel(besace) }) });
    } finally {
      partie.fermer();
    }
  });
});

describe('les sources d’Avantage dans l’écran de jet (CRB 024 l.50-54)', () => {
  it('l’attaque de Corps à corps contre un adversaire battu montre la source et son sens, avant et après le jet (CRB 021 l.63)', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const jouer = banc.getState;
    jouer().ensemencerLeTirage(3);
    const { H: [H], E: [E] } = combatReduit(banc, testScene(), [heroDuDuel()], 1);
    setEngaged(reluDans(jouer, H), reluDans(jouer, E));
    const b = jouer().battle!;
    banc.setState({ battle: { ...b, order: [H.id, E.id], baseOrder: [H.id, E.id], turn: 0 } });
    applyOps(reluDans(jouer, E), [{ op: 'effetDurable', effet: 'battue', jusquALaFinDuProchainTour: true }], { auteurId: H.id, idNeuf: idsDeTest, label: 'Battement' });
    jouer().cliquerLaCase(reluDans(jouer, E).pos!, E.id, { confirm: true });
    const battue = { type: 'puce', libelle: t('ecran.jet.battue'), valeur: t('ecran.jet.avantage') };
    const zones = () => zonesDeLEcran(jouer(), projeter(jouer(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(jouer()), null, null, []);
    const jet = () => zones()['fenetre.corps'].filter((e) => e.type === 'jet').find((e) => e.id === 'jet');
    expect(jet()).toMatchObject({ resultat: null, modificateurs: expect.arrayContaining([expect.objectContaining(battue)]) });
    lancerLAttaque(jouer());
    expect(jet()).toMatchObject({ resultat: expect.any(String), modificateurs: expect.arrayContaining([expect.objectContaining(battue)]) });
  });
});

describe('les sources de Désavantage dans l’écran de jet (CRB 024 l.50-54)', () => {
  it('le Désengagement en Surnombre montre la source et son sens après le jet (CRB 035 l.49)', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const jouer = banc.getState;
    const { H: [H], E } = combatReduit(banc, testScene(), [heroDuDuel()], 2);
    reluDans(jouer, H).engagedWith = E.map((e) => e.id);
    for (const e of E) reluDans(jouer, e).engagedWith = [H.id];
    jouer().rompreLEngagement();
    prendreLaVoie(jouer, 'esquive');
    jouer().jetLancer('cascade', jouer().pendingCascade!.participants[jouer().pendingCascade!.cursor].id);
    const zones = zonesDeLEcran(jouer(), projeter(jouer(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(jouer()), null, null, []);
    const jets = zones['fenetre.corps'].filter((e) => e.type === 'jet');
    expect(jets.flatMap((j) => j.modificateurs ?? [])).toEqual(expect.arrayContaining([expect.objectContaining({ type: 'puce', libelle: 'En surnombre', valeur: t('ecran.jet.desavantage') })]));
  });
});

describe('le tour du combat à l’écran (`combat.tour`, `combat.ordre`, `combat.offres`, `combat.apercu`, #7160)', () => {
  const zones = (etat: Jeu) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 9, offres: 99, cibles: 9, gestes: 9, entites: 9 }), fenetreADessiner(etat), null, null, []);
  /** L'État dessiné que ce describe déclare. */
  const DESSINE = { id: 'etat-dessine-de-fixture', type: 'etats', label: 'État dessiné de la fixture', desc: '', source: { book: 'livre-de-base', page: 1 }, icon: 'etat/sonne' } as const;
  poserLeDataset('etats', (livre) => [...livre, DESSINE as never]);

  it('le round et le tour se décomposent ; chaque rang de l’ordre porte ses États, chacun à son dessin s’il en a un', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      const b = partie.etat().battle!;
      const cat = catalogueDu(partie.etat());
      const blesse = structuredClone(b.combatants[1]);
      poserLEtat(blesse, DESSINE.id, 1, cat);
      const etat: Jeu = { ...partie.etat(), battle: { ...b, combatants: b.combatants.map((c) => (c.id === blesse.id ? blesse : c)) } };
      const z = zones(etat);
      expect(b.turn, 'témoin : un tour en cours').toBeGreaterThanOrEqual(0);
      expect(z['combat.tour'].map((l) => l.tour), 'le round, le rang de l’actif et le nombre de tours').toEqual([{ round: b.round, tour: b.turn + 1, tours: b.order.length }]);
      const rang = z['combat.ordre'].find((r) => r.id === `ordre/${blesse.id}`);
      expect(rang?.type === 'entite' && rang.etats?.find((p) => p.id === `etat/${DESSINE.id}`), 'l’État posé, à son dessin').toMatchObject({ icone: DESSINE.icon });
    } finally {
      partie.fermer();
    }
  });

  it('chaque offre porte la place de la surface de son action : son onglet, ou la fin du tour', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      const offres = zones(partie.etat())['combat.offres'];
      const portes = offres.flatMap((c) => (c.id.startsWith('offre/') ? [[c.id.slice('offre/'.length), c.place]] : c.valeurs.map((v) => [v.id, v.place])));
      expect(portes.length, 'témoin : la barre de l’actif est ouverte').toBeGreaterThan(1);
      const surface = (id: string) => ACTIONS.find((a) => a.id === id)!.surface;
      const ONGLETS: readonly string[] = ['action', 'situation', 'gestes'];
      expect(portes.filter(([id]) => ONGLETS.includes(surface(id!)!)).map(([id, place]) => [id, place]), 'une place, celle de sa surface')
        .toEqual(portes.filter(([id]) => ONGLETS.includes(surface(id!)!)).map(([id]) => [id, surface(id!)]));
      expect(portes.find(([id]) => id === 'fin-de-tour'), 'la fin du tour, à sa place').toEqual(['fin-de-tour', 'fin']);
      expect(portes.filter(([, place]) => place === undefined), 'chaque offre a sa place').toEqual([]);
    } finally {
      partie.fermer();
    }
  });

  it('un geste offert sans cible est un bouton à son nom et à son dessin, parmi ceux de sa part, jamais une liste à ouvrir', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      const b = partie.etat().battle!;
      const offert: ActiveEffect = { label: fixtureText('Chercher'), bonus: 0, duration: { scale: 'permanent' }, source: { kind: 'regle', id: 'pieges' }, gesteOffert: { flow: EMPTY_FLOW } };
      const etat: Jeu = { ...partie.etat(), battle: { ...b, combatants: b.combatants.map((c) => (c.id === b.order[b.turn] ? { ...c, activeEffects: [offert] } : c)) } };
      const offres = zones(etat)['combat.offres'];
      expect(offres.find((c) => c.id === 'offre/geste-offert')).toBeUndefined();
      expect(offres.find((c) => c.id === 'economie/action')?.valeurs.filter((v) => v.id.startsWith('geste-offert/'))).toEqual([expect.objectContaining({ libelle: 'Chercher', place: 'gestes', refus: null, icone: expect.any(String) })]);
    } finally {
      partie.fermer();
    }
  });

  it('au tour d’un combattant que le siège ne pilote pas, les offres ne portent au plus que la fin du tour, fermée', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      const b = partie.etat().battle!;
      const adverses = b.order.flatMap((id, turn) => (b.combatants.find((c) => c.id === id)?.camp === 'groupe' ? [] : [turn]));
      expect(adverses.length, 'témoin : des adversaires à l’ordre').toBeGreaterThan(0);
      for (const turn of adverses) {
        const etat: Jeu = { ...partie.etat(), battle: { ...b, turn } };
        const offres = zones(etat)['combat.offres'];
        expect(offres.flatMap((c) => c.valeurs.map((v) => [v.id, v.refus !== null])), `au tour ${turn}`).toEqual(offres.length ? [['fin-de-tour', true]] : []);
      }
    } finally {
      partie.fermer();
    }
  });

  it('l’aperçu d’une cible s’ouvre sur le jet d’attaque qu’il prépare, avant le dé', () => {
    const banc = ouvrirLeBanc();
    const jouer = banc.getState;
    banc.setState({ party: [heroDuDuel()] });
    jouer().lancerLaScene(testScene());
    jouer().lancerLeCombat('enc-mutants');
    jouer().fenetreValider('debutDuRound');
    banc.abandonner();
    const { E, patch } = auContact(jouer());
    banc.setState(patch);
    jouer().cliquerLaCase(E.pos!, E.id);
    const attaque = apercuDuPreview(jouer)!;
    expect(attaque, 'témoin : un aperçu d’attaque').toBeDefined();
    const [ligne] = zones(jouer())['combat.apercu'];
    expect(ligne.page?.elements, 'les Blessures de la cible, l’arme, son jet : le nombre à atteindre et ses modificateurs, aucun dé ; puis ses Dégâts et ce que la cible y oppose').toEqual([
      expect.objectContaining({ type: 'jauge', id: 'blessures', courant: E.wounds.current, max: E.wounds.max }),
      expect.objectContaining({ type: 'ligne', id: 'arme', texte: attaque.weapon.label }),
      expect.objectContaining({
      type: 'jet', cible: t('ecran.jet.cible', { cible: attaque.target }), resultat: null,
      modificateurs: expect.arrayContaining(attaque.mods.map((m) => expect.objectContaining({ libelle: m.label }))),
    }), expect.objectContaining({ type: 'puce', id: 'degats', libelle: t('ecran.degats'), valeur: avecSigne(attaque.dmg) }),
    expect.objectContaining({ type: 'puce', id: 'oppose', libelle: t('ecran.apercu.oppose', { cible: ligne.page?.nom ?? '' }), valeur: 'Parade' })]);
    const jet = ligne.page?.elements.find((e) => e.type === 'jet');
    expect(jet?.type === 'jet' && jet.apercu, 'son Test renvoie à ce qu’il teste').toMatchObject({ nom: jet?.type === 'jet' ? jet.libelle : '', texte: expect.any(String) });
  });
});

describe('la fiche d’un sort au survol de sa case (`combat.rapides`, `Bouton.detail`, #7160)', () => {
  const SANS_NI = sortDeTest('sans-ni', { label: 'Sort sans Niveau', cn: undefined });
  poserLesSorts(PROJECTILE_DE_ZONE, SANS_NI);
  const zones = (etat: Jeu) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);

  it('son nom, puis la part du tour qu’il prend et chaque fait que sa donnée porte, un fait absent tu ; sa page en porte les mêmes', () => {
    const banc = ouvrirLeBanc();
    const jouer = banc.getState;
    banc.setState({ party: [materialiserLaBarre({ ...heroDuDuel(), spells: [PROJECTILE_DE_ZONE.id, SANS_NI.id] }, () => undefined, jouer().catalogue)] });
    jouer().lancerLaScene(testScene());
    jouer().lancerLeCombat('enc-mutants');
    jouer().fenetreValider('debutDuRound');
    banc.abandonner();
    banc.setState(auContact(jouer()).patch);
    const cases = zones(jouer())['combat.rapides'].filter((b): b is Bouton => b.type === 'bouton').slice(0, 2);
    const fait = (cle: Parameters<typeof t>[0], valeur: string) => `${t(cle)} : ${valeur}`;
    const cout = fait('codex.fiche.cout2', t('ecran.economie.action'));
    expect(cases.map((b) => b.detail), 'chaque case, au détail de son sort').toEqual([
      ['Projectile de zone', cout, fait('codex.fiche.ni', '4'), fait('codex.fiche.portee', formatSpellRange(PROJECTILE_DE_ZONE.range!)),
        fait('codex.fiche.cible', formatSpellTarget(PROJECTILE_DE_ZONE.target!)), fait('codex.fiche.duree', formatSpellDuration(PROJECTILE_DE_ZONE.duration!)),
        fait('codex.fiche.projectile', t('codex.fiche.degatsDrBfm', { v: '', v2: '', v3: '' }))].join('\n'),
      ['Sort sans Niveau', cout, fait('codex.fiche.duree', formatSpellDuration(SANS_NI.duration!))].join('\n'),
    ]);
    expect(cases.map((b) => [b.page?.nom, ...(b.page?.elements ?? []).flatMap((e) => (e.type === 'puce' ? [`${e.libelle} : ${e.valeur}`] : []))].join('\n')), 'sa page, les mêmes faits')
      .toEqual(cases.map((b) => b.detail));
  });
});

describe('les lignes du journal sur deux combats d’une partie (`journal.lignes`, #7160)', () => {
  it('chaque ligne a son id, le début d’un round à son rang sous `journal/round/`, sans collision d’un combat à l’autre', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const etat = partie.etat();
      const heure = etat.gameTime;
      const combat = (kind: 'round' | 'attaque', text: string): LigneDuJournal => ({ de: 'combat', evenement: ev(kind, entreeDeNarration(fixtureText(text))), heure });
      const unCombat = [combat('round', 'Round 1'), combat('attaque', 'Coup porté.'), combat('round', 'Round 2'), combat('attaque', 'Coup porté.')];
      const premier = lignesDuJournal(etat, 0, unCombat, null);
      const second = lignesDuJournal(etat, unCombat.length, unCombat, premier.jour);
      const ids = [...premier.lignes, ...second.lignes].map((l) => l.id);
      expect(ids.filter((id) => id.startsWith('journal/round/')), 'chaque début de round à son rang').toEqual(['journal/round/0', 'journal/round/2', 'journal/round/4', 'journal/round/6']);
      expect(new Set(ids).size, 'aucun id deux fois').toBe(ids.length);
    } finally {
      partie.fermer();
    }
  });
});

describe('la phase d’Initiative à l’écran (CRB 033 l.29)', () => {
  it('le dé montre sa face et dit son total ; toutes ses étapes jouées, la fenêtre garde son titre', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), desFixes: true, etat: { party: [heroDuDuel()] } });
    const jouer = banc.getState;
    jouer().ensemencerLeTirage(11);
    jouer().lancerLaScene(testScene());
    jouer().lancerLeCombat('enc-mutants');
    naitreDOffice(jouer);
    const lire = () => {
      const etat = jouer();
      const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
      const jet = zones['fenetre.corps'].find((e) => e.type === 'jet');
      return { titre: zones['fenetre.titre'].map((l) => l.texte), jet: jet && [jet.resultat, jet.verdict] };
    };
    const etape = jouer().pendingCascade!.participants[0];
    jouer().jetLancer('cascadeTirage', etape.id);
    const { roll, total } = jouer().pendingCascade!.participants[0].de!.result!;
    expect(total, 'le Bonus d’Initiative s’ajoute').toBeGreaterThan(roll);
    expect(lire()).toEqual({ titre: [t('step.initiativeDeCombat')], jet: [String(roll), t('ecran.jet.total', { total })] });
    const pc = jouer().pendingCascade!;
    banc.setState({ pendingCascade: { ...pc, cursor: pc.participants.length } });
    expect(lire().titre).toEqual([t('step.initiativeDeCombat')]);
  });
});

describe('les décisions de route disent leur cause une fois (#7160)', () => {
  const lignes = (pose: Partial<Jeu>) => {
    const etat = { ...ouvrirLeBanc({ etat: { party: [heroDuDuel()] } }).getState(), ...pose };
    return zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'].flatMap((e) => (e.type === 'ligne' ? [e.texte] : []));
  };

  it('le départ de nuit et le budget épuisé, chacun sa phrase', () => {
    for (const cause of ['nuit', 'budget'] as const) expect(lignes({ pendingDeparture: { mode: 'pied', cause, dawnAt: 0 } as never })).toEqual([t(`ecran.depart.${cause}`)]);
  });

  it('le bilan du Conseil de bord nomme chaque facteur du Moral une fois, son total au moins typographique', () => {
    const fait = { genre: 'jauge', cible: 'navire-1', valeur: -16, total: -10, facteur: { nom: 'Maladie à bord' } };
    const pendingCouncil = { phase: 'bilan', before: 6, results: [{ label: 'Maladie à bord', issue: [{ sorte: 'fait', fait }], tone: 'echec' }] };
    expect(lignes({ pendingCouncil: pendingCouncil as never, vessel: { jauges: { [jaugeDuMoral(catalogueDuProcessus()).id]: { score: -10 } } } as never })).toEqual([
      t('crew.moraleDelta', { delta: '−16', before: '6', after: '−10' }), 'Maladie à bord : −16 (Moral à −10)',
    ]);
  });
});

describe('un mort du groupe (`groupe.heros`)', () => {
  it('sa carte dit sa mort, à la place de ses États', () => {
    const anna = heroDuDuel();
    poserLEtat(anna, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    anna.dead = true;
    const etat = ouvrirLeBanc({ etat: { party: [anna] } }).getState();
    const carte = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['groupe.heros'][0];
    expect(carte.elements.flatMap((e) => (e.type === 'puce' ? [[e.id, e.libelle, e.ton]] : []))).toEqual([['mort', t('ecran.mort'), 'alerte']]);
  });
});

describe('la Distance d’une poursuite complexe (AA 83 l.7, l.42 ; MyEdO/game#451)', () => {
  it('une jauge par poursuivi, face aux seuls poursuivants qui ne l’ont pas dépassé', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'poursuite-complexe': true }), cadence: 'manuel', desFixes: true });
    banc.setState({ party: ['Alix', 'Bruno'].map((n) => ({ ...heroDuDuel(), id: n, label: n })) });
    const fiches = ['x', 'y'].map((id) => adversaireDeCourse(id, 'Bandit'));
    ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards: [{ id: 'Alix' }, { id: 'Bruno' }], poursuivants: fiches.map(({ id }) => ({ id })), fiches, distance: 5 });
    const { sequence } = banc.getState();
    banc.setState({ sequence: { ...sequence, chargeUtile: { ...sequence!.chargeUtile, evasion: 10, positions: { Alix: 7, Bruno: 3, x: 0, y: 4 }, depasses: { y: ['Bruno'] } } } } as never);
    const etat = banc.getState();
    const corps = Object.values(zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])).flat();
    expect(corps.flatMap((e) => (e.type === 'jauge' && e.id.startsWith('poursuite/') ? [[e.libelle, e.courant, e.max, e.course?.nom]] : [])))
      .toEqual([['Alix', 3, 10, t('ecran.arrivee.plusieurs', { nom: 'Bandit', n: 2 })], ['Bruno', 3, 10, 'Bandit']]);
  });
});
