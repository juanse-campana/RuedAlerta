import type { ReactNode } from "react";

export default function Template({ children }: { children: ReactNode }) {
  return <div className="view-enter">{children}</div>;
}
