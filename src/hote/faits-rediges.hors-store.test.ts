/**
 * La rédaction d'un fait par l'hôte (#4574) : la phrase d'une entrée `fait` d'un genre de l'étape 3c est celle que le
 * noyau écrivait avant les faits, à l'octet ; un genre muet ou un objet sans changement ne se rédige pas ; une application
 * mêlée se rédige dans son ordre.
 */
import { entreeDeNarration } from '../engine/journal';
import type { EffectSource } from '../engine/types';
import { tableauDIvresse } from '../engine/passifsDIvresse';
import { describe, it, expect } from 'vitest';
import { type EntreeDuJournal, type FaitApplique } from '../noyau/index';
import { fixtureText } from '../i18n/fixtureText';
import { redigerLEntree } from './journal';
import { tonDeLEntree } from './recitDuCoup';
import { revealToStep } from '../noyau/revealStep';
import { refLabel, type Jeu } from '../noyau/index';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { gainsDuGroupe } from './ecran/fenetreDeJet';
import { zonesDeLEcran } from './ecran/ensemble';
import { projeter } from './projection';
import { fenetreADessiner } from './gestes';
import { catalogueDeLaPartie } from './contenu';
import type { Puce } from './elements';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from '../noyau/banc.testkit';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { OpsCtx } from '../engine/ops/contexte';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { tableTotale } from '../lib/tableTotale';
import { MALADIES_DE_TEST, idDeMaladie } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

/** Le même malus d'ivresse `n` à chaque Caractéristique que l'ivresse touche. LDB 09 l.473 */
const malusEgal = (n: number) => tableTotale(tableauDIvresse(catalogueDuBanc()).characteristics, () => n);

const sur = { cible: 'h', camp: 'groupe' } as const;
const fait = (f: FaitApplique, source?: string | EffectSource): EntreeDuJournal =>
  ({ sorte: 'fait', fait: f, nom: fixtureText('Cobaye'), ...(source !== undefined ? { source: typeof source === 'string' ? { libelle: fixtureText(source) } : { entite: source } } : {}) });

