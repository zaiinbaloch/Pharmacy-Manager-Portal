import React, { useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';

export default function Tradeoff({ medicines, currentUser, onTradeoffComplete }) {
  const [invoiceIdInput, setInvoiceIdInput] = useState('');
  const [loadedInvoice, setLoadedInvoice] = useState(null);
  const [returnSelections, setReturnSelections] = useState({}); // medicine_id -> qty
  const [newItemSearch, setNewItemSearch] = useState('');
  const [newItems, setNewItems] = useState([]); // [{medicine_id, name, quantity, unit_price}]
  const [loading, setLoading] = useState(false);
  const [resultSummary, setResultSummary] = useState(null);

  const lookupInvoice = async () => {
    if (!invoiceIdInput.trim()) return;
    setLoading(true);
    setResultSummary(null);
    const data = await window.apiEngine.dbGetInvoiceForReturn(invoiceIdInput.trim().toUpperCase());
    setLoading(false);
    if (!data) { alert('🚨 Invoice not found.'); return; }
    setLoadedInvoice(data);
    setReturnSelections({});
    setNewItems([]);
  };

  const setReturnQty = (medicineId, qty, maxReturnable) => {
    const clamped = Math.max(0, Math.min(qty, maxReturnable));
    setReturnSelections({ ...returnSelections, [medicineId]: clamped });
  };

  const searchSuggestions = newItemSearch.trim()
    ? medicines.filter(m => m.status === 'active' && m.name.includes(newItemSearch.toUpperCase()) && m.quantity > 0).slice(0, 6)
    : [];

  const addNewItem = (med) => {
    const price = loadedInvoice.header.bill_type === 'wholesale' ? med.wholesale_price : med.retail_price;
    const existing = newItems.find(i => i.medicine_id === med.medicine_id);
    if (existing) {
      setNewItems(newItems.map(i => i.medicine_id === med.medicine_id ? { ...i, quantity: Math.min(i.quantity + 1, med.quantity) } : i));
    } else {
      setNewItems([...newItems, { medicine_id: med.medicine_id, name: med.name, quantity: 1, unit_price: price, max_stock: med.quantity }]);
    }
    setNewItemSearch('');
  };

  const updateNewItemQty = (medicineId, qty) => {
    setNewItems(newItems.map(i => i.medicine_id === medicineId ? { ...i, quantity: Math.max(1, Math.min(qty, i.max_stock)) } : i));
  };

  const removeNewItem = (medicineId) => setNewItems(newItems.filter(i => i.medicine_id !== medicineId));

  const returnCredit = loadedInvoice
    ? loadedInvoice.lines.reduce((sum, line) => {
        const qty = returnSelections[line.medicine_id] || 0;
        return sum + (line.unit_price * qty * (1 - (line.discount_percent || 0) / 100));
      }, 0)
    : 0;

  const newPurchaseTotal = newItems.reduce((sum, i) => sum + i.unit_price * i.quantity, 0);
  const netAmount = newPurchaseTotal - returnCredit;

  const handleProcessTradeoff = async () => {
    const returnItems = Object.entries(returnSelections)
      .filter(([, qty]) => qty > 0)
      .map(([medicine_id, quantity]) => ({ medicine_id, quantity }));

    if (returnItems.length === 0) { alert('⚠️ Select at least one item to return.'); return; }

    setLoading(true);
    const result = await window.apiEngine.dbProcessTradeoff({
      original_invoice_id: loadedInvoice.header.invoice_id,
      return_items: returnItems,
      new_purchase_items: newItems.map(i => ({ medicine_id: i.medicine_id, quantity: i.quantity })),
      actorUserId: currentUser?.user_id,
      actorUsername: currentUser?.username,
    });
    setLoading(false);

    if (!result.success) { alert(`🚨 ${result.error}`); return; }

    setResultSummary(result);
    setLoadedInvoice(null);
    setInvoiceIdInput('');
    setReturnSelections({});
    setNewItems([]);
    if (onTradeoffComplete) await onTradeoffComplete();
  };

  return (
    <div style={{ padding: '24px', boxSizing: 'border-box' }}>
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ color: '#1A365D', margin: '0 0 4px 0', fontSize: '22px', fontWeight: '700' }}>Returns & Exchanges</h2>
        <p style={{ color: '#64748B', margin: 0, fontSize: '14px' }}>
          Look up the original invoice, select returned items, optionally add replacement items, and settle the net balance.
        </p>
      </div>

      {resultSummary && (
        <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px', padding: '16px', marginBottom: '20px' }}>
          <div style={{ fontWeight: '700', color: '#15803D', marginBottom: '6px' }}>✅ Tradeoff {resultSummary.tradeoff_id} completed</div>
          <div style={{ fontSize: '13px', color: '#166534' }}>
            Return credit: Rs. {resultSummary.return_credit.toFixed(2)} &nbsp;|&nbsp;
            New purchase: Rs. {resultSummary.new_purchase_total.toFixed(2)} &nbsp;|&nbsp;
            <strong>Net {resultSummary.net_amount >= 0 ? 'amount due from customer' : 'refund owed to customer'}: Rs. {Math.abs(resultSummary.net_amount).toFixed(2)}</strong>
          </div>
        </div>
      )}

      <div style={cardLayout}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <input
            type="text" placeholder="Enter Invoice / Bill ID (e.g. BILL-20260617-0001)"
            value={invoiceIdInput} onChange={e => setInvoiceIdInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && lookupInvoice()}
            style={{ ...inputStyle, flex: 1 }}
          />
          <button onClick={lookupInvoice} disabled={loading} style={lookupBtnStyle}>
            <Search size={16} /> Lookup
          </button>
        </div>
      </div>

      {loadedInvoice && (
        <>
          <div style={{ ...cardLayout, marginTop: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div>
                <strong>{loadedInvoice.header.invoice_id}</strong>
                <span style={{ marginLeft: '10px', color: '#64748B' }}>{loadedInvoice.header.customer_name}</span>
              </div>
              <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 10px', borderRadius: '4px', backgroundColor: '#EFF6FF', color: '#1D4ED8' }}>
                {loadedInvoice.header.bill_type.toUpperCase()}
              </span>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                  <th style={{ padding: '8px', textAlign: 'left' }}>Medicine</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>Sold</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>Already Returned</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>Return Qty Now</th>
                </tr>
              </thead>
              <tbody>
                {loadedInvoice.lines.map(line => (
                  <tr key={line.medicine_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '8px', fontWeight: '600' }}>{line.name}</td>
                    <td style={{ padding: '8px', textAlign: 'center' }}>{line.quantity_sold}</td>
                    <td style={{ padding: '8px', textAlign: 'center', color: '#94A3B8' }}>{line.quantity_returned}</td>
                    <td style={{ padding: '8px', textAlign: 'center' }}>
                      {line.quantity_returnable > 0 ? (
                        <input
                          type="number" min="0" max={line.quantity_returnable}
                          value={returnSelections[line.medicine_id] || 0}
                          onChange={e => setReturnQty(line.medicine_id, parseInt(e.target.value) || 0, line.quantity_returnable)}
                          style={{ width: '64px', padding: '4px', textAlign: 'center', border: '1px solid #CBD5E1', borderRadius: '4px' }}
                        />
                      ) : (
                        <span style={{ fontSize: '11px', color: '#94A3B8' }}>fully returned</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ ...cardLayout, marginTop: '16px' }}>
            <div style={{ fontWeight: '700', marginBottom: '10px', color: '#1A365D' }}>Replacement Items (optional)</div>
            <div style={{ position: 'relative' }}>
              <input
                type="text" placeholder="Search medicine to add as replacement..."
                value={newItemSearch} onChange={e => setNewItemSearch(e.target.value)}
                style={inputStyle}
              />
              {searchSuggestions.length > 0 && (
                <div style={suggestionBoxStyle}>
                  {searchSuggestions.map(med => (
                    <div key={med.medicine_id} onClick={() => addNewItem(med)} style={suggestionItemStyle}>
                      <strong>{med.name}</strong>
                      <span style={{ fontSize: '11px', color: '#64748B' }}>Stock: {med.quantity}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {newItems.length > 0 && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginTop: '12px' }}>
                <tbody>
                  {newItems.map(item => (
                    <tr key={item.medicine_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '8px', fontWeight: '600' }}>{item.name}</td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>
                        <input
                          type="number" min="1" max={item.max_stock} value={item.quantity}
                          onChange={e => updateNewItemQty(item.medicine_id, parseInt(e.target.value) || 1)}
                          style={{ width: '60px', padding: '4px', textAlign: 'center', border: '1px solid #CBD5E1', borderRadius: '4px' }}
                        />
                      </td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>Rs. {(item.unit_price * item.quantity).toFixed(2)}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>
                        <button onClick={() => removeNewItem(item.medicine_id)} style={{ border: 'none', background: 'none', color: '#EF4444', cursor: 'pointer', fontWeight: '700' }}>✕</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ ...cardLayout, marginTop: '16px', backgroundColor: '#F8FAFC' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '4px' }}>
              <span>Return Credit</span><span style={{ color: '#16A34A', fontWeight: '700' }}>Rs. {returnCredit.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '10px' }}>
              <span>New Purchase Total</span><span style={{ fontWeight: '700' }}>Rs. {newPurchaseTotal.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '17px', fontWeight: '800', borderTop: '1px solid #E2E8F0', paddingTop: '10px' }}>
              <span>{netAmount >= 0 ? 'Customer Pays' : 'Refund to Customer'}</span>
              <span style={{ color: netAmount >= 0 ? '#1A365D' : '#DC2626' }}>Rs. {Math.abs(netAmount).toFixed(2)}</span>
            </div>
            <button onClick={handleProcessTradeoff} disabled={loading} style={processBtnStyle}>
              <RefreshCw size={16} /> Process Tradeoff
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const cardLayout = { backgroundColor: '#FFFFFF', padding: '18px', borderRadius: '8px', border: '1px solid #E2E8F0' };
const inputStyle = { padding: '10px 14px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '14px', outline: 'none', width: '100%', boxSizing: 'border-box' };
const lookupBtnStyle = { display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#1A365D', color: '#fff', border: 'none', padding: '0 18px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' };
const processBtnStyle = { width: '100%', marginTop: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', backgroundColor: '#16A34A', color: '#fff', border: 'none', padding: '12px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '14px' };
const suggestionBoxStyle = { position: 'absolute', top: '46px', left: 0, width: '100%', backgroundColor: '#fff', border: '1px solid #CBD5E1', borderRadius: '6px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', zIndex: 50, maxHeight: '180px', overflowY: 'auto' };
const suggestionItemStyle = { padding: '10px 14px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9' };
