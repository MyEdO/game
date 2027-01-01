/** Garder, reprendre et importer : ce que la page écrit dans Mes personnages et au stockage du navigateur. */
import type { LieuDAtelier } from '../../../hotes/pions/pageDAtelier';
import { enListe } from '../../../src/lib/enListe';
import { pluriel } from '../../../src/i18n';
import type { CreatorDraft } from '../../../src/noyau';
import { memeJsonCanonique } from '../../../src/lib/jsonCanonique.mjs';
import { numerote } from '../../../src/lib/numerote';
import {
  aidesDeCreation,
  aLIdentifiant,
  auNomFixe,
  diviniteDuSuivi,
  etapeFermee,
  faconPJ,
  fauteLisible,
  fautesDuPersonnage,
  libelleDe,
  nomme,
  nomTire,
  personnageDuProfil,
  varie,
  selonLeBrouillon,
  type BrouillonSuivi,
  type SceneEntity,
} from '../atelier';
import { suiviALaDivinite } from '../magie';
import { DESCRIPTIONS_D_OFFICE } from '../../../src/hote/ficheDePnj';
import { cleDAide } from '../listes';
import {
  CADENAS,
  garderMesPnj,
  identiteDuBrouillon,
  lireLeDocument,
  texteDeMesPnj,
  type PnjGarde,
  type Lecture,
  REFUS_DE_LA_VERSION_1,
} from '../mesPnj';
import { reunir } from '../reunion';
import { type Atelier, rangOuvert, ouvrir, nomDe, brouillonSuivi, aUnIdLibre, pris, suiviNeuf, diviniteGardee } from './tenue';

/** Le personnage ouvert suit ce que Mes personnages en garde. MyEdO/game#7794, MyEdO/game#7796 */
function suivreLeGarde(e: Atelier): void {
  const garde = e.mes[rangOuvert(e)];
  if (garde && !memeJsonCanonique(garde, aGarder(e))) ouvrir(e, garde);
}

/** Reprend ce qu'un autre onglet a gardé depuis (`reunir`) ; vrai s'il y en avait. Le personnage gardé qui est ouvert
 *  suit ; la sélection se défait. MyEdO/game#7794 */
export function reprendre(e: Atelier): boolean {
  const texte = texteDeMesPnj();
  if (texte === null || texte === e.vu) return false;
  const autre = lireLeDocument(texte);
  if ('erreur' in autre) return false;
  const base = e.vu === null ? undefined : lireLeDocument(e.vu);
  const { pnj, rencontres } = reunir({ pnj: e.mes, rencontres: e.rencontres }, autre, base && 'erreur' in base ? undefined : base);
  Object.assign(e, { mes: pnj.liste, rencontres: rencontres.liste, choisis: undefined });
  e.vu = texte;
  e.ecartes = autre.ecartes;
  suivreLeGarde(e);
  e.pageDesRencontres.verifier();
  return true;
}

/** Garde le document : Mes personnages, et les rencontres, réunis à ce qu'un autre onglet a gardé (`reprendre`) ; faux,
 *  dit, si le stockage est indisponible. MyEdO/game#6549 */
export function enregistrer(e: Atelier): boolean {
  reprendre(e);
  suivreLeGarde(e);
  const garde = garderMesPnj(e.mes, e.rencontres, e.ecartes);
  e.vu = texteDeMesPnj();
  if (garde) return true;
  e.message = 'Le stockage du navigateur est indisponible : exportez vos PNJ pour les garder.';
  return false;
}

/** Garde `pnj` dans Mes personnages, chacun remplaçant le gardé de même id ; faux, dit, si l'un d'eux est fautif. */
function garder(e: Atelier, pnj: readonly PnjGarde[]): boolean {
  const fautif = pnj.find((p) => fautesDuPersonnage(p.entite).length);
  if (fautif) {
    e.message = `${nomDe(fautif.entite)} n’est pas gardé : ${fautesDuPersonnage(fautif.entite).map(fauteLisible).join(' ; ')}`;
    return false;
  }
  for (const p of pnj) {
    const i = e.mes.findIndex((m) => m.entite.id === p.entite.id);
    if (i < 0) e.mes.push(p);
    else e.mes[i] = p;
  }
  enregistrer(e);
  return true;
}

