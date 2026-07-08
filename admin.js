const formatCurrency = (val) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);

// SPA Authentication Logic
function checkAuth() {
    const isAuthenticated = sessionStorage.getItem('adminAuth') === 'true';
    const loginGate = document.getElementById('login-gate');
    const appDashboard = document.getElementById('app-dashboard');

    if (isAuthenticated) {
        loginGate.classList.remove('visible');
        appDashboard.classList.add('visible');
        renderDashboard();
    } else {
        appDashboard.classList.remove('visible');
        loginGate.classList.add('visible');
    }
}

document.getElementById('login-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const pin = document.getElementById('admin-pin').value;
    if (pin === '1234') {
        sessionStorage.setItem('adminAuth', 'true');
        document.getElementById('error-msg').style.display = 'none';
        checkAuth();
    } else {
        document.getElementById('error-msg').style.display = 'block';
        document.getElementById('admin-pin').value = '';
    }
});

let currentSearchTerm = '';
let currentRange = 'week';

function renderDashboard() {
    // Analytics KPIs
    const { start, end } = Analytics.getDateRange(currentRange);
    
    const orders = Analytics.getOrders(start, end);
    const tSales = orders.reduce((sum, o) => sum + o.total, 0);
    const orderCount = orders.length;
    const ticketPromedio = orderCount > 0 ? (tSales / orderCount) : 0;

    document.getElementById('kpi-ventas').textContent = formatCurrency(tSales);
    const kpiOrdersCount = document.getElementById('kpi-orders-count');
    if (kpiOrdersCount) kpiOrdersCount.textContent = `${orderCount} órdenes cerradas`;
    
    const kpiTicket = document.getElementById('kpi-ticket');
    if (kpiTicket) kpiTicket.textContent = formatCurrency(ticketPromedio);

    const inventoryValue = Analytics.getInventoryValue();
    document.getElementById('kpi-valor-inv').textContent = formatCurrency(inventoryValue);
    
    const alerts = Analytics.getAlertsCount();
    document.getElementById('kpi-alertas').textContent = alerts;

    // Render Inventario Table
    const invFragment = document.createDocumentFragment();
    const inventory = Analytics.getInventoryWithStock();

    for (const [key, item] of Object.entries(inventory)) {
        if (currentSearchTerm && !item.name.toLowerCase().includes(currentSearchTerm)) continue;

        const isLow = item.currentStock <= item.minimumStock;
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                ${item.name} 
                ${isLow ? '<span style="color:#FF3B30; font-size:0.8em; margin-left:8px; font-weight:600;">⚠️ Bajo</span>' : ''}
            </td>
            <td><strong>${item.currentStock}</strong></td>
            <td>${item.unit}</td>
            <td>${formatCurrency(item.averageCost)}</td>
            <td>
                <button class="btn-primary" data-action="open-adjust" data-id="${key}" data-name="${item.name}" style="background:transparent; color:var(--text-primary); border:1px solid var(--border-color); padding:0.25rem 0.5rem; font-size:0.8rem;">Ajuste Manual</button>
            </td>
        `;
        invFragment.appendChild(tr);
    }
    const tbodyInv = document.getElementById('inventory-tbody');
    tbodyInv.innerHTML = '';
    tbodyInv.appendChild(invFragment);

    // Render Costos Table
    const costFragment = document.createDocumentFragment();
    for (const [key, item] of Object.entries(inventory)) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${item.name}</td>
            <td>${formatCurrency(item.averageCost)} / ${item.unit}</td>
        `;
        costFragment.appendChild(tr);
    }
    const tbodyCost = document.getElementById('costs-tbody');
    tbodyCost.innerHTML = '';
    tbodyCost.appendChild(costFragment);

    // Canvas and new views rendering
    renderSalesCanvas();
    renderRecentActivity();
    renderSalesMix();
    renderInsights();
}

function renderRecentActivity() {
    const recentOrders = state.orders.slice(-5).map(o => ({
        type: 'sale',
        text: `Venta registrada (${o.folio})`,
        value: `+ ${formatCurrency(o.total)}`,
        date: new Date(o.createdAt),
        color: '#34C759' // success green
    }));

    const recentMoves = state.inventoryMovements.filter(m => m.reason !== 'Inventario Inicial').slice(-5).map(m => ({
        type: 'inv',
        text: m.type === 'purchase' ? `Entrada de ${state.ingredients[m.ingredientId].name}` : `Ajuste en ${state.ingredients[m.ingredientId].name}`,
        value: `${m.quantity > 0 ? '+' : ''}${m.quantity}`,
        date: new Date(m.date),
        color: m.type === 'purchase' ? 'var(--accent-color)' : '#FF3B30'
    }));

    const feed = [...recentOrders, ...recentMoves].sort((a, b) => b.date - a.date).slice(0, 6);
    
    const feedContainer = document.getElementById('activity-feed');
    if (!feedContainer) return;
    
    feedContainer.innerHTML = feed.map(item => `
        <div class="feed-item">
            <div class="feed-icon">${item.type === 'sale' ? '💰' : '📦'}</div>
            <div class="feed-content">
                <div class="feed-text">${item.text} <span class="feed-value" style="color: ${item.color}; margin-left: 5px;">${item.value}</span></div>
                <div class="feed-date">${item.date.toLocaleString()}</div>
            </div>
        </div>
    `).join('');
}

