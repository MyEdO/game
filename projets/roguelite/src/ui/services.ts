/**
 * Les services du hameau : un établissement s'ouvre en grand sur le village, au-dessus du socle, comme dans Darkest
 * Dungeon. En tête, sur une ligne, l'établissement (son palier, ce qu'il deviendra, le geste qui le bâtit) et la bourse ;
 * puis sa page, qui remplit le cadre de grandes cartes (une recrue, un soin, une arme, une route) dont chacune porte
 * son geste, prix compris (`achat`) ; la croix du kit rend le village. Le socle dit ce qu'un clic fait : servir ce héros
 * (relais, forge, hospice, salle d'armes), l'emmener (départ), ou ouvrir sa fiche (ailleurs).
 */
import * as J from '../jeu';
import {
  deElide, encombrement, formatMoney, fromBrass, maniement, nomDeCreature, protection, refusDuMontant, talentsAcquis, toBrass, apercuDuRenvoyable, renvoyable,
  type Catalogue, type IconId, type Money,
} from '../noyau';
import {
  apercuDesPaliers, cadreDeService, carteDArticle, carteDeRecrue, carteDeRoute, carteDeService, enseigneDeRoute, enseigneDeService,
  enseigneDuJournal, gesteDuService, offreFermee, placard, provisionsEnVente, tuileDEquipement,
  type Piece, type ActionDuService, type Mesure, type PageDeService as Page,
} from '../../../../hotes/pions/compositionDAventure';
import { type Socle } from './ecran';
import { progressionDuHeros } from './fiche';
import {
  achat, marche, sejours, carriereDe, casesDuSac, encombrementDe, etats, etiquettesDeQualites, etiquettesDeSequelles, herosEnTete,
  iconeDArme, iconeDeProvision, portraitDeHeros, voieLisible,
} from './pieces';

/** L'emplacement que la forge garnit : une main, l'arme à distance, ou l'armure. */
export const EMPLACEMENTS = ['main', 'secondaire', 'tir', 'armure'] as const satisfies readonly (J.Tenue | 'armure')[];
export type Emplacement = typeof EMPLACEMENTS[number];
/** Ce que les services lisent de l'interface : l'état, le héros servi, l'emplacement ouvert à la forge, au départ
 *  la route et ceux qu'on emmène, et le héros dont le renvoi attend confirmation. */
export interface Contexte { e: J.PartieDuRoguelite; client: string | null; emplacement: Emplacement; dest: string | null; choix: ReadonlySet<string>; congediement: string | null }
export type Service = J.IdEtablissement | 'depart' | 'chronique';

const SERVENT_UN_HEROS: ReadonlySet<Service> = new Set(['relais', 'forge', 'hospice', 'salle']);
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
/** Le maître d'une route et sa suite, chaque créature dite une fois avec son nombre. */
const maitres = (d: J.Destination, cat: Catalogue) => [...new Set(d.boss)].map((id) => { const n = d.boss.filter((x) => x === id).length; return `${n > 1 ? `${n} × ` : ''}${nomDeCreature(id, cat)}`; }).join(', ');

/** Ce qui manque pour bâtir le palier suivant d'un établissement (or, trophées), ou rien. */
function manqueAuPalier(e: J.PartieDuRoguelite, b: J.Etablissement): string | null {
  const suivant = J.palierSuivant(e, b.id);
  if (!suivant) return null;
  const reste = toBrass(J.enCouronnes(suivant.cout)) - toBrass(J.bourseDe(e.roster));
  const manque = [reste > 0 ? formatMoney(fromBrass(reste)) : '', e.trophees < suivant.trophees ? pluriel(suivant.trophees - e.trophees, 'trophée') : ''].filter(Boolean);
  return manque.length ? `Il manque ${manque.join(' et ')}.` : null;
}

