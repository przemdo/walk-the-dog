"use client";

import { type FormEvent, useState, useTransition } from "react";

import { renameFamilyAction } from "@/app/actions";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";

/** The family's name as a heading; parents can rename it in place. */
export function FamilyName({
  id,
  name,
  canRename,
}: {
  /** The heading's id, which labels the family section. */
  id: string;
  name: string;
  canRename: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function open() {
    setError(undefined);
    setEditing(true);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newName = String(new FormData(event.currentTarget).get("name") ?? "");
    startTransition(async () => {
      const result = await renameFamilyAction(newName);
      setError(result.error);
      if (!result.error) setEditing(false);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {/* While editing, the field replaces the name; the heading stays for
          screen readers, since it labels the section. */}
      <div
        className={
          editing ? "sr-only" : "flex items-center justify-between gap-3"
        }
      >
        <h2 id={id} className="min-w-0 text-lg font-semibold wrap-anywhere">
          {name}
        </h2>
        {canRename && !editing && (
          <Button variant="outline" onClick={open}>
            Rename
          </Button>
        )}
      </div>
      {editing && (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-3">
          <FormField
            id="new-family-name"
            name="name"
            label="Family name"
            defaultValue={name}
            maxLength={50}
            autoComplete="off"
            autoFocus
            error={error}
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
