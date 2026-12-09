(() => {
  const STORAGE_KEY = 'zeca_finance_v1';

  const CATEGORIES = {
    expense: ['Alimentação', 'Moradia', 'Transporte', 'Lazer', 'Saúde', 'Educação', 'Assinaturas', 'Outros'],
    income: ['Salário', 'Vendas / Lucro', 'Freelance', 'Dividendos', 'Reembolso', 'Outros']
  };

  const PALETTE = ['#38bdf8', '#10b981', '#f59e0b', '#f43f5e', '#a855f7', '#ec4899', '#14b8a6', '#64748b'];

  const defaultData = {
    activeWalletId: 'w1',
    wallets: [
      {
        id: 'w1',
        name: 'Principal / Fluxo Mensal',
        goal: 8000,
        collaborators: [{ email: 'consultor@zeca.app', role: 'Visualizador' }],
        transactions: [
          { id: 't1', type: 'income', title: 'Salário Mensal', amount: 5200, category: 'Salário', date: '2026-12-01' },
          { id: 't2', type: 'income', title: 'Lucro Loja Online', amount: 1450, category: 'Vendas / Lucro', date: '2026-12-04' },
          { id: 't3', type: 'expense', title: 'Aluguel e Condomínio', amount: 1650, category: 'Moradia', date: '2026-12-05' },
          { id: 't4', type: 'expense', title: 'Supermercado Semanal', amount: 620, category: 'Alimentação', date: '2026-12-06' },
          { id: 't5', type: 'expense', title: 'Combustível e App', amount: 310, category: 'Transporte', date: '2026-12-07' },
          { id: 't6', type: 'expense', title: 'Jantar e Cinema', amount: 240, category: 'Lazer', date: '2026-12-08' }
        ],
        notes: [
          {
            id: 'n1',
            title: 'Renegociar plano de internet',
            tag: 'Ideia de Economia',
            value: 50,
            content: 'Ligar para operadora para reduzir R$ 50/mês na fatura.',
            pinned: true
          },
          {
            id: 'n2',
            title: 'Pagar IPVA antecipado',
            tag: 'Lembrete de Conta',
            value: 980,
            content: 'Aproveitar desconto à vista antes do vencimento.',
            pinned: true
          }
        ]
      },
      {
        id: 'w2',
        name: 'Reserva de Emergência',
        goal: 15000,
        collaborators: [],
        transactions: [
          { id: 't7', type: 'income', title: 'Aporte Inicial', amount: 4500, category: 'Salário', date: '2026-12-01' },
          { id: 't8', type: 'income', title: 'Rendimentos CDB', amount: 52.4, category: 'Dividendos', date: '2026-12-08' }
        ],
        notes: []
      }
    ]
  };

  // Persistência segura
  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return structuredClone(defaultData);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  const getActiveWallet = () => state.wallets.find(w => w.id === state.activeWalletId) || state.wallets[0];

  const formatBRL = (val) =>
    Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Elementos DOM
  const $ = (id) => document.getElementById(id);

  // Navegação entre abas
  function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    const target = $(`tab-${tabName}`);
    if (target) target.classList.add('active');
    if (tabName === 'overview') renderCharts();
  }

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll('[data-goto]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.goto));
  });

  // Atalhos rápidos
  $('quickAddExpense').addEventListener('click', () => {
    switchTab('transactions');
    $('txType').value = 'expense';
    populateCategorySelect();
    $('txTitle').focus();
  });

  $('quickAddIncome').addEventListener('click', () => {
    switchTab('transactions');
    $('txType').value = 'income';
    populateCategorySelect();
    $('txTitle').focus();
  });

  $('quickAddNote').addEventListener('click', () => {
    switchTab('notes');
    $('noteTitle').focus();
  });

  // Carteiras & Colaboradores
  function renderWalletSelector() {
    const sel = $('walletSelect');
    sel.innerHTML = state.wallets.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
    sel.value = state.activeWalletId;

    const w = getActiveWallet();
    const count = w.collaborators.length;
    $('collaboratorsInfo').textContent = count > 0
      ? `Compartilhada com ${count} pessoa(s)`
      : 'Carteira privada';
  }

  $('walletSelect').addEventListener('change', (e) => {
    state.activeWalletId = e.target.value;
    saveState();
    renderAll();
  });

  $('btnNewWallet').addEventListener('click', () => $('walletModal').classList.remove('hidden'));
  $('btnShareWallet').addEventListener('click', () => {
    renderCollaborators();
    $('shareModal').classList.remove('hidden');
  });

  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
  });

  $('newWalletForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('newWalletName').value.trim();
    const goal = parseFloat($('newWalletGoal').value) || 0;
    if (!name) return;
    const id = 'w_' + Date.now();
    state.wallets.push({ id, name, goal, collaborators: [], transactions: [], notes: [] });
    state.activeWalletId = id;
    saveState();
    $('newWalletForm').reset();
    $('walletModal').classList.add('hidden');
    renderAll();
  });

  function renderCollaborators() {
    const w = getActiveWallet();
    const list = $('collaboratorsList');
    if (!w.collaborators.length) {
      list.innerHTML = '<p class="muted small">Nenhum convidado nesta carteira ainda.</p>';
      return;
    }
    list.innerHTML = w.collaborators.map((c, idx) => `
      <div class="item-box" style="display:flex;justify-content:space-between;align-items:center;">
        <div><strong>${c.email}</strong> <span class="badge">${c.role}</span></div>
        <button class="btn-link text-red" onclick="removeCollab(${idx})">Remover</button>
      </div>
    `).join('');
  }

  window.removeCollab = (idx) => {
    getActiveWallet().collaborators.splice(idx, 1);
    saveState();
    renderCollaborators();
    renderWalletSelector();
  };

  $('shareForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = $('shareEmail').value.trim();
    const role = $('shareRole').value;
    if (!email) return;
    getActiveWallet().collaborators.push({ email, role });
    saveState();
    $('shareEmail').value = '';
    renderCollaborators();
    renderWalletSelector();
  });

  $('btnDeleteWallet').addEventListener('click', () => {
    if (state.wallets.length <= 1) {
      alert('Você precisa manter pelo menos uma carteira ativa.');
      return;
    }
    state.wallets = state.wallets.filter(w => w.id !== state.activeWalletId);
    state.activeWalletId = state.wallets[0].id;
    saveState();
    $('shareModal').classList.add('hidden');
    renderAll();
  });

  $('btnEditGoal').addEventListener('click', () => {
    const w = getActiveWallet();
    const novo = prompt('Defina a nova meta financeira (R$):', w.goal);
    if (novo !== null && !isNaN(parseFloat(novo))) {
      w.goal = Math.max(0, parseFloat(novo));
      saveState();
      renderAll();
    }
  });

  // Lançamentos (Gastos e Lucros)
  function populateCategorySelect() {
    const type = $('txType').value;
    $('txCategory').innerHTML = CATEGORIES[type]
      .map(c => `<option value="${c}">${c}</option>`)
      .join('');

    const allCats = [...new Set([...CATEGORIES.expense, ...CATEGORIES.income])];
    $('filterCategory').innerHTML = '<option value="all">Todas categorias</option>' +
      allCats.map(c => `<option value="${c}">${c}</option>`).join('');
  }

  $('txType').addEventListener('change', populateCategorySelect);
  $('txDate').value = new Date().toISOString().split('T')[0];

  $('txForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const w = getActiveWallet();
    const editId = $('txId').value;
    const payload = {
      id: editId || 'tx_' + Date.now(),
      type: $('txType').value,
      title: $('txTitle').value.trim(),
      amount: parseFloat($('txAmount').value),
      category: $('txCategory').value,
      date: $('txDate').value
    };

    if (editId) {
      const idx = w.transactions.findIndex(t => t.id === editId);
      if (idx !== -1) w.transactions[idx] = payload;
    } else {
      w.transactions.unshift(payload);
    }

    resetTxForm();
    saveState();
    renderAll();
  });

  function resetTxForm() {
    $('txId').value = '';
    $('txFormTitle').textContent = 'Novo Lançamento';
    $('txSubmitBtn').textContent = 'Salvar';
    $('txCancelEdit').classList.add('hidden');
    $('txTitle').value = '';
    $('txAmount').value = '';
    $('txDate').value = new Date().toISOString().split('T')[0];
  }

  $('txCancelEdit').addEventListener('click', resetTxForm);

  window.editTransaction = (id) => {
    const tx = getActiveWallet().transactions.find(t => t.id === id);
    if (!tx) return;
    $('txId').value = tx.id;
    $('txType').value = tx.type;
    populateCategorySelect();
    $('txTitle').value = tx.title;
    $('txAmount').value = tx.amount;
    $('txCategory').value = tx.category;
    $('txDate').value = tx.date;
    $('txFormTitle').textContent = 'Editar Lançamento';
    $('txSubmitBtn').textContent = 'Atualizar';
    $('txCancelEdit').classList.remove('hidden');
    $('txTitle').focus();
  };

  window.deleteTransaction = (id) => {
    const w = getActiveWallet();
    w.transactions = w.transactions.filter(t => t.id !== id);
    saveState();
    renderAll();
  };

  ['filterSearch', 'filterType', 'filterCategory'].forEach(id => {
    $(id).addEventListener('input', renderTransactionsTable);
  });

  function renderTransactionsTable() {
    const w = getActiveWallet();
    const q = $('filterSearch').value.toLowerCase();
    const fType = $('filterType').value;
    const fCat = $('filterCategory').value;

    const filtered = w.transactions
      .filter(t => (fType === 'all' || t.type === fType))
      .filter(t => (fCat === 'all' || t.category === fCat))
      .filter(t => t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date));

    const tbody = $('txTableBody');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted">Nenhum lançamento encontrado.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(t => `
      <tr>
        <td>${t.date.split('-').reverse().join('/')}</td>
        <td><strong>${t.title}</strong></td>
        <td>${t.category}</td>
        <td><span class="badge" style="background:${t.type === 'income' ? 'rgba(16,185,129,0.16)' : 'rgba(244,63,94,0.16)'};color:${t.type === 'income' ? '#10b981' : '#f43f5e'}">
          ${t.type === 'income' ? 'Lucro' : 'Gasto'}
        </span></td>
        <td class="right ${t.type === 'income' ? 'text-green' : 'text-red'}">
          ${t.type === 'income' ? '+' : '-'} ${formatBRL(t.amount)}
        </td>
        <td class="right">
          <button class="btn-link" onclick="editTransaction('${t.id}')">Editar</button> ·
          <button class="btn-link text-red" onclick="deleteTransaction('${t.id}')">Excluir</button>
        </td>
      </tr>
    `).join('');
  }

  $('btnExportCsv').addEventListener('click', () => {
    const w = getActiveWallet();
    const rows = [['Data', 'Descricao', 'Categoria', 'Tipo', 'Valor']];
    w.transactions.forEach(t => rows.push([t.date, `"${t.title}"`, t.category, t.type, t.amount]));
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${w.name.toLowerCase().replace(/\s+/g, '_')}.csv`;
    a.click();
  });

  // Anotações
  $('noteForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const w = getActiveWallet();
    w.notes.unshift({
      id: 'n_' + Date.now(),
      title: $('noteTitle').value.trim(),
      tag: $('noteTag').value,
      value: parseFloat($('noteValue').value) || 0,
      content: $('noteContent').value.trim(),
      pinned: $('notePinned').checked
    });
    $('noteForm').reset();
    saveState();
    renderAll();
  });

  window.togglePinNote = (id) => {
    const note = getActiveWallet().notes.find(n => n.id === id);
    if (note) {
      note.pinned = !note.pinned;
      saveState();
      renderAll();
    }
  };

  window.deleteNote = (id) => {
    const w = getActiveWallet();
    w.notes = w.notes.filter(n => n.id !== id);
    saveState();
    renderAll();
  };

  window.convertNoteToTx = (id, type) => {
    const w = getActiveWallet();
    const note = w.notes.find(n => n.id === id);
    if (!note) return;
    const amount = note.value > 0 ? note.value : parseFloat(prompt('Informe o valor (R$):', '0'));
    if (!amount || amount <= 0) return;

    w.transactions.unshift({
      id: 'tx_' + Date.now(),
      type,
      title: note.title,
      amount,
      category: type === 'income' ? 'Vendas / Lucro' : 'Outros',
      date: new Date().toISOString().split('T')[0]
    });
    saveState();
    renderAll();
    switchTab('transactions');
  };

  function renderNotes() {
    const w = getActiveWallet();
    const grid = $('notesGrid');
    const pinnedContainer = $('overviewPinnedNotes');

    if (!w.notes.length) {
      grid.innerHTML = '<div class="glass-card muted">Nenhuma anotação criada nesta carteira.</div>';
    } else {
      grid.innerHTML = w.notes.map(n => `
        <div class="glass-card note-card">
          <div>
            <div class="kpi-header-row">
              <span class="badge">${n.tag}</span>
              ${n.value > 0 ? `<strong>${formatBRL(n.value)}</strong>` : ''}
            </div>
            <h4 style="margin:8px 0 4px;">${n.title}</h4>
            <p class="muted small">${n.content}</p>
          </div>
          <div class="note-actions">
            <button class="btn-link" onclick="togglePinNote('${n.id}')">${n.pinned ? 'Desafixar' : 'Fixar'}</button>
            <button class="btn-link text-red" onclick="convertNoteToTx('${n.id}','expense')">→ Gasto</button>
            <button class="btn-link text-green" onclick="convertNoteToTx('${n.id}','income')">→ Lucro</button>
            <button class="btn-link muted" onclick="deleteNote('${n.id}')">Excluir</button>
          </div>
        </div>
      `).join('');
    }

    const pinned = w.notes.filter(n => n.pinned);
    pinnedContainer.innerHTML = pinned.length
      ? pinned.map(n => `
          <div class="item-box">
            <div class="kpi-header-row">
              <strong>${n.title}</strong>
              <span class="badge">${n.tag}</span>
            </div>
            <p class="muted small" style="margin-top:4px;">${n.content}</p>
          </div>
        `).join('')
      : '<p class="muted small">Fixe notas importantes para vê-las aqui.</p>';
  }

  // Consultor Inteligente & KPIs
  function calculateMetrics() {
    const w = getActiveWallet();
    const incomes = w.transactions.filter(t => t.type === 'income');
    const expenses = w.transactions.filter(t => t.type === 'expense');

    const totalIncome = incomes.reduce((s, t) => s + t.amount, 0);
    const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);
    const balance = totalIncome - totalExpense;
    const margin = totalIncome > 0 ? ((balance / totalIncome) * 100) : 0;

    const byCategory = {};
    expenses.forEach(e => {
      byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
    });

    return { w, incomes, expenses, totalIncome, totalExpense, balance, margin, byCategory };
  }

  function renderKPIsAndAdvisor() {
    const { w, incomes, expenses, totalIncome, totalExpense, balance, margin, byCategory } = calculateMetrics();

    $('kpiBalance').textContent = formatBRL(balance);
    $('kpiBalance').className = `kpi-value ${balance >= 0 ? 'text-green' : 'text-red'}`;
    $('kpiMargin').textContent = `Margem líquida: ${margin.toFixed(1)}%`;

    $('kpiIncome').textContent = formatBRL(totalIncome);
    $('kpiIncomeCount').textContent = `${incomes.length} lançamento(s)`;

    $('kpiExpense').textContent = formatBRL(totalExpense);
    $('kpiExpenseCount').textContent = `${expenses.length} lançamento(s)`;

    $('kpiGoal').textContent = formatBRL(w.goal);
    const pct = w.goal > 0 ? Math.min(100, Math.max(0, (balance / w.goal) * 100)) : 0;
    $('goalProgress').style.width = `${pct}%`;
    $('kpiGoalPct').textContent = `${pct.toFixed(1)}% da meta atingida`;

    // Pontuação de Saúde (0 a 100)
    let score = 50;
    if (totalIncome > 0) {
      if (margin >= 20) score += 30;
      else if (margin > 0) score += 15;
      else score -= 25;
    }
    if (balance >= w.goal && w.goal > 0) score += 20;
    score = Math.max(5, Math.min(100, Math.round(score)));

    $('healthScore').textContent = score;
    $('healthStatus').textContent = score >= 75
      ? 'Excelente equilíbrio entre lucros e gastos!'
      : score >= 45
        ? 'Fluxo positivo, mas há espaço para otimizar despesas.'
        : 'Atenção: seus gastos estão pressionando seu saldo.';

    // Recomendações dinâmicas
    const recs = [];
    if (balance < 0) {
      recs.push({ level: 'danger', title: 'Déficit na Carteira', text: `Seus gastos superam os lucros em ${formatBRL(Math.abs(balance))}. Priorize cortes imediatos.` });
    } else if (margin < 20 && totalIncome > 0) {
      recs.push({ level: 'warn', title: 'Margem de Poupança Abaixo de 20%', text: `Você está retendo ${margin.toFixed(1)}% das receitas. Tente poupar pelo menos ${formatBRL(totalIncome * 0.2)}.` });
    } else if (totalIncome > 0) {
      recs.push({ level: 'good', title: 'Ótima Taxa de Retenção', text: `Você está economizando ${margin.toFixed(1)}% das suas entradas. Considere investir o excedente.` });
    }

    Object.entries(byCategory).forEach(([cat, val]) => {
      if (totalExpense > 0 && (val / totalExpense) > 0.35) {
        recs.push({
          level: 'warn',
          title: `Concentração em ${cat}`,
          text: `${cat} representa ${((val / totalExpense) * 100).toFixed(0)}% de todos os seus gastos (${formatBRL(val)}).`
        });
      }
    });

    if (!recs.length) {
      recs.push({ level: 'good', title: 'Tudo sob controle', text: 'Continue registrando seus gastos e lucros diariamente para análises mais precisas.' });
    }

    const renderRecHtml = (list) => list.map(r => `
      <div class="item-box ${r.level}">
        <strong>${r.title}</strong>
        <p class="muted small" style="margin-top:4px;">${r.text}</p>
      </div>
    `).join('');

    $('overviewRecommendations').innerHTML = renderRecHtml(recs.slice(0, 2));
    $('advisorFullList').innerHTML = renderRecHtml(recs);

    // Regra 50-30-20
    const essentials = (byCategory['Moradia'] || 0) + (byCategory['Alimentação'] || 0) + (byCategory['Transporte'] || 0) + (byCategory['Saúde'] || 0);
    const lifestyle = totalExpense - essentials;
    const savings = Math.max(0, balance);
    const base = totalIncome || 1;

    const rules = [
      { label: 'Essenciais (Meta 50%)', pct: (essentials / base) * 100, color: 'var(--primary)' },
      { label: 'Estilo de Vida (Meta 30%)', pct: (lifestyle / base) * 100, color: 'var(--amber)' },
      { label: 'Poupança / Lucro (Meta 20%)', pct: (savings / base) * 100, color: 'var(--green)' }
    ];

    $('rule503020').innerHTML = rules.map(r => `
      <div>
        <div class="kpi-header-row small">
          <span>${r.label}</span>
          <strong>${r.pct.toFixed(1)}%</strong>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${Math.min(100, r.pct)}%;background:${r.color}"></div>
        </div>
      </div>
    `).join('');

    updateSimulator();
  }

  function updateSimulator() {
    const { w, totalExpense, balance } = calculateMetrics();
    const pct = parseInt($('simSlider').value, 10);
    $('simPctLabel').textContent = `${pct}%`;

    const monthlySave = totalExpense * (pct / 100);
    $('simMonthly').textContent = formatBRL(monthlySave);
    $('simYearly').textContent = formatBRL(monthlySave * 12);

    const remaining = Math.max(0, w.goal - balance);
    if (remaining === 0) {
      $('simMonthsToGoal').textContent = 'Meta já atingida!';
    } else if (monthlySave > 0) {
      const months = Math.ceil(remaining / monthlySave);
      $('simMonthsToGoal').textContent = `${months} mês(es)`;
    } else {
      $('simMonthsToGoal').textContent = 'Registre gastos para simular';
    }
  }

  $('simSlider').addEventListener('input', updateSimulator);

  // Gráficos Nativos em Canvas
  function renderCharts() {
    renderLineChart();
    renderDonutChart();
  }

  function renderLineChart() {
    const canvas = $('lineChart');
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    const txs = [...getActiveWallet().transactions].sort((a, b) => a.date.localeCompare(b.date));
    const dates = [...new Set(txs.map(t => t.date))].slice(-7);

    if (!dates.length) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px sans-serif';
      ctx.fillText('Adicione lançamentos para visualizar o gráfico.', 20, h / 2);
      return;
    }

    const incSeries = dates.map(d => txs.filter(t => t.date === d && t.type === 'income').reduce((s, t) => s + t.amount, 0));
    const expSeries = dates.map(d => txs.filter(t => t.date === d && t.type === 'expense').reduce((s, t) => s + t.amount, 0));
    const maxVal = Math.max(...incSeries, ...expSeries, 100);

    const pad = { top: 20, right: 20, bottom: 30, left: 45 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    // Linhas de grade
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = pad.top + (plotH / 3) * i;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
    }

    const drawSeries = (series, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      series.forEach((val, idx) => {
        const x = pad.left + (dates.length === 1 ? plotW / 2 : (idx / (dates.length - 1)) * plotW);
        const y = pad.top + plotH - (val / maxVal) * plotH;
        idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();

      series.forEach((val, idx) => {
        const x = pad.left + (dates.length === 1 ? plotW / 2 : (idx / (dates.length - 1)) * plotW);
        const y = pad.top + plotH - (val / maxVal) * plotH;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    drawSeries(incSeries, '#10b981');
    drawSeries(expSeries, '#f43f5e');

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    dates.forEach((d, idx) => {
      const x = pad.left + (dates.length === 1 ? plotW / 2 : (idx / (dates.length - 1)) * plotW);
      ctx.fillText(d.slice(5).split('-').reverse().join('/'), x - 14, h - 10);
    });
  }

  function renderDonutChart() {
    const canvas = $('donutChart');
    const legend = $('donutLegend');
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const { byCategory, totalExpense } = calculateMetrics();
    const entries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);

    ctx.clearRect(0, 0, rect.width, rect.height);
    if (!entries.length) {
      legend.innerHTML = '<span class="muted small">Sem gastos registrados.</span>';
      return;
    }

    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const radius = Math.min(cx, cy) - 10;
    let startAngle = -Math.PI / 2;

    entries.forEach(([cat, val], idx) => {
      const slice = (val / totalExpense) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, startAngle + slice);
      ctx.arc(cx, cy, radius * 0.58, startAngle + slice, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = PALETTE[idx % PALETTE.length];
      ctx.fill();
      startAngle += slice;
    });

    legend.innerHTML = entries.slice(0, 5).map(([cat, val], idx) => `
      <div class="legend-item">
        <span><i class="legend-dot" style="background:${PALETTE[idx % PALETTE.length]}"></i>${cat}</span>
        <strong>${((val / totalExpense) * 100).toFixed(0)}%</strong>
      </div>
    `).join('');
  }

  window.addEventListener('resize', renderCharts);

  function renderAll() {
    renderWalletSelector();
    populateCategorySelect();
    renderKPIsAndAdvisor();
    renderTransactionsTable();
    renderNotes();
    renderCharts();
  }

  renderAll();
})();