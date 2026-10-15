"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { COMPANY } from "@/lib/shop";

export function ContactForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("Cerere ofertă");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  return (
    <form
      className="mt-6 grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || !message.trim()) {
          setError("Completează numele și mesajul.");
          return;
        }
        setError("");
        const body = `${message.trim()}\n\n${name.trim()}${phone.trim() ? `\nTelefon: ${phone.trim()}` : ""}`;
        window.location.href = `mailto:${COMPANY.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="c-name" className="text-sm font-medium">
          Nume sau cabinet
        </label>
        <input id="c-name" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="c-phone" className="text-sm font-medium">
          Telefon <span className="font-normal text-muted-foreground">(opțional)</span>
        </label>
        <input id="c-phone" type="tel" className="field" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <label htmlFor="c-subject" className="text-sm font-medium">
          Subiect
        </label>
        <select id="c-subject" className="field" value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option>Cerere ofertă</option>
          <option>Întrebare despre un produs</option>
          <option>Status comandă</option>
          <option>Retur</option>
          <option>Altceva</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <label htmlFor="c-msg" className="text-sm font-medium">
          Mesaj
        </label>
        <textarea
          id="c-msg"
          className="field min-h-36"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Codurile produselor și cantitățile, sau întrebarea ta"
        />
      </div>
      {error && <p className="text-sm text-danger sm:col-span-2">{error}</p>}
      <Button type="submit" size="lg" className="sm:col-span-2 sm:justify-self-start">
        Scrie mesajul
      </Button>
    </form>
  );
}
