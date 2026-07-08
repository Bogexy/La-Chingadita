const cartDrawer = document.getElementById('cart-drawer');
const cartOverlay = document.getElementById('cart-overlay');
const formatCurrency = (val) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);

function initStore() {
    renderProducts();
    renderCart();
}

function renderProducts() {
    const container = document.getElementById('products-container');
    container.innerHTML = '';
    
    state.products.forEach(p => {
        const card = document.createElement('div');
        card.className = 'product-card';
        card.innerHTML = `
            <img src="${p.image}" alt="${p.name}" class="product-image">
            <div class="product-info">
                <div class="product-title">${p.name}</div>
                <div class="product-desc">${p.desc}</div>
                <div class="product-price">${formatCurrency(p.price)}</div>
                <button class="btn-primary add-to-cart-btn" data-id="${p.id}">Agregar al Carrito</button>
            </div>
        `;
        container.appendChild(card);
    });
}

function renderCart() {
    const container = document.getElementById('cart-items-container');
    const counter = document.getElementById('cart-count');
    const totalEl = document.getElementById('cart-total');
    
    container.innerHTML = '';
    let totalQty = 0;
    let totalPrice = 0;

    if (state.cart.length === 0) {
        container.innerHTML = `<p style="color:var(--text-secondary); text-align:center;">El carrito está vacío.</p>`;
    } else {
        state.cart.forEach(item => {
            totalQty += item.qty;
            totalPrice += item.price * item.qty;

            const div = document.createElement('div');
            div.className = 'cart-item';
            div.innerHTML = `
                <div>
                    <div style="font-weight:600;">${item.name}</div>
                    <div style="color:var(--text-secondary);">${formatCurrency(item.price)} c/u</div>
                </div>
                <div class="cart-item-controls" style="display:flex; align-items:center; gap:0.5rem; background:var(--bg-color); padding:0.25rem; border-radius:12px;">
                    <button class="qty-btn" data-action="dec-cart" data-id="${item.id}" style="width:24px;height:24px;border:none;border-radius:50%;background:var(--surface-color);cursor:pointer;">-</button>
                    <span style="font-weight:bold; width:20px; text-align:center;">${item.qty}</span>
                    <button class="qty-btn" data-action="add-cart" data-id="${item.id}" style="width:24px;height:24px;border:none;border-radius:50%;background:var(--surface-color);cursor:pointer;">+</button>
                </div>
            `;
            container.appendChild(div);
        });
    }

    counter.textContent = totalQty;
    totalEl.textContent = formatCurrency(totalPrice);
}

function openCart() {
    cartDrawer.classList.add('active');
    cartOverlay.classList.add('active');
}

function closeCart() {
    cartDrawer.classList.remove('active');
    cartOverlay.classList.remove('active');
}

function processCheckout(e) {
    e.preventDefault();
    if (state.cart.length === 0) return;

    const subtotal = state.cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
    const orderId = Analytics.generateId('ord');
    const folio = Analytics.generateFolio();
    const date = new Date().toISOString();

    const order = {
        id: orderId,
        folio: folio,
        createdAt: date,
        updatedAt: date,
        status: 'completed',
        paymentMethod: 'cash',
        customer: {
            name: document.getElementById('c-name')?.value || 'Mostrador',
            phone: document.getElementById('c-phone')?.value || '',
            address: document.getElementById('c-address')?.value || ''
        },
        items: state.cart.map(item => ({
            productId: item.id,
            quantity: item.qty,
            price: item.price,
            subtotal: item.price * item.qty
        })),
        subtotal: subtotal,
        taxes: 0,
        discount: 0,
        total: subtotal
    };

    const newMovements = [];
    
    state.cart.forEach(item => {
        const recipe = state.recipes[item.id];
        if (recipe) {
            for (const [ingredientId, amount] of Object.entries(recipe)) {
                newMovements.push({
                    id: Analytics.generateId('mov'),
                    ingredientId: ingredientId,
                    type: 'sale',
                    quantity: -(amount * item.qty),
                    reason: `Venta Folio ${folio}`,
                    date: date,
                    orderId: orderId,
                    cost: (state.ingredients[ingredientId]?.averageCost || 0) * (amount * item.qty)
                });
            }
        }
    });

    state.orders = [...state.orders, order];
    state.inventoryMovements = [...state.inventoryMovements, ...newMovements];
    state.lastOrder = [...state.cart];
    state.cart = [];

    closeCart();
    openTicketModal();
}

function openTicketModal() {
    const modal = document.getElementById('ticket-modal');
    if (modal) modal.showModal();
}

function triggerPrint() {
    const formatClass = document.getElementById('ticket-format').value;
    const printArea = document.getElementById('print-area');
    printArea.className = `ticket-container ${formatClass}`;
    
    const total = state.lastOrder.reduce((acc, item) => acc + (item.price * item.qty), 0);
    printArea.innerHTML = `
        <h1>LA CHINGADITA</h1>
        <p>¡Gracias por enchilarte con nosotros!</p>
        <table class="ticket-table" style="width:100%; text-align:left; margin:1rem 0;">
            ${state.lastOrder.map(i => `<tr><td>${i.qty}x</td><td>${i.name}</td><td style="text-align:right;">${formatCurrency(i.price * i.qty)}</td></tr>`).join('')}
        </table>
        <div class="ticket-total" style="font-size:1.2rem; font-weight:bold; text-align:right;">TOTAL: ${formatCurrency(total)}</div>
        <p style="margin-top:20px; font-size:0.8em; border-top:1px dashed #000; padding-top:10px; text-align:center;">Ticket No: #${Math.floor(Math.random()*10000)}<br/>Fecha: ${new Date().toLocaleString('es-MX')}</p>
    `;

    document.getElementById('ticket-modal').close();
    window.print();
}

// Eventos Globales y de Estado
window.addEventListener('estadoActualizado', () => {
    renderCart();
});

document.body.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-action], .add-to-cart-btn, #open-cart, #close-cart');
    if (!trigger) return;

    if (trigger.id === 'open-cart') openCart();
    if (trigger.id === 'close-cart' || trigger.id === 'cart-overlay') closeCart();

    const action = trigger.dataset.action || (trigger.classList.contains('add-to-cart-btn') ? 'add-cart' : null);
    const id = trigger.dataset.id;

    if (action === 'add-cart') {
        const currentCart = [...state.cart];
        const existing = currentCart.find(i => i.id === id);
        if (existing) {
            existing.qty++;
        } else {
            const productData = state.products.find(p => p.id === id);
            currentCart.push({ ...productData, qty: 1 });
        }
        state.cart = currentCart;
        if (!cartDrawer.classList.contains('active')) openCart();
    }
    
    if (action === 'dec-cart') {
        let currentCart = [...state.cart];
        const existing = currentCart.find(i => i.id === id);
        if (existing.qty > 1) existing.qty--;
        else currentCart = currentCart.filter(i => i.id !== id);
        state.cart = currentCart;
    }
    
    if (action === 'print-ticket') {
        triggerPrint();
    }
    
    if (action === 'close-modal') {
        document.getElementById('ticket-modal').close();
    }
});

document.getElementById('cart-overlay').addEventListener('click', closeCart);
const checkoutForm = document.getElementById('checkout-form');
if (checkoutForm) {
    checkoutForm.addEventListener('submit', processCheckout);
}

// Iniciar aplicación
initStore();
