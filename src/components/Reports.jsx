import React, { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Package, Users, RefreshCw } from 'lucide-react';

const TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'sales', label: 'Sales', icon: TrendingUp },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'staff', label: 'Staff Performance', icon: Users },
  { id: 'tradeoffs', label: 'Returns & Exchanges', icon: RefreshCw },
];

export default function Reports() {
  const [activeTab, setActiveTab] = useState('overview');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [summary, setSummary] = useState(null);
  const [sales, setSales] = useState([]);
  const [inventoryReport, setInventoryReport] = useState(null);
  const [staffPerf, setStaffPerf] = useState([]);
  const [tradeoffs, setTradeoffs] = useState([]);
  const [loading, setLoading] = useState(false);

  const dateRange = { date_from: dateFrom || undefined, date_to: dateTo || undefined };

  const loadActiveTab = async () => {
    setLoading(true);
    try {
      if (activeTab === 'overview') setSummary(await window.apiEngine.dbGetDashboardSummary(dateRange));
      if (activeTab === 'sales') setSales(await window.apiEngine.dbGetSalesReport(dateRange));
      if (activeTab === 'inventory') setInventoryReport(await window.apiEngine.dbGetInventoryReport());
      if (activeTab === 'staff') setStaffPerf(await window.apiEngine.dbGetStaffPerformance());
      if (activeTab === 'tradeoffs') setTradeoffs(await window.apiEngine.dbGetTradeoffReport(dateRange));
    } finally { setLoading(false); }
  };

  useEffect(() => { loadActiveTab(); }, [activeTab]);

  return (
    <div style={{ padding: '24px', boxSizing: 'border-box' }}>
      <h2 style={{ color: '#1A365D', margin: '0 0 16px 0', fontSize: '22px', fontWeight: '700' }}>Reports & Analytics</h2>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '18px', backgroundColor: '#E2E8F0', padding: '4px', borderRadius: '8px', width: 'fit-content' }}>
        {TABS.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id} onClick={() => setActiveTab(t.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '8px 14px', borderRadius: '6px', border: 'none', cursor: 'pointer',
                fontWeight: '700', fontSize: '13px',
                backgroundColor: activeTab === t.id ? '#FFFFFF' : 'transparent',
                color: activeTab === t.id ? '#1A365D' : '#64748B',
              }}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {(activeTab === 'sales' || activeTab === 'overview' || activeTab === 'tradeoffs') && (
        <div style={{ display: 'flex', gap: '10px', marginBottom: '18px', alignItems: 'center' }}>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={dateInputStyle} />
          <span style={{ color: '#94A3B8' }}>to</span>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} style={dateInputStyle} />
          <button onClick={loadActiveTab} style={applyBtnStyle}>Apply Filter</button>
        </div>
      )}

      {loading && <div style={{ color: '#94A3B8', padding: '20px' }}>Loading report data...</div>}

      {!loading && activeTab === 'overview' && summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
          <StatCard label="Gross Revenue" value={`Rs. ${summary.gross_revenue.toFixed(2)}`} color="#1A365D" />
          <StatCard label="Total Discounts Given" value={`Rs. ${summary.total_discounts.toFixed(2)}`} color="#B45309" />
          <StatCard label="Net Revenue Collected" value={`Rs. ${summary.net_revenue.toFixed(2)}`} color="#0284C7" />
          <StatCard label="True Net Profit" value={`Rs. ${summary.true_profit.toFixed(2)}`} color="#16A34A" />
          <StatCard label="Active Medicine Lines" value={summary.total_medicine_lines} color="#1A365D" />
          <StatCard label="Total Stock Units" value={summary.total_stock_units} color="#1A365D" />
          <StatCard label="Low Stock Alerts" value={summary.low_stock_count} color={summary.low_stock_count > 0 ? '#DC2626' : '#16A34A'} />
        </div>
      )}

      {!loading && activeTab === 'sales' && (
        <ReportTable
          columns={['Invoice ID', 'Customer', 'Date', 'Subtotal', 'Discount', 'Grand Total', 'Status']}
          rows={sales.map(s => [s.invoice_id, s.customer_name, s.created_at, `Rs. ${s.subtotal.toFixed(2)}`, `Rs. ${s.discount_amount.toFixed(2)}`, `Rs. ${s.grand_total.toFixed(2)}`, s.status.replace('_', ' ').toUpperCase()])}
          emptyLabel="No sales in this date range."
        />
      )}

      {!loading && activeTab === 'inventory' && inventoryReport && (
        <>
          {inventoryReport.low_stock.length > 0 && (
            <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', padding: '14px', marginBottom: '14px' }}>
              <strong style={{ color: '#DC2626' }}>⚠️ {inventoryReport.low_stock.length} item(s) at or below low-stock threshold</strong>
            </div>
          )}
          <ReportTable
            columns={['ID', 'Name', 'Category', 'Stock', 'Alert At', 'Buy Price', 'Retail Price', 'Status']}
            rows={inventoryReport.medicines.map(m => [
              m.medicine_id, m.name, m.category, m.quantity, m.low_stock_alert,
              `Rs. ${m.buy_price.toFixed(2)}`, `Rs. ${m.retail_price.toFixed(2)}`, m.status.toUpperCase()
            ])}
            emptyLabel="No medicines in inventory."
          />
        </>
      )}

      {!loading && activeTab === 'staff' && (
        <ReportTable
          columns={['Username', 'Total Invoices', 'Total Sales']}
          rows={staffPerf.map(s => [s.username, s.total_invoices, `Rs. ${s.total_sales.toFixed(2)}`])}
          emptyLabel="No sales recorded yet."
        />
      )}

      {!loading && activeTab === 'tradeoffs' && (
        <ReportTable
          columns={['Tradeoff ID', 'Original Invoice', 'Customer', 'Date', 'Return Credit', 'New Purchase', 'Net Amount']}
          rows={tradeoffs.map(t => [
            t.tradeoff_id, t.original_invoice_id, t.customer_name, t.created_at,
            `Rs. ${t.return_credit.toFixed(2)}`, `Rs. ${t.new_purchase_total.toFixed(2)}`,
            `Rs. ${Math.abs(t.net_amount).toFixed(2)} ${t.net_amount >= 0 ? '(due)' : '(refund)'}`
          ])}
          emptyLabel="No returns or exchanges in this date range."
        />
      )}
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div style={{ backgroundColor: '#fff', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '16px' }}>
      <div style={{ fontSize: '12px', color: '#64748B', fontWeight: '600', marginBottom: '6px' }}>{label}</div>
      <div style={{ fontSize: '20px', fontWeight: '800', color }}>{value}</div>
    </div>
  );
}

function ReportTable({ columns, rows, emptyLabel }) {
  return (
    <div style={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
        <thead>
          <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
            {columns.map(c => <th key={c} style={{ padding: '10px 14px', textAlign: 'left', color: '#475569', fontWeight: '700' }}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length} style={{ padding: '20px', textAlign: 'center', color: '#94A3B8' }}>{emptyLabel}</td></tr>
          ) : (
            rows.map((row, idx) => (
              <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                {row.map((cell, ci) => <td key={ci} style={{ padding: '10px 14px' }}>{cell}</td>)}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

const dateInputStyle = { padding: '8px 12px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '13px' };
const applyBtnStyle = { backgroundColor: '#1A365D', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: '700', fontSize: '13px', cursor: 'pointer' };