function teteDeLEtablissement(e: J.PartieDuRoguelite, b: J.Etablissement) {
  const niveau = e.niveaux[b.id];
  const paliers = J.paliersDe(e, b);
  const ruine = J.enRuine(e.niveaux, b.id);
  const apercu = apercuDesPaliers(b.nom, niveau, ruine, paliers.map((p, i) => ({
    apports: p.apports,
    prix: [
      { nombre: p.cout, icone: 'ressource/bourse', unite: 'CO', manque: i === niveau + 1 && !!refusDuMontant(e.etat, J.enCouronnes(p.cout), 'compagnie') },
      { nombre: p.trophees, icone: 'journal/mort', unite: p.trophees > 1 ? 'trophées' : 'trophée', manque: i === niveau + 1 && e.trophees < p.trophees },
    ],
  })));
  const suivant = paliers[niveau + 1];
  return enseigneDeService({
    icone: b.icone, niveau, total: paliers.length, ruine, apercu, effet: J.phraseDuPalier(paliers[niveau].apports),
    ameliorer: suivant && achat({
      verbe: ruine ? 'Relever' : 'Bâtir', prix: J.enCouronnes(suivant.cout), partie: e, icone: 'navigation/atelier', refus: manqueAuPalier(e, b),
      ...gesteDuService({ action: 'ameliorer', id: b.id, paliers: apercu }),
      suite: suivant.trophees ? pluriel(suivant.trophees, 'trophée') : undefined,
    }),
  });
}

/** Ce qu'une page lit : l'état, le héros servi, l'emplacement ouvert à la forge, au départ ceux qu'on emmène, et le
 *  héros dont le renvoi attend confirmation. */
interface Lecture { e: J.PartieDuRoguelite; servi: J.Heros | undefined; emplacement: Emplacement; choix: ReadonlySet<string>; congediement: string | null }

/** Le renvoi du héros servi, confirmé avant d'agir. */
function renvoiDuRelais(e: J.PartieDuRoguelite, h: J.Heros, congediement: string | null): Piece {
  const refus = J.refusDeRenvoi(e, h);
  return carteDeService({
    icone: 'ressource/bourse', nom: 'Renvoyer', clos: !!refus,
    effet: `${h.c.label} quitte la compagnie, sans rien en retour.`, duree: 'sans retour',
    renvoi: { id: h.c.id, confirmer: congediement === h.c.id, refus },
  });
}
const NOM_DE_QUALITE: Record<J.QualiteDeRepos, string> = { pietre: 'piètre', normale: 'normale', grande: 'de grande qualité' };

/** MyEdO/game#5251 */
function pageDuRelais({ e, servi, congediement }: Lecture): Page {
  const qualite = J.etablissementResolu(e, 'relais').rest!.quality;
  const chambre = carteDeService({
    icone: 'repos/lit', nom: `Chambre ${NOM_DE_QUALITE[qualite]}`,
    effet: 'Les personnes restées au hameau sont nourries et logées gratuitement.',
  });
  const candidats = e.candidats.map((c, i) => {
    const role = J.roleDe(c.c.career, e.etat.catalogue);
    const r = role && J.ROLES[role];
    const cat = e.etat.catalogue;
    const p = J.profil(c.c.career, cat);
    const propre = p && J.identiteDuProfil(p, cat).identite.talent.id;
    const talent = talentsAcquis(c.c, cat).find((t) => t.id === propre);
    const v = voieLisible(c, cat);
    return carteDeRecrue({
      portrait: portraitDeHeros(c, cat, 'recrue'), nom: c.c.label, carriere: carriereDe(c, cat), espece: c.espece, role: r, devise: J.deviseDe(c.c.career, cat),
      voie: v && { signe: v.signe, nom: v.nom, apercu: apercuDuRenvoyable(renvoyable('talents', v.voie.talent, v.voie.nom, cat), cat, v.sorts || null) },
      blessures: c.c.wounds.max,
      talent: talent && { nom: talent.label, apercu: apercuDuRenvoyable(renvoyable('talents', talent.id, talent.label, cat), cat) },
      engager: achat({ verbe: 'Engager', prix: fromBrass(0), partie: e, ...gesteDuService({ action: 'recruter', rang: i }) }),
    });
  });
  return { type: 'cartes', cartes: [
    chambre, ...(servi ? [renvoiDuRelais(e, servi, congediement)] : []),
    ...(candidats.length ? candidats : [placard('repos/chope', 'Personne au relais', 'D’autres voyageurs arriveront avec la prochaine diligence.')]),
  ] };
}

