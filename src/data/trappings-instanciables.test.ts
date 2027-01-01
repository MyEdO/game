/**
 * `INSTANCIABLE_PAR_ID` (#1988) : UNE sous-liste, jugée sur l'ENTRÉE au runtime (`dansLaSousListe`,
 * `trappingsInstanciables`, `itemFromTrappingById`) et sur l'id au schéma (`idDe`, `refusDuMarqueur`),
 * lue par tout producteur d'ids d'objet.
 */
import { entreeDe } from './schemas/catalogue/catalogue';
import { armesChoisissables, groupeDeLArme, trappingDesObjetsPuisDuCatalogue } from './schemas/catalogue/objets';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import { trappings, trappingsInstanciables, careers, findQualityById, findTrappingById, type TrappingData } from './index';
import { setDataset } from './overrides';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { estMagique } from '../engine/qualities/dispatch';
import { consommableDe, usagesCuratifs } from '../engine/consumables';
import { resolveMelee, resolveRanged } from '../engine/toucheResolue';
import { isRation } from '../engine/items/inventaire';
import { weaponFromItem } from '../engine/items/lots';
import type { RNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import { combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { poserLeDataset } from './datasetDeTest.testkit';
import { idDeFixture } from './idDeFixture.testkit';
import { dotationsDuHeros, dotationsDuPnj, emplacementsDeDotation, porteurDeLEspece, porteurDuProfil, valeursDeLEmplacement } from '../engine/trappingChoices';
import { craftCatalog, orderCatalog } from '../engine/activities';
import { catalogEntryOf } from '../engine/articles';
import { parseRefKey } from '../engine/careerSlots';
import { tailleALaNaissance, versionnable } from '../engine/size';
import { INSTANCIABLE_PAR_ID } from './schemas/grammaire/sousListes';
import { idsDeLaSousListe } from './schemas/catalogue/ids';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { giveTrappingSchema } from './schemas/defs-scenes/variantesDEffet';
import { gameOpSchema } from './schemas/grammaire/mecanique/declarationsRecursives';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { desDe } from '../engine/dice.testkit';

const LIVRES: TrappingData[] = [...trappings];

const idsDeLaVue = (): string[] => trappingsInstanciables().map((t) => t.id);
const horsDeLaVue = (): string[] => trappings.filter((t) => !idsDeLaVue().includes(t.id)).map((t) => t.id);
const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }): string => (r.error?.issues ?? []).map((i) => i.message).join('\n');
const effet = (trappingId: string) => parserSousCatalogue(giveTrappingSchema, { type: 'giveTrapping', objet: { id: trappingId } }, catalogueDuProcessus());
const op = (trappingId: string) => parserSousCatalogue(gameOpSchema, { op: 'giveTrapping', objet: { id: trappingId } }, catalogueDuProcessus());
const forme = (id: string) => parserSousCatalogue(gameOpSchema, { op: 'grantWeapon', label: 'Arme', damage: 1, objet: { id } }, catalogueDuProcessus());

describe('vue `trappingsInstanciables`', () => {
  it('tout id de la vue s’instancie sans lever', () => {
    for (const id of idsDeLaVue()) expect(itemFromTrappingById(id, idsDeTest), id).not.toBeNull();
  });

  it('tout id du catalogue HORS de la vue lève à l’instanciation (témoin non vide)', () => {
    expect(horsDeLaVue().length).toBeGreaterThan(0);
    for (const id of horsDeLaVue()) expect(() => itemFromTrappingById(id, idsDeTest), id).toThrow(/INSTANCIABLE_PAR_ID/);
  });

  it('la vue (jugée sur l’entrée) et les ids admis du registre (jugés sur l’id) ne font qu’un', () => {
    expect(idsDeLaVue()).toEqual([...idsDeLaSousListe('trapping', INSTANCIABLE_PAR_ID, catalogueDuProcessus())]);
  });
});

describe('producteurs d’ids d’objet — aucun id hors de la vue', () => {
  const PRODUCTEURS: readonly (readonly [string, () => readonly { id: string }[]])[] = [
    ['craftCatalog', () => craftCatalog()],
    ['orderCatalog', () => orderCatalog().filter((o) => !catalogEntryOf(o.id)?.unit).map((o) => ({ id: parseRefKey(o.id).id }))],
    ['armesChoisissables', () => armesChoisissables(catalogueDuProcessus())],
  ];
  it.each(PRODUCTEURS)('%s', (_nom, produire) => {
    const vue = new Set(idsDeLaVue());
    const produits = produire().map((o) => o.id);
    expect(produits.length).toBeGreaterThan(0);
    expect(produits.filter((id) => !vue.has(id))).toEqual([]);
    for (const id of produits) expect(() => itemFromTrappingById(id, idsDeTest), id).not.toThrow();
  });
});