const PHRASES: [FaitApplique, string, (string | EffectSource)?][] = [
  [{ genre: 'blessures', ...sur, valeur: -6 }, 'Cobaye subit 6 Blessures.'],
  [{ genre: 'blessures', ...sur, valeur: -3, mitigation: 'sans' }, 'Cobaye subit 3 Blessures, sans que l’armure ni l’Endurance n’y changent rien.'],
  [{ genre: 'blessures', ...sur, valeur: -3, mitigation: { pa: 'touches', be: 'deduit' } }, 'Cobaye subit 3 Blessures (PA, BE déduit).'],
  [{ genre: 'blessures', ...sur, valeur: -5, mitigation: { pa: 'ignores', be: 'deduit' } }, 'Cobaye subit 5 Blessures (PA ignorés, BE déduit).'],
  [{ genre: 'blessures', ...sur, valeur: 4 }, 'Cobaye regagne 4 Blessures.'],
  [{ genre: 'blessures', ...sur, valeur: 3, vol: true }, 'Cobaye draine 3 Blessures.'],
  [{ genre: 'etat', ...sur, id: 'hemorragique', valeur: -1, verrouLeve: true }, "Cobaye : l'État Hémorragique est levé par le soin (Blessure critique)."],
  [{ genre: 'etat', ...sur, id: 'extenue', valeur: 0, verrouLeve: true }, 'Cobaye : plus rien ne retient l’État Exténué, qui peut se retirer.'],
  [{ genre: 'avantage', unite: 'avantage', ...sur, valeur: 2, total: 2 }, 'Cobaye gagne 2 Avantages.'],
  [{ genre: 'avantage', unite: 'avantage', ...sur, valeur: 1, total: 1 }, 'Cobaye gagne 1 Avantage.'],
  [{ genre: 'avantage', unite: 'avantage', ...sur, valeur: 2, total: 3, complete: true }, 'Cobaye porte son Avantage à 3.'],
  [{ genre: 'avantage', unite: 'avantage', ...sur, valeur: -3, total: 0 }, 'Cobaye perd tous ses Avantages.'],
  [{ genre: 'etat', ...sur, id: 'sonne', valeur: 2 }, 'Cobaye reçoit 2 État Sonné.'],
  [{ genre: 'etat', ...sur, id: 'aveugle', valeur: 1, duree: { rounds: 3 } }, 'Cobaye reçoit 1 État Aveuglé (3 Rounds).'],
  [{ genre: 'etat', ...sur, id: 'empetre', valeur: 1, duree: { minutes: 180 } }, 'Cobaye reçoit 1 État Empêtré (3 heures).'],
  [{ genre: 'etat', ...sur, id: 'extenue', valeur: 0, duree: { parRound: 1 } }, 'Cobaye subira 1 État Exténué par Round (Brume).', 'Brume'],
  [{ genre: 'etat', ...sur, id: 'extenue', valeur: 0, duree: { parRound: 2 } }, 'Cobaye subira 2 État Exténué par Round.'],
  [{ genre: 'etat', ...sur, id: 'sonne', valeur: 1, porte: {}, duree: { rounds: 2 } }, 'Cobaye gagne l’État Sonné — un mal qu’il traîne (2 Rounds).'],
  [{ genre: 'etat', ...sur, id: 'sonne', valeur: -1, porte: {} }, 'Cobaye perd l’État Sonné — un mal qu’il traîne ne le porte plus.'],
  [{ genre: 'etat', ...sur, id: 'extenue', valeur: -3, tous: true }, "Cobaye retire tout l'État Exténué."],
  [{ genre: 'etat', ...sur, id: 'extenue', valeur: -2 }, 'Cobaye retire 2 État Exténué.'],
  [{ genre: 'etat', ...sur, id: 'extenue', valeur: -1 }, 'Cobaye retire 1 État Exténué.', { kind: 'etat', id: 'extenue' }],
  [{ genre: 'corruption', ...sur, valeur: -2, total: 3 }, 'Cobaye : -2 Points de Corruption (total 3).'],
  [{ genre: 'corruption', ...sur, valeur: 1, total: 3 }, 'Cobaye : +1 Point de Corruption (total 3).'],
  [{ genre: 'corruption', ...sur, valeur: 2, total: 4 }, 'Cobaye : +2 Points de Corruption (total 4).'],
  [{ genre: 'corruption', ...sur, valeur: 0, contre: 'protection' }, 'Cobaye : une protection écarte la Corruption (aucun gain).'],
  [{ genre: 'argent', ...sur, valeur: 250 }, 'Cobaye gagne 1 couronne 10 sous.'],
  [{ genre: 'argent', ...sur, valeur: -30 }, 'Cobaye perd 2 pistoles 6 sous (Péage).', 'Péage'],
  [{ genre: 'argent', ...sur, valeur: -30, pct: 10 }, 'La bourse de Cobaye perd 10 % (2 pistoles 6 sous).'],
  [{ genre: 'prix', ...sur, valeur: -10, sens: 'achat' }, 'Cobaye marchande le prix d’achat : −10 %.'],
  [{ genre: 'prix', ...sur, valeur: 20, sens: 'vente', prix: { de: { gold: 200, silver: 0, brass: 0 }, vers: { gold: 240, silver: 0, brass: 0 } } }, 'Cobaye marchande le prix de vente : 240 CO au lieu de 200 CO (+20 %).'],
  // LDB 18 l.231-283
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'amputation-plaie', unites: 1 }], localisation: 'brasD', valeur: 1 }, 'Cobaye : Amputation (Bras droit).'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'amputation-plaie', unites: 1 }, { fiche: 'main-bras-ampute', unites: 1 }], localisation: 'brasD', valeur: 2 }, 'Cobaye : Amputation et Main/bras amputé (Bras droit).'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'dechirure-autre-mineure', unites: 1 }], localisation: 'brasG', forme: 'humanoide', valeur: 1 }, 'Cobaye : Déchirure musculaire (Mineure) (Bras gauche).'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'langue-amputee', unites: 1 }, { fiche: 'dents-perdues', unites: 5 }], localisation: 'tete', valeur: 2 }, 'Cobaye : Langue amputée et 5 × Dents perdues (Tête).'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'cecite', unites: 1 }], localisation: 'tete', valeur: 1, cumul: { nombre: 2, de: 'oeil-perdu' } }, 'Cobaye : Cécité — −30 en Esquive, Chevaucher, Perception (2 × Œil perdu).'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'main-bras-ampute', unites: 1 }], localisation: 'brasD', valeur: 1, cumul: { nombre: 4, de: 'doigt-ampute' } }, 'Cobaye : Main/bras amputé (Bras droit) — plus d’arme à deux mains (4 × Doigts amputés).'],
  // LDB 18 l.220 ; LDB 43 l.97
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'dechirure-autre-mineure', unites: 1 }], localisation: 'brasG', forme: 'humanoide', valeur: -1 }, 'Cobaye guérit de : Déchirure musculaire (Mineure) (Bras gauche).'],
  // LDB 18 l.120, l.179
  [{ genre: 'sequelle', ...sur, fiches: [{ marque: 'Genou démis' }], localisation: 'jambeD', valeur: -1 }, 'Cobaye guérit de : Genou démis (Jambe droite).'],
  // LDB 18 l.202, l.220, l.229 ; CRB 038 l.240
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'dechirure-jambe-majeure', unites: 1 }], localisation: 'jambeD', valeur: 0, convalescence: { etape: 'remission' } }, 'Cobaye : Déchirure musculaire (Majeure) (Jambe droite) entre en rémission partielle (−10).'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'dechirure-jambe-majeure', unites: 1 }], localisation: 'jambeD', valeur: 0, convalescence: { etape: 'remission', crb: true } }, 'Cobaye : Déchirure musculaire (Majeure) (Jambe droite) entre en rémission partielle (−1 DR aux Tests sollicitant la zone).'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'fracture-bras-mineure', unites: 1 }], localisation: 'brasD', forme: 'quadrupede', valeur: 0, convalescence: { etape: 'reduite' } }, 'Cobaye : Fracture (Mineure) (Membre antérieur droit) est réduite et bandée, elle se ressoudera proprement.'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'dechirure-autre-mineure', unites: 1 }], localisation: 'brasG', valeur: 0, convalescence: { etape: 'raccourcie', jours: 1, reste: 22 } }, 'Cobaye : la Guérison raccourcit de 1 jour la convalescence de Déchirure musculaire (Mineure) (Bras gauche), reste 22.'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'dechirure-jambe-majeure', unites: 1 }], localisation: 'jambeD', valeur: 0, convalescence: { etape: 'diagnostiquee', reste: 40 } }, 'Cobaye : Déchirure musculaire (Majeure) (Jambe droite) demande encore 40 jours avant de pouvoir réutiliser ce membre.'],
  [{ genre: 'sequelle', ...sur, fiches: [{ fiche: 'dechirure-autre-mineure', unites: 1 }], localisation: 'brasG', valeur: 0, convalescence: { etape: 'soinManque' } }, 'Cobaye : le traitement de Déchirure musculaire (Mineure) (Bras gauche) échoue, le mal suivra son cours.'],
  // EDOC 052 l.55
  [{ genre: 'effet', ...sur, op: { op: 'aggravateSymptom', disease: { id: idDeMaladie('pneumonie-de-test') }, symptom: { id: 'fievre' }, gravite: 'grave' }, valeur: 1 }, 'Cobaye voit le symptôme Fièvre devenir Grave (Pneumonie).', 'Pneumonie'],
  // LDB 18 l.303-309 ; AA 46 l.57
  [{ genre: 'aideMedicale', ...sur, valeur: 1 }, 'Cobaye reçoit l’Aide Médicale qu’attendait sa blessure.'],
  // LDB 09 l.473
  [{ genre: 'ivresse', ...sur, valeur: 1, total: 1, malus: malusEgal(-10) }, 'Cobaye : 1 échec à l’alcool, −10 aux CC, CT, Ag, Dex et Int.'],
  [{ genre: 'ivresse', ...sur, valeur: 1, total: 4, malus: malusEgal(-30) }, 'Cobaye : 4 échecs à l’alcool, −30 aux CC, CT, Ag, Dex et Int.'],
  [{ genre: 'ivresse', ...sur, valeur: 1, total: 2, malus: malusEgal(-20), ivre: 'piece-tourne' }, 'Cobaye : 2 échecs à l’alcool, −20 aux CC, CT, Ag, Dex et Int. Cobaye est IVRE ! « Pourquoi est-ce que la pièce tourne ? » : À votre tour, vous pouvez soit effectuer un Mouvement, soit une Action, mais pas les deux.'],
  // LSS 42 l.67-71
  [{ genre: 'ivresse', ...sur, valeur: 1, total: 1, malus: { 'capacite-de-tir': -20, dexterite: -20, intelligence: -20 } }, 'Cobaye : 1 échec à l’alcool, −20 aux CT, Dex et Int.'],
  // LDB 20 l.10-14
  [{ genre: 'maladie', ...sur, id: 'rhume-de-test', issue: 'contractee', valeur: 1 }, 'Cobaye contracte : Rhume de test.'],
  // LDB 19 l.76 ; EDOC 103 l.15
  [{ genre: 'mutation', ...sur, id: 'pattes-d-animaux', valeur: 1 }, 'Cobaye mute : Pattes d’animaux.'],
  [{ genre: 'mutation', ...sur, id: 'pattes-d-animaux', valeur: 1, duree: { rounds: 5 } }, 'Cobaye mute : Pattes d’animaux pendant 5 Rounds.'],
  // LDB 14 l.177 ; AA 69 l.19
  [{ genre: 'monture', ...sur, monture: { id: 'cheval', nom: fixtureText('Destrier') }, valeur: 1 }, 'Cobaye enfourche Destrier.'],
  [{ genre: 'monture', ...sur, monture: { id: 'cheval', nom: fixtureText('Destrier') }, valeur: -1 }, 'Cobaye quitte sa monture (Destrier).'],
  // EDOC 052 l.73 ; LDB 20 l.194
  [{ genre: 'dureeDeMaladie', ...sur, id: 'rhume-de-test', valeur: 4 }, 'Cobaye : Rhume de test persiste (+4 jours).'],
  // MSRC 10 l.91
  [{ genre: 'dureeDeMaladie', ...sur, id: 'rhume-de-test', valeur: -2 }, 'Cobaye : la durée de « Rhume de test » est réduite de 2 jours.'],
  // LDB 41 l.84
  [{ genre: 'dureeDeMaladie', ...sur, id: 'rhume-de-test', valeur: 0 }, 'Cobaye : la durée de « Rhume de test » ne peut pas être réduite.'],
];

