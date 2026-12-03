"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { getPackageCreatedDate } from "@/lib/package-created-date";

interface HomePackageHeaderProps {
  name: string;
  location: string;
  createdAt?: string;
  removeAction: ReactNode;
  status: ReactNode;
}

export function HomePackageHeader({ name, location, createdAt, removeAction, status }: HomePackageHeaderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const date = getPackageCreatedDate(createdAt);
  const hasDate = Boolean(date);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !hasDate) return;
    const identity = root.querySelector<HTMLElement>(".package-identity")!;
    const nameElement = root.querySelector<HTMLElement>(".package-name")!;
    const locationElement = root.querySelector<HTMLElement>(".package-meta")!;
    const actions = root.querySelector<HTMLElement>(".package-status-actions")!;
    const badge = root.querySelector<HTMLElement>(".package-status-slot")!;
    const dateElement = root.querySelector<HTMLElement>(".package-created-date")!;
    let active = true;

    const align = () => {
      if (!active) return;
      const origin = actions.getBoundingClientRect().top;
      const nameBox = nameElement.getBoundingClientRect();
      const locationBox = locationElement.getBoundingClientRect();
      const nameCenter = nameBox.top + nameBox.height / 2 - origin;
      const dateHeight = dateElement.getBoundingClientRect().height;
      const badgeHeight = badge.getBoundingClientRect().height;
      // Follow the location row, but preserve breathing room for single-line names.
      const dateCenter = Math.max(
        locationBox.top + locationBox.height / 2 - origin,
        nameCenter + badgeHeight / 2 + 6 + dateHeight / 2,
      );
      actions.style.setProperty("--package-name-center", `${nameCenter}px`);
      actions.style.setProperty("--package-date-center", `${dateCenter}px`);
      root.style.setProperty("--package-date-bottom", `${dateCenter + dateHeight / 2}px`);
    };

    align();
    const observer = new ResizeObserver(align);
    [identity, badge, dateElement].forEach(element => observer.observe(element));
    void document.fonts.ready.then(align);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [hasDate, name, location]);

  return (
    <div className={`package-top${hasDate ? " package-top-with-date" : ""}`} ref={rootRef}>
      <div className="package-identity">
        <div className="package-name">{name}</div>
        <div className="package-meta">{location}</div>
      </div>
      <div className="package-status-actions">
        <span className="package-remove-slot">{removeAction}</span>
        {date ? (
          <div className="package-status-date">
            {status}
            <time
              className="package-created-date"
              dateTime={date.dateTime}
              dir="ltr"
              title={`נוספה ב־${date.fullDate}`}
            >
              {date.label}
            </time>
          </div>
        ) : status}
      </div>
    </div>
  );
}
