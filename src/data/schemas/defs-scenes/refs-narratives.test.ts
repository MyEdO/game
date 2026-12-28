/**
 * Le visiteur UNIQUE des références narratives d'un projet (#679) : il trouve chaque clé de
 * `REFERENCES_NARRATIVES` et chaque `stade` là où un projet les porte (entité, Flow de scène, Flow
 * porté, péripétie de carte, stade d'indice) ; `referencesA` et `renommeRef` le lisent ; la FK de la
 * porte (`refsNarrativesPendantes`) aussi.
 */
import { describe, it, expect } from 'vitest';
import { fautesDeSites, lieuDuSite, referencesA, refsNarrativesPendantes, renommeRef, sitesDuProjet } from './refs-narratives';

const narratif = () => ({
  affaires: [{ id: 'aff' }],
  indices: [{ id: 'ind', affaireId: 'aff', stades: [{ id: 'lue', documentId: 'doc' }, { id: 'dechiffree' }] }],
  presetsPnj: [{ id: 'pnj' }],
  documents: [{ id: 'doc' }],
  objets: [],
  etats: [] as { id: string; forme: { kind: 'heros' | 'enum'; valeurs?: { id: string }[] } }[],
  ambitions: [],
  origines: [],
  clotures: [],
});

const scene = () => ({
  id: 'relais',
  label: 'Le relais',
  entities: [{ id: 'e', presetId: 'pnj' }],
  triggers: [{
    id: 't',
    flow: { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'document', documentId: 'doc' } },
      { kind: 'effet', effet: { type: 'revealClue', indiceId: 'ind', stade: 'dechiffree' } },
    ] },
  }],
});

const carte = () => ({ routes: [{ perils: [{ effects: [{ type: 'discreditClue', indiceId: 'ind' }] }] }] });

const projet = () => ({ scenes: [scene(), { id: 'vide', label: 'Vide', entities: [], triggers: [] }], worldMap: carte(), narratif: narratif() });
type Projet = ReturnType<typeof projet>;
const effet = (p: Projet, i: number) => p.scenes[0].triggers[0].flow.etapes[i].effet as Record<string, unknown>;

describe('sitesDuProjet — chaque référence, à son chemin', () => {
  it('entité, Flow de scène, péripétie de carte et stade d’indice', () => {
    const sites = sitesDuProjet(projet()).map((s) => `${s.chemin.join('.')}:${s.cle}=${s.id}`);
    expect(sites).toEqual(expect.arrayContaining([
      'scenes.0.entities.0:presetId=pnj',
      'scenes.0.triggers.0.flow.etapes.0.effet:documentId=doc',
      'scenes.0.triggers.0.flow.etapes.1.effet:indiceId=ind',
      'scenes.0.triggers.0.flow.etapes.1.effet:stade=dechiffree',
      'worldMap.routes.0.perils.0.effects.0:indiceId=ind',
      'narratif.indices.0:affaireId=aff',
      'narratif.indices.0.stades.0:documentId=doc',
    ]));
  });
});

describe('referencesA — qui désigne une entrée', () => {
  it('un document : la scène ET le stade qui le portent, lieux nommés', () => {
    const p = projet();
    const sites = referencesA(p, { registre: 'documents', id: 'doc' }, []);
    expect(sites.map((s) => lieuDuSite(p, s))).toEqual([{ racine: 'scene', nom: 'Le relais' }, { racine: 'registre', registre: 'indices', entree: p.narratif.indices[0] }]);
  });

  it('un stade : seul le site `stade` de CET indice', () => {
    const sites = referencesA(projet(), { registre: 'indices', id: 'ind', sous: 'dechiffree' }, []);
    expect(sites.map((s) => s.chemin.join('.'))).toEqual(['scenes.0.triggers.0.flow.etapes.1.effet']);
  });

  it('une entrée que rien ne désigne : aucun site', () => {
    expect(referencesA(projet(), { registre: 'presetsPnj', id: 'autre' }, [])).toEqual([]);
  });
});

