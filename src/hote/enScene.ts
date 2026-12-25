/**
 * LE GROUPE EN SCÈNE (MyEdO/game#7827) : ce que montre l'écran où le joueur marche et parle, hors combat. Le fil de son
 * histoire (l'Ambition du meneur, l'objectif en tête de la pile et où il mène), ce que le groupe voit et peut aborder, la
 * conversation en cours, chaque réponse avec ce qui la lui vaut, ce qu'elle coûte ou ses chances. Lecteur PUR.
 */
import {
  ambitionsDuPorteur,
  bourseDeLaCompagnie,
  careerLabelFor,
  conditionLabel,
  catalogueDu,
  CLIC_DU_CHAMP,
  conversationEnVue,
  dayPhase,
  departVers,
  detenusDuGroupe,
  effectiveTarget,
  effectifDeLaCompagnie,
  enVille,
  formatMoney,
  fromBrass,
  humanizeRefus,
  intentionDuClicDExploration,
  joursALaTable,
  lieuDuGroupe,
  membresDebout,
  meneurDuMonde,
  objectifsDeLaPartie,
  peutTenter,
  pnjDeSceneEnVue,
  porteursEnVue,
  poursuitesEnVue,
  siteDuLieuEnVue,
  siteEnVue,
  surfaceTientLaMain,
  testSkillLabel,
  type Catalogue,
  type ConversationEnVue,
  type FouilleEnVue,
  type Jeu,
  type Pt,
} from '../noyau/index';
import { nomEtNombre, t } from '../i18n';
import type { Jeu as JeuDeLHote } from './elements';
import { quandDuMonde, texteDeLaGeole } from './projection';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type ReponseDuNoyau = ConversationEnVue['reponses'][number];

/** Aucun chemin ne mène-t-il le groupe à la case cliquée `cible`, ou à qui s'y tient (`id`) ? */
export function sansChemin(s: Partie, cible: Pt, id?: string): boolean {
  const intention = intentionDuClicDExploration(s, cible, id ?? null);
  return intention?.kind === 'refus' && intention.raison.motif === 'aucunChemin';
}

/** Ce qu'une réponse dit d'elle au joueur, à droite de son texte : ce qui la lui vaut (`titre`), ce qu'elle coûte
 *  (`prix`), ses chances (`test`), ou le combat qu'elle ouvre (`combat`). */
export interface MarqueDeReponse { genre: 'titre' | 'prix' | 'test' | 'combat'; texte: string }

export interface ReponseEnScene { id: string; texte: string; marques: MarqueDeReponse[]; note: string | null; refus: string | null; jeu: JeuDeLHote }

/** Quelqu'un ou quelque chose que le groupe peut aborder ; `cle` : c'est là que mène son objectif. */
export interface PorteurEnScene { id: string; nom: string; role: string | null; personne: boolean; cle: boolean; pos: { x: number; y: number; z: number }; jeu: JeuDeLHote }

export interface EnScene {
  /** Le lieu, la date et la bourse du groupe. */
  lieu: string | null;
  /** Ce lieu est l'un des quartiers d'une ville (`enVille`). */
  enVille: boolean;
  quand: string;
  /** Le moment du jour (`dayPhase`), qui teinte la scène. */
  moment: string;
  bourse: string;
  /** L'Ambition en cours du meneur, puis de la partie ; `null` sans elle. */
  ambition: string | null;
  /** L'objectif en tête de la pile, son récit, et ce qui y mène : le départ vers son lieu, ou, sur place, qui aborder ; `null` : nulle part. */
  but: { titre: string; texte: string; ou: string | null; depart: DepartEnScene | null; aborder: { geste: string; jeu: JeuDeLHote } | null } | null;
  /** Les membres du groupe, leurs Blessures restantes sur leur total, leurs États. */
  equipe: { id: string; nom: string; vie: [courant: number, max: number]; etats: string[] }[];
  porteurs: PorteurEnScene[];
  /** Le dialogue, sinon ce qui se joue au site où le groupe est entré ou contre ses poursuivants (`siteEnScene`) ; `null`
   *  hors des deux, et sous la fenêtre qui les suspend (`surfaceTientLaMain`). */
  conversation: { orateur: { id: string; nom: string } | null; replique: string; reponses: ReponseEnScene[] } | null;
  /** Plus aucun des siens n'est libre : le groupe attend en geôle, où ses semaines se jouent. */
  captif: boolean;
}

/** Ce que coûte de gagner un lieu : le mot de son `geste`, sa première marche (`jeu`), les jours que tiennent les `vivres` du groupe (`null` : nul n'y a faim), et si tout le chemin tient dans la ville (`surLeChamp`). */
export interface DepartEnScene { lieu: string; geste: string; jours: number; vivres: number | null; prix: string | null; surLeChamp: boolean; refus: string | null; jeu: JeuDeLHote }

