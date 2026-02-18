/*
 * World Security Solution CRM
 * This script handles data entry, local storage persistence, dashboard updates
 * and dynamic rendering of records. It uses the HTML5 Web Storage API to
 * preserve entries between sessions, so your data remains available when
 * you refresh or reopen the page. The profit for each entry is calculated
 * automatically based on the buying price, selling price and quantity.
 */

// Select DOM elements once to avoid repeated lookups
const navLinks = document.querySelectorAll('.nav-link');
const sections = document.querySelectorAll('.section');
const entryForm = document.getElementById('entryForm');
const customerNameInput = document.getElementById('customerName');
// Dynamic product containers and controls for Add Entry
const productItemsContainer = document.getElementById('productItemsContainer');
const addProductBtn = document.getElementById('addProductBtn');
const deliveryOption = document.getElementById('deliveryOption');
const deliveryChargeInput = document.getElementById('deliveryCharge');
const deliveryChargeGroup = document.getElementById('deliveryChargeGroup');
const totalProfitField = document.getElementById('totalProfitField');
const entryResetBtn = document.getElementById('entryResetBtn');

// Monthly summary elements
const monthlyProfitEl = document.getElementById('monthlyProfit');
const currentTimeEl = document.getElementById('currentTime');

// Business calculator elements
const businessItemsContainer = document.getElementById('businessItemsContainer');
const addBusinessItemBtn = document.getElementById('addBusinessItemBtn');
const businessDeliveryOption = document.getElementById('businessDeliveryOption');
const businessDeliveryCharge = document.getElementById('businessDeliveryCharge');
const businessDeliveryGroup = document.getElementById('businessDeliveryGroup');
const businessTotalBuyingEl = document.getElementById('businessTotalBuying');
const businessTotalSellingEl = document.getElementById('businessTotalSelling');
const businessTotalDeliveryEl = document.getElementById('businessTotalDelivery');
const businessTotalProfitEl = document.getElementById('businessTotalProfit');
const businessCalcBtn = document.getElementById('businessCalcBtn');
const businessCalcReset = document.getElementById('businessCalcReset');

// Reference to the business calculator form.  Without defining this,
// adding a reset listener on the form would throw an error.  See
// index.html where the form has id="businessCalcForm".
const businessCalcForm = document.getElementById('businessCalcForm');

// Simple calculator elements
const simpleCalcDisplay = document.getElementById('simpleCalcDisplay');
const calcButtons = document.querySelectorAll('.calc-btn');
const clearCalcBtn = document.getElementById('clearCalc');
const calcEqualsBtn = document.getElementById('calcEquals');
const dateInput = document.getElementById('date');
const statusInput = document.getElementById('status');
const statusFilter = document.getElementById('statusFilter');
// Month filter input on records page
const monthFilter = document.getElementById('monthFilter');
const recordsTableBody = document.getElementById('recordsTableBody');
const recentTableBody = document.getElementById('recentTableBody');
const totalTransactionsEl = document.getElementById('totalTransactions');
const totalProfitEl = document.getElementById('totalProfit');
const pendingBillsEl = document.getElementById('pendingBills');

// Data storage key
const STORAGE_KEY = 'crmEntries';

// In-memory array of entries
let entries = [];

/**
 * Format a date string into a more human-friendly format (YYYY-MM-DD -> dd MMM yyyy)
 * @param {string} dateString
 * @returns {string}
 */
function formatDate(dateString) {
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    return dateString;
  }
  const options = { day: '2-digit', month: 'short', year: 'numeric' };
  return date.toLocaleDateString('en-GB', options);
}

/**
 * Update the options in the month filter select. It scans all entries to
 * determine unique year-month prefixes (YYYY-MM), sorts them, and
 * constructs human-friendly labels (e.g., "January 2026"). When
 * generating the list, it preserves the currently selected value if
 * possible. If no entries exist, only the default "All" option remains.
 */
