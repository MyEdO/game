/** Les fiches suivent leurs maisons : ce qu'un geste de l'Atelier a retiré, renommé ou rétabli, ce qu'y deviennent les liens de chacun, et ce qui s'en dit. MyEdO/game#8170 */
import { enListe } from '../../src/lib/enListe';
import { suiteDuLocal } from '../../src/lib/suiteDuLocal';
import type { Habitant } from '../immersion/immersion';
import type { Emprise } from './documentEmprises';

export type Lieu = NonNullable<Habitant['logis']>;
type Liens = Pick<Habitant, 'logis' | 'emploi' | 'habitudes'>;
/** Ce que la dernière publication de la ville dit de ses locaux, et de qui y loge et y travaille. */
export interface Publies {
  locaux: { id: string; maison: string; label: string; quartier: string; niveau: number; personnes: number; postes: number }[];
  gens: (Pick<Habitant, 'id'> & Pick<Liens, 'logis' | 'emploi'>)[];
}
/** Une maison renommée, retirée, ou rétablie par Annuler ; `nom`, le nom sous lequel on la dit. */
export interface PasDeMaison { quoi: 'renommee' | 'retiree' | 'rendue'; maison: string; nom: string; vers?: string }
/** Les liens qu'une maison retirée a fait perdre, par maison puis par fiche. */
export type LiensPerdus = Map<string, Map<string, { avant: Liens; apres: Liens }>>;

export const ouvrageDe = (emploi?: Habitant['emploi']): readonly Lieu[] => (emploi && 'ou' in emploi ? emploi.ou : emploi && 'tournee' in emploi ? emploi.tournee : []);
const liensDe = ({ logis, emploi, habitudes }: Liens): Liens => ({ logis, emploi, habitudes });
const memesLiens = (a: Liens, b: Liens) => JSON.stringify(liensDe(a)) === JSON.stringify(liensDe(b));

/** Les maisons que change le passage de `avant` à `apres` : une seule emprise partie et une seule venue à son rang, c'est la même renommée. */
export function pasDesMaisons(avant: readonly Emprise[], apres: readonly Emprise[]): PasDeMaison[] {
  const ids = (emprises: readonly Emprise[]) => new Set(emprises.map((e) => e.id)), [anciens, neufs] = [ids(avant), ids(apres)], nom = (e: Emprise) => e.label || e.id;
  const parties = avant.filter((e) => !neufs.has(e.id)), venues = apres.filter((e) => !anciens.has(e.id)), estMaison = (e: Emprise) => e.batisseur?.type === 'maisonMarchande';
  const [de] = parties, [vers] = venues;
  if (parties.length === 1 && venues.length === 1 && avant.indexOf(de) === apres.indexOf(vers)) return estMaison(de) ? [{ quoi: 'renommee', maison: de.id, nom: nom(de), vers: vers.id }] : [];
  return [...parties.filter(estMaison).map((e) => ({ quoi: 'retiree' as const, maison: e.id, nom: nom(e) })), ...venues.filter(estMaison).map((e) => ({ quoi: 'rendue' as const, maison: e.id, nom: nom(e) }))];
}

/** `porteur` dont chaque lieu passe par `suivre` ; celui qui n'en rend aucun sort de ses liens, et le lien vidé aussi. */
function avecLesLieux<T extends Liens>(porteur: T, suivre: (lieu: Lieu) => Lieu | undefined): T {
  const tous = (lieux: readonly Lieu[]) => lieux.flatMap((lieu) => suivre(lieu) ?? []), suite: T = { ...porteur }, { logis, emploi, habitudes } = porteur;
  if (logis) {
    suite.logis = suivre(logis);
    if (!suite.logis) delete suite.logis;
  }
  const ouvrage = tous(ouvrageDe(emploi));
  if (ouvrage.length) suite.emploi = (emploi && 'ou' in emploi ? { ...emploi, ou: ouvrage } : { ...emploi, tournee: ouvrage }) as Habitant['emploi'];
  else if (ouvrageDe(emploi).length) delete suite.emploi;
  if (habitudes) {
    const allees = Object.entries(habitudes).flatMap(([sortie, lieux]) => { const reste = tous(lieux); return reste.length ? [[sortie, reste] as const] : []; });
    if (allees.length) suite.habitudes = Object.fromEntries(allees);
    else delete suite.habitudes;
  }
  return suite;
}
/** `porteur` après que sa maison a pris le nom `vers`. */
const renomme = <T extends Liens>(porteur: T, { maison, vers }: PasDeMaison): T => avecLesLieux(porteur, (lieu) => {
  const suite = 'local' in lieu ? suiteDuLocal(lieu.local, maison) : undefined;
  return suite === undefined ? lieu : { local: vers + suite };
});
/** Les gens publiés, leurs maisons sous le nom que `pas` leur a donné depuis. */
export const publiesSous = (publies: Publies | undefined, pas: readonly PasDeMaison[]): Publies => pas.filter(({ quoi }) => quoi === 'renommee')
  .reduce(({ locaux, gens }, p) => ({ locaux, gens: gens.map((g) => renomme(g, p)) }), publies ?? { locaux: [], gens: [] });