describe('renommeRef — le renommage propagé, PUR', () => {
  it('un indice renommé : scène, carte réécrites ; racines intactes non copiées ; l’original inchangé', () => {
    const p = projet();
    const r = renommeRef(p, { registre: 'indices', id: 'ind' }, 'ind2', []);
    expect(referencesA(r, { registre: 'indices', id: 'ind2' }, []).length).toBe(2);
    expect(referencesA(r, { registre: 'indices', id: 'ind' }, [])).toEqual([]);
    expect(r.scenes[1]).toBe(p.scenes[1]);
    expect(r.narratif).toBe(p.narratif);
    expect(referencesA(p, { registre: 'indices', id: 'ind' }, []).length).toBe(2);
  });

  it('une valeur d’état renommée : la valeur posée (`poserEtat.valeur`) et comparée (`etat.value`) de CET état bougent, pas une homonyme', () => {
    const p = projet();
    p.scenes[1].triggers = [{ id: 'u', when: { kind: 'etat', etat: 'issue', value: 'relache' }, flow: { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'poserEtat', etat: 'issue', value: 'relache' } },
      { kind: 'effet', effet: { type: 'poserEtat', etat: 'autre', value: 'relache' } },
    ] } }] as never;
    expect(referencesA(p, { registre: 'etats', id: 'issue', sous: 'relache' }, []).map((x) => `${x.chemin.join('.')}:${'cle' in x ? x.cle : ''}`))
      .toEqual(['scenes.1.triggers.0.flow.etapes.0.effet:valeur', 'scenes.1.triggers.0.when:value']);
    const r = renommeRef(p, { registre: 'etats', id: 'issue', sous: 'relache' }, 'libere', []);
    const t = (r.scenes[1].triggers as unknown as { when: unknown; flow: { etapes: { effet: unknown }[] } }[])[0];
    expect(t.when).toEqual({ kind: 'etat', etat: 'issue', value: 'libere' });
    expect(t.flow.etapes.map((x) => x.effet)).toEqual([{ type: 'poserEtat', etat: 'issue', valeur: 'libere' }, { type: 'poserEtat', etat: 'autre', valeur: 'relache' }]);
  });

  it('un stade renommé : seul le `stade` de l’Effect bouge', () => {
    const r = renommeRef(projet(), { registre: 'indices', id: 'ind', sous: 'dechiffree' }, 'traduite', []);
    expect(r.scenes[0].triggers[0].flow.etapes[1].effet).toEqual({ type: 'revealClue', indiceId: 'ind', stade: 'traduite' });
  });
});

