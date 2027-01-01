/**
 * À QUI LE GROUPE PARLE POUR TRAITER (MyEdO/game#7712 ; MyEdO/game#7708) : le chef d'une compagnie de l'ordinateur répond pour sa faction, et reçoit la
 * reddition de la place qu'il assiège ; le capitaine d'une garnison répond de sa place, et pour la faction qui la tient ; l'envoyé d'une faction que nul des siens
 * ne représente ici attend la réponse à ce qu'elle propose, ou vient chercher son dû. PUR. LDB 54 l.84-86 ; EERC 102 l.45
 */
import type { Compagnie, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { GesteDuService } from './lieuEnVue';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant } from '../engine/types';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDAccord } from './designations';
import { collectionDuCatalogue, entreeDe, regleActive } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { favorLevelSchema } from '../data/schemas/grammaire/valeurs/recolte';
import type { NomDeDonnee } from '../i18n/playerText';
import { drQuIlFaut, rangDansLAccord, valeursDesAccords } from '../engine/accords';
import { minutesParSemaine } from '../engine/clock';
import { argentEnMots } from '../engine/money';
import { peutTenter } from '../engine/skills';
import { cibleDuTesteur } from '../engine/porteeDUnTest';
import { drDesCentDes } from '../engine/probabilitesDeTest';
import { nombreDHommes, troupesDe } from '../engine/effectifs';
import { testDeRegle } from '../engine/reglesChiffrees';
import { CONDITIONS_DE_REDDITION, type ConditionDeReddition } from '../engine/siegeDUnePlace';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import {
  accordEntre,
  deLaCompagnie,
  deLaFaction,
  dotDe,
  enjeuxDe,
  fiefARemettre,
  GESTES_ENVERS_UNE_FACTION,
  hommesDuDu,
  hommesEnNombre,
  montantDuDu,
  nomsDesPrises,
  prixDuPresent,
  propositionDe,
  propositionRecue,
  propositionRefusee,
  refusDeProposerUnAccord,
  refusEnversLaFaction,
  type GesteEnversUneFaction,
  type Proposition,
} from './accords';
import type { IdDeLieu } from '../lib/idDeLieu';
import { prixDuChef, refusDeTraiter } from './chefs';
import { compagnieParId, estDUnJoueur, membresDebout } from './compagnies';
import { chancesDuCommandement, chancesDuDefi, designePourSuccesseur, refusEnversUneFranche, type GesteEnversUneFranche } from './compagniesFranches';
import { delaisDuContrat, estLibre, licencePour, prixDeLEngagement, REGLE_DES_FRANCHES } from './franches';
import { capitaine, factionDuTenant, gardeDuLieu } from './garde';
import { spawnEnemy } from './monde/spawn';
import { nomDuLieu } from './worldMap';
import { aUnComplice, seRenseigne } from './renseignement';
import { commandantDeLaGarnison, hommesDeLaPlace, hommesDuCamp, placeAssiegee, REGLE_DU_SIEGE } from './placeAssiegee';
import { previsionDuTour } from './prevision';
import { sourceDeLaGraine } from './rollSeam';
import { assiegeantDuLieu, chancesDeSommer, refusDeRendre, refusDeSommer, yConsent } from './siegesDuTour';
import { semaineDesEpees } from './soldeDesTroupes';
import { ASSAILLIR } from './tourDeCampagne/reglage';
import { refusDOrdonner } from './tourDeCampagne/ordres';
import { leChef } from './viesDesChefs';

type EnJeu = Jeu & CatalogueDeLaPartie;

/** Ce que dit d'abord un porte-parole : un capitaine, la condition à laquelle il se rendrait à qui l'assiège, `null` sans elle ; un envoyé, ce que sa faction fait dire, ou le dû qu'elle attend. */
export type ParoleDeLieu =
  | { de: 'capitaine'; offre: ConditionDeReddition | null }
  | { de: 'envoye'; pour: 'proposition'; parole: NomDeDonnee; faction: NomDeDonnee }
  | { de: 'envoye'; pour: 'du'; faction: NomDeDonnee };

