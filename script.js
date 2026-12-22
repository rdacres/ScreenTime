const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const retryBtn = document.getElementById('retryBtn');
const statusEl = document.getElementById('status');
const resultsEl = document.getElementById('results');
const detailsEl = document.getElementById('details');
const seasonFilterEl = document.getElementById('seasonFilter');

let currentShowId = null;
let allEpisodes = [];
let lastQuery = '';
let lastAction = null;

function stripHtml(html) {
  if (!html) return '';
  const temp = document.createElement('div');
  temp.innerHTML = html;
  return (temp.textContent || temp.innerText || '').trim();
}

async function searchShows() {
  const q = searchInput.value.trim();
  lastQuery = q;
  lastAction = 'search';

  if (!q) {
    statusEl.textContent = 'Please type a show name.';
    return;
  }

  statusEl.textContent = 'Loading... searching TVmaze...';
  resultsEl.innerHTML = '';
  detailsEl.classList.add('d-none');
  retryBtn.classList.add('d-none');

  try {
    const res = await fetch(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`
    );
    if (!res.ok) {
      throw new Error(`Search failed (${res.status})`);
    }

    const data = await res.json();
    if (!data.length) {
      statusEl.textContent = `No results for "${q}". Try another title.`;
      return;
    }

    statusEl.textContent = `Found ${data.length} result(s). Select a show.`;
    renderSearchResults(data);
  } catch (err) {
    statusEl.textContent = 'Something went wrong. Check your connection and try again.';
    retryBtn.classList.remove('d-none');
  }
}

function renderSearchResults(results) {
  resultsEl.innerHTML = '';

  results.forEach((item) => {
    const show = item.show;
    const col = document.createElement('div');
    col.className = 'col-md-4';

    const article = document.createElement('article');
    article.className = 'card result-card p-3 h-100';
    article.tabIndex = 0;

    if (show.image && show.image.medium) {
      const img = document.createElement('img');
      img.src = show.image.medium;
      img.alt = `${show.name} poster`;
      img.className = 'img-fluid rounded mb-2';
      img.addEventListener('error', () => {
        img.remove();
        const fallback = document.createElement('p');
        fallback.className = 'text-muted';
        fallback.textContent = 'No image available';
        article.prepend(fallback);
      });
      article.appendChild(img);
    } else {
      const noImg = document.createElement('p');
      noImg.className = 'text-muted';
      noImg.textContent = 'No image available';
      article.appendChild(noImg);
    }

    const title = document.createElement('h5');
    title.textContent = show.name || 'Untitled Show';

    const meta = document.createElement('p');
    const year = show.premiered ? show.premiered.slice(0, 4) : 'Unknown';
    const lang = show.language || 'Unknown';
    const genres =
      show.genres && show.genres.length ? show.genres.join(', ') : 'Not listed';
    meta.textContent = `Premiered: ${year} | Language: ${lang} | Genres: ${genres}`;

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = 'btn btn-sm btn-primary select-btn mt-auto align-self-start';
    selectBtn.textContent = 'View Episodes';

    const selectShow = () => loadDetails(show.id);

    selectBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectShow();
    });

    article.addEventListener('click', selectShow);
    article.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectShow();
      }
    });

    article.appendChild(title);
    article.appendChild(meta);
    article.appendChild(selectBtn);
    col.appendChild(article);
    resultsEl.appendChild(col);
  });
}

async function loadDetails(id) {
  currentShowId = id;
  lastAction = 'details';

  allEpisodes = [];
  document.getElementById('episodeList').innerHTML = '';
  document.getElementById('totalRuntime').textContent = '0';
  document.getElementById('epCount').textContent = '0';
  document.getElementById('chartText').textContent = '';
  seasonFilterEl.innerHTML = '<option value="all">All Seasons</option>';
  detailsEl.classList.add('d-none');

  statusEl.textContent = 'Loading show details and episodes...';
  retryBtn.classList.add('d-none');

  try {
    const [showRes, epRes] = await Promise.all([
      fetch(`https://api.tvmaze.com/shows/${id}`),
      fetch(`https://api.tvmaze.com/shows/${id}/episodes`)
    ]);

    if (!showRes.ok || !epRes.ok) {
      throw new Error('Failed to load show details or episodes');
    }

    const show = await showRes.json();
    allEpisodes = await epRes.json();

    if (currentShowId !== id) return;

    document.getElementById('showTitle').textContent = show.name || 'Untitled Show';
    const rating =
      show.rating && show.rating.average ? show.rating.average : 'N/A';
    document.getElementById('showMeta').textContent =
      `Premiered ${show.premiered || 'Unknown'} | Rating ${rating}`;

    const cleanSummary = stripHtml(show.summary);
    document.getElementById('showSummary').textContent =
      cleanSummary || 'No summary available.';

    document.getElementById('showGenres').textContent =
      show.genres && show.genres.length ? show.genres.join(', ') : 'Not listed';
    document.getElementById('showLang').textContent = show.language || 'Unknown';
    document.getElementById('showStatus').textContent = show.status || 'Unknown';

    const img = document.getElementById('showImg');
    const noImg = document.getElementById('noImg');
    if (show.image && show.image.medium) {
      img.src = show.image.medium;
      img.alt = `${show.name} poster`;
      img.classList.remove('d-none');
      noImg.classList.add('d-none');
    } else {
      img.classList.add('d-none');
      noImg.classList.remove('d-none');
    }

    const seasons = [...new Set(allEpisodes.map((e) => e.season))].sort(
      (a, b) => a - b
    );
    seasonFilterEl.innerHTML = '<option value="all">All Seasons</option>';
    seasons.forEach((s) => {
      const option = document.createElement('option');
      option.value = String(s);
      option.textContent = `Season ${s}`;
      seasonFilterEl.appendChild(option);
    });

    detailsEl.classList.remove('d-none');
    statusEl.textContent = `Showing ${allEpisodes.length} episodes for ${show.name}.`;

    updateView();
    detailsEl.scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    statusEl.textContent = 'Could not load show details. Try again.';
    retryBtn.classList.remove('d-none');
    detailsEl.classList.add('d-none');
  }
}

