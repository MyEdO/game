/**
 * LES GESTES DE LA FICHE, sans store (#3059) : un hôte qui n'a que la surface du noyau (`creerPartie`)
 * joue les gestes de l'équipement, de l'avancement et des possessions. Chaque verdict que l'écran web
 * affiche est celui que le geste applique : le geste refusé ne change rien et dit pourquoi.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type EtatDeJeu, type Partie, type ResultatDeLAppel } from './index';
import { auContact, heroDuDuel } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { refusEmplacementDeMain, refusAchatDeComposant, refusDeSupprimerSet } from './partyFlow';
import { itemCapability } from '../engine/capabilities';
import { refusDInventaire, refusDuBackground, refusDeRompreUneFaveur } from './verrousDeFiche';
import { buildAdvancementView, changementVers, type TalentDesigne } from './monde/advancement';
import { refusGestePossession, ciblesDEmbarquement } from './possessionsFlow';
import { refusDeSoins } from './medicFlow';
import { activeLoadout, itemFromTrappingById } from '../engine/items';
import { createHero } from '../engine/character';
import { possessionLabel, type Possession } from '../engine/possession';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { humanizeRefus } from './codex/refus';
import { nomDe } from '../engine/nom';
import { ditParLAppel } from './banc.testkit';
import { composerLeJeu } from '../hote/catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };


/** Une partie ouverte sur `etat`, fermée après `jouer`. */
function avecPartie(etat: EtatDeJeu, jouer: (partie: Partie) => void, entrees: EntreesDeLaPartie = ENTREES): void {
  const partie = creerPartie(etat, entrees);
  try {
    jouer(partie);
  } finally {
    partie.fermer();
  }
}

/** Le refus NEUF qu'a prononcé `envoyer` (`nonce` changé), ou `undefined` : un refus resté d'un geste
 *  précédent ne passe pas pour celui du geste courant. */
function refusNeuf(partie: Partie, envoyer: () => unknown): string | undefined {
  const avant = partie.etat().refus?.nonce;
  envoyer();
  const apres = partie.etat().refus;
  return apres && apres.nonce !== avant ? apres.texte : undefined;
}

/** Le duel de `combatDeTest.testkit.ts`, ouvert : le héros est en combat. */
function enCombat(jouer: (partie: Partie, H: Combatant) => void, patch: Partial<EtatDeJeu> | ((H: Combatant) => Partial<EtatDeJeu>) = {}): void {
  const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
  ouverture.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
  ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
  const garde = ouverture.etat();
  ouverture.fermer();
  const contact = auContact(garde);
  avecPartie({ ...garde, ...contact.patch, ...(typeof patch === 'function' ? patch(contact.H) : patch) }, (partie) => jouer(partie, contact.H));
}

describe('garnirLaPanoplie — le verdict de main (`refusEmplacementDeMain`) est celui du geste', () => {
  it('en combat, l’hôte texte ne change pas les mains : rien ne bouge, le refus se dit', () => {
    enCombat((partie, H) => {
      const lu = () => partie.etat().battle!.combatants.find((c) => c.id === H.id)!;
      const set = activeLoadout(lu())!;
      expect(set.main, 'témoin : le héros du duel tient une arme').toBeTruthy();
      expect(refusEmplacementDeMain(partie.etat(), lu(), set.id, 'main', null)).toEqual({ motif: 'inventoryLocked' });
      partie.envoyer({ type: 'garnirLaPanoplie', args: [H.id, set.id, 'main', null] });
      expect(activeLoadout(lu())!.main, 'la main principale a changé en plein combat').toBe(set.main);
      expect(partie.etat().refus?.texte).toBe(humanizeRefus({ motif: 'inventoryLocked' }));
    });
  });

  it('hors combat, une arme inéligible n’entre pas en seconde main (LDB 14 l.138)', () => {
    const heros = heroDuDuel();
    const arc = { ...itemFromTrappingById('arc-long', idsDeTest)!, uid: 'arc-du-test' };
    heros.items = [...(heros.items ?? []), arc];
    avecPartie({ ...etatInitialDuJeu(), party: [heros] }, (partie) => {
      const lu = () => partie.etat().party[0];
      const set = activeLoadout(lu())!;
      expect(refusEmplacementDeMain(partie.etat(), lu(), set.id, 'secondaire', arc.uid), 'un arc long n’est ni une arme de mêlée à une main ni un pistolet')
        .toEqual({ motif: 'offHandIneligible' });
      const appel = partie.envoyer({ type: 'garnirLaPanoplie', args: [heros.id, set.id, 'secondaire', arc.uid] });
      expect(activeLoadout(lu())!.secondaire, 'l’arc a été pris en seconde main').not.toBe(arc.uid);
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus: humanizeRefus({ motif: 'offHandIneligible' }) });
    });
  });
});

