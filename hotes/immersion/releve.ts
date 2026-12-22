export async function lireLeReleve<T>(adresse: string, signal: AbortSignal): Promise<T> {
  const reponse = await fetch(adresse, { signal, cache: 'no-cache' });
  if (!reponse.ok) throw new Error(`Relevé inaccessible (${reponse.status}) : ${adresse}`);
  return reponse.json();
}
