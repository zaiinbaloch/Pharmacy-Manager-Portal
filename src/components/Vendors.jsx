import React, { useState } from 'react';
import { Trash2, Edit3 } from 'lucide-react';

export default function Vendors({ vendors, onAddVendor, onToggleStatus }) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [newVendor, setNewVendor] = useState({ name: '', contact: '', address: '' });

  const handleAddVendorSubmit = async (e) => {
    e.preventDefault();
    if (!newVendor.name) return;

    const mockId = `VEN-000${vendors.length + 1}`;
    const added = {
      vendor_id: mockId,
      name: newVendor.name.toUpperCase().trim(),
      contact: newVendor.contact.trim() || "N/A",
      address: newVendor.address.toUpperCase().trim() || "N/A"
    };

    const success = await onAddVendor(added);
    if (success) {
      setShowAddModal(false);
      setNewVendor({ name: '', contact: '', address: '' });
    }
  };

  return (
    <div style={{ padding: '24px', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ color: '#1A365D', margin: 0 }}>Wholesale Distributors & Vendors</h2>
        </div>
        <button onClick={() => setShowAddModal(true)} style={{ backgroundColor: '#1A365D', color: '#FFFFFF', border: 'none', padding: '10px 16px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer' }}>
          + Register New Supplier
        </button>
      </div>

      <div style={{ backgroundColor: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
          <thead>
            <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontWeight: '700' }}>
              <th style={{ padding: '14px' }}>Vendor ID</th>
              <th style={{ padding: '14px' }}>Company / Distributor Name</th>
              <th style={{ padding: '14px' }}>Contact Number</th>
              <th style={{ padding: '14px' }}>Office Address</th>
              <th style={{ padding: '14px', textAlign: 'center' }}>Status</th>
              <th style={{ padding: '14px', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {vendors.length === 0 ? (
              <tr><td colSpan="6" style={{ padding: '20px', textAlign: 'center', color: '#94A3B8' }}>No registered wholesale providers on disk. Add a provider to get started!</td></tr>
            ) : (
              vendors.map((v) => (
                <tr key={v.vendor_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '14px', fontWeight: '600', color: '#64748B' }}>{v.vendor_id}</td>
                  <td style={{ padding: '14px', fontWeight: '700', color: '#1E293B' }}>{v.name}</td>
                  <td style={{ padding: '14px', fontWeight: '600', color: '#475569' }}>{v.contact}</td>
                  <td style={{ padding: '14px', color: '#64748B' }}>{v.address}</td>
                  <td style={{ padding: '14px', textAlign: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: '#FFFFFF', backgroundColor: v.status === 'active' ? '#16A34A' : '#EF4444', padding: '3px 8px', borderRadius: '4px' }}>
                      {v.status.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '14px', textAlign: 'center' }}>
                    <button 
                      onClick={() => onToggleStatus(v.vendor_id, v.status)} 
                      style={{ border: '1px solid #FCA5A5', backgroundColor: '#FEF2F2', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', color: '#EF4444' }}
                      title="Toggle Operational Status (Soft-Delete)"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showAddModal && (
        <div style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 style={modalTitleStyle}>Register New Wholesale Supplier</h3>
            <form onSubmit={handleAddVendorSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input type="text" placeholder="Distributor Name *" required value={newVendor.name} onChange={e => setNewVendor({ ...newVendor, name: e.target.value })} style={inputStyle} />
              <input type="text" placeholder="Contact Mobile Number" value={newVendor.contact} onChange={e => setNewVendor({ ...newVendor, contact: e.target.value.replace(/\D/g, '') })} maxLength={12} style={inputStyle} />
              <input type="text" placeholder="Office Address" value={newVendor.address} onChange={e => setNewVendor({ ...newVendor, address: e.target.value })} style={inputStyle} />
              <div style={buttonContainerStyle}>
                <button type="button" onClick={() => setShowAddModal(false)} style={cancelBtnStyle}>Cancel</button>
                <button type="submit" style={saveBtnStyle}>Save Distributor</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const modalOverlayStyle = { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15,23,42,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 };
const modalCardStyle = { backgroundColor: '#FFFFFF', borderRadius: '8px', padding: '24px', width: '380px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' };
const modalTitleStyle = { color: '#1A365D', margin: '0 0 16px 0', fontWeight: '700', fontSize: '16px' };
const inputStyle = { padding: '10px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '14px', outline: 'none' };
const buttonContainerStyle = { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '14px' };
const cancelBtnStyle = { border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' };
const saveBtnStyle = { backgroundColor: '#16A34A', color: '#FFFFFF', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' };