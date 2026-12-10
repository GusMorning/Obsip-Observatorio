import { addDays, https, iso, isDate, mergeRecords } from './analytics.mjs';

export function matchingTopics(title, topics) {
  return topics.filter(topic => new RegExp(topic.match, 'i').test(title)).map(topic => topic.id);
}

export async function webJSON(endpoint, params = {}) {
  const url = new URL(endpoint);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000), credentials: 'omit' });
    if (response.ok) return response.json();
    if (response.status !== 429 || attempt === 1) throw new Error('HTTP ' + response.status);
    const seconds = Number(response.headers.get('Retry-After'));
    const delay = seconds > 0 ? Math.min(seconds * 1000, 4000) : 1200;
    await new Promise(resolve => setTimeout(resolve, delay));
  }
}

function dateParts(parts) {
  if (!parts || parts.length < 3) return null;
  const date = parts.map((value, index) => String(value).padStart(index ? 2 : 4, '0')).join('-');
  return isDate(date) ? date : null;
}

export function paperRecords(items, topics, selected) {
  if (!Array.isArray(items)) throw new Error('Formato Crossref inesperado');
  return items.flatMap(work => {
    const title = String(work.title?.[0] ?? '').replace(/<[^>]*>/g, '').trim();
    const labels = matchingTopics(title, topics);
    const id = work.DOI?.toLowerCase();
    const date = [work['published-online'], work.published, work['published-print']]
      .map(value => dateParts(value?.['date-parts']?.[0])).find(Boolean);
    if (!title || !id || !/^10\.\d{4,9}\/\S+$/.test(id) || !date || !labels.includes(selected.id)) return [];
    return [{
      id, kind: 'paper', title, date, url: 'https://doi.org/' + id.split('/').map(encodeURIComponent).join('/'),
      source: String(work['container-title']?.[0] ?? 'Crossref'), organization: work.publisher ?? '', topics: labels
    }];
  });
}

export function newsRecords(posts, source, topics) {
  if (!Array.isArray(posts)) throw new Error('Formato de noticias inesperado');
  return posts.flatMap(post => {
    const title = String(post.title?.rendered ?? '').replace(/<[^>]*>/g, '').replace(/&#8211;|&ndash;/g, '–')
      .replace(/&#8217;|&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/&#038;/g, '&').trim();
    const url = https(post.link);
    const date = post.date_gmt?.slice(0, 10);
    const labels = matchingTopics(title, topics);
    if (!title || !url || !isDate(date) || !labels.length) return [];
    return [{ id: url, kind: 'news', title, date, source, url, topics: labels, review: 'Por revisar' }];
  });
}

export function paperTask(topic, topics, from, to, rows) {
  return {
    id: 'crossref:' + topic.id,
    load: async () => {
      const response = await webJSON('https://api.crossref.org/works', {
        'query.title': topic.query, filter: 'type:journal-article,from-pub-date:' + from + ',until-pub-date:' + to,
        rows, select: 'DOI,title,container-title,publisher,published,published-online,published-print'
      });
      return paperRecords(response.message?.items, topics, topic);
    }
  };
}

export function liveTasks(config, today = iso(Date.now()), paperDays = 180, rows = 24) {
  return [
    ...config.topics.map(topic => paperTask(topic, config.topics, addDays(today, -paperDays + 1), today, rows)),
    ...config.news.map(({ name, url }) => ({
      id: 'news:' + name,
      load: async () => newsRecords(await webJSON(url, { search: '6G', per_page: '30', _fields: 'title,link,date_gmt' }), name, config.topics)
    }))
  ];
}

export async function runTasks(tasks, previous = {}, concurrency = 3) {
  const results = { ...previous };
  const queue = tasks.slice();
  async function worker() {
    while (queue.length) {
      const { id, load } = queue.shift();
      try {
        const fresh = await load();
        const floor = addDays(iso(Date.now()), -365 * 4);
        results[id] = { records: mergeRecords(fresh, results[id]?.records ?? []).filter(row => row.date >= floor).slice(0, 500), checked: new Date().toISOString(), error: '' };
      } catch (error) {
        results[id] = { ...results[id], error: error instanceof Error ? error.message : String(error) };
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}
