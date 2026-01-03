const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');

const PORT = Number(process.env.PORT) || 4000;
const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const PLAN_PATH = path.join(WORKSPACE_ROOT, 'plan', 'issuers_index.json');
const COMPARISON_PATH = path.join(WORKSPACE_ROOT, 'Unified_ver1', 'period_comparison.csv');

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const state = {
  startupError: null,
  planErrors: [],
  items: [],
  lookup: new Map(),
  searchRecords: [],
  comparisonByKey: new Map(),
  comparisonResponse: null,
};

const safeNumber = (value) => {
  if (value === undefined || value === null) {
    return 0;
  }
  const cleaned = String(value).replace(/,/g, '').trim();
  if (!cleaned) {
    return 0;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const itemKey = (cik, period) => `${cik}|${period}`;

const parseCsvFile = (filePath) =>
  parse(fs.readFileSync(filePath, 'utf8'), {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

const buildIssuerRecords = (rows) => {
  const issuers = rows.map((row) => {
    const name = (row.nameofissuer || row.issuer || '').trim();
    return {
      name,
      value: safeNumber(row.value),
      shares: safeNumber(row.shrsorprnamt),
      type: (row.titleofclass || '').trim(),
      errors: [],
    };
  });
  issuers.sort((a, b) => a.name.localeCompare(b.name));
  const totals = issuers.reduce(
    (acc, issuer) => {
      acc.value += issuer.value;
      acc.positions += 1;
      return acc;
    },
    { value: 0, positions: 0 },
  );
  const issuerNamesLower = issuers
    .map((issuer) => issuer.name.toLowerCase())
    .filter(Boolean);
  return { issuers, totals, issuerNamesLower };
};

const loadPlanData = () => {
  const planData = JSON.parse(fs.readFileSync(PLAN_PATH, 'utf8'));
  const lookup = new Map();
  const searchRecords = [];
  const items = [];

  for (const rawItem of planData.items || []) {
    const infoPath = path.resolve(WORKSPACE_ROOT, rawItem.infotable_relpath);
    const recordDir = path.dirname(infoPath);
    const metaPath = path.join(recordDir, 'meta.json');
    const holdingsPath = path.join(recordDir, 'holdings.csv');
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const holdingsRows = parseCsvFile(holdingsPath);
    const { issuers, totals, issuerNamesLower } = buildIssuerRecords(holdingsRows);
    const period = meta.period_of_report || rawItem.period;
    const cik = rawItem.cik;

    const item = {
      cik,
      period,
      accession: meta.accession || rawItem.period,
      issuerCount: rawItem.issuer_count ?? issuers.length,
      errorCount: rawItem.error_count ?? 0,
      issuers,
      totals,
      issuerNamesLower,
    };

    lookup.set(itemKey(cik, period), item);
    items.push(item);
    for (const issuer of issuers) {
      if (!issuer.name) {
        continue;
      }
      searchRecords.push({
        issuer_name: issuer.name,
        issuer_name_lower: issuer.name.toLowerCase(),
        cik,
        period,
        value: issuer.value,
      });
    }
  }

  items.sort((a, b) => {
    const periodSort = b.period.localeCompare(a.period);
    if (periodSort !== 0) {
      return periodSort;
    }
    return a.cik.localeCompare(b.cik);
  });

  state.items = items;
  state.lookup = lookup;
  state.searchRecords = searchRecords;
  state.planErrors = planData.errors || [];
};

const loadComparisonData = () => {
  const rows = parseCsvFile(COMPARISON_PATH);
  const comparisonByKey = new Map();
  const groups = new Map();

  for (const row of rows) {
    const latest = row.latest_period || '';
    const previous = row.previous_period || '';
    const deltaValue =
      safeNumber(row.delta) || safeNumber(row.latest_value) - safeNumber(row.previous_value);
    const metric = {
      issuer_name: row.issuer || '',
      delta_value: deltaValue,
      delta_shares: 0,
      notes: deltaValue > 0 ? 'Increase' : deltaValue < 0 ? 'Decrease' : 'No change',
    };
    const comboKey = `${latest}|${previous}`;
    if (!groups.has(comboKey)) {
      groups.set(comboKey, { latest_period: latest, previous_period: previous, metrics: [] });
    }
    groups.get(comboKey).metrics.push(metric);

    const summaryKey = itemKey((row.cik || '').trim(), latest);
    if (!comparisonByKey.has(summaryKey)) {
      comparisonByKey.set(summaryKey, { delta_value: 0, delta_issuers: 0 });
    }
    const summary = comparisonByKey.get(summaryKey);
    summary.delta_value += metric.delta_value;
    summary.delta_issuers += 1;
  }

  const groupedList = Array.from(groups.values()).sort((a, b) =>
    b.latest_period.localeCompare(a.latest_period),
  );
  const selected = groupedList[0];
  if (selected) {
    selected.metrics.sort((a, b) => a.issuer_name.localeCompare(b.issuer_name));
    state.comparisonResponse = {
      period: selected.latest_period,
      previous_period: selected.previous_period,
      metrics: selected.metrics,
    };
  } else {
    state.comparisonResponse = null;
  }

  state.comparisonByKey = comparisonByKey;
};

const refreshComparisonSummaries = () => {
  for (const item of state.items) {
    const summary = state.comparisonByKey.get(itemKey(item.cik, item.period));
    item.comparison = summary
      ? { delta_value: summary.delta_value, delta_issuers: summary.delta_issuers }
      : null;
  }
};

const loadData = () => {
  try {
    loadPlanData();
    loadComparisonData();
    refreshComparisonSummaries();
    state.startupError = null;
  } catch (error) {
    console.error('Failed to load data', error);
    state.startupError = error;
  }
};

const ensureReady = (res) => {
  if (state.startupError) {
    res.status(500).json({ error: 'Data unavailable' });
    return false;
  }
  return true;
};

loadData();

app.get('/health', (req, res) => {
  if (state.startupError) {
    res.status(500).json({ error: 'unhealthy' });
    return;
  }
  res.json({ status: 'ok' });
});

app.get('/api/index', (req, res) => {
  if (!ensureReady(res)) {
    return;
  }

  const cik = (req.query.cik || '').trim();
  const period = (req.query.period || '').trim();
  const search = (req.query.search || req.query.q || '').trim();

  if (cik && !/^\d{10}$/.test(cik)) {
    res.status(400).json({ error: 'Missing cik' });
    return;
  }
  if (period && !/^\d{4}-\d{2}-\d{2}$/.test(period)) {
    res.status(400).json({ error: 'Invalid period' });
    return;
  }

  let results = state.items.slice();
  if (cik) {
    results = results.filter((item) => item.cik === cik);
  }
  if (period) {
    results = results.filter((item) => item.period === period);
  }
  if (search) {
    const term = search.toLowerCase();
    results = results.filter((item) =>
      item.issuerNamesLower.some((name) => name.includes(term)),
    );
  }

  if (results.length === 0) {
    res.status(404).json({ error: 'No records found' });
    return;
  }

  results.sort((a, b) => {
    const periodSort = b.period.localeCompare(a.period);
    if (periodSort !== 0) {
      return periodSort;
    }
    return a.cik.localeCompare(b.cik);
  });

  const responseItems = results.map((item) => ({
    cik: item.cik,
    period: item.period,
    issuer_count: item.issuerCount,
    error_count: item.errorCount,
    comparison: item.comparison || null,
  }));

  const summary = {
    total_records: results.length,
    unique_ciks: new Set(results.map((item) => item.cik)).size,
    total_issuers: results.reduce((acc, item) => acc + item.issuerCount, 0),
    error_rows: results.reduce((acc, item) => acc + (item.errorCount > 0 ? 1 : 0), 0),
  };

  res.json({
    filters: { cik, period, search },
    items: responseItems,
    summary,
  });
});

app.get('/api/issuers', (req, res) => {
  if (!ensureReady(res)) {
    return;
  }

  const cik = (req.query.cik || '').trim();
  const period = (req.query.period || '').trim();
  if (!cik || !period) {
    res.status(400).json({ error: 'cik and period are required' });
    return;
  }
  const record = state.lookup.get(itemKey(cik, period));
  if (!record) {
    res.status(404).json({ error: 'Combination not found' });
    return;
  }

  res.json({
    cik: record.cik,
    period: record.period,
    issuers: record.issuers,
    totals: record.totals,
  });
});

app.get('/api/search', (req, res) => {
  if (!ensureReady(res)) {
    return;
  }

  const query = (req.query.q || '').trim();
  if (!query) {
    res.status(400).json({ error: 'q parameter required' });
    return;
  }

  const normalized = query.toLowerCase();
  const aggregated = new Map();

  for (const entry of state.searchRecords) {
    if (!entry.issuer_name_lower.includes(normalized)) {
      continue;
    }
    const key = `${entry.issuer_name}|${entry.cik}|${entry.period}`;
    if (!aggregated.has(key)) {
      aggregated.set(key, {
        issuer_name: entry.issuer_name,
        cik: entry.cik,
        period: entry.period,
        value: 0,
      });
    }
    const record = aggregated.get(key);
    record.value += entry.value;
  }

  const matches = Array.from(aggregated.values());

  if (matches.length === 0) {
    res.status(404).json({ error: 'No matches' });
    return;
  }

  matches.sort((a, b) => {
    const nameSort = a.issuer_name.localeCompare(b.issuer_name);
    if (nameSort !== 0) {
      return nameSort;
    }
    const periodSort = b.period.localeCompare(a.period);
    if (periodSort !== 0) {
      return periodSort;
    }
    return a.cik.localeCompare(b.cik);
  });

  res.json({ query, matches });
});

app.get('/api/comparison', (req, res) => {
  if (!ensureReady(res)) {
    return;
  }
  if (!state.comparisonResponse) {
    res.status(500).json({ error: 'Comparison data unavailable' });
    return;
  }
  res.json(state.comparisonResponse);
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Backend listening on port ${PORT}`);
  });
}

module.exports = app;
