"use client";

import { ContentState } from "@/components/ui/content-state";
import type { ContactSummary } from "@/features/contacts/components/contact-collection";
import styles from "./contact-assignment.module.css";

interface ContactAssignmentBaseProps {
  /** Contacts supplied for this view; only their names are rendered. */
  contacts: readonly ContactSummary[];
  /** Caller-provided label identifying the target node. */
  nodeLabel: string;
  /** Selection remains controlled by the caller in both modes. */
  selectedContactIds: readonly string[];
}

export type ContactAssignmentProps = ContactAssignmentBaseProps &
  (
    | {
        mode: "editable";
        /** Returns the proposed caller-owned selection; this component does not persist it. */
        onSelectedContactIdsChange: (selectedContactIds: readonly string[]) => void;
      }
    | {
        mode: "read-only";
        onSelectedContactIdsChange?: never;
      }
  );

/** Presents caller-controlled contact assignment without syncing or granting access. */
export function ContactAssignment(props: ContactAssignmentProps) {
  const selectedContactIds = new Set(props.selectedContactIds);
  const selectedAvailableCount = props.contacts.reduce(
    (count, contact) => count + (selectedContactIds.has(contact.id) ? 1 : 0),
    0,
  );

  function toggleContact(contactId: string) {
    if (props.mode !== "editable") return;

    const nextSelectedContactIds = selectedContactIds.has(contactId)
      ? props.selectedContactIds.filter((selectedId) => selectedId !== contactId)
      : [...props.selectedContactIds, contactId];

    props.onSelectedContactIdsChange(nextSelectedContactIds);
  }

  return (
    <section className={styles.assignment}>
      <h2 className={styles.heading}>Asignación de contactos</h2>
      <p className={styles.node}>
        <span className={styles.nodeLabel}>Nodo</span>
        <span className={styles.nodeValue}>{props.nodeLabel}</span>
      </p>

      <ul aria-label="Contactos disponibles" className={styles.contacts}>
        {props.contacts.length === 0 ? (
          <li className={styles.emptyContacts}>No hay contactos disponibles.</li>
        ) : (
          props.contacts.map((contact) => {
            const isSelected = selectedContactIds.has(contact.id);
            const fullName = `${contact.firstName} ${contact.lastName}`.trim();

            return (
              <li className={styles.contact} key={contact.id}>
                {props.mode === "editable" ? (
                  <label className={styles.choice}>
                    <input
                      checked={isSelected}
                      className={styles.checkbox}
                      onChange={() => toggleContact(contact.id)}
                      type="checkbox"
                    />
                    <span className={styles.name}>{fullName}</span>
                  </label>
                ) : (
                  <div className={styles.readOnlyChoice}>
                    <span className={styles.name}>{fullName}</span>
                    <span className={styles.selectionState}>
                      {isSelected ? "Seleccionado" : "No seleccionado"}
                    </span>
                  </div>
                )}
              </li>
            );
          })
        )}
      </ul>

      {selectedAvailableCount === 0 ? (
        <ContentState
          className={styles.warning}
          description="No hay contactos seleccionados para este nodo. Esta vista muestra la asignación, no el envío ni la entrega de avisos."
          role="status"
          title="Sin destinatarios seleccionados"
          titleElement="h3"
          tone="warning"
        />
      ) : null}
    </section>
  );
}
