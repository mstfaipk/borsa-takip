const API_KEY = 'd6dk7gpr01qm89pjro5gd6dk7gpr01qm89pjro60';
const SYMBOLS = ['NFLX', 'IBM', 'SPOT', 'AAPL', 'TKC', 'ENJ', 'AKCNS', 'THYAO', 'GOOGL', 'AMZN', 'MSFT'];
const BASE_URL = 'https://finnhub.io/api/v1';

// Borsa Istanbul Local Fallbacks
const BIST_NAMES = {
    'TKC': 'Turkcell İletişim Hizmetleri A.Ş.',
    'ENJ': 'Enerjisa Enerji A.Ş.',
    'AKCNS': 'Akçansa Çimento Sanayi ve Ticaret A.Ş.',
    'THYAO': 'Türk Hava Yolları A.O.'
};

// DOM Elements
const stocksContainer = document.getElementById('stocks-container');
const loadingIndicator = document.getElementById('loading');
const modal = document.getElementById('details-modal');
const closeBtn = document.querySelector('.close-btn');
const modalTitle = document.getElementById('modal-title');
const analystContent = document.getElementById('analyst-content');
const generalContent = document.getElementById('general-content');
const newsContent = document.getElementById('news-content');
const tickerSearch = document.getElementById('ticker-search');
const searchBtn = document.getElementById('search-btn');
const addBtn = document.getElementById('add-btn');
const resetBtn = document.getElementById('reset-btn');

let allStockData = [];

// Formatter for Currency
const currencyFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
});

// Calculate dates for news (Last 7 days)
const getDates = () => {
    const today = new Date();
    const lastWeek = new Date(today);
    lastWeek.setDate(lastWeek.getDate() - 7);

    // Format YYYY-MM-DD
    const formatDate = (date) => date.toISOString().split('T')[0];

    return {
        to: formatDate(today),
        from: formatDate(lastWeek)
    };
};

// Initialize App
async function initApp() {
    try {
        allStockData = await Promise.all(SYMBOLS.map(symbol => fetchStockData(symbol)));
        renderStocks(allStockData);
    } catch (error) {
        console.error("Error fetching initial data:", error);
        loadingIndicator.textContent = "Veriler yüklenirken bir hata oluştu. Lütfen sayfayı yenileyin.";
    }
}

// Fetch Basic Data + News + Metrics
async function fetchStockData(symbol) {
    const { from, to } = getDates();
    const [profileRes, quoteRes, newsRes, metricRes] = await Promise.all([
        fetch(`${BASE_URL}/stock/profile2?symbol=${symbol}&token=${API_KEY}`),
        fetch(`${BASE_URL}/quote?symbol=${symbol}&token=${API_KEY}`),
        fetch(`${BASE_URL}/company-news?symbol=${symbol}&from=${from}&to=${to}&token=${API_KEY}`),
        fetch(`${BASE_URL}/stock/metric?symbol=${symbol}&metric=all&token=${API_KEY}`)
    ]);

    const profile = await profileRes.json();
    const quote = await quoteRes.json();
    const news = await newsRes.json();
    const metric = await metricRes.json();

    return {
        symbol,
        profile,
        quote,
        news,
        metric
    };
}

// Render grouping
function renderStocks(dataList) {
    loadingIndicator.style.display = 'none';
    stocksContainer.innerHTML = '';

    // Group by exchange
    const groups = {};
    dataList.forEach(data => {
        let ex = data.profile.exchange || 'Diğer Borsalar';

        // Override exchange and name for BIST stocks if defined locally
        if (BIST_NAMES[data.symbol]) {
            ex = 'Borsa İstanbul (BIST)';
            data.profile.name = BIST_NAMES[data.symbol];
        }

        if (!groups[ex]) groups[ex] = [];
        groups[ex].push(data);
    });

    // Render groups
    let groupIndex = 0;

    for (const [exchange, stocks] of Object.entries(groups)) {
        const groupEl = document.createElement('div');
        // Apply varying pastel background classes based on index
        const themeClass = `exchange-theme-${(groupIndex % 4) + 1}`;
        groupEl.className = `exchange-group ${themeClass}`;

        const exTitle = document.createElement('h2');
        exTitle.className = 'exchange-title';
        exTitle.textContent = exchange;
        groupEl.appendChild(exTitle);

        const rowContainer = document.createElement('div');
        rowContainer.className = 'stock-rows';

        stocks.forEach(data => {
            const row = createStockRow(data);
            rowContainer.appendChild(row);
        });

        groupEl.appendChild(rowContainer);
        stocksContainer.appendChild(groupEl);

        groupIndex++;
    }
}