function updateMonthFilterOptions() {
  // If monthFilter element is not present (e.g., in older pages), skip
  if (!monthFilter) return;
  // Preserve the user's current selection
  const currentValue = monthFilter.value;
  // Start with "All" option
  monthFilter.innerHTML = '';
  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = 'All';
  monthFilter.appendChild(defaultOpt);
  // Collect unique YYYY-MM prefixes from entries
  const prefixes = new Set();
  entries.forEach(entry => {
    if (entry.date && entry.date.length >= 7) {
      prefixes.add(entry.date.slice(0, 7));
    }
  });
  // Convert to array and sort chronologically (ascending)
  const sorted = Array.from(prefixes).sort();
  // Month names for labels
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  sorted.forEach(prefix => {
    const [year, month] = prefix.split('-');
    const monthIndex = parseInt(month, 10) - 1;
    const monthName = monthNames[monthIndex] || month;
    const option = document.createElement('option');
    option.value = prefix;
    option.textContent = `${monthName} ${year}`;
    monthFilter.appendChild(option);
  });
  // Restore selection if the previous value is still available
  if (currentValue) {
    const availableValues = Array.from(monthFilter.options).map(opt => opt.value);
    if (availableValues.includes(currentValue)) {
      monthFilter.value = currentValue;
    }
  }
}

/**
 * Create a new product row for either Add Entry or Business calculator.
 * @param {boolean} isBusiness Whether the row is for business calculator
 * @returns {HTMLDivElement}
 */
function createItemRow(isBusiness) {
  const row = document.createElement('div');
  row.className = isBusiness ? 'business-row' : 'product-row';
  row.innerHTML = `
    <input type="text" class="item-productName" placeholder="Product Name" required />
    <input type="number" class="item-buyingPrice" placeholder="Buying Price" min="0" step="0.01" required />
    <input type="number" class="item-sellingPrice" placeholder="Selling Price" min="0" step="0.01" required />
    <input type="number" class="item-quantity" placeholder="Qty" min="1" step="1" required />
    <input type="number" class="item-profit" placeholder="Profit" readonly />
    <button type="button" class="remove-product" title="Remove">&times;</button>
  `;
  const buyingField = row.querySelector('.item-buyingPrice');
  const sellingField = row.querySelector('.item-sellingPrice');
  const quantityField = row.querySelector('.item-quantity');
  const profitField = row.querySelector('.item-profit');
  const removeBtn = row.querySelector('.remove-product');
  // Function to update profit for this row
  function updateRowProfit() {
    const bp = parseFloat(buyingField.value) || 0;
    const sp = parseFloat(sellingField.value) || 0;
    const qty = parseInt(quantityField.value) || 1;
    const profit = (sp - bp) * qty;
    profitField.value = profit.toFixed(2);
    if (isBusiness) {
      updateBusinessSummary();
    } else {
      updateTotalProfitField();
    }
  }
  [buyingField, sellingField, quantityField].forEach(input => {
    input.addEventListener('input', updateRowProfit);
  });
  // Remove row event
  removeBtn.addEventListener('click', () => {
    row.remove();
    if (isBusiness) {
      updateBusinessSummary();
    } else {
      updateTotalProfitField();
    }
  });
  return row;
}

/**
 * Update the total profit field for the Add Entry form.
 * This sums the profits of all product rows and subtracts any delivery charge.
 */
function updateTotalProfitField() {
  let sumProfit = 0;
  const rows = productItemsContainer.querySelectorAll('.product-row');
  rows.forEach(row => {
    const profitField = row.querySelector('.item-profit');
    sumProfit += parseFloat(profitField.value) || 0;
  });
  // Subtract delivery charge if applicable
  if (deliveryOption.value === 'yes') {
    const charge = parseFloat(deliveryChargeInput.value) || 0;
    sumProfit -= charge;
  }
  totalProfitField.value = sumProfit.toFixed(2);
}

/**
 * Update the business calculator summary (total buying, selling, delivery and profit).
 */
function updateBusinessSummary() {
  let totalBuying = 0;
  let totalSelling = 0;
  const rows = businessItemsContainer.querySelectorAll('.business-row');
  rows.forEach(row => {
    const bp = parseFloat(row.querySelector('.item-buyingPrice').value) || 0;
    const sp = parseFloat(row.querySelector('.item-sellingPrice').value) || 0;
    const qty = parseInt(row.querySelector('.item-quantity').value) || 1;
    totalBuying += bp * qty;
    totalSelling += sp * qty;
  });
  const deliveryCharge = (businessDeliveryOption.value === 'yes') ? (parseFloat(businessDeliveryCharge.value) || 0) : 0;
  const profit = (totalSelling - totalBuying) - deliveryCharge;
  businessTotalBuyingEl.textContent = `PKR ${totalBuying.toFixed(2)}`;
  businessTotalSellingEl.textContent = `PKR ${totalSelling.toFixed(2)}`;
  businessTotalDeliveryEl.textContent = `PKR ${deliveryCharge.toFixed(2)}`;
  businessTotalProfitEl.textContent = `PKR ${profit.toFixed(2)}`;
}