function renderSalesMix() {
    const { start, end } = Analytics.getDateRange(currentRange);
    const topProducts = Analytics.getTopSellingProducts(start, end).slice(0, 5);
    
    const tbody = document.getElementById('sales-mix-tbody');
    if (!tbody) return;
    
    tbody.innerHTML = topProducts.map(p => `
        <tr>
            <td>${p.name}</td>
            <td>${p.qty}</td>
            <td><strong>${formatCurrency(p.revenue)}</strong></td>
        </tr>
    `).join('');
}

function renderInsights() {
    const { start, end } = Analytics.getDateRange(currentRange);
    let insightsHtml = '';
    const alerts = Analytics.getAlertsCount();
    
    if (alerts > 0) {
         insightsHtml += `<div class="insight-item danger">⚠️ Tienes ${alerts} insumos críticos. Compra urgente necesaria.</div>`;
    } else {
         insightsHtml += `<div class="insight-item success">✅ Inventario saludable. No hay insumos críticos.</div>`;
    }
    
    const topProducts = Analytics.getTopSellingProducts(start, end);
    if (topProducts.length > 0) {
         insightsHtml += `<div class="insight-item success">🔥 ${topProducts[0].name} es tu producto estrella. Asegura stock de sus ingredientes.</div>`;
    }
    
    const container = document.getElementById('insights-container');
    if (container) container.innerHTML = insightsHtml;
}

let currentTooltipListener = null;

function initTooltip(canvas, getHitData) {
    const tooltip = document.getElementById('chart-tooltip');
    if (canvas._tooltipHandler) {
        canvas.removeEventListener('mousemove', canvas._tooltipHandler);
        canvas.removeEventListener('mouseleave', canvas._tooltipLeaveHandler);
    }
    
    canvas._tooltipHandler = (e) => {
        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        
        const hit = getHitData(mouseX, mouseY);
        
        if (hit) {
            tooltip.innerHTML = hit.html;
            tooltip.classList.add('visible');
            
            const virtualEl = {
                getBoundingClientRect() {
                    return {
                        width: 0, height: 0,
                        x: e.clientX, y: e.clientY,
                        top: e.clientY, left: e.clientX,
                        right: e.clientX, bottom: e.clientY
                    };
                }
            };
            
            if (window.FloatingUIDOM) {
                const { computePosition, offset, shift, flip } = window.FloatingUIDOM;
                computePosition(virtualEl, tooltip, {
                    placement: 'top',
                    middleware: [offset(15), flip(), shift({padding: 5})]
                }).then(({x, y}) => {
                    Object.assign(tooltip.style, {
                        left: `${x}px`,
                        top: `${y}px`,
                    });
                });
            } else {
                Object.assign(tooltip.style, {
                    left: `${e.clientX + 15}px`,
                    top: `${e.clientY - 30}px`,
                });
            }
        } else {
            tooltip.classList.remove('visible');
        }
    };
    
    canvas._tooltipLeaveHandler = () => {
        tooltip.classList.remove('visible');
    };
    
    canvas.addEventListener('mousemove', canvas._tooltipHandler);
    canvas.addEventListener('mouseleave', canvas._tooltipLeaveHandler);
}

