import React, { useEffect, useState } from 'react';
import { Building2, ClipboardList, Coffee, Pencil, ShieldCheck, Trash2, UserRound, Users } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';

type Office = {
  id: number;
  name: string;
  location?: string | null;
  isActive: boolean;
  employeeCount?: number;
};

type Manager = {
  id: number;
  employeeId: string;
  fullName: string;
  email?: string | null;
  phoneNumber?: string | null;
  isActive: boolean;
};

type CafeManager = Manager & { cafeId: number; cafeName: string };
type SuperAdminCafe = {
  id: number;
  name: string;
  location?: string | null;
  isActive: boolean;
  offices: { id: number; name: string; isActive: boolean }[];
  managers: Manager[];
};

const normalizeAdminData = (value: any): any => {
  if (Array.isArray(value)) return value.map(normalizeAdminData);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, child]) => {
    const normalizedKey = key === 'fullname'
      ? 'fullName'
      : key === 'employee_external_id'
        ? 'employeeId'
        : key.replace(/_+([a-z0-9])/g, (_match, character) => character.toUpperCase());
    return [normalizedKey, normalizeAdminData(child)];
  }));
};

const responseData = (response: any) => normalizeAdminData(
  response?.data?.items ?? response?.data ?? response?.items ?? response,
);