function createStockRow(data) {
    const { symbol, profile, quote, metric } = data;
    const name = profile.name || symbol;
    const currentPrice = quote.c;
    const openPrice = quote.o;
    const changePercent = quote.dp;

    // Financial Metrics for badges
    const mData = metric?.metric || {};
    const peRatio = mData.peBasicExclExtraTTM ? mData.peBasicExclExtraTTM.toFixed(2) : '-';

    // Format Market Cap (Raw data is in Millions)
    let mCapStr = '-';
    if (mData.marketCapitalization) {
        if (mData.marketCapitalization >= 1000) {
            mCapStr = '$' + (mData.marketCapitalization / 1000).toFixed(2) + 'B';
        } else {
            mCapStr = '$' + mData.marketCapitalization.toFixed(2) + 'M';
        }
    }

    // Determine Theme
    const isUp = currentPrice >= openPrice;
    const themeClass = isUp ? 'up' : 'down';
    const trendIcon = isUp ? '↑' : '↓';
    const absChangePercent = Math.abs(changePercent).toFixed(2);

    const row = document.createElement('div');
    row.className = `stock-row ${themeClass}`;

    // Add click event to the entire row
    row.addEventListener('click', () => openStockDetails(data));

    // Build a compact 1-line insight summary for the card
    const cardInsight = getCardInsightSummary(mData);

    // Stock Info
    const infoCol = document.createElement('div');
    infoCol.className = 'stock-info-col';
    infoCol.innerHTML = `
        <div class="card-header">
            <div style="display: flex; align-items: center; gap: 0.8rem;">
                <span class="stock-name">${name}</span>
                <span class="stock-ticker">${symbol}</span>
            </div>
            <div class="metric-badges">
                <span class="metric-badge" title="Fiyat Kazanç Oranı (P/E)">F/K: ${peRatio}</span>
                <span class="metric-badge" title="Piyasa Değeri (Market Cap)">PD: ${mCapStr}</span>
            </div>
        </div>
        ${cardInsight ? `<div class="card-insight">${cardInsight}</div>` : ''}
        <div class="card-body">
            <div class="price">${currencyFormatter.format(currentPrice)}</div>
            <div class="trend-info">
                <span class="trend-icon">${trendIcon}</span>
                <span>%${absChangePercent} ${isUp ? 'Artış' : 'Düşüş'}</span>
            </div>
        </div>
    `;

    row.appendChild(infoCol);

    return row;
}