/** Ce que dit l'étiquette d'une arme mal maîtrisée (`Maniement.maitrise` faux) : sans sa Spécialisation, ou maniée par
 *  une autre qui la pénalise. LDB 62 l.139 ; LDB 62 l.180-192 */
const NON_MAITRISEE = { mot: 'Non entraîné', bulle: 'sa Compétence ne couvre pas pleinement ce Groupe d’armes : l’arme y perd ses Atouts ou le Test du DR' };

/** La forge pour le héros servi : à gauche ce qu'il porte — ses deux mains, son arme à distance, qu'il tire de loin
 *  en gardant l'arme de mêlée pour le corps à corps, son armure —, un emplacement ouvert ; à droite ce que la forge
 *  propose pour cet emplacement, chaque offre mesurée entre ses mains et face à ce qu'il tient. */
function pageDeLaForge({ e, servi: h, emplacement }: Lecture): Page {
  if (!h) return { type: 'cartes', cartes: [placard('navigation/atelier', 'Personne à équiper')] };
  const p = J.panoplie(h);
  const charge = encombrement(h.c);
  const tropLourd = (enc: number, remplace = 0) => {
    const apres = charge.porte - remplace + enc;
    return apres > charge.capacite ? `Encombrement ${apres} / ${charge.capacite}` : undefined;
  };
  /** Les mesures d'une arme du catalogue entre les mains du héros ; `tenue` : celle qu'elle remplacerait. */
  const mesuresDArme = (a: { id?: string; allonge?: string; portee?: number }, tenue?: J.PieceDecrite): Mesure[] => {
    if (!a.id) return [];
    const m = maniement(h.c, a.id, e.etat.catalogue);
    const t = tenue?.id ? maniement(h.c, tenue.id, e.etat.catalogue) : undefined;
    const mesures: Mesure[] = [
      { nom: 'Attaque', valeur: m.attaque, ecart: t && m.attaque - t.attaque, chiffre: true,
        bulle: `Test ${deElide(m.test)}${m.maitrise ? '' : ` — ${NON_MAITRISEE.bulle}`}` },
      { nom: 'Dégâts', valeur: m.degats, ecart: t && m.degats - t.degats, chiffre: true },
    ];
    if (a.portee) mesures.push({ nom: 'Portée', valeur: `${a.portee} m`, ecart: tenue?.portee ? a.portee - tenue.portee : undefined });
    else if (a.allonge) mesures.push({ nom: 'Allonge', valeur: a.allonge.toLowerCase(), ecart: t && !tenue?.portee && m.rangDAllonge != null && t.rangDAllonge != null ? m.rangDAllonge - t.rangDAllonge : undefined });
    return mesures;
  };
  const armure = protection(h.c);
  const mesuresDArmure = (pa?: { zone: string; pa: number }[]): Mesure[] =>
    (pa ?? armure).map((z) => ({ nom: z.zone, valeur: z.pa, ecart: pa ? z.pa - (armure.find((x) => x.zone === z.zone)?.pa ?? 0) : undefined }));

  const tuile = (k: Emplacement, titre: string, porte: J.PieceDecrite | undefined, id: IconId, mesures: Mesure[], resume: string, vide: string) =>
    tuileDEquipement({
      cle: k, titre, ouvert: k === emplacement, nom: porte?.label ?? vide, icone: porte && id,
      mesures, resume, qualites: porte && etiquettesDeQualites(porte.qualites, e.etat.catalogue), munitions: porte?.munitions,
    });
  const tuileDArme = (k: J.Tenue, titre: string, vide: string) => {
    const x = p[k];
    const m = x?.id ? maniement(h.c, x.id, e.etat.catalogue) : undefined;
    return tuile(k, titre, x, iconeDArme(x), x ? mesuresDArme(x) : [], m ? `Attaque ${m.attaque} · Dégâts ${m.degats}${x?.portee ? ` · ${x.portee} m` : ''}` : '', vide);
  };
  const deuxMains = p.main?.mains === 2;
  const emplacements = [
    tuileDArme('main', 'Main principale', 'Vide'),
    tuileDArme('secondaire', 'Main secondaire', deuxMains ? 'Prise par l’arme à deux mains' : 'Vide'),
    tuileDArme('tir', 'À distance', 'Aucune arme de tir'),
    tuile('armure', 'Armure', p.armure, 'objet/armure', mesuresDArmure(), `PA · ${armure.map((z) => `${z.zone} ${z.pa}`).join(' · ')}`, 'Sans armure'),
  ];
  const tenue = emplacement === 'armure' ? undefined : p[emplacement];
  const armes = emplacement === 'armure' ? [] : J.armesEnVente(e, h).filter((a) => a.tenue === emplacement && a.id !== tenue?.id && (emplacement !== 'secondaire' || a.bouclier || J.manieDeuxArmes(h)))
    .map((a) => ({ a, m: maniement(h.c, a.id, e.etat.catalogue) })).sort((x, y) => y.m.attaque - x.m.attaque || y.m.degats - x.m.degats);
  const offres = emplacement === 'armure'
    ? J.armuresEnVente(e, h).map((a) => carteDArticle({
      icone: 'objet/armure', nom: a.label, mesures: [...mesuresDArmure(a.pa), { nom: 'Enc.', valeur: a.enc }],
      qualites: etiquettesDeQualites(a.qualites, e.etat.catalogue), surcharge: tropLourd(a.enc, p.armure?.enc),
      acheter: achat({ verbe: 'Acheter', prix: a.prix, partie: e, ...gesteDuService({ action: 'armure', id: h.c.id, cle: a.id }) }),
    }))
    : armes.map(({ a, m }) => {
      const defaut = m.maitrise ? undefined : NON_MAITRISEE;
      return carteDArticle({
        icone: iconeDArme(a), nom: a.label, mesures: mesuresDArme(a, tenue), deuxMains: a.mains === 2 && emplacement !== 'tir',
        secondaire: p.secondaire?.label, maitrise: defaut && { mot: defaut.mot, bulle: `${defaut.bulle} : ${m.test}` },
        qualites: etiquettesDeQualites(a.qualites, e.etat.catalogue), surcharge: tropLourd(a.enc, tenue?.enc),
        acheter: achat({
          verbe: 'Acheter', prix: a.prix, partie: e, ...gesteDuService({ action: 'arme', id: h.c.id, cle: a.id }),
          refus: emplacement === 'secondaire' && deuxMains ? `${p.main!.label} prend les deux mains.` : undefined,
        }),
      });
    });
  return {
    type: 'equipement', porteur: herosEnTete(h, e.etat.catalogue, 'service', encombrementDe(h.c)), emplacements, offres,
    vide: placard('navigation/atelier', 'Rien d’autre ici', 'La forge agrandie en proposera davantage.'),
  };
}