describe('gestes de set — le verrou (`refusDInventaire`) est celui des gestes', () => {
  it('en combat, l’hôte texte ne crée ni ne supprime de set : rien ne bouge, le refus se dit', () => {
    enCombat((partie, H) => {
      const lu = () => partie.etat().battle!.combatants.find((c) => c.id === H.id)!;
      const avant = structuredClone({ loadouts: lu().loadouts, actif: lu().activeLoadoutId });
      expect(avant.loadouts!.length, 'témoin : le héros du duel a deux sets').toBeGreaterThan(1);
      const autre = avant.loadouts!.find((l) => l.id !== avant.actif)!;
      const appels: [string, () => void][] = [
        ['creerLaPanoplie', () => partie.envoyer({ type: 'creerLaPanoplie', args: [H.id] })],
        ['supprimerLaPanoplie', () => partie.envoyer({ type: 'supprimerLaPanoplie', args: [H.id, autre.id] })],
      ];
      for (const [nom, envoyer] of appels) {
        expect(refusNeuf(partie, envoyer), `${nom} n’a pas prononcé son propre refus`).toBe(humanizeRefus({ motif: 'inventoryLocked' }));
        expect({ loadouts: lu().loadouts, actif: lu().activeLoadoutId }, `${nom} a touché aux sets en combat`).toEqual(avant);
      }
      expect(refusDInventaire(partie.etat()), 'l’écran lit le verrou que rendent les gestes').toEqual({ motif: 'inventoryLocked' });
    });
  });
});

describe('supprimerLaPanoplie — le verdict (`refusDeSupprimerSet`) est celui du geste', () => {
  it('hors combat, le dernier set ne se supprime pas : le geste le dit, jamais un no-op muet', () => {
    avecPartie({ ...etatInitialDuJeu(), party: [heroDuDuel()] }, (partie) => {
      const lu = () => partie.etat().party[0];
      const ids = (lu().loadouts ?? []).map((l) => l.id);
      expect(ids.length, 'témoin : le héros du duel a deux sets').toBe(2);
      partie.envoyer({ type: 'supprimerLaPanoplie', args: [lu().id, ids[0]] });
      expect(lu().loadouts!.map((l) => l.id), 'témoin : un set sur deux se supprime').toEqual([ids[1]]);
      const appel = partie.envoyer({ type: 'supprimerLaPanoplie', args: [lu().id, ids[1]] });
      expect(lu().loadouts!.map((l) => l.id), 'le dernier set a été supprimé').toEqual([ids[1]]);
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus: humanizeRefus({ motif: 'loadoutLast' }) });
      expect(refusDeSupprimerSet(partie.etat(), lu(), ids[1]), 'l’écran lit le refus que rend le geste').toEqual({ motif: 'loadoutLast' });
    });
  });
});