// Open Details Modal and Populate All Panels
async function openStockDetails(data) {
    const { symbol, profile, quote, news, metric } = data;
    const name = profile.name || symbol;

    modal.classList.remove('hidden');
    modalTitle.textContent = `${name} (${symbol}) Detayları`;

    // Extended Metrics
    const mData = metric?.metric || {};
    const beta = mData.beta ? mData.beta.toFixed(2) : '-';
    const eps = mData.epsTTM ? mData.epsTTM.toFixed(2) : '-';
    const divYield = mData.dividendYieldIndicatedAnnual ? mData.dividendYieldIndicatedAnnual.toFixed(2) + '%' : '-';
    const netMargin = mData.netProfitMarginTTM ? mData.netProfitMarginTTM.toFixed(2) + '%' : '-';
    const pbRatio = mData.pbAnnual ? mData.pbAnnual.toFixed(2) : '-';

    // Populate General Content (from pre-fetched Quote data)
    generalContent.innerHTML = `
        <div class="fin-grid" style="margin-bottom: 0;">
            <div class="fin-item">
                <div class="fin-label">Güncel Fiyat</div>
                <div class="fin-value" style="color: ${quote.c >= quote.o ? 'var(--trend-up-text)' : 'var(--trend-down-text)'}">${currencyFormatter.format(quote.c)}</div>
            </div>
            <div class="fin-item">
                <div class="fin-label">Açılış</div>
                <div class="fin-value">${currencyFormatter.format(quote.o)}</div>
            </div>
            <div class="fin-item">
                <div class="fin-label">Önceki Kapanış</div>
                <div class="fin-value">${currencyFormatter.format(quote.pc)}</div>
            </div>
            <div class="fin-item">
                <div class="fin-label">Günün Yükseği</div>
                <div class="fin-value">${currencyFormatter.format(quote.h)}</div>
            </div>
            <div class="fin-item">
                <div class="fin-label">Günün Düşüğü</div>
                <div class="fin-value">${currencyFormatter.format(quote.l)}</div>
            </div>
        </div>
        
        <h3 style="margin-top: 2rem; margin-bottom: 1rem; color: var(--text-primary); border-bottom: 2px solid rgba(0,0,0,0.1); padding-bottom: 0.5rem; font-size: 1.1rem;">İleri Düzey Finansallar</h3>
        <div class="fin-grid">
            <div class="fin-item">
                <div class="fin-label">Beta</div>
                <div class="fin-value">${beta}</div>
            </div>
            <div class="fin-item">
                <div class="fin-label">Hisse Başına Kâr (EPS)</div>
                <div class="fin-value">${eps}</div>
            </div>
            <div class="fin-item">
                <div class="fin-label">Temettü Verimi</div>
                <div class="fin-value">${divYield}</div>
            </div>
            <div class="fin-item">
                <div class="fin-label">Net Kâr Marjı</div>
                <div class="fin-value">${netMargin}</div>
            </div>
            <div class="fin-item">
                <div class="fin-label">Fiyat/Defter (P/B)</div>
                <div class="fin-value">${pbRatio}</div>
            </div>
        </div>

        <h3 style="margin-top: 2rem; margin-bottom: 1rem; color: var(--text-primary); border-bottom: 2px solid rgba(0,0,0,0.1); padding-bottom: 0.5rem; font-size: 1.1rem;">📉 Otomatik Finansal Çıkarımlar</h3>
        <div class="insights-container" style="display: flex; flex-direction: column; gap: 0.8rem;">
            ${generateFinancialInsights(mData).map(ins => `<div class="insight-item" style="background: var(--card-bg); border-left: 4px solid #ccb08b; padding: 1rem; border-radius: 4px; font-size: 0.95rem; color: var(--text-primary);">• ${ins}</div>`).join('')}
        </div>
    `;

    // Populate News Content
    if (news && news.length > 0) {
        let newsHtml = '<div class="modal-news-list">';
        news.slice(0, 10).forEach(item => {
            const date = new Date(item.datetime * 1000).toLocaleDateString('tr-TR');
            const defaultImg = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdib3g9IjAgMCAxMDAgMTAwIiBmaWxsPSIjZWVlIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIi8+PC9zdmc+';
            const imageSrc = item.image ? item.image : defaultImg;

            newsHtml += `
                <a href="${item.url}" target="_blank" rel="noopener noreferrer" class="modal-news-item">
                    <img src="${imageSrc}" alt="Haber Görseli" onerror="this.src='${defaultImg}'"/>
                    <div class="modal-news-content">
                        <h4>${item.headline}</h4>
                        <span class="modal-news-date">${date} - ${item.source}</span>
                    </div>
                </a>
            `;
        });
        newsHtml += '</div>';
        newsContent.innerHTML = newsHtml;
    } else {
        newsContent.innerHTML = '<span>Son 1 haftaya ait önemli bir haber bulunamadı.</span>';
    }

    // Fetch and populate Analyst / Targets / Peers / Financials
    analystContent.innerHTML = '<div class="loading" style="margin: 2rem 0;">Derinlik verileri yükleniyor...</div>';

    try {
        const [recRes, targetRes, peersRes, finRes] = await Promise.all([
            fetch(`${BASE_URL}/stock/recommendation?symbol=${symbol}&token=${API_KEY}`),
            fetch(`${BASE_URL}/stock/price-target?symbol=${symbol}&token=${API_KEY}`),
            fetch(`${BASE_URL}/stock/peers?symbol=${symbol}&token=${API_KEY}`),
            fetch(`${BASE_URL}/stock/metric?symbol=${symbol}&metric=all&token=${API_KEY}`)
        ]);

        const recommendations = await recRes.json();
        const targets = await targetRes.json();
        const peers = await peersRes.json();
        const financials = await finRes.json();

        renderAnalystInsights(recommendations, targets, peers, financials);

    } catch (error) {
        console.error("Error fetching details:", error);
        analystContent.innerHTML = 'Hassas veri limitine takıldı veya analiz bulunamadı.';
    }
}

