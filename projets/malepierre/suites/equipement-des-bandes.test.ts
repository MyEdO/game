/** Ce que chaque bande de Mordheim a en propre (MyEdO/game#5215) : l'équipement que seule vend la forge de son quartier et
 *  ce qu'il fait, les règles de ses unités, la bourse dont elle part. */
import { afterEach, describe, expect, it } from 'vitest';
import {
  apercuDeLEngagement,
  effectifDeLaCompagnie,
  engagementDeLaRecrue,
  entreeDe,
  estUneRarete,
  fabriqueLocale,
  fenetreDuJeu,
  marchandEnVue,
  paquetDuJeu,
  toBrass,
  type Combatant,
} from '../../../src/noyau';
import { collectionDuCatalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { refKey } from '../../../src/engine/careerSlots';
import { trappingsEnVente } from '../../../src/data/schemas/catalogue/objets';
import { idDuMetier } from '../../../src/data/schemas/catalogue/libelles';
import { blessuresDeBase, combattantDeTest } from '../../../src/engine/combattantDeTest.testkit';
import { parseRefKey } from '../../../src/engine/careerSlots';
import { itemFromTrappingById } from '../../../src/engine/items/gabarit';
import { trappingDuCatalogue } from '../../../src/engine/items/naissance';
import { weaponFromItem } from '../../../src/engine/items/lots';
import { effectivePsychTraits, isPsychImmune } from '../../../src/engine/psychology';
import { effectiveWeapon } from '../../../src/engine/weaponDamage';
import { chefDeGuerreDe } from '../../../src/noyau/monde/commandTeam';
import { freeAttackSourcesOf } from '../../../src/noyau/triggeredEffects';
import { ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { heroFaceAUnEnnemi } from '../../../src/noyau/combatDeTest.testkit';
import { testScene } from '../../../src/scenes/scene.testkit';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { COMPOSITION, type Bande } from '../livre';
import { JEU, leverLaBande } from '../partie';
import { malepierre, PROFILS } from '../contenu';
import { auLieu, ouvrirLaCampagne, PARTIE_RETENUE } from './bandes.testkit';
import { devisDeTroc } from '../../../src/noyau/troc';
import { applyTriggeredEffects } from '../../../src/noyau/declenchement';
import type { Id } from '../../../src/data/schemas/grammaire/ref';

const CATALOGUE = composerLeJeu(COMPOSITION);
/** Par bande : ce que ne vend aucun établissement de la cité hors ceux des bandes qui l'ont aussi. */
const EN_PROPRE: Partial<Record<Bande, readonly string[]>> = {
  'soeurs-de-sigmar': ['marteau-de-sigmar', 'fouet-d-acier', 'livre-saint', 'eau-benite'],
  repurgateurs: ['fer-a-braise', 'marteau-des-sorcieres', 'livre-saint', 'eau-benite'],
  'clan-eshin': ['griffes-de-poing', 'lame-suintante', 'etoile-de-malepierre', 'pistolet-a-malepierre', 'poudre-et-balles-en-malepierre', 'filet-eshin', 'sarbacane-eshin', 'flechette-eshin'],
  'culte-des-possedes': ['epee-en-obsidienne', 'masse-en-obsidienne'],
  'morts-vivants': ['livre-des-morts'],
  'peaux-vertes': ['boulet', 'champignons-de-folie', 'aiguillon-a-squigs'],
};
const AVEC_FORGE: readonly Bande[] = ['mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs', 'culte-des-possedes', 'clan-eshin', 'morts-vivants', 'peaux-vertes'];

let ouverte: PartieDeLHote | undefined;
afterEach(() => {
  ouverte?.partie.fermer();
  ouverte = undefined;
});

describe('la forge de chaque bande', () => {
  sousLaCadence('auto');

  it.each(AVEC_FORGE)('« %s » : la sienne vend tout son étal, à un prix', (id) => {
    const o = (ouverte = ouvrirLaCampagne(1, [id]));
    leverLaBande(o, 1);
    const jusqua = (cle: string | null) => jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, (s) => (cle && fenetreDuJeu(s)?.cle === cle ? true : null));
    jusqua(null);
    const s = o.partie.etat();
    const lieu = s.worldMap!.places.find((p) => p.compagnies?.some((c) => c.faction?.id === id))!;
    const forge = entreeDe('lieuxServices', lieu.services!.find((x) => x.id === 'forge')!.kind.id, s.catalogue)!;
    const { rayon } = entreeDe('merchants', forge.merchantArchetype!.id, s.catalogue)!;
    expect(rayon).toEqual(expect.arrayContaining([...(EN_PROPRE[id] ?? [])]));
    if (!s.lieuOuvert) auSiege(o, 'ouvrirLeLieu');
    auSiege(o, 'prendreLOffre', ['forge', 'entrer']);
    jusqua('marchand');
    const vendus = new Set(o.partie.etat().merchant!.stock.filter((l) => l.qty > 0).map((l) => parseRefKey(l.id).id));
    const offerts = new Set<string>(trappingsEnVente(s.catalogue).map((x) => x.id));
    expect(rayon!.filter((x) => offerts.has(x) && !vendus.has(x)), 'au rayon, jamais en vente').toEqual([]);
    expect((EN_PROPRE[id] ?? []).filter((x) => !vendus.has(x)), 'en propre, jamais en vente').toEqual([]);
  }, 60_000);

  it('ce qu’une bande a en propre ne se vend chez aucun autre marchand', () => {
    for (const [id, objets] of Object.entries(EN_PROPRE)) for (const objet of objets) {
      expect(entreeDe('trappings', objet, CATALOGUE)!.horsCommerce, `${id} : ${objet}`).toBe(true);
      const vendeurs = collectionDuCatalogue('merchants', CATALOGUE).filter((m) => m.rayon?.some((x) => (x as string) === objet) || JSON.stringify(m.curated ?? []).includes(`"${objet}"`));
      expect(vendeurs.map((m) => m.id), objet).toHaveLength(Object.values(EN_PROPRE).filter((x) => x.includes(objet)).length);
    }
  });
});

/** L'arme `id` du catalogue. */
const arme = (id: string) => weaponFromItem(itemFromTrappingById(id, fabriqueLocale('arme'), undefined, undefined, CATALOGUE)!, undefined, undefined, undefined, CATALOGUE);

it('le marteau de Sigmar frappe plus fort les Possédés et les morts-vivants, et eux seuls', () => {
  const marteau = arme('marteau-de-sigmar');
  const face = (groups: string[]) => (effectiveWeapon(marteau, { cible: combattantDeTest({ groups } as never) } as never, CATALOGUE).damage as { flat: number }).flat;
  expect([face(['possedes']) - face([]), face(['mort-vivant']) - face([])]).toEqual([1, 1]);
});

it('l’eau bénite brûle les morts-vivants, les démons et les Possédés, sous leur armure, et mouille les autres', () => {
  const perd = (groups: string[]): number => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, desFixes: true });
    const { H: lanceur, E: cible } = heroFaceAUnEnnemi(banc, testScene());
    Object.assign(cible, { groups, wounds: blessuresDeBase(50, 50, cible), armour: { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 } });
    applyTriggeredEffects(banc.getState, lanceur, arme('eau-benite').onHitEffects!, 'onHit', { set: banc.setState, victim: cible });
    draineCascade(banc.getState);
    return 50 - banc.getState().battle!.combatants.find((c) => c.id === cible.id)!.wounds.current;
  };
  for (const groupe of ['mort-vivant', 'demon', 'possedes']) expect(perd([groupe]), groupe).toBeGreaterThan(0);
  expect(perd([])).toBe(0);
});

