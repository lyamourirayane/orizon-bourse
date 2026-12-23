"use client";

import * as React from "react";
import { ErrorMessage } from "@/components/layout/messages";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  React.useEffect(() => console.error(error), [error]);
  return <ErrorMessage retry={reset} />;
}
