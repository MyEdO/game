/** Le tirage d'un générateur composé et le PNJ de scène qu'il rend, sur les générateurs de fixture et sur chacun des
 *  générateurs livrés. MyEdO/game#7489 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { engagementDeLaPersonne, herosDeLEngagement, refusDeLaFiche } from './creation/engagement';
import { avecLePnj, etablissementTire, relancer, tirer } from './generateur';
import { tableStepDef } from './tableDEtape';
import type { SceneEntity } from './monde/scene';
import type { PlaceService } from './worldMap';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { walkFlow } from '../engine/flowCore';
import { gagesHebdo } from '../engine/gages';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { toBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { statutTenu } from '../engine/social';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { sceneEntitySchema, refusDeLEntite } from '../data/schemas/defs-scenes/scene';
import { placeServiceSchema } from '../data/schemas/defs-scenes/worldmap';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import {
  AFFAIRE,
  AUTRE_ESPECE,
  AUTRE_PROFIL,
  BOUTIQUE,
  CARRIERE,
  CARRIERE_5E,
  ESPECE,
  LIVRE_DU_GENERATEUR,
  PNJ,
  PROFIL,
  SANS_JUMELLE,
  TAVERNE,
} from '../data/schemas/defs/regles/generateurDeTest.testkit';

const CAT = catalogueAvec(LIVRE_DU_GENERATEUR);
const CAT_5E = catalogueAvec(LIVRE_DU_GENERATEUR, { regles: {}, coeur: '5e' });
const GRAINES = [1, 2, 3, 4, 5, 6, 7, 8];
const jamais = () => { throw new Error('un dé posé ne se jette pas'); };
const SANS_DE = { ...makeRNG(0), int: jamais };

beforeEach(() => { ouvrirLeBanc(); });

describe('le tirage d’un générateur', () => {
  it('la même graine rend le même tirage, et ses dés seuls en rendent les rangées', () => {
    const tirages = GRAINES.map((g) => tirer(AFFAIRE, makeRNG(g), CAT));
    expect(GRAINES.map((g) => tirer(AFFAIRE, makeRNG(g), CAT))).toEqual(tirages);
    expect(new Set(tirages.map((t) => JSON.stringify(t.des))).size).toBeGreaterThan(1);
    expect(tirages.map((t) => tirer(AFFAIRE, SANS_DE, CAT, t.des))).toEqual(tirages);
  });

  it('une étape lit l’étape antérieure pour sa table, et pour son dé, gardé naturel et ramené aux bornes de la table', () => {
    const des = { endroit: 4, ecart: 5, temoin: 1 };
    expect(tirer(AFFAIRE, SANS_DE, CAT, { lieu: 1, ...des })).toEqual({
      des: { lieu: 1, ...des }, rangees: { lieu: 'ville', endroit: 'taverne', ecart: 'fort', temoin: 'rue' },
    });
    expect(tirer(AFFAIRE, SANS_DE, CAT, { lieu: 3, ...des })).toEqual({
      des: { lieu: 3, ...des }, rangees: { lieu: 'foret', endroit: 'grotte', ecart: 'fort', temoin: 'rue' },
    });
    expect(tirer(AFFAIRE, SANS_DE, CAT, { lieu: 1, ...des, ecart: 1 }).rangees.ecart).toBe('faible');
    expect(tirer(AFFAIRE, SANS_DE, CAT, { lieu: 3, ...des, ecart: 1 }).rangees.ecart).toBe('fort');
  });

  it('relancer une étape garde le dé des autres, et relit la table qui en dépend', () => {
    const depart = tirer(AFFAIRE, SANS_DE, CAT, { lieu: 1, endroit: 4, ecart: 1, temoin: 1 });
    const relances = GRAINES.map((g) => relancer(AFFAIRE, depart.des, 'lieu', makeRNG(g), CAT));
    expect(relances.map(({ des: { lieu: _, ...autres } }) => autres)).toEqual(GRAINES.map(() => ({ endroit: 4, ecart: 1, temoin: 1 })));
    expect(new Set(relances.map((r) => `${r.rangees.lieu}/${r.rangees.endroit}/${r.rangees.ecart}`))).toEqual(new Set(['ville/taverne/faible', 'foret/grotte/fort']));
  });

  it('les tables se lisent au catalogue passé, que celui du processus ne porte pas', () => {
    expect(tableStepDef('lieu-de-fixture')).toBeUndefined();
    expect(tirer(AFFAIRE, makeRNG(1), CAT).rangees.lieu).toMatch(/^(ville|foret)$/);
    expect(() => tirer(AFFAIRE, makeRNG(1), catalogueDuBanc())).toThrow('lieu-de-fixture');
  });
});

describe('le PNJ que rend un générateur', () => {
  const aubergiste = (porte: Partial<SceneEntity>): SceneEntity => ({ id: 'aubergiste', kind: 'personnage', pos: { x: 2, y: 3 }, z: 1, ...porte });
  const GARDES = {
    label: 'Greta', dialogueId: { id: 'accueil' }, faction: { id: 'faction-de-fixture' as never }, merchant: { merchantArchetype: { id: 'armurier' as never } },
    combat: { hiddenUntilCombat: true },
  } satisfies Partial<SceneEntity>;
  const tirage = (espece: number, lieu = 1) => ({ generateur: { id: PNJ.id }, des: { espece, carriere: 1, lieu } });
  const rendu = (ent: SceneEntity, espece: number, cat: Catalogue, lieu?: number): SceneEntity => {
    const r = avecLePnj(ent, PNJ, tirage(espece, lieu), cat);
    if ('fautes' in r) throw new Error(JSON.stringify(r.fautes));
    return r.ent;
  };

  it('porte le profil standard de son espèce, sa carrière au Niveau tiré, son sexe et son tirage', () => {
    const ent = aubergiste({ creature: { id: AUTRE_PROFIL } });
    expect(rendu(ent, 1, CAT, 3)).toEqual(aubergiste({ creature: { id: PROFIL }, appearance: { species: ESPECE, sex: 'F' }, carrieres: { [CARRIERE]: 4 }, tirage: tirage(1, 3) }));
    expect(rendu(ent, 2, CAT)).toEqual(aubergiste({ creature: { id: AUTRE_PROFIL }, appearance: { species: AUTRE_ESPECE, sex: 'M' }, carrieres: { [SANS_JUMELLE]: 1 }, tirage: tirage(2) }));
  });

  it('sous le cœur 5e, sa carrière est la jumelle de la tirée, elle-même si elle n’en a pas', () => {
    const ent = aubergiste({ creature: { id: PROFIL } });
    expect([1, 2].map((face) => rendu(ent, face, CAT_5E).carrieres)).toEqual([{ [CARRIERE_5E]: 1 }, { [SANS_JUMELLE]: 1 }]);
  });

  it('une carrière que la partie n’offre pas est refusée', () => {
    const careers = LIVRE_DU_GENERATEUR['careers.json']!.map((c) => (c.id === SANS_JUMELLE ? { ...c, gatedByRule: { id: 'carrieres-crb' as const } } : c));
    const cat = catalogueAvec({ ...LIVRE_DU_GENERATEUR, 'careers.json': careers });
    expect(avecLePnj(aubergiste({ creature: { id: PROFIL } }), PNJ, tirage(2), cat)).toEqual({ fautes: [{ chemin: ['carrieres'], message: `carrière « ${SANS_JUMELLE} » hors de l’édition de la partie` }] });
  });

  it('un tirage à qui manque un dé est refusé, l’étape nommée', () => {
    expect(avecLePnj(aubergiste({ creature: { id: PROFIL } }), PNJ, { generateur: { id: PNJ.id }, des: { espece: 1, lieu: 1 } }, CAT)).toEqual({
      fautes: [{ chemin: ['tirage', 'des', 'carriere'], message: 'étape « Carrière » sans dé' }],
    });
  });

  it('ce que la scène refuse d’une entité, il le refuse', () => {
    const objetsLibres = [{ text: 'clous', count: { roll: { n: 1, sides: 6 } } }] as never;
    expect(avecLePnj(aubergiste({ creature: { id: PROFIL }, objetsLibres }), PNJ, tirage(1), CAT)).toMatchObject({ fautes: [{ chemin: ['objetsLibres', 0, 'count'] }] });
  });

  it.each<[string, Partial<SceneEntity>]>([
    ['un profil personnalisé', { statblock: { type: 'statblock' } as never }],
    ['un preset', { presetId: 'preset' }],
    ['une fiche de héros', { heros: {} as never }],
    ['une coque', { vehicule: { id: 'coque' } }],
    ['un engin', { engin: { id: 'engin' } }],
    ['des gabarits', { creature: { id: AUTRE_PROFIL }, combat: { gabarits: [{ id: 'gabarit' }] as never, hiddenUntilCombat: true } }],
    ['une tenue', { creature: { id: AUTRE_PROFIL }, appearance: { tenue: 'nu', armurePortee: true } }],
    ['des choix de carrière', { creature: { id: AUTRE_PROFIL }, carrieres: { [SANS_JUMELLE]: 2 }, talentsDeCarriere: {}, competencesDeCarriere: {}, dotationsDeCarriere: { a: 1 } }],
  ])('d’une entité à %s, il ne garde que ce que l’auteur a écrit d’autre, et la scène l’admet', (_cas, corps) => {
    const pnj = rendu(aubergiste({ ...GARDES, ...corps }), 1, CAT);
    expect(pnj).toEqual(aubergiste({
      ...GARDES, creature: { id: PROFIL }, carrieres: { [CARRIERE]: 1 }, tirage: tirage(1),
      appearance: { ...(corps.appearance ? { armurePortee: true } : {}), species: ESPECE, sex: 'M' },
    }));
    expect(refusDeLEntite(pnj, CAT)).toEqual([]);
  });

  it.each([['4e', catalogueDuBanc], ['5e', catalogueDuJeu5e]] as const)('sous le cœur %s, chaque générateur livré rend, à 3 000 graines, un PNJ que le schéma de scène admet', (_coeur, catalogue) => {
    const cat = catalogue();
    const ecarts: string[] = [];
    for (const gen of collectionDuCatalogue('generateurs', cat)) {
      const { sortie } = gen;
      if (sortie.genre !== 'pnj') continue;
      const tirages = Array.from({ length: 3000 }, (_, graine) => tirer(gen, makeRNG(graine), cat));
      for (const { des, rangees } of new Map(tirages.map((t) => [JSON.stringify(t.rangees), t])).values()) {
        const r = avecLePnj(aubergiste({ creature: { id: PROFIL } }), { ...gen, sortie }, { generateur: { id: gen.id }, des }, cat);
        const lu = 'fautes' in r ? undefined : parserSousCatalogue(sceneEntitySchema, r.ent, cat);
        if (!lu?.success) ecarts.push(`${gen.id} ${Object.values(rangees).join('/')} : ${JSON.stringify('fautes' in r ? r.fautes : lu?.error)}`);
      }
    }
    expect(ecarts).toEqual([]);
  });
});

it.each([['4e', catalogueDuBanc], ['5e', catalogueDuJeu5e]] as const)('sous le cœur %s, chaque personne qu’offre d’engager un générateur livré entre au groupe à gages, sous un nom', (_coeur, catalogue) => {
  const cat = catalogue();
  const ecarts: string[] = [];
  for (const { id, sortie } of collectionDuCatalogue('generateurs', cat)) {
    for (const offre of sortie.genre === 'etablissement' ? sortie.offres : []) {
      walkFlow(offre.flow, (n) => {
        if (n.kind !== 'effet' || n.effet.type !== 'engagerAGages') return;
        if (n.effet.personne === 'expert' || 'entite' in n.effet.personne) return;
        const h = engagementDeLaPersonne(n.effet.personne, cat);
        const refus = refusDeLaFiche(h.fiche, cat);
        const recrue = refus ? undefined : herosDeLEngagement({ ...h, id: 'recrue', faces: {} }, idsDeTest, cat);
        const { sexe: _, ...sansSexe } = h.fiche;
        const anonyme = refus ? undefined : herosDeLEngagement({ fiche: sansSexe, id: 'recrue', faces: {} }, idsDeTest, cat);
        if (!recrue || !anonyme || nomDe(recrue) === nomDe(anonyme) || toBrass(gagesHebdo(statutTenu(recrue, cat), cat)) <= 0) ecarts.push(`${id} › ${offre.id} : ${JSON.stringify(refus)}`);
      });
    }
  }
  expect(ecarts).toEqual([]);
});

describe('l’établissement que rend un générateur', () => {
  type Gen = Parameters<typeof etablissementTire>[1];
  type Des = Readonly<Record<string, number>>;
  /** Une taverne de ville au rang bronze : ragoût seul, cuisine complète, sans lit. */
  const DES = { situation: 1, rang: 1, nom: 1, cuisine: 1, plat: 1, lit: 1 };
  const RELAIS = 3, REDUIT = 3, ET_SECOND = 3, SECOND_LIT = 3, ARGENT = 3;
  const service = (gen: Gen, porte: Omit<Partial<PlaceService>, 'when' | 'refus'> = {}): PlaceService => ({ id: etablissementDeTest('ici'), kind: { id: gen.sortie.sorte.id }, ...porte });
  const rendu = (gen: Gen, des: Des, depart = service(gen)): PlaceService => {
    const r = etablissementTire(depart, gen, { generateur: { id: gen.id }, des }, CAT);
    if ('fautes' in r) throw new Error(JSON.stringify(r.fautes));
    return r.service;
  };
  const prixDe = ({ offres }: PlaceService) => (offres ?? []).map((o) => [o.id, o.price?.montant.brass]);
  /** `TAVERNE` à l'apport `parRangee` de la cuisine. */
  const aLaCuisine = (parRangee: Gen['sortie']['apports'][number]['parRangee']): Gen =>
    ({ ...TAVERNE, sortie: { ...TAVERNE.sortie, apports: TAVERNE.sortie.apports.map((a) => (a.etape.id === 'cuisine' ? { ...a, parRangee } : a)) } });

  it.each([['une taverne', TAVERNE], ['une boutique', BOUTIQUE]] as const)('la même graine rend %s, que ses dés seuls relisent et que le schéma de la carte admet', (_cas, gen) => {
    const tires = (): PlaceService[] => GRAINES.map((g) => rendu(gen, tirer(gen, makeRNG(g), CAT).des));
    expect(tires()).toEqual(tires());
    expect(new Set(tires().map((sv) => JSON.stringify(sv))).size).toBeGreaterThan(1);
    const cat = catalogueAvec({ ...LIVRE_DU_GENERATEUR, 'generateurs.json': [gen] });
    for (const sv of tires()) {
      expect(rendu(gen, sv.tirage!.des, sv)).toEqual(sv);
      expect(parserSousCatalogue(placeServiceSchema, sv, cat)).toEqual({ success: true, data: sv });
    }
  });

  it('l’étape facultative se tire à sa condition seule : absente, elle n’a ni dé ni rangée ; posée quand même, son dé tombe', () => {
    const sans = tirer(TAVERNE, makeRNG(1), CAT, DES);
    expect(sans.des).toEqual(DES);
    expect(sans.rangees).not.toHaveProperty('second');
    expect(rendu(TAVERNE, { ...DES, second: 1 }).tirage?.des).toEqual(DES);
    const avec = tirer(TAVERNE, makeRNG(1), CAT, { ...DES, plat: ET_SECOND });
    expect(avec.rangees.second).toMatch(/^(tourte|encore-ragout)$/);
    expect(prixDe(rendu(TAVERNE, DES))).toEqual([['ragout', 10]]);
    expect(prixDe(rendu(TAVERNE, { ...DES, plat: ET_SECOND, second: 1 }))).toEqual([['ragout', 10], ['tourte', 7]]);
    expect(prixDe(rendu(TAVERNE, { ...DES, plat: ET_SECOND, second: 3 }))).toEqual([['ragout', 10]]);
  });

  it('une rangée échange ou ôte les offres posées ; ses échanges sont simultanés, et ses ajouts viennent après', () => {
    const reduite = { ...DES, cuisine: REDUIT };
    expect(prixDe(rendu(TAVERNE, reduite)).map(([id]) => id)).toEqual(['mauvais-ragout']);
    expect(rendu(TAVERNE, { ...reduite, rang: ARGENT })).not.toHaveProperty('offres');
    const deux = { ...reduite, plat: ET_SECOND, second: 1 };
    const croisee = aLaCuisine({ reduit: { remplace: { ragout: 'tourte', tourte: 'roti' }, offres: ['ragout', 'roti'] } });
    expect(prixDe(rendu(croisee, deux)).map(([id]) => id)).toEqual(['tourte', 'roti', 'ragout']);
  });

  it('les variations de prix se cumulent, à l’arrondi du sou, sur les prix littéraux des offres, jamais sur les couchages', () => {
    const relais = { ...DES, situation: RELAIS };
    expect(prixDe(rendu(TAVERNE, relais))).toEqual([['ragot', undefined], ['roti', 39]]);
    const enBas = rendu(TAVERNE, { ...relais, rang: 3, cuisine: REDUIT, lit: SECOND_LIT });
    expect(prixDe(enBas)).toEqual([['ragot', undefined], ['mauvais-ragout', 8]]);
    expect(enBas.rest?.couchages?.map((c) => c.price)).toEqual([{ brass: 10 }]);
    expect(prixDe(rendu(aLaCuisine({ complet: { prixPct: -130 } }), DES))).toEqual([['ragout', 0]]);
    const formule = { rule: 'regle-de-fixture' } as never;
    const aFormule: Gen = { ...TAVERNE, sortie: { ...TAVERNE.sortie, offres: TAVERNE.sortie.offres.map((o) => ({ ...o, price: { montant: { brass: formule }, payeur: 'groupe' } })) } };
    expect(prixDe(rendu(aFormule, { ...DES, cuisine: REDUIT }))).toEqual([['mauvais-ragout', formule]]);
  });

  it('le repos réunit la qualité et les couchages de ses étapes ; une taverne sans lit écrit une liste vide', () => {
    expect(rendu(TAVERNE, DES).rest).toEqual({ qualiteDuRepos: 'pietre', couchages: [] });
    expect(rendu(TAVERNE, { ...DES, rang: ARGENT, lit: SECOND_LIT }).rest).toMatchObject({ qualiteDuRepos: 'normale', couchages: [{ id: 'commune' }, { id: 'chambre' }] });
    const enDeux = aLaCuisine({ complet: { rest: { couchages: [{ id: 'repas', source: { book: 'livre-de-base', page: 1 } }] } } });
    expect(rendu(enDeux, DES).rest?.couchages?.map((c) => c.id)).toEqual(['repas']);
    expect(rendu(enDeux, { ...DES, lit: SECOND_LIT }).rest?.couchages?.map((c) => c.id)).toEqual(['repas', 'commune']);
    expect(rendu(BOUTIQUE, { nom: 1, etal: 1 })).not.toHaveProperty('rest');
  });

  it('il réécrit le nom, le repos, les offres et le tirage ; tout autre champ de l’auteur reste', () => {
    const gardes = { tenant: { faction: { id: 'faction-de-fixture' as never } }, presences: ['faction-de-fixture' as never], scene: { id: 'salle' }, niveau: 1 } satisfies Partial<PlaceService>;
    const ancien = service(BOUTIQUE, {
      ...gardes, label: 'Ancien nom', rest: { qualiteDuRepos: 'grande' }, offres: [{ ...BOUTIQUE.sortie.offres[0], id: 'ancienne' }], tirage: { generateur: { id: TAVERNE.id }, des: DES },
    });
    expect(rendu(BOUTIQUE, { nom: 3, etal: 3 }, ancien)).toEqual(service(BOUTIQUE, {
      ...gardes, label: 'Rangée 1', offres: [BOUTIQUE.sortie.offres[1], BOUTIQUE.sortie.offres[0]], tirage: { generateur: { id: BOUTIQUE.id }, des: { nom: 3, etal: 3 } },
    }));
  });

  it('un établissement d’une autre sorte, ou un tirage à qui manque un dé, facultatif compris, est refusé à son champ', () => {
    const { nom: _, ...sansNom } = DES;
    const chemins = (des: Des, sv = service(TAVERNE)) => {
      const r = etablissementTire(sv, TAVERNE, { generateur: { id: TAVERNE.id }, des }, CAT);
      return 'fautes' in r ? r.fautes.map((f) => f.chemin.join('.')) : [];
    };
    expect(chemins(DES, service(BOUTIQUE))).toEqual(['kind']);
    expect(chemins(sansNom)).toEqual(['tirage.des.nom']);
    expect(chemins({ ...DES, plat: ET_SECOND })).toEqual(['tirage.des.second']);
    expect(chemins(DES)).toEqual([]);
  });
});