describe('transmettreLObjet et rangerLObjet — le verdict (`refusDInventaire`, co-localisation) est celui des gestes', () => {
  const mule = (ownerId: string, location: Possession['location'] = { kind: 'avec-son-proprietaire' }): Possession =>
    ({ uid: 'pos-1', ownerId, nature: 'bete', ref: { id: 'mule' }, location, items: [] }) as Possession;

  it('en combat, le héros ne donne pas son armure portée à sa mule (le verrou d’`equiperLObjet` ne se contourne pas)', () => {
    const H0 = heroDuDuel();
    enCombat((partie, H) => {
      const lu = () => partie.etat().battle!.combatants.find((c) => c.id === H.id)!;
      const armure = (lu().items ?? []).find((i) => i.kind === 'armor' && i.equipped)!;
      partie.envoyer({ type: 'transmettreLObjet', args: [armure.uid, 'pos-1'] });
      expect(lu().items!.some((i) => i.uid === armure.uid), 'l’armure a quitté le héros en plein combat').toBe(true);
      expect(partie.etat().possessions[0].items).toEqual([]);
      expect(partie.etat().refus?.texte).toBe(humanizeRefus({ motif: 'inventoryLocked' }));
    }, { possessions: [mule(H0.id)] });
  });

  it('en combat, rien ne se range ni ne sort d’un sac', () => {
    enCombat((partie, H) => {
      const lu = () => partie.etat().battle!.combatants.find((c) => c.id === H.id)!;
      const avant = structuredClone(lu().items);
      const objet = avant!.find((i) => !i.container)!;
      const sac = avant!.find((i) => i.container);
      partie.envoyer({ type: 'rangerLObjet', args: [objet.uid, sac?.uid ?? null] });
      expect(lu().items).toEqual(avant);
      expect(partie.etat().refus?.texte).toBe(humanizeRefus({ motif: 'inventoryLocked' }));
    });
  });

  it('hors combat : vers une mule laissée ailleurs, refusé ; vers soi-même, refusé avec sa propre raison', () => {
    const heros = heroDuDuel();
    const objet = (heros.items ?? [])[0];
    avecPartie({ ...etatInitialDuJeu(), party: [heros], possessions: [mule(heros.id, { kind: 'au-lieu', ref: { lieu: lieuDeTest('altdorf') } })] }, (partie) => {
      const loin = partie.envoyer({ type: 'transmettreLObjet', args: [objet.uid, 'pos-1'] });
      expect(partie.etat().possessions[0].items, 'l’objet a voyagé jusqu’à la mule laissée ailleurs').toEqual([]);
      const dite = dataLabel(objet.label);
      expect(ditParLAppel(partie, loin)).toEqual({ journal: [], refus: humanizeRefus({
        motif: 'giveNotColocated', porteur: nomDe(heros), destinataire: dataLabel(possessionLabel(partie.etat().possessions[0])), objet: dite,
      }) });
      const soi = partie.envoyer({ type: 'transmettreLObjet', args: [objet.uid, heros.id] });
      expect(ditParLAppel(partie, soi)).toEqual({ journal: [], refus: humanizeRefus({ motif: 'giveSelf', porteur: nomDe(heros), objet: dite }) });
      expect(partie.etat().party[0].items!.filter((i) => i.uid === objet.uid)).toHaveLength(1);
    });
  });
});

describe('gestes d’objet et de fiche en combat — un verdict par famille, celui des gestes', () => {
  it('evaluerLObjet : refusé en combat (`refusDInventaire`), rien ne change', () => {
    const H0 = heroDuDuel();
    const inconnu = { ...itemFromTrappingById('arme-simple', idsDeTest)!, uid: 'inconnu-1', identified: false as const };
    H0.items = [...(H0.items ?? []), inconnu];
    H0.skills = [...H0.skills, { id: 'evaluation', characteristic: 'intelligence', advances: 10 }, { id: 'intuition', characteristic: 'initiative', advances: 10 }];
    enCombat((partie, H) => {
      const lu = () => partie.etat().battle!.combatants.find((c) => c.id === H.id)!;
      const avant = structuredClone(lu().items);
      const gestes: [string, () => void][] = [
        ['evaluerLObjet', () => partie.envoyer({ type: 'evaluerLObjet', args: [inconnu.uid] })],
        ['evaluerLObjet (detect)', () => partie.envoyer({ type: 'evaluerLObjet', args: [inconnu.uid, 'detection'] })],
      ];
      for (const [nom, envoyer] of gestes) {
        expect(refusNeuf(partie, envoyer), `${nom} n’a pas prononcé son refus`).toBe(humanizeRefus({ motif: 'inventoryLocked' }));
        expect(lu().items, `${nom} a touché à l’objet en combat`).toEqual(avant);
        expect(partie.etat().party[0].items, `${nom} a touché à la copie du groupe`).toEqual(H0.items);
        expect(partie.etat().pendingCascade?.participants.some((e) => e.kind === 'marchand-evaluation') ?? false, `${nom} a ouvert une évaluation en combat`).toBe(false);
      }
    }, { party: [H0] });
  });

  it('l’apparence d’un objet, cosmétique, reste ouverte en combat : `poserLApparence` écrit les deux copies', () => {
    enCombat((partie, H) => {
      const objet = H.items!.find((i) => i.trappingId === 'arme-simple')!;
      expect(refusNeuf(partie, () => partie.envoyer({ type: 'poserLApparence', args: [objet.uid, 'hache'] })), 'l’apparence a été refusée en combat').toBeUndefined();
      const forme = (c: Combatant) => c.items!.find((i) => i.uid === objet.uid)!.shape;
      expect(forme(partie.etat().battle!.combatants.find((c) => c.id === H.id)!)).toEqual({ id: 'hache' });
      expect(forme(partie.etat().party.find((c) => c.id === H.id)!)).toEqual({ id: 'hache' });
    });
  });

  it('le background (`refusDuBackground`) et la Faveur (`refusDeRompreUneFaveur`) refusent en combat', () => {
    enCombat((partie, H) => {
      const lu = () => partie.etat().party.find((c) => c.id === H.id)!;
      const motivation = lu().motivation;
      expect(refusDuBackground(partie.etat())).toEqual({ motif: 'backgroundInCombat' });
      expect(refusNeuf(partie, () => partie.envoyer({ type: 'ecrireLHistorique', args: [H.id, { motivation: 'Venger mon frère' }] }))).toBe(humanizeRefus({ motif: 'backgroundInCombat' }));
      expect(lu().motivation, 'le background a changé en combat').toBe(motivation);
      expect(refusDeRompreUneFaveur(partie.etat())).toEqual({ motif: 'breakInCombat' });
      expect(refusNeuf(partie, () => partie.envoyer({ type: 'rompreLaFaveur', args: [H.id, 'faveur-1'] }))).toBe(humanizeRefus({ motif: 'breakInCombat' }));
      expect(partie.etat().favors?.map((f) => f.id), 'la Faveur a été rompue en combat').toEqual(['faveur-1']);
    }, (H) => ({ favors: [{ id: 'faveur-1', heroId: H.id, level: 'mineure', sens: 'due' as const, owedTo: 'Gotthard', desc: 'x', progress: 0 }] }));
  });
});

