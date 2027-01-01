/**
 * LA PROCÉDURE DU ROSTER sur le `Stockage` d'un hôte (#3041) : charger, ajouter, retirer, mettre à jour ; tout
 * chargement qui retire (autre format) ou élague (#1463 LD.1) écrit son témoin dans le même stockage, consommé
 * par `prendreLesTemoinsDuRoster`, quel que soit le geste qui a chargé. Un stockage absent ou qui lève ne casse
 * aucun geste. Le roster d'un jeu se juge sous le catalogue de ce jeu, jamais sous la partie branchée, et aucun jeu
 * ne voit ni ne réécrit celui d'un autre (MyEdO/game#5218).
 */
import { idsDeTest, rosterDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  ajouterAuRoster, chargerLeRoster, fichierDuHeros, importerAuRoster, mettreAJourLeRoster, prendreLesTemoinsDuRoster, retirerDuRoster,
  type RosterDuJeu,
} from './roster';
import { ESPECE_DU_LIVRE, ETAT_DU_LIVRE, LIVRE_D_UN_HEROS, LIVRE_D_UNE_ESPECE } from './catalogue.testkit';
import { zonesDeLEtat } from './ecran.testkit';
import { panneauApres } from './jouerLeJeu';
import { nouvellesEntrees, ouvrirAuGroupe, type JeuOuvert } from './partie';
import type { Livre } from '../data/schemas/catalogue/composition';
import { rouvrirParLeJeu } from './sauvegardes.testkit';
import { especesOffertes, withSpecies } from '../noyau/creation/tiragesDuBrouillon';
import { refusDuBrouillon } from '../noyau/creation/choixDuBrouillon';
import { brouillonAuxJets } from '../noyau/creation/remplir.testkit';
import { pagesDeCreation } from '../noyau/creation/vueDeLaCreation';
import {
  herosDuRosterOfferts,
  herosPlaces,
  snapshotSave,
  humanizeRefus,
} from '../noyau/index';
import { engagerSurLeJeu } from './roster.testkit';
import { catalogueDuBanc, JEU_DE_TEST, ouvrirLeBanc, surUnBancHorsTest } from '../noyau/banc.testkit';
import { newDraft } from '../noyau/creation/tiragesDuBrouillon';
import { createHero } from '../engine/character';
import {
  ecrireLeRoster,
  type RosterEntry,
} from '../noyau/index';
import { rosterExport, rosterImport, type HerosDuRoster } from '../noyau/persistance/roster';
import { stockageEnMemoire, stockageQuiLeve } from '../lib/stockage.testkit';
import type { Stockage } from '../lib/stockage';
import { t } from '../i18n';
import { brouillonComplet } from '../noyau/creation/engagement.testkit';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import { PRETIRE_DE_TEST, poserLesPretires } from '../noyau/creation/pretireDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

/** Le jeu dont les suites lisent le roster, et le catalogue sous lequel elles le lisent, celui du banc. */
const JEU = { id: 'jeu-du-roster' };
const CAT = catalogueDuBanc();
const CLE = `wfrp4.roster.${JEU.id}`;
/** Le roster de `JEU` dans le stockage `s`, aucun sans stockage. */
const r = (s: Stockage | null): RosterDuJeu | null => s && { stockage: s, jeu: JEU };
/** `FORMAT_ROSTER` avant que l'id d'un héros de roster soit un `IdDeHerosDuRoster` (#2907 L3). */
const FORMAT_ROSTER_SANS_ID_DE_ROSTER = '0b4ad0cb46304157';
const ETAT_CONNU = 'a-terre';
const ETAT_INCONNU = 'etat-hors-registre';

const hero = (id: string, label = 'Héros'): HerosDuRoster => ({ id, label, camp: 'groupe' }) as unknown as HerosDuRoster;
const entry = (id: string, label?: string): RosterEntry => ({ hero: hero(id, label), wealth: { gold: 1, silver: 2, brass: 3 }, draft: brouillonComplet() });

