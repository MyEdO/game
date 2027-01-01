/**
 * LE SERVEUR MCP DE L'HÔTE TEXTE (#2898 lot D), en sous-processus, par le client du SDK : le lanceur
 * (`scripts/hote-texte.mjs`) annonce ses trois outils et ses instructions, joue une suite de gestes sur le combat d'arène
 * committé (`combat-dome.jsonl`) et l'écrit au fichier ; une partie qu'un autre processus tient lui est refusée, et s'ouvre une fois
 * rendue ; la sienne, qu'il tient à son nom, rejouée de son fichier, rend la même vue, et se rend à sa fermeture. Un argument hors schéma est une erreur
 * d'outil, nommée. stdout ne porte que le protocole : le client échoue sur toute autre ligne.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const LANCEUR = join(RACINE, 'scripts/hote-texte.mjs');
/** Ce qu'un démarrage ou un rejeu peut prendre sur une machine chargée : la borne du test, celle de chaque requête du client. */
const ATTENTE = { timeout: 240_000 };
let dossier: string;

/** Un client connecté à un serveur neuf, ses parties dans `dossier`. */
async function serveur(): Promise<Client> {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [LANCEUR], env: { ...process.env, HOTE_TEXTE_PARTIES: dossier } as Record<string, string>, stderr: 'ignore' }), ATTENTE);
  return client;
}

type Resultat = { content: { type: string; text: string }[]; isError?: boolean; structuredContent?: unknown };
const appeler = async (client: Client, name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args }, undefined, ATTENTE)) as Resultat;

beforeAll(() => {
  dossier = mkdtempSync(join(tmpdir(), 'hote-texte-'));
  copyFileSync(join(RACINE, 'hotes/texte/combat-dome.jsonl'), join(dossier, 'combat.jsonl'));
});
afterAll(() => rmSync(dossier, { recursive: true, force: true }));

describe('le serveur MCP de l’hôte texte', () => {
  it('trois outils ; une suite de gestes s’écrit ; une partie tenue par un autre processus attend la main ; son fichier rejoué rend la même vue', ATTENTE, async () => {
    const partie = { fichier: join(dossier, 'combat.jsonl'), verrou: join(dossier, 'combat.verrou') };
    const rejouee = { fichier: join(dossier, 'rejouee.jsonl'), verrou: join(dossier, 'rejouee.verrou') };
    const client = await serveur();
    try {
      expect((await client.listTools()).tools.map((t) => t.name).sort()).toEqual(['jouer', 'lire', 'nouvelle']);
      expect(client.getInstructions()).toMatch(/\.hote-texte\/<nom>\.jsonl/);

      const lignes = readFileSync(partie.fichier, 'utf8').trimEnd().split('\n').length;
      const visee = await appeler(client, 'jouer', { partie: 'combat', gestes: [{ verbe: 'armerLIntention', args: ['mouvement'] }] });
      expect(visee.isError, visee.content[0].text).toBeFalsy();
      expect(readFileSync(partie.fichier, 'utf8').trimEnd().split('\n'), 'l’intention appliquée n’est pas écrite').toHaveLength(lignes + 1);
      const { pid } = JSON.parse(readFileSync(partie.verrou, 'utf8')) as { pid: number };
      expect([pid > 0, pid === process.pid], 'le serveur la tient à son nom').toEqual([true, false]);

      const horsSchema = await appeler(client, 'jouer', { partie: 'combat', gestes: [{ verbe: 'jetLancer', cible: 'x' }] });
      expect(horsSchema.isError).toBe(true);
      expect(horsSchema.content[0].text).toMatch(/Input validation error/);
      const jouee = await appeler(client, 'lire', { quoi: 'vue' });

      copyFileSync(partie.fichier, rejouee.fichier);
      writeFileSync(rejouee.verrou, JSON.stringify({ pid: process.pid, date: new Date().toISOString() }));
      const tenue = await appeler(client, 'lire', { quoi: 'vue', partie: 'rejouee' });
      expect(tenue.isError).toBe(true);
      expect(tenue.content[0].text).toContain(`erreur permission : la partie rejouee est tenue par le processus ${process.pid}`);
      rmSync(rejouee.verrou);
      const vue = await appeler(client, 'lire', { quoi: 'vue', partie: 'rejouee' });
      expect(vue.isError, vue.content[0].text).toBeFalsy();
      expect(vue.content[0].text, 'deux rejeux, deux vues').toBe(jouee.content[0].text);
      expect(vue.structuredContent, 'le texte seul porte la réponse').toBeUndefined();
      expect(vue.content[0].text, 'le fichier ne garde pas l’intention armée').toMatch(/intention armée : mouvement/);
      // Les tours de l'IA du Round 1 ne se jouent que par la reprise des jetons : sans elle, aucun Round 2.
      expect(vue.content[0].text, 'les jetons ne sont pas repris : le combat n’a pas avancé').toMatch(/^R2 /);
    } finally {
      await client.close();
    }
    expect([existsSync(partie.verrou), existsSync(rejouee.verrou)], 'fermé, il rend la main').toEqual([false, false]);
  });
});