// Render Analyst Insights & Targets
function renderAnalystInsights(recommendations, targets, peers, financials) {
    let html = '';

    // Advanced Financials Section
    if (financials && financials.metric && Object.keys(financials.metric).length > 0) {
        const m = financials.metric;
        html += `
            <div style="margin-bottom: 1.5rem;">
                <h4 style="font-size: 0.95rem; color: var(--text-secondary); margin-bottom: 0.5rem;">İleri Düzey Finansallar</h4>
                <div class="fin-grid">
                    <div class="fin-item">
                        <div class="fin-label">52 Hafta Yüksek</div>
                        <div class="fin-value">${m['52WeekHigh'] ? currencyFormatter.format(m['52WeekHigh']) : '-'}</div>
                    </div>
                    <div class="fin-item">
                        <div class="fin-label">52 Hafta Düşük</div>
                        <div class="fin-value">${m['52WeekLow'] ? currencyFormatter.format(m['52WeekLow']) : '-'}</div>
                    </div>
                    <div class="fin-item">
                        <div class="fin-label">Piyasa Değeri (M)</div>
                        <div class="fin-value">${m.marketCapitalization ? currencyFormatter.format(m.marketCapitalization) : '-'}</div>
                    </div>
                    <div class="fin-item">
                        <div class="fin-label">F/K Oranı (Ttm)</div>
                        <div class="fin-value">${m.peExclExtraTTM ? m.peExclExtraTTM.toFixed(2) : '-'}</div>
                    </div>
                </div>
            </div>
        `;
    }

    // Analyst Targets
    html += `
        <h4 style="font-size: 0.95rem; color: var(--text-secondary); margin-bottom: 0.5rem;">Fiyat Analist Hedefleri</h4>
        <div class="target-grid">
            <div class="target-item">
                <div class="target-label">Düşük Beklenti</div>
                <div class="target-value">${targets.targetLow ? currencyFormatter.format(targets.targetLow) : '-'}</div>
            </div>
            <div class="target-item" style="background:#eef2f6;">
                <div class="target-label">Ortalama Beklenti</div>
                <div class="target-value">${targets.targetMean ? currencyFormatter.format(targets.targetMean) : '-'}</div>
            </div>
            <div class="target-item">
                <div class="target-label">Yüksek Beklenti</div>
                <div class="target-value">${targets.targetHigh ? currencyFormatter.format(targets.targetHigh) : '-'}</div>
            </div>
        </div>
    `;

    // Process Recommendations if available
    if (recommendations && recommendations.length > 0) {
        const latest = recommendations[0];
        const total = latest.strongBuy + latest.buy + latest.hold + latest.sell + latest.strongSell;

        if (total > 0) {
            const getPc = (val) => (val / total) * 100;

            html += `
            <div style="margin-top: 1.5rem;">
                <h4 style="font-size: 0.95rem; color: var(--text-secondary); margin-bottom: 0.5rem;">Analist Derecelendirmeleri (Toplam ${total})</h4>
                <div class="recommendation-bar">
                    <div class="rec-strong-buy" style="width: ${getPc(latest.strongBuy)}%" title="Güçlü Al: ${latest.strongBuy}"></div>
                    <div class="rec-buy" style="width: ${getPc(latest.buy)}%" title="Al: ${latest.buy}"></div>
                    <div class="rec-hold" style="width: ${getPc(latest.hold)}%" title="Tut: ${latest.hold}"></div>
                    <div class="rec-sell" style="width: ${getPc(latest.sell)}%" title="Sat: ${latest.sell}"></div>
                    <div class="rec-strong-sell" style="width: ${getPc(latest.strongSell)}%" title="Güçlü Sat: ${latest.strongSell}"></div>
                </div>
                <div class="rec-legend">
                    <div class="legend-item"><div class="dot rec-strong-buy"></div> Güçlü Al (${latest.strongBuy})</div>
                    <div class="legend-item"><div class="dot rec-buy"></div> Al (${latest.buy})</div>
                    <div class="legend-item"><div class="dot rec-hold"></div> Tut (${latest.hold})</div>
                    <div class="legend-item"><div class="dot rec-sell"></div> Sat (${latest.sell})</div>
                    <div class="legend-item"><div class="dot rec-strong-sell"></div> Güçlü Sat (${latest.strongSell})</div>
                </div>
            </div>`;
        }
    }

    // Peers
    if (peers && peers.length > 0) {
        const peerList = peers.filter(p => p !== targets.symbol && p !== '').slice(0, 6);
        if (peerList.length > 0) {
            html += `
            <div style="margin-top: 1.5rem;">
                <h4 style="font-size: 0.95rem; color: var(--text-secondary); margin-bottom: 0.5rem;">Sektördeki Benzer Şirketler (Peers)</h4>
                <div class="peers-list" style="margin-top: 0.5rem;">
                    ${peerList.map(p => `<span class="peer-tag">${p}</span>`).join('')}
                </div>
            </div>`;
        }
    }

    analystContent.innerHTML = html;
}