/** Les provisions `vente` vendues au héros `h`, une ligne chacune avec son achat, ou rien : les potions et remèdes de
 *  l'hospice (l'hospice en ruine n'en vend pas), lus à l'hospice et au départ ; les vivres, lus au départ seul. */
function provisions(e: J.PartieDuRoguelite, h: J.Heros, vente: readonly J.Article[]): Piece {
  const refus = J.sejourDit(h);
  return provisionsEnVente(vente.map((a) => ({
    nom: a.label, icone: iconeDeProvision(a.id), apercu: apercuDuRenvoyable(renvoyable('trappings', a.id, a.label, e.etat.catalogue), e.etat.catalogue),
    porteur: h.c.id, cle: a.id, ...marche({ prix: a.prix, partie: e, refus }),
  })));
}

/** L'hospice pour le héros servi : son état à gauche, chaque soin en carte — ce qu'il fait, ce qu'il coûte, et
 *  pourquoi il est fermé —, puis les potions et remèdes qu'il lui vend (`provisionsEnVente`). LDB 18 l.204-239 ; LDB 42 */
function pageDeLaChapelle({ e, servi: h }: Lecture): Page {
  if (!h) return { type: 'cartes', cartes: [placard('journal/soin', 'Personne à soigner')] };
  const ruine = J.enRuine(e.niveaux, 'hospice') ? 'L’hospice est en ruine.' : null;
  type Geste = { verbe: string; prix: Money | null; geste: ActionDuService; refus: string | null };
  const ferme = (g: Geste) => ruine ?? (g.prix == null ? 'L’hospice agrandi l’offrira.' : g.refus);
  const bouton = (g: Geste, nombre: number) => {
    const refus = ferme(g);
    return g.prix == null ? offreFermee(g.verbe, refus ?? '', nombre) : achat({ verbe: g.verbe, prix: g.prix, partie: e, ...gesteDuService(g.geste, nombre), refus });
  };
  const soin = (o: { icone: IconId; nom: string; effet: string; duree: string; gestes: Geste[] }) => {
    const clos = o.gestes.every((g) => ferme(g));
    return carteDeService({ ...o, clos, gestes: o.gestes.map((g) => bouton(g, o.gestes.length)) });
  };
  const acte = (a: J.ActeDeLHospice, verbe: string): Geste => ({
    verbe, prix: J.tarifDeLActe(e, a), geste: { action: 'hospice', id: h.c.id, cle: a }, refus: J.refusDeLHospice(e, h, a),
  });
  const test = `Test de Guérison des sœurs (${J.SOEUR_DE_L_HOSPICE.guerison})`;
  return {
    type: 'soins', porteur: herosEnTete(h, e.etat.catalogue, 'soins'), etats: etats(h.c, e.etat.catalogue), sequelles: etiquettesDeSequelles(h.c),
    sejours: e.roster.some((x) => x.sejour) ? sejours(e) : undefined, remedes: provisions(e, h, J.provisionsEnVente(e)),
    soins: [
      soin({ icone: 'journal/soin', nom: 'Soigner', effet: 'Les sœurs soignent les Blessures, arrêtent le saignement, retirent une munition logée, donnent l’Aide Médicale qu’attend une Blessure critique.', duree: test, gestes: [acte('blessures', 'Blessures'), acte('hemorragique', 'Hémorragie'), acte('munition-logee', 'Munition'), acte('aideMedicale', 'Aide Médicale')] }),
      soin({ icone: 'medical/dechirure', nom: 'Soigner la déchirure', effet: 'Une déchirure mineure guérit plus vite, une fracture est réduite.', duree: test, gestes: [acte('traumatisme', 'Soigner')] }),
      soin({ icone: 'medical/scalpel', nom: 'Opérer', effet: 'Le chirurgien opère les blessures qui l’exigent : plaie d’amputation, fracture majeure, artère.', duree: `Test de Guérison du chirurgien (${J.CHIRURGIEN_DE_L_HOSPICE.guerison}), une semaine à l’hospice`, gestes: [acte('chirurgie', 'Opérer')] }),
      soin({ icone: 'foi/priere', nom: 'Larmes de Shallya', effet: 'Le miracle guérit une Blessure critique de convalescence, jamais une amputation.', duree: `Test de Prière des sœurs (${J.SOEUR_DE_L_HOSPICE.priere})`, gestes: [{ verbe: 'Prier', prix: J.prixDesLarmes(e), geste: { action: 'larmes', id: h.c.id }, refus: J.refusDesLarmes(e, h) }] }),
    ],
  };
}

