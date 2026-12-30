import { lotOuvert } from './cargaison.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { giveTrappingSchema } from '../data/schemas/defs-scenes/variantesDEffet';
import { withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { estDisponibiliteTestee } from '../engine/disponibilite';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import type { Bouton } from '../hote/elements';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { battleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { fenetreDuJeu } from './combatAuto';
import { applyEffects } from './effets/effets';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { catalogEntryOf } from '../engine/articles';
import { marchandEnVue } from './marchandEnVue';
import { intentAllowedFor } from './netOwnership';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { emptyScene } from './monde/sceneNeuve';

const MEDECIN = 'medecin-du-bourg';
const LICENCE = 'licence-guilde-des-medecins';
const PORTEUR = 'porteur';
const JOUR = 8 * 60;

type Lire = Banc['getState'];

afterEach(() => vi.restoreAllMocks());

function monterMarche({ licence = LICENCE, actif = true, coop = false, gmSeat, settlement = 'village', restockDays }: {
  licence?: string | null;
  actif?: boolean;
  coop?: boolean;
  gmSeat?: number;
  settlement?: 'village' | 'ville';
  restockDays?: number;
} = {}): Lire {
  const banc = ouvrirLeBanc();
  const g = banc.getState;
  const scene = emptyScene('bourg', 4, 4);
  scene.entities.push({
    id: MEDECIN, kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 }, label: 'Médecin',
    merchant: { merchantArchetype: { id: 'medecin' }, settlement, restockDays },
  });
  const hote = withBourseMoney(combattantDeTest({
    id: 'hote', label: 'Marchand', camp: 'groupe', career: 'marchand', characteristics: { sociabilite: 90 },
  }), { gold: 100, silver: 0, brass: 0 }, idsDeTest);
  const porteur = combattantDeTest({
    id: PORTEUR, label: 'Médecin', camp: 'groupe', skills: [{ id: 'ragot', characteristic: 'sociabilite', advances: 20 }],
  });
  const net = coop ? {
    ...initialNet(), mode: 'hote' as const, seatNames: { 0: 'Hôte', 1: 'Invité', 2: 'Meneur' },
    ownership: { hote: 0, [PORTEUR]: 1 }, slots: [0, 1, 2, 0], gmSeat,
  } : initialNet();
  banc.setState({ party: [hote, porteur], scene, gameTime: JOUR, net });
  banc.recomposer(catalogueDuBanc({ 'marche-membres-de-guildes': actif }));
  if (licence !== null) {
    applyEffects(g, banc.setState, [jugerSousCatalogue(g().catalogue, () => giveTrappingSchema.parse({
      type: 'giveTrapping', objet: { id: licence }, heroId: PORTEUR,
    }))]);
    expect(g().party.find((h) => h.id === PORTEUR)?.items?.map((i) => i.trappingId)).toContain(licence);
  }

  g().ouvrirLeMarchand(MEDECIN);
  if (gmSeat !== undefined) {
    expect(lotOuvert(g())?.lot.cible).toBe('reassort');
    expect(appliquerLIntentionDUnSiege(g, gmSeat, 'jetValider', ['cascade']), 'le réassort se valide au siège du monde (#5287)').toBe('appliquee');
    fermerBilan(g);
  }
  expect(fenetreDuJeu(g())?.cle).toBe('marchand');
  return g;
}

function etape(g: Lire) {
  const p = g().pendingCascade;
  return p?.participants[p.cursor];
}

function fermerBilan(g: Lire) {
  if (g().pendingCascade) {
    expect(etape(g), 'aucune étape restante au bilan').toBeUndefined();
    g().fenetreFermer('cascade');
  }
}

function articleDeLEtal(g: Lire, id: string): Bouton | undefined {
  const etat = g();
  const projection = projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  const zones = zonesDeLEcran(etat, projection, fenetreADessiner(etat), null, null, []);
  return zones['fenetre.corps'].flatMap((e) => e.type === 'entite' ? e.elements : [])
    .find((e): e is Bouton => e.type === 'bouton' && e.id === id);
}

function echecRare(g: Lire, seuil = 25) {
  const s = g();
  const echec = s.merchantStocks[MEDECIN].echecs?.find((e) => e.availability === 'rare' && catalogEntryOf(e.id, s.catalogue)?.price);
  expect(echec, 'un article Rare du catalogue réel a raté sa Disponibilité').toBeDefined();
  expect(echec!.roll).toBeGreaterThan(echec!.target);
  expect(echec!.target, 'seuil Rare du lieu avec +10 % du Marchand (LDB 59 l.50)').toBe(seuil);
  return echec!;
}

function tenter(g: Lire, id: string) {
  const bouton = articleDeLEtal(g, id);
  expect(bouton).toMatchObject({ refus: null, jeu: { type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', id] } });
  g().fenetreChoisir('marchand', 'ajouterAuPanier', id);
}

function ouvrirChoix(g: Lire, id: string) {
  tenter(g, id);
  expect(fenetreDuJeu(g())?.cle).toBe('cascade');
  const choix = etape(g);
  expect(choix).toMatchObject({ kind: 'marchand-contact-choix', actorId: PORTEUR });
  expect(choix!.options?.map((o) => o.key)).toEqual(expect.arrayContaining(['consulter', 'renoncer']));
  return choix!.id;
}

const jouerDe = (g: Lire) => g().jetLancer('cascade', etape(g)!.id);

describe('Membres de Guildes — achat et Disponibilité (LDB 68 l.46-48)', () => {
  it.each([
    { actif: false, licence: LICENCE, motif: 'option désactivée' },
    { actif: true, licence: null, motif: 'sans licence' },
    { actif: true, licence: 'licence-guilde-de-droit', motif: 'licence d’une autre Guilde' },
    { actif: true, licence: 'licence-de-guilde', motif: 'licence sans émetteur identifié' },
  ])('l’étal et le geste refusent l’article indisponible — $motif', ({ actif, licence }) => {
    const g = monterMarche({ actif, licence });
    const { id } = echecRare(g);
    expect(articleDeLEtal(g, id)).toBeUndefined();
    g().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    expect(g().pendingCascade).toBeNull();
    expect(g().merchant?.cart).toEqual([]);
  });

  it('la réussite initiale d’un Test de Disponibilité donne le panier ordinaire', () => {
    const g = monterMarche();
    const s = g();
    const curated = entreeDe('merchants', 'medecin', s.catalogue)?.curated ?? [];
    const ligne = s.merchant?.stock.find(({ id, qty }) =>
      qty > 0 && estDisponibiliteTestee(catalogEntryOf(id, s.catalogue)?.availability) && !curated.some((cur) => cur === id));
    expect(ligne).toBeDefined();
    tenter(g, ligne!.id);
    expect(g().pendingCascade).toBeNull();
    expect(g().merchant?.cart).toEqual([{ id: ligne!.id, qty: 1 }]);
  });

  it.each([
    { choix: 'renoncer', succesRagot: false, relance: null },
    { choix: 'consulter', succesRagot: false, relance: null },
    { choix: 'consulter', succesRagot: true, relance: 40 },
    { choix: 'consulter', succesRagot: true, relance: 20 },
  ] as const)('$choix · succès du Ragot $succesRagot · dé de relance $relance', ({ choix, succesRagot, relance }) => {
    const g = monterMarche({ restockDays: choix === 'renoncer' ? 0 : undefined });
    const { id, target } = echecRare(g);
    const avant = g().merchant!.stock;
    const bourse = g().party[0].items;
    imposerLesD100(succesRagot ? 4 : 84, relance ?? 100);
    const rang = ouvrirChoix(g, id);
    expect(g().merchant?.cart).toEqual([]);
    expect(vi.mocked(battleRng().int).mock.calls).toHaveLength(0);

    g().jetRegler('cascade', 'choix', choix, rang);
    g().jetValider('cascade');
    if (choix === 'consulter') {
      expect(etape(g)).toMatchObject({ kind: 'marchand-contact-ragot', actorId: PORTEUR, target: 50, result: null });
      jouerDe(g);
      expect(etape(g)?.result).toMatchObject({ success: succesRagot });
      g().jetValider('cascade');
    }
    if (relance !== null) {
      expect(etape(g)).toMatchObject({ kind: 'marchand-contact-relance', evaluation: 'seuil', target, result: null });
      jouerDe(g);
      expect(etape(g)?.result).toMatchObject({ roll: relance, target, success: relance <= target });
      g().jetValider('cascade');
    }
    fermerBilan(g);

    const attendu = relance !== null && relance <= target;
    expect(vi.mocked(battleRng().int).mock.calls.filter(([min, max]) => min === 1 && max === 100))
      .toHaveLength((choix === 'consulter' ? 1 : 0) + (relance === null ? 0 : 1));
    expect(fenetreDuJeu(g())?.cle).toBe('marchand');
    expect(g().gameTime).toBe(JOUR);
    expect(g().merchantStocks[MEDECIN].rolledAt).toBe(JOUR);
    expect(g().merchant?.stock.filter((l) => l.id !== id)).toEqual(avant);
    expect(g().merchant?.stock.find((l) => l.id === id)?.qty).toBe(attendu ? 1 : undefined);
    expect(g().party[0].items).toEqual(bourse);
    expect(g().merchant?.cart).toEqual([]);

    g().fenetreFermer('marchand');
    g().ouvrirLeMarchand(MEDECIN);
    expect(fenetreDuJeu(g())?.cle).toBe('marchand');
    expect(g().merchantStocks[MEDECIN].echecs?.some((e) => e.id === id), 'même minute, y compris avec réassort à 0 jour').toBe(false);
    if (attendu) {
      tenter(g, id);
      expect(g().merchant?.cart).toEqual([{ id, qty: 1 }]);
    } else {
      expect(articleDeLEtal(g, id)).toBeUndefined();
      g().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    }
    expect(g().pendingCascade).toBeNull();
  });

  it('sans siège MJ, le journal dit chaque article disponible par son entrée ; le MJ y lit tous les dés du même tirage (LDB 59 l.50)', () => {
    const disponibles = (g: Lire) => g().journal.flatMap((e) => (e.sorte === 'jet' && e.contexte?.id === 'disponibilite' ? [e.camp.roll] : []));
    const desDuMJ = (g: Lire) => g().journal.flatMap((e) => (e.sorte === 'lotDeDes' && e.auMJ ? e.des.map((d) => d.total) : []));
    const [local, auMJ] = [monterMarche({ coop: true }), monterMarche({ coop: true, gmSeat: 2 })];
    expect(disponibles(local).length, 'plusieurs articles tirés').toBeGreaterThan(1);
    expect(disponibles(auMJ)).toEqual([]);
    expect(desDuMJ(auMJ)).toEqual(expect.arrayContaining(disponibles(local)));
  });

  /** C16 (#7079) — MUTATION : rétablir une ligne de quantité au journal (`etalDuMarchand.ts`, `stockApresRecours`). */
  it('le recours de Guilde réussi, quantité fixe : l’article entre à l’étal que la Vue montre, sans rien dire au journal hors son jet', () => {
    const g = monterMarche();
    const { id, target } = echecRare(g);
    imposerLesD100(4, 20);
    const rang = ouvrirChoix(g, id);
    g().jetRegler('cascade', 'choix', 'consulter', rang);
    g().jetValider('cascade');
    jouerDe(g);
    g().jetValider('cascade');
    expect(etape(g)).toMatchObject({ kind: 'marchand-contact-relance', target });
    jouerDe(g);
    const n = g().journal.length;
    g().jetValider('cascade');
    expect(g().journal.slice(n).filter((e) => e.sorte !== 'jet')).toEqual([]);
    fermerBilan(g);
    expect(marchandEnVue(g())!.etal.flatMap((f) => f.articles)).toContainEqual(expect.objectContaining({ id, stock: 1 }));
  });

  it.each([undefined, 2])('les sièges pilotent l’achat, le choix, le Ragot et le monde (siège MJ %s)', (gmSeat) => {
    const enVille = gmSeat !== undefined;
    const g = monterMarche({ coop: true, gmSeat, settlement: enVille ? 'ville' : 'village' });
    const { id } = echecRare(g, enVille ? 40 : 25);
    const admis = (verbe: string, ...args: unknown[]) => [0, 1, 2].filter((s) => intentAllowedFor(g(), s, verbe, args));
    const jouer = (siege: number, verbe: string, ...args: unknown[]) =>
      expect(appliquerLIntentionDUnSiege(g, siege, verbe, args)).toBe('appliquee');
    const monde = gmSeat ?? 0;
    const achat = ['marchand', 'ajouterAuPanier', id];
    expect(admis('fenetreChoisir', ...achat), 'le panier de l’échoppe se compose au siège du monde (#4813)').toEqual([monde]);
    jouer(monde, 'fenetreChoisir', ...achat);

    const choix = ['cascade', 'choix', 'consulter', etape(g)!.id];
    expect(admis('jetRegler', ...choix)).toEqual([1]);
    jouer(1, 'jetRegler', ...choix);
    jouer(1, 'jetValider', 'cascade');
    expect(etape(g)).toMatchObject({ kind: 'marchand-contact-ragot', actorId: PORTEUR });

    imposerLesD100(4, 20, 71);
    expect(admis('jetLancer', 'cascade', etape(g)!.id)).toEqual([1]);
    jouer(1, 'jetLancer', 'cascade', etape(g)!.id);
    jouer(1, 'jetValider', 'cascade');
    expect(etape(g)?.kind).toBe('marchand-contact-relance');

    expect(admis('jetLancer', 'cascade', etape(g)!.id)).toEqual([monde]);
    jouer(monde, 'jetLancer', 'cascade', etape(g)!.id);
    jouer(monde, 'jetValider', 'cascade');
    if (enVille) {
      expect(etape(g)).toMatchObject({ kind: 'marchand-contact-quantite', worldOwner: true });
      expect(g().merchant?.stock.some((l) => l.id === id)).toBe(false);
      const quantite = ['cascadeTirage', etape(g)!.id];
      expect(admis('jetLancer', ...quantite)).toEqual([monde]);
      jouer(monde, 'jetLancer', ...quantite);
      expect(etape(g)?.de?.result).toMatchObject({ roll: 8 });
      jouer(monde, 'jetValider', 'cascade');
    }
    fermerBilan(g);
    expect(g().merchant?.stock).toContainEqual({ id, qty: enVille ? 4 : 1 });
  });
});
