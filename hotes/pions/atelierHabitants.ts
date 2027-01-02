import type { OperationsDuTrace } from '../../src/hote/traceDeVille';
import { estPostureDebout, POSTURE_PAR_DEFAUT, POSTURES_DEBOUT } from '../../src/lib/tenueDesHabitants';
import type { AdresseDeVille, Catalogue, EvenementDeVille, gardeRobeDuModele, Habitant, Modele, Population } from '../immersion/immersion';
import { dossierDuReleve, lire } from './immersion';

/** Le relevé du dépôt ; `vies` et `quartiers`, ceux du peuplement de la ville, si elle en a un. */
type Releve = Population & { empreinte: number; peuplement?: { vies: { id: string; label: string; famille?: string }[]; quartiers: { id: string; label: string }[] } };
type Tenue = Awaited<ReturnType<typeof gardeRobeDuModele>>;
type Emploi = NonNullable<Habitant['emploi']>;
type Lieu = NonNullable<EvenementDeVille['tournee']>[number];
/** Ce qu'un menu propose, par groupe : des valeurs et leur libellé. */
type Choix = ReadonlyMap<string, readonly (readonly [valeur: string, libelle: string])[]>;

const SORTIES: Record<keyof NonNullable<Habitant['habitudes']>, string> = { taverne: 'Taverne', temple: 'Temple', marche: 'Marché', promenade: 'Promenade', jeu: 'Jeu' };
const sorties = Object.keys(SORTIES) as (keyof typeof SORTIES)[];
const ATTRIBUE = 'Attribué par la ville';

/** Un lieu, écrit en une valeur de menu : `adresse/pont`, `place/etal`. */
const enValeur = (lieu: Lieu) => Object.entries(lieu)[0].join('/');
const enLieu = (valeur: string) => { const i = valeur.indexOf('/'); return { [valeur.slice(0, i)]: valeur.slice(i + 1) } as unknown as Lieu; };
const ouvrageDe = (emploi?: Emploi) => (emploi && 'ou' in emploi ? emploi.ou : emploi && 'tournee' in emploi ? emploi.tournee : []);
/** Les lieux que dit la fiche de `h`, sous ce qu'il y fait ; `evenements`, le nom de chaque événement. */
const lieuxDe = ({ logis, emploi, habitudes, evenements: parts }: Habitant, evenements: ReadonlyMap<string, string>): [string, readonly Lieu[]][] => [
  ['Logis', logis ? [logis] : []], ['Ouvrage', ouvrageDe(emploi)], ...sorties.map((s): [string, readonly Lieu[]] => [SORTIES[s], habitudes?.[s] ?? []]),
  ...(parts ?? []).map(({ id, tournee }): [string, readonly Lieu[]] => ['Événement « ' + evenements.get(id) + ' »', tournee ?? []]),
];
const seTientA = (lieux: readonly Lieu[], id: string) => lieux.some((lieu) => 'place' in lieu && lieu.place === id);