/** La salle d'armes pour le héros servi : son bloc de progression (`progressionDuHeros`). */
function pageDeLaSalle({ e, servi: h }: Lecture): Page {
  if (!J.niveauMaximal(e)) return { type: 'cartes', cartes: [placard('objet/arme', 'En ruine', 'Les PX attendent : il faut relever la salle d’armes pour les dépenser.')] };
  if (!h) return { type: 'cartes', cartes: [placard('objet/arme', 'Personne à entraîner')] };
  return { type: 'progression', progression: progressionDuHeros(e, h) };
}

/** Le cartographe : chaque route en carte — ce qui l'attend, son maître, et le geste qui la prépare. */
function pageDuCartographe({ e }: Lecture): Page {
  return {
    type: 'cartes',
    cartes: J.DESTINATIONS.map((d) => carteDeRoute({
      id: d.id, nom: d.nom, recit: d.recit, salles: d.salles, maitres: maitres(d, e.etat.catalogue), purgee: e.bossVaincus.includes(d.id),
      refus: d.palier > e.niveaux.cartographe ? 'Le Cartographe agrandi ouvrira cette route.' : undefined,
    })),
  };
}

const pageDeLaChronique = ({ e }: Lecture): Page => ({ type: 'chronique', journal: e.journal });

function pageDuDepart({ e, choix }: Lecture): Page {
  const groupe = e.roster.filter((h) => choix.has(h.c.id)).map((h) => {
    const rang = J.rangDe(e, h);
    const consigne = J.consigneDe(h);
    return {
      id: h.c.id, tete: herosEnTete(h, e.etat.catalogue), sac: casesDuSac(e, h, false),
      rangs: (Object.keys(J.RANGS) as J.Rang[]).map((r) => ({ cle: r, nom: J.RANGS[r].nom, actif: r === rang, bulle: J.RANGS[r].bulle })),
      consignes: J.CONSIGNES.map((c) => ({ cle: c.doctrine ?? '', nom: c.nom, actif: c === consigne, bulle: c.bulle })),
      provisions: provisions(e, h, [...J.vivresEnVente(), ...J.provisionsEnVente(e)]),
    };
  });
  return { type: 'depart', groupe, places: J.TAILLE_DU_GROUPE, choisis: choix.size };
}