describe('l’hôte rédige un fait (`redigerLEntree`)', () => {
  it.each(PHRASES.map(([f, phrase, source]) => [phrase, f, source] as const))('« %s »', (phrase, f, source) => {
    expect(redigerLEntree(fait(f, source))).toBe(phrase);
  });

  it.each<[string, Catalogue, string[]]>([
    ['au cœur 5e, l’Élan', catalogueDuJeu5e(), ['Cobaye gagne l’Élan.', 'Cobaye perd l’Élan.']],
    ['au cœur 4e, l’Avantage', catalogueDuBanc(), ['Cobaye gagne 1 Avantage.', 'Cobaye perd tous ses Avantages.']],
  ])('le fait d’élan se rédige dans l’unité que le noyau lui pose, %s (CRB 037 l.11)', (_nom, cat, phrases) => {
    const c = combattantDeTest({ id: 'h', label: 'Cobaye' });
    const ctx = { auteurId: c.id, idNeuf: idsDeTest, caster: c, catalogue: cat };
    const lignes = [...applyOps(c, [{ op: 'gainAdvantage', amount: 1 }], ctx), ...applyOps(c, [{ op: 'spendAdvantage' }], ctx)];
    expect(lignes.flatMap((e) => redigerLEntree(e) ?? [])).toEqual(phrases);
  });

  it('les gains du groupe : chaque héros qui reçoit, ses biens et son argent en puces ; une perte et un étranger n’y disent rien (MyEdO/game#7459)', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() });
    banc.setState({ party: [combattantDeTest({ id: 'h', label: 'Cobaye' }), combattantDeTest({ id: 'sans-gain', label: 'Autre' })] });
    const bien: FaitApplique = { genre: 'possession', ...sur, objet: { custom: fixtureText('Babiole') }, valeur: 2 };
    const journal = [fait({ genre: 'argent', ...sur, valeur: 250 }), fait(bien), fait({ genre: 'argent', ...sur, valeur: -30 }), fait({ ...bien, cible: 'etranger', camp: 'ennemis' })]
      .map((entree) => ({ de: 'journal' as const, entree, heure: 0 }));
    const gains = gainsDuGroupe(banc.getState(), journal);
    expect(gains.map((e) => [e.id, e.nom, e.elements.map((x) => x.type)])).toEqual([['gains/h', 'Cobaye', ['puce', 'puce']]]);
  });

  /** MUTATION : retirer `appliquer(o, …)` du joueur `polymorph` (ops/durees.ts) — aucune entrée ne dit la métamorphose. */
  it('la métamorphose se dit par son fait `effet` : « <nom> se métamorphose en <créature> pendant <durée> (<source>) », rien d’autre que des faits (LDB 48 l.23)', () => {
    const banc = ouvrirLeBanc();
    banc.recomposer(catalogueDeTest({
      ...livreDe(banc.getState().catalogue),
      'creatures.json': [{
        id: 'bete-du-banc', type: 'creatures', label: 'Bête du banc', titre: null, folder: 'Bêtes de test',
        char: { M: 4, 'capacite-de-combat': 35, 'capacite-de-tir': null, force: 55, endurance: 45, initiative: 20, agilite: 25, dexterite: 15, intelligence: 10, 'force-mentale': 15, sociabilite: null, B: 10 },
        traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' }, source: { book: 'livre-de-base', page: 315 },
      }],
    }));
    const catalogue = banc.getState().catalogue;
    const ctx: OpsCtx = { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 3, label: fixtureText('Métamorphose du banc'), catalogue };
    const a = applyOps(combattantDeTest({ id: 'h', label: 'Cobaye', camp: 'groupe' }), [{ op: 'polymorph', creatures: [idDeFixtureSousCatalogue('creature', 'bete-du-banc', undefined, catalogue)], remplace: ['force'] }], ctx);
    expect(a.every((e) => e.sorte === 'fait')).toBe(true);
    expect(redigerLEntree(a[a.length - 1])).toBe('Cobaye se métamorphose en Bête du banc (Force) pendant 3 Rounds (Métamorphose du banc).');
  });

  it('un genre muet ne se rédige pas, son entrée ne produit aucune ligne', () => {
    expect(redigerLEntree(fait({ genre: 'localisation', ...sur, valeur: 'tete' }))).toBeNull();
  });

  // LDB 63 l.19, l.21 ; LDB 62 l.278 ; LDB 60 l.30 ; ADE II 21 l.45-52 ; ACE 93 l.29-42 ; LDB 10 l.334 ; LDB 59 l.41
  it('un fait d’objet se rédige par son changement, la pièce par sa Localisation, l’objet tenu par son nom de naissance ; intact ou imperdable, il le dit ; sauvé par son dé, aucune ligne ; ce que le héros apprend de l’objet, il le dit', () => {
    const banc = ouvrirLeBanc();
    const source = { book: 'livre-de-base', page: 1 } as const;
    banc.recomposer(catalogueDeTest({
      ...livreDe(banc.getState().catalogue),
      'qualities.json': [
        { id: 'q1-6859', type: 'qualities', label: 'Q1 (fixture)', polarite: 'atout', subType: 'arme', source },
        { id: 'q2-6859', type: 'qualities', label: 'Q2 (fixture)', polarite: 'atout', subType: 'arme', source },
      ],
    }));
    const epee = { id: 'epee', nom: fixtureText('Épée') };
    const matrice: [FaitApplique, string | null][] = [
      [{ genre: 'objet', ...sur, objet: { armure: 'corps' }, valeur: -1, issue: 'usee' }, 'Cobaye : son armure s’abîme (Corps).'],
      [{ genre: 'objet', ...sur, objet: { armure: 'corps' }, valeur: -1, issue: 'brisee' }, 'Cobaye : son armure devient inutilisable (Corps).'],
      [{ genre: 'objet', ...sur, objet: { armure: 'brasG' }, forme: 'quadrupede', valeur: -1, issue: 'usee' }, 'Cobaye : son armure s’abîme (Membre antérieur gauche).'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: -1, issue: 'usee' }, 'Cobaye : Épée subit 1 Dégât.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: -1, issue: 'brisee' }, 'Cobaye : Épée se brise.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 0, issue: 'lachee' }, 'Cobaye lâche Épée.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: -1, issue: 'perdue' }, 'Cobaye perd Épée.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 0, issue: 'intacte' }, 'Cobaye : Épée ne subit aucun dommage.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 0, issue: 'sauvee' }, null],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 0, issue: 'imperdable' }, 'Cobaye : Épée résiste, sa Sauvegarde ne peut pas échouer.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 1, issue: 'identifiee' }, 'Cobaye identifie Épée. Des Particularités ont pu lui échapper.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 1, issue: 'identifiee', magie: true }, 'Cobaye identifie Épée et en connaît la magie.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 1, issue: 'evaluee', estimation: { min: 216, max: 264 } }, 'Cobaye évalue et identifie Épée : valeur estimée 18/– – 1 CO 2/–.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 1, issue: 'evaluee', estimation: { min: 240, max: 240 } }, 'Cobaye évalue et identifie Épée : valeur estimée 1 CO.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 1, issue: 'evaluee' }, 'Cobaye évalue et identifie Épée : pièce unique, sans prix de catalogue.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 1, issue: 'magique' }, 'Cobaye : Épée est magique.'],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 0, issue: 'sansAura' }, "Cobaye : Épée n'a aucune aura magique."],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 0, issue: 'meprise' }, "Cobaye confond Épée avec un objet d'un type similaire."],
      [{ genre: 'objet', ...sur, objet: epee, valeur: 0, issue: 'meprise', soupcons: [{ id: 'q1-6859' }, { id: 'q2-6859' }] },
        "Cobaye confond Épée avec un objet d'un type similaire et le croit doté de « Q1 (fixture) » et « Q2 (fixture) »."],
    ];
    expect(matrice.map(([f]) => redigerLEntree(fait(f)))).toEqual(matrice.map(([, phrase]) => phrase));
  });

  it('le ton d’un fait d’objet suit le camp qui le subit : l’hostile qui lâche est une réussite, le groupe qui s’use un échec, l’objet sans changement neutre', () => {
    const epee = { id: 'epee', nom: fixtureText('Épée') };
    expect([
      tonDeLEntree(fait({ genre: 'objet', cible: 'o', camp: 'ennemis', objet: epee, valeur: 0, issue: 'lachee' })),
      tonDeLEntree(fait({ genre: 'objet', ...sur, objet: { armure: 'corps' }, valeur: -1, issue: 'usee' })),
      tonDeLEntree(fait({ genre: 'objet', ...sur, objet: epee, valeur: 0, issue: 'intacte' })),
    ]).toEqual(['reussite', 'echec', 'neutre']);
  });

  // AA 55 l.15
  it('la retenue du gantelet verrouillé se dit par son `effet`, qui nomme la main', () => {
    const retenue: FaitApplique = { genre: 'effet', ...sur, op: { op: 'testMod', amount: -20, characteristic: 'capacite-de-combat', weaponHand: 'main' }, valeur: 1 };
    expect(redigerLEntree(fait(retenue, 'Gantelet verrouillé'))).toBe('Cobaye subit −20 aux Tests de Capacité de Combat avec l’arme de sa main principale (Gantelet verrouillé).');
  });

  it('une application mêlée se rédige dans son ordre, prose et faits', () => {
    const application: EntreeDuJournal[] = [
      entreeDeNarration(fixtureText('Cobaye tombe.')),
      fait({ genre: 'blessures', ...sur, valeur: -3, mitigation: 'sans' }),
      entreeDeNarration(fixtureText('Le sol tremble.')),
      fait({ genre: 'etat', ...sur, id: 'sonne', valeur: 1 }),
    ];
    expect(application.map((e) => redigerLEntree(e))).toEqual(['Cobaye tombe.', 'Cobaye subit 3 Blessures, sans que l’armure ni l’Endurance n’y changent rien.', 'Le sol tremble.', 'Cobaye reçoit 1 État Sonné.']);
  });

  it('une narration est neutre, le ton d’un fait se dérive de sa cible', () => {
    expect([entreeDeNarration(fixtureText('y')), fait({ genre: 'blessures', ...sur, valeur: -3 })].map(tonDeLEntree)).toEqual(['neutre', 'echec']);
  });

  it('la forme refuse un nom brut et un ton sur un fait', () => {
    const label = 'Cobaye';
    // @ts-expect-error un fait se nomme par `nomDe` (`PlayerText`), jamais par un libellé brut
    const brut: EntreeDuJournal = { sorte: 'fait', fait: { genre: 'blessures', ...sur, valeur: -1 }, nom: label };
    // @ts-expect-error le ton d'un fait se dérive (`tonDeLEntree`), il ne se pose pas
    const tone: EntreeDuJournal = { sorte: 'fait', fait: { genre: 'blessures', ...sur, valeur: -1 }, nom: fixtureText('Cobaye'), ton: 'echec' };
    expect([brut.sorte, tone.sorte]).toEqual(['fait', 'fait']);
  });
});

