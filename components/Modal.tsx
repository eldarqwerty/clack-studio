"use client";
import { useEffect, useRef, ReactNode } from "react";
import { X } from "lucide-react";
export function Modal({
  children,
  title,
  close,
  wide = false,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      className={wide ? "wide" : ""}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modalInner">
        <div className="flex items-center justify-between gap-3">
          <h3>{title}</h3>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
