/** Small neutral pictograms; the article's actual name is always shown beside it. */
export function ArticleIcon({name}: {name: string}) {
  const label = name.toLowerCase();
  const path = /shalwar|salwar|trouser|pant/.test(label) ? 'M7 3h10l2 18h-5l-2-11-2 11H5L7 3Z' : /dupatta|scarf|shawl/.test(label) ? 'M5 4h14v13H5z M5 17v3m4-3v3m6-3v3m4-3v3M8 7l8 7m0-7-8 7' : /shirt|kurta|kameez|top/.test(label) ? 'M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3-4 3-4-3Z' : 'M4 5h13a3 3 0 0 1 3 3v12H7a3 3 0 0 1-3-3V5Zm0 0a3 3 0 0 1 3 3v9a3 3 0 0 0 3 3m2-12h5m-5 4h5';
  return <span className="article-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round"><path d={path}/></svg></span>;
}