describe('la procédure du roster sur un stockage', () => {
  it('vide au départ, sans témoin', () => {
    const s = stockageEnMemoire();
    expect(chargerLeRoster(r(s), CAT)).toEqual([]);
    expect(prendreLesTemoinsDuRoster(r(s))).toBeNull();
  });

  it('ajouter puis charger ; ajouter le même héros le remplace ; retirer garde les autres', () => {
    const s = stockageEnMemoire();
    ajouterAuRoster(r(s), CAT, entry('h1'));
    ajouterAuRoster(r(s), CAT, entry('h2'));
    ajouterAuRoster(r(s), CAT, entry('h1', 'Renommé'));
    expect(chargerLeRoster(r(s), CAT)).toEqual([entry('h2'), entry('h1', 'Renommé')]);
    retirerDuRoster(r(s), CAT, 'h2');
    expect(chargerLeRoster(r(s), CAT)).toEqual([entry('h1', 'Renommé')]);
    expect(prendreLesTemoinsDuRoster(r(s))).toBeNull();
    expect(s.contenu.get(CLE)).toBe(ecrireLeRoster([entry('h1', 'Renommé')]));
  });

  it('mettre à jour porte le héros présent, et n’ajoute pas un héros absent', () => {
    const s = stockageEnMemoire();
    ajouterAuRoster(r(s), CAT, entry('h1'));
    const edite = combattantDeTest({ ...hero('h1'), motivation: 'sigmar' });
    mettreAJourLeRoster(r(s), CAT, edite);
    mettreAJourLeRoster(r(s), CAT, hero('absent'));
    expect(chargerLeRoster(r(s), CAT)).toEqual([{ ...entry('h1'), hero: edite, draft: { ...brouillonComplet(), motivation: 'sigmar' } }]);
  });

  it('un roster d’un autre format, ou illisible : RETIRÉ du stockage, témoin `retire` posé, pris une fois', () => {
    for (const brut of [JSON.stringify({ version: 'autre-format', heros: [entry('h1')] }), '{pas du json']) {
      const s = stockageEnMemoire();
      s.contenu.set(CLE, brut);
      expect(chargerLeRoster(r(s), CAT)).toEqual([]);
      expect(s.contenu.has(CLE)).toBe(false);
      chargerLeRoster(r(s), CAT);
      expect(prendreLesTemoinsDuRoster(r(s))).toEqual({ retire: true, elagage: null });
      expect(prendreLesTemoinsDuRoster(r(s)), 'le témoin pris ne se reprend pas').toBeNull();
    }
  });

  it('un roster stocké sous le format d’avant l’id de roster (#2907), aux héros `hero-N` : RETIRÉ au chargement', () => {
    const s = stockageEnMemoire();
    s.contenu.set(CLE, JSON.stringify({ version: FORMAT_ROSTER_SANS_ID_DE_ROSTER, heros: [entry('hero-1')] }));
    expect(chargerLeRoster(r(s), CAT)).toEqual([]);
    expect(s.contenu.has(CLE)).toBe(false);
    expect(prendreLesTemoinsDuRoster(r(s))).toEqual({ retire: true, elagage: null });
  });

  it('le témoin survit à un geste d’ÉCRITURE : `ajouterAuRoster` sur un roster d’un autre format', () => {
    const s = stockageEnMemoire();
    s.contenu.set(CLE, JSON.stringify({ version: 'autre-format', heros: [entry('h0')] }));
    ajouterAuRoster(r(s), CAT, entry('h1'));
    expect(chargerLeRoster(r(s), CAT)).toEqual([entry('h1')]);
    expect(prendreLesTemoinsDuRoster(r(s))?.retire).toBe(true);
    expect(prendreLesTemoinsDuRoster(r(s))).toBeNull();
  });

  it('le témoin survit à un geste d’ÉCRITURE : `mettreAJourLeRoster` sur un roster qui porte un État inconnu', () => {
    const s = stockageEnMemoire();
    const porteur = { ...entry('h1'), hero: { ...hero('h1'), conditions: [{ id: ETAT_INCONNU, value: 1 }] } as unknown as HerosDuRoster };
    s.contenu.set(CLE, ecrireLeRoster([porteur]));
    mettreAJourLeRoster(r(s), CAT, hero('h1', 'Édité'));
    expect(prendreLesTemoinsDuRoster(r(s))?.elagage?.etats).toContain(ETAT_INCONNU);
  });

  it('un héros qui porte un État hors du registre : gardé sans lui, roster RÉÉCRIT élagué, témoin `elagage` posé (#1463 LD.1)', () => {
    const s = stockageEnMemoire();
    const porteur = { ...entry('h2'), hero: { ...hero('h2'), conditions: [{ id: ETAT_CONNU, value: 1 }, { id: ETAT_INCONNU, value: 1 }] } as unknown as HerosDuRoster };
    s.contenu.set(CLE, ecrireLeRoster([entry('h1'), porteur]));
    const heros = chargerLeRoster(r(s), CAT);
    expect(heros[1].hero.conditions).toEqual([{ id: ETAT_CONNU, value: 1 }]);
    expect(s.contenu.get(CLE)).toBe(ecrireLeRoster(heros));
    expect(prendreLesTemoinsDuRoster(r(s))).toEqual({ retire: false, elagage: { regles: [], etats: [ETAT_INCONNU], groupes: [], entrees: {}, profils: [] } });
    chargerLeRoster(r(s), CAT);
    expect(prendreLesTemoinsDuRoster(r(s)), 'le roster réécrit ne se ré-élague pas').toBeNull();
  });

  it('sans stockage, ou un stockage qui lève : roster vide, aucun geste ne lève', () => {
    for (const s of [null, stockageQuiLeve]) {
      expect(chargerLeRoster(r(s), CAT)).toEqual([]);
      expect(prendreLesTemoinsDuRoster(r(s))).toBeNull();
      expect(() => ajouterAuRoster(r(s), CAT, entry('h1'))).not.toThrow();
      expect(() => retirerDuRoster(r(s), CAT, 'h1')).not.toThrow();
      expect(() => mettreAJourLeRoster(r(s), CAT, hero('h1'))).not.toThrow();
    }
  });
});