it('le fouet d’acier frappe qui charge sa porteuse', () => {
  const porteuse = combattantDeTest({ items: [{ ...itemFromTrappingById('fouet-d-acier', fabriqueLocale('arme'), undefined, undefined, CATALOGUE)!, equipped: true }] } as never);
  expect(freeAttackSourcesOf(porteuse, trappingDuCatalogue(CATALOGUE), undefined, CATALOGUE).flatMap((x) => x.effects.map((e) => e.trigger))).toContain('onCharged');
});

describe('les règles propres de ses unités', () => {
  /** L'unité de métier `metier` que recrute la bande `id`. */
  const unite = (id: Bande, metier: string): Combatant => {
    const { partie } = (ouverte = ouvrirLaCampagne(1, [id]));
    const s = partie.etat();
    const heros = PROFILS[`recrues-${id}`]!.recrues.map((r, i) => apercuDeLEngagement(engagementDeLaRecrue(partie, s, r, i, id as Id<'faction'>)!, { ...s, prochainId: s.prochainId + i }, fabriqueLocale(`recrue-${i}`)));
    return heros.find((h) => idDuMetier(h, s.catalogue) === metier)!;
  };

  it.each(['capitaine-repurgateur', 'repurgateur-des-ruines'])('« %s » hait les lanceurs de sorts', (metier) => {
    const h = unite('repurgateurs', metier);
    expect(effectivePsychTraits(h, CATALOGUE).filter((x) => x.type === 'haine').map((x) => x.cible)).toContain('lanceurs-de-sorts');
  });

  it('le flagellant n’a peur de rien', () => {
    expect(isPsychImmune(unite('repurgateurs', 'flagellant-des-ruines'), undefined, CATALOGUE)).toBe(true);
  });

  it.each(AVEC_FORGE.concat('bande-de-mordheim'))('« %s » : son meneur, et lui seul, tient les siens devant la Peur', (id) => {
    const s = (ouverte = ouvrirLaCampagne(1, [AVEC_FORGE.find((b) => b !== id)!])).partie.etat();
    const membres = effectifDeLaCompagnie(s, s.compagnies.find(({ faction: f }) => f === (id as string))!.id);
    expect(membres.filter((h) => chefDeGuerreDe(h, s.catalogue, 'resiste')).map((h) => h.id)).toEqual([membres[0]!.id]);
  });

  it('le Possédé est du Groupe que vise le marteau', () => {
    expect(entreeDe('creatures', 'possede', CATALOGUE)!.grantGroups).toContain('possedes');
  });

  it('les Sœurs comptent trois Sœurs supérieures au plus sous leur Matriarche, les Possédés deux mutants et trois gors', () => {
    const combien = (id: Bande, metier: string) => PROFILS[`recrues-${id}`]!.recrues.filter((r) => ('fiche' in r ? r.fiche.ref : r.plan) === metier).length;
    expect([combien('soeurs-de-sigmar', 'superieure-des-soeurs-de-sigmar'), combien('culte-des-possedes', 'mutant'), combien('culte-des-possedes', 'gor')]).toEqual([3, 2, 3]);
  });
});

