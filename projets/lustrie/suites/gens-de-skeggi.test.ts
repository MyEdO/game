/** Parler aux gens de Skeggi : une question posée laisse les autres ouvertes, une présentation ne se fait qu'une fois, la partie de dés se
 *  joue face à la patronne. MyEdO/game#7967 */
import { describe, expect, it } from 'vitest';
import { enScene } from '../../../src/hote/enScene';
import { preparatifsEnScene } from '../../../src/hote/preparatifsEnScene';
import { jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { bourseDeLaCompagnie, ficheDuPorteur, placeById, toBrass, trajetsDepuis } from '../../../src/noyau';
import { partie } from '../skeggi';
import { avec, conteur, PAQUET } from './conteur.testkit';

const dansLaPeauDe = (raconter: (r: ReturnType<typeof conteur>, s: Parameters<typeof conteur>[1], j: Parameters<typeof conteur>[0]) => void) =>
  avec(partie.prets[0].id, (j, s) => raconter(conteur(j, s, PAQUET.narratif!.ambitions[0].id), s, j));

describe('les gens de Skeggi', () => {
  it('qui s’est présenté une fois vous reconnaît la suivante', () => {
    const accueils = PAQUET.scenes.flatMap((scene) => (scene.dialogues ?? []).flatMap((d) => {
      const accueil = d.nodes.find((n) => n.id === d.start.id);
      return accueil?.relu ? [{ scene: scene.id, dialogue: d.id, accueil }] : [];
    }));
    expect(accueils.length).toBeGreaterThan(0);
    const [{ scene, dialogue, accueil }] = accueils;
    dansLaPeauDe(({ parler }, s) => {
      parler(scene, dialogue);
      expect(enScene(s())!.conversation!.replique).toBe(accueil.desc);
      const partir = enScene(s())!.conversation!.reponses.filter((r) => !r.refus).pop()!;
      parler(scene, dialogue, partir.id);
      parler(scene, dialogue);
      expect(enScene(s())!.conversation!.replique).toBe(accueil.relu);
    });
  });

  it('les dés de la Dent d’Or se jouent dans la conversation : la mise se choisit, le gain ou la perte se dit, on se lève quand on veut', () => dansLaPeauDe(({ flow }, s, j) => {
    const lieu = PAQUET.worldMap!.places.find((p) => p.services?.some((x) => x.scene?.id === 'la-dent-d-or'))!;
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: lieu.id } } }] });
    j.o.partie.entrer({ scene: PAQUET.scenes.find((x) => x.id === 'la-dent-d-or')! });
    flow({ type: 'startDialogue', dialogue: { id: 'solveig' }, speakerId: { id: 'solveig' } });
    j.o.partie.envoyer(enScene(s())!.conversation!.reponses.find((r) => r.id === 'r1')!.jeu as Parameters<typeof j.o.partie.envoyer>[0]);
    const table = () => enScene(s())!.conversation;
    const bourse = () => toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe));
    const avant = bourse(), [petite] = table()!.reponses;
    expect(table()!.orateur?.id).toBe('solveig');
    j.o.partie.envoyer(petite.jeu as Parameters<typeof j.o.partie.envoyer>[0]);
    jouerLesGestesAttendus(j.o, [], {}, (e) => (e.pendingCascade ? null : true));
    const { winner } = s().tavernGames!.result!.resultat;
    expect(bourse() - avant).toBe(winner === 'joueur' ? 12 : winner === 'adversaire' ? -12 : 0);
    j.o.partie.envoyer(table()!.reponses.find((r) => r.id === 'laisser')!.jeu as Parameters<typeof j.o.partie.envoyer>[0]);
    expect(s().tavernGames).toBeFalsy();
  }));

  it('la patronne de la Dent d’Or prête : l’argent se reçoit, la dette se lit sur la fiche, et se rend', () => dansLaPeauDe(({ parler }, s) => {
    const repondre = (...ids: string[]) => parler('la-dent-d-or', 'solveig', ...ids);
    const offertes = () => enScene(s())!.conversation!.reponses.filter((r) => !r.refus).map((r) => r.id).filter((id) => ['r-pret', 'r-rendre'].includes(id));
    const bourse = () => toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe));
    const dette = () => ficheDuPorteur(s(), s().party[0].id)!.pret;
    const avant = bourse();
    repondre();
    expect([offertes(), dette()]).toEqual([['r-pret'], null]);
    repondre('r-pret', 'p5');
    expect(bourse() - avant).toBe(dette()!.montant);
    repondre();
    expect(offertes()).toEqual(['r-rendre']);
    repondre('r-rendre', 'd5');
    expect([bourse(), dette()]).toEqual([avant, null]);
  }));

  it('qui l’objectif demande se rejoint d’un geste, même hors de vue', () => dansLaPeauDe(({ flow }, s, j) => {
    const place = PAQUET.worldMap!.places.find((p) => p.scene.id === 'skeggi-tour-d-eriksson')!;
    const envoyer = (type: string, ...args: unknown[]) => j.o.partie.envoyer({ type, args } as Parameters<typeof j.o.partie.envoyer>[0]);
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: place.id } } }] });
    j.o.partie.entrer({ scene: PAQUET.scenes.find((x) => x.id === place.scene.id)! });
    flow({ type: 'setObjective', id: 'voir', titre: 'Voir', desc: 'Le voir.', vers: { lieu: { id: place.id }, who: 'hallvard' } });
    envoyer('epinglerLObjectif', 'voir', true);
    const cache = () => !enScene(s())!.porteurs.some((x) => x.id === 'hallvard');
    for (let k = 0; k < 40 && !cache(); k++) envoyer('cliquerLaCase', { x: 1 + (k % 5) * 2, y: 2 + Math.floor(k / 5) * 2, z: 0 });
    expect(cache()).toBe(true);
    const { aborder } = enScene(s())!.but!;
    envoyer(...([(aborder!.jeu as { type: string }).type, ...(aborder!.jeu as { args: unknown[] }).args] as [string, ...unknown[]]));
    expect(enScene(s())!.conversation?.orateur?.id).toBe('hallvard');
  }));

  it('un blessé se fait soigner dans la conversation : les seuls soins dont il a besoin, à leur prix, puis ce que le soin a donné', () => dansLaPeauDe(({ flow }, s, j) => {
    const lieu = PAQUET.worldMap!.places.find((p) => p.services?.some((x) => x.scene?.id === 'la-cahute-d-asa'))!;
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: lieu.id } } }, { op: 'wounds', amount: 5 }] });
    j.o.partie.entrer({ scene: PAQUET.scenes.find((x) => x.id === 'la-cahute-d-asa')! });
    flow({ type: 'startDialogue', dialogue: { id: 'asa' }, speakerId: { id: 'asa' } });
    const jouer = (jeu: unknown) => ('suite' in (jeu as object) ? (jeu as { suite: unknown[] }).suite : [jeu]).forEach((a) => j.o.partie.envoyer(a as Parameters<typeof j.o.partie.envoyer>[0]));
    const conversation = () => enScene(s())!.conversation!;
    for (const texte of [/Tu soignes/, /Soigne-moi/]) jouer(conversation().reponses.find((r) => texte.test(r.texte))!.jeu);
    expect(conversation().orateur?.id).toBe('asa');
    expect(conversation().reponses.map((r) => r.id)).toEqual(['acte/blessures', 'laisser']);
    const n = s().journal.length;
    jouer(conversation().reponses[0].jeu);
    jouerLesGestesAttendus(j.o, [], {}, (e) => (e.pendingCascade ? null : true));
    expect(s().journal.slice(n)).toHaveLength(1);
    expect(conversation().reponses.map((r) => r.id)).toEqual(['laisser']);
    jouer(conversation().reponses.find((r) => r.id === 'laisser')!.jeu);
    expect(s().medic).toBeFalsy();
  }));

  it('à l’auberge, une réponse par toit, à son prix ; dormir se joue d’un geste, ne pas dormir aussi (MyEdO/game#7967)', () => dansLaPeauDe(({ flow }, s, j) => {
    const lieu = PAQUET.worldMap!.places.find((p) => p.id === 'cast-away')!;
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: lieu.id } } }, { op: 'money', montant: { brass: 480 }, groupe: true }, { op: 'wounds', amount: 5 }] });
    j.o.partie.entrer({ scene: PAQUET.scenes.find((x) => x.id === 'cast-away-salle')! });
    const jouer = (jeu: unknown) => ('suite' in (jeu as object) ? (jeu as { suite: unknown[] }).suite : [jeu]).forEach((a) => j.o.partie.envoyer(a as Parameters<typeof j.o.partie.envoyer>[0]));
    const conversation = () => enScene(s())!.conversation!;
    const coucher = () => {
      flow({ type: 'startDialogue', dialogue: { id: 'willsen' }, speakerId: { id: 'willsen' } });
      jouer(conversation().reponses.find((r) => /un lit/.test(r.texte))!.jeu);
    };
    coucher();
    expect(conversation().reponses.map((r) => r.id)).toEqual(['nuit/commune', 'nuit/chambre', 'nuit/dehors', 'laisser']);
    expect(conversation().reponses.map((r) => r.marques.length)).toEqual([1, 1, 0, 0]);
    jouer(conversation().reponses.find((r) => r.id === 'laisser')!.jeu);
    expect(s().pendingRest).toBeFalsy();
    coucher();
    const [avant, bourse] = [s().gameTime, toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe))], [commune] = conversation().reponses;
    jouer(commune.jeu);
    jouerLesGestesAttendus(j.o, [], {}, (e) => (e.pendingCascade ? null : true));
    expect([s().gameTime > avant, toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe)) < bourse, s().pendingRest]).toEqual([true, true, null]);
  }));

  it('la rameuse vend sa barque : elle attend au Cast Away, la carte l’offre sans prix ; abîmée, la rameuse la répare', () => dansLaPeauDe(({ flow, parler }, s) => {
    const lieu = PAQUET.worldMap!.places.find((p) => p.id === 'cast-away')!;
    const bourse = () => toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe));
    const reponses = () => enScene(s())!.conversation!.reponses.map((r) => r.id);
    const bateau = () => s().possessions.filter((p) => p.nature === 'navire').find((p) => s().party.some((h) => h.id === p.ownerId))!;
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: lieu.id } } }, { op: 'money', montant: { brass: 4800 } }] });
    parler('cast-away-salle', 'rameuse');
    expect(reponses()).not.toContain('r-abime');
    const avant = bourse();
    parler('cast-away-salle', 'rameuse', 'r-bateaux', 'r-barque', 'r-merci');
    expect(avant - bourse(), 'six Couronnes').toBe(1440);
    expect(bateau()).toMatchObject({ vehicleId: 'barque-fluviale', location: { kind: 'au-lieu', ref: { lieu: lieu.id } } });
    const modes = trajetsDepuis(s(), s().worldMap!, placeById(s().worldMap!, lieu.id)!).flatMap((t) => t.modes.filter((m) => m.aSoi));
    expect(modes.length, 'les traversées du lac').toBeGreaterThan(0);
    expect(modes.map((m) => [m.prix, m.refus])).toEqual(modes.map(() => [null, null]));
    const { geste } = trajetsDepuis(s(), s().worldMap!, placeById(s().worldMap!, lieu.id)!).flatMap((t) => t.modes).find((m) => m.geste.verbe === 'ouvrirLesPreparatifs' && !m.aSoi)!;
    s().ouvrirLesPreparatifs(...geste.args as Parameters<ReturnType<typeof s>['ouvrirLesPreparatifs']>);
    const voyage = () => preparatifsEnScene(s())!.besoins.find((b) => b.id === 'voyage')!;
    expect([voyage().dit, voyage().gestes.map((g) => g.libelle)]).toEqual([expect.stringMatching(/^Une place à bord/), [expect.stringMatching(/^Votre barque .* rien à payer$/)]]);
    s().fenetreFermer('preparatifs');
    flow({ type: 'ops', on: 'navire', ops: [{ op: 'wounds', amount: 7, ignoreTB: true, ignoreAP: true }] });
    const { current, max } = bateau().wounds!;
    expect(current).toBeLessThan(max);
    const avantLaReparation = bourse();
    parler('cast-away-salle', 'rameuse', 'r-abime', 'r-coque');
    expect([bateau().wounds!.current, avantLaReparation - bourse()], 'Rend 5 Blessures').toEqual([current + 5, 1200]);
  }));
});
