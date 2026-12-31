/**
 * LES MOMENTS DE LA SEMAINE (MyEdO/game#7875) : ce qui y a changé le sort de la bande, un mort, une mutation, un quartier perdu ou pris,
 * que chacun un écran montre avant le bilan.
 */
import { campEnVue, catalogueDu, compagnieParId, membresDeLaCompagnieDuGroupe, type EntreeDuJournal } from '../noyau/index';
import { enPhrase, pluriel, t } from '../i18n';
import { nousDeLaSemaine, type SemaineVecue } from './bilanDeLaSemaine';
import { ecuDe, jeuDe, valeurDuLieu } from './citeEnScene';
import type { Jeu } from './elements';
import type { PartieDeLHote } from './jouerLeJeu';
import { redigerLEntree, seLitAuSiege } from './journal';
import type { Pastille } from './pastille';

type Partie = ReturnType<PartieDeLHote['partie']['etat']>;
type Tour = Extract<EntreeDuJournal, { sorte: 'tour' }>;

/** Un moment : ce qu'il est, son titre, ce qu'il dit, ses `listes`, chacune sous son titre (qui tient le quartier perdu, ce qu'y perd la bande, ce que vaut le quartier pris), les combattants debout qu'il montre, ses morts, qu'ils veillent, et le geste qui fait
 *  `entrer` la bande dans le quartier pris où quelqu'un l'attend. */
export interface MomentDeLaSemaine { genre: 'mort' | 'mutation' | 'perte' | 'prise'; titre: string; dits: string[]; listes?: { titre?: string; lignes: Pastille[] }[]; membres: string[]; gisants?: string[]; entrer?: Jeu }

/** La bataille que la bande a livrée dans la semaine : où, et si elle l'emporte. */
export interface BatailleLivree { lieu: string; victoire: boolean }

/** La dernière bataille de la bande du groupe que disent les `entrees` de sa semaine ; `null` : elle n'en a livré aucune qui ait un vainqueur. PUR. */
export function batailleLivree(s: Partie, { entrees }: Pick<SemaineVecue, 'entrees'>): BatailleLivree | null {
  const nous = nousDeLaSemaine(s), des = (camp: readonly { id: string }[] | null | undefined): boolean => !!camp?.some((c) => nous.has(c.id));
  let livree: BatailleLivree | null = null;
  for (const e of entrees) {
    if (e.sorte !== 'tour' || e.ailleurs || e.fait.genre !== 'issue' || !e.fait.vainqueurs || (e.fait.vaincus && !des(e.fait.vaincus))) continue;
    const { fait } = e, rencontre = s.faitsDuTour.find(({ rang }) => rang === fait.origine)?.fait;
    if (rencontre?.genre === 'rencontre' && rencontre.camps.some(des)) livree = { lieu: 'lieu' in fait ? fait.lieu.nom : t('ecran.moment.enRoute'), victoire: des(fait.vainqueurs) };
  }
  return livree;
}

/** Les moments de la semaine `entrees` de la bande du groupe dans l'état `s`, les deuils d'abord, les prises à la fin. PUR. */
export function momentsDeLaSemaine(s: Partie, { entrees }: Pick<SemaineVecue, 'entrees'>): MomentDeLaSemaine[] {
  const lues = entrees.filter((e) => !e.ailleurs && seLitAuSiege(e, s)), nous = nousDeLaSemaine(s);
  const vivants = membresDeLaCompagnieDuGroupe(s).filter((h) => !h.dead).map((h) => h.id);
  const tours = lues.filter((e): e is Tour => e.sorte === 'tour');
  const morts = [...new Map(tours.flatMap(({ fait: f }) => (f.genre === 'mort' && f.compagnie.id === s.compagnieDuGroupe ? [[f.heros.id, f] as const] : [])))];
  const mutations = new Map<string, { nom: string; dits: string[] }>();
  for (const e of lues) {
    if (e.sorte !== 'fait' || e.fait.genre !== 'mutation' || e.fait.valeur <= 0 || !vivants.includes(e.fait.cible)) continue;
    const { cible } = e.fait;
    mutations.set(cible, { nom: e.nom, dits: [...mutations.get(cible)?.dits ?? [], redigerLEntree(e)!] });
  }
  // Un quartier pris et repris dans la semaine ne se dit que d'où il en est.
  const prises = [...new Map(tours.flatMap((e) => (e.fait.genre === 'prise' ? [[e.fait.lieu.id, { f: e.fait }] as const] : []))).values()];
  return [
    ...(morts.length ? [{ genre: 'mort' as const, titre: morts.length > 1 ? t('ecran.moment.morts', { n: morts.length }) : t('ecran.moment.mort', { noms: morts[0][1].heros.nom }), dits: [...morts.flatMap(([, { heros, cause }]) => (cause ? [t('ecran.moment.mort.cause', { nom: heros.nom, cause: t(`tour.mort.${cause}`) })] : morts.length > 1 ? [heros.nom] : [])), t(vivants.length ? 'ecran.moment.mort.reste' : 'ecran.moment.mort.personne', { n: vivants.length, s: pluriel(vivants.length) })], membres: vivants, gisants: morts.map(([id]) => id) }] : []),
    ...[...mutations].map(([id, { nom, dits }]) => ({ genre: 'mutation' as const, titre: t('ecran.moment.mutation', { nom }), dits, membres: [id] })),
    ...prises.flatMap(({ f }): MomentDeLaSemaine[] => {
      const lieu = campEnVue(s)?.lieux.find((l) => l.id === f.lieu.id), cat = catalogueDu(s);
      if (!nous.has(f.tenant.id)) return f.ancien && nous.has(f.ancien.id) ? [{ genre: 'perte', titre: t('ecran.moment.perte', { lieu: f.lieu.nom }), dits: [], 
        listes: [{ lignes: [{ icone: ecuDe(compagnieParId(s, f.tenant.id)?.faction ?? f.tenant.id, cat), nom: t('ecran.cite.tenu', { faction: enPhrase(f.tenant.nom) }) }] },
          ...(lieu && !lieu.sien ? [{ titre: t('ecran.moment.perte.perdu'), lignes: valeurDuLieu(lieu, cat).gains }] : [])], membres: [] }] : [];
      const passer = lieu?.ouvertures.some((o) => o.qui !== null) ? lieu.passer : null;
      return [{ genre: 'prise', titre: t('ecran.moment.prise', { lieu: f.lieu.nom }), dits: [], ...(lieu ? { listes: [{ lignes: Object.values(valeurDuLieu(lieu, cat)).flat() }] } : {}), membres: vivants, ...(passer?.refus === null ? { entrer: jeuDe(passer) } : {}) }];
    }),
  ];
}