it('Marienburg part avec un cinquième de couronnes de plus, dit avant le chef et versé avec lui', () => {
  const bourse = (id: Bande) => {
    const joueur = ouvrirLaPartieJoueur(PARTIE_RETENUE, { graine: 1, factions: [id] });
    ouverte = joueur.o;
    const { argent } = joueur.comptes();
    joueur.o.partie.fermer();
    ouverte = undefined;
    return argent.gold;
  };
  expect([bourse('bande-de-mordheim'), bourse('mercenaires-de-marienburg')]).toEqual([JEU.richesseDeDepartDeCompagnie!.gold, 120]);
});

describe('les raretés des marchands de quartier', () => {
  sousLaCadence('auto');
  const AVEC_RARETES = collectionDuCatalogue('merchants', CATALOGUE).filter((m) => m.raretes);
  const { places } = paquetDuJeu(malepierre).worldMap!;

  it('ne se vendent dans aucun campement, et nul autre marchand ne les tient, la relique du cloître des Sœurs exceptée', () => {
    const etals = places.flatMap((p) => (p.services ?? []).map((x) => ({ camp: !!p.heberge, archetype: entreeDe('lieuxServices', x.kind.id, CATALOGUE)?.merchantArchetype?.id })));
    for (const m of AVEC_RARETES) {
      expect(etals.filter((e) => e.archetype === m.id), m.id).toEqual([{ camp: false, archetype: m.id }]);
      const rares = new Set<string>(m.raretes!.flatMap((r) => r.parmi));
      expect(collectionDuCatalogue('merchants', CATALOGUE).flatMap((autre) => (autre.rayon ?? []).filter((id) => rares.has(id)).map((id) => [autre.id, id])), m.id)
        .toEqual(rares.has('relique') ? [['forge-du-cloitre', 'relique']] : []);
    }
  });

  /** La bande chez le marchand `id`, au lieu qu'elle tient, les raretés qu'il expose. */
  const chez = (id: string, ...ops: object[]) => {
    const [lieu, service] = places.flatMap((p) => (p.services ?? []).map((x) => [p, x] as const)).find(([, x]) => entreeDe('lieuxServices', x.kind.id, CATALOGUE)?.merchantArchetype?.id === id)!;
    const o = (ouverte = ouvrirLaCampagne(1, ['bande-de-mordheim']));
    leverLaBande(o, 1);
    const jusqua = (cle: string | null) => jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, (s) => (cle && fenetreDuJeu(s)?.cle === cle ? true : null));
    jusqua(null);
    if (o.partie.etat().lieuOuvert) auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    auLieu(o, lieu.id, { op: 'changerDeTenant', lieu: { lieu: { id: lieu.id } }, tenant: { faction: { id: 'bande-de-mordheim' } } }, ...ops);
    auSiege(o, 'prendreLOffre', [service.id, 'entrer']);
    jusqua('marchand');
    const s = o.partie.etat();
    return { o, exposees: marchandEnVue(s)!.etal.flatMap((f) => f.articles).filter((a) => estUneRarete(s.merchant!, a.id, s.catalogue)) };
  };

  it.each(AVEC_RARETES.map((m) => m.id))('« %s » en expose le compte, une de chaque, à un prix qu’une bande peut payer', (id) => {
    const { exposees } = chez(id);
    expect(exposees.map((a) => a.stock)).toEqual(Array(entreeDe('merchants', id, CATALOGUE)!.raretes!.reduce((n, r) => n + r.count, 0)).fill(1));
    expect(new Set(exposees.map((a) => a.id)).size).toBe(exposees.length);
    for (const a of exposees) expect(toBrass(a.prix!), a.nom).toSatisfy((p: number) => p >= 240 && p <= 60 * 240);
  }, 60_000);

  it('le trésor de chaque menace s’échange chez le marchand de curiosités contre n’importe laquelle de ses pièces rares, un pour une', () => {
    const tresors = Object.values(PROFILS).flatMap((p) => p.recrues.flatMap((r) => ('fiche' in r ? r.fiche.porte ?? [] : [])));
    expect(tresors).toHaveLength(12);
    const { o, exposees } = chez('marchand-de-curiosites', ...tresors.map((objet) => ({ op: 'giveTrapping', objet })));
    const portes = (id: string) => o.partie.etat().party.flatMap((h) => (h.items ?? []).filter((i) => i.trappingId === id));
    const s = o.partie.etat();
    for (const { id } of tresors) for (const a of exposees) {
      const [tresor] = portes(id);
      const giveHeroId = s.party.find((h) => h.items?.includes(tresor))!.id;
      expect(devisDeTroc(s.merchant!, s, { giveHeroId, giveArticle: refKey(id, tresor.spec), getStockId: a.id }, (x) => entreeDe('trappings', x, s.catalogue), s.catalogue), `${id} contre ${a.nom}`).toMatchObject({ refus: null, quote: { giveCount: 1 } });
    }
  }, 60_000);
});