/** Le ton de chaque conséquence de maladie, de soin, d'alcool, de chute et de réparation sur un héros du groupe : `tonDuFait`,
 *  seule dérivation. */
describe('le ton d’une conséquence de maladie, de soin, d’alcool, de chute ou de réparation se dérive de son sens pour la cible (#4574)', () => {
  const sequelle = (valeur: number): FaitApplique => ({ genre: 'sequelle', ...sur, fiches: [{ fiche: 'amputation-plaie', unites: 1 }], localisation: 'brasD', valeur });
  const MATRICE: [string, FaitApplique, string][] = [
    ['maladie contractée', { genre: 'maladie', ...sur, id: 'rhume-de-test', issue: 'contractee', valeur: 1 }, 'echec'],
    ['Durée allongée', { genre: 'dureeDeMaladie', ...sur, id: 'rhume-de-test', valeur: 3 }, 'echec'],
    ['Durée raccourcie', { genre: 'dureeDeMaladie', ...sur, id: 'rhume-de-test', valeur: -1 }, 'reussite'],
    ['Durée inchangée', { genre: 'dureeDeMaladie', ...sur, id: 'rhume-de-test', valeur: 0 }, 'neutre'],
    ['échec à l’alcool', { genre: 'ivresse', ...sur, valeur: 1, total: 1, malus: malusEgal(-10) }, 'echec'],
    ['ivresse dissipée', { genre: 'ivresse', ...sur, valeur: -1, duree: { minutes: 420 } }, 'reussite'],
    ['séquelle posée', sequelle(1), 'echec'],
    ['séquelle guérie', sequelle(-1), 'reussite'],
    ['convalescence raccourcie', { genre: 'sequelle', ...sur, fiches: [{ fiche: 'dechirure-autre-mineure', unites: 1 }], localisation: 'brasD', valeur: 0, convalescence: { etape: 'raccourcie', jours: 2, reste: 20 } }, 'neutre'],
    ['Aide Médicale reçue', { genre: 'aideMedicale', ...sur, valeur: 1 }, 'reussite'],
    ['chute', { genre: 'chute', ...sur, valeur: 4 }, 'echec'],
    ['Dégâts reçus par un Martyr', { genre: 'martyr', ...sur, pretre: fixtureText('Prêtre'), valeur: 0 }, 'neutre'],
    ['objet réparé', { genre: 'objet', ...sur, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'reparee', valeur: 1 }, 'reussite'],
    ['objet identifié', { genre: 'objet', ...sur, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'identifiee', valeur: 1 }, 'reussite'],
    ['objet évalué', { genre: 'objet', ...sur, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'evaluee', valeur: 1 }, 'reussite'],
    ['objet su magique', { genre: 'objet', ...sur, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'magique', valeur: 1 }, 'reussite'],
    ['objet sans aura', { genre: 'objet', ...sur, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'sansAura', valeur: 0 }, 'neutre'],
    ['objet mépris', { genre: 'objet', ...sur, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'meprise', valeur: 0 }, 'neutre'],
  ];
  it.each(MATRICE)('%s → %s', (_nom, f, ton) => {
    expect(tonDeLEntree(fait(f))).toBe(ton);
  });
});