describe('ré-importer un export (#2907)', () => {
  it('l’export d’un héros du roster, ré-importé, met à jour son entrée ; un héros neuf s’ajoute', () => {
    const s = stockageEnMemoire();
    ajouterAuRoster(r(s), CAT, entry('h1', 'Avant'));
    for (const e of [entry('h1', 'Après'), entry('h2', 'Neuf')]) {
      const lu = rosterImport(rosterExport(e), CAT);
      ajouterAuRoster(r(s), CAT, lu.entry!);
    }
    expect(chargerLeRoster(r(s), CAT).map((e) => `${e.hero.id}:${e.hero.label}`)).toEqual(['h1:Après', 'h2:Neuf']);
  });
});

describe('importer un fichier malformé (#7426)', () => {
  const fichier = (champs: object) => JSON.stringify({ ...JSON.parse(rosterExport(entry('h1'))), ...champs });
  const invalide = humanizeRefus({ motif: 'personnageIllisible' }, CAT);
  it.each<[string, object, string]>([
    ['un brouillon sans ses champs', { draft: { procedure: '4e' } }, invalide],
    ['un brouillon en tableau', { draft: [] }, invalide],
    ['une Compétence d’espèce inconnue', { draft: { ...brouillonComplet(), speciesPlus5: [{ id: 'inconnu' }] } }, 'Choisissez 3 Compétences d’espèce à +5 et 3 à +3.'],
    ['un Talent disparu', { draft: { ...brouillonComplet(), careerTalent: { id: 'inconnu' } } }, 'Un Talent de ce personnage n’existe plus : choisissez-en un autre.'],
    ['une réassignation à trou', { draft: { ...brouillonComplet(), assignment: {} } }, invalide],
    ['un ascendant inconnu', { draft: { ...brouillonComplet(), ascendant: 'inconnu' } }, invalide],
    ['une clé en trop', { draft: { ...brouillonComplet(), inconnue: 1 } }, invalide],
  ])('%s : un refus en mots de jeu, sans lever ni rien écrire', (_, champs, refus) => {
    const s = stockageEnMemoire();
    expect(importerAuRoster(r(s), CAT, fichier(champs))).toEqual({ refus });
    expect(chargerLeRoster(r(s), CAT)).toEqual([]);
  });

  it('d’un autre format, son brouillon malformé ne masque pas la raison ; bien formé, il entre', () => {
    const s = stockageEnMemoire();
    expect(importerAuRoster(r(s), CAT, fichier({ version: 'ancien', draft: {} }))).toEqual({ refus: humanizeRefus({ motif: 'personnageDAutreFormat' }, CAT) });
    expect([importerAuRoster(r(s), CAT, fichier({})), chargerLeRoster(r(s), CAT).map((e) => e.hero.id)]).toEqual([{ avis: null }, ['h1']]);
  });
});