describe('deplacerLaCargaison — co-localisation des porteurs de cargaison (`carriersColocated`)', () => {
  it('hors carte, la cale du navire et la mule, tous deux avec le groupe, échangent leur vrac', () => {
    const h = heroDuDuel();
    const mule = { uid: 'pos-mule', ownerId: h.id, nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [], cargo: [] } as unknown as Possession;
    const vessel = { uid: 'navire-1', vehicleId: 'barge-fluviale', cargo: [{ uid: 'lot-1', cargoId: 'vin-eau-de-vie', enc: 10, basePriceGold: 1 }] } as unknown as EtatDeJeu['vessel'];
    avecPartie({ ...etatInitialDuJeu(), party: [h], possessions: [mule], vessel, worldMap: null }, (partie) => {
      partie.envoyer({ type: 'deplacerLaCargaison', args: ['lot-1', 'pos-mule', 2] });
      expect(partie.etat().vessel!.cargo).toEqual([{ uid: 'lot-1', cargoId: 'vin-eau-de-vie', enc: 8, basePriceGold: 1 }]);
      expect(partie.etat().possessions[0].cargo).toMatchObject([{ cargoId: 'vin-eau-de-vie', enc: 2, basePriceGold: 1 }]);
    });
  });
});

describe('equiperLObjet — le verrou (`refusDInventaire`) est celui du geste', () => {
  it('en combat, l’hôte texte ne retire pas une armure portée : rien ne bouge, le refus se dit', () => {
    enCombat((partie, H) => {
      const lu = () => partie.etat().battle!.combatants.find((c) => c.id === H.id)!;
      const armure = (lu().items ?? []).find((i) => i.kind === 'armor' && i.equipped);
      expect(armure, 'témoin : le héros du duel porte une armure').toBeTruthy();
      partie.envoyer({ type: 'equiperLObjet', args: [armure!.uid, false] });
      expect(lu().items!.find((i) => i.uid === armure!.uid)!.equipped, 'l’armure a été retirée en plein combat').toBe(true);
      expect(partie.etat().refus?.texte).toBe(humanizeRefus({ motif: 'inventoryLocked' }));
    });
  });
});

