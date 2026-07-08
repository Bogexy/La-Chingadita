/**
 * Motor de Analíticas - La Chingadita
 * Todas las consultas de negocio y cálculos complejos centralizados.
 */
class Analytics {
    
    // --- INVENTARIO ---

    /**
     * Calcula el stock real sumando todos los movimientos inmutables.
     */
    static calculateCurrentStock(ingredientId) {
        return state.inventoryMovements
            .filter(m => m.ingredientId === ingredientId)
            .reduce((total, m) => total + m.quantity, 0);
    }

    /**
     * Obtiene todos los insumos con su stock actual calculado.
     */
    static getInventoryWithStock() {
        const result = {};
        for (const [key, ing] of Object.entries(state.ingredients)) {
            result[key] = {
                ...ing,
                currentStock: this.calculateCurrentStock(key)
            };
        }
        return result;
    }

    /**
     * Calcula el valor total del inventario basado en costos promedios.
     */
    static getInventoryValue() {
        let totalValue = 0;
        const inventory = this.getInventoryWithStock();
        for (const ing of Object.values(inventory)) {
            if (ing.currentStock > 0) {
                totalValue += (ing.currentStock * ing.averageCost);
            }
        }
        return totalValue;
    }

    /**
     * Cuenta cuántos insumos están por debajo del stock mínimo.
     */
    static getAlertsCount() {
        let alerts = 0;
        const inventory = this.getInventoryWithStock();
        for (const ing of Object.values(inventory)) {
            if (ing.currentStock <= ing.minimumStock) {
                alerts++;
            }
        }
        return alerts;
    }


    // --- VENTAS Y ÓRDENES ---

    /**
     * Filtra órdenes en un rango de fechas.
     */
    static getOrders(startDate, endDate) {
        return state.orders.filter(o => {
            const date = new Date(o.createdAt);
            return date >= startDate && date <= endDate;
        });
    }

    /**
     * Calcula el total de ventas en un rango de fechas.
     */
    static getSales(startDate, endDate) {
        const orders = this.getOrders(startDate, endDate);
        return orders.reduce((total, o) => total + o.total, 0);
    }

    /**
     * Devuelve los productos más vendidos en un rango de fechas.
     */
    static getTopSellingProducts(startDate, endDate) {
        const orders = this.getOrders(startDate, endDate);
        const productSales = {};

        // Agrupar cantidades vendidas por producto
        orders.forEach(order => {
            order.items.forEach(item => {
                if (!productSales[item.productId]) {
                    const product = state.products.find(p => p.id === item.productId);
                    productSales[item.productId] = { 
                        name: product ? product.name : 'Producto Desconocido', 
                        qty: 0, 
                        revenue: 0 
                    };
                }
                productSales[item.productId].qty += item.quantity;
                productSales[item.productId].revenue += item.subtotal;
            });
        });

        // Convertir a array y ordenar de mayor a menor ingreso
        return Object.values(productSales).sort((a, b) => b.revenue - a.revenue);
    }

    /**
     * Devuelve las fechas límite basadas en un string de rango ("week", "month", "year")
     */
    static getDateRange(rangeString) {
        const now = new Date();
        const start = new Date(now);
        start.setHours(0,0,0,0);
        const end = new Date(now);
        end.setHours(23,59,59,999);

        if (rangeString === 'week') {
            const day = start.getDay();
            const diff = start.getDate() - day + (day === 0 ? -6 : 1); // Lunes
            start.setDate(diff);
        } else if (rangeString === 'month') {
            start.setDate(1);
        } else if (rangeString === 'year') {
            start.setMonth(0, 1);
        }
        return { start, end };
    }

    /**
     * Genera datos agrupados para la gráfica de ventas.
     */
    static getSalesChartData(rangeString) {
        const { start, end } = this.getDateRange(rangeString);
        const orders = this.getOrders(start, end);
        
        // Agrupar por días
        const dataMap = {};
        let currentDate = new Date(start);
        
        // Rellenar ceros para todos los días en el rango
        while (currentDate <= end) {
            const key = currentDate.toISOString().split('T')[0];
            dataMap[key] = 0;
            currentDate.setDate(currentDate.getDate() + 1);
            if(rangeString === 'year' && Object.keys(dataMap).length > 365) break; // sanity check
        }
        
        // Si es año agrupar mejor por meses, si es mes/semana agrupar por días.
        if (rangeString === 'year') {
            const monthMap = {};
            const monthLabels = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
            for(let i=0; i<12; i++) monthMap[i] = 0;
            orders.forEach(o => {
                const month = new Date(o.createdAt).getMonth();
                monthMap[month] += o.total;
            });
            return { labels: monthLabels, values: Object.values(monthMap) };
        }

        orders.forEach(o => {
            const key = o.createdAt.split('T')[0];
            if (dataMap[key] !== undefined) {
                dataMap[key] += o.total;
            }
        });
        
        // Formatear etiquetas de días
        const labels = Object.keys(dataMap).map(d => {
            const parts = d.split('-');
            return `${parts[2]}/${parts[1]}`;
        });
        return { labels, values: Object.values(dataMap) };
    }


    // --- UTILIDADES ---

    static generateId(prefix = 'id') {
        return `${prefix}_${Math.random().toString(36).substr(2, 9)}`;
    }

    static generateFolio() {
        const today = new Date();
        const dateStr = today.toISOString().split('T')[0].replace(/-/g, '').substring(2);
        const count = state.orders.length + 1;
        return `F${dateStr}-${count.toString().padStart(4, '0')}`;
    }
}
