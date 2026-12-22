"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { UserAddress } from "../../../services/authService";

interface AddressDropdownProps {
  addresses: UserAddress[];
  selectedAddress: UserAddress | null;
  onSelect: (addr: UserAddress) => void;
}

export default function AddressDropdown({
  addresses,
  selectedAddress,
  onSelect,
}: AddressDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [open]);

  if (addresses.length === 0) {
    return (
      <div className="rounded-stitch-md border border-dashed border-sage-border bg-light-surface p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
        <span className="material-symbols-outlined text-[24px] text-light-on-surface-variant" aria-hidden="true">
          location_on
        </span>
        <p className="font-stitch-title text-title-sm text-light-on-surface">
          Belum ada alamat tersimpan
        </p>
        <p className="font-stitch-body text-body-sm text-light-on-surface-variant">
          Tambahkan alamat di halaman profil untuk pengiriman.
        </p>
        <Link
          href="/profile"
          className="mt-2 inline-flex items-center gap-1 rounded-full bg-stitch-primary px-gutter-lg py-2 font-stitch-label text-label-md text-stitch-on-primary hover:bg-primary-hover transition-colors duration-state-change ease-state-change"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            add
          </span>
          Tambah Alamat
        </Link>
      </div>
    );
  }

  const current = selectedAddress || addresses[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-gutter-md rounded-stitch-md border border-light-outline-variant bg-light-surface p-gutter-md text-left hover:border-stitch-primary transition-colors duration-state-change ease-state-change"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stitch-secondary-container border border-sage-border text-stitch-primary">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            location_on
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-gutter-xs flex-wrap">
            <span className="font-stitch-title text-title-sm text-light-on-surface">
              {current.label || current.recipientName}
            </span>
            {current.isDefaultShipping && (
              <span className="inline-flex items-center rounded-full bg-stitch-secondary-container border border-sage-border px-2 py-0.5 font-stitch-label text-label-sm text-stitch-on-secondary-container">
                Utama
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate font-stitch-body text-body-sm text-light-on-surface-variant">
            {current.address}, {current.city}
          </p>
        </div>
        <span
          className={`material-symbols-outlined text-[20px] text-light-on-surface-variant shrink-0 transition-transform duration-state-change ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        >
          expand_more
        </span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-2 rounded-stitch-md border border-light-outline-variant bg-light-surface-card p-gutter-sm shadow-[0_12px_32px_rgba(30,36,33,0.12)]">
          <p className="px-gutter-sm py-1.5 font-stitch-label text-label-sm uppercase text-light-on-surface-variant">
            Pilih alamat pengiriman
          </p>

          <div className="flex flex-col gap-1 max-h-64 overflow-y-auto">
            {addresses.map((addr) => {
              const isSelected = addr.addressId === current.addressId;
              return (
                <button
                  key={addr.addressId}
                  type="button"
                  onClick={() => {
                    onSelect(addr);
                    setOpen(false);
                  }}
                  className={`flex items-start gap-gutter-sm rounded-stitch p-gutter-sm text-left transition-colors duration-state-change ease-state-change ${
                    isSelected
                      ? "bg-stitch-secondary-container border border-sage-border"
                      : "hover:bg-light-surface border border-transparent"
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[18px] mt-0.5 shrink-0 text-stitch-primary"
                    style={{ fontVariationSettings: isSelected ? "'FILL' 1" : "'FILL' 0" }}
                    aria-hidden="true"
                  >
                    {isSelected ? "radio_button_checked" : "radio_button_unchecked"}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-gutter-xs flex-wrap">
                      <span className="font-stitch-title text-title-sm text-light-on-surface">
                        {addr.label || addr.recipientName}
                      </span>
                      {addr.isDefaultShipping && (
                        <span className="inline-flex items-center rounded-full bg-light-surface-card border border-sage-border px-2 py-0.5 font-stitch-label text-label-sm text-stitch-on-secondary-container">
                          Utama
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-stitch-body text-body-sm font-medium text-light-on-surface">
                      {addr.recipientName} • {addr.recipientPhoneNumber}
                    </p>
                    <p className="mt-0.5 font-stitch-body text-body-sm text-light-on-surface-variant leading-snug">
                      {addr.address}, {addr.city}, {addr.province} {addr.postalCode}
                    </p>
                    {addr.notes && (
                      <p className="mt-1 font-stitch-body text-body-sm italic text-light-on-surface-variant">
                        Catatan: {addr.notes}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="my-1.5 h-px bg-light-outline-variant" />

          <Link
            href="/profile"
            className="flex w-full items-center gap-1.5 rounded-stitch px-gutter-sm py-2 font-stitch-label text-label-md text-stitch-primary hover:bg-stitch-secondary-container transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            Kelola / Tambah Alamat di Profil
          </Link>
        </div>
      )}
    </div>
  );
}