describe('buildAdvancementView — chaque achat porte le refus que son geste rend', () => {
  it('règle « mentor » active, sans mentor : la Caractéristique hors carrière n’est pas offerte, et le geste la refuse', () => {
    const heros = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), xp: 5000 };
    avecPartie({ ...etatInitialDuJeu(), party: [heros], flags: {} }, (partie) => {
      const vue = buildAdvancementView(partie.etat(), partie.etat().party[0]);
      const hors = vue.chars.find((c) => !c.inCareer)!;
      const dans = vue.chars.find((c) => c.inCareer)!;
      expect(hors.refus, 'la vue offre un achat que le geste refuse').toBe(humanizeRefus({ motif: 'charNeedsMentor', qui: nomDe(heros), quoi: { kind: 'caracteristique', char: hors.key } }));
      const refuse = partie.envoyer({ type: 'acheterLaCaracteristique', args: [heros.id, hors.key] });
      expect(partie.etat().party[0].xp, 'le geste a dépensé des PX que la vue refusait').toBe(5000);
      expect(ditParLAppel(partie, refuse)).toEqual({ journal: [], refus: hors.refus });
      expect(dans.refus, 'témoin : la Caractéristique de carrière reste offerte').toBeNull();
      partie.envoyer({ type: 'acheterLaCaracteristique', args: [heros.id, dans.key] });
      expect(partie.etat().party[0].xp).toBe(5000 - dans.nextCost!);
    }, { ...ENTREES, catalogue: composerLeJeu({ regles: { 'progression-mentor': true } }) });
  });

  it('à 0 PX : la vue refuse l’Augmentation au coût près, et le geste ne dépense rien', () => {
    const heros = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), xp: 0 };
    avecPartie({ ...etatInitialDuJeu(), party: [heros], flags: {} }, (partie) => {
      const vue = buildAdvancementView(partie.etat(), partie.etat().party[0]);
      const c = vue.chars.find((x) => x.inCareer)!;
      expect(c.refus).toBe(humanizeRefus({ motif: 'pxInsuffisantsDuHeros', qui: nomDe(heros), cout: c.nextCost! }));
      expect(vue.refusPx(0)).toBeNull();
      expect(vue.refusPx(c.nextCost!), 'le refus de PX de la vue est la raison, rédigée par la table').toEqual({ motif: 'pxInsuffisantsDuHeros', qui: nomDe(heros), cout: c.nextCost });
      const appel = partie.envoyer({ type: 'acheterLaCaracteristique', args: [heros.id, c.key] });
      expect(partie.etat().party[0].charAdvances?.[c.key] ?? 0, 'le geste a acheté ce que la vue refusait').toBe(heros.charAdvances?.[c.key] ?? 0);
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus: c.refus });
    });
  });

  it('à 0 PX, chaque achat de la vue porte EXACTEMENT le refus que rend son geste (Caractéristique, Compétence, Talent, Carrière)', () => {
    const heros = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), xp: 0 };
    avecPartie({ ...etatInitialDuJeu(), party: [heros], flags: {} }, (partie) => {
      const v = buildAdvancementView(partie.etat(), partie.etat().party[0]);
      const c = v.chars.find((x) => x.inCareer)!;
      const sk = v.skills.find((x) => x.known && x.inCareer)!;
      const ta = v.talents.find((x): x is TalentDesigne => !!x.talentId && !x.maxReached)!;
      const tg = v.targets.find((x) => x.ok) ?? v.targets[0];
      const lignes: [string, string | null, () => ResultatDeLAppel][] = [
        ['Caractéristique', c.refus, () => partie.envoyer({ type: 'acheterLaCaracteristique', args: [heros.id, c.key] })],
        ['Compétence', sk.refus, () => partie.envoyer({ type: 'acheterLaCompetence', args: [heros.id, sk.skill] })],
        ['Talent', ta.refus, () => partie.envoyer({ type: 'acheterLeTalent', args: [heros.id, { id: ta.talentId!, spec: ta.spec }] })],
        ['Carrière', tg.refus, () => partie.envoyer({ type: 'changerDeCarriere', args: [heros.id, tg.career, tg.level] })],
      ];
      for (const [nom, refus, envoyer] of lignes) {
        expect(refus, `${nom} : la vue l’offre à 0 PX`).toBeTruthy();
        expect(ditParLAppel(partie, envoyer()), `${nom} : la vue et le geste ne disent pas la même chose`).toEqual({ journal: [], refus });
      }
      expect(partie.etat().party[0].xp).toBe(0);
    });
  });

  it('changement de carrière libre : la vue porte le refus COMPLET du geste (validation, puis PX)', () => {
    const heros = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), xp: 0 };
    avecPartie({ ...etatInitialDuJeu(), party: [heros], flags: {} }, (partie) => {
      const v = buildAdvancementView(partie.etat(), partie.etat().party[0]);
      for (const cible of ['agitateur', 'carriere-inconnue']) {
        const { refus } = changementVers(partie.etat(), partie.etat().party[0], v, cible, 1);
        expect(refus, `${cible} : la vue offre un changement que le geste refuse`).toBeTruthy();
        expect(ditParLAppel(partie, partie.envoyer({ type: 'changerDeCarriere', args: [heros.id, cible, 1] })), `${cible} : la vue et le geste ne disent pas la même chose`).toEqual({ journal: [], refus });
      }
      expect(partie.etat().party[0].career).toBe('soldat');
    });
    const riche = { ...heros, xp: 5000 };
    avecPartie({ ...etatInitialDuJeu(), party: [riche], flags: {} }, (partie) => {
      const { refus } = changementVers(partie.etat(), partie.etat().party[0], buildAdvancementView(partie.etat(), partie.etat().party[0]), 'carriere-inconnue', 1);
      expect(refus, 'PX suffisants : la vue offre une carrière que la validation du geste refuse').toBeTruthy();
      expect(ditParLAppel(partie, partie.envoyer({ type: 'changerDeCarriere', args: [riche.id, 'carriere-inconnue', 1] }))).toEqual({ journal: [], refus });
    });
  });

  it('un Talent au Maxi n’est pas offert : la ligne porte le refus que rend `acheterLeTalent`', () => {
    const heros = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), xp: 5000 };
    avecPartie({ ...etatInitialDuJeu(), party: [heros], flags: {} }, (partie) => {
      let ligne = buildAdvancementView(partie.etat(), partie.etat().party[0]).talents.find((r) => r.talentId && !r.maxReached)!;
      for (let pas = 0; !ligne.maxReached && pas < 10; pas++) {
        partie.envoyer({ type: 'acheterLeTalent', args: [heros.id, { id: ligne.talentId!, spec: ligne.spec }] });
        ligne = buildAdvancementView(partie.etat(), partie.etat().party[0]).talents.find((r) => r.slotKey === ligne.slotKey)!;
      }
      expect(ligne.maxReached, 'témoin : le Talent a atteint son Maxi').toBe(true);
      const xp = partie.etat().party[0].xp;
      const appel = partie.envoyer({ type: 'acheterLeTalent', args: [heros.id, { id: ligne.talentId!, spec: ligne.spec }] });
      expect(partie.etat().party[0].xp, 'le geste a dépensé au-delà du Maxi').toBe(xp);
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus: ligne.refus });
    });
  });
});

