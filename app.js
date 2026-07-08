/**
 * La Chingadita - Dashboard App
 * Architecture: Pub/Sub natively using Proxy
 */

// ==========================================
// 1. STATE & ARCHITECTURE (Pub/Sub)
// ==========================================

const STORAGE_KEY = 'laChingaditaState';

// Default initial state
const defaultState = {
    inventory: {
        habanero: { id: 'habanero', name: 'Habanero', quantity: 10, unit: 'kg' },
        ajo: { id: 'ajo', name: 'Ajo', quantity: 5, unit: 'kg' },
        manteca: { id: 'manteca', name: 'Manteca', quantity: 8, unit: 'kg' },
        botes: { id: 'botes', name: 'Botes', quantity: 150, unit: 'unidades' },
        etiquetas: { id: 'etiquetas', name: 'Etiquetas', quantity: 200, unit: 'unidades' }
    },
    costs: {
        operativos: 1500,
        produccion: 850
    },
    history: [
        { label: 'Ene', value: 2000 },
        { label: 'Feb', value: 2150 },
        { label: 'Mar', value: 1980 },
        { label: 'Abr', value: 2350 },
        { label: 'May', value: 2200 },
        { label: 'Jun', value: 2450 }
    ]
};

// Data Persistence Layer (localStorage API abstraction)
const storage = {
    load: () => {
        const data = localStorage.getItem(STORAGE_KEY);
        // Deserializing data; ready to swap with `fetch('/api/state')` in the future
        return data ? JSON.parse(data) : JSON.parse(JSON.stringify(defaultState));
    },
    save: (data) => {
        // Ready to swap with `fetch('/api/state', { method: 'POST', body: ... })`
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
};

// State Proxy Handler
const stateHandler = {
    set(target, property, value, receiver) {
        // Set the property value
        const success = Reflect.set(target, property, value, receiver);
        if (success) {
            // Save to persistence
            storage.save(state);
            // Fire global event for UI updates
            document.dispatchEvent(new CustomEvent('estadoActualizado', { detail: { property, value } }));
        }
        return success;
    },
    get(target, property, receiver) {
        // Deep proxy for nested objects so they also trigger updates
        const item = Reflect.get(target, property, receiver);
        if (item && typeof item === 'object') {
            return new Proxy(item, stateHandler);
        }
        return item;
    }
};

// Global Reactive State
const state = new Proxy(storage.load(), stateHandler);


// ==========================================
// 2. UI MANIPULATION & RENDER
// ==========================================

// Cache DOM elements
const DOM = {
    kpiOperativos: document.getElementById('kpi-operativos'),
    kpiProduccion: document.getElementById('kpi-produccion'),
    kpiTotal: document.getElementById('kpi-total'),
    inventoryBody: document.getElementById('inventory-body'),
    canvas: document.getElementById('costChart'),
    mainContainer: document.getElementById('main-container')
};

// Formatters
const formatCurrency = (num) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(num);

// Render functions
const renderKPIs = () => {
    DOM.kpiOperativos.textContent = formatCurrency(state.costs.operativos);
    DOM.kpiProduccion.textContent = formatCurrency(state.costs.produccion);
    DOM.kpiTotal.textContent = formatCurrency(state.costs.operativos + state.costs.produccion);
};

const renderInventory = () => {
    // Optimization: DocumentFragment for batch DOM insertion
    const fragment = document.createDocumentFragment();
    
    Object.values(state.inventory).forEach(item => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="item-name">${item.name}</td>
            <td><strong>${item.quantity}</strong></td>
            <td>${item.unit}</td>
            <td class="actions-cell">
                <button class="btn-icon" data-action="decrement" data-id="${item.id}" aria-label="Restar 1">-</button>
                <button class="btn-icon" data-action="increment" data-id="${item.id}" aria-label="Sumar 1">+</button>
            </td>
        `;
        fragment.appendChild(tr);
    });

    DOM.inventoryBody.innerHTML = '';
    DOM.inventoryBody.appendChild(fragment);
};


// ==========================================
// 3. CANVAS DATA VISUALIZATION
// ==========================================

const renderChart = () => {
    if (!DOM.canvas) return;
    
    const ctx = DOM.canvas.getContext('2d');
    const width = DOM.canvas.width;
    const height = DOM.canvas.height;
    const padding = 40;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    const data = state.history;
    if (!data || data.length === 0) return;

    // Find max value for scaling
    const maxValue = Math.max(...data.map(d => d.value)) * 1.2; // 20% headroom
    
    // Calculate layout
    const chartWidth = width - (padding * 2);
    const chartHeight = height - (padding * 2);
    const xStep = chartWidth / (data.length - 1);
    
    // Check color scheme for axes
    const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const gridColor = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
    const textColor = isDark ? '#A1A1A6' : '#86868B';
    const accentColor = '#FF4500';

    // Draw Grid and Y-Axis labels
    ctx.beginPath();
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.fillStyle = textColor;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    
    const lines = 5;
    for (let i = 0; i <= lines; i++) {
        const y = padding + (chartHeight * (i / lines));
        const val = Math.round(maxValue * (1 - (i / lines)));
        
        ctx.moveTo(padding, y);
        ctx.lineTo(width - padding, y);
        ctx.fillText('$' + val, padding - 10, y + 4);
    }
    ctx.stroke();

    // Draw Line
    ctx.beginPath();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    data.forEach((point, index) => {
        const x = padding + (index * xStep);
        const y = padding + chartHeight - ((point.value / maxValue) * chartHeight);
        
        if (index === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
        
        // Draw X-Axis labels
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.fillText(point.label, x, height - padding + 20);
    });
    ctx.stroke();

    // Draw Points
    ctx.fillStyle = accentColor;
    data.forEach((point, index) => {
        const x = padding + (index * xStep);
        const y = padding + chartHeight - ((point.value / maxValue) * chartHeight);
        
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isDark ? '#181A20' : '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
    });
};


// ==========================================
// 4. EVENTS & DELEGATION
// ==========================================

// Subscribe to state changes (Pub/Sub)
document.addEventListener('estadoActualizado', () => {
    // Re-render components
    renderKPIs();
    renderInventory();
    renderChart();
});

// Watch for dark mode changes to re-render chart accurately
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderChart);

// Event Delegation on main container
DOM.mainContainer.addEventListener('click', (e) => {
    const action = e.target.dataset.action;
    if (!action) return;

    // Handle inventory increment/decrement
    if (action === 'increment' || action === 'decrement') {
        const id = e.target.dataset.id;
        const currentQty = state.inventory[id].quantity;
        
        if (action === 'increment') {
            state.inventory[id].quantity = currentQty + 1;
        } else if (action === 'decrement' && currentQty > 0) {
            state.inventory[id].quantity = currentQty - 1;
        }
    }

    // Handle Reset
    if (action === 'reset-inventory') {
        if(confirm('¿Estás seguro de reiniciar el stock a 0?')) {
            Object.keys(state.inventory).forEach(key => {
                state.inventory[key].quantity = 0;
            });
            // Update history just as an example of reactivity
            state.history.push({ label: 'Nuevo', value: Math.floor(Math.random() * 1000) + 1500 });
            if(state.history.length > 8) state.history.shift();
            // Assigning array triggers setter
            state.history = [...state.history]; 
        }
    }
});


// ==========================================
// 5. INITIALIZATION
// ==========================================
const init = () => {
    // Initial Render
    renderKPIs();
    renderInventory();
    // Use setTimeout to ensure styles (like fonts) are loaded before drawing canvas
    setTimeout(renderChart, 0); 
};

// Boot App
init();
