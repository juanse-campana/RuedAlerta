"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ContentState } from "@/components/ui/content-state";
import { ResponsiveCollection } from "@/components/ui/responsive-collection";
import styles from "./contact-collection.module.css";

/** Contact fields needed for the list; national ID is intentionally excluded. */
export interface ContactSummary {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface ContactCollectionEmptyState {
  title: string;
  description: ReactNode;
  action?: ReactNode;
}

export interface ContactCollectionProps {
  /** Caller-supplied contacts that are already authorized for the current view. */
  contacts: readonly ContactSummary[];
  /** Empty-state copy and any safe follow-up action remain caller-owned. */
  emptyState: ContactCollectionEmptyState;
  /** Accessible name for this view and its contact list. */
  label: string;
  onAddContact?: () => void;
  onEditContact?: (contact: ContactSummary) => void;
}

interface ContactCardProps {
  contact: ContactSummary;
  onEditContact?: (contact: ContactSummary) => void;
}

function ContactCard({ contact, onEditContact }: ContactCardProps) {
  const fullName = `${contact.firstName} ${contact.lastName}`.trim();

  return (
    <article className={styles.card}>
      <h3 className={styles.contactName}>{fullName}</h3>
      <dl className={styles.details}>
        <div className={styles.detail}>
          <dt className={styles.detailLabel}>Correo electrónico</dt>
          <dd className={styles.detailValue}>{contact.email}</dd>
        </div>
        <div className={styles.detail}>
          <dt className={styles.detailLabel}>Teléfono</dt>
          <dd className={styles.detailValue}>{contact.phone}</dd>
        </div>
      </dl>
      {onEditContact ? (
        <div className={styles.actions}>
          <Button
            aria-label={`Editar contacto ${fullName}`}
            onClick={() => onEditContact(contact)}
            type="button"
            variant="secondary"
          >
            Editar
          </Button>
        </div>
      ) : null}
    </article>
  );
}

/** Presents caller-provided contact summaries without fetching or granting access. */
export function ContactCollection({
  contacts,
  emptyState,
  label,
  onAddContact,
  onEditContact,
}: ContactCollectionProps) {
  return (
    <section className={styles.collection}>
      <div className={styles.header}>
        <h2 className={styles.heading}>{label}</h2>
        {onAddContact ? (
          <Button onClick={onAddContact} type="button">
            Agregar contacto
          </Button>
        ) : null}
      </div>

      {contacts.length === 0 ? (
        <ContentState
          action={emptyState.action}
          className={styles.emptyState}
          description={emptyState.description}
          title={emptyState.title}
        />
      ) : (
        <ResponsiveCollection
          getItemKey={(contact) => contact.id}
          items={contacts}
          label={label}
          presentation="grid"
          renderItem={(contact) => (
            <ContactCard contact={contact} onEditContact={onEditContact} />
          )}
        />
      )}
    </section>
  );
}