/** Les puces des conséquences `faitsDe(lui)` du héros `lui` d'une partie du commun, à la révélation d'une étape
 *  (`zonesDeLEcran`) : leur libellé, leur valeur, leur détail et leur ton. */
function pucesDesFaits(faitsDe: (lui: { cible: string; camp: 'groupe' }) => FaitApplique[]): [string, string | null, string | null, string][] {
  const catalogue = catalogueDeLaPartie([]);
  const { partie } = ouvrirLaPartie(catalogue, contenuDuCommun, nouvelEntete(catalogue, 'dome', { graine: 7 }), () => {});
  try {
    const heros = partie.etat().battle!.combatants.find((c) => c.camp === 'groupe')!;
    const etape = revealToStep({ kind: 'incantationImparfaite', title: fixtureText('Révélation'), lines: [], subjectId: heros.id }, 0, { faits: faitsDe({ cible: heros.id, camp: 'groupe' }) });
    const etat: Jeu = { ...partie.etat(), pendingCascade: { title: fixtureText('Effet'), icon: 'journal/information', purpose: 'combat', cursor: 0, participants: [etape], seq: 1 } };
    const corps = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'];
    return corps.filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('incantationImparfaite/')).map((p) => [p.libelle, p.valeur, p.detail, p.ton]);
  } finally {
    partie.fermer();
  }
}