describe('gestes de possession — le verdict (`refusGestePossession`) est celui des cinq gestes', () => {
  const mule: Possession = { uid: 'pos-1', ownerId: 'h1', nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession;
  const navire = (location: Possession['location']): Possession => ({
    uid: 'pos-2', ownerId: 'h1', nature: 'navire', vehicleId: 'barge-fluviale', location, items: [],
    naval: { morale: { score: 0, lastMoraleWeek: 0, factors: [] } },
  }) as unknown as Possession;
  const heros = () => ({ ...heroDuDuel(), id: 'h1' });

  it('embarquer sur un navire laissé à quai ailleurs : refusé, la mule reste avec le groupe', () => {
    const etat = { ...etatInitialDuJeu(), party: [heros()], possessions: [mule, navire({ kind: 'au-lieu', ref: { lieu: lieuDeTest('altdorf') } })] };
    avecPartie(etat, (partie) => {
      const attendu = { motif: 'possessionAilleurs', chose: dataLabel(possessionLabel(partie.etat().possessions[1])) } as const;
      expect(refusGestePossession(partie.etat(), mule.uid, { kind: 'embarquer', hostUid: 'pos-2' })).toEqual(attendu);
      const appel = partie.envoyer({ type: 'embarquer', args: [mule.uid, 'pos-2'] });
      expect(partie.etat().possessions[0].location, 'la mule a embarqué sur un navire absent').toEqual({ kind: 'avec-son-proprietaire' });
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus: humanizeRefus(attendu) });
      expect(ciblesDEmbarquement(partie.etat(), mule.uid)).toEqual({ cibles: [], refus: { motif: 'aucunNavire' } });
    });
  });

  it('laisser sans lieu courant (hors campagne) : refusé, la mule ne part nulle part', () => {
    avecPartie({ ...etatInitialDuJeu(), party: [heros()], possessions: [mule] }, (partie) => {
      const appel = partie.envoyer({ type: 'remiserLaPossession', args: [mule.uid] });
      expect(partie.etat().possessions[0].location).toEqual({ kind: 'avec-son-proprietaire' });
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus: humanizeRefus({ motif: 'horsDesLieux' }) });
    });
  });

  it('reprendre une possession laissée à un AUTRE Lieu que celui du groupe : refusé ; au bon Lieu, elle revient', () => {
    const aAltdorf = { ...mule, location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('altdorf') } } } as Possession;
    const carte = { places: [{ id: 'altdorf' }, { id: 'ubersreik' }] } as unknown as EtatDeJeu['worldMap'];
    const etat = (lieu: string) => ({ ...etatInitialDuJeu(), ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest(lieu) }), party: [heros()], possessions: [aAltdorf], worldMap: carte });
    avecPartie(etat('ubersreik'), (partie) => {
      const appel = partie.envoyer({ type: 'recupererLaPossession', args: [aAltdorf.uid] });
      expect(partie.etat().possessions[0].location, 'la mule a rejoint le groupe depuis un autre Lieu').toEqual({ kind: 'au-lieu', ref: { lieu: lieuDeTest('altdorf') } });
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus: humanizeRefus({ motif: 'possessionAilleurs', chose: dataLabel(possessionLabel(aAltdorf)) }) });
    });
    avecPartie(etat('altdorf'), (partie) => {
      partie.envoyer({ type: 'recupererLaPossession', args: [aAltdorf.uid] });
      expect(partie.etat().possessions[0].location).toEqual({ kind: 'avec-son-proprietaire' });
    });
  });

  it('débarquer d’un navire laissé à un autre Lieu : refusé (la mule ne contourne pas « Reprendre ») ; au Lieu du navire, elle débarque', () => {
    const aQuai = navire({ kind: 'au-lieu', ref: { lieu: lieuDeTest('altdorf') } });
    const aBord = { ...mule, location: { kind: 'embarquee', hostUid: 'pos-2' } } as Possession;
    const carte = { places: [{ id: 'altdorf' }, { id: 'ubersreik' }] } as unknown as EtatDeJeu['worldMap'];
    const etat = (lieu: string) => ({ ...etatInitialDuJeu(), ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest(lieu) }), party: [heros()], possessions: [aBord, aQuai], worldMap: carte });
    avecPartie(etat('ubersreik'), (partie) => {
      const appel = partie.envoyer({ type: 'debarquer', args: [aBord.uid] });
      expect(partie.etat().possessions[0].location, 'la mule a quitté un navire resté à Altdorf').toEqual({ kind: 'embarquee', hostUid: 'pos-2' });
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus: humanizeRefus({ motif: 'possessionAilleurs', chose: dataLabel(possessionLabel(aQuai)) }) });
    });
    avecPartie(etat('altdorf'), (partie) => {
      partie.envoyer({ type: 'debarquer', args: [aBord.uid] });
      expect(partie.etat().possessions[0].location).toEqual({ kind: 'avec-son-proprietaire' });
    });
  });

  it('embarquer sur un navire à quai AU LIEU COURANT : accepté (même règle que pour le quitter)', () => {
    const aQuai = navire({ kind: 'au-lieu', ref: { lieu: lieuDeTest('altdorf') } });
    const carte = { places: [{ id: 'altdorf' }] } as unknown as EtatDeJeu['worldMap'];
    avecPartie({ ...etatInitialDuJeu(), party: [heros()], possessions: [mule, aQuai], worldMap: carte, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }) }, (partie) => {
      expect(ciblesDEmbarquement(partie.etat(), mule.uid).cibles.map((p) => p.uid)).toEqual(['pos-2']);
      partie.envoyer({ type: 'embarquer', args: [mule.uid, 'pos-2'] });
      expect(partie.etat().possessions[0].location).toEqual({ kind: 'embarquee', hostUid: 'pos-2' });
    });
  });

  it('débarquer une possession qui n’est pas embarquée, abandonner une possession hors du groupe : refusés, et dits', () => {
    const orpheline = { ...mule, uid: 'pos-3', ownerId: 'parti' } as Possession;
    avecPartie({ ...etatInitialDuJeu(), party: [heros()], possessions: [mule, orpheline] }, (partie) => {
      const debarque = partie.envoyer({ type: 'debarquer', args: [mule.uid] });
      expect(ditParLAppel(partie, debarque)).toEqual({ journal: [], refus: humanizeRefus({ motif: 'dejaAvecLeGroupe' }) });
      const abandon = partie.envoyer({ type: 'cederLaPossession', args: [orpheline.uid] });
      expect(partie.etat().possessions[1].destroyed, 'une possession hors du groupe a été abandonnée').toBeFalsy();
      expect(ditParLAppel(partie, abandon)).toEqual({ journal: [], refus: humanizeRefus({ motif: 'possessionHorsDuGroupe' }) });
    });
  });

  it('une possession dont le propriétaire n’est pas du groupe ne se déplace pas', () => {
    const orpheline = { ...mule, ownerId: 'parti' } as Possession;
    avecPartie({ ...etatInitialDuJeu(), party: [heros()], possessions: [orpheline, navire({ kind: 'avec-son-proprietaire' })] }, (partie) => {
      partie.envoyer({ type: 'embarquer', args: [orpheline.uid, 'pos-2'] });
      expect(partie.etat().possessions[0].location).toEqual({ kind: 'avec-son-proprietaire' });
      expect(refusGestePossession(partie.etat(), orpheline.uid, { kind: 'abandonner' })).toEqual({ motif: 'possessionHorsDuGroupe' });
    });
  });

  it('témoin : sur un navire du groupe, la mule embarque', () => {
    avecPartie({ ...etatInitialDuJeu(), party: [heros()], possessions: [mule, navire({ kind: 'avec-son-proprietaire' })] }, (partie) => {
      expect(ciblesDEmbarquement(partie.etat(), mule.uid).cibles.map((p) => p.uid)).toEqual(['pos-2']);
      partie.envoyer({ type: 'embarquer', args: [mule.uid, 'pos-2'] });
      expect(partie.etat().possessions[0].location).toEqual({ kind: 'embarquee', hostUid: 'pos-2' });
    });
  });
});