// Search Functionality
async function performSearch() {
    const q = tickerSearch.value.trim().toUpperCase();
    if (!q) return;

    let found = allStockData.find(d => d.symbol === q || d.profile?.name?.toUpperCase()?.includes(q));

    if (found) {
        renderStocks([found]);
        resetBtn.classList.remove('hidden');
    } else {
        // Fetch entirely new ticker not in SYMBOLS
        loadingIndicator.style.display = 'block';
        stocksContainer.innerHTML = '';
        try {
            const newData = await fetchStockData(q);
            if (newData.profile && Object.keys(newData.profile).length > 0) {
                renderStocks([newData]);
                resetBtn.classList.remove('hidden');
            } else {
                loadingIndicator.style.display = 'none';
                stocksContainer.innerHTML = '<div style="text-align:center; margin-top: 2rem; color: var(--text-secondary);">Hisse bulunamadı. Geçerli bir ABD ticker\'ı giriniz.</div>';
                resetBtn.classList.remove('hidden');
            }
        } catch (error) {
            loadingIndicator.style.display = 'none';
            stocksContainer.innerHTML = '<div style="text-align:center; margin-top: 2rem; color: var(--text-secondary);">Veri getirilirken hata oluştu. Lütfen tekrar deneyin.</div>';
            resetBtn.classList.remove('hidden');
        }
    }
}

searchBtn.addEventListener('click', performSearch);
tickerSearch.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') performSearch(); // default enter action left as search
});

// Add Stock Functionality
async function addStock() {
    const q = tickerSearch.value.trim().toUpperCase();
    if (!q) return;

    // Check if it's already in the dashboard
    let found = allStockData.find(d => d.symbol === q || d.profile?.name?.toUpperCase()?.includes(q));

    if (found) {
        alert("Bu hisse zaten takip listenizde ekli!");
        tickerSearch.value = '';
        renderStocks(allStockData);
        resetBtn.classList.add('hidden');
        return;
    }

    // Fetch new ticker
    loadingIndicator.style.display = 'block';
    stocksContainer.innerHTML = '';
    try {
        const newData = await fetchStockData(q);
        if (newData.profile && Object.keys(newData.profile).length > 0) {
            allStockData.push(newData);
            tickerSearch.value = '';
            renderStocks(allStockData);
            resetBtn.classList.add('hidden');
        } else {
            loadingIndicator.style.display = 'none';
            stocksContainer.innerHTML = '<div style="text-align:center; margin-top: 2rem; color: var(--text-secondary);">Hisse bulunamadı. Geçerli bir ABD veya desteklenen ticker giriniz.</div>';
            resetBtn.classList.remove('hidden');
        }
    } catch (error) {
        loadingIndicator.style.display = 'none';
        stocksContainer.innerHTML = '<div style="text-align:center; margin-top: 2rem; color: var(--text-secondary);">Veri getirilirken hata oluştu. Lütfen tekrar deneyin.</div>';
        resetBtn.classList.remove('hidden');
    }
}

addBtn.addEventListener('click', addStock);

resetBtn.addEventListener('click', () => {
    tickerSearch.value = '';
    renderStocks(allStockData);
    resetBtn.classList.add('hidden');
});

// Event Listeners for Modal
closeBtn.addEventListener('click', () => {
    modal.classList.add('hidden');
});

// Close modal when clicking outside
window.addEventListener('click', (e) => {
    if (e.target === modal) {
        modal.classList.add('hidden');
    }
});