/** L'enveloppe du PNJ courant. */
export const courant = (e: Atelier): PnjGarde => ({
  entite: e.ent, ...(e.notes ? { notes: e.notes } : {}),
  ...(e.sousTitre ? { sousTitre: e.sousTitre } : {}), ...(e.apparence ? { apparence: e.apparence } : {}), ...(e.description ? { description: e.description } : {}),
  ...(e.apparenceDansLEncadre ? { apparenceDansLEncadre: true } : {}), ...(e.notesDansLEncadre ? { notesDansLEncadre: true } : {}),
  ...(e.bourseDansLEncadre ? { bourseDansLEncadre: true } : {}),
  ...(e.descriptions === DESCRIPTIONS_D_OFFICE ? {} : { descriptions: e.descriptions }), ...(e.cadenas ? { cadenas: CADENAS.filter((k) => e.cadenas!.has(k)) } : {}),
  ...brouillonSuivi(e),
});

/** Le PNJ courant tel que Mes personnages le garde : nommé, sans cadenas. */
const aGarder = (e: Atelier): PnjGarde => {
  const { cadenas: _c, ...p } = courant(e);
  return { ...p, entite: auNomFixe(e.ent) };
};

/** Les PNJ choisis dans Mes personnages, dans leur ordre. */
export const selection = (e: Atelier): PnjGarde[] => [...e.choisis ?? []].sort((a, b) => a - b).map((i) => e.mes[i]);

/** Garde le personnage neuf qu'un autre remplace, s'il a changé depuis sa naissance (`e.ne`), et le dit. MyEdO/game#7794 */
export function garderLeRemplace(e: Atelier): void {
  if (!e.ouvert || rangOuvert(e) >= 0) return;
  const p = aGarder(e);
  const { cadenas: _c, ...ne } = e.ne!;
  if (!memeJsonCanonique({ ...ne, entite: aLIdentifiant(auNomFixe(ne.entite), e.ent.id) }, p) && garder(e, [p])) e.message = `La fiche que vous aviez modifiée est gardée dans Mes personnages : ${nomDe(p.entite)}.`;
}

/** Un PNJ neuf, d'id libre, à la place du personnage ouvert (`garderLeRemplace`) : la saisie vidée, ses descriptions gardées, au premier profil du bestiaire. */
export function nouveau(e: Atelier): void {
  garderLeRemplace(e);
  Object.assign(e, { mode: 'profil', profil: e.premier, ignorer: false, notes: '', sousTitre: '', apparence: '', description: '', apparenceDansLEncadre: false, notesDansLEncadre: false, bourseDansLEncadre: false, ouvert: true, cadenas: undefined, aides: undefined, aSpecialiser: undefined, aide: cleDAide(aidesDeCreation()[0]), niveauDAide: 1 });
  e.ent = personnageDuProfil(e.premier, e.ent.id);
  aUnIdLibre(e);
}

/** Le brouillon `rendu` d'une création engagée, au PNJ courant : neuf (`nouveau`), ou repris du brouillon `avant` que
 *  sa fiche suivait (`selonLeBrouillon`) ; sa divinité, celle de son Talent de carrière, sinon celle qu'il tenait
 *  (`suiviALaDivinite`) ; il est gardé (`garderLeCourant`), et sa fiche refaite et chaque carrière
 *  retirée (`etapeFermee`) se disent. Une fiche refusée se dit et n'écrit rien.
 *  MyEdO/game#7427 */