describe('engager un brouillon de création (#3059)', () => {
  const membre = (i: number) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `Membre ${i}`, seed: i });

  it('valide : l’entrée au roster garde le brouillon exact, le héros entre au groupe', () => {
    const s = stockageEnMemoire();
    const banc = ouvrirLeBanc();
    const d = brouillonComplet();
    expect(engagerSurLeJeu(r(s), banc.getState(), d, rosterDeTest('session'))).toBeNull();
    const [entree] = chargerLeRoster(r(s), CAT);
    expect(entree.draft).toEqual(d);
    expect(banc.getState().party.map((h) => h.id)).toEqual([entree.hero.id]);
  });

  it('une étape invalide refuse, sans rien écrire', () => {
    const s = stockageEnMemoire();
    const banc = ouvrirLeBanc();
    expect(engagerSurLeJeu(r(s), banc.getState(), newDraft(4242), rosterDeTest('session'))).toBe('Choisissez votre race.');
    expect(chargerLeRoster(r(s), CAT)).toEqual([]);
    expect(banc.getState().party).toEqual([]);
  });

  it('un groupe complet refuse, sans rien écrire', () => {
    const s = stockageEnMemoire();
    const banc = ouvrirLeBanc({ etat: { party: [1, 2, 3, 4].map(membre) } });
    expect(engagerSurLeJeu(r(s), banc.getState(), brouillonComplet(), rosterDeTest('session'))).toBe('Le groupe est complet (4 héros).');
    expect(chargerLeRoster(r(s), CAT)).toEqual([]);
  });

  it('deux sessions engagent chacune un brouillon au même roster : il garde les deux héros (#2907 S2)', () => {
    const s = stockageEnMemoire();
    for (const label of ['Alda', 'Bruno']) surUnBancHorsTest((banc) => expect(engagerSurLeJeu(r(s), banc.getState(), brouillonComplet(label), rosterDeTest(label))).toBeNull());
    expect(chargerLeRoster(r(s), CAT).map((e) => e.hero.label)).toEqual(['Alda', 'Bruno']);
  });

  it('en édition, le héros remplace en place celui qu’il modifie ; son entrée de roster est conservée, un pré-tiré en reçoit une à lui (#6079)', () => {
    const s = stockageEnMemoire();
    const auRoster = { ...membre(1), id: rosterDeTest('avant')('hero') };
    ajouterAuRoster(r(s), CAT, { hero: auRoster, wealth: { gold: 0, silver: 0, brass: 0 }, draft: brouillonComplet() });
    poserLesPretires();
    const pretire = { ...membre(2), id: idDuPretire(PRETIRE_DE_TEST.id) };
    const banc = ouvrirLeBanc({ etat: { party: [auRoster, pretire] } });
    for (const h of [auRoster, pretire]) expect(engagerSurLeJeu(r(s), banc.getState(), brouillonComplet(), rosterDeTest('session'), h.id)).toBeNull();
    const neuf = rosterDeTest('session')('hero');
    expect(banc.getState().party.map((h) => [h.id, h.idDeRoster])).toEqual([[auRoster.id, undefined], [pretire.id, neuf]]);
    expect(banc.getState().party.map((h) => h.label)).toEqual([brouillonComplet().label, brouillonComplet().label]);
    expect(chargerLeRoster(r(s), CAT).map((e) => e.hero.id)).toEqual([auRoster.id, neuf]);
    expect(engagerSurLeJeu(r(s), banc.getState(), brouillonComplet('Réédité'), rosterDeTest('autre'), pretire.id)).toBeNull();
    expect(chargerLeRoster(r(s), CAT).map((e) => [e.hero.id, e.hero.label]), 'réédité, il garde la sienne').toEqual([[auRoster.id, brouillonComplet().label], [neuf, 'Réédité']]);
  });

  it('un héros édité se refuse comme doublon depuis son entrée de roster, au groupe comme en réserve, au recrutement comme au remplacement (#6079)', () => {
    const s = stockageEnMemoire();
    const [a, b] = [membre(1), membre(2)];
    const banc = ouvrirLeBanc({ etat: { party: [a, b] } });
    expect(engagerSurLeJeu(r(s), banc.getState(), brouillonComplet('Alda'), rosterDeTest('alda'), a.id)).toBeNull();
    const [entree] = chargerLeRoster(r(s), CAT);
    const recrue = { brouillon: entree.draft, id: entree.hero.id };
    const doublon = { motif: 'partyDuplicate', qui: 'Alda' };
    const places = () => herosPlaces(banc.getState()).map((h) => h.id);
    const refuse = () => {
      expect(herosDuRosterOfferts(banc.getState(), [entree])[0].refus).toEqual(doublon);
      banc.actions.recruterLeHeros(recrue);
      expect(banc.getState().refus?.raison).toEqual(doublon);
      banc.actions.remplacerLeHeros(b.id, recrue);
      expect([banc.getState().refus?.raison, places().sort()]).toEqual([doublon, [a.id, b.id].sort()]);
    };
    refuse();
    banc.actions.mettreEnReserve(a.id);
    expect(banc.getState().party.map((h) => h.id), 'témoin : en réserve').toEqual([b.id]);
    refuse();
  });

  it('un hôte sans roster : la carte d’un héros du groupe offre « Renvoyer », jamais « Modifier » (#6079)', () => {
    const banc = ouvrirLeBanc({ etat: { party: [membre(1)] } });
    const boutons = zonesDeLEtat(banc.getState())['groupe.heros'][0].elements.filter((e) => e.type === 'bouton').map((b) => b.id.split('/')[0]);
    expect(boutons).toEqual(['fiche', 'renvoyer']);
  });

  it('en édition, un héros sans id de roster garde son id : ce que l’état cite de lui pointe toujours vers lui ; une seule entrée de roster', () => {
    const s = stockageEnMemoire();
    const [a, b] = [membre(1), membre(2)];
    const banc = ouvrirLeBanc({ etat: {
      party: [a, b],
      possessions: [{ uid: 'pos-a', nature: 'bete', ownerId: a.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'cheval-de-monte' }, label: 'Cheval' }],
      etats: { sosie: a.id },
      pendingOrders: [{ genre: 'commande', heroId: a.id, articleId: 'corde' }],
    } });
    for (const label of ['Édité', 'Rééditée']) expect(engagerSurLeJeu(r(s), banc.getState(), brouillonComplet(label), rosterDeTest(label), a.id)).toBeNull();
    const etat = banc.getState();
    expect(etat.party.map((h) => h.id)).toEqual([a.id, b.id]);
    const cites = [...etat.possessions.map((p) => p.ownerId), ...Object.values(etat.etats), ...etat.pendingOrders.map((o) => o.heroId)];
    expect(cites).toEqual([a.id, a.id, a.id]);
    const roster = chargerLeRoster(r(s), CAT);
    expect(roster.map((e) => `${e.hero.id}:${e.hero.label}`)).toEqual(['Édité-hero-1:Rééditée']);
    expect(etat.party[0].idDeRoster).toBe('Édité-hero-1');
    expect(etat.party[0].label).toBe('Rééditée');
  });
});

