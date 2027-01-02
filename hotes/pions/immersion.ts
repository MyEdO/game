/**
 * La planche de l'immersion (`immersion/index.html`, construite par `immersion/construire.mjs`) : le scénario de test
 * `?scenario=<id>` ouvert sur le contenu du commun, sa scène montée en 3D (`hotes/immersion`), l'œil posé à la vue
 * `?vue=<nom>` de `vues/<id>.json` (`VueDeLOeil` : format des cadrages, regard `immersion`, et champs propres à la zone), sinon à la première. `?courbe=` choisit
 * la courbe de l'écran (`COURBES`), `?controle` la lumière neutre de contrôle. Sans scénario, la liste des scénarios
 * qui ont des vues. Une page sans paramètres dit les siens dans `data-visite`.
 */
import { portesDuVisiteur, preparerVilleDuCommun, reprendreLaVisite, visiteTransportable } from '../../src/hote/partieDuCommun';
import type { visiteEnFond } from './filDeVisite';
import { dessinDeVille } from '../../src/hote/dessinDeVille';
import { t } from '../../src/i18n';
import type { TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import type {
  AdresseDeVille,
  COURBES,
  ImmersionMontee,
  ModeleServi,
  Panorama,
  Population,
  PresenceAuPoste,
  Reglages,
  Servis,
  Ville,
  VueDeLOeil,
  BaseServie,
} from '../immersion/immersion';
import { vuesDuPlan, vuesDuTrace, type Batiment, type Emprise, type RepereTrace } from './documentEmprises';
import type { ClimatDePartie, ClimatInitial } from './climatDeVisite';
import { placeDuGroupe, suivreLeGroupe, type GroupeEnVisite } from './groupeEnVille';
import { tenirLesParoles } from './parolesEnVille';
import { densiteDeLEcran } from '../kit/effets';
import { esc } from '../kit/kit';
import { outilDeScene } from '../kit/piecesDeScene';

/** Les scénarios dont la planche a des vues (`vues/<id>.json`) ; `profils` : elle cadre chaque profil de créature, et s'ouvre à son adresse. */
const PLANCHES = [{ id: 'rue-ornee', profils: false }, { id: 'fenetre-ecuries', profils: false }, { id: 'bestiaire', profils: true }];
const plancheDe = (scenario: string) => PLANCHES.find((p) => p.id === scenario);

async function charger(chemin: string, signal?: AbortSignal) {
  const reponse = await fetch(chemin, { signal, cache: 'no-cache' });
  signal?.throwIfAborted();
  if (!reponse.ok) throw new Error(chemin);
  return reponse;
}

export async function lire<T>(chemin: string, signal?: AbortSignal): Promise<T> {
  return (await charger(chemin, signal)).json();
}

type Manifeste = {
  glb: { sha256: string };
  clips?: ModeleServi['clips'];
} & ({
  base: string;
  porteur: BaseServie['porteur'];
  surfaces?: ModeleServi['surfaces'];
} | {
  categorie: string;
  cle: { kit?: string; prop?: string; definition?: string };
  liaison?: { mode: string };
  selon?: unknown;
  surfaces: ModeleServi['surfaces'];
});

/** Les textures, kits d'arête et décors du listage des modèles, communs à la carte et à la planche. Le site les range une fois pour
 *  toutes ses pages, au dossier que dit leur `<meta name="communs">` (`scripts/web/communs.mjs`) ; une page seule les porte. */
async function servis(signal?: AbortSignal): Promise<Servis> {
  const communs = document.querySelector<HTMLMetaElement>('meta[name="communs"]')?.content ?? '';
  const [provenance, listage] = await Promise.all([
    lire<Record<string, { moyenne?: string }>>(`${communs}textures/provenance.json`, signal),
    lire<{ manifestes: Record<string, Manifeste> }>('modeles/listage.json', signal),
  ]);
  const kits = new Map<string, ModeleServi>(), decors = new Map<string, ModeleServi>();
  const vehicules = new Map<string, ModeleServi>();
  const corps = new Map<string, BaseServie>();
  for (const [modele, m] of Object.entries(listage.manifestes)) {
    const servi = { modele, fichier: `${communs}modeles/${modele}.glb?v=${m.glb.sha256}`, surfaces: m.surfaces ?? [], clips: m.clips };
    if ('porteur' in m) {
      corps.set(m.base, { ...servi, porteur: m.porteur });
      continue;
    }
    if (m.categorie === 'arete' && m.cle.kit) kits.set(m.cle.kit, servi);
    if (m.categorie === 'decor' && m.cle.prop && m.liaison?.mode === 'rigide') decors.set(m.cle.prop, { ...servi, selon: m.selon });
    if (m.categorie === 'vehicule' && m.cle.definition && m.liaison?.mode === 'rigide') vehicules.set(m.cle.definition, { ...servi, selon: m.selon });
  }
  const compressees = new Map(Object.entries(provenance).flatMap(([fichier, { moyenne }]) => (moyenne ? [[fichier.replace(/\.ktx2$/, ''), moyenne] as const] : [])));
  return { textures: `${communs}textures`, fichiers: new Set(Object.keys(provenance)), compressees, kits, decors, vehicules, corps };
}

/** Les pixels de l'écran par pixel d'une immersion de `l` sur `h`. */
const finesseDeLImmersion = (l: number, h: number) => densiteDeLEcran(devicePixelRatio, l * h);
/** Ce que l'appareil peut peindre : un téléphone ou une tablette se mène au doigt. */
const selonLAppareil = (): Pick<Reglages, 'finesse' | 'leger'> => ({ finesse: finesseDeLImmersion, leger: matchMedia('(pointer: coarse)').matches });

export interface Visite {
  scenario: string;
  profil?: string;
  comparer?: string;
  instantDuBestiaire?: Reglages['instantDuBestiaire'];
  vue: string;
  ville?: string;
  filDeVisite?: ReturnType<typeof visiteEnFond>;
  releve?: boolean;
  adresse?: string;
  panorama?: string;
  climat?: ClimatDePartie;
  auPoste?: PresenceAuPoste;
  ecarts?: Ville['ecarts'];
  groupe?: GroupeEnVisite;
  /** Les noms de la carte quand la page prépare elle-même la visite. */
  nomsLocaux?: () => ReadonlyMap<string, string>;
}

/** Le tracé de l'Atelier que montre son aperçu : la ville lue, ses emprises et ses bâtiments en mémoire, son repère et
 *  l'emprise que vise l'œil. */
export interface ApercuDuTrace {
  ville: ReturnType<typeof preparerVilleDuCommun>;
  population?: Population;
  emprises: Emprise[];
  batiments: Batiment[];
  repere: RepereTrace;
  cible: Emprise;
}

/** Les villes servies (`vues/villes.json`), par scénario : leur dossier, leur nom, si leur relevé est servi, et l'id de
 *  leur document. */
export type VillesServies = Record<string, { base: string; label: string; releve: boolean; document: string }>;

export const dossierDuReleve = (ville: string) => `${ville}/releve`;

async function lireLaVisite(base: string, signal: AbortSignal) {
  const [panoramas, adresses, { visiterLaVille }] = await Promise.all([
    lire<Panorama[]>(`${base}/panoramas.json`, signal), lire<AdresseDeVille[]>(`${base}/adresses.json`, signal), import('./visiteDeVille'),
  ]);
  return { base: dossierDuReleve(base), panoramas, adresses, visiterLaVille };
}

async function lireLeClimat(base: string, signal: AbortSignal) {
  const [initial, { climatDeVisite }] = await Promise.all([lire<ClimatInitial>(`${dossierDuReleve(base)}/climat.json`, signal), import('./climatDeVisite')]);
  return { initial, climatDeVisite };
}

export async function lireLaVille(base: string, signal: AbortSignal) {
  return preparerVilleDuCommun(await lire<unknown>(base + '/ville.json', signal));
}

async function preparerLaVisite(base: string, visite: Visite, signal: AbortSignal, avancer?: (part: number) => void) {
  if (!visite.filDeVisite || typeof Worker === 'undefined' || !visiteTransportable()) return lireLaVille(base, signal);
  const chargerVille = async () => {
    const ville = await (await charger(base + '/ville.json', signal)).arrayBuffer();
    signal.throwIfAborted();
    avancer?.(0.01);
    return ville;
  };
  return visite.filDeVisite(chargerVille, visite.groupe?.carnet().portes, signal, () => avancer?.(0.03));
}

/** La scène commune à la planche, aux visites de la carte et à l'aperçu d'un tracé de l'Atelier (`trace`). */
export async function ouvrirLaScene(racine: HTMLElement, visite: Visite, courbe: keyof typeof COURBES, controle: boolean, signal: AbortSignal, planche: boolean, trace?: ApercuDuTrace, avancer?: (part: number) => void) {
  const { scenario: id, vue: nom } = visite;
  const apercu = trace !== undefined;
  const autonome = !!visite.ville && visite.releve === false;
  const fin = new AbortController();
  const [cadrages, ressources, { monterLImmersion, respiration }, ville, preparation, scenarios, climat] = await Promise.all([
    autonome || (apercu && visite.ville) ? undefined : lire<VueDeLOeil[]>(`vues/${id}.json`, signal), servis(signal), import('../immersion/immersion'),
    visite.ville && !autonome && (!apercu || trace.population !== undefined) ? lireLaVisite(visite.ville, signal) : undefined,
    visite.ville ? trace?.ville ?? preparerLaVisite(visite.ville, visite, AbortSignal.any([signal, fin.signal]), avancer) : undefined,
    visite.ville ? undefined : import('../../src/hote/partieDeScenario'),
    visite.ville && !autonome ? lireLeClimat(visite.ville, signal) : undefined,
  ]).finally(() => fin.abort());
  signal.throwIfAborted();
  const respirer = respiration(signal);
  avancer?.(0.05);
  await respirer();
  const donnees = preparation && 'save' in preparation
    ? visiteTransportable()
      ? { ville: { label: preparation.label }, depart: preparation.depart, noms: preparation.noms, ouvrir: () => reprendreLaVisite(preparation) }
      : await lireLaVille(visite.ville!, signal)
    : preparation;
  signal.throwIfAborted();
  const noms = donnees && 'noms' in donnees ? donnees.noms : visite.nomsLocaux?.();
  const rue = ville && !apercu ? document.createElement('div') : racine;
  if (rue !== racine) {
    rue.className = 'rue-de-la-ville';
    racine.append(rue);
  }
  const bestiaire = !donnees && !!plancheDe(id)?.profils;
  const partie = donnees ? donnees.ouvrir(visite.groupe?.carnet().portes) : bestiaire && visite.profil !== undefined
    ? scenarios!.partieDuBestiaire(visite.profil, visite.comparer) : scenarios!.partieDuScenario(id);
  let immersion: ImmersionMontee | undefined;
  function fermer() {
    immersion?.demonter();
    partie.fermer();
  }
  try {
    const etat = partie.etat();
    avancer?.(0.1);
    await respirer();
    const aspect = racine.clientWidth / Math.max(1, racine.clientHeight);
    const prises = trace ? vuesDuTrace(trace.cible, trace.repere, aspect)
      : cadrages ?? vuesDuPlan(etat.scene!, donnees!.depart, aspect);
    const index = Math.max(0, prises.findIndex((v) => v.nom === nom));
    const scene = trace && { ...etat.scene!, emprises: trace.emprises, batiments: trace.batiments };
    // Seule la planche nominative observe sans héros. Un sujet invisible doit pouvoir y être
    // examiné. Le combat et la visite de la rencontre conservent les yeux du groupe.
    const projection = scene ? { ...etat, scene }
      : bestiaire && visite.profil !== undefined ? { ...etat, party: [] } : etat;
    const actionner = portesDuVisiteur(partie, scene);
    const reprise = visite.groupe && ville ? placeDuGroupe(visite.groupe, ville.adresses) : null;
    const depart = apercu ? prises[index].case : reprise ?? ville?.adresses.find((a) => a.id === visite.adresse)?.arrivee ?? prises[index].case;
    const ciel = climat?.climatDeVisite(climat.initial, etat.catalogue, visite.climat);
    const reglages: Reglages = {
      instantDuBestiaire: bestiaire && visite.profil !== undefined ? visite.instantDuBestiaire : undefined,
      climat: ciel?.climat, courbe, controle, apercu, ...selonLAppareil(), depart,
      actionnerLaPorte(porte, pied) {
        const joue = actionner(porte, pied);
        if ('refus' in joue) return joue.refus;
        immersion!.accorderLesPortes(joue.scene);
        visite.groupe?.noter({ portes: joue.scene.flags });
        return null;
      },
    };
    let ecouter: ReturnType<typeof tenirLesParoles> | undefined;
    /** Un habitant se note une fois, à son premier mot. */
    const aborder: Ville['aborder'] = (habitant, adresse) => {
      const id = habitant?.id, connus = visite.groupe?.carnet().habitants;
      if (id !== undefined && connus && !connus.includes(id)) visite.groupe!.noter({ habitants: [...connus, id] });
      ecouter?.(habitant, adresse);
    };
    /** Une ville sans projet a ses gens, sans adresse où les trouver. */
    const habitee = ville ?? (autonome && !apercu ? { base: dossierDuReleve(visite.ville!), adresses: [] } : undefined);
    if (apercu && visite.ville && !autonome && !ville) ressources.releve = dossierDuReleve(visite.ville);
    const montee = immersion = await monterLImmersion(rue, projection, ressources, reglages,
      habitee && { base: habitee.base, adresses: habitee.adresses, population: trace?.population, auPoste: visite.auPoste, ecarts: visite.ecarts, aborder, sOffre: visite.groupe?.sOffre }, (part) => avancer?.(0.1 + 0.9 * part), signal);
    await respirer();
    signal.throwIfAborted();
    if (bestiaire && !montee.cadrerLeBestiaire) throw new Error('Aucun modèle 3D disponible pour cette rencontre du bestiaire.');
    const vues = bestiaire && visite.profil !== undefined ? montee.cadrerLeBestiaire!(visite.profil, prises, aspect, visite.comparer) : prises;
    montee.poser(vues[index]);
    if (habitee) ecouter = tenirLesParoles(racine, montee, visite.groupe, signal);
    if (ville && ciel && !apercu) ville.visiterLaVille({ racine, immersion: montee, trace: dessinDeVille(etat.scene!, montee.adresses), ville: donnees!.ville.label, vues, visite, nommer: noms && ((lieu) => noms.get(lieu)), ciel, signal, planche, panoramas: ville.panoramas, reprise });
    signal.addEventListener('abort', fermer, { once: true });
    return { immersion: montee, ciel, vues, repere: trace?.repere, selection: trace?.cible.id };
  } catch (e) {
    fermer();
    throw e;
  }
}

/** Monte dans `racine` la ville d'un combat au déplacement libre (`TerrainEnVue.libre`), que `plonger` fait voir de haut, sur le
 *  relevé de la ville servie sous l'id de sa scène. MyEdO/game#7456 */
export async function ouvrirLaVilleDuCombat(racine: HTMLElement, etat: NonNullable<TerrainEnVue['libre']>, depart: Reglages['depart'], avancer: (part: number) => void): Promise<ImmersionMontee> {
  const [ressources, villes, { monterLImmersion }] = await Promise.all([servis(), lire<VillesServies>('vues/villes.json'), import('../immersion/immersion')]);
  const ville = villes[etat.scene!.id];
  if (ville?.releve) ressources.releve = dossierDuReleve(ville.base);
  return monterLImmersion(racine, etat, ressources, { courbe: 'aucune', controle: false, ...selonLAppareil(), depart }, undefined, avancer);
}

/** Ouvre `visite` dans `racine`, ce que le groupe y découvre dit à `annoncer` ; rend ce qui note sa place. */
export async function ouvrirLaVisite(racine: HTMLElement, visite: Visite, signal: AbortSignal, avancer: (part: number) => void, annoncer: (texte: string) => void): Promise<() => void> {
  const { immersion } = await ouvrirLaScene(racine, visite, 'aucune', false, signal, false, undefined, avancer);
  if (!visite.groupe) return () => {};
  return suivreLeGroupe(immersion, visite.groupe, () => !racine.closest('[hidden]'), (vus) => annoncer(vus.map(({ quoi, nom }) => t(`ecran.visite.${quoi}`, { nom })).join('. ')), signal);
}

export function proposerLesVues(liens: HTMLElement, { vues, immersion, ciel, repere, selection }: Awaited<ReturnType<typeof ouvrirLaScene>>, signal: AbortSignal) {
  liens.insertAdjacentHTML('beforeend', vues.map((v) => outilDeScene({ nom: v.nom, attrs: `data-vue="${esc(v.nom)}"` })).join(''));
  if (ciel) {
    liens.insertAdjacentHTML('beforeend', outilDeScene({ nom: 'Heure', attrs: 'data-horloge title="Heure et météo" aria-expanded="false"' }));
    ciel.monter(liens, signal);
  }
  liens.addEventListener('click', (e) => {
    const nom = (e.target as HTMLElement).closest<HTMLElement>('[data-vue]')?.dataset.vue;
    const choisie = vues.find((v) => v.nom === nom);
    if (!choisie) return;
    if (repere && selection && choisie.oeilM === undefined) {
      const { origineDuReleve: o, metresPerTile: m } = repere;
      immersion.poserAdresse({ x: o.x + choisie.case.x * m, z: o.z + choisie.case.y * m, lacet: choisie.lacet, tangage: choisie.tangage }, selection);
    } else immersion.poser(choisie);
  }, { signal });
}

/** Monte dans `racine` la planche demandée par `parametres`. */
async function monter(racine: HTMLElement, parametres: URLSearchParams): Promise<void> {
  const id = parametres.get('scenario');
  const vie = new AbortController();
  const villes = await lire<VillesServies>('vues/villes.json', vie.signal);
  const idsDeVille = Object.keys(villes);
  const conflit = idsDeVille.find(plancheDe);
  if (conflit) throw new Error('Scénario déjà présent dans la planche d’immersion : ' + conflit);
  if (!id) {
    const scenarios = [...PLANCHES.filter((p) => !p.profils).map((p) => p.id), ...idsDeVille];
    racine.innerHTML = `<nav class="scenarios-de-l-immersion">${scenarios.map((s) => `<a href="?scenario=${encodeURIComponent(s)}">${esc(villes[s]?.label ?? s)}</a>`).join('')}</nav>`;
    return;
  }
  const ville = idsDeVille.includes(id) ? villes[id] : undefined;
  const base = ville?.base, releve = ville?.releve;
  const courbe = (parametres.get('courbe') ?? 'aucune') as keyof typeof COURBES;
  const controle = parametres.has('controle');
  const profil = plancheDe(id)?.profils ? parametres.get('profil') ?? undefined : undefined;
  const comparer = profil !== undefined ? parametres.get('comparer') ?? undefined : undefined;
  const instantDuBestiaire = profil !== undefined && parametres.has('geste')
    ? { role: parametres.get('geste')!, phase: Number(parametres.get('phase') ?? 0) } : undefined;
  const visite = { scenario: id, profil, comparer, instantDuBestiaire, ville: base, releve, vue: parametres.get('vue') ?? '', panorama: location.hash.slice(1) };
  const scene = await ouvrirLaScene(racine, visite, courbe, controle, vie.signal, true, undefined, (part) => { document.body.dataset.part = String(part); });
  Object.assign(globalThis, { immersion: scene.immersion });
  document.body.dataset.pret = 'oui';
  if (releve) return;
  const liens = document.createElement('nav');
  liens.className = 'vues-de-l-immersion en-scene gs-commandes';
  proposerLesVues(liens, scene, vie.signal);
  racine.append(liens);
}

if (import.meta.main) {
  const racine = document.getElementById('immersion')!;
  monter(racine, new URLSearchParams(location.search || racine.dataset.visite)).catch((erreur: unknown) => {
    const alerte = document.createElement('section');
    alerte.className = 'erreur-de-planche';
    alerte.setAttribute('role', 'alert');
    alerte.textContent = erreur instanceof Error ? erreur.message : String(erreur);
    const retour = document.createElement('a');
    retour.href = '?scenario=' + encodeURIComponent(new URLSearchParams(location.search).get('scenario') ?? '');
    retour.textContent = 'Retour à la visite originale';
    alerte.append(retour);
    racine.replaceChildren(alerte);
  });
}
