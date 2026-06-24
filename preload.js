const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('apiEngine', {
    // ── Auth & Staff ──────────────────────────────────────────────
    dbAuthenticateUser: (credentials) => ipcRenderer.invoke('authenticate-user', credentials),
    dbRegisterUser: (userData) => ipcRenderer.invoke('register-user', userData),
    dbLookupUserQuestions: (username) => ipcRenderer.invoke('lookup-user-questions', username),
    dbResetUserPassword: (resetPayload) => ipcRenderer.invoke('reset-user-password', resetPayload),
    dbListStaff: () => ipcRenderer.invoke('list-staff'),
    dbUpdateStaffStatus: (payload) => ipcRenderer.invoke('update-staff-status', payload),

    // ── Medicines ─────────────────────────────────────────────────
    dbGetMedicines: () => ipcRenderer.invoke('get-medicines'),
    dbSearchMedicines: (query) => ipcRenderer.invoke('search-medicines', query),
    dbAddMedicine: (medData) => ipcRenderer.invoke('add-medicine', medData),
    dbUpdateMedicine: (medData) => ipcRenderer.invoke('update-medicine', medData),
    dbRestockMedicine: (restockData) => ipcRenderer.invoke('restock-medicine', restockData),
    dbGetLowStock: () => ipcRenderer.invoke('get-low-stock'),

    // ── Vendors ───────────────────────────────────────────────────
    dbGetVendors: () => ipcRenderer.invoke('get-vendors'),
    dbAddVendor: (vendorData) => ipcRenderer.invoke('add-vendor', vendorData),
    dbUpdateVendorStatus: (statusPayload) => ipcRenderer.invoke('update-vendor-status', statusPayload),
    dbGetVendorReport: (payload) => ipcRenderer.invoke('get-vendor-report', payload),

    // ── Customers ─────────────────────────────────────────────────
    dbGetCustomers: () => ipcRenderer.invoke('get-customers'),
    dbFindOrCreateCustomer: (payload) => ipcRenderer.invoke('find-or-create-customer', payload),
    dbGetCustomerBills: (customerId) => ipcRenderer.invoke('get-customer-bills', customerId),

    // ── Billing ───────────────────────────────────────────────────
    dbCommitSaleTransaction: (salePayload) => ipcRenderer.invoke('commit-sale-transaction', salePayload),
    dbGetBills: () => ipcRenderer.invoke('get-bills'),
    dbGetBillDetails: (invoiceId) => ipcRenderer.invoke('get-bill-details', invoiceId),

    // ── Tradeoffs (Returns & Exchanges) ───────────────────────────
    dbProcessTradeoff: (payload) => ipcRenderer.invoke('process-tradeoff', payload),
    dbGetTradeoffs: () => ipcRenderer.invoke('get-tradeoffs'),
    dbGetInvoiceForReturn: (invoiceId) => ipcRenderer.invoke('get-invoice-for-return', invoiceId),

    // ── Reports ───────────────────────────────────────────────────
    dbGetDashboardSummary: (dateRange) => ipcRenderer.invoke('get-dashboard-summary', dateRange),
    dbGetStaffPerformance: () => ipcRenderer.invoke('get-staff-performance'),
    dbGetSalesReport: (dateRange) => ipcRenderer.invoke('get-sales-report', dateRange),
    dbGetInventoryReport: () => ipcRenderer.invoke('get-inventory-report'),
    dbGetTradeoffReport: (dateRange) => ipcRenderer.invoke('get-tradeoff-report', dateRange),

    // ── Activity Log ──────────────────────────────────────────────
    dbGetActivityLog: (limit) => ipcRenderer.invoke('get-activity-log', limit),

    // ── Backup ────────────────────────────────────────────────────
    dbTriggerManualBackup: () => ipcRenderer.invoke('trigger-manual-backup'),
    dbGetBackupList: () => ipcRenderer.invoke('get-backup-list'),
});