/** La puce de chaque conséquence de maladie, de soin, d'alcool, de privation, de chute, de psychologie, de désignation, de
 *  réparation et de progression, à la révélation d'une étape (`zonesDeLEcran`). */
describe('la puce d’une conséquence de maladie, de soin, d’alcool, de privation, de chute, de psychologie, de désignation, de réparation ou de progression (#4574 ; #6840 ; #6952 ; #6845)', () => {
  it('maladie, Durée, Aide Médicale, Ivresse et son dessoûlage, séquelle guérie, Exposition, air, chute, objet réparé, Trait accordé envers un individu, cauchemars, désignations et progressions acquises : leur libellé, leur valeur, leur ton', () => {
    const rhume = refLabel('maladies', { id: 'rhume-de-test' });
    expect(pucesDesFaits((lui) => [
      { genre: 'maladie', ...lui, id: 'rhume-de-test', issue: 'contractee', valeur: 1 },
      { genre: 'maladie', ...lui, id: 'rhume-de-test', issue: 'guerie', valeur: -1 },
      { genre: 'dureeDeMaladie', ...lui, id: 'rhume-de-test', valeur: -2 },
      { genre: 'aideMedicale', ...lui, valeur: 1 },
      { genre: 'ivresse', ...lui, valeur: 1, total: 4, malus: malusEgal(-30) },
      { genre: 'ivresse', ...lui, valeur: -1, duree: { minutes: 420 } },
      { genre: 'sequelle', ...lui, fiches: [{ fiche: 'dechirure-autre-mineure', unites: 1 }], localisation: 'brasG', forme: 'humanoide', valeur: -1 },
      { genre: 'sequelle', ...lui, fiches: [{ fiche: 'dechirure-autre-mineure', unites: 1 }], localisation: 'brasG', valeur: 0, convalescence: { etape: 'raccourcie', jours: 4, reste: 22 } },
      { genre: 'sequelle', ...lui, fiches: [{ fiche: 'dechirure-autre-mineure', unites: 1 }], localisation: 'brasG', valeur: 0, convalescence: { etape: 'soinManque' } },
      { genre: 'privation', ...lui, besoin: 'froid', valeur: 1, aggrave: true },
      { genre: 'privation', ...lui, besoin: 'air', valeur: 0, souffle: 10 },
      { genre: 'privation', ...lui, besoin: 'froid', valeur: 0, heuresAvantMort: 3 },
      { genre: 'privation', ...lui, besoin: 'air', valeur: 1 },
      { genre: 'privation', ...lui, besoin: 'air', valeur: 0, roundsAvantMort: 1 },
      { genre: 'chute', ...lui, valeur: 4 },
      { genre: 'martyr', ...lui, pretre: fixtureText('Prêtre'), valeur: 0 },
      { genre: 'objet', ...lui, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'reparee', valeur: 1 },
      { genre: 'objet', ...lui, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'ajustee', valeur: 1, pa: 2, reste: 1 },
      { genre: 'objet', ...lui, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'ajustee', valeur: 1, pa: 1 },
      { genre: 'effet', ...lui, op: { op: 'grantPsychTrait', psychType: { id: 'animosite' }, target: { personnage: 'p' } }, valeur: 1, envers: { id: 'p', nom: 'Grogne' } },
      { genre: 'psychologie', ...lui, trauma: 'cauchemars', valeur: 1 },
      { genre: 'designation', ...lui, valeur: 0, designe: { quoi: 'creneau', competence: { id: 'athletisme' } } },
      { genre: 'designation', ...lui, valeur: 0, designe: { quoi: 'composant', objet: { id: 'composant-du-banc', nom: fixtureText('Racine du banc') }, sort: { id: 'flechette' } } },
      { genre: 'designation', ...lui, valeur: 0, designe: { quoi: 'copie', objet: { id: 'livre-du-banc', nom: fixtureText('Livre du banc') }, sort: { id: 'flechette' } } },
      { genre: 'designation', ...lui, valeur: 0, designe: { quoi: 'personne', personne: { id: 'p', nom: 'Grogne' } } },
      { genre: 'acquis', ...lui, valeur: 1, acquis: { quoi: 'caracteristique', caracteristique: { id: 'intelligence' } }, horsCarriere: true },
      { genre: 'acquis', ...lui, valeur: 1, acquis: { quoi: 'competence', competence: { id: 'athletisme' } } },
      { genre: 'acquis', ...lui, valeur: 1, acquis: { quoi: 'talent', talent: { id: 'beni' } } },
      { genre: 'acquis', ...lui, valeur: 1, acquis: { quoi: 'sort', sort: { id: 'flechette' } } },
      { genre: 'acquis', ...lui, valeur: 1, acquis: { quoi: 'main' } },
      { genre: 'acquis', ...lui, valeur: 1, acquis: { quoi: 'carriere', carriere: { id: 'carriere-du-banc', nom: 'Carrière du banc' }, niveau: 2 } },
      { genre: 'acquis', ...lui, valeur: 1, acquis: { quoi: 'palier', objet: { id: 'prothese-du-banc', nom: fixtureText('Crochet du banc') }, palier: fixtureText('Palier du banc') } },
    ])).toEqual([
      [rhume, 'contractée', null, 'echec'],
      [rhume, 'guérie', null, 'reussite'],
      [rhume, '−2 j', null, 'reussite'],
      ['Aide Médicale', null, null, 'reussite'],
      ['Ivresse', '−30', null, 'echec'],
      ['Ivresse', 'dissipée dans 7 heures', null, 'reussite'],
      ['Déchirure musculaire (Mineure)', 'Bras gauche', null, 'reussite'],
      ['Déchirure musculaire (Mineure) (Bras gauche)', '−4 j (reste 22 j)', null, 'neutre'],
      ['Déchirure musculaire (Mineure) (Bras gauche)', 'soin manqué', null, 'neutre'],
      ['Exposition (froid)', '+1', null, 'echec'],
      ['Suffocation', '10 s d’air', null, 'neutre'],
      ['Exposition (froid)', 'mort dans 3 h', null, 'neutre'],
      ['Suffocation', '+1', null, 'echec'],
      ['Suffocation', 'mort dans 1 Round', null, 'neutre'],
      ['Chute de 4\u00a0m', null, null, 'echec'],
      ['Martyr', 'Prêtre', null, 'neutre'],
      ['Dague', 'réparé', null, 'reussite'],
      ['Dague', 'ajustement en cours', null, 'reussite'],
      ['Dague', 'ajusté', null, 'reussite'],
      [refLabel('psychologies', { id: 'animosite' }), 'Grogne', null, 'neutre'],
      ['Cauchemars', '+1', null, 'neutre'],
      ['Athlétisme', 'choix de carrière', null, 'neutre'],
      ['Racine du banc', 'lié à Fléchette', null, 'neutre'],
      ['Livre du banc', 'contient Fléchette', null, 'neutre'],
      ['Personne désignée', 'Grogne', null, 'neutre'],
      ['Intelligence', '+1', null, 'reussite'],
      ['Athlétisme', '+1', null, 'reussite'],
      ['Béni', '+1', null, 'reussite'],
      ['Fléchette', '+1', null, 'reussite'],
      ['Main secondaire', '+1', null, 'reussite'],
      ['Carrière du banc', 'Niveau 2', null, 'reussite'],
      ['Crochet du banc', 'Palier du banc', null, 'reussite'],
    ]);
  });
});