/** La `fiche` d'un habitant de `releve`, ses liens et les places où il se tient ; `evenements`, le nom de chaque événement de la ville. */
function formulaire(fiche: Habitant, { habitants, places, peuplement }: Releve, modele: Modele, tenue: Tenue, cat: Catalogue, adresses: Map<string, AdresseDeVille>, evenements: ReadonlyMap<string, string>, trace: OperationsDuTrace) {
  const { libelleDe, estFormeDeTete, formeDeTeteSchema, libelleDeValeur, lireLesPlacesDeVille, pieceRacine } = trace;
  const connues = lireLesPlacesDeVille(places, adresses);
  const label = (id: string) => libelleDe('gardeRobe', id, cat);
  const formes = modele.formesDeTete?.filter(estFormeDeTete) ?? [];
  const siennes = [...connues.values()].flatMap((place) => {
    const usages = lieuxDe(fiche, evenements).filter(([, lieux]) => seTientA(lieux, place.id)).map(([usage]) => usage);
    return usages.length ? [{ place, usages, autres: habitants.filter((h) => h.id !== fiche.id && lieuxDe(h, evenements).some(([, lieux]) => seTientA(lieux, place.id))).map((h) => h.nom) }] : [];
  });
  const axes = { x: 'X (m)', z: 'Z (m)', lacet: 'Lacet (°)' } as const;
  const portees = (fiche.pieces ?? []).map((id) => fiche.variantesPieces?.[id]?.id ?? id);
  const pieces = new Set([...portees, ...tenue.pieces]);
  for (const id of portees) {
    if (!tenue.pieces.includes(id) && !tenue.pieces.includes(pieceRacine(id, cat)!.id)) {
      throw new Error('Pièce absente du modèle : ' + id);
    }
  }
  if (fiche.coiffure && !tenue.coiffures.includes(fiche.coiffure.id)) throw new Error('Coiffure absente du modèle.');
  const panneau = document.createElement('fieldset');
  panneau.className = 'ae-acces';
  function champ<T extends HTMLElement>(parent: HTMLElement, nom: string, controle: T) {
    const ligne = document.createElement('label');
    ligne.append(nom + ' ', controle);
    parent.append(ligne);
    return controle;
  }
  function titre(texte: string) {
    const h = document.createElement('h3');
    h.textContent = texte;
    panneau.append(h);
  }
  function dimensions(texte: string) {
    titre(texte);
    const groupe = document.createElement('div');
    groupe.className = 'ae-dimensions';
    panneau.append(groupe);
    return (nom: string, valeur: number) => {
      const entree = champ(groupe, nom, document.createElement('input'));
      entree.type = 'number';
      entree.step = 'any';
      entree.value = String(valeur);
      return entree;
    };
  }
  function groupeDeChamps() {
    const groupe = document.createElement('div');
    groupe.className = 'ae-acces';
    panneau.append(groupe);
    return groupe;
  }
  /** Un menu de `choix` réglé sur `valeur`, gardée même s'il ne la propose pas ; `vide` nomme ce que vaut l'absence de choix. */
  function menu(parent: HTMLElement, nom: string, cle: string, choix: Choix, valeur: string, vide?: string) {
    const controle = champ(parent, nom, document.createElement('select'));
    controle.dataset[cle] = '';
    if (vide !== undefined) controle.add(new Option(vide, ''));
    for (const [titre, options] of choix) {
      const groupe = document.createElement('optgroup');
      groupe.label = titre;
      groupe.append(...options.map(([v, libelle]) => new Option(libelle, v)));
      controle.append(...(titre ? [groupe] : groupe.children));
    }
    controle.value = valeur;
    if (controle.value !== valeur || controle.selectedIndex < 0) controle.add(new Option(valeur ? valeur + ' (hors des listes)' : 'À choisir', valeur, false, true));
    return controle;
  }
  /** Des menus de `choix`, un par valeur et un vide de plus, qui s'ajoute au suivant dès qu'on le règle. */
  function suite(parent: HTMLElement, nom: string, cle: string, choix: Choix, valeurs: readonly string[], vide: string) {
    const menus: HTMLSelectElement[] = [];
    function ajouter(valeur: string) {
      const rang = menus.length, controle = menu(parent, rang ? nom + ' (' + (rang + 1) + ')' : nom, cle, choix, valeur, rang ? 'Aucun autre' : vide);
      if (rang) menus[rang - 1].closest('label')!.after(controle.closest('label')!);
      menus.push(controle);
      controle.onchange = () => { if (menus[menus.length - 1].value) ajouter(''); };
    }
    for (const valeur of [...valeurs, '']) ajouter(valeur);
    return () => [...new Set(menus.flatMap((m) => m.value || []))];
  }
  const nom = champ(panneau, 'Nom', document.createElement('input'));
  nom.type = 'text';
  nom.dataset.nomHabitant = '';
  const metier = champ(panneau, 'Métier affiché', document.createElement('input'));
  metier.type = 'text';
  metier.dataset.metierHabitant = '';
  metier.value = fiche.metier;
  nom.value = fiche.nom;
  const posture = champ(panneau, 'Posture debout', document.createElement('select'));
  posture.dataset.posture = '';
  const initiale = fiche.posture ?? POSTURE_PAR_DEFAUT;
  for (const [id, libelle] of Object.entries(POSTURES_DEBOUT)) posture.add(new Option(libelle, id, false, id === initiale));
  const repliques = champ(panneau, 'Répliques (une par ligne)', document.createElement('textarea'));
  repliques.dataset.repliques = '';
  repliques.rows = 5;
  repliques.value = fiche.repliques.join('\n');
  const appel = champ(panneau, 'Appel aux passants', document.createElement('input'));
  appel.type = 'text';
  appel.dataset.appel = '';
  appel.value = fiche.appel ?? '';
  const coiffures = champ(panneau, 'Coiffure', document.createElement('select'));
  coiffures.dataset.coiffure = '';
  coiffures.add(new Option('Par défaut', ''));
  for (const id of tenue.coiffures) coiffures.add(new Option(label(id), id, false, id === fiche.coiffure?.id));
  titre('Liens');
  const liens = groupeDeChamps(), listeDe = (entrees: readonly { id: string; label: string }[]): Choix => new Map([['', entrees.map(({ id, label }) => [id, label] as const)]]);
  const vies = new Map<string, (readonly [string, string])[]>();
  for (const { id, label, famille = 'Sans métier' } of peuplement?.vies ?? []) vies.set(famille, [...vies.get(famille) ?? [], [id, label]]);
  const vie = peuplement && menu(liens, 'Métier ou situation', 'vie', vies, fiche.vie ?? '');
  const quartier = peuplement && menu(liens, 'Quartier', 'quartier', listeDe(peuplement.quartiers), fiche.quartier ?? '');
  const lieux: Choix = new Map([
    ['Adresses', [...adresses.values()].map((a) => [enValeur({ adresse: a.id }), a.nom] as const)],
    ['Places', [...connues.values()].map(({ id, adresse }) => [enValeur({ place: id }), adresse === undefined ? id : adresses.get(adresse)!.nom + ' · ' + id] as const)],
  ]);
  const logis = menu(liens, 'Logis', 'logis', lieux, fiche.logis ? enValeur(fiche.logis) : '', ATTRIBUE);
  const { emploi } = fiche;
  const genre = menu(liens, 'Ouvrage', 'emploi', new Map([['', [['ou', 'Tient un lieu'], ['tournee', 'Va d’un lieu à l’autre'], ['hors', 'Travaille hors de la ville']]]]),
    emploi ? (['hors', 'tournee', 'ou'] as const).find((g) => g in emploi) ?? '' : '', ATTRIBUE);
  const lieuxDOuvrage = groupeDeChamps(), ouvrage = suite(lieuxDOuvrage, 'Lieu d’ouvrage', 'ouvrage', lieux, ouvrageDe(emploi).map(enValeur), 'À choisir');
  const accorderLOuvrage = () => { lieuxDOuvrage.hidden = genre.value !== 'ou' && genre.value !== 'tournee'; };
  genre.onchange = accorderLOuvrage;
  accorderLOuvrage();
  const journees = suite(groupeDeChamps(), 'Journée type', 'journee', listeDe(cat['journees-types.json'] ?? []), fiche.journees ?? [], ATTRIBUE);
  titre('Sorties');
  const habitudes = sorties.map((s) => [s, suite(groupeDeChamps(), SORTIES[s], s, lieux, (fiche.habitudes?.[s] ?? []).map(enValeur), ATTRIBUE)] as const);
  titre('Vêtements');
  for (const id of pieces) {
    const casePiece = champ(panneau, label(id), document.createElement('input'));
    casePiece.type = 'checkbox';
    casePiece.dataset.piece = '';
    casePiece.value = id;
    casePiece.checked = portees.some((p) => p === id);
  }
  if (formes.length) {
    const poids = dimensions('Visage');
    for (const id of formes) {
      const entree = poids(libelleDeValeur(formeDeTeteSchema, id), fiche.formesDeTete?.[id] ?? 0);
      entree.dataset.forme = id;
      entree.min = '0';
      entree.max = '1';
    }
  }
  for (const { place, usages, autres } of siennes) {
    const position = dimensions('Place · ' + usages.join(', ') + (autres.length ? ' · aussi à ' + autres.join(', ') : ''));
    for (const [axe, libelle] of Object.entries(axes)) {
      position(libelle, place[axe as keyof typeof axes]).dataset.place = place.id + '/' + axe;
    }
  }
  const enregistrer = document.createElement('button');
  enregistrer.type = 'button';
  enregistrer.dataset.enregistrerHabitant = '';
  enregistrer.textContent = 'Enregistrer la fiche';
  panneau.append(enregistrer);
  const entree = (sel: string) => panneau.querySelector<HTMLInputElement>(sel)!;
  function saisir() {
    const habitant = structuredClone(fiche);
    habitant.nom = nom.value.trim();
    habitant.metier = metier.value.trim();
    if (!estPostureDebout(posture.value)) throw new Error('Choisissez une posture debout.');
    if (posture.value !== initiale) {
      if (posture.value === POSTURE_PAR_DEFAUT) delete habitant.posture;
      else habitant.posture = posture.value;
    }
    habitant.repliques = repliques.value.split('\n').filter((ligne) => ligne.trim());
    if (appel.value.trim()) habitant.appel = appel.value.trim();
    else delete habitant.appel;
    if (!habitant.nom) throw new Error('Renseignez le nom.');
    if (!habitant.metier) throw new Error('Renseignez le métier affiché.');
    if (!habitant.repliques.length) throw new Error('Renseignez au moins une réplique.');
    if (vie && quartier) {
      if (!vie.value || !quartier.value) throw new Error('Choisissez un métier ou une situation, et un quartier.');
      Object.assign(habitant, { vie: vie.value, quartier: quartier.value });
    }
    if (logis.value) habitant.logis = enLieu(logis.value);
    else delete habitant.logis;
    if (!genre.value) delete habitant.emploi;
    else if (genre.value === 'hors') habitant.emploi = { hors: true };
    else {
      const tenus = ouvrage().map(enLieu);
      if (!tenus.length) throw new Error('Choisissez au moins un lieu d’ouvrage.');
      habitant.emploi = { ...(emploi && 'armes' in emploi && { armes: emploi.armes }), ...(genre.value === 'ou' ? { ou: tenus } : { tournee: tenus }) };
    }
    const choisies = journees(), allees = habitudes.flatMap(([s, lire]) => { const la = lire(); return la.length ? [[s, la.map(enLieu)] as const] : []; });
    if (choisies.length) habitant.journees = choisies;
    else delete habitant.journees;
    if (allees.length) habitant.habitudes = Object.fromEntries(allees);
    else delete habitant.habitudes;
    const coiffure = coiffures.value;
    if (coiffure) habitant.coiffure = { id: coiffure } as Habitant['coiffure'];
    else delete habitant.coiffure;
    const choix = [...panneau.querySelectorAll<HTMLInputElement>('[data-piece]:checked')].map((c) => c.value);
    const racines = choix.map((id) => pieceRacine(id, cat)!.id);
    if (new Set(racines).size !== racines.length) throw new Error('Sélectionnez une seule version de chaque pièce.');
    if (racines.length || fiche.pieces) habitant.pieces = racines;
    const retenues = Object.fromEntries(choix.flatMap((id, i) => id === racines[i] ? [] : [[racines[i], { id }]]));
    if (Object.keys(retenues).length) habitant.variantesPieces = retenues as Habitant['variantesPieces'];
    else delete habitant.variantesPieces;
    for (const id of formes) {
      const valeur = entree(`[data-forme="${id}"]`).valueAsNumber;
      if (valeur !== 0 || fiche.formesDeTete?.[id] !== undefined) (habitant.formesDeTete ??= {})[id] = valeur;
    }
    const auChamp = (id: string, axe: keyof typeof axes) => entree(`[data-place="${id}/${axe}"]`).valueAsNumber;
    const deplacees = siennes.map(({ place }) => ({ ...place, x: auChamp(place.id, 'x'), z: auChamp(place.id, 'z'), lacet: auChamp(place.id, 'lacet') }))
      .filter((p) => { const { x, z, lacet } = connues.get(p.id)!; return p.x !== x || p.z !== z || p.lacet !== lacet; });
    lireLesPlacesDeVille(deplacees, adresses);
    return { habitant, places: deplacees };
  }
  return { panneau, saisir, enregistrer };
}