describe('fautes — la FK de la porte lit le MÊME visiteur', () => {
  it('id vide : « aucun document choisi » ; id inconnu : nommé', () => {
    const p = projet();
    effet(p, 0).documentId = '';
    p.scenes[0].entities[0].presetId = 'fantome';
    const messages = refsNarrativesPendantes(p, narratif()).map((f) => f.message);
    expect(messages).toContain('aucun document choisi : choisissez-en un au sélecteur (narratif.documents).');
    expect(messages.some((m) => m.includes('« fantome »'))).toBe(true);
  });

  it('réf VIDE : absence chez l’entité et le stade (#1882, leur schéma en juge), faute chez l’Effect qui l’exige', () => {
    const p = projet();
    p.scenes[0].entities[0].presetId = '';
    (p.narratif.indices[0].stades[0] as Record<string, unknown>).documentId = '';
    effet(p, 0).documentId = '';
    expect(fautesDeSites(sitesDuProjet(p), narratif()).map((f) => f.chemin.join('.'))).toEqual(['scenes.0.triggers.0.flow.etapes.0.effet.documentId']);
  });

  it('l’Ambition d’une compagnie de départ : site à son chemin, inconnue nommée, renommée avec son entrée (MyEdO/game#7020)', () => {
    const p = { ...projet(), worldMap: { ...carte(), places: [{ id: 'cap', compagnies: [{ label: 'Défricheurs', ambitionId: 'huatl' }] }] } };
    expect(sitesDuProjet(p).map((x) => `${x.chemin.join('.')}:${x.cle}=${x.id}`)).toContain('worldMap.places.0.compagnies.0:ambitionId=huatl');
    expect(refsNarrativesPendantes(p, narratif()).map((f) => f.message).filter((m) => m.includes('« huatl »')).length).toBe(1);
    expect(renommeRef(p, { registre: 'ambitions', id: 'huatl' }, 'huatl-2', []).worldMap.places[0].compagnies[0].ambitionId).toBe('huatl-2');
  });

  it('l’établissement d’un lieu et ses offres : condition d’accès et Flow, sites à leur chemin, renommés avec leur entrée', () => {
    const revele = { type: 'revealClue', indiceId: 'ind', stade: 's1' };
    const offre = { id: 'carte', label: 'La carte', when: { kind: 'clue', indiceId: 'ind' }, flow: { kind: 'effet', effet: revele } };
    const p = { ...projet(), worldMap: { places: [{ id: 'cap', services: [{ id: 'atelier', when: { kind: 'clue', indiceId: 'ind' }, offres: [offre] }] }] } };
    const service = 'worldMap.places.0.services.0';
    expect(sitesDuProjet(p).filter((x) => x.cle === 'indiceId').map((x) => x.chemin.join('.')))
      .toEqual(expect.arrayContaining([`${service}.when`, `${service}.offres.0.when`, `${service}.offres.0.flow.effet`]));
    expect(renommeRef(p, { registre: 'indices', id: 'ind' }, 'ind-2', []).worldMap.places[0].services[0].offres[0].flow.effet.indiceId).toBe('ind-2');
  });

  it('ce que rapporte un lieu : son Flow, sites à leur chemin, renommés avec leur entrée (MyEdO/game#7431)', () => {
    const rapporte = { kind: 'si', condition: { kind: 'clue', indiceId: 'ind' }, alors: { kind: 'effet', effet: { type: 'revealClue', indiceId: 'ind', stade: 's1' } } };
    const p = { ...projet(), worldMap: { places: [{ id: 'cap', rapporte }] } };
    expect(sitesDuProjet(p).filter((x) => x.cle === 'indiceId').map((x) => x.chemin.join('.')))
      .toEqual(expect.arrayContaining(['worldMap.places.0.rapporte.condition', 'worldMap.places.0.rapporte.alors.effet']));
    expect(renommeRef(p, { registre: 'indices', id: 'ind' }, 'ind-2', []).worldMap.places[0].rapporte).toMatchObject({ condition: { indiceId: 'ind-2' }, alors: { effet: { indiceId: 'ind-2' } } });
  });

  it('stade inconnu de son indice', () => {
    const p = projet();
    effet(p, 1).stade = 'brulee';
    expect(fautesDeSites(sitesDuProjet(p), narratif()).map((f) => f.message)).toEqual(["stade inconnu « brulee » de l'indice « ind »."]);
  });

  it('l’intrigue d’un objectif : sa cible, sa condition de solde et ses cadres, renommés avec leur entrée (MyEdO/game#7489)', () => {
    const vue = { kind: 'clue', indiceId: 'ind' };
    const pose = { type: 'setObjective', id: 'pacte', when: vue, intrigue: { target: { presetId: 'pnj' }, cadres: [{ when: vue, dr: 1, label: 'x' }] } };
    const p = { ...projet(), worldMap: { places: [{ id: 'cap', rapporte: { kind: 'effet', effet: pose } }] } };
    const ici = 'worldMap.places.0.rapporte.effet';
    expect(sitesDuProjet(p).map((x) => `${x.chemin.join('.')}:${x.cle}`))
      .toEqual(expect.arrayContaining([`${ici}.intrigue.target:presetId`, `${ici}.quand:indiceId`, `${ici}.intrigue.cadres.0.when:indiceId`]));
    expect(refsNarrativesPendantes(p, { ...narratif(), presetsPnj: [] }).map((f) => f.chemin.join('.'))).toContain(`${ici}.intrigue.target.presetId`);
    expect(renommeRef(p, { registre: 'presetsPnj', id: 'pnj' }, 'dame', []).worldMap.places[0].rapporte.effet.intrigue.target.presetId).toBe('dame');
  });
});
