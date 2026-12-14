import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import CrudPage from '../components/CrudPage';
import { Card, Toggle, useToast } from '../lib/ui';
import { useDB } from '../lib/store';
import { MODULES, ROLES } from '../lib/permissions';

export default function Users() {
  const { db, setKey } = useDB();
  const toast = useToast();

  const fields = [
    { name: 'name', label: 'Full name', type: 'text', required: true },
    { name: 'email', label: 'Login email', type: 'email', required: true, help: 'Logins are created and passwords set by the admin (see README “Going live”). Changing this here does not change the login.', validate: (v, f, d) => (d.users.some((u) => u.email.toLowerCase() === v.toLowerCase() && u.id !== f.id) ? 'This email is already in use' : '') },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'role', label: 'Role', type: 'select', required: true, options: ROLES },
    { name: 'active', label: 'Status', type: 'toggle', onLabel: 'Active', offLabel: 'Disabled' },
  ];

  const setPerm = (role, key, on) => {
    const cur = db.permissions[role] || [];
    const next = { ...db.permissions, [role]: on ? [...new Set([...cur, key])] : cur.filter((k) => k !== key) };
    setKey('permissions', next);
  };

  return (
    <div className="page">
      <CrudPage
        title="Users & roles" subtitle="Team members and what they can access." icon={ShieldCheck} coll="users" itemName="user" newLabel="Add user"
        fields={fields} defaults={{ role: 'Staff', active: true }}
        deleteGuard={() => 'Users are never deleted, to keep their past work. Switch their Status to Disabled instead.'}
        canAdd={false}
        emptyText="No team members yet. Run the setup script (README “Going live”) to create the logins."
        searchKeys={['name', 'email', 'role']}
        filters={[{ key: 'role', label: 'Role', options: ROLES }]}
        columns={[
          { key: 'name', label: 'Name', render: (r) => <strong>{r.name}</strong>, sub: (r) => r.email },
          { key: 'phone', label: 'Phone' },
          { key: 'role', label: 'Role', type: 'badge' },
          { key: 'active', label: 'Active', type: 'toggle' },
        ]}
      />

      <Card title="Permissions by role" subtitle="Admin always has full access." className="mt">
        <div className="table-wrap">
          <table className="table sm perm-table">
            <thead><tr><th>Module</th>{ROLES.filter((r) => r !== 'Admin').map((r) => <th key={r}>{r}</th>)}</tr></thead>
            <tbody>
              {MODULES.map((m) => (
                <tr key={m.key}>
                  <td>{m.label}</td>
                  {ROLES.filter((r) => r !== 'Admin').map((r) => (
                    <td key={r}><Toggle checked={(db.permissions[r] || []).includes(m.key)} onChange={(v) => { setPerm(r, m.key, v); toast.success(`${r} ${v ? 'can now access' : 'no longer has access to'} ${m.label}.`); }} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
