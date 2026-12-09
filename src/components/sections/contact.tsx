"use client";
import { BOOKING_URL } from "@/lib/contact";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Mail, Globe, Linkedin, Check, Copy, Send } from "lucide-react";
import { SiUpwork } from "react-icons/si";
import { ShinyButton } from "@/components/ui/shiny-button";
import { TextHoverEffect, FooterBackgroundGradient } from "@/components/ui/hover-footer";

export function ContactSection() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [brief, setBrief] = useState("");
  const [draft, setDraft] = useState<{ mailto: string; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanBrief = brief.trim();
    if (!cleanName || !cleanEmail || !cleanBrief) return;

    const subject = `Portfolio inquiry from ${cleanName}`;
    const body = `Name: ${cleanName}\nReply email: ${cleanEmail}\n\nProject or task brief:\n${cleanBrief}`;
    const mailto = `mailto:aaronnoviciova@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    setCopied(false);
    setDraft({ mailto, text: body });
    window.location.href = mailto;
  }

  async function handleCopy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      {/* Contact CTA */}
      <section
        id="contact"
        className="py-24 px-[5%] bg-gradient-to-b from-[hsl(var(--card))] to-[hsl(var(--background))]"
      >
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start"
          >
            <div className="lg:col-span-6 text-center lg:text-left">
              <div className="text-xs font-semibold text-[hsl(var(--primary))] uppercase tracking-widest mb-4">
                Let's Work Together
              </div>
              <h2 className="font-display font-bold text-3xl md:text-5xl tracking-[-0.03em] mb-5">
                Ready to get your operations{" "}
                <span className="text-[hsl(var(--primary))]">under control?</span>
              </h2>
              <p className="text-[hsl(var(--muted-foreground))] text-base mb-8 max-w-md mx-auto lg:mx-0">
                Book a free 30-minute discovery call. We'll talk through where
                you're stuck and figure out if I'm the right fit.
              </p>

              <div className="flex flex-wrap justify-center lg:justify-start gap-4 mb-10">
                <ShinyButton
                  href={BOOKING_URL}
                  className="text-[hsl(var(--foreground))] border border-[hsl(var(--primary)/50%)] bg-[hsl(var(--primary)/10%)] px-8 py-3 min-h-12 text-sm"
                >
                  Book a Free Call
                </ShinyButton>
                <a
                  href="mailto:aaronnoviciova@gmail.com"
                  className="inline-flex min-h-12 items-center justify-center px-8 py-3 rounded-lg border border-[hsl(var(--border))] text-sm font-medium text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors"
                >
                  Send an Email
                </a>
              </div>

              <div className="flex flex-wrap justify-center lg:justify-start gap-x-8 gap-y-3 pt-8 border-t border-[hsl(var(--border))]">
                {[
                  { icon: Mail,     label: "aaronnoviciova@gmail.com", href: "mailto:aaronnoviciova@gmail.com" },
                  { icon: Linkedin, label: "LinkedIn", href: "https://www.linkedin.com/in/mark-aaron-novicio/" },
                  { icon: SiUpwork, label: "Upwork", href: "https://www.upwork.com/freelancers/markaaronnovicio" },
                  { icon: Globe,    label: "Working Remotely · PH" },
                ].map((item) => {
                  const Icon = item.icon;
                  const inner = (
                    <>
                      <div className="w-8 h-8 rounded-lg bg-[hsl(var(--primary)/10%)] border border-[hsl(var(--border))] flex items-center justify-center">
                        <Icon className="h-4 w-4 text-[hsl(var(--primary))]" aria-hidden="true" />
                      </div>
                      {item.label}
                    </>
                  );
                  return item.href ? (
                    <a
                      key={item.label}
                      href={item.href}
                      {...(item.href.startsWith("http")
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                      className="flex min-h-11 items-center gap-3 text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] transition-colors"
                    >
                      {inner}
                    </a>
                  ) : (
                    <div
                      key={item.label}
                      className="flex min-h-11 items-center gap-3 text-sm text-[hsl(var(--muted-foreground))]"
                    >
                      {inner}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-2xl p-6 sm:p-8 text-left">
              <h3 className="font-display font-bold text-xl tracking-[-0.02em] mb-2">
                Prefer to send a quick brief?
              </h3>
              <p className="text-sm text-[#b5c2d3] mb-6">
                Fill in three details to open a prefilled draft straight to Aaron.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="inquiry-name" className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1.5">
                    Name
                  </label>
                  <input
                    id="inquiry-name"
                    name="name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your name"
                    className="w-full min-h-12 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-2.5 text-sm text-[hsl(var(--foreground))] placeholder:text-[#94a6be] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]"
                  />
                </div>

                <div>
                  <label htmlFor="inquiry-email" className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1.5">
                    Email
                  </label>
                  <input
                    id="inquiry-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    className="w-full min-h-12 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-2.5 text-sm text-[hsl(var(--foreground))] placeholder:text-[#94a6be] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]"
                  />
                </div>

                <div>
                  <label htmlFor="inquiry-brief" className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1.5">
                    Project or task brief
                  </label>
                  <textarea
                    id="inquiry-brief"
                    name="brief"
                    rows={3}
                    required
                    value={brief}
                    onChange={(event) => setBrief(event.target.value)}
                    placeholder="Share what you need help with, such as lead generation, CRM cleanup, or a Figma/Klaviyo build."
                    className="w-full min-h-24 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 text-sm text-[hsl(var(--foreground))] placeholder:text-[#94a6be] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] font-semibold text-sm px-6 py-3 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--card))]"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Prepare email brief
                </button>
              </form>

              {draft && (
                <div
                  role="status"
                  className="mt-5 rounded-xl border border-[hsl(var(--primary)/35%)] bg-[hsl(var(--primary)/10%)] p-4 text-sm text-[hsl(var(--foreground))]"
                >
                  <p className="mb-3">
                    Email draft opened for aaronnoviciova@gmail.com. If your mail app did not launch, copy the brief below or open it directly.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 text-xs font-semibold text-[hsl(var(--foreground))] hover:border-[hsl(var(--primary))] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]"
                    >
                      {copied ? <Check className="h-4 w-4 text-[hsl(var(--primary))]" aria-hidden="true" /> : <Copy className="h-4 w-4 text-[hsl(var(--primary))]" aria-hidden="true" />}
                      {copied ? "Brief copied" : "Copy brief"}
                    </button>
                    <a
                      href={draft.mailto}
                      className="inline-flex min-h-11 items-center rounded-lg border border-[hsl(var(--primary)/50%)] px-4 text-xs font-semibold text-[hsl(var(--primary))] hover:bg-[hsl(var(--primary)/15%)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]"
                    >
                      Open email app
                    </a>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Hover Footer */}
      <footer className="relative border-t border-[hsl(var(--border))] overflow-hidden">
        <FooterBackgroundGradient />

        {/* Big hover text — draws itself on load, glows blue on cursor hover */}
        <div className="relative z-10 h-24 md:h-44 w-full px-4">
          <TextHoverEffect text="AARON NOVICIO" duration={0.3} />
        </div>

        {/* Bottom bar */}
        <div className="relative z-10 border-t border-[hsl(var(--border))] px-[5%] py-5 flex flex-col md:flex-row justify-between items-center gap-3 text-xs text-[hsl(var(--muted-foreground))]">
          <span>© 2026 Aaron Novicio. All rights reserved.</span>
          <div className="flex items-center gap-6">
            <a
              href="mailto:aaronnoviciova@gmail.com"
              className="inline-flex min-h-11 items-center hover:text-[hsl(var(--primary))] transition-colors"
            >
              Email
            </a>
            <a
              href="https://www.upwork.com/freelancers/markaaronnovicio"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center hover:text-[hsl(var(--primary))] transition-colors"
            >
              Upwork
            </a>
            <a
              href="https://www.linkedin.com/in/mark-aaron-novicio/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center hover:text-[hsl(var(--primary))] transition-colors"
            >
              LinkedIn
            </a>
            <span>VA for Leads, CRM & Operations</span>
          </div>
        </div>
      </footer>
    </>
  );
}
