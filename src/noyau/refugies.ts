/**
 * LES RÉFUGIÉS (MyEdO/game#7713) : les habitants qu'un pays en guerre chasse de chez eux, comptés dans la milice du lieu qui les abrite, par lieu
 * d'origine (`EtatDesPostes.refugies`) ; ils rentrent quand leur pays se relève. EERC 100 l.73 ; EERC 107 l.19-27
 */
import type { EtatDesPostes, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import { regle } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { apresLesPertes, auxPostes, communs, manquantsEntre, nombreDHommes, reunis } from '../engine/effectifs';
import { minutesParSemaine } from '../engine/clock';
import { ennemies, relationsDe } from '../engine/factions';
import { ecrireAuLieu, estEnferme } from './etatsDesLieux';
import { ecrireLEffectif, factionDuTenant, hommesDuLieuEntier } from './garde';
import { constaterAuLieu } from './humeurDesLieux';
import { paysDuLieu } from './paysDuLieu';
import { lieuxParDistance } from './mesureDesRoutes';
import { designeLeLieu, placeById } from './worldMap';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Les réfugiés que le lieu `lieu` abrite, par lieu d'origine : ceux de son registre, au plus ce que sa milice compte encore de leur profil. PUR. */
export function refugiesDuLieu(s: Pick<Jeu, 'worldMap' | 'postesDesLieux'>, lieu: IdDeLieu): [IdDeLieu, EffectifDuLieu][] {
  const registre = s.postesDesLieux[lieu]?.refugies?.origines;
  if (!registre) return [];
  let restent = auxPostes(hommesDuLieuEntier(s, lieu) ?? {}, ['milice']);
  return (s.worldMap?.places ?? []).flatMap(({ id: origine }): [IdDeLieu, EffectifDuLieu][] => {
    const presents = communs(registre[origine] ?? {}, restent);
    restent = manquantsEntre(restent, presents);
    return nombreDHommes(presents) > 0 ? [[origine, presents]] : [];
  });
}

/** Le nombre des réfugiés que le lieu `lieu` abrite. PUR. */
export const nombreDeRefugies = (s: Pick<Jeu, 'worldMap' | 'postesDesLieux'>, lieu: IdDeLieu): number =>
  refugiesDuLieu(s, lieu).reduce((n, [, hommes]) => n + nombreDHommes(hommes), 0);

/** Les réfugiés engorgent-ils le lieu `lieu` (`refugies-engorgement-pct`). PUR. EERC 107 l.21 */
export function estEngorge(s: Pick<Jeu, 'worldMap' | 'postesDesLieux'> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): boolean {
  const refugies = nombreDeRefugies(s, lieu);
  return refugies > 0 && refugies >= (regle('refugies-engorgement-pct', catalogueDu(s)) / 100) * (nombreDHommes(hommesDuLieuEntier(s, lieu)) - refugies);
}

/** Écrit au lieu `lieu` ses réfugiés par `f` ; vides et sans renvoi, il n'en tient plus. */
const ecrireLesRefugies = (get: Get, set: Set, lieu: IdDeLieu, f: (r: NonNullable<EtatDesPostes['refugies']>) => NonNullable<EtatDesPostes['refugies']>): void =>
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (tenu) => {
    const { refugies, ...e }: EtatDesPostes = tenu ?? {};
    const { origines, ...reste } = f(refugies ?? { origines: {} });
    const apres = { ...reste, origines: Object.fromEntries(Object.entries(origines).filter(([, hommes]) => nombreDHommes(hommes) > 0)) };
    return Object.keys(apres.origines).length || apres.renvoi !== undefined ? { ...e, refugies: apres } : e;
  });

/** Le lieu `lieu` ferme ses portes aux réfugiés pour une semaine : ceux qu'il abrite partent au plus proche qui les accueille (`suivreLesRefugies`). EERC 107 l.27 */
export const renvoyerLesRefugies = (get: Get, set: Set, lieu: IdDeLieu): void =>
  ecrireLesRefugies(get, set, lieu, (r) => ({ ...r, renvoi: get().gameTime }));

/** Le lieu `lieu` a-t-il renvoyé des réfugiés depuis moins d'une semaine. PUR. */
const portesFermees = (s: EnJeu, lieu: IdDeLieu): boolean => {
  const renvoi = s.postesDesLieux[lieu]?.refugies?.renvoi;
  return renvoi !== undefined && s.gameTime < renvoi + minutesParSemaine(catalogueDu(s));
};

/** Les tenants des lieux `a` et `b` sont-ils ennemis. PUR. */
const tenantsEnnemis = (s: EnJeu, a: IdDeLieu, b: IdDeLieu): boolean => {
  const [deA, deB] = [factionDuTenant(s, a), factionDuTenant(s, b)];
  return deA !== undefined && deB !== undefined && ennemies(relationsDe(s), { faction: deA }, { faction: deB });
};

/** Le lieu `hote` accueille-t-il ceux du lieu `origine` : sa milice est comptée, tous ses habitants y vivent (`paysDuLieu`), nul siège ne l'enferme, ses portes sont ouvertes
 *  (`portesFermees`), et son tenant n'est pas ennemi du leur. PUR. Valeur maison. EER 068 l.11 */
