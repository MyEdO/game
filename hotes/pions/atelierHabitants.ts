import type { OperationsDuTrace } from '../../src/hote/traceDeVille';
import { estPostureDebout, POSTURE_PAR_DEFAUT, POSTURES_DEBOUT } from '../../src/lib/tenueDesHabitants';
import type { AdresseDeVille, Catalogue, EvenementDeVille, gardeRobeDuModele, Habitant, Modele, Population } from '../immersion/immersion';
import { dossierDuReleve, lire } from './immersion';

type Releve = Population & { empreinte: number };
type Tenue = Awaited<ReturnType<typeof gardeRobeDuModele>>;
const heure = (m: number) => Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0');

/** La `fiche` d'un habitant de `population`, et les places où il se tient ; `auxHeures` donne à un horaire de la fiche les heures de l'événement qu'il nomme. */
function formulaire(fiche: Habitant, { habitants, places }: Population, modele: Modele, tenue: Tenue, cat: Catalogue, adresses: Map<string, AdresseDeVille>, auxHeures: (horaire: unknown) => unknown, trace: OperationsDuTrace) {
  const { libelleDe, estFormeDeTete, formeDeTeteSchema, libelleDeValeur, lireLesHorairesDeVille, lireLesPlacesDeVille, pieceRacine } = trace;
  const connues = lireLesPlacesDeVille(places, adresses), horaires = (fiche.horaires as unknown[]).flatMap((h) => lireLesHorairesDeVille(fiche.id, [auxHeures(h)], adresses, connues));
  const label = (id: string) => libelleDe('gardeRobe', id, cat);
  const formes = modele.formesDeTete?.filter(estFormeDeTete) ?? [];
  const nommees = ({ horaires }: Habitant) => (horaires as { tournee?: { place?: string }[] }[]).map(({ tournee }) => new Set(tournee?.flatMap((etape) => etape.place ?? [])));
  const siennes = [...new Set(nommees(fiche).flatMap((tenues) => [...tenues]))].map((id) => ({
    place: connues.get(id)!, heures: horaires.filter((_, i) => nommees(fiche)[i].has(id)).map(({ debut, fin }) => heure(debut) + ' – ' + heure(fin)),
    autres: habitants.filter((h) => h.id !== fiche.id && nommees(h).some((tenues) => tenues.has(id))).map((h) => h.nom),
  }));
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
  const nom = champ(panneau, 'Nom', document.createElement('input'));
  nom.type = 'text';
  nom.dataset.nomHabitant = '';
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
  for (const { place, heures, autres } of siennes) {
    const position = dimensions('Place · ' + heures.join(', ') + (autres.length ? ' · aussi à ' + autres.join(', ') : ''));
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
    if (!estPostureDebout(posture.value)) throw new Error('Choisissez une posture debout.');
    if (posture.value !== initiale) {
      if (posture.value === POSTURE_PAR_DEFAUT) delete habitant.posture;
      else habitant.posture = posture.value;
    }
    habitant.repliques = repliques.value.split('\n').filter((ligne) => ligne.trim());
    if (appel.value.trim()) habitant.appel = appel.value.trim();
    else delete habitant.appel;
    if (!habitant.nom) throw new Error('Renseignez le nom.');
    if (!habitant.repliques.length) throw new Error('Renseignez au moins une réplique.');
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
    const [{ auxHeuresDe, gardeRobeDuModele, lireAuReleve, lireLesEvenements, modelesDesHabitants, verifierHabitant }, catalogue, lieux] = await Promise.all([
      import('../immersion/immersion'),
      lire<{ modeles: Modele[] }>(dossier + '/habitants/index.json'), lire<AdresseDeVille[]>(base + '/adresses.json'),
    ]);
    const bruts = await lireAuReleve<EvenementDeVille[]>(dossier + '/evenements.json');
    const adresses = new Map(lieux.map((a) => [a.id, a])), evenements = lireLesEvenements(bruts ?? [], adresses, trace.lireLesPlacesDeVille(releve.places, adresses));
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
      const { panneau, saisir, enregistrer } = formulaire(h, courant, modele, tenue, cat, adresses, (horaire) => auxHeuresDe(h.id, horaire, evenements), trace);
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