/** Qui parle au groupe sans mener de compagnie : son id, son nom, pour qui il parle, sa fiche, ce qu'il dit et ce qu'on lui répond ; `pressant`, il attend la réponse. */
export interface PorteParole { id: string; nom: string; role: string; heros: Combatant; parole: ParoleDeLieu; pressant: boolean; gestes: GesteDuService[] }

/** Les refus qui disent qu'un geste n'a pas lieu d'être entre ces deux-là, maintenant : il ne se propose pas. */
const SANS_OBJET: ReadonlySet<RaisonDuRefus['motif']> = new Set([
  'regleEteinte', 'compagnieHorsDeLaPartie', 'aucunTour', 'neTraitePas', 'neVeutPasDArgent', 'rienARendre', 'dejaLies', 'dejaDesSiens', 'dejaEnPaix', 'sertUnAutre', 'nulAMarier', 'sansProposition', 'dejaBienVu', 'sansAccord', 'rienADevoir',
  'dejaVerse', 'sansTroupe', 'tientDejaUnLieu', 'neSeDemandePas', 'sansEnnemi', 'sansRefus', 'accordATerme', 'tropFaible', 'mariageIndissoluble', 'nAssiegePas', 'garnisonCommandee', 'neFaitPasDePrisonniers', 'lieuNonCommande', 'placeLibre', 'ordreNonOffert',
  'dejaLouee', 'contratEnCours', 'pasDesSiens', 'capitaineEnPlace', 'sonPropreCamp', 'chefLoyal',
] satisfies RaisonDuRefus['motif'][]);

const siPropose = (g: GesteDuService): GesteDuService[] => (g.refus && SANS_OBJET.has(g.refus.motif) ? [] : [g]);

const natureDe = (s: EnJeu, { nature: { id } }: Pick<Proposition, 'nature'>) => garanti(entreeDe('accords', id, s.catalogue), id, 'nature d’un accord');

const nomDeLAccord = (s: EnJeu, x: Pick<Proposition, 'nature'>): NomDeDonnee => dataLabel(natureDe(s, x).label);

/** Ce que dit celle qui propose `x`, à son rang. */
const paroleDe = (s: EnJeu, x: Pick<Proposition, 'nature' | 'de'>): NomDeDonnee => {
  const { dit } = natureDe(s, x);
  return dataLabel(garanti(x.de === 0 ? dit.premiere : dit.seconde, x.nature.id, 'ce qui se dit d’un accord'));
};

/** Ce qu'engage l'accord `x`, pour la compagnie du groupe : ce qu'il change entre eux, sa durée, le lieu remis, et le dû de qui le doit. */
function termes(s: EnJeu, x: Omit<Proposition, 'de'>): string {
  const { cran, semaines, redevable, loue, fief } = natureDe(s, x);
  const [, seconde] = x.entre;
  const remis = fief && 'faction' in seconde ? fiefARemettre(s, seconde.faction.id) : undefined;
  const doit = rangDansLAccord(x.entre, deLaCompagnie(s.compagnieDuGroupe)) === 0;
  return [
    t(cran === 'allie' ? 'porteParole.allies' : 'porteParole.enPaix'),
    ...(remis === undefined ? [] : [t('porteParole.vousServez', { lieu: nomDuLieu(s.worldMap, remis) })]),
    ...(semaines === undefined ? [] : [t('porteParole.semaines', { n: semaines })]),
    ...(redevable ? [t(loue ? 'porteParole.ellePaie' : doit ? 'porteParole.vousDevez' : 'porteParole.elleDoit', { montant: argentEnMots(montantDuDu(s, x)), n: valeursDesAccords(s.catalogue).echeanceSemaines })] : []),
  ].join(' ');
}

/** Proposer à la faction `faction` chaque accord du catalogue qu'un Test peut emporter (`drQuIlFaut`), à chaque rang où il se dit, avec ses chances ;
 *  un refus commun à tous se dit une fois. */