export function garderLaCreation(e: Atelier, rendu: CreatorDraft, avant: BrouillonSuivi | undefined): void {
  e.message = '';
  let ent: SceneEntity;
  let apres: BrouillonSuivi;
  try {
    apres = suiviALaDivinite(rendu, diviniteDuSuivi({ brouillon: rendu, divinite: avant && diviniteDuSuivi(avant) }));
    ent = avant ? selonLeBrouillon(e.ent, avant, apres) : faconPJ(personnageDuProfil(e.premier), apres, { [rendu.careerId]: 1 });
  } catch {
    e.message = 'Fiche refusée : ces choix ne font pas un personnage complet.';
    return;
  }
  const neuves = avant ? [avant.brouillon.speciesId !== rendu.speciesId && 'sa nouvelle espèce', avant.brouillon.careerId !== rendu.careerId && 'sa nouvelle carrière'].filter((x) => x) : [];
  const [, ...suivantes] = Object.entries(avant ? e.ent.heros!.carrieres : {});
  const gardees = ent.heros!.carrieres;
  const dits = [
    ...(neuves.length ? [`Sa fiche est refaite pour ${neuves.join(' et ')}.`] : []),
    ...suivantes.filter(([id]) => !(id in gardees)).map(([id, niveau]) => `${libelleDe('careers', id)} retirée : ${etapeFermee(rendu.speciesId, { ...gardees, [id]: niveau })!.raison}.`),
  ];
  if (!avant) nouveau(e);
  const { entite: { id }, brouillon: _b, divinite: _d, ...enveloppe } = courant(e);
  ouvrir(e, { ...identiteDuBrouillon(aLIdentifiant(ent, id), enveloppe, avant?.brouillon, apres.brouillon), ...apres });
  garderLeCourant(e);
  e.message = [e.message, ...dits].join(' ');
}

/** Garde le PNJ courant dans Mes personnages, à la place du gardé de même id ; ses cadenas s'en vont. */
export function garderLeCourant(e: Atelier): void {
  if (!garder(e, [aGarder(e)])) return;
  e.cadenas = undefined;
  e.message ||= `${nomDe(e.ent)} est gardé.`;
}

/** Enregistre le personnage ouvert, s'il est gardé et a changé ; fautif, le document garde sa dernière version admise,
 *  et c'est dit. */
export function enregistrerLesReglages(e: Atelier): void {
  const rang = rangOuvert(e);
  if (rang < 0) return;
  const p = aGarder(e);
  if (memeJsonCanonique(p, e.mes[rang])) return;
  const fautes = fautesDuPersonnage(p.entite);
  if (fautes.length) {
    e.message = [e.message, `Réglage non enregistré : ${fautes.map(fauteLisible).join(' ; ')}`].filter(Boolean).join(' ');
    return;
  }
  e.mes[rang] = p;
  enregistrer(e);
}

/** Les personnages gardés que vise un geste (« Supprimer », « Ajouter à une rencontre ») : les choisis, ou celui qui est ouvert. */
export const vises = (e: Atelier, choisies: boolean): PnjGarde[] => (choisies ? selection(e) : e.mes.slice(rangOuvert(e), rangOuvert(e) + 1));

/** Garde la troupe du PNJ courant (`e.troupe`) : son Nombre de PNJ d'ids libres, chacun son
 *  nom tiré par le noyau (`nomTire`) si « Noms différents », sinon, ou si chaque tirage est déjà gardé, le
 *  nom du PNJ numéroté (`numerote`), varié si « Profils variés » : son profil (`varie`), ou, créé façon PJ, sa fiche
 *  tirée d'un brouillon neuf sur sa graine (`suiviNeuf`) et portée à son parcours (`faconPJ`) ; elle est choisie dans Mes personnages.
 *  MyEdO/game#5817, MyEdO/game#6606 */