/** Chaque service, sa page. */
const PAGES: Record<Service, (l: Lecture) => Page> = {
  relais: pageDuRelais, forge: pageDeLaForge, hospice: pageDeLaChapelle, salle: pageDeLaSalle, cartographe: pageDuCartographe,
  chronique: pageDeLaChronique, depart: pageDuDepart,
};

// ─── L'écran ────────────────────────────────────────────────────────────────────────────────────────────────

const railDesEtablissements = (e: J.PartieDuRoguelite, actif: Service) => [
  ...J.ETABLISSEMENTS.map((b) => ({
    id: b.id, nom: b.nom, icone: b.icone, actif: b.id === actif, indication: J.enRuine(e.niveaux, b.id) ? 'En ruine' : '',
  })),
  { nom: 'Chronique', icone: 'navigation/journal', actif: actif === 'chronique' },
];

/** Le panneau d'un service, et le socle qui le sert. */
export interface PanneauDeService { cadre: Piece; socle: Socle }

export function panneauDeService(ctx: Contexte, service: Service): PanneauDeService {
  const { e } = ctx;
  const servi = e.roster.find((h) => h.c.id === ctx.client) ?? (service === 'hospice' ? e.roster.find(J.aSoigner) : undefined) ?? e.roster[0];
  const b = J.ETABLISSEMENTS.find((x) => x.id === service);
  const destination = service === 'depart' ? J.DESTINATIONS.find((x) => x.id === ctx.dest) : undefined;
  const pourQui = SERVENT_UN_HEROS.has(service) ? servi : undefined;
  const page = PAGES[service]({ e, servi, emplacement: ctx.emplacement, choix: ctx.choix, congediement: ctx.congediement });
  const progresse = (h: J.Heros) => J.peutProgresser(e, h);
  const socle: Socle = service === 'depart'
    ? { heros: e.roster, geste: 'choisir', choisi: (h) => ctx.choix.has(h.c.id), refus: J.refusDeDepart, consigne: `Choisir le groupe · ${ctx.choix.size} / ${J.TAILLE_DU_GROUPE}` }
    : pourQui ? { heros: e.roster, refus: (h) => (h.sejour && service !== 'hospice' ? J.sejourDit(h) : null), geste: 'client', choisi: (h) => h.c.id === pourQui.c.id, progresse, consigne: 'Choisir le héros à servir' } : { heros: e.roster, geste: 'heros', choisi: () => false, progresse };
  const tete = b ? teteDeLEtablissement(e, b)
    : destination ? enseigneDeRoute(destination.salles, maitres(destination, e.etat.catalogue), destination.recit) : enseigneDuJournal(e.jour);
  return {
    cadre: cadreDeService({
      titre: b?.nom ?? destination?.nom ?? 'Chronique', tete, page,
      bourse: formatMoney(J.bourseDe(e.roster)), trophees: pluriel(e.trophees, 'trophée'),
      rail: destination || e.expedition ? undefined : railDesEtablissements(e, service),
    }),
    socle,
  };
}