const personnes = (n: number) => (n > 1 ? `${n} personnes` : '1 personne');
/** Les nommés parmi `n` : tous, ou ceux dont on sait le nom. */
const lesquels = (noms: readonly string[], n: number) => (!noms.length ? '' : noms.length === n ? ` : ${enListe(noms)}` : `, dont ${enListe(noms)}`);

/** Les fiches `habitants` après `pas`, et la ligne qui dit ce que deviennent ceux qui tenaient à ces maisons, vide si nul n'y tenait. `perdus` garde ce que perd une fiche, pour la maison qui revient. */
export function suivreLesPas(pas: readonly PasDeMaison[], habitants: readonly Habitant[], publies: Publies, perdus: LiensPerdus): { habitants: Habitant[]; dit: string } {
  let fiches = [...habitants], { gens } = publies;
  const phrases: string[] = [], nomDuLocal = new Map(publies.locaux.map((l) => [l.id, l.label]));
  for (const p of pas) {
    const { quoi, maison, nom, vers } = p, estDIci = (lieu?: Lieu) => !!lieu && 'local' in lieu && suiteDuLocal(lieu.local, maison) !== undefined;
    if (quoi === 'rendue') {
      const perdu = perdus.get(maison), rendus: string[] = [];
      fiches = fiches.map((h) => {
        const siens = perdu?.get(h.id);
        if (!siens || !memesLiens(h, siens.apres)) return h;
        rendus.push(h.nom);
        const suite = { ...h, ...siens.avant };
        for (const cle of ['logis', 'emploi', 'habitudes'] as const) if (suite[cle] === undefined) delete suite[cle];
        return suite;
      });
      perdus.delete(maison);
      if (rendus.length) phrases.push(`Maison « ${nom} » rétablie. ${rendus.length > 1 ? `${rendus.length} fiches y retrouvent leurs liens` : '1 fiche y retrouve ses liens'} : ${enListe(rendus)}.`);
      continue;
    }
    const parFiche = new Map(fiches.map((h) => [h.id, h])), publie = new Map(gens.map((g) => [g.id, g]));
    /** Chacun, sous ce que sa fiche fixe, sinon sous ce que la ville publiée en dit. */
    const tous = [...new Set([...parFiche.keys(), ...publie.keys()])].map((id) => {
      const h = parFiche.get(id), g = publie.get(id);
      return { nom: h?.nom, logis: h?.logis ?? g?.logis, emploi: h?.emploi ?? g?.emploi, sorties: Object.values(h?.habitudes ?? {}).flat() };
    });
    const logent = tous.filter((h) => estDIci(h.logis)), ouvrent = tous.filter((h) => !logent.includes(h) && ouvrageDe(h.emploi).some(estDIci)), sortent = tous.filter((h) => !logent.includes(h) && !ouvrent.includes(h) && h.sorties.some(estDIci));
    const nommes = (liste: typeof tous) => liste.flatMap((h) => h.nom ?? []), dits: string[] = [];
    if (quoi === 'renommee') {
      if (logent.length) dits.push(`${personnes(logent.length)} y ${logent.length > 1 ? 'logent' : 'loge'} désormais${lesquels(nommes(logent), logent.length)}.`);
      if (ouvrent.length) dits.push(`${personnes(ouvrent.length)} y ${ouvrent.length > 1 ? 'travaillent' : 'travaille'} désormais${lesquels(nommes(ouvrent), ouvrent.length)}.`);
      fiches = fiches.map((h) => renomme(h, p));
      gens = gens.map((g) => renomme(g, p));
      if (dits.length) phrases.push(`Maison « ${maison} » devenue « ${vers} ». ${dits.join(' ')}`);
      continue;
    }
    const chezQui = ouvrent.flatMap(({ nom: qui, logis }) => { const ou = logis && 'local' in logis ? nomDuLocal.get(logis.local) : undefined; return qui === undefined ? [] : [ou === undefined ? qui : `${qui} (loge toujours à « ${ou} »)`]; });
    if (logent.length) dits.push(`${personnes(logent.length)} à reloger à la prochaine publication${lesquels(nommes(logent), logent.length)}.`);
    if (ouvrent.length) dits.push(`${personnes(ouvrent.length)} y ${ouvrent.length > 1 ? 'perdent leur' : 'perd son'} ouvrage${lesquels(chezQui, ouvrent.length)}.`);
    if (sortent.length) dits.push(`${personnes(sortent.length)} n’y ${sortent.length > 1 ? 'sortent' : 'sort'} plus${lesquels(nommes(sortent), sortent.length)}.`);
    const siens = perdus.get(maison) ?? new Map<string, { avant: Liens; apres: Liens }>();
    perdus.set(maison, siens);
    fiches = fiches.map((h) => {
      const suite = avecLesLieux(h, (lieu) => (estDIci(lieu) ? undefined : lieu));
      if (memesLiens(h, suite)) return h;
      siens.set(h.id, { avant: liensDe(h), apres: liensDe(suite) });
      return suite;
    });
    if (dits.length) phrases.push(`Maison « ${nom} » retirée. ${dits.join(' ')}`);
  }
  return { habitants: fiches, dit: phrases.join(' ') };
}