/** La puce de ce qu'un héros apprend d'un objet : son badge, son estimation ou ses soupçons en détail. ADE II 21 l.45-52 ;
 *  LDB 59 l.41 */
describe('la puce de ce qu’un héros apprend d’un objet (#6859)', () => {
  /** MUTATION : détail `null` sur `evaluee` ou sur `meprise` (`ecran/`) — rouge. */
  it('identifié et magique, évalué et estimé, méprise et ses soupçons : leur libellé, leur badge, leur détail, leur ton', () => {
    const [q1, q2] = collectionDuCatalogue('qualities', catalogueDuBanc());
    const epee = { id: 'epee', nom: fixtureText('Épée') };
    expect(pucesDesFaits((lui) => [
      { genre: 'objet', ...lui, objet: epee, issue: 'identifiee', valeur: 1, magie: true },
      { genre: 'objet', ...lui, objet: epee, issue: 'evaluee', valeur: 1, estimation: { min: 216, max: 264 } },
      { genre: 'objet', ...lui, objet: epee, issue: 'meprise', valeur: 0, soupcons: [{ id: q1.id }, { id: q2.id }] },
    ])).toEqual([
      ['Épée', 'identifié, magique', null, 'reussite'],
      ['Épée', 'évalué, identifié', '18/– – 1 CO 2/–', 'reussite'],
      ['Épée', 'méprise', `« ${q1.label} » et « ${q2.label} »`, 'neutre'],
    ]);
  });
});

