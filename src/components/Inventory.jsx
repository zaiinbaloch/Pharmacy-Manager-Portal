import React, { useState, useEffect } from 'react';
import { Plus, ArrowUpRight } from 'lucide-react';

export default function Inventory({ medicines, onAddMedicine, onUpdateMedicine, onRestockMedicine, vendors }) {
  // Modal State Controls
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRestockModal, setShowRestockModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // Active Context State Buffers
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [editingMed, setEditingMed] = useState(null);

  // ✅ FIXED state structure names to perfectly map to your input forms elements
  const [newMed, setNewMed] = useState({ name: '', category: '', bp: '', rp: '', wp: '', dp: '0.0', qty: '', vendorName: '' });
  const [restockData, setRestockData] = useState({ medName: '', qty: '', cost: '', vendorId: '' });

  // Auto-Suggest Auto-complete Engine States
  const [suggestions, setSuggestions] = useState([]);
  const [focusedSuggestionIdx, setFocusedSuggestionIdx] = useState(-1);

  // Live Auto-Suggest Item Filter matching whenever user types text
  useEffect(() => {
    const query = restockData.medName.trim().toUpperCase();
    if (!query || focusedSuggestionIdx !== -1) {
      if (!query) setSuggestions([]);
      return;
    }
    const matched = medicines.filter(m => m.name.includes(query));
    setSuggestions(matched);
  }, [restockData.medName]);

  // Keyboard navigation control overrides for suggestions dropdown tray
  const handleRestockNameKeyDown = (e) => {
    if (suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedSuggestionIdx(prev => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedSuggestionIdx(prev => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (focusedSuggestionIdx >= 0 && focusedSuggestionIdx < suggestions.length) {
        selectProductSuggestion(suggestions[focusedSuggestionIdx]);
      }
    } else if (e.key === 'Escape') {
      setSuggestions([]);
      setFocusedSuggestionIdx(-1);
    }
  };

  const selectProductSuggestion = (med) => {
    setRestockData({
      medName: med.name,
      qty: '',
      cost: med.buy_price.toString(),
      vendorId: restockData.vendorId
    });
    setSuggestions([]);
    setFocusedSuggestionIdx(-1);
  };

  const handleAddMedicineSubmit = async (e) => {
    e.preventDefault();
    
    // Safety check: ensure prices are configured reasonably
    const buyPrice = parseFloat(newMed.bp) || 0;
    const retailPrice = parseFloat(newMed.rp) || 0;
    const wholesalePrice = parseFloat(newMed.wp) || 0;

    if (wholesalePrice < buyPrice) {
      alert(`⚠️ Pricing Strategy Error! Wholesale Price (Rs. ${wholesalePrice}) cannot measure lower than your cost procurement acquisition price (Rs. ${buyPrice}).`);
      return;
    }

    const mockId = `MED-000${medicines.length + 1}`;
    // Resolve the real vendor_id from the selected vendor name so the
    // medicine is properly FK-linked, not just tagged with a loose string.
    const matchedVendor = vendors.find(v => v.name === newMed.vendorName);
    const addedItem = {
      medicine_id: mockId, // overwritten by main.js's real generated ID; kept for optimistic UI only
      name: newMed.name.toUpperCase().trim(),
      category: newMed.category.toUpperCase().trim() || "GENERAL",
      quantity: parseInt(newMed.qty) || 0,
      buy_price: buyPrice,
      retail_price: retailPrice,
      wholesale_price: wholesalePrice,
      discount_percent: parseFloat(newMed.dp) || 0,
      vendor_id: matchedVendor ? matchedVendor.vendor_id : null,
      vendor_name: newMed.vendorName || "UNASSIGNED"
    };

    const success = await onAddMedicine(addedItem);
    if (success) {
      setShowAddModal(false);
      setNewMed({ name: '', category: '', bp: '', rp: '', wp: '', dp: '0.0', qty: '0', vendorName: '' });
    }
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    const targetName = restockData.medName.trim().toUpperCase();
    const exists = medicines.some(m => m.name === targetName);
    
    if (!exists) {
      alert("❌ Selection Error! That medicine item descriptor does not exist inside disk storage records.");
      return;
    }

    const matchedVendor = vendors.find(v => v.vendor_id === restockData.vendorId);
    const success = await onRestockMedicine({
      name: targetName,
      qty: parseInt(restockData.qty) || 0,
      cost: parseFloat(restockData.cost) || 0,
      vendor_id: restockData.vendorId || null,
      vendor_name: matchedVendor ? matchedVendor.name : null,
    });

    if (success) {
      setShowRestockModal(false);
      setRestockData({ medName: '', qty: '', cost: '', vendorId: '' });
    }
  };

  const handleEditProfileSubmit = async (e) => {
    e.preventDefault();
    const success = await onUpdateMedicine(editingMed);
    if (success) {
      setShowEditModal(false);
      setSelectedMedicine(editingMed);
    }
  };

  return (
    <div style={{ padding: '24px', boxSizing: 'border-box' }}>
      
      {/* ACTION BAR NAVIGATION CAPTION LINES */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ color: '#1A365D', margin: '0 0 4px 0', fontSize: '22px', fontWeight: '700' }}>Medicine Warehouse Inventory</h2>
          <p style={{ color: '#64748B', margin: 0, fontSize: '14px' }}><strong>Double-click</strong> any item row sequence below to permanently modify prices, descriptions, or operational status tokens on disk.</p>
        </div>
        
        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={() => setShowAddModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#1A365D', color: '#FFFFFF', border: 'none', padding: '10px 16px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '13px' }}>
            + Add New Product Line
          </button>
          <button onClick={() => { setShowRestockModal(true); setFocusedSuggestionIdx(-1); }} style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#0284C7', color: '#FFFFFF', border: 'none', padding: '10px 16px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '13px' }}>
            ↑ Restock Product Batch
          </button>
        </div>
      </div>

      {/* CORE DATA SHEET TREE VIEW */}
      <div style={{ backgroundColor: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
          <thead>
            <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontWeight: '700' }}>
              <th style={{ padding: '14px 16px' }}>ID</th>
              <th style={{ padding: '14px 16px' }}>Medicine Item Name</th>
              <th style={{ padding: '14px 16px' }}>Category</th>
              <th style={{ padding: '14px 16px', textAlign: 'center' }}>Stock Count</th>
              <th style={{ padding: '14px 16px', textAlign: 'right' }}>Cost Price</th>
              <th style={{ padding: '14px 16px', textAlign: 'right' }}>Retail Price</th>
              <th style={{ padding: '14px 16px', textAlign: 'right' }}>Wholesale Price</th>
              <th style={{ padding: '14px 16px', textAlign: 'center' }}>Base Disc</th>
              <th style={{ padding: '14px 16px', textAlign: 'center' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {medicines.length === 0 ? (
              <tr><td colSpan="9" style={{ padding: '20px', textAlign: 'center', color: '#94A3B8' }}>No products found inside your SQLite physical storage file database lines.</td></tr>
            ) : (
              medicines.map((med) => (
                <tr 
                  key={med.medicine_id} 
                  onClick={() => setSelectedMedicine(med)}
                  onDoubleClick={() => { setEditingMed({ ...med }); setShowEditModal(true); }}
                  style={{ 
                    borderBottom: '1px solid #F1F5F9', cursor: 'pointer', 
                    backgroundColor: selectedMedicine?.medicine_id === med.medicine_id ? '#F0F9FF' : 'transparent',
                    transition: 'background-color 0.15s'
                  }}
                >
                  <td style={{ padding: '14px 16px', fontWeight: '600', color: '#64748B' }}>{med.medicine_id}</td>
                  <td style={{ padding: '14px 16px', fontWeight: '700', color: '#1E293B' }}>{med.name}</td>
                  <td style={{ padding: '14px 16px', color: '#475569' }}>{med.category}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                    <span style={{ 
                      backgroundColor: med.quantity <= 5 ? '#FEF2F2' : '#F0FDF4', color: med.quantity <= 5 ? '#DC2626' : '#16A34A',
                      padding: '4px 10px', borderRadius: '12px', fontWeight: '700', fontSize: '12px'
                    }}>
                      {med.quantity}
                    </span>
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>Rs. {med.buy_price ? med.buy_price.toFixed(2) : "0.00"}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: '600', color: '#16A34A' }}>Rs. {med.retail_price ? med.retail_price.toFixed(2) : "0.00"}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'right', color: '#0284C7' }}>Rs. {med.wholesale_price ? med.wholesale_price.toFixed(2) : "0.00"}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'center' }}>{med.discount_percent}%</td>
                  <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: '#FFFFFF', backgroundColor: med.status === 'active' ? '#16A34A' : '#94A3B8', padding: '3px 8px', borderRadius: '4px' }}>
                      {med.status ? med.status.toUpperCase() : 'ACTIVE'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL LAYER 1: ADD NEW PRODUCT LINE */}
      {showAddModal && (
        <div style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 style={modalTitleStyle}>Onboard New Medicine Line Item</h3>
            <form onSubmit={handleAddMedicineSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input type="text" placeholder="Medicine Name *" required value={newMed.name} onChange={e => setNewMed({...newMed, name: e.target.value})} style={inputStyle} />
              <input type="text" placeholder="Category Group" value={newMed.category} onChange={e => setNewMed({...newMed, category: e.target.value})} style={inputStyle} />
              <input type="number" placeholder="Initial Stock Quantity *" required value={newMed.qty} onChange={e => setNewMed({...newMed, qty: e.target.value})} style={inputStyle} />
              <input type="number" step="any" placeholder="Cost/Buy Price (Rs.) *" required value={newMed.bp} onChange={e => setNewMed({...newMed, bp: e.target.value})} style={inputStyle} />
              <input type="number" step="any" placeholder="Retail Selling Price (Rs.) *" required value={newMed.rp} onChange={e => setNewMed({...newMed, rp: e.target.value})} style={inputStyle} />
              <input type="number" step="any" placeholder="Wholesale Price (Rs.) *" required value={newMed.wp} onChange={e => setNewMed({...newMed, wp: e.target.value})} style={inputStyle} />
              
              <select 
                required 
                value={newMed.vendorName} 
                onChange={e => setNewMed({...newMed, vendorName: e.target.value})} 
                style={{ padding: '10px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '14px', backgroundColor: '#FFFFFF', outline: 'none' }}
              >
                <option value="">-- Select Distributor/Vendor Source * --</option>
                {vendors.map(v => <option key={v.vendor_id} value={v.name}>{v.name}</option>)}
              </select>

              <div style={buttonContainerStyle}>
                <button type="button" onClick={() => setShowAddModal(false)} style={cancelBtnStyle}>Cancel</button>
                <button type="submit" style={saveBtnStyle}>Save Product</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LAYER 2: RESTOCK ENGINES CONTAINER WITH AUTO-COMPLETE FLOATING TRAYS */}
      {showRestockModal && (
        <div style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 style={modalTitleStyle}>Vendor Stock Procurement Intake</h3>
            <form onSubmit={handleRestockSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              
              <div style={{ position: 'relative' }}>
                <label style={labelStyle}>Target Medicine Name *</label>
                <input 
                  type="text" placeholder="Type product name..." required 
                  value={restockData.medName} onKeyDown={handleRestockNameKeyDown}
                  onChange={e => { setFocusedSuggestionIdx(-1); setRestockData({...restockData, medName: e.target.value}); }} 
                  style={{ ...inputStyle, width: '100%', boxSizing: 'border-box' }} 
                />
                
                {suggestions.length > 0 && (
                  <div style={{ position: 'absolute', top: '65px', left: 0, width: '100%', backgroundColor: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', zIndex: 110, maxHeight: '160px', overflowY: 'auto' }}>
                    {suggestions.map((med, index) => (
                      <div
                        key={med.medicine_id} onClick={() => selectProductSuggestion(med)}
                        style={{ padding: '10px 14px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', backgroundColor: index === focusedSuggestionIdx ? '#F0F9FF' : '#FFFFFF', color: index === focusedSuggestionIdx ? '#0284C7' : '#1E293B' }}
                      >
                        <strong>{med.name}</strong>
                        <span style={{ fontSize: '11px', color: '#64748B' }}>Stock: {med.quantity}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <input type="number" placeholder="Incoming Quantity +" required value={restockData.qty} onChange={e => setRestockData({...restockData, qty: e.target.value})} style={inputStyle} />
              <input type="number" step="any" placeholder="New Batch Cost Price (Rs.)" required value={restockData.cost} onChange={e => setRestockData({...restockData, cost: e.target.value})} style={inputStyle} />
              
              <select value={restockData.vendorId} required onChange={e => setRestockData({...restockData, vendorId: e.target.value})} style={{ ...inputStyle, backgroundColor: '#FFFFFF' }}>
                <option value="">-- Assign Vendor Source --</option>
                {vendors.map(v => <option key={v.vendor_id} value={v.vendor_id}>{v.name}</option>)}
              </select>

              <div style={buttonContainerStyle}>
                <button type="button" onClick={() => setShowRestockModal(false)} style={cancelBtnStyle}>Cancel</button>
                <button type="submit" style={{ ...saveBtnStyle, backgroundColor: '#0284C7' }}>Execute Intake</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LAYER 3: PERSISTENT INLINE PRODUCT DETAILS PROFILE UPDATER */}
      {showEditModal && editingMed && (
        <div style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 style={modalTitleStyle}>Modify Product Profile — {editingMed.medicine_id}</h3>
            <form onSubmit={handleEditProfileSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              
              <label style={labelStyle}>Medicine Name Descriptor *</label>
              <input type="text" required value={editingMed.name} onChange={e => setEditingMed({...editingMed, name: e.target.value.toUpperCase()})} style={inputStyle} />
              
              <label style={labelStyle}>Category Group</label>
              <input type="text" value={editingMed.category} onChange={e => setEditingMed({...editingMed, category: e.target.value.toUpperCase()})} style={inputStyle} />
              
              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>Retail Price (Rs.)</label>
                  <input type="number" step="any" value={editingMed.retail_price} onChange={e => setEditingMed({...editingMed, retail_price: parseFloat(e.target.value) || 0})} style={inputStyle} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>Wholesale Price (Rs.)</label>
                  <input type="number" step="any" value={editingMed.wholesale_price} onChange={e => setEditingMed({...editingMed, wholesale_price: parseFloat(e.target.value) || 0})} style={inputStyle} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>Base Disc %</label>
                  <input type="number" step="any" value={editingMed.discount_percent} onChange={e => setEditingMed({...editingMed, discount_percent: parseFloat(e.target.value) || 0})} style={inputStyle} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>Operational Status</label>
                  <select value={editingMed.status} onChange={e => setEditingMed({...editingMed, status: e.target.value})} style={{ ...inputStyle, backgroundColor: '#FFFFFF', width: '100%' }}>
                    <option value="active">ACTIVE</option>
                    <option value="inactive">INACTIVE</option>
                  </select>
                </div>
              </div>

              <div style={buttonContainerStyle}>
                <button type="button" onClick={() => setShowEditModal(false)} style={cancelBtnStyle}>Cancel</button>
                <button type="submit" style={{ ...saveBtnStyle, backgroundColor: '#1A365D' }}>Apply Changes to Disk</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

const modalOverlayStyle = { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15,23,42,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 };
const modalCardStyle = { backgroundColor: '#FFFFFF', borderRadius: '8px', padding: '24px', width: '400px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' };
const modalTitleStyle = { color: '#1A365D', margin: '0 0 16px 0', fontWeight: '700', fontSize: '16px' };
const inputStyle = { padding: '10px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '14px', outline: 'none' };
const labelStyle = { fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '2px' };
const buttonContainerStyle = { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '14px' };
const cancelBtnStyle = { border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' };
const saveBtnStyle = { backgroundColor: '#16A34A', color: '#FFFFFF', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' };