/*
 * World Security Solution CRM – Client-side JavaScript
 * Handles: dynamic product rows, profit calculations, delivery toggle,
 *          simple calculator, and business calculator.
 * All persistence is handled server-side (MongoDB); no localStorage used.
 */

document.addEventListener('DOMContentLoaded', () => {
    // ─── Add Entry page logic ───────────────────────────────────
    const entryForm = document.getElementById('entryForm');
    if (entryForm) {
        initAddEntryPage();
    }

    // ─── Calculators page logic ─────────────────────────────────
    const simpleCalcDisplay = document.getElementById('simpleCalcDisplay');
    if (simpleCalcDisplay) {
        initSimpleCalculator();
        initBusinessCalculator();
    }
});

/* ═══════════════════════════════════════════════════════════════
   ADD ENTRY PAGE
   ═══════════════════════════════════════════════════════════════ */
function initAddEntryPage() {
    const productItemsContainer = document.getElementById('productItemsContainer');
    const addProductBtn = document.getElementById('addProductBtn');
    const deliveryOption = document.getElementById('deliveryOption');
    const deliveryChargeInput = document.getElementById('deliveryCharge');
    const deliveryChargeGroup = document.getElementById('deliveryChargeGroup');
    const totalProfitField = document.getElementById('totalProfitField');
    const entryResetBtn = document.getElementById('entryResetBtn');
    const dateInput = document.getElementById('date');

    // Set default date to today
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;

    // Attach listeners to initial row
    attachRowListeners(productItemsContainer.querySelector('.product-row'), false);

    // Add Product button → insert new row
    addProductBtn.addEventListener('click', () => {
        const row = createItemRow(false);
        productItemsContainer.appendChild(row);
        updateTotalProfitField();
    });

    // Delivery toggle
    deliveryOption.addEventListener('change', () => {
        deliveryChargeGroup.style.display = deliveryOption.value === 'yes' ? 'block' : 'none';
        if (deliveryOption.value !== 'yes') deliveryChargeInput.value = '';
        updateTotalProfitField();
    });

    deliveryChargeInput.addEventListener('input', updateTotalProfitField);

    // Reset button
    entryResetBtn.addEventListener('click', (e) => {
        e.preventDefault();
        // Clear all rows, add one fresh row
        productItemsContainer.innerHTML = '';
        const row = createDefaultRow();
        productItemsContainer.appendChild(row);
        attachRowListeners(row, false);
        deliveryChargeGroup.style.display = 'none';
        deliveryChargeInput.value = '';
        totalProfitField.value = '';
        dateInput.value = today;
        document.getElementById('customerName').value = '';
        document.getElementById('status').selectedIndex = 0;
        deliveryOption.selectedIndex = 0;
    });

    // ─── Helper functions ──────────────────────────────────────
    function createDefaultRow() {
        const row = document.createElement('div');
        row.className = 'product-row';
        row.innerHTML = `
      <input type="text" name="productName" class="item-productName" placeholder="Product Name" required />
      <input type="number" name="buyingPrice" class="item-buyingPrice" placeholder="Buying Price" min="0" step="0.01" required />
      <input type="number" name="sellingPrice" class="item-sellingPrice" placeholder="Selling Price" min="0" step="0.01" required />
      <input type="number" name="quantity" class="item-quantity" placeholder="Qty" min="1" step="1" value="1" required />
      <input type="number" class="item-profit" placeholder="Profit" readonly />
      <button type="button" class="remove-product" title="Remove">&times;</button>
    `;
        return row;
    }

    function createItemRow() {
        const row = createDefaultRow();
        attachRowListeners(row, false);
        return row;
    }

    function attachRowListeners(row, isBusiness) {
        if (!row) return;
        const buyingField = row.querySelector('.item-buyingPrice');
        const sellingField = row.querySelector('.item-sellingPrice');
        const quantityField = row.querySelector('.item-quantity');
        const profitField = row.querySelector('.item-profit');
        const removeBtn = row.querySelector('.remove-product');

        function updateRowProfit() {
            const bp = parseFloat(buyingField.value) || 0;
            const sp = parseFloat(sellingField.value) || 0;
            const qty = parseInt(quantityField.value) || 1;
            profitField.value = ((sp - bp) * qty).toFixed(2);
            updateTotalProfitField();
        }

        [buyingField, sellingField, quantityField].forEach(input => {
            input.addEventListener('input', updateRowProfit);
        });

        removeBtn.addEventListener('click', () => {
            row.remove();
            updateTotalProfitField();
        });
    }

    function updateTotalProfitField() {
        let sum = 0;
        productItemsContainer.querySelectorAll('.product-row').forEach(row => {
            sum += parseFloat(row.querySelector('.item-profit').value) || 0;
        });
        if (deliveryOption.value === 'yes') {
            sum -= parseFloat(deliveryChargeInput.value) || 0;
        }
        totalProfitField.value = sum.toFixed(2);
    }
}

/* ═══════════════════════════════════════════════════════════════
   SIMPLE CALCULATOR
   ═══════════════════════════════════════════════════════════════ */