function propositions(s: EnJeu, faction: Id<'faction'>): GesteDuService[] {
  const groupe = s.compagnieDuGroupe;
  const { skill, difficulty } = testDeRegle('diplomatie', 'negocier', s.catalogue);
  const des = membresDebout(s, groupe).filter((h) => peutTenter(h, { skill }, s.catalogue)).map((h) => drDesCentDes(cibleDuTesteur(h, { skill }, difficulty, s.catalogue), s.catalogue));
  const toutes = collectionDuCatalogue('accords', s.catalogue).flatMap(({ id, dit }) => [...(dit.premiere ? [true] : []), ...(dit.seconde ? [false] : [])].flatMap((doit) => {
    const x = propositionDe(groupe, faction, id, doit);
    const refus = refusDeProposerUnAccord(s, groupe, x);
    if (refus && SANS_OBJET.has(refus.motif)) return [];
    const dr = drQuIlFaut(enjeuxDe(s, x), s.catalogue);
    const chances = Math.max(0, ...des.map((d) => d.filter((obtenu) => obtenu >= dr).length));
    if ((!refus || refus.motif === 'neSeComprennentPas') && chances === 0) return [];
    const dot = dotDe(s, x);
    return [{
      id: ['proposer', id, ...(doit ? [] : ['recu'])].join('/'), libelle: t('porteParole.dire', { parole: paroleDe(s, x) }),
      geste: { verbe: 'proposerUnAccord', args: [groupe, faction, id as IdDAccord, doit] }, refus,
      note: [termes(s, x), ...(dr < 0 ? [t('porteParole.echecDePeu')] : [])].join(' '), ...(dot ? { prix: dot } : {}), test: { skill, difficulty, chances },
    } satisfies GesteDuService];
  }));
  const [premiere] = toutes, refus = premiere?.refus;
  return refus && toutes.every((g) => g.refus?.motif === refus.motif) ? [{ id: 'proposer', libelle: t('porteParole.unAccord'), geste: premiere!.geste, refus }] : toutes;
}

/** Ce que le groupe répond à la faction `faction` : à ce qu'elle propose, sur ce qui les lie, un présent, puis, si elle ne propose rien, chaque accord. */
function gestesEnversLaFaction(s: EnJeu, faction: Id<'faction'>): GesteDuService[] {
  const groupe = s.compagnieDuGroupe;
  const [moi, elle] = [deLaCompagnie(groupe), deLaFaction(faction)];
  const recue = propositionRecue(s, groupe, faction);
  const lie = accordEntre(s, moi, elle);
  const refusee = propositionRefusee(s, groupe, faction);
  const x = recue ?? lie ?? refusee;
  const niveau = refusee && natureDe(s, refusee).faveur;
  const accord = x ? nomDeLAccord(s, x) : '';
  const prixDe: Partial<Record<GesteEnversUneFaction, () => GesteDuService['prix']>> = { present: () => prixDuPresent(s, groupe), ...(lie ? { verserEnArgent: () => montantDuDu(s, lie) } : {}) };
  const gestes = GESTES_ENVERS_UNE_FACTION.filter((g) => (g === 'accepter' || g === 'refuser' ? recue : g === 'promettreUneFaveur' ? refusee : g === 'rendre' || g === 'present' || lie));
  return [
    ...gestes.flatMap((geste): GesteDuService[] => {
      const refus = refusEnversLaFaction(s, groupe, faction, geste);
      const libelle = t(`porteParole.${geste}`, { accord, n: geste === 'verserEnHommes' && lie ? hommesDuDu(s, compagnieParId(s, groupe)!, lie) : 0, faveur: niveau ? libelleDeValeur(favorLevelSchema, niveau) : '' });
      const g: GesteDuService = { id: geste, libelle, geste: { verbe: 'traiterAvecUneFaction', args: [groupe, faction, geste] }, refus };
      if (geste === 'accepter') return [{ ...g, note: termes(s, recue!) }];
      if (geste === 'promettreUneFaveur') return siPropose({ ...g, note: termes(s, refusee!) });
      if (geste === 'rendre') return siPropose({ ...g, note: nomsDesPrises(s, groupe, faction).join(', ') });
      return siPropose(g).map((vu) => {
        const prix = prixDe[geste]?.();
        return { ...vu, ...(prix ? { prix } : {}) };
      });
    }),
    ...(recue ? [] : propositions(s, faction)),
  ];
}

