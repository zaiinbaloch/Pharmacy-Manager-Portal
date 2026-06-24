import React, { useState, useEffect } from 'react';
import { UserPlus, ShieldOff, ShieldCheck } from 'lucide-react';

export default function StaffManagement({ currentUser }) {
  const [staff, setStaff] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({ fullName: '', username: '', password: '', role: 'cashier', q1: '', q2: '', q3: '' });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setStaff(await window.apiEngine.dbListStaff());
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.q1 || !form.q2 || !form.q3) { alert('⚠️ All three security questions are required.'); return; }
    const res = await window.apiEngine.dbRegisterUser({
      ...form,
      created_by: currentUser?.username || 'admin',
    });
    if (res.success) {
      setShowAddModal(false);
      setForm({ fullName: '', username: '', password: '', role: 'cashier', q1: '', q2: '', q3: '' });
      await load();
    } else {
      alert(`🚨 ${res.error}`);
    }
  };

  const toggleStatus = async (member) => {
    const newStatus = member.status === 'active' ? 'inactive' : 'active';
    const res = await window.apiEngine.dbUpdateStaffStatus({
      user_id: member.user_id, status: newStatus,
      actorUserId: currentUser?.user_id, actorUsername: currentUser?.username,
    });
    if (res.success) await load();
    else alert(`🚨 ${res.error}`);
  };

  return (
    <div style={{ padding: '24px', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ color: '#1A365D', margin: '0 0 4px 0', fontSize: '22px', fontWeight: '700' }}>Staff Management</h2>
          <p style={{ color: '#64748B', margin: 0, fontSize: '14px' }}>Add cashiers/admins and control who can access the system.</p>
        </div>
        <button onClick={() => setShowAddModal(true)} style={addBtnStyle}>
          <UserPlus size={16} /> Add Staff Member
        </button>
      </div>

      <div style={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
          <thead>
            <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
              <th style={thStyle}>Staff ID</th>
              <th style={thStyle}>Full Name</th>
              <th style={thStyle}>Username</th>
              <th style={thStyle}>Role</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>Status</th>
              <th style={thStyle}>Created By</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" style={{ padding: '20px', textAlign: 'center', color: '#94A3B8' }}>Loading...</td></tr>
            ) : (
              staff.map(s => (
                <tr key={s.user_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '12px', color: '#64748B', fontWeight: '600' }}>{s.user_id}</td>
                  <td style={{ padding: '12px', fontWeight: '700' }}>{s.full_name}</td>
                  <td style={{ padding: '12px' }}>{s.username}</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px', backgroundColor: s.role === 'admin' ? '#EFF6FF' : '#F0FDF4', color: s.role === 'admin' ? '#1D4ED8' : '#16A34A' }}>
                      {s.role.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px', backgroundColor: s.status === 'active' ? '#F0FDF4' : '#FEF2F2', color: s.status === 'active' ? '#16A34A' : '#DC2626' }}>
                      {s.status.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '12px', color: '#64748B' }}>{s.created_by}</td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    {s.user_id === 'STF-0001' ? (
                      <span style={{ fontSize: '11px', color: '#94A3B8' }}>protected</span>
                    ) : (
                      <button onClick={() => toggleStatus(s)} style={s.status === 'active' ? deactivateBtnStyle : activateBtnStyle}>
                        {s.status === 'active' ? <ShieldOff size={13} /> : <ShieldCheck size={13} />}
                        {s.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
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
            <h3 style={modalTitleStyle}>Add New Staff Member</h3>
            <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input type="text" placeholder="Full Name *" required value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} style={inputStyle} />
              <input type="text" placeholder="Username *" required value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} style={inputStyle} />
              <input type="password" placeholder="Password *" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} style={inputStyle} />
              <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} style={inputStyle}>
                <option value="cashier">CASHIER</option>
                <option value="admin">ADMINISTRATOR</option>
              </select>
              <div style={{ backgroundColor: '#FFFBEB', border: '1px dashed #FDE68A', padding: '12px', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', color: '#B45309' }}>SECURITY QUESTIONS (for password recovery)</div>
                <input type="text" placeholder="Q1: Home province? *" required value={form.q1} onChange={e => setForm({ ...form, q1: e.target.value })} style={microInputStyle} />
                <input type="text" placeholder="Q2: Favorite animal? *" required value={form.q2} onChange={e => setForm({ ...form, q2: e.target.value })} style={microInputStyle} />
                <input type="text" placeholder="Q3: Primary school name? *" required value={form.q3} onChange={e => setForm({ ...form, q3: e.target.value })} style={microInputStyle} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setShowAddModal(false)} style={cancelBtnStyle}>Cancel</button>
                <button type="submit" style={saveBtnStyle}>Create Account</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const thStyle = { padding: '12px', textAlign: 'left', color: '#475569', fontWeight: '700' };
const addBtnStyle = { display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#1A365D', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '13px' };
const deactivateBtnStyle = { display: 'inline-flex', alignItems: 'center', gap: '5px', border: '1px solid #FCA5A5', backgroundColor: '#FEF2F2', color: '#DC2626', padding: '5px 10px', borderRadius: '5px', cursor: 'pointer', fontSize: '12px', fontWeight: '600' };
const activateBtnStyle = { display: 'inline-flex', alignItems: 'center', gap: '5px', border: '1px solid #BBF7D0', backgroundColor: '#F0FDF4', color: '#16A34A', padding: '5px 10px', borderRadius: '5px', cursor: 'pointer', fontSize: '12px', fontWeight: '600' };
const modalOverlayStyle = { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15,23,42,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 };
const modalCardStyle = { backgroundColor: '#fff', borderRadius: '8px', padding: '24px', width: '400px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' };
const modalTitleStyle = { color: '#1A365D', margin: '0 0 16px 0', fontWeight: '700', fontSize: '16px' };
const inputStyle = { padding: '10px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '14px', outline: 'none' };
const microInputStyle = { padding: '8px', border: '1px solid #CBD5E1', borderRadius: '4px', fontSize: '12px' };
const cancelBtnStyle = { border: '1px solid #CBD5E1', backgroundColor: '#fff', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' };
const saveBtnStyle = { backgroundColor: '#16A34A', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' };
