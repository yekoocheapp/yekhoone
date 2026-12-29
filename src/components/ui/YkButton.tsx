"use client";

import React from "react";
import Link from "next/link";

export type YkButtonVariant = "primary" | "secondary" | "trust" | "ghost" | "danger";
export type YkButtonSize = "xs" | "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<YkButtonVariant, string> = {
  primary: "yk-btn-gold font-black",
  secondary: "yk-btn-glass font-bold",
  trust: "yk-btn-trust font-bold",
  ghost: "yk-btn-ghost font-semibold",
  danger: "yk-btn-danger font-bold",
};

const SIZE_CLASSES: Record<YkButtonSize, string> = {
  xs: "h-7 px-2.5 text-[11px] rounded-lg gap-1",
  sm: "h-8 px-3 text-xs rounded-xl gap-1.5",
  md: "h-10 px-4 text-xs sm:text-sm rounded-xl gap-2",
  lg: "h-11 px-5 text-sm rounded-2xl gap-2",
};

const ICON_SIZE_CLASSES: Record<YkButtonSize, string> = {
  xs: "h-7 w-7 rounded-lg p-0",
  sm: "h-8 w-8 rounded-xl p-0",
  md: "h-10 w-10 rounded-xl p-0",
  lg: "h-11 w-11 rounded-2xl p-0",
};

interface YkButtonBaseProps {
  variant?: YkButtonVariant;
  size?: YkButtonSize;
  iconOnly?: boolean;
  className?: string;
  children: React.ReactNode;
  title?: string;
  "aria-label"?: string;
}

type YkButtonAsButton = YkButtonBaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof YkButtonBaseProps> & {
    href?: undefined;
  };

type YkButtonAsLink = YkButtonBaseProps & {
  href: string;
  target?: string;
  rel?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
};

export type YkButtonProps = YkButtonAsButton | YkButtonAsLink;

export default function YkButton({
  variant = "secondary",
  size = "md",
  iconOnly = false,
  className = "",
  children,
  ...rest
}: YkButtonProps) {
  const classes = [
    "inline-flex items-center justify-center whitespace-nowrap select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--yk-gold)]/60",
    VARIANT_CLASSES[variant],
    iconOnly ? ICON_SIZE_CLASSES[size] : SIZE_CLASSES[size],
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if ("href" in rest && rest.href) {
    const { href, target, rel, title, onClick, ...anchorRest } = rest;
    return (
      <Link
        href={href}
        target={target}
        rel={rel}
        title={title}
        aria-label={anchorRest["aria-label"]}
        onClick={onClick}
        className={classes}
      >
        {children}
      </Link>
    );
  }

  const buttonProps = rest as Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    keyof YkButtonBaseProps
  >;

  return (
    <button
      type={buttonProps.type ?? "button"}
      className={classes}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
