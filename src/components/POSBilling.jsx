import React, { useState, useEffect } from 'react';
import { ShoppingCart, User, Search, Printer } from 'lucide-react';

export default function POSBilling({ medicines, onCommitSale, currentUser }) {
  const [customer, setCustomer] = useState({ name: 'WALK-IN', phone: '' });
  const [billingTier, setBillingTier] = useState('Retail');
  const [searchQuery, setSearchQuery] = useState('');
  const [basket, setBasket] = useState([]);

  const [showQtyModal, setShowQtyModal] = useState(false);
  const [pendingItem, setPendingItem] = useState(null);
  const [promptQty, setPromptQty] = useState('1');
  const [showEditLineModal, setShowEditLineModal] = useState(false);
  const [editingLine, setEditingLine] = useState(null);

  useEffect(() => {
    const handleGlobalHotkeys = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault(); executeCheckoutTransaction();
      }
    };
    window.addEventListener('keydown', handleGlobalHotkeys);
    return () => window.removeEventListener('keydown', handleGlobalHotkeys);
  }, [basket, customer, billingTier, medicines]);

  const sortedCatalog = [...medicines]
    .filter(m => m.name.includes(searchQuery.trim().toUpperCase()) && m.status === 'active')
    .sort((a, b) => a.name.localeCompare(b.name));

  const initiateAddItemFlow = (med) => {
    if (med.quantity <= 0) { alert("⚠️ Out of Stock!"); return; }
    setPendingItem(med); setPromptQty('1'); setShowQtyModal(true);
  };

  const handleQtyModalSubmit = (e) => {
    e.preventDefault();
    const qtyInput = parseInt(promptQty) || 0;
    if (qtyInput <= 0 || qtyInput > pendingItem.quantity) { alert("⚠️ Invalid Quantity selection!"); return; }

    const idx = basket.findIndex(i => i.medicine_id === pendingItem.medicine_id);
    if (idx > -1) {
      const updated = [...basket];
      if (updated[idx].quantity + qtyInput > pendingItem.quantity) { alert("⚠️ Exceeds Available stock levels!"); return; }
      updated[idx].quantity += qtyInput; setBasket(updated);
    } else {
      setBasket([...basket, { ...pendingItem, quantity: qtyInput, max_stock: pendingItem.quantity }]);
    }
    setShowQtyModal(false); setPendingItem(null); setSearchQuery('');
  };

  const executeCheckoutTransaction = async () => {
    if (basket.length === 0) return;
    const currentTimestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const invoicePayload = {
      customer_name: customer.name.toUpperCase(),
      customer_phone: customer.phone || null,
      bill_type: billingTier.toLowerCase(),
      grand_total: grandTotal,
      sold_by_username: currentUser ? currentUser.username : "unknown_session",
      created_at: currentTimestamp,
      items_sold: basket.map(item => ({
        medicine_id: item.medicine_id,
        name: item.name,
        quantity: item.quantity,
        unit_price: billingTier === 'Wholesale' ? item.wholesale_price : item.retail_price,
        discount_percent: item.discount_percent
      }))
    };

    const success = await onCommitSale(invoicePayload);
    if (success) {
      alert(`🎉 Transaction Concluded and Audited!\nInvoice ID automatically generated in local SQLite tables.\nOperator: ${invoicePayload.sold_by_username.toUpperCase()}`);
      setBasket([]); setCustomer({ name: 'WALK-IN', phone: '' });
    } else {
      alert("🚨 Transaction Failed to commit to SQLite database.");
    }
  };

  const calculateTotals = () => {
    let grossSubtotal = 0, totalDiscount = 0;
    basket.forEach(item => {
      const price = billingTier === 'Wholesale' ? item.wholesale_price : item.retail_price;
      grossSubtotal += price * item.quantity;
      totalDiscount += (price * item.quantity) * (item.discount_percent / 100);
    });
    return { subtotal: grossSubtotal, discount: totalDiscount, grandTotal: grossSubtotal - totalDiscount };
  };

  const { subtotal, discount, grandTotal } = calculateTotals();

  return (
    <div style={{ padding: '24px', display: 'flex', gap: '20px', height: 'calc(100vh - 98px)', boxSizing: 'border-box' }}>
      <div style={{ flex: '1.2', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={cardLayout}>
          <div style={cardTitle}><User size={16} /> Customer Info & Billing Configuration</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '10px' }}>
            <input type="text" value={customer.name} onChange={e => setCustomer({...customer, name: e.target.value})} style={inputStyle} placeholder="Customer Name" />
            <input type="text" placeholder="Mobile Number" value={customer.phone} onChange={e => setCustomer({...customer, phone: e.target.value.replace(/\D/g, '')})} maxLength={12} style={inputStyle} />
          </div>
          <div style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
            <button onClick={() => setBillingTier('Retail')} style={{ flex: 1, padding: '8px', fontWeight: '700', backgroundColor: billingTier === 'Retail' ? '#F0F9FF' : '#FFFFFF', border: '1px solid #CBD5E1', color: '#475569' }}>RETAIL</button>
            <button onClick={() => setBillingTier('Wholesale')} style={{ flex: 1, padding: '8px', fontWeight: '700', backgroundColor: billingTier === 'Wholesale' ? '#F0F9FF' : '#FFFFFF', border: '1px solid #CBD5E1', color: '#475569' }}>WHOLESALE</button>
          </div>
        </div>

        <div style={{ ...cardLayout, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={cardTitle}><Search size={16} /> Available Medical Stocks (A-Z Live Database List)</div>
          <input type="text" placeholder="Filter listing by name dynamically..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} style={{ ...inputStyle, margin: '10px 0' }} />
          <div style={{ flex: 1, overflowY: 'auto', border: '1px solid #E2E8F0', borderRadius: '6px' }}>
            {sortedCatalog.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#94A3B8' }}>No active medicine matches found.</div>
            ) : (
              sortedCatalog.map((med) => (
                <div key={med.medicine_id} onClick={() => initiateAddItemFlow(med)} style={{ padding: '12px 16px', borderBottom: '1px solid #F1F5F9', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: '700', color: '#1E293B' }}>{med.name}</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>Shelf Inventory Count: {med.quantity} units</div>
                  </div>
                  <div style={{ fontWeight: '700', color: '#16A34A' }}>Rs. {(billingTier === 'Wholesale' ? med.wholesale_price : med.retail_price).toFixed(2)}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div style={{ flex: '1.3', display: 'flex', flexDirection: 'column', backgroundColor: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
        <div style={{ padding: '16px', borderBottom: '1px solid #E2E8F0', backgroundColor: '#F8FAFC', fontWeight: '700' }}>Active Checkout Tray</div>
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
            <thead>
              <tr style={{ backgroundColor: '#FAFAFA', borderBottom: '1px solid #E2E8F0' }}>
                <th style={{ padding: '10px' }}>Medicine Description</th>
                <th style={{ padding: '10px', textAlign: 'center' }}>Qty</th>
                <th style={{ padding: '10px', textAlign: 'right' }}>Line Total</th>
              </tr>
            </thead>
            <tbody>
              {basket.map((item) => {
                const prc = billingTier === 'Wholesale' ? item.wholesale_price : item.retail_price;
                return (
                  <tr key={item.medicine_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '12px', fontWeight: '700' }}>{item.name}</td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>{item.quantity}</td>
                    <td style={{ padding: '12px', textAlign: 'right', color: '#16A34A', fontWeight: '700' }}>Rs. {(prc * item.quantity).toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '20px', borderTop: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
          <div style={{ textAlign: 'right', marginBottom: '12px', fontWeight: '800', color: '#16A34A', fontSize: '18px' }}>Grand Total Payable: Rs. {grandTotal.toFixed(2)}</div>
          <button onClick={executeCheckoutTransaction} style={{ width: '100%', padding: '14px', backgroundColor: '#16A34A', color: '#FFFFFF', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' }}><Printer size={18} /> CONCLUDE TRANSACTION & PRINT RECEIPT (Ctrl+P)</button>
        </div>
      </div>

      {showQtyModal && pendingItem && (
        <div style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 style={{ margin: '0 0 14px 0', color: '#1A365D' }}>Enter Item Quantity</h3>
            <form onSubmit={handleQtyModalSubmit}>
              <input type="number" required min="1" max={pendingItem.quantity} value={promptQty} onChange={e => setPromptQty(e.target.value)} style={inputStyle} autoFocus />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <button type="button" onClick={() => setShowQtyModal(false)} style={cancelBtnStyle}>Cancel</button>
                <button type="submit" style={saveBtnStyle}>Add to Basket</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const cardLayout = { backgroundColor: '#FFFFFF', padding: '16px', borderRadius: '8px', border: '1px solid #E2E8F0' };
const cardTitle = { fontSize: '14px', fontWeight: '700', color: '#1A365D', display: 'flex', alignItems: 'center', gap: '6px' };
const inputStyle = { padding: '10px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '13px', outline: 'none', width: '100%', boxSizing: 'border-box' };
const modalOverlayStyle = { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15,23,42,0.4)', display: 'flex', alignItems: 'center', justifyInteriors: 'center', justifyContent: 'center', zIndex: 100 };
const modalCardStyle = { backgroundColor: '#FFFFFF', borderRadius: '8px', padding: '20px', width: '360px' };
const cancelBtnStyle = { border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' };
const saveBtnStyle = { backgroundColor: '#1A365D', color: '#FFFFFF', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' };