/**
 * Reset the Add Entry form and initialise with one empty product row.
 */
function resetAddEntryForm() {
  // Reset the form fields except date which is set separately
  entryForm.reset();
  // Remove all existing product rows
  productItemsContainer.innerHTML = '';
  // Add one new product row
  productItemsContainer.appendChild(createItemRow(false));
  // Hide delivery charge field and reset value
  deliveryChargeGroup.style.display = 'none';
  deliveryChargeInput.value = '';
  // Reset total profit
  totalProfitField.value = '';
  // Set default date
  const today = new Date().toISOString().split('T')[0];
  dateInput.value = today;
}

/**
 * Update the monthly profit and current time summary on the Records page.
 */
function updateMonthlySummary() {
  const now = new Date();
  // If a specific month is selected in the filter, use it; otherwise use current month
  let prefix;
  if (monthFilter && monthFilter.value) {
    prefix = monthFilter.value;
  } else {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    prefix = `${year}-${month}`;
  }
  let monthlyProfit = 0;
  entries.forEach(entry => {
    if (entry.date && entry.date.startsWith(prefix)) {
      monthlyProfit += parseFloat(entry.profit);
    }
  });
  monthlyProfitEl.textContent = `PKR ${monthlyProfit.toFixed(2)}`;
  // Update current time
  currentTimeEl.textContent = now.toLocaleString();
}

/**
 * Initialise the simple calculator logic.
 */
function initSimpleCalculator() {
  let calcExpression = '';
  function updateDisplay() {
    simpleCalcDisplay.value = calcExpression;
  }
  // Handle number and operator buttons
  calcButtons.forEach(btn => {
    // Skip if this is equals or clear; they are handled separately
    if (btn.id === 'calcEquals' || btn.id === 'clearCalc') return;
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-value');
      calcExpression += val;
      updateDisplay();
    });
  });
  // Clear button
  clearCalcBtn.addEventListener('click', () => {
    calcExpression = '';
    updateDisplay();
  });
  // Equals button
  calcEqualsBtn.addEventListener('click', () => {
    try {
      // Evaluate the expression; replace the division and multiplication symbols for eval
      const sanitized = calcExpression.replace(/÷/g, '/').replace(/×/g, '*').replace(/−/g, '-');
      const result = eval(sanitized || '0');
      calcExpression = String(result);
    } catch (e) {
      calcExpression = 'Error';
    }
    updateDisplay();
  });
  // Initialize display
  updateDisplay();
}

/**
 * Load entries from localStorage into the `entries` array.
 */
function loadEntries() {
  const data = localStorage.getItem(STORAGE_KEY);
  try {
    entries = data ? JSON.parse(data) : [];
  } catch (e) {
    console.error('Failed to parse stored data', e);
    entries = [];
  }
}

/**
 * Save the current `entries` array into localStorage.
 */
function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

/**
 * Populate the records table based on the entries and current filter.
 */
function populateRecordsTable() {
  // Clear existing rows
  recordsTableBody.innerHTML = '';
  // Apply filter
  const filterValue = statusFilter.value;
  const filteredEntries = entries.filter(entry => {
    // Filter by status
    const statusMatch = filterValue === 'All' || entry.status === filterValue;
    // Filter by month if monthFilter has a value
    let monthMatch = true;
    if (monthFilter && monthFilter.value) {
      monthMatch = entry.date && entry.date.startsWith(monthFilter.value);
    }
    return statusMatch && monthMatch;
  });
  // Create table rows
  filteredEntries.forEach((entry, index) => {
    const tr = document.createElement('tr');
    // Build action buttons: always show delete, and if status is Pending show a mark-complete button
    const actions = [];
    if (entry.status === 'Pending') {
      actions.push(`<button class="btn secondary" data-action="toggle-status" data-id="${entry.id}">Mark Complete</button>`);
    }
    actions.push(`<button class="btn" data-action="delete" data-id="${entry.id}">Delete</button>`);
    tr.innerHTML = `
      <td>${index + 1}</td>
      <td>${formatDate(entry.date)}</td>
      <td>${entry.customerName}</td>
      <td>${entry.productName}</td>
      <td>PKR ${parseFloat(entry.buyingPrice).toFixed(2)}</td>
      <td>PKR ${parseFloat(entry.sellingPrice).toFixed(2)}</td>
      <td>${entry.quantity}</td>
      <td>PKR ${parseFloat(entry.profit).toFixed(2)}</td>
      <td>${entry.status}</td>
      <td>${actions.join(' ')}</td>
    `;
    recordsTableBody.appendChild(tr);
  });
}

