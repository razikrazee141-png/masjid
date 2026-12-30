-- =============================================================================
-- NextGen Masjid Management Platform
-- Migration 000002: Seed System Roles, Permissions & Subscription Plans
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Default Subscription Plans
-- -----------------------------------------------------------------------------
insert into public.subscription_plans (code, name, description, monthly_price_inr, annual_price_inr, max_households, max_committee_members, features)
values
  (
    'free_trial',
    '30-Day Free Trial',
    'Full access to core Masjid management features for 30 days.',
    0,
    0,
    200,
    15,
    '{"mobile_app": true, "digital_id": true, "reports": true, "ai_assistant": false, "whatsapp": false}'::jsonb
  ),
  (
    'community',
    'Community Plan',
    'Designed for growing Masjids and Jamaats with full finance and welfare modules.',
    999,
    9990,
    1000,
    40,
    '{"mobile_app": true, "digital_id": true, "reports": true, "ai_assistant": true, "whatsapp": true}'::jsonb
  ),
  (
    'enterprise',
    'Enterprise Plan',
    'Unlimited households, custom roles, priority support, and advanced analytics.',
    2499,
    24990,
    null,
    null,
    '{"mobile_app": true, "digital_id": true, "reports": true, "ai_assistant": true, "whatsapp": true, "custom_roles": true}'::jsonb
  )
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Granular Permissions Catalog
-- -----------------------------------------------------------------------------
insert into public.permissions (code, category, description)
values
  ('records.view', 'core', 'View standard Masjid records'),
  ('records.create', 'core', 'Add new records'),
  ('records.edit', 'core', 'Edit existing records'),
  ('records.delete', 'core', 'Delete records'),
  ('requests.approve', 'workflow', 'Approve welfare, scholarship, and community requests'),
  ('reports.generate', 'reports', 'Generate and export PDF/Excel reports'),
  ('finance.access', 'finance', 'View and manage donations, contributions, expenses, and salaries'),
  ('users.manage', 'admin', 'Invite committee members and manage roles and permissions'),
  ('announcements.manage', 'communication', 'Create and publish announcements and alerts'),
  ('committee.manage', 'committee', 'Manage committee meetings, minutes, resolutions, and tasks'),
  ('households.manage', 'jamaat', 'Register and manage Jamaat households and family members'),
  ('education.manage', 'education', 'Manage students and scholarship records'),
  ('welfare.view_sensitive', 'welfare', 'Access sensitive beneficiary and welfare assistance records'),
  ('prayer.manage', 'activities', 'Manage daily prayer timings, Jumuah, Ramadan, and Eid schedules'),
  ('masjid.settings', 'admin', 'Update Masjid profile, language, and configuration')
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Canonical System Roles
-- -----------------------------------------------------------------------------
insert into public.roles (code, name, description, masjid_id, is_system)
values
  ('masjid_super_admin', 'Masjid Super Admin', 'Complete control of their Masjid tenant.', null, true),
  ('president', 'Masjid President / Mutawalli', 'Overall Masjid management and approvals.', null, true),
  ('secretary', 'Secretary', 'Administration, committee records, and household registry.', null, true),
  ('treasurer', 'Treasurer', 'Accounts, donations, contributions, expenses, and salaries.', null, true),
  ('imam', 'Imam', 'Prayer schedules, Jumuah, Ramadan, Eid, and religious programs.', null, true),
  ('education_coordinator', 'Education Coordinator', 'Students, academic records, and scholarships.', null, true),
  ('welfare_coordinator', 'Welfare Coordinator', 'Charity, assistance requests, and beneficiary records.', null, true),
  ('committee_member', 'Committee Member', 'Assigned responsibilities and tasks.', null, true),
  ('jamaat_member', 'Jamaat Member', 'Own family profile, receipts, and public Masjid updates.', null, true)
on conflict (masjid_id, code) do nothing;

-- -----------------------------------------------------------------------------
-- Default Role -> Permission Mappings
-- -----------------------------------------------------------------------------
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on true
where r.is_system = true
  and (
    (r.code = 'masjid_super_admin')
    or (r.code = 'president' and p.code in (
      'records.view', 'records.create', 'records.edit', 'requests.approve',
      'reports.generate', 'finance.access', 'users.manage', 'announcements.manage',
      'committee.manage', 'households.manage', 'education.manage',
      'welfare.view_sensitive', 'prayer.manage', 'masjid.settings'
    ))
    or (r.code = 'secretary' and p.code in (
      'records.view', 'records.create', 'records.edit', 'reports.generate',
      'announcements.manage', 'committee.manage', 'households.manage', 'prayer.manage'
    ))
    or (r.code = 'treasurer' and p.code in (
      'records.view', 'records.create', 'records.edit', 'reports.generate', 'finance.access'
    ))
    or (r.code = 'imam' and p.code in (
      'records.view', 'announcements.manage', 'prayer.manage'
    ))
    or (r.code = 'education_coordinator' and p.code in (
      'records.view', 'records.create', 'records.edit', 'reports.generate', 'education.manage'
    ))
    or (r.code = 'welfare_coordinator' and p.code in (
      'records.view', 'records.create', 'records.edit', 'reports.generate',
      'welfare.view_sensitive', 'requests.approve'
    ))
    or (r.code = 'committee_member' and p.code in (
      'records.view'
    ))
    or (r.code = 'jamaat_member' and p.code in (
      'records.view'
    ))
  )
on conflict (role_id, permission_id) do nothing;
