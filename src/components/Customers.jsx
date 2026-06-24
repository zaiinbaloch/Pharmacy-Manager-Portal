import React, { useState, useEffect } from 'react';
import { History } from 'lucide-react';

export default function Customers({ customers, onRefresh }) {
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerBills, setCustomerBills] = useState([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  useEffect(() => { onRefresh(); }, []);

  const filtered = customers.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    (c.phone || '').includes(search)
  );

  const viewHistory = async (customer) => {
    setSelectedCustomer(customer);
    const bills = await window.apiEngine.dbGetCustomerBills(customer.customer_id);
    setCustomerBills(bills);
    setShowHistoryModal(true);
  };

  return (
    <div style={{ padding: '24px', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ color: '#1A365D', margin: '0 0 4px 0', fontSize: '22px', fontWeight: '700' }}>Customer Records</h2>
          <p style={{ color: '#64748B', margin: 0, fontSize: '14px' }}>
            Customers are created automatically when a phone number is entered at checkout. Walk-ins with no phone are not tracked here.
          </p>
        </div>
        <input
          type="text" placeholder="Search by name or phone..."
          value={search} onChange={e => setSearch(e.target.value)}
          style={{ padding: '10px 14px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '14px', width: '260px', outline: 'none' }}
        />
      </div>

      <div style={{ backgroundColor: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
          <thead>
            <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontWeight: '700' }}>
              <th style={{ padding: '14px' }}>Customer ID</th>
              <th style={{ padding: '14px' }}>Name</th>
              <th style={{ padding: '14px' }}>Phone</th>
              <th style={{ padding: '14px' }}>Registered</th>
              <th style={{ padding: '14px', textAlign: 'center' }}>Purchase History</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#94A3B8' }}>No customer records yet.</td></tr>
            ) : (
              filtered.map(c => (
                <tr key={c.customer_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '14px', fontWeight: '600', color: '#64748B' }}>{c.customer_id}</td>
                  <td style={{ padding: '14px', fontWeight: '700', color: '#1E293B' }}>{c.name}</td>
                  <td style={{ padding: '14px', color: '#475569' }}>{c.phone}</td>
                  <td style={{ padding: '14px', color: '#64748B' }}>{c.created_date}</td>
                  <td style={{ padding: '14px', textAlign: 'center' }}>
                    <button onClick={() => viewHistory(c)} style={historyBtnStyle}>
                      <History size={14} /> View Bills
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showHistoryModal && selectedCustomer && (
        <div style={modalOverlayStyle}>
          <div style={{ ...modalCardStyle, width: '560px' }}>
            <h3 style={modalTitleStyle}>Purchase History — {selectedCustomer.name}</h3>
            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                    <th style={{ padding: '8px', textAlign: 'left' }}>Invoice ID</th>
                    <th style={{ padding: '8px', textAlign: 'left' }}>Date</th>
                    <th style={{ padding: '8px', textAlign: 'right' }}>Total</th>
                    <th style={{ padding: '8px', textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {customerBills.length === 0 ? (
                    <tr><td colSpan="4" style={{ padding: '16px', textAlign: 'center', color: '#94A3B8' }}>No bills found for this customer.</td></tr>
                  ) : (
                    customerBills.map(b => (
                      <tr key={b.invoice_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '8px', fontWeight: '600' }}>{b.invoice_id}</td>
                        <td style={{ padding: '8px' }}>{b.created_at}</td>
                        <td style={{ padding: '8px', textAlign: 'right', fontWeight: '700', color: '#16A34A' }}>Rs. {b.grand_total.toFixed(2)}</td>
                        <td style={{ padding: '8px', textAlign: 'center' }}>
                          <span style={{ fontSize: '10px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px', backgroundColor: statusColor(b.status).bg, color: statusColor(b.status).fg }}>
                            {b.status.replace('_', ' ').toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px' }}>
              <button onClick={() => setShowHistoryModal(false)} style={cancelBtnStyle}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function statusColor(status) {
  if (status === 'paid') return { bg: '#F0FDF4', fg: '#16A34A' };
  if (status === 'partially_returned') return { bg: '#FFFBEB', fg: '#B45309' };
  if (status === 'returned') return { bg: '#FEF2F2', fg: '#DC2626' };
  return { bg: '#F1F5F9', fg: '#64748B' };
}

const historyBtnStyle = { display: 'inline-flex', alignItems: 'center', gap: '5px', border: '1px solid #BFDBFE', backgroundColor: '#EFF6FF', color: '#1D4ED8', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '600' };
const modalOverlayStyle = { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15,23,42,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 };
const modalCardStyle = { backgroundColor: '#FFFFFF', borderRadius: '8px', padding: '24px', width: '400px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' };
const modalTitleStyle = { color: '#1A365D', margin: '0 0 16px 0', fontWeight: '700', fontSize: '16px' };
const cancelBtnStyle = { border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' };