function initSimpleCalculator() {
    const display = document.getElementById('simpleCalcDisplay');
    const calcButtons = document.querySelectorAll('.calc-btn');
    const clearBtn = document.getElementById('clearCalc');
    const equalsBtn = document.getElementById('calcEquals');
    let expression = '';

    function updateDisplay() {
        display.value = expression;
    }

    calcButtons.forEach(btn => {
        if (btn.id === 'calcEquals' || btn.id === 'clearCalc') return;
        btn.addEventListener('click', () => {
            expression += btn.getAttribute('data-value');
            updateDisplay();
        });
    });

    clearBtn.addEventListener('click', () => {
        expression = '';
        updateDisplay();
    });

    equalsBtn.addEventListener('click', () => {
        try {
            const sanitized = expression.replace(/÷/g, '/').replace(/×/g, '*').replace(/−/g, '-');
            expression = String(eval(sanitized || '0'));
        } catch {
            expression = 'Error';
        }
        updateDisplay();
    });

    updateDisplay();
}

/* ═══════════════════════════════════════════════════════════════
   BUSINESS CALCULATOR
   ═══════════════════════════════════════════════════════════════ */
function initBusinessCalculator() {
    const container = document.getElementById('businessItemsContainer');
    const addBtn = document.getElementById('addBusinessItemBtn');
    const deliveryOption = document.getElementById('businessDeliveryOption');
    const deliveryCharge = document.getElementById('businessDeliveryCharge');
    const deliveryGroup = document.getElementById('businessDeliveryGroup');
    const totalBuyingEl = document.getElementById('businessTotalBuying');
    const totalSellingEl = document.getElementById('businessTotalSelling');
    const totalDeliveryEl = document.getElementById('businessTotalDelivery');
    const totalProfitEl = document.getElementById('businessTotalProfit');
    const calcBtn = document.getElementById('businessCalcBtn');
    const calcForm = document.getElementById('businessCalcForm');

    if (!container) return;

    // Add initial row
    container.appendChild(createBusinessRow());
    updateSummary();

    addBtn.addEventListener('click', () => {
        container.appendChild(createBusinessRow());
        updateSummary();
    });

    deliveryOption.addEventListener('change', () => {
        deliveryGroup.style.display = deliveryOption.value === 'yes' ? 'block' : 'none';
        if (deliveryOption.value !== 'yes') deliveryCharge.value = '';
        updateSummary();
    });

    deliveryCharge.addEventListener('input', updateSummary);

    calcBtn.addEventListener('click', (e) => {
        e.preventDefault();
        updateSummary();
    });

    calcForm.addEventListener('reset', () => {
        setTimeout(() => {
            container.innerHTML = '';
            container.appendChild(createBusinessRow());
            deliveryGroup.style.display = 'none';
            deliveryCharge.value = '';
            updateSummary();
        }, 0);
    });

    function createBusinessRow() {
        const row = document.createElement('div');
        row.className = 'business-row';
        row.innerHTML = `
      <input type="text" class="item-productName" placeholder="Product Name" />
      <input type="number" class="item-buyingPrice" placeholder="Buying Price" min="0" step="0.01" />
      <input type="number" class="item-sellingPrice" placeholder="Selling Price" min="0" step="0.01" />
      <input type="number" class="item-quantity" placeholder="Qty" min="1" step="1" value="1" />
      <input type="number" class="item-profit" placeholder="Profit" readonly />
      <button type="button" class="remove-product" title="Remove">&times;</button>
    `;

        const bp = row.querySelector('.item-buyingPrice');
        const sp = row.querySelector('.item-sellingPrice');
        const qty = row.querySelector('.item-quantity');
        const profit = row.querySelector('.item-profit');
        const removeBtn = row.querySelector('.remove-product');

        function updateRow() {
            const bpv = parseFloat(bp.value) || 0;
            const spv = parseFloat(sp.value) || 0;
            const qv = parseInt(qty.value) || 1;
            profit.value = ((spv - bpv) * qv).toFixed(2);
            updateSummary();
        }

        [bp, sp, qty].forEach(i => i.addEventListener('input', updateRow));
        removeBtn.addEventListener('click', () => { row.remove(); updateSummary(); });

        return row;
    }

    function updateSummary() {
        let totalBuying = 0, totalSelling = 0;
        container.querySelectorAll('.business-row').forEach(row => {
            const bp = parseFloat(row.querySelector('.item-buyingPrice').value) || 0;
            const sp = parseFloat(row.querySelector('.item-sellingPrice').value) || 0;
            const qty = parseInt(row.querySelector('.item-quantity').value) || 1;
            totalBuying += bp * qty;
            totalSelling += sp * qty;
        });
        const del = deliveryOption.value === 'yes' ? (parseFloat(deliveryCharge.value) || 0) : 0;
        const profit = (totalSelling - totalBuying) - del;
        totalBuyingEl.textContent = `PKR ${totalBuying.toFixed(2)}`;
        totalSellingEl.textContent = `PKR ${totalSelling.toFixed(2)}`;
        totalDeliveryEl.textContent = `PKR ${del.toFixed(2)}`;
        totalProfitEl.textContent = `PKR ${profit.toFixed(2)}`;
    }
}