describe('racine vivante — le marqueur posé au seam déplace l’entrée partout', () => {
  afterEach(() => setDataset('trappings', LIVRES));

  const service = trappings.find((t) => t.service)!;
  const objet = trappings.find((t) => t.id === 'dague')!;

  it('poser `service` sur un objet le sort de la vue, du schéma (op, forme, Effet) et de l’instanciation', () => {
    expect(idsDeLaVue()).toContain(objet.id);
    expect(effet(objet.id).success && op(objet.id).success && forme(objet.id).success).toBe(true);
    setDataset('trappings', LIVRES.map((t) => (t.id === objet.id ? { ...t, service: true } : t)));
    expect(idsDeLaVue()).not.toContain(objet.id);
    for (const r of [effet(objet.id), op(objet.id), forme(objet.id)]) expect(messages(r)).toMatch(/porte le marqueur « service »/);
    expect(() => itemFromTrappingById(objet.id, idsDeTest)).toThrow(/INSTANCIABLE_PAR_ID/);
  });

  it('retirer `service` d’un tarif le fait entrer dans la vue et dans le schéma', () => {
    expect(effet(service.id).success).toBe(false);
    const { service: _retire, ...sansMarqueur } = service;
    setDataset('trappings', LIVRES.map((t) => (t.id === service.id ? sansMarqueur : t)));
    expect(idsDeLaVue()).toContain(service.id);
    expect(effet(service.id).success).toBe(true);
    expect(op(service.id).success).toBe(true);
  });
});

describe('objet de campagne — jugé sur l’entrée résolue', () => {
  const OBJET: TrappingData = { ...trappings.find((t) => t.id === 'dague')!, id: 'campagne-sceau-du-comte', label: 'Sceau du comte' };
  const resoudre = (objets: readonly TrappingData[]) => {
    const parId = new Map(objets.map((o) => [o.id, o]));
    return (id: string) => trappingDesObjetsPuisDuCatalogue(parId, id, catalogueDuProcessus());
  };

  it('sans marqueur, il s’instancie par le résolveur de campagne', () => {
    expect(itemFromTrappingById(OBJET.id, idsDeTest, resoudre([OBJET]))?.label).toBe('Sceau du comte');
  });

  it('marqué `service`, il lève', () => {
    expect(() => itemFromTrappingById(OBJET.id, idsDeTest, resoudre([{ ...OBJET, service: true }]))).toThrow(/INSTANCIABLE_PAR_ID/);
  });

  it('le don et la forme d’invocation confient au projet l’identifiant absent du catalogue', () => {
    expect(effet(OBJET.id).success).toBe(true);
    expect(op(OBJET.id).success).toBe(true);
    expect(forme(OBJET.id).success).toBe(true);
  });
});

describe('Effet `giveTrapping` — la feuille sous portée juge un id PRÉSENT', () => {
  it('un tarif de service est refusé au parse, message de la sous-liste', () => {
    const service = trappings.find((t) => t.service)!;
    expect(messages(effet(service.id))).toBe(`« ${service.id} » porte le marqueur « service » : cette référence l'exclut du catalogue des objets (trappings.json).`);
  });
});

describe('arme au choix — aucune arme magique (ZI 49 l.3 ; VDM 71 l.3)', () => {
  const qualitesMagiques = (id: string): string[] =>
    (findTrappingById(id)?.qualities ?? []).filter((r) => findQualityById(r.id)?.capabilities?.objetMagique).map((r) => r.id);
  const jokers = careers
    .flatMap((c) => emplacementsDeDotation([...dotationsDuHeros({}, c.id), ...dotationsDuPnj(c.id, 4)], catalogueDuProcessus()))
    .filter((e) => e.sorte === 'joker');

  it('`armesChoisissables` n’offre aucune arme à qualité `capabilities.objetMagique`', () => {
    expect(armesChoisissables(catalogueDuProcessus()).filter((a) => qualitesMagiques(a.id).length > 0).map((a) => a.id)).toEqual([]);
  });

  it('aucun joker d’arme de carrière, de Groupe ou nu, n’offre d’arme magique (`valeursDeLEmplacement`)', () => {
    expect(jokers.some((e) => e.ref.groupe !== undefined) && jokers.some((e) => e.ref.groupe === undefined)).toBe(true);
    for (const e of jokers) expect(valeursDeLEmplacement(e, { size: 'moyenne' }).filter((v) => qualitesMagiques(String(v)).length > 0), e.adresse).toEqual([]);
  });

  it.each(['broyeur-d-os', 'silence', 'vision-de-vie', 'baton-enchante'])('%s, instanciée, est une arme magique', (id) => {
    expect(estMagique(itemFromTrappingById(id, idsDeTest)!)).toBe(true);
  });
});