/** Rendre au camp qui l'assiège la place que commande le groupe, à chaque condition. EER 071 l.33 */
const redditions = (s: EnJeu): GesteDuService[] => CONDITIONS_DE_REDDITION.flatMap((condition) => siPropose({
  id: `rendre/${condition}`, libelle: t(`porteParole.rendre.${condition}`), geste: { verbe: 'rendreLaPlace', args: [s.compagnieDuGroupe, condition] }, refus: refusDeRendre(s, s.compagnieDuGroupe, condition),
}));

/** Demander à la garnison du lieu de se rendre, à chaque condition où elle peut céder, sans Test à celle où elle consent, puis donner l'assaut. EERC 102 l.45 ; AA 21 l.261-263 */
function sommations(s: EnJeu, lieu: IdDeLieu): GesteDuService[] {
  const groupe = s.compagnieDuGroupe;
  const { skill, difficulty } = testDeRegle(REGLE_DU_SIEGE.id, 'sommer', s.catalogue);
  return [
    ...CONDITIONS_DE_REDDITION.flatMap((condition) => {
      const refus = refusDeSommer(s, groupe, condition);
      const consent = yConsent(s, lieu, condition);
      const chances = consent ? 100 : chancesDeSommer(s, groupe, lieu, condition);
      return refus || chances > 0 ? siPropose({
        id: `sommer/${condition}`, libelle: t(`porteParole.sommer.${condition}`), geste: { verbe: 'sommerLaPlace', args: [groupe, condition] }, refus,
        note: [t(consent ? 'porteParole.consent' : 'porteParole.siElleCede'), t(`porteParole.vainqueur.${condition}`)].join(' '), ...(consent ? {} : { test: { skill, difficulty, chances } }),
      }) : [];
    }),
    ...(assiegeantDuLieu(s, lieu) === groupe ? siPropose({ id: 'assaillir', libelle: t('porteParole.assaillir'), geste: { verbe: 'ordonner', args: [groupe, ASSAILLIR] }, refus: refusDOrdonner(s, groupe, ASSAILLIR), note: [forcesDuSiege(s, lieu), ...(aUnComplice(s, lieu, [groupe]) ? [t('porteParole.complice')] : [])].join(' ') }) : []),
    ...(assiegeantDuLieu(s, lieu) === groupe && seRenseigne(s) && !aUnComplice(s, lieu, [groupe]) ? siPropose({ id: 'infiltrer', libelle: t('porteParole.infiltrer'), geste: { verbe: 'ordonner', args: [groupe, { verbe: 'infiltrer', lieu }] }, refus: refusDOrdonner(s, groupe, { verbe: 'infiltrer', lieu }), note: t('porteParole.infiltrer.note') }) : []),
  ];
}

/** Ce que lit d'avance le camp du groupe, devant la place `lieu`, de l'assaut : les hommes de chacun, puis sa prévision (`previsionDuTour`). */
function forcesDuSiege(s: EnJeu, lieu: IdDeLieu): string {
  const p = garanti(placeAssiegee(s, lieu), lieu, 'place assiégée');
  const siens = garanti(p.camps.find((camp) => camp.some((c) => c.id === s.compagnieDuGroupe)), s.compagnieDuGroupe, 'camp du groupe');
  return `${t('porteParole.aLaCloture', { siens: hommesDuCamp(s, siens), autres: hommesDeLaPlace(s, p) })} ${previsionDuTour(s, { lieu: { lieu } }, siens, [...p.defenseurs, p.garde])}`;
}

/** Celles des compagnies du lieu où se tient le groupe qui parlent pour leur faction : la première de chacune que mène l'ordinateur, hors des compagnies franches. */
function chefsDeFaction(s: EnJeu, lieu: IdDeLieu): Compagnie[] {
  const siennes = s.compagnies.filter((c) => c.position?.lieu === lieu && !estDUnJoueur(c) && !c.franche && c.faction !== undefined && leChef(s, { compagnie: c.id }));
  return siennes.filter((c, i) => siennes.findIndex((d) => d.faction === c.faction) === i);
}