export function monterAtelierHabitants(racine: HTMLElement, id: string, base: string, cat: Catalogue, trace: OperationsDuTrace) {
  const volet = racine.querySelector<HTMLDetailsElement>('[data-habitants]')!;
  const chemin = 'villes/' + encodeURIComponent(id) + '/habitants';
  const dossier = dossierDuReleve(base);
  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  const liste = document.createElement('select');
  liste.setAttribute('aria-label', 'Habitant par nom et métier');
  const fiche = document.createElement('div');
  volet.append(liste, fiche, message);
  volet.hidden = false;
  let charge = false;
  async function tenter(action: () => Promise<void>) {
    liste.disabled = true;
    try {
      await action();
    } catch (e) {
      message.textContent = 'Impossible de terminer. ' + (e instanceof Error ? e.message : String(e));
    } finally {
      liste.disabled = false;
    }
  }
  async function lireLaPopulation(signal?: AbortSignal): Promise<Releve | undefined> {
    const reponse = await fetch(chemin, { signal, cache: 'no-cache' });
    if (reponse.status === 404) {
      volet.hidden = true;
      return undefined;
    }
    if (!reponse.ok) throw new Error('Lecture des habitants impossible (HTTP ' + reponse.status + ').');
    const releve: Releve = await reponse.json();
    if (!Array.isArray(releve?.habitants) || !Array.isArray(releve.places) || !Number.isInteger(releve.empreinte)) throw new Error('Relevé des habitants invalide.');
    volet.hidden = false;
    return releve;
  }
  async function ouvrir() {
    message.textContent = 'Lecture des habitants…';
    const releve = await lireLaPopulation();
    if (!releve) return;
    if (!releve.habitants.length) {
      message.textContent = 'Aucun habitant dans ce relevé.';
      return;
    }
    const [{ gardeRobeDuModele, lireAuReleve, lireLesEvenements, modelesDesHabitants, verifierHabitant }, catalogue, lieux] = await Promise.all([
      import('../immersion/immersion'),
      lire<{ modeles: Modele[] }>(dossier + '/habitants/index.json'), lire<AdresseDeVille[]>(base + '/adresses.json'),
    ]);
    const bruts = await lireAuReleve<EvenementDeVille[]>(dossier + '/evenements.json');
    const adresses = new Map(lieux.map((a) => [a.id, a])), places = trace.lireLesPlacesDeVille(releve.places, adresses);
    const evenements = new Map(lireLesEvenements(bruts ?? [], releve.habitants, (lieu) => ('adresse' in lieu ? adresses.has(lieu.adresse) : !('place' in lieu) || places.has(lieu.place))).map((e) => [e.id, e.nom]));
    const modeles = modelesDesHabitants(releve.habitants, catalogue, cat);
    const tenues = new Map<string, Tenue>();
    let courant: Releve = releve;
    function afficher(population: Releve, choix = '') {
      courant = population;
      liste.replaceChildren(new Option('Choisir un habitant…', ''));
      for (const h of courant.habitants) liste.add(new Option(h.nom + ' · ' + h.metier + ' (' + h.id + ')', h.id));
      liste.value = choix;
    }
    afficher(releve);
    message.textContent = '';
    async function choisir(h: Habitant) {
      const { modele } = verifierHabitant(h, modeles, cat);
      const tenue = tenues.get(modele.id) ?? await gardeRobeDuModele(dossier, modele, cat);
      tenues.set(modele.id, tenue);
      const { panneau, saisir, enregistrer } = formulaire(h, courant, modele, tenue, cat, adresses, evenements, trace);
      fiche.replaceChildren(panneau);
      message.textContent = '';
      enregistrer.onclick = () => void tenter(async () => {
        const { habitant, places } = saisir();
        verifierHabitant(habitant, modeles, cat);
        panneau.disabled = true;
        message.textContent = 'Enregistrement…';
        try {
          const r = await fetch(chemin, { method: 'PUT', body: JSON.stringify({ empreinte: courant.empreinte, habitant, places }) });
          const resultat = await r.json();
          if (!r.ok) throw new Error(resultat.raison ?? 'Écriture refusée.');
          const suite = await lire<Releve>(chemin);
          const relu = suite.habitants.find((f) => f.id === h.id);
          if (!relu || suite.empreinte !== resultat.empreinte) throw new Error('Le relevé a changé pendant la relecture.');
          afficher(suite, h.id);
          await choisir(relu);
          message.textContent = 'Fiche enregistrée et relue.';
        } finally {
          panneau.disabled = false;
        }
      });
    }
    liste.onchange = () => void tenter(async () => {
      fiche.replaceChildren();
      const h = courant.habitants.find((f) => f.id === liste.value);
      message.textContent = h ? 'Lecture du modèle…' : '';
      if (h) await choisir(h);
    });
  }
  volet.ontoggle = () => {
    if (!volet.open || charge) return;
    charge = true;
    void tenter(async () => {
      try { await ouvrir(); } catch (e) { charge = false; throw e; }
    });
  };
  return lireLaPopulation;
}