describe('attaque magique sans objet magique : qualité `capabilities.magic` (LRCC 21 l.19 ; ADE II 21 l.212 ; LDB 85 l.134)', () => {
  const SOURCE = { book: 'livre-de-base', page: 1 } as const;
  const ATTAQUE_MAGIQUE = 'qualite-d-attaque-magique-de-fixture';
  const OBJET_MAGIQUE = 'qualite-d-objet-magique-de-fixture';
  const IMMATERIEL = 'trait-immateriel-de-fixture';
  const ARME_DE_JET = 'arme-de-jet-de-fixture';
  const ARME_DE_MELEE = 'arme-de-melee-de-fixture';
  const qualite = (id: string, capabilities: { magic: true } | { objetMagique: true }) =>
    ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: SOURCE, capabilities }) as const;
  const armeDeFixture = (id: string, categorie: 'melee' | 'distance', qualite: string): TrappingData => ({
    id, label: id, categorie, subType: null, availability: null, price: null, source: SOURCE,
    damage: { plusBF: true, flat: 3 }, reach: null, ...(categorie === 'distance' ? { range: { bf: 2 } } : {}), qualities: [{ id: idDeFixture('quality', qualite) }],
  });
  poserLeDataset('qualities', (livre) => [...livre, qualite(ATTAQUE_MAGIQUE, { magic: true }), qualite(OBJET_MAGIQUE, { objetMagique: true })]);
  poserLeDataset('traits', (livre) => [...livre, {
    id: IMMATERIEL, type: 'traits', label: IMMATERIEL, desc: 'Trait de fixture.', source: SOURCE,
    passive: [{ op: 'mitigateIncoming', mode: 'nullify', contre: { magique: false } }],
  }]);
  poserLeDataset('trappings', (livre) => [...livre, armeDeFixture(ARME_DE_JET, 'distance', ATTAQUE_MAGIQUE), armeDeFixture(ARME_DE_MELEE, 'melee', OBJET_MAGIQUE)]);

  const combattant = (id: string, over: SurchargeDeCombattant = {}): Combatant =>
    combattantDeTest({ id, label: id, camp: 'groupe', characteristics: { 'capacite-de-combat': 50, 'capacite-de-tir': 50 }, pos: { x: 0, y: 0 }, ...over });
  /** Le d100 de l'attaque vaut 23 (touche sans double) ; tout autre dé prend son minimum. */
  const des: RNG = { int: (min, max) => (min === 1 && max === 100 ? 23 : min) };
  const arme = (id: string) => weaponFromItem(itemFromTrappingById(id, idsDeTest)!);
  const immateriel = () => combattant('d', { traits: [{ id: IMMATERIEL }] });

  it('un immatériel frappé par une arme à qualité d’attaque magique subit ses Dégâts', () => {
    const res = resolveRanged(findTrappingById, combattant('a'), immateriel(), arme(ARME_DE_JET), desDe(des), undefined, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false });
    expect(res.hit).toBe(true);
    expect(res.sansPrise).toBeUndefined();
    expect(res.woundsLost).toBeGreaterThan(0);
  });

  it('l’arme à qualité d’attaque magique reste une arme choisissable', () => {
    expect(armesChoisissables(catalogueDuProcessus()).map((a) => a.id)).toContain(ARME_DE_JET);
  });

  it('une arme à qualité d’objet magique blesse l’immatériel et reste hors des armes choisissables', () => {
    const res = resolveMelee(combattant('a'), immateriel(), arme(ARME_DE_MELEE), desDe(des), { defense: 'aucune' });
    expect(res.sansPrise).toBeUndefined();
    expect(res.woundsLost).toBeGreaterThan(0);
    expect(armesChoisissables(catalogueDuProcessus()).map((a) => a.id)).not.toContain(ARME_DE_MELEE);
  });
});

