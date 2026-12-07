"use client";

import { startTransition, useActionState, type SubmitEvent } from "react";
import { registerAction } from "../actions";
import { idleState } from "@/lib/action-state";
import { FormField } from "@/components/ui/form-field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(
    registerAction,
    idleState,
  );
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {state.status === "error" && !state.fieldErrors && (
        <Alert type="error">{state.message}</Alert>
      )}

      {/* ชื่อ-นามสกุลวางคู่กันบนจอใหญ่ บนมือถือเรียงลงมา */}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="ชื่อ"
          name="firstName"
          autoComplete="given-name"
          error={errors.firstName}
          required
        />
        <FormField
          label="นามสกุล"
          name="lastName"
          autoComplete="family-name"
          error={errors.lastName}
          required
        />
      </div>

      <FormField
        label="อีเมล"
        name="email"
        type="email"
        autoComplete="email"
        error={errors.email}
        required
      />
      <FormField
        label="รหัสผ่าน"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        maxLength={72}
        error={errors.password}
        required
      />
      <FormField
        label="ยืนยันรหัสผ่าน"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword}
        required
      />

      <Button
        type="submit"
        className="w-full"
        isLoading={isPending}
        loadingText="กำลังสมัครสมาชิก..."
      >
        สมัครสมาชิก
      </Button>
    </form>
  );
}