function drawLineChart(canvasId, dataObj, color, labelFormatter) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || canvas.offsetParent === null) return; 
    
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    
    const padding = 45;
    const bottomPadding = 35;
    ctx.clearRect(0, 0, w, h);
    
    const { labels, values } = dataObj;
    if (!values || values.length === 0) return;
    
    const max = Math.max(...values, 1);
    const stepX = (w - padding * 2) / Math.max(values.length - 1, 1);
    const scaleY = (h - padding - bottomPadding) / max;
    
    ctx.strokeStyle = 'rgba(150, 150, 150, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, h - bottomPadding);
    ctx.lineTo(w - padding, h - bottomPadding);
    ctx.stroke();
    
    ctx.fillStyle = 'var(--text-secondary)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(labelFormatter(max), padding - 5, padding + 4);
    ctx.fillText(labelFormatter(max / 2), padding - 5, padding + (h - padding - bottomPadding)/2 + 4);
    ctx.fillText(labelFormatter(0), padding - 5, h - bottomPadding + 4);
    
    ctx.textAlign = 'center';
    if(labels.length > 0) ctx.fillText(labels[0], padding, h - bottomPadding + 15);
    if(labels.length > 1) ctx.fillText(labels[labels.length-1], w - padding, h - bottomPadding + 15);
    
    const points = [];
    
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    values.forEach((val, i) => {
        const x = padding + (i * stepX);
        const y = h - bottomPadding - (val * scaleY);
        points.push({ x, y, val, label: labels[i] });
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
    
    ctx.lineTo(w - padding, h - bottomPadding);
    ctx.lineTo(padding, h - bottomPadding);
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, color.replace('rgb', 'rgba').replace(')', ', 0.4)'));
    gradient.addColorStop(1, color.replace('rgb', 'rgba').replace(')', ', 0)'));
    ctx.fillStyle = gradient;
    ctx.fill();
    
    ctx.fillStyle = 'var(--surface-color)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    points.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });
    
    initTooltip(canvas, (mx, my) => {
        const hit = points.find(p => Math.hypot(p.x - mx, p.y - my) < 15);
        if(hit) return { html: `<strong>${hit.label}</strong><br/>${labelFormatter(hit.val)}` };
        return null;
    });
}

function drawBarChart(canvasId, labels, values, color, labelFormatter) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || canvas.offsetParent === null) return; 
    
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    
    const padding = 45;
    const bottomPadding = 35;
    ctx.clearRect(0, 0, w, h);
    
    if (!values || values.length === 0) return;
    
    const max = Math.max(...values, 1);
    const barWidth = Math.min(40, (w - padding * 2) / values.length * 0.6);
    const spacing = (w - padding * 2) / values.length;
    const scaleY = (h - padding - bottomPadding) / max;
    
    ctx.strokeStyle = 'rgba(150, 150, 150, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, h - bottomPadding);
    ctx.lineTo(w - padding, h - bottomPadding);
    ctx.stroke();
    
    ctx.fillStyle = 'var(--text-secondary)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(labelFormatter(max), padding - 5, padding + 4);
    ctx.fillText(labelFormatter(0), padding - 5, h - bottomPadding + 4);
    
    const rects = [];
    ctx.textAlign = 'center';
    
    values.forEach((val, i) => {
        const x = padding + (i * spacing) + (spacing - barWidth) / 2;
        const barH = val * scaleY;
        const y = h - bottomPadding - barH;
        
        ctx.fillStyle = color;
        ctx.fillRect(x, y, barWidth, barH);
        
        rects.push({ x, y, w: barWidth, h: barH, val, label: labels[i] });
        
        let shortLabel = labels[i].length > 10 ? labels[i].substring(0, 8) + '...' : labels[i];
        ctx.fillStyle = 'var(--text-secondary)';
        ctx.fillText(shortLabel, x + barWidth/2, h - bottomPadding + 15);
    });
    
    initTooltip(canvas, (mx, my) => {
        const hit = rects.find(r => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h);
        if(hit) return { html: `<strong>${hit.label}</strong><br/>${labelFormatter(hit.val)}` };
        return null;
    });
}

function renderSalesCanvas() {
    const data = Analytics.getSalesChartData(currentRange);
    drawLineChart('salesChart', data, 'rgb(255, 69, 0)', formatCurrency);
}

function renderModalCharts() {
    const salesData = Analytics.getSalesChartData(currentRange);
    drawLineChart('detailedSalesChart', salesData, 'rgb(255, 69, 0)', formatCurrency);
    
    const { start, end } = Analytics.getDateRange(currentRange);
    const topProducts = Analytics.getTopSellingProducts(start, end).slice(0, 5);
    const pLabels = topProducts.map(p => p.name);
    const pValues = topProducts.map(p => p.revenue);
    drawBarChart('topProductsChart', pLabels, pValues, 'rgb(52, 199, 89)', formatCurrency);
    
    const inv = Analytics.getInventoryWithStock();
    const invLabels = Object.values(inv).map(i => i.name);
    const invValues = Object.values(inv).map(i => i.currentStock);
    drawBarChart('inventoryChart', invLabels, invValues, 'rgb(0, 122, 255)', (v) => v);
}



// Search Feature
document.getElementById('inventory-search')?.addEventListener('input', (e) => {
    currentSearchTerm = e.target.value.toLowerCase();
    renderDashboard();
});

// UI TABS Logic
document.querySelectorAll('.sidebar-nav a[data-tab]').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.sidebar-nav li').forEach(li => li.classList.remove('active'));
        e.target.parentElement.classList.add('active');
        
        document.querySelectorAll('.tabs').forEach(tab => tab.classList.remove('active'));
        const targetTab = document.getElementById(e.target.dataset.tab);
        if (targetTab) {
            targetTab.classList.add('active');
            if (e.target.dataset.tab === 'tab-dashboard') {
                setTimeout(() => {
                    renderSalesCanvas();
                }, 50); 
            }
        }
    });
});