const accueille = (s: EnJeu, hote: IdDeLieu, origine: IdDeLieu): boolean =>
  hote !== origine && placeById(s.worldMap!, hote)?.effectif?.milice !== undefined && paysDuLieu(s, hote).habitants === 100
  && !estEnferme(s, hote) && !portesFermees(s, hote) && !tenantsEnnemis(s, hote, origine);

/** Combien des habitants du lieu `origine`, dont `partis` sont réfugiés ailleurs, ont encore à fuir ; négatif : tant peuvent rentrer. PUR. */
function encoreAFuir(s: EnJeu, origine: IdDeLieu, partis: number): number {
  const siens = nombreDHommes(hommesDuLieuEntier(s, origine), 'milice') - nombreDeRefugies(s, origine);
  return Math.floor(((siens + partis) * (100 - paysDuLieu(s, origine).habitants)) / 100) - partis;
}

/** `nombre` habitants du lieu `origine`, au plus ceux de `hommes` que la milice du lieu `de` a sous la main, passent de `de` à `vers` ; fait `refugies` au journal du tour. */
function passer(get: Get, set: Set, origine: IdDeLieu, hommes: EffectifDuLieu, nombre: number, de: IdDeLieu, vers: IdDeLieu): void {
  const presents = communs(hommes, placeById(get().worldMap!, de)!.effectif);
  const partent = manquantsEntre(presents, apresLesPertes(presents, nombre));
  const n = nombreDHommes(partent);
  if (n === 0) return;
  ecrireLEffectif(get, set, de, (e) => manquantsEntre(e, partent));
  ecrireLEffectif(get, set, vers, (e) => reunis(e, partent));
  if (vers !== origine) ecrireLesRefugies(get, set, vers, (r) => ({ ...r, origines: { ...r.origines, [origine]: reunis(r.origines[origine] ?? {}, partent) } }));
  if (de !== origine) ecrireLesRefugies(get, set, de, (r) => ({ ...r, origines: { ...r.origines, [origine]: manquantsEntre(r.origines[origine] ?? {}, partent) } }));
  const s = get();
  s.ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'refugies', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, origine), depuis: designeLeLieu(s.worldMap, de), vers: designeLeLieu(s.worldMap, vers), hommes: n,
  } });
}

/** À la clôture d'un tour : le registre de chaque lieu se borne à sa milice (`refugiesDuLieu`) ; ceux qu'il abrite rentrent quand leur pays se relève, sauf chez un ennemi, ou partent plus loin
 *  s'il ne les accueille plus (`accueille`) ; puis ses propres habitants chassés gagnent le plus proche qui les accueille par les routes, et restent sans lui. Nul n'entre ni ne sort
 *  d'un lieu enfermé. Un lieu engorgé (`estEngorge`) s'en ressent (constat `refugies`). Valeur maison. EERC 100 l.73 ; EERC 107 l.19-27 ; EER 068 l.11 */
export function suivreLesRefugies(get: Get, set: Set): void {
  const lieux = (get().worldMap?.places ?? []).filter((p) => p.effectif?.milice !== undefined).map((p) => p.id);
  for (const lieu of lieux) {
    const { refugies } = get().postesDesLieux[lieu] ?? {};
    if (!refugies) continue;
    const origines = Object.fromEntries(refugiesDuLieu(get(), lieu));
    ecrireLesRefugies(get, set, lieu, () => ({ origines, ...(portesFermees(get(), lieu) ? { renvoi: refugies.renvoi! } : {}) }));
  }
  const partisDe = (origine: IdDeLieu) => lieux.reduce((n, l) => n + nombreDHommes(refugiesDuLieu(get(), l).find(([o]) => o === origine)?.[1]), 0);
  const hoteDe = (origine: IdDeLieu, depuis: IdDeLieu) => lieuxParDistance(get().worldMap!, depuis).find((l) => l !== depuis && accueille(get(), l, origine));
  for (const lieu of lieux) {
    if (estEnferme(get(), lieu)) continue;
    for (const [origine, hommes] of refugiesDuLieu(get(), lieu)) {
      const rentrent = -encoreAFuir(get(), origine, partisDe(origine));
      if (rentrent > 0 && !estEnferme(get(), origine) && !tenantsEnnemis(get(), lieu, origine)) passer(get, set, origine, hommes, rentrent, lieu, origine);
      const restent = refugiesDuLieu(get(), lieu).find(([o]) => o === origine)?.[1];
      const ailleurs = restent && !accueille(get(), lieu, origine) ? hoteDe(origine, lieu) : undefined;
      if (ailleurs !== undefined) passer(get, set, origine, restent!, nombreDHommes(restent), lieu, ailleurs);
    }
    const fuient = encoreAFuir(get(), lieu, partisDe(lieu));
    const hote = fuient > 0 ? hoteDe(lieu, lieu) : undefined;
    if (hote !== undefined) {
      const siens = refugiesDuLieu(get(), lieu).reduce((e, [, abrites]) => manquantsEntre(e, communs(abrites, e)), auxPostes(placeById(get().worldMap!, lieu)!.effectif!, ['milice']));
      passer(get, set, lieu, siens, fuient, lieu, hote);
    }
  }
  for (const lieu of lieux) if (estEngorge(get(), lieu)) constaterAuLieu(get, set, lieu, 'refugies');
}