/** Les chances du plus apte des héros debout à la réponse `r`, en pour cent ; `null` quand nul Test ne s'annonce, que
 *  l'interlocuteur le jette ou que nul héros ne peut le tenter. */
function chancesDe(s: Partie, r: ReponseDuNoyau, cat: Catalogue): number | null {
  const { test } = r;
  if (!test || test.interlocuteur) return null;
  const chances = membresDebout(s, s.compagnieDuGroupe).filter((h) => peutTenter(h, test, cat)).map((h) => effectiveTarget(h, test, test.difficulty, undefined, cat).target);
  return chances.length ? Math.max(...chances) : null;
}

function reponseEnScene(s: Partie, r: ReponseDuNoyau, cat: Catalogue): ReponseEnScene {
  const chances = chancesDe(s, r, cat);
  return {
    id: r.id,
    texte: r.label,
    marques: [
      ...(r.titre ? [{ genre: 'titre' as const, texte: r.titre }] : []),
      ...(r.prix ? [{ genre: 'prix' as const, texte: formatMoney(r.prix) }] : []),
      ...(r.test ? [{ genre: 'test' as const, texte: [testSkillLabel(r.test), chances === null ? null : t('ecran.enScene.chances', { chances })].filter(Boolean).join(' ') }] : []),
      ...(r.combat ? [{ genre: 'combat' as const, texte: t('ecran.enScene.combat') }] : []),
    ],
    note: r.note ?? null,
    refus: humanizeRefus(r.refus ?? null, cat),
    jeu: { type: r.geste.verbe, args: r.geste.args },
  };
}

/** Le départ du groupe vers le lieu `cible` (`departVers`) ; `null` sans chemin, ou s'il s'y tient. */
export function departEnScene(s: Partie, cible: string): DepartEnScene | null {
  const lieu = s.worldMap?.places.find((p) => p.id === cible);
  const depart = lieu && departVers(s, lieu.id);
  if (!lieu || !depart) return null;
  const vivres = joursALaTable(effectifDeLaCompagnie(s, s.compagnieDuGroupe), catalogueDu(s));
  return {
    lieu: lieu.id, geste: t(depart.jours === 0 ? 'ecran.enScene.aller' : 'ecran.enScene.partir', { lieu: lieu.label }), jours: depart.jours, vivres: Number.isFinite(vivres) ? vivres : null, prix: depart.prix ? formatMoney(fromBrass(depart.prix)) : null, surLeChamp: depart.jours === 0,
    refus: humanizeRefus(depart.refus, catalogueDu(s)), jeu: { type: depart.geste.verbe, args: [...depart.geste.args] },
  };
}

/** La Carrière du personnage `id` de la scène, que son nom ne dit pas ; `null` sans elle. */
const roleDe = (s: Partie, id: string): string | null => {
  const pnj = pnjDeSceneEnVue(s, id);
  return (pnj && careerLabelFor(pnj)) || null;
};

/** Ce que tente chaque héros à la fouille `f`, puis le combat contre ce qui la garde ; un refus commun à tous se dit une fois. */
function gestesDeLaFouille(s: Partie, f: FouilleEnVue, cat: Catalogue): ReponseEnScene[] {
  const duree = f.jours ? [{ genre: 'prix' as const, texte: t('ecran.enScene.jours', { jours: f.jours }) }] : [];
  const [premier] = f.gestes;
  const commun = premier?.refus && f.gestes.every((g) => g.refus?.motif === premier.refus?.motif) ? premier.refus : null;
  return [
    ...(commun ? [{ id: f.activite, texte: f.nom, marques: duree, note: null, refus: humanizeRefus(commun, cat), jeu: { type: premier.geste.verbe, args: premier.geste.args } }]
      : f.gestes.map((g): ReponseEnScene => ({
        id: `${f.activite}/${g.heros}`,
        texte: t('ecran.enScene.fouille', { heros: s.party.find((h) => h.id === g.heros)?.label ?? g.heros, nom: f.nom }),
        marques: [...duree, ...(g.test ? [{ genre: 'test' as const, texte: `${g.test.libelle} ${t('ecran.enScene.chances', { chances: g.test.cible })}` }] : [])],
        note: null, refus: humanizeRefus(g.refus, cat), jeu: { type: g.geste.verbe, args: g.geste.args },
      }))),
    ...(f.combat ? [{
      id: `${f.activite}/combat`, texte: t('site.affronter', { engages: f.combat.engages, adversaires: f.combat.adversaires.map(nomEtNombre).join(', ') }),
      marques: [{ genre: 'combat' as const, texte: t('ecran.enScene.combat') }], note: null, refus: humanizeRefus(f.combat.refus, cat), jeu: { type: f.combat.geste.verbe, args: f.combat.geste.args },
    }] : []),
  ];
}

/** Le site où le groupe est entré, ou ses poursuivants où qu'il soit, dans l'allure d'une conversation sans visage ; `null`
 *  sans l'un ni l'autre. Lustria 84 l.44-51, 85 l.27-51 */