// Insight Generation Engine
function generateFinancialInsights(metrics) {
    const insights = [];

    // 1. P/E Ratio
    if (metrics.peBasicExclExtraTTM) {
        const pe = metrics.peBasicExclExtraTTM;
        if (pe < 15) {
            insights.push(`<strong>Değer Hissesi Potansiyeli:</strong> F/K Oranı (${pe.toFixed(2)}) 15'in altında. Piyasa ortalamasına göre ucuz fiyatlanmış veya defansif bir sektörde bulunuyor olabilir.`);
        } else if (pe >= 15 && pe <= 25) {
            insights.push(`<strong>Adil Değerleme:</strong> F/K Oranı (${pe.toFixed(2)}) makul seviyelerde. Kararlı bir fiyatlama döngüsü içinde.`);
        } else {
            insights.push(`<strong>Büyüme Potansiyeli (Pahalı):</strong> F/K Oranı (${pe.toFixed(2)}) yüksek. Piyasa, şirketin gelecekteki agresif büyümesini önden satın alıyor olabilir.`);
        }
    } else {
        insights.push(`<strong>Fiyat/Kazanç (F/K) verisi yetersiz:</strong> Şirket kârsız olabilir veya veri alınamadı.`);
    }

    // 2. Beta (Risk/Volatility)
    if (metrics.beta) {
        const beta = metrics.beta;
        if (beta < 0.8) {
            insights.push(`<strong>Düşük Oynaklık (Defansif):</strong> Beta değeri (${beta.toFixed(2)}) düşük. Piyasaya göre daha az dalgalanma eğiliminde, risk profili nispeten daha düşük.`);
        } else if (beta >= 0.8 && beta <= 1.2) {
            insights.push(`<strong>Nötr Oynaklık:</strong> Beta değeri (${beta.toFixed(2)}). Hisse senedi genellikle genel pazar (endeks) ile benzer dalgalanmalar gösteriyor.`);
        } else {
            insights.push(`<strong>Yüksek Oynaklık (Agresif):</strong> Beta değeri (${beta.toFixed(2)}) yüksek. Piyasaya göre çok daha dalgalı; potansiyel kazanç yüksek olsa da risk profili de aynı oranda yüksektir.`);
        }
    }

    // 3. Dividend
    if (metrics.dividendYieldIndicatedAnnual && metrics.dividendYieldIndicatedAnnual > 4) {
        insights.push(`<strong>Yüksek Temettü Cazibesi:</strong> Yıllık temettü verimi %${metrics.dividendYieldIndicatedAnnual.toFixed(2)} ile oldukça yüksek seviyede. Pasif gelir arayanlar için güçlü bir profil.`);
    } else if (metrics.dividendYieldIndicatedAnnual && metrics.dividendYieldIndicatedAnnual > 0) {
        insights.push(`<strong>Temettü Ödüyor:</strong> Temettü verimi %${metrics.dividendYieldIndicatedAnnual.toFixed(2)}. Düzenli kâr payı dağıtma alışkanlığına sahip.`);
    }

    // 4. Profit Margin
    if (metrics.netProfitMarginTTM) {
        if (metrics.netProfitMarginTTM > 20) {
            insights.push(`<strong>Güçlü Kârlılık:</strong> Net kâr marjı (%${metrics.netProfitMarginTTM.toFixed(2)}) oldukça yüksek. Sektöründe güçlü bir rekabet avantajına, tekel yapısına veya mükemmel bir fiyatlama gücüne sahip olabilir.`);
        } else if (metrics.netProfitMarginTTM < 5 && metrics.netProfitMarginTTM > 0) {
            insights.push(`<strong>Zayıf Kâr Marjı:</strong> Net kâr marjı (%${metrics.netProfitMarginTTM.toFixed(2)}) düşük. Operasyonel maliyetlerin artmasına karşı oldukça hassas bir durumda.`);
        } else if (metrics.netProfitMarginTTM < 0) {
            insights.push(`<strong>Negatif Kârlılık:</strong> Şirket şu anlık zararda faaliyet gösteriyor.`);
        }
    }

    if (insights.length === 0) {
        insights.push("Yeterli finansal veri sağlanamadığı için çıkarım yapılamadı.");
    }

    return insights;
}

// Start application
document.addEventListener('DOMContentLoaded', initApp);