/** La pose hors de toute op, la fin et la prolongation d'un effet actif (#6926, #6708). LDB 17 l.59-61 ; LDB 47 l.309 */
describe('l’hôte rédige la pose, la fin et la prolongation d’un effet actif (#6926, #6708)', () => {
  const effetActif = { entite: { kind: 'sort', id: 'sort-de-la-fixture-6926' }, libelle: fixtureText('Bénédiction (fixture)') } as const;
  it('C11 : chaque fait, sa phrase et son ton', () => {
    const entrees: EntreeDuJournal[] = [
      fait({ genre: 'effet', ...sur, effetActif, valeur: -1 }),
      fait({ genre: 'effet', ...sur, effetActif, valeur: -1, demeure: true }),
      fait({ genre: 'effet', ...sur, effetActif: { libelle: fixtureText('Arme (fixture)') }, valeur: 0, duree: { rounds: 1 } }),
      fait({ genre: 'effet', ...sur, effetActif: { libelle: fixtureText('Arme (fixture)') }, valeur: 1, duree: { rounds: 2 } }),
    ];
    expect(entrees.map((e) => [redigerLEntree(e), tonDeLEntree(e)])).toEqual([
      ['Cobaye : Bénédiction (fixture) se dissipe.', 'neutre'],
      ['Cobaye : Bénédiction (fixture) agit encore, l’un de ses effets prend fin.', 'neutre'],
      ['Cobaye : Arme (fixture) est prolongé pendant 1 Round.', 'neutre'],
      ['Cobaye : Arme (fixture) pendant 2 Rounds.', 'neutre'],
    ]);
  });

  it('C12 : la puce d’une fin dit son effet et −1, celle d’une pose ou d’une prolongation sa durée', () => {
    expect(pucesDesFaits((lui) => [
      { genre: 'effet', ...lui, effetActif, valeur: -1 },
      { genre: 'effet', ...lui, effetActif: { libelle: fixtureText('Arme (fixture)') }, valeur: 0, duree: { rounds: 1 } },
      { genre: 'effet', ...lui, effetActif: { libelle: fixtureText('Arme (fixture)') }, valeur: 1, duree: { rounds: 2 } },
    ])).toEqual([
      ['Bénédiction (fixture)', '−1', null, 'neutre'],
      ['Arme (fixture)', '1 Round', null, 'neutre'],
      ['Arme (fixture)', '2 Rounds', null, 'neutre'],
    ]);
  });
});

/** La puce d'un ouvrage dit son étape, celle d'un dépôt son issue. CRB 048 l.163-169 ; LDB 23 l.74, l.162-170 */
describe('la puce d’un ouvrage, par son étape, et d’un dépôt, par son issue (#4574 ; #6846)', () => {
  it('plan achevé, plan manqué, ouvrage installé, puis dépôt posé, retiré et perdu : leur libellé, leur valeur, leur ton', () => {
    const ouvrage = refLabel('trappings', { id: 'ouvrage-du-banc' });
    expect(pucesDesFaits((lui) => [
      { genre: 'ouvrage', ...lui, ouvrage: { id: 'ouvrage-du-banc' }, etape: 'planifie', valeur: 1, bonus: 2 },
      { genre: 'ouvrage', ...lui, ouvrage: { id: 'ouvrage-du-banc' }, etape: 'planifie', valeur: -1 },
      { genre: 'ouvrage', ...lui, ouvrage: { id: 'ouvrage-du-banc' }, etape: 'engage', valeur: 1, dr: 10, metier: { id: 'metier-du-banc' } },
      { genre: 'depot', ...lui, depot: 'investir', indice: 4, montant: 240, valeur: 1 },
      { genre: 'depot', ...lui, depot: 'planque', montant: 240, valeur: 0 },
      { genre: 'depot', ...lui, depot: 'mecenat', montant: 240, valeur: -1 },
    ])).toEqual([
      [ouvrage, '+2', null, 'reussite'],
      [ouvrage, 'échec', null, 'echec'],
      [ouvrage, '10 DR à atteindre', null, 'reussite'],
      ['Investir', '+1 CO', null, 'reussite'],
      ['Planquer', 'retiré', null, 'neutre'],
      ['Mécénat', '−1 CO', null, 'echec'],
    ]);
  });
});

/** La puce d'un Niveau de carrière perdu dit sa raison, celle d'un Standing perdu aux devoirs du rang le Statut d'arrivée. */
describe('la puce d’un Niveau de carrière perdu, par sa raison, et d’un Standing perdu aux devoirs du rang (#4574 ; LDB 23 l.33, l.139 ; CRB 048 l.19-25)', () => {
  it('sans Revenus, devoirs du rang, parjure, puis le Standing : leur libellé, leur valeur, leur ton', () => {
    expect(pucesDesFaits((lui) => [
      { genre: 'niveauDeCarriere', ...lui, valeur: -1, niveau: 2, raison: 'sansRevenus' },
      { genre: 'niveauDeCarriere', ...lui, valeur: -1, niveau: 3, raison: 'chargesDuPouvoir' },
      { genre: 'niveauDeCarriere', ...lui, valeur: -1, niveau: 0, raison: 'parjure' },
      { genre: 'standing', ...lui, valeur: -1, statut: { tier: 'bronze', standing: 1 }, raison: 'chargesDuPouvoir' },
    ])).toEqual([
      ['Niveau de carrière', 'Niveau 2, sans Revenus', null, 'echec'],
      ['Niveau de carrière', 'Niveau 3, devoirs du rang négligés', null, 'echec'],
      ['Niveau de carrière', 'Niveau 0, parjure', null, 'echec'],
      ['Statut perçu', 'Bronze 1', null, 'echec'],
    ]);
  });
});