/** Louer la compagnie franche `c`, la garder, l'enlever à qui la paie, ou, à son service, en prendre la tête. AA 19 l.11, AA 21 l.5 ; AU2 55 l.83 */
function gestesEnversUneFranche(s: EnJeu, c: Compagnie): GesteDuService[] {
  const groupe = s.compagnieDuGroupe;
  const solde = argentEnMots(semaineDesEpees(s, c.id));
  const hommes = nombreDHommes(c.effectif) + membresDebout(s, c.id).length - 1;
  const dire = (cle: 'engager' | 'prolonger' | 'debaucher' | 'defier' | 'succeder') => t('porteParole.dire', { parole: t(`porteParole.franche.${cle}`) });
  const envers = (geste: GesteEnversUneFranche): Pick<GesteDuService, 'id' | 'geste' | 'refus'> =>
    ({ id: geste, geste: { verbe: 'traiterAvecUneFranche', args: [groupe, c.id, geste] }, refus: refusEnversUneFranche(s, groupe, c.id, geste) });
  const { contratSemaines: n } = delaisDuContrat(s.catalogue);
  const suivent = t('porteParole.franche.vousSuivent', { hommes, n });
  const libre = estLibre(c);
  const licence = libre && licencePour(s, c, { compagnie: groupe }) === 'payante';
  const engager: GesteDuService = {
    ...envers('engager'), libelle: dire(libre ? 'engager' : 'prolonger'), prix: prixDeLEngagement(s, groupe, c),
    note: [libre ? suivent : t('porteParole.franche.restent', { n }), t(licence ? 'porteParole.franche.avanceEtLicence' : 'porteParole.franche.avance', { solde })].join(' '),
  };
  const debaucher: GesteDuService[] = leChef(s, { compagnie: c.id }) ? [{
    id: 'debaucher', libelle: dire('debaucher'), geste: { verbe: 'traiterAvecLeChef', args: [groupe, c.id, 'debaucher'] }, refus: refusDeTraiter(s, groupe, c.id, 'debaucher'),
    prix: prixDuChef(s, { compagnie: c.id }), note: [suivent, t('porteParole.franche.ensuite', { solde })].join(' '),
  }] : [];
  const succeder = envers('succeder');
  const defier = envers('defier');
  const designe = designePourSuccesseur(s, c, groupe);
  return [
    ...[engager, ...debaucher].flatMap(siPropose),
    ...siPropose({ ...succeder, libelle: dire('succeder'), ...(designe ? { note: t('porteParole.franche.designe') }
      : { note: t('porteParole.franche.enjeuDeLaSuite'), ...(succeder.refus ? {} : { test: { ...testDeRegle(REGLE_DES_FRANCHES.id, 'commander', s.catalogue), chances: chancesDuCommandement(s, c.id) } }) }) }),
    ...siPropose({ ...defier, libelle: dire('defier'), note: t('porteParole.franche.enjeuDuDefi'), ...(defier.refus ? {} : { test: { ...testDeRegle(REGLE_DES_FRANCHES.id, 'defier', s.catalogue), chances: chancesDuDefi(s, c.id) } }) }),
  ];
}

/** Ce que le groupe traite avec le chef de la compagnie `c` du lieu où il se tient : pour sa faction, du siège qu'elle y mène, et de sa compagnie quand elle se loue. */
export function gestesEnversLeChef(s: EnJeu, c: Compagnie): GesteDuService[] {
  const lieu = compagnieParId(s, s.compagnieDuGroupe)?.position?.lieu;
  if (lieu === undefined || c.position?.lieu !== lieu) return [];
  return [
    ...(assiegeantDuLieu(s, lieu) === c.id ? redditions(s) : []),
    ...(chefsDeFaction(s, lieu).includes(c) ? gestesEnversLaFaction(s, c.faction!) : []),
    ...(c.franche ? gestesEnversUneFranche(s, c) : []),
  ];
}