export function garderLaTroupe(e: Atelier): void {
  const { nombre, nomsDifferents, varies } = e.troupe;
  const base = auNomFixe(e.ent);
  const ids: string[] = [];
  const deja = pris(e);
  for (let k = 1; ids.length < nombre; k++) if (!deja.has(`${e.ent.id}-${k}`)) ids.push(`${e.ent.id}-${k}`);
  const noms = new Set(e.mes.map((p) => nomDe(p.entite)));
  const { brouillon: _b, divinite: _d, cadenas: _c, ...enveloppe } = courant(e);
  const troupe = ids.map((id): PnjGarde => {
    const graine = e.tirerUneGraine();
    const premiere = base.heros && Object.keys(base.heros.carrieres)[0];
    const suivi = varies && base.heros ? suiviNeuf(e, base.heros.species.id, premiere!, graine, diviniteGardee(e, premiere, true)) : undefined;
    const ent = suivi ? faconPJ(aLIdentifiant(base, id), suivi, base.heros!.carrieres)
      : varies ? varie(aLIdentifiant(base, id), true, graine) : aLIdentifiant(base, id);
    let nom = nomsDifferents ? nomTire(ent, graine) : undefined;
    for (let essai = 1; nom !== undefined && essai < 10 && noms.has(nom); essai++) nom = nomTire(ent, graine + essai);
    if (nom === undefined || noms.has(nom)) nom = numerote(nomDe(base), noms);
    noms.add(nom);
    return { ...enveloppe, entite: nomme(ent, nom), ...(suivi ?? brouillonSuivi(e)) };
  });
  if (!garder(e, troupe)) return;
  e.choisis = new Set(troupe.map((p) => e.mes.findIndex((m) => m.entite.id === p.entite.id)));
  e.message ||= `Troupe de ${nombre} gardée.`;
}

/** Fait entrer les personnages et les rencontres lus (`reunir`) ; dit combien sont entrés, au participe `fait`, combien
 *  y étaient, ce que la lecture dit, puis chaque homonyme. Le personnage ouvert, neuf, cède son id. Des rencontres seules
 *  mènent à Rencontres, la seule entrée ouverte. MyEdO/game#7794 */
function garderLaLecture(e: Atelier, lu: Lecture, fait: 'importé' | 'converti'): LieuDAtelier | undefined {
  e.message = '';
  const { pnj, rencontres } = reunir({ pnj: e.mes, rencontres: e.rencontres }, lu);
  const [p, r] = [pnj.entres.length, rencontres.entres.length];
  const la = lu.pnj.length + lu.rencontres.length - p - r;
  const neuf = rangOuvert(e) < 0;
  e.mes = pnj.liste;
  e.rencontres = rencontres.liste;
  enregistrer(e);
  if (r && !p) e.pageDesRencontres.ouvrir(r === 1 ? rencontres.entres[0].element.nom : undefined);
  const compte = enListe([...(p ? [`${p} personnage${pluriel(p)}`] : []), ...(r ? [`${r} rencontre${pluriel(r)}`] : [])]);
  e.message = [
    e.message, compte ? `${compte} ${fait}${p ? '' : 'e'}${pluriel(p + r)}.` : `Rien n’est ${fait}.`,
    la ? `${la} y ${la > 1 ? 'étaient' : 'était'} déjà.` : '', ...lu.refus,
    ...rencontres.entres.filter((x) => x.element.nom !== x.de).map((x) => `Rencontre « ${x.de} » : ce nom est pris, elle entre sous « ${x.element.nom} ».`),
  ].filter(Boolean).join('\n');
  if (neuf && rangOuvert(e) >= 0) aUnIdLibre(e);
  return p ? 'personnages' : r ? 'rencontres' : undefined;
}

/** Garde ce que `lu` a lu (`garderLaLecture`), ou dit l'erreur qui le refuse. */
function garderOuDire(e: Atelier, lu: Lecture | { erreur: string }, fait: 'importé' | 'converti'): LieuDAtelier | undefined {
  if (!('erreur' in lu)) return garderLaLecture(e, lu, fait);
  e.message = lu.erreur;
  return undefined;
}

/** Garde ce que tient un export ; celui de l'ancien atelier se convertit. */
export async function importer(e: Atelier, texte: string): Promise<LieuDAtelier | undefined> {
  const lu = lireLeDocument(texte);
  if (!('erreur' in lu) || lu.erreur !== REFUS_DE_LA_VERSION_1) return garderOuDire(e, lu, 'importé');
  const { convertirLExportV1 } = await import('../conversion-v1');
  return garderOuDire(e, convertirLExportV1(texte, pris(e)), 'converti');
}