describe('arme au choix — à la Taille du porteur (ADE II 12 l.7 ; ADE II 12 l.106 ; ADE II 12 l.108 ; arbitrage #4110 ; #4091)', () => {
  const jokers = careers
    .flatMap((c) => emplacementsDeDotation([...dotationsDuHeros({}, c.id), ...dotationsDuPnj(c.id, 4)], catalogueDuProcessus()))
    .filter((e) => e.sorte === 'joker');
  const armesDOgre = trappingsInstanciables().filter((t) => (t.categorie === 'melee' || t.categorie === 'distance') && t.sizeFor === 'grande');

  it('aucun joker d’arme de carrière n’offre à un porteur de Taille Moyenne une arme taillée pour la Grande', () => {
    for (const e of jokers) expect(valeursDeLEmplacement(e, { size: 'moyenne' }).filter((v) => findTrappingById(String(v))!.sizeFor === 'grande'), e.adresse).toEqual([]);
  });

  it('un ogre se voit offrir les armes d’ogre du Groupe du joker, et chaque arme qui naît à sa Taille', () => {
    const cat = catalogueDuProcessus();
    const ogre = porteurDeLEspece(entreeDe('species', 'ogres', catalogueDuProcessus())!);
    expect(ogre.size).toBe('grande');
    expect(armesDOgre.length).toBeGreaterThan(0);
    for (const e of jokers) {
      const groupe = e.ref.groupe?.id;
      const offertes = valeursDeLEmplacement(e, ogre).map((v) => findTrappingById(String(v))!);
      for (const t of offertes) expect(tailleALaNaissance(versionnable(t), ogre.size, cat), `${e.adresse} ${t.id}`).toBe('grande');
      const dOgre = armesDOgre.filter((t) => groupe === undefined || groupeDeLArme(t, cat) === groupe).map((t) => t.id);
      expect(offertes.map((t) => t.id), e.adresse).toEqual(expect.arrayContaining(dOgre));
    }
    expect(jokers.some((e) => valeursDeLEmplacement(e, ogre).some((v) => findTrappingById(String(v))!.sizeFor === undefined))).toBe(true);
  });
});

describe('arme au choix — réservée à un peuple (arbitrage #4110, 2026-11-16)', () => {
  const jokers = careers
    .flatMap((c) => emplacementsDeDotation([...dotationsDuHeros({}, c.id), ...dotationsDuPnj(c.id, 4)], catalogueDuProcessus()))
    .filter((e) => e.sorte === 'joker');
  const reservees = (ids: readonly (number | string)[]) => ids.filter((v) => findTrappingById(String(v))!.reserveeA !== undefined);

  it.each(['jezail-a-malepierre', 'canon-ratling', 'lance-maleflamme', 'pistolet-a-malepierre'])('%s, arme nommée par l’arbitrage, est réservée aux skavens', (id) => {
    expect(findTrappingById(id)!.reserveeA).toEqual({ id: 'skaven' });
  });

  it('aucun joker d’arme de carrière n’offre une arme réservée à un humain', () => {
    const humain = porteurDeLEspece(entreeDe('species', 'humains-reiklander', catalogueDuProcessus())!);
    expect(humain.groups).toContain('humain');
    for (const e of jokers) expect(reservees(valeursDeLEmplacement(e, humain)), e.adresse).toEqual([]);
  });

  it('un skaven se voit offrir les armes qui lui sont réservées, du Groupe du joker et à sa Taille', () => {
    const skaven = porteurDuProfil(entreeDe('creatures', 'skaven', catalogueDuProcessus())!);
    expect(skaven.groups).toContain('skaven');
    const siennes = armesChoisissables(catalogueDuProcessus()).filter((a) => a.reserveeA === 'skaven' && a.sizeFor === undefined);
    expect(siennes.length).toBeGreaterThan(0);
    for (const e of jokers) {
      const groupe = e.ref.groupe?.id;
      const attendues = siennes.filter((a) => groupe === undefined || a.groupe === groupe).map((a) => a.id);
      expect(new Set(reservees(valeursDeLEmplacement(e, skaven))), e.adresse).toEqual(new Set(attendues));
    }
  });
});

describe('consommables du catalogue livré', () => {
  it('chaque objet à `consumable` offre un usage (Flow non vide), à qui le prend ou à qui l’administre, ou se mange de la réserve (`isRation`)', () => {
    const vides = trappings
      .filter((t) => t.consumable && !isRation(t))
      .filter((t) => !consommableDe({ trappingId: t.id }, findTrappingById) && !usagesCuratifs(t, findTrappingById).length)
      .map((t) => t.id);
    expect(vides).toEqual([]);
  });
});
