import { Suspense } from "react";
import type { Metadata } from "next";

import {
  Building2,
  Users,
  UserPlus,
  Wallet,
  ShieldCheck,
} from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";

import {
  getWorkspaceSettings,
} from "@/features/administration/queries";

import {
  updateOrganization,
  updatePaymentSettings,
  inviteMember,
  manageMember,
  revokeInvitation,
} from "@/features/administration/actions";

import {
  AdminForm,
} from "@/features/administration/components/admin-form";

import {
  CURRENCIES,
  CURRENCY_LABELS,
} from "@/features/organizations/types";

export const metadata: Metadata = {
  title: "Workspace settings",
};

async function SettingsContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { organization } =
    await getWorkspaceSettings(slug);

  const paymentConfigured =
    Boolean(organization.paystackSubaccountCode);

  const paymentsAvailable =
    paymentConfigured &&
    organization.onlinePaymentsEnabled;

  return (
    <div className="settings-page">
      <PageHeader
        title="Workspace settings."
        description="Manage your business preferences and team."
      />

      <section className="settings-card">
        <header className="settings-card__header">
          <Building2 size={24} aria-hidden="true" />

          <div>
            <h2>General information</h2>
            <p>Update your workspace preferences.</p>
          </div>
        </header>

        <AdminForm
          key={`organization:${organization.version}`}
          action={updateOrganization.bind(null, slug)}
          submitLabel="Save changes"
        >
          <input
            type="hidden"
            name="version"
            value={organization.version}
          />

          <div className="form-section__grid">
            <div className="form-field">
              <label
                htmlFor="settings-name"
                className="form-field__label"
              >
                Business name
              </label>

              <input
                id="settings-name"
                name="name"
                defaultValue={organization.name}
                className="form-field__input"
                minLength={2}
                maxLength={80}
                required
              />
            </div>

            <div className="form-field">
              <label
                htmlFor="settings-currency"
                className="form-field__label"
              >
                Default currency
              </label>

              <select
                id="settings-currency"
                name="defaultCurrency"
                defaultValue={organization.defaultCurrency}
                className="form-field__select"
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code} — {CURRENCY_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label
                htmlFor="settings-slug"
                className="form-field__label"
              >
                Workspace URL
              </label>

              <input
                id="settings-slug"
                value={`/dashboard/${organization.slug}`}
                readOnly
                className="form-field__input"
              />
            </div>
          </div>
        </AdminForm>
      </section>

      <section className="settings-card">
        <header className="settings-card__header">
          <UserPlus size={24} aria-hidden="true" />

          <div>
            <h2>Invite a team member</h2>

            <p>
              Generate an invitation and assign a role.
            </p>
          </div>
        </header>

        <AdminForm
          action={inviteMember.bind(null, slug)}
          submitLabel="Generate invitation"
        >
          <div className="form-section__grid">
            <div className="form-field">
              <label
                htmlFor="invite-email"
                className="form-field__label"
              >
                Email address
              </label>

              <input
                id="invite-email"
                name="email"
                type="email"
                maxLength={254}
                placeholder="name@company.com"
                className="form-field__input"
                required
              />
            </div>

            <div className="form-field">
              <label
                htmlFor="invite-role"
                className="form-field__label"
              >
                Role
              </label>

              <select
                id="invite-role"
                name="role"
                defaultValue="VIEWER"
                className="form-field__select"
              >
                <option value="ACCOUNTANT">
                  Accountant
                </option>

                <option value="VIEWER">
                  Viewer
                </option>
              </select>
            </div>
          </div>

          <p className="form-field__hint">
            Accountants manage billing. Viewers have
            read-only access. Generating another invite
            for the same email replaces the old link.
          </p>
        </AdminForm>

        {organization.invitations.length > 0 && (
          <div className="pending-invitations">
            <h3 className="pending-invitations__title">
              Pending invitations
            </h3>

            {organization.invitations.map((invitation) => (
              <article
                key={invitation.id}
                className="invitation-item"
              >
                <div className="invitation-item__details">
                  <strong>{invitation.email}</strong>

                  <span>{invitation.role.toLowerCase()}</span>

                  <span className="invitation-item__expiry">
                    {invitation.expiresAt <= new Date()
                      ? "Expired"
                      : `Expires ${new Intl.DateTimeFormat("en-GB", {
                          dateStyle: "medium",
                          timeZone: "UTC",
                        }).format(invitation.expiresAt)}`}
                  </span>
                </div>

                <AdminForm
                  action={revokeInvitation.bind(null, slug)}
                  submitLabel="Revoke"
                  variant="secondary"
                >
                  <input
                    type="hidden"
                    name="invitationId"
                    value={invitation.id}
                  />
                </AdminForm>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="settings-card">
        <header className="settings-card__header">
          <Users size={24} aria-hidden="true" />

          <div>
            <h2>Team members</h2>

            <p>
              {organization.memberships.length} workspace member(s)
            </p>
          </div>
        </header>

        <div className="team-members">
          {organization.memberships.map((membership) => {
            const name =
              [
                membership.user.firstName,
                membership.user.lastName,
              ]
                .filter(Boolean)
                .join(" ") || membership.user.email;

            return (
              <article
                key={membership.id}
                className="team-member"
              >
                <div className="team-member__avatar">
                  {name.charAt(0).toUpperCase()}
                </div>

                <div className="team-member__identity">
                  <strong>{name}</strong>
                  <span>{membership.user.email}</span>

                  <span className="team-member__role">
                    {membership.role.toLowerCase()}
                  </span>
                </div>

                {membership.role === "OWNER" ? (
                  <span className="team-member__protected">
                    <ShieldCheck size={17} aria-hidden="true" />
                    Owner
                  </span>
                ) : (
                  <AdminForm
                    key={`${membership.id}:${membership.version}`}
                    action={manageMember.bind(null, slug)}
                    submitLabel="Apply"
                    variant="secondary"
                    className="team-member__form"
                  >
                    <input
                      type="hidden"
                      name="membershipId"
                      value={membership.id}
                    />

                    <input
                      type="hidden"
                      name="version"
                      value={membership.version}
                    />

                    <select
                      name="operation"
                      defaultValue={membership.role}
                      aria-label={`Manage ${name}'s role`}
                      className="form-field__select"
                    >
                      <option value="ACCOUNTANT">
                        Accountant
                      </option>

                      <option value="VIEWER">
                        Viewer
                      </option>

                      <option value="REMOVE">
                        Remove access
                      </option>
                    </select>
                  </AdminForm>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="settings-card">
        <header className="settings-card__header">
          <Wallet size={24} aria-hidden="true" />

          <div>
            <h2>Payment settings</h2>
            <p>Manage customer payment availability.</p>
          </div>
        </header>

        <div className="payment-configuration">
          <dl className="payment-configuration__details">
            <div>
              <dt>Payment provider</dt>
              <dd>Paystack</dd>
            </div>

            <div>
              <dt>Environment</dt>
              <dd>Test mode</dd>
            </div>

            <div>
              <dt>Settlement account</dt>
              <dd>
                {paymentConfigured
                  ? "Configured"
                  : "Not configured"}
              </dd>
            </div>

            <div>
              <dt>Online payments</dt>
              <dd>
                {paymentsAvailable
                  ? "Available"
                  : "Unavailable"}
              </dd>
            </div>
          </dl>
        </div>

        <AdminForm
          key={`payments:${organization.version}`}
          action={updatePaymentSettings.bind(null, slug)}
          submitLabel="Save payment settings"
        >
          <input
            type="hidden"
            name="version"
            value={organization.version}
          />

          <div className="form-field">
            <label
              htmlFor="payment-mode"
              className="form-field__label"
            >
              Online payment access
            </label>

            <select
              id="payment-mode"
              name="mode"
              className="form-field__select"
              defaultValue={
                organization.onlinePaymentsEnabled
                  ? "enabled"
                  : "disabled"
              }
            >
              <option
                value="enabled"
                disabled={!paymentConfigured}
              >
                Enabled
              </option>

              <option value="disabled">Disabled</option>
            </select>
          </div>
        </AdminForm>

        <p className="settings-card__notice">
          Settlement account configuration requires
          platform verification. Disabling online payments
          does not cancel existing payment attempts.
        </p>
      </section>
    </div>
  );
}

export default function SettingsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="page-loading" role="status">
          Loading workspace settings...
        </div>
      }
    >
      <SettingsContent params={params} />
    </Suspense>
  );
}