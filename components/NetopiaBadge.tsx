/**
 * NETOPIA Payments trust badge.
 *
 * Netopia's embed snippet (mny.ro/npId.js?p=165448) only draws itself on DOMContentLoaded,
 * which has already fired by the time a React app can insert it, and it supports a single
 * badge per page. It renders nothing more than the official logo below (np-<black|white>-<0|1>.svg)
 * linked to netopia-payments.com, so we render that same asset directly and swap the
 * black/white variant with the colour scheme.
 */
interface NetopiaBadgeProps {
  version?: "orizontal" | "vertical";
  className?: string;
}

export function NetopiaBadge({ version = "orizontal", className }: NetopiaBadgeProps) {
  const v = version === "vertical" ? 1 : 0;
  const size = version === "vertical" ? { width: 150, height: 100 } : { width: 250, height: 50 };
  return (
    <a
      href="https://netopia-payments.com/"
      target="_blank"
      rel="noopener noreferrer"
      title="NETOPIA Payments"
      className={className}
      style={{ display: "inline-block", maxWidth: size.width, maxHeight: size.height }}
    >
      <picture>
        <source srcSet={`https://mny.ro/np-white-${v}.svg`} media="(prefers-color-scheme: dark)" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`https://mny.ro/np-black-${v}.svg`}
          alt="NETOPIA Payments"
          width={size.width}
          height={size.height}
          loading="lazy"
          style={{ width: "100%", height: "auto", maxHeight: size.height }}
        />
      </picture>
    </a>
  );
}
