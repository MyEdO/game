import { describe, expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { idsDeTest, rosterDeTest } from '../engine/idsDeTest.testkit';
import type { IdDeHerosDuRoster } from '../lib/idDeHerosDuRoster';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { placeDuHeros } from './compagnies';
import { brouillonComplet, engage } from './creation/engagement.testkit';
import { initialNet } from './etat';
import { ecrireActeur } from './monde/combatants';
import { withActingSeat } from './netOwnership';
import { siegeDuHeros } from './sieges';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { lireSave } from './persistance/save';
import { type SaveGame } from './persistance/formeDeLaSave';

/** CRB 021 l.203 */
describe('succession de Destinée', () => {
  it('un recruté reçoit le point une fois, et son édition, refusée en partie, lui laisse son Destin courant', () => {
    const banc = ouvrirLeBanc();
    const { actions, getState } = banc;
    actions.recruterLeHeros(engage('temoin'));
    actions.lancerLaScene(testScene());
    const temoin = getState().party[0];
    const droit = { don: 'destin' as const, participantId: 0, sortantId: 'defunt' };
    banc.setState({ succession: { titulaireParHeros: { temoin: 0, defunt: 0 }, droits: [droit] } });

    actions.recruterLeHeros(engage('successeur'));
    expect(getState().party[1]).toMatchObject({ fate: (temoin.fate ?? 0) + 1, fortune: temoin.fortune });
    expect(getState().succession.droits).toEqual([{ ...droit, successeurId: 'successeur' }]);

    banc.setState((s) => ecrireActeur(s, 'successeur', (h) => ({ ...h, fate: 0 })));
    actions.remplacerLeHeros('successeur', engage('successeur', 'Héros édité'));
    expect(getState().refus?.raison).toEqual({ motif: 'editionEnPartie' });
    expect(getState().party[1]).toMatchObject({ id: 'successeur', fate: 0, label: 'Héros successeur' });
    actions.recruterLeHeros(engage('suivant'));
    expect(getState().party[2].fate).toBe(temoin.fate);
    expect(getState().succession.droits).toEqual([{ ...droit, successeurId: 'successeur' }]);
  });

  it('la réserve garde le droit ouvert jusqu’au premier engagement, même après chargement', () => {
    const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 1 } });
    const { actions, getState } = banc;
    actions.recruterLeHeros(engage('temoin'));
    actions.lancerLaScene(testScene());
    const droit = { don: 'destin' as const, participantId: 0, sortantId: 'defunt' };
    banc.setState({ succession: { titulaireParHeros: { temoin: 0, defunt: 0 }, droits: [droit] } });

    actions.recruterLeHeros(engage('reserviste'), getState().compagnieDuGroupe);
    const avant = placeDuHeros(getState(), 'reserviste')!.heros;
    expect(avant.fate).toBe(getState().party[0].fate);
    expect(getState().succession.droits).toEqual([droit]);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.setState({ tailleDuGroupe: 1 });
    actions.mettreEnReserve('temoin');
    actions.engagerLeHeros('reserviste');
    const attribue = (avant.fate ?? 0) + 1;
    expect(getState().party[0]).toMatchObject({ id: 'reserviste', fate: attribue });
    expect(getState().succession.droits).toEqual([{ ...droit, successeurId: 'reserviste' }]);

    actions.mettreEnReserve('reserviste');
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.setState({ tailleDuGroupe: 1 });
    actions.engagerLeHeros('reserviste');
    expect(getState().party[0]).toMatchObject({ id: 'reserviste', fate: attribue });
    expect(getState().succession.droits).toEqual([{ ...droit, successeurId: 'reserviste' }]);
  });

  it('un nouvel invité homonyme puis le participant rattaché au même siège reçoivent leurs propres droits', () => {
    const droit = { don: 'destin' as const, participantId: 1, sortantId: 'defunt' };
    const banc = ouvrirLeBanc({ etat: {
      net: { ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 2: 'Anna' }, slots: [0, 2, 2] },
      participantsDeCampagne: [{ id: 1, nom: 'Anna' }],
      succession: { titulaireParHeros: { defunt: 1 }, droits: [droit] },
    } });
    const { actions, getState } = banc;
    actions.lancerLaScene(testScene());
    actions.recruterLeHeros(engage('hote'));
    const fate = getState().party[0].fate;
    expect(getState().succession.titulaireParHeros).toEqual({ defunt: 1, hote: 0 });

    withActingSeat(2, () => actions.recruterLeHeros(engage('autre')));
    expect(getState().party[1]).toMatchObject({ id: 'autre', fate });
    expect(getState().succession.titulaireParHeros).toEqual({ defunt: 1, hote: 0, autre: 2 });
    expect(getState().succession.droits).toEqual([droit]);

    actions.affecterLeParticipantAuSiege(1, 2);
    withActingSeat(2, () => actions.recruterLeHeros(engage('successeur')));
    expect(getState().party[2]).toMatchObject({ id: 'successeur', fate: (fate ?? 0) + 1 });
    expect(getState().succession.titulaireParHeros).toEqual({ defunt: 1, hote: 0, autre: 2, successeur: 1 });
    expect(getState().succession.droits).toEqual([{ ...droit, successeurId: 'successeur' }]);
  });

  it('après une sauvegarde rechargée, un joueur rassis retrouve ses héros, hors de celui que l’hôte a remis à un autre (MyEdO/game#6355)', () => {
    const banc = ouvrirLeBanc({ etat: { net: { ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Anna' }, slots: [0, 1, 1] } } });
    const { actions, getState } = banc;
    actions.lancerLaScene(testScene());
    actions.recruterLeHeros(engage('hote'));
    withActingSeat(1, () => { actions.recruterLeHeros(engage('sien')); actions.recruterLeHeros(engage('remis')); });
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    actions.poserLeReseau({ ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 2: 'Bruno', 3: 'Anna' } });
    actions.affecterLeHerosAuSiege('remis', 2);
    const sieges = () => getState().party.map((h) => [h.id, siegeDuHeros(getState().net, h)]);
    expect(sieges()).toEqual([['hote', 0], ['sien', 0], ['remis', 2]]);
    actions.affecterLeParticipantAuSiege(1, 3);
    expect(sieges()).toEqual([['hote', 0], ['sien', 3], ['remis', 2]]);
    actions.affecterLeParticipantAuSiege(1, 2);
    expect(sieges(), 'changé de siège').toEqual([['hote', 0], ['sien', 2], ['remis', 2]]);
  });

  it('le lancement attribue le héros préparé au siège de jeu et laisse la réserve hors succession', () => {
    const droit = { don: 'destin' as const, participantId: 1, sortantId: 'defunt' };
    const banc = ouvrirLeBanc({ etat: {
      tailleDuGroupe: 1,
      net: { ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Anna' }, slots: [0] },
      participantsDeCampagne: [{ id: 1, nom: 'Anna' }],
      succession: { titulaireParHeros: { defunt: 1 }, droits: [droit] },
    } });
    const { actions, getState } = banc;
    actions.affecterLeParticipantAuSiege(1, 1);
    actions.recruterLeHeros(engage('prepare'));
    actions.recruterLeHeros(engage('reserviste'), getState().compagnieDuGroupe);
    const fate = getState().party[0].fate ?? 0;
    expect(getState().succession).toEqual({ titulaireParHeros: { defunt: 1 }, droits: [droit] });
    expect(placeDuHeros(getState(), 'reserviste')).toMatchObject({ ou: 'reserve' });

    actions.affecterLeHerosAuSiege('prepare', 1);
    actions.lancerLaScene(testScene());
    expect(getState().party[0]).toMatchObject({ id: 'prepare', fate: fate + 1 });
    expect(getState().succession).toEqual({
      titulaireParHeros: { defunt: 1, prepare: 1 }, droits: [{ ...droit, successeurId: 'prepare' }],
    });
    expect(placeDuHeros(getState(), 'reserviste')).toMatchObject({ ou: 'reserve', heros: { fate } });
  });

  it('le participant local conserve son droit en hébergeant avant l’entrée du successeur', () => {
    const banc = ouvrirLeBanc();
    const { actions, getState } = banc;
    actions.recruterLeHeros(engage('temoin'));
    actions.lancerLaScene(testScene());
    const fate = getState().party[0].fate ?? 0;
    const droit = { don: 'destin' as const, participantId: 0, sortantId: 'defunt' };
    banc.setState({ succession: { titulaireParHeros: { temoin: 0, defunt: 0 }, droits: [droit] } });
    actions.poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Hôte' } });

    actions.recruterLeHeros(engage('successeur'));
    expect(getState().party[1]).toMatchObject({ id: 'successeur', fate: fate + 1 });
    expect(getState().succession.titulaireParHeros.successeur).toBe(0);
    expect(getState().succession.droits).toEqual([{ ...droit, successeurId: 'successeur' }]);
  });

  it('le retour du roster reprend le Destin dépensé et la prophétie après renvoi ou remplacement', () => {
    const banc = ouvrirLeBanc();
    const { actions, getState } = banc;
    actions.lancerLaScene(testScene());
    const droit = { don: 'destin' as const, participantId: 0, sortantId: 'defunt' };
    banc.setState({ succession: { titulaireParHeros: { defunt: 0 }, droits: [droit] } });
    actions.recruterLeHeros(engage('successeur'));
    const destinee = { nature: 'convenue', texte: 'Lors de la dernière veille.' } as const;
    banc.setState((s) => ecrireActeur(s, 'successeur', (h) => ({ ...h, fate: 0, destinee })));

    actions.renvoyerLeHeros('successeur');
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.setState({ tailleDuGroupe: 4 });
    actions.recruterLeHeros(engage('successeur', 'Nom changé'));
    expect(getState().party[0]).toMatchObject({ id: 'successeur', label: 'Nom changé', fate: 0, destinee });

    actions.remplacerLeHeros('successeur', engage('autre', 'Nom changé'));
    expect(getState().party[0].destinee).not.toEqual(destinee);
    actions.remplacerLeHeros('autre', engage('successeur'));
    expect(getState().party[0]).toMatchObject({ id: 'successeur', fate: 0, destinee });
    expect(getState().succession.droits).toEqual([{ ...droit, successeurId: 'successeur' }]);
  });

  it('un décès réel interdit l’édition et le retour depuis le roster', () => {
    const banc = ouvrirLeBanc();
    const { actions, getState } = banc;
    actions.lancerLaScene(testScene());
    actions.recruterLeHeros(engage('defunt'));
    banc.setState((s) => ecrireActeur(s, 'defunt', (h) => ({ ...h, dead: true, deces: { genre: 'noyade' } })));
    actions.remplacerLeHeros('defunt', engage('defunt'));
    expect(getState().party[0]).toMatchObject({ id: 'defunt', dead: true });

    actions.remplacerLeHeros('defunt', engage('vivant'));
    expect(getState().party[0].id).toBe('vivant');
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.setState({ tailleDuGroupe: 4 });
    actions.recruterLeHeros(engage('defunt'));
    expect(getState().party.map(({ id }) => id)).toEqual(['vivant']);
    expect(getState().succession.retires?.defunt).toEqual({ sortie: 'decede' });
  });

  /** Le héros édité `id` : son entrée de roster a un autre id que le sien (#6079). */
  const engageEdite = (id: string, idDeRoster: IdDeHerosDuRoster) => ({ brouillon: brouillonComplet(`Héros ${id}`), id, idDeRoster });

  it('un héros édité décédé ne revient ni sous son id, ni de son entrée de roster', () => {
    const banc = ouvrirLeBanc();
    const { actions, getState } = banc;
    const entree = rosterDeTest('entree')('hero');
    actions.lancerLaScene(testScene());
    actions.recruterLeHeros(engage('temoin'));
    actions.recruterLeHeros(engageEdite('defunt', entree));
    banc.setState((s) => ecrireActeur(s, 'defunt', (h) => ({ ...h, dead: true, deces: { genre: 'noyade' } })));
    actions.renvoyerLeHeros('defunt');
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.setState({ tailleDuGroupe: 4 });
    for (const id of ['defunt', entree]) {
      actions.recruterLeHeros(engage(id));
      expect([getState().refus?.raison, getState().party.map((h) => h.id)], id).toEqual([{ motif: 'herosDecede' }, ['temoin']]);
      banc.setState({ refus: null });
    }
  });

  it('un héros édité renvoyé reprend de son entrée de roster sa prophétie et son Destin dépensé, sans nouveau droit', () => {
    const banc = ouvrirLeBanc();
    const { actions, getState } = banc;
    const entree = rosterDeTest('entree')('hero');
    actions.lancerLaScene(testScene());
    const droit = { don: 'destin' as const, participantId: 0, sortantId: 'defunt' };
    banc.setState({ succession: { titulaireParHeros: { defunt: 0, autre: 0 }, droits: [droit] } });
    actions.recruterLeHeros(engageEdite('successeur', entree));
    expect(getState().succession.droits, 'témoin : le droit reçu').toEqual([{ ...droit, successeurId: 'successeur' }]);
    const destinee = { nature: 'convenue', texte: 'Lors de la dernière veille.' } as const;
    banc.setState((s) => ecrireActeur(s, 'successeur', (h) => ({ ...h, fate: 0, destinee })));
    actions.renvoyerLeHeros('successeur');
    const ouvert = { don: 'destin' as const, participantId: 0, sortantId: 'autre' };
    banc.setState((s) => ({ succession: { ...s.succession, droits: [...s.succession.droits, ouvert] } }));

    for (const tour of ['repris', 'renvoyé puis repris encore']) {
      chargerSurLeBanc(banc, sauverLeBanc(banc));
      banc.setState({ tailleDuGroupe: 4 });
      actions.recruterLeHeros(engage(entree));
      expect(getState().party, tour).toMatchObject([{ id: entree, fate: 0, destinee }]);
      expect(getState().succession.droits, tour).toEqual([{ ...droit, successeurId: entree }, ouvert]);
      actions.renvoyerLeHeros(entree);
    }
  });

  it('un héros édité renvoyé sans droit reçu ni prophétie ne prend de son entrée de roster aucun droit ouvert', () => {
    const banc = ouvrirLeBanc();
    const { actions, getState } = banc;
    const entree = rosterDeTest('entree')('hero');
    actions.lancerLaScene(testScene());
    actions.recruterLeHeros(engageEdite('joue', entree));
    const { fate } = getState().party[0];
    actions.renvoyerLeHeros('joue');
    const ouvert = { don: 'destin' as const, participantId: 0, sortantId: 'defunt' };
    banc.setState((s) => ({ succession: { titulaireParHeros: { ...s.succession.titulaireParHeros, defunt: 0 }, droits: [ouvert] } }));
    actions.recruterLeHeros(engage(entree));
    expect([getState().party.map((h) => [h.id, h.fate]), getState().succession.droits]).toEqual([[[entree, fate]], [ouvert]]);
  });

  it('la lecture d’une save exige un droit unique et les titulaires de la même campagne', () => {
    const banc = ouvrirLeBanc({ etat: { participantsDeCampagne: [{ id: 1, nom: 'Anna' }] } });
    const base = JSON.parse(sauverLeBanc(banc)) as SaveGame;
    const droit = { don: 'destin' as const, participantId: 1, sortantId: 'defunt', successeurId: 'successeur' };
    const titulaires = { defunt: 1, successeur: 1, local: 0 };
    const succession = { titulaireParHeros: titulaires, droits: [droit] };
    const lire = (valeur: unknown) => lireSave(JSON.stringify({
      ...base, data: { ...base.data, succession: valeur },
    }), null, banc.getState().catalogue);
    expect(lire(succession)).toMatchObject({ data: { succession: succession } });
    const damne = { ...succession, retires: { defunt: { sortie: 'damne' } } };
    expect(lire(damne)).toMatchObject({ data: { succession: damne } });
    for (const invalide of [
      null,
      { ...succession, extra: true },
      { ...succession, titulaireParHeros: { ...titulaires, inconnu: 2 } },
      { ...succession, droits: [droit, droit] },
      { ...succession, droits: [{ ...droit, participantId: 0 }] },
      { ...succession, droits: [{ ...droit, sortantId: 'absent' }] },
      { ...succession, droits: [{ ...droit, successeurId: 'local' }] },
      { ...succession, droits: [{ ...droit, successeurId: 'defunt' }] },
      { ...succession, retires: { successeur: { fate: -1 } } },
      { ...succession, retires: { defunt: { fate: 1 } } },
      { ...succession, retires: { defunt: { sortie: 'decede', fate: 1 } } },
      { ...succession, retires: { defunt: { sortie: 'damne', fate: 1 } } },
    ]) {
      expect(lire(invalide)).toBe('autreFormat');
    }
  });

  it('le groupe imposé cumule les droits du seul participant puis un remplacement neuf peut succéder', () => {
    const banc = ouvrirLeBanc();
    const { actions, getState } = banc;
    const groupe = [1, 2].map((seed) => createHero({
      idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `Héros ${seed}`, seed,
    }));
    const [premier, second] = groupe;
    const autresDroits = { don: 'destin' as const, participantId: 1, sortantId: 'etranger' };
    const droits = [{ don: 'destin' as const, participantId: 0, sortantId: 'defuntA' }, { don: 'destin' as const, participantId: 0, sortantId: 'defuntB' }, autresDroits];
    const titulaires = { defuntA: 0, defuntB: 0, etranger: 1 };
    banc.setState({
      participantsDeCampagne: [{ id: 1, nom: 'Anna' }],
      succession: { titulaireParHeros: titulaires, droits },
    });

    actions.fixerLeGroupe(groupe);
    expect(getState().party.map((h) => h.fate)).toEqual([premier.fate, second.fate]);
    expect(getState().succession.droits).toEqual(droits);
    actions.lancerLaScene(testScene());
    expect(getState().party.map((h) => h.fate)).toEqual([(premier.fate ?? 0) + 2, second.fate]);
    expect(getState().succession.droits).toEqual([
      { ...droits[0], successeurId: premier.id },
      { ...droits[1], successeurId: premier.id },
      autresDroits,
    ]);

    const succession = getState().succession;
    expect(getState().participantsDeCampagne).toEqual([{ id: 1, nom: 'Anna' }]);
    const nouveauDroit = { don: 'destin' as const, participantId: 0, sortantId: 'defuntC' };
    banc.setState({ succession: {
      titulaireParHeros: { ...succession.titulaireParHeros, defuntC: 0 },
      droits: [...succession.droits, nouveauDroit],
    } });
    actions.remplacerLeHeros(second.id, engage('remplacement'));
    expect(getState().party[1].id).toBe('remplacement');
    expect(getState().succession.droits).toEqual([...succession.droits, { ...nouveauDroit, successeurId: 'remplacement' }]);
  });
});
