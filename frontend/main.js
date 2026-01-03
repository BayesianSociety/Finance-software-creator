(function () {
  const dataEl = document.getElementById('issuerData');
  const bannerEl = document.getElementById('errorBanner');
  const tableBody = document.querySelector('#issuerTable tbody');
  const tableEmptyState = document.getElementById('tableEmptyState');
  const detailContent = document.getElementById('detailContent');
  const summaryTiles = document.getElementById('summaryTiles');
  const comparisonContent = document.getElementById('comparisonContent');
  const panelContent = document.getElementById('panelContent');
  const controlsContainer = document.querySelector('.controls');
  const searchInput = document.getElementById('searchInput');
  const cikFilter = document.getElementById('cikFilter');
  const periodFilter = document.getElementById('periodFilter');
  const sortButtons = document.querySelectorAll('.sort-buttons button');
  const resetButton = document.getElementById('resetFilters');
  const tableHeaders = document.querySelectorAll('#issuerTable thead th[data-sort]');

  let dataset = { items: [], errors: [] };
  try {
    dataset = JSON.parse(dataEl.textContent) || dataset;
  } catch (err) {
    showBanner('Unable to parse issuer index data.', 'error');
  }

  const items = Array.isArray(dataset.items) ? dataset.items : [];
  const errors = Array.isArray(dataset.errors) ? dataset.errors : [];

  const state = {
    cik: 'all',
    period: 'all',
    search: '',
    sortKey: 'period',
    sortDir: 'desc',
  };

  let selectedKey = null;

  if (errors.length) {
    showBanner(`${errors.length} issues found in plan/issuers_index.json`, 'error');
  }

  init();

  function init() {
    if (!items.length) {
      disableControls();
      tableEmptyState.hidden = false;
      detailContent.textContent = 'Issuer data is unavailable. Please rerun the Data Scanner.';
      comparisonContent.textContent = 'Comparison metrics cannot be computed without data.';
      panelContent.textContent = 'No issuer data found.';
      updateSummary([]);
      return;
    }

    populateFilters();
    renderPanel();
    renderComparison();
    applyFilters();
    bindEvents();
  }

  function disableControls() {
    controlsContainer.querySelectorAll('input, select, button').forEach((el) => {
      el.disabled = true;
    });
  }

  function showBanner(message, type) {
    bannerEl.textContent = message;
    bannerEl.className = `banner ${type}`;
  }

  function populateFilters() {
    const cikSet = new Set();
    const periodSet = new Set();
    items.forEach((item) => {
      cikSet.add(item.cik);
      periodSet.add(item.period);
    });

    Array.from(cikSet)
      .sort((a, b) => a.localeCompare(b))
      .forEach((cik) => {
        const option = document.createElement('option');
        option.value = cik;
        option.textContent = cik;
        cikFilter.appendChild(option);
      });

    Array.from(periodSet)
      .sort((a, b) => b.localeCompare(a))
      .forEach((period) => {
        const option = document.createElement('option');
        option.value = period;
        option.textContent = period;
        periodFilter.appendChild(option);
      });
  }

  function bindEvents() {
    searchInput.addEventListener('input', (event) => {
      state.search = event.target.value.trim().toLowerCase();
      applyFilters();
    });

    cikFilter.addEventListener('change', (event) => {
      state.cik = event.target.value;
      applyFilters();
    });

    periodFilter.addEventListener('change', (event) => {
      state.period = event.target.value;
      applyFilters();
    });

    sortButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.sort;
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          state.sortKey = key;
          state.sortDir = key === 'period' ? 'desc' : 'asc';
        }
        updateSortButtons();
        applyFilters();
      });
    });

    tableHeaders.forEach((header) => {
      header.addEventListener('click', () => {
        const key = header.dataset.sort;
        if (!key) return;
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          state.sortKey = key;
          state.sortDir = key === 'period' ? 'desc' : 'asc';
        }
        updateSortButtons();
        applyFilters();
      });
    });

    resetButton.addEventListener('click', () => {
      state.cik = 'all';
      state.period = 'all';
      state.search = '';
      state.sortKey = 'period';
      state.sortDir = 'desc';
      searchInput.value = '';
      cikFilter.value = 'all';
      periodFilter.value = 'all';
      updateSortButtons();
      applyFilters();
    });
  }

  function updateSortButtons() {
    sortButtons.forEach((button) => {
      if (button.dataset.sort === state.sortKey) {
        button.classList.add('active');
      } else {
        button.classList.remove('active');
      }
    });

    tableHeaders.forEach((header) => {
      if (header.dataset.sort === state.sortKey) {
        header.setAttribute('aria-sort', state.sortDir === 'asc' ? 'ascending' : 'descending');
      } else {
        header.removeAttribute('aria-sort');
      }
    });
  }

  function applyFilters() {
    const filtered = items.filter((item) => {
      const cikMatch = state.cik === 'all' || item.cik === state.cik;
      const periodMatch = state.period === 'all' || item.period === state.period;
      const searchMatch = !state.search || item.issuers.some((issuer) => issuer.toLowerCase().includes(state.search));
      return cikMatch && periodMatch && searchMatch;
    });

    const sorted = filtered.sort((a, b) => {
      let comparison = 0;
      if (state.sortKey === 'cik') {
        comparison = a.cik.localeCompare(b.cik);
      } else {
        comparison = a.period.localeCompare(b.period);
      }
      return state.sortDir === 'asc' ? comparison : -comparison;
    });

    renderTable(sorted);
    updateSummary(sorted);

    if (!sorted.length) {
      tableEmptyState.hidden = false;
      detailContent.textContent = 'No issuer row selected.';
      selectedKey = null;
      return;
    }

    tableEmptyState.hidden = true;

    if (!selectedKey || !sorted.some((item) => makeKey(item) === selectedKey)) {
      setSelected(sorted[0]);
    } else {
      const match = sorted.find((item) => makeKey(item) === selectedKey);
      if (match) {
        renderDetail(match);
      }
    }
  }

  function renderTable(list) {
    tableBody.innerHTML = '';
    list.forEach((item) => {
      const row = document.createElement('tr');
      const key = makeKey(item);
      row.tabIndex = 0;
      row.dataset.key = key;
      if (key === selectedKey) {
        row.classList.add('selected');
      }

      row.addEventListener('click', () => setSelected(item));
      row.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setSelected(item);
        }
      });

      const cikCell = document.createElement('td');
      cikCell.textContent = item.cik;
      const periodCell = document.createElement('td');
      periodCell.textContent = item.period;
      const countCell = document.createElement('td');
      countCell.textContent = item.issuer_count;

      row.append(cikCell, periodCell, countCell);
      tableBody.appendChild(row);
    });
  }

  function setSelected(item) {
    selectedKey = makeKey(item);
    document.querySelectorAll('#issuerTable tbody tr').forEach((tr) => {
      if (tr.dataset.key === selectedKey) {
        tr.classList.add('selected');
      } else {
        tr.classList.remove('selected');
      }
    });
    renderDetail(item);
  }

  function renderDetail(item) {
    if (!item) {
      detailContent.textContent = 'Select a row to view issuers.';
      return;
    }

    const issuers = Array.isArray(item.issuers) ? [...item.issuers] : [];
    issuers.sort((a, b) => a.localeCompare(b));

    const listItems = issuers
      .map((issuer) => `<li>${issuer}</li>`)
      .join('');

    detailContent.innerHTML = `
      <div class="detail-summary">
        <div><strong>CIK:</strong> ${item.cik}</div>
        <div><strong>Period:</strong> ${item.period}</div>
        <div><strong>Issuer count:</strong> ${item.issuer_count}</div>
      </div>
      <ul>${listItems}</ul>
    `;
  }

  function renderComparison() {
    const comparisons = buildComparisons(items);
    if (!comparisons.length) {
      comparisonContent.textContent = 'Not enough period data to compute deltas.';
      return;
    }

    const rows = comparisons
      .map((item) => {
        const deltaClass = item.delta === 0 ? '' : item.delta > 0 ? 'delta-positive' : 'delta-negative';
        const indicator = item.delta > 0 ? '+' : '';
        return `
          <tr>
            <td>${item.cik}</td>
            <td>${item.period}</td>
            <td>${item.previous}</td>
            <td class="${deltaClass}">${indicator}${item.delta}</td>
          </tr>
        `;
      })
      .join('');

    comparisonContent.innerHTML = `
      <div class="table-wrapper">
        <table class="comparison-table">
          <thead>
            <tr>
              <th>CIK</th>
              <th>Current Period</th>
              <th>Previous Period</th>
              <th>Issuer Δ</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function buildComparisons(list) {
    const map = new Map();
    list.forEach((item) => {
      if (!map.has(item.cik)) {
        map.set(item.cik, []);
      }
      map.get(item.cik).push(item);
    });

    const comparisons = [];
    map.forEach((entries, cik) => {
      const ordered = entries.sort((a, b) => b.period.localeCompare(a.period));
      for (let i = 0; i < ordered.length - 1; i += 1) {
        const current = ordered[i];
        const previous = ordered[i + 1];
        const delta = current.issuer_count - previous.issuer_count;
        comparisons.push({
          cik,
          period: current.period,
          previous: previous.period,
          delta,
        });
      }
    });

    return comparisons.sort((a, b) => {
      const diff = Math.abs(b.delta) - Math.abs(a.delta);
      if (diff !== 0) return diff;
      const cikDiff = a.cik.localeCompare(b.cik);
      if (cikDiff !== 0) return cikDiff;
      return b.period.localeCompare(a.period);
    });
  }

  function renderPanel() {
    panelContent.innerHTML = '';
    if (!items.length) {
      panelContent.textContent = 'No issuer data available.';
      return;
    }

    const map = new Map();
    items.forEach((item) => {
      if (!map.has(item.cik)) {
        map.set(item.cik, []);
      }
      map.get(item.cik).push(item);
    });

    const cikList = Array.from(map.keys()).sort((a, b) => a.localeCompare(b));
    cikList.forEach((cik, index) => {
      const cikDetails = document.createElement('details');
      cikDetails.open = index === 0;
      const summary = document.createElement('summary');
      summary.textContent = `${cik} · ${map.get(cik).length} period(s)`;
      cikDetails.appendChild(summary);

      const periodBlock = document.createElement('div');
      periodBlock.className = 'period-block';

      map
        .get(cik)
        .sort((a, b) => b.period.localeCompare(a.period))
        .forEach((entry) => {
          const periodDetails = document.createElement('details');
          periodDetails.open = false;
          const periodSummary = document.createElement('summary');
          periodSummary.textContent = `${entry.period} · ${entry.issuer_count} issuers`;
          periodDetails.appendChild(periodSummary);

          const issuerWrap = document.createElement('div');
          issuerWrap.className = 'period-issuers';
          const ul = document.createElement('ul');
          entry.issuers
            .slice()
            .sort((a, b) => a.localeCompare(b))
            .forEach((issuer) => {
              const li = document.createElement('li');
              li.textContent = issuer;
              ul.appendChild(li);
            });
          issuerWrap.appendChild(ul);
          periodDetails.appendChild(issuerWrap);
          periodBlock.appendChild(periodDetails);
        });

      cikDetails.appendChild(periodBlock);
      panelContent.appendChild(cikDetails);
    });
  }

  function updateSummary(list) {
    const totalRecords = list.length;
    const totalIssuers = list.reduce((sum, item) => sum + (item.issuers ? item.issuers.length : 0), 0);
    const uniqueCiks = new Set(list.map((item) => item.cik)).size;
    const errorRows = errors.length;
    const metrics = {
      records: totalRecords,
      issuers: totalIssuers,
      ciks: uniqueCiks,
      errors: errorRows,
    };

    summaryTiles.querySelectorAll('.tile').forEach((tile) => {
      const key = tile.dataset.metric;
      const value = metrics[key];
      tile.querySelector('strong').textContent = typeof value === 'number' && !Number.isNaN(value) ? value.toLocaleString('en-US') : '-';
    });
  }

  function makeKey(item) {
    return `${item.cik}|${item.period}`;
  }
})();
