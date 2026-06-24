import React, { useState, useEffect } from 'react';
import { ShoppingCart, Package, Truck, LogOut, User, ShieldAlert, KeyRound, Users as UsersIcon, RefreshCw, BarChart3, ClipboardList } from 'lucide-react';
import POSBilling from './components/POSBilling';
import Inventory from './components/Inventory';
import Vendors from './components/Vendors';
import Customers from './components/Customers';
import Tradeoff from './components/Tradeoff';
import Reports from './components/Reports';
import StaffManagement from './components/StaffManagement';
import ActivityLog from './components/ActivityLog';
import { APP_NAME, COPYRIGHT_LINE } from '../branding';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false); 
  const [authMode, setAuthMode] = useState('login'); 
  const [currentUser, setCurrentUser] = useState(null);

  const [medicines, setMedicines] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [regForm, setRegForm] = useState({ username: '', password: '', fullName: '', role: 'cashier', q1: '', q2: '', q3: '' });
  const [forgotForm, setForgotForm] = useState({ username: '', q1: '', q2: '', q3: '', newPassword: '', stage: 1 });
  const [activeTab, setActiveTab] = useState('pos');

  const refreshInventoryFromDB = async () => {
    if (window.apiEngine?.dbGetMedicines) {
      try { const rows = await window.apiEngine.dbGetMedicines(); setMedicines(rows); } catch (e) {}
    }
  };

  const refreshVendorsFromDB = async () => {
    if (window.apiEngine?.dbGetVendors) {
      try { const rows = await window.apiEngine.dbGetVendors(); setVendors(rows); } catch (e) {}
    }
  };

  const refreshCustomersFromDB = async () => {
    if (window.apiEngine?.dbGetCustomers) {
      try { const rows = await window.apiEngine.dbGetCustomers(); setCustomers(rows); } catch (e) {}
    }
  };

  useEffect(() => {
    if (isAuthenticated) { refreshInventoryFromDB(); refreshVendorsFromDB(); refreshCustomersFromDB(); }
  }, [isAuthenticated]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (window.apiEngine?.dbAuthenticateUser) {
      const dbUser = await window.apiEngine.dbAuthenticateUser({ username: loginForm.username.trim(), password: loginForm.password });
      if (dbUser && dbUser.error === 'ACCOUNT_DEACTIVATED') {
        alert("🚫 This account has been deactivated. Contact your administrator.");
      } else if (dbUser) {
        setCurrentUser({ user_id: dbUser.user_id, username: dbUser.username, fullName: dbUser.full_name, role: dbUser.role });
        setIsAuthenticated(true);
        setActiveTab('pos');
      } else { alert("🚨 Access Denied! Invalid credentials."); }
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!regForm.q1 || !regForm.q2 || !regForm.q3) { alert("⚠️ All security questions are mandatory!"); return; }
    if (window.apiEngine?.dbRegisterUser) {
      try {
        const payload = {
          username: regForm.username.trim().toLowerCase(),
          password: regForm.password,
          fullName: regForm.fullName.toUpperCase().trim(),
          role: regForm.role,
          q1: regForm.q1.toUpperCase().trim(),
          q2: regForm.q2.toUpperCase().trim(),
          q3: regForm.q3.toUpperCase().trim()
        };
        const res = await window.apiEngine.dbRegisterUser(payload);
        if (res.success) { alert("🎉 User Account Registered!"); setAuthMode('login'); }
        else { alert(`❌ ${res.error || 'Registration failed.'}`); }
      } catch (err) { alert("❌ Registration failed due to a system error."); }
    }
  };

  const handleForgotRecoveryChallenge = async (e) => {
    e.preventDefault();
    const userTarget = forgotForm.username.trim().toLowerCase();
    
    if (forgotForm.stage === 1) {
      const questions = await window.apiEngine.dbLookupUserQuestions(userTarget);
      if (questions) setForgotForm({ ...forgotForm, stage: 2 });
      else alert("❌ That username descriptor profile does not exist!");
    } else if (forgotForm.stage === 2) {
      const res = await window.apiEngine.dbResetUserPassword({
        username: userTarget,
        q1: forgotForm.q1.toUpperCase().trim(),
        q2: forgotForm.q2.toUpperCase().trim(),
        q3: forgotForm.q3.toUpperCase().trim(),
        newPassword: forgotForm.newPassword
      });
      if (res.success) {
        alert("🔒 Security Gate Cleared! Password has been updated.");
        setAuthMode('login');
        setForgotForm({ username: '', q1: '', q2: '', q3: '', newPassword: '', stage: 1 });
      } else { alert("🚨 Security Clearance Validation Failed! Answers do not match."); }
    }
  };

  const handleCommitSalePayload = async (invoicePayload) => {
    if (window.apiEngine?.dbCommitSaleTransaction) {
      const result = await window.apiEngine.dbCommitSaleTransaction({
        ...invoicePayload,
        actorUserId: currentUser?.user_id,
      });
      if (result.success) { await refreshInventoryFromDB(); return true; }
      alert(`🚨 ${result.error || 'Transaction failed.'}`);
    }
    return false;
  };

  // NOTE: every dbXxx() call below resolves to an object like
  // { success: true, ... } or { success: false, error: '...' } - never a
  // plain boolean. Checking the raw return value with `if (await ...)` would
  // treat a FAILED call as truthy (since {success:false} is itself a truthy
  // object) and silently swallow the real error. Always check `.success`.
  const withActor = (payload) => ({ ...payload, actorUserId: currentUser?.user_id, actorUsername: currentUser?.username });

  const handleRegisterNewVendor = async (v) => {
    const res = await window.apiEngine.dbAddVendor(withActor(v));
    if (res.success) { await refreshVendorsFromDB(); return true; }
    alert(`🚨 ${res.error || 'Failed to register vendor.'}`);
    return false;
  };

  const handleToggleVendorStatus = async (id, s) => {
    const res = await window.apiEngine.dbUpdateVendorStatus(withActor({ id, status: s === 'active' ? 'inactive' : 'active' }));
    if (res.success) { await refreshVendorsFromDB(); return true; }
    alert(`🚨 ${res.error || 'Failed to update vendor status.'}`);
    return false;
  };

  const handleOnboardNewMedicine = async (m) => {
    const res = await window.apiEngine.dbAddMedicine(withActor(m));
    if (res.success) { await refreshInventoryFromDB(); return true; }
    alert(`🚨 ${res.error || 'Failed to add medicine.'}`);
    return false;
  };

  const handleUpdateMedicineProfile = async (m) => {
    const res = await window.apiEngine.dbUpdateMedicine(withActor(m));
    if (res.success) { await refreshInventoryFromDB(); return true; }
    alert(`🚨 ${res.error || 'Failed to update medicine.'}`);
    return false;
  };

  const handleExecuteRestockBatch = async (r) => {
    const res = await window.apiEngine.dbRestockMedicine(withActor(r));
    if (res.success) { await refreshInventoryFromDB(); return true; }
    alert(`🚨 ${res.error || 'Failed to restock medicine.'}`);
    return false;
  };

  if (!isAuthenticated) {
    return (
      <div style={authContainerStyle}>
        {/* New Inner Content Container to keep things vertically aligned */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          
          <div style={authCardStyle}>
            <h2 style={{ color: '#1A365D', fontWeight: 800, margin: '0 0 4px 0', textAlign: 'center', fontSize: '20px' }}>{APP_NAME.toUpperCase()}</h2>
            <p style={{ color: '#64748B', fontSize: '12px', margin: '0 0 24px 0', textAlign: 'center' }}>Solution Suite Management Portal by HUZ</p>
            
            {authMode === 'login' && (
              <form onSubmit={handleLoginSubmit} style={formStyle}>
                <div style={toggleRowStyle}>
                  <button type="button" style={activeToggleBtn} onClick={() => setAuthMode('login')}>EXISTING USER</button>
                  <button type="button" style={inactiveToggleBtn} onClick={() => setAuthMode('register')}>NEW USER</button>
                </div>
                <input type="text" placeholder="Username" required value={loginForm.username} onChange={e => setLoginForm({...loginForm, username: e.target.value})} style={inputStyle} />
                <input type="password" placeholder="Password" required value={loginForm.password} onChange={e => setLoginForm({...loginForm, password: e.target.value})} style={inputStyle} />
                <button type="submit" style={authBtnStyle}>SECURE PORTAL LOGIN</button>
                <div onClick={() => setAuthMode('forgot')} style={forgotLinkStyle}>Forgot Password / Lockout Assistance?</div>
              </form>
            )}

            {authMode === 'register' && (
              <form onSubmit={handleRegisterSubmit} style={formStyle}>
                <div style={toggleRowStyle}>
                  <button type="button" style={inactiveToggleBtn} onClick={() => setAuthMode('login')}>EXISTING USER</button>
                  <button type="button" style={activeToggleBtn} onClick={() => setAuthMode('register')}>NEW USER</button>
                </div>
                <input type="text" placeholder="Full Employee Name *" required value={regForm.fullName} onChange={e => setRegForm({...regForm, fullName: e.target.value})} style={inputStyle} />
                <input type="text" placeholder="Desired Username *" required value={regForm.username} onChange={e => setRegForm({...regForm, username: e.target.value})} style={inputStyle} />
                <input type="password" placeholder="Secure Password *" required value={regForm.password} onChange={e => setRegForm({...regForm, password: e.target.value})} style={inputStyle} />
                <select value={regForm.role} onChange={e => setRegForm({...regForm, role: e.target.value})} style={inputStyle}>
                  <option value="cashier">CASHIER</option><option value="admin">ADMINISTRATOR</option>
                </select>
                <div style={securitySectionBox}>
                  <div style={{ fontSize: '11px', fontWeight: '800', color: '#B45309', marginBottom: '4px' }}><ShieldAlert size={12} /> SECURITY QUESTIONS CONFIG</div>
                  <input type="text" placeholder="Q1: Home province? *" required value={regForm.q1} onChange={e => setRegForm({...regForm, q1: e.target.value})} style={microInputStyle} />
                  <input type="text" placeholder="Q2: Favorite animal? *" required value={regForm.q2} onChange={e => setRegForm({...regForm, q2: e.target.value})} style={microInputStyle} />
                  <input type="text" placeholder="Q3: Primary school name? *" required value={regForm.q3} onChange={e => setRegForm({...regForm, q3: e.target.value})} style={microInputStyle} />
                </div>
                <button type="submit" style={{ ...authBtnStyle, backgroundColor: '#16A34A' }}>REGISTER ACCOUNT</button>
              </form>
            )}

            {authMode === 'forgot' && (
              <form onSubmit={handleForgotRecoveryChallenge} style={formStyle}>
                <div style={{ fontSize: '13px', fontWeight: '700', color: '#1A365D', textAlign: 'center' }}><KeyRound size={16} /> Self-Service Recovery Engine</div>
                {forgotForm.stage === 1 && (
                  <>
                    <input type="text" placeholder="Username" required value={forgotForm.username} onChange={e => setForgotForm({...forgotForm, username: e.target.value})} style={inputStyle} />
                    <button type="submit" style={authBtnStyle}>LOOKUP SECURITY QUESTIONS</button>
                  </>
                )}
                {forgotForm.stage === 2 && (
                  <>
                    <input type="text" placeholder="Q1: Province answer?" required value={forgotForm.q1} onChange={e => setForgotForm({...forgotForm, q1: e.target.value})} style={inputStyle} />
                    <input type="text" placeholder="Q2: Animal answer?" required value={forgotForm.q2} onChange={e => setForgotForm({...forgotForm, q2: e.target.value})} style={inputStyle} />
                    <input type="text" placeholder="Q3: School answer?" required value={forgotForm.q3} onChange={e => setForgotForm({...forgotForm, q3: e.target.value})} style={inputStyle} />
                    <input type="password" placeholder="Write New Password Phrase" required value={forgotForm.newPassword} onChange={e => setForgotForm({...forgotForm, newPassword: e.target.value})} style={inputStyle} />
                    <button type="submit" style={{ ...authBtnStyle, backgroundColor: '#D97706' }}>VERIFY CHANNELS & RESET</button>
                  </>
                )}
                <div onClick={() => { setAuthMode('login'); setForgotForm({ username: '', q1: '', q2: '', q3: '', newPassword: '', stage: 1 }); }} style={forgotLinkStyle}>Return to Login</div>
              </form>
            )}
          </div>

          {/* Copyright line is now directly under the white container */}
          <div style={copyrightStyle}>{COPYRIGHT_LINE}</div>
          
        </div>
      </div>
    );
  }

  return (
    <div style={layoutStyle}>
      <div style={topBannerStyle}>
        <div style={{ fontWeight: '700' }}>{APP_NAME.toUpperCase()} <span style={{ color: '#38BDF8' }}>v2.0</span></div>
        <div style={{ color: '#93C5FD', fontWeight: '600' }}><User size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} /> Operator: {currentUser?.fullName}</div>
      </div>
      <div style={mainContainerStyle}>
        <div style={sidebarStyle}>
          <div>
            <div style={navItemStyle('pos', activeTab)} onClick={() => setActiveTab('pos')}><ShoppingCart size={18} />POS Billing Checkout</div>
            <div style={navItemStyle('inventory', activeTab)} onClick={() => setActiveTab('inventory')}><Package size={18} />Medicine Inventory</div>
            <div style={navItemStyle('tradeoff', activeTab)} onClick={() => setActiveTab('tradeoff')}><RefreshCw size={18} />Returns & Exchanges</div>
            <div style={navItemStyle('vendors', activeTab)} onClick={() => setActiveTab('vendors')}><Truck size={18} />Vendor Management</div>
            <div style={navItemStyle('customers', activeTab)} onClick={() => setActiveTab('customers')}><UsersIcon size={18} />Customers</div>
            <div style={navItemStyle('reports', activeTab)} onClick={() => setActiveTab('reports')}><BarChart3 size={18} />Reports & Analytics</div>
            {currentUser?.role === 'admin' && (
              <>
                <div style={navItemStyle('staff', activeTab)} onClick={() => setActiveTab('staff')}><UsersIcon size={18} />Staff Management</div>
                <div style={navItemStyle('activity', activeTab)} onClick={() => setActiveTab('activity')}><ClipboardList size={18} />Activity Log</div>
              </>
            )}
          </div>
          <div>
            <div style={logoutBtnStyle} onClick={() => setIsAuthenticated(false)}><LogOut size={18} />Logout</div>
            <div style={sidebarCopyrightStyle}>{COPYRIGHT_LINE}</div>
          </div>
        </div>
        <div style={workspaceStyle}>
          {activeTab === 'pos' && <POSBilling medicines={medicines} onCommitSale={handleCommitSalePayload} currentUser={currentUser} />}
          {activeTab === 'inventory' && <Inventory medicines={medicines} onAddMedicine={handleOnboardNewMedicine} onUpdateMedicine={handleUpdateMedicineProfile} onRestockMedicine={handleExecuteRestockBatch} vendors={vendors} />}
          {activeTab === 'tradeoff' && <Tradeoff medicines={medicines} currentUser={currentUser} onTradeoffComplete={refreshInventoryFromDB} />}
          {activeTab === 'vendors' && <Vendors vendors={vendors} onAddVendor={handleRegisterNewVendor} onToggleStatus={handleToggleVendorStatus} />}
          {activeTab === 'customers' && <Customers customers={customers} onRefresh={refreshCustomersFromDB} />}
          {activeTab === 'reports' && <Reports />}
          {activeTab === 'staff' && currentUser?.role === 'admin' && <StaffManagement currentUser={currentUser} />}
          {activeTab === 'activity' && currentUser?.role === 'admin' && <ActivityLog />}
        </div>
      </div>
    </div>
  );
}