export default function SuperAdminPortal() {
  const { user, apiGet, apiPost, apiPatch, apiDelete, updateUser } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const section: 'offices' | 'cafes' | 'profile' | 'audit' = location.pathname.includes('/cafes')
    ? 'cafes'
    : location.pathname.includes('/profile')
      ? 'profile'
      : location.pathname.includes('/audit')
        ? 'audit'
        : 'offices';
  const [offices, setOffices] = useState<Office[]>([]);
  const [selectedOffice, setSelectedOffice] = useState<Office | null>(null);
  const [managers, setManagers] = useState<Manager[]>([]);
  const [editingManager, setEditingManager] = useState<Manager | null>(null);
  const [cafes, setCafes] = useState<SuperAdminCafe[]>([]);
  const [editingCafeId, setEditingCafeId] = useState<number | null>(null);
  const [cafeEditForm, setCafeEditForm] = useState({ name: '', location: '', officeIds: [] as number[] });
  const [editingCafeManager, setEditingCafeManager] = useState<CafeManager | null>(null);
  const [cafeManagerEditForm, setCafeManagerEditForm] = useState({ employeeExternalId: '', fullname: '', email: '', phoneNumber: '', password: '' });
  const [editingOffice, setEditingOffice] = useState(false);
  const [officeForm, setOfficeForm] = useState({ name: '', location: '' });
  const [officeEditForm, setOfficeEditForm] = useState({ name: '', location: '' });
  const [managerForm, setManagerForm] = useState({ employeeExternalId: '', fullname: '', email: '', phoneNumber: '', password: '' });
  const [managerEditForm, setManagerEditForm] = useState({ employeeExternalId: '', fullname: '', email: '', phoneNumber: '', password: '' });
  const [cafeForm, setCafeForm] = useState({
    name: '',
    location: '',
    employeeExternalId: '',
    fullname: '',
    email: '',
    phoneNumber: '',
    password: '',
  });
  const [cafeOfficeIds, setCafeOfficeIds] = useState<number[]>([]);
  const [profileForm, setProfileForm] = useState({ fullname: '', email: '', phoneNumber: '' });
  const [passwordForm, setPasswordForm] = useState({ oldPassword: '', newPassword: '' });
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadOffices = async () => {
    const items: Office[] = responseData(await apiGet('/api/super-admin/offices')) ?? [];
    setOffices(items);
    setSelectedOffice((current) => items.find((office: Office) => office.id === current?.id) ?? items[0] ?? null);
    setCafeOfficeIds((current) => current.filter((id) => items.some((office: Office) => office.id === id)));
  };

  const loadManagers = async (office: Office | null) => {
    if (!office) {
      setManagers([]);
      return;
    }
    setManagers(responseData(await apiGet(`/api/super-admin/offices/${office.id}/managers`)) ?? []);
  };

  const loadCafes = async () => {
    setCafes(responseData(await apiGet('/api/super-admin/cafes')) ?? []);
  };

  useEffect(() => {
    loadOffices().catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (section !== 'cafes') return;
    loadCafes().catch((err) => setError(err.message));
  }, [section]);

  useEffect(() => {
    loadManagers(selectedOffice).catch((err) => setError(err.message));
    if (selectedOffice) setOfficeEditForm({ name: selectedOffice.name, location: selectedOffice.location ?? '' });
    setEditingOffice(false);
    setEditingManager(null);
  }, [selectedOffice?.id]);

  useEffect(() => {
    if (section !== 'profile') return;
    apiGet('/api/super-admin/profile')
      .then((response) => {
        const profile = responseData(response);
        setProfileForm({
          fullname: profile?.fullName ?? user?.fullName ?? '',
          email: profile?.email ?? user?.email ?? '',
          phoneNumber: profile?.phoneNumber ?? user?.phone ?? '',
        });
      })
      .catch((err) => setError(err.message));
  }, [section]);

  useEffect(() => {
    if (section !== 'audit') return;
    apiGet('/api/audit-logs?limit=100')
      .then((response) => setAuditLogs(responseData(response) ?? []))
      .catch((err) => setError(err.message));
  }, [section]);

  const reportResult = async (action: () => Promise<void>, successMessage: string) => {
    setError('');
    setMessage('');
    try {
      await action();
      setMessage(successMessage);
    } catch (err: any) {
      setError(err.message || 'The request could not be completed.');
    }
  };

  const addOffice = (event: React.FormEvent) => {
    event.preventDefault();
    void reportResult(async () => {
      await apiPost('/api/super-admin/offices', officeForm);
      setOfficeForm({ name: '', location: '' });
      await loadOffices();
    }, 'Office created successfully.');
  };

  const saveOffice = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedOffice) return;
    void reportResult(async () => {
      await apiPatch(`/api/super-admin/offices/${selectedOffice.id}`, officeEditForm);
      await loadOffices();
      setEditingOffice(false);
    }, 'Office profile updated successfully.');
  };

  const toggleOffice = (office: Office) => {
    void reportResult(async () => {
      await apiPatch(`/api/super-admin/offices/${office.id}`, { isActive: !office.isActive });
      await loadOffices();
    }, `Office ${office.isActive ? 'disabled' : 'enabled'} successfully.`);
  };

  const deleteOffice = (office: Office) => {
    if (!window.confirm(`Permanently delete "${office.name}" and all employee and manager accounts assigned to it? Cafes shared with other offices will remain available there.`)) return;
    void reportResult(async () => {
      await apiDelete(`/api/super-admin/offices/${office.id}`);
      await loadOffices();
    }, `Office "${office.name}" and its accounts were deleted.`);
  };

  const addManager = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedOffice) return;
    void reportResult(async () => {
      await apiPost(`/api/super-admin/offices/${selectedOffice.id}/managers`, {
        employee_external_id: managerForm.employeeExternalId,
        fullname: managerForm.fullname,
        email: managerForm.email || undefined,
        phone_number: managerForm.phoneNumber || undefined,
        password: managerForm.password,
      });
      setManagerForm({ employeeExternalId: '', fullname: '', email: '', phoneNumber: '', password: '' });
      await loadManagers(selectedOffice);
      await loadOffices();
    }, 'Company manager created successfully.');
  };

  const beginManagerEdit = (manager: Manager) => {
    setEditingManager(manager);
    setManagerEditForm({
      employeeExternalId: manager.employeeId ?? '',
      fullname: manager.fullName ?? '',
      email: manager.email ?? '',
      phoneNumber: manager.phoneNumber ?? '',
      password: '',
    });
  };

  const saveManager = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedOffice || !editingManager) return;
    void reportResult(async () => {
      await apiPatch(`/api/super-admin/offices/${selectedOffice.id}/managers/${editingManager.id}`, {
        employee_external_id: managerEditForm.employeeExternalId,
        fullname: managerEditForm.fullname,
        email: managerEditForm.email || null,
        phone_number: managerEditForm.phoneNumber || null,
        ...(managerEditForm.password ? { password: managerEditForm.password } : {}),
      });
      setEditingManager(null);
      await loadManagers(selectedOffice);
    }, 'Company manager profile updated successfully.');
  };

  const toggleManager = (manager: Manager) => {
    if (!selectedOffice) return;
    void reportResult(async () => {
      await apiPatch(`/api/super-admin/offices/${selectedOffice.id}/managers/${manager.id}`, { isActive: !manager.isActive });
      await loadManagers(selectedOffice);
    }, `Company manager ${manager.isActive ? 'disabled' : 'enabled'} successfully.`);
  };

  const deleteManager = (manager: Manager) => {
    if (!selectedOffice || !window.confirm(`Permanently delete company manager ${manager.fullName}?`)) return;
    void reportResult(async () => {
      await apiDelete(`/api/super-admin/offices/${selectedOffice.id}/managers/${manager.id}`);
      if (editingManager?.id === manager.id) setEditingManager(null);
      await loadManagers(selectedOffice);
      await loadOffices();
    }, 'Company manager deleted successfully.');
  };

  const createCafe = (event: React.FormEvent) => {
    event.preventDefault();
    void reportResult(async () => {
      await apiPost('/api/super-admin/cafes', {
        name: cafeForm.name,
        location: cafeForm.location || undefined,
        office_ids: cafeOfficeIds,
        manager: {
          employee_external_id: cafeForm.employeeExternalId,
          fullname: cafeForm.fullname,
          email: cafeForm.email || undefined,
          phone_number: cafeForm.phoneNumber || undefined,
          password: cafeForm.password,
        },
      });
      setCafeForm({ name: '', location: '', employeeExternalId: '', fullname: '', email: '', phoneNumber: '', password: '' });
      await loadCafes();
      await loadOffices();
    }, 'Cafe and cafe-manager account created successfully.');
  };

  const beginCafeManagerEdit = (cafe: SuperAdminCafe, manager: Manager) => {
    setEditingCafeManager({ ...manager, cafeId: cafe.id, cafeName: cafe.name });
    setCafeManagerEditForm({
      employeeExternalId: manager.employeeId ?? '',
      fullname: manager.fullName ?? '',
      email: manager.email ?? '',
      phoneNumber: manager.phoneNumber ?? '',
      password: '',
    });
  };

  const beginCafeEdit = (cafe: SuperAdminCafe) => {
    setEditingCafeId(cafe.id);
    setCafeEditForm({
      name: cafe.name,
      location: cafe.location ?? '',
      officeIds: cafe.offices.map((office) => office.id),
    });
  };

  const saveCafe = (event: React.FormEvent, cafeId: number) => {
    event.preventDefault();
    void reportResult(async () => {
      await apiPatch(`/api/super-admin/cafes/${cafeId}`, {
        name: cafeEditForm.name,
        location: cafeEditForm.location,
        office_ids: cafeEditForm.officeIds,
      });
      setEditingCafeId(null);
      await loadCafes();
    }, 'Cafe profile and office assignments updated successfully.');
  };

  const deleteCafe = (cafe: SuperAdminCafe) => {
    if (!window.confirm(`Permanently delete ${cafe.name} and its cafe-manager/waiter accounts? Cafes with order history cannot be deleted.`)) return;
    void reportResult(async () => {
      await apiDelete(`/api/super-admin/cafes/${cafe.id}`);
      setEditingCafeId(null);
      if (editingCafeManager?.cafeId === cafe.id) setEditingCafeManager(null);
      await loadCafes();
    }, `Cafe "${cafe.name}" deleted successfully.`);
  };

  const saveCafeManager = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingCafeManager) return;
    void reportResult(async () => {
      await apiPatch(`/api/super-admin/cafes/${editingCafeManager.cafeId}/managers/${editingCafeManager.id}`, {
        employee_external_id: cafeManagerEditForm.employeeExternalId,
        fullname: cafeManagerEditForm.fullname,
        email: cafeManagerEditForm.email || null,
        phone_number: cafeManagerEditForm.phoneNumber || null,
        ...(cafeManagerEditForm.password ? { password: cafeManagerEditForm.password } : {}),
      });
      setEditingCafeManager(null);
      await loadCafes();
    }, 'Cafe manager account updated successfully.');
  };

  const toggleCafeManager = (cafe: SuperAdminCafe, manager: Manager) => {
    void reportResult(async () => {
      await apiPatch(`/api/super-admin/cafes/${cafe.id}/managers/${manager.id}`, { isActive: !manager.isActive });
      await loadCafes();
    }, `Cafe manager ${manager.isActive ? 'disabled' : 'enabled'} successfully.`);
  };

  const deleteCafeManagerAccount = (cafe: SuperAdminCafe, manager: Manager) => {
    if (!window.confirm(`Permanently delete cafe manager ${manager.fullName} from ${cafe.name}? Their account-related records and waiter assignments will also be deleted.`)) return;
    void reportResult(async () => {
      await apiDelete(`/api/super-admin/cafes/${cafe.id}/managers/${manager.id}`);
      if (editingCafeManager?.id === manager.id) setEditingCafeManager(null);
      await loadCafes();
    }, 'Cafe manager account deleted successfully.');
  };

  const saveProfile = (event: React.FormEvent) => {
    event.preventDefault();
    void reportResult(async () => {
      const response = await apiPatch('/api/super-admin/profile', {
        fullname: profileForm.fullname,
        email: profileForm.email || null,
        phone_number: profileForm.phoneNumber || null,
      });
      const profile = responseData(response);
      updateUser({
        fullName: profile?.fullName ?? profileForm.fullname,
        email: profile?.email ?? profileForm.email,
        phone: profile?.phoneNumber ?? profileForm.phoneNumber,
      });
    }, 'Your profile was updated successfully.');
  };

  const changePassword = (event: React.FormEvent) => {
    event.preventDefault();
    void reportResult(async () => {
      await apiPatch('/api/super-admin/profile/password', {
        old_password: passwordForm.oldPassword,
        new_password: passwordForm.newPassword,
      });
      setPasswordForm({ oldPassword: '', newPassword: '' });
    }, 'Your password was changed successfully.');
  };

  const sections = [
    { id: 'offices', label: 'Offices', icon: Building2 },
    { id: 'cafes', label: 'Cafes', icon: Coffee },
    { id: 'profile', label: 'My profile', icon: UserRound },
    { id: 'audit', label: 'Audit logs', icon: ClipboardList },
  ] as const;

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <header className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-white"><ShieldCheck className="h-5 w-5" /></div>
        <div><h1 className="text-2xl font-black text-primary">Super Admin</h1><p className="text-sm text-subtle-text">Manage offices, cafes, your profile, and system activity.</p></div>
      </header>

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Super admin sections">
        {sections.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => { navigate(id === 'offices' ? '/super-admin/dashboard' : `/super-admin/${id === 'audit' ? 'audit' : id}`); setError(''); setMessage(''); }} className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-bold ${section === id ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </nav>

      {(error || message) && <div role={error ? 'alert' : 'status'} className={`mb-5 rounded-lg border px-4 py-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>{error || message}</div>}

      {section === 'offices' && (
        <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-4 flex items-center gap-2"><Building2 className="h-4 w-4 text-primary" /><h2 className="font-black text-primary">Offices</h2></div>
            <form onSubmit={addOffice} className="mb-4 space-y-2">
              <input required value={officeForm.name} onChange={(e) => setOfficeForm({ ...officeForm, name: e.target.value })} placeholder="New office name" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <input value={officeForm.location} onChange={(e) => setOfficeForm({ ...officeForm, location: e.target.value })} placeholder="Location" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <button className="w-full rounded-lg bg-primary px-3 py-2 text-sm font-bold text-white">Add Office</button>
            </form>
            <div className="space-y-2">
              {offices.map((office) => (
                <button key={office.id} type="button" onClick={() => setSelectedOffice(office)} className={`w-full rounded-lg border px-3 py-3 text-left ${selectedOffice?.id === office.id ? 'border-primary bg-blue-50' : 'border-slate-200 bg-white'}`}>
                  <div className="flex items-center justify-between gap-2"><span className="text-sm font-bold text-primary">{office.name}</span><span className={`h-2 w-2 rounded-full ${office.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`} /></div>
                  <p className="mt-1 text-xs text-subtle-text">{office.location || 'No location'} · {office.employeeCount ?? 0} Employees</p>
                </button>
              ))}
            </div>
          </aside>

          <main className="min-w-0 space-y-6">
            {selectedOffice && (
              <>
                <section className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div><h2 className="font-black text-primary">{selectedOffice.name}</h2><p className="text-xs text-subtle-text">{selectedOffice.location || 'No location'}</p></div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setEditingOffice((value) => !value)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">{editingOffice ? 'Cancel edit' : 'Edit office profile'}</button>
                      <button type="button" onClick={() => toggleOffice(selectedOffice)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">{selectedOffice.isActive ? 'Disable Office' : 'Enable Office'}</button>
                      <button type="button" onClick={() => deleteOffice(selectedOffice)} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700">Delete Office</button>
                    </div>
                  </div>
                  {editingOffice && <form onSubmit={saveOffice} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <input required aria-label="Office name" value={officeEditForm.name} onChange={(e) => setOfficeEditForm({ ...officeEditForm, name: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <input aria-label="Office location" value={officeEditForm.location} onChange={(e) => setOfficeEditForm({ ...officeEditForm, location: e.target.value })} placeholder="Location" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <button className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white">Save</button>
                  </form>}
                </section>

                <div className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
                  <form onSubmit={addManager} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" /><h3 className="font-black text-primary">Add Company Manager</h3></div>
                    <input required value={managerForm.employeeExternalId} onChange={(e) => setManagerForm({ ...managerForm, employeeExternalId: e.target.value })} placeholder="Manager ID" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <input required value={managerForm.fullname} onChange={(e) => setManagerForm({ ...managerForm, fullname: e.target.value })} placeholder="Full name" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <input type="email" value={managerForm.email} onChange={(e) => setManagerForm({ ...managerForm, email: e.target.value })} placeholder="Email" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <input value={managerForm.phoneNumber} onChange={(e) => setManagerForm({ ...managerForm, phoneNumber: e.target.value })} placeholder="Phone number" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <input required type="password" value={managerForm.password} onChange={(e) => setManagerForm({ ...managerForm, password: e.target.value })} placeholder="Temporary password" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <button className="w-full rounded-lg bg-primary px-3 py-2 text-sm font-bold text-white">Create Manager</button>
                  </form>

                  <section className="rounded-lg border border-slate-200 bg-white p-5">
                    <h3 className="mb-4 font-black text-primary">Company Manager Profiles</h3>
                    {editingManager && <form onSubmit={saveManager} className="mb-4 grid gap-2 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
                      <input required aria-label="Manager ID" value={managerEditForm.employeeExternalId} onChange={(e) => setManagerEditForm({ ...managerEditForm, employeeExternalId: e.target.value })} placeholder="Manager ID" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <input required aria-label="Manager full name" value={managerEditForm.fullname} onChange={(e) => setManagerEditForm({ ...managerEditForm, fullname: e.target.value })} placeholder="Full name" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <input type="email" aria-label="Manager email" value={managerEditForm.email} onChange={(e) => setManagerEditForm({ ...managerEditForm, email: e.target.value })} placeholder="Email" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <input aria-label="Manager phone" value={managerEditForm.phoneNumber} onChange={(e) => setManagerEditForm({ ...managerEditForm, phoneNumber: e.target.value })} placeholder="Phone number" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <input type="password" aria-label="New manager password" value={managerEditForm.password} onChange={(e) => setManagerEditForm({ ...managerEditForm, password: e.target.value })} placeholder="Set new password (optional)" className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2" />
                      <div className="flex gap-2 sm:col-span-2"><button className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white">Save profile</button><button type="button" onClick={() => setEditingManager(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold">Cancel</button></div>
                    </form>}
                    {managers.length === 0 ? <p className="text-sm text-subtle-text">No company managers assigned to this office.</p> : (
                      <div className="divide-y divide-slate-100">
                        {managers.map((manager) => (
                          <div key={manager.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div><p className="text-sm font-bold text-primary">{manager.fullName}</p><p className="text-xs text-subtle-text">{manager.employeeId} · {manager.email || 'No email'} · {manager.isActive ? 'Active' : 'Disabled'}</p></div>
                            <div className="flex gap-2"><button type="button" onClick={() => beginManagerEdit(manager)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">Edit profile</button><button type="button" onClick={() => toggleManager(manager)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">{manager.isActive ? 'Disable' : 'Enable'}</button><button type="button" onClick={() => deleteManager(manager)} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700">Delete</button></div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </>
            )}
          </main>
        </div>
      )}

      {section === 'cafes' && (
        <div className="space-y-6">
          <form onSubmit={createCafe} className="max-w-3xl space-y-5 rounded-lg border border-slate-200 bg-white p-5">
            <div><h2 className="font-black text-primary">Create Shared Cafe</h2><p className="mt-1 text-sm text-subtle-text">Assign the cafe and its manager to one office, several offices, or all active offices.</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required aria-label="Cafe name" value={cafeForm.name} onChange={(e) => setCafeForm({ ...cafeForm, name: e.target.value })} placeholder="Cafe name" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <input aria-label="Cafe location" value={cafeForm.location} onChange={(e) => setCafeForm({ ...cafeForm, location: e.target.value })} placeholder="Location" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-bold text-primary">Assigned offices</legend>
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={offices.length > 0 && offices.filter((office) => office.isActive).every((office) => cafeOfficeIds.includes(office.id))} onChange={(event) => setCafeOfficeIds(event.target.checked ? offices.filter((office) => office.isActive).map((office) => office.id) : [])} />All active offices</label>
              <div className="grid gap-2 sm:grid-cols-2">{offices.map((office) => (
                <label key={office.id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${office.isActive ? 'border-slate-200' : 'border-slate-100 text-slate-400'}`}>
                  <input type="checkbox" disabled={!office.isActive} checked={cafeOfficeIds.includes(office.id)} onChange={(event) => setCafeOfficeIds((current) => event.target.checked ? [...current, office.id] : current.filter((id) => id !== office.id))} />
                  {office.name}{!office.isActive && ' (disabled)'}
                </label>
              ))}</div>
            </fieldset>
            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-3 flex items-center gap-2 font-black text-primary"><Users className="h-4 w-4" />Cafe manager account</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <input required value={cafeForm.employeeExternalId} onChange={(e) => setCafeForm({ ...cafeForm, employeeExternalId: e.target.value })} placeholder="Manager ID" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                <input required value={cafeForm.fullname} onChange={(e) => setCafeForm({ ...cafeForm, fullname: e.target.value })} placeholder="Full name" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                <input type="email" value={cafeForm.email} onChange={(e) => setCafeForm({ ...cafeForm, email: e.target.value })} placeholder="Email (optional)" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                <input value={cafeForm.phoneNumber} onChange={(e) => setCafeForm({ ...cafeForm, phoneNumber: e.target.value })} placeholder="Phone number (optional)" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                <input required type="password" value={cafeForm.password} onChange={(e) => setCafeForm({ ...cafeForm, password: e.target.value })} placeholder="Password (8+ chars, upper/lowercase and number)" className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2" />
              </div>
            </div>
            <button disabled={!cafeOfficeIds.length} className="rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Create Cafe and Manager</button>
          </form>

          <section className="space-y-3">
            <div><h2 className="font-black text-primary">Cafe Manager Accounts</h2><p className="mt-1 text-sm text-subtle-text">View and manage manager accounts assigned to each cafe.</p></div>
            {cafes.map((cafe) => (
              <article key={cafe.id} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-primary">{cafe.name} <span className={`ml-2 text-xs ${cafe.isActive ? 'text-emerald-700' : 'text-slate-500'}`}>{cafe.isActive ? 'Active cafe' : 'Disabled cafe'}</span></h3>
                    <p className="text-xs text-subtle-text">{cafe.location || 'No location'} · Offices: {cafe.offices.map((office) => office.name).join(', ') || 'None assigned'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => editingCafeId === cafe.id ? setEditingCafeId(null) : beginCafeEdit(cafe)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">
                      <Pencil className="h-3 w-3" />{editingCafeId === cafe.id ? 'Cancel edit' : 'Edit cafe'}
                    </button>
                    <button type="button" onClick={() => deleteCafe(cafe)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700">
                      <Trash2 className="h-3 w-3" />Delete cafe
                    </button>
                  </div>
                </div>
                {editingCafeId === cafe.id && (
                  <form onSubmit={(event) => saveCafe(event, cafe.id)} className="mb-4 space-y-3 rounded-lg border border-slate-100 bg-slate-50 p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input required aria-label="Cafe name" value={cafeEditForm.name} onChange={(event) => setCafeEditForm({ ...cafeEditForm, name: event.target.value })} placeholder="Cafe name" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <input aria-label="Cafe location" value={cafeEditForm.location} onChange={(event) => setCafeEditForm({ ...cafeEditForm, location: event.target.value })} placeholder="Location" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    </div>
                    <fieldset className="space-y-2">
                      <legend className="text-sm font-bold text-primary">Assigned offices</legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {offices.map((office) => {
                          const assigned = cafeEditForm.officeIds.includes(office.id);
                          return (
                            <label key={office.id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${office.isActive || assigned ? 'border-slate-200' : 'border-slate-100 text-slate-400'}`}>
                              <input
                                type="checkbox"
                                checked={assigned}
                                disabled={!office.isActive && !assigned}
                                onChange={(event) => setCafeEditForm((current) => ({
                                  ...current,
                                  officeIds: event.target.checked
                                    ? [...current.officeIds, office.id]
                                    : current.officeIds.filter((id) => id !== office.id),
                                }))}
                              />
                              {office.name}{!office.isActive && ' (disabled)'}
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                    <div className="flex gap-2">
                      <button disabled={!cafeEditForm.officeIds.length} className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Save cafe</button>
                      <button type="button" onClick={() => setEditingCafeId(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold">Cancel</button>
                    </div>
                  </form>
                )}
                {cafe.managers.length === 0 && <p className="text-sm text-slate-500">No cafe-manager account assigned.</p>}
                <div className="space-y-3">
                  {cafe.managers.map((manager) => {
                    const editing = editingCafeManager?.id === manager.id;
                    return (
                      <div key={manager.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                        {editing ? (
                          <form onSubmit={saveCafeManager} className="space-y-3">
                            <p className="text-xs font-bold text-primary">Editing manager for {editingCafeManager.cafeName}</p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input required aria-label="Cafe manager ID" value={cafeManagerEditForm.employeeExternalId} onChange={(e) => setCafeManagerEditForm({ ...cafeManagerEditForm, employeeExternalId: e.target.value })} placeholder="Manager ID" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                              <input required aria-label="Cafe manager full name" value={cafeManagerEditForm.fullname} onChange={(e) => setCafeManagerEditForm({ ...cafeManagerEditForm, fullname: e.target.value })} placeholder="Full name" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                              <input type="email" aria-label="Cafe manager email" value={cafeManagerEditForm.email} onChange={(e) => setCafeManagerEditForm({ ...cafeManagerEditForm, email: e.target.value })} placeholder="Email (optional)" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                              <input aria-label="Cafe manager phone" value={cafeManagerEditForm.phoneNumber} onChange={(e) => setCafeManagerEditForm({ ...cafeManagerEditForm, phoneNumber: e.target.value })} placeholder="Phone (optional)" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                              <input type="password" aria-label="New cafe manager password" value={cafeManagerEditForm.password} onChange={(e) => setCafeManagerEditForm({ ...cafeManagerEditForm, password: e.target.value })} placeholder="New password (optional)" className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2" />
                            </div>
                            <div className="flex gap-2">
                              <button className="rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white">Save changes</button>
                              <button type="button" onClick={() => setEditingCafeManager(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">Cancel</button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-bold text-primary">{manager.fullName} <span className={`ml-1 text-xs ${manager.isActive ? 'text-emerald-700' : 'text-red-600'}`}>{manager.isActive ? 'Enabled' : 'Disabled'}</span></p>
                              <p className="text-xs text-slate-600">ID: {manager.employeeId} · {manager.email || manager.phoneNumber || 'No contact details'}</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button type="button" onClick={() => beginCafeManagerEdit(cafe, manager)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold"><Pencil className="h-3 w-3" />Edit</button>
                              <button type="button" onClick={() => toggleCafeManager(cafe, manager)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">{manager.isActive ? 'Disable' : 'Enable'}</button>
                              <button type="button" onClick={() => deleteCafeManagerAccount(cafe, manager)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700"><Trash2 className="h-3 w-3" />Delete</button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            ))}
            {cafes.length === 0 && <p className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-subtle-text">No cafes have been created yet.</p>}
          </section>
        </div>
      )}

      {section === 'profile' && (
        <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
          <form onSubmit={saveProfile} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="font-black text-primary">My Profile</h2>
            <input required value={profileForm.fullname} onChange={(e) => setProfileForm({ ...profileForm, fullname: e.target.value })} placeholder="Full name" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <input type="email" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} placeholder="Email" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <input value={profileForm.phoneNumber} onChange={(e) => setProfileForm({ ...profileForm, phoneNumber: e.target.value })} placeholder="Phone number" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <button className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white">Save profile</button>
          </form>
          <form onSubmit={changePassword} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="font-black text-primary">Change Password</h2>
            <input required type="password" value={passwordForm.oldPassword} onChange={(e) => setPasswordForm({ ...passwordForm, oldPassword: e.target.value })} placeholder="Current password" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <input required type="password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} placeholder="New password (8+ chars, upper/lowercase and number)" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <button className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white">Update password</button>
          </form>
        </div>
      )}

      {section === 'audit' && (
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-5"><h2 className="font-black text-primary">Audit Logs</h2><p className="mt-1 text-sm text-subtle-text">Recent account and administrative activity.</p></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Time</th><th className="p-3">Actor</th><th className="p-3">Action</th><th className="p-3">Entity</th><th className="p-3">Details</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{auditLogs.map((log) => (
                <tr key={log.id}><td className="whitespace-nowrap p-3">{log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}</td><td className="p-3">{log.users?.fullName ?? log.userId ?? 'System'}</td><td className="p-3 font-semibold">{log.action}</td><td className="p-3">{log.entityType ?? '—'}{log.entityId ? ` #${log.entityId}` : ''}</td><td className="max-w-sm p-3 text-slate-600">{log.description ?? '—'}</td></tr>
              ))}</tbody>
            </table>
            {auditLogs.length === 0 && <p className="p-6 text-center text-sm text-subtle-text">No audit activity found.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