describe('le roster d’un jeu, jugé sous le catalogue de ce jeu (MyEdO/game#5218)', () => {
  const REGLES = { 'creation-5e': true };
  /** Le jeu A, à livre : l'espèce, le plan de carrière, l'État et le Groupe de fixture ; le jeu B, sans livre. */
  const JEU_A = { ...JEU_DE_TEST, id: 'jeu-a-livre', composition: { regles: REGLES, livre: { ...LIVRE_D_UNE_ESPECE, ...LIVRE_D_UN_HEROS } } };
  const JEU_B = { ...JEU_DE_TEST, id: 'jeu-sans-livre', composition: { regles: REGLES } };
  /** La partie au groupe du jeu `jeu`, ouverte sous ses règles et branchée, tenue par un hôte. */
  const ouvrir = (jeu: JeuOuvert<Livre>) => {
    const o = { ...ouvrirAuGroupe(nouvellesEntrees({ graine: 1, regles: REGLES }), jeu, () => {}), lignes: 0, jour: null };
    o.partie.etat();
    return o;
  };

  it('A crée sous la création de la 5e, engage, sauvegarde et rouvre un héros de l’espèce de son livre ; B ne l’offre pas, ne voit pas le roster de A et refuse l’import de son export', () => {
    const stockage = stockageEnMemoire();
    const ouverte = ouvrir(JEU_A);
    const catA = ouverte.partie.etat().catalogue;
    const rosterA = { stockage, jeu: JEU_A };
    const tire = ouverte.partie.tirerUnBrouillon();
    expect([tire.procedure, especesOffertes(tire, catA).map((e): string => e.id).includes(ESPECE_DU_LIVRE)], 'A offre l’espèce de son livre, en 5e').toEqual(['5e', true]);
    const d = brouillonAuxJets(withSpecies(tire, ESPECE_DU_LIVRE), 'presentation', catA);
    const enCreation = snapshotSave(ouverte.partie.etat(), '2026-12-04T00:00:00.000Z');
    ouverte.partie.fermer();
    const idDeLEntree = rosterDeTest('a')('hero');
    const reprise = rouvrirParLeJeu(JEU_A, { ...enCreation, data: { ...enCreation.data, creation: { brouillon: d, porteur: 'creation/1/0', entree: { idDeLEntree } } } });
    const a = { ...reprise, lignes: 0, jour: null };
    const pages = pagesDeCreation(d, catA);
    expect(panneauApres(a, { creation: { geste: 'engager', args: [] } }, { creation: { page: pages[pages.length - 1] } }, { apresLAppel: () => {}, roster: rosterA }), 'engagé, la création se ferme').toBeNull();
    const [entree] = chargerLeRoster(rosterA, catA);
    const [heros] = a.partie.etat().party;
    expect([entree.draft, heros.id, heros.species]).toEqual([d, entree.hero.id, ESPECE_DU_LIVRE]);
    const save = snapshotSave(a.partie.etat(), '2026-12-04T00:00:00.000Z');
    a.partie.fermer();
    const rouverte = rouvrirParLeJeu(JEU_A, save);
    try {
      expect([rouverte.retraits, rouverte.partie.etat().party]).toEqual([null, [heros]]);
    } finally {
      rouverte.partie.fermer();
    }

    const b = ouvrir(JEU_B);
    try {
      const catB = b.partie.etat().catalogue;
      const rosterB = { stockage, jeu: JEU_B };
      expect(especesOffertes(b.partie.tirerUnBrouillon(), catB).map((e) => e.id), 'B n’offre pas l’espèce du livre de A').not.toContain(ESPECE_DU_LIVRE);
      expect(chargerLeRoster(rosterB, catB), 'B ne voit pas le roster de A').toEqual([]);
      expect(refusDuBrouillon(d, catB), 'témoin : B refuse le brouillon de A').toEqual({ motif: 'creationInachevee', reste: 'race' });
      expect(importerAuRoster(rosterB, catB, fichierDuHeros(rosterA, catA, entree.hero.id)!.texte)).toEqual({ refus: t('refus.creationInachevee.race') });
      expect([chargerLeRoster(rosterB, catB), chargerLeRoster(rosterA, catA)]).toEqual([[], [entree]]);
    } finally {
      b.partie.fermer();
    }
  });

  it('un roster de A qui porte l’État de son livre se lit pareil sous A branchée, B branchée ou sans partie, et le chargement de B ne réécrit jamais le stockage de A', () => {
    const stockage = stockageEnMemoire();
    const a = ouvrir(JEU_A);
    const catA = a.partie.etat().catalogue;
    a.partie.fermer();
    const rosterA = { stockage, jeu: JEU_A };
    const porteur = { ...entry('h1'), hero: { ...hero('h1'), conditions: [{ id: ETAT_DU_LIVRE, value: 1 }] } as unknown as HerosDuRoster };
    ajouterAuRoster(rosterA, catA, porteur);
    const ecrit = new Map(stockage.contenu);
    const lectures = [JEU_A, JEU_B, null].map((branche) => {
      if (!branche) return chargerLeRoster(rosterA, catA);
      const o = ouvrir(branche);
      try {
        chargerLeRoster({ stockage, jeu: branche }, o.partie.etat().catalogue);
        return chargerLeRoster(rosterA, catA);
      } finally {
        o.partie.fermer();
      }
    });
    expect(lectures).toEqual([[porteur], [porteur], [porteur]]);
    expect([stockage.contenu, prendreLesTemoinsDuRoster(rosterA)], 'le stockage de A n’est jamais réécrit, rien n’est élagué').toEqual([ecrit, null]);
  });
});
