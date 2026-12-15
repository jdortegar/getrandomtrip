import { Column, Row, Section } from "@react-email/components";
import * as React from "react";
import { emailColors, emailFonts } from "./tokens";

interface EmailDetail {
  label: string;
  value: React.ReactNode;
}

interface EmailDetailListProps {
  items: EmailDetail[];
}

/**
 * Bordered key/value block. Each row stacks a Teal eyebrow label (left) above
 * a full-width, right-aligned Barlow 500 value, so long values (emails,
 * IDs) never squeeze into half a row on phones.
 */
export default function EmailDetailList({ items }: EmailDetailListProps) {
  return (
    <Section style={box}>
      {items.map(({ label, value }, index) => {
        // Borders on <tr> don't render in separate-border tables; draw on cells.
        const rule = index ? divider : undefined;
        return (
          <Row key={label}>
            <Column style={{ ...cell, ...rule }}>
              <div style={labelText}>{label}</div>
              <div className="rt-detail-value" style={valueText}>
                {value}
              </div>
            </Column>
          </Row>
        );
      })}
    </Section>
  );
}

const box: React.CSSProperties = {
  border: `1px solid ${emailColors.border}`,
  borderCollapse: "separate",
  borderRadius: "12px",
  margin: "0 0 28px",
};

const divider: React.CSSProperties = {
  borderTop: `1px solid ${emailColors.border}`,
};

const cell: React.CSSProperties = {
  padding: "14px 20px",
  textAlign: "left",
};

const labelText: React.CSSProperties = {
  color: emailColors.primary,
  fontFamily: emailFonts.body,
  fontSize: "11px",
  fontWeight: "600",
  letterSpacing: "0.18em",
  lineHeight: "1.4",
  margin: "0 0 4px",
  textTransform: "uppercase",
};

const valueText: React.CSSProperties = {
  color: emailColors.ink,
  textAlign: "right",
  fontFamily: emailFonts.body,
  fontSize: "16px",
  fontWeight: "500",
  lineHeight: "1.4",
  // A value longer than the card (a very long email) still wraps, never widens it.
  overflowWrap: "anywhere",
  wordBreak: "break-word",
};