function getFilteredEpisodes() {
  const selectedSeason = seasonFilterEl.value;
  if (selectedSeason === 'all') {
    return allEpisodes;
  }
  return allEpisodes.filter((ep) => String(ep.season) === selectedSeason);
}

function renderEpisodes(filtered) {
  const totalRuntime = filtered.reduce(
    (sum, ep) => sum + (Number(ep.runtime) || 0),
    0
  );
  const selectedSeason = seasonFilterEl.value;

  document.getElementById('totalRuntime').textContent = totalRuntime;
  document.getElementById('epCount').textContent = filtered.length;
  document.getElementById('episodeHeading').textContent =
    selectedSeason === 'all'
      ? `All Episodes (${filtered.length})`
      : `Season ${selectedSeason} Episodes (${filtered.length})`;

  const list = document.getElementById('episodeList');
  list.innerHTML = '';

  if (!filtered.length) {
    const emptyItem = document.createElement('li');
    emptyItem.className = 'list-group-item text-muted';
    emptyItem.textContent = 'No episodes found for this selection.';
    list.appendChild(emptyItem);
    return;
  }

  filtered.forEach((ep) => {
    const li = document.createElement('li');
    li.className = 'list-group-item';
    const epNum = ep.number != null ? ep.number : '?';
    const runtime = ep.runtime != null ? `${ep.runtime} mins` : 'Runtime N/A';
    const aired = ep.airdate || 'Unknown';
    li.textContent = `S${ep.season} E${epNum} - ${ep.name || 'Untitled'} | ${runtime} | Aired: ${aired}`;
    list.appendChild(li);
  });
}

function drawChart(episodes) {
  const canvas = document.getElementById('seasonChart');
  const ctx = canvas.getContext('2d');
  const chartText = document.getElementById('chartText');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const counts = {};
  episodes.forEach((ep) => {
    counts[ep.season] = (counts[ep.season] || 0) + 1;
  });

  const seasons = Object.keys(counts).sort((a, b) => Number(a) - Number(b));
  if (!seasons.length) {
    ctx.fillStyle = '#4b5563';
    ctx.font = '14px Arial';
    ctx.fillText('No episode data available to chart.', 12, 30);
    chartText.textContent = 'Text equivalent: No episodes available for this selection.';
    return;
  }

  const maxCount = Math.max(...Object.values(counts), 1);
  ctx.fillStyle = '#111827';
  ctx.font = '14px Arial';
  ctx.fillText('Episodes per Season', 12, 20);

  const gap = seasons.length > 12 ? 6 : 20;
  const availableWidth = canvas.width - 40;
  const barWidth = Math.max(12, (availableWidth - gap * (seasons.length - 1)) / seasons.length);
  const baseY = 185;
  const maxBarHeight = 125;

  seasons.forEach((season, index) => {
    const count = counts[season];
    const barHeight = (count / maxCount) * maxBarHeight;
    const x = 20 + index * (barWidth + gap);
    const y = baseY - barHeight;

    ctx.fillStyle = '#0d6efd';
    ctx.fillRect(x, y, barWidth, barHeight);

    ctx.fillStyle = '#111827';
    ctx.font = seasons.length > 12 ? '10px Arial' : '12px Arial';
    ctx.fillText(String(count), x + 2, y - 6);
    ctx.fillText(`S${season}`, x + 1, 205);
  });

  chartText.textContent =
    'Text equivalent: ' +
    seasons.map((s) => `Season ${s} has ${counts[s]} episodes`).join(', ') +
    '.';
}

function updateView() {
  const filtered = getFilteredEpisodes();
  renderEpisodes(filtered);
  drawChart(allEpisodes);
}

seasonFilterEl.addEventListener('change', updateView);
searchBtn.addEventListener('click', searchShows);

retryBtn.addEventListener('click', () => {
  if (lastAction === 'details' && currentShowId) {
    loadDetails(currentShowId);
  } else {
    if (!searchInput.value.trim() && lastQuery) {
      searchInput.value = lastQuery;
    }
    searchShows();
  }
});

searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    searchShows();
  }
});