function siteEnScene(s: Partie, cat: Catalogue): EnScene['conversation'] {
  const poursuites = poursuitesEnVue(s);
  const site = siteEnVue(s);
  if (!poursuites.length && !site) return null;
  const sortie = site && siteDuLieuEnVue(s);
  const fouilles = poursuites.length ? poursuites : site!.fouilles.filter((f) => !f.close);
  const garde = fouilles.some((f) => f.combat);
  return {
    orateur: null,
    replique: poursuites.length ? t('ecran.enScene.poursuite') : [lieuDuGroupe(s)?.prose, t(garde ? 'ecran.enScene.garde' : 'ecran.enScene.voieLibre')].filter(Boolean).join('\n\n'),
    reponses: [
      ...fouilles.flatMap((f) => gestesDeLaFouille(s, f, cat)),
      ...(sortie && !poursuites.length ? [{ id: sortie.geste.verbe, texte: sortie.nom, marques: [], note: null, refus: humanizeRefus(sortie.refus, cat), jeu: { type: sortie.geste.verbe, args: sortie.geste.args } }] : []),
    ],
  };
}

/** Le groupe dans sa scène ; `null` hors de toute scène ou en combat. */
export function enScene(s: Partie): EnScene | null {
  if (!s.scene || s.battle) return null;
  const cat = catalogueDu(s);
  const ici = lieuDuGroupe(s);
  const meneur = meneurDuMonde(s);
  const tenues = [...(meneur ? ambitionsDuPorteur(s, { heros: meneur.id }) : []), ...ambitionsDuPorteur(s, undefined)].filter((a) => a.enPile.length);
  const etapes = new Set(tenues.flatMap((a) => a.enPile.map((e) => e.id)));
  const pile = [...objectifsDeLaPartie(s.objectives), ...s.objectives.filter((o) => o.porteur && 'heros' in o.porteur && o.porteur.heros === meneur?.id)];
  const but = pile.filter((o) => !etapes.has(o.id)).pop();
  const libres = effectifDeLaCompagnie(s, s.compagnieDuGroupe);
  const geole = libres.some((h) => !h.dead) ? undefined : detenusDuGroupe(s).find((d) => !d.heros.dead);
  const porteurs = geole ? [] : porteursEnVue(s).flatMap(({ id, genre, nom, pos }): PorteurEnScene[] => (nom === undefined ? [] : [{
    id, nom, role: genre === 'personnage' ? roleDe(s, id) : null, pos: { ...pos, z: pos.z ?? 0 }, personne: genre === 'personnage', cle: but?.vers?.qui === id && but.vers.lieu.id === ici?.id,
    jeu: { type: CLIC_DU_CHAMP, args: [pos, id] },
  }]));
  const cle = porteurs.find((p) => p.cle);
  const suspendue = surfaceTientLaMain(s);
  const conversation = suspendue ? null : conversationEnVue(s);
  const entree = s.site ? null : siteDuLieuEnVue(s);
  return {
    lieu: ici ? ici.label : null,
    enVille: !!ici && enVille(s.worldMap, { lieu: ici.id }, cat),
    quand: quandDuMonde(s.gameTime),
    moment: dayPhase(s.gameTime, cat).id,
    bourse: formatMoney(bourseDeLaCompagnie(s, s.compagnieDuGroupe)),
    ambition: tenues[0]?.ambition.titre ?? null,
    but: geole ? { titre: t('ecran.enScene.captif'), texte: texteDeLaGeole(s, geole), ou: null, depart: null, aborder: null } : but ? {
      titre: but.titre, texte: but.text,
      ou: s.worldMap?.places.find((p) => p.id === but.vers?.lieu.id)?.label ?? null,
      depart: but.vers ? departEnScene(s, but.vers.lieu.id) : null,
      aborder: cle ? { geste: t(cle.personne ? 'ecran.enScene.parler' : 'ecran.enScene.approcher', { nom: cle.nom }), jeu: cle.jeu }
        : entree && !entree.refus && but.vers?.lieu.id === ici?.id ? { geste: entree.nom, jeu: { type: entree.geste.verbe, args: entree.geste.args } } : null,
    } : null,
    equipe: (geole ? detenusDuGroupe(s).map((d) => d.heros) : libres).map((h) => ({ id: h.id, nom: h.label, vie: [h.wounds.current, h.wounds.max], etats: h.conditions.map((e) => (e.value > 1 ? `${conditionLabel(e.id)} ×${e.value}` : conditionLabel(e.id))) })),
    porteurs,
    conversation: suspendue ? null : !conversation ? siteEnScene(s, cat) : { orateur: conversation.orateur, replique: conversation.replique ?? '', reponses: conversation.reponses.map((r) => reponseEnScene(s, r, cat)) },
    captif: geole !== undefined,
  };
}