describe('ouvrirLeMedecin — le verdict (`refusDeSoins`) est celui du geste', () => {
  it('en combat, l’infirmerie ne s’ouvre pas et le refus se dit (jamais un no-op muet)', () => {
    enCombat((partie, H) => {
      partie.envoyer({ type: 'ouvrirLeMedecin', args: [H.id] });
      expect(partie.etat().medic).toBeFalsy();
      expect(partie.etat().refus?.texte).toBe(t('refus.soinsParLaBarre'));
      expect(refusDeSoins(partie.etat(), H.id)).toEqual({ motif: 'soinsParLaBarre' });
    });
  });

  it('sur un héros indemne, l’infirmerie ne s’ouvre pas : le geste dit qu’il n’y a rien à soigner', () => {
    const heros = heroDuDuel();
    avecPartie({ ...etatInitialDuJeu(), party: [heros] }, (partie) => {
      const appel = partie.envoyer({ type: 'ouvrirLeMedecin', args: [heros.id] });
      expect(partie.etat().medic, 'l’infirmerie s’est ouverte sur un héros indemne').toBeFalsy();
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus: t('refus.rienASoigner', { qui: nomDe(heros) }) });
      const raison = refusDeSoins(partie.etat(), heros.id);
      expect(raison).toEqual({ motif: 'rienASoigner', qui: nomDe(heros) });
      expect(humanizeRefus(raison!), 'l’écran lit le refus que rend le geste').toBe(partie.etat().refus?.texte);
      expect(refusDeSoins(partie.etat()), 'sans patient demandé, personne ne s’offre').toEqual({ motif: 'personneASoigner' });
    });
  });
});

describe('acheterLaComposante — le verdict (`refusAchatDeComposant`) est celui du geste', () => {
  it('un sort inconnu du héros : refusé, rien n’est payé', () => {
    const heros = heroDuDuel();
    const refus = humanizeRefus({ motif: 'sortAbsent', id: 'projectile-magique-inexistant' });
    expect(refusAchatDeComposant(heros, 'projectile-magique-inexistant')).toBe(refus);
    avecPartie({ ...etatInitialDuJeu(), party: [heros] }, (partie) => {
      const appel = partie.envoyer({ type: 'acheterLaComposante', args: [heros.id, 'projectile-magique-inexistant'] });
      expect((partie.etat().party[0].items ?? []).filter((it) => itemCapability(it, 'isSpellComponent'))).toEqual([]);
      expect(ditParLAppel(partie, appel)).toEqual({ journal: [], refus });
    });
  });
});