/**
 * Populate the recent records table with the five most recent entries.
 */
function populateRecentTable() {
  recentTableBody.innerHTML = '';
  // Sort entries by date (descending) and take up to five
  const sorted = [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));
  const recent = sorted.slice(0, 5);
  recent.forEach(entry => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${formatDate(entry.date)}</td>
      <td>${entry.customerName}</td>
      <td>${entry.productName}</td>
      <td>${entry.quantity}</td>
      <td>PKR ${parseFloat(entry.profit).toFixed(2)}</td>
      <td>${entry.status}</td>
    `;
    recentTableBody.appendChild(tr);
  });
}

/**
 * Update dashboard statistics.
 */
function updateDashboard() {
  totalTransactionsEl.textContent = entries.length;
  // Calculate total profit
  const totalProfit = entries.reduce((sum, entry) => {
    return sum + parseFloat(entry.profit);
  }, 0);
  totalProfitEl.textContent = `PKR ${totalProfit.toFixed(2)}`;
  // Count pending bills
  const pendingCount = entries.filter(entry => entry.status === 'Pending').length;
  pendingBillsEl.textContent = pendingCount;
}

/**
 * Render all dynamic parts of the app (tables and dashboard).
 */
function render() {
  updateDashboard();
  // Refresh month filter options before populating tables; this also
  // preserves any existing user selection if possible
  updateMonthFilterOptions();
  populateRecordsTable();
  populateRecentTable();
  // Update monthly summary and current time whenever UI re-renders
  updateMonthlySummary();
}

/**
 * Generate a unique identifier for each entry. Uses current timestamp and
 * a random number to minimize collisions.
 * @returns {string}
 */
function generateId() {
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 5);
}

/**
 * Initialize the app: set up listeners and load stored data.
 */
function init() {
  // Set default date to today
  const today = new Date().toISOString().split('T')[0];
  dateInput.value = today;

  // Load existing entries from storage
  loadEntries();
  render();

  // Navigation click handling
  navLinks.forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const targetSection = link.getAttribute('data-section');
      // Update active nav link
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      // Show the selected section and hide others
      sections.forEach(sec => {
        if (sec.id === targetSection) {
          sec.classList.add('active');
        } else {
          sec.classList.remove('active');
        }
      });
    });
  });

  // Real-time profit calculation
  [buyingPriceInput, sellingPriceInput, quantityInput].forEach(input => {
    input.addEventListener('input', updateProfitField);
  });

  // Form submission handler
  entryForm.addEventListener('submit', e => {
    e.preventDefault();
    // Create entry object
    const profitVal = calculateProfitValue();
    const entry = {
      id: generateId(),
      customerName: customerNameInput.value.trim(),
      productName: productNameInput.value.trim(),
      buyingPrice: parseFloat(buyingPriceInput.value),
      sellingPrice: parseFloat(sellingPriceInput.value),
      quantity: parseInt(quantityInput.value),
      profit: profitVal,
      date: dateInput.value,
      status: statusInput.value
    };
    // Add to array and persist
    entries.push(entry);
    saveEntries();
    // Reset form and set default date again
    entryForm.reset();
    dateInput.value = today;
    // Clear profit field explicitly
    profitInput.value = '';
    // Update UI
    render();
    // Navigate to dashboard to view summary
    document.querySelector('[data-section="dashboard"]').click();
  });

  // Filter change handler
  statusFilter.addEventListener('change', () => {
    populateRecordsTable();
  });

  // Delete action handling using event delegation on records table
  recordsTableBody.addEventListener('click', e => {
    const button = e.target.closest('button[data-action="delete"]');
    if (!button) return;
    const id = button.getAttribute('data-id');
    // Remove entry from array
    entries = entries.filter(entry => entry.id !== id);
    saveEntries();
    render();
  });
}

// Kick off the initialization after the DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);

// New initialization function that supersedes the legacy init().
function initApp() {
  // Load existing entries and render
  loadEntries();
  render();
  updateMonthlySummary();
  setInterval(updateMonthlySummary, 60000);
  // Setup navigation
  navLinks.forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const target = link.getAttribute('data-section');
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      sections.forEach(sec => {
        sec.classList.toggle('active', sec.id === target);
      });
    });
  });
  // Initialize Add Entry form
  resetAddEntryForm();
  addProductBtn.addEventListener('click', () => {
    productItemsContainer.appendChild(createItemRow(false));
    updateTotalProfitField();
  });
  deliveryOption.addEventListener('change', () => {
    if (deliveryOption.value === 'yes') {
      deliveryChargeGroup.style.display = 'block';
    } else {
      deliveryChargeGroup.style.display = 'none';
      deliveryChargeInput.value = '';
    }
    updateTotalProfitField();
  });
  deliveryChargeInput.addEventListener('input', updateTotalProfitField);
  entryResetBtn.addEventListener('click', e => {
    e.preventDefault();
    resetAddEntryForm();
  });
  entryForm.addEventListener('submit', e => {
    e.preventDefault();
    const rows = productItemsContainer.querySelectorAll('.product-row');
    const numRows = rows.length;
    const items = [];
    rows.forEach(row => {
      const productName = row.querySelector('.item-productName').value.trim();
      const buyingPrice = parseFloat(row.querySelector('.item-buyingPrice').value) || 0;
      const sellingPrice = parseFloat(row.querySelector('.item-sellingPrice').value) || 0;
      const qty = parseInt(row.querySelector('.item-quantity').value) || 1;
      const rowProfit = (sellingPrice - buyingPrice) * qty;
      items.push({ productName, buyingPrice, sellingPrice, quantity: qty, rowProfit });
    });
    let deliveryChargeVal = 0;
    if (deliveryOption.value === 'yes') {
      deliveryChargeVal = parseFloat(deliveryChargeInput.value) || 0;
    }
    const deduction = numRows > 0 ? (deliveryChargeVal / numRows) : 0;
    items.forEach(item => {
      const entry = {
        id: generateId(),
        customerName: customerNameInput.value.trim(),
        productName: item.productName,
        buyingPrice: item.buyingPrice,
        sellingPrice: item.sellingPrice,
        quantity: item.quantity,
        profit: (item.rowProfit - deduction).toFixed(2),
        date: dateInput.value,
        status: statusInput.value
      };
      entries.push(entry);
    });
    saveEntries();
    resetAddEntryForm();
    render();
    document.querySelector('[data-section="dashboard"]').click();
  });
  statusFilter.addEventListener('change', populateRecordsTable);

  // When month filter changes, refresh the records table and update monthly summary
  if (monthFilter) {
    monthFilter.addEventListener('change', () => {
      populateRecordsTable();
      updateMonthlySummary();
    });
  }
  // Handle actions in the records table (delete and toggle status)
  recordsTableBody.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');
    if (!action || !id) return;
    if (action === 'delete') {
      // Remove the entry entirely
      entries = entries.filter(entry => entry.id !== id);
      saveEntries();
      render();
    } else if (action === 'toggle-status') {
      // Find entry and mark as complete
      const entry = entries.find(ent => ent.id === id);
      if (entry && entry.status === 'Pending') {
        entry.status = 'Complete';
        saveEntries();
        render();
      }
    }
  });
  // Initialize business calculator
  businessItemsContainer.innerHTML = '';
  businessItemsContainer.appendChild(createItemRow(true));
  updateBusinessSummary();
  addBusinessItemBtn.addEventListener('click', () => {
    businessItemsContainer.appendChild(createItemRow(true));
    updateBusinessSummary();
  });
  businessDeliveryOption.addEventListener('change', () => {
    if (businessDeliveryOption.value === 'yes') {
      businessDeliveryGroup.style.display = 'block';
    } else {
      businessDeliveryGroup.style.display = 'none';
      businessDeliveryCharge.value = '';
    }
    updateBusinessSummary();
  });
  businessDeliveryCharge.addEventListener('input', updateBusinessSummary);
  businessCalcBtn.addEventListener('click', e => {
    e.preventDefault();
    updateBusinessSummary();
  });
  businessCalcForm.addEventListener('reset', () => {
    setTimeout(() => {
      businessItemsContainer.innerHTML = '';
      businessItemsContainer.appendChild(createItemRow(true));
      businessDeliveryGroup.style.display = 'none';
      businessDeliveryCharge.value = '';
      updateBusinessSummary();
    }, 0);
  });
  // Initialize simple calculator
  initSimpleCalculator();
}