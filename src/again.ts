/** Right after a new version went out, some of the site's servers do not have its files yet: asks again, for about 15 s. */
export async function again<T>(get: () => Promise<T>, first = 500): Promise<T> {
  for (let wait = first; ; wait *= 2) try { return await get(); } catch (e) { if (wait > first * 16) throw e; await new Promise((done) => setTimeout(done, wait)); }
}