const authContainerStyle = { 
  display: 'flex', 
  flexDirection: 'column', 
  justifyContent: 'center', 
  alignItems: 'center', 
  height: '100vh', 
  fontFamily: 'Segoe UI, sans-serif',
  position: 'relative',
  overflow: 'hidden',
  
  // 1. Reference the background image of medicines
  // Note: You can replace this URL with a local asset path like 'url("./meds-bg.jpg")' if offline!
  backgroundImage: 'url("https://img.magnific.com/free-photo/medicine-capsules-global-health-with-geometric-pattern-digital-remix_53876-126742.jpg?semt=ais_hybrid&w=740&q=80")',
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundRepeat: 'no-repeat',
};
const authCardStyle = { 
  backgroundColor: 'rgba(255, 255, 255, 0.96)', // Slight premium opacity
  padding: '32px', 
  borderRadius: '12px', // Softer, more modern corners
  width: '380px', 
  border: '1px solid rgba(255, 255, 255, 0.2)',
  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' // Deep premium drop shadow
};
const formStyle = { display: 'flex', flexDirection: 'column', gap: '12px' };
const inputStyle = { padding: '11px 14px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '14px', outline: 'none' };
const authBtnStyle = { backgroundColor: '#1A365D', color: '#FFFFFF', border: 'none', padding: '12px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' };
const forgotLinkStyle = { color: '#0284C7', fontSize: '12px', textAlign: 'center', cursor: 'pointer', marginTop: '6px' };
const toggleRowStyle = { display: 'flex', backgroundColor: '#E2E8F0', padding: '4px', borderRadius: '6px' };
const activeToggleBtn = { flex: 1, backgroundColor: '#FFFFFF', border: 'none', padding: '8px', borderRadius: '4px', fontWeight: '700', color: '#1A365D', cursor: 'pointer' };
const inactiveToggleBtn = { flex: 1, backgroundColor: 'transparent', border: 'none', padding: '8px', color: '#64748B', cursor: 'pointer' };
const securitySectionBox = { backgroundColor: '#FFFBEB', border: '1px dashed #FDE68A', padding: '12px', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' };
const microInputStyle = { padding: '8px', border: '1px solid #CBD5E1', borderRadius: '4px', fontSize: '12px' };
const layoutStyle = { display: 'flex', flexDirection: 'column', height: '100vh', fontFamily: 'Segoe UI, sans-serif', backgroundColor: '#F1F5F9', overflow: 'hidden' };
const topBannerStyle = { height: '50px', backgroundColor: '#1A365D', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 20px', color: '#FFFFFF' };
const mainContainerStyle = { display: 'flex', flex: 1, overflow: 'hidden' };
const sidebarStyle = { width: '240px', backgroundColor: '#334155', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '10px 0' };
const workspaceStyle = { flex: 1, backgroundColor: '#F8FAFC', overflowY: 'auto' };
const logoutBtnStyle = { display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 20px', color: '#FCA5A5', cursor: 'pointer', fontWeight: '600' };
const navItemStyle = (tabId, activeTab) => ({ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 20px', color: activeTab === tabId ? '#FFFFFF' : '#94A3B8', backgroundColor: activeTab === tabId ? '#475569' : 'transparent', borderLeft: activeTab === tabId ? '4px solid #38BDF8' : '4px solid transparent', cursor: 'pointer', fontWeight: '600' });
const copyrightStyle = { 
  marginTop: '12px', 
  textAlign: 'center', 
  fontSize: '11px', 
  color: '#060708', // High-contrast readable gray against the dark gradient
  letterSpacing: '0.05em'
};
const sidebarCopyrightStyle = { padding: '10px 20px 4px', fontSize: '10px', color: '#64748B', textAlign: 'center' };