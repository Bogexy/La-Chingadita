/**
 * DB Reactiva - La Chingadita (ERP Architecture)
 * Basada en Proxy (Pub/Sub) para actualizar UI automagicamente.
 */
class StorageService {
    static KEY = 'la_chingadita_db_v3';

    static save(data) {
        try {
            localStorage.setItem(this.KEY, JSON.stringify(data));
        } catch (err) {
            console.warn('No se pudo guardar el estado:', err);
        }
    }

    static load() {
        try {
            const raw = localStorage.getItem(this.KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            return null;
        }
    }
}

const initialDate = new Date().toISOString();

const initialDB = {
    products: [
        { id: 'p1', name: 'Salsa Chingadita - Habanero', price: 120, desc: 'Salsa premium de chile habanero artesanal. 250ml.', image: 'assets/habanero_sauce_1783309549861.png' },
        { id: 'p2', name: 'Salsa Chingadita - Macha', price: 140, desc: 'Con ajonjolí y ajo. 250ml.', image: 'assets/chile_seco_1783309573421.png' },
        { id: 'p3', name: 'Chicharrón en Salsa', price: 150, desc: 'Chicharrón de cerdo bañado en salsa picante.', image: 'assets/chicharron_1783309562535.png' }
    ],
    recipes: {
        p1: { habanero: 150, ajo: 15, manteca: 20, botes: 1, etiquetas: 1 },
        p2: { habanero: 100, ajo: 25, manteca: 20, botes: 1, etiquetas: 1 },
        p3: { habanero: 40, ajo: 10, manteca: 15, botes: 1, etiquetas: 1 }
    },
    ingredients: {
        habanero:  { id: 'habanero',  name: 'Chile Habanero',      unit: 'g',   minimumStock: 2000, averageCost: 0.12 },
        ajo:       { id: 'ajo',       name: 'Ajo Pelado',          unit: 'g',   minimumStock: 500,  averageCost: 0.08 },
        manteca:   { id: 'manteca',   name: 'Manteca de Cerdo',    unit: 'g',   minimumStock: 1500, averageCost: 0.05 },
        botes:     { id: 'botes',     name: 'Frasco de Vidrio',    unit: 'pzs', minimumStock: 100,  averageCost: 8.50 },
        etiquetas: { id: 'etiquetas', name: 'Etiquetas Frontales', unit: 'pzs', minimumStock: 100,  averageCost: 2.00 }
    },
    inventoryMovements: [],
    orders: [],
    customers: [],
    settings: {},
    cart: [],
    lastOrder: []
};

function normalizeState(loaded, fallback) {
    if (!loaded || typeof loaded !== 'object') return fallback;
    
    // Maintain old cart reference
    const cart = Array.isArray(loaded.cart) ? loaded.cart : [];
    const lastOrder = Array.isArray(loaded.lastOrder) ? loaded.lastOrder : fallback.lastOrder;

    return {
        products: Array.isArray(loaded.products) ? loaded.products : fallback.products,
        recipes: loaded.recipes && typeof loaded.recipes === 'object' ? loaded.recipes : fallback.recipes,
        ingredients: loaded.ingredients && typeof loaded.ingredients === 'object' ? loaded.ingredients : fallback.ingredients,
        inventoryMovements: Array.isArray(loaded.inventoryMovements) ? loaded.inventoryMovements : fallback.inventoryMovements,
        orders: Array.isArray(loaded.orders) ? loaded.orders : fallback.orders,
        customers: Array.isArray(loaded.customers) ? loaded.customers : fallback.customers,
        settings: loaded.settings && typeof loaded.settings === 'object' ? loaded.settings : fallback.settings,
        cart,
        lastOrder
    };
}

const proxyCache = new WeakMap();
const knownProxies = new WeakSet();

function reactive(target, onChange) {
    if (target === null || typeof target !== 'object') return target;
    if (knownProxies.has(target)) return target;
    if (proxyCache.has(target)) return proxyCache.get(target);

    const handler = {
        get(obj, prop, receiver) {
            const value = Reflect.get(obj, prop, receiver);
            return reactive(value, onChange);
        },
        set(obj, prop, value, receiver) {
            const previous = obj[prop];
            const ok = Reflect.set(obj, prop, value, receiver);
            if (ok && previous !== value) onChange(prop, value, obj);
            return ok;
        },
        deleteProperty(obj, prop) {
            const existed = prop in obj;
            const ok = Reflect.deleteProperty(obj, prop);
            if (ok && existed) onChange(prop, undefined, obj);
            return ok;
        }
    };

    const proxy = new Proxy(target, handler);
    proxyCache.set(target, proxy);
    knownProxies.add(proxy);
    return proxy;
}

const rawState = normalizeState(StorageService.load(), initialDB);

function onStateChange(property) {
    // Only dispatch if property is something we care to re-render immediately
    window.dispatchEvent(new CustomEvent('estadoActualizado', { detail: { property } }));
    StorageService.save(rawState);
}

// Global state accessible anywhere
window.state = reactive(rawState, onStateChange);