document.getElementById('logout-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    sessionStorage.removeItem('adminAuth');
    checkAuth();
});

// Event Delegation
document.body.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-action]');
    if (!trigger) return;

    const action = trigger.dataset.action;
    
    if (action === 'open-report') {
        document.getElementById('ticket-modal').showModal();
    }
    
    if (action === 'open-charts') {
        document.getElementById('charts-modal').showModal();
        setTimeout(() => {
            renderModalCharts();
        }, 100);
    }
    
    if (action === 'close-modal') {
        const targetId = trigger.dataset.target;
        if(targetId) document.getElementById(targetId).close();
    }
    
    if (action === 'print-ticket') {
        triggerPrint();
    }

    if (action === 'filter-date') {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        trigger.classList.add('active');
        currentRange = trigger.dataset.range;
        renderDashboard();
    }

    if (action === 'open-restock-modal') {
        const select = document.getElementById('r-ingredient');
        select.innerHTML = '<option value="" disabled selected>Selecciona un insumo...</option>';
        Object.values(state.ingredients).forEach(ing => {
            select.innerHTML += `<option value="${ing.id}">${ing.name}</option>`;
        });
        document.getElementById('restock-form').reset();
        document.getElementById('restock-modal').showModal();
    }

    if (action === 'open-adjust') {
        const id = trigger.dataset.id;
        const name = trigger.dataset.name;
        document.getElementById('adj-ingredient-id').value = id;
        document.getElementById('adj-ingredient-name').textContent = name;
        document.getElementById('adjust-form').reset();
        document.getElementById('adjust-modal').showModal();
    }

});

// Modals form submissions
document.getElementById('restock-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const ingredientId = document.getElementById('r-ingredient').value;
    const qty = parseFloat(document.getElementById('r-qty').value);
    
    const movement = {
        id: Analytics.generateId('mov'),
        ingredientId,
        type: 'purchase',
        quantity: qty,
        reason: 'Compra proveedor',
        date: document.getElementById('r-date').value + 'T12:00:00.000Z',
        cost: parseFloat(document.getElementById('r-cost').value) || 0,
        supplier: document.getElementById('r-supplier').value,
        lot: document.getElementById('r-lot').value,
        notes: document.getElementById('r-notes').value
    };

    state.inventoryMovements = [...state.inventoryMovements, movement];
    
    // Update average cost dynamically
    const currentCost = state.ingredients[ingredientId].averageCost;
    // Simplification for average cost, just picking the latest cost per unit
    const newUnitCost = movement.cost / qty; 
    const nextIngredients = JSON.parse(JSON.stringify(state.ingredients));
    nextIngredients[ingredientId].averageCost = (currentCost + newUnitCost) / 2;
    state.ingredients = nextIngredients;

    document.getElementById('restock-modal').close();
});

document.getElementById('adjust-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const ingredientId = document.getElementById('adj-ingredient-id').value;
    const qty = parseFloat(document.getElementById('adj-qty').value);
    const reason = document.getElementById('adj-reason').value;

    const movement = {
        id: Analytics.generateId('mov'),
        ingredientId,
        type: 'adjustment',
        quantity: qty,
        reason: reason,
        date: new Date().toISOString(),
        cost: 0 
    };

    state.inventoryMovements = [...state.inventoryMovements, movement];
    document.getElementById('adjust-modal').close();
});


function triggerPrint() {
    const formatClass = document.getElementById('ticket-format').value;
    const printArea = document.getElementById('print-area');
    printArea.className = `ticket-container ${formatClass}`;
    
    const { start, end } = Analytics.getDateRange(currentRange);
    const tSales = Analytics.getSales(start, end);
    const inventory = Analytics.getInventoryWithStock();

    printArea.innerHTML = `
        <h1>REPORTE LA CHINGADITA</h1>
        <p>Corte Operativo Global - Rango: ${currentRange}</p>
        <h3>INVENTARIO ACTUAL</h3>
        <table class="ticket-table">
            ${Object.values(inventory).map(i => `<tr><td>${i.name}</td><td style="text-align:right;">${i.currentStock} ${i.unit}</td></tr>`).join('')}
        </table>
        <h3 style="margin-top:10px; text-align:right;">VENTAS GLOBALES: ${formatCurrency(tSales)}</h3>
    `;

    document.getElementById('ticket-modal').close();
    window.print();
}

window.addEventListener('estadoActualizado', () => {
    renderDashboard();
});
window.addEventListener('resize', () => {
    renderSalesCanvas();
});

// Init SPA
checkAuth();