/** Ce qui lie le groupe à la faction de la compagnie `c` : l'accord et ses termes ; `null` sans accord. */
export function accordAvecLeChef(s: EnJeu, c: Compagnie): string | null {
  const lie = c.faction === undefined ? undefined : accordEntre(s, deLaCompagnie(s.compagnieDuGroupe), deLaFaction(c.faction));
  return lie ? t('porteParole.accordEnCours', { accord: nomDeLAccord(s, lie), termes: termes(s, lie) }) : null;
}

/** L'homme que la faction `faction` envoie : du premier de ses rangs, sinon une fiche de qui mène l'une de ses compagnies. */
function envoye(s: EnJeu, faction: Id<'faction'>, id: string): Combatant | undefined {
  const [troupe] = troupesDe(hommesEnNombre(s, deLaFaction(faction)));
  if (troupe) return spawnEnemy({ ref: troupe.id }, id, undefined, sourceDeLaGraine, undefined, s.catalogue);
  const meneur = s.compagnies.find((c) => c.faction === faction && !estDUnJoueur(c) && c.reserve.some((m) => !m.heros.dead))?.reserve.find((m) => !m.heros.dead)?.heros;
  return meneur && { ...meneur, id };
}

/** Qui parle au groupe là où il se tient, sans mener de compagnie : le capitaine de la garnison qu'il ne commande pas, puis les envoyés des factions que nul des leurs n'y représente. */
export function porteParoleAuLieu(s: EnJeu): PorteParole[] {
  const place = s.worldMap?.places.find((p) => p.id === compagnieParId(s, s.compagnieDuGroupe)?.position?.lieu);
  if (!place) return [];
  const lieu = place.id;
  const garde = commandantDeLaGarnison(s, lieu) ? undefined : gardeDuLieu(s, lieu);
  const tenante = garde && factionDuTenant(s, lieu);
  const groupe = s.compagnieDuGroupe;
  const chefs = new Set(chefsDeFaction(s, lieu).map((c) => c.faction));
  // Assiégé par le groupe, le capitaine ne traite que de sa place.
  const traite = assiegeantDuLieu(s, lieu) !== groupe && tenante !== undefined && !chefs.has(tenante) ? tenante : undefined;
  const representees = new Set([...chefs, ...(traite === undefined ? [] : [traite])]);
  const sommes = garde ? sommations(s, lieu) : [];
  const duCapitaine = garde ? [...sommes, ...(traite === undefined ? [] : gestesEnversLaFaction(s, traite))] : [];
  const envoyes = regleActive('diplomatie', s.catalogue) ? collectionDuCatalogue('factions', s.catalogue).flatMap(({ id, label }): PorteParole[] => {
    if (representees.has(id)) return [];
    const recue = propositionRecue(s, groupe, id);
    const lie = accordEntre(s, deLaCompagnie(groupe), deLaFaction(id));
    const attendu = lie?.du && !lie.du.regle && rangDansLAccord(lie.entre, deLaCompagnie(groupe)) === 0 && lie.du.echeance - s.gameTime <= minutesParSemaine(s.catalogue);
    const x = recue ?? (attendu ? lie : undefined);
    const cle = `envoye/${id}`;
    const heros = x && envoye(s, id, cle);
    const faction = dataLabel(label);
    return x && heros ? [{ id: cle, nom: t('porteParole.envoye'), role: faction, heros, parole: recue ? { de: 'envoye', pour: 'proposition', parole: paroleDe(s, recue), faction } : { de: 'envoye', pour: 'du', faction }, pressant: true, gestes: gestesEnversLaFaction(s, id) }] : [];
  }) : [];
  if (!garde || !duCapitaine.length || nombreDHommes(garde.effectif) === 0) return envoyes;
  return [{
    id: 'capitaine', nom: (leChef(s, { lieu, poste: 'garnison' }) ?? leChef(s, { lieu, poste: 'guet' }))?.nom ?? t('porteParole.capitaine'), role: t('porteParole.garnison', { lieu: nomDuLieu(s.worldMap, lieu) }), heros: capitaine(s, { lieu, garde }).heros,
    parole: { de: 'capitaine', offre: s.postesDesLieux[lieu]?.vivres?.offre ?? null }, pressant: sommes.length > 0, gestes: duCapitaine,
  }, ...envoyes];
}
