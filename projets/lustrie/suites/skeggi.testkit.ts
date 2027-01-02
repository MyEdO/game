/** La mise en place des parties de Skeggi et Pahuax que posent ses suites : la sauvegarde changée à sa frontière
 *  (`lireSave`), puis rechargée. MyEdO/game#7011, MyEdO/game#7024 */
import { careersForSpecies } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import {
  brouillonDeLaPartie,
  carriereSousLEdition,
  especesOffertes,
  fromBrass,
  idDeLieuSchema,
  lireSave,
  PA_PER_CO,
  toBrass,
  withCareer,
  withSpecies,
  type ItemInstance,
  type SaveGame,
  humanizeRefus,
} from '../../../src/noyau';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { CATALOGUE, partie } from '../skeggi';

/** Une partie de Skeggi ouverte. */
export type Ouverte = ReturnType<typeof partie.ouvrir>;

/** La ration, au catalogue. */
export const RATION = 'ration';

const DATE = '2026-01-01T00:00:00.000Z';

/** La sauvegarde de la partie `x`. */
export function sauver(x: Ouverte): SaveGame {
  return partie.sauver(x, DATE);
}

/** La faction lésée par un pillage de Pahuax, au paquet (`leseDuSite`). */
const LESEE = 'reseau-skink-d-hexoatl';

/** Le grief de l'or de Pahuax (`fuir-la-patrouille`, qui s'arrête au territoire), pris à la minute `depuis`. */
export const griefDeLOr = (depuis: number) => ({ lese: LESEE, poursuite: 'fuir-la-patrouille', site: idDeLieuSchema.parse('pahuax'), depuis }) as NonNullable<ItemInstance['grief']>;

/** Les données d'une sauvegarde, et la compagnie de la faction `faction`. */
export type Donnees = SaveGame['data'];
export type CompagnieSauvee = NonNullable<Donnees['compagnies']>[number];
export const deLaFaction = (data: Donnees, faction: string): CompagnieSauvee => data.compagnies!.find((c) => c.faction === faction)!;

/** La partie `x` sauvée, changée par `changer` à la frontière de la sauvegarde (`lireSave`), puis rechargée ; `x` fermée. */
export function rechargerAvec(x: Ouverte, changer: (data: Donnees) => Donnees): Ouverte {
  const save = sauver(x);
  const lue = lireSave(JSON.stringify({ ...save, data: changer(save.data) }), null, CATALOGUE);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  x.partie.fermer();
  return partie.recharger(lue);
}

/** Les données `data` où le sterk veut reprendre l'or de la cité-temple et la Dodvakt renforcer la Palissade. MyEdO/game#8011 */
export const pillageConnu = (data: Donnees): Donnees =>
  ({ ...data, etats: { ...data.etats, 'politique-du-sterk': 'racheter', 'politique-de-la-dodvakt': 'renforcer' } });

/** Les compagnies de `data`, celle d'id `id` changée par `changer`. */
export const avecLaCompagnieSauvee = (data: Donnees, id: string, changer: (c: CompagnieSauvee) => CompagnieSauvee): Donnees =>
  ({ ...data, compagnies: data.compagnies!.map((c) => (c.id === id ? changer(c) : c)) });

/** La compagnie `c`, son premier membre portant en premier objet le grief de l'or pris à la minute `depuis`. */
export const greverLePremierObjet = (c: CompagnieSauvee, depuis: number): CompagnieSauvee => ({
  ...c, reserve: c.reserve.map((m, k) => (k ? m : { ...m, heros: { ...m.heros, items: m.heros.items!.map((i, j) => (j ? i : { ...i, grief: griefDeLOr(depuis) })) } })),
});

/** La partie de Skeggi où le groupe de `membres` héros recrutés (`recruterLeHeros`), entré dans sa campagne, se tient à la tour d'Eriksson avec les
 *  Défricheurs de la Baie, qui portent l'or de Pahuax. */
export function leGroupeALaTour(membres = 1): Ouverte {
  const x = ouvrirAuDepartRetenu(partie)(1);
  const cat = x.partie.etat().catalogue;
  for (let i = 0; i < membres; i++) {
    const depart = brouillonDeLaPartie(7, i, cat);
    const carriere = carriereSousLEdition('defricheur' as never, cat)!;
    const espece = especesOffertes(depart, cat).find((e) => careersForSpecies(e, false, cat).some((c) => c.id === carriere))!;
    const brouillon = x.partie.leverLeBrouillon(withCareer(withSpecies(depart, espece.id), carriere), 'presentation');
    if ('refus' in brouillon) throw new Error(humanizeRefus(brouillon.refus, cat));
    x.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon }] } as never);
  }
  const { worldMap, campaignDoc } = x.partie.etat();
  const { scene: { id: entree } } = worldMap!.places.find((l) => l.id === 'tour-d-eriksson')!;
  x.partie.entrer({ scene: campaignDoc!.scenes.find((d) => d.id === entree)! });
  return rechargerAvec(x, (data) => {
    const tour = { lieu: idDeLieuSchema.parse('tour-d-eriksson') };
    const autre = deLaFaction(data, 'defricheurs-de-la-baie').id;
    const d = avecLaCompagnieSauvee(pillageConnu(data), data.compagnieDuGroupe!, (c) => ({ ...c, position: tour }));
    return avecLaCompagnieSauvee(d, autre, (c) => ({ ...greverLePremierObjet(c, data.gameTime), position: tour }));
  });
}

/** Le porteur `h`, `or` couronnes en plus à sa bourse. */
const enrichir = <H extends { items?: readonly ItemInstance[] }>(h: H, or: number): H => {
  const bourse = h.items!.find((i) => i.money)!;
  return { ...h, items: h.items!.map((i) => (i === bourse ? { ...i, money: fromBrass(toBrass(i.money!) + or * PA_PER_CO) } : i)) };
};

/** La partie `x` rechargée, `or` couronnes en plus dans la bourse de qui mène le groupe. */
export const verserAuGroupe = (x: Ouverte, or: number): Ouverte => rechargerAvec(x, (data) => {
  const [meneur, ...suite] = data.party;
  return { ...data, party: [enrichir(meneur, or), ...suite] };
});

/** La partie `x` rechargée, `or` couronnes en plus dans la première bourse de la compagnie `id`. */
export const verserALaCompagnie = (x: Ouverte, id: string, or: number): Ouverte => rechargerAvec(x, (data) => avecLaCompagnieSauvee(data, id, (c) => {
  const porteur = c.reserve.find((m) => m.heros.items?.some((i) => i.money));
  return { ...c, reserve: c.reserve.map((m) => (m === porteur ? { ...m, heros: enrichir(m.heros, or) } : m)) };
}));

/** `leGroupeALaTour`, entré dans la scène de la tour. */
export function leGroupeEnSceneALaTour(): Ouverte {
  const x = leGroupeALaTour();
  const s = x.partie.etat();
  const { scene } = s.worldMap!.places.find((p) => p.id === 'tour-d-eriksson')!;
  x.partie.entrer({ scene: s.campaignDoc!.scenes.find((c) => c.id === scene.id)! });
  return x;
}
